// Mehrere Rohdaten-Ausschnitte (Overpass, Breite/Länge) zu einem vereinen, doppelte Elemente (Typ+ID) nur einmal.
// node tools/merge-raw.mjs duesseldorf-gesamt duesseldorf duesseldorf-naht duesseldorf-sued
import fs from 'node:fs';
const [id, ...parts] = process.argv.slice(2); if (!id || !parts.length) throw new Error('Aufruf: node tools/merge-raw.mjs <ziel> <teil> …');
const seen = new Map(); let osm3s = null;
for (const p of parts) { const r = JSON.parse(fs.readFileSync(`data/${p}.raw.json`, 'utf8')); osm3s = osm3s || r.osm3s; let n = 0; for (const e of r.elements) { const k = e.type + e.id; if (!seen.has(k)) { seen.set(k, e); n++; } } console.log(p, r.elements.length, 'Elemente,', n, 'neu'); }
fs.writeFileSync(`data/${id}.raw.json`, JSON.stringify({ parts, osm3s, elements: [...seen.values()] }));
console.log(id, seen.size, 'Elemente', (fs.statSync(`data/${id}.raw.json`).size / 1e6).toFixed(1), 'MB');
