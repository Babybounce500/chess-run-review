// Einstieg: verbindet Simulation, Darstellung, Eingabe, Ton, Menüs und Speichern.
import { createRace, stepRace, ranking, MODE_NAMES } from './race.js';
import { DT, respawn } from './physics.js';
import { getTrack, timeKey } from './tracks.js';
import { EVENTS, COLORS, raceConfig, freeConfig, applyResult, buyUpgrade, eventById, isUnlocked, unlockedTracks, totalMedals } from './campaign.js';
import { createStore, freshProgress } from './save.js';
import { createView } from './render/view.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createHud } from './ui/hud.js';
import { createMenus } from './ui/menus.js';
import { createBrain, aiDrive } from './ai.js';
import { fmtTime } from './util.js';

const query = new URLSearchParams(location.search), TEST = query.has('test');
const root = document.getElementById('app');
const store = createStore();
const audio = createAudio();
let view;
try { view = createView(document.getElementById('stage')); }
catch (e) { document.getElementById('boot').textContent = 'Dieses Gerät kann die 3D-Grafik (WebGL 2) nicht starten.'; throw e; }

const app = {
  store, audio, slot: store.active(), progress: null, settings: store.settings(), race: null,
  storageBroken: () => store.broken,
  wantsFocus: () => input.source() !== 'touch' && !matchMedia('(pointer: coarse)').matches,
  do: (a, b, el) => act(a, b, el)
};
app.progress = store.load(app.slot);

const hud = createHud(root);
const menus = createMenus(root, app);
const input = createInput({ root, onAction: (a) => action(a), onNav: (d) => menus.nav(d) });

let screen = 'menu', prev = [], acc = 0, last = 0, active = null, doneAt = 0, demoBrain = null, autopilot = null, speed = 1, wrongShown = 0, loopHint = '', frames = [], back = [];
const free = { mode: 'race', track: 'hafen', count: 3 };

function applySettings() { const s = app.settings; view.setQuality(s.quality); view.setCamera(s.camera); view.setShake(s.shake); input.setAutogas(s.autogas); }
const saveProgress = () => store.save(app.progress, app.slot);
const colorHex = () => (COLORS.find((c) => c.id === app.progress.color && totalMedals(app.progress) >= c.medals) || COLORS[0]).hex;

// Hintergrund im Menü: die Gegner fahren für sich
function demo() {
  const cfg = freeConfig({ mode: 'race', track: app.race && !app.race.track.arena ? app.race.track.id : 'hafen', count: 3, progress: freshProgress(), color: colorHex(), seed: 4 });
  cfg.laps = 999;
  const race = createRace(cfg); race.t = 0; race.state = 'racing';
  app.race = race; demoBrain = createBrain('clean', 3); active = null;
  view.setRace(race); prev = []; acc = 0;
}

function startRace(setup) {
  active = setup;
  const seed = TEST && query.has('seed') ? Number(query.get('seed')) : 1 + Math.floor(Math.random() * 1000);
  const cfg = setup.event ? raceConfig(setup.event, app.progress, colorHex(), seed, app.settings.difficulty) : freeConfig({ ...setup.free, difficulty: app.settings.difficulty, progress: app.progress, color: colorHex(), seed });
  const race = createRace(cfg);
  app.race = race; doneAt = 0; wrongShown = 0; autopilot = null;
  view.setRace(race, race.mode === 'time' ? store.ghost(race.track.id) : null);
  hud.setRace(race); prev = []; acc = 0; back = []; loopHint = '';
  menus.hide(); setScreen('play');
  hud.message(MODE_NAMES[race.mode] + ' · ' + race.track.name, 2.8);
  audio.unlock();
}

function setScreen(s) {
  screen = s; document.body.dataset.screen = s;
  input.setEnabled(s === 'play');
  hud.show(s === 'play' || s === 'pause');
  if (s !== 'play') audio.engine(null);
}

