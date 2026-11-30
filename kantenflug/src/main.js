// Verbindet Spiellogik, Darstellung, Steuerung, Ton und Oberfläche.
import { createGame, step, mult, comboPoints, goalsFor, LESSONS, DT } from './sim/sim.js';
import { createView } from './view/view.js';
import { createControls } from './ui/controls.js';
import { createAudio } from './ui/audio.js';
import { buildHelp } from './ui/help.js';
import { EVENTS, JUDGES, RIVALS, LOOKS, checkProfile, settle, progressText, targetText } from './sim/career.js';
import { tidy, record, player, checkGhost, VERSION as GHOST } from './sim/replay.js';
import { buildCareer, stars } from './ui/career-ui.js';
import { pack, unpack, findCode, cleanName } from './sim/duel.js';
import { slope, height } from './sim/park.js';
import { PARKS, PARK_ORDER, railY } from './sim/park.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const store = {
  get(k, d) { try { const v = localStorage.getItem('kf_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('kf_' + k, JSON.stringify(v)); } catch (e) { /* privat: nur jetzt */ } }
};
const shown = {};
const text = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } };
const show = (id, v) => { const el = $(id); if (el.hidden === v) el.hidden = !v; };
const num = (n) => Math.round(n).toLocaleString('de-DE');
// Bestwert und Ziele je Park; alte Einträge gehören zum Dachviertel
const saved = {};
for (const id of PARK_ORDER) {
  const old = id === 'dachviertel', b = Number(store.get('best_' + id, old ? store.get('best', 0) : 0)) || 0, g = store.get('ziele_' + id, old ? store.get('ziele', {}) : {}), goals = {};
  for (const q of goalsFor(id)) if (g && g[q.id] === true) goals[q.id] = true;
  saved[id] = { best: Math.max(0, b), goals };
}
let parkId = PARK_ORDER.includes(params.get('park')) ? params.get('park') : store.get('park', 'dachviertel');
if (!PARK_ORDER.includes(parkId)) parkId = 'dachviertel';

const canvas = $('scene');
createView(canvas, parkId).then(start).catch((e) => { console.warn(e); $('boot').textContent = 'Die 3D-Grafik konnte nicht starten. Bitte Seite neu laden oder einen anderen Browser verwenden.'; });

