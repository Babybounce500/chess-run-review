// Ablauf der Geschichte: Aufgaben anbieten, Ziele führen, scheitern, neu beginnen, belohnen. Reine Logik.
import MAIN, { CHAPTERS } from '../content/missions.js';
import SIDE from '../content/side.js';
import RACES from '../content/races.js';
import KRON from '../content/kronhafen.js';
import SOL from '../content/solseco.js';
import { ARCS, arcOf, arcOpen, arcIds, currentArc, passes, stepsFor } from './arcs.js';
import { CHARACTERS } from '../content/characters.js';
import { IDLE, FREE_OWNER } from '../content/talk.js';
import { STEPS, resolve } from './steps.js';
import { takeover, release, dressOwn, placeOnRoad, VEHICLES, PAINTS } from './cars.js';
import { openTalk, advanceTalk, skipTalk } from '../dialog.js';
import { npcList, primaryAction } from '../interact.js';
import { createCar, speedOf } from '../vehicles.js';
import { createPlayer, distanceToCar } from '../player.js';
import { walkSpot, homeSpot } from '../places.js';
import { hail } from '../traffic.js';
import { PLAYER } from '../config.js';
import { nearestShop } from '../shops.js';
import { nearestHomeDoor } from '../home/door.js';
import { freshHome, hasKey, keyPrice } from '../home/state.js';
export { ARCS, arcOf, arcOpen, arcIds, currentArc, passes, stepsFor };

export { MAIN, SIDE, RACES, CHAPTERS, VEHICLES, PAINTS };
const tag = (list, city) => list.map((q) => (q.city ? q : { ...q, city }));
// Rennen: Veranstalter (giver) und Stadt je Rennen; mit Wagenwahl (rental) beginnt die Aufgabe mit einem Gespräch
const RACE_QUESTS = RACES.filter((r) => !r.hidden).map((r) => ({
  id: r.id, no: r.no, chapter: r.chapter, title: r.title, giver: r.giver || 'lotte', city: r.city || 'neonbay', note: r.note, race: true, prize: r.prize || 1, reward: r.reward || { money: 0 },
  steps: [...(r.pre ? [{ type: 'dialog', lines: r.pre }] : []), { type: 'race', race: r.id, text: r.title, rental: r.rental }]
}));
export const QUESTS = [...tag(MAIN, 'neonbay'), ...tag(SIDE, 'neonbay'), ...RACE_QUESTS, ...tag(KRON.main, 'kronhafen'), ...tag(KRON.side, 'kronhafen'), ...tag(SOL.main, 'solseco'), ...tag(SOL.side, 'solseco')];
export const MAIN_ALL = QUESTS.filter((q) => q.id[0] === 'm' && !q.race);
export const questById = (id) => QUESTS.find((q) => q.id === id) || null;
export const kindOf = (q) => (q.race ? 'race' : q.id[0] === 'm' ? 'main' : 'side');

export function freshStory() {
  return { done: {}, trust: 50, money: 0, choices: {}, helpers: [], best: {}, vehicle: 'wacht', paint: 'standard', paints: ['standard'], keepsakes: [], map: false, ending: 0, nia: 0, track: null, thanks: 0,
    endings: {}, arcTrust: {}, unlocked: [], owned: [], next: null, cards: [], donated: 0, album: false, outfits: [], outfit: 'standard', donatedTotal: 0, donations: {}, pins: {}, home: freshHome() };
}
// Die nächste Hauptmission eines Bogens (null: Bogen gesperrt oder erledigt)
export const nextMain = (story, city = 'neonbay') => {
  const arc = arcOf(city); if (!arcOpen(story, arc)) return null;
  const id = arcIds(arc).find((i) => !story.done[i]);
  return id ? questById(id) : null;
};
export const chapterOf = (story, city = 'neonbay') => { const m = nextMain(story, city); return m ? m.chapter : arcOf(city).last; };
export const isOpen = (story, q) => {
  const city = q.city || 'neonbay', arc = arcOf(city);
  if (!arcOpen(story, arc)) return false;
  return kindOf(q) === 'main' ? nextMain(story, city) === q : q.chapter <= chapterOf(story, city);
};
// Höchstes erreichtes Kapitel über alle Städte (schaltet Fahrzeuge frei)
const reached = (story) => Math.max(...ARCS.filter((a) => arcOpen(story, a)).map((a) => chapterOf(story, a.city)));
export const vehiclesOf = (story) => Object.keys(VEHICLES).filter((k) => (VEHICLES[k].chapter || 99) <= reached(story) || (story.unlocked || []).includes(k) || (VEHICLES[k].buy && (story.owned || []).includes(k)));
// Wirksame Schritte der laufenden Aufgabe (Bedingungen und Varianten aus dem Spielstand), einmal je Aufgabe berechnet
export function stepsOf(st) {
  const Q = st.quest; if (!Q) return [];
  if (!Q.steps) Object.defineProperty(Q, 'steps', { value: stepsFor(questById(Q.id), st.story), writable: true, enumerable: false });
  return Q.steps;
}
const clamp = (v) => Math.max(0, Math.min(100, v));

