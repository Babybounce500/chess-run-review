// Spielablauf: nimmt Eingaben an, ruft die Regeln auf und spielt deren Ereignisse auf der Bühne ab.
import game from '../content/index.js';
import { createState, act, choices, test, hint, taskList, objectName, learned } from './sim/engine.js';
import { createStore, serialize, parse, SLOTS } from './sim/save.js';
import { createStage } from './view/stage.js';
import { createUI, $, el, button } from './ui/ui.js';
import { createInput } from './ui/input.js';
import { play, babble, sound, unlock } from './sound.js';

const params = new URLSearchParams(location.search);
const speed = Math.max(1, Math.min(40, Number(params.get('speed')) || 1));
let storage; try { storage = window.localStorage; storage.getItem('x'); } catch (e) { const m = new Map(); storage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; }
const store = createStore(game, storage), settings = store.settings();
const ui = createUI(game), canvas = $('#view');
let stage;
try { stage = createStage(canvas, game, { onSound: play }); } catch (e) { const f = $('#fail'); f.hidden = false; f.textContent = 'Dieses Spiel braucht WebGL. Dein Browser konnte keine 3D-Grafik starten.'; throw e; }

let state = createState(game);           // der wahre Spielstand
let shown = { flags: {}, inv: [] };      // was die Bühne gerade zeigt (läuft den Ereignissen hinterher)
let playing = false, busy = false, run = 0, duelView = null, tipTask = null, held = null, marksOn = false, focusId = null, pending = 0, idle = 0, dial = null, seenEvents = 0;
const timers = new Set();
sound.on = settings.sound; sound.blub = settings.blub;

stage.setSpeed(speed);
stage.bind(() => shown);
ui.setIcons(stage.icons());

/* ---------- Zeit ---------- */
// Wartet in Spielzeit; Antippen überspringt
const wait = (seconds, skippable = true) => new Promise((done) => timers.add({ left: seconds / speed, age: 0, skippable, done }));
function skip() { for (const t of timers) if (t.skippable && t.age > 0.18 / speed) t.left = 0; }

/* ---------- Anzeige ---------- */
function refresh() {
  ui.inventory(shown.inv, held, pickItem, lookItem);
  ui.where(game.scenes[stage.scene].name);
}
function layout() {
  if (!stage.scene) return; const i = playing ? ui.insets() : { top: 0, bottom: 0 };
  // Im Gefecht müssen die Fechter über der Antwortauswahl sichtbar bleiben
  if (stage.fencing) { i.bottom = Math.max(ui.choicesHeight(), Math.min(innerHeight * 0.45, 270)); i.top += 34; }
  stage.resize(innerWidth, innerHeight, i.top, i.bottom);
}
const nameOf = (id) => (id === game.hero ? 'Joris selbst' : objectName(shown, game.scenes[stage.scene].objects[id]));

