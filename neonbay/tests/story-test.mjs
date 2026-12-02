// Geschichte ohne Browser: node tests/story-test.mjs [Auftragskennungen ...]
// Ein automatischer Spieler spielt alle Aufträge nur über Eingaben durch, mit Verkehr und Passanten.
// Dazu je Auftrag: Neuladen mitten drin, Abbrechen, Neustart nach Scheitern.
import { createWorld, isFree } from '../src/world.js';
import { createState, step, serialize, restore } from '../src/sim.js';
import { createLife } from '../src/life.js';
import { QUESTS as ALL_QUESTS, MAIN, SIDE, RACES, questById, stepsOf, kindOf, isOpen, startQuest, abortQuest, retryQuest, talkTo, answer, beginStory, chapterOf, vehiclesOf, chooseVehicle, frozen, MOVING } from '../src/story/engine.js';
import { current, isChoice } from '../src/dialog.js';
import { endingOf, endingLines } from '../src/content/missions.js';
import { createBot, tickBot, playQuest, interact } from './bot.mjs';
import { SEED, DT } from '../src/config.js';
import { CITIES } from '../src/cities/index.js';

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 700) : '')); } return !!cond; };
const section = (t) => console.log('\n' + t);
const world = createWorld(CITIES.neonbay);
const WANT = { cars: 18, peds: 34 };
const only = process.argv.slice(2);

function fresh(seed = 5) { const st = createState(world); createLife(world, st, WANT, seed); return st; }
// Vom jetzigen Ort zur auftraggebenden Figur gehen/fahren und annehmen
function accept(bot, q) {
  const st = bot.st; let t = 0;
  st.quest = null;
  bot.pick = (line) => { const i = line.choice.findIndex((c) => c.quest === q.id || c.accept === true); return i >= 0 ? i : 0; };
  while (!(st.quest && st.quest.id === q.id)) {
    if (st.talk) tickBot(bot); else step(world, st, interact(bot, q.giver)).forEach((e) => bot.events.push(e));
    bot.ticks++; t += DT; if (t > 240) return false;
  }
  bot.pick = null; return true;
}
const place = (st) => (st.quest ? [st.quest.id, st.quest.step, st.mode] : null);

const QUESTS = ALL_QUESTS.filter((q) => (q.city || 'neonbay') === 'neonbay');
const order = ['m11', 's1', 's2', 'r1', 'm12', 'm13', 'm21', 's3', 's4', 'r2', 'm22', 'm23', 'm31', 's5', 's6', 'r3', 'm32', 'm33', 'm41', 's7', 's8', 'r4', 'm42', 'm43', 'm51', 'r5', 'm52', 'm53', 'm60'];

section('Aufbau');
ok('15 Hauptmissionen plus Brücke m60, 8 Nebenaufgaben, 5 Rennen in Neon Bay', MAIN.length === 16 && SIDE.length === 8 && RACES.filter((r) => !r.hidden && (r.city || 'neonbay') === 'neonbay').length === 5);
ok('jede Aufgabe steht im Prüfplan', QUESTS.every((q) => order.includes(q.id)) && order.length === QUESTS.length);

