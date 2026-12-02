// Eigene Fahrzeugmodelle je Typ: Karosserie als Seitenprofil, Räder, Leuchten.
import * as THREE from '../vendor/three.module.js';
import { createBuilder, col, mat } from './geo.js';

// Seitenprofil (z nach vorn, y nach oben) entlang der Breite gezogen
function profile(points, width, bevel) {
  const s = new THREE.Shape(); points.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2); return g;
}
const SHAPES = {
  // Wacht-Auto: geländegängiger Kombi mit Dachträger
  wacht: { width: 1.96, r: 0.41, axle: [1.42, -1.38], lamp: [2.26, -2.29, 0.7, 0.8],
    lower: [[-2.22, 0.36], [-2.26, 0.9], [-2.1, 1.06], [0.9, 1.04], [1.95, 0.86], [2.25, 0.68], [2.23, 0.36], [1.85, 0.32], [-1.85, 0.32]],
    glass: [[-2.02, 1.04], [-1.85, 1.62], [0.35, 1.62], [1.05, 1.02]], roof: [[-1.95, 1.58], [-1.8, 1.7], [0.25, 1.7], [0.48, 1.58]], bar: [-0.55, 1.7] },
  sport: { width: 1.96, r: 0.4, axle: [1.42, -1.38], lamp: [2.26, -2.29, 0.66, 0.78], spoiler: true,
    lower: [[-2.22, 0.34], [-2.26, 0.78], [-2.1, 0.98], [-1.3, 1.02], [0.95, 0.96], [2.0, 0.76], [2.27, 0.58], [2.24, 0.34], [1.85, 0.3], [-1.85, 0.3]],
    glass: [[-1.55, 0.98], [-0.8, 1.44], [0.22, 1.44], [1.08, 0.94]], roof: [[-0.92, 1.4], [-0.72, 1.5], [0.16, 1.5], [0.34, 1.4]] },
  limo: { width: 1.92, r: 0.4, axle: [1.52, -1.5], lamp: [2.34, -2.37, 0.68, 0.84],
    lower: [[-2.32, 0.34], [-2.35, 0.95], [-2.2, 1.02], [1.2, 1.0], [2.15, 0.82], [2.35, 0.62], [2.33, 0.34], [1.9, 0.3], [-1.9, 0.3]],
    glass: [[-1.55, 1.0], [-1.0, 1.52], [0.55, 1.52], [1.3, 0.98]], roof: [[-1.08, 1.48], [-0.92, 1.58], [0.46, 1.58], [0.66, 1.48]] },
  van: { width: 2.16, r: 0.45, axle: [1.8, -1.65], lamp: [2.66, -2.71, 0.78, 0.9], cargo: true,
    lower: [[-2.68, 0.42], [-2.7, 1.2], [1.7, 1.2], [2.55, 1.0], [2.68, 0.78], [2.66, 0.42], [2.25, 0.38], [-2.25, 0.38]],
    glass: [[0.95, 1.18], [0.95, 1.98], [1.7, 1.98], [2.4, 1.15]], roof: [[0.9, 1.94], [0.98, 2.08], [1.62, 2.08], [1.82, 1.94]] },
  kompakt: { width: 1.76, r: 0.36, axle: [1.12, -1.1], lamp: [1.78, -1.81, 0.68, 0.84],
    lower: [[-1.76, 0.32], [-1.8, 0.92], [-1.66, 1.0], [0.8, 0.98], [1.6, 0.8], [1.8, 0.6], [1.78, 0.32], [1.4, 0.28], [-1.4, 0.28]],
    glass: [[-1.62, 0.98], [-1.35, 1.54], [0.2, 1.54], [0.95, 0.96]], roof: [[-1.42, 1.5], [-1.26, 1.62], [0.1, 1.62], [0.3, 1.5]] },
  buggy: { width: 1.86, r: 0.47, axle: [1.1, -1.08], lamp: [1.68, -1.71, 0.64, 0.7], open: true,
    lower: [[-1.68, 0.5], [-1.7, 0.92], [-0.9, 0.98], [-0.7, 0.72], [0.55, 0.72], [0.8, 0.96], [1.7, 0.74], [1.68, 0.5], [1.3, 0.42], [-1.3, 0.42]],
    glass: null, roof: null }
};
const wheelsOf = (S) => { const x = S.width / 2 - 0.05; return [[-x, S.r, S.axle[0]], [x, S.r, S.axle[0]], [-x, S.r, S.axle[1]], [x, S.r, S.axle[1]]]; };

