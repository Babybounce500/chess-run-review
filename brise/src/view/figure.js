// Figurenbaukasten nach dem Säbelduell: runde Körper aus gedrehten Formen, Hut, Mantel, Gesicht.
// Dazu Mimik, Gesten, Gehen und Leerlauf. Das Aussehen kommt als Daten aus content/figures.js.
import * as THREE from '../../vendor/three.module.js';
import { add, group, turned, ball, cyl, box, torus, limb, mat, gold, merge, shadow } from './geo.js';
import { compassModel, pinModel, saberModel } from './props.js';

const keep = (o) => { o.userData.keep = true; return o; };

function build(look) {
  const ghost = look.ghost ? { transparent: true, opacity: 0.62, emissive: 0x1f6a60 } : {};
  const m = (c, o = {}) => mat(c, { ...o, ...ghost });
  const skin = m(look.skin), coat = m(look.coat), shirt = m(look.shirt), pants = m(look.pants), boot = m(0x1d1410, { roughness: 0.5 }), hair = m(look.hair), au = look.ghost ? m(0xbff8e4) : gold();
  const white = m(0xf6f1ea), dark = m(0x241a20), lip = m(0x6e2630);
  const belly = look.belly || 1, root = group(null), body = group(root), hips = group(body, 0, 0.98), chest = group(hips, 0, 0.06);
  add(hips, ball(0.2 * belly, 0.13, 0.15 * belly), pants);
  // Rumpf: Hemd, offener Mantel mit Schößen, Schärpe, Knöpfe
  add(chest, turned([[0.001, 0], [0.17, 0.02], [0.18, 0.16], [0.24, 0.36], [0.25, 0.46], [0.16, 0.54], [0.07, 0.58], [0.001, 0.59]], 18, 0.68), coat).scale.set(1 + (belly - 1) * 0.5, 1, 1);
  add(chest, new THREE.LatheGeometry([[0.176, 0.04], [0.185, 0.16], [0.246, 0.36], [0.255, 0.46], [0.165, 0.545]].map(([r, y]) => new THREE.Vector2(r * 1.02, y)), 8, -0.34, 0.68).scale(1, 1, 0.69), shirt).scale.set(1 + (belly - 1) * 0.5, 1, 1);
  if (belly > 1.05) add(chest, ball(0.17 * belly, 0.16, 0.13 * belly), look.apron ? m(look.apron) : shirt, 0, 0.12, 0.03);
  // Lederschürze (ohne Rock)
  if (look.apron && !look.skirt) { const a = m(look.apron, { side: THREE.DoubleSide }); add(hips, new THREE.CylinderGeometry(0.235 * belly, 0.36 * belly, 0.62, 12, 1, true, -0.8, 1.6), a, 0, -0.27, 0.015).scale.z = 0.86; add(chest, box(0.24, 0.3, 0.025), a, 0, 0.2, 0.19); for (const s of [-1, 1]) add(chest, box(0.03, 0.26, 0.02), a, s * 0.1, 0.42, 0.165).rotation.set(-0.35, 0, s * 0.25); }
  add(chest, turned([[0.19 * belly, -0.02], [0.185 * belly, 0.1]], 18, 0.76), m(look.sash));
  if (look.skirt) {
    add(hips, turned([[0.46, -0.92], [0.4, -0.78], [0.28, -0.35], [0.2 * belly, 0.02]], 20, 0.85), m(look.skirt, { side: THREE.DoubleSide }));
    if (look.apron) add(hips, new THREE.CylinderGeometry(0.2 * belly, 0.405, 0.74, 12, 1, true, -0.65, 1.3), m(look.apron, { side: THREE.DoubleSide }), 0, -0.35, 0.012).scale.z = 0.88;
  } else {
    const tails = add(hips, new THREE.CylinderGeometry(0.2 * belly, 0.34 * belly, 0.5, 18, 1, true, 0.55, Math.PI * 2 - 1.1), m(look.coat, { side: THREE.DoubleSide }), 0, -0.2); tails.scale.z = 0.8;
  }
  if (look.buttons !== false) for (let i = 0; i < 3; i++) for (const s of [-1, 1]) add(chest, ball(0.016, 0.016, 0.016, 8), au, s * 0.095 * (1 + (belly - 1) * 0.5), 0.14 + i * 0.1, 0.155 + i * 0.008);
  for (const s of [-1, 1]) add(chest, ball(0.115, 0.09, 0.125), coat, s * 0.23, 0.43, 0);

  // Kopf mit beweglichem Gesicht
  const head = group(chest, 0, 0.62), skull = group(head, 0, 0);
  head.scale.setScalar(1.12 * (look.headSize || 1));
  add(head, cyl(0.065, 0.075, 0.13), skin, 0, 0.02);
  add(skull, ball(0.135, 0.16, 0.14, 18), skin, 0, 0.18);
  add(skull, ball(0.1, 0.08, 0.1), skin, 0, 0.11, 0.03);
  add(skull, ball(0.024, 0.035, 0.032), skin, 0, 0.148, 0.142);
  const face = { eyes: [], pupils: [], brows: [] };
  for (const s of [-1, 1]) {
    add(skull, ball(0.025, 0.038, 0.025, 8), skin, s * 0.135, 0.17, 0);
    const eye = keep(group(head, s * 0.05, 0.19, 0.124)); add(eye, ball(0.027, 0.022, 0.014, 10), white);
    const pupil = keep(add(eye, ball(0.012, 0.013, 0.007, 8), dark, -s * 0.001, -0.001, 0.012)); face.eyes.push(eye); face.pupils.push(pupil);
    const brow = keep(add(head, box(0.058, 0.014, 0.02), hair, s * 0.052, 0.228, 0.134)); brow.userData.side = s; face.brows.push(brow);
  }
  if (look.freckles) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) add(skull, ball(0.005, 0.005, 0.004, 6), m(0xa8603a), s * (0.062 + i * 0.016), 0.15 - (i % 2) * 0.012, 0.13 - i * 0.007);
  // Mund: Lächeln/Schmollen als Bogen, offen als dunkle Öffnung
  const mz = look.beard ? 0.15 : 0.136, my = look.beard ? 0.1 : 0.095;
  face.smile = keep(add(head, torus(0.034, 0.0065, 12, Math.PI), lip, 0, my, mz));
  face.open = keep(add(head, ball(0.026, 0.02, 0.012, 10), m(0x3a0f16), 0, my - 0.006, mz));
  if (look.beard) {
    const long = look.beard === 'lang';
    add(skull, ball(0.11, long ? 0.15 : 0.085, 0.095), hair, 0, long ? -0.01 : 0.045, 0.048);
    for (const s of [-1, 1]) add(skull, ball(0.055, 0.018, 0.028, 8), hair, s * 0.043, 0.122, 0.14).rotation.z = -s * 0.25;
    if (long) for (let i = -2; i <= 2; i++) add(skull, ball(0.03, 0.09, 0.03, 8), hair, i * 0.04, -0.1 + Math.abs(i) * 0.03, 0.08);
  }
  // Augenklappe: ein großer Messingknopf (Joris „Knopfauge“)
  if (look.patch) {
    const boot2 = m(0x1d1410);
    add(skull, ball(0.037, 0.034, 0.012), au, 0.05, 0.19, 0.145);
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(skull, ball(0.0055, 0.0055, 0.004, 6), boot2, 0.05 + dx * 0.01, 0.19 + dy * 0.009, 0.157);
    const band = add(skull, torus(0.141, 0.006, 30), boot2, 0, 0.215, 0); band.rotation.set(Math.PI / 2, 0.3, 0);
  }
  if (look.hat === 'glatze') { for (const s of [-1, 1]) add(skull, ball(0.03, 0.06, 0.07, 8), hair, s * 0.122, 0.17, -0.035); add(skull, ball(0.11, 0.06, 0.05, 10), hair, 0, 0.13, -0.095); add(skull, ball(0.022, 0.014, 0.014, 6), m(0xf0c8a8), 0.03, 0.325, 0.045); }
  else { add(skull, new THREE.SphereGeometry(0.148, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).rotateX(-0.45), hair, 0, 0.19, -0.012); add(skull, ball(0.12, 0.14, 0.09), hair, 0, 0.14, -0.065); }
  // Kopfbedeckung
  if (look.hat === 'dreispitz') {
    const hm = m(look.hatColor), hat = group(skull, 0, 0.315, -0.005);
    add(hat, cyl(0.27, 0.27, 0.022, 3), hm); add(hat, ball(0.135, 0.1, 0.135), hm, 0, 0.03); add(hat, torus(0.137, 0.012, 24).rotateX(Math.PI / 2), au, 0, 0.025);
    if (look.feather) add(hat, ball(0.025, 0.16, 0.05, 8), m(look.feather), 0.13, 0.13, -0.05).rotation.z = -0.6;
  } else if (look.hat === 'muetze') {
    const hm = m(look.hatColor), hat = group(skull, 0, 0.3, 0); hat.rotation.x = -0.12;
    add(hat, cyl(0.17, 0.142, 0.1, 18), hm, 0, 0.03); add(hat, cyl(0.146, 0.146, 0.035, 18), au, 0, -0.012);
    add(hat, ball(0.12, 0.012, 0.09), boot, 0, -0.03, 0.12); add(hat, ball(0.028, 0.028, 0.012), au, 0, 0.035, 0.158);
  } else if (look.hat === 'tuch') {
    const hm = m(look.hatColor);
    add(skull, new THREE.SphereGeometry(0.154, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.42).rotateX(-0.2), hm, 0, 0.212, -0.008);
    add(skull, ball(0.032, 0.09, 0.032, 8), hm, -0.07, 0.15, -0.165).rotation.x = 0.5;
    add(skull, ball(0.04, 0.04, 0.04, 8), hm, -0.02, 0.24, -0.15);
    for (let i = -2; i <= 2; i++) add(skull, ball(0.026, 0.05, 0.026, 8), hair, i * 0.04, 0.275, 0.108 - Math.abs(i) * 0.012).rotation.z = i * 0.35;
  } else if (look.hat === 'peruecke') {
    for (const [x, y, z, r] of [[0, 0.37, -0.01, 0.12], [-0.09, 0.33, 0.01, 0.08], [0.09, 0.33, 0.01, 0.08], [0, 0.47, -0.03, 0.09], [-0.15, 0.22, -0.02, 0.07], [0.15, 0.22, -0.02, 0.07], [-0.16, 0.11, -0.01, 0.055], [0.16, 0.11, -0.01, 0.055]]) add(skull, ball(r, r, r, 10), hair, x, y, z);
    add(skull, cyl(0.05, 0.058, 0.045, 10), au, 0, 0.56, -0.03); for (let i = 0; i < 5; i++) add(skull, ball(0.013, 0.022, 0.013, 6), au, Math.cos(i * 1.257) * 0.045, 0.595, -0.03 + Math.sin(i * 1.257) * 0.045);
  } else if (look.hat === 'dutt') {
    add(skull, ball(0.095, 0.09, 0.095), hair, 0, 0.37, -0.04);
    add(skull, torus(0.07, 0.016, 16).rotateX(Math.PI / 2), m(look.sash), 0, 0.32, -0.035);
    for (const s of [-1, 1]) { add(skull, ball(0.055, 0.1, 0.07, 10), hair, s * 0.115, 0.22, -0.02); add(skull, ball(0.016, 0.016, 0.016, 8), au, s * 0.145, 0.12, 0.01); }
  }
  const arm = (s) => {
    const sh = group(chest, s * (0.27 + (belly - 1) * 0.12), 0.43), el = group(sh, 0, -0.3), wrist = group(el, 0, -0.27);
    add(sh, limb(0.078, 0.062, 0.3), coat); add(el, limb(0.064, 0.048, 0.24), coat);
    add(el, cyl(0.07, 0.056, 0.08, 12), m(look.sash), 0, -0.22);
    add(wrist, ball(0.047, 0.066, 0.05), skin, 0, -0.04); add(wrist, ball(0.018, 0.034, 0.018, 8), skin, -s * 0.035, -0.025, 0.025);
    return { sh, el, wrist };
  };
  const arms = [arm(-1), arm(1)]; // 0 = rechte Hand der Figur, 1 = linke
  const leg = (s) => { const hp = group(hips, s * 0.11, -0.04), kn = group(hp, 0, -0.45); add(hp, limb(0.11, 0.08, 0.45), pants); add(kn, limb(0.085, 0.062, 0.4), boot); add(kn, cyl(0.108, 0.088, 0.12, 12), boot, 0, -0.07); add(kn, ball(0.085, 0.06, 0.15), boot, 0, -0.44, 0.05); return { hp, kn }; };
  const legs = [leg(-1), leg(1)];
  // Gleiche Materialien je Gelenk zusammenfassen
  for (const g of [skull, chest, hips, head, ...arms.flatMap((a) => [a.sh, a.el, a.wrist]), ...legs.flatMap((l) => [l.hp, l.kn])]) merge(g, false);
  merge(skull, true);
  return { root, body, hips, chest, head, skull, face, arms, legs };
}

