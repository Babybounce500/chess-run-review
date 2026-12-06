// Minispiele als Aufgaben: slalom, timing, photo, collect, memory (neue Ziel-Arten in src/story/steps.js).
//   node tests/minigames-test.mjs [Aufgabe ...]
// Logik der Ziel-Arten (mit nachgebauter Schnittstelle), Durchlauf durch den automatischen Spieler (nur Eingaben),
// Wiederholbarkeit, Bestzeit/Medaille, Speichern und Laden mitten in der Aufgabe.
import { createWorld } from '../src/world.js';
import { CITIES } from '../src/cities/index.js';
import { createState, step, serialize, restore } from '../src/sim.js';
import { createLife } from '../src/life.js';
import { QUESTS, questById, startQuest, stepsOf, freshStory, offersOf, press, actions, answer, MOVING, isOpen, SIDE, ARCS, arcIds } from '../src/story/engine.js';
import { sanitizeStory } from '../src/story/validate.js';
import { STEPS } from '../src/story/steps.js';
import { pathProject, pathAt } from '../src/roadnet.js';
import { homeSpot } from '../src/places.js';
import { placeOnRoad } from '../src/story/cars.js';
import { current, isChoice } from '../src/dialog.js';
import { createBot, tickBot, playQuest } from './bot.mjs';
import { DT } from '../src/config.js';

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 600) : '')); } return !!cond; };
const section = (t) => console.log('\n' + t);
const only = process.argv.slice(2);
const worlds = {}; const worldOf = (c) => (worlds[c] = worlds[c] || createWorld(CITIES[c]));
const NEW_TYPES = ['slalom', 'timing', 'photo', 'collect', 'memory'];
const minis = QUESTS.filter((q) => q.mini && (!only.length || only.includes(q.id)));

// Aufgabe beginnen: Spieler steht beim Auftraggeber (wie nach dem Annehmen), eigener Wagen daneben
function begin(id, { life = true, story } = {}) {
  const q = questById(id), world = worldOf(q.city), st = createState(world); st.story = story || freshStory();
  if (life) createLife(world, st, { cars: 10, peds: 12 }, 7);
  const h = homeSpot(world, q.giver); st.mode = 'foot'; st.player.x = h.x; st.player.z = h.z; placeOnRoad(world, st, st.car, h.x + 8, h.z + 8);
  startQuest(world, st, id); return { q, world, st };
}
// Nachgebaute Schnittstelle für einzelne Ziel-Arten
function stub(world, st) { return { world, st, events: [], done: false, failed: null, opened: null, complete() { this.done = true; }, fail(r) { this.failed = r; }, open(lines, end) { this.opened = { lines, end }; }, cast() {} }; }
const bestOf = (st, id) => st.story.best[id];

section('Aufbau');
{
  const used = new Set(QUESTS.filter((q) => q.mini).flatMap((q) => q.steps.map((s) => s.type)).filter((t) => NEW_TYPES.includes(t)));
  ok('mindestens vier neue Ziel-Arten sind angelegt (' + NEW_TYPES.join(', ') + ')', NEW_TYPES.filter((t) => STEPS[t] && STEPS[t].init).length >= 4 && NEW_TYPES.every((t) => STEPS[t]));
  ok('jede neue Ziel-Art wird von mindestens einer Nebenaufgabe benutzt', NEW_TYPES.every((t) => used.has(t)), [...used]);
  for (const city of ['kronhafen', 'solseco']) ok(`${city}: mindestens eine neue Minispiel-Nebenaufgabe`, QUESTS.some((q) => q.mini && q.city === city), city);
  ok('je Stadt mindestens vier verschiedene neue Ziel-Arten', ['kronhafen', 'solseco'].every((c) => new Set(QUESTS.filter((q) => q.mini && q.city === c).flatMap((q) => q.steps.map((s) => s.type)).filter((t) => NEW_TYPES.includes(t))).size >= 4));
  ok('Aufgaben-Kennungen sind eindeutig', new Set(QUESTS.map((q) => q.id)).size === QUESTS.length);
  ok('Minispiele sind Nebenaufgaben (nie Pflicht): Kennung ohne m, nicht in den Hauptbögen', minis.every((q) => q.id[0] !== 'm' && !q.race));
  ok('alle neuen Ziel-Arten laden nach dem Speichern am Zielanfang neu (MOVING)', NEW_TYPES.every((t) => MOVING.has(t)));
  ok('Neon Bay unverändert: 8 Nebenaufgaben, keine Minispiele', SIDE.length === 8 && QUESTS.filter((q) => (q.city || 'neonbay') === 'neonbay').every((q) => !q.mini));
  ok('jede Minispiel-Aufgabe hat Angebot, Ziele, Belohnung und ein Kapitel ihres Bogens', minis.every((q) => q.offer && q.steps.length && q.reward && q.chapter >= (q.city === 'kronhafen' ? 6 : 9) && q.chapter <= (q.city === 'kronhafen' ? 8 : 11)));
  ok('Slalom, Fotojagd und Paketjagd haben Medaillenzeiten (Gold < Silber)', minis.flatMap((q) => q.steps).filter((s) => ['slalom', 'photo', 'collect'].includes(s.type)).every((s) => s.medals && s.medals[0] < s.medals[1]));
}

