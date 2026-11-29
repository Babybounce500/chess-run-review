// Regie der Übertragung: Torwiederholung, Halbzeit, "Tore ansehen". Liest das Spiel nur mit;
// angehalten wird es ausschließlich über hold (Wiederholung, Halbzeittafel). Der Zustand wird nie verändert.
import { createRecorder, createPlayer, REPLAY } from './replay.js';

const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };

export function createShow({ audio, scorer }) {
  // scorer(team, index) -> { num, name, team }
  const rec = createRecorder(), player = createPlayer();
  const box = el('<div id="replay" hidden><div class="tag"><b>WIEDERHOLUNG</b><span></span></div><p class="cap"></p><button type="button" id="btnSkip">Überspringen ▸▸</button></div>');
  document.body.appendChild(box);
  const tag = box.querySelector('.tag span'), cap = box.querySelector('.cap');
  let shown = new Set(), released = false, manual = false, playedNet = '', padWas = false, screen = 'menu';

  function caption(c) {
    const who = c.who >= 0 ? scorer(c.who < 11 ? 0 : 1, c.who % 11) : null, goal = scorer(c.team, 0).team;
    const name = who ? who.num + ' ' + who.name + (c.own ? ' (Eigentor)' : '') : '';
    return (c.own ? 'EIGENTOR für ' + goal : 'TOR für ' + goal) + (name ? ' · ' + name : '') + ' · ' + c.minute + '. Minute';
  }
  function open() { box.hidden = false; document.body.classList.add('replaying'); playedNet = ''; }
  function close() { player.stop(); box.hidden = true; manual = false; document.body.classList.remove('replaying'); }
  function skip() { if (player.active() && player.age() > 0.35) close(); }
  box.addEventListener('pointerdown', (e) => { e.preventDefault(); skip(); });
  box.querySelector('#btnSkip').addEventListener('click', skip);
  addEventListener('keydown', (e) => {
    if (!player.active() || screen === 'pause') return;
    if (e.code === 'Enter' || e.code === 'NumpadEnter' || (e.code === 'Escape' && screen === 'end')) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) skip(); }
  }, true);

  return {
    reset() { rec.reset(); close(); shown = new Set(); released = false; },
    stop() { rec.reset(); close(); },
    event(e, s) { if (e.type === 'goal') rec.goal(e, s); },
    goals: () => rec.clips(),
    caption,
    busy: () => player.active(),
    released: () => released,
    // alle Tore der Reihe nach (Halbzeit, Abpfiff)
    showGoals() { rec.flush(); if (!player.play(rec.clips())) return false; manual = true; open(); return true; },
    continueHalf() { released = true; },
    skip,
    // Je Bild. live = Spielzustand, scr = Bildschirm der Hülle, solo = Spiel gegen den Computer
    update(dt, live, scr, solo) {
      screen = scr;
      const out = { view: null, hold: false, boost: 1 };
      if (!live || scr === 'menu' || scr === 'lobby' || scr === 'lost') { if (player.active()) close(); return out; }
      if (!player.active() && document.body.classList.contains('replaying')) close();
      if (live.ph !== 'over') rec.record(live);
      if (live.ph !== 'half') released = false;
      // von selbst nach jedem Tor
      if (solo && scr === 'play' && live.ph === 'goal' && live.pt >= REPLAY.at && !player.active()) {
        const c = rec.clips()[rec.clips().length - 1];
        if (c && !shown.has(c.id)) { shown.add(c.id); if (player.play([c])) open(); }
      }
      // Pad: A überspringt
      const gp = (navigator.getGamepads ? [...navigator.getGamepads()] : []).find(Boolean), a = !!(gp && gp.buttons[0] && gp.buttons[0].pressed);
      if (a && !padWas && player.active()) skip(); padWas = a;
      if (player.active()) {
        const visible = scr === 'play' || (manual && scr === 'end');
        box.hidden = !visible;
        const f = visible ? player.step(dt) : null;
        if (f) {
          out.view = f;
          tag.textContent = f.label + (f.count > 1 ? ' · Tor ' + (f.index + 1) + ' von ' + f.count : '');
          cap.textContent = caption(f.clip);
          const key = f.index + f.cam; if (f.state.t >= f.clip.at && playedNet !== key) { playedNet = key; audio.play('net'); }
        } else if (visible) close();
      }
      if (solo) {
        out.hold = player.active() || (live.ph === 'half' && !released && live.pt >= 0.05);
        if (live.ph === 'half' && released) out.boost = 20;
      }
      return out;
    }
  };
}