// Zustand um die Geschichte ergänzen
export function attachStory(st, story = freshStory()) {
  st.story = story; st.quest = null; st.talk = null; st.cast = {}; st.actors = []; st.stash = st.stash || null;
  if (st.life) st.life.extra = st.actors;
  return st;
}

function makeApi(world, st, events) {
  const api = {
    world, st, events,
    open: (lines, end) => { openTalk(st, lines, end); events.push({ type: 'dialog' }); },
    complete: () => completeStep(world, st, events),
    fail: (reason) => failQuest(world, st, reason, events),
    cast: (who, q) => { st.cast[who] = { x: q.x, z: q.z }; },
    npc: (who) => npcList(world, st).find((n) => n.who === who) || null
  };
  return api;
}
const stepOf = (st) => (st.quest ? stepsOf(st)[st.quest.step] || null : null);

/* ---------- Standort sichern ---------- */
const r3 = (v) => Math.round(v * 1000) / 1000;
const carData = (c) => (c ? { x: r3(c.x), z: r3(c.z), h: r3(c.h), damage: r3(c.damage), type: c.type || null, color: c.color || 0, paint: c.paint || null, borrowed: c.borrowed ? { ...c.borrowed } : null, own: !!c.own } : null);
export const snapshot = (st) => ({ mode: st.mode, p: [r3(st.player.x), r3(st.player.z), r3(st.player.h)], car: carData(st.car), stash: carData(st.stash) });
export function carFrom(d) {
  const c = createCar(d.x, d.z, d.h, d.color || 0, d.type || undefined);
  c.damage = d.damage || 0; if (d.paint) c.paint = d.paint; if (d.borrowed) c.borrowed = { ...d.borrowed }; if (d.own) c.own = true;
  return c;
}
export function applySnapshot(st, s) {
  st.car = carFrom(s.car); st.stash = s.stash ? carFrom(s.stash) : null; st.mode = s.mode;
  st.player = Object.assign(createPlayer(s.p[0], s.p[1], s.p[2]), { walked: st.player.walked });
}

