// Passanten und ferne Figuren als Instanzen: je Körperteil und Kleidungsstück ein Zeichenaufruf für alle.
import * as THREE from '../../vendor/three.module.js';
import { createBuilder, col } from './geo.js';
import * as F from './figure.js';

const MAX = 96, SEG = 7;
const SKINS = ['#f0c4a4', '#d99a72', '#b9805a', '#8a5a40', '#e5b090', '#a8714f'];
const HAIRS = ['#1c1418', '#3a2230', '#7a5a3a', '#c9632f', '#d8cfc0', '#e8d27a'];
const JACKETS = ['#ff7a3d', '#1f9d96', '#6d4bb0', '#c63f55', '#3559b8', '#e0a52c', '#2f8056', '#ece6df', '#a82f66', '#303a5c', '#242129', '#b06a45'];
const INNERS = ['#f4ede4', '#232038', '#ffd34d', '#37e6e0', '#ff9ec2'];
const PANTS = ['#2b2d52', '#27405f', '#4a3f38', '#1c1a2a', '#6b6f80', '#8a6a52', '#b9a98c', '#394a3c'];
const SHOES = ['#f4ede4', '#211c2b', '#c63f55', '#3559b8', '#8a5a32', '#e0a52c'];
const pick = (list, n) => list[n % list.length];
// Aus einer Zahl (0..4095) ein stimmiges Aussehen ableiten; streut über unabhängige Mischwerte
export const randomLook = (n) => {
  const h = (k) => (Math.imul(n + 1 + k * 977, 2654435761) >>> 9) % 997;
  const cut = pick([0, 0, 1, 1, 2, 3, 4, 4, 5, 6], h(1));
  return {
    skin: pick(SKINS, h(2)), hair: pick(HAIRS, h(3)), cut, outfit: pick(F.OUTFITS, h(4)), jacket: pick(JACKETS, h(5)), inner: pick(INNERS, h(6)), pants: pick(PANTS, h(7)), shoes: pick(SHOES, h(8)),
    cap: pick(JACKETS, h(9)), skirt: (cut === 1 || cut === 4 || cut === 6) && h(10) % 3 === 0, backpack: h(11) % 5 === 0, glasses: h(12) % 7 === 0, beard: (cut === 0 || cut === 3) && h(13) % 4 === 0,
    size: 0.92 + (h(14) % 7) * 0.022, width: 0.92 + (h(15) % 5) * 0.04
  };
};

