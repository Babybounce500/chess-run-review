// Figurenschmiede: Körperteile, Kleidung, Gesichter und Frisuren für Spielfigur, Story-Figuren und Passanten.
// Jede Funktion zeichnet in einen Baukasten. Für Passanten wird weiß gezeichnet und je Instanz eingefärbt,
// für die Spielfigur und nahe Story-Figuren in echten Farben und feiner aufgelöst.
import * as THREE from '../../vendor/three.module.js';
import { createBuilder, col, mat } from './geo.js';

export const OUTFITS = ['jacket', 'hoodie', 'tee', 'coat'];
export const CUTS = 7; // 0 kurz, 1 lang, 2 Mütze, 3 Glatze, 4 Pferdeschwanz, 5 Locken, 6 Dutt
// Maße (Meter, Figur etwa 1,9 groß)
export const HEAD = 1.13; // Kopf etwas größer als natürlich, damit Gesichter aus Spielabstand lesbar bleiben
export const BODY = { hipY: 0.95, neckY: 0.62, shoulderX: 0.248, shoulderY: 0.495, upperArm: 0.29, legX: 0.105, legY: -0.03, thigh: 0.43 };

export const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const V = (x, y, z = 0) => new THREE.Vector2(x, y);

/* ---------- Grundformen ---------- */
// Auflösung bis 7 gilt als „Menge“: deutlich weniger Ringe, damit viele Leute flüssig bleiben
const rows = (seg) => (seg <= 7 ? Math.max(3, seg - 3) : seg - 2);
const ball = (B, c, x, y, z, rx, ry = rx, rz = rx, seg = 8) => B.add(new THREE.SphereGeometry(1, seg, rows(seg)), mat(x, y, z, 0, 0, 0, rx, ry, rz), c);
// verjüngtes Glied von y=0 nach unten, Enden abgerundet
function taper(B, c, top, bottom, len, seg, sz = 1, y = 0) {
  B.add(new THREE.CylinderGeometry(top, bottom, len, seg, 1, true), mat(0, y - len / 2, 0, 0, 0, 0, 1, 1, sz), c);
  ball(B, c, 0, y, 0, top, top * 0.9, top * sz, seg);
  if (seg > 7) ball(B, c, 0, y - len, 0, bottom, bottom * 0.9, bottom * sz, seg);
}
// Rumpfprofil: Radius je Höhe über der Hüfte
const PROFILE = [[0.0, 0.172], [0.1, 0.166], [0.22, 0.182], [0.36, 0.212], [0.47, 0.224], [0.545, 0.182], [0.6, 0.07]];
const radius = (y) => {
  if (y <= PROFILE[0][0]) return PROFILE[0][1];
  for (let i = 1; i < PROFILE.length; i++) if (y <= PROFILE[i][0]) { const [a, r] = PROFILE[i - 1], [b, s] = PROFILE[i]; return r + (s - r) * (y - a) / (b - a); }
  return PROFILE[PROFILE.length - 1][1];
};
const DEPTH = 0.7; // Rumpf ist flacher als breit
// Fläche auf dem Rumpf: Höhe y0..y1, Winkel um die Hochachse (0 = vorn), leicht abgehoben
function wrap(B, c, y0, y1, phi, len, seg, lift = 1) {
  const pts = [V(radius(y0) * lift, y0)];
  for (const [y] of PROFILE) if (y > y0 && y < y1) pts.push(V(radius(y) * lift, y));
  pts.push(V(radius(y1) * lift, y1));
  B.add(new THREE.LatheGeometry(pts, seg, phi, len), mat(0, 0, 0, 0, 0, 0, 1, 1, DEPTH), c);
}
const TAU = Math.PI * 2;