section('Durchspielen vom neuen Spiel bis zum Abspann (nur Eingaben)');
const checkpoints = {};                                 // Spielstand vor jeder Aufgabe, für die weiteren Prüfungen
{
  let st = fresh(); const bot = createBot(world, st);
  beginStory(world, st);
  ok('neues Spiel: 1.1 läuft', st.quest && st.quest.id === 'm11');
  let total = 0;
  for (const id of order) {
    const q = questById(id);
    if (only.length && !only.includes(id)) { st.story.done[id] = true; continue; }
    st.weather = ['evening', 'evening', 'blue', 'night', 'rain', 'storm'][chapterOf(st.story)];
    if (!(st.quest && st.quest.id === id)) {
      checkpoints[id] = serialize(st);
      if (!isOpen(st.story, q)) { ok(id + ' ist freigeschaltet', false, chapterOf(st.story)); continue; }
      if (!accept(bot, q)) { ok(id + ' ' + q.title + ': beim Auftraggeber annehmbar', false, [st.mode, st.player, st.car.x, st.car.z]); startQuest(world, st, id); }
    } else checkpoints[id] = serialize(st);
    if (process.env.TRACE) console.log('    > ' + id);
    bot.fails.length = 0; bot.events.length = 0; bot.backs = 0;
    const t = playQuest(bot, 900, (b) => b.fails.length >= 4);
    const done = t !== null && !st.quest;
    ok(`${id} ${q.title}: durchgespielt (${t === null ? 'Zeitlimit' : t.toFixed(0) + ' s'}${bot.fails.length ? ', ' + bot.fails.length + '× gescheitert' : ''})`, done && (q.race ? !!st.story.best[q.id] : !!st.story.done[id]), { place: place(st), fails: bot.fails, me: [st.mode, Math.round(st.player.x), Math.round(st.player.z)], car: [Math.round(st.car.x), Math.round(st.car.z)], vars: st.quest && st.quest.vars, backs: bot.backs });
    if (bot.fails.length) console.log('    ' + bot.fails.join(' | '));
    if (q.race && st.story.best[id]) console.log(`    Platz ${st.story.best[id].place}, Zeit ${st.story.best[id].time.toFixed(1)} s`);
    if (!done) { st.story.done[id] = true; abortQuest(world, st); }
    st.story.done[id] = true;
    total += t || 0;
    st.car.damage = 0;
  }
  console.log(`    Spielzeit des automatischen Spielers: ${(total / 60).toFixed(0)} min, Vertrauen ${st.story.trust}, Geld ${st.story.money}, Ende ${st.story.ending}`);
  if (!only.length) {
    ok('Abspann erreicht, Brücke nach Kronhafen offen', st.story.ending >= 1 && st.story.done.m53 && st.story.done.m60 && st.story.next && st.story.next.city === 'kronhafen' && st.story.next.quest === 'm61', st.story.next);
    ok('Vertrauen für Kronhafen nach dem Ende gesetzt', st.story.arcTrust.neonbay >= 0 && [30, 40, 50].includes(st.story.trust), [st.story.arcTrust, st.story.trust]);
    ok('Belohnungen: Geld, Farbe, Karte, Erinnerungsstück', st.story.money > 1000 && st.story.paints.includes('gold') && st.story.map && st.story.keepsakes.includes('Fietes Boje'), st.story);
    ok('Wahlen sind gespeichert', ['m13', 'm22', 'm31', 'm41', 'm51'].every((k) => st.story.choices[k]), st.story.choices);
    ok('alle vier Neon-Bay-Fahrzeuge frei (dazu das Taxi aus Kronhafen)', ['wacht', 'van', 'sport', 'kompakt'].every((v) => vehiclesOf(st.story).includes(v)) && vehiclesOf(st.story).includes('limo'), vehiclesOf(st.story));
    for (const type of ['van', 'sport', 'kompakt', 'wacht']) ok('Fahrzeugwechsel: ' + type, chooseVehicle(world, st, type) && (st.car.type || 'wacht') === type);
  }
}

section('Drei Enden und Helfer');
{
  const base = createState(world).story;
  ok('Vertrauen bestimmt das Ende', endingOf({ ...base, trust: 30 }) === 1 && endingOf({ ...base, trust: 60 }) === 2 && endingOf({ ...base, trust: 90 }) === 3);
  const a = JSON.stringify(endingLines({ ...base, trust: 30, choices: { m31: 'spott' }, helpers: [] })), b = JSON.stringify(endingLines({ ...base, trust: 90, choices: { m31: 'respekt', m41: 'hilft' }, helpers: ['malik', 'rosi'] }));
  ok('Wahlen ändern, wer in der Schlussszene hilft', !a.includes('"rasko"') && b.includes('"rasko"') && b.includes('"hendrik"') && b.includes('"rosi"'));
}

section('Neuladen mitten in jeder Aufgabe, dann zu Ende spielen');
for (const id of order) {
  if (process.env.NORELOAD) break;
  if (only.length && !only.includes(id)) continue;
  const q = questById(id), saved = checkpoints[id]; if (!saved) continue;
  let st = restore(world, JSON.parse(JSON.stringify(saved))); createLife(world, st, WANT, 77);
  st.story.done[id] = false; delete st.story.done[id];
  startQuest(world, st, id);
  let bot = createBot(world, st);
  const mid = Math.floor(stepsOf(st).length / 2);
  // bis ins mittlere Ziel spielen und noch drei Sekunden darin
  let inMid = 0;
  playQuest(bot, 600, (b) => { if (b.st.quest && b.st.quest.step >= mid && !b.st.talk) inMid += DT; return inMid > 3; });
  // kurze Aufgaben sind dann schon vorbei: noch einmal, mitten im ersten Ziel unterbrechen
  if (!st.quest) { startQuest(world, st, id); bot = createBot(world, st); playQuest(bot, 4); }
  if (!st.quest) { ok(id + ': Zwischenstand zum Neuladen erreicht', false); continue; }
  const at = st.quest.step, data = JSON.parse(JSON.stringify(serialize(st))), back = restore(world, data);
  const moving = MOVING.has(stepsOf(st)[at].type), want = moving ? data.quest.cp.car : { x: data.car[0], z: data.car[1] };
  const kept = !data.quest.keep || !data.quest.keep.done || JSON.stringify(back.quest.vars.done) === JSON.stringify(data.quest.keep.done);
  if (!ok(`${id}: Neuladen behält Ziel ${at + 1}/${stepsOf(st).length}, Standort und Teilfortschritt (${stepsOf(st)[at].type})`, back && back.quest && back.quest.id === id && back.quest.step === at && (moving ? Math.hypot(back.car.x - want.x, back.car.z - want.z) < 90 || back.actors.some((a) => Math.hypot(a.x - back.car.x, a.z - back.car.z) < 45) : Math.hypot(back.car.x - want.x, back.car.z - want.z) < 0.1) && kept, back && [back.quest, back.car.x, want.x])) continue;
  createLife(world, back, WANT, 91); bot = createBot(world, back);
  const t = playQuest(bot, 900, (b) => b.fails.length >= 4);
  ok(`${id}: nach dem Neuladen zu Ende gespielt${bot.fails.length ? ' (' + bot.fails.length + '× gescheitert)' : ''}`, t !== null && !back.quest, { place: place(back), fails: bot.fails });
}

