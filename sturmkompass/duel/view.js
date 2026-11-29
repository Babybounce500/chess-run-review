// Säbelduell: Bühne an Deck, zwei Fechter mit weichen Bewegungen, Funken, Zeitlupe und Bedienung.
import * as THREE from 'three';
import { createDuel, command, step, LEVELS, MOVES } from './sim.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, metalness: 0.05, ...o });

/* ---------- Fechter ---------- */
function fighter(look) {
  const skin = mat(look.skin), coat = mat(look.coat), shirt = mat(look.shirt), pants = mat(look.pants), boot = mat(0x1d1410, { roughness: 0.5 }), gold = mat(0xd9a82c, { metalness: 0.7, roughness: 0.35 }), hair = mat(look.hair), steel = mat(0xdfe6ee, { metalness: 0.85, roughness: 0.22 });
  const add = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const turned = (profile, seg = 18, depth = 1) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg).scale(1, 1, depth);
  const ball = (rx, ry = rx, rz = rx) => new THREE.SphereGeometry(1, 16, 12).scale(rx, ry, rz);
  const limb = (r0, r1, len) => turned([[0.001, -len - r1 * 0.8], [r1, -len], [(r0 + r1) * 0.53, -len * 0.55], [r0, -len * 0.15], [r0 * 0.9, 0.02], [0.001, r0 * 0.7]], 12);
  const root = new THREE.Group(), hips = group(root, 0, 0.98), chest = group(hips, 0, 0.06);
  add(hips, ball(0.2, 0.13, 0.15), pants);
  // Rumpf: Hemd, offener Mantel mit Schößen, Schärpe, Knöpfe
  add(chest, turned([[0.001, 0], [0.17, 0.02], [0.18, 0.16], [0.24, 0.36], [0.25, 0.46], [0.16, 0.54], [0.07, 0.58], [0.001, 0.59]], 20, 0.68), coat);
  add(chest, new THREE.LatheGeometry([[0.176, 0.04], [0.185, 0.16], [0.246, 0.36], [0.255, 0.46], [0.165, 0.545]].map(([r, y]) => new THREE.Vector2(r * 1.02, y)), 8, -0.34, 0.68).scale(1, 1, 0.69), shirt);
  add(chest, turned([[0.19, -0.02], [0.185, 0.1]], 20, 0.72), mat(look.sash));
  const tails = add(hips, new THREE.CylinderGeometry(0.2, 0.34, 0.5, 18, 1, true, 0.55, Math.PI * 2 - 1.1), mat(look.coat, { side: THREE.DoubleSide }), 0, -0.2); tails.scale.z = 0.8;
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) add(chest, ball(0.016), gold, s * 0.095, 0.14 + i * 0.1, 0.155 + i * 0.008);
  for (const s of [-1, 1]) { add(chest, ball(0.115, 0.09, 0.125), coat, s * 0.23, 0.43, 0); if (look.epaulettes) add(chest, ball(0.1, 0.03, 0.1), gold, s * 0.25, 0.51, 0); }
  // Kopf
  const head = group(chest, 0, 0.62);
  add(head, new THREE.CylinderGeometry(0.065, 0.075, 0.13, 12), skin, 0, 0.02);
  add(head, ball(0.135, 0.16, 0.14), skin, 0, 0.18);
  add(head, ball(0.1, 0.08, 0.1), skin, 0, 0.11, 0.03);
  add(head, ball(0.022, 0.035, 0.028), skin, 0, 0.15, 0.14);
  for (const s of [-1, 1]) { add(head, ball(0.024, 0.016, 0.012), mat(0xf6f1ea), s * 0.048, 0.19, 0.126); add(head, ball(0.011, 0.012, 0.006), mat(0x241a20), s * 0.047, 0.19, 0.138); const brow = add(head, new THREE.BoxGeometry(0.055, 0.014, 0.018), hair, s * 0.05, 0.222, 0.132); brow.rotation.z = s * look.brow; add(head, ball(0.025, 0.038, 0.025), skin, s * 0.135, 0.17, 0); }
  add(head, new THREE.SphereGeometry(0.148, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).rotateX(-0.45), hair, 0, 0.19, -0.012);
  add(head, ball(0.12, 0.14, 0.09), hair, 0, 0.14, -0.065);
  if (look.beard) { add(head, ball(0.105, 0.09, 0.095), hair, 0, 0.07, 0.048); add(head, ball(0.07, 0.016, 0.025), hair, 0, 0.115, 0.13); }
  if (look.patch) { add(head, ball(0.034, 0.027, 0.012), boot, 0.049, 0.19, 0.14); const band = add(head, new THREE.TorusGeometry(0.141, 0.006, 6, 30), boot, 0, 0.21, 0); band.rotation.set(Math.PI / 2, 0.3, 0); }
  // Dreispitz
  if (look.hat) { const hat = group(head, 0, 0.315, -0.005); add(hat, new THREE.CylinderGeometry(0.27, 0.27, 0.022, 3), mat(look.hat), 0, 0, 0).rotation.y = 0; add(hat, ball(0.135, 0.1, 0.135), mat(look.hat), 0, 0.03); add(hat, new THREE.TorusGeometry(0.137, 0.012, 6, 24).rotateX(Math.PI / 2), gold, 0, 0.025); if (look.feather) { const f = add(hat, ball(0.025, 0.16, 0.05), mat(look.feather), 0.13, 0.13, -0.05); f.rotation.z = -0.6; } }
  else { add(head, new THREE.SphereGeometry(0.152, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.42).rotateX(-0.2), mat(look.cloth), 0, 0.21, -0.008); add(head, ball(0.03, 0.09, 0.03), mat(look.cloth), -0.06, 0.15, -0.16).rotation.x = 0.5; }
  // Arme mit Säbel in der rechten Hand
  const arm = (s) => {
    const sh = group(chest, s * 0.27, 0.43), el = group(sh, 0, -0.3), wrist = group(el, 0, -0.27);
    add(sh, limb(0.078, 0.062, 0.3), coat); add(el, limb(0.064, 0.048, 0.24), coat);
    add(el, new THREE.CylinderGeometry(0.07, 0.056, 0.08, 14), mat(look.sash), 0, -0.22);
    add(wrist, ball(0.045, 0.065, 0.05), skin, 0, -0.04);
    return { sh, el, wrist };
  };
  const arms = [arm(-1), arm(1)];
  const sword = group(arms[0].wrist, 0, -0.05, 0.01);
  add(sword, new THREE.CylinderGeometry(0.022, 0.022, 0.14, 10).rotateX(Math.PI / 2), boot, 0, 0, -0.01);
  add(sword, new THREE.TorusGeometry(0.062, 0.011, 8, 22, Math.PI * 1.3).rotateY(Math.PI / 2), gold, 0, -0.012, 0.015);
  add(sword, ball(0.03), gold, 0, 0, -0.085); add(sword, new THREE.BoxGeometry(0.035, 0.15, 0.03), gold, 0, 0, 0.065);
  const shape = new THREE.Shape(); shape.moveTo(0.07, -0.028); shape.quadraticCurveTo(0.55, -0.055, 1.0, 0.075); shape.quadraticCurveTo(0.55, 0.035, 0.07, 0.028); shape.closePath();
  add(sword, new THREE.ExtrudeGeometry(shape, { depth: 0.01, bevelEnabled: false, curveSegments: 14 }).rotateY(-Math.PI / 2), steel, 0.005, 0, 0);
  const tip = group(sword, 0, 0.07, 1.0);
  const leg = (s) => { const hp = group(hips, s * 0.11, -0.04), kn = group(hp, 0, -0.45); add(hp, limb(0.11, 0.08, 0.45), pants); add(kn, limb(0.085, 0.062, 0.4), boot); add(kn, new THREE.CylinderGeometry(0.108, 0.088, 0.12, 14), boot, 0, -0.07); add(kn, ball(0.085, 0.06, 0.15), boot, 0, -0.44, 0.05); return { hp, kn }; };
  const legs = [leg(-1), leg(1)];
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { root, hips, chest, head, arms, legs, sword, tip };
}

