// Spielstände ohne Browser: node tests/save-test.mjs
// Drei Plätze, alte Fassung, kaputte und feindliche Daten, gesperrter/voller Speicher, Export und Import,
// Neuladen mitten in Aufgabe und Rennen.
import { createWorld, isFree } from '../src/world.js';
import { createState, step, serialize, restore, SAVE_VERSION } from '../src/sim.js';
import { createSaves, slotKey, checksum, SLOTS } from '../src/save.js';
import { startQuest, answer, actions, MAIN, QUESTS } from '../src/story/engine.js';
import { createLife } from '../src/life.js';
import { carPenetration } from '../src/vehicles.js';
import { createRng } from '../src/rng.js';
import { SEED, SPECS, specOf } from '../src/config.js';
import { createBot, playQuest, walkInput } from './bot.mjs';

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 600) : '')); } return !!cond; };
const section = (t) => console.log('\n' + t);
const world = createWorld(SEED);
const memory = (init = {}, opt = {}) => { const m = new Map(Object.entries(init)); return { map: m, get: (k) => { if (opt.blocked) throw new Error('SecurityError'); return m.has(k) ? m.get(k) : null; }, set: (k, v) => { if (opt.blocked) throw new Error('SecurityError'); if (opt.full && opt.full()) throw new Error('QuotaExceededError'); m.set(k, String(v)); return true; }, del: (k) => { if (opt.blocked) throw new Error('SecurityError'); m.delete(k); } }; };
// Fortgeschrittener Stand zum Prüfen
function rich() {
  const st = createState(world);
  Object.assign(st.story, { trust: 71, money: 640, vehicle: 'van', paint: 'gold', paints: ['standard', 'gold'], keepsakes: ['Fietes Boje'], map: true, thanks: 2 });
  for (const q of MAIN.slice(0, 7)) st.story.done[q.id] = true;
  Object.assign(st.story.done, { s1: true, r1: true });
  st.story.choices = { m13: 'ehrlich', m22: 'umsonst' };
  st.story.best.r1 = { time: 41.25, place: 2, medal: 2 };
  st.car.type = 'van'; st.car.paint = '#e8b83c';
  return st;
}

section('Plätze und Inhalt');
{
  const store = memory(), saves = createSaves(world, store), st = rich();
  ok('Speicher nutzbar, Platz 1 aktiv, alles leer', saves.works() && saves.slot() === 1 && [1, 2, 3].every((n) => saves.load(n).empty));
  ok('Speichern gelingt', saves.save(st, 1, 1000));
  const back = saves.load(1).state;
  ok('Fortschritt vollständig zurück', back && JSON.stringify(back.story) === JSON.stringify(st.story), back && [back.story, st.story]);
  ok('Fahrzeug, Lack, Position und Tageszeit zurück', back.car.type === 'van' && back.car.paint === '#e8b83c' && Math.abs(back.car.x - st.car.x) < 0.01 && Math.abs(back.player.x - st.player.x) < 0.01 && back.weather === 'night', [back.car, back.weather]);
  const other = createState(world); other.story.money = 5; saves.save(other, 2, 2000); saves.select(3); saves.save(createState(world), 3);
  ok('drei Plätze unabhängig', saves.load(1).state.story.money === 640 && saves.load(2).state.story.money === 5 && saves.load(3).state.story.money === 0 && saves.slot() === 3);
  ok('alle Schlüssel beginnen mit neonbay_', [...store.map.keys()].every((k) => k.startsWith('neonbay_')), [...store.map.keys()]);
  ok('gewählter Platz bleibt nach Neustart', createSaves(world, store).slot() === 3);
  const i = saves.info(1); ok('Übersicht nennt Kapitel, Mission, Vertrauen, Geld', i.chapter === 3 && i.mission.startsWith('3.2') && i.trust === 71 && i.money === 640, i);
  saves.remove(2); ok('Platz löschen', saves.load(2).empty && !saves.load(1).empty);
}

