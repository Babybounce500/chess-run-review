// Passanten und Figuren als Instanzen: wenige Zeichenaufrufe für viele Leute.
import * as THREE from '../vendor/three.module.js';
import { createBuilder, col, mat } from './geo.js';

const MAX = 96;
const SKINS = ['#f0c4a4', '#d99a72', '#b9805a', '#8a5a40', '#e5b090', '#a8714f'];
const HAIRS = ['#1c1418', '#3a2230', '#7a5a3a', '#c9632f', '#d8cfc0', '#e8d27a'];
const JACKETS = ['#ff7a3d', '#2fd0c4', '#8a63c9', '#e8576a', '#4a7be0', '#f2c14e', '#59b87a', '#f4ede4', '#c43d7a', '#5b6c9e'];
const PANTS = ['#3a3470', '#2f3a55', '#4a3f38', '#232038', '#6b6f80', '#8a6a52'];
export const randomLook = (n) => ({ skin: SKINS[n % 6], hair: HAIRS[(n >> 3) % 6], style: (n >> 6) % 4, jacket: JACKETS[(n >> 8) % 10], pants: PANTS[(n >> 2) % 6], size: 0.92 + ((n >> 5) % 7) * 0.022 });

export function createCrowd(scene) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const white = [1, 1, 1];
  const geo = (build) => { const B = createBuilder(); build(B); return B.build(); };
  const capsule = (B, r, len, x, y, c, sx = 1, sz = 1) => B.add(new THREE.CapsuleGeometry(r, len, 2, 7), mat(x, y, 0, 0, 0, 0, sx, 1, sz), c);
  const mesh = (g, n) => { const m = new THREE.InstancedMesh(g, material, n); m.frustumCulled = false; m.count = 0; m.visible = false; m.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(m); return m; };
  const torso = mesh(geo((B) => { capsule(B, 0.2, 0.34, 0, 1.28, white, 1.12, 0.76); B.box(-0.07, 1.14, 0.13, 0.07, 1.5, 0.165, col('#ffffff', 0.55)); }), MAX);
  const head = mesh(geo((B) => { B.add(new THREE.SphereGeometry(0.165, 10, 8), mat(0, 1.76, 0, 0, 0, 0, 0.93, 1.05, 0.95), white); B.box(-0.085, 1.76, 0.145, -0.035, 1.795, 0.162, col('#3a2420')); B.box(0.035, 1.76, 0.145, 0.085, 1.795, 0.162, col('#3a2420')); B.box(-0.055, 1.52, -0.05, 0.055, 1.62, 0.055, white); }), MAX);
  const hair = mesh(geo((B) => B.add(new THREE.SphereGeometry(0.183, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52), mat(0, 1.79, -0.015, -0.32, 0, 0), white)), MAX);
  // Beine und Arme hängen am Drehpunkt (Ursprung), damit sie schwingen können
  const leg = mesh(geo((B) => { capsule(B, 0.09, 0.62, 0, -0.4, white); B.box(-0.085, -0.86, -0.08, 0.085, -0.76, 0.19, col('#ffffff', 0.4)); }), MAX * 2);
  const arm = mesh(geo((B) => { capsule(B, 0.066, 0.42, 0, -0.24, white); B.add(new THREE.SphereGeometry(0.062, 6, 5), mat(0, -0.55, 0), col('#ffffff', 0.85)); }), MAX * 2);
  const blob = new THREE.InstancedMesh(new THREE.CircleGeometry(0.42, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a0a20, transparent: true, opacity: 0.3, depthWrite: false }), MAX);
  blob.frustumCulled = false; blob.count = 0; blob.renderOrder = 1; scene.add(blob);

  const base = new THREE.Matrix4(), part = new THREE.Matrix4(), out = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  const colors = new Map(), color = (hex) => { let c = colors.get(hex); if (!c) colors.set(hex, c = new THREE.Color(hex)); return c; };
  let n = 0;
  const limb = (m, i, x, y, rx, rz, c) => { part.compose(v.set(x, y, 0), q.setFromEuler(e.set(rx, 0, rz)), s.set(1, 1, 1)); m.setMatrixAt(i, out.multiplyMatrices(base, part)); m.setColorAt(i, c); };
  return {
    begin() { n = 0; },
    // o: { x, z, y, h, walked, moving (0..1), look, wave }
    add(o) {
      if (n >= MAX) return;
      const L = o.look, k = L.size || 1, swing = Math.sin((o.walked || 0) * 3.4) * 0.65 * (o.moving || 0), bob = Math.abs(Math.cos((o.walked || 0) * 3.4)) * 0.04 * (o.moving || 0);
      base.compose(v.set(o.x, (o.y || 0) + bob, o.z), q.setFromEuler(e.set(0, o.h || 0, 0)), s.set(k, k, k));
      torso.setMatrixAt(n, base); torso.setColorAt(n, color(L.jacket));
      head.setMatrixAt(n, base); head.setColorAt(n, color(L.skin));
      const style = L.style || 0;
      part.compose(v.set(0, style === 1 ? -0.07 : style === 2 ? 0.05 : style === 3 ? -0.05 : 0, 0), q.identity(), s.set(1, style === 1 ? 1.2 : style === 2 ? 0.85 : style === 3 ? 0.001 : 1, 1));
      if (style === 1) part.makeScale(1.05, 1.22, 1.08).setPosition(0, -0.41, 0);
      else if (style === 2) part.makeScale(1.08, 0.8, 1.14).setPosition(0, 0.39, 0.01);
      else if (style === 3) part.makeScale(0.001, 0.001, 0.001).setPosition(0, 1.7, 0);
      else part.identity();
      hair.setMatrixAt(n, out.multiplyMatrices(base, part)); hair.setColorAt(n, color(L.hair));
      for (let i = 0; i < 2; i++) {
        const side = i ? 1 : -1;
        limb(leg, n * 2 + i, side * 0.12, 0.87, (o.y > 0.05 ? -0.6 * side * 0.5 : -swing * side), 0, color(L.pants));
        const wave = o.wave && i === 0;
        limb(arm, n * 2 + i, side * 0.29, 1.48, wave ? 0 : swing * side * 0.8, wave ? -2.5 + Math.sin(o.wave * 9) * 0.35 : side * (o.y > 0.05 ? 0.9 : 0.09), color(L.jacket));
      }
      part.makeTranslation(o.x, 0.056, o.z); blob.setMatrixAt(n, part);
      n++;
    },
    end() {
      for (const [m, f] of [[torso, 1], [head, 1], [hair, 1], [leg, 2], [arm, 2], [blob, 1]]) { m.count = n * f; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    },
    count: () => n
  };
}
