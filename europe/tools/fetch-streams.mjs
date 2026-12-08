// Flüsse und Bäche als Linien aus OSM (© OpenStreetMap-Mitwirkende, ODbL): Düssel mit ihren Armen, Kittelbach, Altrhein-Bäche …
// Der Rhein selbst ist schon Fläche. Unterirdische Abschnitte (verrohrt) werden ausgelassen.
// node tools/fetch-streams.mjs <fensterstadt> <ziel1> [ziel2 …]   ->  meta.streams [{ n, w, p }] in jeder Zielkarte
import fs from 'node:fs';
import { CITIES } from './cities.mjs';
import { toUTM32 } from './utm.mjs';
const [win, ...targets] = process.argv.slice(2), C = CITIES[win];
const dLat = C.half / 111320, dLon = C.half / (111320 * Math.cos(C.lat * Math.PI / 180)), bb = [C.lat - dLat, C.lon - dLon, C.lat + dLat, C.lon + dLon].map((v) => v.toFixed(5)).join(',');
const q = `[out:json][timeout:90];way["waterway"~"^(river|stream|canal)$"](${bb});out geom;`;
const UA = { 'User-Agent': 'europe-edition-prototype/1.0' }, sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
const cache = `data/_osm-parts/${win}-streams.json`; let j = fs.existsSync(cache) ? JSON.parse(fs.readFileSync(cache, 'utf8')) : null;
for (let a = 0; !j && a < 30; a++) {
  const url = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'][a % 3];
  try { const r = await fetch(url, { method: 'POST', headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) }); const t = await r.text(); if (r.ok && t.startsWith('{')) { j = JSON.parse(t); fs.writeFileSync(cache, t); } else console.log(url, r.status); } catch (e) { console.log(url, String(e.message).slice(0, 60)); }
  if (!j) await sleep(Math.min(60, 10 + a * 4));
}
if (!j) { console.error('kein Download'); process.exit(1); }
const ways = j.elements.filter((e) => e.geometry && e.tags && !e.tags.tunnel && e.tags.layer !== '-1' && !/^Rhein$/.test(e.tags.name || ''));
console.log(ways.length, 'Wasserläufe:', [...new Set(ways.map((e) => e.tags.name).filter(Boolean))].join(', '));
for (const id of targets) {
  const T = CITIES[id], [E0, N0] = toUTM32(T.lat, T.lon), H = T.half + 200, mf = `data/${id}/meta.json`, meta = JSON.parse(fs.readFileSync(mf, 'utf8'));
  meta.streams = [];
  for (const e of ways) {
    const p = e.geometry.map((g) => { const [E, N] = toUTM32(g.lat, g.lon); return [Math.round((E - E0) * 10) / 10, Math.round(-(N - N0) * 10) / 10]; });
    if (!p.some((q) => Math.abs(q[0]) < H && Math.abs(q[1]) < H)) continue;
    const t = e.tags, w = num(t.width) || (t.waterway === 'river' ? 9 : t.waterway === 'canal' ? 8 : /Düssel/.test(t.name || '') ? 6 : 3);
    meta.streams.push({ n: t.name || '', w: Math.min(w, 20), p });
  }
  fs.writeFileSync(mf, JSON.stringify(meta)); console.log(id, meta.streams.length, 'Wasserläufe');
}
function num(s) { const v = parseFloat(String(s || '').replace(',', '.')); return Number.isFinite(v) ? v : null; }