/* ---------- Ereignisse abspielen ---------- */
async function present(events) {
  const me = ++run; busy = true;
  ui.closeWheel(); ui.choices(null); ui.label(null);
  // Läuft schon ein Gefecht, bleibt seine Anzeige stehen
  for (const e of events) {
    if (me !== run) return;
    seenEvents++;
    if (e.t === 'say') {
      const dur = Math.max(1.7, 1.0 + e.text.length * 0.055);
      ui.say(e.who, e.text); stage.speak(e.who, Math.min(dur, 0.5 + e.text.length * 0.045)); babble(game.speakers[e.who].pitch, e.text.length);
      await wait(dur);
      if (me !== run) return;
      stage.hush(); ui.say(null); dial = null; ui.needle(null);
    } else if (e.t === 'set') { if (e.value) shown.flags[e.flag] = true; else delete shown.flags[e.flag]; }
    else if (e.t === 'give') { if (!shown.inv.includes(e.item)) shown.inv.push(e.item); refresh(); ui.revealItem(e.item); ui.toast('Neu im Gepäck: ' + game.items[e.item].name); layout(); }
    else if (e.t === 'lose') { shown.inv = shown.inv.filter((i) => i !== e.item); if (held === e.item) held = null; refresh(); }
    else if (e.t === 'sound') play(e.n);
    else if (e.t === 'anim') stage.gesture(e.who, e.g);
    else if (e.t === 'mood') stage.mood(e.who, e.m);
    else if (e.t === 'cam') stage.cam(e.n);
    else if (e.t === 'toast') ui.toast(e.text);
    else if (e.t === 'wait') await wait(e.s);
    else if (e.t === 'needle') await showNeedle(e.o, e.mode);
    else if (e.t === 'learned') { play('gelernt'); ui.toast('Konter gelernt: ' + game.pairs[e.k].short, 3.2); }
    else if (e.t === 'duel' && e.phase === 'start') { const d = game.duels[e.id]; stage.duelStart(d.foe, d.weapon); duelView = { id: e.id, you: 0, foe: 0 }; showScore(); layout(); ui.toast(d.title); await wait(0.5); }
    else if (e.t === 'duel') { await wait(0.5); stage.duelEnd(e.win); duelView = null; showScore(); layout(); }
    else if (e.t === 'fence') { if (e.you !== undefined && duelView) { duelView.you = e.you; duelView.foe = e.foe; } const s = stage.fence(e.phase); await wait(s * speed > 0 ? s : 0, false); showScore(); }
    else if (e.t === 'card') await card(e.title, e.text);
    else if (e.t === 'scene') {
      $('#fade').classList.add('on'); await wait(0.28, false); if (me !== run) return;
      shown.scene = e.to; stage.load(e.to, e.spawn); focusId = null; refresh(); layout();
      $('#fade').classList.remove('on'); await wait(0.2, false);
    }
  }
  if (me !== run) return;
  settle();
}
// Nach einer Ereignisfolge: Anzeige mit dem Spielstand abgleichen
function settle() {
  busy = false; shown = { flags: { ...state.flags }, inv: [...state.inv] };
  if (held && !state.inv.includes(held)) held = null;
  if (!state.duel) stage.cam(state.flags[game.endFlag] ? game.endCard.cam : null);
  refresh(); ui.say(null); idle = 0;
  if (state.duel) duelChoices();
  else if (state.dialog) ui.choices(choices(game, state), choose);
  else { stage.relax(); ui.choices(null); }
  layout();
  if (state.flags[game.endFlag]) endCard();
}
/* ---------- Wortgefecht ---------- */
function showScore() { if (!duelView) return ui.score(null); const d = game.duels[duelView.id]; ui.score({ ...duelView, win: d.win, lose: d.lose, name: game.speakers[d.foe].name.replace('Käpt’n ', '') }); }
function duelChoices() {
  const d = game.duels[state.duel.id], pair = game.pairs[state.duel.seq[state.duel.i]], who = game.speakers[d.foe];
  const head = el('div', { class: 'spruch' }, el('b', { text: who.name }), document.createTextNode('„' + pair.lines[d.foe] + '“'));
  head.querySelector('b').style.color = who.color;
  const flee = button('Aufgeben', () => { if (!busy) { ui.choices(null); perform({ t: 'flee' }); } }, { class: 'flee', id: 'bFlee' });
  ui.choices(state.duel.opts.map((k) => ({ id: k, text: game.pairs[k].counter })), (k) => { if (!busy) { play('auswahl'); ui.choices(null); perform({ t: 'konter', k }); } }, head, flee);
}
// Kapitelkarte: wartet, bis sie weggetippt wird
function card(title, text) { return new Promise((done) => { ui.modal(title, [para(text)], [button('Weiter', () => ui.close(true), { class: 'main', id: 'cardOk' })], { locked: true, onClose: done }); }); }
async function showNeedle(target, mode) {
  stage.gesture(game.hero, 'kompass'); play('nadel');
  const from = stage.anchor(game.hero), to = target === game.hero ? null : stage.anchor(target);
  const angle = from && to ? Math.atan2(to.cx - from.cx, from.cy - to.cy) : Math.PI;
  dial = { mode, angle, t: 0 };
  await wait(1.5);
}
function updateDial(dt) {
  if (!dial) return;
  dial.t += dt * speed;
  const { mode, angle, t } = dial, settle = Math.max(0, 1 - t / 0.9);
  let a = mode === 'ruhig' ? Math.sin(t * 5) * settle * 0.8 : angle + settle * settle * 9;
  if (mode === 'luege') a += Math.sin(t * 38) * 0.07; if (mode === 'dumm') a += Math.sin(t * 11) * 0.28;
  if (mode === 'unruhig') a = Math.sin(t * 7) * 0.9 + Math.sin(t * 17) * 0.25; if (mode === 'wirr') a = t * 11;
  ui.needle(mode, a); stage.hero.spinNeedle(-a);
}

