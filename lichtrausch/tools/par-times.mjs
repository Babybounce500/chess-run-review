// Richtzeiten je Runde neu messen (guter Testfahrer ohne Aufrüstung) und in src/tracks.js eintragen: node tools/par-times.mjs
import fs from 'node:fs';
import { RACE_TRACKS, getTrack } from '../src/tracks.js';
import { createRace } from '../src/race.js';
import { proBot, runRace } from '../tests/bots.mjs';
const file = new URL('../src/tracks.js', import.meta.url);
let src = fs.readFileSync(file, 'utf8');
for (const d of RACE_TRACKS) {
  const times = ['ace', 'daredevil', 'clean'].map((p) => { const r = createRace({ track: getTrack(d.id), mode: 'time', laps: d.laps, player: { name: 'T', stats: {} } }); runRace(r, proBot(p), 500); return r.result.time; });
  const lap = Math.min(...times) / d.laps, par = [1.05, 1.12, 1.25].map((k) => +(lap * k).toFixed(1));
  console.log(d.id, 'Bestlauf', Math.min(...times).toFixed(1), 's, Richtzeit je Runde', par.join(' / '));
  src = src.replace(new RegExp("(id: '" + d.id + "'.*?)(par: \[[^\]]*\], )?(theme:)", 's'), (m, a, b, c) => a.replace(/par: \[[^\]]*\], /, '') + 'par: [' + par.join(', ') + '], ' + c);
}
fs.writeFileSync(file, src);
