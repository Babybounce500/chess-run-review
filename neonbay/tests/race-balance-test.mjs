// Rennbalance: ein guter Bot gewinnt knapp, ein schwacher Bot und ein untätiger Spieler nicht. node tests/race-balance-test.mjs [Rennen ...]
// Gegner werden von Stadt zu Stadt schneller (Neon Bay < Kronhafen < Sol Seco), Gummiband, Zeitlimit, Gold nur mit Zeit.
import { createWorld } from '../src/world.js';
import { CITIES } from '../src/cities/index.js';
import { createState, step } from '../src/sim.js';
import { createLife } from '../src/life.js';
import { RACES, QUESTS, stepsOf, testJump, startQuest, freshStory, questById } from '../src/story/engine.js';
import { createBot, tickBot } from './bot.mjs';
import { raceCourse, DIFFICULTY, rubberBand, raceLimit, recordRace } from '../src/story/race.js';
import { DT } from '../src/config.js';

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 500) : '')); } return !!cond; };
const section = (t) => console.log('\n' + t);
const only = process.argv.slice(2);
const worlds = {}; const worldOf = (c) => (worlds[c] = worlds[c] || createWorld(CITIES[c]));
const cityOf = (r) => r.city || 'neonbay';

// Ein Rennen fahren. mode: 'good' (schnell, überholt), 'weak' (langsam, vorsichtig), 'idle' (gibt kein Gas)
function run(r, mode) {
  const world = worldOf(cityOf(r)), st = createState(world); st.story = freshStory(); createLife(world, st, { cars: 10, peds: 10 }, 5);
  const host = r.hidden ? QUESTS.find((q) => q.steps.some((x) => x.type === 'race' && x.race === r.id)) : null;
  startQuest(world, st, host ? host.id : r.id);
  if (host) testJump(world, st, stepsOf(st).findIndex((x) => x.type === 'race'));
  const bot = createBot(world, st); bot.pick = () => 0;
  if (mode === 'good') { bot.raceTop = 32; bot.raceGrip = 1.3; } else { bot.raceTop = 22; bot.raceGrip = 1.0; }
  let t = 0, done = null, fail = null, margin = null;
  const limit = raceLimit(r, raceCourse(world, r).path.len) + 20;
  while (st.quest && t < limit) {
    const V = st.quest.vars;
    if (V && V.course && V.count <= 0) { const rv = st.actors.filter((c) => c.actor.role === 'rival'); margin = Math.min(...rv.map((c) => (c.actor.finish ? -1 : (V.course.path.len - c.actor.s) / Math.max(c.actor.v, 9)))); }   // Vorsprung auf den nächsten Gegner in Sekunden (ca.)
    const events = mode === 'idle' && !st.talk ? step(world, st, {}) : tickBot(bot);   // der Untätige klickt nur die Gespräche weiter
    for (const e of events) { if (e.type === 'raceDone') done = e; if (e.type === 'fail') fail = e.reason; }
    t += DT; if (st.quest && st.quest.failed) break;
  }
  return { done, margin, fail: fail || (st.quest && st.quest.failed && st.quest.failed.reason) || null, t, story: st.story, limit };
}

