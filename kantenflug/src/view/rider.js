// Der Fahrer: bewegliche Figur aus Grundformen auf einem Brett. Beine und Arme werden je Bild auf Zielpunkte gelegt.
import * as THREE from '../../vendor/three.module.js';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.04, ...extra });
const UP = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3(), mid = new THREE.Vector3();

// Glied zwischen zwei Punkten (Kapsel mit Länge 1, wird gestreckt)
function limb(parent, r, material) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, 1, 10), material);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), material);
  parent.add(m, cap);
  return (a, b) => { tmp.subVectors(b, a); const len = tmp.length() || 0.001; m.position.copy(mid.addVectors(a, b).multiplyScalar(0.5)); m.scale.set(1, len, 1); m.quaternion.setFromUnitVectors(UP, tmp.divideScalar(len)); cap.position.copy(b); };
}
// Knie oder Ellbogen: Zweigelenk-Lösung, "bend" gibt die Richtung vor
function joint(a, b, l1, l2, bend, out) {
  const d = tmp.subVectors(b, a).length(), c = Math.min(d, l1 + l2 - 0.001), t = (l1 * l1 - l2 * l2 + c * c) / (2 * c), h = Math.sqrt(Math.max(0, l1 * l1 - t * t));
  const dir = tmp.normalize(), side = bend.clone().addScaledVector(dir, -bend.dot(dir)).normalize();
  return out.copy(a).addScaledVector(dir, t).addScaledVector(side, h);
}