/* ---------- Haltungen: [Schulter x,y,z, Ellbogen x, Handgelenk x,z, Brust x,y, Hüfte vor, tief, Beine vorn/hinten] ---------- */
const P = {
  wache: { s: [-0.75, 0, -0.15], e: -1.0, w: [0.35, 0], c: [0.08, 0.35], z: 0, y: 0, f: 0.55 },
  hochAus: { s: [-3.0, 0, -0.25], e: -0.55, w: [-0.5, 0], c: [-0.18, 0.5], z: -0.12, y: 0, f: 0.5 },
  hochSchlag: { s: [-1.05, 0, 0.1], e: -0.12, w: [0.5, 0], c: [0.42, -0.15], z: 0.5, y: 0.1, f: 0.85 },
  mitteAus: { s: [-1.2, -1.15, -0.75], e: -1.05, w: [0.9, -0.3], c: [0.05, 1.0], z: -0.1, y: 0.04, f: 0.55 },
  mitteSchlag: { s: [-1.45, 0.75, 0.25], e: -0.2, w: [1.2, 0.2], c: [0.15, -0.65], z: 0.45, y: 0.1, f: 0.8 },
  stichAus: { s: [0.15, 0, -0.35], e: -1.9, w: [1.5, 0], c: [0.1, 0.8], z: -0.22, y: 0.1, f: 0.5 },
  stichSchlag: { s: [-1.6, 0, 0.05], e: -0.02, w: [1.5, 0], c: [0.25, -0.35], z: 0.75, y: 0.22, f: 1.05 },
  paradeHoch: { s: [-2.45, -0.3, 0.15], e: -0.9, w: [0.45, 1.45], c: [-0.08, 0.15], z: -0.08, y: 0.05, f: 0.55 },
  paradeMitte: { s: [-1.0, -0.65, -0.45], e: -1.35, w: [-0.75, 0.15], c: [0.02, 0.55], z: -0.1, y: 0.04, f: 0.55 },
  weg: { s: [-0.4, 0, -0.7], e: -0.7, w: [0.2, 0], c: [-0.38, 0.1], z: -0.75, y: 0.22, f: 0.4 },
  getroffen: { s: [0.1, 0, -0.9], e: -0.5, w: [0.2, 0], c: [-0.45, 0.3], z: -0.35, y: 0.06, f: 0.45 },
  wanken: { s: [0.2, 0, -0.55], e: -0.25, w: [0.9, 0], c: [0.45, 0.2], z: -0.15, y: 0.16, f: 0.45 },
  unten: { s: [0.3, 0, -0.9], e: -0.2, w: [1.2, 0], c: [0.85, 0.1], z: -0.2, y: 0.55, f: 0.9 },
  sieg: { s: [-2.95, 0, -0.2], e: -0.15, w: [0.15, 0], c: [-0.1, 0.1], z: 0, y: 0, f: 0.45 }
};
const lerp = (a, b, k) => a + (b - a) * k;
const mix = (a, b, k) => ({ s: a.s.map((v, i) => lerp(v, b.s[i], k)), e: lerp(a.e, b.e, k), w: a.w.map((v, i) => lerp(v, b.w[i], k)), c: a.c.map((v, i) => lerp(v, b.c[i], k)), z: lerp(a.z, b.z, k), y: lerp(a.y, b.y, k), f: lerp(a.f, b.f, k) });
const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// Angriff als Verlauf: ausholen, zuschlagen kurz vor dem Treffer, nachschwingen
function swing(line, t, wind, back) {
  const A = P[line + 'Aus'], B = P[line + 'Schlag'], hit = Math.min(0.13, wind * 0.4);
  if (t < wind - hit) return mix(P.wache, A, ease(t / ((wind - hit) * 0.8)));
  if (t < wind) return mix(A, B, ease((t - wind + hit) / hit));
  return mix(B, P.wache, ease((t - wind - back * 0.35) / (back * 0.65)));
}