/* ---------- Aufgaben ---------- */
function clearScene(st) { st.cast = {}; st.actors.length = 0; if (st.life) st.life.closed = false; }
export function startQuest(world, st, id, { replay = false, events = [] } = {}) {
  const q = questById(id); if (!q) return false;
  clearScene(st); st.talk = null;
  // Eine Aufgabe beginnt mit dem eigenen Wagen
  if (st.car.borrowed) release(world, st, st.mode === 'car' ? st.car : null);
  st.quest = { id, step: -1, replay: replay || !!st.story.done[id], vars: {}, cp0: snapshot(st), cp: null, failed: null };
  events.push({ type: 'questStart', id });
  enterStep(world, st, 0, events);
  return true;
}
function enterStep(world, st, i, events, cp) {
  const Q = st.quest, step = stepsOf(st)[i];
  st.actors.length = 0; st.cast = {};
  if (st.life) st.life.closed = false;
  Q.step = i; Q.vars = {}; Q.failed = null; Q.cp = cp || snapshot(st);
  const api = makeApi(world, st, events);
  if (step.cast) { const placed = []; for (const c of step.cast) { const q = resolve(world, c.at, undefined, placed); placed.push(q); api.cast(c.who, q); } }
  if (step.time) Q.vars.left = step.time;
  if (step.load) Q.vars.load = 100;
  events.push({ type: 'step', id: Q.id, step: i });
  const S = STEPS[step.type]; if (S.init) S.init(api, step, Q.vars);
  if (S.init && step.type !== 'race') events.push({ type: 'save' });
}
function completeStep(world, st, events) {
  const Q = st.quest; if (!Q || Q.failed) return;
  const steps = stepsOf(st), step = steps[Q.step];
  if (step.after && !Q.after) { Q.after = true; openTalk(st, step.after, { type: 'next' }); events.push({ type: 'dialog' }); events.push({ type: 'goal' }); return; }
  Q.after = false;
  if (!step.after && step.type !== 'dialog' && step.type !== 'ending') events.push({ type: 'goal' });
  if (Q.step + 1 < steps.length) enterStep(world, st, Q.step + 1, events);
  else finishQuest(world, st, events);
}
function finishQuest(world, st, events) {
  const Q = st.quest, q = questById(Q.id), s = st.story, city = q.city || 'neonbay', before = chapterOf(s, city), replay = Q.replay;
  st.quest = null; clearScene(st);
  if (st.car.borrowed) release(world, st, st.mode === 'car' ? st.car : null);
  const reward = {};
  const raceMedal = q.race ? (s.best[q.id] && s.best[q.id].medal) : null;
  if (q.race ? raceMedal : true) s.done[q.id] = true;
  if (!replay) {
    const r = q.reward || {};
    if (r.money) { s.money += r.money; reward.money = r.money; }
    if (r.trust) { s.trust = clamp(s.trust + r.trust); reward.trust = r.trust; }
    if (r.color && !s.paints.includes(r.color)) { s.paints.push(r.color); reward.color = PAINTS[r.color].name; }
    if (r.map) { s.map = true; reward.map = true; }
    if (r.keepsake && !s.keepsakes.includes(r.keepsake)) { s.keepsakes.push(r.keepsake); reward.keepsake = r.keepsake; }
    if (q.race && raceMedal) { const m = Math.round([0, 150, 90, 50][raceMedal] * (q.prize || 1)); s.money += m; reward.money = m; }
    // Brücken zwischen den Bögen: Vertrauen weitergeben
    if (q.carry) { s.arcTrust[city] = s.trust; s.trust = Math.max(q.carry.min || 0, Math.min(100, (q.carry.byEnding ? q.carry.byEnding[s.ending || 1] : s.trust))); }
    if (q.depart) { s.next = { city: q.depart.to, quest: q.depart.quest }; events.push({ type: 'depart', to: q.depart.to }); }
  }
  // Rennwagen-Belohnung: nur für Gold; andere Aufgaben beim ersten Mal
  if (q.reward && q.reward.vehicle && (q.race ? raceMedal === 1 : !replay) && !(s.unlocked || []).includes(q.reward.vehicle)) { (s.unlocked = s.unlocked || []).push(q.reward.vehicle); reward.vehicle = VEHICLES[q.reward.vehicle] ? VEHICLES[q.reward.vehicle].name : q.reward.vehicle; }
  if (world.city && world.city !== 'neonbay') st.weather = world.map?.theme || st.weather;
  if (s.track === q.id) s.track = null;
  events.push({ type: 'questDone', id: q.id, title: q.title, reward, replay });
  const after = chapterOf(s, city);
  if (kindOf(q) === 'main' && !replay && (after > before || !nextMain(s, city))) events.push({ type: 'chapter', done: before, next: nextMain(s, city) ? after : 0, city });
  events.push({ type: 'save' });
}
function failQuest(world, st, reason, events) {
  const Q = st.quest; if (!Q || Q.failed) return;
  Q.failed = { reason, t: 1.8 }; st.talk = null;
  events.push({ type: 'fail', reason });
}
// Nur für Prüfungen: zu einem bestimmten Ziel springen oder das Scheitern auslösen
export const testJump = (world, st, i, events = []) => { if (st.quest) { st.talk = null; enterStep(world, st, i, events); } return events; };
export const testFail = (world, st, events = []) => { failQuest(world, st, 'Prüfung', events); return events; };
// Zurück an den Missionsstart
export function retryQuest(world, st, events = []) {
  const Q = st.quest; if (!Q) return;
  st.talk = null; applySnapshot(st, Q.cp0); Q.after = false;
  if (st.life) st.life.cars = st.life.cars.filter((c) => Math.hypot(c.x - st.car.x, c.z - st.car.z) > 10 && Math.hypot(c.x - st.player.x, c.z - st.player.z) > 6);
  events.push({ type: 'retry' }); events.push({ type: 'moved' });
  enterStep(world, st, 0, events);
}
export function abortQuest(world, st, events = []) {
  if (!st.quest) return;
  st.quest = null; st.talk = null; clearScene(st);
  if (st.car.borrowed) release(world, st, st.car);
  events.push({ type: 'abort' }); events.push({ type: 'save' });
}
// Ziele mit fahrenden Beteiligten beginnen nach dem Laden am Zielanfang neu; alle anderen laufen am
// gespeicherten Standort mit ihrem Teilfortschritt weiter.
export const MOVING = new Set(['chase', 'follow', 'escort', 'shake', 'race', 'borrow', 'recover', 'slalom', 'timing', 'photo', 'collect', 'memory']);
const KEEP = ['done', 'yes', 'pos', 'load', 'left', 'score', 'people', 'hits', 'k'];
export function progressOf(st) {
  const Q = st.quest, step = stepOf(st), out = {};
  if (!Q || Q.failed || !step || MOVING.has(step.type)) return null;
  for (const k of KEEP) if (Q.vars[k] !== undefined) out[k] = structuredClone(Q.vars[k]);
  if (Q.vars.f) out.follower = { x: r3(Q.vars.f.x), z: r3(Q.vars.f.z), active: Q.vars.f.active };
  return out;
}
function applyProgress(st, keep) {
  const v = st.quest.vars, num = (x, lo, hi) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
  const bools = (a, n) => Array.isArray(a) && a.length === n && a.every((b) => typeof b === 'boolean');
  if (v.done && bools(keep.done, v.done.length)) v.done = keep.done.slice();
  if (v.yes && Array.isArray(keep.yes)) v.yes = keep.yes.filter((w) => typeof w === 'string' && Object.prototype.hasOwnProperty.call(CHARACTERS, w)).slice(0, 8);
  if (v.pos !== undefined && Number.isInteger(keep.pos) && num(keep.pos, 0, 2)) v.pos = keep.pos;
  if (v.load !== undefined && num(keep.load, 1, 100)) v.load = keep.load;
  if (v.left !== undefined && num(keep.left, 1, v.left)) v.left = keep.left;
  if (v.score !== undefined && num(keep.score, 0, 100000)) v.score = keep.score;
  if (v.hits !== undefined && Number.isInteger(keep.hits) && num(keep.hits, 0, 2)) { v.hits = v.k = keep.hits; const to = stepOf(st).spots[v.k]; v.bird.x = to[1]; v.bird.z = to[2]; }
  if (v.people && Array.isArray(keep.people) && keep.people.length === v.people.length) v.people.forEach((p, i) => { const s = keep.people[i] && keep.people[i].state; if (s === 1 || s === 2) { p.state = s; delete st.cast['p' + i]; } });
  const f = keep.follower;
  if (v.f && f && num(f.x, -296, 296) && num(f.z, -296, 296)) { v.f.x = f.x; v.f.z = f.z; v.f.active = f.active === true; }
}
// Nach dem Laden: aktuelles Ziel wieder aufbauen
export function resumeQuest(world, st, saved, events = []) {
  const q = questById(saved.id); if (!q || !stepsFor(q, st.story)[saved.step]) return false;
  clearScene(st); st.talk = null;
  const moving = MOVING.has(stepsFor(q, st.story)[saved.step].type);
  if (moving) applySnapshot(st, saved.cp);
  st.quest = { id: saved.id, step: saved.step, replay: !!saved.replay, vars: {}, cp0: saved.cp0, cp: saved.cp, failed: null };
  enterStep(world, st, saved.step, events, saved.cp);
  if (!moving && saved.keep && typeof saved.keep === 'object') applyProgress(st, saved.keep);
  return true;
}
// Beginn im Spiel: nach einer Reise läuft die vorgemerkte Hauptmission an, im neuen Spiel in Neon Bay die erste Aufgabe
export function beginStory(world, st, events = []) {
  if (st.quest) return;
  const s = st.story, city = world.city || 'neonbay', next = s.next;
  if (next && next.city === city && questById(next.quest) && !s.done[next.quest]) { s.next = null; startQuest(world, st, next.quest, { events }); return; }
  if (city === 'neonbay' && !s.done.m11) startQuest(world, st, 'm11', { events });
}

