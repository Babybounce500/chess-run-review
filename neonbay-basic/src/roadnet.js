// Spurgraph auf dem Straßennetz, Ampeln, Wege entlang der Straßen. Reine Logik ohne DOM und Grafik.
import { DT } from './config.js';

export const LIGHT = { green: 9, yellow: 1.5, clear: 1.5 };
export const CYCLE = 2 * (LIGHT.green + LIGHT.yellow + LIGHT.clear);

/* ---------- Wege als Punktfolgen ---------- */
export function makePath(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, len: cum[cum.length - 1] };
}
// Lage bei Wegstrecke s (außerhalb wird die Endrichtung verlängert)
export function pathAt(path, s, out = {}) {
  const { pts, cum } = path;
  let lo = 0, hi = cum.length - 2;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (cum[m] <= s) lo = m; else hi = m - 1; }
  const a = pts[lo], b = pts[lo + 1], l = cum[lo + 1] - cum[lo] || 1e-9, k = (s - cum[lo]) / l;
  out.x = a[0] + (b[0] - a[0]) * k; out.z = a[1] + (b[1] - a[1]) * k; out.h = Math.atan2(b[0] - a[0], b[1] - a[1]);
  return out;
}
// Nächste Wegstrecke zu einem Punkt, nur im Fenster [from, to]
export function pathProject(path, x, z, from = 0, to = path.len) {
  let best = from, bd = Infinity;
  for (let i = 0; i < path.pts.length - 1; i++) {
    if (path.cum[i + 1] < from || path.cum[i] > to) continue;
    const a = path.pts[i], b = path.pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9;
    const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    const s = Math.max(from, Math.min(to, path.cum[i] + k * Math.sqrt(l2))), p = pathAt(path, s), d = Math.hypot(p.x - x, p.z - z);
    if (d < bd) { bd = d; best = s; }
  }
  return { s: best, d: bd };
}

const bezier = (a, c, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; });

export const laneOffset = (w) => (w >= 18 ? 3.6 : w >= 16 ? 3.1 : 2.4);

/* ---------- Spurgraph ---------- */
const cache = new WeakMap();
export function roadNet(world) {
  let net = cache.get(world); if (net) return net;
  const R = world.roads, links = [], degree = R.nodes.map(() => 0), outOf = R.nodes.map(() => []);
  for (const s of R.segs) { degree[s.a]++; degree[s.b]++; }
  const half = (n, dir) => { const N = R.nodes[n]; return (dir === 'h' ? R.vw[N.i] : R.hw[N.j]) / 2; };
  R.segs.forEach((s, k) => {
    for (const forward of [true, false]) {
      const from = forward ? s.a : s.b, to = forward ? s.b : s.a, A = R.nodes[from], B = R.nodes[to];
      const dx = Math.sign(B.x - A.x), dz = Math.sign(B.z - A.z), off = laneOffset(s.w), a0 = half(from, s.dir) + 0.6, b0 = half(to, s.dir) + 0.6;
      const a = [A.x + dx * a0 - dz * off, A.z + dz * a0 + dx * off], b = [B.x - dx * b0 - dz * off, B.z - dz * b0 + dx * off];
      const lane = Object.assign(makePath([a, b]), { id: links.length, lane: true, seg: k, from, to, dir: s.dir, d: [dx, dz], width: s.w, speed: s.w >= 16 ? 12.5 : 9.5, next: [] });
      links.push(lane); outOf[from].push(lane.id);
    }
  });
  const laneCount = links.length;
  for (let k = 0; k < laneCount; k++) {
    const l = links[k];
    for (const o of outOf[l.to]) {
      const m = links[o]; if (m.seg === l.seg) continue;
      const cross = l.d[0] * m.d[1] - l.d[1] * m.d[0], kind = cross === 0 ? 'straight' : cross > 0 ? 'right' : 'left';
      const p0 = l.pts[1], p2 = m.pts[0];
      const pts = kind === 'straight' ? [p0, p2] : bezier(p0, l.dir === 'h' ? [p2[0], p0[1]] : [p0[0], p2[1]], p2, 12);
      const t = Object.assign(makePath(pts), { id: links.length, lane: false, node: l.to, kind, in: l.id, out: m.id, d: l.d, speed: kind === 'straight' ? l.speed : kind === 'right' ? 5 : 6 });
      links.push(t); l.next.push(t.id);
    }
  }
  net = { links, laneCount, degree, outOf, lights: R.nodes.map((n, i) => degree[i] >= 3), offset: R.nodes.map((n) => (n.i * 7 + n.j * 11) % CYCLE) };
  cache.set(world, net); return net;
}

