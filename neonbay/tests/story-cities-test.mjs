// Geschichte in Kronhafen und Sol Seco ohne Browser: node tests/story-cities-test.mjs [kronhafen|solseco] [Auftragskennungen ...]
// Ein automatischer Spieler spielt alle Aufgaben nur über Eingaben durch, je Aufgabe Neuladen mitten drin, Abbrechen, Neustart.
import { createWorld } from '../src/world.js';
import { CITIES } from '../src/cities/index.js';
import { createState, step, serialize, restore } from '../src/sim.js';
import { createLife } from '../src/life.js';
import { QUESTS, questById, kindOf, isOpen, startQuest, abortQuest, retryQuest, beginStory, chapterOf, nextMain, stepsOf, MOVING, arcOf, arcIds, freshStory, currentArc } from '../src/story/engine.js';
import { createBot, tickBot, playQuest, interact } from './bot.mjs';
import { DT } from '../src/config.js';

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 700) : '')); } return !!cond; };
const section = (t) => console.log('\n' + t);
const args = process.argv.slice(2), cityArg = ['kronhafen', 'solseco'].includes(args[0]) ? args.shift() : null, only = args;
const WANT = { cars: 14, peds: 26 };

// Spielstand, wie er nach dem Ende der Geschichte davor aussieht (mit den Wahlen eines Durchgangs)
function storyBefore(city, scenario) {
  const s = freshStory();
  for (const a of ['neonbay', 'kronhafen']) { if (a === city) break; for (const id of arcIds(arcOf(a))) s.done[id] = true; }
  Object.assign(s, { ending: scenario.ending, trust: scenario.trust, nia: scenario.nia, choices: { ...scenario.choices }, money: 500, helpers: [] });
  if (city === 'solseco') { s.endings.kronhafen = 2; s.choices.m63 = 'sicher'; s.choices.m72 = 'warten'; s.keepsakes.push('Fietes Boje'); }
  s.paints.push('gold'); return s;
}
const SCENARIOS = [
  { name: 'Ende 1, Spott, Yusuf, Absicht', ending: 1, trust: 35, nia: 1, choices: { m13: 'absicht', m22: 'bezahlt', m31: 'spott', m41: 'yusuf', m51: 'ruhig' } },
  { name: 'Ende 3, Respekt, Hendrik, ehrlich', ending: 3, trust: 60, nia: 6, choices: { m13: 'ehrlich', m22: 'umsonst', m31: 'respekt', m41: 'hilft', m51: 'wecken' } }
];

function accept(world, bot, q) {
  const st = bot.st; let t = 0; st.quest = null;
  bot.pick = (line) => { const i = line.choice.findIndex((c) => c.quest === q.id || c.accept === true); return i >= 0 ? i : 0; };
  while (!(st.quest && st.quest.id === q.id)) {
    if (st.talk) tickBot(bot); else step(world, st, interact(bot, q.giver)).forEach((e) => bot.events.push(e));
    bot.ticks++; t += DT; if (t > 300) return false;
  }
  bot.pick = null; return true;
}
const place = (st) => (st.quest ? [st.quest.id, st.quest.step, st.mode] : null);