section('Schwierigkeitsstufen');
ok('Gegnertempo-Faktoren steigen von Stadt zu Stadt (1,0 / 1,12 / 1,22 relativ zu Neon Bay, leicht angezogen)', DIFFICULTY.neonbay.pace < DIFFICULTY.kronhafen.pace && DIFFICULTY.kronhafen.pace < DIFFICULTY.solseco.pace && DIFFICULTY.kronhafen.pace / DIFFICULTY.neonbay.pace > 1.05 && DIFFICULTY.solseco.pace / DIFFICULTY.neonbay.pace > 1.15, DIFFICULTY);
ok('Kurventempo und Beschleunigung der Gegner steigen ebenfalls', DIFFICULTY.neonbay.skill < DIFFICULTY.kronhafen.skill && DIFFICULTY.kronhafen.skill < DIFFICULTY.solseco.skill && DIFFICULTY.neonbay.accel <= DIFFICULTY.kronhafen.accel && DIFFICULTY.kronhafen.accel < DIFFICULTY.solseco.accel);
ok('Zeitlimits werden enger (gleiche Strecke)', raceLimit({ city: 'neonbay' }, 2000) > raceLimit({ city: 'kronhafen' }, 2000) && raceLimit({ city: 'kronhafen' }, 2000) > raceLimit({ city: 'solseco' }, 2000));
const nb = RACES.filter((r) => !r.hidden && cityOf(r) === 'neonbay'), kh = RACES.filter((r) => !r.hidden && cityOf(r) === 'kronhafen'), ss = RACES.filter((r) => !r.hidden && cityOf(r) === 'solseco');
const top = (rs, c) => Math.max(...rs.map((r) => Math.max(...r.rivals))) * DIFFICULTY[c].pace;
ok('schnellster Gegner (Basis mal Faktor): Neon Bay < Kronhafen < Sol Seco', top(nb, 'neonbay') < top(kh, 'kronhafen') && top(kh, 'kronhafen') < top(ss, 'solseco'), [top(nb, 'neonbay'), top(kh, 'kronhafen'), top(ss, 'solseco')]);
ok('mehr Gegner in den späteren Rennen (Sol Seco sr3 hat die meisten, Kronhafen kr3 mehr als kr1)', RACES.find((r) => r.id === 'sr3').rivals.length >= 6 && RACES.find((r) => r.id === 'kr3').rivals.length > RACES.find((r) => r.id === 'kr1').rivals.length);
ok('Gummiband: führt der Spieler weit, holen Gegner auf; liegen sie vorn, bremsen sie nie ganz ab', Object.values(DIFFICULTY).every((d) => rubberBand(d.rubber, -300) > 1.05 && rubberBand(d.rubber, 300) >= 0.9 && rubberBand(d.rubber, 300) < 1 && rubberBand(d.rubber, 0) === 1));
ok('Gummiband ist in Sol Seco am wirksamsten (Abstand kürzer, Gegner bremsen weniger)', rubberBand(DIFFICULTY.solseco.rubber, -60) > rubberBand(DIFFICULTY.neonbay.rubber, -60) && rubberBand(DIFFICULTY.solseco.rubber, 120) > rubberBand(DIFFICULTY.neonbay.rubber, 120));
ok('Belohnungen steigen: Preisgeld-Faktor Neon Bay < Kronhafen < Sol Seco', Math.max(...nb.map((r) => r.prize || 1)) < Math.min(...kh.map((r) => r.prize || 1)) && Math.max(...kh.map((r) => r.prize || 1)) < Math.min(...ss.map((r) => r.prize || 1)));
ok('Gold-Zeitvorgabe in allen Rennen von Kronhafen und Sol Seco', [...kh, ...ss].every((r) => r.goldTime > 20));
{
  const story = freshStory(); const rec = recordRace(story, 'kr1', { time: 200, place: 1 });
  ok('Platz 1 mit zu lahmer Zeit gibt nur Silber', rec.medal === 2 && story.best.kr1.medal === 2, story.best.kr1);
  const rec2 = recordRace(story, 'kr1', { time: 60, place: 1 });
  ok('Platz 1 in Gold-Zeit gibt Gold', rec2.medal === 1 && story.best.kr1.medal === 1, story.best.kr1);
  const s2 = freshStory(); recordRace(s2, 'r1', { time: 500, place: 1 });
  ok('Neon Bay hat keine Gold-Zeitvorgabe (bleibt wie bisher)', s2.best.r1.medal === 1);
}

section('Guter Bot (schnell, überholt): gewinnt knapp');
const good = {};
for (const r of RACES) {
  if (only.length && !only.includes(r.id)) continue;
  const res = run(r, 'good'); good[r.id] = res; const d = res.done;
  ok(`${r.id} ${r.title}: Platz 1${d ? ' in ' + d.time.toFixed(1) + ' s' : ''}`, d && d.place === 1, [d && d.place, res.fail]);
  if (r.goldTime && d) ok(`${r.id}: Gold-Zeit ${r.goldTime} s erreicht (Bot ${d.time.toFixed(1)} s)`, d.time <= r.goldTime && d.medal === 1, [d.time, d.medal]);
  if (d && cityOf(r) === 'neonbay') ok(`${r.id}: Neon Bay bleibt gut machbar (Vorsprung ca. ${res.margin === null ? '?' : res.margin.toFixed(1)} s, höchstens 45 s)`, res.margin !== null && res.margin <= 45, res.margin);
  if (d && cityOf(r) !== 'neonbay') {
    ok(`${r.id}: knapper Sieg (Vorsprung ca. ${res.margin === null ? '?' : res.margin.toFixed(1)} s, höchstens 8 s)`, d.place === 1 && res.margin !== null && res.margin <= 8, res.margin);
    ok(`${r.id}: Zeitlimit ${Math.round(res.limit - 20)} s liegt über der Bot-Zeit, aber unter dem 3,6-Fachen`, d.time < res.limit - 20 && res.limit - 20 < d.time * 3.6, [d.time, res.limit]);
  }
}

section('Schwacher Bot (langsam, vorsichtig): verliert in den späteren Städten');
let weakLoss = { kronhafen: 0, solseco: 0 }, weakTotal = { kronhafen: 0, solseco: 0 };
for (const r of [...kh, ...ss]) {
  if (only.length && !only.includes(r.id)) continue;
  const res = run(r, 'weak'), p = res.done ? res.done.place : 99; weakTotal[cityOf(r)]++; if (p > 1) weakLoss[cityOf(r)]++;
  console.log(`    ${r.id}: schwacher Bot wird Platz ${p === 99 ? '-' : p} (${res.done ? res.done.time.toFixed(1) + ' s' : res.fail})`);
}
if (!only.length) {
  ok('schwacher Bot verliert in mindestens 2 von 3 Rennen in Kronhafen', weakLoss.kronhafen >= 2, weakLoss);
  ok('schwacher Bot verliert in allen Rennen von Sol Seco', weakLoss.solseco === weakTotal.solseco, weakLoss);
}

section('Untätiger Spieler verliert');
for (const id of (only.length ? only : ['r1', 'kr1', 'sr1'])) {
  const r = RACES.find((x) => x.id === id); if (!r) continue;
  const res = run(r, 'idle');
  ok(`${id}: wer nur dasteht, kommt nicht ins Ziel (${res.fail || (res.done && 'Platz ' + res.done.place)})`, !res.done && !!res.fail, [res.fail, res.t]);
}
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