/* ---------- Gespräche ---------- */
function applyChoice(st, c) {
  const s = st.story, t = st.talk;
  if (c.accept !== undefined) t.end = { ...t.end, accept: c.accept };
  if (c.quest) t.end = { ...t.end, pick: c.quest };
  if (st.quest && st.quest.replay) return;
  if (c.flag && s.choices[c.flag] === undefined) {
    s.choices[c.flag] = c.value;
    if (c.trust) s.trust = clamp(s.trust + c.trust);
    if (c.money) s.money += c.money;
    if (c.nia) s.nia += c.nia;
  }
  if (c.rental !== undefined) st.rental = c.rental;
}
function endTalk(world, st, end, events, picked) {
  if (!end) return;
  if (end.type === 'next') completeStep(world, st, events);
  else if (end.type === 'stay') { /* weiter im selben Ziel */ }
  else if (end.type === 'memory') { const step = stepOf(st); if (step && step.type === 'memory') STEPS.memory.answered(makeApi(world, st, events), step, st.quest.vars, picked); }
  else if (end.type === 'gather') { const step = stepOf(st); if (step && step.type === 'gather') STEPS.gather.gathered(makeApi(world, st, events), step, st.quest.vars, end); }
  else if (end.type === 'offer') { if (end.accept) startQuest(world, st, end.quest, { events }); }
  else if (end.type === 'menu' && end.pick) offer(world, st, questById(end.pick), events);
  events.push({ type: 'save' });
}
export function answer(world, st, choice, events = []) {
  const r = advanceTalk(st, choice, (c) => applyChoice(st, c));
  if (!r) return events;
  if (r.done) endTalk(world, st, r.end, events, r.picked); else events.push({ type: 'line' });
  return events;
}
export function skip(world, st, events = []) {
  const r = skipTalk(st);
  if (r && r.done) endTalk(world, st, r.end, events);
  return events;
}
function say(st, lines, end, events) { openTalk(st, lines, end || null); events.push({ type: 'dialog' }); }
function offer(world, st, q, events) {
  const lines = q.offer ? q.offer : [[q.giver, q.note || q.title], { choice: [{ text: 'Starten', accept: true }, { text: 'Später.', accept: false }] }];
  say(st, lines, { type: 'offer', quest: q.id }, events);
}
export function offersOf(story, who) {
  return QUESTS.filter((q) => q.giver === who && isOpen(story, q) && (q.race || q.mini || !story.done[q.id]));   // Rennen und Minispiele darf man wiederholen
}
export function talkTo(world, st, who, events = []) {
  const step = stepOf(st);
  if (st.quest) {
    const S = step && STEPS[step.type];
    if (!st.quest.failed && S && S.talk && S.talk(makeApi(world, st, events), step, st.quest.vars, who)) return events;
    say(st, [[who, 'Eins nach dem anderen. Erst deine Aufgabe.']], null, events); return events;
  }
  const list = offersOf(st.story, who);
  if (!list.length) {
    // Wer in mehreren Städten auftritt (Nia), hat dort eigene Sätze: IDLE['nia@kronhafen']
    const here = world.city || 'neonbay', local = IDLE[who + '@' + here], lines = local || IDLE[who] || [CHARACTERS[who].role], c = local ? here : CHARACTERS[who].city || 'neonbay';
    say(st, [[who, lines[Math.max(0, Math.min(chapterOf(st.story, c) - arcOf(c).first, lines.length - 1))]]], null, events); return events;
  }
  if (list.length === 1) offer(world, st, list[0], events);
  else say(st, [[who, who === 'lotte' ? 'Welches Rennen darf es sein?' : 'Ich hätte da mehreres.'], { choice: [...list.map((q) => ({ text: (q.race ? 'Rennen ' + q.no + ': ' : '') + q.title, quest: q.id, reply: [] })), { text: 'Später.', reply: [] }] }], { type: 'menu' }, events);
  return events;
}