for (const city of cityArg ? [cityArg] : ['kronhafen', 'solseco']) {
  const world = createWorld(CITIES[city]), arc = arcOf(city);
  const list = QUESTS.filter((q) => (q.city || 'neonbay') === city && (!only.length || only.includes(q.id)));
  const mains = arcIds(arc).map(questById);
  // Reihenfolge: Hauptmissionen nach Kapitel, Nebenaufgaben und Rennen vor der Hauptmission ihres Kapitels
  const order = []; for (const m of mains) { for (const q of list.filter((q) => kindOf(q) !== 'main' && q.chapter === m.chapter && !order.includes(q) && !q.hidden)) order.push(q); if (list.includes(m)) order.push(m); }
  for (const scenario of (only.length ? SCENARIOS.slice(0, 1) : SCENARIOS)) {
    section(`${CITIES[city].name} · ${scenario.name}`);
    const story = storyBefore(city, scenario), st = createState(world); st.story = story;
    createLife(world, st, WANT, 11);
    const bot = createBot(world, st), checkpoints = {};
    for (const id of (process.env.PRE || '').split(',').filter(Boolean)) story.done[id] = true;
    if (city === 'kronhafen') {
      story.next = { city: 'kronhafen', quest: 'm61' };
      beginStory(world, st); ok('Ankunft: m61 beginnt nach der Reise von selbst', st.quest && st.quest.id === 'm61' && !story.next, [st.quest && st.quest.id, story.next]);
    } else { story.next = { city: 'solseco', quest: 'm91' }; beginStory(world, st); ok('Ankunft: m91 beginnt nach der Reise von selbst', st.quest && st.quest.id === 'm91' && !story.next); }
    ok('Bogen ist offen, Geschichte läuft', currentArc(story) && currentArc(story).city === city, currentArc(story) && currentArc(story).city);
    let total = 0, trust0 = story.trust;
    for (const q of order) {
      st.weather = world.map.theme;
      if (!(st.quest && st.quest.id === q.id)) {
        checkpoints[q.id] = serialize(st);
        if (!process.env.FORCE && !isOpen(story, q)) { ok(q.id + ' ist freigeschaltet', false, [chapterOf(story, city), nextMain(story, city) && nextMain(story, city).id]); continue; }
        if (!accept(world, bot, q)) { ok(`${q.id} ${q.title}: beim Auftraggeber (${q.giver}) annehmbar`, false, [st.mode, Math.round(st.player.x), Math.round(st.player.z)]); startQuest(world, st, q.id); }
      } else checkpoints[q.id] = serialize(st);
      if (process.env.TRACE) console.log('    > ' + q.id);
      bot.fails.length = 0; bot.events.length = 0; bot.backs = 0;
      let ls = -1; const t = playQuest(bot, 1000, (b) => { if (process.env.STEPLOG && b.st.quest && b.st.quest.step !== ls) { ls = b.st.quest.step; console.log('      Ziel ' + ls + ' ' + stepsOf(b.st)[ls].type + ' bei ' + Math.round(b.ticks / 60) + ' s, Spieler ' + Math.round(b.st.player.x) + ',' + Math.round(b.st.player.z) + ' ' + b.st.mode + ', Auto ' + Math.round(b.st.car.x) + ',' + Math.round(b.st.car.z)); } return b.fails.length >= 4; });
      const done = t !== null && !st.quest;
      ok(`${q.id} ${q.title}: durchgespielt (${t === null ? 'Zeitlimit' : t.toFixed(0) + ' s'}${bot.fails.length ? ', ' + bot.fails.length + '× gescheitert' : ''})`, done && (q.race ? !!story.best[q.id] : !!story.done[q.id]), { p: place(st), fails: bot.fails.slice(0, 3) });
      if (bot.fails.length) console.log('    ' + bot.fails.slice(0, 4).join(' | '));
      if (!done) { story.done[q.id] = true; abortQuest(world, st); }
      story.done[q.id] = true; total += t || 0; st.car.damage = 0;
      if (st.car.borrowed) st.car.borrowed = null;
    }
    console.log(`    Spielzeit des automatischen Spielers: ${(total / 60).toFixed(0)} min, Vertrauen ${trust0} -> ${story.trust}, Geld ${story.money}`);
    if (!only.length) {
      ok('alle Hauptmissionen erledigt', arcIds(arc).every((i) => story.done[i]));
      ok(`Ende ${city} gespeichert`, city === 'solseco' ? story.endings.solseco >= 1 : story.endings.kronhafen >= 1 && story.next && story.next.city === 'solseco' && story.next.quest === 'm91', [story.endings, story.next]);
      if (city === 'kronhafen') ok('Brücke nach Sol Seco: Vertrauen gesichert', story.arcTrust.kronhafen > 0 && story.trust >= 35, [story.arcTrust, story.trust]);
      if (city === 'solseco') ok('Lack Wachtgold, Sandglas oder Rennwagen freigeschaltet', story.paints.includes('wachtgold'), story.paints);
      ok('Spielstand überlebt Speichern und Laden', (() => { const back = restore(world, JSON.parse(JSON.stringify(serialize(st)))); return !!back && back.story.done.m61 === story.done.m61 && JSON.stringify(back.story.endings) === JSON.stringify(story.endings); })());
    }

    if (!process.env.NORELOAD && (!only.length || process.env.RELOAD)) {
      section(`${CITIES[city].name}: Neuladen mitten in jeder Aufgabe, dann zu Ende spielen`);
      for (const q of order) {
        const saved = checkpoints[q.id]; if (!saved) continue;
        let s2 = restore(world, JSON.parse(JSON.stringify(saved))); if (!s2) { ok(q.id + ': Checkpoint lädt', false); continue; }
        createLife(world, s2, WANT, 77); delete s2.story.done[q.id]; startQuest(world, s2, q.id);
        let b2 = createBot(world, s2); const mid = Math.floor(stepsOf(s2).length / 2); let inMid = 0;
        playQuest(b2, 700, (b) => { if (b.st.quest && b.st.quest.step >= mid && !b.st.talk) inMid += DT; return inMid > 3; });
        if (!s2.quest) { startQuest(world, s2, q.id); b2 = createBot(world, s2); playQuest(b2, 4); }
        if (!s2.quest) { ok(q.id + ': Aufgabe ist so kurz, dass sie in 4 s fertig ist (Neuladen nicht nötig)', true); continue; }
        const at = s2.quest.step, data = JSON.parse(JSON.stringify(serialize(s2))), back = restore(world, data);
        const moving = MOVING.has(stepsOf(s2)[at].type);
        if (!ok(`${q.id}: Neuladen behält Ziel ${at + 1}/${stepsOf(s2).length} (${stepsOf(s2)[at].type})`, back && back.quest && back.quest.id === q.id && back.quest.step === at && (moving ? true : Math.hypot(back.player.x - s2.player.x, back.player.z - s2.player.z) < 3 || back.mode === 'car'), back && back.quest && [back.quest.id, back.quest.step])) continue;
        createLife(world, back, WANT, 91); b2 = createBot(world, back);
        const t = playQuest(b2, 1000, (b) => b.fails.length >= 4);
        ok(`${q.id}: nach dem Neuladen zu Ende gespielt${b2.fails.length ? ' (' + b2.fails.length + '× gescheitert)' : ''}`, t !== null && !back.quest, { p: place(back), fails: b2.fails.slice(0, 3) });
      }
      section(`${CITIES[city].name}: Abbrechen und Neustart nach Scheitern`);
      const badAbort = [], badRetry = [], badTime = [];
      for (const q of order) {
        const saved = checkpoints[q.id]; if (!saved) continue;
        const s2 = restore(world, JSON.parse(JSON.stringify(saved))); createLife(world, s2, WANT, 3);
        const run = () => { startQuest(world, s2, q.id); const b = createBot(world, s2); for (let i = 0; i < 500; i++) tickBot(b); return b; };
        run(); if (!s2.quest) continue;
        abortQuest(world, s2);
        if (s2.quest || s2.actors.length || Object.keys(s2.cast).length || s2.talk || s2.car.borrowed || s2.life.closed) badAbort.push([q.id, s2.actors.length, !!s2.car.borrowed]);
        for (let i = 0; i < 90; i++) step(world, s2, {});
        run(); const start = JSON.parse(JSON.stringify(s2.quest.cp0));
        s2.talk = null; s2.quest.vars.left = 0.01; s2.quest.vars.count = 0;
        for (let i = 0; i < 10 && !s2.quest.failed; i++) { s2.talk = null; step(world, s2, {}); }
        if (!s2.quest.failed) retryQuest(world, s2);
        let ticks = 0; while (s2.quest && s2.quest.failed && ticks < 400) { step(world, s2, {}); ticks++; }
        if (ticks * DT > 2.0) badTime.push([q.id, ticks * DT]);
        if (!s2.quest || s2.quest.step !== 0 || Math.hypot(s2.quest.cp.car.x - start.car.x, s2.quest.cp.car.z - start.car.z) > 0.1) badRetry.push([q.id, place(s2)]);
        abortQuest(world, s2);
      }
      ok('Abbrechen räumt alles auf', badAbort.length === 0, badAbort);
      ok('Neustart führt an den Missionsanfang', badRetry.length === 0, badRetry);
      ok('Neustart in höchstens zwei Sekunden', badTime.length === 0, badTime);
    }
  }
}
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
