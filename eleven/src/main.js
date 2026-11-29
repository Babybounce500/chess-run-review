// Verdrahtung: Menü (Baukasten), Steuerung, Spiellogik, Darstellung, Ton.
import { createShell } from './kit/shell.js';
import { createRealtime } from './kit/realtime.js';
import { createControls } from './kit/controls.js';
import { createAudio } from './kit/audio.js';
import { sim, teamOf, assistTarget, RESTARTS } from './sim.js';
import { KICK } from './config.js';
import { CLUBS, pickKits } from './teams.js';
import { createCupUi } from './cup.js';
import { createPresent, createRatings, ratingText } from './present.js';
import { flagSvg } from './flags.js';
import { createView } from './view.js';
import { createHud, clockText, statTable } from './hud.js';
import { createShow } from './show.js';
import { openCage, cageActive } from './cage.js';

const $ = (id) => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const SPEED = Math.min(10, Math.max(0.1, Number(qs.get('speed')) || 1));          // nur für Tests
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Töne nur bei Ereignissen, kein Dauergeräusch
const audio = createAudio('elevennights', {
  tackle: (p, { tone, hiss }) => { tone(130, 45, p ? 0.55 : 0.28, 0.18); hiss(420, 0.8, p ? 0.4 : 0.2, 0.12); },
  slide: (a, { hiss }) => hiss(900, 0.9, 0.22, 0.3, 'bandpass', 0, 0.04),
  head: (a, { tone, hiss }) => { tone(300, 120, 0.3, 0.09, 'triangle'); hiss(900, 1, 0.2, 0.05); },
  blip: (a, { tone }) => tone(720, 1040, 0.07, 0.06, 'triangle')
});
let view;
try { view = createView($('stage'), { reducedMotion: calm }); }
catch (e) { $('boot').textContent = 'Dieser Browser kann die 3D-Grafik nicht darstellen.'; throw e; }

const controls = createControls({ buttons: [
  { id: 'pass', label: 'PASS', keys: ['KeyJ'], pad: 0, color: '#2ee59d' },
  { id: 'shoot', label: 'SCHUSS', keys: ['KeyK'], pad: 1, color: '#ff5a6e' },
  { id: 'sprint', label: 'SPRINT', keys: ['ShiftLeft', 'ShiftRight'], pad: 7, color: '#ffd34d' },
  { id: 'switch', label: 'WECHSEL', keys: ['Space'], pad: 4, color: '#38bdf8' },
  { id: 'through', label: 'STEIL', keys: [], pad: 3, color: '#38bdf8' },
  { id: 'second', label: '2. MANN', keys: ['KeyL'], pad: 2, color: '#c08bff' }
] });
controls.showButton('second', false);                        // nur ohne Ball
controls.showButton('through', false);                       // am Handy: PASS nach oben wischen
// Steilpass auf Taste I (der Baukasten kennt die Taste nicht) und als Wisch auf PASS
let keyI = false, tapI = false, swipe = false, swipeFrom = null;
const typing = (e) => e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
addEventListener('keydown', (e) => { if (e.code !== 'KeyI' || typing(e)) return; keyI = true; if (!e.repeat) tapI = true; });
addEventListener('keyup', (e) => { if (e.code === 'KeyI') keyI = false; });
addEventListener('blur', () => { keyI = tapI = false; });
const passButton = document.querySelector('#touch [data-act=pass]');
passButton.addEventListener('pointerdown', (e) => { swipe = false; swipeFrom = { id: e.pointerId, y: e.clientY, x: e.clientX }; passButton.classList.remove('steil'); });
passButton.addEventListener('pointermove', (e) => { if (!swipeFrom || e.pointerId !== swipeFrom.id || swipe) return; if (swipeFrom.y - e.clientY > 24 && Math.abs(e.clientX - swipeFrom.x) < (swipeFrom.y - e.clientY) * 1.4) { swipe = true; passButton.classList.add('steil'); audio.play('blip'); } });
for (const n of ['pointerup', 'pointercancel']) passButton.addEventListener(n, (e) => { if (swipeFrom && e.pointerId === swipeFrom.id) { swipeFrom = null; passButton.classList.remove('steil'); } });

