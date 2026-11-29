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

// Ein senkrechter Looping ersetzt ein gerades Stück: Mittellinie im Raum, Einfahrt links, Ausfahrt rechts vorbei.
const LOOP_LEAD = 0.18, LOOP_HW = 6;
function loopCurve(a, b, def) {
  const R = def.r || 15, W = def.w || 9.5, H = Math.hypot(b[0] - a[0], b[1] - a[1]), fx = (b[0] - a[0]) / H, fz = (b[1] - a[1]) / H, nx = -fz, nz = fx;
  const dense = [], N = 900, E = LOOP_LEAD * 1.1, ease = (u) => smooth(clamp(u, 0, 1));
  const side = (t) => (t < E ? -W * ease(t / E) : t > 1 - E ? W * ease((1 - t) / E) : -W + 2 * W * ease((t - E) / (1 - 2 * E)));
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = clamp((t - LOOP_LEAD) / (1 - LOOP_LEAD * 2), 0, 1), th = Math.PI * 2 * x - 0.55 * Math.sin(Math.PI * 2 * x);
    const along = H * t + R * Math.sin(th), sd = side(t), narrow = ease(Math.min(t, 1 - t) / (LOOP_LEAD * 1.2));
    dense.push([a[0] + fx * along + nx * sd, a[1] + fz * along + nz * sd, a[2] + (b[2] - a[2]) * t + R * (1 - Math.cos(th)), a[3] + (Math.min(LOOP_HW, a[3]) - a[3]) * narrow]);
  }
  return { dense, fx, fz, R };
}
// gleichmäßig nach Raumlänge abtasten
function resample3(dense, ds) {
  const acc = [0];
  for (let i = 1; i < dense.length; i++) acc.push(acc[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1], dense[i][2] - dense[i - 1][2]));
  const total = acc[acc.length - 1], count = Math.round(total / ds), out = [];
  let j = 0;
  for (let i = 0; i < count; i++) { const s = (i * total) / count; while (j < dense.length - 2 && acc[j + 1] < s) j++; const f = (s - acc[j]) / Math.max(1e-9, acc[j + 1] - acc[j]); out.push(dense[j].map((v, c) => v + (dense[j + 1][c] - v) * f)); }
  return out;
}
// Looping-Stücke in die abgetastete Linie einsetzen. map() rechnet alte Abschnittsnummern in neue um.
function insertLoops(base, defs) {
  const { out, ds } = base, n = out.length, loops = [], result = [], shifts = [];
  const list = (defs || []).map((d) => ({ ...d, i: Math.round(d.u * n) })).sort((p, q) => p.i - q.i);
  let from = 0;
  for (const d of list) {
    const half = Math.round((d.length || (d.r || 15) * 3.2) / 2 / ds), i0 = d.i - half, i1 = d.i + half;
    if (i0 <= from || i1 >= n - 1) throw new Error('Looping liegt ungünstig bei u=' + d.u);
    for (let i = from; i < i0; i++) result.push(out[i]);
    const c = loopCurve(out[i0], out[i1], d), pts = resample3(c.dense, ds);
    loops.push({ first: result.length, last: result.length + pts.length - 1, fx: c.fx, fz: c.fz, R: c.R });
    for (const p of pts) result.push(p);
    shifts.push({ i0, i1, extra: pts.length - (i1 - i0) });
    from = i1;
  }
  for (let i = from; i < n; i++) result.push(out[i]);
  const map = (i) => { let v = i; for (const s of shifts) { if (i >= s.i1) v += s.extra; else if (i > s.i0) throw new Error('Streckenteil liegt im Looping: Abschnitt ' + i); } return v; };
  return { out: result, ds, length: list.length ? result.length * ds : base.length, loops, map };
}