section('slalom: Tore, Zählung, Strafe');
for (const id of ['kn7', 'so8']) {
  if (only.length && !only.includes(id)) continue;
  const { world, st } = begin(id, { life: false }), v = st.quest.vars, s = stepsOf(st)[0];
  const lat = v.gates.map((g) => { const pr = pathProject(v.path, g.x, g.z, g.s - 25, g.s + 25), p = pathAt(v.path, pr.s, {}); return -(g.x - p.x) * Math.cos(p.h) + (g.z - p.z) * Math.sin(p.h); });
  ok(`${id}: ${s.gates} Tore, links und rechts im Wechsel (Versatz ±${s.lateral || 3.6} m)`, v.gates.length === s.gates && lat.every((l, i) => Math.abs(Math.abs(l) - (s.lateral || 3.6)) < 0.8 && (i === 0 || Math.sign(l) !== Math.sign(lat[i - 1]))), lat.map((l) => +l.toFixed(1)));
  ok(`${id}: Startzählung läuft, der Wagen steht und der eigene Wagen sitzt am Anfang`, v.count > 0 && st.mode === 'car', [v.count, st.mode]);
  const x0 = st.car.x, z0 = st.car.z; for (let i = 0; i < 90; i++) step(world, st, { gas: 1 });
  ok(`${id}: während der Zählung bewegt sich nichts (Gas wirkt nicht)`, Math.hypot(st.car.x - x0, st.car.z - z0) < 0.5, [st.car.x - x0, st.car.z - z0]);
  for (let i = 0; i < 200 && v.count > 0; i++) step(world, st, {});
  ok(`${id}: nach der Zählung läuft die Zeit`, v.count === 0);
  // Tor 1 auslassen: Wagen auf der Strecke hinter Tor 1 abstellen
  const g0 = v.gates[0], p = pathAt(v.path, g0.s + 13, {}); st.car.x = p.x; st.car.z = p.z; st.car.h = p.h; st.car.vx = st.car.vz = 0; st.player.x = p.x; st.player.z = p.z;
  step(world, st, {});
  ok(`${id}: ausgelassenes Tor wird gezählt und kostet Strafsekunden`, v.miss === 1 && v.k === 1, [v.miss, v.k]);
  // alle weiteren Tore treffen: Wagen auf die Tore setzen
  const events = [];
  for (let k = 1; k < v.gates.length; k++) { const g = v.gates[k]; st.car.x = g.x; st.car.z = g.z; st.player.x = g.x; st.player.z = g.z; st.car.vx = st.car.vz = 0; step(world, st, {}).forEach((e) => events.push(e)); if (!st.quest) break; }
  for (let g = 0; st.talk && g < 20; g++) answer(world, st, 0, events);   // Schlussworte der Auftraggeberin wegklicken
  const b = bestOf(st, id);
  ok(`${id}: geschafft, Bestzeit mit Strafe gespeichert, Medaille vergeben`, !st.quest && b && b.medal >= 1 && b.medal <= 3 && b.time >= (s.penalty || 2) - 0.01, b);
  ok(`${id}: Meldung "miniDone" mit Zeit und Medaille`, events.some((e) => e.type === 'miniDone' && e.medal === b.medal));
}

