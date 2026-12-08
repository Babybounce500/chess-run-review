// Eigene Fahrzeugmodelle je Typ: Karosserie als Seitenprofil, Räder, Leuchten. Alle Modelle sind erfunden.
import * as THREE from '../../vendor/three.module.js';
import { createBuilder, col, mat } from './geo.js';

// Seitenprofil (z nach vorn, y nach oben) entlang der Breite gezogen
function profile(points, width, bevel) {
  const s = new THREE.Shape(); points.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2); return g;
}
export const SHAPES = {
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
  // Taxi: Stufenheck mit hohem, aufrechtem Aufbau, Dachschild und Schachbrettband (anders als die Limousine)
  taxi: { width: 1.92, r: 0.4, axle: [1.52, -1.5], lamp: [2.34, -2.37, 0.68, 0.84], sign: 1.76, checker: true,
    lower: [[-2.32, 0.34], [-2.35, 0.97], [-2.2, 1.04], [1.2, 1.02], [2.15, 0.86], [2.35, 0.64], [2.33, 0.34], [1.9, 0.3], [-1.9, 0.3]],
    glass: [[-1.75, 1.02], [-1.5, 1.7], [0.7, 1.7], [1.38, 1.0]], roof: [[-1.58, 1.66], [-1.42, 1.76], [0.6, 1.76], [0.82, 1.66]] },
  van: { width: 2.16, r: 0.45, axle: [1.8, -1.65], lamp: [2.66, -2.71, 0.78, 0.9], cargo: true,
    lower: [[-2.68, 0.42], [-2.7, 1.2], [1.7, 1.2], [2.55, 1.0], [2.68, 0.78], [2.66, 0.42], [2.25, 0.38], [-2.25, 0.38]],
    glass: [[0.95, 1.18], [0.95, 1.98], [1.7, 1.98], [2.4, 1.15]], roof: [[0.9, 1.94], [0.98, 2.08], [1.62, 2.08], [1.82, 1.94]] },
  kompakt: { width: 1.76, r: 0.36, axle: [1.12, -1.1], lamp: [1.78, -1.81, 0.68, 0.84],
    lower: [[-1.76, 0.32], [-1.8, 0.92], [-1.66, 1.0], [0.8, 0.98], [1.6, 0.8], [1.8, 0.6], [1.78, 0.32], [1.4, 0.28], [-1.4, 0.28]],
    glass: [[-1.62, 0.98], [-1.35, 1.54], [0.2, 1.54], [0.95, 0.96]], roof: [[-1.42, 1.5], [-1.26, 1.62], [0.1, 1.62], [0.3, 1.5]] },
  buggy: { width: 1.86, r: 0.47, axle: [1.1, -1.08], lamp: [1.68, -1.71, 0.64, 0.7], open: true,
    lower: [[-1.68, 0.5], [-1.7, 0.92], [-0.9, 0.98], [-0.7, 0.72], [0.55, 0.72], [0.8, 0.96], [1.7, 0.74], [1.68, 0.5], [1.3, 0.42], [-1.3, 0.42]],
    glass: null, roof: null },
  // Supercar „Aurum Vandal“: extrem flacher Keil mit Heckflügel und Mittelstreifen
  hyper: { width: 2.04, r: 0.38, axle: [1.45, -1.4], lamp: [2.31, -2.31, 0.48, 0.62], spoiler: 0.84, stripe: true, wideWheels: true,
    lower: [[-2.28, 0.3], [-2.32, 0.62], [-2.1, 0.84], [-1.0, 0.9], [0.9, 0.8], [1.9, 0.58], [2.3, 0.42], [2.28, 0.28], [1.85, 0.26], [-1.85, 0.26]],
    glass: [[-1.2, 0.88], [-0.55, 1.2], [0.35, 1.2], [1.15, 0.8]], roof: [[-0.7, 1.16], [-0.5, 1.25], [0.2, 1.25], [0.4, 1.16]] },
  // Supercar „Nachtfalke R“: kurzer, breiter Mittelmotor-Flitzer mit hohem Flügel
  super: { width: 1.98, r: 0.39, axle: [1.38, -1.34], lamp: [2.25, -2.26, 0.52, 0.7], spoiler: 0.92, stripe: true, wideWheels: true,
    lower: [[-2.2, 0.3], [-2.25, 0.7], [-2.0, 0.92], [-1.2, 0.98], [0.9, 0.88], [1.9, 0.66], [2.26, 0.46], [2.24, 0.3], [1.8, 0.27], [-1.8, 0.27]],
    glass: [[-1.35, 0.95], [-0.7, 1.3], [0.3, 1.3], [1.1, 0.88]], roof: [[-0.8, 1.26], [-0.6, 1.36], [0.2, 1.36], [0.4, 1.26]] },
  // E-Auto „Voltix Strom“: kurzer Fließheck-Stadtflitzer, grüne Akzente
  volt: { width: 1.82, r: 0.37, axle: [1.28, -1.24], lamp: [2.04, -2.08, 0.72, 0.86], ev: true,
    lower: [[-2.02, 0.32], [-2.06, 0.96], [-1.95, 1.04], [0.9, 1.02], [1.75, 0.84], [2.04, 0.64], [2.02, 0.32], [1.65, 0.28], [-1.65, 0.28]],
    glass: [[-1.95, 1.02], [-1.7, 1.6], [0.3, 1.62], [1.1, 1.0]], roof: [[-1.7, 1.56], [-1.5, 1.66], [0.2, 1.66], [0.4, 1.56]] },
  // E-Auto „Elektra Aero“: lange, glatte Limousine ohne Grill, durchgehendes Lichtband
  aero: { width: 1.94, r: 0.4, axle: [1.6, -1.55], lamp: [2.44, -2.47, 0.64, 0.76], ev: true, bars: true,
    lower: [[-2.44, 0.32], [-2.48, 0.84], [-2.28, 0.98], [1.0, 0.98], [2.1, 0.74], [2.45, 0.54], [2.42, 0.32], [1.95, 0.28], [-1.95, 0.28]],
    glass: [[-1.9, 0.96], [-0.9, 1.42], [0.3, 1.44], [1.4, 0.94]], roof: [[-1.0, 1.38], [-0.8, 1.5], [0.2, 1.5], [0.45, 1.4]] },
  // Cabrio „Sonnenkind“: offener Zweisitzer, nur niedrige Windschutzscheibe
  roadster: { width: 1.88, r: 0.38, axle: [1.3, -1.25], lamp: [2.1, -2.14, 0.66, 0.78], seats: true,
    lower: [[-2.1, 0.32], [-2.14, 0.84], [-1.9, 0.96], [-0.9, 0.98], [-0.62, 0.8], [0.45, 0.8], [0.75, 0.98], [1.8, 0.78], [2.12, 0.58], [2.1, 0.32], [1.7, 0.28], [-1.7, 0.28]],
    glass: [[0.6, 0.96], [0.9, 1.34], [1.02, 1.34], [0.86, 0.96]], roof: null },
  // Geländewagen „Dünenbulle“: hoch, breit, große Räder, Dachgepäckträger
  suv: { width: 2.1, r: 0.5, axle: [1.6, -1.55], lamp: [2.45, -2.47, 0.94, 1.0], rack: 2.06,
    lower: [[-2.42, 0.5], [-2.46, 1.22], [-2.3, 1.32], [1.3, 1.3], [2.2, 1.1], [2.46, 0.88], [2.44, 0.5], [2.0, 0.44], [-2.0, 0.44]],
    glass: [[-2.3, 1.3], [-2.2, 2.0], [0.5, 2.02], [1.35, 1.28]], roof: [[-2.2, 1.96], [-2.1, 2.08], [0.4, 2.08], [0.62, 1.96]] },
  // Oldtimer „Veteran Brummer“: runde Kotflügel, hohe Kabine, Chromstoßstangen
  oldie: { width: 1.92, r: 0.42, axle: [1.4, -1.35], lamp: [2.34, -2.36, 0.76, 0.82], chrome: true,
    lower: [[-2.3, 0.36], [-2.38, 0.8], [-2.22, 1.0], [-1.6, 1.1], [-0.6, 1.02], [0.6, 1.02], [1.4, 1.1], [2.0, 1.02], [2.34, 0.8], [2.32, 0.36], [1.8, 0.3], [-1.8, 0.3]],
    glass: [[-1.45, 1.04], [-1.0, 1.72], [0.2, 1.74], [0.9, 1.02]], roof: [[-1.05, 1.68], [-0.9, 1.8], [0.12, 1.8], [0.3, 1.68]] },
  // Motorräder: schmal, zwei Räder in der Spur
  roller: { bike: 'roller', width: 0.8, r: 0.28, axle: [0.62, -0.62], lamp: [0.53, -1.02, 0.9, 0.62], wheelWidth: 0.14, rider: { hip: [0.9, -0.42], shoulder: [1.48, -0.32], head: [1.7, -0.27], hand: [1.06, 0.52], knee: [0.86, 0.12], foot: [0.4, 0.25], helmet: '#f0a33c' } },
  bike: { bike: 'sport', width: 0.86, r: 0.33, axle: [0.74, -0.72], lamp: [0.99, -1.12, 0.74, 0.92], wheelWidth: 0.2, rider: { hip: [0.98, -0.4], shoulder: [1.38, 0.0], head: [1.55, 0.2], hand: [0.98, 0.4], knee: [0.84, 0.14], foot: [0.42, -0.12], helmet: '#37e6e0' } }
};
// Standardfarben für gekaufte Fahrzeuge ohne gewählten Lack
export const PAINT_DEFAULT = { taxi: '#ffcf3a', hyper: '#e8b83c', super: '#7a5cc4', volt: '#e9e4ee', aero: '#c9d6e6', roadster: '#d6455c', suv: '#6b7a4a', oldie: '#3fb8c9', roller: '#f0a33c', bike: '#1fb8b0' };

