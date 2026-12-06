// Möbel für die Wohnung: jedes Teil gibt es in 3 Stufen mit sichtbar besserer Ausführung.
// build(id, tier, data) -> { g, light?, tick?(t, on), screen? }. Ursprung = Mitte der Standfläche am Boden, Vorderseite zeigt nach +z.
import * as THREE from '../../vendor/three.module.js';
import { mat, canvasTex } from './room.js';

const lcg = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };
const shadowed = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const B = (w, h, d, c, x, y, z, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'string' ? mat(c, o) : c); m.position.set(x, y, z); return shadowed(m); };
const C = (rt, rb, h, c, x, y, z, o, seg = 14) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof c === 'string' ? mat(c, o) : c); m.position.set(x, y, z); return shadowed(m); };
const S = (r, c, x, y, z, sx = 1, sy = 1, sz = 1, o) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), mat(c, o)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); return shadowed(m); };
const G = (...kids) => { const g = new THREE.Group(); for (const k of kids) g.add(k); return g; };
const EM = (c) => ({ emissive: c });
const hash = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };

/* ---------- einzelne Möbel ---------- */
function bed(t) {
  const w = [1.0, 1.4, 1.5][t - 1], h = [0.28, 0.36, 0.44][t - 1], frame = ['#6b6478', '#8a5a36', '#2c2440'][t - 1], g = new THREE.Group();
  g.add(B(w, h, 2.1, frame, 0, h / 2, 0), B(w - 0.08, 0.16, 2.0, ['#d9d4e2', '#f0ece6', '#fffaf2'][t - 1], 0, h + 0.08, 0), B(w - 0.03, 0.1, 1.35, ['#6b86a8', '#2fa39a', '#ff7a3d'][t - 1], 0, h + 0.17, 0.33));
  const pw = t === 1 ? [0] : t === 2 ? [-0.3, 0.3] : [-0.4, 0, 0.4];
  for (const x of pw) g.add(B(t === 1 ? 0.5 : 0.42, 0.13, 0.3, '#ffffff', x, h + 0.22, -0.82));
  if (t === 1) for (const x of [-0.45, 0.45]) for (const z of [-1, 1]) g.add(C(0.03, 0.03, 0.2, '#3a3544', x, 0.0, z * 0.95));
  if (t >= 2) g.add(B(w, 0.75, 0.08, frame, 0, h + 0.37, -1.04));
  if (t === 3) { g.add(B(w + 0.1, 1.05, 0.12, '#3a2a58', 0, h + 0.5, -1.02)); for (const x of [-0.5, 0.5]) g.add(B(0.06, 0.6, 0.02, mat('#37e6e0', EM('#37e6e0')), x, h + 0.55, -0.94)); }
  return { g };
}
function sofa(t) {
  const w = [1.5, 1.9, 2.0][t - 1], c = ['#7d8aa0', '#4b6fb0', '#7a4a32'][t - 1], lighter = ['#95a3bb', '#6a8fd0', '#946048'][t - 1], g = new THREE.Group(), lift = t === 1 ? 0.18 : 0.06;
  g.add(B(w, 0.34, 0.85, c, 0, lift + 0.17, 0), B(w, 0.5, 0.2, c, 0, lift + 0.55, -0.33));
  for (const s of [-1, 1]) { g.add(B(0.18, 0.5, 0.85, c, s * (w / 2 - 0.09), lift + 0.4, 0)); g.add(B(w / 2 - 0.14, 0.13, 0.62, lighter, s * (w / 4 - 0.02), lift + 0.4, 0.08)); }
  const leg = t === 3 ? '#cfd3da' : '#4a3626';
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(C(0.025, 0.025, lift, leg, x * (w / 2 - 0.1), lift / 2, z * 0.35, t === 3 ? { shiny: 1 } : undefined));
  if (t >= 2) for (const [i, x] of (t === 2 ? [-0.55, 0.55] : [-0.7, -0.4, 0.7]).entries()) { const p = B(0.34, 0.34, 0.1, ['#ff7a3d', '#ffd34d', '#37e6e0'][(i + t) % 3], x, lift + 0.68, -0.14); p.rotation.z = 0.15 * (i % 2 ? 1 : -1); g.add(p); }
  if (t === 3) g.add(B(0.7, 0.05, 0.5, '#e8d9c0', 0.55, lift + 0.48, 0.22));
  return { g };
}
function tvScreen(w, h, y, z) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 72; const ctx = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); m.position.set(0, y, z);
  const draw = (t, on) => {
    if (!on) { ctx.fillStyle = '#0c0c14'; ctx.fillRect(0, 0, 128, 72); ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fillRect(0, 0, 128, 20); }
    else { const k = t * 0.6; const gr = ctx.createLinearGradient(0, 0, 128, 72); gr.addColorStop(0, `hsl(${(k * 40) % 360},70%,45%)`); gr.addColorStop(1, `hsl(${(k * 40 + 120) % 360},70%,35%)`); ctx.fillStyle = gr; ctx.fillRect(0, 0, 128, 72); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(64 + Math.sin(k * 2) * 40, 34 + Math.cos(k * 3) * 14, 9, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 56, 128, 16); ctx.fillStyle = '#fff'; ctx.fillRect(8, 62, 50 + Math.sin(k * 5) * 20, 3); }
    tex.needsUpdate = true;
  };
  draw(0, false); return { mesh: m, draw };
}
function tv(t) {
  const g = new THREE.Group(); let scr;
  if (t === 1) { g.add(B(1.0, 0.5, 0.45, '#6a4a30', 0, 0.25, 0), B(0.72, 0.56, 0.5, '#2a2a30', 0, 0.78, 0), B(0.5, 0.2, 0.3, '#2a2a30', 0, 1.14, -0.05)); scr = tvScreen(0.52, 0.4, 0.8, 0.253); }
  else if (t === 2) { g.add(B(1.3, 0.45, 0.4, '#3a2a22', 0, 0.225, 0), B(1.05, 0.62, 0.05, '#111115', 0, 1.0, 0), B(0.3, 0.05, 0.2, '#222', 0, 0.48, 0)); scr = tvScreen(0.98, 0.55, 1.0, 0.03); }
  else { g.add(B(1.4, 0.35, 0.4, '#14121a', 0, 0.175, 0), B(1.4, 0.8, 0.04, '#0d0c12', 0, 1.35, -0.12), B(1.0, 0.05, 0.08, mat('#37e6e0', EM('#37e6e0')), 0, 0.42, 0.1)); scr = tvScreen(1.32, 0.74, 1.35, -0.09); for (const x of [-0.7, 0.7]) g.add(B(0.08, 0.55, 0.1, '#1a1822', x, 0.62, 0)); }
  g.add(scr.mesh);
  return { g, screen: scr, tv: true, glow: t === 3 ? '#8fb0ff' : '#9a8cff' };
}
function kitchen(t) {
  const g = new THREE.Group(), cab = ['#d8d0c4', '#9ec5c0', '#2d2a38'][t - 1], top = ['#8a8a92', '#ece7e0', '#1b1a22'][t - 1], steel = '#c9ced8';
  const cw = t === 1 ? 1.3 : 1.9, cx = t === 1 ? -0.3 : 0;
  g.add(B(cw, 0.88, 0.62, cab, cx, 0.44, -0.04), B(cw + 0.02, 0.05, 0.66, top, cx, 0.905, -0.02, t === 3 ? { shiny: 1 } : undefined));
  const sinkX = -0.65; g.add(B(0.5, 0.02, 0.38, '#7d838f', sinkX, 0.935, 0.0, { shiny: 1 }), C(0.012, 0.012, 0.26, steel, sinkX, 1.06, -0.2, { shiny: 1 }));
  for (const px of (t === 1 ? [0.05] : [-0.25, 0.05])) g.add(C(0.1, 0.1, 0.012, '#15131a', px, 0.937, 0.0), C(0.06, 0.06, 0.014, '#555', px, 0.94, 0.0));
  for (let i = 0; i < (t === 1 ? 2 : 3); i++) g.add(B(0.25, 0.012, 0.02, steel, cx - 0.05 + i * 0.42, 0.7, 0.275, { shiny: 1 }));
  const fridgeX = t === 1 ? 0.7 : 0.72;
  if (t === 1) g.add(B(0.5, 0.82, 0.5, '#e8e6ee', fridgeX, 0.41, -0.05), B(0.02, 0.3, 0.02, steel, fridgeX - 0.18, 0.55, 0.22));
  else { const fw = t === 3 ? 0.78 : 0.62; g.add(B(fw, 1.85, 0.64, t === 3 ? steel : '#f2f0f6', t === 3 ? 0.55 : fridgeX + 0.1, 0.925, -0.04, t === 3 ? { shiny: 1 } : undefined), B(0.025, 0.55, 0.03, '#555', (t === 3 ? 0.55 : fridgeX + 0.1) - fw / 2 + 0.08, 1.35, 0.3), B(fw - 0.04, 0.012, 0.02, '#555', t === 3 ? 0.55 : fridgeX + 0.1, 1.05, 0.3)); }
  if (t >= 2) {
    g.add(B(1.1, 0.6, 0.34, cab, cx - 0.35, 1.75, -0.18), B(1.0, 0.012, 0.02, '#555', cx - 0.35, 1.5, 0.0));
    if (t === 3) { g.add(B(0.6, 0.12, 0.4, steel, -0.1, 1.58, -0.12, { shiny: 1 }), B(0.22, 0.6, 0.22, steel, -0.1, 2.0, -0.2, { shiny: 1 }), B(0.9, 0.02, 0.04, mat('#ffe6b0', EM('#ffe6b0')), cx - 0.35, 1.44, 0.0)); }
  }
  return { g, light: t === 3 ? { y: 1.4, color: '#ffe0b0', i: 0.5, d: 3 } : null };
}
function rug(t) {
  const w = [1.2, 2.2, 2.8][t - 1], d = [0.8, 1.5, 1.9][t - 1], g = new THREE.Group(), c = ['#a05a4a', '#3a8f93', '#7a3fa8'][t - 1];
  g.add(shadowed(B(w, 0.02, d, c, 0, 0.01, 0)));
  if (t >= 2) { g.add(B(w - 0.2, 0.024, d - 0.2, ['', '#e8d9c0', '#2a1b44'][t - 1], 0, 0.013, 0)); g.add(B(w - 0.5, 0.028, d - 0.5, c, 0, 0.016, 0)); }
  if (t === 3) for (let i = 0; i < 6; i++) g.add(B(0.16, 0.032, 0.16, i % 2 ? '#37e6e0' : '#ff6aa8', -0.9 + i * 0.36, 0.02, 0));
  return { g, flat: true };
}
function lamp(t) {
  const g = new THREE.Group(), warm = t === 3 ? '#7ef0ff' : '#ffd8a0';
  if (t === 1) { g.add(C(0.17, 0.19, 0.42, '#8a6a46', 0, 0.21, 0), C(0.03, 0.04, 0.2, '#e9e4ee', 0, 0.52, 0), C(0.1, 0.16, 0.2, mat('#fff0c8', EM('#ffcf80')), 0, 0.72, 0)); return { g, light: { y: 0.75, color: '#ffd8a0', i: 0.9, d: 3.4 } }; }
  if (t === 2) { g.add(C(0.18, 0.2, 0.04, '#2a2630', 0, 0.02, 0), C(0.015, 0.015, 1.5, '#2a2630', 0, 0.78, 0), C(0.15, 0.22, 0.3, mat('#fff0c8', EM('#ffcf80')), 0, 1.58, 0)); return { g, light: { y: 1.5, color: '#ffd8a0', i: 1.3, d: 4.6 } }; }
  g.add(B(0.4, 0.05, 0.3, '#1d1a24', 0, 0.025, 0), C(0.02, 0.02, 1.2, '#1d1a24', -0.12, 0.62, 0));
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.022, 8, 28, Math.PI), mat('#37e6e0', { basic: 1 })); arc.position.set(0.0, 1.22, 0); arc.rotation.z = 0; g.add(arc);
  g.add(B(0.05, 0.05, 0.05, '#1d1a24', 0.34, 1.22, 0), B(0.05, 0.05, 0.05, '#1d1a24', -0.34, 1.22, 0), C(0.02, 0.02, 0.08, '#1d1a24', -0.12, 1.24, 0));
  return { g, light: { y: 1.4, color: warm, i: 1.6, d: 5.4 } };
}
function plant(t) {
  const g = new THREE.Group(), pot = ['#d9806a', '#8f6a4a', '#2c2c3a'][t - 1], green = ['#4aa86a', '#3f9d6b', '#2f8f5a'][t - 1];
  const ph = [0.22, 0.32, 0.42][t - 1], pr = [0.14, 0.2, 0.26][t - 1];
  g.add(C(pr, pr * 0.75, ph, pot, 0, ph / 2, 0), C(pr - 0.02, pr - 0.02, 0.02, '#3a2a20', 0, ph, 0));
  if (t === 1) { g.add(C(0.07, 0.08, 0.34, green, 0, ph + 0.16, 0, undefined, 10), S(0.07, green, 0, ph + 0.34, 0)); for (const s of [-1, 1]) { g.add(C(0.035, 0.035, 0.12, green, s * 0.1, ph + 0.2, 0), C(0.035, 0.035, 0.12, green, s * 0.12, ph + 0.28, 0)); } g.add(S(0.025, '#ff6aa8', 0.02, ph + 0.4, 0.05)); }
  else {
    const n = t === 2 ? 7 : 11, H = t === 2 ? 0.9 : 1.35, r = lcg(t * 31);
    g.add(C(0.035, 0.045, H, '#7a5a3a', 0, ph + H / 2, 0, undefined, 8));
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + r() * 0.5, len = (t === 2 ? 0.55 : 0.8) + r() * 0.2; const leaf = B(len, 0.02, t === 2 ? 0.17 : 0.22, green, len / 2 * Math.cos(0) , 0, 0); const pivot = new THREE.Group(); leaf.position.set(len / 2, 0, 0); pivot.add(leaf); pivot.position.set(0, ph + H - 0.05 - (i % 3) * 0.1, 0); pivot.rotation.y = a; pivot.rotation.z = 0.5 + r() * 0.5; g.add(pivot); }
    if (t === 3) g.add(S(0.04, '#ffd34d', 0.1, ph + H - 0.1, 0.1));
  }
  return { g };
}
function desk(t) {
  const g = new THREE.Group(), wood = ['#b88a5a', '#8a5a36', '#2a2430'][t - 1], w = t === 1 ? 1.1 : 1.5;
  g.add(B(w, 0.05, 0.7, wood, 0, 0.75, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(B(0.05, 0.73, 0.05, t === 3 ? '#15131a' : '#3a2a1c', x * (w / 2 - 0.05), 0.365, z * 0.3));
  if (t >= 2) g.add(B(0.4, 0.5, 0.58, wood, w / 2 - 0.25, 0.47, 0), B(0.36, 0.14, 0.02, '#222', w / 2 - 0.25, 0.65, 0.3));
  const monitor = (x, ry) => { const m = new THREE.Group(); m.add(B(0.56, 0.34, 0.03, '#111114', 0, 0.22, 0), B(0.52, 0.3, 0.005, mat('#4fa8ff', EM('#2f78d8')), 0, 0.22, 0.02), B(0.04, 0.12, 0.04, '#222', 0, 0.06, -0.02), B(0.2, 0.012, 0.12, '#222', 0, 0.006, -0.02)); m.position.set(x, 0.775, -0.18); m.rotation.y = ry; return m; };
  if (t === 1) { g.add(B(0.34, 0.015, 0.24, '#b8bcc8', -0.1, 0.783, 0.05), (() => { const s = B(0.34, 0.22, 0.01, mat('#4fa8ff', EM('#2f78d8')), -0.1, 0.9, -0.07); s.rotation.x = -0.25; return s; })()); }
  else if (t === 2) { g.add(monitor(-0.15, 0), B(0.42, 0.012, 0.14, '#222', -0.15, 0.78, 0.15), B(0.2, 0.4, 0.38, '#2a2a30', -0.58, 0.97, -0.05), B(0.16, 0.2, 0.04, '#ffd34d', 0.35, 0.86, -0.1)); }
  else { g.add(monitor(-0.38, 0.28), monitor(0.12, -0.12), B(0.5, 0.012, 0.16, '#15131a', -0.1, 0.78, 0.17), B(1.4, 0.02, 0.03, mat('#ff4fd8', EM('#ff4fd8')), 0, 0.72, 0.32), C(0.03, 0.03, 0.3, '#15131a', 0.55, 0.9, -0.2)); const hd = C(0.1, 0.07, 0.07, mat('#ffe6b0', EM('#ffcf80')), 0.55, 1.07, -0.12); hd.rotation.x = 0.4; g.add(hd); }
  // Stuhl
  const chair = new THREE.Group(), cc = ['#7a6a5a', '#2a4a7a', '#c4244a'][t - 1];
  chair.add(B(0.46, 0.07, 0.46, cc, 0, 0.5, 0), B(0.44, t === 3 ? 0.7 : 0.45, 0.07, cc, 0, t === 3 ? 0.95 : 0.78, -0.22), C(0.025, 0.025, 0.45, '#222', 0, 0.26, 0), C(0.22, 0.22, 0.03, '#222', 0, 0.02, 0));
  chair.position.set(t === 1 ? -0.1 : -0.2, 0, 0.62); chair.rotation.y = Math.PI + (t === 3 ? 0.25 : 0.12); g.add(chair);
  return { g };
}
function shelf(t, data) {
  const g = new THREE.Group(), r = lcg(t * 97), book = () => ['#c0392b', '#2e86c1', '#d4ac0d', '#27ae60', '#8e44ad', '#e67e22', '#ecf0f1', '#16a085'][Math.floor(r() * 8)];
  const row = (y, x0, x1, z = 0) => { let x = x0; while (x < x1 - 0.05) { const bw = 0.03 + r() * 0.04, bh = 0.18 + r() * 0.12; if (x + bw > x1) break; g.add(B(bw, bh, 0.22, book(), x + bw / 2, y + bh / 2, z)); x += bw + 0.005; } };
  if (t === 1) { for (const y of [1.0, 1.5]) { g.add(B(1.2, 0.04, 0.3, '#8a5a36', 0, y, -0.05)); row(y + 0.02, -0.55, 0.1, -0.05); } g.add(S(0.07, '#d9806a', 0.4, 1.09, -0.05), C(0.05, 0.05, 0.1, '#ffd34d', 0.4, 1.57, -0.05)); }
  else {
    const hgt = t === 2 ? 1.85 : 2.0, wood = t === 2 ? '#8a5a36' : '#1f1b27';
    g.add(B(1.3, hgt, 0.04, wood, 0, hgt / 2, -0.17), B(0.04, hgt, 0.4, wood, -0.63, hgt / 2, 0), B(0.04, hgt, 0.4, wood, 0.63, hgt / 2, 0));
    const levels = t === 2 ? 5 : 5;
    for (let i = 0; i <= levels; i++) { const y = 0.04 + (i * (hgt - 0.08)) / levels; g.add(B(1.26, 0.035, 0.4, wood, 0, y, 0)); if (i < levels) { if (t === 2 || i < 2) row(y + 0.02, -0.58, 0.58); else { for (let k = 0; k < 4; k++) { const c = [['#ffd34d', 0.07], ['#37e6e0', 0.06], ['#ff6aa8', 0.05], ['#c0c8d8', 0.07]][k]; g.add(S(c[1], c[0], -0.45 + k * 0.3, y + 0.02 + c[1], 0, 1, 1, 1, EM(c[0]))); } } } }
    if (t === 3) { g.add(B(1.24, hgt - 0.1, 0.01, mat('#bfe8f4', { opacity: 0.16 }), 0, hgt / 2, 0.2), B(0.03, hgt - 0.2, 0.03, mat('#fff6d0', EM('#ffe6a0')), -0.58, hgt / 2, 0.14), B(0.03, hgt - 0.2, 0.03, mat('#fff6d0', EM('#ffe6a0')), 0.58, hgt / 2, 0.14)); }
  }
  return { g };
}
function wardrobe(t) {
  const g = new THREE.Group();
  if (t === 1) { g.add(B(1.0, 0.1, 0.05, '#6a4a30', 0, 1.7, -0.3)); for (const x of [-0.4, -0.13, 0.13, 0.4]) g.add(C(0.015, 0.015, 0.1, '#ccc', x, 1.68, -0.25)); const j = B(0.34, 0.7, 0.09, '#ff7a3d', -0.13, 1.28, -0.2); j.rotation.z = 0.05; g.add(j, B(0.3, 0.8, 0.09, '#33406e', 0.27, 1.22, -0.2), B(0.3, 0.1, 0.06, '#37e6e0', -0.13, 1.6, -0.2)); g.add(B(1.0, 0.12, 0.5, '#6a4a30', 0, 0.06, -0.05), B(0.28, 0.14, 0.2, '#f4ede4', -0.25, 0.19, 0.0), B(0.28, 0.14, 0.2, '#f4ede4', 0.0, 0.19, 0.0)); }
  else {
    const c = t === 2 ? '#9a6a46' : '#e8e4ee', h = t === 2 ? 1.9 : 2.1, w = t === 2 ? 1.1 : 1.2;
    g.add(B(w, h, 0.55, c, 0, h / 2, -0.07), B(0.01, h - 0.1, 0.02, '#222', 0, h / 2, 0.21));
    for (const s of [-1, 1]) g.add(B(0.03, 0.16, 0.03, t === 2 ? '#e8d9b0' : '#b0b6c4', s * 0.06, 1.0, 0.22, t === 3 ? { shiny: 1 } : undefined));
    if (t === 3) { g.add(B(0.46, h - 0.3, 0.01, mat('#cde7f0', { shiny: 1 }), -0.28, h / 2, 0.215), B(w, 0.04, 0.58, mat('#ffe6b0', EM('#ffe6b0')), 0, h + 0.01, -0.07)); }
  }
  return { g };
}
// Pinnwand: Postkarten aus dem Album
function cardTexture(ids, cols, rows) {
  return canvasTex(512, 384, (g, W, H) => {
    g.fillStyle = '#b8895a'; g.fillRect(0, 0, W, H); const r = lcg(5);
    for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.5 ? 'rgba(90,50,20,.18)' : 'rgba(255,220,170,.14)'; g.fillRect(r() * W, r() * H, 2, 2); }
    const cw = W / cols, ch = H / rows;
    for (let i = 0; i < cols * rows; i++) {
      const cx = (i % cols) * cw, cy = Math.floor(i / cols) * ch, id = ids[i];
      g.save(); g.translate(cx + cw / 2, cy + ch / 2); g.rotate(((hash('r' + i) % 100) / 100 - 0.5) * 0.14);
      const pw = cw - 14, ph = ch - 14;
      if (!id) { g.strokeStyle = 'rgba(255,255,255,.28)'; g.setLineDash([6, 5]); g.lineWidth = 2; g.strokeRect(-pw / 2, -ph / 2, pw, ph); }
      else {
        const h = hash(id), hue = id.startsWith('nb') ? 320 : id.startsWith('kh') ? 215 : 28;
        g.fillStyle = '#fffaf0'; g.fillRect(-pw / 2, -ph / 2, pw, ph);
        const gr = g.createLinearGradient(0, -ph / 2, 0, ph / 2); gr.addColorStop(0, `hsl(${hue + (h % 30)},60%,38%)`); gr.addColorStop(1, `hsl(${hue + 30},80%,68%)`);
        g.fillStyle = gr; g.fillRect(-pw / 2 + 5, -ph / 2 + 5, pw - 10, ph - 10);
        g.fillStyle = 'rgba(20,10,40,.7)'; for (let k = 0; k < 5; k++) { const bh = 8 + ((h >> (k * 3)) % 24); g.fillRect(-pw / 2 + 6 + k * (pw - 12) / 5, ph / 2 - 5 - bh, (pw - 12) / 5 - 2, bh); }
        g.fillStyle = 'rgba(255,240,200,.9)'; g.beginPath(); g.arc(-pw / 2 + 14 + (h % (Math.max(8, pw - 30))), -ph / 2 + 16, 5, 0, 7); g.fill();
      }
      g.fillStyle = id ? '#d63a3a' : 'rgba(255,255,255,.3)'; g.beginPath(); g.arc(0, -ph / 2 + 3, 4, 0, 7); g.fill();
      g.restore();
    }
  });
}
function board(t, data) {
  const cols = [3, 4, 6][t - 1], rows = [2, 3, 3][t - 1], w = [1.0, 1.4, 1.7][t - 1], h = [0.66, 0.96, 1.0][t - 1], g = new THREE.Group();
  const ids = (data.cards || []).slice(0, cols * rows), tex = cardTexture(ids, cols, rows);
  g.add(B(w + 0.1, h + 0.1, 0.04, t === 3 ? '#1d1a24' : '#6a4a30', 0, 1.45, 0.02), (() => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex })); p.position.set(0, 1.45, 0.045); return p; })());
  if (t === 3) g.add(B(w + 0.14, 0.03, 0.02, mat('#ffd34d', EM('#ffd34d')), 0, 1.45 + h / 2 + 0.07, 0.05));
  return { g, count: ids.length };
}
function trophyPlate(data) {
  return canvasTex(256, 64, (g, W, H) => {
    g.fillStyle = '#2a1d3f'; g.fillRect(0, 0, W, H); g.strokeStyle = '#ffd34d'; g.lineWidth = 3; g.strokeRect(3, 3, W - 6, H - 6);
    g.fillStyle = '#ffd34d'; g.font = 'bold 20px sans-serif'; g.textAlign = 'center'; g.fillText('Aufgaben ' + data.done + ' von ' + data.total, W / 2, 27);
    g.fillStyle = '#e8dcf7'; g.font = '16px sans-serif'; g.fillText('Medaillen ' + data.medals.length + ' · Pokale ' + data.cups.filter((c) => c.got).length + '/' + data.cups.length, W / 2, 50);
  });
}
function trophy(t, data) {
  const g = new THREE.Group(), w = [1.4, 2.0, 2.0][t - 1], h = [0.55, 1.1, 1.4][t - 1], shelves = [1, 2, 3][t - 1], cy = 1.35 + (h - 0.55) * 0.1;
  g.add(B(w, h, 0.04, t === 3 ? '#1f1830' : '#3a2a50', 0, cy, 0.02));
  const medalCol = { 1: '#ffd34d', 2: '#d6dbe6', 3: '#c9814a' }, sy = [];
  for (let i = 0; i < shelves; i++) { const y = cy - h / 2 + 0.14 + i * ((h - 0.2) / shelves); sy.push(y); g.add(B(w - 0.08, 0.035, 0.16, t === 3 ? '#8a7a5a' : '#8a5a36', 0, y, 0.1)); if (t === 3) g.add(B(w - 0.12, 0.012, 0.012, mat('#fff0c0', EM('#ffe6a0')), 0, y + 0.22, 0.17)); }
  const medals = data.medals.slice(0, [6, 14, 30][t - 1]), cups = data.cups.filter((c) => c.got).slice(0, 4);
  let k = 0;
  const perShelf = Math.floor((w - 0.3) / 0.19);
  const place = (mk) => { const s = Math.min(sy.length - 1, Math.floor(k / perShelf)), col = k % perShelf; k++; const o = mk(); o.position.set(-w / 2 + 0.22 + col * 0.19, sy[s] + 0.02, 0.1); return o; };
  for (const c of cups) { g.add(place(() => { const cg = new THREE.Group(); cg.add(C(0.06, 0.035, 0.1, '#ffd34d', 0, 0.09, 0, { shiny: 1 }), C(0.012, 0.012, 0.05, '#ffd34d', 0, 0.035, 0), C(0.045, 0.045, 0.02, '#8a6a20', 0, 0.01, 0)); cg.position.y += 0.03; return cg; })); }
  for (const m of medals) { g.add(place(() => { const cg = new THREE.Group(), d = C(0.07, 0.07, 0.012, medalCol[m.medal] || '#c9814a', 0, 0.085, 0.0, { shiny: 1 }, 20); d.rotation.x = Math.PI / 2; cg.add(d, B(0.03, 0.09, 0.006, ['#d63a3a', '#2e86c1', '#27ae60'][m.medal % 3], 0, 0.14, -0.005)); return cg; })); }
  for (const kp of data.keepsakes.slice(0, 4)) { g.add(place(() => { const cg = new THREE.Group(); cg.add(S(0.06, kp === 'Fietes Boje' ? '#e5483a' : '#ffd34d', 0, 0.07, 0, 1, 1, 1, kp === 'Sandglas' ? EM('#ffcf80') : undefined)); return cg; })); }
  if (t >= 2) { const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.225), new THREE.MeshBasicMaterial({ map: trophyPlate(data), toneMapped: false })); plate.position.set(0, cy + h / 2 + 0.17, 0.045); g.add(plate); }
  return { g };
}
function garage(t, data) {
  const w = [0.6, 0.9, 1.1][t - 1], h = [0.3, 0.5, 0.8][t - 1], g = new THREE.Group(), y = 1.55;
  g.add(B(w, h, 0.03, t === 3 ? '#1f1830' : '#6a4a30', 0, y, 0.015));
  const fleet = data.fleet.slice(0, [3, 5, 6][t - 1]);
  fleet.forEach((v, i) => { const x = -w / 2 + 0.14 + i * ((w - 0.2) / Math.max(1, [3, 5, 6][t - 1] - 1)), kg = new THREE.Group(); kg.add(C(0.012, 0.012, 0.03, '#999', 0, 0, 0.0), (() => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.007, 6, 12), mat('#c9ced8', { shiny: 1 })); r.position.y = -0.04; return r; })(), B(0.012, 0.09, 0.008, '#c9ced8', 0, -0.1, 0, { shiny: 1 }), B(0.06, 0.04, 0.012, v.color || '#37e6e0', 0, -0.17, 0)); kg.position.set(x, y + h / 2 - 0.1, 0.045); g.add(kg); });
  if (t >= 2) { const sign = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.7, 0.14), new THREE.MeshBasicMaterial({ map: canvasTex(256, 64, (c, W, H) => { c.fillStyle = '#ffd34d'; c.fillRect(0, 0, W, H); c.fillStyle = '#2a1d3f'; c.font = 'bold 40px sans-serif'; c.textAlign = 'center'; c.fillText('GARAGE', W / 2, 46); }), toneMapped: false })); sign.position.set(0, y + h / 2 + 0.12, 0.04); g.add(sign); }
  if (t === 3) { g.add(B(w - 0.2, 0.02, 0.01, mat('#37e6e0', EM('#37e6e0')), 0, y - h / 2 + 0.1, 0.035)); }
  return { g, count: fleet.length };
}

