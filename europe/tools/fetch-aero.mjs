// Flughafen aus OSM (© OpenStreetMap-Mitwirkende, ODbL): Start-/Landebahnen, Rollwege, Vorfeld, Parkpositionen.
// node tools/fetch-aero.mjs <stadt>   ->  meta.aero { runways: [{ ref, w, p }], taxi: [{ w, p }], aprons: [[x,z]…], stands: [{ x, z, h }] }
import fs from 'node:fs';
import { CITIES } from './cities.mjs';
import { toUTM32 } from './utm.mjs';
const id = process.argv[2], C = CITIES[id]; if (!C) throw new Error('Unbekannte Stadt ' + id);
const dLat = C.half / 111320, dLon = C.half / (111320 * Math.cos(C.lat * Math.PI / 180)), bb = [C.lat - dLat, C.lon - dLon, C.lat + dLat, C.lon + dLon].map((v) => v.toFixed(5)).join(',');
const q = `[out:json][timeout:90];(way["aeroway"~"^(runway|taxiway|apron|parking_position|taxilane)$"](${bb});node["aeroway"~"^(parking_position|gate)$"](${bb}););out geom;`;
const UA = { 'User-Agent': 'europe-edition-prototype/1.0' }, sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
const cache = `data/_osm-parts/${id}-aero.json`; let j = fs.existsSync(cache) ? JSON.parse(fs.readFileSync(cache, 'utf8')) : null;
for (let a = 0; !j && a < 30; a++) {
  const url = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'][a % 3];
  try { const r = await fetch(url, { method: 'POST', headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) }); const t = await r.text(); if (r.ok && t.startsWith('{')) { j = JSON.parse(t); fs.writeFileSync(cache, t); } else console.log(url, r.status); } catch (e) { console.log(url, String(e.message).slice(0, 60)); }
  if (!j) await sleep(Math.min(60, 10 + a * 4));
}
if (!j) { console.error('kein Download'); process.exit(1); }
const [E0, N0] = toUTM32(C.lat, C.lon), loc = (g) => { const [E, N] = toUTM32(g.lat, g.lon); return [Math.round((E - E0) * 10) / 10, Math.round(-(N - N0) * 10) / 10]; };
const num = (s) => { const v = parseFloat(String(s || '').replace(',', '.')); return Number.isFinite(v) ? v : null; };
const aero = { runways: [], taxi: [], aprons: [], stands: [] };
for (const e of j.elements) {
  const t = e.tags || {}, a = t.aeroway;
  if (e.type === 'node') { { const [x, z] = loc(e); aero.stands.push({ x, z, h: null, g: a === 'gate' ? 1 : 0 }); } continue; }
  if (!e.geometry) continue; const p = e.geometry.map(loc);
  if (a === 'runway') aero.runways.push({ ref: t.ref || '', w: Math.min(num(t.width) || 45, 60), p });
  else if (a === 'taxiway' || a === 'taxilane') aero.taxi.push({ w: Math.min(num(t.width) || (a === 'taxilane' ? 15 : 23), 40), p });
  else if (a === 'apron') aero.aprons.push(p);
  else if (a === 'parking_position' && p.length > 1) { const A = p[p.length - 2], B = p[p.length - 1]; aero.stands.push({ x: B[0], z: B[1], h: Math.round(Math.atan2(B[0] - A[0], B[1] - A[1]) * 1000) / 1000, g: 0, w: 1 }); }
}
// Gates nur, wenn keine Parkpositionen in der Nähe liegen; doppelte Punkte (<25 m) zusammenfassen
const st = []; for (const s of aero.stands.sort((a, b) => a.g - b.g)) if (!st.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 25)) st.push(s);
aero.stands = st.map((s) => ({ x: s.x, z: s.z, h: s.h, ...(s.g ? { g: 1 } : {}), ...(s.w ? { w: 1 } : {}) }));   // g: Gate am Terminal (Flugzeugmitte liegt davor), w: Haltepunkt am Ende einer Parkposition-Linie
const mf = `data/${id}/meta.json`, meta = JSON.parse(fs.readFileSync(mf, 'utf8')); meta.aero = aero; fs.writeFileSync(mf, JSON.stringify(meta));
console.log(id, 'Bahnen', aero.runways.map((r) => r.ref + ' ' + r.w + 'm').join(', '), '| Rollwege', aero.taxi.length, '| Vorfeld', aero.aprons.length, '| Parkpositionen', aero.stands.length);