/* ---------- Haltungen ----------
   r/l = Arm [Schulter x, y, z, Ellbogen x]; c = Brust [x, y, z]; h = Kopf [x, y, z]; y = Hüfthöhe; k = Knie; lean = Körper vor */
const REST = { r: [0.05, 0, -0.12, -0.18], l: [0.05, 0, 0.12, -0.18], c: [0, 0, 0], h: [0, 0, 0], w: [0, 0], y: 0, k: 0, lean: 0, f: 0 };
const P = (o) => ({ ...REST, ...o });
const sin = Math.sin, cos = Math.cos;
// Fechthaltungen aus dem Säbelduell: Säbelarm r, Handgelenk w, Brustdrehung c, Ausfallschritt f
const fence = (r, w, c, f, y = 0) => P({ r, w, c: [c[0], c[1], 0], h: [-c[0] * 0.5, -c[1] * 0.75, 0], l: [0.55, 0, 0.55, -1.25], f, y: -y * 0.42 - 0.05 });
const FENCE = {
  wache: fence([-0.75, 0, -0.15, -1.0], [0.35, 0], [0.08, 0.35], 0.55),
  hochAus: fence([-3.0, 0, -0.25, -0.55], [-0.5, 0], [-0.18, 0.5], 0.5),
  hochSchlag: fence([-1.05, 0, 0.1, -0.12], [0.5, 0], [0.42, -0.15], 0.85, 0.1),
  mitteAus: fence([-1.2, -1.15, -0.75, -1.05], [0.9, -0.3], [0.05, 1.0], 0.55),
  mitteSchlag: fence([-1.45, 0.75, 0.25, -0.2], [1.2, 0.2], [0.15, -0.65], 0.8, 0.1),
  stichAus: fence([0.15, 0, -0.35, -1.9], [1.5, 0], [0.1, 0.8], 0.5, 0.1),
  stichSchlag: fence([-1.6, 0, 0.05, -0.02], [1.5, 0], [0.25, -0.35], 1.05, 0.22),
  paradeHoch: fence([-2.45, -0.3, 0.15, -0.9], [0.45, 1.45], [-0.08, 0.15], 0.55, 0.05),
  paradeMitte: fence([-1.0, -0.65, -0.45, -1.35], [-0.75, 0.15], [0.02, 0.55], 0.55, 0.04),
  getroffen: fence([0.1, 0, -0.9, -0.5], [0.2, 0], [-0.45, 0.3], 0.45, 0.06),
  sieg: fence([-2.95, 0, -0.2, -0.15], [0.15, 0], [-0.1, 0.1], 0.2)
};
export const LINES = ['hoch', 'mitte', 'stich'];
// Gesten: dauer in Sekunden, pose(t, k) mit k = 0..1
const GESTURES = {
  zeigen: [1.5, () => P({ r: [-1.45, 0, -0.1, -0.05], c: [0.08, -0.12, 0] })],
  zucken: [1.2, () => P({ r: [-0.25, 0, -0.7, -1.5], l: [-0.25, 0, 0.7, -1.5], h: [0, 0, 0.18], c: [-0.06, 0, 0] })],
  reden1: [1.4, (t) => P({ r: [-0.55 - sin(t * 7) * 0.2, 0, -0.35, -1.2 - sin(t * 5) * 0.25] })],
  reden2: [1.4, (t) => P({ l: [-0.4, 0, 0.45 + sin(t * 6) * 0.15, -1.35], r: [-0.4, 0, -0.45 - sin(t * 6) * 0.15, -1.35] })],
  greifen: [1.0, (t, k) => P({ r: [-1.35, 0, -0.05, -0.25], c: [0.25 * sin(k * Math.PI), -0.15, 0] })],
  buecken: [1.1, (t, k) => P({ r: [-0.9, 0, -0.1, -0.15], c: [1.0 * sin(k * Math.PI), 0, 0], y: -0.22 * sin(k * Math.PI), k: 0.9 * sin(k * Math.PI), h: [-0.3, 0, 0] })],
  schlagen: [1.1, (t, k) => (k < 0.45 ? P({ r: [-2.9, 0, -0.25, -0.5], l: [-2.6, 0, 0.1, -0.7], c: [-0.2, 0, 0], h: [-0.25, 0, 0] }) : P({ r: [-1.7, 0, 0, -0.05], l: [-1.4, 0, 0.1, -0.4], c: [0.25, 0, 0] }))],
  angeln: [2.2, (t) => P({ r: [-1.05 + sin(t * 5) * 0.12, 0, -0.1, -0.35], l: [-0.85, -0.2, 0.05, -0.9], c: [0.22, 0, 0], h: [0.3, 0, 0] })],
  kompass: [2.4, () => P({ r: [-0.75, 0.15, -0.05, -1.05], h: [0.28, -0.15, 0], c: [0.05, -0.1, 0] })],
  jonglieren: [5.5, (t) => P({ r: [-0.55 + sin(t * 6) * 0.22, 0, -0.18, -1.25 - sin(t * 6) * 0.2], l: [-0.55 - sin(t * 6) * 0.22, 0, 0.18, -1.25 + sin(t * 6) * 0.2], h: [-0.18 - cos(t * 6) * 0.08, sin(t * 3) * 0.22, 0] })],
  jonglieren_stein: [4, (t) => P({ r: [-0.5 + sin(t * 8) * 0.25, 0, -0.2, -1.25], h: [-0.3, -0.1, 0] })],
  erschrecken: [1.4, () => P({ r: [-1.7, 0, -0.6, -1.0], l: [-1.7, 0, 0.6, -1.0], c: [-0.28, 0, 0], h: [-0.15, 0, 0], y: 0.03 })],
  staunen: [1.6, () => P({ r: [-0.5, 0, -0.5, -0.7], l: [-0.5, 0, 0.5, -0.7], h: [-0.35, 0, 0] })],
  jubeln: [1.8, (t) => P({ r: [-2.85, 0, -0.35, -0.2], l: [-2.85, 0, 0.35, -0.2], y: Math.abs(sin(t * 9)) * 0.08, h: [-0.2, 0, 0] })],
  niesen: [1.5, (t, k) => (k < 0.5 ? P({ h: [-0.55 * k * 2, 0, 0], c: [-0.25 * k * 2, 0, 0], r: [-0.6, 0, -0.2, -1.4] }) : P({ h: [0.55, 0, 0], c: [0.5, 0, 0], r: [-1.3, 0.4, 0, -1.9] }))],
  haemmern: [2.0, (t) => (sin(t * 8) > 0 ? P({ r: [-2.5, 0, -0.2, -0.9], c: [-0.1, 0, 0] }) : P({ r: [-0.8, 0, -0.1, -0.5], c: [0.22, 0, 0], h: [0.2, 0, 0] }))],
  polieren: [2.4, (t) => P({ r: [-1.1 + cos(t * 11) * 0.16, sin(t * 11) * 0.3, 0.05, -0.7], c: [0.25, 0, 0], h: [0.25, 0, 0] })],
  ausholen_hoch: [3.5, () => FENCE.hochAus], ausholen_mitte: [3.5, () => FENCE.mitteAus], ausholen_stich: [3.5, () => FENCE.stichAus],
  schlag_hoch: [0.75, () => FENCE.hochSchlag], schlag_mitte: [0.75, () => FENCE.mitteSchlag], schlag_stich: [0.75, () => FENCE.stichSchlag],
  parade_hoch: [0.7, () => FENCE.paradeHoch], parade_mitte: [0.7, () => FENCE.paradeMitte], parade_stich: [0.7, () => FENCE.paradeMitte],
  getroffen: [0.8, () => FENCE.getroffen], fechtsieg: [2.4, () => FENCE.sieg],
  kratzen: [2.2, (t) => P({ r: [-2.35, 0, -0.35, -1.75 + sin(t * 14) * 0.18], h: [0.12, 0, -0.14] })],
  bauch: [2.4, (t) => P({ r: [-0.5 + sin(t * 4) * 0.06, 0.35, 0.05, -1.55], l: [-0.5 - sin(t * 4) * 0.06, -0.35, -0.05, -1.55], c: [-0.08, 0, 0] })],
  umsehen: [3, (t, k) => P({ h: [0, sin(k * Math.PI * 2) * 0.7, 0], c: [0, sin(k * Math.PI * 2) * 0.2, 0] })],
  wippen: [3, (t) => P({ y: Math.abs(sin(t * 5)) * 0.045, r: [0.35, 0, -0.18, -0.3], l: [0.35, 0, 0.18, -0.3], h: [0, 0, sin(t * 2.5) * 0.15] })],
  putzen: [3.4, (t) => P({ r: [-0.85 + cos(t * 8) * 0.12, sin(t * 8) * 0.25, 0.05, -1.15], l: [-0.7, -0.2, 0.05, -1.25], h: [0.25, 0, 0] })],
  huefte: [3, () => P({ r: [0.15, 0, -0.75, -1.5], l: [0.15, 0, 0.75, -1.5], h: [0, 0, 0.1] })]
};
export const GESTURE_NAMES = Object.keys(GESTURES);

