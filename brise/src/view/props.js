// Gegenstände und Requisiten. items.js-Symbole werden aus denselben 3D-Modellen gerendert.
import * as THREE from '../../vendor/three.module.js';
import { add, group, turned, ball, cyl, box, torus, tube, rod, mat, gold, iron, merge, shadow, hit, sign } from './geo.js';

const wood = (i = 0) => mat([0x7a4b2c, 0x6c4127, 0x83532f, 0x5a341c, 0x4a2c18][i]);
const glow = (c) => mat(c, { basic: true });
const keep = (o) => { o.userData.keep = true; return o; };

/* ---------- Gegenstände ---------- */
export function compassModel() {
  const g = group(null);
  add(g, cyl(0.085, 0.085, 0.032, 20), gold()); add(g, cyl(0.07, 0.07, 0.036, 20), mat(0xf4ead0)); add(g, torus(0.078, 0.011, 24).rotateX(Math.PI / 2), gold(), 0, 0.018);
  add(g, torus(0.022, 0.006, 12), gold(), 0, 0, -0.1).rotation.x = Math.PI / 2;
  const needle = keep(group(g, 0, 0.027));
  add(needle, new THREE.ConeGeometry(0.014, 0.062, 8).rotateX(Math.PI / 2), mat(0xc0263a), 0, 0, 0.031);
  add(needle, new THREE.ConeGeometry(0.014, 0.05, 8).rotateX(-Math.PI / 2), mat(0x2a2438), 0, 0, -0.025);
  add(needle, ball(0.01), gold());
  g.userData.needle = needle; return g;
}
export function pinModel() {
  const g = group(null), s = mat(0xdfe6ee, { metalness: 0.8, roughness: 0.28 });
  rod(g, [0, -0.17, 0], [0, 0.02, 0], 0.012, s); add(g, ball(0.04, 0.02, 0.012), s, 0, 0.025);
  for (const [x, b] of [[-0.03, -0.035], [0, 0.005], [0.03, 0.03]]) add(g, tube([[x, 0.03, 0], [x, 0.09, 0], [x + b, 0.15, 0.015]], 0.007, 8, 5), s);
  return g;
}
function ropeCoil(g, x, y, z, m = mat(0xcaa86a)) { for (let i = 0; i < 4; i++) add(g, torus(0.12 - i * 0.012, 0.017, 20).rotateX(Math.PI / 2), m, x + (i % 2) * 0.01, y + i * 0.028, z); }
function legModel() {
  const g = group(null), w = wood(2);
  add(g, turned([[0.001, 0], [0.035, 0.01], [0.04, 0.08], [0.028, 0.14], [0.05, 0.34], [0.08, 0.5], [0.085, 0.58], [0.001, 0.59]], 14), w);
  for (const y of [0.09, 0.47]) add(g, torus(y > 0.2 ? 0.078 : 0.042, 0.012, 18).rotateX(Math.PI / 2), iron(), 0, y);
  add(g, torus(0.07, 0.012, 14, Math.PI), mat(0x3a2414), 0, 0.6); add(g, cyl(0.038, 0.03, 0.04), mat(0x1d1410), 0, 0.01);
  return g;
}
function coconutModel() {
  const g = group(null);
  add(g, new THREE.SphereGeometry(0.15, 16, 12, 0, Math.PI * 2, 0.55, Math.PI - 0.55), mat(0x6b4022, { roughness: 1 }), 0, 0.15);
  add(g, torus(0.078, 0.016, 20).rotateX(Math.PI / 2), mat(0xf4ecd8), 0, 0.278);
  add(g, cyl(0.07, 0.07, 0.006, 20), mat(0xe8f0e0), 0, 0.255);
  for (const [a, y] of [[0.3, 0.14], [0.9, 0.12], [0.62, 0.08]]) add(g, ball(0.018, 0.018, 0.012, 8), mat(0x2a180c), Math.sin(a) * 0.14, y, Math.cos(a) * 0.14);
  return g;
}
function keyModel(rusty) {
  const g = group(null), m = rusty ? mat(0x8a4a24, { roughness: 1 }) : mat(0xe8c25a, { metalness: 0.8, roughness: 0.25 });
  add(g, torus(0.08, 0.025, 20), m, -0.16, 0, 0); rod(g, [-0.09, 0, 0], [0.22, 0, 0], 0.025, m);
  add(g, box(0.035, 0.09, 0.03), m, 0.2, -0.05); add(g, box(0.035, 0.065, 0.03), m, 0.14, -0.04);
  if (rusty) for (const [x, y] of [[-0.2, 0.06], [-0.03, 0.01], [0.1, -0.02], [-0.12, -0.07]]) add(g, ball(0.028, 0.022, 0.03, 6), mat(0x5a6a30), x, y, 0.01);
  g.rotation.z = 0.5; return g;
}
function paperModel(written) {
  const g = group(null), geo = new THREE.PlaneGeometry(0.34, 0.42, 6, 6), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 22) * 0.012 + Math.cos(p.getY(i) * 17) * 0.01);
  geo.computeVertexNormals(); add(g, geo, mat(written ? 0xf0dcae : 0xf2ead2, { side: THREE.DoubleSide }));
  if (written) for (let i = 0; i < 6; i++) add(g, box(0.24 - (i % 3) * 0.04, 0.018, 0.004), mat(0x7a4416), -(i % 3) * 0.02, 0.14 - i * 0.055, 0.025);
  g.rotation.set(-0.15, 0.2, 0.12); return g;
}
export const itemModels = {
  kompass: () => { const g = compassModel(); g.rotation.set(1.0, 0, 0); g.userData.needle.rotation.y = 0.7; return g; },
  leine: () => { const g = group(null); ropeCoil(g, 0, 0, 0); add(g, tube([[0.1, 0.09, 0], [0.2, 0.05, 0.05], [0.19, -0.05, 0.12]], 0.017), mat(0xcaa86a)); g.rotation.x = 0.5; return g; },
  holzbein: () => { const g = group(null); const l = legModel(); l.position.y = -0.3; g.add(l); g.rotation.z = -0.65; return g; },
  kokosnuss: coconutModel,
  gabel: () => { const g = group(null), p = pinModel(); p.rotation.z = -0.6; g.add(p); return g; },
  angel: () => { const g = group(null); add(g, tube([[-0.28, 0.22, 0], [-0.05, 0.28, 0], [0.12, 0.12, 0], [0.08, -0.08, 0]], 0.016), mat(0xcaa86a)); const p = pinModel(); p.position.set(0.08, -0.16, 0); p.rotation.z = Math.PI - 0.2; p.scale.setScalar(1.15); g.add(p); ropeCoil(g, -0.24, 0.12, 0); return g; },
  rostschluessel: () => keyModel(true),
  blankschluessel: () => keyModel(false),
  zitronensaft: () => {
    const g = group(null);
    add(g, turned([[0.001, 0], [0.11, 0.01], [0.12, 0.05], [0.12, 0.24], [0.05, 0.32], [0.045, 0.4], [0.001, 0.41]], 18), mat(0xf2d230, { roughness: 0.25 }));
    add(g, cyl(0.05, 0.05, 0.06), mat(0x7a4a24), 0, 0.42); add(g, cyl(0.123, 0.123, 0.11, 18), mat(0xf7f0dc), 0, 0.14);
    for (const s of [-1, 1]) { add(g, ball(0.012), mat(0x241a20), s * 0.04, 0.16, 0.12); add(g, box(0.045, 0.01, 0.008), mat(0x241a20), s * 0.04, 0.188, 0.123).rotation.z = s * 0.45; }
    add(g, box(0.05, 0.009, 0.008), mat(0x241a20), 0.005, 0.11, 0.123).rotation.z = 0.2;
    return g;
  },
  notiz: () => paperModel(false),
  notiz_lesbar: () => paperModel(true)
};

