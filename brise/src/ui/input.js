// Eingaben: Maus, Berührung (Antippen, langes Drücken), Tastatur und Gamepad.
const LONG = 520;

export function createInput(canvas, g) {
  /* ---------- Zeiger ---------- */
  let down = null, timer = 0;
  const drop = () => { clearTimeout(timer); down = null; };
  canvas.addEventListener('pointerdown', (e) => {
    g.activity(); drop();
    if (e.button !== 0 || !e.isPrimary) return;
    down = { x: e.clientX, y: e.clientY, id: e.pointerId, long: false };
    if (e.pointerType !== 'mouse') timer = setTimeout(() => { if (down) { down.long = true; g.lookAt(down.x, down.y); } }, LONG);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (down && e.pointerId === down.id && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 14) clearTimeout(timer);
    if (e.pointerType === 'mouse') { g.activity(); g.hover(e.clientX, e.clientY); hideCursor(); }
  });
  canvas.addEventListener('pointerup', (e) => { if (!down || e.pointerId !== down.id) return; const d = down; drop(); if (!d.long && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 24) g.tapAt(e.clientX, e.clientY); });
  canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') g.hover(-99, -99); });
  // Rechtsklick = Ansehen. Das Kontextmenü bei langer Berührung behandelt schon der Zeitgeber.
  addEventListener('contextmenu', (e) => { if (e.target.tagName === 'TEXTAREA') return; e.preventDefault(); if (e.target === canvas && e.pointerType !== 'touch' && !down) g.lookAt(e.clientX, e.clientY); });
  addEventListener('pointerdown', () => g.activity(), true);

  /* ---------- Tastatur ---------- */
  const visible = (sel) => [...document.querySelectorAll(sel)].filter((b) => b.offsetParent !== null || b.getClientRects().length);
  function menuButtons() {
    if (g.modal) return visible('#modal button');
    if (!g.playing) return visible('#title button');
    const c = visible('#choices button'); if (c.length) return c;
    return visible('#wheel button');
  }
  function moveFocus(step) { const list = menuButtons(); if (!list.length) return false; const i = list.indexOf(document.activeElement); list[i < 0 ? 0 : (i + step + list.length) % list.length].focus(); return true; }
  addEventListener('keydown', (e) => {
    g.activity(); hideCursor();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key, onButton = document.activeElement && document.activeElement.tagName === 'BUTTON';
    if (e.target.tagName === 'TEXTAREA') { if (k === 'Escape') g.escape(); return; }
    if (k === 'Escape') { e.preventDefault(); return g.escape(); }
    if (g.busy && !g.modal && (k === ' ' || k === 'Enter')) { e.preventDefault(); return g.skip(); }
    if (k.startsWith('Arrow')) {
      e.preventDefault();
      const wheel = !g.modal && document.querySelector('#wheel:not([hidden])');
      if (wheel) return wheel.querySelector('[data-verb=' + { ArrowUp: 'look', ArrowLeft: 'take', ArrowRight: 'talk', ArrowDown: 'use' }[k] + ']').focus();
      const step = k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 1;
      if (!moveFocus(step)) { if (document.activeElement) document.activeElement.blur(); g.cycle(step); }
      return;
    }
    if (g.modal || !g.playing) return;
    if (/^[1-9]$/.test(k)) { const list = menuButtons(); const b = list[Number(k) - 1]; if (b) b.click(); return; }
    if (k === 'Enter') { if (!onButton) { e.preventDefault(); g.focusAct('use'); } return; }
    if (k === ' ') { if (!onButton) { e.preventDefault(); g.focusAct('use'); } return; }
    const keys = { h: () => g.toggleMarks(), t: g.showTip, j: g.showTasks, l: g.showLog, m: g.showMenu, x: () => g.focusAct('look'), q: () => g.cycleItem(-1), e: () => g.cycleItem(1) };
    const f = keys[k.toLowerCase()]; if (f) { e.preventDefault(); f(); }
  });

  /* ---------- Gamepad ---------- */
  const cursor = document.getElementById('cursor');
  let cx = -1, cy = -1, held = [];
  function hideCursor() { cursor.hidden = true; }
  function show() { if (cx < 0) { cx = innerWidth / 2; cy = innerHeight / 2; } cursor.hidden = false; cursor.style.left = cx + 'px'; cursor.style.top = cy + 'px'; }
  function jumpTo(x, y) { cx = x; cy = y; show(); }
  function jump(step) {
    const list = menuButtons();
    if (list.length) { moveFocus(step); const r = document.activeElement.getBoundingClientRect(); return jumpTo(r.x + r.width / 2, r.y + r.height / 2); }
    const p = g.cycle(step); if (p) jumpTo(p.x, p.y);
  }
  function press(i) {
    g.activity(); show();
    if (i === 0) {
      if (g.busy && !g.modal) return g.skip();
      const el = document.elementFromPoint(cx, cy);
      if (el === canvas) return g.tapAt(cx, cy);
      const b = el && el.closest('button, #sub'); if (b) b.click();
    } else if (i === 1) {
      if (g.busy && !g.modal) return g.skip();
      if (g.modal || document.querySelector('#wheel:not([hidden])')) return g.escape();
      const el = document.elementFromPoint(cx, cy);
      if (el === canvas) return g.lookAt(cx, cy);
      const b = el && el.closest('[data-item]'); if (b) b.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    } else if (i === 2 || i === 5) g.cycleItem(1); else if (i === 4) g.cycleItem(-1);
    else if (i === 3) g.toggleMarks(); else if (i === 8) g.showTip(); else if (i === 9) { if (g.modal) g.escape(); else g.showMenu(); }
    else if (i === 12 || i === 14) jump(-1); else if (i === 13 || i === 15) jump(1);
  }
  function update(dt) {
    const pad = navigator.getGamepads && [...navigator.getGamepads()].find((p) => p && p.connected);
    if (!pad) { held = []; return; }
    const dead = (v) => (Math.abs(v || 0) < 0.18 ? 0 : v), x = dead(pad.axes[0]), y = dead(pad.axes[1]);
    if (x || y) {
      g.activity(); show();
      const v = Math.max(innerWidth, innerHeight) * 0.6 * dt;
      cx = Math.max(0, Math.min(innerWidth - 1, cx + x * Math.abs(x) * v)); cy = Math.max(0, Math.min(innerHeight - 1, cy + y * Math.abs(y) * v)); show();
      g.hover(cx, cy);
    }
    pad.buttons.forEach((b, i) => { if (b.pressed && !held[i]) press(i); held[i] = b.pressed; });
  }
  return { update };
}
