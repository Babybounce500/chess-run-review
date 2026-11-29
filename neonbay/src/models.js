// Eigene Modelle: Palme, Laterne, Poller, Bank und die Figur (Fahrzeuge: vehiclemodels.js).
import * as THREE from '../vendor/three.module.js';
import { createBuilder, col, mat } from './geo.js';

export function palmGeometry() {
  const B = createBuilder(), trunk = col('#9a6b4f'), ring = col('#7d5340');
  let x = 0;
  for (let k = 0; k < 6; k++) { const nx = Math.pow((k + 1) / 6, 2) * 0.7; B.add(new THREE.CylinderGeometry(0.17 - k * 0.012, 0.23 - k * 0.012, 1.12, 6, 1, true), mat((x + nx) / 2, 0.55 + k * 1.1, 0, 0, 0, -(nx - x) / 1.1), k % 2 ? ring : trunk); x = nx; }
  const top = [0.7, 6.65, 0];
  B.add(new THREE.IcosahedronGeometry(0.34, 0), mat(top[0], top[1], 0), col('#6d4a2f'));
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + (i % 2) * 0.2, len = 2.7 + (i % 3) * 0.35, lift = i % 2 ? 0.75 : 0.35, green = col(i % 2 ? '#2f9a6e' : '#47b377');
    const dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
    const pts = [[0, 0, 0.12], [0.38, lift, 0.5], [0.72, lift * 0.62, 0.4], [1, -0.55, 0.04]].map(([t, y, w]) => [[top[0] + dx * len * t + px * w, top[1] + y, dz * len * t + pz * w], [top[0] + dx * len * t - px * w, top[1] + y, dz * len * t - pz * w], [top[0] + dx * len * t, top[1] + y + 0.14, dz * len * t]]);
    for (let k = 0; k < 3; k++) { const p = pts[k], q = pts[k + 1]; for (const [l, r] of [[0, 2], [2, 1]]) { B.quad(p[l], p[r], q[r], q[l], [0, 1, 0], green); B.quad(q[l], q[r], p[r], p[l], [0, 1, 0], green); } }
  }
  return B.build();
}
export function lampGeometry() {
  const B = createBuilder(), c = col('#4b3d63');
  B.add(new THREE.CylinderGeometry(0.07, 0.12, 5.6, 6), mat(0, 2.8, 0), c);
  B.add(new THREE.CylinderGeometry(0.17, 0.2, 0.5, 6), mat(0, 0.25, 0), c);
  B.box(-0.05, 5.5, -0.05, 0.05, 5.62, 1.0, c);
  B.box(-0.22, 5.38, 0.75, 0.22, 5.52, 1.25, c);
  return B.build();
}
export function lampGlowGeometry() { const B = createBuilder(); B.box(-0.18, 5.3, 0.8, 0.18, 5.39, 1.2, col('#ffe6ad'), true); return B.build(); }
export function bollardGeometry() { const B = createBuilder(); B.add(new THREE.CylinderGeometry(0.2, 0.26, 0.8, 8), mat(0, 0.4, 0), col('#3d3552')); B.add(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 8), mat(0, 0.82, 0), col('#ffc65a')); return B.build(); }
export function benchGeometry() { const B = createBuilder(), w = col('#b5714e'), m = col('#4b3d63'); B.box(-1.1, 0.42, -0.35, 1.1, 0.52, 0.2, w); B.box(-1.1, 0.62, -0.42, 1.1, 0.98, -0.34, w); for (const x of [-0.95, 0.85]) B.box(x, 0, -0.38, x + 0.1, 0.62, 0.18, m); return B.build(); }
export function planterGeometry() { const B = createBuilder(); B.add(new THREE.CylinderGeometry(0.8, 0.65, 0.7, 10), mat(0, 0.35, 0), col('#d99a7a')); B.add(new THREE.IcosahedronGeometry(0.65, 0), mat(0, 0.9, 0), col('#3f9d6b')); return B.build(); }

