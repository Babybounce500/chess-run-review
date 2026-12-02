// Reise-Sequenz beim Städtewechsel: Fähre (Neon Bay <-> Kronhafen) oder Bus (alles mit Sol Seco).
// Eine Vollbild-Zeichenfläche, ohne Dateien, ohne Dauergeräusch. Wechsel geht nie verloren: bei jedem Fehler sofort weiter.
import { createRng } from '../rng.js';

export const TRAVEL_MS = 6200;
const KEY = 'neonbay_arrive';
const NAMES = { neonbay: 'Neon Bay', kronhafen: 'Kronhafen', solseco: 'Sol Seco' };
// Himmel (oben, Mitte, Horizont), Wasser/Boden, Silhouette je Ziel
const LOOK = {
  neonbay: { sky: ['#2a1b5c', '#c4577e', '#ffb36b'], ground: '#3a2b6b', shape: '#2b1d4f', sun: true },
  kronhafen: { sky: ['#4b5560', '#8b95a0', '#c3cad0'], ground: '#46525e', shape: '#2d3640', sun: false },
  solseco: { sky: ['#e7894a', '#f6b66a', '#ffe2a6'], ground: '#c58a52', shape: '#9a5a38', sun: true }
};
export const kindOfTrip = (from, to) => (from !== 'solseco' && to !== 'solseco' ? 'ferry' : 'bus');
const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

function overlay() {
  const box = document.createElement('div');
  box.id = 'travel'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Reise');
  box.style.cssText = 'position:fixed;inset:0;z-index:2147483200;background:#0d0a1c;touch-action:manipulation';
  const canvas = document.createElement('canvas'); canvas.style.cssText = 'width:100%;height:100%;display:block';
  const skip = document.createElement('button'); skip.type = 'button'; skip.id = 'travelSkip'; skip.textContent = 'Überspringen';
  skip.style.cssText = 'position:absolute;right:calc(14px + env(safe-area-inset-right,0px));bottom:calc(14px + env(safe-area-inset-bottom,0px));padding:12px 18px;min-height:44px;border-radius:12px;border:1px solid rgba(255,255,255,.5);background:rgba(10,12,30,.6);color:#fff;font:600 15px system-ui,sans-serif;cursor:pointer';
  box.append(canvas, skip); document.body.appendChild(box);
  return { box, canvas, skip };
}