// Ampel für eine Fahrtrichtung ('h' oder 'v') an einem Knoten; left = Restzeit der Phase in Sekunden
export function lightAt(world, node, axis, tick) {
  const net = roadNet(world);
  if (!net.lights[node]) return { color: 'none', left: Infinity };
  const half = CYCLE / 2;
  let t = (tick * DT + net.offset[node]) % CYCLE;
  const mine = axis === 'h' ? t < half : t >= half;
  t %= half;
  if (!mine) return { color: 'red', left: half - t };
  if (t < LIGHT.green) return { color: 'green', left: LIGHT.green - t };
  if (t < LIGHT.green + LIGHT.yellow) return { color: 'yellow', left: LIGHT.green + LIGHT.yellow - t };
  return { color: 'red', left: half - t };
}

/* ---------- Wege durch die Stadt ---------- */
// Kürzeste Knotenfolge (Dijkstra)
export function nodeRoute(world, from, to) {
  const R = world.roads, n = R.nodes.length, dist = new Array(n).fill(Infinity), prev = new Array(n).fill(-1), done = new Array(n).fill(false);
  dist[from] = 0;
  for (;;) {
    let u = -1; for (let i = 0; i < n; i++) if (!done[i] && dist[i] < (u < 0 ? Infinity : dist[u])) u = i;
    if (u < 0 || u === to) break; done[u] = true;
    for (const s of R.segs) { const v = s.a === u ? s.b : s.b === u ? s.a : -1; if (v < 0) continue; const d = dist[u] + Math.hypot(R.nodes[v].x - R.nodes[u].x, R.nodes[v].z - R.nodes[u].z); if (d < dist[v]) { dist[v] = d; prev[v] = u; } }
  }
  if (!Number.isFinite(dist[to])) return null;
  const out = [to]; while (out[0] !== from) out.unshift(prev[out[0]]);
  return out;
}
export function nearestNode(world, x, z) {
  let best = 0, bd = Infinity;
  world.roads.nodes.forEach((n, i) => { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = i; } });
  return best;
}
export const nodeId = (world, i, j) => j * world.roads.vx.length + i;
// Knoten-Spalte/-Zeile wählen und fehlende Zwischenstücke auffüllen
export function expandNodes(world, list) {
  const out = [list[0]];
  for (let i = 1; i < list.length; i++) { const part = nodeRoute(world, out[out.length - 1], list[i]); if (part) out.push(...part.slice(1)); }
  return out;
}
export const laneBetween = (net, a, b) => { for (const id of net.outOf[a]) if (net.links[id].to === b) return net.links[id]; return null; };

// Fahrweg auf der rechten Spur durch eine Knotenfolge
export function routePath(world, nodes) {
  const net = roadNet(world), pts = [];
  const add = (list) => { for (const p of list) { const q = pts[pts.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05) pts.push(p); } };
  let last = null;
  for (let i = 0; i < nodes.length - 1; i++) {
    const lane = laneBetween(net, nodes[i], nodes[i + 1]); if (!lane) continue;
    if (last) { const t = last.next.map((id) => net.links[id]).find((t) => t.out === lane.id); if (t) add(t.pts); }
    add(lane.pts); last = lane;
  }
  return makePath(pts);
}
// Fahrweg von einer Stelle zu einer anderen, über die Straßen
export function routeBetween(world, a, b) {
  const R = world.roads, near = (p) => {
    let best = null;
    for (const s of R.segs) { const t = s.dir === 'h' ? Math.max(s.ax, Math.min(s.bx, p.x)) : s.ax, u = s.dir === 'v' ? Math.max(s.az, Math.min(s.bz, p.z)) : s.az, d = Math.hypot(p.x - t, p.z - u); if (!best || d < best.d) best = { s, d, x: t, z: u }; }
    return best;
  };
  const A = near(a), B = near(b);
  if (A.s === B.s) return makePath([[a.x, a.z], [A.x, A.z], [B.x, B.z], [b.x, b.z]]);
  let best = null;
  for (const x of [A.s.a, A.s.b]) for (const y of [B.s.a, B.s.b]) {
    const part = nodeRoute(world, x, y); if (!part) continue;
    const nodes = part.slice();
    if (nodes[1] !== (x === A.s.a ? A.s.b : A.s.a)) nodes.unshift(x === A.s.a ? A.s.b : A.s.a);
    if (nodes[nodes.length - 2] !== (y === B.s.a ? B.s.b : B.s.a)) nodes.push(y === B.s.a ? B.s.b : B.s.a);
    const path = routePath(world, nodes), p = pathProject(path, A.x, A.z), q = pathProject(path, B.x, B.z, p.s);
    const total = q.s - p.s + p.d + q.d;
    if (!best || total < best.total) best = { total, path, from: p.s, to: q.s };
  }
  const pts = [[a.x, a.z], ...cut(best.path, best.from, best.to), [b.x, b.z]];
  return makePath(pts);
}
export function cut(path, from, to) {
  const p = pathAt(path, from), q = pathAt(path, to), out = [[p.x, p.z]];
  for (let i = 0; i < path.pts.length; i++) if (path.cum[i] > from + 0.1 && path.cum[i] < to - 0.1) out.push(path.pts[i]);
  out.push([q.x, q.z]);
  return out;
}