/* ---------- Figur mit Gelenken ---------- */
export function person() {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const skin = col('#d99a72'), shirt = col('#2fd0c4'), pants = col('#3a3470'), shoe = col('#f4ede4'), hair = col('#3a2230'), jacket = col('#ff7a3d');
  const part = (build) => { const B = createBuilder(); build(B); return new THREE.Mesh(B.build(), material); };
  const capsule = (B, r, len, y, c, sx = 1, sz = 1) => B.add(new THREE.CapsuleGeometry(r, len, 3, 8), mat(0, y, 0, 0, 0, 0, sx, 1, sz), c);
  const root = new THREE.Group(), hips = new THREE.Group(); hips.position.y = 0.94; root.add(hips);
  hips.add(part((B) => capsule(B, 0.16, 0.08, 0, pants, 1.15, 0.85)));
  const torso = new THREE.Group(); hips.add(torso);
  torso.add(part((B) => { capsule(B, 0.2, 0.3, 0.34, jacket, 1.12, 0.78); B.box(-0.075, 0.18, 0.13, 0.075, 0.56, 0.168, shirt); B.box(-0.06, 0.6, -0.05, 0.06, 0.7, 0.06, skin); }));
  const head = part((B) => { B.add(new THREE.SphereGeometry(0.17, 12, 10), mat(0, 0.14, 0, 0, 0, 0, 0.92, 1.05, 0.95), skin); B.add(new THREE.SphereGeometry(0.185, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), mat(0, 0.17, -0.015, -0.3, 0, 0), hair); B.box(-0.085, 0.14, 0.15, -0.035, 0.175, 0.166, hair); B.box(0.035, 0.14, 0.15, 0.085, 0.175, 0.166, hair); });
  head.position.y = 0.68; torso.add(head);
  const limb = (parent, x, y, upper, lower) => {
    const a = new THREE.Group(); a.position.set(x, y, 0); parent.add(a); a.add(part(upper.draw));
    const b = new THREE.Group(); b.position.y = -upper.len; a.add(b); b.add(part(lower.draw));
    return { a, b };
  };
  const arm = (x) => limb(torso, x, 0.54, { len: 0.3, draw: (B) => capsule(B, 0.07, 0.22, -0.15, jacket) }, { draw: (B) => { capsule(B, 0.055, 0.2, -0.13, skin); B.add(new THREE.SphereGeometry(0.065, 8, 6), mat(0, -0.3, 0), skin); } });
  const leg = (x) => limb(hips, x, -0.04, { len: 0.43, draw: (B) => capsule(B, 0.095, 0.3, -0.21, pants) }, { draw: (B) => { capsule(B, 0.078, 0.3, -0.2, pants); B.box(-0.085, -0.47, -0.09, 0.085, -0.37, 0.2, shoe); } });
  const arms = [arm(-0.29), arm(0.29)], legs = [leg(-0.12), leg(0.12)];
  let phase = 0, last = 0, blend = 0;
  return {
    group: root,
    animate(p, walked, speed, dt) {
      const step = Math.max(0, walked - last); last = walked;
      const run = Math.max(0, Math.min(1, (speed - 3.6) / 2.8)), stride = 1.5 + run * 1.1;
      if (step < 3) phase += step / stride * Math.PI * 2;
      blend += (Math.min(1, speed / 2) - blend) * Math.min(1, dt * 12);
      const air = !p.grounded, s = Math.sin(phase), c = Math.cos(phase), amp = (0.55 + run * 0.35) * blend;
      legs.forEach((l, i) => { const k = i ? -1 : 1; l.a.rotation.x = air ? (i ? 0.25 : -0.75) : -s * k * amp; l.b.rotation.x = air ? (i ? 0.7 : 1.1) : Math.max(0, c * k) * (0.8 + run * 0.8) * blend + 0.03; });
      arms.forEach((a, i) => { const k = i ? -1 : 1; a.a.rotation.x = air ? -0.5 : s * k * amp * 0.85; a.a.rotation.z = (i ? 1 : -1) * (air ? 0.5 : 0.09); a.b.rotation.x = air ? -0.7 : -(0.25 + run * 0.9) * blend - 0.12; });
      torso.rotation.x = 0.04 + run * 0.2 * blend; torso.rotation.y = s * 0.09 * blend;
      hips.position.y = 0.94 + Math.abs(c) * 0.05 * blend * (1 + run) - 0.025 * blend;
    }
  };
}