/* ---------- Bausteine für Requisiten ---------- */
function barrel(g, x = 0, y = 0, z = 0, s = 1) {
  const b = group(g, x, y, z); b.scale.setScalar(s);
  add(b, turned([[0.001, 0], [0.31, 0], [0.39, 0.24], [0.4, 0.45], [0.39, 0.66], [0.31, 0.9], [0.001, 0.9]], 16), wood(0));
  for (const [h, r] of [[0.14, 0.368], [0.76, 0.368]]) add(b, torus(r, 0.022, 20).rotateX(Math.PI / 2), iron(), 0, h);
  add(b, cyl(0.27, 0.27, 0.02, 16), wood(3), 0, 0.905); return b;
}
function crate(g, x = 0, y = 0, z = 0, s = 1, ry = 0) {
  const c = group(g, x, y, z); c.scale.setScalar(s); c.rotation.y = ry;
  add(c, box(0.7, 0.62, 0.7), wood(2), 0, 0.31);
  for (const h of [0.05, 0.57]) add(c, box(0.74, 0.08, 0.74), wood(3), 0, h);
  rod(c, [-0.3, 0.1, 0.36], [0.3, 0.52, 0.36], 0.025, wood(3)); return c;
}
// Satteldach als Prisma
function roof(g, w, h, d, m, x, y, z) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(0, h); s.lineTo(w / 2, 0); s.closePath();
  add(g, new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), m, x, y, z);
  for (const side of [-1, 1]) rod(g, [x + side * w / 2, y + 0.02, z + d / 2 + 0.02], [x, y + h + 0.02, z + d / 2 + 0.02], 0.055, wood(4));
}
function windowLit(g, x, y, z, w = 0.46, h = 0.56) {
  add(g, box(w, h, 0.04), glow(0xffc864), x, y, z);
  for (const [dx, dy, bw, bh] of [[0, h / 2, w + 0.1, 0.07], [0, -h / 2, w + 0.14, 0.09], [-w / 2, 0, 0.07, h], [w / 2, 0, 0.07, h], [0, 0, 0.04, h], [0, 0, w, 0.04]]) add(g, box(bw, bh, 0.07), wood(4), x + dx, y + dy, z + 0.02);
}
function lanternHead(g, x, y, z) {
  add(g, cyl(0.11, 0.085, 0.22, 8), glow(0xffd27a), x, y, z);
  add(g, new THREE.ConeGeometry(0.17, 0.14, 8), iron(), x, y + 0.18, z); add(g, cyl(0.1, 0.1, 0.035, 8), iron(), x, y - 0.13, z);
  for (let i = 0; i < 4; i++) rod(g, [x + Math.cos(i * 1.571 + 0.8) * 0.105, y - 0.12, z + Math.sin(i * 1.571 + 0.8) * 0.105], [x + Math.cos(i * 1.571 + 0.8) * 0.125, y + 0.12, z + Math.sin(i * 1.571 + 0.8) * 0.125], 0.008, iron(), 5);
}
function picture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = Math.round(w * 200); c.height = Math.round(h * 200); draw(c.getContext('2d'), c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t })); m.userData.keep = true; return m;
}
function waves(y, w, d, x, z, color = 0x1a4a6a) {
  const geo = new THREE.PlaneGeometry(w, d, 56, 30).rotateX(-Math.PI / 2), base = geo.attributes.position.array.slice();
  const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.28 })); o.position.set(x, y, z); o.userData.keep = true;
  return { mesh: o, update(t) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const vx = base[i * 3], vz = base[i * 3 + 2] + z; const far = Math.min(1, Math.max(0.15, (-vz - 3) / 14)); p.setY(i, Math.sin(vx * 0.55 + t * 1.2) * 0.16 * far + Math.cos(vz * 0.75 + t) * 0.13 * far + Math.sin((vx + vz) * 1.9 + t * 2.1) * 0.025); } p.needsUpdate = true; geo.computeVertexNormals(); } };
}

