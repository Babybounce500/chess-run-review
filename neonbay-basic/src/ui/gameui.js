// Anzeige der Geschichte: Ziel mit Pfeil, Gespräche, Einblendungen, Karten.
import { drawPortrait } from './portraits.js';
import { CHARACTERS } from '../content/characters.js';
import { current, isChoice } from '../dialog.js';

const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const text = (e, v) => { if (e.textContent !== v) e.textContent = v; };
export const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

export function createGameUI({ onAnswer, onSkip, onAbortIntro }) {
  const root = el(`<div id="game">
    <div id="objective" hidden><span id="objArrow" aria-hidden="true">▲</span><div><b id="objTitle"></b><span id="objText"></span><span id="objMeta"><span id="objDist"></span><span id="objDetail"></span><span id="objTime"></span></span><span id="objBar" hidden><small></small><i><i></i></i></span></div></div>
    <p id="count" hidden></p>
    <div id="banner" hidden role="status"><b></b><span></span></div>
    <p id="bubble" hidden></p>
    <section id="intro" hidden><div><small></small><b></b><button type="button">Überspringen</button></div></section>
    <section id="dialog" hidden role="dialog" aria-live="polite"><div class="box">
      <canvas id="face" width="192" height="192"></canvas>
      <div class="say"><b id="who"></b><p id="line"></p></div>
      <div id="choices"></div>
      <div class="nav"><button id="dlgSkip" class="ghost" type="button">Überspringen</button><button id="dlgNext" class="primary" type="button">Weiter</button></div>
    </div></section>
    <section id="overlay" class="sheet dim" hidden><div class="card"><small id="ovKicker"></small><h2 id="ovTitle"></h2><div id="ovBody"></div><button id="ovOk" class="primary" type="button">Weiter</button></div></section>
  </div>`);
  document.body.appendChild(root);
  const $ = (id) => document.getElementById(id);
  const queue = [];
  let shown = null, opened = 0, appeared = 0, banT = 0, bubT = 0, card = null, carded = 0;
  // Am Finger steht der Auftragstext nur kurz im Bild; Karte, Zeit und Balken bleiben.
  const OBJ_SECONDS = 6, coarse = matchMedia('(pointer:coarse)');
  let objKey = null, objT = 0;
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#mapBox')) objT = OBJ_SECONDS; });

  // Am Finger folgt auf den Druck noch ein Klick an derselben Stelle. Er darf das gerade erschienene
  // Gespräch (oder die Karte) nicht sofort weiterblättern.
  const settled = (since) => performance.now() - since > 320;
  const tap = (fn) => () => { if (settled(appeared)) fn(); };
  $('dlgNext').onclick = tap(() => onAnswer(0));
  $('dlgSkip').onclick = tap(() => onSkip());
  $('intro').querySelector('button').onclick = () => onAbortIntro();
  function dialog(st, visible) {
    const line = visible && st.talk ? current(st) : null, box = $('dialog');
    document.body.classList.toggle('talking', !!line);
    if (!line) { box.hidden = true; shown = null; return false; }
    const key = st.talk.i + '|' + st.talk.lines.length + '|' + JSON.stringify(line);
    if (shown === key && !box.hidden) return true;
    shown = key; opened = performance.now(); if (box.hidden) appeared = opened; box.hidden = false;
    const choice = isChoice(line), who = choice ? 'juno' : line[0];
    drawPortrait($('face'), who);
    $('who').textContent = CHARACTERS[who] ? CHARACTERS[who].name : '';
    $('line').textContent = choice ? 'Deine Antwort:' : '„' + line[1] + '“';
    const list = $('choices'); list.textContent = '';
    if (choice) line.choice.forEach((c, i) => { const b = el('<button type="button" class="choice"></button>'); b.textContent = (i + 1) + '. ' + c.text; b.onclick = tap(() => onAnswer(i)); list.appendChild(b); });
    box.classList.toggle('choosing', choice);
    $('dlgNext').hidden = choice; $('dlgSkip').hidden = choice;
    if (document.activeElement && root.contains(document.activeElement)) document.activeElement.blur();
    return true;
  }
  document.addEventListener('keydown', (e) => {
    if ($('dialog').hidden || e.repeat || performance.now() - opened < 180 || document.body.dataset.screen !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
    const focused = document.activeElement && document.activeElement.tagName === 'BUTTON';
    const choosing = !$('dlgNext') || $('dlgNext').hidden;
    if (choosing) { const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (n) { e.preventDefault(); onAnswer(Number(n[1]) - 1); } return; }
    if (e.code === 'KeyQ') { onSkip(); return; }
    if (['Enter', 'Space', 'KeyE'].includes(e.code) && !(focused && e.code !== 'KeyE')) { e.preventDefault(); onAnswer(0); }
  });

  function nextCard() {
    if (card || !queue.length) return;
    card = queue.shift(); carded = performance.now(); $('ovKicker').textContent = card.kicker || ''; $('ovTitle').textContent = card.title;
    const body = $('ovBody'); body.textContent = '';
    for (const line of card.lines || []) { const p = document.createElement('p'); p.textContent = line; body.appendChild(p); }
    $('ovOk').textContent = card.ok || 'Weiter';
    $('overlay').dataset.kind = card.kind || ''; $('overlay').hidden = false;
  }
  $('ovOk').onclick = () => { if (!settled(carded)) return; $('overlay').hidden = true; card = null; $('ovOk').blur(); };

  return {
    dialog,
    // blendet das Ziel ein; me = Standort, yaw = Blickrichtung
    objective(g, me, yaw) {
      const box = $('objective');
      if (!g) { box.hidden = true; return; }
      const key = g.title + '|' + g.text;
      if (key !== objKey) { objKey = key; objT = OBJ_SECONDS; }
      const quiet = objT <= 0 && (coarse.matches || document.body.classList.contains('has-touch'));
      const live = !!g.detail || !!g.bar || (g.time !== null && g.time !== undefined);
      box.dataset.quiet = quiet ? '1' : ''; box.hidden = quiet && !live; box.dataset.free = g.quest ? '' : '1';
      text($('objTitle'), g.title); text($('objText'), g.text);
      const t = g.targets.find((q) => !q.noArrow);
      if (t) {
        const dx = t.x - me.x, dz = t.z - me.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz);
        $('objArrow').style.visibility = d > 4 ? 'visible' : 'hidden';
        $('objArrow').style.transform = 'rotate(' + (yaw - a).toFixed(2) + 'rad)';
        text($('objDist'), Math.round(t.area ? Math.max(0, d - t.area) : d) + ' m');
      } else { $('objArrow').style.visibility = 'hidden'; text($('objDist'), ''); }
      text($('objDetail'), g.detail || '');
      text($('objTime'), g.time !== null && g.time !== undefined ? '⏱ ' + clock(Math.max(0, Math.ceil(g.time))) : '');
      $('objTime').dataset.low = g.time !== null && g.time < 15 ? '1' : '';
      const bar = $('objBar'); bar.hidden = !g.bar;
      if (g.bar) { text(bar.querySelector('small'), g.bar.name); bar.querySelector('i i').style.width = Math.max(0, Math.min(100, g.bar.value)) + '%'; bar.dataset.warn = g.bar.warn ? '1' : ''; }
    },
    countdown(v) { const c = $('count'); c.hidden = v === null; if (v !== null) text(c, v); },
    banner(title, sub, seconds = 2.2, kind = '') { const b = $('banner'); b.querySelector('b').textContent = title; b.querySelector('span').textContent = sub || ''; b.dataset.kind = kind; b.hidden = false; banT = seconds; },
    say(who, line) { const b = $('bubble'); b.textContent = (CHARACTERS[who] ? CHARACTERS[who].name.split(' ')[0] + ': ' : '') + line; b.hidden = false; bubT = 3.8; },
    intro(info) { const s = $('intro'); s.hidden = !info; if (info) { s.querySelector('small').textContent = info.kicker; s.querySelector('b').textContent = info.title; } },
    card(c) { queue.push(c); },
    busy: () => !!card || queue.length > 0,
    tick(dt, playing) {
      if (!playing) return;
      if (objT > 0) objT -= dt;
      if (banT > 0) { banT -= dt; if (banT <= 0) $('banner').hidden = true; }
      if (bubT > 0) { bubT -= dt; if (bubT <= 0) $('bubble').hidden = true; }
      nextCard();
    },
    clear() { queue.length = 0; card = null; shown = null; banT = bubT = 0; objKey = null; for (const id of ['dialog', 'overlay', 'banner', 'bubble', 'count', 'intro', 'objective']) $(id).hidden = true; document.body.classList.remove('talking'); }
  };
}
