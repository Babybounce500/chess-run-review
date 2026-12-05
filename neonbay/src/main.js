// Verdrahtung: fester Takt, Eingaben, Kamera, Anzeige, Geschichte, Speichern.
import { createShell } from './kit/shell.js';
import { createControls } from './kit/controls.js';
import { createAudio } from './kit/audio.js';
import { createWorld } from './world.js';
import { createState, step, recover, canExit, speedOf } from './sim.js';
import { createCamera, updateCamera } from './camera.js';
import { createView } from './view.js';
import { createMinimap } from './minimap.js';
import { createNav } from './nav.js';
import { wrapAngle } from './vehicles.js';
import { DT, QUALITY } from './config.js';
import { createLife, setCounts } from './life.js';
import { npcList } from './interact.js';
import { actions, answer, skip, guide, givers, beginStory, startQuest, abortQuest, retryQuest, chooseVehicle, choosePaint, questById, kindOf, CHAPTERS, testJump, testFail, stepsOf, QUESTS } from './story/engine.js';
import { ENDINGS } from './content/missions.js';
import { MEDALS } from './story/race.js';
import { createSaves } from './save.js';
import { createGameUI } from './ui/gameui.js';
import { tasksPanel, garagePanel, slotsPanel, citiesPanel, jobsPanel, shopPanel, albumPanel } from './ui/panels.js';
import { CITIES, cityOf } from './cities/index.js';
import { startJob, cancelJob, jobGuide } from './jobs.js';
import { shopById, shopsFor, buy as buyItem } from './shops.js';
import { playTravel, playArrival, kindOfTrip } from './ui/travel.js';

const qs = new URLSearchParams(location.search);
const TEST = qs.has('test');
const requestedCity = qs.get('city');
let savedCity = 'neonbay';
try { savedCity = localStorage.getItem('neonbay_active_city') || 'neonbay'; } catch (e) { /* URLs still allow a one-session choice */ }
const city = cityOf(CITIES[requestedCity] ? requestedCity : savedCity);
const audio = createAudio('neonbay');
const world = createWorld(city);
const nav = createNav(world);
const stage = document.getElementById('stage');
const saves = createSaves(world, { get: (k) => localStorage.getItem(k), set: (k, v) => { localStorage.setItem(k, v); return true; }, del: (k) => localStorage.removeItem(k) });

let state = createState(world), prev = null, acc = 0, playing = false, saveT = 0, hintShown = false, saveWarned = -1e9;
let cam = createCamera(state.player.h);
let intro = null, lastRace = null;
const pending = { use: false, alt: false, jump: false, horn: false };

function save() {
  if (!playing) return true;
  const ok = saves.save(state);
  if (!ok && performance.now() - saveWarned > 45000) { saveWarned = performance.now(); shell.toast('Speichern nicht möglich: Gerätespeicher voll oder gesperrt.'); }
  return ok;
}
const counts = () => QUALITY[view.quality()];
function place(next) {
  state = next; prev = null; acc = 0; intro = null; lastRace = null;
  cam = createCamera(state.mode === 'car' ? state.car.h : state.player.h);
  view.reset(); ui.clear(); createLife(world, state, counts());
  if (state.quest) state.life.closed = stepsOf(state)[state.quest.step].type === 'race';
  if (state.life.closed) state.life.cars.length = 0;
}
function enterGame(next) {
  place(next || saves.hydrate(createState(world)));
  playing = true; hintShown = false; last = performance.now();
  const events = []; beginStory(world, state, events); handle(events, true);
  save();
}

