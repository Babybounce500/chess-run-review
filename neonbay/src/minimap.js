// Minikarte: die Stadt wird einmal vorgezeichnet, danach nur gedreht und verschoben.
import { MAP } from './config.js';

const PX = 2, HALF = 330;
export function createMinimap(canvas, world) {
  const base = document.createElement('canvas'); base.width = base.height = HALF * 2 * PX;
  const g = base.getContext('2d');
  const rect = (r, color) => { g.fillStyle = color; g.fillRect((r.x0 + HALF) * PX, (r.z0 + HALF) * PX, (r.x1 - r.x0) * PX, (r.z1 - r.z0) * PX); };
  rect({ x0: -HALF, z0: -HALF, x1: HALF, z1: HALF }, '#3a2b52');
  const M = world.map || MAP;
  if (world.city && world.city !== 'neonbay') {
    rect({ x0: -M.half, z0: -M.half, x1: M.half, z1: M.half }, M.ground || '#a9a5a0');
    for (const w of world.water) rect(w, M.waterColor || '#526b79');
  } else {
    rect({ x0: -M.half, z0: -M.half, x1: M.half, z1: M.half }, '#8d7390');
    rect({ x0: -300, z0: M.beachZ, x1: M.harbourX, z1: M.seaZ }, '#e8c08c');
    rect({ x0: -HALF, z0: M.seaZ, x1: HALF, z1: HALF }, '#1f6f93');
    rect({ x0: M.harbourX, z0: M.harbourZ, x1: HALF, z1: HALF }, '#1f6f93');
    rect({ x0: M.pierX0, z0: M.harbourZ, x1: M.pierX1, z1: M.pierZ1 }, '#b98a66');
  }
  for (const s of world.roads.segs) rect(s.rect, '#f6e7d8');
  const R = world.roads;
  for (const n of R.nodes) rect({ x0: n.x - R.vw[n.i] / 2, x1: n.x + R.vw[n.i] / 2, z0: n.z - R.hw[n.j] / 2, z1: n.z + R.hw[n.j] / 2 }, '#f6e7d8');
  for (const b of world.blocks) if (b.type === 'plaza') rect(b.inner, '#5fbf8f'); else if (b.type === 'parking') rect(b.inner, '#b9a2c4');
  for (const b of world.buildings) rect(b, '#4d3a66');
  for (const c of world.containers) rect(c, c.color);

  const ctx = canvas.getContext('2d');
  return {
    base, half: HALF, px: PX,
    draw(me, car, yaw, onFoot, range, blips = [], route = null) {
      const css = canvas.clientWidth || 140, ratio = Math.min(2, window.devicePixelRatio || 1), size = Math.round(css * ratio);
      if (canvas.width !== size) canvas.width = canvas.height = size;
      const r = size / 2, s = r / range;                              // Bildpunkte je Meter
      ctx.save(); ctx.clearRect(0, 0, size, size);
      ctx.beginPath(); ctx.arc(r, r, r - 1, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#1f6f93'; ctx.fillRect(0, 0, size, size);
      ctx.translate(r, r); ctx.rotate(yaw + Math.PI); ctx.scale(s / PX, s / PX); ctx.translate(-(me.x + HALF) * PX, -(me.z + HALF) * PX);
      ctx.drawImage(base, 0, 0);
      ctx.restore();
      // Richtung im Bild für einen Kartenpunkt
      const to = (x, z) => { const dx = (x - me.x) * s, dz = (z - me.z) * s, a = yaw + Math.PI, c = Math.cos(a), n = Math.sin(a); return [dx * c - dz * n, dx * n + dz * c]; };
      ctx.save(); ctx.translate(r, r);
      // Navi: gelber Weg zum Ziel
      if (route && route.length > 1) {
        ctx.lineCap = ctx.lineJoin = 'round';
        for (const [w, color] of [[7.5, '#12082a'], [4.5, '#ffd34d']]) { ctx.beginPath(); route.forEach(([x, z], i) => { const p = to(x, z); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.lineWidth = w * ratio; ctx.strokeStyle = color; ctx.stroke(); }
      }
      // Ziele: Suchkreise, Punkte; wichtige bleiben am Rand sichtbar
      for (const b of blips) {
        let [x, y] = to(b.x, b.z); const l = Math.hypot(x, y), max = r - 9 * ratio;
        if (b.area) { ctx.beginPath(); ctx.arc(x, y, b.area * s, 0, 7); ctx.fillStyle = 'rgba(55,230,224,.22)'; ctx.fill(); ctx.lineWidth = 2 * ratio; ctx.strokeStyle = '#37e6e0'; ctx.stroke(); if (l - b.area * s < max) continue; }
        if (b.pin) {
          // Wegmarker: Tropfen im Ausschnitt, am Rand ein Pfeil nach außen
          const out = l > max, k = (b.active ? 7 : 5.5) * ratio;
          if (out) { x *= max / l; y *= max / l; }
          ctx.save(); ctx.translate(x, y);
          if (out) { ctx.rotate(Math.atan2(y, x) + Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, -k * 1.4); ctx.lineTo(k * 1.1, k * 0.8); ctx.lineTo(-k * 1.1, k * 0.8); ctx.closePath(); }
          else { ctx.beginPath(); ctx.arc(0, 0, k, 0, Math.PI * 2); }
          ctx.fillStyle = b.color; ctx.fill(); ctx.lineWidth = 2 * ratio; ctx.strokeStyle = '#fff'; ctx.stroke();
          if (!out && b.active) { ctx.beginPath(); ctx.arc(0, 0, k + 4 * ratio, 0, Math.PI * 2); ctx.lineWidth = 1.5 * ratio; ctx.strokeStyle = b.color; ctx.stroke(); }
          ctx.restore(); continue;
        }
        if (l > max) { if (!b.edge) continue; x *= max / l; y *= max / l; }
        const k = (b.big ? 5.5 : 4) * ratio * (b.dim ? 0.7 : 1);
        ctx.beginPath(); ctx.moveTo(x, y - k * 1.3); ctx.lineTo(x + k, y); ctx.lineTo(x, y + k * 1.3); ctx.lineTo(x - k, y); ctx.closePath();
        ctx.fillStyle = b.color; ctx.fill(); ctx.lineWidth = 1.5 * ratio; ctx.strokeStyle = '#12082a'; ctx.stroke();
      }
      if (onFoot) {
        let [x, y] = to(car.x, car.z); const l = Math.hypot(x, y), max = r - 9 * ratio; if (l > max) { x *= max / l; y *= max / l; }
        ctx.beginPath(); ctx.arc(x, y, 6 * ratio, 0, Math.PI * 2); ctx.fillStyle = '#ff2f7e'; ctx.fill(); ctx.lineWidth = 2 * ratio; ctx.strokeStyle = '#fff'; ctx.stroke();
      }
      const [nx, ny] = (() => { const a = yaw + Math.PI; return [Math.sin(a), -Math.cos(a)]; })();
      ctx.fillStyle = '#12082a'; ctx.beginPath(); ctx.arc(nx * (r - 10 * ratio), ny * (r - 10 * ratio), 8 * ratio, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold ' + 10 * ratio + 'px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('N', nx * (r - 10 * ratio), ny * (r - 10 * ratio) + 0.5);
      ctx.rotate(yaw - me.h); ctx.beginPath(); ctx.moveTo(0, -9 * ratio); ctx.lineTo(6.5 * ratio, 7 * ratio); ctx.lineTo(0, 3.5 * ratio); ctx.lineTo(-6.5 * ratio, 7 * ratio); ctx.closePath();
      ctx.fillStyle = onFoot ? '#37e6e0' : '#ff2f7e'; ctx.fill(); ctx.lineWidth = 2 * ratio; ctx.strokeStyle = '#12082a'; ctx.stroke();
      ctx.restore();
    }
  };
}
