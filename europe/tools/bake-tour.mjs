// Altstadt-Tour (design/altstadt-tour.json) für das Spiel aufbereiten: Stationen in Kartenkoordinaten (UTM wie bake.mjs)
// node tools/bake-tour.mjs  ->  data/duesseldorf/altstadt-tour.json
import fs from 'node:fs';
import { toUTM32 } from './utm.mjs';
import { CITIES } from './cities.mjs';
import { bakeWalk } from './bake-walk.mjs';
const C = CITIES.duesseldorf || CITIES.find?.((c) => c.id === 'duesseldorf');
const [E0, N0] = toUTM32(C.lat, C.lon);
const proj = (lat, lon) => { const [E, N] = toUTM32(lat, lon); return [Math.round((E - E0) * 10) / 10, Math.round(-(N - N0) * 10) / 10]; };
const T = JSON.parse(fs.readFileSync('design/altstadt-tour.json', 'utf8'));
const sights = JSON.parse(fs.readFileSync('data/duesseldorf/sights.json', 'utf8'));
for (const s of T.stations) { const [x, z] = proj(s.lat, s.lon); s.x = x; s.z = z; const g = s.sight && sights.find((q) => q.name === s.sight); if (g) s.dSight = Math.round(Math.hypot(g.x - x, g.z - z)); delete s.sources; }
const R = bakeWalk(T, proj, C.half, C.chunk); for (const s of T.stations) delete s.via; console.log('Fußweg', R.len, 'm,', R.n, 'Punkte,', R.cuts.length, 'Durchgänge, gestreift:', JSON.stringify(R.pushed)); for (const c of R.cuts) console.log('  Durchgang', JSON.stringify(c));
fs.writeFileSync('data/duesseldorf/altstadt-tour.json', JSON.stringify(T));
console.log(T.stations.map((s) => s.id + ' ' + s.x + ',' + s.z + (s.dSight !== undefined ? ' (Abstand zur Sehenswürdigkeit ' + s.dSight + ' m)' : '')).join('\n'));