function chooseCity(id, opts = {}) {
  if (!CITIES[id] || id === city.id) return;
  if (playing && (state.quest || state.job || state.car.borrowed)) { shell.toast('Während eines Auftrags oder mit geliehenem Wagen ist die Fähre gesperrt.'); return; }
  if (playing && !save()) { shell.toast('Vor der Fahrt konnte nicht gespeichert werden.'); return; }
  const url = new URL(location.href);
  url.searchParams.set('city', id);
  if (opts.go) url.searchParams.set('go', '1'); else url.searchParams.delete('go');
  try {
    localStorage.setItem('neonbay_active_city', id);
    localStorage.setItem(id === 'neonbay' ? 'neonbay_slot' : 'neonbay_slot_' + id, String(saves.slot()));
  } catch (e) { /* URL selection works without storage */ }
  const go = () => location.assign(url);
  if (TEST || qs.has('notravel')) { go(); return; }
  shell.closePanel();
  playTravel({ from: city.id, to: id, kind: kindOfTrip(city.id, id) }, go);
}
function openCities() {
  shell.openPanel('Stadt und Fähre', citiesPanel({
    story: () => state.story,
    city: city.id,
    blocked: playing && (!!state.quest || !!state.job || !!state.car.borrowed),
    select: chooseCity
  }));
}
let shopSaid = '';
function openShop(id) {
  const shop = shopsFor(world).find((s) => s.id === id); if (!shop) return;
  shopSaid = ''; audio.play('door'); controls.clear();
  shell.setPaused(true);
  shell.openPanel(shop.name, shopPanel({
    state: () => state, shop: () => shop, said: () => shopSaid,
    buy(i) { const r = buyItem(world, state, id, i); shopSaid = r.text; audio.play(r.ok ? 'good' : 'bad'); if (r.ok) save(); shell.renderPanel(); },
    leave() { shell.closePanel(); shell.setPaused(false); }
  }));
}
function openJobs() {
  shell.openPanel('Aufträge und Rennen', jobsPanel({
    state: () => state,
    start(kind) {
      const events = [];
      if (!startJob(world, state, kind, events)) { shell.toast('Diesen Auftrag kannst du gerade nicht annehmen.'); return; }
      shell.closePanel(); shell.setPaused(false); handle(events); save();
    },
    cancel() { cancelJob(state); shell.closePanel(); shell.setPaused(false); save(); }
  }));
}
function cycleTheme() {
  const themes = city.themes || [];
  if (!themes.length || city.id === 'neonbay') { shell.toast('In Neon Bay wechselt das Wetter mit der Geschichte.'); return; }
  const index = themes.indexOf(state.weather), next = themes[(index + 1 + themes.length) % themes.length];
  state.weather = next; save(); shell.toast(next === 'citynight' || next === 'desertnight' ? 'Nachtansicht' : 'Tagesansicht');
}

let view = null, controls = null, ui = null;
const shell = createShell({
  id: 'neonbay', audio, titleTop: city.id === 'kronhafen' ? 'KRON' : city.id === 'solseco' ? 'SOL' : 'NEON',
  titleBottom: city.id === 'kronhafen' ? 'HAFEN' : city.id === 'solseco' ? 'SECO' : 'BAY', subtitle: city.description,
  onCities: openCities,
  onJobs: openJobs,
  onTheme: cycleTheme,
  help: `<p><b>Zu Fuß:</b> Stick oder WASD laufen, SPRINT (Umschalt), SPRUNG (Leertaste). E: reden, einsteigen, schalten. Q: Auto heranwinken oder zurückgeben.</p>
    <p><b>Im Auto:</b> links lenken (A/D), GAS (W), BREMSE und rückwärts (S), DRIFT = Handbremse (Leertaste), langsam AUSSTEIGEN (E), Hupe (H).</p>
    <p><b>Gespräche:</b> Weiter mit E oder Enter, Antworten mit 1 bis 5. <b>Umschauen:</b> über das Bild ziehen oder J/L. <b>Pause:</b> Esc oder P.</p>
    <p><b>Gamepad:</b> linker Stick, RT Gas, LT Bremse, A Handbremse/Sprung, B Sprint, Y reden/ein/aus, X winken (im Auto: B zurückgeben), Start Pause. In Menüs: Steuerkreuz wählen, A bestätigen, B zurück.</p>`,
  hasSave: () => !!(playing || saves.load().state),
  onStart(fresh) {
    if (fresh) { saves.remove(); enterGame(null); return; }
    if (!playing) {
      const r = saves.load();
      if (r.broken) { saves.keepBroken(); shell.toast('Der Spielstand war beschädigt. Es beginnt ein neues Spiel.'); }
      enterGame(r.state);
    }
    if (!saves.works()) shell.toast('Speichern ist auf diesem Gerät gesperrt oder voll.');
  },
  onPause(p) { if (p) { save(); audio.engine(null); } controls.clear(); },
  onMenu() { save(); playing = false; audio.engine(null); },
  onRecover() { if (recover(world, state)) { prev = null; if (state.mode === 'car') cam = createCamera(state.car.h); view.reset(); shell.toast('Dein Auto steht repariert auf der nächsten Straße.'); save(); } },
  onQuality(q) { auto.reset(); view.setQuality(q === 'auto' ? auto.level : q); setCounts(state, counts()); },
  onSave: () => save(),
  onTasks: () => shell.openPanel('Aufgaben', tasksPanel(tasks)),
  onGarage: () => shell.openPanel('Werkstatt', garagePanel(tasks)),
  onSlots: () => shell.openPanel('Spielstände', slotsPanel(slots))
});

