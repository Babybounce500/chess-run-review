// Eingaben: Tastatur, Finger (Mehrfinger), Gamepad. read() liefert den Fahrbefehl, onAction meldet Einzeltasten.
const KEYS = { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], gas: ['ArrowUp', 'KeyW'], brake: ['ArrowDown', 'KeyS'], drift: ['Space'], boost: ['ShiftLeft', 'ShiftRight', 'KeyJ'], trail: ['KeyE', 'KeyF', 'KeyK', 'Enter'] };
const DRIVE = new Set(Object.values(KEYS).flat());
const BUTTONS = [
  { id: 'boost', label: 'NITRO' }, { id: 'trail', label: 'SPUR' }, { id: 'brake', label: 'BREMSE' }, { id: 'drift', label: 'DRIFT' }, { id: 'gas', label: 'GAS' }
];

export function createInput({ onAction, onNav, root }) {
  const held = new Set(), touch = new Map(), buttons = {};
  let enabled = false, steerTouch = 0, steerId = null, source = 'keyboard', pad = [], navDir = '', autogas = true;
  let touchSeen = false;
  try { touchSeen = matchMedia('(pointer: coarse)').matches; } catch (e) { /* ok */ }
  if (touchSeen) source = 'touch';

  const wrap = document.createElement('div'); wrap.id = 'touch'; wrap.hidden = true;
  const steer = document.createElement('div'); steer.id = 'steerPad'; steer.innerHTML = '<span class="l">◀</span><i></i><span class="r">▶</span>';
  const acts = document.createElement('div'); acts.id = 'acts';
  wrap.append(steer, acts); root.appendChild(wrap);
  for (const b of BUTTONS) {
    const e = document.createElement('button'); e.type = 'button'; e.className = 'act ' + b.id; e.dataset.act = b.id; e.textContent = b.label;
    const down = (ev) => { ev.preventDefault(); source = 'touch'; touch.set(ev.pointerId, b.id); e.classList.add('on'); try { e.setPointerCapture(ev.pointerId); } catch (x) { /* ok */ } };
    const up = (ev) => { if (touch.get(ev.pointerId) !== b.id) return; touch.delete(ev.pointerId); e.classList.toggle('on', [...touch.values()].includes(b.id)); };
    for (const [n, f] of [['pointerdown', down], ['pointerup', up], ['pointercancel', up], ['lostpointercapture', up]]) e.addEventListener(n, f);
    e.addEventListener('contextmenu', (ev) => ev.preventDefault());
    acts.appendChild(e); buttons[b.id] = e;
  }
  const knob = steer.querySelector('i');
  const move = (ev) => { const r = steer.getBoundingClientRect(), v = Math.max(-1, Math.min(1, (ev.clientX - r.left - r.width / 2) / (r.width * 0.33))); steerTouch = Math.sign(v) * Math.pow(Math.abs(v), 1.15); knob.style.transform = `translateX(${v * r.width * 0.3}px)`; };
  steer.addEventListener('pointerdown', (ev) => { ev.preventDefault(); if (steerId !== null) return; source = 'touch'; steerId = ev.pointerId; try { steer.setPointerCapture(ev.pointerId); } catch (x) { /* ok */ } steer.classList.add('on'); move(ev); });
  steer.addEventListener('pointermove', (ev) => { if (ev.pointerId === steerId) move(ev); });
  const release = (ev) => { if (ev.pointerId !== steerId) return; steerId = null; steerTouch = 0; knob.style.transform = ''; steer.classList.remove('on'); };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) steer.addEventListener(n, release);
  steer.addEventListener('contextmenu', (ev) => ev.preventDefault());

  const clear = () => { held.clear(); touch.clear(); steerId = null; steerTouch = 0; knob.style.transform = ''; steer.classList.remove('on'); for (const e of Object.values(buttons)) e.classList.remove('on'); };
  const sync = () => { wrap.hidden = !(enabled && touchSeen); document.body.classList.toggle('touch', touchSeen); buttons.gas.hidden = autogas; wrap.classList.toggle('manual', !autogas); };

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) onAction(e.code === 'Escape' ? 'back' : 'pause'); e.preventDefault(); return; }
    if (!enabled) { if (/^Arrow/.test(e.code)) { e.preventDefault(); onNav(e.code.slice(5).toLowerCase()); } return; }
    if (e.code === 'KeyR') { if (!e.repeat) onAction('reset'); return; }
    if (e.code === 'KeyC') { if (!e.repeat) onAction('camera'); return; }
    if (!DRIVE.has(e.code)) return;
    e.preventDefault(); source = 'keyboard'; if (document.activeElement && document.activeElement.tagName === 'BUTTON') document.activeElement.blur();
    held.add(e.code);
  });
  addEventListener('keyup', (e) => { held.delete(e.code); if (enabled && DRIVE.has(e.code)) e.preventDefault(); });
  addEventListener('blur', clear);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { source = 'touch'; if (!touchSeen) { touchSeen = true; sync(); } } }, true);
  sync();

  const gamepad = () => { try { return navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; } catch (e) { return null; } };

  return {
    setEnabled(on) { if (on === enabled) return; enabled = on; clear(); const gp = gamepad(); pad = gp ? gp.buttons.map((b) => b.pressed) : []; sync(); },
    setAutogas(on) { autogas = on; sync(); },
    source: () => source,
    isTouch: () => touchSeen && source !== 'pad' && (source === 'touch' || held.size === 0),
    clear,
    // einmal je Bild
    read() {
      const out = { steer: 0, gas: 0, brake: 0, drift: false, boost: false, trail: false };
      const gp = gamepad();
      if (gp) {
        const btn = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed), edge = (i) => btn(i) && !pad[i];
        const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
        if (gp.buttons.some((b) => b.pressed) || Math.abs(ax) > 0.5) source = 'pad';
        if (!enabled) {
          const dir = btn(12) || ay < -0.6 ? 'up' : btn(13) || ay > 0.6 ? 'down' : btn(14) || ax < -0.6 ? 'left' : btn(15) || ax > 0.6 ? 'right' : '';
          if (dir && dir !== navDir) onNav(dir);
          navDir = dir;
          if (edge(0)) onNav('ok'); else if (edge(1)) onAction('back'); else if (edge(9)) onAction('start');
        } else {
          if (edge(9)) onAction('pause'); if (edge(3)) onAction('reset'); if (edge(8)) onAction('camera');
          const dz = Math.abs(ax) > 0.14 ? (ax - Math.sign(ax) * 0.14) / 0.86 : 0;
          out.steer = Math.sign(dz) * Math.pow(Math.abs(dz), 1.3) + (btn(15) ? 1 : 0) - (btn(14) ? 1 : 0);
          out.gas = gp.buttons[7] ? gp.buttons[7].value : 0; out.brake = gp.buttons[6] ? gp.buttons[6].value : 0;
          out.drift = btn(0); out.boost = btn(2) || btn(5); out.trail = btn(1) || btn(4);
        }
        pad = gp.buttons.map((b) => b.pressed);
      }
      if (!enabled) return out;
      const key = (n) => KEYS[n].some((c) => held.has(c)), tap = new Set(touch.values());
      const kx = (key('right') ? 1 : 0) - (key('left') ? 1 : 0);
      if (kx) out.steer = kx; else if (steerId !== null) out.steer = steerTouch;
      out.steer = Math.max(-1, Math.min(1, out.steer));
      out.gas = Math.max(out.gas, key('gas') || tap.has('gas') ? 1 : 0);
      out.brake = Math.max(out.brake, key('brake') || tap.has('brake') ? 1 : 0);
      out.drift = out.drift || key('drift') || tap.has('drift');
      out.boost = out.boost || key('boost') || tap.has('boost');
      out.trail = out.trail || key('trail') || tap.has('trail');
      // Gas-Automatik nur für Finger
      if (autogas && touchSeen && source === 'touch' && !out.brake) out.gas = 1;
      return out;
    }
  };
}
