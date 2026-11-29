// 3D-Szene: Rasen, Tore, Ränge, 22 instanzierte Figuren, Ball und Fernsehkamera. Liest nur den Spielzustand.
import * as THREE from '../vendor/three.module.js';
import { PITCH } from './config.js';
import { CLUBS, pickKits } from './teams.js';
import { ACT, N, dirOf } from './sim.js';

const SCALE = 1.2;                                   // Figuren etwas größer als echt, damit sie auf kleinen Bildschirmen lesbar bleiben
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SKIN = [0xf1c7a3, 0xd9a178, 0xa86f4c, 0x73472f, 0xe8b48e], HAIR = [0x1c120c, 0x4a2c17, 0x8a5a28, 0xd9b26a, 0x2a2a30];
function seeded(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function canvasTexture(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

function pitchTexture() {
  const mx = 6, mz = 5, W = (PITCH.halfL + mx) * 2, H = (PITCH.halfW + mz) * 2;
  const tex = canvasTexture(2048, 1448, (g, w, h) => {
    const k = w / W, kz = h / H, X = (x) => (x + W / 2) * k, Z = (z) => (z + H / 2) * kz;
    g.fillStyle = '#237a3c'; g.fillRect(0, 0, w, h);
    const band = (PITCH.halfL * 2) / 18;
    for (let i = -2; i < 20; i++) { g.fillStyle = i % 2 ? '#2b9148' : '#30a052'; g.fillRect(X(-PITCH.halfL + i * band), 0, band * k + 1, h); }
    g.fillStyle = 'rgba(0,20,10,.22)'; g.fillRect(0, 0, w, Z(-PITCH.halfW)); g.fillRect(0, Z(PITCH.halfW), w, h); g.fillRect(0, Z(-PITCH.halfW), X(-PITCH.halfL), Z(PITCH.halfW) - Z(-PITCH.halfW)); g.fillRect(X(PITCH.halfL), Z(-PITCH.halfW), w, Z(PITCH.halfW) - Z(-PITCH.halfW));
    const rnd = seeded(7); for (let i = 0; i < 26000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.06)'; g.fillRect(rnd() * w, rnd() * h, 2, 3); }
    g.strokeStyle = '#eefcf2'; g.fillStyle = '#eefcf2'; g.lineWidth = 0.22 * k;
    const rect = (x0, z0, x1, z1) => g.strokeRect(X(x0), Z(z0), (x1 - x0) * k, (z1 - z0) * kz);
    const dot = (x, z) => { g.beginPath(); g.arc(X(x), Z(z), 0.25 * k, 0, 7); g.fill(); };
    rect(-PITCH.halfL, -PITCH.halfW, PITCH.halfL, PITCH.halfW);
    g.beginPath(); g.moveTo(X(0), Z(-PITCH.halfW)); g.lineTo(X(0), Z(PITCH.halfW)); g.stroke();
    g.beginPath(); g.ellipse(X(0), Z(0), PITCH.circle * k, PITCH.circle * kz, 0, 0, 7); g.stroke(); dot(0, 0);
    for (const s of [-1, 1]) {
      const e = s * PITCH.halfL;
      rect(Math.min(e, e - s * PITCH.boxDepth), -PITCH.boxHalf, Math.max(e, e - s * PITCH.boxDepth), PITCH.boxHalf);
      rect(Math.min(e, e - s * PITCH.sixDepth), -PITCH.sixHalf, Math.max(e, e - s * PITCH.sixDepth), PITCH.sixHalf);
      dot(e - s * PITCH.spot, 0);
      const a = Math.acos((PITCH.boxDepth - PITCH.spot) / PITCH.circle);
      g.beginPath(); g.ellipse(X(e - s * PITCH.spot), Z(0), PITCH.circle * k, PITCH.circle * kz, 0, (s > 0 ? Math.PI : 0) - a, (s > 0 ? Math.PI : 0) + a); g.stroke();
      for (const t of [-1, 1]) { g.beginPath(); g.arc(X(e), Z(t * PITCH.halfW), 1 * k, s > 0 ? (t > 0 ? Math.PI : Math.PI / 2) : (t > 0 ? Math.PI * 1.5 : 0), s > 0 ? (t > 0 ? Math.PI * 1.5 : Math.PI) : (t > 0 ? Math.PI * 2 : Math.PI / 2)); g.stroke(); }
    }
  });
  return { tex, W, H };
}

export function createView(container, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x070a1f); container.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x0a1030, 150, 290);
  const camera = new THREE.PerspectiveCamera(28, 1, 1, 500);
  scene.add(new THREE.HemisphereLight(0xdde8ff, 0x2a4a30, 1.9));
  const sun = new THREE.DirectionalLight(0xfff4dd, 1.5); sun.position.set(25, 60, 35); scene.add(sun);
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  const instanced = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; scene.add(m); return m; };
  const put = (mesh, i, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => { dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz); dummy.scale.set(sx, sy, sz); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); };

  /* ---------- Stadion ---------- */
  const pt = pitchTexture();
  const turf = new THREE.Mesh(new THREE.PlaneGeometry(pt.W, pt.H), new THREE.MeshLambertMaterial({ map: pt.tex })); turf.rotation.x = -Math.PI / 2; scene.add(turf);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 360), new THREE.MeshLambertMaterial({ color: 0x141a3a })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.06; scene.add(ground);
  // Tore
  const bars = instanced(new THREE.CylinderGeometry(1, 1, 1, 8), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x555566 }), 10);
  const netPts = []; let bi = 0;
  for (const s of [-1, 1]) {
    const x = s * PITCH.halfL, back = s * (PITCH.halfL + PITCH.goalDepth), hh = PITCH.goalH, gz = PITCH.goalHalf;
    for (const z of [-gz, gz]) put(bars, bi++, x, hh / 2, z, 0.08, hh, 0.08);
    put(bars, bi++, x, hh, 0, 0.08, gz * 2 + 0.16, 0.08, Math.PI / 2);
    for (const z of [-gz, gz]) put(bars, bi++, back, hh * 0.4, z, 0.035, hh * 0.8, 0.035);
    const line = (a, b) => netPts.push(...a, ...b);
    for (let i = 0; i <= 12; i++) { const z = -gz + (gz * 2 * i) / 12; line([x, hh, z], [back, hh * 0.8, z]); line([back, hh * 0.8, z], [back, 0, z]); }
    for (let i = 0; i <= 5; i++) { const y = (hh * 0.8 * i) / 5; line([back, y, -gz], [back, y, gz]); for (const z of [-gz, gz]) line([x, (hh * i) / 5, z], [back, y, z]); }
    for (let i = 1; i < 4; i++) { const u = i / 4, px = x + (back - x) * u, y = hh - hh * 0.2 * u; line([px, y, -gz], [px, y, gz]); for (const z of [-gz, gz]) line([px, 0, z], [px, y, z]); }
  }
  const netGeo = new THREE.BufferGeometry(); netGeo.setAttribute('position', new THREE.Float32BufferAttribute(netPts, 3));
  // das Netz beult sich aus, wenn der Ball hineinfliegt
  const netBase = Float32Array.from(netPts), wave = { t: 9, x: 0, y: 0, z: 0, armed: true };
  function ripple(b, dt) {
    const inNet = Math.abs(b.x) > PITCH.halfL + 0.5 && Math.abs(b.z) < PITCH.goalHalf + 0.2 && b.y < PITCH.goalH + 0.2;
    if (inNet && wave.armed && Math.abs(b.x) > PITCH.halfL + 1.1) { Object.assign(wave, { t: 0, x: Math.sign(b.x) * (PITCH.halfL + PITCH.goalDepth), y: b.y, z: b.z, armed: false }); }
    if (!inNet) wave.armed = true;
    if (wave.t > 1.4) return;
    wave.t += dt; const a = netGeo.attributes.position.array, done = wave.t > 1.4, amp = done ? 0 : 0.85 * Math.exp(-wave.t * 2.6) * Math.cos(wave.t * 15), side = Math.sign(wave.x);
    for (let i = 0; i < netBase.length; i += 3) {
      const back = (Math.abs(netBase[i]) - PITCH.halfL) / PITCH.goalDepth;
      const near = Math.sign(netBase[i]) === side && back > 0.05 ? Math.exp(-((netBase[i + 1] - wave.y) ** 2 + (netBase[i + 2] - wave.z) ** 2) / 2.2) * Math.min(1, back) : 0;
      a[i] = netBase[i] + side * amp * near;
    }
    netGeo.attributes.position.needsUpdate = true;
  }
  scene.add(new THREE.LineSegments(netGeo, new THREE.LineBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.45 })));
  // Ränge: gegenüber und hinter beiden Toren, die Kameraseite bleibt offen
  const unit = new THREE.BoxGeometry(1, 1, 1), rows = [], seats = [], rnd = seeded(31);
  const TIERS = 6;
  for (let t = 0; t < TIERS; t++) {
    const h = 1.2 + t * 1.25, off = t * 1.9;
    rows.push({ x: 0, z: -(PITCH.halfW + 8 + off), sx: PITCH.halfL * 2 + 22 + off * 2, sz: 1.9, h });
    for (const s of [-1, 1]) rows.push({ x: s * (PITCH.halfL + 8 + off), z: 0, sx: 1.9, sz: PITCH.halfW * 2 + 10, h });
  }
  const stands = instanced(unit, new THREE.MeshLambertMaterial(), rows.length);
  rows.forEach((r, i) => { put(stands, i, r.x, r.h / 2, r.z, r.sx, r.h, r.sz); stands.setColorAt(i, color.setHex((i / 3) % 2 < 1 ? 0x232a55 : 0x2b3367)); });
  const FANS = [0xff5a36, 0x2f7dff, 0xf2f5ff, 0xffd21f, 0x8890c0, 0x3d4580, 0xc0425a];
  for (const r of rows) { const long = r.sx > r.sz, len = long ? r.sx : r.sz; for (let d = -len / 2 + 0.6; d < len / 2 - 0.4; d += 1.25) { if (rnd() < 0.2) continue; seats.push({ x: r.x + (long ? d : 0), y: r.h + 0.4, z: r.z + (long ? 0 : d), p: rnd() * 6.28, c: FANS[Math.floor(rnd() * FANS.length)] }); } }
  const crowd = instanced(new THREE.BoxGeometry(0.55, 0.85, 0.55), new THREE.MeshLambertMaterial({ emissive: 0x15152a }), seats.length);
  const seatCrowd = (jump, time) => { seats.forEach((q, i) => put(crowd, i, q.x, q.y + (jump ? Math.max(0, Math.sin(time * 9 + q.p)) * 0.7 * jump : 0), q.z)); crowd.instanceMatrix.needsUpdate = true; };
  seats.forEach((q, i) => crowd.setColorAt(i, color.setHex(q.c))); seatCrowd(0, 0);
  // Ränge in den Farben der Begegnung: hinter jedem Tor ein Fanblock, gegenüber gemischt
  function dress(kits) {
    const pale = (c) => color.setHex(c).multiplyScalar(0.85);
    seats.forEach((q, i) => {
      const team = q.x < -PITCH.halfL ? 0 : q.x > PITCH.halfL ? 1 : q.x < 0 ? 0 : 1, behind = Math.abs(q.x) > PITCH.halfL, r = (i * 7919) % 100;
      if (r < (behind ? 70 : 42)) crowd.setColorAt(i, pale(r % 3 === 0 ? kits[team].trim : kits[team].shirt)); else crowd.setColorAt(i, color.setHex(q.c));
    });
    crowd.instanceColor.needsUpdate = true;
  }
  const glowTex = canvasTexture(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,248,220,.65)'); r.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const glows = instanced(new THREE.PlaneGeometry(1, 1), glowMat, 4);
  const beams = instanced(new THREE.ConeGeometry(1, 1, 18, 1, true).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: 0xbfd2ff, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), 4);
  const masts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => new THREE.Vector3(a * (PITCH.halfL + 22), 24.5, b * (PITCH.halfW + 20)));
  masts.forEach((m, i) => { const to = new THREE.Vector3(m.x * 0.45, 0, m.z * 0.35), dir = to.clone().sub(m); dummy.position.copy(m); dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize()); dummy.scale.set(11, dir.length(), 11); dummy.updateMatrix(); beams.setMatrixAt(i, dummy.matrix); dummy.quaternion.identity(); });
  function shine() { masts.forEach((m, i) => { dummy.position.copy(m); dummy.quaternion.copy(camera.quaternion); dummy.scale.set(16, 16, 1); dummy.updateMatrix(); glows.setMatrixAt(i, dummy.matrix); }); dummy.quaternion.identity(); glows.instanceMatrix.needsUpdate = true; }
  // Blitzlichter beim Torjubel
  const FLASH = 36, flashes = instanced(new THREE.PlaneGeometry(1, 1), glowMat, FLASH); flashes.visible = false;
  function flash(on) {
    flashes.visible = on; if (!on) return;
    for (let i = 0; i < FLASH; i++) { const q = seats[Math.floor(Math.random() * seats.length)], s = Math.random() < 0.5 ? 0 : 1.2 + Math.random() * 1.8; dummy.position.set(q.x, q.y + 0.6, q.z); dummy.quaternion.copy(camera.quaternion); dummy.scale.set(s, s, 1); dummy.updateMatrix(); flashes.setMatrixAt(i, dummy.matrix); }
    dummy.quaternion.identity(); flashes.instanceMatrix.needsUpdate = true;
  }
  // Banden mit erfundenen Namen
  const adTex = canvasTexture(1024, 64, (g, w, h) => {
    const items = [['LICHTWERK', '#ff5a36'], ['ELEVEN NIGHTS', '#ffd34d'], ['NORDHAFEN', '#2f7dff'], ['FLUTLICHT', '#2ee59d']];
    g.font = 'italic 900 34px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    items.forEach(([t, c], i) => { g.fillStyle = '#0c1030'; g.fillRect(i * 256, 0, 256, h); g.fillStyle = c; g.fillRect(i * 256, h - 7, 256, 7); g.fillStyle = '#fff'; g.fillText(t, i * 256 + 128, h / 2 - 2, 236); });
  });
  const boards = instanced(new THREE.PlaneGeometry(26, 1.15), new THREE.MeshBasicMaterial({ map: adTex }), 10);
  let ad = 0;
  for (let i = -2; i <= 1; i++) put(boards, ad++, i * 26.5 + 13.25, 0.62, -(PITCH.halfW + 5.4));
  for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) put(boards, ad++, s * (PITCH.halfL + 5.4), 0.62, i * 26.5, 1, 1, 1, 0, -s * Math.PI / 2);
  const poles = instanced(new THREE.CylinderGeometry(0.25, 0.4, 24, 6), new THREE.MeshLambertMaterial({ color: 0x8a93c4 }), 4);
  const lamps = instanced(new THREE.BoxGeometry(5, 2.4, 0.5), new THREE.MeshBasicMaterial({ color: 0xfffbe8, fog: false }), 4);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b], i) => { const x = a * (PITCH.halfL + 22), z = b * (PITCH.halfW + 20); put(poles, i, x, 12, z); put(lamps, i, x, 24.5, z, 1, 1, 1, 0, Math.atan2(-x, -z)); });

  /* ---------- Figuren ---------- */
  const mat = new THREE.MeshLambertMaterial({ emissive: 0x161616 });
  // Runde Formen aus Drehkörpern: Profil als [Radius, Höhe] von unten nach oben
  const turned = (profile, seg, depth = 1) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg).scale(1, 1, depth);
  // Glied mit gerundeten Enden, vom Gelenk (Ursprung) nach unten
  const limb = (r0, r1, len) => turned([[0.001, -len - r1 * 0.8], [r1 * 0.72, -len - r1 * 0.5], [r1, -len], [(r0 + r1) * 0.53, -len * 0.55], [r0 * 1.04, -len * 0.25], [r0, 0], [r0 * 0.72, r0 * 0.55], [0.001, r0 * 0.8]], 7);
  const oval = (rx, ry, rz, x = 0, y = 0, z = 0, w = 8, h = 6) => new THREE.SphereGeometry(1, w, h).scale(rx, ry, rz).translate(x, y, z);
  // mehrere Formen zu einem Teil verschmelzen
  const join = (...list) => {
    const pos = [], nor = [];
    for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; for (const v of g.attributes.position.array) pos.push(v); for (const v of g.attributes.normal.array) nor.push(v); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
  };
  const PARTS = {
    torso: [join(turned([[0.001, -0.33], [0.17, -0.3], [0.185, -0.18], [0.215, 0.02], [0.262, 0.17], [0.255, 0.25], [0.17, 0.31], [0.075, 0.34], [0.001, 0.345]], 11, 0.66),
      oval(0.105, 0.095, 0.12, -0.235, 0.19, 0, 7, 5), oval(0.105, 0.095, 0.12, 0.235, 0.19, 0, 7, 5)), 1],
    shorts: [join(turned([[0.001, -0.16], [0.19, -0.14], [0.225, -0.05], [0.2, 0.08], [0.17, 0.135], [0.001, 0.14]], 9, 0.74)), 1],
    head: [join(oval(0.158, 0.18, 0.165, 0, 0.005, 0, 11, 8), oval(0.115, 0.095, 0.12, 0, -0.065, 0.032, 7, 5), oval(0.026, 0.045, 0.032, -0.155, -0.005, 0, 5, 3), oval(0.026, 0.045, 0.032, 0.155, -0.005, 0, 5, 3),
      oval(0.023, 0.034, 0.028, 0, -0.025, 0.163, 5, 3), new THREE.CylinderGeometry(0.068, 0.082, 0.16, 7, 1, true).translate(0, -0.17, -0.01)), 1],
    hair: [join(new THREE.SphereGeometry(0.178, 11, 5, 0, Math.PI * 2, 0, Math.PI * 0.47).scale(0.97, 1.05, 1.02).rotateX(-0.32), oval(0.15, 0.13, 0.12, 0, 0.01, -0.062, 7, 5), oval(0.1, 0.05, 0.085, 0.028, 0.158, 0.075, 6, 4)), 1],
    uarm: [limb(0.09, 0.066, 0.31), 2], farm: [limb(0.066, 0.045, 0.27), 2], trunk: [turned([[0.001, -0.29], [0.124, -0.285], [0.142, -0.2], [0.156, -0.06], [0.152, 0.04], [0.001, 0.13]], 8), 2], thigh: [limb(0.128, 0.083, 0.45), 2], shin: [limb(0.088, 0.055, 0.41), 2],
    hand: [oval(0.047, 0.07, 0.057, 0, -0.335, 0.006, 6, 4), 2],
    boot: [join(oval(0.087, 0.065, 0.17, 0, 0.012, 0.018, 8, 5), oval(0.072, 0.07, 0.085, 0, 0.045, -0.045, 6, 4)), 2]
  };
  // Augen und Brauen behalten ihre Farbe (eigenes Teil ohne Einfärben)
  const faces = instanced(join(...[-1, 1].flatMap((s) => [oval(0.021, 0.025, 0.012, s * 0.058, 0.018, 0.156, 5, 3), new THREE.BoxGeometry(0.06, 0.016, 0.016).rotateZ(s * -0.1).translate(s * 0.06, 0.064, 0.157)])), new THREE.MeshBasicMaterial({ color: 0x20141a }), N);
  const meshes = {};
  for (const [name, [geo, n]] of Object.entries(PARTS)) meshes[name] = instanced(geo, mat, N * n);
  // Gelenke: ein Gerüst, das für jede Figur neu gestellt wird
  const J = {}; const node = (name, parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); if (parent) parent.add(o); J[name] = o; return o; };
  const root = node('root', null, 0, 0, 0); root.scale.setScalar(SCALE);
  const hips = node('hips', root, 0, 0.98, 0); node('shorts', hips, 0, 0, 0); const chest = node('chest', hips, 0, 0.08, 0);
  node('torso', chest, 0, 0.32, 0); const neck = node('neck', chest, 0, 0.8, 0); node('head', neck, 0, 0, 0); node('hair', neck, 0, 0.02, -0.012);
  for (const [i, side] of [[0, -1], [1, 1]]) {
    const sh = node('sh' + i, chest, side * 0.3, 0.55, 0), el = node('el' + i, sh, 0, -0.32, 0); node('uarm' + i, sh, 0, 0, 0); node('farm' + i, el, 0, 0, 0);
    const hp = node('hp' + i, hips, side * 0.13, -0.04, 0), kn = node('kn' + i, hp, 0, -0.45, 0); node('thigh' + i, hp, 0, 0, 0); node('shin' + i, kn, 0, 0, 0); node('hand' + i, el, 0, 0, 0); node('trunk' + i, hp, 0, 0, 0); node('boot' + i, kn, 0, -0.45, 0.07);
  }
  const phase = Array.from({ length: N }, (_, i) => (i * 1.7) % 6.28);
  // Weiche Übergänge: jede Figur gleitet von ihrer letzten Haltung zur neuen, statt umzuspringen
  const SOFT = ['hips', 'chest', 'neck', 'sh0', 'sh1', 'el0', 'el1', 'hp0', 'hp1', 'kn0', 'kn1'];
  const past = Array.from({ length: N }, () => ({ rot: new Float32Array(SOFT.length * 3), y: 0, face: 0, speed: 0, x: 0, z: 0, set: false }));
  function smooth(i, p, dt) {
    const m = past[i], jump = !m.set || Math.hypot(p.x - m.x, p.z - m.z) > 2.5;      // Anstoß, Schnitt in der Wiederholung
    const quick = p.act === ACT.kick || p.act === ACT.poke || p.act === ACT.dive;
    const k = jump ? 1 : 1 - Math.exp(-dt * (quick ? 30 : p.act ? 20 : 14));
    SOFT.forEach((name, n) => {
      const r = J[name].rotation, o = n * 3;
      m.rot[o] += (r.x - m.rot[o]) * k; m.rot[o + 1] += (r.y - m.rot[o + 1]) * k; m.rot[o + 2] += (r.z - m.rot[o + 2]) * k;
      r.set(m.rot[o], m.rot[o + 1], m.rot[o + 2]);
    });
    m.y += (J.hips.position.y - m.y) * k; J.hips.position.y = m.y;
    m.x = p.x; m.z = p.z; m.set = true;
  }
  // Blickrichtung und Tempo ebenfalls geglättet
  function turn(i, p, v, dt) {
    const m = past[i], jump = !m.set || Math.hypot(p.x - m.x, p.z - m.z) > 2.5, goal = Math.PI / 2 - p.f;
    if (jump) { m.face = goal; m.speed = v; }
    else { m.face += Math.atan2(Math.sin(goal - m.face), Math.cos(goal - m.face)) * (1 - Math.exp(-dt * 15)); m.speed += (v - m.speed) * (1 - Math.exp(-dt * 9)); }
    return m;
  }
  // die laufende Begegnung: Mannschaften, Trikots, Kader
  let line = { teams: [CLUBS[0], CLUBS[1]], kits: pickKits(CLUBS[0], CLUBS[1]), squads: [CLUBS[0].players, CLUBS[1].players] };
  function paint() {
    const set = (n, i, c) => meshes[n].setColorAt(i, color.setHex(c));
    for (let i = 0; i < N; i++) {
      const team = line.kits[i < 11 ? 0 : 1], gk = i % 11 === 0, shirt = gk ? team.gk : team.shirt, shorts = gk ? 0x1a1a28 : team.shorts, skin = SKIN[(i * 7 + 3) % SKIN.length], hair = HAIR[(i * 5 + 1) % HAIR.length];
      set('torso', i, shirt); set('shorts', i, shorts); set('head', i, skin); set('hair', i, hair);
      for (let k = 0; k < 2; k++) { const j = i * 2 + k; set('uarm', j, gk ? shirt : team.trim); set('farm', j, gk ? shirt : skin); set('hand', j, gk ? 0xf4f4f4 : skin); set('thigh', j, skin); set('trunk', j, shorts); set('shin', j, gk ? shorts : shirt); set('boot', j, 0x15151c); }
    }
    for (const m of Object.values(meshes)) if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  paint();
  function pose(i, p, s, dt, time) {
    const v = Math.hypot(p.vx, p.vz), soft = turn(i, p, v, dt), a = Math.min(1, soft.speed / 6.5), holder = s.ball.own === i;
    phase[i] = (phase[i] + v * dt * 2.35 / (1 + v * 0.09)) % (Math.PI * 2);
    const sw = Math.sin(phase[i]), cw = Math.cos(phase[i]);
    const ry = soft.face;
    root.position.set(p.x, 0, p.z); root.rotation.set(0, ry, 0);
    hips.position.y = 0.98 - a * 0.04 + Math.abs(cw) * a * 0.06 + (v < 0.3 ? Math.sin(time * 2.2 + i) * 0.008 : 0);
    hips.rotation.set(0, 0, 0); chest.rotation.set(a * 0.22, sw * a * 0.14, 0); neck.rotation.set(-a * 0.1, 0, 0);
    for (let k = 0; k < 2; k++) {
      const m = k ? -1 : 1, sh = J['sh' + k], el = J['el' + k], hp = J['hp' + k], kn = J['kn' + k];
      hp.rotation.set(-sw * m * a * 1.0 - a * 0.08, 0, 0); kn.rotation.set(Math.max(0, cw * m) * a * 1.5 + 0.06, 0, 0);
      sh.rotation.set(sw * m * a * 0.9, 0, (k ? 1 : -1) * 0.13); el.rotation.set(-0.25 - a * 1.0, 0, 0);
    }
    const t = p.at;
    if (p.act === ACT.kick) {
      const u = t < 0.1 ? t / 0.1 : 1, back = t < 0.1 ? 0.9 * u : t < 0.22 ? 0.9 - 2.4 * ((t - 0.1) / 0.12) : -1.5 + (t - 0.22) * 8;
      J.hp1.rotation.x = Math.min(0, back) + Math.max(0, back); J.kn1.rotation.x = t < 0.12 ? 1.3 : 0.15; J.hp0.rotation.x = -0.1; J.kn0.rotation.x = 0.25; chest.rotation.x = 0.12; J.sh0.rotation.z = -1.0; J.sh1.rotation.z = 0.5;
    } else if (p.act === ACT.slide || p.act === ACT.down) {
      const u = p.act === ACT.slide ? Math.min(1, t / 0.12) : 1 - clamp((t - 0.35) / 0.25, 0, 1);
      hips.position.y = 0.98 - u * 0.7; hips.rotation.x = -1.15 * u; hips.rotation.z = 0.25 * u;
      J.hp0.rotation.x = -0.45 * u; J.hp1.rotation.x = -0.1 * u; J.kn0.rotation.x = 0.1; J.kn1.rotation.x = 1.2 * u;
      J.sh0.rotation.set(0.9 * u, 0, -1.0 * u); J.sh1.rotation.set(0.5 * u, 0, 0.8 * u);
    } else if (p.act === ACT.dive) {
      const lx = Math.cos(ry) * 0 - Math.sin(ry) * (Math.sign(p.vz) || 1), u = Math.min(1, t / 0.2) * (1 - clamp((t - 0.55) / 0.2, 0, 1)), side = lx >= 0 ? 1 : -1;
      hips.rotation.z = -side * 1.35 * u; hips.position.y = 0.98 - u * 0.35 + Math.sin(Math.min(1, t / 0.45) * Math.PI) * 0.35;
      for (let k = 0; k < 2; k++) { J['sh' + k].rotation.set(0, 0, (k ? 1 : -1) * 2.8 * u); J['el' + k].rotation.x = 0; J['hp' + k].rotation.x = 0.15; J['kn' + k].rotation.x = 0.35; }
    } else if (p.act === ACT.poke) {
      const u = Math.sin(clamp(t / 0.32, 0, 1) * Math.PI);
      hips.position.y -= 0.2 * u; chest.rotation.x = 0.35 * u; J.hp1.rotation.x = -1.35 * u; J.kn1.rotation.x = 0.1; J.hp0.rotation.x = 0.45 * u; J.kn0.rotation.x = 0.9 * u; J.sh0.rotation.set(0.6 * u, 0, -0.9 * u); J.sh1.rotation.set(-0.4 * u, 0, 0.9 * u);
    } else if (p.act === ACT.header) {
      const u = Math.sin(clamp(t / 0.45, 0, 1) * Math.PI); hips.position.y += u * 0.5; chest.rotation.x = -0.3 + t * 1.6; J.kn0.rotation.x = J.kn1.rotation.x = 0.7 * u; J.sh0.rotation.z = -0.9 * u; J.sh1.rotation.z = 0.9 * u;
    } else if (p.act === ACT.stumble) { chest.rotation.x = 0.6; J.sh0.rotation.set(-0.8, 0, -0.7); J.sh1.rotation.set(-0.5, 0, 0.7); }
    else if (p.act === ACT.cheer) { hips.position.y += Math.max(0, Math.sin(t * 9)) * 0.22; for (let k = 0; k < 2; k++) { J['sh' + k].rotation.set(0, 0, (k ? 1 : -1) * 2.55); J['el' + k].rotation.x = -0.2; } chest.rotation.x = -0.12; }
    else if (p.act === ACT.throw) { const u = clamp(t / 0.12, 0, 1); for (let k = 0; k < 2; k++) { J['sh' + k].rotation.set(-3.0 + u * 1.7, 0, 0); J['el' + k].rotation.x = -0.8 * (1 - u); } chest.rotation.x = -0.15 + u * 0.35; }
    else if (holder && s.ball.hands) { for (let k = 0; k < 2; k++) { J['sh' + k].rotation.set(s.ph === 'set' ? -2.9 : -0.9, 0, 0); J['el' + k].rotation.x = s.ph === 'set' ? -0.5 : -0.8; } }
    else if (i % 11 === 0 && v < 2 && !holder) { hips.position.y -= 0.08; for (let k = 0; k < 2; k++) { J['sh' + k].rotation.set(-0.5, 0, (k ? 1 : -1) * 0.5); J['hp' + k].rotation.x -= 0.25; J['kn' + k].rotation.x += 0.4; } }
    smooth(i, p, dt);
    root.updateMatrixWorld(true);
    placeNumber(i);
    for (const n of ['torso', 'shorts', 'head', 'hair']) meshes[n].setMatrixAt(i, J[n].matrixWorld);
    for (const n of ['uarm', 'farm', 'hand', 'trunk', 'thigh', 'shin', 'boot']) for (let k = 0; k < 2; k++) meshes[n].setMatrixAt(i * 2 + k, J[n + k].matrixWorld);
    faces.setMatrixAt(i, J.head.matrixWorld); faces.instanceMatrix.needsUpdate = true;
  }

  /* ---------- Rückennummern: ein gemeinsames Netz aus 22 Rechtecken ---------- */
  const numCanvas = document.createElement('canvas'); numCanvas.width = 11 * 64; numCanvas.height = 2 * 64;
  const numTex = new THREE.CanvasTexture(numCanvas); numTex.colorSpace = THREE.SRGBColorSpace;
  const numGeo = new THREE.BufferGeometry(), numPos = new Float32Array(N * 12), numUv = [], numIdx = [];
  for (let i = 0; i < N; i++) { const u0 = (i % 11) / 11, u1 = (i % 11 + 1) / 11, v1 = i < 11 ? 1 : 0.5, v0 = v1 - 0.5; numUv.push(u0, v0, u1, v0, u1, v1, u0, v1); const o = i * 4; numIdx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  numGeo.setAttribute('position', new THREE.BufferAttribute(numPos, 3)); numGeo.setAttribute('uv', new THREE.Float32BufferAttribute(numUv, 2)); numGeo.setIndex(numIdx);
  const numbers = new THREE.Mesh(numGeo, new THREE.MeshBasicMaterial({ map: numTex, alphaTest: 0.45, side: THREE.DoubleSide })); numbers.frustumCulled = false; scene.add(numbers);
  const CORNERS = [[0.17, 0.17], [-0.17, 0.17], [-0.17, 0.5], [0.17, 0.5]], vec = new THREE.Vector3();
  function drawNumbers() {
    const g = numCanvas.getContext('2d'); g.clearRect(0, 0, numCanvas.width, numCanvas.height); g.font = '900 46px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (let i = 0; i < N; i++) {
      const kit = line.kits[i < 11 ? 0 : 1], shirt = i % 11 === 0 ? kit.gk : kit.shirt, light = ((shirt >> 16) & 255) * 0.3 + ((shirt >> 8) & 255) * 0.6 + (shirt & 255) * 0.1 > 140;
      const x = (i % 11) * 64 + 32, y = (i < 11 ? 0 : 64) + 34, text = String(line.squads[i < 11 ? 0 : 1][i % 11].num);
      g.lineWidth = 7; g.strokeStyle = light ? '#ffffff' : '#10122a'; g.fillStyle = light ? '#10122a' : '#ffffff'; g.strokeText(text, x, y, 56); g.fillText(text, x, y, 56);
    }
    numTex.needsUpdate = true;
  }
  function placeNumber(i) { for (let k = 0; k < 4; k++) { vec.set(CORNERS[k][0], CORNERS[k][1], -0.2).applyMatrix4(J.chest.matrixWorld); numPos[i * 12 + k * 3] = vec.x; numPos[i * 12 + k * 3 + 1] = vec.y; numPos[i * 12 + k * 3 + 2] = vec.z; } }

  /* ---------- Ball, Schatten, Markierungen ---------- */
  const ballTex = canvasTexture(256, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#151a30'; for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) { g.beginPath(); g.arc(x * 43 + (y % 2) * 21 + 10, y * 34 + 14, 9, 0, 7); g.fill(); } });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), new THREE.MeshLambertMaterial({ map: ballTex, emissive: 0x777777, emissiveMap: ballTex })); scene.add(ball);
  const disc = new THREE.CircleGeometry(1, 14); disc.rotateX(-Math.PI / 2);
  const softTex = canvasTexture(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, 'rgba(0,18,8,1)'); r.addColorStop(0.55, 'rgba(0,18,8,.75)'); r.addColorStop(1, 'rgba(0,18,8,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const shadows = instanced(disc, new THREE.MeshBasicMaterial({ map: softTex, transparent: true, opacity: 0.62, depthWrite: false }), N + 1);
  // Leuchtspur bei harten Bällen und aufgewirbelter Rasen
  const TRAIL = 14, trail = instanced(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }), TRAIL), way = [];
  const PUFF = 48, puffs = instanced(new THREE.PlaneGeometry(0.22, 0.14), new THREE.MeshBasicMaterial({ color: 0x74d06a, side: THREE.DoubleSide }), PUFF), grass = [];
  let nextPuff = 0;
  function puff(x, z, n) { if (opts.reducedMotion) return; for (let k = 0; k < n; k++) { grass[nextPuff] = { x, y: 0.15, z, vx: (Math.random() - 0.5) * 4, vy: 1.5 + Math.random() * 2.5, vz: (Math.random() - 0.5) * 4, life: 0.55 + Math.random() * 0.25, r: Math.random() * 6 }; nextPuff = (nextPuff + 1) % PUFF; } }
  function effects(b, dt, bx, bz) {
    const v = Math.hypot(b.vx, b.vz, b.vy);
    if (dt > 0) { if (b.own < 0 && v > 17 && !opts.reducedMotion) way.unshift({ x: bx, y: Math.max(0.2, b.y + 0.07), z: bz }); else way.pop(); if (way.length > TRAIL) way.length = TRAIL; }
    for (let i = 0; i < TRAIL; i++) { const q = way[i], k = q ? 1 - i / TRAIL : 0; put(trail, i, q ? q.x : 0, q ? q.y : -9, q ? q.z : 0, k, k, k); }
    for (let i = 0; i < PUFF; i++) { const q = grass[i]; if (q && q.life > 0) { q.life -= dt; q.vy -= 9 * dt; q.x += q.vx * dt; q.y = Math.max(0.03, q.y + q.vy * dt); q.z += q.vz * dt; put(puffs, i, q.x, q.y, q.z, 1, 1, 1, q.r + q.life * 8, q.r, 0); } else put(puffs, i, 0, -9, 0, 0, 0, 0); }
    trail.instanceMatrix.needsUpdate = puffs.instanceMatrix.needsUpdate = true;
  }
  const ringGeo = new THREE.RingGeometry(0.72, 1.0, 24); ringGeo.rotateX(-Math.PI / 2);
  const rings = instanced(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false }), 4); rings.renderOrder = 2;
  rings.setColorAt(0, color.setHex(0xffe24a)); rings.setColorAt(1, color.setHex(0x9fd0ff));   rings.setColorAt(2, color.setHex(0xffffff)); rings.setColorAt(3, color.setHex(0x3dffb0));
  const mate = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.56, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0x3dffb0, depthTest: false, transparent: true })); mate.renderOrder = 5; mate.visible = false; scene.add(mate);
  const marker = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.7, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffe24a, depthTest: false, transparent: true })); marker.renderOrder = 5; scene.add(marker);
  const arrowGeo = new THREE.PlaneGeometry(1, 0.28); arrowGeo.rotateX(-Math.PI / 2); arrowGeo.translate(0.5, 0, 0);
  const arrow = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({ color: 0xffe24a, transparent: true, opacity: 0.8, depthWrite: false })); arrow.visible = false; scene.add(arrow);
  const PARTS_MAX = 160, parts = instanced(new THREE.PlaneGeometry(0.34, 0.5), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), PARTS_MAX), bits = [];
  for (let i = 0; i < PARTS_MAX; i++) { put(parts, i, 0, -9, 0, 0, 0, 0); parts.setColorAt(i, color.setHex([0xff5a36, 0xffd34d, 0x2ee59d, 0x38bdf8, 0xffffff][i % 5])); } parts.visible = false;

  /* ---------- Kamera ---------- */
  const cam = { w: 1, h: 1, portrait: false, yaw: 1, x: 0, z: 0, dist: 80, snap: true, zoom: 1, shake: 0 };
  let excite = 0, time = 0, frames = 0, ratio = Math.min(devicePixelRatio || 1, 1.75), slow = 0, fpsT = 0, fpsN = 0, fps = 0;
  const V = new THREE.Vector3();
  function resize() {
    const w = container.clientWidth || innerWidth, h = container.clientHeight || innerHeight; cam.w = w; cam.h = h; cam.portrait = w / h < 1;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; cam.snap = true;
  }
  const rep = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0 };
  // Wiederholung: 'side' tief von der Seitenlinie, 'goal' von hinter dem Tor
  function placeReplay(s, dt, r) {
    const b = s.ball, side = r.side, tall = cam.w < cam.h;
    let px, py, pz, lx, ly, lz, fov;
    if (r.cam === 'goal') {
      const gx = side * PITCH.halfL;
      px = gx + side * (tall ? 10 : 7.2); py = tall ? 7.5 : 4.6; pz = clamp(b.z * 0.35, -6, 6) + (b.z > 0 ? -4.5 : 4.5);
      lx = clamp(b.x, -PITCH.halfL - 1, PITCH.halfL - 1) * 0.85 + (gx - side * 6) * 0.15; ly = 0.9; lz = b.z * 0.7; fov = tall ? 54 : 36;
    } else {
      const x = clamp(b.x, -PITCH.halfL + 4, PITCH.halfL - 4);
      px = x - side * 11; py = tall ? 9 : 5.6; pz = clamp(b.z, -20, 14) + (tall ? 28 : 20);
      lx = x + side * 1.5; ly = 0.9; lz = b.z * 0.85; fov = tall ? 50 : 30;
    }
    const k = r.cut ? 1 : 1 - Math.exp(-dt * 5);
    rep.x += (px - rep.x) * k; rep.y += (py - rep.y) * k; rep.z += (pz - rep.z) * k; rep.lx += (lx - rep.lx) * k; rep.ly += (ly - rep.ly) * k; rep.lz += (lz - rep.lz) * k;
    camera.fov = fov; camera.position.set(rep.x, rep.y, rep.z); camera.lookAt(rep.lx, rep.ly, rep.lz); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    cam.snap = true;                          // danach springt die Fernsehkamera wieder auf ihren Platz
  }
  // Einlauf: Blick auf die Reihen beider Mannschaften, langsam schwenkend
  function placeIntro(u) {
    const tall = cam.w < cam.h, x = -9 + u * 18;
    camera.fov = tall ? 56 : 30; camera.position.set(x, tall ? 7 : 3.6, tall ? 46 - u * 5 : 36 - u * 6); camera.lookAt(x * 0.55, tall ? -4 : 0.2, 6);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(); cam.snap = true;
  }
  // Elfmeterschießen: Blick hinter dem Schützen auf das Tor
  function placePens() {
    const tall = cam.w < cam.h, spot = PITCH.halfL - PITCH.spot;
    camera.fov = tall ? 52 : 32; camera.position.set(spot - (tall ? 12 : 11), tall ? 6.5 : 4.4, 0); camera.lookAt(PITCH.halfL, tall ? -0.6 : 0.4, 0);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(); cam.snap = true;
  }
  function place(s, dt, me) {
    const b = s.ball, d = dirOf(s, me), aspect = cam.w / cam.h;
    cam.yaw = d;
    const near = clamp((Math.abs(b.x) - 28) / 20, 0, 1);               // am Strafraum etwas näher heran
    let tx, tz, width, elev;
    if (cam.portrait) {
      camera.fov = 36; width = clamp(20 + aspect * 17, 26, 36) * (1 - near * 0.06); elev = 0.96;
      tx = clamp(b.x + d * 7 + b.vx * 0.18, -PITCH.halfL + 15, PITCH.halfL - 15); tz = clamp(b.z * 0.75, -PITCH.halfW + width * 0.4, PITCH.halfW - width * 0.4);
    } else {
      camera.fov = 26; width = clamp(30 + aspect * 10, 40, 54) * (1 - near * 0.08) * (cam.h < 500 ? 0.9 : 1); elev = 0.56;
      tx = clamp(b.x + b.vx * 0.3, -PITCH.halfL + width * 0.36, PITCH.halfL - width * 0.36); tz = clamp(b.z * 0.82 + 1.2, -PITCH.halfW + 9, PITCH.halfW - 3);
    }
    // Torjubel: heran an den Schützen und seine Mitspieler
    const hero = s.ph === 'goal' ? s.pl.find((p) => p.act === ACT.cheer) : null;
    if (hero) { tx = hero.x; tz = hero.z; width *= cam.portrait ? 0.62 : 0.52; } else if (s.ph === 'goal') width *= 0.8;
    const dist = width / (2 * Math.tan((camera.fov * Math.PI) / 360) * aspect);
    // eigener Standard: der Ausführende muss frei zu sehen sein, nicht unter Knöpfen, Radar oder Namensschild
    const mySet = s.ph === 'set' && s.rs && s.rs.team === me;
    if (mySet) [tx, tz] = keepClear(s.pl[s.rs.taker], tx, tz, dist, elev, d);
    const k = cam.snap ? 1 : 1 - Math.exp(-dt * (mySet ? 6 : 3.6));
    cam.x += (tx - cam.x) * k; cam.z += (tz - cam.z) * k; cam.dist += (dist - cam.dist) * (cam.snap ? 1 : 1 - Math.exp(-dt * 2)); cam.snap = false;
    cam.shake = Math.max(0, cam.shake - dt * 2.5);
    const sx = cam.shake ? Math.sin(time * 70) * cam.shake * 0.35 : 0, sy = cam.shake ? Math.cos(time * 57) * cam.shake * 0.25 : 0;
    shoot(cam.x, cam.z, cam.dist, elev, d, sx, sy);
  }
  function shoot(x, z, dist, elev, d, sx = 0, sy = 0) {
    const up = Math.sin(elev) * dist, back = Math.cos(elev) * dist;
    if (cam.portrait) { camera.position.set(x - d * back, up + sy, z + sx); camera.lookAt(x, sy, z + sx); }
    else { camera.position.set(x + sx, up + sy, z + back); camera.lookAt(x + sx, sy, z); }
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  // Freies Feld in der Bildmitte (Anteile der Bildfläche): dort liegen weder Stick noch Knöpfe, Radar oder Anzeigen
  const clearBox = () => (cam.portrait ? { x0: 0.3, x1: 0.7, y0: 0.37, y1: 0.55 } : { x0: 0.34, x1: 0.64, y0: 0.34, y1: 0.62 });
  // So nah wie möglich am gewohnten Bildausschnitt bleiben und nur so weit zum Ausführenden schwenken wie nötig
  function keepClear(p, tx, tz, dist, elev, d) {
    const box = clearBox();
    for (const k of [1, 0.8, 0.65, 0.5, 0.35, 0.2, 0.1, 0]) {
      const x = p.x + (tx - p.x) * k, z = p.z + (tz - p.z) * k; shoot(x, z, dist, elev, d);
      const feet = project(p.x, 0, p.z), head = project(p.x, 2.3, p.z);
      if (k === 0 || [feet, head].every((q) => q.x >= box.x0 * cam.w && q.x <= box.x1 * cam.w && q.y >= box.y0 * cam.h && q.y <= box.y1 * cam.h)) return [x, z];
    }
    return [p.x, p.z];
  }
  function project(x, y, z) { V.set(x, y, z).project(camera); return { x: (V.x * 0.5 + 0.5) * cam.w, y: (-V.y * 0.5 + 0.5) * cam.h, front: V.z < 1 }; }

  function event(e) {
    if (e.type === 'slide') puff(e.x, e.z, 14); else if (e.type === 'tackle') puff(e.x, e.z, 6); else if (e.type === 'shot' && e.p > 0.5) puff(e.x, e.z, 6);
    if (e.type === 'goal') {
      excite = 2.8; cam.shake = opts.reducedMotion ? 0 : 1;
      if (!opts.reducedMotion) { bits.length = 0; const gx = clamp(e.x, -PITCH.halfL, PITCH.halfL); for (let i = 0; i < PARTS_MAX; i++) bits.push({ x: gx + (Math.random() - 0.5) * 22, y: 7 + Math.random() * 8, z: (Math.random() - 0.5) * 24, vx: (Math.random() - 0.5) * 3, vy: -1 - Math.random() * 2.5, r: Math.random() * 6 }); }
    } else if (!opts.reducedMotion && (e.type === 'post' || e.type === 'save')) cam.shake = 0.45;
    else if (!opts.reducedMotion && e.type === 'shot' && e.p > 0.75) cam.shake = 0.25;
  }

  function frame(dt, s, o = {}) {
    time += dt; frames++;
    fpsT += o.real || 0; fpsN++; if (fpsT >= 1) { fps = fpsN / fpsT; fpsT = 0; fpsN = 0; if (fps < 42 && ratio > 1 && ++slow >= 3) { ratio = Math.max(1, ratio - 0.25); slow = 0; resize(); } else if (fps >= 52) slow = 0; }
    if (!s) {                                      // Menü: ruhiger Blick ins Stadion
      camera.fov = cam.portrait ? 48 : 30; const a = time * 0.05;
      camera.position.set(Math.sin(a) * 30, cam.portrait ? 44 : 30, cam.portrait ? 92 : 70); camera.lookAt(0, 0, -6); camera.updateProjectionMatrix();
      for (const m of Object.values(meshes)) m.visible = false; shadows.visible = rings.visible = marker.visible = arrow.visible = mate.visible = false; ball.visible = false;
      numbers.visible = trail.visible = puffs.visible = flashes.visible = false; shine();
      renderer.render(scene, camera); return;
    }
    const me = o.me || 0, replay = o.replay || null;
    const intro = o.intro || null, calm = !!(replay || intro);
    cam.pens = !calm && s.ph === 'pens';
    if (intro) placeIntro(intro.u); else if (replay) placeReplay(s, o.real || dt, replay); else if (cam.pens) placePens(); else place(s, dt, me);
    shine(); numbers.visible = true; trail.visible = puffs.visible = true; numGeo.attributes.position.needsUpdate = true;
    for (const m of Object.values(meshes)) m.visible = true; shadows.visible = rings.visible = ball.visible = true;
    for (let i = 0; i < N; i++) { const p = s.pl[i]; pose(i, p, s, dt, time); const low = p.act === ACT.slide || p.act === ACT.down || p.act === ACT.dive; put(shadows, i, p.x, 0.012, p.z, low ? 0.95 : 0.52, 1, low ? 0.7 : 0.52); }
    for (const m of Object.values(meshes)) m.instanceMatrix.needsUpdate = true;
    const b = s.ball, bv = Math.hypot(b.vx, b.vz);
    // von hinten gesehen (hochkant) wird der geführte Ball neben den Fuß gesetzt, damit der Körper ihn nicht verdeckt
    let ox = 0, oz = 0;
    if (cam.portrait && !replay && b.own >= 0 && !b.hands) { const p = s.pl[b.own], away = Math.cos(p.f) * cam.yaw; if (away > 0) { ox = -Math.sin(p.f) * 0.55 * away * cam.yaw; oz = Math.cos(p.f) * 0.55 * away * cam.yaw; } }
    const bx = b.x + ox, bz = b.z + oz;
    ball.position.set(bx, Math.max(0.2, b.y + 0.07), bz);
    if (bv > 0.1) { V.set(b.vz, 0, -b.vx).normalize(); ball.rotateOnWorldAxis(V, bv * dt / 0.2); }
    const sh = clamp(1 - b.y / 14, 0.35, 1); put(shadows, N, bx, 0.016, bz, 0.27 * sh, 1, 0.27 * sh); shadows.instanceMatrix.needsUpdate = true;
    const mine = s.pl[s.ctl[me]], other = s.pl[s.ctl[1 - me]], pulse = 1 + Math.sin(time * 6) * 0.05;
    put(rings, 0, mine.x, 0.03, mine.z, 1.05 * pulse, 1, 1.05 * pulse); put(rings, 1, other.x, 0.025, other.z, 0.72, 1, 0.72);
    // Zielkreis für hohe Bälle
    let lx = 0, lz = 0, high = false;
    if (b.own < 0 && (b.y > 2 || b.vy > 3)) { const g = 9.81, t = (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 2 * g * (b.y - 0.11)))) / g; lx = clamp(b.x + b.vx * t * 0.96, -PITCH.halfL, PITCH.halfL); lz = clamp(b.z + b.vz * t * 0.96, -PITCH.halfW, PITCH.halfW); high = t > 0.35; }
    // gewählter Passempfänger: beim Laden die Vorschau, im Flug der Angespielte
    const to = o.receiver >= 0 ? o.receiver : -1, r = to >= 0 && s.ph !== 'over' ? s.pl[to] : null;
    put(rings, 2, lx, 0.035, lz, high ? 0.7 : 0, 1, high ? 0.7 : 0);
    if (r) put(rings, 3, r.x, 0.04, r.z, 1.15 * pulse, 1, 1.15 * pulse); else put(rings, 3, 0, -5, 0, 0, 0, 0);
    rings.instanceMatrix.needsUpdate = true; rings.visible = !calm;
    effects(b, dt, bx, bz); ripple(b, dt);
    mate.visible = !!r; if (r) { mate.position.set(r.x, 2.75 + Math.sin(time * 7) * 0.1, r.z); mate.rotation.y = -time * 2; }
    marker.visible = s.ph !== 'over' && !calm && !cam.pens; marker.position.set(mine.x, 2.9 + Math.sin(time * 5) * 0.12, mine.z); marker.rotation.y = time * 2;
    const ch = s.chg[me], aim = o.aim;
    arrow.visible = !calm && !!(ch && ch.k && b.own === s.ctl[me]);
    if (arrow.visible) { const ax = aim && Math.hypot(aim.x, aim.z) > 0.25 ? Math.atan2(aim.z, aim.x) : mine.f, len = 2.5 + Math.min(1, ch.t / 0.8) * 5; arrow.position.set(mine.x + Math.cos(ax) * 1.1, 0.05, mine.z + Math.sin(ax) * 1.1); arrow.rotation.y = -ax; arrow.scale.set(len, 1, 1); arrow.material.color.setHex(ch.k === 'shoot' ? 0xff5a6e : ch.k === 'through' ? 0x38bdf8 : 0xffe24a); }
    if (excite > 0) { excite -= dt; seatCrowd(opts.reducedMotion ? 0 : Math.max(0, Math.min(1, excite)), time); }
    flash(!opts.reducedMotion && !replay && excite > 0.3 && frames % 3 !== 0);
    parts.visible = bits.length > 0 && excite > 0;
    if (parts.visible) { bits.forEach((q, i) => { q.x += q.vx * dt; q.y = Math.max(0.05, q.y + q.vy * dt); q.z += Math.sin(time * 3 + q.r) * dt; put(parts, i, q.x, q.y, q.z, 1, 1, 1, time * 4 + q.r, q.r, time * 2); }); parts.instanceMatrix.needsUpdate = true; }
    renderer.render(scene, camera);
  }

  return {
    resize, frame, event, project,
    reset() { way.length = 0; grass.length = 0; wave.t = 9; wave.armed = true; netGeo.attributes.position.array.set(netBase); netGeo.attributes.position.needsUpdate = true; cam.snap = true; excite = 0; bits.length = 0; parts.visible = false; seatCrowd(0, 0); },
    // Stickrichtung (Bildschirm) in Spielfeldrichtung: quer gilt rechts = +x, hochkant gilt oben = Angriffsrichtung
    mapStick: (x, y) => (cam.pens ? { x: -y, z: x } : cam.portrait ? { x: -y * cam.yaw, z: x * cam.yaw } : { x, z: y }),
    setMatch(m) { line = m; paint(); drawNumbers(); dress(m.kits); }, match: () => line,
    portrait: () => cam.portrait, yaw: () => cam.yaw, size: () => [cam.w, cam.h],
    name: (i) => line.squads[i < 11 ? 0 : 1][i % 11].n, number: (i) => line.squads[i < 11 ? 0 : 1][i % 11].num,
    info: () => ({ receiver: mate.visible, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, frames, fps: Math.round(fps * 10) / 10, ratio, portrait: cam.portrait, camera: [Math.round(camera.position.x), Math.round(camera.position.y), Math.round(camera.position.z)], gpu: (() => { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; })() })
  };
}