function open(name, arg, push = true) {
  if (push && menus.current && menus.current !== name && menus.current !== 'talk') back.push([menus.current, menus.lastArg]);
  menus.show(name, arg);
}
function home() { back = []; if (app.race && active) demo(); setScreen('menu'); menus.show('menu'); }
function goBack() {
  if (menus.current === 'talk') return menus.advance(true);
  if (menus.current === 'pause') return resume();
  if (menus.current === 'result' || menus.current === 'menu') return;
  const last = back.pop();
  if (last) menus.show(last[0], last[1]);
  else if (screen === 'pause') menus.show('pause'); else if (screen === 'result') home(); else { setScreen('menu'); menus.show('menu'); }
}
function pause() { if (screen !== 'play' || app.race.state === 'done') return; setScreen('pause'); back = []; menus.show('pause'); }
function resume() { if (screen !== 'pause') return; menus.hide(); back = []; setScreen('play'); last = performance.now(); }

function launchEvent(id) {
  const e = eventById(id); if (!e || !isUnlocked(app.progress, id)) return;
  const go = () => startRace({ event: e });
  if (e.intro && !(app.progress.medals[id] > 0) && !(active && active.event && active.event.id === id)) { setScreen('menu'); menus.talk(e.intro, go); } else go();
}

function action(a) {
  if (a === 'pause' || a === 'start') { if (screen === 'play') pause(); else if (screen === 'pause') resume(); else if (a === 'start') menus.nav('ok'); }
  else if (a === 'back') { if (screen === 'play') pause(); else goBack(); }
  else if (a === 'reset' && screen === 'play') resetPlayer();
  else if (a === 'camera') { app.settings.camera = (app.settings.camera + 1) % 3; store.saveSettings(app.settings); view.setCamera(app.settings.camera); hud.message('Kamera: ' + ['Verfolger', 'Weit', 'Tief'][app.settings.camera], 1.2); }
}
function resetPlayer() {
  const r = app.race, c = r.player;
  if (r.state !== 'racing' || r.track.arena || c.finished || c.ghost > 0 || c.loop >= 0) return;
  const events = []; respawn(c, r.track, events, 'reset'); hud.message('Zurück auf der Bahn', 1.2);
}