export function createDuelStage(renderer, { onSound = () => {} } = {}) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
  scene.background = new THREE.Color(0x33223f); scene.fog = new THREE.Fog(0x7a4256, 14, 70);
  scene.add(new THREE.HemisphereLight(0xffd9b0, 0x2a2440, 1.5));
  const sun = new THREE.DirectionalLight(0xffb978, 2.2); sun.position.set(-5, 7, 4); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x7fb4ff, 1.4); rim.position.set(4, 3, -6); scene.add(rim);
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); scene.add(o); return o; };
  // Deck, Reling, Mast, Fässer, Segel, Meer und Abendhimmel
  for (let i = -11; i <= 11; i++) add(new THREE.BoxGeometry(14, 0.1, 0.47), mat([0x7a4b2c, 0x6c4127, 0x83532f][(i + 33) % 3]), 0, -0.05, i * 0.49);
  for (const z of [-4.6]) { for (let x = -6.5; x <= 6.5; x += 0.65) add(new THREE.CylinderGeometry(0.06, 0.08, 0.95, 8), mat(0x4a2c18), x, 0.48, z); add(new THREE.BoxGeometry(14, 0.14, 0.24), mat(0x5a341c), 0, 1.0, z); }
  add(new THREE.CylinderGeometry(0.22, 0.28, 11, 14), mat(0x5a3a22), -1.2, 5.5, -3.2);
  add(new THREE.CylinderGeometry(0.07, 0.07, 6, 8).rotateZ(Math.PI / 2), mat(0x4a2c18), -1.2, 5.4, -3.15);
  const sailGeo = new THREE.PlaneGeometry(5.6, 3.4, 14, 8), sailBase = sailGeo.attributes.position.array.slice();
  add(sailGeo, mat(0xe9dcc0, { side: THREE.DoubleSide }), -1.2, 3.65, -3.05).position.y = 3.62;
  for (const [x, z] of [[-4.2, -3.4], [-3.5, -3.8], [3.9, -3.5], [4.7, -2.4], [-4.9, -1.9]]) { add(new THREE.CylinderGeometry(0.38, 0.38, 0.9, 14), mat(0x7a4a24), x, 0.45, z); for (const y of [0.18, 0.72]) add(new THREE.TorusGeometry(0.39, 0.025, 6, 20).rotateX(Math.PI / 2), mat(0x25201e, { metalness: 0.6 }), x, y, z); }
  const lantern = (x) => { add(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), mat(0x2a1d14), x, 1.5, -4.55); add(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffd27a }), x, 2.3, -4.55); const l = new THREE.PointLight(0xffb450, 6, 8, 2); l.position.set(x, 2.25, -4.3); scene.add(l); };
  lantern(-3); lantern(2.8);
  const sea = add(new THREE.PlaneGeometry(220, 90, 60, 30).rotateX(-Math.PI / 2), mat(0x16405c, { roughness: 0.35, metalness: 0.3 }), 0, -2.2, -50), seaBase = sea.geometry.attributes.position.array.slice();
  add(new THREE.CircleGeometry(6, 40), new THREE.MeshBasicMaterial({ color: 0xffb066, fog: false }), 16, 4.5, -75);

  const you = fighter({ skin: 0xd49a72, coat: 0x1f4a7a, shirt: 0xf1e6d0, pants: 0x2a2438, sash: 0xb3342c, hair: 0x3a2418, hat: 0x1b1f33, feather: 0xe8e4f0, brow: -0.1 });
  const foe = fighter({ skin: 0xc48a68, coat: 0x6e1522, shirt: 0x2a1d20, pants: 0x17131a, sash: 0xd9a82c, hair: 0x14100e, hat: 0x141014, feather: 0xc0263a, brow: 0.28, beard: true, patch: true, epaulettes: true });
  const mate = { coat: 0x2f5a3a, shirt: 0xcbbd96, pants: 0x3a2c22, sash: 0x8a5a2a, hair: 0x5a3418, hat: 0, cloth: 0xa8362c, feather: 0, beard: false, patch: false, epaulettes: false, brow: 0.15, skin: 0xb9805a };
  const sailor = fighter(mate), maat = fighter({ ...mate, coat: 0x3a3a48, cloth: 0x2f6a8a, beard: true, hair: 0x7a5a3a });
  const foes = { matrose: sailor, maat, kapitaen: foe };
  const sides = [you, foe];
  scene.add(you.root, sailor.root, maat.root, foe.root);
  you.root.position.set(-1.02, 0, 0); you.root.rotation.y = Math.PI / 2;
  for (const f of Object.values(foes)) { f.root.position.set(1.02, 0, 0); f.root.rotation.y = -Math.PI / 2; }

  // Funken und Klingenspur
  const N = 90, sparkGeo = new THREE.BufferGeometry(), sparkPos = new Float32Array(N * 3).fill(-99), sparks = [];
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMesh = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffe08a, size: 0.075, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sparkMesh.frustumCulled = false; scene.add(sparkMesh);
  let nextSpark = 0;
  const burst = (x, y, z, n, v = 4) => { for (let i = 0; i < n; i++) { sparks[nextSpark] = { x, y, z, vx: (Math.random() - 0.5) * v, vy: Math.random() * v * 0.8, vz: (Math.random() - 0.5) * v, life: 0.25 + Math.random() * 0.35 }; nextSpark = (nextSpark + 1) % N; } };

  const state = { duel: null, poses: [null, null], hurt: [0, 0], shake: 0, slow: 0, time: 0, over: 0, foe: foe };
  function target(i) {
    const s = state.duel, me = i === 0 ? s.you : s.foe, a = me.act;
    if (s.over) return (s.over === 'gewonnen') === (i === 0) ? P.sieg : P.unten;
    if (state.hurt[i] > 0) return P.getroffen;
    if (i === 1 && s.foe.stagger > 0) return P.wanken;
    if (i === 1 && s.foe.blockT > 0) return P.paradeMitte;
    if (!a) return P.wache;
    if (i === 1) return swing(a.line, a.t, a.wind, 0.55);
    if (a.k === 'parade') return a.t < MOVES.parry.hold ? (a.line === 'hoch' ? P.paradeHoch : P.paradeMitte) : P.wache;
    if (a.k === 'weg') return a.t < MOVES.weg.hold ? P.weg : P.wache;
    return swing(a.k === 'wucht' ? 'hoch' : (state.duel.you.combo % 2 ? 'stich' : 'mitte'), a.t, a.wind, MOVES[a.k].back);
  }
  function pose(f, p, breathe, dir) {
    const arm = f.arms[0], off = f.arms[1];
    arm.sh.rotation.set(p.s[0], p.s[1], p.s[2]); arm.el.rotation.x = p.e; arm.wrist.rotation.set(p.w[0], 0, p.w[1]);
    off.sh.rotation.set(0.55 + p.z * 0.5, 0, 0.55 - p.z * 0.25); off.el.rotation.x = -1.25; off.wrist.rotation.x = 0;
    f.chest.rotation.set(p.c[0] + breathe * 0.015, p.c[1], 0); f.head.rotation.set(-p.c[0] * 0.5, -p.c[1] * 0.75, 0);
    f.hips.position.set(0, 0.93 - p.y * 0.42 + breathe * 0.008, 0);
    f.sword.scale.set(1.15, 1.15, 1.08);
    const [front, back] = [f.legs[0], f.legs[1]], k = p.f;
    front.hp.rotation.x = -k * 0.75 - p.y * 0.5; front.kn.rotation.x = k * 0.7 + p.y * 1.2;
    back.hp.rotation.x = k * 0.55 - p.y * 0.35; back.kn.rotation.x = 0.28 + p.y * 1.0;
    f.root.position.x = dir * (1.02 - p.z * 0.55);
  }
  function event(e) {
    const mid = new THREE.Vector3(); sides[0].tip.getWorldPosition(mid);
    if (e.type === 'parade' || e.type === 'meisterparade' || e.type === 'geblockt') { burst(0, 1.45, 0.15, e.type === 'meisterparade' ? 40 : 16, e.type === 'meisterparade' ? 6 : 4); onSound(e.type); state.shake = e.type === 'meisterparade' ? 0.09 : 0.04; if (e.type === 'meisterparade') state.slow = 0.55; }
    else if (e.type === 'deckungbruch') { burst(0.35, 1.35, 0.1, 22, 5); onSound('deckungbruch'); state.shake = 0.08; }
    else if (e.type === 'treffer') { const i = e.who === 'you' ? 0 : 1; state.hurt[i] = e.how === 'gestreift' ? 0.08 : 0.28; state.shake = Math.min(0.14, e.dmg * 0.006); burst(i ? 0.55 : -0.55, 1.35, 0.15, 10, 2.5); onSound(i ? 'treffer' : 'autsch'); }
    else if (e.type === 'zug' && (e.k === 'hieb' || e.k === 'wucht' || e.k === 'weg')) onSound(e.k === 'weg' ? 'schritt' : 'hieb');
    else if (e.type === 'ende') { state.slow = 1.2; onSound(e.win ? 'sieg' : 'niederlage'); }
  }
  return {
    scene, camera,
    start(seed, level) {
      state.duel = createDuel(seed, level); state.poses = [P.wache, P.wache]; state.hurt = [0, 0]; state.over = 0; state.slow = 0; state.shake = 0;
      for (const [k, f] of Object.entries(foes)) f.root.visible = k === state.duel.level;
      sides[1] = state.foe = foes[state.duel.level];
      return state.duel;
    },
    command: (c) => state.duel && command(state.duel, c),
    duel: () => state.duel,
    // dt in Sekunden; liefert die neuen Ereignisse des Kampfs
    update(dt, paused) {
      const s = state.duel; if (!s) return [];
      state.time += dt;
      let k = 1; if (state.slow > 0) { state.slow -= dt; k = 0.3; }
      if (!paused) { let left = Math.min(0.1, dt) * k; while (left > 1e-4) { const h = Math.min(1 / 60, left); step(s, h); left -= h; } }
      const events = s.events.splice(0); for (const e of events) event(e);
      for (let i = 0; i < 2; i++) {
        state.hurt[i] = Math.max(0, state.hurt[i] - dt * k);
        const goal = target(i), active = (i === 0 ? s.you : s.foe).act;
        const rate = s.over ? 5 : state.hurt[i] > 0 ? 18 : active ? 30 : 11;
        state.poses[i] = mix(state.poses[i], goal, 1 - Math.exp(-dt * k * rate));
        pose(sides[i], state.poses[i], Math.sin(state.time * 2.2 + i * 2), i ? 1 : -1);
      }
      // Meer und Segel bewegen sich
      const sp = sea.geometry.attributes.position; for (let i = 0; i < sp.count; i++) sp.setY(i, seaBase[i * 3 + 1] + Math.sin(seaBase[i * 3] * 0.22 + state.time * 1.2) * 0.35 + Math.cos(seaBase[i * 3 + 2] * 0.3 + state.time) * 0.3); sp.needsUpdate = true;
      const cp = sailGeo.attributes.position; for (let i = 0; i < cp.count; i++) { const x = sailBase[i * 3], y = sailBase[i * 3 + 1]; cp.setZ(i, (1 - (x / 2.8) ** 2) * (0.35 + Math.sin(state.time * 1.6 + y * 1.5) * 0.08)); } cp.needsUpdate = true; sailGeo.computeVertexNormals();
      for (let i = 0; i < N; i++) { const q = sparks[i]; if (!q || q.life <= 0) { sparkPos[i * 3 + 1] = -99; continue; } q.life -= dt * k; q.vy -= 9 * dt * k; q.x += q.vx * dt * k; q.y += q.vy * dt * k; q.z += q.vz * dt * k; sparkPos[i * 3] = q.x; sparkPos[i * 3 + 1] = q.y; sparkPos[i * 3 + 2] = q.z; } sparkGeo.attributes.position.needsUpdate = true;
      state.shake *= Math.max(0, 1 - dt * 8);
      // Kamera: seitlich, leicht über die eigene Schulter; im Hochformat weiter weg
      const aspect = innerWidth / innerHeight; camera.aspect = aspect;
      const dist = aspect < 0.7 ? 8.8 : aspect < 1.2 ? 6.4 : 4.7, side = aspect < 1.2 ? -0.28 : -1.15, drift = Math.sin(state.time * 0.35) * 0.18;
      const slowZoom = state.slow > 0 ? 0.82 : 1;
      camera.position.set(side * slowZoom + drift + (Math.random() - 0.5) * state.shake, 1.95 + (aspect < 1 ? 0.35 : 0) + (Math.random() - 0.5) * state.shake, dist * slowZoom);
      camera.lookAt(0.08, aspect < 0.7 ? 0.95 : 1.15, 0); camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      return events;
    }
  };
}
export { LEVELS };
