// Kirchtürme aus OSM (© OpenStreetMap-Mitwirkende, ODbL): die NRW-LoD2-Daten schneiden viele Turmhelme ab (z. B. St. Lambertus 30 statt 72 m).
// Holt Glockentürme / Turm-Gebäudeteile mit Höhe, misst die LoD2-Höhe darunter und schreibt data/<stadt>/towers.json.
// node tools/fetch-towers.mjs duesseldorf
import fs from 'node:fs';
import { CITIES } from './cities.mjs';
import { toUTM32 } from './utm.mjs';
const id = process.argv[2] || 'duesseldorf', C = CITIES[id];
const [E0, N0] = toUTM32(C.lat, C.lon), proj = (g) => { const [E, N] = toUTM32(g.lat, g.lon); return [Math.round((E - E0) * 10) / 10, Math.round(-(N - N0) * 10) / 10]; };
const dLat = C.half / 111320, dLon = C.half / (111320 * Math.cos(C.lat * Math.PI / 180)), bb = [C.lat - dLat, C.lon - dLon, C.lat + dLat, C.lon + dLon].map((v) => v.toFixed(5)).join(',');
const q = `[out:json][timeout:90];(
  nwr["man_made"="tower"]["tower:type"~"bell_tower|church"](${bb});
  nwr["building"~"^(bell_tower|church|cathedral|chapel)$"]["height"](${bb});
  way["building:part"]["height"]["roof:shape"~"pyramidal|spire|conical|onion|dome"](${bb});
  way["building:part"~"tower|steeple"](${bb});
);out geom tags;`;
const UA = { 'User-Agent': 'monolith-europe-prototype/0.1', 'Content-Type': 'application/x-www-form-urlencoded' };
let data = null;
for (let a = 0; a < 30 && !data; a++) for (const url of ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) {
  try { const r = await fetch(url, { method: 'POST', headers: UA, body: 'data=' + encodeURIComponent(q) }); const t = await r.text(); if (r.ok && t.startsWith('{')) { data = JSON.parse(t); break; } console.log(url, r.status); } catch (e) { console.log(url, String(e).slice(0, 80)); }
  if (!data) await new Promise((r) => setTimeout(r, 15000));
}
if (process.env.DUMP && data) fs.writeFileSync(process.env.DUMP, JSON.stringify(data));
if (!data) throw new Error('Overpass nicht erreichbar');
// LoD2-Gebäude aus den Kacheln, um die vorhandene Höhe zu messen
const inPoly = (p, x, z) => { let ins = false; for (let a = 0, c = p.length - 1; a < p.length; c = a++) if ((p[a][1] > z) !== (p[c][1] > z) && x < (p[c][0] - p[a][0]) * (z - p[a][1]) / (p[c][1] - p[a][1]) + p[a][0]) ins = !ins; return ins; };
const lod = []; const dir = `data/${id}/c/`;
for (const f of fs.readdirSync(dir)) for (const b of JSON.parse(fs.readFileSync(dir + f)).lod2 || []) { const p = []; for (let i = 0; i < b.p.length; i += 2) p.push([b.p[i], b.p[i + 1]]); let top = 0; for (let i = 1; i < b.r.length; i += 3) top = Math.max(top, b.r[i] / 10); lod.push({ p, top: Math.max(top, b.h), f: b.f }); }
const out = [];
const H = (t) => { const v = parseFloat(String(t.height || '').replace(',', '.')); return Number.isFinite(v) ? v : 0; };
for (const e of data.elements) {
  const t = e.tags || {}; let foot;
  if (e.type === 'node') { const [x, z] = proj(e); const s = 4; foot = [[x - s, z - s], [x + s, z - s], [x + s, z + s], [x - s, z + s]]; }
  else if (e.geometry) foot = e.geometry.map(proj);
  else if (e.members) { const m = e.members.find((m) => m.role === 'outer' && m.geometry); if (m) foot = m.geometry.map(proj); }
  if (!foot || foot.length < 3) continue;
  if (foot.length > 3 && foot[0][0] === foot[foot.length - 1][0] && foot[0][1] === foot[foot.length - 1][1]) foot.pop();
  let cx = 0, cz = 0; for (const q of foot) { cx += q[0]; cz += q[1]; } cx /= foot.length; cz /= foot.length;
  if (Math.abs(cx) > C.half || Math.abs(cz) > C.half) continue;
  let r = 0; for (const q of foot) r = Math.max(r, Math.hypot(q[0] - cx, q[1] - cz));
  const isChurchBody = /church|cathedral|chapel/.test(t.building || '') && !t['building:part'];
  if (isChurchBody || r > 14) continue;              // nur schlanke Türme, keine ganzen Kirchenschiffe
  if (e.type === 'node' && !H(t)) continue;           // Punkt ohne Höhe: zu unsicher
  const base = lod.filter((b) => inPoly(b.p, cx, cz)).reduce((m, b) => Math.max(m, b.top), 0);
  // ohne Höhenangabe: LoD2 hat meist den Turmschaft, aber keinen Helm -> Helm mit üblicher Proportion (Breite × 3,2) aufsetzen
  const w = r * 1.41, flatTop = /flat/.test(t['roof:shape'] || ''), h = H(t) || (t['tower:type'] && base > 12 && !flatTop ? Math.round((base + Math.min(45, Math.max(8, w * 3.2))) * 10) / 10 : 0); if (h < 20) continue;
  if (h - base < 6) continue;                         // LoD2 hat den Turm schon
  const shape = t['roof:shape'] || t['tower:construction'] || '', rh = parseFloat(t['roof:height']) || 0;
  out.push({ p: foot.map((q) => [Math.round((q[0] - cx) * 10) / 10, Math.round((q[1] - cz) * 10) / 10]), x: Math.round(cx * 10) / 10, z: Math.round(cz * 10) / 10, h, base: Math.round(base * 10) / 10, s: /dome|onion/.test(shape) ? 'dome' : /flat/.test(shape) ? 'flat' : 'spire', rh, cross: !/mosque|synagogue/.test(t.religion || '') && t.religion !== 'muslim' && t.religion !== 'jewish' ? 1 : 0, n: t.name || '' });
}
// Doppelte (Turm als man_made + building:part) zusammenfassen: höchster gewinnt
out.sort((a, b) => b.h - a.h); const keep = []; for (const t of out) if (!keep.some((k) => Math.hypot(k.x - t.x, k.z - t.z) < 8)) keep.push(t);
const target = fs.existsSync(`data/${id}/meta.json`) ? `data/${id}/towers.json` : `data/${id}.towers.json`;
if (fs.existsSync(`data/${id}/meta.json`)) { const mf = `data/${id}/meta.json`, M = JSON.parse(fs.readFileSync(mf, "utf8")); if (!M.towers) { M.towers = 1; fs.writeFileSync(mf, JSON.stringify(M)); } }
fs.writeFileSync(target, JSON.stringify(keep));
console.log(id, data.elements.length, 'OSM-Elemente,', keep.length, 'Türme ->', target); for (const t of keep.slice(0, 40)) console.log('  ', t.n || '(ohne Namen)', t.h, 'm, LoD2', t.base, t.s);
