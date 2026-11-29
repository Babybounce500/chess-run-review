// Streckenbau: aus Stützpunkten wird eine abgetastete Mittellinie mit Breite, Höhe, Krümmung, Sprüngen,
// Tunneln und Abkürzungen. Reine Logik (auch in Node nutzbar).
import { clamp, wrapAngle, smooth } from './util.js';

export const STEP = 2;
const RAMP_LEN = 28;

// Catmull-Rom durch eine Punktliste [x, z, y, hw]
function spline(pts, closed, perSeg = 40) {
  const n = pts.length, out = [], last = closed ? n : n - 1;
  const at = (i) => pts[closed ? ((i % n) + n) % n : clamp(i, 0, n - 1)];
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    for (let k = 0; k < perSeg; k++) {
      const t = k / perSeg, t2 = t * t, t3 = t2 * t;
      out.push(p1.map((_, c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t3)));
    }
  }
  if (!closed) out.push(at(n - 1).slice());
  return out;
}

// gleichmäßig nach Länge neu abtasten
function resample(dense, closed) {
  const pts = closed ? [...dense, dense[0]] : dense;
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = acc[acc.length - 1], count = Math.max(2, Math.round(total / STEP)), ds = total / count, out = [];
  let j = 0;
  for (let i = 0; i < (closed ? count : count + 1); i++) {
    const s = i * ds;
    while (j < pts.length - 2 && acc[j + 1] < s) j++;
    const f = (s - acc[j]) / Math.max(1e-9, acc[j + 1] - acc[j]);
    out.push(pts[j].map((v, c) => v + (pts[j + 1][c] - v) * f));
  }
  return { out, ds, length: total };
}

function makePath(raw, closed) {
  const { out, ds, length } = resample(raw, closed);
  const n = out.length;
  const path = { n, ds, length, closed, x: new Float32Array(n), z: new Float32Array(n), y: new Float32Array(n), hw: new Float32Array(n), tx: new Float32Array(n), tz: new Float32Array(n), h: new Float32Array(n), k: new Float32Array(n), gap: new Uint8Array(n), tunnel: new Uint8Array(n) };
  for (let i = 0; i < n; i++) { path.x[i] = out[i][0]; path.z[i] = out[i][1]; path.y[i] = out[i][2]; path.hw[i] = out[i][3]; }
  const idx = (i) => (closed ? ((i % n) + n) % n : clamp(i, 0, n - 1));
  for (let i = 0; i < n; i++) {
    const a = idx(i - 1), b = idx(i + 1);
    let dx = path.x[b] - path.x[a], dz = path.z[b] - path.z[a];
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    path.tx[i] = dx; path.tz[i] = dz; path.h[i] = Math.atan2(dx, dz);
  }
  // Krümmung (positiv = Rechtskurve), leicht geglättet
  const kr = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = idx(i - 2), b = idx(i + 2); const span = (closed ? 4 : Math.max(1, b - a)) * ds; kr[i] = -wrapAngle(path.h[b] - path.h[a]) / span; }
  for (let i = 0; i < n; i++) { let s = 0; for (let j = -2; j <= 2; j++) s += kr[idx(i + j)]; path.k[i] = s / 5; }
  path.idx = idx;
  return path;
}

// Wegmarke je Abschnitt der Abkürzung: wo sie die Hauptbahn überdeckt, deren Wegmarke, dazwischen gleichmäßig.
function progressMap(main, path, s0, s1) {
  const n = path.n, map = new Float32Array(n);
  const onMain = (i, a, b) => {
    let j = -1, bd = Infinity;
    for (let s = a; s <= b; s += main.ds) { const k = main.idx(Math.round(s / main.ds)), d = Math.hypot(path.x[i] - main.x[k], path.z[i] - main.z[k]); if (d < bd) { bd = d; j = k; } }
    return bd > main.hw[j] ? null : j * main.ds + (path.x[i] - main.x[j]) * main.tx[j] + (path.z[i] - main.z[j]) * main.tz[j];
  };
  let head = 0, tail = n - 1;
  map[0] = s0; map[n - 1] = s1;
  for (let i = 1; i < n / 2; i++) { const s = onMain(i, s0 - 20, s0 + 110); if (s === null) break; map[i] = Math.max(map[i - 1], s); head = i; }
  for (let i = n - 2; i > n / 2; i--) { const s = onMain(i, s1 - 110, s1 + 20); if (s === null) break; map[i] = Math.min(map[i + 1], s); tail = i; }
  for (let i = head + 1; i < tail; i++) map[i] = map[head] + (map[tail] - map[head]) * ((i - head) / (tail - head));
  return map;
}