section('timing: Tempo im Band halten');
for (const id of ['kn11', 'so9']) {
  if (only.length && !only.includes(id)) continue;
  const { world, st } = begin(id, { life: false }), v = st.quest.vars, s = stepsOf(st)[0], api = stub(world, st); api.st.quest = { id };
  const mid = (s.band[0] + s.band[1]) / 2, car = { x: v.from.x, z: v.from.z, vx: 0, vz: 0 }, S = { mode: 'car', car, story: freshStory(), quest: { id } };
  const A = stub(world, S), vars = { from: v.from, to: v.to, phase: 0, total: 0, inside: 0, v: 0 };
  STEPS.timing.update(A, s, vars, DT); ok(`${id}: an der Startlinie beginnt die Messung`, vars.phase === 1);
  for (let i = 0; i < 600; i++) { car.vx = mid; car.vz = 0; STEPS.timing.update(A, s, vars, DT); }
  ok(`${id}: im Band gefahren zählt als im Tempobereich`, vars.inside / vars.total > 0.99, [vars.inside, vars.total]);
  car.x = v.to.x; car.z = v.to.z; STEPS.timing.update(A, s, vars, DT);
  ok(`${id}: Ziel im Band erreicht: geschafft`, A.done && !A.failed, [A.done, A.failed]);
  const B = stub(world, { mode: 'car', car: { x: v.from.x, z: v.from.z, vx: 0, vz: 0 }, story: freshStory(), quest: { id } }), v2 = { from: v.from, to: v.to, phase: 1, total: 0, inside: 0, v: 0 };
  for (let i = 0; i < 600; i++) { B.st.car.vx = s.band[1] * 1.8; STEPS.timing.update(B, s, v2, DT); }
  B.st.car.x = v.to.x; B.st.car.z = v.to.z; STEPS.timing.update(B, s, v2, DT);
  ok(`${id}: zu schnell gefahren: Scheitern mit Hinweis`, !B.done && /unruhig/.test(B.failed || ''), B.failed);
  const C = stub(world, { mode: 'car', car: { x: v.from.x, z: v.from.z, vx: 0, vz: 0 }, story: freshStory(), quest: { id } }), v3 = { from: v.from, to: v.to, phase: 1, total: 0, inside: 0, v: 0 };
  for (let i = 0; i < 600; i++) { C.st.car.vx = s.band[0] * 0.3; STEPS.timing.update(C, s, v3, DT); }
  C.st.car.x = v.to.x; C.st.car.z = v.to.z; STEPS.timing.update(C, s, v3, DT);
  ok(`${id}: zu langsam gefahren: Scheitern`, !C.done && !!C.failed, C.failed);
  const D = stub(world, { mode: 'car', car: { x: v.to.x, z: v.to.z, vx: mid, vz: 0 }, story: freshStory(), quest: { id } }), v4 = { from: v.from, to: v.to, phase: 0, total: 0, inside: 0, v: 0 };
  STEPS.timing.update(D, s, v4, DT);
  ok(`${id}: ohne Startlinie zählt das Ziel nicht`, !D.done && !D.failed && v4.phase === 0);
}