function drawScene(g, w, h, t, trip) {
  const to = LOOK[trip.to] || LOOK.neonbay, from = LOOK[trip.from] || LOOK.neonbay, bus = trip.kind === 'bus';
  const k = Math.min(1, t / 0.55);                                    // Anteil Himmel Start -> Ziel
  const mix = (a, b) => { const p = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), A = p(a), B = p(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',') + ')'; };
  const horizon = h * 0.58;
  const sky = g.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, mix(from.sky[0], to.sky[0])); sky.addColorStop(0.6, mix(from.sky[1], to.sky[1])); sky.addColorStop(1, mix(from.sky[2], to.sky[2]));
  g.fillStyle = sky; g.fillRect(0, 0, w, horizon + 1);
  if (to.sun && k > 0.2) { g.fillStyle = 'rgba(255,230,170,.9)'; g.beginPath(); g.arc(w * 0.78, horizon - h * 0.12 - t * 20, h * 0.07, 0, 7); g.fill(); }
  // Wolken
  g.fillStyle = 'rgba(255,255,255,.13)';
  for (let i = 0; i < 6; i++) { const x = ((i * 0.23 + 0.05 - t * 0.012 * (1 + i % 3)) % 1.2 + 1.2) % 1.2 - 0.1; g.beginPath(); g.ellipse(x * w, h * (0.1 + (i % 4) * 0.07), w * 0.09, h * 0.018, 0, 0, 7); g.fill(); }
  // Silhouette der Zielstadt: wächst und rückt heran
  const rng = createRng(trip.to.length * 977 + 11), grow = 0.55 + 0.45 * Math.min(1, t / 0.9), count = 26;
  g.fillStyle = to.shape;
  for (let i = 0; i < count; i++) {
    const bw = w / count * (0.8 + rng() * 0.7), x = i * (w / count), tall = trip.to === 'kronhafen' ? 0.07 + rng() * 0.2 : trip.to === 'solseco' ? 0.02 + rng() * 0.05 : 0.04 + rng() * 0.12;
    const bh = h * tall * grow; g.fillRect(x, horizon - bh, bw, bh + 1);
  }
  if (trip.to === 'solseco') { g.fillStyle = 'rgba(120,60,40,.55)'; g.beginPath(); g.moveTo(0, horizon); for (let i = 0; i <= 8; i++) g.lineTo(w * i / 8, horizon - h * (0.06 + 0.07 * Math.abs(Math.sin(i * 1.7))) ); g.lineTo(w, horizon); g.fill(); }
  // Boden oder Wasser
  g.fillStyle = bus ? mix(from.ground, to.ground) : '#1f5f86'; g.fillRect(0, horizon, w, h - horizon);
  if (!bus) {
    for (let r = 0; r < 14; r++) { const y = horizon + (r + 1) * (h - horizon) / 15, sp = (1 + r * 0.35) * 60; g.strokeStyle = 'rgba(255,255,255,' + (0.06 + r * 0.012) + ')'; g.lineWidth = 2 + r * 0.25; g.beginPath(); for (let x = -40; x < w + 40; x += 22) { const yy = y + Math.sin((x + t * sp * 8) / 38 + r) * (2 + r * 0.5); if (x < 0) g.moveTo(x, yy); else g.lineTo(x, yy); } g.stroke(); }
  } else {
    const road = h * 0.16, y0 = h * 0.74;
    g.fillStyle = '#3b3340'; g.fillRect(0, y0, w, road);
    g.fillStyle = '#f4e6c8'; for (let x = -((t * 560) % 90); x < w; x += 90) g.fillRect(x, y0 + road / 2 - 3, 46, 6);
    g.fillStyle = 'rgba(0,0,0,.18)'; for (let x = -((t * 120) % 140); x < w; x += 140) g.fillRect(x, horizon + 6, 60, 4);
  }
  // Fahrzeug: fährt von links ins Bild und schaukelt
  const slide = Math.min(1, t / 0.35), ease = 1 - Math.pow(1 - slide, 3), cx = w * (-0.25 + 0.75 * ease), bob = Math.sin(t * 9) * (bus ? 1.5 : h * 0.004);
  if (!bus) {
    const y = h * 0.63 + bob, L = Math.min(w * 0.42, 420), H = L * 0.16;
    g.fillStyle = '#e9e4ee'; g.beginPath(); g.moveTo(cx - L / 2, y - H * 0.6); g.lineTo(cx + L / 2 + L * 0.06, y - H * 0.6); g.lineTo(cx + L / 2 - L * 0.04, y + H * 0.5); g.lineTo(cx - L / 2 + L * 0.05, y + H * 0.5); g.closePath(); g.fill();
    g.fillStyle = '#d6455c'; g.fillRect(cx - L / 2 + L * 0.04, y + H * 0.28, L * 0.9, H * 0.14);
    g.fillStyle = '#f6f1f8'; g.fillRect(cx - L * 0.28, y - H * 1.5, L * 0.5, H * 0.9);
    g.fillStyle = '#2d4a6e'; for (let i = 0; i < 6; i++) g.fillRect(cx - L * 0.25 + i * L * 0.08, y - H * 1.3, L * 0.055, H * 0.38);
    g.fillStyle = '#f0a33c'; g.fillRect(cx + L * 0.12, y - H * 2.1, L * 0.07, H * 0.65);
    for (let i = 0; i < 5; i++) { const p = ((t * 0.9 + i * 0.2) % 1); g.fillStyle = 'rgba(235,235,245,' + (0.5 - p * 0.5) + ')'; g.beginPath(); g.arc(cx + L * 0.155 - p * L * 0.25, y - H * 2.2 - p * H * 2.2, H * (0.25 + p * 0.5), 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - L / 2, y + H * 0.55); g.lineTo(cx - L / 2 - L * 0.5 * Math.min(1, t * 1.2), y + H * 0.8); g.stroke();
    for (let i = 0; i < 3; i++) { const gx = ((t * 0.2 + i * 0.37) % 1.4 - 0.2) * w, gy = h * (0.2 + i * 0.05) + Math.sin(t * 4 + i) * 8; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(gx - 9, gy); g.quadraticCurveTo(gx - 4, gy - 6 - Math.sin(t * 9 + i) * 4, gx, gy); g.quadraticCurveTo(gx + 4, gy - 6 - Math.sin(t * 9 + i) * 4, gx + 9, gy); g.stroke(); }
  } else {
    const y = h * 0.74 + h * 0.1 + bob, L = Math.min(w * 0.4, 400), H = L * 0.2;
    g.fillStyle = '#f0a33c'; g.fillRect(cx - L / 2, y - H * 1.55, L, H * 1.55);
    g.fillStyle = '#c96a2a'; g.fillRect(cx - L / 2, y - H * 0.45, L, H * 0.14);
    g.fillStyle = '#2d4a6e'; for (let i = 0; i < 6; i++) g.fillRect(cx - L / 2 + L * 0.05 + i * L * 0.15, y - H * 1.35, L * 0.11, H * 0.55);
    g.fillStyle = '#1a1424'; for (const dx of [-0.3, 0.3]) { g.beginPath(); g.arc(cx + dx * L, y, H * 0.32, 0, 7); g.fill(); g.fillStyle = '#c8c0d0'; g.beginPath(); g.arc(cx + dx * L, y, H * 0.14, 0, 7); g.fill(); g.fillStyle = '#1a1424'; }
    for (let i = 0; i < 7; i++) { const p = ((t * 1.4 + i * 0.14) % 1); g.fillStyle = 'rgba(214,170,120,' + (0.4 - p * 0.4) + ')'; g.beginPath(); g.arc(cx - L / 2 - p * L * 0.6, y + H * 0.1 - p * H * 0.5, H * (0.3 + p * 0.7), 0, 7); g.fill(); }
  }
  // Titel
  const a = Math.max(0, Math.min(1, (t - 0.25) / 0.2)) * (1 - Math.max(0, (t - 0.9) / 0.1));
  g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 14;
  g.font = '700 ' + Math.round(Math.min(w * 0.07, 52)) + 'px system-ui,sans-serif'; g.fillText('Auf nach ' + NAMES[trip.to], w / 2, h * 0.2);
  g.font = '500 ' + Math.round(Math.min(w * 0.035, 20)) + 'px system-ui,sans-serif'; g.fillText((bus ? 'Mit dem Bus' : 'Mit der Fähre') + ' von ' + NAMES[trip.from], w / 2, h * 0.2 + Math.min(w * 0.06, 34)); g.restore();
  // Ein- und Ausblenden
  const fade = Math.max(1 - t / 0.08, (t - 0.92) / 0.08, 0); if (fade > 0) { g.fillStyle = 'rgba(13,10,28,' + Math.min(1, fade) + ')'; g.fillRect(0, 0, w, h); }
}