function act(a, arg) {
  audio.play('ui');
  const s = app.settings;
  switch (a) {
    case 'back': return goBack();
    case 'campaign': if (screen === 'result') { back = []; setScreen('menu'); demo(); return menus.show('campaign'); } return open('campaign');
    case 'free': if (screen === 'result') { back = []; setScreen('menu'); demo(); return menus.show('free', free); } return open('free', free);
    case 'garage': case 'slots': case 'options': case 'help': return open(a);
    case 'brief': if (screen === 'result') { setScreen('menu'); demo(); back = [['campaign']]; return menus.show('brief', arg); } return open('brief', arg);
    case 'start': return launchEvent(arg);
    case 'talk': { const e = eventById(arg); const keep = back.slice(); return menus.talk(e.intro, () => { back = keep; menus.show('brief', arg); }); }
    case 'next': return menus.advance(false);
    case 'skip': return menus.advance(true);
    case 'fmode': free.mode = arg; return open('free', free, false);
    case 'ftrack': free.track = arg; return open('free', free, false);
    case 'fcount': free.count = Number(arg); return open('free', free, false);
    case 'fstart': if (!unlockedTracks(app.progress).has(free.track)) return null; return startRace({ free: { ...free } });
    case 'buy': if (buyUpgrade(app.progress, arg)) { saveProgress(); audio.play('pickup'); } return open('garage', undefined, false);
    case 'color': app.progress.color = arg; saveProgress(); return open('garage', undefined, false);
    case 'resume': return resume();
    case 'restart': return startRace(active);
    case 'reset': resume(); return resetPlayer();
    case 'quit': return home();
    case 'use': app.slot = Number(arg); store.setActive(app.slot); app.progress = store.load(app.slot); return open('slots', 'Platz ' + app.slot + ' ist aktiv.', false);
    case 'erase': {
      const b = document.querySelector(`[data-do="erase:${arg}"]`);
      if (b && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Wirklich?'; return null; }
      store.erase(Number(arg)); if (Number(arg) === app.slot) app.progress = freshProgress(); return open('slots', 'Platz ' + arg + ' gelöscht.', false);
    }
    case 'export': { const t = document.getElementById('transfer'); t.value = store.export(app.progress); t.focus(); t.select(); try { navigator.clipboard.writeText(t.value).then(() => menus.note('Exportiert und in die Zwischenablage kopiert.'), () => menus.note('Exportiert. Den Text kopieren und aufbewahren.')); } catch (e) { menus.note('Exportiert. Den Text kopieren und aufbewahren.'); } return null; }
    case 'import': {
      const t = document.getElementById('transfer'), data = store.import(t.value);
      if (!data) return menus.note('Das ist kein gültiger Spielstand. Nichts geändert.');
      const b = document.querySelector('[data-do="import"]');
      if (store.slot(app.slot).state === 'ok' && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Platz ' + app.slot + ' überschreiben?'; return null; }
      app.progress = data; saveProgress(); return open('slots', 'Importiert in Platz ' + app.slot + '.', false);
    }
    case 'opt': {
      const cycle = (list, v) => list[(list.indexOf(v) + 1) % list.length];
      if (arg === 'sound') audio.toggle(); else if (arg === 'engine') audio.toggleEngine();
      else if (arg === 'quality') { s.quality = cycle(['auto', 'low', 'medium', 'high'], s.quality); view.setQuality(s.quality); view.setRace(app.race); }
      else if (arg === 'autogas') s.autogas = !s.autogas; else if (arg === 'shake') s.shake = !s.shake;
      else if (arg === 'camera') s.camera = (s.camera + 1) % 3; else if (arg === 'difficulty') s.difficulty = cycle(['leicht', 'normal', 'schwer'], s.difficulty);
      store.saveSettings(s); view.setCamera(s.camera); view.setShake(s.shake); input.setAutogas(s.autogas);
      open('options', undefined, false); const b = document.querySelector(`[data-do="opt:${arg}"]`); if (b && app.wantsFocus()) b.focus();
      return null;
    }
    default: return null;
  }
}

// Ereignisse der Simulation: Ton, Wackeln, Funken, Meldungen
function handle(race, events) {
  if (!active) return;
  const me = race.player;
  for (const e of events) {
    const mine = e.car === me, near = e.car && Math.hypot(e.car.x - me.x, e.car.z - me.z) < 45;
    switch (e.type) {
      case 'tick': hud.count(String(e.n)); audio.play('tick'); break;
      case 'go': hud.count('LOS!'); audio.play('go'); break;
      case 'boost': if (mine) audio.play('boost'); break;
      case 'drift': if (mine) audio.play('drift'); break;
      case 'driftboost': if (mine) audio.play('driftboost'); break;
      case 'trail': if (mine) audio.play('trail'); break;
      case 'wall': if (mine) { audio.play('wall'); audio.vibrate(40); view.shake(Math.min(1, e.impact / 30)); view.burst(me.x, me.y + 0.7, me.z, '#ffd23c', 16); } break;
      case 'bump': if (mine || e.other === me) { audio.play('bump'); view.shake(0.35); view.burst(me.x, me.y + 0.8, me.z, '#ffffff', 8); } break;
      case 'ram': view.burst(e.car.x, e.car.y + 1, e.car.z, e.car.color, 30, 18); audio.play('zap'); view.shake(0.6); hud.message('Treffer! Schild ' + Math.max(0, Math.round(e.car.hp)) + ' %', 1.2); break;
      case 'trailhit':
        if (near) view.burst(e.car.x, e.car.y + 1, e.car.z, e.by.color, 26, 18);
        if (mine) { audio.play('zap'); audio.vibrate([60, 40, 60]); view.shake(1); hud.flash(e.by.color); hud.message('In die Spur von ' + e.by.name + '!', 1.5); }
        else if (e.by === me) { audio.play('zap'); hud.message(e.car.name + ' hängt in deiner Spur!', 1.6); }
        break;
      case 'wipe': view.burst(e.car.x, e.car.y + 1, e.car.z, e.car.color, 80, 24); audio.play('wipe'); if (mine) { view.shake(1.3); hud.flash('#ff2a3d'); } else hud.message(e.car.name + (race.mode === 'chase' ? ' ist gestellt!' : ' ist raus'), 1.6); break;
      case 'eliminated': view.burst(e.car.x, e.car.y + 1, e.car.z, e.car.color, 60, 20); audio.play('wipe'); hud.message(mine ? 'Du bist ausgeschieden' : e.car.name + ' ist ausgeschieden', 2); break;
      case 'pickup': if (mine) { audio.play('pickup'); view.burst(me.x, me.y + 1.2, me.z, '#5dffb0', 10, 8); } break;
      case 'pad': if (mine) { audio.play('pad'); view.shake(0.25); } break;
      case 'land': if (mine) { audio.play('land'); view.shake(Math.min(0.7, e.air * 0.5)); view.burst(me.x, me.y + 0.2, me.z, me.color, 14); } break;
      case 'respawn': if (mine) { hud.message(e.why === 'fall' ? 'Abgestürzt – mehr Tempo vor der Kante' : 'Zurück auf der Bahn', 2); audio.play('bad'); } break;
      case 'loop': if (mine) { audio.play('pad'); hud.message('Looping!', 1); } break;
      case 'loopassist': if (mine) { hud.message('Haftfeld schiebt an', 1.8); audio.play('driftboost'); } break;
      case 'loopexit': if (mine) view.shake(0.3); break;
      case 'lap': if (mine && e.car.lap < race.laps) { audio.play('lap'); hud.message((race.laps - e.car.lap === 1 && race.mode !== 'elim' ? 'Letzte Runde · ' : 'Runde · ') + fmtTime(e.time), 2); } break;
      case 'done': doneAt = performance.now(); audio.play(e.result.won ? 'good' : 'bad'); hud.count(e.result.won ? (e.result.place === 1 ? 'SIEG' : 'ZIEL') : 'AUS', 1.6); break;
      default: break;
    }
  }
}

function showResult() {
  const race = app.race, r = race.result, p = app.progress, track = race.track.id;
  p.races++; if (r.won) p.wins++;
  let record = false;
  if (r.mode === 'time' && race.player.finished) {
    const key = timeKey(track), old = p.times[key];
    if (!old || r.time < old) { p.times[key] = r.time; record = true; store.saveGhost(track, r.time, race.ghost); }
  }
  let reward = null; const event = active.event || null;
  if (event) { reward = applyResult(p, event, r); if (reward.finished) p.finished = true; }
  else if (r.won) { const credits = 40 + r.medal * 20; p.credits = Math.min(999999, p.credits + credits); reward = { credits, medal: r.medal }; }
  saveProgress();
  const board = race.mode === 'time' ? null : ranking(race).map((c) => ({ name: c.name, color: c.color, me: c.isPlayer }));
  setScreen('result'); back = [];
  const show = () => menus.show('result', { result: r, reward, event, board, record });
  if (event && reward.first && event.outro) menus.talk(event.outro, show); else show();
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!last) last = now;
  const ms = now - last; last = now;
  if (TEST) { frames.push(ms); if (frames.length > 2000) frames.shift(); }
  if (document.hidden) return;
  view.frameTime(ms);
  const dt = Math.min(0.1, ms / 1000), race = app.race;
  const cmd = input.read();
  const running = screen !== 'pause';
  if (running) {
    acc += dt * speed;
    let steps = 0; const max = Math.ceil(6 * speed);
    while (acc >= DT && steps++ < max) {
      prev = race.cars.map((c) => ({ x: c.x, y: c.y, z: c.z, h: c.h }));
      const drive = !active ? aiDrive(race.player, race, demoBrain, DT) : autopilot ? aiDrive(race.player, race, autopilot, DT) : cmd;
      handle(race, stepRace(race, drive, DT));
      acc -= DT;
    }
    if (steps >= max) acc = 0;
  }
  const me = race.player;
  if (screen === 'play' && active && me.loop < 0 && !race.track.arena) for (const l of race.track.loops) { const to = l.s0 - me.s, key = me.lap + ':' + l.first; if (to > 40 && to < 120 && loopHint !== key) { loopHint = key; hud.message('Looping voraus · Haftfeld ab 120 km/h', 1.4); } }
  view.render(race, prev, running ? Math.min(1, acc / DT) : 1, running ? dt : 0, { intro: active && race.state === 'countdown' ? Math.max(0, (-race.t - 0.6) / 2.6) : 0 });
  if (screen === 'play') {
    hud.update(race, dt);
    if (me.wrong > 1.2 && now - wrongShown > 1500) { wrongShown = now; hud.message('Falsche Richtung! (R setzt zurück)', 1.4); }
    audio.engine(race.state === 'done' || me.out ? null : Math.min(1, Math.abs(me.v) / 82));
    if (race.state === 'done' && doneAt && now - doneAt > 2200 / speed) { doneAt = 0; showResult(); }
  }
}

document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else last = 0; });
addEventListener('blur', () => pause());
document.getElementById('btnPause').addEventListener('click', () => pause());
addEventListener('pointerdown', () => audio.unlock(), { once: true });