section('photo: Abstand, Blickrichtung, Sicht');
for (const id of ['kn8', 'so11']) {
  if (only.length && !only.includes(id)) continue;
  const { world, st } = begin(id, { life: false }), v = st.quest.vars, s = stepsOf(st)[0], A = stub(world, st), [lo, hi] = s.range;
  ok(`${id}: ${s.subjects.length} Motive stehen als Figuren im Bild`, v.list.length === s.subjects.length && Object.keys(st.cast).filter((k) => k[0] === 'p').length === s.subjects.length);
  // Standort mit freier Sicht suchen
  const q = v.list[0]; let spot = null;
  for (const [dx, dz] of [[0, -1], [0, 1], [1, 0], [-1, 0], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7], [-0.7, -0.7]]) {
    st.mode = 'foot'; st.player.x = q.x + dx * (lo + hi) / 2; st.player.z = q.z + dz * (lo + hi) / 2; st.player.h = Math.atan2(-dx, -dz);
    if (STEPS.photo.actions(A, s, v)) { spot = [dx, dz]; break; }
  }
  if (!ok(`${id}: aus mittlerer Entfernung mit Blick aufs Motiv erscheint "Foto aufnehmen"`, !!spot, spot)) continue;
  const [dx, dz] = spot;
  st.player.h += Math.PI; ok(`${id}: mit dem Rücken zum Motiv kein Foto`, !STEPS.photo.actions(A, s, v)); st.player.h -= Math.PI;
  st.player.x = q.x + dx * (lo - 3); st.player.z = q.z + dz * (lo - 3); ok(`${id}: zu nah (unter ${lo} m) kein Foto`, !STEPS.photo.actions(A, s, v));
  st.player.x = q.x + dx * (hi + 12); st.player.z = q.z + dz * (hi + 12); ok(`${id}: zu weit (über ${hi} m) kein Foto`, !STEPS.photo.actions(A, s, v));
  st.player.x = q.x + dx * (lo + hi) / 2; st.player.z = q.z + dz * (lo + hi) / 2; st.mode = 'car'; ok(`${id}: im Wagen kein Foto`, !STEPS.photo.actions(A, s, v)); st.mode = 'foot';
  STEPS.photo.act(A, s, v, 'photo'); ok(`${id}: ein Foto gilt, das Motiv ist abgehakt`, v.done[0] && v.done.filter(Boolean).length === 1 && A.events.some((e) => e.type === 'photo' && e.n === 1), v.done);
  ok(`${id}: dasselbe Motiv zählt nicht doppelt`, !STEPS.photo.actions(A, s, v));
  ok(`${id}: Anzeige: Zähler und Markierungen für die restlichen Motive`, STEPS.photo.count(v)[0] === 1 && STEPS.photo.targets(A, s, v).length === s.subjects.length - 1);
}

section('collect: Fenster, Zeitgutschrift, Bestzeit');
for (const id of ['kn10', 'so7']) {
  if (only.length && !only.includes(id)) continue;
  const { world, st } = begin(id, { life: false }), v = st.quest.vars, s = stepsOf(st)[0], A = stub(world, st);
  A.st.quest = st.quest;
  const t = STEPS.collect.targets(A, s, v);
  ok(`${id}: höchstens ${s.window} Dinge liegen gleichzeitig offen (von ${v.list.length})`, t.length === s.window && v.list.length >= 6, t.length);
  const far = v.list[v.list.length - 1]; st.mode = s.mode; if (s.mode === 'foot') { st.player.x = far.x; st.player.z = far.z; } else { st.car.x = far.x; st.car.z = far.z; st.player.x = far.x; st.player.z = far.z; }
  STEPS.collect.update(A, s, v, DT); ok(`${id}: ein spätes Ding lässt sich nicht vorzeitig einsammeln`, v.got === 0);
  const left0 = v.left; const first = v.list[t[0].i]; st.player.x = first.x; st.player.z = first.z; if (s.mode === 'car') { st.car.x = first.x; st.car.z = first.z; }
  STEPS.collect.update(A, s, v, DT);
  ok(`${id}: Einsammeln gibt ${s.bonus} s Zeit dazu`, v.got === 1 && v.left !== undefined && Math.abs(v.left - left0 - s.bonus) < 0.05, [v.got, v.left, left0]);
  ok(`${id}: nach dem Einsammeln rückt das nächste Ding nach`, STEPS.collect.targets(A, s, v).length === s.window && STEPS.collect.targets(A, s, v).every((x) => x.i !== t[0].i));
  // den Rest einsammeln
  let guard = 0; while (!A.done && guard++ < 50) { const nxt = STEPS.collect.targets(A, s, v)[0]; if (!nxt) break; const q = v.list[nxt.i]; st.player.x = q.x; st.player.z = q.z; if (s.mode === 'car') { st.car.x = q.x; st.car.z = q.z; } STEPS.collect.update(A, s, v, DT); }
  const b = bestOf(st, id);
  ok(`${id}: alles eingesammelt: Bestzeit und Medaille gespeichert`, A.done && b && b.medal >= 1 && b.time > 1, [A.done, b]);
}

