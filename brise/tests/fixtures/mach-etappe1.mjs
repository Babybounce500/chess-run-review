// Hat einmalig mit dem Stand von Etappe 1 (Commit d820dff) echte Spielstände erzeugt. NICHT neu ausführen.
import fs from 'node:fs';
import game from '../../content/index.js';
import { createState, act, choices } from '../../src/sim/engine.js';
import { serialize } from '../../src/sim/save.js';
import walk from '../walkthrough.mjs';
const out = [];
let s = act(game, createState(game), { t: 'intro' }).state;
out.push({ name: 'Anfang', save: serialize(s) });
walk.forEach((a, i) => { s = act(game, s, a).state; if (!s.dialog) out.push({ name: 'Schritt ' + (i + 1), save: serialize(s) }); });
out.at(-1).name = 'direkt nach dem Schlussbild';
// Ein Stand, in dem jede einmalige Frage gestellt, Sinnloses probiert und alle Tipps geholt wurden
s = act(game, createState(game), { t: 'intro' }).state;
const ask = (o, ids) => { s = act(game, s, { t: 'talk', o }).state; for (const c of ids) if (choices(game, s).some((x) => x.id === c)) s = act(game, s, { t: 'choose', c }).state; if (s.dialog) s = act(game, s, { t: 'choose', c: 'tschuess' }).state; };
ask('brodel', ['moewen', 'wer']); ask('fipsi', ['brodel', 'nuss', 'flasche', 'preis']); ask('barnaby', ['karte', 'rat']);
for (const o of ['netz', 'moewe', 'leuchtturm']) for (const t of ['look', 'talk']) s = act(game, s, { t, o }).state;
s = act(game, s, { t: 'use', o: 'taverne' }).state; ask('marenna', ['becher', 'vogel', 'geist']); ask('kiekser', ['nach', 'singen']);
s.tips = { brodel: 3, schluessel: 2, schuppen: 1, notiz: 3, lied: 3 };
out.push({ name: 'alle Fragen gestellt', save: serialize(s) });
fs.writeFileSync(new URL('./etappe1-saves.json', import.meta.url), JSON.stringify(out, null, 1));
console.log(out.length, 'Stände');