/* ---------- Knöpfe ---------- */
function freeActions(world, st) {
  const out = {};
  if (st.talk) return out;
  const p = st.player, car = st.car;
  if (car.borrowed && !car.borrowed.quest) {
    const near = st.mode === 'foot' ? distanceToCar(car, p.x, p.z) < 4 : speedOf(car) < 1.5;
    if (near) out.secondary = { kind: 'return', label: 'Wagen zurückgeben' };
  }
  if (st.mode !== 'foot') return out;
  // Ladentür: nur ohne laufende Aufgabe oder Auftrag
  if (!st.quest && !st.job && !st.talk) { const shop = nearestShop(world, st); if (shop) out.primary = { kind: 'shop', label: shop.name + ' betreten', id: shop.id }; }
  // Wohnungstür (nur ohne Aufgabe/Auftrag, nie vor einer Ladentür)
  if (!st.quest && !st.job && !st.talk && !out.primary) { const door = nearestHomeDoor(world, st); if (door) out.primary = { kind: 'home', label: hasKey(st.story, door.city) ? 'Wohnung betreten' : 'Wohnung ansehen (Schlüssel ' + keyPrice(st.story) + ' Geld)', id: door.id }; }
  if (st.stash && car.borrowed && !car.borrowed.quest && distanceToCar(st.stash, p.x, p.z) <= PLAYER.enterRange && distanceToCar(st.stash, p.x, p.z) < distanceToCar(car, p.x, p.z)) out.primary = { kind: 'own', label: 'Eigenes Auto nehmen' };
  if (st.life && !st.quest && !car.borrowed) {
    let best = null, bd = 26;
    for (const c of st.life.cars) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (c.t.v < 0.4 && !c.t.knocked && distanceToCar(c, p.x, p.z) < 2.4) { out.primary = out.primary || { kind: 'borrow', label: 'Wagen leihen (Notfall)', id: c.id }; } else if (d < bd && c.t.v > 1 && !(c.t.hail > 0)) { bd = d; best = c; } }
    if (best && !out.secondary) out.secondary = { kind: 'hail', label: 'Auto heranwinken', id: best.id };
  }
  return out;
}
export function actions(world, st) {
  const base = primaryAction(world, st), step = stepOf(st);
  if (st.talk || (st.quest && st.quest.failed)) return { primary: null, secondary: null };
  let quest = null;
  if (step && STEPS[step.type].actions) quest = STEPS[step.type].actions(makeApi(world, st, []), step, st.quest.vars);
  const free = freeActions(world, st);
  const talk = base && base.kind === 'talk' ? base : null;
  const primary = (quest && quest.primary) || talk || (base && base.kind === 'enter' ? base : null) || free.primary || base || null;
  return { primary, secondary: (quest && quest.secondary) || free.secondary || null };
}
// Gibt true zurück, wenn der Druck hier verarbeitet wurde (sonst Ein- oder Aussteigen)
export function press(world, st, which, events) {
  const a = actions(world, st)[which]; if (!a) return false;
  if (a.kind === 'talk') { talkTo(world, st, a.who, events); return true; }
  if (a.kind === 'enter' || a.kind === 'exit') return false;
  const step = stepOf(st), S = step && STEPS[step.type];
  if (S && S.act) { const q = S.actions(makeApi(world, st, []), step, st.quest.vars); if (q && q[which]) { S.act(makeApi(world, st, events), step, st.quest.vars, a.kind, a); return true; } }
  if (a.kind === 'shop') { events.push({ type: 'shop', id: a.id }); return true; }
  if (a.kind === 'home') { events.push({ type: 'home', id: a.id }); return true; }
  if (a.kind === 'hail') { const c = st.life.cars.find((c) => c.id === a.id); if (c) { hail(st.life, c); events.push({ type: 'hail' }); } return true; }
  if (a.kind === 'borrow') {
    const L = st.life, i = L.cars.findIndex((c) => c.id === a.id); if (i < 0) return true;
    const c = L.cars.splice(i, 1)[0], lines = FREE_OWNER[c.id % FREE_OWNER.length];
    takeover(st, c, { owner: 'fahrerin', quest: false });
    events.push({ type: 'borrowed' }); say(st, lines, null, events); return true;
  }
  if (a.kind === 'own') { release(world, st, null); st.mode = 'car'; st.player.x = st.car.x; st.player.z = st.car.z; events.push({ type: 'enter' }); events.push({ type: 'save' }); return true; }
  if (a.kind === 'return') { giveBack(world, st, events); return true; }
  return false;
}
function giveBack(world, st, events) {
  const damaged = st.car.damage > 12;
  release(world, st, null);
  if (!damaged && st.story.thanks < 5) { st.story.thanks++; st.story.trust = clamp(st.story.trust + 1); }
  if (damaged) st.story.money = Math.max(0, st.story.money - 20);
  events.push({ type: 'returned' });
  say(st, damaged ? [['fahrerin', 'Eine Beule! Na, für die Wacht. Aber zwanzig für den Lack, bitte.'], ['juno', 'Abgemacht.']] : [['fahrerin', 'Kein Kratzer. Danke, dass er heil zurück ist.']], null, events);
}