const resume = () => { shell.closePanel(); shell.setPaused(false); };
const tasks = {
  state: () => state, refresh: () => shell.renderPanel(),
  replay(id) { resume(); const ev = []; startQuest(world, state, id, { events: ev }); handle(ev); },
  track(id) { state.story.track = state.story.track === id ? null : id; save(); },
  abort() { resume(); const ev = []; abortQuest(world, state, ev); handle(ev); },
  restart() { resume(); const ev = []; retryQuest(world, state, ev); handle(ev); },
  vehicle(type) { if (chooseVehicle(world, state, type)) { prev = null; view.reset(); cam = createCamera(state.mode === 'car' ? state.car.h : state.player.h); save(); } },
  paint(id) { if (choosePaint(state, id)) save(); },
  album() { shell.openPanel('Postkartenalbum', albumPanel(tasks)); }
};
const toGame = () => { shell.closePanel(); if (shell.state.screen !== 'play') shell.show('play'); controls.clear(); };
const slots = {
  saves, playing: () => playing, refresh: () => shell.renderPanel(), message: (t) => shell.toast(t),
  saveTo(n, quiet) { saves.select(n); const ok = save(); if (!quiet) { shell.toast(ok ? 'Gespeichert in Platz ' + n + '.' : 'Nicht gespeichert: Speicher voll oder gesperrt.'); shell.renderPanel(); } },
  loadSlot(n) { save(); const r = (saves.select(n), saves.load()); if (!r.state) return; toGame(); audio.unlock(); enterGame(r.state); shell.toast('Platz ' + n + ' geladen.'); },
  newGame(n) { if (playing && saves.slot() !== n) save(); saves.select(n); saves.remove(n); toGame(); audio.unlock(); enterGame(null); },
  removeSlot(n) { const active = playing && saves.slot() === n; if (active) playing = false; saves.remove(n); if (active) { shell.closePanel(); shell.show('menu'); shell.menuButtons(); } },
  // Während des Spiels bleibt der aktive Platz; wird er selbst überschrieben, geht es ins Menü, damit nichts den Import überschreibt
  importTo(text, n) { const r = saves.importText(text, n); if (r.ok) { if (playing && saves.slot() === n) { playing = false; shell.show('menu'); } if (!playing) { saves.select(n); shell.menuButtons(); } } return r; }
};

// Grafikstufe "Auto": am Handy mit Mittel beginnen und bei zu wenig Bildern eine Stufe herunter
const coarse = matchMedia('(pointer: coarse)').matches;
const auto = {
  level: coarse ? 'medium' : 'high', frames: 0, time: 0, grace: 3,
  reset() { this.level = coarse ? 'medium' : 'high'; this.frames = this.time = 0; this.grace = 3; },
  tick(dt) {
    if (this.grace > 0) { this.grace -= dt; return; }
    this.frames++; this.time += dt; if (this.time < 4) return;
    const fps = this.frames / this.time; this.frames = this.time = 0;
    if (fps < 40 && this.level !== 'low') { this.level = this.level === 'high' ? 'medium' : 'low'; view.setQuality(this.level); setCounts(state, counts()); this.grace = 2; }
  }
};

controls = createControls({ surface: stage, onPause: () => { shell.closePanel(); shell.setPaused(shell.state.screen !== 'pause'); }, onNav: (a) => shell.nav(a) });
view = createView(stage, world, shell.state.quality === 'auto' ? auto.level : shell.state.quality);
ui = createGameUI({
  onAnswer: (i) => { const ev = answer(world, state, i); handle(ev); },
  onSkip: () => { const ev = skip(world, state); handle(ev); },
  onAbortIntro: () => { intro = null; }
});
createLife(world, state, counts());
const minimap = createMinimap(shell.$('mini'), world);
controls.onTouchChange(() => view.resize());
addEventListener('resize', () => view.resize());
if (window.visualViewport) visualViewport.addEventListener('resize', () => view.resize());
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); audio.engine(null); } });
// Karten und Kamerafahrten lassen sich mit der Tastatur schließen
let blockedSince = 0;
document.addEventListener('keydown', (e) => {
  if (e.repeat || shell.state.screen !== 'play' || state.talk || performance.now() - blockedSince < 250 || !['Enter', 'Space', 'KeyE'].includes(e.code)) return;
  if (document.activeElement && document.activeElement.tagName === 'BUTTON' && e.code !== 'KeyE') return;
  const card = shell.$('overlay');
  if (!card.hidden) { e.preventDefault(); shell.$('ovOk').click(); } else if (intro) { e.preventDefault(); intro = null; }
});