function body(B, S, paint, dark) {
  const w = S.width;
  B.add(profile(S.lower, w, 0.09), null, paint);
  if (S.glass) { B.add(profile(S.glass, w - 0.26, 0.05), null, col('#22304f')); B.add(profile(S.roof, w - 0.4, 0.04), null, paint); }
  if (S.cargo) { B.box(-w / 2 + 0.06, 1.15, -2.64, w / 2 - 0.06, 2.3, 0.82, paint); B.box(-w / 2 + 0.04, 1.5, -2.2, -w / 2 + 0.07, 1.62, 0.4, dark); B.box(w / 2 - 0.07, 1.5, -2.2, w / 2 - 0.04, 1.62, 0.4, dark); }
  if (S.open) {
    for (const x of [-0.78, 0.7]) for (const z of [-0.85, 0.55]) B.box(x, 0.72, z, x + 0.08, 1.72, z + 0.08, dark);
    B.box(-0.78, 1.66, -0.85, 0.78, 1.74, -0.77, dark); B.box(-0.78, 1.66, 0.55, 0.78, 1.74, 0.63, dark); B.box(-0.7, 1.7, -0.85, 0.7, 1.76, 0.63, paint);
    for (const x of [-0.55, 0.15]) B.box(x, 0.68, -0.5, x + 0.4, 1.12, -0.36, dark);
  }
  B.box(-w / 2 - 0.02, 0.28, S.axle[1] + 0.6, -w / 2 + 0.08, 0.46, S.axle[0] - 0.6, dark); B.box(w / 2 - 0.08, 0.28, S.axle[1] + 0.6, w / 2 + 0.02, 0.46, S.axle[0] - 0.6, dark);
  const [front, back] = S.lamp;
  B.box(-w * 0.41, 0.34, front - 0.07, w * 0.41, 0.48, front + 0.05, dark); B.box(-w * 0.43, 0.32, back - 0.01, w * 0.43, 0.48, back + 0.11, dark);
  if (S.spoiler) { for (const x of [-0.9, 0.78]) B.box(x, 0.98, -2.22, x + 0.12, 1.14, -1.96, dark); B.box(-0.98, 1.12, -2.26, 0.98, 1.19, -1.98, paint); }
  if (S.glass) for (const x of [-w / 2 - 0.14, w / 2 - 0.02]) B.box(x, S.lower[2][1], S.glass[3][0] - 0.3, x + 0.16, S.lower[2][1] + 0.12, S.glass[3][0] - 0.13, paint);
  if (S.bar) { B.box(-0.7, S.bar[1], -1.7, -0.62, S.bar[1] + 0.12, 0.1, dark); B.box(0.62, S.bar[1], -1.7, 0.7, S.bar[1] + 0.12, 0.1, dark); }
  for (const [x, , z] of wheelsOf(S)) { const s = Math.sign(x); B.add(new THREE.CylinderGeometry(S.r + 0.07, S.r + 0.07, 0.04, 14), mat(s * (w / 2 - 0.015), S.r + 0.02, z, 0, 0, Math.PI / 2), dark); }
}
function wheel(B, x, y, z, r) {
  B.add(new THREE.CylinderGeometry(r, r, 0.3, 12), mat(x, y, z, 0, 0, Math.PI / 2), col('#17131f'));
  B.add(new THREE.CylinderGeometry(r * 0.6, r * 0.6, 0.32, 8), mat(x, y, z, 0, 0, Math.PI / 2), col('#d9d4e4'));
  B.box(x - 0.17, y - 0.045, z - r * 0.55, x + 0.17, y + 0.045, z + r * 0.55, col('#6a6478'));
}
function lamps(B, S, y) {
  const [front, back, hf, hb] = S.lamp, w = S.width;
  B.box(-w * 0.41, hf - 0.06, front - 0.02, -w * 0.18, hf + 0.06, front + 0.02, col('#fff3cf')); B.box(w * 0.18, hf - 0.06, front - 0.02, w * 0.41, hf + 0.06, front + 0.02, col('#fff3cf'));
  if (y) { B.box(-w * 0.43, hb - 0.07, back - 0.03, -w * 0.16, hb + 0.07, back + 0.03, col('#c0253a')); B.box(w * 0.16, hb - 0.07, back - 0.03, w * 0.43, hb + 0.07, back + 0.03, col('#c0253a')); }
}