// Tageszeit und Wetter: aus dem Kapitel der laufenden Aufgabe bzw. dem Stand der Geschichte.
// In Kronhafen und Sol Seco gilt nur während einer Aufgabe das Kapitelwetter (sonst null = Stadtstandard).
export function themeOf(st, world) {
  const city = (world && world.city) || st.city || 'neonbay', q = st.quest && questById(st.quest.id);
  if (city !== 'neonbay') return q ? CHAPTERS[q.chapter].theme : null;
  if (q && q.theme) return q.theme;
  if (!q && st.story.done.m53) return 'evening';
  return CHAPTERS[q ? q.chapter : chapterOf(st.story)].theme;
}
/* ---------- Takt ---------- */
export const frozen = (st) => !!(st.quest && st.quest.vars && st.quest.vars.count > 0) || !!(st.quest && st.quest.failed);
export function updateStory(world, st, dt, events) {
  if (!st.story) return;
  if (world.city && world.city !== 'neonbay') { const t = themeOf(st, world); if (t) st.weather = t; }
  else st.weather = themeOf(st, world);
  // geliehenes Auto weit zurückgelassen: es wird abgeholt
  if (!st.quest && st.car.borrowed && st.mode === 'foot' && Math.hypot(st.player.x - st.car.x, st.player.z - st.car.z) > 170) { release(world, st, null); events.push({ type: 'returned' }, { type: 'save' }); }
  const Q = st.quest; if (!Q) return;
  if (Q.failed) { Q.failed.t -= dt; if (Q.failed.t <= 0) retryQuest(world, st, events); return; }
  const steps = stepsOf(st), step = steps[Q.step], S = STEPS[step.type], api = makeApi(world, st, events), v = Q.vars;
  if (v.load !== undefined) {
    for (const e of events) if (e.type === 'crash' && e.speed > 3.5) v.load -= (e.speed - 3.5) * 3.5 + 3;
    const c = st.car; if (st.mode === 'car' && Math.abs(-c.vx * Math.cos(c.h) + c.vz * Math.sin(c.h)) > 4.5) v.load -= dt * 5;
    if (v.load < step.load.min) return failQuest(world, st, step.load.name + ': Ladung unter ' + step.load.min + ' %', events);
  }
  if (S.update) S.update(api, step, v, dt);
  if (st.quest !== Q || Q.step !== steps.indexOf(step) || Q.failed || st.talk) return;
  if (v.left !== undefined) { v.left -= dt; if (v.left <= 0) failQuest(world, st, 'Zeit abgelaufen', events); }
}