// Zustand zwischen zwei Takten weich anzeigen
const snap = (st) => ({ car: { x: st.car.x, z: st.car.z, h: st.car.h }, player: { x: st.player.x, y: st.player.y, z: st.player.z, h: st.player.h, walked: st.player.walked }, parked: st.parked.map((c) => [c.x, c.z, c.h]), mode: st.mode });
function blend(k) {
  const mix = (a, b) => a + (b - a) * k, ang = (a, b) => a + wrapAngle(b - a) * k;
  if (!prev || prev.mode !== state.mode) return { mode: state.mode, car: state.car, player: state.player, parked: state.parked };
  const c = state.car, p = state.player;
  return {
    mode: state.mode,
    car: { ...c, x: mix(prev.car.x, c.x), z: mix(prev.car.z, c.z), h: ang(prev.car.h, c.h) },
    player: { ...p, x: mix(prev.player.x, p.x), y: mix(prev.player.y, p.y), z: mix(prev.player.z, p.z), h: ang(prev.player.h, p.h), walked: mix(prev.player.walked, p.walked) },
    parked: state.parked.map((o, i) => ({ x: mix(prev.parked[i][0], o.x), z: mix(prev.parked[i][1], o.z), h: ang(prev.parked[i][2], o.h), color: o.color }))
  };
}
// Alles Sichtbare rund um Figuren, Ziele und Fahrzeuge
// Ladentüren in der Nähe als sanft pulsierende Ringe (nur ohne laufende Aufgabe)
function shopMarks(list) {
  if (state.quest || state.job || state.mode !== 'foot') return list;
  const near = shopsFor(world).filter((s) => Math.hypot(s.x - state.player.x, s.z - state.player.z) < 45).map((s) => ({ x: s.x, z: s.z, spark: true, shop: true }));
  return near.length ? list.concat(near) : list;
}
function scene(vs, g) {
  const L = state.life, offers = state.quest ? {} : givers(state.story);
  const npcs = npcList(world, state).map((n) => (offers[n.who] && !n.quest ? { ...n, mark: offers[n.who] === 'main' ? 'gold' : offers[n.who] === 'side' ? 'cyan' : 'mute' } : n));
  const step_ = state.quest && stepsOf(state)[state.quest.step];
  return Object.assign(vs, {
    cars: L ? L.cars.concat(state.actors) : state.actors, peds: L ? L.peds : [], npcs, stash: state.stash,
    targets: shopMarks(g ? g.targets : []), fire: g && g.fire, theme: state.weather,
    switches: step_ && step_.type === 'switches' ? { list: state.quest.vars.list, pos: state.quest.vars.pos, order: step_.order } : null,
    bag: step_ && step_.type === 'catch' ? state.quest.vars.bird : null
  });
}