export function buildTrack(def) {
  if (def.arena) return { def, id: def.id, name: def.name, theme: def.theme, arena: def.arena, branches: [], jumps: [], pads: [], pickups: [], blocks: [] };
  const sc = def.scale || 1;
  const ctrl = def.points.map((p) => [p[0] * sc, p[1] * sc, p[2] || 0, p[3] || def.width]);
  const main = makePath(spline(ctrl, true), true);
  const L = main.length;
  const at = (u) => main.idx(Math.round((((u % 1) + 1) % 1) * L / main.ds));

  // Sprünge: Rampe vor der Lücke, danach flache Landung
  const jumps = (def.jumps || []).map((j) => {
    const i0 = at(j.u), len = Math.max(2, Math.round(j.gap / main.ds)), ramp = Math.round(RAMP_LEN / main.ds), h = j.height || 3;
    for (let k = 0; k <= ramp; k++) { const i = main.idx(i0 - ramp + k); main.y[i] += h * smooth(k / ramp) * (k / ramp); }
    for (let k = 1; k <= len; k++) { const i = main.idx(i0 + k); main.gap[i] = 1; }
    return { i0, i1: main.idx(i0 + len), s0: i0 * main.ds, s1: (i0 + len) * main.ds, height: h };
  });
  for (const [u0, u1] of def.tunnels || []) for (let s = u0 * L; s < u1 * L; s += main.ds) main.tunnel[main.idx(Math.round(s / main.ds))] = 1;

  // Abkürzungen: eigener Pfad von s0 nach s1
  const branches = (def.shortcuts || []).map((b) => {
    const i0 = at(b.u0), i1 = at(b.u1), s0 = i0 * main.ds, s1 = i1 * main.ds;
    const hw = b.width || def.width * 0.55;
    const lead = 7;
    const p = (i, w) => [main.x[i], main.z[i], main.y[i], w];
    const raw = [p(main.idx(i0 - lead), hw), p(i0, hw), ...b.points.map((q) => [q[0] * sc, q[1] * sc, q[2] ?? (main.y[i0] + main.y[i1]) / 2, hw]), p(i1, hw), p(main.idx(i1 + lead), hw)];
    const dense = spline(raw, false);
    // Anfang und Ende auf s0..s1 stutzen
    const nearest = (x, z) => { let best = 0, bd = Infinity; for (let i = 0; i < dense.length; i++) { const d = (dense[i][0] - x) ** 2 + (dense[i][1] - z) ** 2; if (d < bd) { bd = d; best = i; } } return best; };
    const path = makePath(dense.slice(nearest(main.x[i0], main.z[i0]), nearest(main.x[i1], main.z[i1]) + 1), false);
    return { s0, s1, i0, i1, path, smap: progressMap(main, path, s0, s1) };
  });

  const place = (list) => (list || []).map((o) => {
    const br = o.branch !== undefined ? branches[o.branch] : null;
    const P = br ? br.path : main;
    const i = br ? clamp(Math.round(o.u * (P.n - 1)), 0, P.n - 1) : at(o.u);
    const d = (o.d || 0) * P.hw[i];
    return { x: P.x[i] - P.tz[i] * d, z: P.z[i] + P.tx[i] * d, y: P.y[i], h: P.h[i], s: br ? br.smap[i] : i * main.ds, d, r: o.r || 1.6, branch: br ? o.branch : -1 };
  });

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, minY = Infinity;
  for (const P of [main, ...branches.map((b) => b.path)]) for (let i = 0; i < P.n; i++) { minX = Math.min(minX, P.x[i]); maxX = Math.max(maxX, P.x[i]); minZ = Math.min(minZ, P.z[i]); maxZ = Math.max(maxZ, P.z[i]); minY = Math.min(minY, P.y[i]); }

  return { def, id: def.id, name: def.name, theme: def.theme, arena: null, main, length: L, jumps, branches, pads: place(def.pads), pickups: place(def.pickups), blocks: place(def.blocks), bounds: { minX, maxX, minZ, maxZ, minY } };
}

// Nächster Punkt auf einem Pfad, Suche um den letzten bekannten Index
export function locate(P, x, z, hint, window = 14) {
  let best = hint, bd = Infinity;
  if (hint < 0) { for (let i = 0; i < P.n; i++) { const d = (P.x[i] - x) ** 2 + (P.z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } } }
  else for (let k = -window; k <= window; k++) { const i = P.idx(hint + k), d = (P.x[i] - x) ** 2 + (P.z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } }
  const dx = x - P.x[best], dz = z - P.z[best];
  let along = dx * P.tx[best] + dz * P.tz[best];
  const d = -dx * P.tz[best] + dz * P.tx[best];
  if (!P.closed) along = clamp(along, best === 0 ? -4 : -P.ds, best === P.n - 1 ? 4 : P.ds);
  const j = P.idx(best + (along >= 0 ? 1 : -1)), f = Math.min(1, Math.abs(along) / P.ds);
  return { i: best, along, d, y: P.y[best] + (P.y[j] - P.y[best]) * f, hw: P.hw[best] + (P.hw[j] - P.hw[best]) * f, end: !P.closed && ((best === 0 && along < -0.5) || (best === P.n - 1 && along > 0.5)) };
}

// Punkt auf der Hauptstrecke bei Weg s, seitlich versetzt
export function pointAt(track, s, d = 0) {
  const P = track.main, L = track.length, ss = ((s % L) + L) % L;
  const i = P.idx(Math.floor(ss / P.ds)), j = P.idx(i + 1), f = (ss - i * P.ds) / P.ds;
  const x = P.x[i] + (P.x[j] - P.x[i]) * f, z = P.z[i] + (P.z[j] - P.z[i]) * f;
  return { i, x: x - P.tz[i] * d, z: z + P.tx[i] * d, y: P.y[i] + (P.y[j] - P.y[i]) * f, h: P.h[i], hw: P.hw[i] };
}