export function createRider(sport = 'skate', style = {}) {
  const snow = sport === 'snow';
  const root = new THREE.Group(), spin = new THREE.Group(), tilt = new THREE.Group(), board = new THREE.Group(), body = new THREE.Group();
  tilt.scale.setScalar(1.22); root.add(tilt); tilt.add(spin); spin.add(board, body);
  const hoodie = mat(snow ? 0xff5a36 : 0x1fe0c8, { emissive: snow ? 0x5a1400 : 0x0c6a60 }), hoodieDark = mat(snow ? 0xb8341c : 0x14a294, { emissive: snow ? 0x300a00 : 0x063a34 }), pants = mat(0x3b4a86, { emissive: 0x111636 }), shoe = mat(0xf2f2f2), sole = mat(0x20232b), skin = mat(0xe8b08a, { emissive: 0x3a2014 }), helmet = mat(0xff8a2f, { roughness: 0.4, emissive: 0x6a2600 }), deck = mat(0x2a2236), grip = mat(0xffc23c), wheel = mat(0xf6f1e4), metal = mat(0x9aa7b8, { metalness: 0.6, roughness: 0.35 });
  if (snow) {
    // Snowboard: lang, ohne Rollen, mit Bindungen
    const deckTop = mat(0x6a35d9, { emissive: 0x1c0a48 }), base = mat(0x16d0e8, { emissive: 0x05404a });
    const mid = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.06, 0.34), deckTop); mid.position.y = 0.15; board.add(mid);
    const under = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.02, 0.32), base); under.position.y = 0.11; board.add(under);
    for (const s of [-1, 1]) { const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 16, 1, false, s > 0 ? 0 : Math.PI, Math.PI), deckTop); tip.position.set(s * 0.675, 0.175, 0); tip.rotation.z = s * 0.34; board.add(tip); const bind = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.28), sole); bind.position.set(s * 0.3, 0.2, 0); board.add(bind); }
  } else {
  // Brett
  const plank = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.055, 0.34), deck); plank.position.y = 0.17; board.add(plank);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.02, 0.1), grip); stripe.position.y = 0.135; board.add(stripe);
  for (const s of [-1, 1]) {
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.055, 16, 1, false, s > 0 ? 0 : Math.PI, Math.PI), deck);
    nose.position.set(s * 0.575, 0.185, 0); nose.rotation.z = s * 0.22; board.add(nose);
    const truck = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.36), metal); truck.position.set(s * 0.36, 0.11, 0); board.add(truck);
    for (const z of [-0.18, 0.18]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.07, 14), wheel); w.rotation.x = Math.PI / 2; w.position.set(s * 0.36, 0.075, z); board.add(w); }
  }
  }
  // Körper
  const torso = new THREE.Group(); body.add(torso);
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.18, 0.56, 14), hoodie); chest.position.y = 0.28; chest.scale.z = 0.78; torso.add(chest);
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.235, 14, 10), hoodie); shoulders.position.y = 0.52; shoulders.scale.set(1, 0.6, 0.8); torso.add(shoulders);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 8, 18), hoodieDark); hem.rotation.x = Math.PI / 2; hem.position.y = 0.02; hem.scale.y = 0.78; torso.add(hem);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), hoodieDark); hood.position.set(-0.13, 0.56, 0); hood.scale.set(0.8, 0.8, 1); torso.add(hood);
  const head = new THREE.Group(); head.position.y = 0.78; torso.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 14), skin));
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), helmet); cap.position.y = 0.035; head.add(cap);
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.182, 0.018, 6, 20), sole); brim.rotation.x = Math.PI / 2; brim.position.y = 0.01; head.add(brim);
  for (const z of [-0.07, 0.07]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), sole); eye.position.set(0.155, -0.025, z); head.add(eye); }
  const legs = [-1, 1].map(() => ({ up: limb(body, 0.11, pants), low: limb(body, 0.09, pants), foot: new THREE.Group() }));
  legs.forEach((l) => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.15), shoe); const b = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.16), sole); b.position.y = -0.055; l.foot.add(s, b); body.add(l.foot); });
  const arms = [-1, 1].map(() => ({ up: limb(body, 0.075, hoodie), low: limb(body, 0.06, hoodie), hand: new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), skin) }));
  arms.forEach((a) => body.add(a.hand));
  // Farben aus der Werkstatt
  if (style.outfit !== undefined && style.outfit !== null) { hoodie.color.set(style.outfit); hoodie.emissive.set(style.outfit).multiplyScalar(0.3); hoodieDark.color.set(style.outfit).multiplyScalar(0.7); hoodieDark.emissive.set(style.outfit).multiplyScalar(0.12); }
  if (style.deck !== undefined && style.deck !== null) board.traverse((o) => { if (o.isMesh && o.material !== wheel && o.material !== metal && o.material !== sole) { o.material = o.material.clone(); o.material.color.set(style.deck); o.material.emissive.set(style.deck).multiplyScalar(0.25); } });
  root.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  // Geisterfahrer: durchscheinend und hellblau
  if (style.ghost) root.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.34; o.material.depthWrite = false; o.material.color.set(0x9fe8ff); if (o.material.emissive) o.material.emissive.set(0x2a6a8a); } });

  const V = () => new THREE.Vector3();
  const pose = { crouch: 0, lean: 0, arm: 0, grab: 0 };
  const hipP = V(), footP = V(), knee = V(), shoulder = V(), handP = V(), elbow = V();
  // s: Zustand der Spiellogik, theta: Neigung der Bahn, dt: Bildzeit, t: Uhr
  let angle = 0, yaw = 0, fall = 0;
  function update(s, x, y, theta, dt, t) {
    const p = s.p, k = (r) => 1 - Math.exp(-dt * r);
    root.position.set(x, y + (snow && p.flip && !p.flip.done ? 0.35 : 0), 0);
    const air = p.state === 'air', grind = p.state === 'grind', manual = p.state === 'manual', bail = p.state === 'bail';
    // Neigung: am Boden der Bahn folgen, in der Luft zur Landebahn drehen
    const target = grind ? 0 : manual ? p.face * 0.26 : air ? theta * 0.75 : theta;
    angle += (target - angle) * k(air ? 5 : 18);
    tilt.rotation.z = angle + (grind || manual ? p.bal * 0.22 : 0);
    const faceYaw = p.face > 0 ? 0 : Math.PI;
    let diff = faceYaw - yaw; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); yaw += diff * k(14);
    spin.rotation.y = yaw + (air ? p.rot * Math.PI / 180 : 0);
    // Brett: Flips und Griffe
    board.rotation.set(0, 0, 0); board.position.set(0, 0, 0);
    if (p.flip && !p.flip.done) {
      const a = Math.min(1, p.flip.t / (snow ? 0.5 : 0.42)) * Math.PI * 2;
      if (snow) { const dir = p.flip.name === 'Frontflip' ? -1 : 1; tilt.rotation.z += dir * p.face * a; if (p.flip.name === 'Cork') spin.rotation.y += a; }
      else { if (p.flip.name === 'Pop Shove-it') board.rotation.y = a; else board.rotation.x = (p.flip.name === 'Heelflip' ? -a : a); board.position.y = -0.14 * Math.sin(a / 2); }
    }
    if (grind) { const last = s.combo.items.length ? s.combo.items[s.combo.items.length - 1].name : ''; board.rotation.z = last === 'Nosegrind' || last === 'Nosepress' ? -0.2 : last === '5-0' || last === 'Tailpress' ? 0.2 : 0; if (last === 'Boardslide') board.rotation.y = Math.PI / 2.6; }
    fall += ((bail ? 1 : 0) - fall) * k(bail ? 10 : 6);
    const wantCrouch = p.charge > 0 ? 0.85 : grind ? 0.45 : manual ? 0.3 : air ? (p.grab ? 1 : p.flip && !p.flip.done ? 0.75 : 0.4) : 0.2 + Math.min(0.35, Math.abs(theta) * 0.4);
    pose.crouch += (wantCrouch - pose.crouch) * k(16);
    pose.grab += ((p.grab ? 1 : 0) - pose.grab) * k(14);
    const lift = air && p.flip && !p.flip.done ? 0.2 : 0;
    const c = pose.crouch, breathe = Math.sin(t * 3) * 0.008;
    body.rotation.z = -fall * 1.35; body.position.set(fall * 0.55, -fall * 0.12, fall * 0.25);
    if (bail) { board.position.x = -(1 - p.bail / 1.1) * 1.4; board.rotation.y = fall * 1.8; }
    hipP.set(-0.05 + pose.grab * 0.02, 0.98 - c * 0.4 + lift + breathe, 0);
    torso.position.copy(hipP);
    torso.rotation.set(0, 0, -0.18 - c * 0.5 - pose.grab * 0.2);
    head.rotation.z = 0.18 + c * 0.4;
    legs.forEach((l, i) => {
      const side = i ? 1 : -1;
      footP.set(side * 0.3, 0.27 + lift, 0);
      l.foot.position.copy(footP);
      const h = V().copy(hipP).add(V().set(side * 0.07, 0, side * 0.04));
      joint(h, footP.clone().setY(footP.y + 0.04), 0.42, 0.42, V().set(side * 0.25 + 0.5, 0.1, side * 0.15), knee);
      l.up(h, knee); l.low(knee, footP.clone().setY(footP.y + 0.04));
    });
    const sway = grind || manual ? p.bal : 0;
    arms.forEach((a, i) => {
      const side = i ? 1 : -1;
      shoulder.set(0, 0.5, side * 0.25).applyAxisAngle(V().set(0, 0, 1), torso.rotation.z).add(hipP);
      if (air) handP.set(side * 0.42, shoulder.y + 0.12, side * 0.45);
      else if (grind || manual) handP.set(side * 0.52, shoulder.y - 0.05 - side * sway * 0.35, side * 0.4);
      else handP.set(side * 0.28 + 0.12 + Math.sin(t * 9 + side) * Math.min(0.06, Math.abs(p.v) * 0.006), shoulder.y - 0.4, side * 0.42);
      // Griff ans Brett: Indy hinten mittig, Melon vorn, Tail am Ende
      if (pose.grab > 0.01 && i === 1) { const gx = p.grab ? (p.grab.name === 'Tail Grab' ? -0.55 : p.grab.name === 'Melon Grab' ? 0.12 : -0.02) : 0; handP.lerp(V().set(gx, 0.2 + lift, p.grab && p.grab.name === 'Melon Grab' ? -0.2 : 0.2), pose.grab); }
      joint(shoulder, handP, 0.32, 0.34, V().set(-0.3, -0.2, side), elbow);
      a.up(shoulder, elbow); a.low(elbow, handP); a.hand.position.copy(handP);
    });
  }
  return { root, update };
}