const money = (r) => [r.money ? r.money + ' Geld' : '', r.trust ? (r.trust > 0 ? '+' : '') + r.trust + ' Vertrauen' : '', r.color ? 'Lack „' + r.color + '“' : '', r.map ? 'Stadtkarte' : '', r.keepsake || ''].filter(Boolean).join(' · ');
function handle(events, silent) {
  for (const e of events) onEvent(e, silent);
}
function onEvent(e, silent) {
  switch (e.type) {
    case 'enter': case 'exit':
      audio.play('door'); audio.vibrate(15); prev = null; save();
      if (e.type === 'enter' && !hintShown) { hintShown = true; shell.toast(controls.isTouch() ? 'Links lenken, rechts GAS. DRIFT für enge Kurven.' : 'W Gas, S Bremse, A/D lenken, Leertaste driften.'); }
      break;
    case 'tooFast': shell.toast('Erst anhalten, dann aussteigen.'); break;
    case 'noExit': shell.toast('Hier ist kein Platz. Fahr ein Stück weiter.'); break;
    case 'crash':
      if (e.speed > 3.5) { audio.play('crash', e.speed); view.crash(e.speed, state.car); }
      if (e.speed > 8) audio.vibrate(Math.min(90, e.speed * 4));
      if (state.car.damage >= 100 && !onEvent.broken) { onEvent.broken = true; shell.toast('Auto schwer beschädigt. Pause → Auto herholen und reparieren.'); }
      if (state.car.damage < 100) onEvent.broken = false;
      break;
    case 'screech': case 'jump': case 'horn': audio.play(e.type); break;
    case 'land': audio.play('land'); view.dust(state.player.x, state.player.z); break;
    case 'trafficHorn': audio.play('honk'); break;
    case 'dodge': if (performance.now() - (onEvent.huh || 0) > 900) { onEvent.huh = performance.now(); audio.play('huh'); } break;
    case 'dialog': case 'line': audio.play('talk'); controls.clear(); break;
    case 'say': ui.say(e.who, e.text); break;
    case 'questStart': {
      const q = questById(e.id);
      if (!silent && e.id !== 'm11') intro = { t: 0, id: e.id, info: { kicker: kindOf(q) === 'main' ? 'Kapitel ' + q.chapter + ' · ' + q.no : kindOf(q) === 'side' ? 'Nebenaufgabe ' + q.no : (q.city || 'neonbay') === 'neonbay' ? 'Benefizrennen ' + q.no : 'Rennen ' + q.no, title: q.title } };
      break;
    }
    case 'jobStart': shell.toast(e.kind === 'taxi' ? 'Taxifahrt angenommen.' : e.kind === 'race' ? 'Wüstenrennen gestartet. Folge den Toren.' : 'Lieferauftrag angenommen.'); break;
    case 'jobStop': shell.toast(e.kind === 'race' ? 'Nächstes Tor · ' + e.index + ' von ' + e.total : 'Nächster Halt · ' + e.index + ' von ' + e.total); break;
    case 'jobDone': ui.banner('Auftrag erledigt', '+' + e.reward + ' Geld' + (e.streakBonus ? ' · Serienbonus +' + e.streakBonus : e.clean ? ' · saubere Fahrt' : ''), 3); save(); break;
    case 'jobFail': ui.banner('Zeit abgelaufen', 'Der Auftrag wurde nicht abgeschlossen.', 2.5, 'bad'); save(); break;
    case 'step': prev = null; break;
    case 'moved': prev = null; cam = createCamera(state.mode === 'car' ? state.car.h : state.player.h); view.reset(); break;
    case 'goal': case 'point': case 'found': case 'board': case 'follow': audio.play('ping'); if (e.of) shell.toast(e.n + ' von ' + e.of); break;
    case 'delivered': audio.play('ping'); shell.toast('Abgeliefert: ' + e.n + ' von ' + e.of); break;
    case 'hail': audio.play('huh'); shell.toast('Der Wagen hält an.'); break;
    case 'borrowed': audio.play('door'); prev = null; cam = createCamera(state.car.h); break;
    case 'returned': audio.play('door'); prev = null; break;
    case 'switch': audio.play(e.ok ? 'ping' : 'bad'); shell.toast(e.ok ? 'Richtig (' + e.n + '/3)' : 'Falsche Reihenfolge. Von vorn.'); break;
    case 'gathered': audio.play(e.yes ? 'ping' : 'talk'); break;
    case 'shaken': audio.play('ping'); shell.toast(e.left ? 'Einer abgehängt. Noch ' + e.left + '.' : 'Alle abgehängt!'); break;
    case 'chased': audio.play('ping'); shell.toast('Abgedrängt!'); break;
    case 'count': audio.play('tick'); break;
    case 'go': audio.play('go'); break;
    case 'gate': audio.play('ping'); if (e.bonus) shell.toast('Saubere Durchfahrt: Zeitbonus'); break;
    case 'raceDone': lastRace = e; break;
    case 'fail': audio.play('bad'); ui.banner('Nicht geschafft', e.reason + ' · Gleich geht es von vorn los.', 3, 'bad'); break;
    case 'abort': ui.banner('Aufgabe abgebrochen', '', 1.6); break;
    case 'questDone': {
      audio.play('good'); ui.banner('Geschafft: ' + e.title, e.replay ? 'Wiederholung' : money(e.reward), 3);
      if (lastRace && questById(e.id).race) { const r = lastRace; ui.card({ kind: 'race', kicker: 'Zieleinlauf', title: r.title, lines: ['Platz ' + r.place + (r.medal ? ' · Medaille ' + MEDALS[r.medal] : ''), 'Zeit ' + r.time.toFixed(1) + ' s' + (r.record ? ' · neue Bestzeit!' : ' · Bestzeit ' + state.story.best[r.id].time.toFixed(1) + ' s'), e.reward.money ? 'Preisgeld ' + e.reward.money : ''].filter(Boolean) }); }
      lastRace = null; break;
    }
    case 'shop': openShop(e.id); break;
    case 'depart': setTimeout(() => { if (!state.quest && !state.job) chooseCity(e.to, { go: true }); }, 2200); break;
    case 'chapter': {
      const done = CHAPTERS[e.done];
      if (!e.next && e.city !== 'solseco') break;          // Neon Bay und Kronhafen enden mit der Reise in die nächste Stadt
      if (!e.next && e.city === 'solseco') {
        const s = state.story, n = (c, k) => QUESTS.filter((q) => (q.city || 'neonbay') === c && kindOf(q) === k && s.done[q.id]).length;
        const medals = [0, 0, 0, 0]; for (const r of Object.values(s.best)) medals[r.medal || 0]++;
        ui.card({ kind: 'credits', kicker: 'Die Wacht auf Reisen', title: ['', 'Knapp gerettet', 'Sol Seco gerettet', 'Sol Seco feiert'][(s.endings && s.endings.solseco) || 2],
          lines: ['Hauptmissionen: Neon Bay ' + n('neonbay', 'main') + ', Kronhafen ' + n('kronhafen', 'main') + ', Sol Seco ' + n('solseco', 'main'),
            'Nebenaufgaben: ' + (n('neonbay', 'side') + n('kronhafen', 'side') + n('solseco', 'side')) + ' erledigt · Medaillen: ' + medals[1] + ' Gold, ' + medals[2] + ' Silber, ' + medals[3] + ' Bronze',
            'Gefahren: ' + (state.odometer / 1000).toFixed(1) + ' km · Freie Fahrt Plus: Fähre und Bus fahren immer, Lack „Wachtgold“ für alle Wagen.'] });
        break;
      }
      if (e.next) ui.card({ kind: 'chapter', kicker: 'Kapitel ' + e.done + ' abgeschlossen: ' + done.title, title: 'Kapitel ' + e.next + ': ' + CHAPTERS[e.next].title, lines: [CHAPTERS[e.next].mood, 'Neu: ' + CHAPTERS[e.next].unlock, 'Vertrauen im Viertel: ' + Math.round(state.story.trust) + ' / 100'] });
      else ui.card({ kind: 'credits', kicker: 'Die Wacht an der Bucht', title: ENDINGS[state.story.ending || 2], lines: ['Vertrauen im Viertel: ' + Math.round(state.story.trust) + ' / 100', 'Gefahren: ' + (state.odometer / 1000).toFixed(1) + ' km', 'Mit dabei: Greta, Fiete, Nia, Malik, Yusuf, Lotte und das ganze Viertel.', 'Neon Bay ist ein erfundener Ort. Danke fürs Spielen. Nebenaufgaben und Rennen warten weiter.'], ok: 'Weiterfahren' });
      break;
    }
    case 'ending': audio.play('boom'); view.firework(state.player.x, state.player.z); break;
    case 'save': save(); break;
    default: break;
  }
}

