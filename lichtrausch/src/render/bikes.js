// Lichtrenner-Modell: ein Netz je Fahrzeug (Eckenfarben) plus Bodenschein.
import * as THREE from '../../vendor/three.module.js';
import { createBuilder, solidMaterial, glowMaterial, matrix } from './geo.js';

// Kasten, dessen vordere/obere Kanten verjüngt sind
function wedge(w, h, l, frontW, frontH, rearH = 1) {
  const g = new THREE.BoxGeometry(w, h, l);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i), front = z > 0;
    if (front) { p.setX(i, p.getX(i) * frontW); if (p.getY(i) > 0) p.setY(i, -h / 2 + h * frontH); }
    else if (p.getY(i) > 0) p.setY(i, -h / 2 + h * rearH);
  }
  return g;
}

export function makeBike(hex) {
  const b = createBuilder(), c = new THREE.Color(hex), dark = new THREE.Color('#141c30'), mid = new THREE.Color('#26334f'), white = new THREE.Color('#ffffff');
  const pale = c.clone().lerp(white, 0.55);
  for (const z of [1.22, -1.18]) {
    const rear = z < 0, R = rear ? 0.66 : 0.6, W = rear ? 0.62 : 0.4;
    b.add(new THREE.CylinderGeometry(R, R, W, 18, 1, true), dark, matrix(0, R, z, 0, 0, Math.PI / 2), 0.5);
    // Leuchtband auf der Lauffläche, von hinten gut zu sehen
    for (const x of [-W * 0.28, W * 0.28]) b.add(new THREE.TorusGeometry(R + 0.005, 0.028, 4, 28), c, matrix(x, R, z, 0, Math.PI / 2, 0));
    for (const s of [-1, 1]) {
      b.add(new THREE.TorusGeometry(R - 0.1, 0.075, 5, 24), c, matrix(s * (W / 2 + 0.01), R, z, 0, Math.PI / 2, 0));
      b.add(new THREE.CircleGeometry(R - 0.12, 18), dark, matrix(s * (W / 2), R, z, 0, Math.PI / 2, 0));
      b.add(new THREE.TorusGeometry(0.17, 0.04, 4, 14), pale, matrix(s * (W / 2 + 0.03), R, z, 0, Math.PI / 2, 0));
    }
  }
  // Rumpf
  b.add(wedge(0.62, 0.52, 1.9, 0.7, 0.7), mid, matrix(0, 0.74, 0.05), 0.55);
  b.add(wedge(0.7, 0.42, 1.0, 0.35, 0.25), dark, matrix(0, 0.98, 1.12, 0.12), 0.55);
  b.add(wedge(0.56, 0.3, 0.9, 1.5, 1, 0.35), mid, matrix(0, 1.12, -1.0, 0.16), 0.55);
  for (const s of [-1, 1]) {
    b.add(new THREE.BoxGeometry(0.04, 0.07, 2.1), c, matrix(s * 0.34, 0.72, 0.05));
    b.add(new THREE.BoxGeometry(0.04, 0.05, 1.0), c, matrix(s * 0.27, 1.04, 1.0, 0.3, -s * 0.12, 0));
    b.add(new THREE.BoxGeometry(0.1, 0.12, 0.75), dark, matrix(s * 0.38, 0.45, -0.72), 0.4);
    // Fahrer: Beine, Arme
    b.add(new THREE.BoxGeometry(0.16, 0.18, 0.75), dark, matrix(s * 0.37, 0.98, -0.42, 0.45), 0.5);
    b.add(new THREE.BoxGeometry(0.12, 0.12, 0.8), mid, matrix(s * 0.3, 1.34, 0.42, 0.42, -s * 0.06, 0), 0.5);
    b.add(new THREE.BoxGeometry(0.03, 0.03, 0.78), c, matrix(s * 0.37, 1.36, 0.42, 0.42, -s * 0.06, 0));
  }
  b.add(wedge(0.56, 0.34, 0.95, 0.85, 0.85), dark, matrix(0, 1.38, -0.12, -0.38), 0.6);
  b.add(new THREE.BoxGeometry(0.07, 0.05, 0.9), c, matrix(0, 1.57, -0.12, -0.38));
  b.add(new THREE.SphereGeometry(0.27, 12, 9), mid, matrix(0, 1.66, 0.42), 0.65);
  b.add(new THREE.BoxGeometry(0.4, 0.07, 0.12), pale, matrix(0, 1.67, 0.65));
  // Heck- und Frontlicht
  b.add(new THREE.BoxGeometry(0.46, 0.1, 0.05), pale, matrix(0, 1.1, -1.47));
  b.add(new THREE.BoxGeometry(0.2, 0.06, 0.06), white, matrix(0, 0.88, 1.64));
  const mesh = new THREE.Mesh(b.build(), solidMaterial());

  const g = createBuilder(), segs = 20;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2, a2 = ((i + 1) / segs) * Math.PI * 2;
    const p = (ang, r) => [Math.sin(ang) * r * 1.2, 0.09, Math.cos(ang) * r * 2.6];
    g.quad([0, 0.09, 0], p(a, 0.5), p(a2, 0.5), [0, 0.09, 0], c, 0.34, 0.17, 0.17, 0.34);
    g.quad(p(a, 0.5), p(a, 1), p(a2, 1), p(a2, 0.5), c, 0.17, 0, 0, 0.17);
  }
  // Nitroflamme, per Skalierung ein- und ausgeblendet
  const f = createBuilder();
  for (const rot of [0, Math.PI / 2]) { const q = (x, z) => [Math.cos(rot) * x, Math.sin(rot) * x, z]; f.quad(q(-0.32, 0), q(0.32, 0), q(0.03, -3), q(-0.03, -3), pale, 0.95, 0.95, 0, 0); }
  const flame = new THREE.Mesh(f.build(), glowMaterial()); flame.position.set(0, 0.72, -1.7); flame.visible = false;

  const group = new THREE.Group(), tilt = new THREE.Group(), ground = new THREE.Mesh(g.build(), glowMaterial());
  tilt.add(mesh, flame); group.add(tilt, ground);
  return { group, tilt, flame, ground, mesh };
}