/* ---------- Aktionen ---------- */
function perform(action) {
  if (!playing || busy) return false;
  const r = act(game, state, action);
  if (r.state === state) return false;
  state = r.state; saveNow();
  present(r.events);
  return true;
}
function saveNow() { if (!store.save(settings.slot, state)) ui.toast('Speichern nicht möglich (Speicher gesperrt oder voll).'); }
function choose(id) { if (busy) return; play('auswahl'); ui.choices(null); perform({ t: 'choose', c: id }); }
const free = () => playing && !busy && !state.dialog && !state.duel && !ui.modalOpen;
function setHeld(id) { held = id; ui.closeWheel(); refresh(); }
function pickItem(id) {
  if (busy) return skip();
  if (!free()) return;
  pending++; stage.stopWalk();
  if (!held) { play('auswahl'); setHeld(id); } else if (held === id) setHeld(null);
  else { const a = held; setHeld(null); perform({ t: 'combine', a, b: id }); }
}
function lookItem(id) { if (busy) return skip(); if (!free()) return; pending++; stage.stopWalk(); setHeld(null); perform({ t: 'lookItem', i: id }); }
// Hingehen, dann etwas tun. Ein neues Antippen unterwegs ersetzt das Ziel.
async function approach(id, then) {
  const o = game.scenes[stage.scene].objects[id], me = ++pending;
  ui.closeWheel();
  const stand = stage.standOf(id), ok = await stage.walkTo(stand[0], stand[1], id);
  if (ok && me === pending && free()) then(o);
}
function activate(id, x, y, keyboard) {
  if (!free()) return;
  focusId = id;
  if (held) {
    const i = held; setHeld(null);
    if (id === game.hero) { pending++; stage.stopWalk(); return perform({ t: 'self', i }); }
    return approach(id, () => perform({ t: 'item', i, o: id }));
  }
  const o = game.scenes[stage.scene].objects[id];
  // Ausgänge brauchen kein Rad: hingehen und durch
  if (o.exit && test(state, o.exit.if)) return approach(id, () => perform({ t: 'use', o: id }));
  // Wegweiser u. Ä.: gleich benutzen, ohne Rad
  if (o.direct && test(state, o.direct)) return approach(id, () => perform({ t: 'use', o: id }));
  approach(id, () => {
    const r = stage.anchor(id), px = x === undefined ? r.cx : x, py = y === undefined ? r.cy : y;
    ui.openWheel(px, py, nameOf(id), (verb) => { ui.closeWheel(); perform({ t: verb, o: id }); }, keyboard);
  });
}
function tapAt(x, y) {
  if (!playing || ui.modalOpen) return;
  if (busy) return skip();
  if (state.dialog || state.duel) return;
  const wasOpen = ui.wheelOpen; ui.closeWheel(); idle = 0;
  const id = stage.pick(x, y, !!held);
  if (id) return activate(id, x, y);
  if (wasOpen) return;
  const g = stage.ground(x, y);
  if (g) { pending++; const p = stage.clampWalk(g); stage.walkTo(p.x, p.z); }
}
function lookAt(x, y, id = stage.pick(x, y)) {
  if (!playing || ui.modalOpen) return;
  if (busy) return skip();
  if (state.dialog || state.duel) return;
  ui.closeWheel(); pending++; stage.stopWalk();
  if (held) return setHeld(null);
  if (id) { focusId = id; stage.faceThing(id); perform({ t: 'look', o: id }); }
}
function hover(x, y) {
  if (!free() || ui.wheelOpen) { ui.label(null); canvas.classList.remove('point'); return; }
  const id = stage.pick(x, y, !!held);
  canvas.classList.toggle('point', !!id);
  if (id) ui.label(held ? game.items[held].name + ' → ' + nameOf(id) : nameOf(id), x, y - 14); else ui.label(null);
}
// Tastatur und Gamepad: Dinge der Szene von links nach rechts durchgehen
function cycle(step) {
  if (!free()) return null;
  const list = stage.objects().map((id) => ({ id, r: stage.anchor(id) })).filter((e) => e.r).sort((a, b) => a.r.cx - b.r.cx);
  const i = list.findIndex((e) => e.id === focusId), e = list[i < 0 ? (step > 0 ? 0 : list.length - 1) : (i + step + list.length) % list.length];
  focusId = e.id; ui.closeWheel();
  const p = pointFor(e.id) || { x: e.r.cx, y: e.r.cy };
  ui.label(held ? game.items[held].name + ' → ' + nameOf(e.id) : nameOf(e.id), p.x, p.y - 14);
  return { ...p, id: e.id };
}
function cycleItem(step) {
  if (!free() || !state.inv.length) return;
  const list = [null, ...state.inv], i = list.indexOf(held);
  setHeld(list[(i + step + list.length) % list.length]); if (held) ui.revealItem(held);
}
// Ein freier Punkt auf dem Ding: dort wählt Antippen genau dieses Ding und nichts verdeckt die Szene
function pointFor(id) {
  const r = stage.anchor(id); if (!r) return null;
  const pts = [];
  const x0 = Math.min(r.x0, r.cx - 24), x1 = Math.max(r.x1, r.cx + 24), y0 = Math.min(r.y0, r.cy - 24), y1 = Math.max(r.y1, r.cy + 24);
  for (let i = 0; i <= 14; i++) for (let j = 0; j <= 14; j++) { const x = x0 + (x1 - x0) * i / 14, y = y0 + (y1 - y0) * j / 14; pts.push({ x, y, d: Math.hypot(x - r.cx, y - r.cy) }); }
  pts.sort((a, b) => a.d - b.d);
  const hits = (x, y) => x > 1 && y > 1 && x < innerWidth - 1 && y < innerHeight - 1 && document.elementFromPoint(x, y) === canvas && stage.pick(x, y, !!held) === id;
  let fallback = null;
  for (const p of pts) {
    if (!hits(p.x, p.y)) continue;
    if (hits(p.x - 7, p.y) && hits(p.x + 7, p.y) && hits(p.x, p.y - 7) && hits(p.x, p.y + 7)) return { x: p.x, y: p.y };
    fallback = fallback || { x: p.x, y: p.y };
  }
  return fallback;
}

