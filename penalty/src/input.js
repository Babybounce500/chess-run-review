// Eingabe: Wischen (Finger oder Maus), Tastatur und Gamepad werden zu Absichten:
//   Schießen: {aimX, aimY, power, curve}     Halten: {x, y}
import { SHOT } from './config.js';
import { clamp, cleanShot } from './sim.js';

// Am Finger: Tempo (Bezugsgrößen je Sekunde) zu Kraft. Die grüne Zone ist bewusst breit (1,4 bis 3,6),
// weil Daumen viel schneller und ungleichmäßiger wischen als eine Maus.
const TOUCH_POWER = [[0.25, 0.05], [1.4, 0.56], [3.6, 0.81], [6.5, 1]];
const curveAt = (table, v) => {
  if (v <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) { const [x1, y1] = table[i - 1], [x2, y2] = table[i]; if (v <= x2) return y1 + (y2 - y1) * (v - x1) / (x2 - x1); }
  return table[table.length - 1][1];
};

// Aus einem Wisch (Liste von {x,y,t}) wird ein Schuss. size = Bildschirmmaße, touch = mit dem Finger.
export function swipeToShot(points, size, touch = false) {
  if (points.length < 2) return null;
  const a = points[0], b = points[points.length - 1], dx = b.x - a.x, dy = a.y - b.y;
  const unit = Math.min(size.w * 1.25, size.h);                  // eine Größe für hoch und quer
  if (dy < unit * 0.05) return null;                             // nach oben wischen
  const aimX = clamp(dx / (unit * (touch ? 0.28 : 0.24)), -SHOT.maxAimX, SHOT.maxAimX);   // am Finger feiner
  const aimY = clamp((dy / unit - 0.07) / (touch ? 0.35 : 0.30), 0, SHOT.maxAimY);
  // Kraft aus dem schnellsten Abschnitt (mindestens 60 ms lang): kurzes Zögern vor dem Loslassen kostet keine Kraft
  let speed = 0;
  for (let j = 1, i = 0; j < points.length; j++) {
    while (i < j - 1 && points[j].t - points[i + 1].t >= 60) i++;
    const p = points[i], q = points[j], dt = q.t - p.t;
    speed = Math.max(speed, Math.hypot(q.x - p.x, q.y - p.y) / Math.max(60, dt) * 1000 / unit);       // Bildschirme je Sekunde
  }
  const power = touch ? curveAt(TOUCH_POWER, speed) : clamp((speed - 0.35) / 2.4, 0.05, 1);
  // Effet aus der Biegung: größter seitlicher Abstand der Spur von der geraden Linie
  const len = Math.hypot(dx, dy) || 1; let bend = 0;
  for (const q of points) { const off = ((q.x - a.x) * -(b.y - a.y) + (q.y - a.y) * (b.x - a.x)) / len; if (Math.abs(off) > Math.abs(bend)) bend = off; }
  // Spur nach rechts ausgebaucht (positives off beim Wisch nach oben): Ball startet rechts und dreht zurück
  // Ein Daumen zieht von selbst einen leichten Bogen: am Finger zählt erst eine deutliche Biegung, dann gleitend
  const curve = touch
    ? clamp(Math.sign(bend) * Math.max(0, Math.abs(bend) - unit * 0.035) / (unit * 0.1), -1, 1)
    : Math.abs(bend) < unit * 0.012 ? 0 : clamp(bend / (unit * 0.09), -1, 1);
  return cleanShot({ aimX, aimY, power, curve });
}

// Wisch beim Halten: nur die Richtung zählt. dx nach rechts, dy nach unten (Bildschirm), right = Blickrichtung.
export function swipeToDive(dx, dy, right) {
  const len = Math.hypot(dx, dy) || 1;
  return { x: clamp(dx / len * 1.35, -1, 1) * right, y: clamp(0.08 + Math.max(0, -dy / len), 0, 1) };
}
export const DIVE_SWIPE = 28, DIVE_HOLD = 140;                    // Pixel bis zum Wisch, ms bis ein ruhender Finger zählt