/* ---------- Requisiten: name -> (optionen) -> { root, update?, talk?, gesture?, merge? } ---------- */
export const props = {
  /* ----- Hafen ----- */
  kai() {
    const g = group(null), stones = [0x8a6e66, 0x977a6c, 0x7d6460, 0xa2846e];
    // Pflasterplatten mit Fugen; Aussparung für das Becken vorn
        let n = 0;
    for (let row = 0, z = -3.0; z < 17; row++, z += 0.62) {
      for (let x = -15 + (row % 2) * 0.42; x < 15; x += 0.86) {
        const x0 = x - 0.41, x1 = x + 0.41;
        const cut = z > 1.65 && z < 2.9 && x1 > 0.15 && x0 < 3.1; // genau zwei Plattenreihen
        const parts = cut ? [[x0, Math.min(x1, 0.15)], [Math.max(x0, 3.1), x1]] : [[x0, x1]];
        for (const [a, b] of parts) if (b - a > 0.08) add(g, box(b - a, 0.16, 0.58), mat(stones[(n++ * 7 + row) % 4], { roughness: 0.95 }), (a + b) / 2, -0.08 - ((n * 13) % 5) * 0.003, z);
      }
    }
    for (const [x, w] of [[-7.4, 15.1], [9.05, 11.9]]) add(g, box(w, 0.5, 19.8), mat(0x4c3a40), x, -0.44, 6.7);
    add(g, box(3.0, 0.5, 4.84), mat(0x4c3a40), 1.62, -0.44, -0.78); add(g, box(3.0, 0.5, 13.7), mat(0x4c3a40), 1.62, -0.44, 9.74);
    // Kaimauer hinten und Beckenrand
    for (let x = -14.7; x < 15; x += 1.1) add(g, box(1.05, 0.26, 0.4), mat(0x6a5258), x, -0.03, -3.28);
    for (const [a, b, c, d] of [[0.15, 1.65, 3.1, 1.65], [0.15, 2.9, 3.1, 2.9], [0.15, 1.65, 0.15, 2.9], [3.1, 1.65, 3.1, 2.9]]) rod(g, [a, 0.0, b], [c, 0.0, d], 0.07, wood(3));
    return { root: g, merge: true };
  },
  meer(o) {
    const g = group(null), far = waves(o.y, 220, 110, 0, -52); g.add(far.mesh);
    const near = add(g, new THREE.PlaneGeometry(3.0, 1.34).rotateX(-Math.PI / 2), mat(0x1d5878, { roughness: 0.25, metalness: 0.3 }), 1.62, -0.2, 2.27); keep(near);
    return { root: g, update: far.update };
  },
  sonne(o) {
    const g = group(null, ...o.at);
    add(g, new THREE.CircleGeometry(4.4, 40), mat(0xffc27a, { basic: true, fog: false }));
    add(g, new THREE.CircleGeometry(6.6, 40), mat(0xff9a6a, { basic: true, fog: false, transparent: true, opacity: 0.28 }), 0, 0, -0.1);
    return { root: g };
  },
  felsen(o) {
    const g = group(null, ...o.at); g.scale.setScalar(o.s);
    for (const [x, y, z, rx, ry] of [[0, 0, 0, 1.6, 1.0], [1.1, -0.1, 0.4, 1.0, 0.65], [-1.2, -0.2, 0.2, 1.1, 0.55]]) add(g, new THREE.DodecahedronGeometry(1, 0).scale(rx, ry, rx * 0.8), mat(0x4a2f52), x, y, z);
    add(g, new THREE.ConeGeometry(0.8, 1.1, 6), mat(0x2f3a3a), 0.2, 1.2, 0);
    return { root: g, merge: true };
  },
  schiff(o) {
    const g = group(null, ...o.at); g.rotation.y = o.ry; const b = group(g);
    add(b, turned([[0.001, 0], [0.7, 0.15], [1.05, 0.75], [1.1, 0.95], [0.001, 0.96]], 14).scale(2.3, 1, 0.75), wood(3));
    add(b, cyl(0.07, 0.09, 3.6), wood(4), 0.1, 2.5);
    for (const [y, w] of [[3.4, 1.7], [2.15, 2.1]]) { const s = new THREE.PlaneGeometry(w, 0.95, 8, 2), p = s.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (1 - (p.getX(i) / (w / 2)) ** 2) * 0.3); s.computeVertexNormals(); add(b, s, mat(0xe9d4bc, { side: THREE.DoubleSide }), 0.1, y, 0.06); rod(b, [0.1 - w / 2, y + 0.5, 0], [0.1 + w / 2, y + 0.5, 0], 0.035, wood(4)); }
    add(b, box(0.5, 0.26, 0.02), mat(0xb3342c), 0.38, 4.35);
    merge(b);
    return { root: g, update(t) { b.rotation.z = Math.sin(t * 0.8) * 0.03; b.position.y = Math.sin(t * 1.1) * 0.06; } };
  },
  boot(o) {
    const g = group(null, ...o.at); g.rotation.y = o.ry; const b = group(g);
    add(b, new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1.15, 0.45, 0.55), mat(0x8a3a2c, { side: THREE.DoubleSide }), 0, 0.32);
    add(b, torus(1, 0.05, 28).rotateX(Math.PI / 2).scale(1.15, 1, 0.55), mat(0xe9d4a8), 0, 0.33);
    add(b, box(0.18, 0.05, 1.0), wood(2), 0.1, 0.24); rod(b, [-0.5, 0.35, -0.7], [0.6, 0.4, 0.5], 0.028, wood(0));
    merge(b);
    return { root: g, update(t) { b.rotation.z = Math.sin(t * 1.3) * 0.05; b.position.y = Math.sin(t * 1.6) * 0.035; } };
  },
  laternenpfahl(o) {
    const g = group(null, ...o.at);
    add(g, cyl(0.05, 0.085, 2.3, 8), wood(4), 0, 1.15); add(g, tube([[0, 2.25, 0], [0.1, 2.62, 0], [0.34, 2.55, 0]], 0.028), iron()); lanternHead(g, 0.34, 2.32, 0); shadow(g, 0.3);
    return { root: g, merge: true };
  },
  fass(o) { const g = group(null, ...o.at); barrel(g, 0, 0, 0, o.s || 1); shadow(g, 0.55 * (o.s || 1)); return { root: g, merge: true }; },
  kiste(o) { const g = group(null, ...o.at); crate(g, 0, 0, 0, o.s || 1, 0.3); shadow(g, 0.6 * (o.s || 1)); return { root: g, merge: true }; },
  kisten(o) { const g = group(null, ...o.at); crate(g, 0, 0, 0, 1, 0.2); crate(g, 0.1, 0.63, 0, 0.7, -0.4); crate(g, 0.75, 0, -0.35, 0.8, 0.7); shadow(g, 1.1, 0.7); return { root: g, merge: true }; },
  poller(o) { const g = group(null, ...o.at); add(g, turned([[0.001, 0], [0.13, 0], [0.1, 0.1], [0.09, 0.4], [0.14, 0.45], [0.11, 0.52], [0.001, 0.54]], 12), iron()); ropeCoil(g, 0, 0.14, 0); shadow(g, 0.25); return { root: g, merge: true }; },
  wimpel(o) {
    const g = group(null), a = new THREE.Vector3(...o.from), b = new THREE.Vector3(...o.to), mid = a.clone().add(b).multiplyScalar(0.5); mid.y -= 0.45;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b); add(g, new THREE.TubeGeometry(curve, 24, 0.012, 5), wood(4));
    const flags = [], colors = [0xc0392b, 0xe6b84a, 0x2f8a78, 0xe9dcc0];
    for (let i = 1; i < 16; i++) { const p = curve.getPoint(i / 16), tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.11, 0, 0, 0.11, 0, 0, 0, -0.27, 0], 3)); tri.computeVertexNormals(); const f = keep(add(g, tri, mat(colors[i % 4], { side: THREE.DoubleSide }), p.x, p.y, p.z)); flags.push(f); }
    return { root: g, update(t) { flags.forEach((f, i) => { f.rotation.x = Math.sin(t * 2.4 + i * 0.7) * 0.35 + 0.15; }); } };
  },
  tavernenhaus() {
    const g = group(null), h = group(g); h.rotation.z = 0.035;
    add(h, box(2.5, 2.55, 1.1), mat(0xc79a72, { roughness: 0.95 }), 0, 1.25, -0.35);
    for (const x of [-1.22, -0.47, 0.47, 1.22]) add(h, box(0.11, 2.55, 0.09), wood(4), x, 1.27, 0.21);
    for (const y of [0.08, 1.72, 2.52]) add(h, box(2.56, 0.11, 0.1), wood(4), 0, y, 0.22);
    rod(h, [-1.18, 1.76, 0.22], [-0.52, 2.48, 0.22], 0.045, wood(4)); rod(h, [1.18, 1.76, 0.22], [0.52, 2.48, 0.22], 0.045, wood(4));
    roof(h, 3.0, 1.05, 1.4, mat(0x7a2e34), 0, 2.56, -0.3);
    // Tür mit Rundbogen
    add(h, box(0.8, 1.35, 0.08), wood(0), 0, 0.68, 0.23); add(h, new THREE.CircleGeometry(0.4, 20, 0, Math.PI), wood(0), 0, 1.35, 0.272);
    add(h, torus(0.43, 0.055, 20, Math.PI), wood(4), 0, 1.35, 0.27); for (const x of [-0.2, 0, 0.2]) add(h, box(0.018, 1.62, 0.02), wood(4), x, 0.8, 0.28);
    add(h, ball(0.045), gold(), 0.24, 0.75, 0.3); add(h, new THREE.CircleGeometry(0.11, 16), glow(0xffc864), 0, 1.4, 0.29);
    windowLit(h, -0.86, 1.05, 0.2, 0.42, 0.55); windowLit(h, 0.86, 1.05, 0.2, 0.42, 0.55); windowLit(h, 0, 2.13, 0.2, 0.46, 0.42);
    add(h, box(1.1, 0.14, 0.45), mat(0x6a5258), 0, 0.04, 0.45);
    rod(h, [0.5, 1.98, 0.25], [1.25, 1.98, 0.62], 0.025, iron());
    const board = group(g, 1.05, 1.66, 0.55); sign(board, ['Zur schiefen', 'Möwe'], 0.82, 0.46).rotation.y = -0.12;
    lanternHead(g, -0.58, 1.62, 0.42);
    merge(h);
    return { root: g, update(t) { board.rotation.z = Math.sin(t * 1.4) * 0.07 + 0.03; } };
  },
  schuppen() {
    const g = group(null), h = group(g);
    for (const x of [-0.98, 0.98]) add(h, box(0.45, 2.1, 0.9), wood(1), x * 0.92, 1.05, -0.2);
    add(h, box(1.4, 0.5, 0.9), wood(1), 0, 1.85, -0.2); add(h, box(2.3, 2.1, 0.1), wood(4), 0, 1.05, -0.66);
    add(h, box(1.34, 1.6, 0.03), mat(0x1d1014), 0, 0.8, -0.58);
    for (let x = -1.12; x <= 1.12; x += 0.16) if (Math.abs(x) > 0.68) add(h, box(0.025, 2.1, 0.02), wood(4), x, 1.05, 0.26);
    ropeCoil(h, -0.3, 0.06, -0.35); ropeCoil(h, 0.3, 0.9, -0.5); add(h, box(1.2, 0.05, 0.3), wood(0), 0, 0.88, -0.45);
    add(h, torus(0.2, 0.035, 18, Math.PI), iron(), 0.25, 0.42, -0.45).rotation.z = Math.PI; rod(h, [0.25, 0.22, -0.45], [0.25, 0.75, -0.45], 0.03, iron());
    roof(h, 2.75, 0.7, 1.25, mat(0x2f5a62), 0, 2.1, -0.18);
    add(h, box(1.5, 0.1, 0.12), wood(4), 0, 1.66, 0.28);
    sign(g, ['HAFENMEISTEREI'], 1.25, 0.24).position.set(0, 1.9, 0.29);
    merge(h);
    const door = group(g, -0.68, 0, 0.27);
    const leaf = group(door, 0.67, 0);
    add(leaf, box(1.34, 1.6, 0.07), wood(0), 0, 0.82); for (const y of [0.3, 1.32]) add(leaf, box(1.28, 0.12, 0.05), iron(), 0, y, 0.05);
    for (const x of [-0.34, 0, 0.34]) add(leaf, box(0.02, 1.58, 0.02), wood(4), x, 0.82, 0.045);
    const lock = keep(group(leaf, 0.45, 0.8, 0.08)); add(lock, box(0.2, 0.22, 0.07), gold()); add(lock, torus(0.075, 0.022, 14, Math.PI), iron(), 0, 0.11); add(lock, ball(0.025, 0.03, 0.012), mat(0x1d1014), 0, -0.01, 0.04);
    merge(leaf);
    let angle = null;
    return { root: g, update(t, dt, ctx) { const goal = ctx.open ? -1.95 : 0; angle = angle === null ? goal : angle + (goal - angle) * Math.min(1, dt * 4); door.rotation.y = angle; lock.visible = !ctx.open; } };
  },
  fundkiste() {
    const g = group(null);
    add(g, box(0.62, 0.3, 0.46), wood(2), 0, 0.15); for (const y of [0.04, 0.28]) add(g, box(0.66, 0.05, 0.5), wood(3), 0, y);
    add(g, turned([[0.001, 0], [0.08, 0.02], [0.07, 0.2], [0.09, 0.28], [0.001, 0.28]], 10), mat(0x2a1d14), -0.17, 0.3, -0.05).rotation.z = 0.35;
    add(g, torus(0.065, 0.022, 14, Math.PI), mat(0xf2ead8), 0.15, 0.34, 0.02).rotation.x = -1.3;
    const p = paperModel(false); p.scale.setScalar(0.8); p.position.set(0.04, 0.46, 0.13); p.rotation.set(-0.55, 0.1, 0.25); g.add(p);
    shadow(g, 0.5, 0.4); return { root: g };
  },
  wegweiser() {
    const g = group(null); add(g, cyl(0.055, 0.08, 1.75, 8), wood(3), 0, 0.87); add(g, ball(0.09), wood(4), 0, 1.78);
    [['Pfannenschmiede', -0.4, 1.55, -0.07], ['Kartenstube', 0.36, 1.22, 0.06], ['Leuchtturm (lieber nicht)', 0.42, 0.89, -0.04]].forEach(([t, x, y, r]) => { const s = group(g, x, y, 0.09); s.rotation.z = r; add(s, box(0.98, 0.25, 0.05), wood(3)); sign(s, [t], 0.95, 0.22, { bg: '#c79a62', fg: '#2a160a' }).position.z = 0.031; });
    add(g, box(0.34, 0.24, 0.02), mat(0xf2ead2), 0, 0.5, 0.09).rotation.z = 0.08; for (let i = 0; i < 3; i++) add(g, box(0.24, 0.02, 0.005), mat(0x5a3a20), 0, 0.56 - i * 0.06, 0.105);
    shadow(g, 0.3); return { root: g, merge: true };
  },
  palme() {
    const g = group(null), trunk = group(g);
    const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [-0.1, 0.7, 0], [-0.05, 1.5, 0.05], [0.18, 2.1, 0.12], [0.36, 2.5, 0.16]].map((p) => new THREE.Vector3(...p)));
    for (let i = 0; i < 17; i++) { const a = curve.getPoint(i / 17), b = curve.getPoint((i + 1) / 17), r = 0.17 - i * 0.0055; const seg = add(trunk, cyl(r * 0.86, r, a.distanceTo(b) * 1.15, 10), mat(i % 2 ? 0x8a5a32 : 0x7a4c2a, { roughness: 1 })); seg.position.copy(a).add(b).multiplyScalar(0.5); seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); }
    merge(trunk);
    const crown = group(g, 0.38, 2.56, 0.18), leaves = [];
    const leafGeo = new THREE.PlaneGeometry(1.45, 0.5, 14, 4), p = leafGeo.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 1.45 + 0.5, v = p.getY(i); const w = Math.sin(Math.PI * Math.min(0.96, u * 0.9 + 0.06)) * (0.78 + 0.22 * ((Math.round(u * 14) % 2))); p.setXYZ(i, u * 1.45, 0.4 * u - 0.95 * u * u + Math.abs(v) * w * 0.22, v * w); }
    leafGeo.computeVertexNormals();
    for (let i = 0; i < 8; i++) { const l = group(crown); l.rotation.y = i * 0.785 + 0.3; add(l, leafGeo, mat(i % 2 ? 0x2f7a46 : 0x3f8e4a, { side: THREE.DoubleSide }), 0, (i % 3) * 0.04); leaves.push(l); }
    add(crown, ball(0.13), mat(0x6b4022));
    const nut = keep(group(g, 0.57, 2.16, 0.4)); add(nut, ball(0.165, 0.18, 0.165), mat(0x7a4a26, { roughness: 1 })); rod(nut, [0, 0.16, 0], [-0.12, 0.34, -0.13], 0.022, mat(0x5a6a2a));
    shadow(g, 0.6, 0.45);
    return { root: g, update(t, dt, ctx) { leaves.forEach((l, i) => { l.rotation.z = Math.sin(t * 1.3 + i * 1.7) * 0.07; }); nut.visible = !ctx.gone; nut.rotation.z = Math.sin(t * 1.7) * 0.08; } };
  },
  kokosnuss_boden() { const g = group(null), n = coconutModel(); n.scale.setScalar(1.15); n.rotation.z = 0.18; g.add(n); shadow(g, 0.26); hit(g, ball(0.3), 0, 0.18); return { root: g }; },
  netz() {
    const g = group(null), rope = mat(0x9a8058);
    for (const x of [-0.75, 0.75]) add(g, cyl(0.045, 0.065, 1.5, 8), wood(3), x, 0.75);
    rod(g, [-0.78, 1.45, 0], [0.78, 1.45, 0], 0.03, wood(4));
    const sag = (x, y) => Math.sin(((x + 0.72) / 1.44) * Math.PI) * Math.max(0, 1.42 - y) * 0.18;
    for (let i = 0; i <= 9; i++) { const x = -0.72 + i * 0.16; add(g, tube([1.42, 1.1, 0.75, 0.4].map((y) => [x + Math.sin(i * 3 + y * 5) * 0.015, y, sag(x, y)]), 0.008, 10, 4), rope); }
    for (let j = 0; j <= 5; j++) { const y = 1.35 - j * 0.19; add(g, tube([-0.72, -0.36, 0, 0.36, 0.72].map((x) => [x, y - Math.sin(((x + 0.72) / 1.44) * Math.PI) * 0.05, sag(x, y)]), 0.008, 14, 4), rope); }
    for (const [x, c] of [[-0.55, 0xc0392b], [0.05, 0xe9dcc0], [0.55, 0x2f8a78]]) add(g, ball(0.09), mat(c), x, 1.44, 0.04);
    hit(g, box(1.5, 1.3, 0.2), 0, 0.85, 0.05);
    const line = keep(group(g)); add(line, tube([[0.3, 0.55, 0.2], [0.42, 0.25, 0.3], [0.25, 0.05, 0.45], [0.55, 0.05, 0.5]], 0.022, 20, 6), mat(0xe0c07a)); ropeCoil(line, 0.6, 0.03, 0.5, mat(0xe0c07a));
    shadow(g, 0.95, 0.4); merge(g);
    return { root: g, update(t, dt, ctx) { line.visible = !ctx.gone; } };
  },
  becken() {
    const g = group(null);
    add(g, cyl(0.1, 0.13, 1.1, 10), wood(3), -0.45, 0.2, -0.15); add(g, torus(0.115, 0.025, 14).rotateX(Math.PI / 2), mat(0xcaa86a), -0.45, 0.6, -0.15); add(g, cyl(0.07, 0.07, 0.02, 10), mat(0x9a7a52), -0.45, 0.76, -0.15);
    hit(g, box(2.4, 0.08, 1.4), 0, 0.02, 0);
    const bubbles = []; for (let i = 0; i < 9; i++) bubbles.push(keep(add(g, ball(0.035 + (i % 3) * 0.012, 0.035 + (i % 3) * 0.012, 0.035 + (i % 3) * 0.012, 8), mat(0xcdf2f0, { transparent: true, opacity: 0.8 }))));
    const rings = []; for (let i = 0; i < 3; i++) rings.push(keep(add(g, torus(0.22, 0.008, 28).rotateX(Math.PI / 2), mat(0x9ad8dc, { basic: true, transparent: true, opacity: 0.4 }), -0.05, -0.065, 0.02)));
    const glint = keep(group(g, -0.05, -0.01, 0.05)); for (const r of [0, Math.PI / 2]) add(glint, ball(0.012, 0.012, 0.11, 6), glow(0xfff1b0)).rotation.y = r + 0.78;
    return { root: g, update(t, dt, ctx) { bubbles.forEach((b, i) => { const k = (t * 0.55 + i * 0.37) % 1; b.position.set(-0.05 + Math.sin(i * 2.4) * 0.2, -0.16 + k * 0.17, 0.02 + Math.cos(i * 1.9) * 0.18); b.scale.setScalar(0.4 + k * 0.8); }); rings.forEach((r, i) => { const k = (t * 0.45 + i / 3) % 1; r.scale.setScalar(0.3 + k * 1.9); }); glint.visible = !!ctx.glow; glint.scale.setScalar(0.7 + Math.abs(Math.sin(t * 4)) * 0.7); } };
  },
  krabbe() {
    const g = group(null), red = mat(0xd9503a, { roughness: 0.55 }), dark = mat(0x201418);
    crate(g, 0, 0, 0, 0.7);
    sign(g, ['GUTACHTEN', 'immer 3 Meinungen'], 0.46, 0.22, { bg: '#e9dcc0', fg: '#3a1c10' }).position.set(0, 0.22, 0.268);
    const c = group(g, 0, 0.56, 0.02);
    add(c, ball(0.25, 0.14, 0.18), red, 0, 0.06); add(c, ball(0.2, 0.06, 0.15), mat(0xf0a070), 0, 0.0, 0.03);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) add(c, tube([[s * 0.18, 0.04, -0.08 + i * 0.07], [s * 0.34, 0.1, -0.1 + i * 0.09], [s * (0.38 + i * 0.01), -0.08, -0.1 + i * 0.1]], 0.022, 10, 6), red);
    const claws = [-1, 1].map((s) => { const a = keep(group(c, s * 0.2, 0.05, 0.12)); add(a, tube([[0, 0, 0], [s * 0.14, 0.02, 0.07], [s * 0.18, 0.14, 0.1]], 0.032, 10, 6), red); const hand = group(a, s * 0.19, 0.2, 0.1); add(hand, ball(0.085, 0.075, 0.055), red); const jaw = [-1, 1].map((j) => { const f = group(hand, j * 0.03, 0.05, 0); add(f, new THREE.ConeGeometry(0.04, 0.14, 8), red, j * 0.012, 0.06); f.rotation.z = -j * 0.25; return f; }); return { a, jaw, s }; });
    const eyes = keep(group(c, 0, 0.18, 0.08));
    for (const s of [-1, 1]) rod(eyes, [s * 0.075, -0.04, 0], [s * 0.095, 0.1, 0.02], 0.018, red);
    add(eyes, ball(0.052), mat(0xf6f1ea), -0.095, 0.13, 0.02); add(eyes, ball(0.024), dark, -0.095, 0.13, 0.065); add(eyes, torus(0.062, 0.008, 18), gold(), -0.095, 0.13, 0.066);
    add(eyes, ball(0.045), red, 0.095, 0.12, 0.02); add(eyes, ball(0.052, 0.046, 0.014), dark, 0.095, 0.125, 0.062); rod(eyes, [0.045, 0.1, 0.06], [0.14, 0.175, 0.04], 0.006, dark);
    const mouth = keep(add(c, ball(0.05, 0.012, 0.012), dark, 0, 0.055, 0.178));
    shadow(g, 0.45);
    let talk = 0;
    return { root: g, talk(s) { talk = s; }, hush() { talk = 0; }, update(t, dt) { talk = Math.max(0, talk - dt); claws.forEach(({ a, jaw, s }, i) => { a.rotation.z = s * (Math.sin(t * 1.3 + i * 2) * 0.1 + (talk ? Math.sin(t * 8 + i * 3) * 0.25 : 0)); const snap = Math.max(0, Math.sin(t * 2.1 + i * 3.1)) ** 6; jaw.forEach((f, j) => { f.rotation.z = -(j ? 1 : -1) * (0.3 - snap * 0.25); }); }); eyes.rotation.z = Math.sin(t * 0.9) * 0.08; mouth.scale.y = talk ? 1 + Math.abs(Math.sin(t * 14)) * 3 : 1; c.position.x = Math.sin(t * 0.5) * 0.04; } };
  },
  moewe() {
    const g = group(null), bird = group(g), white = mat(0xf4efe8), grey = mat(0x8a8e9a), orange = mat(0xf0952a);
    add(bird, ball(0.15, 0.14, 0.27), white); add(bird, ball(0.11), white, 0, 0.1, 0.22);
    add(bird, new THREE.ConeGeometry(0.04, 0.17, 8).rotateX(Math.PI / 2), orange, 0, 0.08, 0.38); add(bird, new THREE.ConeGeometry(0.09, 0.22, 6).rotateX(-Math.PI / 2), grey, 0, 0.02, -0.33);
    for (const s of [-1, 1]) { add(bird, ball(0.02), mat(0x16101c), s * 0.065, 0.14, 0.29); add(bird, box(0.065, 0.012, 0.014), mat(0x16101c), s * 0.06, 0.175, 0.295).rotation.z = s * 0.4; rod(bird, [s * 0.05, -0.12, -0.02], [s * 0.05, -0.2, -0.06], 0.012, orange); }
    merge(bird);
    const wings = [-1, 1].map((s) => { const w = group(bird, s * 0.11, 0.05, 0); add(w, ball(0.24, 0.022, 0.12), white, s * 0.2, 0, 0); add(w, ball(0.15, 0.017, 0.075), grey, s * 0.46, 0, -0.03); return { w, s }; });
    hit(g, ball(0.45, 0.32, 0.35));
    // Sie fliegt mit dem Schwanz voran: Blickrichtung entgegen der Bewegung
    return { root: g, update(t) { const a = t * 0.55, x = Math.sin(a) * 0.55, vx = Math.cos(a); bird.position.set(x, Math.sin(t * 2.3) * 0.09, 0); const goal = vx > 0 ? -1.15 : 1.15; bird.rotation.y += (goal - bird.rotation.y) * 0.08; wings.forEach(({ w, s }) => { w.rotation.z = s * Math.sin(t * 7) * 0.55; }); } };
  },
  leuchtturm() {
    const g = group(null);
    for (const [x, y, rx, ry] of [[0, 0.1, 2.4, 1.1], [1.6, -0.1, 1.3, 0.8], [-1.5, -0.15, 1.5, 0.7]]) add(g, new THREE.DodecahedronGeometry(1, 0).scale(rx, ry, rx * 0.7), mat(0x3f2a4c), x, y, 0);
    for (let i = 0; i < 5; i++) add(g, cyl(0.52 - (i + 1) * 0.045, 0.52 - i * 0.045, 0.55, 14), mat(i % 2 ? 0xb3463c : 0xe9dcc8), 0, 1.15 + i * 0.55);
    add(g, torus(0.4, 0.05, 20).rotateX(Math.PI / 2), iron(), 0, 3.68);
    const lamp = keep(add(g, cyl(0.24, 0.24, 0.36, 12), mat(0xbfffe8, { basic: true, fog: false }), 0, 3.88));
    add(g, new THREE.ConeGeometry(0.4, 0.3, 14), mat(0x4a2230), 0, 4.2);
    add(g, cyl(0.34, 0.24, 0.46, 12), mat(0xd09a5a), 0.04, 4.55).rotation.z = 0.2;
    const halo = keep(add(g, new THREE.CircleGeometry(0.9, 24), mat(0x9fffe0, { basic: true, transparent: true, opacity: 0.2, depthWrite: false, fog: false }), 0, 3.88, 0.35));
    hit(g, box(3.4, 5, 1), 0, 2.2, 0); merge(g);
    return { root: g, update(t) { const k = Math.max(0, Math.sin(t * 1.5)); halo.scale.setScalar(0.5 + k); lamp.scale.setScalar(0.9 + k * 0.2); } };
  },
  /* ----- Taverne ----- */
  schankraum(o) {
    const g = group(null), wall = mat(0x8a5c48, { roughness: 0.95 });
    for (let i = -22; i <= 22; i++) add(g, box(0.42, 0.1, 20), mat([0x6c4127, 0x5e3822, 0x75482a][(i + 66) % 3]), i * 0.44, -0.05, 7.4);
    const [wx, wy] = o.fenster, hw = 0.72, hh = 0.62;
    // Rückwand mit Fensteröffnung
    add(g, box(15 + wx - hw, 8, 0.2), wall, (-15 + wx - hw) / 2, 4, -2.6); add(g, box(15 - wx - hw, 8, 0.2), wall, (15 + wx + hw) / 2, 4, -2.6);
    add(g, box(hw * 2, wy - hh, 0.2), wall, wx, (wy - hh) / 2, -2.6); add(g, box(hw * 2, 8 - wy - hh, 0.2), wall, wx, (8 + wy + hh) / 2, -2.6);
    for (const x of [-7.2, -4.85, -2.15, 1.58, 4.75, 7.2]) add(g, box(0.18, 6, 0.16), wood(4), x, 3, -2.45);
    for (const y of [3.35, 0.12]) add(g, box(30, 0.2, 0.2), wood(4), 0, y, -2.42);
    add(g, box(30, 0.9, 0.08), wood(3), 0, 0.45, -2.47);
    // Seitenwände
    for (const s of [-1, 1]) { const side = group(g, s * 5.6, 0, 0); side.rotation.y = -s * 0.22; add(side, box(0.2, 8, 7), wall, 0, 4, 0.6); add(side, box(0.26, 0.9, 7), wood(3), 0, 0.45, 0.6); for (const z of [-2.2, 0.3, 2.8]) add(side, box(0.3, 6, 0.18), wood(4), 0, 3, z); }
    // Tresen
    add(g, box(2.35, 0.9, 0.46), wood(0), 3.2, 0.45, -0.62); add(g, box(2.55, 0.1, 0.62), wood(2), 3.2, 0.95, -0.62);
    for (let x = 2.25; x < 4.4; x += 0.38) add(g, box(0.05, 0.8, 0.03), wood(4), x, 0.43, -0.38);
    for (const [x, c] of [[3.9, 0x9a7a3a], [4.2, 0x6a8a5a]]) add(g, turned([[0.001, 0], [0.09, 0], [0.11, 0.13], [0.07, 0.2], [0.08, 0.24], [0.001, 0.24]], 12), mat(c), x, 1.0, -0.62);
    return { root: g, merge: true };
  },
  fensterrahmen() {
    const g = group(null);
    const view = picture(1.5, 1.3, (c, w, h) => {
      const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#0d1238'); sky.addColorStop(0.65, '#3a2a68'); sky.addColorStop(1, '#8a4a6a'); c.fillStyle = sky; c.fillRect(0, 0, w, h);
      c.fillStyle = '#fff6d8'; for (let i = 0; i < 40; i++) c.fillRect((i * 97) % w, (i * 53) % (h * 0.6), 2, 2);
      c.beginPath(); c.arc(w * 0.2, h * 0.22, 17, 0, 7); c.fill();
      c.fillStyle = '#102a48'; c.fillRect(0, h * 0.72, w, h * 0.28); c.fillStyle = '#6a7ab8'; for (let i = 0; i < 12; i++) c.fillRect((i * 71) % w, h * 0.75 + (i * 13) % (h * 0.2), 26, 2);
      c.fillStyle = '#170e26'; c.beginPath(); c.moveTo(w * 0.5, h * 0.76); c.lineTo(w * 0.6, h * 0.64); c.lineTo(w * 0.82, h * 0.62); c.lineTo(w * 0.94, h * 0.76); c.fill();
      c.fillRect(w * 0.68, h * 0.3, w * 0.07, h * 0.36); c.fillStyle = '#9a4a52'; c.fillRect(w * 0.68, h * 0.42, w * 0.07, h * 0.06); c.fillStyle = '#c08a52'; c.fillRect(w * 0.69, h * 0.19, w * 0.055, h * 0.07);
    });
    view.position.z = -0.22; g.add(view);
    const lamp = keep(add(g, new THREE.CircleGeometry(0.045, 14), glow(0xd8fff0), 0.32, 0.275, -0.2));
    const halo = keep(add(g, new THREE.CircleGeometry(0.2, 20), mat(0x9fffe0, { basic: true, transparent: true, opacity: 0.3, depthWrite: false }), 0.32, 0.275, -0.19));
    for (const [x, y, w, h] of [[0, 0.65, 1.62, 0.12], [0, -0.66, 1.72, 0.16], [-0.75, 0, 0.12, 1.3], [0.75, 0, 0.12, 1.3], [0, 0, 0.06, 1.3], [0, 0, 1.5, 0.05]]) add(g, box(w, h, 0.18), wood(4), x, y, 0);
    for (const s of [-1, 1]) add(g, turned([[0.001, 0], [0.17, 0], [0.1, 0.55], [0.14, 1.25], [0.001, 1.26]], 10, 0.45), mat(0x9a3a4a), s * 0.9, -0.62, 0.08);
    merge(g);
    return { root: g, update(t) { const k = Math.max(0, Math.sin(t * 1.8)); lamp.scale.setScalar(0.7 + k * 0.5); halo.scale.setScalar(0.3 + k); } };
  },
  innentuer() {
    const g = group(null);
    add(g, box(1.15, 2.25, 0.1), wood(0), 0, 1.12); for (const x of [-0.62, 0.62]) add(g, box(0.14, 2.4, 0.18), wood(4), x, 1.2); add(g, box(1.4, 0.16, 0.2), wood(4), 0, 2.36);
    for (const x of [-0.28, 0, 0.28]) add(g, box(0.02, 2.2, 0.02), wood(4), x, 1.12, 0.06); for (const y of [0.45, 1.75]) add(g, box(1.05, 0.12, 0.04), iron(), 0, y, 0.07);
    add(g, ball(0.06), gold(), 0.38, 1.05, 0.12); add(g, new THREE.CircleGeometry(0.17, 20), glow(0xff9a6a), 0, 1.8, 0.075); add(g, torus(0.18, 0.025, 20), iron(), 0, 1.8, 0.075);
    sign(g, ['HAFEN'], 0.5, 0.18).position.set(0, 1.38, 0.1);
    return { root: g, merge: true };
  },
  holzbein_ecke() { const g = group(null), l = legModel(); l.scale.setScalar(1.5); l.rotation.z = -0.16; l.rotation.x = -0.1; g.add(l); shadow(g, 0.3); hit(g, box(0.55, 1.0, 0.4), 0.05, 0.5, 0); return { root: g }; },
  tisch_kerze() {
    const g = group(null);
    add(g, cyl(0.5, 0.5, 0.07, 22), wood(2), 0, 0.72); add(g, cyl(0.08, 0.1, 0.7, 10), wood(3), 0, 0.36); add(g, cyl(0.28, 0.32, 0.05, 14), wood(3), 0, 0.03);
    add(g, cyl(0.15, 0.17, 0.03, 18), gold(), 0, 0.77); add(g, cyl(0.07, 0.078, 0.26, 12), mat(0xf4ead0, { emissive: 0x3a2a10 }), 0, 0.91);
    for (const [x, y] of [[0.062, 0.98], [-0.05, 0.94]]) add(g, ball(0.018, 0.05, 0.018, 8), mat(0xf4ead0), x, y, 0.02);
    rod(g, [0, 1.03, 0], [0.008, 1.075, 0], 0.006, mat(0x201418));
    add(g, turned([[0.001, 0], [0.07, 0], [0.085, 0.14], [0.001, 0.14]], 10), mat(0x8a6a42), 0.3, 0.75, 0.08);
    const flame = keep(group(g, 0, 1.11)); add(flame, turned([[0.001, -0.045], [0.038, -0.015], [0.026, 0.035], [0.001, 0.11]], 10), glow(0xffb84a)); add(flame, ball(0.016, 0.028, 0.016, 8), glow(0xfff4c0), 0, -0.012);
    const halo = keep(add(g, new THREE.CircleGeometry(0.2, 24), mat(0xffb050, { basic: true, transparent: true, opacity: 0.16, depthWrite: false }), 0, 1.12, -0.05));
    shadow(g, 0.7, 0.45); hit(g, box(0.7, 0.55, 0.6), 0, 1.0, 0); merge(g);
    return { root: g, update(t) { const k = Math.sin(t * 11) * 0.08 + Math.sin(t * 17.3) * 0.06; flame.scale.set(1 - k * 0.5, 1 + k, 1); flame.rotation.z = Math.sin(t * 5.7) * 0.07; halo.scale.setScalar(1 + k); } };
  },
  papagei() {
    const g = group(null), red = mat(0xd93a30), blue = mat(0x2a6ab8), yellow = mat(0xf0c030), dark = mat(0x201418);
    add(g, cyl(0.28, 0.34, 0.07, 16), wood(3), 0, 0.035); add(g, cyl(0.035, 0.045, 1.25, 8), wood(0), 0, 0.66); rod(g, [-0.36, 1.28, 0], [0.36, 1.28, 0], 0.035, wood(2));
    const bird = group(g, 0, 1.31, 0), body = group(bird);
    add(body, ball(0.17, 0.25, 0.16), red, 0, 0.24); add(body, ball(0.11, 0.16, 0.08), yellow, 0, 0.19, 0.1);
    for (const [x, m] of [[-0.05, blue], [0.05, red], [0, yellow]]) add(body, ball(0.035, 0.28, 0.02, 8), m, x, -0.1, -0.15).rotation.x = 0.35;
    for (const s of [-1, 1]) rod(bird, [s * 0.07, 0.04, 0.03], [s * 0.07, -0.02, 0.05], 0.022, mat(0x7a6a5a));
    const wings = [-1, 1].map((s) => { const w = group(body, s * 0.15, 0.36, 0); add(w, ball(0.05, 0.19, 0.11), blue, s * 0.015, -0.13, -0.02); add(w, ball(0.035, 0.1, 0.07), mat(0x2a9a5a), s * 0.03, -0.08, 0.02); return { w, s }; });
    const head = group(body, 0, 0.52, 0.02); add(head, ball(0.145), red); add(head, ball(0.09, 0.1, 0.06), mat(0xf6f1ea), 0, -0.01, 0.1);
    for (const s of [-1, 1]) { add(head, ball(0.03), mat(0xf6f1ea), s * 0.065, 0.035, 0.12); add(head, ball(0.017), dark, s * 0.068, 0.035, 0.145); }
    add(head, ball(0.065, 0.06, 0.08), yellow, 0, -0.015, 0.16); add(head, new THREE.ConeGeometry(0.035, 0.09, 8).rotateX(2.5), yellow, 0, -0.065, 0.2);
    const beak = group(head, 0, -0.065, 0.1); add(beak, ball(0.04, 0.022, 0.06), dark, 0, -0.012, 0.055);
    for (let i = -1; i <= 1; i++) add(head, ball(0.022, 0.09, 0.022, 8), i ? yellow : red, i * 0.045, 0.16, -0.02).rotation.z = -i * 0.4;
    const notes = []; for (let i = 0; i < 3; i++) { const n = keep(group(g)); add(n, ball(0.05, 0.038, 0.03), glow(0xfff1a0)); add(n, box(0.012, 0.15, 0.012), glow(0xfff1a0), 0.042, 0.07); add(n, box(0.06, 0.025, 0.012), glow(0xfff1a0), 0.07, 0.135); n.visible = false; notes.push(n); }
    shadow(g, 0.4); hit(g, box(0.7, 0.9, 0.5), 0, 1.65, 0);
    let talk = 0, puff = 0, sing = 0;
    return {
      root: g, height: 2.2,
      talk(s) { talk = s; }, hush() { talk = 0; },
      gesture(n) { if (n === 'aufplustern') puff = 1.6; if (n === 'singen') sing = 6; },
      update(t, dt) {
        talk = Math.max(0, talk - dt); puff = Math.max(0, puff - dt); sing = Math.max(0, sing - dt);
        const p = puff ? Math.sin(Math.min(1, puff) * Math.PI / 2) : 0;
        body.scale.set(1 + p * 0.28, 1 + p * 0.1, 1 + p * 0.25);
        head.rotation.set(sing ? Math.sin(t * 7) * 0.3 - 0.2 : 0, Math.sin(t * 0.8) * 0.5 * (talk || sing ? 0.2 : 1), Math.sin(t * 1.9) * 0.15);
        beak.rotation.x = talk || sing ? Math.abs(Math.sin(t * 13)) * 0.55 : 0;
        bird.position.y = 1.31 + (sing ? Math.abs(Math.sin(t * 6)) * 0.09 : 0);
        wings.forEach(({ w, s }) => { w.rotation.z = s * (p * 1.1 + (sing ? Math.abs(Math.sin(t * 6)) * 0.6 : 0) + (Math.sin(t * 0.7) > 0.97 ? Math.abs(Math.sin(t * 20)) * 0.5 : 0)); });
        notes.forEach((n, i) => { n.visible = sing > 0; const k = (t * 0.6 + i / 3) % 1; n.position.set(0.15 + k * 0.75 + Math.sin(t * 3 + i) * 0.08, 1.95 + k * 0.7, 0.2); n.scale.setScalar(1 - k * 0.4); });
      }
    };
  },
  kaeseportrait(o) {
    const g = group(null, ...o.at);
    const p = picture(0.9, 1.1, (c, w, h) => {
      c.fillStyle = '#3a5a6a'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#6a2a5a'; c.beginPath(); c.ellipse(w / 2, h, w * 0.46, h * 0.42, 0, Math.PI, 0); c.fill();
      c.fillStyle = '#e8b890'; c.beginPath(); c.ellipse(w / 2, h * 0.38, w * 0.2, h * 0.18, 0, 0, 7); c.fill();
      c.fillStyle = '#e9e4ee'; for (const [x, y, r] of [[0.5, 0.17, 0.2], [0.32, 0.27, 0.11], [0.68, 0.27, 0.11], [0.5, 0.07, 0.1]]) { c.beginPath(); c.arc(w * x, h * y, w * r, 0, 7); c.fill(); }
      c.fillStyle = '#2a1a20'; for (const x of [0.43, 0.57]) { c.beginPath(); c.arc(w * x, h * 0.37, 4, 0, 7); c.fill(); }
      c.strokeStyle = '#8a3a3a'; c.lineWidth = 4; c.beginPath(); c.arc(w / 2, h * 0.43, w * 0.07, 0.2, 2.9); c.stroke();
      c.fillStyle = '#f2c23a'; c.beginPath(); c.ellipse(w / 2, h * 0.74, w * 0.3, h * 0.15, 0, 0, 7); c.fill(); c.fillStyle = '#d09a22'; for (const [x, y, r] of [[0.4, 0.72, 7], [0.58, 0.78, 9], [0.62, 0.7, 4]]) { c.beginPath(); c.arc(w * x, h * y, r, 0, 7); c.fill(); }
      c.fillStyle = '#ffe9b8'; c.font = 'bold 17px Georgia'; c.textAlign = 'center'; c.fillText('Lady Pumpernickel', w / 2, h * 0.965);
    });
    p.position.z = 0.05; g.add(p);
    for (const [x, y, w, h] of [[0, 0.59, 1.06, 0.09], [0, -0.59, 1.06, 0.09], [-0.5, 0, 0.09, 1.16], [0.5, 0, 0.09, 1.16]]) add(g, box(w, h, 0.12), gold(), x, y, 0);
    return { root: g, merge: true };
  },
  steckbrief() {
    const g = group(null);
    const p = picture(0.72, 0.92, (c, w, h) => {
      c.fillStyle = '#ead8a8'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a1c10'; c.textAlign = 'center'; c.font = 'bold 30px Georgia'; c.fillText('GESUCHT', w / 2, 36);
      c.fillStyle = '#7ab8b0'; c.beginPath(); c.ellipse(w / 2, 90, 28, 33, 0, 0, 7); c.fill(); c.fillStyle = '#3a6a68'; c.beginPath(); c.moveTo(w / 2 - 46, 68); c.lineTo(w / 2, 46); c.lineTo(w / 2 + 46, 68); c.closePath(); c.fill();
      c.fillStyle = '#eafff8'; c.beginPath(); c.ellipse(w / 2, 115, 30, 18, 0, 0, 7); c.fill(); c.fillStyle = '#1a2a2a'; for (const x of [-11, 11]) c.fillRect(w / 2 + x - 3, 80, 6, 6); c.fillStyle = '#d86a6a'; c.beginPath(); c.arc(w / 2, 95, 7, 0, 7); c.fill();
      c.fillStyle = '#3a1c10'; c.font = 'bold 17px Georgia'; c.fillText('Käpt’n Nebelbart', w / 2, 152); c.font = '14px Georgia'; c.fillText('Belohnung:', w / 2, 169); c.fillText('1 Taschentuch', w / 2, 181);
    });
    p.position.z = 0.03; p.rotation.z = -0.05; g.add(p); for (const [x, y] of [[-0.31, 0.41], [0.31, 0.38]]) add(g, ball(0.025), iron(), x, y, 0.05);
    return { root: g };
  },
  regal(o) {
    const g = group(null, ...o.at), colors = [0x3a7a4a, 0x8a3a30, 0x2a5a8a, 0xb08a30, 0x6a3a70];
    for (const y of [-0.35, 0.35, 1.0]) { add(g, box(2.2, 0.08, 0.34), wood(3), 0, y); for (let i = 0; i < 7; i++) { const x = -0.92 + i * 0.3 + ((i + (y > 0 ? 1 : 0)) % 3) * 0.02; if ((i * 3 + Math.round(y * 10)) % 7 === 0) add(g, ball(0.13, 0.12, 0.12), wood(0), x, y + 0.16); else add(g, turned([[0.001, 0], [0.075, 0], [0.08, 0.2], [0.03, 0.28], [0.028, 0.36], [0.001, 0.36]], 10), mat(colors[(i + Math.round(y * 5) + 10) % 5], { roughness: 0.3 }), x, y + 0.04); } }
    return { root: g, merge: true };
  },
  haengelaterne(o) { const g = group(null, ...o.at); rod(g, [0, 0.2, 0], [0, 3, 0], 0.012, iron(), 5); lanternHead(g, 0, 0, 0); return { root: g, merge: true }; },
  hocker(o) { const g = group(null, ...o.at); add(g, cyl(0.2, 0.18, 0.08, 14), wood(2), 0, 0.46); for (let i = 0; i < 3; i++) rod(g, [Math.cos(i * 2.1) * 0.1, 0.44, Math.sin(i * 2.1) * 0.1], [Math.cos(i * 2.1) * 0.19, 0, Math.sin(i * 2.1) * 0.19], 0.026, wood(3)); shadow(g, 0.3); return { root: g, merge: true }; },
  teppich(o) { const g = group(null, ...o.at); [[1.0, 0x7a2c3a], [0.82, 0xd9a85a], [0.7, 0x2f5a6a], [0.4, 0x7a2c3a]].forEach(([r, c], i) => add(g, new THREE.CircleGeometry(r, 32).rotateX(-Math.PI / 2).scale(1.25, 1, 0.7), mat(c), 0, i * 0.003, 0)); return { root: g, merge: true }; }
};