let rt, aim = { x: 0, z: 0 }, hud, stage = { view: null, hold: false, boost: 1 };
const show = createShow({ audio, scorer: (team, k) => ({ num: view.number(team * 11 + k), name: view.name(team * 11 + k), team: view.match().teams[team].name }) });
const present = createPresent({ audio }), ratings = createRatings();
let stageIntro = { hold: false, view: null };
// Einlauf vor dem Anpfiff: abschaltbar; im Testbetrieb nur auf Wunsch (?intro)
let introOn = true; try { introOn = localStorage.getItem('elevennights_intro') !== '0'; } catch (e) { /* ok */ }
let wantIntro = false;
// Begegnung: null = Einzelspiel Lichtwerk gegen Nordhafen, sonst ein Spiel des Weltturniers
let pending = null, current = null;
const matchOf = (c) => { const teams = c ? c.teams : CLUBS; return { teams, kits: pickKits(teams[0], teams[1]), squads: c ? c.squads : [CLUBS[0].players, CLUBS[1].players] }; };
const game = { ...sim, create: (seed, o) => sim.create(seed, current ? { ...o, str: current.teams.map((t) => t.str), len: current.len, knockout: current.knockout } : o) };
const shell = createShell({
  id: 'elevennights', title: ['ELEVEN', 'NIGHTS'], tagline: 'Flutlichtfußball · elf gegen elf · zweimal drei Minuten', audio, colors: ['#ff5a36', '#2f7dff'],
  help: `<p><b>Ziel:</b> mehr Tore als der Gegner. Im Einzelspiel führst du ${CLUBS[0].name} (zweimal drei Minuten), im <b>Weltturnier</b> dein Land. Der Ring und der gelbe Pfeil zeigen deinen Spieler.</p>
  <p><b>Elfmeterschießen im Käfig</b> (eigener Modus, auch nach einem Unentschieden im Einzelspiel): zum Tor wischen, Richtung zielt, Tempo ist Kraft, Bogen gibt Effet. Als Torwart aufs Tor tippen. Tastatur: Pfeile zielen, Leertaste halten; Q W E und A S D halten.</p>
  <p><b>Elfmeter im Weltturnier:</b> Stick wählt die Ecke, SCHUSS halten bestimmt die Höhe. Als Torwart beim Schuss den Stick nach links oder rechts halten.</p>
  <p><b>Online gegen einen Freund:</b> „Freund herausfordern“, den Link verschicken, den Antwort-Code einfügen, verbinden. Du bist Lichtwerk, dein Freund Nordhafen. Die Verbindung läuft direkt zwischen euren Browsern.</p>
  <p><b>Mit Ball:</b> PASS kurz tippen, länger halten spielt weiter. PASS nach oben wischen = Steilpass. SCHUSS halten lädt die Stärke; mit dem Stick zielst du auf eine Ecke. SPRINT kostet Ausdauer.</p>
  <p><b>Passhilfe</b> (Menü und Pause): <i>voll</i> wählt den gemeinten Mitspieler großzügig, meidet zugestellte Wege, spielt in den Lauf und hilft bei der Annahme; <i>halb</i> hilft weniger; <i>aus</i> spielt genau in Stickrichtung. Der grüne Ring zeigt, wer den Ball bekommt.</p>
  <p><b>Ohne Ball:</b> DRUCK halten: dein Spieler läuft den Ballführenden selbst an, bleibt zwischen Ball und Tor und stochert, sobald der Ball erreichbar ist (der Stick lenkt mit). Kurz tippen stochert sofort; wer danebensticht, gerät aus dem Tritt. 2. MANN halten schickt den nächsten Mitspieler dazu. GRÄTSCHE ist weit, aber wer danebenrutscht, liegt am Boden. WECHSEL nimmt den Spieler näher am Ball.</p>
  <p><b>Tastatur:</b> WASD oder Pfeile laufen, J Pass/Druck, I Steilpass, K Schuss/Grätsche, L 2. Mann, Shift Sprint, Leertaste Wechsel. <b>Gamepad:</b> Stick, A Pass/Druck, B Schuss/Grätsche, X 2. Mann, Y Steilpass, LB Wechsel, RT Sprint.</p>
  <p>Ohne Eingabe läuft dein Spieler von selbst mit. Standards (Einwurf, Ecke, Abstoß) führt nach einigen Sekunden der Computer aus.</p>`,
  onSolo: ({ seed, level }) => { begin(); rt.solo(seed, level); },
  onOnline: ({ role, seed }) => { pending = null; begin(); wantIntro = false; rt.online(role, seed); },       // online ohne Einlauf: beide fangen gleichzeitig an
  onMenu: () => stop(), onLost: () => stop()
});
hud = createHud(view, { onGoals: () => show.showGoals(), onContinue: () => show.continueHalf() });
const statBox = document.createElement('div'); statBox.id = 'endStats'; $('endScore').after(statBox);
const motm = document.createElement('p'); motm.id = 'motm'; statBox.before(motm);
const goalsAgain = document.createElement('button'); goalsAgain.type = 'button'; goalsAgain.id = 'btnEndGoals'; goalsAgain.textContent = 'Tore ansehen'; goalsAgain.hidden = true; $('btnAgain').before(goalsAgain);
goalsAgain.addEventListener('click', () => { goalsAgain.blur(); show.showGoals(); });
// Elfmeterschießen im Käfig: nach einem Unentschieden im Einzelspiel und als eigener Modus
const cage = (names) => openCage({ names, level: shell.state.level, sound: audio.enabled(), params: qs.has('test') ? { speed: String(SPEED), nosw: '1' } : {} });
const decide = document.createElement('button'); decide.type = 'button'; decide.id = 'btnDecide'; decide.className = 'primary'; decide.textContent = 'Elfmeterschießen um den Sieg'; decide.hidden = true; goalsAgain.before(decide);
decide.addEventListener('click', async () => {
  decide.blur(); audio.play('ui');
  const live = rt.state(), names = shell.state.names.slice(), me = shell.state.me; if (!live) return;
  const sc = [live.sc[me], live.sc[1 - me]];
  const r = await cage([names[me], names[1 - me]]);
  if (!r || shell.state.screen !== 'end') return;
  decide.hidden = true; $('btnAgain').classList.add('primary');
  $('endTitle').textContent = r.won ? 'Gewonnen im Elfmeterschießen' : 'Verloren im Elfmeterschießen'; $('endTitle').className = r.won ? 'good' : 'bad';
  $('endScore').textContent = names[me] + '  ' + sc[0] + ' : ' + sc[1] + '  ' + names[1 - me] + '  (' + r.goals[0] + ' : ' + r.goals[1] + ' i. E.)';
  audio.play(r.won ? 'cheer' : 'groan');
});
let lastLabel = null;
function begin() {
  current = pending; pending = null;
  const m = matchOf(current); view.setMatch(m);
  if (current) { shell.state.names = [m.teams[0].name, m.teams[1].name]; $('name0').textContent = shell.state.names[0]; $('name1').textContent = shell.state.names[1]; }
  document.body.dataset.cup = current ? 'yes' : 'no';
  decide.hidden = true; $('btnAgain').classList.add('primary');
  $('btnAgain').hidden = !!current; $('btnMenu').textContent = current ? 'Weiter zum Turnier' : 'Ins Menü'; $('btnQuit').textContent = current ? 'Abbrechen (zählt nicht)' : 'Ins Menü';
  ['side0', 'side1'].forEach((id, k) => { const side = $(id); let chip = side.querySelector('.chip'); if (!chip) { chip = document.createElement('span'); chip.className = 'chip'; side.prepend(chip); } chip.innerHTML = flagSvg(m.teams[k]); const code = document.createElement('u'); code.textContent = m.teams[k].code; chip.appendChild(code); });
  motm.textContent = ''; ratings.reset(); present.reset(); wantIntro = introOn && (!qs.has('test') || qs.has('intro'));
  view.reset(); show.reset(); lastLabel = null; keyI = tapI = swipe = false; statBox.textContent = ''; goalsAgain.hidden = true; hud.names = shell.state.names.slice();
}
const cup = createCupUi({
  audio, onClose: () => {},
  onPlay: (c) => { pending = c; const keep = shell.state.level; shell.state.level = c.level; $('btnSolo').click(); shell.state.level = keep; }
});
const cupButton = document.createElement('button'); cupButton.type = 'button'; cupButton.id = 'btnCup'; cupButton.className = 'friend';
cupButton.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M9 4h14v8c0 5-3 8-7 8s-7-3-7-8zM9 7H4c0 5 2 7 6 8M23 7h5c0 5-2 7-6 8M14 20h4l1 5h-6zM10 25h12v3H10z" fill="currentColor" stroke="currentColor" stroke-width="1.5" fill-rule="evenodd"/></svg><span><b>Weltturnier</b><small>32 Länder, ein Pokal</small></span>';
$('btnSolo').before(cupButton); cupButton.addEventListener('click', () => { audio.unlock(); audio.play('ui'); cup.open(); });
for (const id of ['btnMenu', 'btnQuit']) $(id).addEventListener('click', () => { if (current) { current = null; cup.resume(); } });
function stop() { rt.stop(); view.reset(); show.stop(); present.stop(); shell.hint(''); }
// Ergebnisbild: Statistik sofort mit dem Bild füllen, nicht erst ein Bild später
function fillEnd() {
  const live = rt.state(); if (!live) return; statBox.textContent = ''; statBox.appendChild(statTable(live, shell.state.me, shell.state.names)); goalsAgain.hidden = !show.goals().length;
  const pen = live.pen, names = shell.state.names;
  decide.hidden = !(!current && rt.mode() === 'solo' && !pen && live.sc[0] === live.sc[1]);
  $('btnAgain').classList.toggle('primary', decide.hidden);
  const best = ratings.best(live.win), side = best.i < 11 ? 0 : 1;
  motm.textContent = ''; const mt = document.createElement('small'), mb = document.createElement('b'), md = document.createElement('span');
  mt.textContent = 'Spieler des Spiels'; mb.textContent = view.number(best.i) + '  ' + view.name(best.i) + ' (' + view.match().teams[side].name + ')'; md.textContent = ratingText(best); motm.append(mt, mb, md);
  if (pen) $('endScore').textContent = names[0] + '  ' + live.sc[0] + ' : ' + live.sc[1] + '  ' + names[1] + '  (' + pen.goals[0] + ' : ' + pen.goals[1] + ' i. E.)';
  else if (live.half > 2) $('endScore').textContent += '  n. V.';
  if (current) {
    const ok = cup.report({ gf: live.sc[0], ga: live.sc[1], et: live.half > 2, pf: pen ? pen.goals[0] : null, pa: pen ? pen.goals[1] : null });
    $('endRecord').textContent = current.title + (ok ? ' · im Turnier eingetragen' : '');
  }
}

