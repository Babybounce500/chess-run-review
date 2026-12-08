// Sehenswürdigkeiten aus den eigenen Guide-Seiten des Nutzers (GUIDE-*.html, Array LOCATIONS) in die Städte übernehmen.
// Schreibt je Stadt data/<stadt>/sights.json bzw. data/<stadt>.sights.json: Name, Lage im Spiel, Symbol, Text, Bild (Wikimedia Commons).
// node tools/import-guides.mjs <guide.html> [weitere …]
import fs from 'node:fs';
import { CITIES } from './cities.mjs';
import { toUTM32 } from './utm.mjs';
const files = process.argv.slice(2); if (!files.length) throw new Error('Aufruf: node tools/import-guides.mjs GUIDE-….html …');
const all = [], GEO = fs.existsSync('data/sights-geo.json') ? JSON.parse(fs.readFileSync('data/sights-geo.json', 'utf8')) : {};   // genaue Lage aus tools/geocode-sights.mjs
for (const f of files) {
  const html = fs.readFileSync(f, 'utf8'), i = html.indexOf('const LOCATIONS = ['); if (i < 0) { console.log('kein LOCATIONS in', f); continue; }
  // Ende des Array-Literals: passende schließende Klammer suchen (Zeichenketten beachten)
  let k = html.indexOf('[', i), depth = 0, q = null;
  for (let j = k; j < html.length; j++) { const c = html[j]; if (q) { if (c === '\\') j++; else if (c === q) q = null; continue; } if (c === '"' || c === "'" || c === '`') q = c; else if (c === '[' || c === '{') depth++; else if (c === ']' || c === '}') { depth--; if (!depth) { k = [k, j + 1]; break; } } }
  const list = new Function('return ' + html.slice(k[0], k[1]))();   // reines Objekt-Literal aus der eigenen Guide-Datei
  // Keine Laden-, Café-, Bar- oder Restaurantnamen im Spiel (Grundsatz der Europe Edition)
  const SKIP = /kaffee|cafe|restaurant|bar|gastro|essen|shop/i, SKIPNAME = /gallery|café|cafe|\bbar\b|bistro|kitchen/i;
  for (const L of list) if (!SKIP.test(L.region || '') && !SKIPNAME.test(L.name) && Number.isFinite(L.lat) && Number.isFinite(L.lng)) all.push({ ...L, guide: f.split(/[\\/]/).pop() });
  console.log(f.split(/[\\/]/).pop(), list.length, 'Orte');
}
// Zusatzorte und Korrekturen (data/sights-extra.json + Wikipedia-Daten aus tools/wiki-sights.mjs)
if (fs.existsSync('data/sights-extra.json')) {
  const X = JSON.parse(fs.readFileSync('data/sights-extra.json', 'utf8')), W = fs.existsSync('data/sights-wiki.json') ? JSON.parse(fs.readFileSync('data/sights-wiki.json', 'utf8')) : {};
  for (const x of X) { const w = W[x.wiki] || {}, lat = w.lat ?? x.lat, lon = w.lon ?? x.lon;
    if (x.fix) { const L = all.find((l) => l.name === x.fix); if (!L) continue; if (!L.img && w.img) { L.img = w.img; L.page = w.page; } if (x.pos && Number.isFinite(lat)) { L.lat = lat; L.lng = lon; L.exact = 1; } }
    else if (Number.isFinite(lat)) all.push({ name: x.name, lat, lng: lon, exact: 1, icon: x.icon, desc: x.desc, img: w.img || '', page: w.page || '', type: 'extra', guide: 'extra' }); }
}
const idx = JSON.parse(fs.readFileSync('data/index.json', 'utf8'));
for (const id of Object.keys(idx)) {
  const C = CITIES[id]; if (!C) continue; const [E0, N0] = toUTM32(C.lat, C.lon), out = [], seen = new Set();
  for (const L of all) {
    const G = L.exact ? null : GEO[L.name], [E, N] = G && G.length ? toUTM32(G[0], G[1]) : toUTM32(L.lat, L.lng), x = Math.round((E - E0) * 10) / 10, z = Math.round(-(N - N0) * 10) / 10;
    if (Math.abs(x) > C.half - 20 || Math.abs(z) > C.half - 20 || seen.has(L.name)) continue; seen.add(L.name);
    const img = L.img || '', file = img.match(/\/commons\/thumb\/[0-9a-f]\/[0-9a-f]{2}\/([^/]+)\//)?.[1] || img.match(/\/commons\/[0-9a-f]\/[0-9a-f]{2}\/([^/?#]+)$/)?.[1];
    out.push({ name: L.name, x, z, icon: L.icon || '📍', type: L.type || '', desc: L.desc || '', img, page: L.page || (file ? 'https://commons.wikimedia.org/wiki/File:' + file : ''), secret: !!L.secret, guide: L.guide });
  }
  const target = idx[id] === 'chunked' ? `data/${id}/sights.json` : `data/${id}.sights.json`;
  fs.writeFileSync(target, JSON.stringify(out)); console.log(id, out.length, 'Sehenswürdigkeiten ->', target);
}
