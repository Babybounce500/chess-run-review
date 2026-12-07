// Navigationsnetz: alle befahrbaren Straßen einer Stadt in einer kleinen Datei (für Routensuche und Straßensuche im Navi).
// Liest die fertigen Kacheln (oder die Einzeldatei) und schreibt data/<stadt>/nav.json bzw. data/<stadt>.nav.json.
// Lose Enden (Kreuzungspunkt wurde beim Vereinfachen entfernt) werden auf die nächste Straße bis 3 m eingeklinkt.
// node tools/bake-nav.mjs <stadt>
import fs from 'node:fs';
const id = process.argv[2] || 'duesseldorf';
const idx = JSON.parse(fs.readFileSync('data/index.json', 'utf8')), chunked = idx[id] === 'chunked';
let roads = [];
if (chunked) for (const f of fs.readdirSync(`data/${id}/c`)) roads.push(...JSON.parse(fs.readFileSync(`data/${id}/c/${f}`, 'utf8')).roads);
else roads = JSON.parse(fs.readFileSync(`data/${id}.json`, 'utf8')).roads;
roads = roads.filter((r) => r.c <= 4 && r.p.length > 1).map((r) => ({ n: r.n || '', c: r.c, p: r.p.map((q) => [q[0], q[1], q[2] || 0]) }));

const K = (q) => Math.round(q[0] * 2) + ',' + Math.round(q[1] * 2);
const deg = new Map(); for (const r of roads) for (const q of r.p) deg.set(K(q), (deg.get(K(q)) || 0) + 1);
// Raster der Segmente für das Einklinken
const CELL = 20, grid = new Map();
roads.forEach((r, ri) => { for (let k = 0; k < r.p.length - 1; k++) { const a = r.p[k], b = r.p[k + 1]; for (let x = Math.floor(Math.min(a[0], b[0]) / CELL); x <= Math.floor(Math.max(a[0], b[0]) / CELL); x++) for (let z = Math.floor(Math.min(a[1], b[1]) / CELL); z <= Math.floor(Math.max(a[1], b[1]) / CELL); z++) { const kk = x + ',' + z; (grid.get(kk) || grid.set(kk, []).get(kk)).push([ri, k]); } } });
const inserts = new Map();   // ri -> [{k, t, q}]
let snapped = 0;
roads.forEach((r, ri) => {
  for (const end of [r.p[0], r.p[r.p.length - 1]]) {
    if (deg.get(K(end)) > 1) continue;
    let best = null, bd = 3;
    const gx = Math.floor(end[0] / CELL), gz = Math.floor(end[1] / CELL);
    for (let x = gx - 1; x <= gx + 1; x++) for (let z = gz - 1; z <= gz + 1; z++) for (const [rj, k] of grid.get(x + ',' + z) || []) {
      if (rj === ri) continue; const a = roads[rj].p[k], b = roads[rj].p[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((end[0] - a[0]) * dx + (end[1] - a[1]) * dz) / l2));
      const px = a[0] + t * dx, pz = a[1] + t * dz, d = Math.hypot(end[0] - px, end[1] - pz); if (d < bd) { bd = d; best = { rj, k, t, q: [px, pz, a[2] + (b[2] - a[2]) * t] }; }
    }
    if (!best) continue; snapped++;
    if (best.t < 0.02) { end[0] = roads[best.rj].p[best.k][0]; end[1] = roads[best.rj].p[best.k][1]; continue; }
    if (best.t > 0.98) { end[0] = roads[best.rj].p[best.k + 1][0]; end[1] = roads[best.rj].p[best.k + 1][1]; continue; }
    end[0] = best.q[0]; end[1] = best.q[1]; (inserts.get(best.rj) || inserts.set(best.rj, []).get(best.rj)).push(best);
  }
});
for (const [rj, list] of inserts) { const r = roads[rj]; list.sort((a, b) => b.k - a.k || b.t - a.t); for (const s of list) r.p.splice(s.k + 1, 0, s.q); }

const names = [], nameIdx = new Map(), w = [];
const nid = (n) => { if (!n) return -1; let i = nameIdx.get(n); if (i === undefined) { i = names.length; names.push(n); nameIdx.set(n, i); } return i; };
const r1 = (v) => Math.round(v * 10) / 10;
for (const r of roads) { const a = [nid(r.n), r.c]; for (const q of r.p) a.push(r1(q[0]), r1(q[1]), r1(q[2])); w.push(a); }
const file = chunked ? `data/${id}/nav.json` : `data/${id}.nav.json`;
fs.writeFileSync(file, JSON.stringify({ names, w }));
console.log(id, 'Wege', w.length, 'Namen', names.length, 'eingeklinkt', snapped, (fs.statSync(file).size / 1e6).toFixed(2), 'MB ->', file);
