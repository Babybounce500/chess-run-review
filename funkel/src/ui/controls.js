// Steuerung: schwebender Stick links, zwei Knöpfe rechts (Mehrfinger), Tastatur und Gamepad.
// read() liefert { x, y (oben positiv), jump, arm }. Ein kurzer Druck zwischen zwei Takten geht nicht verloren.
const KEYS = {
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
  jump: ['Space', 'KeyK'], arm: ['KeyJ', 'KeyX', 'ShiftLeft', 'ShiftRight']
};
const GAME = new Set(Object.values(KEYS).flat());

export function createControls({ onFirstTouch } = {}) {
  const held = new Set(), tapped = new Set(), touch = {}; let sx = 0, sy = 0, stickId = null, origin = null, enabled = false;
  const el = (tag, id, parent) => { const e = document.createElement(tag); if (id) e.id = id; if (parent) parent.appendChild(e); return e; };
  const wrap = el('div', 'touch', document.body); wrap.hidden = true;
  const zone = el('div', 'stickZone', wrap), base = el('div', 'stickBase', zone), knob = el('div', 'stickKnob', base), pad = el('div', 'actions', wrap);
  const els = {};
  for (const [id, label] of [['arm', 'ARM'], ['jump', 'SPRUNG']]) {
    const e = el('button', 'act-' + id, pad); e.type = 'button'; e.className = 'act'; e.textContent = label;
    const down = (ev) => { ev.preventDefault(); touch[id] = ev.pointerId; tapped.add(id); e.classList.add('on'); try { e.setPointerCapture(ev.pointerId); } catch (x) { /* ohne Fang weiter */ } };
    const up = (ev) => { if (touch[id] !== ev.pointerId) return; delete touch[id]; e.classList.remove('on'); };
    e.addEventListener('pointerdown', down); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(n, up);
    els[id] = e;
  }
  const radius = () => base.offsetWidth * 0.42 || 50;
  const rest = () => { sx = sy = 0; stickId = null; origin = null; knob.style.transform = ''; base.classList.remove('on'); base.style.left = ''; base.style.top = ''; };
  zone.addEventListener('pointerdown', (e) => {
    if (stickId !== null) return; e.preventDefault(); stickId = e.pointerId; const r = zone.getBoundingClientRect(), half = base.offsetWidth / 2;
    origin = { x: Math.min(r.width - half, Math.max(half, e.clientX - r.left)), y: Math.min(r.height - half, Math.max(half, e.clientY - r.top)) };
    base.style.left = origin.x - half + 'px'; base.style.top = origin.y - half + 'px'; base.classList.add('on'); try { zone.setPointerCapture(e.pointerId); } catch (x) { /* ohne Fang weiter */ }
    origin.cx = r.left + origin.x; origin.cy = r.top + origin.y;
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickId) return; const max = radius(); let dx = e.clientX - origin.cx, dy = e.clientY - origin.cy; const l = Math.hypot(dx, dy);
    if (l > max) { dx *= max / l; dy *= max / l; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const axis = (v) => { const a = Math.abs(v); return a < 0.16 ? 0 : Math.sign(v) * Math.min(1, (a - 0.16) / 0.56); };   // ab 72 % Ausschlag volles Tempo
    sx = axis(dx / max); sy = axis(-dy / max);
  });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, (e) => { if (e.pointerId === stickId) rest(); });

  addEventListener('keydown', (e) => {
    if (!enabled || !GAME.has(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    e.preventDefault(); held.add(e.code);
    if (!e.repeat) for (const id of ['jump', 'arm']) if (KEYS[id].includes(e.code)) tapped.add(id);
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  const clear = () => { held.clear(); tapped.clear(); for (const k of Object.keys(touch)) delete touch[k]; for (const e of Object.values(els)) e.classList.remove('on'); rest(); };
  addEventListener('blur', clear); document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  let touched = matchMedia('(pointer: coarse)').matches;
  const sync = () => { wrap.hidden = !(enabled && touched); document.body.classList.toggle('has-touch', touched); };
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !touched) { touched = true; sync(); if (onFirstTouch) onFirstTouch(); } }, true);
  sync();
  const padNow = () => (navigator.getGamepads ? [...navigator.getGamepads()] : []).find((g) => g && g.connected !== false) || null;

  return {
    setEnabled(on) { if (on === enabled) return; enabled = on; if (!on) clear(); sync(); },
    isTouch: () => touched,
    // Menütaste am Gamepad (Start)
    menuPressed() { const g = padNow(); return !!(g && g.buttons[9] && g.buttons[9].pressed); },
    read() {
      const out = { x: 0, y: 0, jump: false, arm: false };
      if (!enabled) return out;
      const any = (k) => KEYS[k].some((c) => held.has(c));
      let x = (any('right') ? 1 : 0) - (any('left') ? 1 : 0) + sx, y = (any('up') ? 1 : 0) - (any('down') ? 1 : 0) + sy;
      for (const id of ['jump', 'arm']) out[id] = tapped.has(id) || touch[id] !== undefined || any(id);
      tapped.clear();
      const g = padNow();
      if (g) {
        const dead = (v) => (Math.abs(v) > 0.2 ? v : 0), b = (i) => !!(g.buttons[i] && g.buttons[i].pressed);
        x += dead(g.axes[0] || 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0); y += -dead(g.axes[1] || 0) + (b(12) ? 1 : 0) - (b(13) ? 1 : 0);
        out.jump = out.jump || b(0); out.arm = out.arm || b(2) || b(1) || b(7);
      }
      const lim = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 100) / 100;
      out.x = lim(x); out.y = lim(y);
      return out;
    }
  };
}
