// Genaue Lage der Guide-Orte über die OSM-Ortssuche (Nominatim, max. 1 Anfrage/s): Treffer nur, wenn er höchstens 600 m vom Guide-Punkt liegt.
// Ergebnis: data/sights-geo.json { "<Name>": [lat, lon, "Fundstelle"] } – import-guides.mjs nimmt diese Lage statt der Guide-Koordinate.
// node tools/geocode-sights.mjs GUIDE-….html …   (bereits gefundene Namen werden übersprungen)
import fs from 'node:fs';
const CITY = { 'GUIDE-KOELN.html': 'Köln' }, file = 'data/sights-geo.json', cache = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), dist = (a, b, c, d) => Math.hypot((a - c) * 111320, (b - d) * 111320 * Math.cos(a * Math.PI / 180));
for (const f of process.argv.slice(2)) {
  const html = fs.readFileSync(f, 'utf8'), i = html.indexOf('const LOCATIONS = ['); let k = html.indexOf('[', i), depth = 0, q = null, end = 0;
  for (let j = k; j < html.length; j++) { const c = html[j]; if (q) { if (c === '\\') j++; else if (c === q) q = null; continue; } if (c === '"' || c === "'" || c === '`') q = c; else if (c === '[' || c === '{') depth++; else if (c === ']' || c === '}') { depth--; if (!depth) { end = j + 1; break; } } }
  const list = new Function('return ' + html.slice(k, end))(), town = CITY[f.split(/[\\/]/).pop()] || 'Düsseldorf';
  for (const L of list) {
    if (cache[L.name] || !Number.isFinite(L.lat)) continue;
    const base = L.name.replace(/[„“"]/g, ''), tries = [base.replace(/[()]/g, ''), base.split(/[(&–]/)[0].trim(), (base.match(/\(([^)]+)\)/) || [])[1]].filter((s, n, a) => s && a.indexOf(s) === n);
    let hit = null;
    for (const t of tries) {
      await sleep(1100);
      try { const r = await (await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=5&q=' + encodeURIComponent(t + ' ' + town), { headers: { 'User-Agent': 'europe-edition-prototype/1.0' } })).json();
        for (const x of r) { const d = dist(+x.lat, +x.lon, L.lat, L.lng); if (d < 600 && (!hit || d < hit.d)) hit = { lat: +x.lat, lon: +x.lon, d, src: x.class + '=' + x.type }; } } catch (e) { console.log('  Fehler', t, String(e).slice(0, 60)); }
      if (hit) break;
    }
    if (hit) { cache[L.name] = [Math.round(hit.lat * 1e6) / 1e6, Math.round(hit.lon * 1e6) / 1e6, hit.src]; console.log('ok ', L.name.padEnd(42), Math.round(hit.d) + ' m versetzt', hit.src); }
    else console.log('-- ', L.name, '(Guide-Koordinate bleibt)');
    fs.writeFileSync(file, JSON.stringify(cache, null, 1));
  }
}