section('memory: Folge merken und nachklicken');
for (const id of ['kn9', 'so10']) {
  if (only.length && !only.includes(id)) continue;
  const { world, st } = begin(id, { life: false }), v = st.quest.vars, s = stepsOf(st)[0], ev = [];
  const first = (a) => a.find((l) => !isChoice(l)), choices = (a) => a.filter(isChoice).length;
  ok(`${id}: ohne Nähe zum Terminal keine Bedienung`, !actions(world, st).primary || actions(world, st).primary.kind !== 'memory');
  st.mode = 'foot'; st.player.x = v.at.x; st.player.z = v.at.z; step(world, st, {});
  const a = actions(world, st).primary;
  if (!ok(`${id}: am Terminal erscheint "${s.label}"`, a && a.kind === 'memory', a)) continue;
  press(world, st, 'primary', ev);
  const lines = st.talk ? st.talk.lines : [];
  ok(`${id}: Runde 1 zeigt die Folge und fragt ${s.codes[0].length} Symbole ab`, !!st.talk && choices(lines) === s.codes[0].length && /Runde 1/.test(first(lines)[1]) && first(lines)[1].includes((s.names || ['Rot'])[s.codes[0][0]]), lines.length);
  // erst falsch antworten
  // spielt EIN Gespräch (eine Runde) zu Ende; ein danach neu geöffnetes Gespräch bleibt offen
  const play = (code, wrongAt = -1) => { const t = st.talk; let n = 0, guard = 0; while (st.talk === t && guard++ < 200) { const line = current(st); if (isChoice(line)) { const want = code[n]; answer(world, st, n === wrongAt ? (want + 1) % 4 : want, ev); n++; } else answer(world, st, 0, ev); } };
  play(s.codes[0], 1);
  ok(`${id}: Fehlversuch kostet einen Versuch, die Runde beginnt neu`, st.quest && st.quest.vars.lives === (s.lives || 3) - 1 && !!st.talk && st.quest.vars.round === 0, [st.quest && st.quest.vars.lives, !!st.talk]);
  // dann richtig
  play(s.codes[0]);
  ok(`${id}: richtige Folge: nächste Runde mit längerer Folge`, st.quest && st.quest.vars.round === 1 && !!st.talk && choices(st.talk.lines) === s.codes[1].length, [st.quest && st.quest.vars.round]);
  for (let r = 1; r < s.codes.length; r++) play(s.codes[r]);
  for (let g = 0; st.talk && g < 20; g++) answer(world, st, 0, ev);   // Schlussmeldung "Zugang offen" wegklicken
  ok(`${id}: alle Runden geschafft: Aufgabe erledigt`, !st.quest && st.story.done[id] === true && st.story.money > 0, [!!st.quest, st.story.money]);
  // Sperre nach drei Fehlern
  const w = begin(id, { life: false }); w.st.mode = 'foot'; w.st.player.x = w.st.quest.vars.at.x; w.st.player.z = w.st.quest.vars.at.z; step(w.world, w.st, {});
  press(w.world, w.st, 'primary', []);
  for (let i = 0; i < (s.lives || 3) && w.st.quest && !w.st.quest.failed; i++) { const t = w.st.talk; let n = 0, guard = 0; while (w.st.talk === t && t && guard++ < 200) { const line = current(w.st); if (isChoice(line)) { answer(w.world, w.st, (s.codes[0][n] + 1) % 4, []); n++; } else answer(w.world, w.st, 0, []); } }
  ok(`${id}: nach ${s.lives || 3} Fehlern ist der Zugang gesperrt (Aufgabe scheitert, Neustart folgt)`, w.st.quest && w.st.quest.failed && /gesperrt/.test(w.st.quest.failed.reason), w.st.quest && w.st.quest.failed);
}