let hudT = 0, mapT = 0;
function hud(vs, dt, g, blocked) {
  const driving = state.mode === 'car', $ = shell.$;
  controls.setMode(state.mode);
  document.body.dataset.mode = state.mode;
  const a = blocked ? { primary: null, secondary: null } : actions(world, state), p = a.primary, s = a.secondary;
  const enterLike = p && !['talk', 'exit'].includes(p.kind);
  controls.showButton('enter', !!enterLike, enterLike ? (p.kind === 'borrow' ? 'LEIHEN' : p.kind === 'switch' ? 'SCHAL­TEN' : p.kind === 'shop' ? 'BETRETEN' : 'EIN­STEIGEN') : undefined);
  controls.showButton('talk', !!p && p.kind === 'talk'); controls.showButton('exit', driving && canExit(state));
  controls.showButton('alt', !!s, s ? (s.kind === 'hail' ? 'WINKEN' : 'ZURÜCK­GEBEN') : undefined);
  const pad = controls.source() === 'pad', parts = [];
  if (p && !(driving && speedOf(state.car) >= 0.5)) parts.push((pad ? 'Y' : 'E') + ' · ' + p.label);
  if (s) parts.push((pad ? (driving ? 'B' : 'X') : 'Q') + ' · ' + s.label);
  shell.prompt(controls.isTouch() ? '' : parts.join('    '));
  hudT -= dt;
  if (hudT <= 0) {
    hudT = 0.1; $('gauge').hidden = !driving;
    if (driving) { const v = String(Math.round(speedOf(state.car) * 3.6)); if ($('kmh').textContent !== v) $('kmh').textContent = v; const h = Math.round(100 - state.car.damage); $('health').style.width = h + '%'; $('health').dataset.s = h > 60 ? 'good' : h > 25 ? 'warn' : 'bad'; $('health').parentElement.setAttribute('aria-label', 'Zustand ' + h + ' Prozent'); }
    const me = driving ? vs.car : vs.player;
    ui.objective(g, me, cam.yaw + cam.orbit);
    const v = state.quest && state.quest.vars;
    ui.countdown(v && v.count !== undefined && v.count > 0 ? (v.count > 0.6 ? String(Math.ceil(v.count - 0.6)) : 'LOS!') : null);
  }
  mapT -= dt;
  if (mapT <= 0) {
    mapT = 1 / 30;
    const blips = [];
    if (!state.quest) for (const n of npcList(world, state)) { const kind = givers(state.story)[n.who]; if (kind && (kind === 'main' || state.story.map || Math.hypot(n.x - state.player.x, n.z - state.player.z) < 140)) blips.push({ x: n.x, z: n.z, color: kind === 'main' ? '#ffd34d' : kind === 'side' ? '#37e6e0' : '#c58bff', edge: kind === 'main' || state.story.map }); }
    if (g) for (const t of g.targets) blips.push({ x: t.x, z: t.z, color: t.tag === 'cyan' ? '#37e6e0' : '#ffd34d', area: t.area, edge: !t.noArrow, big: true, dim: t.next });
    const route = vs.nav ? vs.nav.pts : null;
    minimap.draw(vs.mode === 'car' ? vs.car : vs.player, vs.car, cam.yaw + cam.orbit, !driving, $('mapBox').classList.contains('big') ? 190 : driving ? 105 : 72, blips, route);
  }
}