export function createInput(el, view, handlers) {
  let mode = 'none', points = null, pointer = null, finger = false, dirty = false, pend = null;
  const aim = { x: 0, y: 0.35, power: 0, charging: false, t: 0, curve: 0 };
  const held = new Set();
  const size = () => ({ w: el.clientWidth, h: el.clientHeight });
  const diveAt = (cx, cy) => {                                   // Tipp auf das Tor
    const p = view.pick(cx, cy, -10.65); if (!p) return null;
    return { x: clamp(p.x / 2.3, -1, 1), y: clamp((p.y - 0.5) / 1.5, 0, 1) };
  };

  const onGoal = (cx, cy) => { const p = view.pick(cx, cy, -10.65); return !!p && Math.abs(p.x) <= 3.4 && p.y >= -0.35 && p.y <= 2.9; };
  const dropPend = () => { if (pend) clearTimeout(pend.timer); pend = null; };
  const fireDive = (d) => { dropPend(); if (d && mode === 'dive') handlers.dive(d); };

  el.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || pointer !== null || pend) return;
    if (mode === 'dive') {
      e.preventDefault();
      if (e.pointerType === 'mouse') { const d = diveAt(e.clientX, e.clientY); if (d) handlers.dive(d); return; }
      // Finger: antippen springt dorthin, wischen springt in die Wischrichtung
      const x = e.clientX, y = e.clientY;
      pend = { id: e.pointerId, x, y, timer: onGoal(x, y) ? setTimeout(() => fireDive(diveAt(x, y)), DIVE_HOLD) : 0 };
      try { el.setPointerCapture(e.pointerId); } catch (x2) { /* ok */ }
      return;
    }
    if (mode !== 'shoot') return;
    finger = e.pointerType !== 'mouse'; dirty = false;
    pointer = e.pointerId; points = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }]; aim.charging = false;
    try { el.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
    e.preventDefault();
  });
  el.addEventListener('pointermove', (e) => {
    if (pend && e.pointerId === pend.id) {
      const dx = e.clientX - pend.x, dy = e.clientY - pend.y;
      const far = Math.hypot(dx, dy);
      if (far >= DIVE_SWIPE) fireDive(swipeToDive(dx, dy, view.screenRight()));
      else if (far >= 8) clearTimeout(pend.timer);                 // Bewegung begonnen: nicht mehr als Antippen vorwegnehmen
      return;
    }
    if (e.pointerId !== pointer || !points) return;
    // Alle Zwischenpunkte mitnehmen; gezeichnet wird einmal je Bild (in update)
    const fine = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const q of fine.length ? fine : [e]) points.push({ x: q.clientX, y: q.clientY, t: q.timeStamp });
    while (points.length > 240) points.splice(1, 1);
    dirty = true;
  });
  const finish = (e, cancel) => {
    if (pend && e.pointerId === pend.id) { if (cancel) dropPend(); else fireDive(diveAt(pend.x, pend.y)); return; }
    if (e.pointerId !== pointer) return;
    pointer = null; const list = points; points = null;
    if (!list || mode !== 'shoot') return;
    if (!cancel) list.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    dirty = false;
    const s = cancel ? null : swipeToShot(list, size(), finger);
    if (s) handlers.shoot(s); else handlers.preview(null, null);
  };
  el.addEventListener('pointerup', (e) => finish(e, false));
  el.addEventListener('pointercancel', (e) => finish(e, true));

  // Tastatur: Pfeile oder WASD zielen, Leertaste halten und loslassen. Halten: Q W E oben, A S D unten.
  const DIVE_KEYS = { KeyQ: [-1, 0.9], KeyW: [0, 0.9], KeyE: [1, 0.9], KeyA: [-0.85, 0.12], KeyS: [0, 0.2], KeyD: [0.85, 0.12] };
  window.addEventListener('keydown', (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName)) return;
    if (mode === 'dive' && DIVE_KEYS[e.code]) { if (!e.repeat) { const [sx, y] = DIVE_KEYS[e.code]; handlers.dive({ x: sx * view.screenRight(), y }); } e.preventDefault(); return; }
    if (mode !== 'shoot') return;
    if (/^(Arrow|Key[WASD]|Space)/.test(e.code)) e.preventDefault();
    held.add(e.code);
    if (e.code === 'Space' && !e.repeat) { aim.charging = true; aim.power = 0; }
    handlers.preview(keyShot(), null);
  });
  window.addEventListener('keyup', (e) => {
    held.delete(e.code);
    if (e.code === 'Space' && mode === 'shoot' && aim.charging) { const s = keyShot(); aim.charging = false; handlers.shoot(s); }   // erst die Kraft ablesen
  });
  window.addEventListener('blur', () => { held.clear(); aim.charging = false; });
  const keyShot = () => cleanShot({ aimX: aim.x, aimY: aim.y, power: aim.charging ? aim.power : 0.68, curve: aim.curve });

  let padDown = false;
  function update(dt) {
    if (mode === 'none') return;
    if (dirty && points) { dirty = false; handlers.preview(swipeToShot(points, size(), finger), points); }
    const pad = (navigator.getGamepads ? [...navigator.getGamepads()] : []).find(Boolean);
    const axis = (v) => (Math.abs(v) > 0.18 ? v : 0);
    if (mode === 'dive') {
      if (!pad) return;
      const a = pad.buttons[0] && pad.buttons[0].pressed;
      if (a && !padDown) handlers.dive({ x: clamp(axis(pad.axes[0]) * view.screenRight(), -1, 1), y: clamp(0.4 - axis(pad.axes[1]) * 0.6, 0, 1) });
      padDown = a; return;
    }
    let mx = (held.has('ArrowRight') || held.has('KeyD') ? 1 : 0) - (held.has('ArrowLeft') || held.has('KeyA') ? 1 : 0);
    let my = (held.has('ArrowUp') || held.has('KeyW') ? 1 : 0) - (held.has('ArrowDown') || held.has('KeyS') ? 1 : 0);
    if (pad) {
      mx += axis(pad.axes[0]); my -= axis(pad.axes[1]); aim.curve = axis(pad.axes[2] || 0);
      const a = pad.buttons[0] && pad.buttons[0].pressed;
      if (a && !padDown) { aim.charging = true; aim.power = 0; }
      if (!a && padDown && aim.charging) { const s = keyShot(); aim.charging = false; padDown = a; handlers.shoot(s); return; }
      padDown = a;
    }
    if (mx || my) { aim.x = clamp(aim.x + mx * dt * 1.35, -SHOT.maxAimX, SHOT.maxAimX); aim.y = clamp(aim.y + my * dt * 1.0, 0, SHOT.maxAimY); }
    if (aim.charging) aim.power = Math.min(1, aim.power + dt / 1.05);
    if (mx || my || aim.charging) handlers.preview(keyShot(), null);
  }
  return {
    update,
    setMode(m) { if (m === mode) return; mode = m; points = null; pointer = null; dirty = false; dropPend(); held.clear(); aim.charging = false; aim.power = 0; if (m === 'shoot') { aim.x = 0; aim.y = 0.35; aim.curve = 0; } },
    mode: () => mode
  };
}
