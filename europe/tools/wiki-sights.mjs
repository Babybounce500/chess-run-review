// Bilder und Lage aus Wikipedia/Wikidata für data/sights-extra.json (eigene Zusatzorte und Bild-/Lagekorrekturen der Guide-Orte).
// Schreibt data/sights-wiki.json { "<Artikel>": { lat, lon, img, page } }. Danach import-guides.mjs laufen lassen.
// node tools/wiki-sights.mjs
import fs from 'node:fs';
const X = JSON.parse(fs.readFileSync('data/sights-extra.json', 'utf8')), file = 'data/sights-wiki.json', out = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
const UA = { headers: { 'User-Agent': 'europe-edition-prototype/1.0' } };
const titles = [...new Set(X.map((x) => x.wiki))].filter((t) => !out[t]);
for (let i = 0; i < titles.length; i += 20) {
  const part = titles.slice(i, i + 20), u = 'https://de.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', prop: 'coordinates|pageimages|pageprops', piprop: 'thumbnail|name', pithumbsize: '640', redirects: '1', titles: part.join('|') });
  const j = await (await fetch(u, UA)).json(), back = {}; for (const r of [...(j.query.normalized || []), ...(j.query.redirects || [])]) back[r.to] = back[r.from] || r.from;
  const ids = {};
  for (const p of Object.values(j.query.pages)) {
    if (p.missing !== undefined) continue; let t = p.title; while (back[t] && !part.includes(t)) t = back[t];
    const e = { img: p.thumbnail?.source || '', page: p.pageimage ? 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(p.pageimage) : '' };
    if (p.coordinates) { e.lat = p.coordinates[0].lat; e.lon = p.coordinates[0].lon; } else if (p.pageprops?.wikibase_item) ids[p.pageprops.wikibase_item] = t;
    out[t] = e;
  }
  if (Object.keys(ids).length) {   // fehlende Lage aus Wikidata (P625)
    const w = await (await fetch('https://www.wikidata.org/w/api.php?' + new URLSearchParams({ action: 'wbgetentities', format: 'json', props: 'claims', ids: Object.keys(ids).join('|') }), UA)).json();
    for (const [q, t] of Object.entries(ids)) { const c = w.entities?.[q]?.claims?.P625?.[0]?.mainsnak?.datavalue?.value; if (c) { out[t].lat = c.latitude; out[t].lon = c.longitude; } }
  }
}
fs.writeFileSync(file, JSON.stringify(out, null, 1));
for (const t of titles) console.log((out[t] ? (out[t].lat ? 'Lage ' : '---- ') + (out[t].img ? 'Bild ' : '---- ') : 'FEHLT     ') + t);
