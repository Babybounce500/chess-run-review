// Bedienung und Anzeige des Säbelduells (Knöpfe, Tastatur, Gamepad, Ton nur bei Ereignissen).
import { createDuelStage, LEVELS } from './view.js';

const CSS = `
body.duelling>*:not(#duel):not(canvas):not(script):not(style){visibility:hidden!important}
body.duelling>*:not(#duel):not(canvas) *{visibility:hidden!important}
#duel{position:fixed;inset:0;z-index:80;color:#fff3da;font-family:inherit;touch-action:none;user-select:none;-webkit-user-select:none}
#duel[hidden]{display:none}
#duel .bars{position:absolute;left:8px;right:8px;top:8px;display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:start}
#duel .box{background:rgba(14,10,26,.74);border:1px solid rgba(240,196,110,.45);border-radius:12px;padding:6px 10px;min-width:0}
#duel .box b{display:block;font-size:.8rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#duel .foe{text-align:right}
#duel .bar{height:9px;background:#000a;border-radius:6px;overflow:hidden;margin-top:4px}#duel .bar i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#e8483c,#f2a53a)}
#duel .bar.st{height:5px}#duel .bar.st i{background:#4fd8ff}#duel .foe .bar i{margin-left:auto}
#duel button{font:inherit;cursor:pointer;color:inherit;border:1px solid rgba(240,196,110,.55);background:rgba(20,16,40,.82);border-radius:14px;font-weight:800;touch-action:none}
#duel button:active,#duel button.on{filter:brightness(1.5)}
#duelLeave{padding:6px 12px;font-size:.75rem;min-height:40px}
#duelCue{position:absolute;left:50%;top:23%;transform:translateX(-50%);width:92px;height:92px;border-radius:50%;display:grid;place-items:center;font-size:44px;font-weight:900;background:rgba(14,10,26,.7);border:3px solid #ffd34d;pointer-events:none}
#duelCue[hidden]{display:none}#duelCue small{position:absolute;bottom:-22px;font-size:.8rem;white-space:nowrap;text-shadow:0 1px 3px #000}
#duelCue span{position:absolute;inset:-3px;border-radius:50%;border:3px solid #fff;pointer-events:none}
#duelCue.now{border-color:#4dff9a;background:rgba(20,90,50,.75)}#duelCue.stich{border-color:#ff5a6e;color:#ff9aa6}
#duelWord{position:absolute;left:0;right:0;top:40%;text-align:center;font-size:clamp(1.3rem,5vw,2.2rem);font-weight:900;text-shadow:0 2px 8px #000;pointer-events:none;opacity:0;transition:opacity .25s}#duelWord.show{opacity:1}
#duel .pad{position:absolute;bottom:max(10px,env(safe-area-inset-bottom));display:grid;gap:8px}
#duel .pad.guard{left:10px;grid-template-columns:auto auto}#duel .pad.strike{right:10px;grid-template-columns:auto auto}
#duel .pad button{width:clamp(66px,19vw,92px);height:clamp(56px,13vh,72px);font-size:.82rem;line-height:1.15}#duel .pad button small{display:block;font-size:.62rem;opacity:.75;font-weight:600}
#duel [data-c=weg]{grid-column:1/-1;width:auto;font-size:.76rem}#duel [data-c=hieb]{background:rgba(150,40,40,.85)}#duel [data-c=wucht]{background:rgba(170,100,20,.85)}
@media (pointer:fine){#duel [data-c] small{display:block}}
@media (orientation:portrait) and (max-width:520px){#duel .bars{grid-template-columns:1fr 1fr}#duelLeave{grid-column:1/-1;justify-self:center}#duel .pad button{width:21vw}#duelCue{top:27%}}
.duel-sheet{position:absolute;inset:0;display:grid;place-items:center;background:rgba(8,5,18,.68);padding:14px;overflow:auto}.duel-sheet[hidden]{display:none}
.duel-card{width:min(460px,100%);background:#171029;border:2px solid #d9a82c;border-radius:20px;padding:16px;display:grid;gap:8px;text-align:center}
.duel-card h2{font-size:1.25rem;font-weight:900;margin:0}.duel-card p{font-size:.85rem;margin:0;line-height:1.4;color:#d8cde8}
.duel-card button{min-height:46px;padding:8px}
`;
const WORDS = { meisterparade: ['MEISTERPARADE! Jetzt zuschlagen', '#7dffb0'], parade: ['Pariert', '#bfe6ff'], geblockt: ['Er deckt sich', '#d8cde8'], deckungbruch: ['DECKUNG GEBROCHEN', '#ffd34d'], ausgewichen: ['Ausgewichen', '#bfe6ff'], finte: ['Finte!', '#ffb36b'], puste: ['Keine Puste', '#ff9aa6'] };
const CUE = { hoch: ['⬇', 'Hieb von oben: Parade HOCH'], mitte: ['⬅', 'Seitenhieb: Parade MITTE'], stich: ['◎', 'Stich: AUSWEICHEN'] };
const KEYS = { KeyJ: 'hieb', KeyU: 'wucht', KeyW: 'hoch', ArrowUp: 'hoch', KeyI: 'hoch', KeyS: 'mitte', ArrowDown: 'mitte', KeyK: 'mitte', KeyL: 'weg', Space: 'weg', ArrowLeft: 'weg', KeyA: 'weg' };
const PAD = { 2: 'hieb', 3: 'wucht', 12: 'hoch', 4: 'hoch', 0: 'mitte', 13: 'mitte', 1: 'weg' };