/* ---------- Rumpf und Kleidung ---------- */
export function top(B, outfit, c, seg) {
  wrap(B, c, 0.04, 0.6, 0, TAU, seg);
  const dark = shade(c, 0.62), side = shade(c, 0.82);
  for (const s of [1, -1]) wrap(B, side, 0.06, 0.4, s * Math.PI / 2 - 0.28, 0.56, 3, 1.008);
  // Schultern runden die Ansätze der Arme ab
  for (const s of [-1, 1]) ball(B, c, s * 0.19, 0.478, 0, 0.075, 0.07, 0.095, seg > 10 ? 10 : 5);
  if (outfit === 'jacket') {
    for (const s of [-1, 1]) {
      wrap(B, dark, 0.05, 0.56, s * 0.4 - 0.06, 0.12, 2, 1.035);
      B.add(new THREE.BoxGeometry(0.1, 0.035, 0.075), mat(s * 0.078, 0.572, 0.062, 0.35, s * 0.5, s * -0.32), dark);
    }
    wrap(B, dark, 0.03, 0.085, 0.4, TAU - 0.8, seg, 1.045);
    B.add(new THREE.TorusGeometry(0.083, 0.022, 5, seg, Math.PI * 1.25), mat(0, 0.578, -0.006, Math.PI / 2, 0, Math.PI * 0.875), dark);
  } else if (outfit === 'hoodie') {
    ball(B, side, 0, 0.5, -0.125, 0.135, 0.11, 0.075, seg > 10 ? 12 : 7);
    B.add(new THREE.TorusGeometry(0.086, 0.028, 5, seg), mat(0, 0.575, 0, Math.PI / 2 + 0.12), c);
    wrap(B, dark, 0.11, 0.25, -0.62, 1.24, 6, 1.03);
    wrap(B, dark, 0.03, 0.08, 0, TAU, seg, 1.04);
    for (const s of [-1, 1]) B.box(s * 0.03 - 0.006, 0.36, 0.142, s * 0.03 + 0.006, 0.51, 0.156, shade(c, 1.35));
  } else if (outfit === 'tee') {
    B.add(new THREE.TorusGeometry(0.075, 0.012, 5, seg), mat(0, 0.585, 0, Math.PI / 2), dark);
    wrap(B, dark, 0.335, 0.365, 0, TAU, seg, 1.018);
  } else { // Mantel: länger und ausgestellt
    const skirt = [V(0.262, -0.34), V(0.226, -0.12), V(0.186, 0.08)];
    B.add(new THREE.LatheGeometry(skirt, seg, 0.28, TAU - 0.56), mat(0, 0, 0, 0, 0, 0, 1.04, 1, 0.8), c);
    B.add(new THREE.LatheGeometry(skirt.slice().reverse(), seg, 0.28, TAU - 0.56), mat(0, 0, 0, 0, 0, 0, 1.025, 1, 0.785), dark);
    wrap(B, dark, 0.09, 0.135, 0, TAU, seg, 1.05);
    for (const s of [-1, 1]) {
      wrap(B, dark, 0.32, 0.57, s * 0.42 - 0.11, 0.22, 3, 1.03);
      B.add(new THREE.BoxGeometry(0.09, 0.03, 0.07), mat(s * 0.075, 0.575, 0.06, 0.35, s * 0.5, s * -0.4), dark);
    }
  }
}
// Hemd im offenen Ausschnitt (Jacke und Mantel)
export function inner(B, outfit, c, seg) {
  if (outfit === 'jacket') wrap(B, c, 0.09, 0.575, -0.34, 0.68, Math.max(4, seg / 2 | 0), 1.02);
  else if (outfit === 'coat') wrap(B, c, 0.3, 0.575, -0.32, 0.64, Math.max(4, seg / 2 | 0), 1.02);
}
export function neck(B, c, seg, dy = 0) { B.add(new THREE.CylinderGeometry(0.056, 0.066, 0.12, seg), mat(0, 0.62 + dy, -0.004), c); }