// Spielt die Sequenz und ruft done() genau einmal auf. Gibt eine Abbruchfunktion zurück.
export function playTravel(trip, done, ms = TRAVEL_MS) {
  let finished = false, raf = 0, timer = 0, ui = null, onKey = null, onSize = null;
  const end = () => { if (finished) return; finished = true; cancelAnimationFrame(raf); clearTimeout(timer); if (onKey) removeEventListener('keydown', onKey); if (onSize) removeEventListener('resize', onSize); try { if (ui) ui.box.remove(); } catch (e) { /* weg */ } try { sessionStorage.setItem(KEY, JSON.stringify({ to: trip.to, at: Date.now() })); } catch (e) { /* ohne Einblendung */ } done(); };
  try {
    const short = reduced();
    ui = overlay(); const g = ui.canvas.getContext('2d'); if (!g) return end();
    const size = () => { const r = Math.min(2, window.devicePixelRatio || 1); ui.canvas.width = Math.round(innerWidth * r); ui.canvas.height = Math.round(innerHeight * r); g.setTransform(r, 0, 0, r, 0, 0); };
    size(); onSize = size; addEventListener('resize', onSize);
    ui.skip.addEventListener('click', end); ui.box.addEventListener('pointerup', (e) => { if (e.target === ui.canvas) end(); });
    onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') end(); }; addEventListener('keydown', onKey);
    const total = short ? 900 : ms, t0 = performance.now();
    timer = setTimeout(end, total + 600);                              // Notausstieg, falls das Zeichnen hängt
    const frame = (now) => {
      if (finished) return;
      const t = Math.min(1, (now - t0) / total);
      if (short) { g.fillStyle = 'rgba(13,10,28,' + (t < 0.5 ? t * 2 : 2 - t * 2) + ')'; g.fillRect(0, 0, innerWidth, innerHeight); g.fillStyle = '#0d0a1c'; }
      else drawScene(g, innerWidth, innerHeight, t, trip);
      if (t >= 1) return end();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  } catch (e) { end(); }
  return end;
}

// In der Zielstadt: kurze Einblendung aus der Farbe der Reise
export function playArrival() {
  let info = null; try { info = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch (e) { return false; }
  if (!info || !LOOK[info.to] || Date.now() - info.at > 60000) return false;
  const box = document.createElement('div'); box.id = 'arrival';
  box.style.cssText = 'position:fixed;inset:0;z-index:2147483100;background:#0d0a1c;opacity:1;transition:opacity 1.1s ease;pointer-events:none';
  document.body.appendChild(box);
  requestAnimationFrame(() => requestAnimationFrame(() => { box.style.opacity = '0'; }));
  setTimeout(() => box.remove(), 1500);
  return true;
}