section('Abbrechen und Neustart nach Scheitern (jede Aufgabe)');
{
  const badAbort = [], badRetry = [], badTime = [];
  for (const id of order) {
    const saved = checkpoints[id]; if (!saved) continue;
    const st = restore(world, JSON.parse(JSON.stringify(saved))); createLife(world, st, WANT, 3);
    const run = () => { startQuest(world, st, id); const bot = createBot(world, st); for (let i = 0; i < 600; i++) tickBot(bot); return bot; };
    run(); if (!st.quest) continue;
    abortQuest(world, st);
    if (st.quest || st.actors.length || Object.keys(st.cast).length || st.talk || st.car.borrowed || st.life.closed) badAbort.push([id, st.actors.length, !!st.car.borrowed]);
    for (let i = 0; i < 120; i++) step(world, st, {});
    const bot = run(); const start = JSON.parse(JSON.stringify(st.quest.cp0));
    // Scheitern erzwingen: Zeit ablaufen lassen oder neu beginnen
    st.talk = null; st.quest.vars.left = 0.01; st.quest.vars.count = 0;
    const events = []; for (let i = 0; i < 10 && !st.quest.failed; i++) { st.talk = null; events.push(...step(world, st, {})); }
    if (!st.quest.failed) { retryQuest(world, st); }
    let ticks = 0; while (st.quest && st.quest.failed && ticks < 400) { step(world, st, {}); ticks++; }
    if (ticks * DT > 2.0) badTime.push([id, ticks * DT]);
    if (!st.quest || st.quest.step !== 0 || Math.hypot(st.quest.cp.car.x - start.car.x, st.quest.cp.car.z - start.car.z) > 0.1) badRetry.push([id, place(st)]);
    abortQuest(world, st);
  }
  ok('Abbrechen räumt alles auf', badAbort.length === 0, badAbort);
  ok('Neustart führt an den Missionsanfang', badRetry.length === 0, badRetry);
  ok('Neustart in höchstens zwei Sekunden', badTime.length === 0, badTime);
}

section('Scheitern aus den Regeln heraus');
{
  const mk = (id) => { const st = restore(world, JSON.parse(JSON.stringify(checkpoints[id]))); createLife(world, st, WANT, 9); startQuest(world, st, id); return st; };
  const idle = (st, sec) => { const ev = []; for (let i = 0; i < sec / DT && !(st.quest && st.quest.failed); i++) { if (st.talk) { answer(world, st, 0, ev); continue; } ev.push(...step(world, st, {})); } return ev.find((e) => e.type === 'fail'); };
  const cases = [['m13', 100, 'Zeit'], ['m23', 60, 'verloren'], ['m51', 250, 'Zeit']];
  for (const [id, sec, word] of cases) { if (!checkpoints[id]) continue; const f = idle(mk(id), sec); ok(`${id}: Untätigkeit führt zum Scheitern (${word})`, f && f.reason.includes(word), f); }
  if (checkpoints.m12) {
    const st = mk('m12'); st.talk = null; st.quest.step = 0; const bot = createBot(world, st); playQuest(bot, 200, (b) => b.st.quest.step === 1);
    st.quest.vars.load = 45; const c = st.car; c.vx = Math.sin(c.h) * 0; st.mode = 'car';
    const wall = world.buildings.find((b) => b.type === 'shore'); c.x = (wall.x0 + wall.x1) / 2; c.z = wall.z1 + 8; c.h = Math.PI; c.vz = -22; c.vx = 0; st.quest.vars.load = 45;
    const f = idle(st, 5); ok('m12: harte Stöße verlieren die Ladung', f && f.reason.includes('Ladung'), f);
  }
}
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