// Passhilfe: im Menü und in der Pause wählbar, wird gemerkt
let help = 2; try { const v = localStorage.getItem('elevennights_help'); if (v === '0' || v === '1') help = Number(v); } catch (e) { /* ok */ }
function helpControl(before) {
  const box = document.createElement('div'); box.className = 'help-set'; box.innerHTML = '<span>Passhilfe</span><div class="seg" role="group" aria-label="Passhilfe"><button type="button" data-help="2">voll</button><button type="button" data-help="1">halb</button><button type="button" data-help="0">aus</button></div>';
  before.before(box);
  box.addEventListener('click', (e) => { const v = e.target.dataset.help; if (v === undefined) return; help = Number(v); try { localStorage.setItem('elevennights_help', v); } catch (x) { /* ok */ } markHelp(); audio.play('ui'); });
}
function markHelp() { for (const b of document.querySelectorAll('[data-help]')) b.setAttribute('aria-pressed', String(Number(b.dataset.help) === help)); }
helpControl($('btnSolo')); helpControl($('btnResume')); markHelp();
// Hauptmenü: zwei große Wege ins Spiel, darunter die Einstellungen
{
  const modes = document.createElement('div'); modes.className = 'modes';
  $('btnSolo').innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M16 9l6.5 4.7-2.5 7.6h-8l-2.5-7.6z" fill="currentColor"/></svg><span><b>Einzelspiel</b><small>Gegen den Computer</small></span>';
  $('btnSolo').before(modes); modes.append(cupButton, $('btnSolo'));
  const intro = document.createElement('div'); intro.className = 'help-set'; intro.innerHTML = '<span>Einlauf</span><div class="seg two" role="group" aria-label="Einlauf vor dem Spiel"><button type="button" data-intro="1">an</button><button type="button" data-intro="0">aus</button></div>';
  document.querySelector('#menu .help-set').after(intro);
  const mark = () => { for (const b of intro.querySelectorAll('button')) b.setAttribute('aria-pressed', String((b.dataset.intro === '1') === introOn)); };
  intro.addEventListener('click', (e) => { const v = e.target.dataset.intro; if (v === undefined) return; introOn = v === '1'; try { localStorage.setItem('elevennights_intro', v); } catch (x) { /* ok */ } mark(); audio.play('ui'); });
  mark();
  const settings = document.createElement('div'); settings.className = 'settings';
  settings.append(document.querySelector('#menu .seg[aria-label=Schwierigkeit]'), ...document.querySelectorAll('#menu .help-set'));
  modes.after(settings);
  const pens = document.createElement('button'); pens.type = 'button'; pens.id = 'btnPens';
  pens.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 26V7h26v19" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M3 13h26M10 7v14M22 7v14" stroke="currentColor" stroke-width="1" opacity=".55"/><circle cx="16" cy="24" r="4.5" fill="currentColor"/></svg><span><b>Elfmeterschießen</b><small>Wischen, zielen, halten</small></span>';
  pens.addEventListener('click', () => { pens.blur(); audio.unlock(); audio.play('ui'); cage([($('nameIn').value || '').trim() || 'Du', 'Computer']); });
  modes.append(pens);
}
// Wer bekommt den Ball? Beim Laden die Vorschau, im Flug der angespielte Mitspieler
function receiver(s, me) {
  if (!s || !s.ball) return -1;
  const live = rt.state(); if (!live) return -1;
  const c = live.chg[me], i = live.ctl[me];
  if (help && c && (c.k === 'pass' || c.k === 'through') && live.ball.own === i) return assistTarget(live, i, aim.x, aim.z, Math.min(1, c.t / KICK.full), c.k === 'through', help).j;
  return live.pass && live.pass.team === me && live.ball.own < 0 ? live.pass.to : -1;
}

