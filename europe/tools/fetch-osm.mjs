// Lädt Rohdaten (Straßen, Gebäude, Wasser, Grün, Bahn) für einen Ausschnitt von OpenStreetMap (Overpass). node tools/fetch-osm.mjs koeln
// Es gehen nur Koordinatenfenster ins Netz. Daten: © OpenStreetMap-Mitwirkende, ODbL.
import fs from 'node:fs';
import { CITIES } from './cities.mjs';
const id = process.argv[2] || 'koeln', C = CITIES[id]; if (!C) throw new Error('Unbekannte Stadt ' + id);
const dLat = C.half / 111320, dLon = C.half / (111320 * Math.cos(C.lat * Math.PI / 180));
const bbox = [C.lat - dLat, C.lon - dLon, C.lat + dLat, C.lon + dLon].map((v) => v.toFixed(6)).join(',');
// Große Städte: in Teilfenster von höchstens ~1,5 km aufteilen (Overpass-Grenzen), Ergebnisse nach Typ+ID zusammenführen
if (process.env.BOX) { /* eigene Fenster lat0,lon0,lat1,lon1[;…] */ }
const parts = process.env.BOX ? 0 : Math.max(1, Math.ceil(C.half * 2 / (C.part || 1500))), boxes = [];
if (process.env.BOX) boxes.push(...process.env.BOX.split(';').filter(Boolean));   // mehrere Fenster mit ; getrennt
for (let i = 0; i < parts; i++) for (let j = 0; j < parts; j++) { const la0 = C.lat - dLat + 2 * dLat * i / parts, lo0 = C.lon - dLon + 2 * dLon * j / parts; boxes.push([la0, lo0, la0 + 2 * dLat / parts, lo0 + 2 * dLon / parts].map((v) => v.toFixed(6)).join(',')); }
// NRW: keine OSM-Gebäude abfragen, die kommen aus den Landesdaten (LoD2) - Abfrage bleibt leicht
const Q = (bbox) => `[out:json][timeout:60][maxsize:67108864];(
  way["highway"](${bbox});
${C.nrw ? '' : `way["building"](${bbox});
  relation["building"](${bbox});`}
  way["natural"="water"](${bbox});
  relation["natural"="water"](${bbox});
  way["waterway"="riverbank"](${bbox});
  way["leisure"~"park|garden|pitch"](${bbox});
  way["landuse"~"grass|forest|recreation_ground"](${bbox});
  way["railway"~"rail|tram|light_rail|subway"](${bbox});
  way["man_made"="bridge"](${bbox});
  way["bridge"="yes"]["highway"](${bbox});
  node["natural"="tree"](${bbox});

);out geom;`;
const endpoints = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
// Overpass unter Last: kurze Zeit- und Größengrenze (werden bevorzugt angenommen), vor jedem Versuch freie Plätze abfragen
const UA = { 'User-Agent': 'monolith-europe-prototype/0.1' }, sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
async function freeSlot(url) {   // nur der Hauptserver meldet seinen Status: >0 frei, <0 = Sekunden bis frei
  try { const s = await (await fetch(url.replace('/interpreter', '/status'), { headers: UA })).text(); const m = /(\d+) slots? available now/.exec(s); if (m) return +m[1]; const w = [...s.matchAll(/in (\d+) seconds/g)].map((x) => +x[1]); return w.length ? -Math.min(...w) : 0; } catch (e) { return 1; }
}
async function load(q) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const url = endpoints[attempt % endpoints.length];
    if (url.includes('overpass-api.de')) { const s = await freeSlot(url); if (s <= 0) await sleep(s < 0 ? -s + 2 : 10); }
    try {
      const r = await fetch(url, { method: 'POST', headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) });
      const txt = await r.text();
      if (r.ok && txt.startsWith('{')) { const j = JSON.parse(txt); if (j.remark && /runtime error/.test(j.remark)) { console.log(url, 'Abbruch:', j.remark.slice(0, 80)); } else return j; }
      else console.log(url, r.status, txt.startsWith('{') ? '' : 'keine JSON-Antwort');
    } catch (e) { console.log(url, String(e.message).slice(0, 80)); }
    await sleep(Math.min(60, 8 + attempt * 3));
  }
  return null;
}
const seen = new Map(); let data = null; const partDir = 'data/_osm-parts'; fs.mkdirSync(partDir, { recursive: true });
for (const [i, b] of boxes.entries()) {
  const pf = `${partDir}/${id}-${C.nrw ? 'nb' : 'all'}-${boxes.length}-${i}.json`; let part = fs.existsSync(pf) ? JSON.parse(fs.readFileSync(pf, 'utf8')) : null;   // fortsetzbar: fertige Teile liegen schon da
  if (!part) { part = await load(Q(b)); if (!part) { console.error('Kein Download möglich für Teil', i, '- erneut starten setzt hier fort'); process.exit(1); } fs.writeFileSync(pf, JSON.stringify(part)); if (boxes.length > 1) await sleep(2); }
  for (const e of part.elements) seen.set(e.type + e.id, e); data = { osm3s: part.osm3s, elements: [...seen.values()] };
  console.log('  Teil', i + 1, '/', boxes.length, part.elements.length, 'Elemente');
}
fs.writeFileSync(`data/${id}.raw.json`, JSON.stringify({ bbox, center: [C.lat, C.lon], osm3s: data.osm3s, elements: data.elements }));
const n = {}; for (const e of data.elements) { const k = e.tags && (e.tags.building ? 'building' : e.tags.highway ? 'highway' : e.tags.natural || e.tags.waterway || e.tags.leisure || e.tags.landuse || e.tags.railway || e.tags.man_made || 'other'); n[k] = (n[k] || 0) + 1; }
console.log(id, data.elements.length, 'Elemente', JSON.stringify(n), fs.statSync(`data/${id}.raw.json`).size, 'Bytes');
