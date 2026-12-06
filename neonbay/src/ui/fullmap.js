// Vollbild-Stadtkarte: Gesamtansicht, Zoom und Verschieben, Wegmarker setzen und löschen.
// Die Stadt kommt vom vorgezeichneten Bild der Minikarte; hier kommen nur Beschriftungen und Marken darüber.
import { addPin, removePin, clearPins, pinsOf, activePin, MAX_PINS, PIN_COLORS } from '../pins.js';

const h = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const LABELS = { ferry: 'Fähre', taxihof: 'Taxihof', werkstatt: 'Werkstatt', fuhrpark: 'Fuhrpark', autohaus: 'Autohaus' };
const ZOOM_MAX = 5;

// ctx: { world, minimap, city, story(), me() -> { x, z, yaw, onFoot, car }, blips(), route(), shops(), changed() }
export function createFullMap(ctx) {
  const half = (ctx.world.map && ctx.world.map.half) || 300;
  const view = { cx: 0, cz: 0, zoom: 1 };
  let canvas = null, wrap = null, status = null, clearBtn = null, W = 0, H = 0, dpr = 1, openedAt = 0, said = '';
  const pointers = new Map();
  let drag = null, pinch = null;

  const fit = () => Math.min(W, H) / (half * 2) * 0.97;
  const k = () => fit() * view.zoom;
  const toScreen = (x, z) => [W / 2 + (x - view.cx) * k(), H / 2 + (z - view.cz) * k()];
  const toWorld = (sx, sz) => [view.cx + (sx - W / 2) / k(), view.cz + (sz - H / 2) / k()];
  const clampView = () => {
    view.zoom = Math.max(1, Math.min(ZOOM_MAX, view.zoom));
    const lim = half * (1 - 1 / view.zoom) + 20;               // beim Heranzoomen darf man bis an den Kartenrand schieben
    view.cx = Math.max(-lim, Math.min(lim, view.cx)); view.cz = Math.max(-lim, Math.min(lim, view.cz));
  };
  const me = () => ctx.me();
  const city = () => ctx.world.city || 'neonbay';

  function say(text) { said = text; refreshStatus(); }
  function refreshStatus() {
    if (!status) return;
    const list = pinsOf(ctx.story(), city()), m = me(), a = activePin(ctx.story(), city(), m);
    const base = list.length ? 'Marker ' + list.length + ' von ' + MAX_PINS + ' · nächster ' + Math.round(a.d) + ' m' : 'Noch kein Marker gesetzt';
    status.textContent = (said ? said + ' · ' : '') + base;
    if (clearBtn) clearBtn.disabled = !list.length;
  }

  function draw() {
    if (!canvas || !canvas.isConnected) return;
    const r = canvas.getBoundingClientRect(); if (r.width < 10 || r.height < 10) return;
    dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height;
    const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    const g = canvas.getContext('2d'), K = k(), st = ctx.story(), m = me();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#120a24'; g.fillRect(0, 0, W, H);
    // Stadt
    g.save(); g.translate(W / 2, H / 2); g.scale(K / ctx.minimap.px, K / ctx.minimap.px); g.translate(-(view.cx + ctx.minimap.half) * ctx.minimap.px, -(view.cz + ctx.minimap.half) * ctx.minimap.px);
    g.imageSmoothingEnabled = true; g.drawImage(ctx.minimap.base, 0, 0); g.restore();
    const [ex0, ez0] = toScreen(-half, -half), [ex1, ez1] = toScreen(half, half);
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,240,235,.55)'; g.strokeRect(ex0, ez0, ex1 - ex0, ez1 - ez0);

    const font = (px, w = 700) => { g.font = w + ' ' + px + 'px system-ui, sans-serif'; };
    const label = (text, x, y, color = '#fff') => { font(11, 800); g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(18,8,42,.9)'; g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y); };
    const diamond = (x, y, s, fill, stroke = '#12082a') => { g.beginPath(); g.moveTo(x, y - s * 1.3); g.lineTo(x + s, y); g.lineTo(x, y + s * 1.3); g.lineTo(x - s, y); g.closePath(); g.fillStyle = fill; g.fill(); g.lineWidth = 1.5; g.strokeStyle = stroke; g.stroke(); };

    // Orte: Anker mit Namen, Läden
    for (const [id, p] of Object.entries(ctx.world.anchors || {})) {
      if (!LABELS[id]) continue; const [x, y] = toScreen(p[0], p[1]);
      g.beginPath(); g.arc(x, y, 4, 0, 7); g.fillStyle = '#c58bff'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#12082a'; g.stroke(); label(LABELS[id], x, y - 8, '#e6d2ff');
    }
    for (const s of ctx.shops()) {
      const [x, y] = toScreen(s.x, s.z); g.fillStyle = '#ffb52e'; g.fillRect(x - 3.5, y - 3.5, 7, 7); g.lineWidth = 1.5; g.strokeStyle = '#12082a'; g.strokeRect(x - 3.5, y - 3.5, 7, 7);
      if (view.zoom >= 1.8) label(s.name, x, y - 8, '#ffe2a8');
    }
    // Weg zum Ziel
    const route = ctx.route();
    if (route && route.length > 1) {
      g.lineCap = g.lineJoin = 'round';
      for (const [w, c] of [[6, '#12082a'], [3.5, '#ffd34d']]) { g.beginPath(); route.forEach(([x, z], i) => { const p = toScreen(x, z); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.lineWidth = w; g.strokeStyle = c; g.stroke(); }
    }
    // Aufgaben, Auftraggeber (wie auf der Minikarte); Missionsziele sind groß
    for (const b of ctx.blips()) {
      if (b.pin) continue; const [x, y] = toScreen(b.x, b.z);
      if (b.area) { g.beginPath(); g.arc(x, y, b.area * K, 0, 7); g.fillStyle = 'rgba(55,230,224,.2)'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#37e6e0'; g.stroke(); }
      if (b.big) { g.beginPath(); g.arc(x, y, 13, 0, 7); g.lineWidth = 2; g.strokeStyle = b.color; g.globalAlpha = 0.55; g.stroke(); g.globalAlpha = 1; }
      diamond(x, y, b.big ? 7 : 5, b.color, b.big ? '#fff' : '#12082a');
    }
    // Wegmarker: Tropfen, Spitze auf dem Punkt
    const act = activePin(st, city(), m);
    pinsOf(st, city()).forEach((p, i) => {
      const [x, y] = toScreen(p.x, p.z), col = PIN_COLORS[p.c] || '#ff2f7e', on = act && act.i === i, R = on ? 11 : 9;
      if (on) { g.setLineDash([6, 5]); g.beginPath(); const a = toScreen(m.x, m.z); g.moveTo(a[0], a[1]); g.lineTo(x, y); g.lineWidth = 2; g.strokeStyle = col; g.stroke(); g.setLineDash([]); }
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - R * 0.81, y - R * 1.11); g.arc(x, y - R * 1.7, R, Math.PI * 0.8, Math.PI * 0.2); g.closePath();
      g.fillStyle = col; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke();
      g.beginPath(); g.arc(x, y - R * 1.7, R * 0.38, 0, 7); g.fillStyle = '#12082a'; g.fill();
      if (on) label(Math.round(act.d) + ' m', x, y + 16, col);
    });
    // Eigener Wagen (zu Fuß) und eigene Lage mit Blickrichtung
    if (m.onFoot && m.car) { const [x, y] = toScreen(m.car.x, m.car.z); g.beginPath(); g.arc(x, y, 6, 0, 7); g.fillStyle = '#ff2f7e'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); label('Auto', x, y - 10, '#ffc2d9'); }
    {
      const [x, y] = toScreen(m.x, m.z);
      g.save(); g.translate(x, y); g.rotate(Math.PI - m.yaw);      // Blick nach vorn = (sin, cos) in der Karte
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 38, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); g.closePath(); g.fillStyle = 'rgba(55,230,224,.28)'; g.fill();
      g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 8); g.lineTo(0, 4); g.lineTo(-8, 8); g.closePath(); g.fillStyle = '#37e6e0'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
      g.restore();
    }
    refreshStatus();
  }

  const local = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const zoomAt = (sx, sy, factor) => {
    const [wx, wz] = toWorld(sx, sy); view.zoom *= factor; clampView();
    view.cx += wx - toWorld(sx, sy)[0]; view.cz += wz - toWorld(sx, sy)[1]; clampView(); draw();
  };
  function tap(sx, sy) {
    if (performance.now() - openedAt < 300) return;
    const st = ctx.story(), c = city();
    // Treffer auf einen vorhandenen Marker (Kopf oder Spitze) löscht ihn
    const list = pinsOf(st, c);
    for (let i = list.length - 1; i >= 0; i--) {
      const [x, y] = toScreen(list[i].x, list[i].z);
      if (Math.hypot(sx - x, sy - y) < 16 || Math.hypot(sx - x, sy - (y - 18)) < 22) { removePin(st, c, i); say('Marker entfernt'); ctx.changed(); draw(); return; }
    }
    const [wx, wz] = toWorld(sx, sy), replaced = list.length >= MAX_PINS, p = addPin(st, c, wx, wz);
    if (!p) { say('Außerhalb der Stadt'); return; }
    say(replaced ? 'Marker gesetzt, ältester ersetzt' : 'Marker gesetzt'); ctx.changed(); draw();
  }
  function wire() {
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, local(e));
      if (pointers.size === 1) { const [x, y] = local(e); drag = { x, y, cx: view.cx, cz: view.cz, moved: false }; pinch = null; }
      else if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), zoom: view.zoom }; if (drag) drag.moved = true; }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return; pointers.set(e.pointerId, local(e));
      if (pinch && pointers.size >= 2) { const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch.d > 5) { const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], want = pinch.zoom * d / pinch.d; zoomAt(mid[0], mid[1], want / view.zoom); } return; }
      if (!drag) return; const [x, y] = local(e);
      if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) > 8) drag.moved = true;
      if (drag.moved) { view.cx = drag.cx - (x - drag.x) / k(); view.cz = drag.cz - (y - drag.y) / k(); clampView(); draw(); }
    });
    const up = (e) => {
      if (!pointers.has(e.pointerId)) return; const [x, y] = local(e); pointers.delete(e.pointerId);
      if (e.type === 'pointerup' && drag && !drag.moved && pointers.size === 0) tap(x, y);
      if (pointers.size === 0) { drag = null; pinch = null; } else if (pointers.size === 1) { pinch = null; const [px, py] = [...pointers.values()][0]; drag = { x: px, y: py, cx: view.cx, cz: view.cz, moved: true }; }
    };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = local(e); zoomAt(x, y, e.deltaY < 0 ? 1.25 : 0.8); }, { passive: false });
  }

  return {
    // Panelinhalt für shell.openPanel
    build(box) {
      openedAt = performance.now(); said = '';
      const m = me(); view.zoom = 1; view.cx = view.cz = 0; pointers.clear(); drag = pinch = null;
      box.appendChild(h('p', 'stats fmHint', 'Tippe auf die Karte, um einen Wegmarker zu setzen (bis zu ' + MAX_PINS + '). Tippe auf einen Marker, um ihn zu löschen. Ziehen verschiebt, Mausrad oder Plus und Minus zoomen. M oder Esc schließt.'));
      wrap = h('div', 'fmWrap'); canvas = h('canvas'); canvas.id = 'fullmapCanvas'; canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'Stadtkarte, tippen setzt einen Wegmarker');
      wrap.appendChild(canvas); box.appendChild(wrap);
      status = h('p', 'lead fmStatus'); status.setAttribute('role', 'status'); box.appendChild(status);
      const bar = h('div', 'rowbar fmBar');
      const btn = (txt, fn, label) => { const b = h('button', '', txt); b.type = 'button'; b.onclick = fn; if (label) b.setAttribute('aria-label', label); bar.appendChild(b); return b; };
      btn('+', () => zoomAt(W / 2, H / 2, 1.5), 'Karte vergrößern').id = 'fmZoomIn';
      btn('−', () => zoomAt(W / 2, H / 2, 1 / 1.5), 'Karte verkleinern').id = 'fmZoomOut';
      btn('Zu mir', () => { const q = me(); view.cx = q.x; view.cz = q.z; view.zoom = Math.max(view.zoom, 2); clampView(); draw(); }, 'Auf meine Position zentrieren').id = 'fmMe';
      clearBtn = btn('Marker löschen', () => { if (clearPins(ctx.story(), city())) { say('Alle Marker gelöscht'); ctx.changed(); } draw(); });
      clearBtn.id = 'fmClear';
      box.appendChild(bar);
      wire();
      requestAnimationFrame(() => { draw(); if (m) refreshStatus(); });
    },
    redraw: draw,
    isOpen: () => !!(canvas && canvas.isConnected),
    // Für Tests: Bildschirmlage eines Weltpunkts (Seitenkoordinaten)
    project(x, z) { const r = canvas.getBoundingClientRect(), p = toScreen(x, z); return [r.left + p[0], r.top + p[1]]; },
    unproject(cx, cy) { const r = canvas.getBoundingClientRect(); return toWorld(cx - r.left, cy - r.top); },
    view: () => ({ ...view, w: W, h: H })
  };
}

// Kleine Entfernungsanzeige am Rand der Minikarte: Pfeil und Meter zum nächsten Marker
export function createPinBadge() {
  const root = document.getElementById('hud') || document.body, box = h('div'), arrow = h('span', '', '▲'), text = h('b', '', '');
  box.id = 'pinBadge'; box.hidden = true; arrow.setAttribute('aria-hidden', 'true'); box.append(arrow, text); root.appendChild(box);
  let shown = '';
  return {
    update(act, me, yaw, busy) {
      if (!act) { if (!box.hidden) box.hidden = true; return; }
      const dx = act.x - me.x, dz = act.z - me.z, d = Math.round(Math.hypot(dx, dz)), a = Math.atan2(dx, dz);
      box.hidden = false; box.dataset.busy = busy ? '1' : '';
      const t = 'Marker ' + d + ' m'; if (t !== shown) { shown = t; text.textContent = t; box.setAttribute('aria-label', t); }
      box.style.setProperty('--pin', PIN_COLORS[act.c] || '#ff2f7e'); arrow.style.visibility = d > 4 ? 'visible' : 'hidden';
      arrow.style.transform = 'rotate(' + (yaw - a).toFixed(2) + 'rad)';
    }
  };
}
