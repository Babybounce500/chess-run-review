// Eigene Modelle: Palme, Laterne, Poller und Bank (Figuren: figure.js, Fahrzeuge: vehiclemodels.js).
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
export function treeGeometry() {
  const B = createBuilder();
  B.add(new THREE.CylinderGeometry(0.18, 0.27, 2.8, 7), mat(0, 1.4, 0), col('#72503d'));
  B.add(new THREE.ConeGeometry(1.45, 2.6, 7), mat(0, 3.1, 0), col('#447a55'));
  B.add(new THREE.ConeGeometry(1.08, 2.1, 7), mat(0, 4.25, 0), col('#5d9360'));
  return B.build();
}
export function cactusGeometry() {
  const B = createBuilder(), green = col('#37805c'), light = col('#5b9a6e');
  B.add(new THREE.CylinderGeometry(0.38, 0.48, 3.8, 8), mat(0, 1.9, 0), green);
  B.add(new THREE.CylinderGeometry(0.18, 0.2, 1.3, 7), mat(-0.62, 1.6, 0, 0, 0, Math.PI / 2), light);
  B.add(new THREE.CylinderGeometry(0.18, 0.2, 1.1, 7), mat(-1.05, 2.25, 0), light);
  B.add(new THREE.CylinderGeometry(0.18, 0.2, 1.15, 7), mat(0.62, 2.0, 0, 0, 0, Math.PI / 2), green);
  B.add(new THREE.CylinderGeometry(0.18, 0.2, 0.95, 7), mat(1.0, 2.55, 0), green);
  return B.build();
}
export function waterTowerGeometry() {
  const B = createBuilder(), steel = col('#62585a'), tank = col('#c58f58'), rim = col('#e5bc7f');
  for (const x of [-1.25, 1.25]) for (const z of [-1.25, 1.25]) {
    B.add(new THREE.CylinderGeometry(0.1, 0.14, 4.4, 6), mat(x * 0.72, 2.2, z * 0.72, 0, 0, (x < 0 ? -1 : 1) * 0.06), steel);
    B.box(x * 0.55 - 0.06, 1.7, z * 0.55 - 0.06, x * 0.55 + 0.06, 1.82, z * 0.55 + 0.06, steel);
    B.box(x * 0.7 - 0.05, 3.7, z * 0.7 - 0.05, x * 0.7 + 0.05, 3.82, z * 0.7 + 0.05, steel);
  }
  B.add(new THREE.CylinderGeometry(1.65, 1.75, 2.2, 12), mat(0, 5.2, 0), tank);
  B.add(new THREE.CylinderGeometry(1.72, 1.72, 0.16, 12), mat(0, 4.16, 0), rim);
  B.add(new THREE.ConeGeometry(1.8, 0.65, 12), mat(0, 6.62, 0), steel);
  return B.build();
}
