// Verbindet Logik, Darstellung, Steuerung, Ton und Oberfläche.
import { createGame, step, respawn, ringCandidate, nextMissing, travel, DT } from './sim/sim.js';
import { ROOM } from './sim/room.js';
import { createControls } from './ui/controls.js';
import { createAudio } from './ui/audio.js';
import { gpuFailed, watchGpu } from './ui/gpu.js';
import { createView, LEVELS } from './view/view.js';
import { createAuto } from './ui/auto.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const store = {
  get(k, fallback) { try { const v = localStorage.getItem('funkel_' + k); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
  set(k, v) { try { localStorage.setItem('funkel_' + k, JSON.stringify(v)); } catch (e) { /* privates Fenster: gilt nur jetzt */ } }
};
const saved = store.get('settings', {});
const settings = { quality: ['niedrig', 'mittel', 'hoch', 'auto'].includes(saved.quality) ? saved.quality : 'auto', stats: saved.stats === true, legend: saved.legend !== false, pointer: saved.pointer !== false };
if (['niedrig', 'mittel', 'hoch', 'auto'].includes(params.get('q'))) settings.quality = params.get('q');
let best = Number(store.get('best', 0)) || 0;

const canvas = $('scene');
let view = null;
try { if (!window.BABYLON) throw new Error('Babylon fehlt'); view = createView(canvas, ROOM); } catch (e) { console.warn(e); gpuFailed(); }
if (view) start();

function start() {
  const audio = createAudio(), controls = createControls({ onFirstTouch: () => refresh() });
  let state = createGame(ROOM), screen = 'start', acc = 0, last = performance.now(), replay = null, frozen = false, padMenu = false, ringHint = -1, finishShown = false, replayed = 0;
  const snapshot = () => ({ x: state.p.x, y: state.p.y, cx: state.crate.x, cy: state.crate.y });
  let prev = snapshot();
  const auto = createAuto((name) => { if (settings.quality === 'auto') view.setQuality(name); });
  const applyQuality = () => { if (settings.quality === 'auto') { auto.reset(); view.setQuality(auto.level()); } else view.setQuality(settings.quality); };
  const clockText = (t) => Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0');
  const shown = {};
  const text = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } };

  function refresh() {
    const playing = screen === 'play';
    controls.setEnabled(playing);
    $('start').hidden = screen !== 'start'; $('menu').hidden = screen !== 'menu'; $('hud').hidden = screen === 'start';
    $('legend').hidden = !(playing && settings.legend && !controls.isTouch());
    $('stats').hidden = !settings.stats;
    for (const b of document.querySelectorAll('[data-quality]')) b.setAttribute('aria-pressed', String(b.dataset.quality === settings.quality));
    $('optStats').checked = settings.stats; $('optLegend').checked = settings.legend; $('optSound').checked = audio.enabled(); $('optPointer').checked = settings.pointer;
    $('btnTravel').disabled = state.count === ROOM.seeds.length;
    text('best', best ? 'Bestzeit: ' + clockText(best) : 'Noch keine Bestzeit');
    text('bestStart', best ? 'Deine Bestzeit: ' + clockText(best) : '');
    document.body.dataset.screen = screen;
    if (!playing) { $('hint').hidden = true; $('pointer').hidden = true; }
  }
  function go(next) { screen = next; acc = 0; last = performance.now(); refresh(); if (next === 'menu') $('btnResume').focus({ preventScroll: true }); else if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
  const save = () => { store.set('settings', settings); refresh(); };
  function restart() { state = createGame(ROOM); prev = snapshot(); finishShown = false; $('finish').hidden = true; view.snap(); go('play'); }
  function toMissing() { if (!travel(state, ROOM)) return; for (const e of state.events) { view.event(e, state); audio.play(e.type); } prev = snapshot(); go('play'); }
  function toCheckpoint() { respawn(state, ROOM, true); for (const e of state.events) { view.event(e, state); audio.play(e.type); } prev = snapshot(); go('play'); }

  function handle(e) {
    view.event(e, state);
    if (e.type === 'seed') { audio.play('seed', e.n); } else audio.play(e.type, e.v);
  }
  // Erst nach der Landung zeigen, damit die Tafel beim Gleiten nicht im Weg ist
  function showFinish() {
    if (finishShown || !state.finished || !state.p.ground) return;
    finishShown = true;
    // Bestzeit nur für selbst gespielte Läufe ohne Reise zum fehlenden Samen
    const time = state.finishTime, record = !replay && !state.assisted && (!best || time < best);
    if (record) { best = time; store.set('best', best); }
    text('finishTime', 'Deine Zeit: ' + clockText(time) + (record ? ' (neue Bestzeit)' : state.assisted ? ' (mit Reisehilfe, zählt nicht als Bestzeit)' : best ? ' · Bestzeit ' + clockText(best) : ''));
    text('finishGold', state.gold === 3 ? 'Alle drei Verstecke gefunden!' : 'Verstecke: ' + state.gold + ' von 3. Such ruhig weiter, der Wegweiser hilft.');
    $('finish').hidden = false; refresh();
  }
  const normalTotal = ROOM.seeds.filter((q) => !q.gold).length;
  // Pfeil am Bildrand zum nächstgelegenen fehlenden Samen, nur wenn er nicht im Bild ist
  function point() {
    const el = $('pointer'), i = screen === 'play' && settings.pointer && state.started && !state.p.dead && $('finish').hidden ? nextMissing(state, ROOM, state.p) : -1;
    if (i < 0) { el.hidden = true; return; }
    const q = ROOM.seeds[i], at = view.project(q.x, q.y), w = canvas.clientWidth, h = canvas.clientHeight;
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
    if (replay) { const l = replay[replayed++]; input = l ? { x: l[0], y: l[1], jump: !!l[2], arm: !!l[3] } : null; if (!input) { frozen = true; return false; } }
    else input = controls.read();
    prev = snapshot();
    step(state, input, ROOM);
    for (const e of state.events) handle(e);
    return true;
  }

  function hud() {
    text('seedCount', (state.count - state.gold) + ' / ' + normalTotal); text('goldCount', state.gold + ' / 3'); text('clock', clockText(state.finished ? state.finishTime : state.time));
    if (screen !== 'play') return;
    const p = state.p, h = ROOM.hints.find((q) => p.x >= q.x0 && p.x < q.x1 && p.y >= q.y0 && p.y < q.y1);
    $('hint').hidden = !h || !$('finish').hidden; if (h) text('hint', h.text);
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

  function frame() {
    const now = performance.now(), real = (now - last) / 1000, dt = Math.min(0.1, real); last = now;
    if (screen === 'play' && !frozen) {
      acc += dt; let n = 0;
      while (acc >= DT - 1e-4 && n < 6) { if (!tick()) break; acc = Math.max(0, acc - DT); n++; }
      if (n === 6) acc = 0;                          // nach einem Hänger nicht nachrennen
      if (settings.quality === 'auto' && !document.hidden) auto.frame(real);
    }
    const menu = controls.menuPressed();
    if (menu && !padMenu) { if (screen === 'play') go('menu'); else if (screen === 'menu') go('play'); else { audio.unlock(); go('play'); } }
    padMenu = menu;
    ringHint = ringCandidate(state, ROOM);
    view.draw(state, prev, screen === 'play' && !frozen ? Math.min(1, acc / DT) : 1, screen === 'menu' ? 0 : dt, ringHint);
    view.render();
    showFinish(); point(); hud(); stats(dt);
  }

  // ---------- Bedienung ----------
  $('btnStart').onclick = () => { audio.unlock(); audio.play('ui'); go('play'); };
  $('btnMenu').onclick = () => { audio.play('ui'); go(screen === 'menu' ? 'play' : 'menu'); };
  $('btnResume').onclick = () => { audio.play('ui'); go('play'); };
  $('btnCheckpoint').onclick = toCheckpoint;
  $('btnTravel').onclick = toMissing;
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
    if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); if (screen === 'play') go('menu'); else if (screen === 'menu') go('play'); }
    else if (e.code === 'KeyH') { settings.legend = !settings.legend; save(); }
    else if (e.code === 'KeyR' && screen === 'play') toCheckpoint();
    else if (e.code === 'Enter' && screen === 'start') { e.preventDefault(); $('btnStart').click(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'play' && !replay) go('menu'); last = performance.now(); });
  let resizeQueued = false;
  addEventListener('resize', () => { if (resizeQueued) return; resizeQueued = true; requestAnimationFrame(() => { resizeQueued = false; view.resize(); view.snap(); }); });
  watchGpu(canvas, { onLost: () => { if (screen === 'play') go('menu'); } });

  applyQuality(); view.snap(); refresh();
  view.engine.runRenderLoop(frame);
  const boot = $('boot'); view.scene.executeWhenReady(() => { if (boot) boot.remove(); document.body.classList.add('ready'); });

  // Schnittstelle für die automatischen Tests
  window.__game = {
    shell: () => ({ screen, quality: settings.quality, level: view.info().quality, legend: !$('legend').hidden, stats: !$('stats').hidden, touch: !$('touch').hidden, best, sounds: audio.log.slice(), soundOn: audio.enabled(), fps: view.engine.getFps(), finish: !$('finish').hidden, replayed, frozen, load: loadInfo() }),
    sim: () => JSON.parse(JSON.stringify(state)),
    view: () => view.info(),
    timing: () => view.timing(),
    project: (x, y) => view.project(x, y),
    levels: Object.keys(LEVELS),
    replay(log) { restart(); replay = log; replayed = 0; frozen = false; },
    freeze(v) { frozen = !!v; acc = 0; last = performance.now(); },
    // Für die Prüfung von Ende und Bestzeit: alle Samen bis auf die genannten als gesammelt zählen
    grant(...open) { state.got = state.got.map((v, i) => !open.includes(i)); state.count = state.got.filter(Boolean).length; state.gold = ROOM.seeds.filter((q, i) => q.gold && state.got[i]).length; },
    // Für Bildschirmfotos und gezielte Prüfungen: Figur versetzen
    place(x, y, extra = {}) { Object.assign(state.p, { x, y, vx: 0, vy: 0, arm: null }, extra); prev = snapshot(); view.snap(); }
  };
  if (!params.has('nosw') && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