/* ---------- Fenster ---------- */
const closeBtn = (text = 'Zurück') => button(text, () => ui.close(true), { class: 'main' });
const para = (text, cls) => el('p', { text, class: cls });
function showTip(id, more) {
  if (!playing || busy) return;
  const open = taskList(game, state).filter((t) => !t.isDone), task = open.find((t) => t.id === id) || open.find((t) => t.id === tipTask) || open[0];
  if (!task) return;
  tipTask = task.id;
  // Beim ersten Öffnen die erste Stufe, weitere nur auf Wunsch
  let level = state.tips[task.id] || 0;
  if (more || !level) { const h = hint(game, state, task.id); state = h.state; level = h.level; saveNow(); play('tipp'); }
  const texts = task.tips.slice(0, level).map((t) => (typeof t === 'string' ? t : t.find((r) => test(state, r.if)).text));
  const others = open.length > 1 ? [el('div', { class: 'row' }, ...open.map((t) => button(t.title, () => showTip(t.id), { 'data-task': t.id, class: t.id === task.id ? 'on' : '' })))] : [];
  ui.modal('Tipp: ' + task.title, [...others, ...texts.map((t, i) => el('p', { 'data-level': i + 1 }, el('b', { text: 'Stufe ' + (i + 1) + ': ' }), document.createTextNode(t)))], [closeBtn(), level < 3 && button('Deutlicher', () => showTip(task.id, true), { id: 'moreTip' })].filter(Boolean));
}
function showTasks() {
  if (!playing || busy) return;
  const list = el('ul', {}, ...taskList(game, state).map((t) => el('li', { text: t.title, class: t.isDone ? 'done' : '' })));
  const goal = game.goal.find((g) => test(state, g.if)).text, known = learned(game, state);
  const book = known.length ? [el('h3', { text: 'Gelernte Konter (' + known.length + ')' }), el('ul', { id: 'konterList' }, ...known.map((k) => el('li', {}, el('b', { text: game.pairs[k].short + ': ' }), document.createTextNode('„' + game.pairs[k].counter + '“'))))] : [];
  ui.modal('Aufgaben', [el('p', {}, el('b', { text: 'Das große Ziel: ' }), document.createTextNode(goal)), list, ...book], [closeBtn()]);
}
function showLog(back) {
  if (!playing) return;
  const list = el('ul', {}, ...state.log.slice().reverse().map(([who, text]) => el('li', {}, el('b', { text: game.speakers[who].name + ': ' }), document.createTextNode(text))));
  const from = typeof back === 'function' ? back : null;
  ui.modal('Protokoll (Neuestes oben)', [state.log.length ? list : para('Noch ist nichts passiert.')], [from ? button('Zurück', from, { class: 'main', id: 'logBack' }) : closeBtn()], { locked: !!from });
}
function showHelp() {
  const rows = [
    ['Antippen / Klick', 'Hingehen und Aktionsrad öffnen. Ausgänge führen direkt hinaus.'], ['Rechtsklick / lange drücken', 'Ansehen, auch im Gepäck.'],
    ['Gegenstand antippen', 'Auswählen, dann Ziel oder zweiten Gegenstand antippen. Joris selbst ist auch ein Ziel.'],
    ['Pfeil links/rechts, Enter', 'Dinge durchgehen und wählen. X: ansehen. Q/E: Gegenstand wählen.'], ['H, T, J, L, M, Esc', 'Orte, Tipp, Aufgaben, Protokoll, Menü, Schließen. Leertaste: Text weiter. Ziffern: Antwort.'],
    ['Gamepad', 'Stick: Zeiger. A: antippen. B: ansehen/zurück. X oder LB/RB: Gegenstand. Y: Orte. Steuerkreuz: springen. Start: Menü. Back: Tipp.']
  ];
  ui.modal('Bedienung', [el('table', {}, ...rows.map(([a, b]) => el('tr', {}, el('td', {}, el('b', { text: a })), el('td', { text: b }))))], [closeBtn()]);
}
function toggle(key) { settings[key] = !settings[key]; sound[key === 'sound' ? 'on' : 'blub'] = settings[key]; store.saveSettings(settings); showMenu(); }
function showMenu() {
  if (!playing) return;
  ui.modal('Menü', [para('Spielstand ' + settings.slot + '. Gespeichert wird von selbst nach jedem Schritt.'),
    el('div', { class: 'row' }, button('Ton: ' + (settings.sound ? 'an' : 'aus'), () => toggle('sound'), { id: 'mSound' }), button('Sprech-Blubbern: ' + (settings.blub ? 'an' : 'aus'), () => toggle('blub'), { id: 'mBlub' }), button('Bedienung', showHelp)),
    el('div', { class: 'row' }, button('Spielstand kopieren', showExport, { id: 'mExport' }), button('Spielstand einfügen', showImport, { id: 'mImport' }), button('Zum Titel', toTitle, { id: 'mTitle' }))], [closeBtn('Weiterspielen')]);
}
function showExport() {
  const area = el('textarea', { readonly: true, id: 'exportText', 'aria-label': 'Spielstand als Text' }); area.value = serialize(state);
  const note = para('Diesen Text aufbewahren oder auf einem anderen Gerät einfügen.');
  ui.modal('Spielstand kopieren', [note, area], [closeBtn(), button('In die Zwischenablage', () => { area.select(); Promise.resolve(navigator.clipboard && navigator.clipboard.writeText(area.value)).then(() => { note.textContent = 'Kopiert.'; }).catch(() => { note.textContent = 'Bitte den markierten Text von Hand kopieren.'; }); })]);
}
function showImport() {
  const area = el('textarea', { id: 'importText', 'aria-label': 'Spielstand einfügen', spellcheck: 'false' }), msg = para('Text einfügen und einen Platz wählen. Der Platz wird überschrieben.');
  const put = (n) => button('Auf Platz ' + n, () => { try { const s = parse(game, area.value); if (!store.save(n, s)) throw new Error('Speichern nicht möglich'); ui.close(true); begin(n, s); ui.toast('Spielstand geladen.'); } catch (e) { msg.textContent = 'Nicht übernommen: ' + e.message + '.'; msg.className = 'error'; } }, { 'data-import': n });
  ui.modal('Spielstand einfügen', [msg, area], [closeBtn(), put(1), put(2), put(3)]);
}
function endCard() {
  const tips = Object.values(state.tips).reduce((a, b) => a + b, 0);
  ui.modal(game.endCard.title, [para(game.endCard.text), para(game.endCard.foot + ' Züge: ' + state.moves + ' · Genutzte Tippstufen: ' + tips)],
    [button('Zum Titel', () => { ui.close(true); toTitle(); }, { class: 'main', id: 'eTitle' }), button('Protokoll', () => showLog(endCard), { id: 'eLog' }), button('Von vorn', () => { ui.close(true); begin(settings.slot, null); }, { id: 'eAgain' })], { locked: true, low: true });
}