const BUILD = { bed, sofa, tv, kitchen, rug, lamp, plant, desk, shelf, wardrobe, board, trophy, garage };
export function buildFurniture(item, tier, data) {
  const r = BUILD[item](tier, data || {}); r.g.traverse((o) => { if (o.isMesh && o.material && o.material.transparent) o.castShadow = false; });
  return r;
}

// Tischchen mit Bauplan (Wohnungsmappe) nahe der Tür
export function buildPlanTable() {
  const g = new THREE.Group();
  g.add(C(0.3, 0.3, 0.04, '#8a5a36', 0, 0.62, 0, undefined, 20), C(0.04, 0.05, 0.6, '#3a2a1c', 0, 0.3, 0), C(0.2, 0.22, 0.03, '#3a2a1c', 0, 0.015, 0));
  const roll = C(0.04, 0.04, 0.4, '#e8e0cc', 0.05, 0.69, 0.02); roll.rotation.z = Math.PI / 2; roll.rotation.y = 0.5; g.add(roll, B(0.26, 0.012, 0.32, '#f4ede4', -0.06, 0.65, 0.0), B(0.18, 0.004, 0.02, '#37e6e0', -0.06, 0.658, 0.05), B(0.14, 0.004, 0.02, '#ff6aa8', -0.06, 0.658, -0.03));
  return g;
}
// Markierung für einen freien Platz
export function buildMarker(slot, pos) {
  const g = new THREE.Group(), m = mat('#ffd34d', { basic: 1, opacity: 0.55 });
  if (pos.wall) { const f = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(1.2, pos.size[0]), 0.7), m); f.position.set(0, 1.5, 0.05); g.add(f); }
  else { const w = Math.min(pos.size[0], 1.6) * 0.5, d = Math.min(pos.size[1], 1.6) * 0.5; const ring = new THREE.Mesh(new THREE.RingGeometry(Math.min(w, d) * 0.7, Math.min(w, d) * 0.7 + 0.07, 28), m); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring); const plus = new THREE.Group(); plus.add(B(0.26, 0.012, 0.05, '#ffd34d', 0, 0.04, 0, { basic: 1 }), B(0.05, 0.012, 0.26, '#ffd34d', 0, 0.04, 0, { basic: 1 })); g.add(plus); }
  return g;
}
