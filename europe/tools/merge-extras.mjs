// Nach dem Backen einer zusammengeführten Karte: Kirchtürme (towers.json) und Zusatz-Grün (fetch-green-extra) aus den Teilkarten übernehmen,
// auf den gemeinsamen Nullpunkt verschoben. Spart neue Overpass-Abfragen.  node tools/merge-extras.mjs duesseldorf-gesamt duesseldorf duesseldorf-sued
import fs from 'node:fs';
import { CITIES } from './cities.mjs';
import { toUTM32 } from './utm.mjs';
const [id, ...parts] = process.argv.slice(2), G = CITIES[id], [EG, NG] = toUTM32(G.lat, G.lon), dir = `data/${id}`;
const meta = JSON.parse(fs.readFileSync(dir + '/meta.json', 'utf8')), r1 = (v) => Math.round(v * 10) / 10;
const sig = (p) => Math.round(p[0][0] / 2) + ',' + Math.round(p[0][1] / 2) + ',' + p.length;
const have = new Set(meta.green.map((g) => sig(g.p))), towers = []; let addG = 0;
for (const part of parts) {
  const P = CITIES[part], [E, N] = toUTM32(P.lat, P.lon), dx = E - EG, dz = -(N - NG), pm = JSON.parse(fs.readFileSync(`data/${part}/meta.json`, 'utf8'));
  for (const g of pm.green) { const p = g.p.map((q) => [r1(q[0] + dx), r1(q[1] + dz)]); if (Math.abs(p[0][0]) > G.half || Math.abs(p[0][1]) > G.half) continue; const k = sig(p); if (have.has(k)) continue; have.add(k); meta.green.push({ ...g, p }); addG++; }
  const tf = `data/${part}/towers.json`; if (fs.existsSync(tf)) for (const t of JSON.parse(fs.readFileSync(tf, 'utf8'))) { const x = r1(t.x + dx), z = r1(t.z + dz); if (!towers.some((u) => Math.hypot(u.x - x, u.z - z) < 3)) towers.push({ ...t, x, z }); }
}
if (towers.length) { fs.writeFileSync(dir + '/towers.json', JSON.stringify(towers)); meta.towers = 1; }
fs.writeFileSync(dir + '/meta.json', JSON.stringify(meta));
console.log(id, '+', addG, 'Grünflächen,', towers.length, 'Kirchtürme');