// Kurze Kamerafahrt zum Ziel beim Auftragsbeginn
function introCamera(g, dt) {
  intro.t += dt;
  const t = (g && g.targets[0]) || state.player, k = Math.min(1, intro.t / 2.6), e = k * k * (3 - 2 * k);
  const me = state.mode === 'car' ? state.car : state.player;
  const fx = me.x + (t.x - me.x) * e, fz = me.z + (t.z - me.z) * e, a = 0.9 + e * 0.8;
  cam.pos = [fx + Math.sin(a) * 26, 34 - e * 14, fz + Math.cos(a) * 26]; cam.look = [fx, 1, fz];
  if (intro.t > 2.8) { intro = null; cam = createCamera(state.mode === 'car' ? state.car.h : state.player.h); }
}

let lastNav = null;
let last = performance.now(), menuTime = 0, lastInput = null, guideT = 0, g = null, thunder = 9;
const frames = [];
function loop(now) {
  requestAnimationFrame(loop);
  const raw = Math.max(0, (now - last) / 1000), dt = Math.min(0.1, raw); last = now;
  if (TEST) { frames.push(raw * 1000); if (frames.length > 4000) frames.shift(); }
  const screen = shell.state.screen, inPlay = screen === 'play' && !shell.panelOpen();
  const talking = inPlay && !intro && ui.dialog(state, true); if (!talking) ui.dialog(state, false);
  ui.tick(dt, inPlay && !talking && !intro);
  ui.intro(inPlay && intro ? intro.info : null);
  const blocked = !inPlay || !!state.talk || ui.busy() || !!intro;
  if (!blocked) blockedSince = now;
  controls.setEnabled(inPlay && !blocked);
  const input = controls.read(dt); if (inPlay && !blocked) lastInput = input;
  guideT -= dt; if (guideT <= 0 || !g) { guideT = 0.08; g = playing ? (state.job ? jobGuide(state) : guide(world, state) || jobGuide(state)) : null; }
  let vs;
  if (screen === 'play') {
    if (!blocked) {
      for (const k of ['use', 'alt', 'jump', 'horn']) pending[k] = pending[k] || input[k];
      acc = Math.min(acc + dt, DT * 6);
      while (acc >= DT && !state.talk && !ui.busy() && !intro) {
        acc -= DT;
        // Laufrichtung relativ zur Kamera
        const yaw = cam.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -Math.cos(yaw), rz = Math.sin(yaw);
        const sim = { mx: rx * input.x - fx * input.y, mz: rz * input.x - fz * input.y, sprint: input.sprint, jump: pending.jump, use: pending.use, alt: pending.alt, horn: pending.horn, gas: input.gas, brake: input.brake, hand: input.hand, steer: input.x };
        pending.use = pending.alt = pending.jump = pending.horn = false;
        prev = snap(state);
        handle(step(world, state, sim));
      }
    } else { pending.use = pending.alt = pending.jump = pending.horn = false; acc = 0; prev = null; audio.engine(null); }
    vs = blend(blocked ? 1 : acc / DT); vs.gas = input.gas; vs.back = blocked ? 0 : DT * (1 - acc / DT);
    if (intro && inPlay) introCamera(g, dt);
    else if (!intro) updateCamera(cam, world, vs, { dx: input.lookDx, dy: input.lookDy }, dt, view.camera.aspect < 0.8 ? 1.12 : 1);
    saveT += dt; if (saveT > 2) { saveT = 0; if (inPlay) save(); }
    if (!blocked && state.mode === 'car') { const sp = speedOf(state.car), gear = Math.min(3, Math.floor(sp / 10)); audio.engine(Math.min(1, (sp - gear * 7) / 17 + 0.05), input.gas); } else audio.engine(null);
    // Donner im Sturm: selten und nur als einzelnes Ereignis
    if (!blocked && state.weather === 'storm') { thunder -= dt; if (thunder <= 0) { thunder = 14 + Math.random() * 18; view.lightning(); audio.play('thunder'); } }
    if (shell.state.quality === 'auto' && !TEST && inPlay) auto.tick(raw);
  } else {
    pending.use = pending.alt = pending.jump = pending.horn = false; acc = 0; prev = null; audio.engine(null);
    vs = blend(1);
    if (screen === 'menu' && !playing) {
      menuTime += dt; const t = createState(world), sway = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : Math.sin(menuTime * 0.12) * 0.35;
      vs = { mode: 'foot', car: t.car, player: t.player, parked: t.parked };
      const c = t.car; cam.pos = [c.x - 11 * Math.cos(sway * 0.5), 3.3, c.z + 2.2 + sway * 3]; cam.look = [c.x + 14, 3.2, c.z - 5]; cam.yaw = Math.PI / 2;
    }
  }
  // Weg zum Ziel: gilt für Pfeile auf der Straße und für die Karte
  vs.nav = playing && screen !== 'menu' && g ? nav.update(vs.mode === 'car' ? vs.car : vs.player, g.targets, dt) : null;
  lastNav = vs.nav;
  view.render(scene(vs, g), cam, screen === 'pause' ? 0 : dt);
  if (screen !== 'menu') hud(vs, dt, g, blocked);
}
requestAnimationFrame(loop);
view.resize();
shell.start();
playArrival();
if (qs.has('go')) setTimeout(() => { try { shell.play(false); } catch (e) { /* Spielmenü bleibt */ } }, 500);
const boot = document.getElementById('boot');
if (boot) boot.hidden = true;
if (!saves.works()) shell.$('storeNote').textContent = 'Achtung: Dieses Gerät speichert gerade nicht (gesperrter oder voller Speicher).';