export function createDuelMode(renderer) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const root = document.createElement('div'); root.id = 'duel'; root.hidden = true;
  root.innerHTML = `<div class="bars"><div class="box you"><b>Kapitän Joris</b><div class="bar"><i id="duelHp"></i></div><div class="bar st"><i id="duelSt"></i></div></div><button id="duelLeave" type="button">Rückzug</button><div class="box foe"><b id="duelName"></b><div class="bar"><i id="duelFoe"></i></div></div></div>
  <div id="duelCue" hidden><div></div><span></span><small></small></div><div id="duelWord" role="status"></div>
  <div class="pad guard"><button type="button" data-c="hoch">Parade<br>HOCH<small>W</small></button><button type="button" data-c="mitte">Parade<br>MITTE<small>S</small></button><button type="button" data-c="weg">AUSWEICHEN<small>Leertaste</small></button></div>
  <div class="pad strike"><button type="button" data-c="wucht">WUCHT<small>U</small></button><button type="button" data-c="hieb">HIEB<small>J</small></button></div>
  <div class="duel-sheet" id="duelStart"><div class="duel-card"><h2 id="duelTitle"></h2><p><b>⬇</b> Hieb von oben: Parade HOCH. <b>⬅</b> Seitenhieb: Parade MITTE. <b>◎</b> Stich: AUSWEICHEN. Drückst du erst im letzten Moment, gelingt die <b>Meisterparade</b>: Er wankt, du konterst hart. Blindes Draufschlagen durchschaut er.</p><div id="duelLevels" style="display:grid;gap:8px"></div></div></div>
  <div class="duel-sheet" id="duelEnd" hidden><div class="duel-card"><h2 id="duelResult"></h2><p id="duelStats"></p><button type="button" id="duelAgain">Revanche</button><button type="button" id="duelDone">Weiter</button></div></div>`;
  document.body.appendChild(root);
  const $ = (id) => root.querySelector('#' + id);

  // Ton nur bei Ereignissen
  let ac = null, sound = true;
  function tone(f0, f1, vol, len, type = 'square', delay = 0) { const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); }
  const SOUNDS = { hieb: () => tone(420, 150, 0.05, 0.12, 'sawtooth'), schritt: () => tone(140, 70, 0.06, 0.1, 'triangle'), parade: () => tone(1900, 900, 0.07, 0.14), geblockt: () => tone(1400, 800, 0.05, 0.1), meisterparade: () => { tone(2400, 1500, 0.09, 0.3); tone(3100, 2000, 0.05, 0.35, 'sine', 0.02); }, deckungbruch: () => tone(500, 120, 0.1, 0.22), treffer: () => tone(220, 60, 0.12, 0.16, 'triangle'), autsch: () => tone(150, 45, 0.16, 0.22, 'triangle'), sieg: () => [523, 659, 784].forEach((f, i) => tone(f, f, 0.08, 0.22, 'triangle', i * 0.14)), niederlage: () => [330, 262, 196].forEach((f, i) => tone(f, f, 0.08, 0.26, 'triangle', i * 0.18)) };
  const unlock = () => { try { ac = ac || new AudioContext(); if (ac.state === 'suspended') ac.resume(); } catch (e) { ac = null; } };
  const stage = createDuelStage(renderer, { onSound: (n) => { if (sound && ac && SOUNDS[n]) SOUNDS[n](); } });

  let running = false, waiting = true, options = null, level = 'maat', wordT = 0, ended = false, padWas = {}, stats = null;
  const word = (type) => { const w = WORDS[type]; if (!w) return; const el = $('duelWord'); el.textContent = w[0]; el.style.color = w[1]; el.classList.add('show'); wordT = 0.9; };
  function begin(l) {
    level = l; ended = false; waiting = false; stats = { perfect: 0, parry: 0, hits: 0, taken: 0 };
    stage.start((Math.random() * 1e9) | 0, level); $('duelName').textContent = LEVELS[level].name;
    $('duelStart').hidden = true; $('duelEnd').hidden = true; $('duelWord').classList.remove('show');
  }
  const input = (c) => { if (!running || waiting || ended) return; unlock(); stage.command(c); };
  for (const b of root.querySelectorAll('[data-c]')) b.addEventListener('pointerdown', (e) => { e.preventDefault(); input(b.dataset.c); });
  addEventListener('keydown', (e) => {
    if (!running) return;
    e.stopImmediatePropagation();
    if (e.code === 'Escape') { finish(null); return; }
    const c = KEYS[e.code]; if (c) { e.preventDefault(); if (!e.repeat) input(c); }
  }, true);
  function finish(result) {
    if (!running) return;
    running = false; root.hidden = true; document.body.classList.remove('duelling');
    const o = options; options = null; if (o && o.onClose) o.onClose(result);
  }
  $('duelLeave').addEventListener('click', () => finish(ended ? stage.duel().over : null));
  $('duelDone').addEventListener('click', () => finish(stage.duel().over));
  $('duelAgain').addEventListener('click', () => begin(level));
  document.addEventListener('visibilitychange', () => { if (document.hidden) padWas = {}; });

  return {
    active: () => running,
    // o: { title, levels: ['maat', …], rematch: bool, onClose(result: 'gewonnen' | 'verloren' | null) }
    open(o) {
      if (running) return;
      options = o; running = true; waiting = true; ended = false; unlock(); root.hidden = false; document.body.classList.add('duelling');
      $('duelTitle').textContent = o.title || 'Säbelduell'; $('duelEnd').hidden = true; $('duelStart').hidden = false; $('duelAgain').hidden = !o.rematch;
      const box = $('duelLevels'); box.textContent = '';
      for (const l of o.levels) { const b = document.createElement('button'); b.type = 'button'; b.dataset.level = l; b.textContent = o.levels.length > 1 ? 'Gegen: ' + LEVELS[l].name : 'En garde! (' + LEVELS[l].name + ')'; b.onclick = () => { unlock(); begin(l); }; box.appendChild(b); }
      level = o.levels[0]; stage.start(1, level); $('duelName').textContent = LEVELS[level].name;
    },
    frame(dt) {
      if (!running) return;
      const events = stage.update(dt, waiting), s = stage.duel();
      for (const e of events) {
        word(e.type);
        if (e.type === 'meisterparade') { stats.perfect++; navigator.vibrate && navigator.vibrate(30); } else if (e.type === 'parade') stats.parry++;
        else if (e.type === 'treffer') { if (e.who === 'foe') stats.hits++; else { stats.taken++; navigator.vibrate && navigator.vibrate(60); } }
        else if (e.type === 'ende') { ended = true; setTimeout(() => { if (!running || !ended) return; $('duelResult').textContent = e.win ? 'Sieg! Der Gegner streckt die Waffe' : 'Entwaffnet!'; $('duelStats').textContent = 'Treffer ' + stats.hits + ' · eingesteckt ' + stats.taken + ' · Meisterparaden ' + stats.perfect + ' · Paraden ' + stats.parry; $('duelEnd').hidden = false; }, 1500); }
      }
      if (wordT > 0) { wordT -= dt; if (wordT <= 0) $('duelWord').classList.remove('show'); }
      $('duelHp').style.width = (s.you.hp / s.you.max * 100) + '%'; $('duelSt').style.width = s.you.st + '%'; $('duelFoe').style.width = (s.foe.hp / s.foe.max * 100) + '%';
      const a = s.foe.act, cue = $('duelCue');
      cue.hidden = !(a && !a.done && !waiting && !s.over);
      if (!cue.hidden) { const [icon, text] = CUE[a.line], left = Math.max(0, a.wind - a.t); cue.firstElementChild.textContent = icon; cue.querySelector('small').textContent = text; cue.className = (a.line === 'stich' ? 'stich' : '') + (left <= 0.2 ? ' now' : ''); cue.querySelector('span').style.transform = 'scale(' + (1 + left / a.wind * 0.7) + ')'; }
      const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null;
      if (gp) for (const [i, c] of Object.entries(PAD)) { const down = !!(gp.buttons[i] && gp.buttons[i].pressed); if (down && !padWas[i]) input(c); padWas[i] = down; }
    },
    info: () => { const s = stage.duel(); return { active: running, waiting, ended, state: s ? JSON.parse(JSON.stringify(s)) : null }; },
    command: input, setSound(v) { sound = v; }
  };
}
