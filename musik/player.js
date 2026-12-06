// Gemeinsamer Soundtrack aller Spiele: alle Titel nacheinander als Endlosschleife. Beim Wechsel in ein anderes
// Spiel geht es an derselben Stelle weiter; ganz am Anfang startet der Titel, der zum Spiel passt. Einbinden: <script src="../musik/player.js" data-musik="rennen" defer></script>
// Die Musik beginnt erst nach der ersten Berührung oder Taste (Vorgabe der Browser) und lässt sich abschalten.
(() => {
  if (window.top !== window.self) return;                 // eingebettete Spiele (Elfmeter im Fußball) bleiben stumm
  const me = document.currentScript;
  const TITEL = {
    thema: ['The_Keeper_s_Gate.mp3', "The Keeper's Gate"],
    rennen: ['High_Gear_Midnight.mp3', 'High Gear Midnight'],
    see: ['Maps_to_Uncharted_Coves.mp3', 'Maps to Uncharted Coves'],
    sport: ['Victory_s_Threshold.mp3', "Victory's Threshold"],
    denken: ['Between_Ticks_and_Glass.mp3', 'Between Ticks and Glass']
  };
  const LISTE = Object.values(TITEL), STAND = 'spiele_musik_stand';
  let nr = Math.max(0, Object.keys(TITEL).indexOf(me.dataset.musik)), start = 0;
  try { const s = JSON.parse(localStorage.getItem(STAND)); if (s && LISTE[s.nr] && s.zeit >= 0) { nr = s.nr; start = s.zeit; } } catch (e) { /* neu anfangen */ }
  const KEY = 'spiele_musik';                              // gilt für alle Spiele gemeinsam
  let on = true;
  try { on = localStorage.getItem(KEY) !== 'aus'; } catch (e) { /* privates Fenster */ }
  const audio = new Audio();
  audio.preload = 'none'; audio.volume = 0.3;
  const load = (at) => {
    audio.src = new URL(LISTE[nr][0], me.src).href;
    if (at > 0) audio.addEventListener('loadedmetadata', () => { if (at < audio.duration - 1) audio.currentTime = at; }, { once: true });
  };
  load(start);

  const button = document.createElement('button');
  button.id = 'spielMusik'; button.type = 'button'; button.tabIndex = -1; button.textContent = '♪';
  button.style.cssText = 'position:fixed;right:calc(4px + env(safe-area-inset-right,0px));top:42%;width:34px;height:34px;padding:0;margin:0;border-radius:50%;border:1px solid rgba(255,255,255,.45);background:rgba(10,12,30,.6);color:#fff;font:18px/1 system-ui,sans-serif;z-index:2147483000;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;min-width:0;min-height:0';
  const paint = () => {
    button.style.opacity = on ? '0.85' : '0.5'; button.style.textDecoration = on ? 'none' : 'line-through';
    button.setAttribute('aria-pressed', String(on));
    button.title = (on ? 'Musik aus' : 'Musik an') + ' – ' + LISTE[nr][1]; button.setAttribute('aria-label', button.title);
  };
  const play = () => { if (on && !document.hidden && audio.paused) { const p = audio.play(); if (p) p.catch(() => { /* beim nächsten Antippen erneut */ }); } };
  // Stelle merken, damit das nächste Spiel dort weitermacht
  let saved = 0;
  const keep = () => { if (audio.currentTime > 0) try { localStorage.setItem(STAND, JSON.stringify({ nr, zeit: Math.round(audio.currentTime * 10) / 10 })); } catch (e) { /* nur jetzt */ } };
  audio.addEventListener('timeupdate', () => { if (Math.abs(audio.currentTime - saved) >= 2) { saved = audio.currentTime; keep(); } });
  addEventListener('pagehide', keep);
  const next = () => { nr = (nr + 1) % LISTE.length; saved = 0; load(0); try { localStorage.setItem(STAND, JSON.stringify({ nr, zeit: 0 })); } catch (e) { /* nur jetzt */ } paint(); };
  // Am Ende folgt der nächste Titel, nach dem letzten wieder der erste
  audio.addEventListener('ended', () => { next(); if (on) { const p = audio.play(); if (p) p.catch(() => { /* beim nächsten Antippen erneut */ }); } });
  // Der Knopf darf dem Spiel weder Eingaben noch den Tastaturfokus wegnehmen
  for (const t of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend']) button.addEventListener(t, (e) => { e.stopPropagation(); if (t.endsWith('down')) e.preventDefault(); }, { passive: false });
  button.addEventListener('click', (e) => {
    e.stopPropagation(); on = !on;
    try { localStorage.setItem(KEY, on ? 'an' : 'aus'); } catch (x) { /* gilt nur jetzt */ }
    if (on) play(); else audio.pause();
    paint(); button.blur();
  });
  const first = (e) => { if (e.target !== button) play(); };
  for (const t of ['pointerup', 'touchend', 'keydown', 'click']) addEventListener(t, first, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) audio.pause(); else if (audio.currentTime > 0) play(); if (document.hidden) keep(); });
  paint(); document.body.appendChild(button);
  // Liegt unter dem Knopf etwas Bedienbares, rückt er an eine freie Stelle am Rand
  const SPOTS = [['right', 42], ['right', 12], ['right', 24], ['right', 66], ['right', 80], ['left', 42], ['left', 24], ['left', 12], ['right', 2], ['left', 2]];
  const busy = () => { const r = button.getBoundingClientRect(); return [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]].some(([x, y]) => document.elementsFromPoint(r.x + r.width * x, r.y + r.height * y).some((e) => e !== button && e === (e.closest('button, a, input, select, textarea, label, [role=button]') || null) && getComputedStyle(e).visibility !== 'hidden')); };
  const put = ([side, top]) => { button.style.left = button.style.right = 'auto'; button.style[side] = 'calc(4px + env(safe-area-inset-' + side + ',0px))'; button.style.top = top + '%'; };
  let spot = 0;
  const place = () => { if (!busy()) return; for (let i = 0; i < SPOTS.length; i++) { put(SPOTS[i]); if (!busy()) { spot = i; return; } } put(SPOTS[spot]); };
  place(); setInterval(() => { if (!document.hidden) place(); }, 700); addEventListener('resize', place);
  window.__musik = () => ({ on, paused: audio.paused, time: audio.currentTime, nr, file: LISTE[nr][0], length: audio.duration, error: audio.error && audio.error.code });
  window.__musikStream = () => (audio.captureStream ? audio.captureStream() : null);   // für Aufnahmen im Spiel
  window.__musikSpringe = (restSekunden) => { audio.currentTime = audio.duration - restSekunden; };   // für den Test
})();