const wheelsOf = (S) => {
  if (S.bike) return [[0, S.r, S.axle[0]], [0, S.r, S.axle[1]]];
  const x = S.width / 2 - 0.05; return [[-x, S.r, S.axle[0]], [x, S.r, S.axle[0]], [-x, S.r, S.axle[1]], [x, S.r, S.axle[1]]];
};
const CHROME = '#e4e0ec', EV_GREEN = '#3be08a';

// Gliedmaße als Quader zwischen zwei Punkten
const _from = new THREE.Vector3(), _to = new THREE.Vector3(), _dir = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1), _q = new THREE.Quaternion();
function limb(B, a, b, wx, wy, color) {
  _from.set(...a); _to.set(...b); _dir.subVectors(_to, _from); const len = _dir.length(); if (len < 1e-4) return;
  _q.setFromUnitVectors(_z, _dir.normalize());
  const m = new THREE.Matrix4().compose(_from.clone().add(_to).multiplyScalar(0.5), _q, new THREE.Vector3(1, 1, 1));
  B.add(new THREE.BoxGeometry(wx, wy, len), m, color);
}
// Fahrer: Rumpf, Arme, Beine, Helm (einfacher Körper)
function riderBody(B, R, jacket) {
  const skin = col('#2b2640'), helm = col(R.helmet), dark = col('#17131f');
  limb(B, [0, R.hip[0], R.hip[1]], [0, R.shoulder[0], R.shoulder[1]], 0.34, 0.2, jacket);
  for (const s of [-1, 1]) {
    limb(B, [s * 0.2, R.shoulder[0] - 0.06, R.shoulder[1]], [s * 0.3, R.hand[0], R.hand[1]], 0.1, 0.1, jacket);
    limb(B, [s * 0.12, R.hip[0] - 0.02, R.hip[1]], [s * 0.19, R.knee[0], R.knee[1]], 0.15, 0.15, skin);
    limb(B, [s * 0.19, R.knee[0], R.knee[1]], [s * 0.16, R.foot[0] + 0.06, R.foot[1]], 0.13, 0.13, skin);
  }
  B.add(new THREE.SphereGeometry(0.15, 10, 8), mat(0, R.head[0], R.head[1]), helm);
  B.box(-0.1, R.head[0] - 0.03, R.head[1] + 0.1, 0.1, R.head[0] + 0.06, R.head[1] + 0.165, dark);
}
// Motorrad: Roller (Beinschild, Trittbrett) und Sportmaschine (Verkleidung, Tank, Höcker)
function bikeBody(B, S, paint, dark, rider) {
  const chrome = col(CHROME), glass = col('#22304f');
  if (S.bike === 'roller') {
    B.box(-0.2, 0.26, -0.5, 0.2, 0.36, 0.42, dark);
    B.box(-0.2, 0.36, 0.36, 0.2, 1.0, 0.5, paint);
    B.box(-0.2, 0.38, -1.0, 0.2, 0.76, -0.36, paint);
    B.box(-0.17, 0.76, -0.92, 0.17, 0.84, -0.08, dark);
    B.box(-0.1, 0.3, -0.9, 0.1, 0.4, -0.5, dark);
    B.box(-0.36, 1.02, 0.46, 0.36, 1.08, 0.54, dark);
    B.box(-0.32, 1.08, 0.46, -0.28, 1.34, 0.5, dark); B.box(0.28, 1.08, 0.46, 0.32, 1.34, 0.5, dark);       // Spiegel
    B.box(-0.1, 0.58, 0.4, 0.1, 0.63, 0.92, paint);                                                                // Schutzblech vorn
    for (const x of [-0.09, 0.09]) B.box(x - 0.025, 0.3, 0.58, x + 0.025, 1.0, 0.66, dark);                         // Gabel
    B.box(-0.1, 0.32, -1.02, 0.1, 0.5, -0.9, chrome);
  } else {
    B.box(-0.1, 0.3, -0.5, 0.1, 0.66, 0.5, dark);                                                                   // Motorblock
    B.add(profile([[0.42, 0.5], [0.42, 1.0], [0.78, 0.86], [1.0, 0.64], [0.96, 0.5]], 0.34, 0.05), null, paint);   // Verkleidung
    B.add(profile([[0.5, 1.0], [0.62, 1.24], [0.7, 1.24], [0.64, 0.98]], 0.28, 0.02), null, glass);                // Scheibe
    B.box(-0.15, 0.66, -0.15, 0.15, 0.9, 0.46, paint);                                                              // Tank
    B.box(-0.13, 0.8, -0.62, 0.13, 0.88, -0.14, dark);                                                              // Sitz
    B.add(profile([[-0.1, 0.88], [-0.36, 0.96], [-1.04, 1.04], [-1.14, 0.94], [-0.9, 0.82], [-0.1, 0.8]], 0.24, 0.04), null, paint); // Höcker
    B.box(0.12, 0.3, -1.1, 0.2, 0.4, -0.2, chrome);                                                                 // Auspuff
    B.box(-0.06, 0.34, -0.78, 0.06, 0.42, -0.1, dark);                                                              // Schwinge
    for (const x of [-0.09, 0.09]) limb(B, [x, 0.34, 0.76], [x, 0.98, 0.58], 0.05, 0.05, dark);                  // Gabel
    B.box(-0.34, 0.95, 0.36, 0.34, 1.0, 0.42, dark);                                                                // Lenkstange
  }
  if (rider) riderBody(B, S.rider, col('#2d2a42'));
}

