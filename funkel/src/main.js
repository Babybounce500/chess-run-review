// Verbindet Logik, Darstellung, Steuerung, Ton und Oberfläche.
import { createGame, step, respawn, ringCandidate, nextMissing, travel, maxLight, DT } from './sim/sim.js';
import { LEVELS, levelById } from './sim/levels/index.js';
import { createControls } from './ui/controls.js';
import { createAudio } from './ui/audio.js';
import { gpuFailed, watchGpu } from './ui/gpu.js';
import { createView, QUALITY } from './view/view.js';
import { createAuto } from './ui/auto.js';
import { readProgress, unlocked, summary, record, packRun, readRun, applyRun } from './ui/save.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const store = {
  get(k, fallback) { try { const v = localStorage.getItem('funkel_' + k); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
  set(k, v) { try { localStorage.setItem('funkel_' + k, JSON.stringify(v)); } catch (e) { /* privates Fenster: gilt nur jetzt */ } }
};
const saved = store.get('settings', {}) || {};
const NAMES = ['niedrig', 'mittel', 'hoch', 'auto'];
const settings = { quality: NAMES.includes(saved.quality) ? saved.quality : 'auto', stats: saved.stats === true, legend: saved.legend !== false, pointer: saved.pointer !== false };
if (NAMES.includes(params.get('q'))) settings.quality = params.get('q');
const progress = readProgress(store.get('progress', null), LEVELS, store.get('best', 0));
const rawRuns = store.get('runs', {}), runs = {};
for (const l of LEVELS) { const r = readRun(rawRuns && typeof rawRuns === 'object' ? rawRuns[l.id] : null, l); if (r) runs[l.id] = r; }

const canvas = $('scene');
let view = null;
try { if (!window.BABYLON) throw new Error('Babylon fehlt'); view = createView(canvas); view.load(LEVELS[0]); } catch (e) { console.warn(e); gpuFailed(); }
if (view) start();

function start() {
  const audio = createAudio(), controls = createControls({ onFirstTouch: () => refresh() });
  let room = LEVELS[0], state = createGame(room), screen = 'start', acc = 0, last = performance.now(), replay = null, replaySpeed = 1, frozen = false, padMenu = false, padKeys = '', ringHint = -1, finishShown = false, replayed = 0, newBest = false;
  const snapshot = () => ({ x: state.p.x, y: state.p.y, cx: state.crate ? state.crate.x : 0, cy: state.crate ? state.crate.y : 0 });
  let prev = snapshot();
  const auto = createAuto((name) => { if (settings.quality === 'auto') view.setQuality(name); });
  const applyQuality = () => { if (settings.quality === 'auto') { auto.reset(); view.setQuality(auto.level()); } else view.setQuality(settings.quality); };
  const clockText = (t) => { const d = Math.round(t * 10) / 10; return Math.floor(d / 60) + ':' + (d % 60).toFixed(1).padStart(4, '0'); };
  const shown = {};
  const text = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } };
  const index = () => LEVELS.indexOf(room);

  // ---------- Levelauswahl ----------
  function levelCards() {
    const list = $('levelList'); list.textContent = '';
    LEVELS.forEach((l, i) => {
      const open = unlocked(progress, LEVELS, i), s = summary(progress, l), run = runs[l.id];
      const card = document.createElement('article'); card.className = 'level theme-' + l.theme + (open ? '' : ' locked'); card.dataset.level = l.id;
      const add = (tag, value, cls, parent = card) => { const e = document.createElement(tag); if (value) e.textContent = value; if (cls) e.className = cls; parent.appendChild(e); return e; };
      add('p', 'Level ' + (i + 1) + (s.done ? ' · geschafft' : ''), 'kicker');
      add('h3', l.name);
      add('p', open ? l.intro : 'Noch verschlossen: Schaffe zuerst "' + LEVELS[i - 1].name + '".', 'quiet');
      const facts = add('dl', '', 'facts');
      for (const [k, v] of [['Samen', s.seeds + ' / ' + s.seedTotal], ['Verstecke', s.gold + ' / ' + s.goldTotal], ['Bestzeit', s.best ? clockText(s.best) : 'noch keine']]) { add('dt', k, '', facts); add('dd', v, '', facts); }
      const row = add('div', '', 'row');
      const button = (label, cls, act, fn) => { const b = add('button', label, cls, row); b.type = 'button'; b.dataset.act = act; b.onclick = () => { audio.unlock(); audio.play('ui'); fn(); }; return b; };
      if (open && run) {
        const have = run.got.filter((v, k) => v && !l.seeds[k].gold).length;
        button('Weiterspielen (' + have + ' Samen)', 'primary', 'resume', () => enter(l, true));
        button('Neu beginnen', '', 'new', () => enter(l, false));
      } else button(open ? 'Spielen' : 'Verschlossen', open ? 'primary' : '', 'new', () => enter(l, false)).disabled = !open;
      list.appendChild(card);
    });
  }
  // Die Karte, mit der es weitergeht: ein angefangenes oder das erste noch nicht geschaffte offene Level
  function nextButton() {
    const open = LEVELS.filter((l, i) => unlocked(progress, LEVELS, i));
    const l = open.find((q) => runs[q.id]) || open.find((q) => !progress.levels[q.id].done) || open[0];
    return document.querySelector(`#levelList [data-level="${l.id}"] button.primary`);
  }

  function refresh() {
    const playing = screen === 'play';
    controls.setEnabled(playing);
    $('start').hidden = screen !== 'start'; $('levels').hidden = screen !== 'levels'; $('menu').hidden = screen !== 'menu'; $('hud').hidden = screen === 'start' || screen === 'levels';
    $('legend').hidden = !(playing && settings.legend && !controls.isTouch());
    $('stats').hidden = !settings.stats;
    for (const b of document.querySelectorAll('[data-quality]')) b.setAttribute('aria-pressed', String(b.dataset.quality === settings.quality));
    $('optStats').checked = settings.stats; $('optLegend').checked = settings.legend; $('optSound').checked = audio.enabled(); $('optPointer').checked = settings.pointer;
    $('btnTravel').disabled = state.count === room.seeds.length;
    $('lightChip').hidden = !(room.foes && room.foes.length);
    const s = summary(progress, room);
    text('menuLevel', 'Level ' + (index() + 1) + ': ' + room.name);
    text('best', s.best ? 'Bestzeit: ' + clockText(s.best) : 'Noch keine Bestzeit');
    if (screen !== 'play' && screen !== 'menu') $('finish').hidden = true;
    document.body.dataset.screen = screen;
    if (!playing) { $('hint').hidden = true; $('pointer').hidden = true; }
  }
  function go(next) {
    screen = next; acc = 0; last = performance.now(); if (next === 'levels') levelCards(); refresh();
    if (next === 'menu') $('btnResume').focus({ preventScroll: true });
    else if (next === 'levels') { const b = nextButton(); if (b) b.focus(); }
    else if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
  const save = () => { store.set('settings', settings); refresh(); };
  // Angefangenen Lauf merken (bei jedem Fund, Lichtpunkt und beim Verlassen)
  function keep() {
    if (replay || !state.count) return;
    if (state.finished) delete runs[room.id]; else runs[room.id] = packRun(state);
    record(progress, room, state, false);
    store.set('progress', progress); store.set('runs', runs);
  }
  function show(level) { if (view.levelId() !== level.id) view.load(level); }
  function fresh(level) { room = level; show(level); state = createGame(room); prev = snapshot(); finishShown = false; newBest = false; ringHint = -1; $('finish').hidden = true; view.snap(); }
  function play(events) { for (const e of events) { view.event(e, state); audio.play(e.type); } }
  const forget = (id) => { delete runs[id]; store.set('runs', runs); };
  function enter(level, resume) {
    replay = null; frozen = false;
    fresh(level);
    if (resume && runs[level.id]) { applyRun(state, level, runs[level.id]); respawn(state, level, true); prev = snapshot(); play(state.events); }
    else forget(level.id);
    go('play');
  }
  function restart() { forget(room.id); replay = null; fresh(room); go('play'); }
  function toMissing() { if (!travel(state, room)) return; play(state.events); prev = snapshot(); go('play'); }
  function toCheckpoint() { respawn(state, room, true); play(state.events); prev = snapshot(); go('play'); }
  function toLevels() { keep(); replay = null; go('levels'); }

  function handle(e) {
    view.event(e, state);
    if (e.type === 'seed') audio.play('seed', e.n); else audio.play(e.type, e.v);
    if (replay) return;
    if (e.type === 'finish') {
      // Bestzeit nur für selbst gespielte Läufe ohne Reise zum fehlenden Samen
      newBest = record(progress, room, state, !state.assisted);
      delete runs[room.id]; store.set('progress', progress); store.set('runs', runs);
    } else if (e.type === 'seed' || e.type === 'secret' || e.type === 'checkpoint' || e.type === 'defeat') keep();
  }
  // Erst nach der Landung zeigen, damit die Tafel beim Gleiten nicht im Weg ist
  function showFinish() {
    if (finishShown || screen !== 'play' || !state.finished || !state.p.ground) return;
    finishShown = true;
    const s = summary(progress, room), final = index() === LEVELS.length - 1;
    text('finishTitle', final ? 'Der Klang ist zurück!' : room.name + ' geschafft!');
    text('finishTime', 'Deine Zeit: ' + clockText(state.finishTime) + (newBest ? ' (neue Bestzeit)' : state.assisted ? ' (mit Reisehilfe, zählt nicht als Bestzeit)' : s.best ? ' · Bestzeit ' + clockText(s.best) : ''));
    const total = room.seeds.filter((q) => q.gold).length;
    text('finishGold', state.gold === total ? 'Alle ' + total + ' Verstecke gefunden!' : 'Verstecke: ' + state.gold + ' von ' + total + '. Such ruhig weiter, der Wegweiser hilft.');
    $('finishEnd').hidden = !final;
    $('btnNext').hidden = final;
    $('finish').hidden = false; refresh();
  }
  // Pfeil am Bildrand zum nächstgelegenen fehlenden Samen, nur wenn er nicht im Bild ist
  function point() {
    const el = $('pointer'), i = screen === 'play' && settings.pointer && state.started && !state.p.dead && $('finish').hidden ? nextMissing(state, room, state.p) : -1;
    if (i < 0) { el.hidden = true; return; }
    const q = room.seeds[i], at = view.project(q.x, q.y), w = canvas.clientWidth, h = canvas.clientHeight;
    if (at.x > 0 && at.x < w && at.y > 0 && at.y < h) { el.hidden = true; return; }
    const me = view.project(state.p.x, state.p.y + 0.7), dx = at.x - me.x, dy = at.y - me.y;
    const x = Math.max(34, Math.min(w - 34, at.x));
    let y = Math.max(124, Math.min(h - (controls.isTouch() ? 190 : 70), at.y));
    // nicht auf der Tastenlegende liegen
    if (!$('legend').hidden) { const box = $('legend').getBoundingClientRect(); if (x < box.right + 30) y = Math.max(124, Math.min(y, box.top - 40)); }
    el.hidden = false; el.classList.toggle('gold', !!q.gold); el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    el.firstElementChild.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
    const label = Math.round(Math.hypot(q.x - state.p.x, q.y - state.p.y)) + ' m'; if (el.lastElementChild.textContent !== label) el.lastElementChild.textContent = label;
  }
  function tick() {
    let input;
    if (replay) { const l = replay[replayed]; if (!l) { frozen = true; return false; } replayed++; input = { x: l[0], y: l[1], jump: !!l[2], arm: !!l[3] }; }
    else input = controls.read();
    prev = snapshot();
    step(state, input, room);
    for (const e of state.events) handle(e);
    return true;
  }

  // Der Hinweis oben: erst die Übungsstation an diesem Ort, sonst ein kurzer Wegtipp
  function hintAt(p) {
    const inside = (q) => p.x >= q.x0 && p.x < q.x1 && p.y >= q.y0 && p.y < q.y1;
    const k = (room.stations || []).findIndex(inside);
    if (k >= 0) {
      const st = room.stations[k], q = state.stations[k];
      const have = q.n.reduce((a, b) => a + b, 0), need = st.need.reduce((a, b) => a + b.n, 0);
      return { title: st.title + (q.done ? ' ✓ geschafft' : need > 1 ? ' (' + have + ' von ' + need + ')' : ''), text: st.text, done: q.done };
    }
    const h = room.hints.find(inside);
    return h ? { title: '', text: h.text, done: false } : null;
  }
  function hud() {
    const total = room.seeds.filter((q) => !q.gold).length, golds = room.seeds.length - total;
    text('seedCount', (state.count - state.gold) + ' / ' + total); text('goldCount', state.gold + ' / ' + golds); text('clock', clockText(state.finished ? state.finishTime : state.time));
    const full = maxLight(room); text('lights', '●'.repeat(Math.max(0, state.light)) + '○'.repeat(Math.max(0, full - state.light)));
    if (screen !== 'play') return;
    const h = hintAt(state.p);
    $('hint').hidden = !h || !$('finish').hidden;
    $('hint').classList.toggle('air', !state.p.ground);   // im Flug durchsichtiger, damit die Landestelle sichtbar bleibt
    if (h) { text('hintTitle', h.title); text('hintText', h.text); $('hintTitle').hidden = !h.title; $('hint').classList.toggle('done', h.done); }
  }

  // Ladegröße: was der Browser für diese Seite geholt hat (unverpackt und über die Leitung)
  function loadInfo() {
    const list = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
    let raw = 0, wire = 0; const seen = new Set();
    for (const r of list) { if (seen.has(r.name)) continue; seen.add(r.name); raw += r.decodedBodySize || 0; wire += r.transferSize || 0; }
    return { raw, wire, files: seen.size };
  }
  const mb = (n) => (n / 1048576).toFixed(2).replace('.', ',') + ' MB';
  let statClock = 0;
  function stats(dt) {
    statClock -= dt; if (!settings.stats || statClock > 0) return; statClock = 0.5;
    const l = loadInfo(), i = view.info();
    text('stats', Math.round(view.engine.getFps()) + ' Bilder/s · ' + i.quality + ' · ' + i.width + '×' + i.height + ' · ' + i.drawCalls + ' Zeichenbefehle\ngeladen ' + mb(l.raw) + ' · übertragen ' + mb(l.wire));
  }

  // Gamepad in den Menüs: Steuerkreuz wählt, A drückt
  function padMenus() {
    const g = (navigator.getGamepads ? [...navigator.getGamepads()] : []).find((q) => q && q.connected !== false);
    const b = (i) => !!(g && g.buttons[i] && g.buttons[i].pressed);
    const keys = [0, 12, 13, 14, 15].map((i) => (b(i) ? '1' : '0')).join('');
    const was = padKeys; padKeys = keys;
    if (screen === 'play' || !g || !was) return;
    const pressed = (k) => keys[k] === '1' && was[k] === '0';
    const root = screen === 'levels' ? $('levels') : screen === 'menu' ? $('menu') : $('start');
    const list = [...root.querySelectorAll('button:not([disabled])')];
    const move = pressed(2) || pressed(4) ? 1 : pressed(1) || pressed(3) ? -1 : 0;
    if (move && list.length) { const i = list.indexOf(document.activeElement); list[(i + move + list.length) % list.length].focus(); }
    if (pressed(0) && list.includes(document.activeElement)) document.activeElement.click();
  }

  function frame() {
    const now = performance.now(), real = (now - last) / 1000, dt = Math.min(0.1, real); last = now;
    if (screen === 'play' && !frozen) {
      acc += dt * (replay ? replaySpeed : 1); let n = 0; const most = replay ? 6 * replaySpeed : 6;
      while (acc >= DT - 1e-4 && n < most) { if (!tick()) break; acc = Math.max(0, acc - DT); n++; }
      if (n === most) acc = 0;                          // nach einem Hänger nicht nachrennen
      if (settings.quality === 'auto' && !document.hidden) auto.frame(real);
    }
    const menu = controls.menuPressed();
    if (menu && !padMenu) {
      if (screen === 'play') { keep(); go('menu'); } else if (screen === 'menu') go('play');
      else if (screen === 'start') { audio.unlock(); go('levels'); }
      else { const at = document.activeElement; const b = at && at.closest && at.closest('#levelList') ? at : nextButton(); if (b) b.click(); }
    }
    padMenu = menu;
    padMenus();
    ringHint = ringCandidate(state, room);
    view.draw(state, prev, screen === 'play' && !frozen ? Math.min(1, acc / DT) : 1, screen === 'menu' ? 0 : dt, ringHint);
    view.render();
    showFinish(); point(); hud(); stats(dt);
  }

  // ---------- Bedienung ----------
  $('btnStart').onclick = () => { audio.unlock(); audio.play('ui'); go('levels'); };
  $('btnBack').onclick = () => { audio.play('ui'); go('start'); };
  $('btnMenu').onclick = () => { audio.play('ui'); if (screen !== 'menu') keep(); go(screen === 'menu' ? 'play' : 'menu'); };
  $('btnResume').onclick = () => { audio.play('ui'); go('play'); };
  $('btnCheckpoint').onclick = toCheckpoint;
  $('btnTravel').onclick = toMissing;
  $('btnLevels').onclick = toLevels; $('btnFinishLevels').onclick = toLevels;
  $('btnNext').onclick = () => { const next = LEVELS[index() + 1]; if (next) { keep(); enter(next, !!runs[next.id]); } };
  $('optPointer').onchange = (e) => { settings.pointer = e.target.checked; save(); };
  $('btnRestart').onclick = restart; $('btnAgain').onclick = restart;
  $('btnContinue').onclick = () => { $('finish').hidden = true; $('btnContinue').blur(); };
  $('legendClose').onclick = () => { settings.legend = false; $('legendClose').blur(); save(); };
  for (const b of document.querySelectorAll('[data-quality]')) b.onclick = () => { settings.quality = b.dataset.quality; applyQuality(); audio.play('ui'); save(); };
  $('optStats').onchange = (e) => { settings.stats = e.target.checked; statClock = 0; save(); };
  $('optLegend').onchange = (e) => { settings.legend = e.target.checked; save(); };
  $('optSound').onchange = (e) => { audio.set(e.target.checked); audio.play('ui'); refresh(); };
  addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); if (screen === 'play') { keep(); go('menu'); } else if (screen === 'menu') go('play'); else if (screen === 'levels') go('start'); }
    else if (e.code === 'KeyH') { settings.legend = !settings.legend; save(); }
    else if (e.code === 'KeyR' && screen === 'play') toCheckpoint();
    else if (e.code === 'Enter' && screen === 'start') { e.preventDefault(); $('btnStart').click(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'play' && !replay) { keep(); go('menu'); } last = performance.now(); });
  addEventListener('pagehide', () => { if (screen === 'play' || screen === 'menu') keep(); });
  let resizeQueued = false;
  addEventListener('resize', () => { if (resizeQueued) return; resizeQueued = true; requestAnimationFrame(() => { resizeQueued = false; view.resize(); view.snap(); }); });
  watchGpu(canvas, { onLost: () => { if (screen === 'play') go('menu'); } });

  applyQuality(); view.snap(); refresh();
  view.engine.runRenderLoop(frame);
  const boot = $('boot'); view.ready(() => { if (boot) boot.remove(); document.body.classList.add('ready'); });

  // Schnittstelle für die automatischen Tests
  window.__game = {
    shell: () => ({ screen, level: room.id, quality: settings.quality, shownQuality: view.info().quality, legend: !$('legend').hidden, stats: !$('stats').hidden, touch: !$('touch').hidden, best: summary(progress, room).best, sounds: audio.log.slice(), soundOn: audio.enabled(), fps: view.engine.getFps(), finish: !$('finish').hidden, replayed, frozen, load: loadInfo() }),
    sim: () => JSON.parse(JSON.stringify(state)),
    progress: () => JSON.parse(JSON.stringify(progress)),
    view: () => view.info(),
    ready: () => new Promise((r) => view.ready(() => r(true))),
    timing: () => view.timing(),
    project: (x, y) => view.project(x, y),
    qualities: Object.keys(QUALITY),
    // Level ohne Freischaltprüfung laden (nur für Tests)
    enter(id) { enter(levelById(id), false); },
    replay(id, log, speed = 1) { fresh(levelById(id)); replay = log; replaySpeed = speed; replayed = 0; frozen = false; go('play'); },
    freeze(v) { frozen = !!v; acc = 0; last = performance.now(); },
    // Für die Prüfung von Ende und Bestzeit: alle Samen bis auf die genannten als gesammelt zählen
    grant(...open) { state.got = state.got.map((v, i) => !open.includes(i)); state.count = state.got.filter(Boolean).length; state.gold = room.seeds.filter((q, i) => q.gold && state.got[i]).length; },
    // Für Bildschirmfotos und gezielte Prüfungen: Figur versetzen
    place(x, y, extra = {}) { Object.assign(state.p, { x, y, vx: 0, vy: 0, arm: null }, extra); prev = snapshot(); view.snap(); }
  };
  if (!params.has('nosw') && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