// Stick und Knöpfe -> Logik: Die Richtung folgt dem Bild
function readInput() {
  const c = controls.read(), m = view.mapStick(c.x, c.y);
  const steil = c.through || keyI || tapI || (swipe && c.pass);
  tapI = false;
  const i = { x: m.x, z: m.z, pass: c.pass && !swipe, through: !!steil, shoot: c.shoot, sprint: c.sprint, switch: c.switch, second: c.second, help };
  if (!c.pass && !swipeFrom) swipe = false;
  aim = { x: m.x, z: m.z };
  return i;
}

const feedBox = document.createElement('p'); feedBox.id = 'feed'; feedBox.hidden = true; feedBox.setAttribute('role', 'status'); document.body.appendChild(feedBox);
let feedTimer = 0;
function feed(text, cls) { feedBox.textContent = text; feedBox.className = cls; feedBox.hidden = false; clearTimeout(feedTimer); feedTimer = setTimeout(() => { feedBox.hidden = true; }, 900); }
const RESTART_TEXT = { kickoff: 'Anstoß', throw: 'Einwurf', goalkick: 'Abstoß', corner: 'Ecke' };
function onEvent(e, s) {
  const me = shell.state.me, mine = e.s === me;
  view.event(e, s); show.event(e, s); ratings.event(e);
  // spürbar: eigener Pass, gewonnener und verlorener Zweikampf
  if (e.type === 'pass' && e.k >= 0 && teamOf(e.k) === me) audio.vibrate(8);
  if (e.type === 'tackle' && e.p && s.ph === 'play') { if (mine) { feed('Ball erobert!', 'good'); audio.play('blip'); } else if (s.ball.last >= 0 && teamOf(s.ball.last) !== me) { feed('Ball verloren', 'bad'); audio.vibrate(35); } }
  if (e.type === 'pass') audio.play('kick', e.p * 0.4);
  else if (e.type === 'shot') audio.play('kick', 0.5 + e.p * 0.5);
  else if (e.type === 'header') audio.play('head');
  else if (e.type === 'tackle') { audio.play('tackle', e.p); if (e.k === s.ctl[me]) audio.vibrate(18); }
  else if (e.type === 'slide') audio.play('slide');
  else if (e.type === 'save') { audio.play('save'); shell.banner(mine ? 'GEHALTEN!' : 'PARADE', mine ? 'good' : '', 700); }
  else if (e.type === 'catch') audio.play('tackle', 0);
  else if (e.type === 'post') { audio.play('post'); shell.banner('PFOSTEN!', '', 800); }
  else if (e.type === 'switch') { if (mine) audio.play('blip'); }
  else if (e.type === 'pens') { audio.play('whistle'); shell.banner('ELFMETERSCHIESSEN', 'role', 1800); }
  else if (e.type === 'pen') {
    const hit = e.p === 1, good = hit === mine, res = s.pen ? s.pen.res : '';
    if (hit) { audio.play('net'); audio.play(good ? 'cheer' : 'groan'); } else { audio.play(res === 'gehalten' ? 'save' : 'post'); audio.play(good ? 'cheer' : 'groan'); }
    audio.vibrate(hit ? [50, 30, 90] : 40); shell.banner(hit ? 'TOR!' : res === 'gehalten' ? 'GEHALTEN!' : 'VORBEI!', good ? 'good' : 'bad', 1400);
  }
  else if (e.type === 'goal') {
    audio.play('net'); audio.play(mine ? 'cheer' : 'groan'); audio.vibrate([70, 40, 140]);

    shell.banner(e.p ? 'EIGENTOR' : 'TOR!', 'goal ' + (mine ? 'good' : 'bad'), 2800); shell.hint('');
  } else if (e.type === 'restart') {
    const kind = RESTARTS[e.k]; if (!kind) return;
    if (kind === 'kickoff') { audio.play('whistle'); shell.banner(s.clock < 1 && s.half > 1 ? (s.half === 2 ? '2. HALBZEIT' : 'VERLÄNGERUNG') : 'ANSTOSS', 'role', 1300); } else shell.banner(RESTART_TEXT[kind].toUpperCase(), 'role', 800);
    shell.hint(mine ? RESTART_TEXT[kind] + ': zielen und PASS' + (kind === 'corner' ? ' oder SCHUSS (Flanke)' : '') : ''); if (mine) setTimeout(() => shell.hint(''), 3200);
  } else if (e.type === 'half') { audio.play('whistle'); shell.banner(''); shell.hint(''); }          // die Statistiktafel sagt alles
  else if (e.type === 'final') { shell.banner('ABPFIFF', 'role', 1400); shell.hint(''); }
}
// Der Baukasten fragt die Hülle, ob pausiert ist: während Wiederholung und Halbzeittafel steht das Spiel
rt = createRealtime({ shell: { ...shell, paused: () => shell.paused() || stage.hold || stageIntro.hold || wantIntro, end: (r) => { if (shell.state.over) return; shell.end(r); fillEnd(); } }, sim: game, readInput, onEvent });