function body(B, S, paint, dark, rider) {
  if (S.bike) return bikeBody(B, S, paint, dark, rider);
  const w = S.width;
  B.add(profile(S.lower, w, 0.09), null, paint);
  if (S.glass) { B.add(profile(S.glass, w - 0.26, 0.05), null, col('#22304f')); if (S.roof) B.add(profile(S.roof, w - 0.4, 0.04), null, paint); }
  if (S.cargo) { B.box(-w / 2 + 0.06, 1.15, -2.64, w / 2 - 0.06, 2.3, 0.82, paint); B.box(-w / 2 + 0.04, 1.5, -2.2, -w / 2 + 0.07, 1.62, 0.4, dark); B.box(w / 2 - 0.07, 1.5, -2.2, w / 2 - 0.04, 1.62, 0.4, dark); }
  if (S.open) {
    for (const x of [-0.78, 0.7]) for (const z of [-0.85, 0.55]) B.box(x, 0.72, z, x + 0.08, 1.72, z + 0.08, dark);
    B.box(-0.78, 1.66, -0.85, 0.78, 1.74, -0.77, dark); B.box(-0.78, 1.66, 0.55, 0.78, 1.74, 0.63, dark); B.box(-0.7, 1.7, -0.85, 0.7, 1.76, 0.63, paint);
    for (const x of [-0.55, 0.15]) B.box(x, 0.68, -0.5, x + 0.4, 1.12, -0.36, dark);
  }
  if (S.seats) {
    for (const x of [-0.5, 0.1]) { B.box(x, 0.76, -0.62, x + 0.4, 0.84, -0.12, dark); B.box(x, 0.8, -0.72, x + 0.4, 1.18, -0.62, dark); }
    for (const x of [-0.42, 0.34]) B.box(x, 0.96, -0.92, x + 0.08, 1.14, -0.82, paint);                           // Überrollbügel
  }
  B.box(-w / 2 - 0.02, 0.28, S.axle[1] + 0.6, -w / 2 + 0.08, 0.46, S.axle[0] - 0.6, dark); B.box(w / 2 - 0.08, 0.28, S.axle[1] + 0.6, w / 2 + 0.02, 0.46, S.axle[0] - 0.6, dark);
  const [front, back] = S.lamp;
  B.box(-w * 0.41, 0.34, front - 0.07, w * 0.41, 0.48, front + 0.05, dark); B.box(-w * 0.43, 0.32, back - 0.01, w * 0.43, 0.48, back + 0.11, dark);
  if (S.spoiler) { const sy = S.spoiler === true ? 0.98 : S.spoiler; for (const x of [-0.9, 0.78]) B.box(x, sy, back + 0.07, x + 0.12, sy + 0.16, back + 0.33, dark); B.box(-0.98, sy + 0.14, back + 0.03, 0.98, sy + 0.21, back + 0.31, paint); }
  if (S.glass && S.roof) for (const x of [-w / 2 - 0.14, w / 2 - 0.02]) B.box(x, S.lower[2][1], S.glass[3][0] - 0.3, x + 0.16, S.lower[2][1] + 0.12, S.glass[3][0] - 0.13, paint);
  if (S.bar) { B.box(-0.7, S.bar[1], -1.7, -0.62, S.bar[1] + 0.12, 0.1, dark); B.box(0.62, S.bar[1], -1.7, 0.7, S.bar[1] + 0.12, 0.1, dark); }
  if (S.rack) {
    for (const x of [-0.78, 0.7]) B.box(x, S.rack, -1.6, x + 0.08, S.rack + 0.09, 0.3, dark);
    for (const z of [-1.5, -0.6, 0.2]) B.box(-0.78, S.rack + 0.04, z, 0.78, S.rack + 0.12, z + 0.07, dark);
  }
  if (S.chrome) {
    const c = col(CHROME);
    B.box(-w * 0.5, 0.36, front - 0.08, w * 0.5, 0.52, front + 0.1, c); B.box(-w * 0.5, 0.36, back - 0.1, w * 0.5, 0.52, back + 0.08, c);
    B.box(-0.42, 0.58, front - 0.04, 0.42, 0.84, front + 0.05, c);
    for (const x of [-0.7, 0.54]) B.box(x, 0.84, front - 0.2, x + 0.16, 1.0, front - 0.04, c);                    // runde Scheinwerfer
    for (const s of [-1, 1]) B.box(s * (w / 2) - 0.02 + (s > 0 ? 0 : 0.0), 0.34, -0.9, s * (w / 2) + 0.06, 0.4, 0.95, c);   // Trittbretter
  }
  for (const [x, , z] of wheelsOf(S)) { const s = Math.sign(x); B.add(new THREE.CylinderGeometry(S.r + 0.07, S.r + 0.07, 0.04, 14), mat(s * (w / 2 - 0.015), S.r + 0.02, z, 0, 0, Math.PI / 2), dark); }
}
function wheel(B, x, y, z, r, S) {
  const wd = (S && S.wheelWidth) || ((S && S.wideWheels) ? 0.36 : 0.3), hub = (S && S.ev) ? EV_GREEN : '#d9d4e4';
  B.add(new THREE.CylinderGeometry(r, r, wd, 12), mat(x, y, z, 0, 0, Math.PI / 2), col('#17131f'));
  B.add(new THREE.CylinderGeometry(r * 0.6, r * 0.6, wd + 0.02, 8), mat(x, y, z, 0, 0, Math.PI / 2), col(hub));
  B.box(x - wd / 2 - 0.02, y - 0.045, z - r * 0.55, x + wd / 2 + 0.02, y + 0.045, z + r * 0.55, col('#6a6478'));
}
function lamps(B, S, y) {
  const [front, back, hf, hb] = S.lamp, w = S.width;
  if (S.bike) {
    B.box(-0.09, hf - 0.07, front - 0.02, 0.09, hf + 0.07, front + 0.03, col('#fff3cf'));
    if (y) B.box(-0.08, hb - 0.05, back - 0.03, 0.08, hb + 0.05, back + 0.02, col('#c0253a'));
    return;
  }
  B.box(-w * 0.41, hf - 0.06, front - 0.02, -w * 0.18, hf + 0.06, front + 0.02, col('#fff3cf')); B.box(w * 0.18, hf - 0.06, front - 0.02, w * 0.41, hf + 0.06, front + 0.02, col('#fff3cf'));
  if (y) { B.box(-w * 0.43, hb - 0.07, back - 0.03, -w * 0.16, hb + 0.07, back + 0.03, col('#c0253a')); B.box(w * 0.16, hb - 0.07, back - 0.03, w * 0.43, hb + 0.07, back + 0.03, col('#c0253a')); }
}
// Taxi: Dachschild und Schachbrettband an den Türen
function taxiDecor(B, S, dark, sign) {
  const y = S.sign, w = S.width;
  B.box(-0.42, y, -0.18, 0.42, y + 0.1, 0.22, dark); B.box(-0.34, y + 0.1, -0.13, 0.34, y + 0.36, 0.17, sign); B.box(-0.27, y + 0.34, -0.08, 0.27, y + 0.4, 0.12, col('#d4a82c'));
  for (const s of [-1, 1]) { const x = s * (w / 2 + 0.006); for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2 === 0) B.box(x - 0.012, 0.66 + j * 0.1, -1.75 + i * 0.26, x + 0.012, 0.76 + j * 0.1, -1.49 + i * 0.26, dark); }
}