applySettings();
demo(); setScreen('menu'); menus.show('menu');
document.getElementById('boot').remove();
requestAnimationFrame(frame);

// Fenster für Tests: nur Lesen, außer mit ?test
window.__game = {
  shell: () => ({ screen, panel: menus.current, slot: app.slot, touch: input.isTouch() }),
  sim: () => { const r = app.race; if (!r) return null; const c = r.player; return { demo: !active, mode: r.mode, track: r.track.id, state: r.state, t: r.t, result: r.result, event: active && active.event ? active.event.id : null, player: { x: c.x, y: c.y, z: c.z, h: c.h, v: c.v, d: c.d, lap: c.lap, prog: c.prog, energy: c.energy, loop: c.loop, grounded: c.grounded, s: c.s, drift: c.drift, boosting: c.boosting, trail: c.trailOn, resets: c.resets, walls: c.wallHits, steer: c.steer }, cars: r.cars.length }; },
  view: () => view.info(), sounds: () => audio.log.slice(), engine: () => ({ running: audio.engineRunning(), enabled: audio.engineEnabled() }),
  progress: () => JSON.parse(JSON.stringify(app.progress))
};
if (TEST) window.__test = {
  frames() { const f = frames; frames = []; return f; },
  speed(n) { speed = n; },
  auto(persona = 'ace') { autopilot = persona ? createBrain(persona, 99, 1) : null; },
  event(id) { startRace({ event: eventById(id) }); },
  free(mode, track, count = 5) { startRace({ free: { mode, track, count } }); },
  unlock() { for (const e of EVENTS) app.progress.medals[e.id] = app.progress.medals[e.id] || 1; saveProgress(); },
  set(patch) { Object.assign(app.race.player, patch); },
  skipCount() { if (app.race.state === 'countdown') app.race.t = -0.01; },
  race: () => app.race, getTrack, screen: (x, y, z) => view.project(x, y, z)
};
if ('serviceWorker' in navigator && !query.has('nosw') && !TEST) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