section('Alter Spielstand (Phase 1)');
{
  const st = createState(world); st.car.damage = 22; st.odometer = 1234;
  const old = { v: 1, seed: world.seed, mode: 'car', p: [st.car.x, st.car.z, st.car.h], car: [20, 184.6, 1.57, 22], parked: st.parked.map((c) => [c.x, c.z, c.h]), km: 1234 };
  const saves = createSaves(world, memory({ neonbay_save: JSON.stringify(old) })), r = saves.load();
  ok('Phase-1-Stand wird geladen', r.state && r.migrated && r.state.mode === 'car' && Math.abs(r.state.car.x - 20) < 0.01 && r.state.car.damage === 22 && r.state.odometer === 1234);
  ok('Geschichte beginnt frisch', r.state && r.state.story.trust === 50 && !r.state.quest);
  saves.save(r.state); const again = saves.load();
  ok('danach in neuer Fassung gespeichert', again.state && !again.migrated && Math.abs(again.state.car.x - 20) < 0.01);
}

section('Gesperrter und voller Speicher');
{
  let saves, threw = false;
  try { saves = createSaves(world, memory({}, { blocked: true })); saves.works(); saves.load(); saves.save(rich()); saves.select(2); saves.info(1); saves.remove(1); saves.exportText(); saves.keepBroken(); } catch (e) { threw = e.message; }
  ok('gesperrter Speicher: nichts wirft', !threw, threw);
  ok('gesperrt wird erkannt', saves.works() === false && saves.save(rich()) === false && saves.load().empty);
  let full = false; const store = memory({}, { full: () => full }), s2 = createSaves(world, store), a = rich(); s2.save(a, 1);
  full = true; const b = rich(); b.story.money = 9999;
  ok('voller Speicher: Speichern meldet Fehlschlag', s2.save(b, 1) === false && s2.works() === false);
  ok('voller Speicher: alter Stand bleibt lesbar', s2.load(1).state.story.money === 640);
  const r = s2.importText((full = false, s2.exportText(1)), 2); full = true; ok('Import in vollen Speicher: verständliche Meldung', r.ok && /voll oder gesperrt/.test(s2.importText(s2.exportText(1), 3).error));
  ok('Schreiben ohne Wirkung wird erkannt', createSaves(world, { get: () => null, set: () => true, del() {} }).save(rich()) === false);
}

section('Export und Import');
{
  const saves = createSaves(world, memory()), st = rich(); saves.save(st, 1, 5000);
  const text = saves.exportText(1);
  ok('Export ist ein Text', typeof text === 'string' && text.startsWith('NEONBAY1:'), text && text.slice(0, 40));
  const other = createSaves(world, memory());
  ok('Import auf anderem Gerät', other.importText('  ' + text.replace(/(.{60})/g, '$1\n') + '\n', 2).ok);
  ok('importierter Stand gleich', JSON.stringify(other.load(2).state.story) === JSON.stringify(st.story) && other.info(2).at === 5000);
  ok('Umlaute überstehen den Weg', checksum('Krümel') !== checksum('Krumel'));
  const bad = ['', 'hallo', 'NEONBAY1:', 'NEONBAY1:00000000:abc', text.slice(0, -30), text.slice(0, 40) + 'A' + text.slice(41), 'NEONBAY1:' + 'x'.repeat(300000), null, 42, {}];
  const results = bad.map((t) => other.importText(t, 1));
  ok('kaputte Texte werden mit Meldung abgelehnt', results.every((r) => !r.ok && typeof r.error === 'string') && other.load(1).empty, results);
}