/* ---------- Becken und Beine ---------- */
export function hips(B, c, seg, skirt) {
  ball(B, c, 0, -0.015, 0, 0.188, 0.125, 0.132, seg);
  B.add(new THREE.CylinderGeometry(0.167, 0.183, 0.1, seg, 1, true), mat(0, 0.03, 0, 0, 0, 0, 1, 1, DEPTH), c);
  if (skirt) B.add(new THREE.CylinderGeometry(0.176, 0.265, 0.38, seg, 1, false), mat(0, -0.16, 0, 0, 0, 0, 1, 1, 0.74), c);
}
export function belt(B, c, seg) { B.add(new THREE.CylinderGeometry(0.173, 0.177, 0.042, seg, 1, true), mat(0, 0.07, 0, 0, 0, 0, 1.012, 1, DEPTH + 0.025), c); }
export function thigh(B, c, seg) { taper(B, c, 0.108, 0.08, BODY.thigh, seg, 0.98); }
export function shin(B, c, seg) {
  taper(B, c, 0.081, 0.064, 0.36, seg);
  B.add(new THREE.CylinderGeometry(0.072, 0.07, 0.055, seg, 1, true), mat(0, -0.36, 0), shade(c, 0.78));
}
export function shoe(B, c, sole, seg) {
  ball(B, c, 0, -0.432, 0.042, 0.083, 0.06, 0.148, seg);
  if (seg > 7) ball(B, c, 0, -0.398, -0.004, 0.074, 0.062, 0.083, seg);
  ball(B, sole, 0, -0.466, 0.042, 0.092, 0.026, 0.162, seg);
}

/* ---------- Arme ---------- */
export function upperArm(B, c, seg) { taper(B, c, 0.075, 0.058, BODY.upperArm, seg); }
export function foreArm(B, c, seg) { taper(B, c, 0.058, 0.043, 0.235, seg); }
export function cuff(B, c, seg) { B.add(new THREE.CylinderGeometry(0.053, 0.051, 0.052, seg, 1, true), mat(0, -0.225, 0), c); }
export function hand(B, c, seg, side = 1) {
  ball(B, c, 0, -0.292, 0.004, 0.039, 0.062, 0.05, seg);
  ball(B, c, side * -0.018, -0.275, 0.038, 0.016, 0.032, 0.016, 5);
}