const MOODS = { neutral: { brow: 0.04, y: 0.228, smile: 0.35 }, froh: { brow: -0.06, y: 0.236, smile: 1 }, sauer: { brow: 0.42, y: 0.222, smile: -0.8 }, erschrocken: { brow: -0.28, y: 0.248, smile: -0.2, wide: 1.35 }, traurig: { brow: -0.34, y: 0.228, smile: -0.9 }, listig: { brow: 0.22, y: 0.232, smile: 0.9, wide: 0.7 } };

const lerp = (a, b, k) => a + (b - a) * k;

export function createFigure(look, id) {
  const f = build(look), scale = look.scale || 1;
  f.root.scale.setScalar(scale);
  shadow(f.root, 0.45 * (look.belly || 1), 0.36);
  // Dinge in der Hand bzw. im Haar
  const compass = compassModel(); compass.visible = false; compass.userData.keep = true; f.chest.add(compass); compass.traverse((o) => { o.userData.noHit = true; });
  let pin = null;
  if (look.pin) { pin = pinModel(); pin.position.set(0.06, 0.42, 0.02); pin.rotation.set(0.2, 0.3, -0.9); f.skull.add(pin); }
  const swords = { stahl: saberModel(false), holz: saberModel(true) };
  for (const s of Object.values(swords)) { s.position.set(0, -0.05, 0.01); s.scale.setScalar(1.05); s.visible = false; f.arms[0].wrist.add(s); s.traverse((o) => { o.userData.noHit = true; }); }
  const cur = structuredClone(REST);
  const st = { weapon: null, t: (id.length * 1.7) % 6, gesture: null, gt: 0, mood: look.brow > 0.05 ? 'sauer' : 'neutral', baseMood: 'neutral', moodT: 0, talk: 0, walk: 0, phase: 0, blink: 1, nextIdle: 3 + (id.length % 4), idles: [] };
  st.mood = st.baseMood;
  const api = {
    id, look, root: f.root, parts: f, scale, pin, compass,
    height: 2.0 * scale,
    gesture(name) { if (GESTURES[name]) { st.gesture = name; st.gt = 0; } },
    stop() { st.gesture = null; },
    get current() { return st.gesture; },
    mood(name, seconds = 6) { if (MOODS[name]) { st.mood = name; st.moodT = seconds; } },
    talk(seconds) { st.talk = seconds; if (!st.gesture && seconds > 1) this.gesture(Math.random() < 0.5 ? 'reden1' : 'reden2'); },
    hush() { st.talk = 0; if (st.gesture && st.gesture.startsWith('reden')) st.gesture = null; },
    setIdles(list) { st.idles = list || []; },
    walking(speed) { st.walk = speed; },
    // Fechtstellung: 'stahl', 'holz' oder null
    arm(weapon) { st.weapon = weapon || null; for (const [k, s] of Object.entries(swords)) s.visible = k === weapon; if (!weapon) st.gesture = null; },
    // quiet: gerade passiert etwas, keine Leerlauf-Gesten
    update(dt, quiet) {
      st.t += dt;
      if (st.idles.length && !quiet && !st.gesture && !st.walk && !st.weapon) { st.nextIdle -= dt; if (st.nextIdle <= 0) { this.gesture(st.idles[Math.floor(Math.random() * st.idles.length)]); st.nextIdle = 4 + Math.random() * 6; } }
      let goal = st.weapon ? FENCE.wache : REST, k = 0;
      if (st.gesture) {
        const [dur, fn] = GESTURES[st.gesture]; st.gt += dt; k = st.gt / dur;
        if (k >= 1) st.gesture = null; else goal = fn(st.gt, k);
      }
      const rate = 1 - Math.exp(-dt * (st.gesture === 'schlagen' ? 20 : st.gesture && st.gesture.startsWith('schlag') ? 28 : st.gesture && st.gesture.startsWith('parade') ? 24 : 11));
      for (const key of ['r', 'l', 'c', 'h', 'w']) for (let i = 0; i < cur[key].length; i++) cur[key][i] = lerp(cur[key][i], goal[key][i], rate);
      for (const key of ['y', 'k', 'lean', 'f']) cur[key] = lerp(cur[key], goal[key], rate);
      const breathe = sin(st.t * 2.1), walking = st.walk > 0, [right, left] = f.arms;
      right.wrist.rotation.set(cur.w[0], 0, cur.w[1]);
      if (walking) st.phase += dt * st.walk * 3.6 / scale;
      const sw = walking ? sin(st.phase) : 0;
      right.sh.rotation.set(cur.r[0] + sw * 0.45, cur.r[1], cur.r[2]); right.el.rotation.x = cur.r[3] - (walking ? 0.2 : 0);
      left.sh.rotation.set(cur.l[0] - sw * 0.45, cur.l[1], cur.l[2]); left.el.rotation.x = cur.l[3] - (walking ? 0.2 : 0);
      f.chest.rotation.set(cur.c[0] + breathe * 0.014 + (walking ? 0.06 : 0), cur.c[1] - sw * 0.08, cur.c[2]);
      const nod = st.talk > 0 ? sin(st.t * 9) * 0.05 : 0;
      f.head.rotation.set(cur.h[0] + nod, cur.h[1] + (walking || st.gesture ? 0 : sin(st.t * 0.45) * 0.12), cur.h[2]);
      f.hips.position.y = 0.98 + cur.y + breathe * 0.007 + (walking ? Math.abs(cos(st.phase)) * 0.045 - 0.02 : 0);
      f.legs.forEach((leg, i) => {
        const d = i ? -1 : 1;
        leg.hp.rotation.x = -cur.k * 0.7 + cur.f * (i ? 0.55 : -0.75) + (walking ? sin(st.phase) * 0.55 * d : 0);
        leg.kn.rotation.x = cur.k * 1.4 + cur.f * (i ? 0.4 : 0.7) + (walking ? Math.max(0, -cos(st.phase) * d) * 0.85 : 0);
      });
      // Gesicht
      if (st.moodT > 0 && (st.moodT -= dt) <= 0) st.mood = st.baseMood;
      const m = MOODS[st.mood], fr = 1 - Math.exp(-dt * 12);
      st.blink -= dt; if (st.blink < -0.12) st.blink = 1.8 + Math.random() * 3.5;
      const lid = st.blink < 0 ? 0.12 : (m.wide || 1);
      f.face.eyes.forEach((e) => { e.scale.y = lerp(e.scale.y, lid, st.blink < 0 ? 1 : fr); });
      f.face.brows.forEach((b) => { const s = b.userData.side; b.rotation.z = lerp(b.rotation.z, s * (m.brow + (look.brow || 0)), fr); b.position.y = lerp(b.position.y, m.y + (st.talk > 0 ? Math.max(0, sin(st.t * 4.3)) * 0.006 : 0), fr); });
      const open = st.talk > 0 ? Math.max(0.12, Math.abs(sin(st.t * 13) * sin(st.t * 5.1 + 1)) * 1.25) : st.mood === 'erschrocken' ? 0.9 : 0;
      if (st.talk > 0) st.talk -= dt;
      f.face.open.visible = open > 0.05; f.face.open.scale.set(1, open, 1);
      f.face.smile.visible = open <= 0.05;
      const sm = m.smile; f.face.smile.rotation.z = sm >= 0 ? Math.PI : 0; f.face.smile.scale.y = Math.max(0.15, Math.abs(sm)); f.face.smile.position.y = (look.beard ? 0.1 : 0.096) + (sm >= 0 ? 0.008 : -0.014);
      // Kompass: in der Hand oder im Bogen von Hand zu Hand
      const g = st.gesture;
      compass.visible = g === 'jonglieren' || g === 'kompass' || g === 'jonglieren_stein';
      if (g === 'kompass') { compass.position.set(-0.22, 0.27 + sin(st.t * 3) * 0.008, 0.46); compass.rotation.set(0.5, 0, 0); compass.scale.setScalar(1.25); }
      else if (g === 'jonglieren' || g === 'jonglieren_stein') {
        const u = (st.gt * 6 / Math.PI) % 2, a = u < 1 ? u : 2 - u, small = g === 'jonglieren_stein';
        compass.position.set(small ? -0.28 : -0.23 + a * 0.46, 0.28 + sin(Math.PI * (u % 1)) * 0.55, 0.42);
        compass.rotation.set(st.gt * 9, st.gt * 4, 0); compass.scale.setScalar(small ? 0.55 : 1.1);
      }
    },
    spinNeedle(angle) { compass.userData.needle.rotation.y = angle; }
  };
  api.update(0.001, true);
  return api;
}
