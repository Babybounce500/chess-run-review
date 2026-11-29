// Spielstände für die Browser-Tests: echte Stände aus Etappe 1 und daraus abgeleitete Zwischenstände von Teil 2
import fs from 'node:fs';
import game from '../content/index.js';
import { act } from '../src/sim/engine.js';
import { parse, serialize } from '../src/sim/save.js';
export const alt = JSON.parse(fs.readFileSync(new URL('./fixtures/etappe1-saves.json', import.meta.url), 'utf8'));
export const nachSchlussbild = alt.find((f) => f.name === 'direkt nach dem Schlussbild').save;
// Ein Stand in Teil 2 an beliebiger Stelle
export function teil2Stand(scene, flags = [], inv = ['kompass']) {
  const s = act(game, parse(game, nachSchlussbild), { t: 'auto' }).state;
  s.scene = scene; s.spawn = Object.keys(game.scenes[scene].spawns).includes('weg') ? 'weg' : Object.keys(game.scenes[scene].spawns)[0];
  for (const f of flags) s.flags[f] = true;
  s.inv = inv; return serialize(s);
}
export const vorGefecht = () => teil2Stand('hafen', ['k.loeffel', 'k.vogel', 'k.schlaf', 'k.netz', 'saebel_fertig', 'karte_gesiegelt'], ['kompass', 'pfannensaebel', 'seekarte']);