/* ---------- Kopf (Ursprung am Halsansatz) ---------- */
export function head(B, skin, seg) {
  ball(B, skin, 0, 0.165, -0.004, 0.126, 0.146, 0.132, seg);
  ball(B, skin, 0, 0.108, 0.026, 0.094, 0.082, 0.1, seg);
  for (const s of [-1, 1]) ball(B, shade(skin, 0.9), s * 0.124, 0.152, -0.006, 0.022, 0.036, 0.026, seg > 7 ? 6 : 4);
  ball(B, shade(skin, 0.94), 0, 0.13, 0.128, 0.018, 0.028, 0.022, seg > 7 ? 6 : 4);
}
export function face(B, seg, brow = col('#3a2420'), iris = col('#2b2030')) {
  const white = col('#f7f1ee'), lip = col('#8a3f48');
  for (const s of [-1, 1]) {
    ball(B, white, s * 0.044, 0.166, 0.116, 0.021, 0.0135, 0.012, seg > 10 ? 10 : 4);
    ball(B, iris, s * 0.043, 0.165, 0.127, 0.0095, 0.0105, 0.004, seg > 7 ? 6 : 4);
    B.add(new THREE.BoxGeometry(0.047, 0.011, 0.014), mat(s * 0.047, 0.193, 0.123, 0, s * 0.3, s * -0.09), brow);
  }
  ball(B, lip, 0, 0.087, 0.119, 0.026, 0.0075, 0.01, seg > 7 ? 6 : 4);
  if (seg > 7) for (const s of [-1, 1]) ball(B, lip, s * 0.026, 0.0925, 0.114, 0.0095, 0.0065, 0.008, 5);
}
export function hair(B, cut, c, seg) {
  if (cut === 3) return;
  if (cut === 2) { // Mütze mit Schirm
    B.add(new THREE.SphereGeometry(0.15, seg, 6, 0, TAU, 0, Math.PI * 0.5), mat(0, 0.215, -0.008, -0.14, 0, 0, 0.96, 0.84, 1), c);
    B.add(new THREE.CylinderGeometry(0.144, 0.14, 0.038, seg, 1, true), mat(0, 0.213, -0.008, -0.14, 0, 0, 0.97, 1, 1.01), shade(c, 0.72));
    ball(B, shade(c, 0.8), 0, 0.226, 0.138, 0.09, 0.012, 0.07, seg);
    return;
  }
  B.add(new THREE.SphereGeometry(0.142, seg, 8, 0, TAU, 0, Math.PI * 0.46), mat(0, 0.18, -0.01, -0.42, 0, 0, 0.98, 1.04, 1.02), c);
  ball(B, c, 0, 0.178, -0.048, 0.126, 0.12, 0.102, seg);
  if (cut === 0) { ball(B, c, 0.03, 0.292, 0.052, 0.092, 0.042, 0.08, seg); ball(B, shade(c, 1.12), -0.04, 0.304, 0.028, 0.07, 0.032, 0.07, seg); }
  else if (cut === 1) { ball(B, c, 0, 0.09, -0.07, 0.142, 0.19, 0.082, seg); for (const s of [-1, 1]) ball(B, c, s * 0.112, 0.12, -0.012, 0.034, 0.13, 0.06, 6); ball(B, c, -0.035, 0.27, 0.07, 0.095, 0.035, 0.062, seg); }
  else if (cut === 4) { ball(B, c, 0, 0.235, -0.15, 0.052, 0.052, 0.052, 7); B.add(new THREE.CylinderGeometry(0.048, 0.012, 0.24, 7), mat(0, 0.115, -0.19, 0.32), c); }
  else if (cut === 5) { for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, front = Math.cos(a) > 0.55; ball(B, shade(c, i % 2 ? 1.1 : 0.92), Math.sin(a) * 0.105, front ? 0.285 : 0.235, Math.cos(a) * 0.1 - 0.025, 0.062, 0.058, 0.062, 6); } ball(B, c, 0, 0.31, -0.015, 0.09, 0.055, 0.09, 7); }
  else if (cut === 6) { ball(B, c, 0, 0.315, -0.07, 0.07, 0.062, 0.07, 8); }
}
export function beard(B, c, seg) {
  ball(B, c, 0, 0.062, 0.046, 0.094, 0.07, 0.088, seg);
  for (const s of [-1, 1]) { ball(B, c, s * 0.03, 0.104, 0.122, 0.034, 0.013, 0.016, 6); ball(B, c, s * 0.094, 0.1, 0.03, 0.028, 0.062, 0.052, 6); }
}
export function glasses(B) {
  const c = col('#1c1c2a');
  for (const s of [-1, 1]) { B.add(new THREE.TorusGeometry(0.031, 0.0052, 4, 12), mat(s * 0.047, 0.166, 0.138), c); B.box(s * 0.126 - 0.004, 0.163, -0.01, s * 0.126 + 0.004, 0.172, 0.12, c); B.box(s * 0.078 + (s < 0 ? -0.05 : 0), 0.163, 0.126, s * 0.078 + (s < 0 ? 0 : 0.05), 0.171, 0.136, c); }
  B.box(-0.018, 0.17, 0.134, 0.018, 0.178, 0.141, c);
}
export function backpack(B, c, seg) {
  ball(B, c, 0, 0.3, -0.175, 0.12, 0.155, 0.072, seg);
  ball(B, shade(c, 0.7), 0, 0.23, -0.225, 0.082, 0.07, 0.035, seg);
}