function start(view) {
  const audio = createAudio();
  const controls = createControls({ stick: $('stickZone'), knob: $('knob'), buttons: [...document.querySelectorAll('[data-key]')] });
  let state = createGame({ park: parkId, mode: 'training' }), loading = false, screen = 'start', acc = 0, last = performance.now(), frozen = false, virtual = null, toastTime = 0, padMenu = false;
  let prev = { x: state.p.x, y: state.p.y };
  // Karriere, Geisterfahrer, Zeitlupe
  const profile = checkProfile(store.get('karriere', null));
  let event = null, careerTab = 'events', recording = null, ghost = null, slow = 0;
  let duel = null, invite = null, lastRun = null;
  const options = { ghost: store.get('opt_geist', true) !== false, slow: store.get('opt_zeitlupe', true) !== false };
  const myStyle = () => ({ outfit: LOOKS.outfit.find((i) => i.id === profile.outfit).color, deck: LOOKS.deck.find((i) => i.id === profile.deck).color });
  const saveProfile = () => store.set('karriere', profile);
  function career() { buildCareer($('careerBox'), profile, { tab: careerTab, onTab: (id) => { careerTab = id; career(); }, onStart: startEvent, onChange: () => { saveProfile(); view.style(myStyle()); career(); } }); }
  // ---------- Duell mit Freunden ----------
  function inviteView(message) {
    show('duelInvite', !!invite); $('duelError').textContent = message || ''; show('duelError', !!message);
    if (invite) $('inviteText').textContent = invite.name + ' fordert dich heraus: ' + num(invite.score) + ' Punkte im Park „' + PARKS[invite.park].name + '“.';
  }
  async function readCode(text) {
    $('duelError').textContent = 'Prüfe den Lauf …'; show('duelError', true);
    const result = await unpack(text);
    if (result.error) { invite = null; inviteView(result.error); return false; }
    invite = result; inviteView(''); if (screen !== 'start') { show('toast', false); go('start'); } $('duelInvite').scrollIntoView({ block: 'nearest' }); return true;
  }
  async function acceptDuel() {
    if (!invite || loading) return;
    const d = invite; invite = null; inviteView(''); history.replaceState(null, '', location.pathname + location.search);
    if (parkId !== d.park) await choose(d.park);
    begin('run', null, d);
  }
  async function challenge() {
    if (!lastRun) return;
    const name = cleanName($('duelName').value); $('duelName').value = name; store.set('name', name);
    const code = await pack({ ...lastRun, name });
    const link = location.origin + location.pathname + '#duell=' + code;
    $('duelLink').value = link; show('duelLink', true); show('btnShare', typeof navigator.share === 'function');
    let copied = false; try { await navigator.clipboard.writeText(link); copied = true; } catch (e) { $('duelLink').focus(); $('duelLink').select(); }
    $('duelStatus').textContent = copied ? 'Link kopiert. Schick ihn deinem Freund.' : 'Link markiert: bitte kopieren und verschicken.'; show('duelStatus', true);
  }
  async function startEvent(id) {
    const e = EVENTS.find((q) => q.id === id); if (!e || loading) return;
    if (parkId !== e.park) await choose(e.park);
    begin('run', e);
  }
  const touchDevice = matchMedia('(pointer: coarse)').matches;
  if (touchDevice) document.body.classList.add('touch');
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') document.body.classList.add('touch'); }, true);

  let helpTouch = null;
  function help() { const t = document.body.classList.contains('touch'), sport = PARKS[parkId].sport || 'skate', key = t + sport; if (key === helpTouch) return; helpTouch = key; buildHelp($('helpStart'), t, sport); buildHelp($('helpMenu'), t, sport); }
  // Hinweis rund um Stangen: erst springen, dann Grind halten
  function railCue() {
    const p = state.p, t = document.body.classList.contains('touch'), rails = PARKS[state.park].rails;
    const spines = PARKS[state.park].lips.filter((l) => l.spine);
    if (screen !== 'play') return '';
    if (p.state === 'ground' && Math.abs(p.v) > 2 && spines.some((l) => { const d = (l.x - p.x) * Math.sign(p.v); return d > 1.5 && d < 5; })) return 'Spine: oben drüber, Gegenrichtung halten = zurück';
    if (p.state === 'ground' && Math.abs(p.v) > 2 && rails.some((r) => { const d = p.v > 0 ? r.x1 - p.x : p.x - r.x2; return d > 0.2 && d < 3.2; })) return 'Stange voraus: ' + (t ? 'SPRUNG' : 'Leertaste') + ', dann ' + (t ? 'GRIND' : 'L') + ' halten';
    if (p.state === 'air' && rails.some((r, i) => p.x > r.x1 - 1 && p.x < r.x2 && p.y > railY(r, p.x) - 0.2 && p.y < railY(r, p.x) + 2.5 && i !== p.lastRail)) return (t ? 'GRIND' : 'L') + ' halten!';
    return '';
  }
  function goalList(el, done) { el.replaceChildren(...goalsFor(parkId).map((g) => { const li = document.createElement('li'); li.textContent = g.text; if (done[g.id]) li.className = 'done'; return li; })); }
  function refresh() {
    help();
    controls.setEnabled(screen === 'play');
    show('start', screen === 'start'); show('menu', screen === 'menu'); show('result', screen === 'result'); show('career', screen === 'career'); if (screen === 'career') career(); $('optGhost').checked = options.ghost; $('optSlow').checked = options.slow; show('hud', screen === 'play' || screen === 'menu'); show('touch', screen === 'play');
    const mine = saved[parkId];
    text('bestStart', mine.best ? 'Bestwert hier: ' + num(mine.best) : ''); goalList($('goalsStart'), mine.goals); goalList($('goalsMenu'), { ...mine.goals, ...state.goals });
    for (const b of document.querySelectorAll('[data-park]')) b.setAttribute('aria-pressed', String(b.dataset.park === parkId));
    text('parkKicker', PARKS[parkId].level + (PARKS[parkId].sport === 'snow' ? ' · Snowboard' : ' · Skate')); text('parkInfo', PARKS[parkId].info);
    $('optSound').checked = audio.enabled(); document.body.dataset.screen = screen; audio.grind(false);
  }
  function go(next) { screen = next; acc = 0; last = performance.now(); refresh(); const b = next === 'menu' ? $('btnResume') : next === 'result' ? $('btnAgain') : null; if (b) b.focus({ preventScroll: true }); else if (document.activeElement) document.activeElement.blur(); }
  async function choose(id) {
    if (loading || id === parkId || !PARK_ORDER.includes(id)) return;
    loading = true; parkId = id; store.set('park', id); refresh();
    await view.load(id); state = createGame({ park: id, mode: 'training' }); prev = { x: state.p.x, y: state.p.y }; view.snap(); loading = false; refresh();
  }
  function begin(mode, forEvent = null, forDuel = null) {
    if (loading) return; audio.unlock(); event = forEvent; duel = forDuel; slow = 0;
    // Im Duell fahren beide mit demselben Startwert
    const seed = duel ? duel.seed : 1 + Math.floor(Math.random() * 100000);
    state = createGame({ park: parkId, mode, seed, mods: event ? profile.upgrades : {} }); prev = { x: state.p.x, y: state.p.y };
    // Aufgezeichnet und gejagt wird nur der freie Wertungslauf (gleiche Werte für alle Läufe)
    const free = mode === 'run' && !event; recording = free ? { seed, inputs: [] } : null;
    const best = duel || (free && options.ghost ? checkGhost(store.get('geist_' + parkId, null)) : null);
    ghost = null;
    if (best) { const s = createGame({ park: parkId, mode: 'run', seed: best.seed }); ghost = { s, prev: { x: s.p.x, y: s.p.y }, next: player(best.inputs), score: best.score, name: duel ? duel.name : 'Geist' }; }
    view.style(myStyle()); view.snap();
    toast(duel ? 'Duell gegen ' + duel.name + ': schlag ' + num(duel.score) + ' Punkte' : event ? event.title + ': ' + targetText(event) : mode === 'run' ? (ghost ? 'Los! Jag deinen besten Lauf' : 'Los! 90 Sekunden') : 'Training: folge den Hinweisen', event || duel ? 3.5 : 1.8); go('play');
  }
  function toast(msg, seconds = 1.8) { $('toast').textContent = msg; show('toast', true); toastTime = seconds; }

  function handle(e) {
    view.event(e, state); audio.play(e.type, e);
    if (e.type === 'bail') toast('Sturz: ' + e.reason);
    else if (e.type === 'commit') toast('+' + num(e.total) + (e.mult > 1 ? '  (×' + e.mult + ')' : ''));
    else if (e.type === 'goal') { saved[state.park].goals[e.id] = true; store.set('ziele_' + state.park, saved[state.park].goals); toast('Ziel geschafft: ' + e.text, 2.6); }
    else if (e.type === 'letter') toast('Buchstabe ' + e.c, 1);
    else if (e.type === 'lesson') toast(e.n >= LESSONS.length ? 'Training abgeschlossen!' : 'Gut! Nächste Übung', 1.6);
    else if (e.type === 'over') {
      const mine = saved[state.park], record = state.score > mine.best; if (record) { mine.best = state.score; store.set('best_' + state.park, mine.best); }
      for (const id of Object.keys(state.goals)) mine.goals[id] = true; store.set('ziele_' + state.park, mine.goals);
      text('resScore', num(state.score) + (record ? ' – neuer Bestwert!' : '')); text('resCombo', 'Beste Kombo: ' + num(state.stats.bestCombo) + ' · Faktor ×' + Math.max(1, state.stats.bestMult) + ' · Stürze: ' + state.stats.bails);
      goalList($('goalsResult'), state.goals);
      lastRun = recording && state.score > 0 ? { park: state.park, seed: recording.seed, score: state.score, inputs: recording.inputs.slice() } : null;
      showDuelResult();
      if (recording && recording.inputs.length) { const old = checkGhost(store.get('geist_' + state.park, null)); if (state.score > 0 && (!old || state.score >= old.score)) store.set('geist_' + state.park, { v: GHOST, seed: recording.seed, score: state.score, inputs: recording.inputs }); recording = null; }
      showCareerResult(); go('result');
    }
  }
  function showDuelResult() {
    show('duelBox', !!lastRun); show('duelLink', false); show('btnShare', false); show('duelStatus', false); $('duelName').value = cleanName(store.get('name', ''));
    $('btnChallenge').textContent = duel ? 'Antwort schicken (Revanche)' : 'Freund herausfordern';
    show('resDuel', !!duel);
    if (!duel) return;
    const d = state.score - duel.score;
    $('resDuel').textContent = d > 0 ? 'Du gewinnst gegen ' + duel.name + ' mit ' + num(d) + ' Punkten Vorsprung!' : d < 0 ? duel.name + ' gewinnt: dir fehlen ' + num(-d) + ' Punkte.' : 'Unentschieden gegen ' + duel.name + '!';
  }
  function showCareerResult() {
    show('resCareer', !!event); $('btnAgain').textContent = event ? 'Auftritt wiederholen' : 'Noch einmal'; show('btnCareer', !!event);
    if (!event) return;
    const r = settle(profile, event, state); saveProfile();
    const lines = [stars(r.stars) + (r.stars ? '  Geschafft!' : '  Noch nicht geschafft'), '+' + r.earned + ' Funken (jetzt ' + profile.credits + ')'];
    if (r.marks) lines.push(...JUDGES.map((j, i) => j + ': ' + String(r.marks[i]).replace('.', ',') + '  (' + RIVALS[event.rival] + ' ' + event.marks[i] + ')'), 'Gesamt ' + String(r.value).replace('.', ',') + ' gegen ' + String(r.rival).replace('.', ','));
    $('resCareer').replaceChildren(...lines.map((t, i) => { const d = document.createElement('div'); d.textContent = t; if (i === 0) d.className = 'stars big'; return d; }));
  }
  function tick() {
    const input = tidy(virtual || controls.read());
    prev = { x: state.p.x, y: state.p.y };
    if (recording && !state.over) record(recording.inputs, input);
    step(state, input);
    if (ghost && !ghost.s.over) { const next = ghost.next(); ghost.prev = { x: ghost.s.p.x, y: ghost.s.p.y }; if (next) step(ghost.s, next); }
    // Zeitlupe bei großen Tricks in großer Höhe (ändert nur das Tempo der Darstellung)
    if (options.slow && state.events.some((e) => e.type === 'trick' && /Spin (360|540|720)|flip|Cork/i.test(e.name)) && state.p.state === 'air' && state.p.y - height(PARKS[state.park], state.p.x) > 2.4) slow = 0.7;
    for (const e of state.events) handle(e);
  }
  function hud() {
    const p = state.p, training = state.mode === 'training';
    text('score', num(state.score)); text('time', training ? 'Training' : Math.ceil(state.time) + ' s'); text('letters', PARKS[state.park].letters.map((l, i) => (state.letters[i] ? l.c : '·')).join(' '));
    const items = state.combo.items; show('combo', items.length > 0);
    if (items.length) { text('comboNames', items.slice(-4).map((i) => i.name).join(' + ') + (items.length > 4 ? ' …' : '')); text('comboPoints', num(comboPoints(state)) + ' × ' + mult(state)); }
    const balancing = p.state === 'grind' || p.state === 'manual'; show('balance', balancing); if (balancing) $('balanceDot').style.left = 50 + Math.max(-1, Math.min(1, p.bal)) * 48 + '%';
    const cue = railCue(); show('cue', !!cue); if (cue) text('cue', cue);
    show('goalChip', !!event || !!ghost);
    if (event) text('goalChip', progressText(event, state)); else if (ghost) { const d = state.score - ghost.s.score; text('goalChip', ghost.name + ': ' + num(ghost.s.score) + (duel ? ' von ' + num(duel.score) : '') + (d >= 0 ? '  (du +' + num(d) + ')' : '  (du ' + num(d) + ')')); }
    show('lesson', training && screen === 'play');
    if (training) text('lesson', state.lesson < LESSONS.length ? (state.lesson + 1) + '/' + LESSONS.length + ' · ' + LESSONS[state.lesson].text : 'Alles gelernt. Fahr frei oder starte im Menü den Wertungslauf.');
  }
  function frame() {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (screen === 'play' && !frozen) { if (slow > 0) slow -= dt; acc += dt * (slow > 0 ? 0.45 : 1); let n = 0; while (acc >= DT - 1e-4 && n < 6 && screen === 'play') { tick(); acc = Math.max(0, acc - DT); n++; } if (n === 6) acc = 0; }
    const menu = controls.menuPressed(); if (menu && !padMenu) { if (screen === 'play') go('menu'); else if (screen === 'menu') go('play'); else if (screen === 'career') go('start'); else begin('run', screen === 'result' ? event : null); } padMenu = menu;
    if (toastTime > 0 && screen === 'play' && (toastTime -= dt) <= 0) show('toast', false);
    audio.grind(screen === 'play' && state.p.state === 'grind');
    view.draw(state, prev, screen === 'play' && !frozen ? Math.min(1, acc / DT) : 1, screen === 'menu' ? 0 : dt * (slow > 0 ? 0.45 : 1), ghost && screen !== 'start' && screen !== 'career' ? ghost : null, slow > 0);
    hud(); requestAnimationFrame(frame);
  }
  for (const b of document.querySelectorAll('[data-park]')) b.onclick = () => choose(b.dataset.park);
  $('btnRun').onclick = () => begin('run'); $('btnTraining').onclick = () => begin('training');
  $('btnMenu').onclick = () => go('menu'); $('btnResume').onclick = () => go('play');
  $('btnRestart').onclick = () => begin(state.mode, event, duel);
  $('btnAccept').onclick = acceptDuel; $('btnDecline').onclick = () => { invite = null; inviteView(''); history.replaceState(null, '', location.pathname + location.search); };
  $('btnPaste').onclick = async () => { if (await readCode($('duelPaste').value)) $('duelPaste').value = ''; };
  $('btnChallenge').onclick = challenge;
  $('btnShare').onclick = () => { navigator.share({ title: 'Kantenflug-Duell', url: $('duelLink').value }).catch(() => {}); };
  addEventListener('hashchange', () => { if (findCode(location.hash)) readCode(location.hash); });
  $('btnCareerOpen').onclick = () => { audio.unlock(); careerTab = 'events'; go('career'); };
  $('btnCareerBack').onclick = () => go('start'); $('btnCareer').onclick = () => { show('toast', false); careerTab = 'events'; go('career'); };
  $('optGhost').onchange = (e) => { options.ghost = e.target.checked; store.set('opt_geist', options.ghost); if (!options.ghost && !duel) ghost = null; };
  $('optSlow').onchange = (e) => { options.slow = e.target.checked; store.set('opt_zeitlupe', options.slow); if (!options.slow) slow = 0; }; $('btnHome').onclick = () => { show('toast', false); event = null; duel = null; ghost = null; recording = null; go('start'); };
  $('btnAgain').onclick = () => begin('run', event, duel); $('btnResultHome').onclick = () => { show('toast', false); event = null; duel = null; ghost = null; go('start'); };
  $('optSound').onchange = (e) => { audio.set(e.target.checked); };
  const typing = (e) => /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'checkbox';
  addEventListener('keydown', (e) => { if (e.repeat || typing(e)) return; if (e.code === 'Escape' || e.code === 'KeyP') { if (screen === 'play') go('menu'); else if (screen === 'menu') go('play'); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'play') go('menu'); last = performance.now(); });
  // Menüs mit Pfeiltasten bedienen
  addEventListener('keydown', (e) => {
    if (screen === 'play' || typing(e) || (e.code !== 'ArrowDown' && e.code !== 'ArrowUp')) return;
    const list = [...$(screen).querySelectorAll('button, summary, input')].filter((n) => n.offsetParent !== null && !n.disabled && (n.tagName === 'SUMMARY' || !n.closest('details:not([open])'))); if (!list.length) return;
    e.preventDefault(); const at = list.indexOf(document.activeElement), next = at < 0 ? 0 : (at + (e.code === 'ArrowDown' ? 1 : -1) + list.length) % list.length;
    list[next].focus(); list[next].scrollIntoView({ block: 'nearest' });
  });
  addEventListener('resize', () => { view.resize(); view.snap(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (screen === 'play') go('menu'); });

  refresh(); $('boot').remove(); document.body.classList.add('ready'); requestAnimationFrame(frame);
  if (findCode(location.hash)) readCode(location.hash);
  // Schnittstelle für die automatischen Tests
  if (params.has('test')) window.__game = {
    state: () => JSON.parse(JSON.stringify(state)), screen: () => screen, view: () => view.info(), project: (x, y) => view.project(x, y), start: begin,
    choose, park: () => parkId, loading: () => loading,
    input(i) { virtual = i ? { x: 0, y: 0, jump: false, flip: false, grab: false, grind: false, ...i } : null; },
    freeze(v) { frozen = !!v; acc = 0; last = performance.now(); },
    step(n = 1) { for (let k = 0; k < n && screen === 'play'; k++) tick(); },
    place(extra) { Object.assign(state.p, extra); prev = { x: state.p.x, y: state.p.y }; view.snap(); },
    set(extra) { Object.assign(state, extra); },
    duel: () => (duel ? { name: duel.name, score: duel.score, seed: duel.seed } : null),
    career: () => JSON.parse(JSON.stringify(profile)), grant(n) { profile.credits += n; saveProfile(); if (screen === 'career') career(); }, ghost: () => (ghost ? { x: ghost.s.p.x, score: ghost.s.score, tick: ghost.s.tick } : null), slow: () => slow
  };
  if (!params.has('nosw') && !params.has('test') && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