/* ---------- Anzeige ---------- */
// Was ist gerade das Ziel? Für HUD, Karte und Marken in der Welt.
export function guide(world, st) {
  if (!st.story) return null;
  const Q = st.quest;
  if (Q) {
    const q = questById(Q.id), step = stepsOf(st)[Q.step], S = STEPS[step.type], v = Q.vars;
    const targets = Q.failed || !S.targets ? [] : S.targets(makeApi(world, st, []), step, v);
    const count = S.count ? S.count(v) : null, bar = S.bar ? S.bar(v, step, st) : null;
    const load = v.load !== undefined ? { name: step.load.name, value: v.load, warn: v.load < step.load.min + 20 } : null;
    return { quest: q.id, title: q.title, text: (step.text || q.title) + (count ? ' (' + count[0] + '/' + count[1] + ')' : ''), detail: S.detail ? S.detail(v, step) : '', time: v.left !== undefined ? v.left : null, bar: load || bar, targets, fire: step.fire ? resolve(world, step.fire) : null, count: v.count || 0, failed: Q.failed, type: step.type };
  }
  // Freie Fahrt: die verfolgte oder nächste Hauptaufgabe dieser Stadt
  const s = st.story, city = world.city || 'neonbay', mine = s.track && questById(s.track);
  const q = (mine && (mine.city || 'neonbay') === city && mine) || nextMain(s, city);
  if (!q) {
    if (city === 'neonbay') return { title: 'Freie Fahrt', text: 'Neon Bay gehört den Menschen. Nebenaufgaben und Rennen warten.', targets: [] };
    return null;
  }
  const n = npcList(world, st).find((n) => n.who === q.giver);
  const at = n || homeSpot(world, q.giver);
  return { title: q.title, text: 'Sprich mit ' + CHARACTERS[q.giver].name, offer: q.id, targets: [{ x: at.x, z: at.z, tag: 'gold', who: q.giver }] };
}
// Figuren mit Angeboten (für Zeichen über dem Kopf und die Karte)
export function givers(story) {
  const out = {};
  for (const q of QUESTS) if (isOpen(story, q) && !story.done[q.id] && !out[q.giver]) out[q.giver] = kindOf(q);
  return out;
}
/* ---------- Werkstatt ---------- */
export function chooseVehicle(world, st, type) {
  if (st.quest || st.car.borrowed || !vehiclesOf(st.story).includes(type)) return false;
  const old = st.story.vehicle; st.story.vehicle = type;
  const probe = createCar(st.car.x, st.car.z, st.car.h); dressOwn(st.story, probe);
  probe.damage = st.car.damage;
  if (!placeOnRoad(world, st, probe, st.car.x, st.car.z, [st.car])) { st.story.vehicle = old; return false; }
  st.car = probe; if (st.mode === 'car') { st.player.x = probe.x; st.player.z = probe.z; }
  return true;
}
export function choosePaint(st, id) {
  const p = PAINTS[id], s = st.story; if (!p) return false;
  if (!s.paints.includes(id)) { if (s.money < p.price || !p.price) return false; s.money -= p.price; s.paints.push(id); }
  s.paint = id; if (!st.car.borrowed) dressOwn(s, st.car); else if (st.stash) dressOwn(s, st.stash);
  return true;
}
