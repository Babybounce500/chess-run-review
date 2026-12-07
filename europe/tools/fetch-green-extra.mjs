// Zusätzliche Grünflächen aus OSM (© OpenStreetMap-Mitwirkende, ODbL), die die Hauptabfrage nicht hatte: Wiesen (z. B. Rheinwiesen),
// Grasland, Gebüsch, Wald, Kleingärten, Friedhöfe, Acker; auch Multipolygone. Ergänzt meta.green (Kachel-Städte) bzw. <stadt>.json.green.
// node tools/fetch-green-extra.mjs duesseldorf
import fs from 'node:fs';
import { CITIES } from './cities.mjs';
import { toUTM32 } from './utm.mjs';
const id = process.argv[2] || 'duesseldorf', C = CITIES[id], HALF = C.half;
const [E0, N0] = toUTM32(C.lat, C.lon), proj = (g) => { const [E, N] = toUTM32(g.lat, g.lon); return [Math.round((E - E0) * 10) / 10, Math.round(-(N - N0) * 10) / 10]; };
const dLat = HALF / 111320, dLon = HALF / (111320 * Math.cos(C.lat * Math.PI / 180)), bb = [C.lat - dLat, C.lon - dLon, C.lat + dLat, C.lon + dLon].map((v) => v.toFixed(5)).join(',');
const q = `[out:json][timeout:120][maxsize:67108864];(
  nwr["landuse"~"^(meadow|allotments|cemetery|farmland|village_green|orchard|flowerbed)$"](${bb});
  nwr["natural"~"^(grassland|scrub|wood|heath)$"](${bb});
  nwr["leisure"~"^(park|garden|nature_reserve)$"]["type"="multipolygon"](${bb});
  relation["landuse"~"^(grass|forest|recreation_ground)$"](${bb});
)->.all;.all out geom;way(r.all);out geom;`;   // Mitgliedswege extra, weil Relationen sonst teils ohne Geometrie kommen
const UA = { 'User-Agent': 'monolith-europe-prototype/0.1', 'Content-Type': 'application/x-www-form-urlencoded' };
let data = null;
for (let a = 0; a < 40 && !data; a++) { for (const url of ['https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass-api.de/api/interpreter']) {
  try { const r = await fetch(url, { method: 'POST', headers: UA, body: 'data=' + encodeURIComponent(q) }); const t = await r.text(); if (r.ok && t.startsWith('{')) { data = JSON.parse(t); break; } console.log(url, r.status); } catch (e) { console.log(url, String(e).slice(0, 80)); } }
  if (!data) await new Promise((r) => setTimeout(r, 15000)); }
if (!data) throw new Error('Overpass nicht erreichbar');
if (process.env.DUMP) fs.writeFileSync(process.env.DUMP, JSON.stringify(data));
// Douglas-Peucker
function simplify(pts, eps) { if (pts.length < 4) return pts; const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
  while (st.length) { const [a, b] = st.pop(); let md = 0, mi = -1; const [ax, az] = pts[a], [bx, bz] = pts[b], L = Math.hypot(bx - ax, bz - az) || 1e-9; for (let i = a + 1; i < b; i++) { const d = Math.abs((bx - ax) * (az - pts[i][1]) - (ax - pts[i][0]) * (bz - az)) / L; if (d > md) { md = d; mi = i; } } if (md > eps) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
  return pts.filter((_, i) => keep[i]); }
// Ringe aus Wegstücken zusammensetzen (Multipolygone)
function joinRings(ways) { const rings = [], open = ways.map((w) => w.slice()); while (open.length) { let r = open.shift(); let grown = true;
  while (grown && !(r.length > 3 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1])) { grown = false; const end = r[r.length - 1];
    for (let i = 0; i < open.length; i++) { const w = open[i], s = w[0], e = w[w.length - 1]; if (s[0] === end[0] && s[1] === end[1]) { r = r.concat(w.slice(1)); } else if (e[0] === end[0] && e[1] === end[1]) { r = r.concat(w.slice(0, -1).reverse()); } else continue; open.splice(i, 1); grown = true; break; } }
  if (r.length > 3) rings.push(r); } return rings; }
const kindOf = (t) => (t.natural === 'wood' || t.landuse === 'forest' || t.landuse === 'orchard') ? 1 : 0;
const wayGeom = new Map(); for (const e of data.elements) if (e.type === 'way' && e.geometry) wayGeom.set(e.id, e.geometry);
const add = [];
for (const e of data.elements) { const t = e.tags || {}; let rings = []; if (!e.tags || !Object.keys(e.tags).length) continue;   // reine Mitgliedswege
  if (e.type === 'way' && e.geometry) rings = [e.geometry.map(proj)];
  else if (e.type === 'relation' && e.members) rings = joinRings(e.members.filter((m) => m.type === 'way' && m.role !== 'inner').map((m) => m.geometry || wayGeom.get(m.ref)).filter(Boolean).map((g) => g.map(proj)));
  for (let r of rings) { if (r.length < 4) continue; if (r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) r = r.slice(0, -1);
    // auf den Kartenausschnitt beschränken (grob: Punkte klemmen)
    r = r.map((p) => [Math.max(-HALF, Math.min(HALF, p[0])), Math.max(-HALF, Math.min(HALF, p[1]))]);
    const s = simplify(r, 1.2); if (s.length >= 3) add.push({ k: kindOf(t), p: s, x: 1 }); } }
const file = fs.existsSync(`data/${id}/meta.json`) ? `data/${id}/meta.json` : `data/${id}.json`, D = JSON.parse(fs.readFileSync(file));
D.green = D.green.filter((g) => !g.x).concat(add);
fs.writeFileSync(file, JSON.stringify(D));
console.log(id, data.elements.length, 'OSM-Elemente,', add.length, 'zusätzliche Grünflächen ->', file, (fs.statSync(file).size / 1e6).toFixed(1), 'MB');
