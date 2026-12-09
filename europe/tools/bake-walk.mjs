// Fußweg der Altstadt-Tour über das echte Fußwegenetz (OSM, design/altstadt-ways.json) statt über das Straßennetz.
// Prüft gegen die LoD2-Grundrisse: Wo der Weg durch ein Haus läuft, wird ein Durchgang (cut) vermerkt oder der Punkt aus dem Haus geschoben.
// Aufruf über tools/bake-tour.mjs (export bakeWalk)
import fs from 'node:fs';
import { toUTM32 } from './utm.mjs';

const WALK = { footway: 1, pedestrian: 1, path: 1.05, living_street: 1, residential: 1.15, service: 1.15, steps: 1.4, tertiary: 1.3, secondary: 1.35, unclassified: 1.2, cycleway: 1.6, primary: 1.6 };

export function bakeWalk(T, proj, half, chunk) {
  const W = JSON.parse(fs.readFileSync('design/altstadt-ways.json', 'utf8'));
  // Hausdurchgänge (Torbauten) meiden: die Tour läuft außen herum auf normalen Straßen – die Schneider-Wibbel-Gasse (45685265) und der Neander-Durchgang (1272555510) bleiben erlaubt
  const AVOID = new Set(); try { for (const p of JSON.parse(fs.readFileSync('data/duesseldorf/altstadt-models.json', 'utf8')).passages || []) if (process.env.AVOID_PASSAGES && p.id !== 45685265 && p.id !== 1272555510) AVOID.add(p.id); } catch (e) { /* Modelle noch nicht gebacken */ }
  // Graph: Knoten = gerundete Koordinate
  const nodes = [], key = new Map(), adj = [];
  const nid = (q) => { const k = q[0].toFixed(1) + ',' + q[1].toFixed(1); let i = key.get(k); if (i === undefined) { i = nodes.length; key.set(k, i); nodes.push(q); adj.push([]); } return i; };
  for (const w of W.ways) {
    const f = WALK[w.h]; if (!f || AVOID.has(w.id)) continue;
    if (w.t === 'yes' || (w.l !== undefined && w.l < 0)) continue;   // unterirdisch (U-Bahn-Passagen, Tunnel)
    const P = w.g.map(([la, lo]) => proj(la, lo));
    for (let k = 0; k < P.length - 1; k++) { const a = nid(P[k]), b = nid(P[k + 1]), l = Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]); adj[a].push([b, l * f]); adj[b].push([a, l * f]); }
  }
  // Punkt auf die nächste Kante setzen (neuer Knoten mitten in der Kante)
  function snap(q, direct) {
    let best = null;
    for (let a = 0; a < nodes.length; a++) for (const [b] of adj[a]) { if (b < a) continue; const A = nodes[a], B = nodes[b], dx = B[0] - A[0], dz = B[1] - A[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((q[0] - A[0]) * dx + (q[1] - A[1]) * dz) / L2)), x = A[0] + dx * t, z = A[1] + dz * t, d = Math.hypot(q[0] - x, q[1] - z); if (!best || d < best.d) best = { a, b, x, z, d }; }
    const n = nid([best.x, best.z]); const f = 1;
    for (const e of [best.a, best.b]) { const l = Math.hypot(nodes[e][0] - best.x, nodes[e][1] - best.z); adj[n].push([e, l * f]); adj[e].push([n, l * f]); }
    if (direct && best.d > 1.5) { const m = nid(q); adj[m].push([n, best.d]); adj[n].push([m, best.d]); return { n: m, d: 0 }; }   // Platz: direkt zum Punkt laufen
    return { n, d: best.d };
  }
  function dijkstra(s, t) {
    const g = new Float64Array(nodes.length).fill(Infinity), from = new Int32Array(nodes.length).fill(-1), done = new Uint8Array(nodes.length); g[s] = 0;
    const H = [[0, s]];
    while (H.length) { let bi = 0; for (let i = 1; i < H.length; i++) if (H[i][0] < H[bi][0]) bi = i; const [d, u] = H.splice(bi, 1)[0]; if (done[u]) continue; done[u] = 1; if (u === t) break; for (const [v, c] of adj[u]) if (d + c < g[v]) { g[v] = d + c; from[v] = u; H.push([g[v], v]); } }
    if (from[t] < 0 && s !== t) return null; const out = []; for (let u = t; u >= 0; u = from[u]) { out.push(nodes[u]); if (u === s) break; } return out.reverse();
  }
  // Wegpunkte: Station (Standpunkt = nächster Punkt auf dem Fußweg), davor optionale Zwischenziele (via)
  // Handverbindungen (design: links = [[[x,z],[x,z]], ...]): Querungen, die im OSM-Netz fehlen
  for (const [p, q] of T.links || []) { const u = snap(p, false).n, v = snap(q, false).n, l = Math.hypot(p[0] - q[0], p[1] - q[1]); adj[u].push([v, l]); adj[v].push([u, l]); }
  const pts = [], stIdx = [];
  const push = (q) => { const l = pts[pts.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.3) pts.push([Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]); };
  let prev = null;
  for (const s of T.stations) {
    const targets = [...(s.via || []).map((v) => (Math.abs(v[0]) > 100 ? v : proj(v[0], v[1])))   /* via: [lat, lon] oder Kartenkoordinate [x, z] */, s.standXZ || proj(s.lat, s.lon)];
    for (const q of targets) { const sn = snap(q, q === s.standXZ || Math.abs(q[0]) > 100 && (s.via || []).includes(q)); if (prev !== null) { const r = dijkstra(prev, sn.n); if (!r) throw new Error('kein Weg zu ' + s.id); for (const p of r) push(p); } else push(nodes[sn.n]); prev = sn.n; }
    stIdx.push(pts.length - 1); const [x, z] = pts[pts.length - 1]; s.x = x; s.z = z; const [fx, fz] = s.focusXZ || proj(s.lat, s.lon); s.fx = fx; s.fz = fz;
  }
  // LoD2-Grundrisse der betroffenen Kacheln
  const foots = [];
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); z0 = Math.min(z0, p[1]); x1 = Math.max(x1, p[0]); z1 = Math.max(z1, p[1]); }
  for (let i = Math.floor((x0 + half) / chunk); i <= Math.floor((x1 + half) / chunk); i++) for (let j = Math.floor((z0 + half) / chunk); j <= Math.floor((z1 + half) / chunk); j++) {
    const f = `data/duesseldorf/c/${i}_${j}.json`; if (!fs.existsSync(f)) continue; const C = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const b of C.lod2 || []) { if (!b.p || b.p.length < 6 || b.c) continue; if ((b.f || '').startsWith('51009')) continue; const P = []; for (let k = 0; k < b.p.length; k += 2) P.push([b.p[k], b.p[k + 1]]); let cx = 0, cz = 0; for (const q of P) { cx += q[0]; cz += q[1]; } foots.push({ P, h: b.h, cx: cx / P.length, cz: cz / P.length }); }
  }
  const inside = (P, x, z) => { let c = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++) if ((P[a][1] > z) !== (P[b][1] > z) && x < P[b][0] + (P[a][0] - P[b][0]) * (z - P[b][1]) / (P[a][1] - P[b][1])) c = !c; return c; };
  const edgeDist = (P, x, z) => { let best = 1e9, bx = 0, bz = 0; for (let a = 0, b = P.length - 1; a < P.length; b = a++) { const A = P[b], B = P[a], dx = B[0] - A[0], dz = B[1] - A[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (z - A[1]) * dz) / L2)), px = A[0] + dx * t, pz = A[1] + dz * t, d = Math.hypot(x - px, z - pz); if (d < best) { best = d; bx = px; bz = pz; } } return { d: best, x: bx, z: bz }; };
  const hit = (x, z) => foots.find((f) => Math.abs(f.cx - x) < 80 && Math.abs(f.cz - z) < 80 && inside(f.P, x, z));
  // dicht abtasten, Läufe durch dasselbe Haus sammeln
  const dense = []; for (let k = 0; k < pts.length - 1; k++) { const a = pts[k], b = pts[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 0.5)); for (let i = 0; i < n; i++) dense.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, k]); } dense.push([...pts[pts.length - 1], pts.length - 1]);
  const runs = []; let cur = null;
  for (const q of dense) { const f = hit(q[0], q[1]); if (f && cur && cur.f === f) cur.q.push(q); else { if (cur) runs.push(cur); cur = f ? { f, q: [q] } : null; } } if (cur) runs.push(cur);
  const cuts = [], pushed = [];
  for (const r of runs) {
    const A = r.q[0], B = r.q[r.q.length - 1], len = Math.hypot(B[0] - A[0], B[1] - A[1]) + 0.5, maxIn = Math.max(...r.q.map((q) => edgeDist(r.f.P, q[0], q[1]).d));
    if (maxIn < 2.2) { pushed.push({ x: A[0], z: A[1], maxIn: +maxIn.toFixed(1) }); continue; }   // Ecke gestreift: Punkte unten herausschieben
    const ux = (B[0] - A[0]) / (len || 1), uz = (B[1] - A[1]) / (len || 1);
    cuts.push({ x: Math.round((A[0] + B[0]) / 2 * 10) / 10, z: Math.round((A[1] + B[1]) / 2 * 10) / 10, ux: +ux.toFixed(3), uz: +uz.toFixed(3), len: Math.round(len * 10) / 10, w: 3.6, h: r.f.h, bx: Math.round(r.f.cx * 10) / 10, bz: Math.round(r.f.cz * 10) / 10 });
  }
  // gestreifte Ecken: Wegpunkte, die in einem Haus liegen, 0,9 m vor die Wand setzen (mehrfach, falls ein Punkt zwei Häuser trifft)
  for (let it = 0; it < 3; it++) for (const p of pts) { const f = hit(p[0], p[1]); if (!f || cuts.some((c) => c.bx === Math.round(f.cx * 10) / 10 && c.bz === Math.round(f.cz * 10) / 10)) continue; const e = edgeDist(f.P, p[0], p[1]); if (e.d > 2.2) continue; const dx = e.x - p[0], dz = e.z - p[1], l = Math.hypot(dx, dz) || 1; p[0] = Math.round((e.x + dx / l * 0.9) * 10) / 10; p[1] = Math.round((e.z + dz / l * 0.9) * 10) / 10; }
  // Abschnitte zwischen Wegpunkten, die eine Ecke schneiden: Zwischenpunkt einfügen
  for (let it = 0; it < 2; it++) for (let k = pts.length - 2; k >= 0; k--) { const a = pts[k], b = pts[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0.5; t < l - 0.5; t += 0.5) { const x = a[0] + (b[0] - a[0]) * t / l, z = a[1] + (b[1] - a[1]) * t / l, f = hit(x, z); if (!f || cuts.some((c) => Math.hypot(c.bx - f.cx, c.bz - f.cz) < 0.2)) continue; const e = edgeDist(f.P, x, z); if (e.d > 2.2) continue; const dx = e.x - x, dz = e.z - z, ll = Math.hypot(dx, dz) || 1; pts.splice(k + 1, 0, [Math.round((e.x + dx / ll * 0.9) * 10) / 10, Math.round((e.z + dz / ll * 0.9) * 10) / 10]); for (let i = 0; i < stIdx.length; i++) if (stIdx[i] > k) stIdx[i]++; break; } }
  const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  T.path = pts; T.stS = stIdx.map((k) => Math.round(cum[k] * 10) / 10); T.cuts = cuts;
  return { len: Math.round(cum[cum.length - 1]), n: pts.length, cuts, pushed };
}