export const CAR_COLORS = ['#e9e4ee', '#3fb8c9', '#f0a33c', '#7a5cc4', '#d6455c', '#4a7be0', '#59b87a', '#4a4358'];

// Ein Netz je Typ für viele Fahrzeuge; die Lackfarbe kommt als Instanzfarbe dazu
export function trafficGeometry(type) {
  const S = SHAPES[type] || SHAPES.sport, B = createBuilder(), dark = col('#2a2436');
  body(B, S, [1, 1, 1], dark, false);
  if (S.sign) taxiDecor(B, S, dark, col('#fff2c4'));
  for (const [x, y, z] of wheelsOf(S)) wheel(B, x, y + 0.02, z, S.r, S);
  lamps(B, S, true);
  return B.build();
}

// Eigenes bzw. gefahrenes Fahrzeug: einzelne Räder, Neigung, Bremslicht
export function heroCar(type, paint) {
  const S = SHAPES[type] || SHAPES.wacht, group = new THREE.Group(), lean = new THREE.Group(); group.add(lean);
  const paintMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x886655 });
  const lit = new THREE.MeshLambertMaterial({ vertexColors: true });
  const B = createBuilder(), dark = col('#241c30'); body(B, S, col(paint), dark, !S.bike);
  const w = S.width, cream = col('#fff2e8');
  if (type === 'wacht' || !SHAPES[type]) {
    // Streifen und Zeichen der Wacht
    for (const s of [-1, 1]) { const x = s * (w / 2 + 0.004); B.box(x - 0.012, 0.66, -2.0, x + 0.012, 0.84, 1.7, col('#1f9c97')); B.box(x - 0.016, 0.52, -0.2, x + 0.016, 0.98, 0.14, cream); B.box(x - 0.016, 0.68, -0.38, x + 0.016, 0.82, 0.32, cream); }
  } else if (type === 'sport') { B.box(-0.09, 1.505, -0.72, 0.09, 1.52, 0.16, cream); B.box(-0.09, 0.985, 1.12, 0.09, 1.0, 1.5, cream);
  } else if (S.sign) { taxiDecor(B, S, dark, col('#fff2c4'));
  } else if (S.stripe) {
    // Doppelstreifen über Dach und Haube
    const top = S.roof ? S.roof[1][1] : 1.3;
    for (const x of [-0.2, 0.1]) { B.box(x, top - 0.005, -0.62, x + 0.1, top + 0.012, 0.18, col(type === 'hyper' ? '#1f1a2c' : '#fff2e8')); B.box(x, S.lower[4][1] - 0.01, S.lower[4][0] + 0.2, x + 0.1, S.lower[4][1] + 0.014, S.lower[S.lower.length - 5][0], col(type === 'hyper' ? '#1f1a2c' : '#fff2e8')); }
  } else if (S.ev) {
    // grüner Seitenstreifen und Ladeklappe
    for (const s of [-1, 1]) { const x = s * (w / 2 + 0.005); B.box(x - 0.012, 0.6, S.axle[1] + 0.2, x + 0.012, 0.66, S.axle[0] - 0.1, col(EV_GREEN)); B.box(x - 0.014, 0.78, S.axle[0] + 0.12, x + 0.014, 0.9, S.axle[0] + 0.32, col(EV_GREEN)); }
  }
  lean.add(new THREE.Mesh(B.build(), paintMat));
  const head = createBuilder(); lamps(head, S, false);
  if (!S.bike) head.box(-0.7, 0.34, S.lamp[1] - 0.03, 0.7, 0.38, S.lamp[1] - 0.01, col(S.ev ? EV_GREEN : '#37e6e0'));
  if (S.bar) head.box(-0.5, S.bar[1] + 0.02, -0.32, 0.5, S.bar[1] + 0.16, -0.12, col('#ffb52e'));
  if (S.ev) head.box(-w * 0.42, S.lamp[2] + 0.02, S.lamp[0] - 0.015, w * 0.42, S.lamp[2] + 0.07, S.lamp[0] + 0.02, col('#a8fff0'));
  if (S.sign) head.box(-0.3, S.sign + 0.12, 0.17, 0.3, S.sign + 0.3, 0.19, col('#fff8d6'));
  lean.add(new THREE.Mesh(head.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
  const tail = createBuilder(), [, back, , hb] = S.lamp;
  if (S.bike) tail.box(-0.1, hb - 0.05, back - 0.04, 0.1, hb + 0.05, back + 0.02, [1, 1, 1]);
  else { tail.box(-w * 0.45, hb - 0.07, back - 0.04, -w * 0.14, hb + 0.07, back + 0.03, [1, 1, 1]); tail.box(w * 0.14, hb - 0.07, back - 0.04, w * 0.45, hb + 0.07, back + 0.03, [1, 1, 1]); if (S.bars) tail.box(-w * 0.45, hb - 0.03, back - 0.04, w * 0.45, hb + 0.03, back + 0.03, [1, 1, 1]); }
  const tailMat = new THREE.MeshBasicMaterial({ color: 0x80101e, toneMapped: false }); lean.add(new THREE.Mesh(tail.build(), tailMat));
  const wheelB = createBuilder(); wheel(wheelB, 0, 0, 0, S.r, S); const wheelGeo = wheelB.build();
  const wheels = wheelsOf(S).map(([x, y, z], i) => { const pivot = new THREE.Group(), spin = new THREE.Mesh(wheelGeo, lit); pivot.position.set(x, y + 0.02, z); pivot.add(spin); group.add(pivot); return { pivot, spin, front: z > 0 }; });
  return { group, lean, wheels, tailMat, radius: S.r, leanK: S.bike ? 6 : 1, bike: S.bike || null, riderSpec: S.rider || null };
}