/* ---------- Titel und Start ---------- */
function slotList() {
  const rows = [];
  for (let n = 1; n <= SLOTS; n++) {
    const l = store.load(n); let info = 'Leer', btns;
    if (l.empty) btns = [button('Neues Spiel', () => begin(n, null), { class: 'main', 'data-new': n })];
    else if (l.broken) { info = 'Beschädigt: ' + l.broken; btns = [button('Löschen', () => confirmDelete(n), { 'data-del': n })]; }
    else {
      const t = taskList(game, l.state);
      info = l.state.flags[game.endFlag] ? 'Insel 1 geschafft' : l.state.flags.ende_etappe1 && !l.state.flags.kapitel2 ? 'Teil 1 geschafft – Teil 2 wartet' : game.scenes[l.state.scene].name + ' · ' + (l.state.flags.kapitel2 ? 'Teil 2' : 'Teil 1') + ': ' + t.filter((x) => x.isDone).length + ' von ' + t.length + ' offenen Zielen';
      btns = [button('Weiter', () => begin(n, l.state), { class: 'main', 'data-load': n }), button('Löschen', () => confirmDelete(n), { 'data-del': n })];
    }
    rows.push(el('div', { class: 'slot' }, el('div', {}, el('b', { text: 'Platz ' + n }), el('small', { text: info })), ...btns));
  }
  $('#saves').replaceChildren(...rows);
}
function confirmDelete(n) { ui.modal('Platz ' + n + ' löschen?', [para('Der Spielstand ist danach weg.')], [closeBtn('Behalten'), button('Löschen', () => { store.remove(n); ui.close(true); slotList(); }, { id: 'delYes' })]); }
function halt() { run++; pending++; ui.close(true); for (const t of timers) t.done(); timers.clear(); busy = false; held = null; dial = null; duelView = null; ui.score(null); $('#fade').classList.remove('on'); stage.stopWalk(); stage.duelEnd(false); stage.cam(null); }
function toTitle() {
  halt(); ui.close(true); playing = false; ui.show(false); slotList();
  shown = { flags: {}, inv: [] }; stage.load(game.start.scene, game.start.spawn); layout();
}
function begin(n, saved) {
  unlock(); halt(); ui.close(true); settings.slot = n; store.saveSettings(settings);
  state = saved || createState(game, 1 + Math.floor(Math.random() * 4294967000)); shown = { flags: { ...state.flags }, inv: [...state.inv] };
  playing = true; ui.show(true); stage.load(state.scene, state.spawn); focusId = null; refresh(); layout(); saveNow();
  // Neues Spiel: Vorspann. Alter Spielstand: fällige Auslöser (z. B. Beginn von Teil 2) nachholen.
  if (!perform({ t: saved ? 'auto' : 'intro' })) settle();
  if (innerWidth < 600 && innerHeight > innerWidth) ui.toast('Tipp: Quer gehalten sind die Figuren größer.', 5);
}