function makePath(raw, closed, loopDefs) {
  const base = resample(raw, closed), made = insertLoops(base, loopDefs);
  const { out, ds, length, loops } = made;
  const n = out.length;
  const path = { n, ds, length, closed, loops, map: made.map, baseCount: base.out.length, loop: new Int8Array(n).fill(-1), nx: new Float32Array(n), nz: new Float32Array(n), ux: new Float32Array(n), uy: new Float32Array(n), uz: new Float32Array(n), fx: new Float32Array(n), fy: new Float32Array(n), fz: new Float32Array(n), x: new Float32Array(n), z: new Float32Array(n), y: new Float32Array(n), hw: new Float32Array(n), tx: new Float32Array(n), tz: new Float32Array(n), h: new Float32Array(n), k: new Float32Array(n), gap: new Uint8Array(n), tunnel: new Uint8Array(n) };
  for (let i = 0; i < n; i++) { path.x[i] = out[i][0]; path.z[i] = out[i][1]; path.y[i] = out[i][2]; path.hw[i] = out[i][3]; }
  const idx = (i) => (closed ? ((i % n) + n) % n : clamp(i, 0, n - 1));
  loops.forEach((l, k) => { for (let i = l.first; i <= l.last; i++) path.loop[i] = k; });
  for (let i = 0; i < n; i++) {
    const a = idx(i - 1), b = idx(i + 1);
    let dx = path.x[b] - path.x[a], dz = path.z[b] - path.z[a];
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const lp = path.loop[i] >= 0 ? loops[path.loop[i]] : null;
    if (lp) { dx = lp.fx; dz = lp.fz; }
    path.tx[i] = dx; path.tz[i] = dz; path.h[i] = Math.atan2(dx, dz);
    // Raumachsen: f = Fahrtrichtung, n = rechts, u = oben (im Looping zur Kreismitte)
    path.nx[i] = -dz; path.nz[i] = dx;
    if (lp) {
      let f = [path.x[b] - path.x[a], path.y[b] - path.y[a], path.z[b] - path.z[a]]; const m = Math.hypot(...f) || 1; f = f.map((v) => v / m);
      const nX = -dz, nZ = dx, u = [-nZ * f[1], nZ * f[0] - nX * f[2], nX * f[1]], k = Math.hypot(...u) || 1;
      path.fx[i] = f[0]; path.fy[i] = f[1]; path.fz[i] = f[2]; path.ux[i] = u[0] / k; path.uy[i] = u[1] / k; path.uz[i] = u[2] / k;
    } else { path.fx[i] = dx; path.fz[i] = dz; path.uy[i] = 1; }
  }
  // Krümmung (positiv = Rechtskurve), leicht geglättet
  const kr = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = idx(i - 2), b = idx(i + 2); if (path.loop[i] >= 0 || path.loop[a] >= 0 || path.loop[b] >= 0) continue; const span = (closed ? 4 : Math.max(1, b - a)) * ds; kr[i] = -wrapAngle(path.h[b] - path.h[a]) / span; }
  for (let i = 0; i < n; i++) { let s = 0; for (let j = -2; j <= 2; j++) s += kr[idx(i + j)]; path.k[i] = path.loop[i] >= 0 ? 0 : s / 5; }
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
  if (def.arena) return { def, id: def.id, name: def.name, theme: def.theme, arena: def.arena, branches: [], loops: [], jumps: [], pads: [], pickups: [], blocks: [] };
  const sc = def.scale || 1;
  const ctrl = def.points.map((p) => [p[0] * sc, p[1] * sc, p[2] || 0, p[3] || def.width]);
  const main = makePath(spline(ctrl, true), true, def.loops);
  const L = main.length;
  // u zählt entlang der Strecke ohne Loopings
  const at = (u) => main.idx(main.map(Math.round((((u % 1) + 1) % 1) * main.baseCount) % main.baseCount));
  const loops = main.loops.map((l) => { const e = main.idx(l.last + 1); return { ...l, s0: l.first * main.ds, s1: (l.last + 1) * main.ds, ex: main.x[l.first], ez: main.z[l.first], hx: main.x[e], hz: main.z[e] }; });

  // Sprünge: Rampe vor der Lücke, danach flache Landung
  const jumps = (def.jumps || []).map((j) => {
    // ohne gap: Rampe mit Abbruchkante, die Bahn darunter geht weiter
    const i0 = at(j.u), len = j.gap ? Math.max(2, Math.round(j.gap / main.ds)) : 0, ramp = Math.round((j.run || RAMP_LEN) / main.ds), h = j.height || 3;
    for (let k = 0; k <= ramp; k++) { const i = main.idx(i0 - ramp + k); main.y[i] += h * smooth(k / ramp) * (k / ramp); }
    for (let k = 1; k <= len; k++) { const i = main.idx(i0 + k); main.gap[i] = 1; }
    return { i0, i1: main.idx(i0 + len), s0: i0 * main.ds, s1: (i0 + len) * main.ds, height: h, ramp, kicker: !j.gap };
  });
  for (const [u0, u1] of def.tunnels || []) for (let i = at(u0); i < at(u1); i++) if (main.loop[i] < 0) main.tunnel[i] = 1;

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

  return { def, id: def.id, name: def.name, theme: def.theme, arena: null, main, length: L, loops, jumps, branches, pads: place(def.pads), pickups: place(def.pickups), blocks: place(def.blocks), bounds: { minX, maxX, minZ, maxZ, minY } };
}

