// Tastatur, Gamepad und Finger zu einer Eingabe. Kurze Tastendrücke zwischen zwei Takten gehen nicht verloren.
const KEYS = { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], jump: ['Space'], flip: ['KeyJ'], grab: ['KeyK'], grind: ['KeyL'] };
const GAME = new Set(Object.values(KEYS).flat());
const BUTTONS = ['jump', 'flip', 'grab', 'grind'];

export function createControls({ stick, knob, buttons }) {
  const held = new Set(), tapped = new Set(), touch = new Set(); let enabled = false, sx = 0, sy = 0, id = null, origin = null;
  addEventListener('keydown', (e) => {
    if (!enabled || !GAME.has(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); held.add(e.code);
    if (!e.repeat) for (const b of BUTTONS) if (KEYS[b].includes(e.code)) tapped.add(b);
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  for (const el of buttons) {
    const b = el.dataset.key; let pid = null;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); pid = e.pointerId; touch.add(b); tapped.add(b); el.classList.add('on'); try { el.setPointerCapture(pid); } catch (x) { /* ohne Fang */ } });
    const off = (e) => { if (e.pointerId !== pid) return; pid = null; touch.delete(b); el.classList.remove('on'); };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, off);
  }
  const rest = () => { sx = sy = 0; id = null; knob.style.transform = ''; };
  stick.addEventListener('pointerdown', (e) => { if (id !== null) return; e.preventDefault(); id = e.pointerId; const r = knob.parentElement.getBoundingClientRect(); origin = { x: r.left + r.width / 2, y: r.top + r.height / 2, max: r.width * 0.42 }; try { stick.setPointerCapture(id); } catch (x) { /* ohne Fang */ } move(e); });
  function move(e) {
    if (e.pointerId !== id) return; let dx = e.clientX - origin.x, dy = e.clientY - origin.y; const l = Math.hypot(dx, dy);
    if (l > origin.max) { dx *= origin.max / l; dy *= origin.max / l; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const axis = (v) => (Math.abs(v) < 0.3 ? 0 : Math.sign(v)); sx = axis(dx / origin.max); sy = axis(-dy / origin.max);
  }
  stick.addEventListener('pointermove', move);
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(n, (e) => { if (e.pointerId === id) rest(); });
  const clear = () => { held.clear(); tapped.clear(); touch.clear(); for (const el of buttons) el.classList.remove('on'); rest(); };
  addEventListener('blur', clear); document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  const pad = () => (navigator.getGamepads ? [...navigator.getGamepads()] : []).find((g) => g && g.connected !== false) || null;
  return {
    setEnabled(on) { if (on !== enabled) { enabled = on; if (!on) clear(); } },
    menuPressed() { const g = pad(); return !!(g && g.buttons[9] && g.buttons[9].pressed); },
    read() {
      const any = (k) => KEYS[k].some((c) => held.has(c));
      const out = { x: (any('right') ? 1 : 0) - (any('left') ? 1 : 0) + sx, y: (any('up') ? 1 : 0) - (any('down') ? 1 : 0) + sy };
      for (const b of BUTTONS) out[b] = any(b) || touch.has(b) || tapped.has(b);
      tapped.clear();
      const g = pad();
      if (g) {
        const b = (i) => !!(g.buttons[i] && g.buttons[i].pressed), a = (v) => (Math.abs(v) > 0.4 ? Math.sign(v) : 0);
        out.x += a(g.axes[0] || 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0); out.y += -a(g.axes[1] || 0) + (b(12) ? 1 : 0) - (b(13) ? 1 : 0);
        out.jump = out.jump || b(0); out.flip = out.flip || b(2); out.grab = out.grab || b(1); out.grind = out.grind || b(3);
      }
      out.x = Math.max(-1, Math.min(1, out.x)); out.y = Math.max(-1, Math.min(1, out.y));
      return out;
    }
  };
}