// Beschriftung der Knöpfe folgt der Lage: mit Ball angreifen, ohne Ball verteidigen
function labels(s) {
  const me = shell.state.me;
  if (s.ph === 'pens' && s.pen) {                              // Elfmeter: nur ein Knopf, als Torwart nur der Stick
    const shooter = s.pen.turn === me, key = 'pen' + shooter; if (key === lastLabel) return; lastLabel = key;
    for (const id of ['pass', 'sprint', 'switch', 'second']) controls.showButton(id, false);
    controls.showButton('shoot', shooter); controls.setLabel('shoot', 'SCHUSS'); document.body.dataset.ball = shooter ? 'mine' : 'theirs';
    shell.hint(shooter ? 'Stick: Ecke wählen · SCHUSS halten: Höhe' : 'Torwart: Stick beim Schuss nach links oder rechts halten'); return;
  }
  if (typeof lastLabel === 'string') { for (const id of ['pass', 'shoot', 'sprint', 'switch']) controls.showButton(id, true); lastLabel = null; }
  const b = s.ball, have = (b.own >= 0 && teamOf(b.own) === me) || (b.own < 0 && s.pl && s.rs && s.rs.team === me);
  const attack = have || (b.own < 0 && b.last >= 0 && teamOf(b.last) === me);
  if (attack === lastLabel) return; lastLabel = attack;
  controls.setLabel('pass', attack ? 'PASS ↑STEIL' : 'DRUCK'); controls.setLabel('shoot', attack ? 'SCHUSS' : 'GRÄTSCHE'); controls.showButton('second', !attack);
  document.body.dataset.ball = attack ? 'mine' : 'theirs';
}