section('Durchlauf durch den automatischen Spieler (nur Eingaben, mit Verkehr und Passanten)');
const runs = {};
for (const q of minis) {
  const { world, st } = begin(q.id), bot = createBot(world, st); bot.pick = () => 0;
  const t = playQuest(bot, 420, (b) => b.fails.length >= 2), b = bestOf(st, q.id), s = q.steps[0];
  runs[q.id] = { t, b, money: st.story.money };
  ok(`${q.id} ${q.title} (${s.type}): durchgespielt (${t === null ? 'Zeitlimit' : t.toFixed(0) + ' s'}${bot.fails.length ? ', ' + bot.fails.length + '× gescheitert' : ''})`, t !== null && !st.quest && st.story.done[q.id] === true && bot.fails.length === 0, bot.fails.slice(0, 2));
  if (s.medals) ok(`${q.id}: Medaille ${b && b.medal} gespeichert, der Bot schafft mindestens Silber`, b && b.medal >= 1 && b.medal <= 2 && b.time > 1, b);
  ok(`${q.id}: Belohnung beim ersten Mal (${st.story.money} Geld)`, st.story.money === q.reward.money, [st.story.money, q.reward.money]);
}

section('Wiederholen, Bestzeit, Speichern und Laden');
for (const q of minis.slice(0, only.length ? 99 : 10)) {
  const s0 = q.steps[0];
  const { world, st } = begin(q.id), bot = createBot(world, st); bot.pick = () => 0;
  playQuest(bot, 420, (b) => b.fails.length >= 2); const money1 = st.story.money, b1 = bestOf(st, q.id) ? { ...bestOf(st, q.id) } : null;
  { const open = freshStory(); for (const a of ARCS) { const ids = arcIds(a); if (a.city === q.city) ids.slice(0, -1).forEach((i) => { open.done[i] = true; }); else if (ARCS.indexOf(a) < ARCS.findIndex((x) => x.city === q.city)) ids.forEach((i) => { open.done[i] = true; }); } open.done[q.id] = true;
    ok(`${q.id}: nach dem Erledigen noch einmal beim Auftraggeber anbietbar`, st.story.done[q.id] && offersOf(open, q.giver).some((o) => o.id === q.id), offersOf(open, q.giver).map((o) => o.id)); }
  // zweiter Durchlauf (Wiederholung)
  { const h = homeSpot(world, q.giver); st.mode = 'foot'; st.player.x = h.x; st.player.z = h.z; placeOnRoad(world, st, st.car, h.x + 8, h.z + 8); startQuest(world, st, q.id); }
  const bot2 = createBot(world, st); bot2.pick = () => 0; playQuest(bot2, 420, (b) => b.fails.length >= 2);
  ok(`${q.id}: Wiederholung gibt keine zweite Belohnung`, st.story.money === money1, [st.story.money, money1]);
  const b2 = bestOf(st, q.id);
  if (s0.medals) ok(`${q.id}: Bestzeit wird nie schlechter, Medaille nie verloren`, b2 && b1 && b2.time <= b1.time + 1e-9 && b2.medal <= b1.medal, [b1, b2]);
  if (s0.medals) { const back = sanitizeStory(JSON.parse(JSON.stringify(st.story))); ok(`${q.id}: Bestzeit überlebt Speichern und Laden (Prüfung der Daten)`, back.best[q.id] && Math.abs(back.best[q.id].time - b2.time) < 1e-6 && back.best[q.id].medal === b2.medal, [back.best[q.id], b2]); }
  // Speichern mitten in der Aufgabe
  { const h = homeSpot(world, q.giver); st.mode = 'foot'; st.player.x = h.x; st.player.z = h.z; placeOnRoad(world, st, st.car, h.x + 8, h.z + 8); startQuest(world, st, q.id); }
  const bot3 = createBot(world, st); bot3.pick = () => 0; for (let i = 0; i < 60 * 6 && st.quest; i++) tickBot(bot3);
  if (st.quest) {
    const data = JSON.parse(JSON.stringify(serialize(st))), back = restore(world, data);
    ok(`${q.id}: Neuladen mitten im Minispiel behält die Aufgabe`, back && back.quest && back.quest.id === q.id, back && back.quest);
    if (back && back.quest) { createLife(world, back, { cars: 10, peds: 12 }, 3); const bot4 = createBot(world, back); bot4.pick = () => 0; const t = playQuest(bot4, 420, (b) => b.fails.length >= 2); ok(`${q.id}: nach dem Neuladen zu Ende gespielt`, t !== null && !back.quest, bot4.fails.slice(0, 2)); }
  } else ok(`${q.id}: so kurz, dass sie in 6 s fertig ist`, true);
}
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