export const CAR_COLORS = ['#e9e4ee', '#3fb8c9', '#f0a33c', '#7a5cc4', '#d6455c', '#4a7be0', '#59b87a', '#4a4358'];

// Ein Netz je Typ für viele Fahrzeuge; die Lackfarbe kommt als Instanzfarbe dazu
export function trafficGeometry(type) {
  const S = SHAPES[type] || SHAPES.sport, B = createBuilder(), dark = col('#2a2436');
  body(B, S, [1, 1, 1], dark);
  if (type === 'taxi') { B.box(-0.42, 1.58, -0.18, 0.42, 1.68, 0.22, dark); B.box(-0.34, 1.68, -0.13, 0.34, 1.94, 0.17, col('#fff2c4')); B.box(-0.27, 1.92, -0.08, 0.27, 1.96, 0.12, col('#d4a82c')); }
  for (const [x, y, z] of wheelsOf(S)) wheel(B, x, y + 0.02, z, S.r);
  lamps(B, S, true);
  return B.build();
}

// Eigenes bzw. gefahrenes Fahrzeug: einzelne Räder, Neigung, Bremslicht
export function heroCar(type, paint) {
  const S = SHAPES[type] || SHAPES.wacht, group = new THREE.Group(), lean = new THREE.Group(); group.add(lean);
  const paintMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x886655 });
  const lit = new THREE.MeshLambertMaterial({ vertexColors: true });
  const B = createBuilder(), dark = col('#241c30'); body(B, S, col(paint), dark);
  if (type === 'wacht' || !SHAPES[type]) {
    // Streifen und Zeichen der Wacht
    for (const s of [-1, 1]) { const x = s * (S.width / 2 + 0.004); B.box(x - 0.012, 0.66, -2.0, x + 0.012, 0.84, 1.7, col('#1f9c97')); B.box(x - 0.016, 0.52, -0.2, x + 0.016, 0.98, 0.14, col('#fff2e8')); B.box(x - 0.016, 0.68, -0.38, x + 0.016, 0.82, 0.32, col('#fff2e8')); }
  } else if (type === 'sport') { B.box(-0.09, 1.505, -0.72, 0.09, 1.52, 0.16, col('#fff2e8')); B.box(-0.09, 0.985, 1.12, 0.09, 1.0, 1.5, col('#fff2e8')); }
  lean.add(new THREE.Mesh(B.build(), paintMat));
  const head = createBuilder(); lamps(head, S, false); head.box(-0.7, 0.34, S.lamp[1] - 0.03, 0.7, 0.38, S.lamp[1] - 0.01, col('#37e6e0'));
  if (S.bar) head.box(-0.5, S.bar[1] + 0.02, -0.32, 0.5, S.bar[1] + 0.16, -0.12, col('#ffb52e'));
  lean.add(new THREE.Mesh(head.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
  const tail = createBuilder(), [, back, , hb] = S.lamp, w = S.width;
  tail.box(-w * 0.45, hb - 0.07, back - 0.04, -w * 0.14, hb + 0.07, back + 0.03, [1, 1, 1]); tail.box(w * 0.14, hb - 0.07, back - 0.04, w * 0.45, hb + 0.07, back + 0.03, [1, 1, 1]);
  const tailMat = new THREE.MeshBasicMaterial({ color: 0x80101e, toneMapped: false }); lean.add(new THREE.Mesh(tail.build(), tailMat));
  const wheelB = createBuilder(); wheel(wheelB, 0, 0, 0, S.r); const wheelGeo = wheelB.build();
  const wheels = wheelsOf(S).map(([x, y, z], i) => { const pivot = new THREE.Group(), spin = new THREE.Mesh(wheelGeo, lit); pivot.position.set(x, y + 0.02, z); pivot.add(spin); group.add(pivot); return { pivot, spin, front: i < 2 }; });
  return { group, lean, wheels, tailMat, radius: S.r };
}