window.__game = {
  shell: () => shell.snapshot(),
  sim: () => JSON.parse(JSON.stringify(state, (k, v) => (k === 'grid' ? undefined : v))),
  controls: () => lastInput,
  sounds: () => audio.log.slice(),
  engine: () => ({ enabled: audio.engineEnabled(), running: audio.engineRunning() }),
  city: () => city.id,
  nav: () => lastNav,
  view: () => ({ ...view.stats(), camera: { pos: cam.pos.slice(), look: cam.look.slice(), yaw: cam.yaw, clipped: cam.clipped } }),
  guide: () => JSON.parse(JSON.stringify(guide(world, state))),
  intro: () => !!intro
};
// Nur für Tests (?test): Lagen setzen, Messwerte lesen
if (TEST) {
  window.__test = {
    world: () => world,
    shops: () => shopsFor(world).map((s) => ({ id: s.id, x: s.x, z: s.z, n: s.items.length })),
    state: () => state,
    frames: () => frames.splice(0),
    set(patch) { Object.assign(state.car, patch.car || {}); Object.assign(state.player, patch.player || {}); if (patch.mode) state.mode = patch.mode; prev = null; if (patch.yaw !== undefined) { cam.yaw = patch.yaw; cam.mode = state.mode; cam.idle = 0; cam.dist = 20; } },
    screen: (x, y, z) => view.project(x, y, z),
    // Stand der Geschichte vorgeben und Aufgabe starten
    story(patch) { Object.assign(state.story, patch); },
    start(id, quiet = true) { const ev = []; startQuest(world, state, id, { events: ev }); handle(ev, quiet); },
    counts: () => ({ cars: state.life.cars.length, peds: state.life.peds.length, actors: state.actors.length }),
    card: (c) => ui.card(c),
    advance(i) { handle(testJump(world, state, i), true); },
    fail() { handle(testFail(world, state)); }
  };
}