/* ---------- Besonderheiten (nur ausgearbeitete Figuren) ---------- */
function extras(B, L, seg) {
  const has = (k) => (L.extras || []).includes(k), accent = col(L.accent || '#37e6e0'), dark = col('#201a33');
  if (has('stripes')) { // Leuchtstreifen der Hafenwacht
    wrap(B, accent, 0.215, 0.245, 0.5, TAU - 1.0, seg, 1.022);
    wrap(B, col('#f4f6ff'), 0.246, 0.262, 0.5, TAU - 1.0, seg, 1.022);
  }
  if (has('yoke')) { // dunkle Schulterpasse und hoher Kragen
    const navy = col('#23284a');
    wrap(B, navy, 0.455, 0.585, 0.36, TAU - 0.72, seg, 1.028);
    for (const s of [-1, 1]) ball(B, navy, s * 0.188, 0.49, 0, 0.088, 0.07, 0.108, 10);
    B.add(new THREE.CylinderGeometry(0.098, 0.115, 0.085, seg, 1, true, 0.6, TAU - 1.2), mat(0, 0.598, -0.004), navy);
    B.add(new THREE.CylinderGeometry(0.112, 0.097, 0.085, seg, 1, true, 0.6, TAU - 1.2).scale(-1, 1, 1), mat(0, 0.598, -0.004), col('#37e6e0'));
  }
  if (has('emblem')) { // Zeichen auf dem Rücken: Ring mit Welle
    const z = -radius(0.4) * DEPTH - 0.016, white = col('#f4f6ff');
    B.add(new THREE.TorusGeometry(0.068, 0.01, 5, 20), mat(0, 0.39, z - 0.004), white);
    for (let i = 0; i < 5; i++) B.add(new THREE.BoxGeometry(0.032, 0.013, 0.01), mat(-0.044 + i * 0.022, 0.388 + (i % 2 ? 0.012 : -0.008), z - 0.006, 0, 0, i % 2 ? -0.7 : 0.7), accent);
    B.box(-0.025, 0.352, z - 0.012, 0.025, 0.362, z - 0.002, white, true);
  }
  if (has('strap')) { // Umhängetasche
    const curve = new THREE.CatmullRomCurve3([[-0.14, 0.565, 0.0], [-0.07, 0.45, 0.152], [0.07, 0.23, 0.132], [0.185, 0.07, 0.02], [0.09, 0.2, -0.136], [-0.06, 0.43, -0.155]].map((p) => new THREE.Vector3(...p)), true);
    B.add(new THREE.TubeGeometry(curve, 28, 0.014, 5, true), null, dark);
    ball(B, dark, 0.205, 0.015, -0.01, 0.055, 0.085, 0.095, seg);
    ball(B, accent, 0.255, 0.035, -0.01, 0.012, 0.022, 0.045, 6);
  }
  if (has('radio')) { B.box(-0.17, 0.4, 0.105, -0.105, 0.5, 0.145, dark); B.box(-0.155, 0.5, 0.118, -0.143, 0.545, 0.13, dark); B.box(-0.15, 0.47, 0.146, -0.125, 0.485, 0.15, accent); }
  if (has('badge')) { B.add(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 6), mat(0.095, 0.41, radius(0.41) * DEPTH + 0.008, Math.PI / 2), col('#ffd34d')); }
  if (has('tie')) { B.add(new THREE.BoxGeometry(0.045, 0.2, 0.012), mat(0, 0.44, 0.155, -0.06), accent); B.add(new THREE.BoxGeometry(0.05, 0.035, 0.025), mat(0, 0.548, 0.138, -0.1), accent); }
  if (has('scarf')) { B.add(new THREE.TorusGeometry(0.09, 0.032, 6, seg), mat(0, 0.573, 0.004, Math.PI / 2 + 0.2), accent); B.add(new THREE.ConeGeometry(0.075, 0.17, 4), mat(0, 0.475, 0.14, Math.PI - 0.1, 0, 0, 1, 1, 0.3), accent); }
  if (has('apron')) { wrap(B, accent, 0.03, 0.34, -0.8, 1.6, 8, 1.05); for (const s of [-1, 1]) wrap(B, accent, 0.34, 0.56, s * 0.42 - 0.05, 0.1, 2, 1.04); }
}
function lowerExtras(B, L, seg) {
  const has = (k) => (L.extras || []).includes(k);
  if (has('apron')) B.add(new THREE.CylinderGeometry(0.175, 0.205, 0.32, 8, 1, true, -0.85, 1.7), mat(0, -0.15, 0, 0, 0, 0, 1, 1, 0.82), col(L.accent || '#f4ede4'));
}

