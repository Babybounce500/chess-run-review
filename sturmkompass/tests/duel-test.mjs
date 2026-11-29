// Prüft die Kampflogik mit Spielweisen: faules Dauerdrücken darf nicht gewinnen, aufmerksames Spielen schon.
//   node tests/duel-test.mjs
import { createDuel, command, step, LEVELS } from '../duel/sim.js';

let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? '  -> ' + JSON.stringify(x) : '')); } };
const DT = 1 / 60;
function play(level, bot, n = 200) {
  let w = 0, time = 0, hang = 0;
  for (let i = 0; i < n; i++) {
    const s = createDuel(i * 7919 + 11, level), mem = {};
    for (let k = 0; k < 60 * 180 && !s.over; k++) { const c = bot(s, k, mem); if (c) command(s, c); step(s, DT); s.events.length = 0; }
    if (!s.over) hang++; if (s.over === 'gewonnen') w++; time += s.t;
  }
  return { siege: Math.round(w / n * 100), dauer: Math.round(time / n), offen: hang };
}
const mash = (c) => (s, k) => (k % 6 === 0 ? c : null);
const random = (s, k) => (k % 12 === 0 ? ['hieb', 'wucht', 'hoch', 'mitte', 'weg'][(k / 12 * 7 + s.rng) % 5 | 0] : null);
// aufmerksam: reagiert nach Reaktionszeit auf die angekündigte Linie, schlägt in Lücken zu
const skilled = (react, slip) => (s, k, mem) => {
  const f = s.foe, y = s.you, a = f.act;
  if (a && !a.done) {
    if (mem.line !== a.line || mem.act !== a) { mem.act = a; mem.line = a.line; mem.seen = a.t; mem.sloppy = ((s.rng % 100) / 100) < slip; }
    const left = a.wind - a.t;
    if (a.t - mem.seen >= react && left <= 0.16 && !mem.sloppy) return a.line === 'stich' ? 'weg' : a.line;
    return null;
  }
  if (f.stagger > 0.3) return y.st > 32 && y.combo === 0 ? 'wucht' : 'hieb';
  if (a && a.done) return 'hieb';
  return !a && y.st > 80 && k % 90 === 0 ? 'hieb' : null;
};
for (const level of Object.keys(LEVELS)) {
  const r = { hieb: play(level, mash('hieb')), wucht: play(level, mash('wucht')), weg: play(level, mash('weg')), parade: play(level, mash('hoch')), zufall: play(level, random), gut: play(level, skilled(0.26, 0.12)), mittel: play(level, skilled(0.4, 0.3)) };
  console.log(level, JSON.stringify(Object.fromEntries(Object.entries(r).map(([n, v]) => [n, v.siege + '% / ' + v.dauer + 's']))));
  ok(level + ': kein Duell hängt', Object.values(r).every((v) => v.offen === 0 || v === r.weg || v === r.parade), r);
  ok(level + ': nur Ausweichen oder nur Parieren gewinnt nie', r.weg.siege === 0 && r.parade.siege === 0, [r.weg, r.parade]);
  const limit = { matrose: 55, maat: 20, kapitaen: 5 }[level];
  ok(level + ': Dauerdrücken auf Hieb oder Wucht gewinnt selten (höchstens ' + limit + ' %)', r.hieb.siege <= limit && r.wucht.siege <= limit, [r.hieb, r.wucht]);
  ok(level + ': wahlloses Drücken gewinnt selten', r.zufall.siege <= limit, r.zufall);
  const need = { matrose: 95, maat: 85, kapitaen: 60 }[level];
  ok(level + ': aufmerksames Spiel gewinnt meist (mindestens ' + need + ' %)', r.gut.siege >= need, r.gut);
  ok(level + ': ein Duell dauert zwischen 10 und 90 Sekunden', r.gut.dauer >= 10 && r.gut.dauer <= 90, r.gut);
}
const s = createDuel(5, 'maat');
ok('Unbekannte Eingaben werden ignoriert', command(s, 'x') === false && command(s, undefined) === false);
ok('Ohne Ausdauer kein Zug', (() => { s.you.st = 3; return command(s, 'hieb') === false; })());
const a = createDuel(42, 'kapitaen'), b = createDuel(42, 'kapitaen');
for (let k = 0; k < 900; k++) { for (const q of [a, b]) { if (k % 40 === 0) command(q, 'hieb'); step(q, DT); } }
ok('Gleicher Startwert, gleicher Verlauf', JSON.stringify(a) === JSON.stringify(b));
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
