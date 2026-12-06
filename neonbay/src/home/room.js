// Wohnungsraum: Boden, Wände, Fenster mit Stadtblick, Tür. Alles aus einfachen Formen und kleinen gezeichneten Texturen.
import * as THREE from '../../vendor/three.module.js';
import { layout, LEVELS } from './catalog.js';

export const WALL_H = 2.7;
const lcg = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
const cache = new Map();
export function mat(color, o = {}) {
  const key = color + '|' + (o.emissive || '') + '|' + (o.basic ? 'b' : 'l') + (o.opacity || '') + (o.shiny || '');
  let m = cache.get(key);
  if (!m) {
    if (o.basic) m = new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: o.opacity !== undefined, opacity: o.opacity ?? 1 });
    else if (o.shiny) m = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.4, emissive: o.emissive || '#000000', emissiveIntensity: o.emissive ? 0.9 : 0 });
    else m = new THREE.MeshLambertMaterial({ color, emissive: o.emissive || '#000000', transparent: o.opacity !== undefined, opacity: o.opacity ?? 1 });
    cache.set(key, m);
  }
  return m;
}
export const disposeMaterialCache = () => { for (const m of cache.values()) m.dispose(); cache.clear(); };

/* ---------- Texturen ---------- */
const FLOORS = [null, { base: '#c79a62', gap: '#8a6338', var: 0.07 }, { base: '#a8743f', gap: '#5e3e20', var: 0.09 }, { base: '#5d5560', gap: '#2d2833', var: 0.06 }];
export function floorTexture(level, w, d) {
  const F = FLOORS[level];
  return canvasTex(512, 512, (g, W, H) => {
    const r = lcg(level * 7919), rows = 8, ph = H / rows;
    g.fillStyle = F.base; g.fillRect(0, 0, W, H);
    for (let y = 0; y < rows; y++) {
      let x = -r() * 200; while (x < W) {
        const len = 160 + r() * 200, k = (r() - 0.5) * 2 * F.var * 255;
        const col = new THREE.Color(F.base); col.offsetHSL(0, 0, k / 255);
        g.fillStyle = '#' + col.getHexString(); g.fillRect(x, y * ph, len, ph);
        g.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 4; i++) g.fillRect(x + r() * len, y * ph + 3 + r() * (ph - 6), 20 + r() * 50, 1);
        g.fillStyle = F.gap; g.fillRect(x, y * ph, len, 2); g.fillRect(x + len - 1, y * ph, 2, ph);
        x += len;
      }
    }
  }, [Math.max(1, w / 2.6), Math.max(1, d / 2.6)]);
}
export function wallTexture(level, kind, w) {
  return canvasTex(256, 256, (g, W, H) => {
    const r = lcg(level * 101 + kind.length);
    if (kind === 'brick') {
      g.fillStyle = '#b98a78'; g.fillRect(0, 0, W, H);
      const bh = 21, bw = 56;
      for (let y = 0; y * bh < H; y++) for (let x = -1; x * bw < W + bw; x++) {
        const ox = (y % 2) * bw / 2, k = 0.82 + r() * 0.3;
        g.fillStyle = `rgb(${Math.round(150 * k)},${Math.round(78 * k)},${Math.round(62 * k)})`; g.fillRect(x * bw + ox + 2, y * bh + 2, bw - 4, bh - 4);
      }
    } else if (kind === 'stripe') {
      g.fillStyle = '#cbb9dc'; g.fillRect(0, 0, W, H);
      for (let x = 0; x < W; x += 32) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, 0, 16, H); }
      g.fillStyle = 'rgba(120,80,150,.10)'; for (let i = 0; i < 160; i++) g.fillRect(r() * W, r() * H, 2, 2);
    } else if (kind === 'concrete') {
      g.fillStyle = '#b3afba'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 700; i++) { const k = r(); g.fillStyle = k > 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(40,30,60,.07)'; g.fillRect(r() * W, r() * H, 3 + r() * 10, 2 + r() * 6); }
    } else {
      g.fillStyle = '#e6d3b6'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 500; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.12)' : 'rgba(120,80,40,.07)'; g.fillRect(r() * W, r() * H, 2 + r() * 8, 2 + r() * 3); }
    }
  }, [Math.max(1, w / 2.2), 1.2]);
}
// Stadtblick durchs Fenster: je Stadt eine eigene kleine Szene
export function skyTexture(city) {
  return canvasTex(512, 256, (g, W, H) => {
    const r = lcg(city.length * 77), grad = g.createLinearGradient(0, 0, 0, H);
    if (city === 'solseco') { grad.addColorStop(0, '#3b2a6b'); grad.addColorStop(0.5, '#ff8a4c'); grad.addColorStop(1, '#ffd37a'); }
    else if (city === 'kronhafen') { grad.addColorStop(0, '#12183a'); grad.addColorStop(0.65, '#35477a'); grad.addColorStop(1, '#8aa0c8'); }
    else { grad.addColorStop(0, '#2a1450'); grad.addColorStop(0.55, '#c0407e'); grad.addColorStop(1, '#ffb070'); }
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    if (city !== 'kronhafen') for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.5})`; g.fillRect(r() * W, r() * H * 0.35, 2, 2); }
    if (city === 'solseco') {
      g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(380, 170, 34, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#7a3a3a'; g.beginPath(); g.moveTo(0, H); g.lineTo(0, 180); g.lineTo(90, 150); g.lineTo(150, 175); g.lineTo(230, 140); g.lineTo(300, 190); g.lineTo(512, 160); g.lineTo(512, H); g.fill();
      g.fillStyle = '#c4694a'; for (let x = 20; x < W; x += 70) g.fillRect(x, 200 + r() * 10, 50, 56);
    } else {
      let x = 0; while (x < W) {
        const bw = 26 + r() * 40, bh = 70 + r() * (city === 'kronhafen' ? 130 : 100);
        g.fillStyle = city === 'kronhafen' ? '#1a2038' : '#1f1236'; g.fillRect(x, H - bh, bw, bh);
        for (let wy = H - bh + 8; wy < H - 6; wy += 11) for (let wx = x + 5; wx < x + bw - 6; wx += 9) if (r() > 0.45) { g.fillStyle = r() > 0.85 ? '#37e6e0' : '#ffd88a'; g.fillRect(wx, wy, 4, 6); }
        x += bw + 2;
      }
      if (city === 'neonbay') { g.fillStyle = '#ff4fa3'; g.fillRect(60, 60, 60, 6); g.fillStyle = '#37e6e0'; g.fillRect(330, 40, 4, 40); }
      if (city === 'kronhafen') { g.strokeStyle = '#0c0f22'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 200); g.quadraticCurveTo(256, 150, 512, 200); g.stroke(); }
    }
  });
}

/* ---------- Raum ---------- */
function box(w, h, d, material, x, y, z, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); m.position.set(x, y, z); m.receiveShadow = true; m.castShadow = shadow; return m;
}
export function buildRoom(level, city) {
  const L = layout(level), { w, d, xl, xr, z0, zf } = L, g = new THREE.Group(), T = 0.18;
  const lit = level === 3 ? 'brick' : level === 2 ? 'plaster' : 'stripe';
  const wallBack = new THREE.MeshLambertMaterial({ map: wallTexture(level, lit, w) });
  const wallSide = new THREE.MeshLambertMaterial({ map: wallTexture(level, level === 3 ? 'concrete' : lit, d) });
  const trim = mat(level === 3 ? '#2a2630' : level === 2 ? '#fff6e6' : '#f2eaf6'), cap = mat(level === 3 ? '#1d1a22' : '#4a3a5e');
  // Boden
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map: floorTexture(level, w, d) }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 0); floor.receiveShadow = true; g.add(floor);
  const slab = box(w + 1.2, 0.3, d + 1.2, mat('#251838'), 0, -0.16, 0.2, false); g.add(slab);
  // Wände
  const back = box(w + 2 * T, WALL_H, T, wallBack, 0, WALL_H / 2, z0 - T / 2, false), left = box(T, WALL_H, d, wallSide, xl - T / 2, WALL_H / 2, 0, false), right = box(T, WALL_H, d, wallSide, xr + T / 2, WALL_H / 2, 0, false);
  g.add(back, left, right);
  for (const [bx, by, bz, bw, bh, bd] of [[0, WALL_H + 0.03, z0 - T / 2, w + 2 * T, 0.07, T], [xl - T / 2, WALL_H + 0.03, 0, T, 0.07, d], [xr + T / 2, WALL_H + 0.03, 0, T, 0.07, d]]) g.add(box(bw, bh, bd, cap, bx, by, bz, false));
  // Fußleisten
  g.add(box(w, 0.1, 0.03, trim, 0, 0.05, z0 + 0.015, false), box(0.03, 0.1, d, trim, xl + 0.015, 0.05, 0, false), box(0.03, 0.1, d, trim, xr - 0.015, 0.05, 0, false));
  // Fenster (Stadtblick), über dem Schreibtischplatz
  const ww = level === 3 ? 3.2 : level === 2 ? 2.4 : 1.8, wy0 = level === 3 ? 0.55 : 0.95, wh = level === 3 ? 1.95 : 1.3, cx = L.winX, frameC = level === 3 ? '#16141a' : '#ffffff';
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshBasicMaterial({ map: skyTexture(city), toneMapped: false }));
  sky.position.set(cx, wy0 + wh / 2, z0 + 0.012); g.add(sky);
  const fm = mat(frameC), fb = 0.07;
  g.add(box(ww + 2 * fb, fb, 0.09, fm, cx, wy0 + wh + fb / 2, z0 + 0.045, false), box(ww + 2 * fb, fb, 0.09, fm, cx, wy0 - fb / 2, z0 + 0.045, false), box(fb, wh, 0.09, fm, cx - ww / 2 - fb / 2, wy0 + wh / 2, z0 + 0.045, false), box(fb, wh, 0.09, fm, cx + ww / 2 + fb / 2, wy0 + wh / 2, z0 + 0.045, false));
  g.add(box(0.04, wh, 0.06, fm, cx, wy0 + wh / 2, z0 + 0.04, false));
  const bars = level === 3 ? 3 : 1;
  for (let i = 1; i <= bars; i++) g.add(box(0.04, wh, 0.06, fm, cx - ww / 2 + (ww * i) / (bars + 1), wy0 + wh / 2, z0 + 0.04, false));
  g.add(box(ww, 0.04, 0.06, fm, cx, wy0 + wh * 0.5, z0 + 0.04, false), box(ww + 0.3, 0.05, 0.22, mat(level === 3 ? '#3a3640' : '#f4ede4'), cx, wy0 - 0.075, z0 + 0.11, false));
  if (level < 3) { const cur = mat(level === 2 ? '#c6567a' : '#7a63b8'); g.add(box(0.28, wh + 0.2, 0.06, cur, cx - ww / 2 - 0.16, wy0 + wh / 2 - 0.05, z0 + 0.07, false), box(0.28, wh + 0.2, 0.06, cur, cx + ww / 2 + 0.16, wy0 + wh / 2 - 0.05, z0 + 0.07, false)); }
  // Tür (zur Straße)
  const dx = L.door.x, door = new THREE.Group(); door.position.set(dx, 0, z0);
  door.add(box(1.16, 2.14, 0.08, mat('#f4ede4'), 0, 1.07, 0.04, false), box(0.96, 2.04, 0.1, mat(level === 3 ? '#2f4d6b' : '#b0592f'), 0, 1.02, 0.07, false), box(0.62, 0.7, 0.02, mat(level === 3 ? '#243a52' : '#9c4a24'), 0, 1.55, 0.125, false), box(0.62, 0.7, 0.02, mat(level === 3 ? '#243a52' : '#9c4a24'), 0, 0.62, 0.125, false));
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), mat('#ffd34d', { shiny: 1 })); knob.position.set(0.34, 1.0, 0.15); door.add(knob);
  const mat0 = box(1.0, 0.03, 0.7, mat('#3a2a4f'), 0, 0.015, 0.5, false); door.add(mat0);
  g.add(door);
  // Dachloft: Lichterkette an der Rückwand
  const bulbs = [];
  if (level === 3) for (let i = 0; i < 16; i++) { const t = i / 15, x = xl + 0.4 + t * (w - 0.8), y = 2.45 - Math.sin(t * Math.PI * 4) * 0.0 - Math.abs(Math.sin(t * Math.PI * 3)) * 0.18; const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), mat(i % 3 === 0 ? '#37e6e0' : i % 3 === 1 ? '#ffd88a' : '#ff6aa8', { basic: 1 })); b.position.set(x, y, z0 + 0.07); g.add(b); bulbs.push(b); }
  return { group: g, layout: L, floor, bulbs, info: LEVELS[level] };
}