/* ---------- Ausgearbeitete Figur mit Gelenken ---------- */
export function person(look) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const L = look, seg = 16, outfit = L.outfit || 'jacket', cut = L.cut ?? L.style ?? 0, has = (k) => (L.extras || []).includes(k);
  const skin = col(L.skin), jacket = col(L.jacket), pants = col(L.pants), shirt = col(L.inner || '#e9e4ee'), shoeC = col(L.shoes || '#f4ede4'), sole = col(L.sole || '#cfc6d8'), hairC = col(L.hair), bare = outfit === 'tee';
  const part = (build) => { const B = createBuilder(); build(B); return new THREE.Mesh(B.build(), material); };
  const root = new THREE.Group(), pelvis = new THREE.Group(); pelvis.position.y = BODY.hipY; root.add(pelvis);
  pelvis.add(part((B) => { hips(B, pants, seg, has('skirt')); belt(B, col(L.belt || '#2a1f33'), seg); B.box(-0.022, 0.055, 0.108, 0.022, 0.088, 0.128, col('#d9c27a')); lowerExtras(B, L, seg); }));
  const torso = new THREE.Group(); pelvis.add(torso);
  torso.add(part((B) => { top(B, outfit, jacket, seg); inner(B, outfit, shirt, seg); neck(B, skin, 10); extras(B, L, seg); if (has('backpack')) backpack(B, col(L.accent || '#3a3470'), seg); }));
  const skull = part((B) => {
    head(B, skin, seg); face(B, seg, shade(hairC, 0.55)); hair(B, cut, cut === 2 ? col(L.cap || L.hair) : hairC, seg);
    if (cut === 2) ball(B, hairC, 0, 0.14, -0.06, 0.118, 0.085, 0.085, 10);
    if (has('swoop')) { const hi = shade(hairC, 1.3); ball(B, hairC, 0.028, 0.298, 0.072, 0.098, 0.034, 0.082, 14); ball(B, hi, -0.012, 0.298, 0.108, 0.062, 0.022, 0.044, 12); ball(B, hairC, 0.09, 0.262, 0.088, 0.036, 0.04, 0.044, 10); }
    if (L.beard) beard(B, col(L.beard), seg);
    if (has('glasses')) glasses(B);
    if (has('headband')) B.add(new THREE.TorusGeometry(0.131, 0.0115, 5, 24), mat(0, 0.228, -0.008, Math.PI / 2 - 0.28, 0, 0, 0.98, 1.05, 1), col(L.accent || '#37e6e0'));
    if (has('earring')) for (const s of [-1, 1]) ball(B, col('#ffd34d'), s * 0.136, 0.115, 0, 0.012, 0.016, 0.012, 6);
  });
  skull.position.y = BODY.neckY; skull.scale.setScalar(L.size < 0.8 ? HEAD * 1.16 : HEAD); torso.add(skull);
  const joint = (parent, x, y, len, upper, lower) => {
    const a = new THREE.Group(); a.position.set(x, y, 0); parent.add(a); a.add(part(upper));
    const b = new THREE.Group(); b.position.y = -len; a.add(b); b.add(part(lower));
    return { a, b };
  };
  const arm = (s) => joint(torso, s * BODY.shoulderX, BODY.shoulderY, BODY.upperArm,
    (B) => { if (bare) { upperArm(B, skin, 10); taper(B, jacket, 0.083, 0.07, 0.14, 10); } else upperArm(B, jacket, 10); if (has('yoke')) taper(B, col('#23284a'), 0.087, 0.078, 0.1, 10); if (has('stripes')) B.add(new THREE.CylinderGeometry(0.072, 0.068, 0.034, 10, 1, true), mat(0, -0.17, 0), col(L.accent || '#37e6e0')); },
    (B) => { foreArm(B, bare ? skin : jacket, 10); if (!bare) cuff(B, shade(jacket, 0.62), 10); hand(B, has('gloves') ? col('#2a2238') : skin, 8, s); });
  const leg = (s) => joint(pelvis, s * BODY.legX, BODY.legY, BODY.thigh,
    (B) => { thigh(B, has('skirt') ? skin : pants, 10); if (has('cargo')) { B.box(s * 0.062 - 0.022, -0.31, -0.05, s * 0.062 + 0.022, -0.19, 0.055, shade(pants, 0.78), true); B.box(s * 0.064 - 0.024, -0.2, -0.055, s * 0.064 + 0.024, -0.175, 0.06, shade(pants, 1.25), true); } },
    (B) => { shin(B, has('skirt') ? skin : pants, 10); shoe(B, shoeC, sole, 10); if (L.laces) ball(B, col(L.laces), 0, -0.4, 0.075, 0.028, 0.012, 0.05, 6); });
  const arms = [arm(-1), arm(1)], legs = [leg(-1), leg(1)];
  const k = L.size || 1; root.scale.setScalar(k);
  let phase = 0, last = 0, blend = 0, clock = Math.random() * 20;
  return {
    group: root, rig: { pelvis, torso, skull, arms, legs, k },
    animate(p, walked, speed, dt, wave = 0) {
      const step = Math.max(0, walked - last); last = walked; clock += dt;
      const run = Math.max(0, Math.min(1, (speed - 3.6) / 2.8)), stride = (1.5 + run * 1.1) * k;
      if (step < 3) phase += step / stride * TAU;
      blend += (Math.min(1, speed / 2) - blend) * Math.min(1, dt * 12);
      const air = !p.grounded, s = Math.sin(phase), c = Math.cos(phase), amp = (0.55 + run * 0.35) * blend, rest = 1 - blend, breath = Math.sin(clock * 1.7);
      legs.forEach((l, i) => { const d = i ? -1 : 1; l.a.rotation.x = air ? (i ? 0.25 : -0.75) : -s * d * amp; l.a.rotation.z = (i ? 1 : -1) * 0.025 * rest; l.b.rotation.x = air ? (i ? 0.7 : 1.1) : Math.max(0, c * d) * (0.8 + run * 0.8) * blend + 0.03; });
      arms.forEach((a, i) => {
        const d = i ? 1 : -1, up = wave && i === 0;
        a.a.rotation.x = up ? 0 : air ? -0.5 : s * -d * amp * 0.85;
        a.a.rotation.z = up ? -2.5 + Math.sin(wave * 9) * 0.35 : d * (air ? 0.5 : 0.1 + breath * 0.012 * rest);
        a.b.rotation.x = up ? -0.25 : air ? -0.7 : -(0.25 + run * 0.9) * blend - 0.14;
      });
      torso.rotation.x = 0.03 + run * 0.2 * blend; torso.rotation.y = s * 0.09 * blend; torso.scale.set(1 + breath * 0.006 * rest, 1, 1 + breath * 0.012 * rest);
      pelvis.position.y = BODY.hipY + Math.abs(c) * 0.05 * blend * (1 + run) - 0.025 * blend;
      pelvis.position.x = Math.sin(clock * 0.45) * 0.012 * rest;
      skull.rotation.y = Math.sin(clock * 0.37) * 0.28 * rest * rest - torso.rotation.y * 0.8;
      skull.rotation.x = -run * 0.14 * blend;
    }
  };
}