section('Kaputte und feindliche Daten');
{
  const st = rich(); startQuest(world, st, 'm23'); const good = JSON.parse(JSON.stringify(serialize(st)));
  const rng = createRng(4), junk = [null, true, -1, 1e308, NaN, '', 'x', '<img src=x onerror=alert(1)>', [], [1, 2], {}, { a: 1 }, 'constructor', '__proto__', 'x'.repeat(2000)];
  const paths = [];
  const walk = (o, p) => { for (const k of Object.keys(o)) { paths.push([...p, k]); if (o[k] && typeof o[k] === 'object') walk(o[k], [...p, k]); } };
  walk(good, []);
  let threw = [], badState = [], loaded = 0;
  for (let i = 0; i < 4000; i++) {
    const d = structuredClone(good);
    for (let n = 0; n <= i % 3; n++) { const path = paths[Math.floor(rng() * paths.length)]; let o = d; for (let k = 0; k < path.length - 1 && o && typeof o === 'object'; k++) o = o[path[k]]; if (o && typeof o === 'object') { if (rng() < 0.15) delete o[path.at(-1)]; else o[path.at(-1)] = structuredClone(junk[Math.floor(rng() * junk.length)]); } }
    const saves = createSaves(world, memory({ neonbay_save: JSON.stringify(d) }));
    try {
      const r = saves.load();
      if (!r.state) continue;
      loaded++; const s = r.state;
      for (let t = 0; t < 12; t++) { if (s.talk) answer(world, s, 0, []); else step(world, s, { gas: 1, steer: 0.5, use: t === 3, alt: t === 5 }); }
      saves.info(1); saves.exportText(1);
      const sane = Number.isFinite(s.car.x + s.car.z + s.player.x + s.player.z + s.story.trust + s.story.money) && s.story.trust >= 0 && s.story.trust <= 100 && (!s.car.type || SPECS[s.car.type]) && Object.keys(s.story.done).every((k) => QUESTS.some((q) => q.id === k));
      if (!sane) badState.push([i, s.car, s.story]);
    } catch (e) { threw.push([i, e.message, e.stack.split('\n')[1]]); }
  }
  console.log(`    4000 verfälschte Stände, ${loaded} davon (bereinigt) geladen`);
  ok('verfälschte Stände werfen nie', threw.length === 0, threw.slice(0, 4));
  ok('geladene Stände sind immer in Ordnung', badState.length === 0, badState.slice(0, 2));
  const texts = ['{', 'null', '[]', '"x"', '{"v":2}', '{"v":99,"seed":1}', 'x'.repeat(100000), '{"__proto__":{"polluted":1},"v":2}'];
  ok('Unsinn gilt als beschädigt', texts.every((t) => createSaves(world, memory({ neonbay_save: t })).load().broken) && ({}).polluted === undefined);
  const hostile = { ...good, story: { ...good.story, done: { __proto__x: true, constructor: true, m11: true }, trust: 9e9, money: -5, vehicle: 'panzer', paint: '<b>', choices: { m13: 'x', evil: 'y' }, helpers: ['toString', 'greta'] } };
  const h = restore(world, hostile);
  ok('fremde Werte fallen weg', h && Object.keys(h.story.done).join() === 'm11' && h.story.trust === 100 && h.story.money === 0 && h.story.vehicle === 'wacht' && h.story.paint === 'standard' && !h.story.choices.evil && h.story.helpers.join() === 'greta', h && h.story);
  const keep = createSaves(world, memory({ neonbay_save: '{kaputt' })); keep.keepBroken(1); keep.save(createState(world), 1);
  ok('beschädigter Stand wird beiseitegelegt', keep.load(1).state);
  const wall = world.buildings[0], inWall = restore(world, { ...good, quest: { ...good.quest, cp: { ...good.quest.cp, car: { ...good.quest.cp.car, x: (wall.x0 + wall.x1) / 2, z: (wall.z0 + wall.z1) / 2 } } } });
  ok('Standort in einer Wand: Aufgabe wird verworfen, Spiel läuft', inWall && !inWall.quest && carPenetration(world, inWall.car.x, inWall.car.z, inWall.car.h, null, specOf(inWall.car)) < 0.03);
}