$('#bMarks').onclick = () => toggleMarks();
function toggleMarks(on = !marksOn) { marksOn = on; $('#bMarks').classList.toggle('on', on); if (!on) ui.marks([]); }
$('#bTip').onclick = () => showTip(); $('#bTasks').onclick = showTasks; $('#bLog').onclick = () => showLog(); $('#bMenu').onclick = showMenu;
$('#bDrop').onclick = () => { if (free()) setHeld(null); };
$('#bLookItem').onclick = () => { if (held) lookItem(held); };
$('#tImport').onclick = showImport; $('#tHelp').onclick = showHelp;
$('#sub').onclick = skip;

const input = createInput(canvas, {
  tapAt, lookAt, hover, skip, cycle, cycleItem, toggleMarks, showTip: () => showTip(), showTasks, showLog: () => showLog(), showMenu, showHelp,
  activity() { idle = 0; unlock(); },
  focusAct(verb) { if (!free() || !focusId || !stage.anchor(focusId)) return false; if (verb === 'look') lookAt(0, 0, focusId); else activate(focusId, undefined, undefined, true); return true; },
  escape() { if (ui.modalOpen) return ui.close(); if (ui.wheelOpen) return ui.closeWheel(); if (held && free()) return setHeld(null); if (playing && !busy) showMenu(); },
  get busy() { return busy; }, get playing() { return playing; }, get modal() { return ui.modalOpen; }
});