// Figur auf ein Motorrad setzen (Sitzhaltung, Hände am Lenker) und einen offenen Helm in der Farbe des Fahrzeugs aufsetzen.
// R: Fahrerdaten des Fahrzeugs (hip/shoulder/hand als [Höhe, Länge]), sport: geduckte Haltung.
export function seatOnBike(fig, R, sport, helmetColor) {
  const { pelvis, torso, skull, arms, legs, k } = fig.rig, root = fig.group;
  root.position.set(0, R.hip[0] - BODY.hipY * k, R.hip[1]); root.rotation.set(0, 0, 0);
  pelvis.position.set(0, BODY.hipY, 0);
  torso.rotation.set(sport ? 0.62 : 0.2, 0, 0);
  legs.forEach((l, i) => { l.a.rotation.set(sport ? -1.25 : -1.1, 0, (i ? -1 : 1) * 0.12); l.b.rotation.set(sport ? 1.55 : 1.25, 0, 0); });
  arms.forEach((a, i) => { a.a.rotation.set(sport ? -1.25 : -0.85, 0, (i ? 1 : -1) * 0.14); a.b.rotation.set(sport ? -0.55 : -0.6, 0, 0); });
  skull.rotation.set(sport ? -0.45 : -0.12, 0, 0);
  const B = createBuilder(); B.add(new THREE.SphereGeometry(0.158, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), mat(0, 0.15, -0.012, -0.12, 0, 0), col(helmetColor));
  B.box(-0.13, 0.124, 0.1, 0.13, 0.148, 0.15, shade(col(helmetColor), 0.8));
  const helm = new THREE.Mesh(B.build(), new THREE.MeshLambertMaterial({ vertexColors: true })); skull.add(helm);
  return helm;
}