let last = performance.now();
addEventListener('resize', () => view.resize()); view.resize();
function loop(now) {
  const real = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
  if (cageActive()) { controls.setEnabled(false); requestAnimationFrame(loop); return; }      // solange ruht das Stadion
  const playing = shell.state.screen === 'play';
  controls.setEnabled(playing && !show.busy() && !present.active());
  const s = rt.update(real * SPEED * stage.boost), live = rt.state();
  if (live) { shell.setSub(clockText(live)); labels(live); }
  stage = show.update(real * Math.min(SPEED, 4), live, shell.state.screen, rt.mode() === 'solo');
  const f = stage.view, me = shell.state.me;
  if (wantIntro && live) { wantIntro = false; const m = view.match(); present.start(m, current ? 'Weltturnier · ' + current.title : 'Einzelspiel unter Flutlicht', live); shell.banner(''); shell.hint(''); }
  const wasIntro = present.active();
  stageIntro = present.update(real * Math.min(SPEED, 4), live, shell.state.screen);
  if (wasIntro && !present.active() && live) shell.banner('ANSTOSS', 'role', 1300);
  present.caption(live, show.busy(), view);
  const iv = stageIntro.view;
  if (iv) view.frame(iv.dt, iv.state, { me, real, intro: { u: iv.u } });
  else if (f) view.frame(f.dt, f.state, { me, real, replay: { cam: f.cam, cut: f.cut, side: f.clip.side } });
  else view.frame(shell.paused() || show.busy() ? 0 : real * Math.min(SPEED, 3), s, { me, aim, real, receiver: receiver(s, me) });
  hud.update(s, me, !!live && !present.active() && (playing || shell.state.screen === 'pause'), { continued: show.released() || show.busy(), goals: show.goals().length, solo: rt.mode() === 'solo' });
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
shell.start();
window.__game = {
  shell: () => shell.snapshot(), sim: () => rt.state(), controls: () => controls.read(), sounds: () => audio.log.slice(),
  cage: () => cageActive(), cup: () => cup.info(), intro: () => present.active(), names: () => view.match().squads.map((q) => q.map((p) => p.num + ' ' + p.n)), view: () => view.info(), replay: () => ({ active: show.busy(), goals: show.goals().length, hold: stage.hold, cam: stage.view ? stage.view.cam : '' }), hud: () => hud.visible(), project: (x, y, z) => view.project(x, y, z), input: () => aim,
  // nur für Tests: Zustand gezielt herstellen (nur mit ?test; online nur beim Gastgeber, der ohnehin rechnet)
  set: (fn) => { const s = rt.state(); if (!s || !qs.has('test') || (rt.mode() !== 'solo' && rt.mode() !== 'host')) return false; new Function('s', fn)(s); return true; }
};