// Nächster Punkt auf einem Pfad, Suche um den letzten bekannten Index
export function locate(P, x, z, hint, window = 14) {
  let best = hint, bd = Infinity;
  // Looping-Abschnitte liegen übereinander und werden am Boden nie gesucht
  const test = (i) => { if (P.loop[i] >= 0) return; const d = (P.x[i] - x) ** 2 + (P.z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } };
  if (hint >= 0) for (let k = -window; k <= window; k++) test(P.idx(hint + k));
  if (bd === Infinity) for (let i = 0; i < P.n; i++) test(i);
  const dx = x - P.x[best], dz = z - P.z[best];
  let along = dx * P.tx[best] + dz * P.tz[best];
  const d = -dx * P.tz[best] + dz * P.tx[best];
  if (!P.closed) along = clamp(along, best === 0 ? -4 : -P.ds, best === P.n - 1 ? 4 : P.ds);
  let j = P.idx(best + (along >= 0 ? 1 : -1)); const f = Math.min(1, Math.abs(along) / P.ds); if (P.loop[j] >= 0) j = best;
  return { i: best, along, d, y: P.y[best] + (P.y[j] - P.y[best]) * f, hw: P.hw[best] + (P.hw[j] - P.hw[best]) * f, end: !P.closed && ((best === 0 && along < -0.5) || (best === P.n - 1 && along > 0.5)) };
}

// Punkt auf der Hauptstrecke bei Weg s, seitlich versetzt
export function pointAt(track, s, d = 0) {
  const P = track.main, L = track.length, ss = ((s % L) + L) % L;
  const i = P.idx(Math.floor(ss / P.ds)), j = P.idx(i + 1), f = (ss - i * P.ds) / P.ds;
  // Am Boden gerechnet liegt ein Looping als gerade Verlängerung der Einfahrt vor
  if (P.loop[i] >= 0) { const l = track.loops[P.loop[i]], a = ss - l.s0; return { i, x: l.ex + l.fx * a - l.fz * d, z: l.ez + l.fz * a + l.fx * d, y: P.y[l.first], h: P.h[i], hw: P.hw[l.first] }; }
  const x = P.x[i] + (P.x[j] - P.x[i]) * f, z = P.z[i] + (P.z[j] - P.z[i]) * f;
  return { i, x: x - P.tz[i] * d, z: z + P.tx[i] * d, y: P.y[i] + (P.y[j] - P.y[i]) * f, h: P.h[i], hw: P.hw[i] };
}

// Lage im Raum bei Weg s: Ort, Richtung f, rechts n, oben u (auch im Looping)
export function frameAt(track, s, d = 0) {
  const P = track.main, L = track.length, ss = ((s % L) + L) % L;
  const i = P.idx(Math.floor(ss / P.ds)), j = P.idx(i + 1), f = Math.min(1, (ss - i * P.ds) / P.ds), mix = (a) => a[i] + (a[j] - a[i]) * f;
  const unit = (x, y, z) => { const m = Math.hypot(x, y, z) || 1; return [x / m, y / m, z / m]; };
  const n = unit(mix(P.nx), 0, mix(P.nz)), u = unit(mix(P.ux), mix(P.uy), mix(P.uz)), dir = unit(mix(P.fx), mix(P.fy), mix(P.fz));
  return { x: mix(P.x) + n[0] * d, y: mix(P.y), z: mix(P.z) + n[2] * d, f: dir, n, u, hw: mix(P.hw) };
}
// Liegt der Ort in einem Looping (für den Geisterfahrer)? Liefert dessen Lage oder null.
export function loopFrameNear(track, x, y, z) {
  const P = track.main; let best = -1, bd = 36;
  for (const l of track.loops) for (let i = l.first; i <= l.last; i++) { const d = (P.x[i] - x) ** 2 + (P.y[i] - y) ** 2 + (P.z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } }
  return best < 0 ? null : { f: [P.fx[best], P.fy[best], P.fz[best]], u: [P.ux[best], P.uy[best], P.uz[best]] };
}