export function createCrowd(scene) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const white = [1, 1, 1], meshes = [];
  const mesh = (build, per = 1) => {
    const B = createBuilder(); build(B);
    const m = new THREE.InstancedMesh(B.build(), material, MAX * per);
    m.frustumCulled = false; m.count = 0; m.visible = false; m.setColorAt(0, new THREE.Color(1, 1, 1)); m.userData.n = 0; scene.add(m); meshes.push(m); return m;
  };
  const tops = {}, inners = {}, hairs = [];
  for (const o of F.OUTFITS) tops[o] = mesh((B) => { F.top(B, o, white, SEG); });
  for (const o of ['jacket', 'coat']) inners[o] = mesh((B) => F.inner(B, o, white, SEG));
  for (let c = 0; c < F.CUTS; c++) hairs.push(c === 3 ? null : mesh((B) => F.hair(B, c, white, SEG)));
  const head = mesh((B) => { F.head(B, white, SEG); F.neck(B, white, 6, -F.BODY.neckY); }), face = mesh((B) => F.face(B, 5));
  const pelvis = mesh((B) => F.hips(B, white, SEG, false)), skirt = mesh((B) => F.hips(B, white, SEG, true));
  const beard = mesh((B) => F.beard(B, white, 6)), glasses = mesh((B) => F.glasses(B)), pack = mesh((B) => F.backpack(B, white, 6));
  const thigh = mesh((B) => F.thigh(B, white, 6), 2), shin = mesh((B) => F.shin(B, white, 6), 2), shoe = mesh((B) => F.shoe(B, white, col('#ffffff', 0.45), 6), 2);
  const upper = mesh((B) => F.upperArm(B, white, 6), 2), fore = mesh((B) => F.foreArm(B, white, 6), 2), hand = mesh((B) => F.hand(B, white, 5), 2);
  const blob = new THREE.InstancedMesh(new THREE.CircleGeometry(0.4, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a0a20, transparent: true, opacity: 0.3, depthWrite: false }), MAX);
  blob.frustumCulled = false; blob.count = 0; blob.renderOrder = 1; scene.add(blob);

  const base = new THREE.Matrix4(), body = new THREE.Matrix4(), skull = new THREE.Matrix4(), joint = new THREE.Matrix4(), lower = new THREE.Matrix4(), local = new THREE.Matrix4();
  const q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  const colors = new Map(), color = (hex) => { let c = colors.get(hex); if (!c) colors.set(hex, c = new THREE.Color(hex)); return c; };
  const WHITE = new THREE.Color(1, 1, 1);
  let n = 0;
  const put = (m, matrix, c) => { const i = m.userData.n++; m.setMatrixAt(i, matrix); m.setColorAt(i, c); };
  // Matrix eines Gelenks: Elternmatrix, Versatz, Drehung um x und z
  const bend = (out, parent, x, y, rx, rz = 0) => out.multiplyMatrices(parent, local.compose(v.set(x, y, 0), q.setFromEuler(e.set(rx, 0, rz)), s.set(1, 1, 1)));
  const B = F.BODY;
  return {
    begin() { n = 0; for (const m of meshes) m.userData.n = 0; },
    // o: { x, z, y, h, walked, moving (0..1), look, wave, far }   far: ohne Gesicht, Hände und Kleinteile
    add(o) {
      if (n >= MAX) return;
      const L = o.look, k = L.size || 1, w = L.width || 1, phase = (o.walked || 0) * 3.4, move = o.moving || 0, swing = Math.sin(phase), lift = Math.cos(phase), air = o.y > 0.05;
      const outfit = L.outfit || 'jacket', cut = L.cut ?? L.style ?? 0, has = (x) => !!(L.extras && L.extras.includes(x)), bare = outfit === 'tee';
      base.compose(v.set(o.x, (o.y || 0) + Math.abs(lift) * 0.04 * move, o.z), q.setFromEuler(e.set(0, o.h || 0, 0)), s.set(k * w, k, k * w));
      body.multiplyMatrices(base, local.compose(v.set(0, B.hipY, 0), q.setFromEuler(e.set(0.03 * move, swing * 0.08 * move, 0)), s.set(1, 1, 1)));
      const jacket = color(L.jacket), skin = color(L.skin), hairC = color(L.hair), pants = color(L.pants), skirted = L.skirt || has('skirt');
      put(tops[outfit], body, jacket); if (inners[outfit]) put(inners[outfit], body, color(L.inner || '#e9e4ee'));
      put(skirted ? skirt : pelvis, body, pants);
      if (L.backpack || has('backpack')) put(pack, body, color(L.accent || L.inner || '#3a3470'));
      bend(skull, body, 0, B.neckY, 0);
      const hs = k < 0.8 ? F.HEAD * 1.16 : F.HEAD;
      skull.multiply(local.makeScale(hs, hs, hs));
      put(head, skull, skin); if (!o.far) put(face, skull, WHITE);
      if (hairs[cut]) put(hairs[cut], skull, cut === 2 ? color(L.cap || L.hair) : hairC);
      if (L.beard) put(beard, skull, typeof L.beard === 'string' ? color(L.beard) : hairC);
      if (!o.far && (L.glasses || has('glasses'))) put(glasses, skull, WHITE);
      for (let i = 0; i < 2; i++) {
        const side = i ? 1 : -1, wave = o.wave && i === 0;
        bend(joint, base, side * B.legX, B.hipY + B.legY, air ? -0.3 * side : -swing * -side * 0.6 * move);
        put(thigh, joint, skirted ? skin : pants);
        bend(lower, joint, 0, -B.thigh, air ? 0.8 : Math.max(0, lift * -side) * 0.9 * move + 0.03);
        put(shin, lower, skirted ? skin : pants); put(shoe, lower, color(L.shoes || '#f4ede4'));
        bend(joint, body, side * B.shoulderX, B.shoulderY, wave ? 0 : air ? -0.4 : -swing * side * 0.5 * move, wave ? -2.5 + Math.sin(o.wave * 9) * 0.35 : side * (air ? 0.9 : 0.1));
        put(upper, joint, jacket);
        bend(lower, joint, 0, -B.upperArm, wave ? -0.25 : -0.14 - 0.25 * move);
        put(fore, lower, bare ? skin : jacket); if (!o.far) put(hand, lower, skin);
      }
      blob.setMatrixAt(n, local.makeTranslation(o.x, 0.056, o.z));
      n++;
    },
    end() {
      for (const m of meshes) { const c = m.userData.n; m.count = c; m.visible = c > 0; if (c) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
      blob.count = n; blob.visible = n > 0; blob.instanceMatrix.needsUpdate = true;
    },
    count: () => n
  };
}