addEventListener('resize', () => { ui.closeWheel(); layout(); });

/* ---------- Bildschleife ---------- */
let last = performance.now(), frames = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; frames++;
  for (const t of [...timers]) { t.age += dt; t.left -= dt; if (t.left <= 0) { timers.delete(t); t.done(); } }
  input.update(dt);
  // Fünf Sekunden Nichtstun: Joris jongliert mit dem Kompass
  if (free() && !stage.walking && !ui.wheelOpen && !stage.hero.current) { idle += dt; if (idle > 5) { stage.hero.gesture('jonglieren'); idle = -4; } }
  else if (stage.walking) idle = 0;
  stage.frame(dt, busy || !!state.dialog || !!state.duel);
  updateDial(dt);
  if (marksOn && playing && !busy && !state.dialog && !state.duel) { if (frames % 5 === 1) ui.marks(stage.objects().map((id) => { const r = stage.anchor(id); return { text: nameOf(id), x: r.cx, y: r.cy }; })); } else ui.marks([]);
  requestAnimationFrame(loop);
}

stage.load(game.start.scene, game.start.spawn);
ui.show(false); slotList(); layout();
requestAnimationFrame(loop);

// Schnittstelle für die Tests (nur lesend, bis auf das Abspielen echter Eingaben)
window.__game = {
  state: () => JSON.parse(JSON.stringify(state)),
  idle: () => playing && !busy && !stage.walking && !$('#fade').classList.contains('on'),
  info: () => ({ playing, busy, held, fencing: stage.fencing, tall: stage.tall, hero: stage.heroPos(), scene: stage.scene, idleSeconds: idle, gesture: stage.hero.current, frames, events: seenEvents, walking: stage.walking, sounds: sound.count }),
  objects: () => stage.objects(),
  pointFor, anchor: (id) => stage.anchor(id), pick: (x, y) => stage.pick(x, y),
  renderStats: () => ({ calls: stage.renderer.info.render.calls, triangles: stage.renderer.info.render.triangles })
};

if ('serviceWorker' in navigator && !params.has('nosw')) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