section('Neuladen mitten in Mission und Rennen');
{
  const store = memory(), saves = createSaves(world, store);
  let st = createState(world); createLife(world, st, { cars: 12, peds: 20 }, 8);
  startQuest(world, st, 'm11'); let bot = createBot(world, st);
  playQuest(bot, 200, (b) => b.st.quest.step === 2 && b.st.quest.vars.done && b.st.quest.vars.done.filter(Boolean).length === 1);
  saves.save(st); let back = saves.load().state;
  ok('Mission: Ziel und Teilfortschritt bleiben', back && back.quest.id === 'm11' && back.quest.step === 2 && back.quest.vars.done.filter(Boolean).length === 1 && Math.hypot(back.car.x - st.car.x, back.car.z - st.car.z) < 0.05, back && back.quest);
  createLife(world, back, { cars: 12, peds: 20 }, 9); bot = createBot(world, back); ok('Mission nach dem Neuladen beendbar', playQuest(bot, 200) !== null && back.story.done.m11);
  st = back; startQuest(world, st, 'r1'); bot = createBot(world, st); playQuest(bot, 100, (b) => b.st.quest.vars.gate >= 2);
  saves.save(st); back = saves.load().state;
  ok('Rennen: nach dem Neuladen neu am Start', back && back.quest && back.quest.id === 'r1' && back.quest.vars.gate === 0 && back.quest.vars.count > 0 && back.actors.length === 3, back && back.quest);
  createLife(world, back, { cars: 12, peds: 20 }, 10); bot = createBot(world, back);
  ok('Rennen nach dem Neuladen beendbar, Bestzeit gespeichert', playQuest(bot, 300) !== null && back.story.best.r1 && saves.save(back) && saves.load().state.story.best.r1.time === back.story.best.r1.time, back.story.best);
  ok('Medaille gespeichert', saves.load().state.story.best.r1.medal === back.story.best.r1.medal);
}
section('Auto im Notfall leihen (außerhalb von Aufgaben), speichern, zurückgeben');
{
  const st = createState(world); st.story.done.m11 = true; createLife(world, st, { cars: 22, peds: 0 }, 21);
  const bot = createBot(world, st), trust = st.story.trust;
  let hailed = false, taken = false;
  for (let i = 0; i < 60 * 400 && !taken; i++) {
    const L = st.life, held = L.cars.find((c) => c.t.hail > 0);
    if (!held && i % 120 === 0) {                      // an den Straßenrand vor ein fahrendes Auto stellen
      for (const c of L.cars) { const x = c.x + Math.sin(c.h) * 14 - Math.cos(c.h) * 3.6, z = c.z + Math.cos(c.h) * 14 + Math.sin(c.h) * 3.6; if (c.t.v > 4 && !c.t.knocked && isFree(world, x, z, 0.5)) { st.player.x = x; st.player.z = z; break; } }
    }
    const a = actions(world, st); let input = {};
    if (a.primary && a.primary.kind === 'borrow') input = { use: true };
    else if (!held && a.secondary && a.secondary.kind === 'hail') { input = { alt: true }; hailed = true; }
    else if (held && held.t.v < 0.4) input = walkInput(bot, { x: held.x - Math.cos(held.h) * 1.9, z: held.z + Math.sin(held.h) * 1.9 }, true);
    step(world, st, input); taken = !!st.car.borrowed;
  }
  ok('Auto heranwinken und übernehmen', hailed && taken && st.mode === 'car' && !!st.stash && !!st.talk, [hailed, taken, st.mode]);
  while (st.talk) answer(world, st, 0, []);
  const saves = createSaves(world, memory()); saves.save(st); const back = saves.load().state;
  ok('geliehener Wagen und eigenes Auto bleiben gespeichert', back && back.car.borrowed && back.stash && Math.hypot(back.stash.x - st.stash.x, back.stash.z - st.stash.z) < 0.05, back && [back.car.borrowed, back.stash]);
  for (let i = 0; i < 120; i++) step(world, back, {});
  step(world, back, { alt: true });
  ok('Zurückgeben: wieder das eigene Auto, Dank vom Besitzer', !back.car.borrowed && !back.stash && !!back.talk && back.story.trust === trust + 1, [back.car.borrowed, back.story.trust]);
}
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
