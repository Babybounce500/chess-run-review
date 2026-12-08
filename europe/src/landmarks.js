// Detailmodelle einzelner Sehenswürdigkeiten nach Originalfotos (Wikimedia Commons), aus einfachen Grundkörpern gebaut.
// Jan-Wellem-Reiterdenkmal (Marktplatz) und Radschlägerbrunnen (Burgplatz). Nachts angestrahlt über userData.glow (daynight.js).
// Lagen der Detailmodelle als Versatz zur jeweiligen Sehenswürdigkeit (in Metern, UTM) – gilt für jede Karte, egal welcher Nullpunkt
const OFF = { jw: [-0.2, -4.4], schloss: [-40.1, -100.8], rathaus: [-6.2, -2.1] };
const at = (sights, re, off) => { const g = sights.find((q) => re.test(q.name)); return g ? [g.x + off[0], g.z + off[1]] : null; };
// LoD2-Bauwerke, die durch ein Detailmodell ersetzt werden: [x, z, Radius um den Grundriss-Mittelpunkt]
export function replaceList(sights) { const p = at(sights, /Burgplatz & Schlossturm/, OFF.schloss); return p ? [[p[0], p[1], 3]] : []; }
export function createLandmarks({ THREE, scene, sights, MATS, addSolid }) {
  const built = [];
  const M = (key, Kind, o, glow, emissive) => { let m = MATS.get(key); if (!m) { m = new Kind({ ...o, ...(emissive ? { emissive } : {}) }); if (glow) m.userData.glow = glow; MATS.set(key, m); } return m; };
  const BRONZE = M('lm-bronze', THREE.MeshPhongMaterial, { color: 0x5f9783, specular: 0x2a4a40, shininess: 28 }, 0.55, 0x3d6f60);
  const DARKBR = M('lm-bronze2', THREE.MeshPhongMaterial, { color: 0x3f5c52, specular: 0x1f3530, shininess: 20 }, 0.4, 0x24423a);
  const MARBLE = M('lm-marble', THREE.MeshLambertMaterial, { color: 0xdcd9d2 }, 0.75, 0x8a7656);
  const MARBLE2 = M('lm-marble2', THREE.MeshLambertMaterial, { color: 0xc9c5bc }, 0.7, 0x7d6a4c);
  const GOLD = M('lm-gold', THREE.MeshPhongMaterial, { color: 0xd8a93c, specular: 0xfff0b0, shininess: 70 }, 0.9, 0x9a6d1c);
  const IRON = M('lm-iron', THREE.MeshLambertMaterial, { color: 0x3b4044 });
  const INK = M('lm-ink', THREE.MeshLambertMaterial, { color: 0x8f8a80 });
  const STONE = M('lm-stone', THREE.MeshLambertMaterial, { color: 0xa9a59b }, 0.6, 0x6b5a40);
  const WATER = M('lm-water', THREE.MeshPhongMaterial, { color: 0x3f6f78, specular: 0xbfe0ff, shininess: 90, transparent: true, opacity: 0.85 }, 0.5, 0x1d4a55);
  const up = new THREE.Vector3(0, 1, 0);
  const geoBox = new THREE.BoxGeometry(1, 1, 1), geoSph = new THREE.SphereGeometry(1, 14, 10), geoCyl = new THREE.CylinderGeometry(1, 1, 1, 10);

  function kit(g) {
    const add = (geo, mat, p, s, r) => { const m = new THREE.Mesh(geo, mat); m.position.set(p[0], p[1], p[2]); if (s) m.scale.set(s[0], s[1], s[2]); if (r) m.rotation.set(r[0], r[1], r[2]); m.castShadow = true; g.add(m); return m; };
    return {
      box: (mat, x0, y0, z0, x1, y1, z1) => add(geoBox, mat, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0]),
      ell: (mat, p, s, r) => add(geoSph, mat, p, s, r),
      // Rundstab zwischen zwei Punkten (Beine, Arme, Hals, Schweif)
      limb: (mat, a, b, r0, r1 = r0) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); const geo = new THREE.CylinderGeometry(r1, r0, L, 9); const m = new THREE.Mesh(geo, mat); m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(up, d.normalize()); m.castShadow = true; g.add(m); const j = new THREE.Mesh(geoSph, mat); j.position.copy(B); j.scale.setScalar(r1); g.add(j); return m; },
      add,
    };
  }

  /* ---------- Jan-Wellem-Reiterdenkmal (Grupello, 1711) ---------- */
  function janWellem(x, z, face) {
    const g = new THREE.Group(), K = kit(g);
    // Sockel aus hellem Marmor: Stufe, Sockelband, Block mit Eckpfeilern, Inschrift, Gesims, Bronzeplatte
    K.box(MARBLE2, -3.3, 0, -2.1, 3.3, 0.32, 2.1);
    K.box(MARBLE, -3.0, 0.32, -1.85, 3.0, 0.85, 1.85);
    K.box(MARBLE, -2.7, 0.85, -1.55, 2.7, 3.4, 1.55);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      K.box(MARBLE, sx * 2.72 - 0.38, 0.85, sz * 1.57 - 0.38, sx * 2.72 + 0.38, 3.4, sz * 1.57 + 0.38);
      // vergoldete Palmzweige an den Eckpfeilern (Vorder- und Seitenfläche)
      K.ell(GOLD, [sx * 2.72, 2.15, sz * (1.57 + 0.4)], [0.13, 0.62, 0.04]);
      K.ell(GOLD, [sx * (2.72 + 0.4), 2.15, sz * 1.57], [0.04, 0.62, 0.13]);
      K.box(GOLD, sx * 2.72 - 0.4, 3.18, sz * 1.57 - 0.42, sx * 2.72 + 0.4, 3.32, sz * 1.57 + 0.42);
    }
    // Inschriftfelder auf den Langseiten (IOANNI GVILIELMO …) als eingelassene Zeilen
    for (const sz of [-1, 1]) {
      K.box(MARBLE2, -1.9, 1.25, sz * 1.55 - 0.02, 1.9, 2.95, sz * 1.55 + 0.02);
      for (let i = 0; i < 5; i++) { const w = [1.0, 1.6, 1.6, 1.3, 1.1][i]; K.box(INK, -w, 2.7 - i * 0.3, sz * 1.575 - 0.006, w, 2.76 - i * 0.3, sz * 1.575 + 0.006); }
    }
    // Lorbeerkranz auf den Schmalseiten
    for (const sx of [-1, 1]) { const t = K.add(new THREE.TorusGeometry(0.32, 0.06, 6, 18), GOLD, [sx * 2.71, 2.15, 0], null, [0, Math.PI / 2, 0]); t.castShadow = false; }
    K.box(MARBLE, -3.05, 3.4, -1.9, 3.05, 3.72, 1.9);
    K.box(MARBLE2, -2.85, 3.72, -1.7, 2.85, 3.92, 1.7);
    K.box(DARKBR, -2.45, 3.92, -1.2, 2.45, 4.3, 1.2);
    const Y = 4.3, S = 1.12, P = (a, b, c) => [a * S, Y + b * S, c * S], R = (r) => r * S;
    // Pferd: Rumpf, Brust, Kruppe, Hals, Kopf, Beine (rechtes Vorderbein erhoben), Schweif bis auf die Platte
    K.ell(BRONZE, P(0, 1.75, 0), [R(1.15), R(0.58), R(0.5)], [0, 0, 0.12]);
    K.ell(BRONZE, P(0.95, 1.95, 0), [R(0.55), R(0.62), R(0.48)]);
    K.ell(BRONZE, P(-0.95, 1.72, 0), [R(0.64), R(0.6), R(0.54)]);
    K.limb(BRONZE, P(1.0, 2.15, 0), P(1.55, 3.0, 0), R(0.44), R(0.25));
    K.limb(BRONZE, P(0.85, 2.45, 0), P(1.38, 3.22, 0), R(0.13), R(0.1));
    K.limb(BRONZE, P(1.5, 3.12, 0), P(1.98, 2.6, 0), R(0.21), R(0.13));
    K.ell(BRONZE, P(2.0, 2.55, 0), [R(0.15), R(0.13), R(0.13)]);
    for (const sz of [-1, 1]) K.limb(BRONZE, P(1.46, 3.25, sz * 0.1), P(1.42, 3.48, sz * 0.12), R(0.06), R(0.015));
    for (const sz of [-1, 1]) {
      K.limb(BRONZE, P(-1.05, 1.6, sz * 0.26), P(-1.28, 0.78, sz * 0.27), R(0.24), R(0.12));
      K.limb(BRONZE, P(-1.28, 0.78, sz * 0.27), P(-1.02, 0.08, sz * 0.27), R(0.1), R(0.09));
      K.limb(DARKBR, P(-1.02, 0.08, sz * 0.27), P(-0.98, 0.0, sz * 0.27), R(0.12), R(0.13));
    }
    K.limb(BRONZE, P(0.95, 1.5, 0.26), P(1.08, 0.75, 0.27), R(0.2), R(0.1));
    K.limb(BRONZE, P(1.08, 0.75, 0.27), P(1.02, 0.08, 0.27), R(0.1), R(0.09));
    K.limb(DARKBR, P(1.02, 0.08, 0.27), P(1.03, 0.0, 0.27), R(0.12), R(0.13));
    K.limb(BRONZE, P(0.98, 1.5, -0.26), P(1.5, 1.25, -0.28), R(0.2), R(0.1));
    K.limb(BRONZE, P(1.5, 1.25, -0.28), P(1.4, 0.68, -0.28), R(0.1), R(0.09));
    K.limb(DARKBR, P(1.4, 0.68, -0.28), P(1.37, 0.58, -0.28), R(0.12), R(0.13));
    K.limb(BRONZE, P(-1.5, 1.95, 0), P(-1.9, 1.05, 0.05), R(0.17), R(0.15));
    K.limb(BRONZE, P(-1.9, 1.05, 0.05), P(-1.72, 0.05, 0.1), R(0.15), R(0.2));
    // Satteldecke mit Fransen
    K.box(DARKBR, -0.45, Y + R(2.28), R(-0.56), 0.5, Y + R(2.36), R(0.56));
    for (const sz of [-1, 1]) K.box(DARKBR, -0.4, Y + R(1.85), sz * R(0.54) - 0.03, 0.45, Y + R(2.3), sz * R(0.54) + 0.03);
    // Reiter: Rüstung, Schenkel, Stiefel, Arme mit Kommandostab und Zügel, Kopf mit Allongeperücke und Krone
    for (const sz of [-1, 1]) {
      K.limb(BRONZE, P(0.05, 2.42, sz * 0.26), P(0.45, 2.05, sz * 0.55), R(0.16), R(0.13));
      K.limb(BRONZE, P(0.45, 2.05, sz * 0.55), P(0.32, 1.35, sz * 0.55), R(0.13), R(0.12));
      K.limb(DARKBR, P(0.32, 1.35, sz * 0.55), P(0.55, 1.3, sz * 0.55), R(0.09), R(0.08));
    }
    K.limb(BRONZE, P(0.05, 2.4, 0), P(-0.02, 3.22, 0), R(0.32), R(0.29));
    K.add(new THREE.ConeGeometry(R(0.48), R(0.5), 12, 1, true), BRONZE, P(0.02, 2.42, 0));
    K.ell(BRONZE, P(-0.02, 3.18, 0), [R(0.2), R(0.14), R(0.4)]);
    K.limb(BRONZE, P(-0.02, 3.15, -0.36), P(0.12, 2.82, -0.42), R(0.1), R(0.09));
    K.limb(BRONZE, P(0.12, 2.82, -0.42), P(0.45, 2.92, -0.3), R(0.09), R(0.08));
    K.limb(DARKBR, P(0.05, 2.62, -0.38), P(0.95, 3.12, -0.24), R(0.045), R(0.045));
    K.limb(BRONZE, P(-0.02, 3.15, 0.36), P(0.15, 2.82, 0.42), R(0.1), R(0.09));
    K.limb(BRONZE, P(0.15, 2.82, 0.42), P(0.52, 2.78, 0.22), R(0.09), R(0.08));
    for (const sz of [-1, 1]) K.limb(DARKBR, P(0.52, 2.78, 0.22 * sz), P(1.95, 2.62, 0.12 * sz), R(0.02), R(0.02));
    K.limb(BRONZE, P(-0.02, 3.25, 0), P(0.0, 3.38, 0), R(0.1));
    K.ell(BRONZE, P(0.03, 3.5, 0), [R(0.16), R(0.18), R(0.15)]);
    K.ell(BRONZE, P(-0.06, 3.46, 0), [R(0.2), R(0.25), R(0.24)]);
    for (const sz of [-1, 1]) K.ell(BRONZE, P(-0.02, 3.24, sz * 0.2), [R(0.12), R(0.2), R(0.1)]);
    K.add(new THREE.CylinderGeometry(R(0.15), R(0.14), R(0.12), 12), BRONZE, P(0.0, 3.7, 0));
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; K.add(new THREE.ConeGeometry(R(0.035), R(0.1), 5), BRONZE, P(Math.cos(a) * 0.13, 3.8, Math.sin(a) * 0.13)); }
    K.ell(BRONZE, P(0.0, 3.84, 0), [R(0.07), R(0.07), R(0.07)]);
    // Eisenzaun mit vergoldeten Speerspitzen
    const fw = 4.6, fd = 3.3, bars = [], tips = [];
    for (const [ax, az, bx, bz] of [[-fw, -fd, fw, -fd], [fw, -fd, fw, fd], [fw, fd, -fw, fd], [-fw, fd, -fw, -fd]]) {
      const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 0.22);
      for (let i = 0; i < n; i++) { const t = i / n; bars.push([ax + (bx - ax) * t, az + (bz - az) * t]); }
      K.limb(IRON, [ax, 1.0, az], [bx, 1.0, bz], 0.03); K.limb(IRON, [ax, 0.2, az], [bx, 0.2, bz], 0.03);
    }
    const bi = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.018, 1.15, 5), IRON, bars.length), ti = new THREE.InstancedMesh(new THREE.ConeGeometry(0.035, 0.16, 6), GOLD, bars.length), mm = new THREE.Matrix4();
    bars.forEach((b, i) => { bi.setMatrixAt(i, mm.makeTranslation(b[0], 0.575, b[1])); ti.setMatrixAt(i, mm.makeTranslation(b[0], 1.23, b[1])); });
    g.add(bi, ti);
    for (const [px, pz] of [[-fw, -fd], [fw, -fd], [fw, fd], [-fw, fd], [0, -fd], [0, fd], [-fw, 0], [fw, 0]]) { K.add(geoCyl, IRON, [px, 0.65, pz], [0.07, 1.3, 0.07]); K.add(new THREE.ConeGeometry(0.1, 0.3, 8), GOLD, [px, 1.45, pz]); K.add(geoCyl, GOLD, [px, 1.05, pz], [0.08, 0.05, 0.08]); }
    g.position.set(x, 0, z); g.rotation.y = face; scene.add(g);
    const c = Math.cos(face), s = Math.sin(face), corner = (a, b) => [x + a * c + b * s, z - a * s + b * c];
    addSolid && addSolid([corner(-fw, -fd), corner(fw, -fd), corner(fw, fd), corner(-fw, fd)]);
    return g;
  }

  /* ---------- Radschlägerbrunnen (Burgplatz): runde Steinschale, Mittelblock, zwei Radschläger-Jungen ---------- */
  function radschlaeger(x, z, face) {
    const g = new THREE.Group(), K = kit(g);
    const prof = [[0, 0.32], [2.25, 0.32], [2.25, 0.62], [2.42, 0.7], [2.58, 0.66], [2.62, 0.14], [2.75, 0.06], [2.8, 0], [0, 0]].map(([r, y]) => new THREE.Vector2(r, y)).reverse();
    K.add(new THREE.LatheGeometry(prof, 40), STONE, [0, 0, 0]);
    K.add(new THREE.CircleGeometry(2.26, 32), WATER, [0, 0.55, 0], null, [-Math.PI / 2, 0, 0]);
    K.box(STONE, -0.6, 0.32, -0.6, 0.6, 1.25, 0.6);
    K.box(STONE, -0.66, 1.25, -0.66, 0.66, 1.32, 0.66);
    for (const sz of [-1, 1]) { K.limb(DARKBR, [0, 0.95, sz * 0.6], [0, 0.93, sz * 0.78], 0.04); K.limb(WATER, [0, 0.93, sz * 0.8], [0, 0.56, sz * 1.0], 0.025, 0.04); }
    // Junge 1: Handstand mit gegrätschten Beinen
    const boy = (ox, oz, rot) => { const b = new THREE.Group(), k = kit(b), T = 1.32;
      for (const s of [-1, 1]) { k.limb(BRONZE, [s * 0.2, T, 0], [s * 0.15, T + 0.42, 0], 0.045, 0.05); k.limb(BRONZE, [0, T + 0.95, 0], [s * 0.42, T + 1.5, s * 0.05], 0.075, 0.05); }
      k.limb(BRONZE, [0, T + 0.42, 0], [0, T + 0.95, 0], 0.14, 0.12); k.ell(BRONZE, [0, T + 0.3, 0.02], [0.1, 0.11, 0.1]);
      b.position.set(ox, 0, oz); b.rotation.set(0, rot, 0); g.add(b); return b; };
    boy(0, 0.05, 0.3);
    const b2 = boy(0.1, -0.15, 1.6); b2.rotation.z = 0.55; b2.position.y = -0.55; b2.position.x = 0.6;
    g.position.set(x, 0, z); g.rotation.y = face; scene.add(g);
    const pts = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; pts.push([x + Math.cos(a) * 2.7, z + Math.sin(a) * 2.7]); } addSolid && addSolid(pts);
    return g;
  }

  /* ---------- Schlossturm (Burgplatz): runder Putzturm, rote Sandsteingesimse, Obergeschoss mit Bogenfenstern, Wetterfahne ---------- */
  const CREAM = M('lm-cream', THREE.MeshLambertMaterial, { color: 0xefe6d2 }, 0.8, 0x8f7a58);
  const SAND = M('lm-sand', THREE.MeshLambertMaterial, { color: 0xa4583c }, 0.6, 0x6a3420);
  const WIN = M('lm-win', THREE.MeshLambertMaterial, { color: 0x2b3440 }, 1.4, 0xffb764);
  const BRICK = M('lm-brick', THREE.MeshLambertMaterial, { color: 0x7d4f3d }, 0.7, 0x7a4a2c);
  const QUOIN = M('lm-quoin', THREE.MeshLambertMaterial, { color: 0xcfc6b4 }, 0.75, 0x8a7656);
  const SLATE = M('lm-slate', THREE.MeshLambertMaterial, { color: 0x4a4d55 }, 0.45, 0x3a3428);
  const COPPER = M('lm-copper', THREE.MeshLambertMaterial, { color: 0x6fa58f }, 0.5, 0x2f5a4c);
  function ring(K, mat, y, r, h, seg = 40) { return K.add(new THREE.CylinderGeometry(r, r, h, seg), mat, [0, y + h / 2, 0]); }
  function schlossturm(x, z) {
    const g = new THREE.Group(), K = kit(g), R = 6.8;
    ring(K, CREAM, 0, R, 19.6);
    for (const [y, h, d] of [[0, 0.9, 0.12], [7.6, 0.45, 0.18], [13.2, 0.4, 0.15], [19.2, 0.8, 0.3]]) ring(K, SAND, y, R + d, h);
    // rechteckige Fenster mit Sandsteinrahmen in drei Ebenen
    for (const [y, n, off] of [[4.2, 4, 0.4], [10.2, 5, 0.1], [15.6, 6, 0.3]]) for (let i = 0; i < n; i++) { const a = off + i / n * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      K.add(geoBox, SAND, [c * (R + 0.02), y, sn * (R + 0.02)], [0.12, 2.2, 1.35], [0, -a, 0]); K.add(geoBox, WIN, [c * (R + 0.08), y, sn * (R + 0.08)], [0.1, 1.8, 0.95], [0, -a, 0]); }
    // Obergeschoss: 10 Bogenfenster zwischen rotbraunen Pilastern
    const R2 = 6.3; ring(K, CREAM, 20.4, R2, 6.2, 30);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), b = a + Math.PI / 10, cb = Math.cos(b), sb = Math.sin(b);
      K.add(geoBox, WIN, [c * (R2 + 0.05), 23.1, sn * (R2 + 0.05)], [0.1, 3.2, 1.7], [0, -a, 0]);
      K.add(new THREE.CylinderGeometry(0.85, 0.85, 0.1, 12, 1, false, 0, Math.PI), WIN, [c * (R2 + 0.05), 24.7, sn * (R2 + 0.05)], null, [Math.PI / 2, 0, -a + Math.PI / 2]);
      K.add(geoBox, SAND, [cb * (R2 + 0.12), 23.5, sb * (R2 + 0.12)], [0.3, 6.2, 0.55], [0, -b, 0]); }
    ring(K, SAND, 26.6, R2 + 0.35, 0.9, 30); ring(K, SAND, 27.5, R2 + 0.15, 0.3, 30);
    K.add(new THREE.ConeGeometry(R2, 1.2, 30), SLATE, [0, 28.4, 0]);
    // Wetterfahne mit Schiff (Düsseldorfer Schifffahrtmuseum im Turm)
    K.limb(IRON, [0, 28.9, 0], [0, 31.6, 0], 0.05); K.box(IRON, -0.7, 30.3, -0.04, 0.7, 30.55, 0.04); K.box(IRON, -0.08, 30.55, -0.03, 0.08, 31.3, 0.03); K.add(new THREE.ConeGeometry(0.4, 0.6, 3), IRON, [0.1, 30.9, 0], [1, 0.9, 0.08]);
    g.position.set(x, 0, z); scene.add(g);
    const pts = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; pts.push([x + Math.cos(a) * R, z + Math.sin(a) * R]); } addSolid && addSolid(pts);
    return g;
  }

  /* ---------- Rathausturm (Altes Rathaus, Marktplatz): achteckiger Backsteinturm, Uhr, Zinnenkranz, Schiefer-Glockenhaube, Laterne, Fahnen ---------- */
  const flags = [];
  function flagTex(cols) { const c = document.createElement('canvas'); c.width = 64; c.height = 40; const x = c.getContext('2d'); cols.forEach((col, i) => { x.fillStyle = col; x.fillRect(0, i * 40 / cols.length, 64, 40 / cols.length + 1); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  function rathausTurm(x, z, face) {
    const g = new THREE.Group(), K = kit(g), r = 2.7, oct = (y, rr, h, mat) => K.add(new THREE.CylinderGeometry(rr, rr, h, 8), mat, [0, y + h / 2, 0], null, [0, Math.PI / 8, 0]);
    oct(0, r, 22, BRICK); oct(0, r + 0.15, 1.2, QUOIN); oct(9.5, r + 0.08, 0.3, QUOIN); oct(15.5, r + 0.08, 0.3, QUOIN);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, rr = r / Math.cos(Math.PI / 8); for (let y = 1.2; y < 22; y += 1.1) K.add(geoBox, QUOIN, [Math.cos(a) * rr, y + 0.25, Math.sin(a) * rr], [0.42, 0.5, 0.42], [0, -a, 0]); }
    // Fenster und Portal auf der Platzseite (+z)
    const fz = r * Math.cos(Math.PI / 8) + 0.06;
    for (const [y, h] of [[6.5, 2.0], [12.2, 2.0], [17.6, 1.6]]) { K.box(QUOIN, -0.62, y - h / 2 - 0.15, fz - 0.05, 0.62, y + h / 2 + 0.15, fz + 0.02); K.box(WIN, -0.45, y - h / 2, fz, 0.45, y + h / 2, fz + 0.05); }
    K.box(QUOIN, -0.95, 0, fz - 0.05, 0.95, 3.4, fz + 0.04); K.box(M('lm-door', THREE.MeshLambertMaterial, { color: 0x1f5d8a }), -0.65, 0, fz, 0.65, 2.9, fz + 0.06);
    // Zifferblatt
    K.add(new THREE.CircleGeometry(0.95, 24), M('lm-dial', THREE.MeshLambertMaterial, { color: 0xf3efe2 }, 1.2, 0xfff0c8), [0, 20.2, fz + 0.08]);
    K.add(new THREE.TorusGeometry(0.97, 0.08, 6, 24), GOLD, [0, 20.2, fz + 0.08]);
    K.box(IRON, -0.04, 20.15, fz + 0.1, 0.04, 20.85, fz + 0.13); const hh = K.box(IRON, -0.05, 20.15, fz + 0.1, 0.05, 20.65, fz + 0.13); hh.rotation.z = -1.1; hh.position.set(0.2, 20.32, fz + 0.115);
    // Zinnenkranz auf Konsolen
    oct(22, r + 0.35, 0.5, QUOIN); for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * Math.PI * 2; K.add(geoBox, QUOIN, [Math.cos(a) * (r + 0.32), 22.85, Math.sin(a) * (r + 0.32)], [0.55, 0.7, 0.3], [0, -a + Math.PI / 2, 0]); }
    // Glockenhaube (Schiefer), Laterne, Kuppel, Spitze mit goldener Wetterfahne
    const bell = [[0, 0], [r + 0.2, 0], [r + 0.05, 0.6], [r - 0.6, 2.0], [r - 1.3, 3.2], [0.95, 4.2], [0.9, 4.6], [0, 4.6]].map(([a, b]) => new THREE.Vector2(a, b));
    K.add(new THREE.LatheGeometry(bell, 8), SLATE, [0, 23.2, 0], null, [0, Math.PI / 8, 0]);
    oct(27.8, 0.95, 1.9, SLATE); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8; K.add(geoBox, WIN, [Math.cos(a) * 0.9, 28.75, Math.sin(a) * 0.9], [0.1, 1.1, 0.45], [0, -a, 0]); }
    K.add(new THREE.LatheGeometry([[0, 0], [1.15, 0], [0.9, 0.55], [0.35, 1.1], [0.12, 1.5], [0, 1.6]].map(([a, b]) => new THREE.Vector2(a, b)), 8), SLATE, [0, 29.7, 0], null, [0, Math.PI / 8, 0]);
    K.limb(IRON, [0, 31.2, 0], [0, 33.6, 0], 0.05); K.ell(GOLD, [0, 32.2, 0], [0.16, 0.16, 0.16]); K.box(GOLD, -0.05, 32.9, -0.02, 0.75, 33.35, 0.02);
    // zwei Fahnenstangen schräg aus dem Turm, mit wehenden Fahnen (Stadt rot-weiß, Land grün-weiß-rot)
    for (const [sx, cols] of [[-1, ['#c8102e', '#ffffff']], [1, ['#008c45', '#ffffff', '#d8232a']]]) {
      const a = [sx * (r - 0.2), 16.3, fz - 0.4], b = [sx * (r + 4.2), 19.6, fz + 0.6]; K.limb(IRON, a, b, 0.05);
      const geo = new THREE.PlaneGeometry(2.4, 1.5, 10, 4), fl = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: flagTex(cols), side: THREE.DoubleSide }));
      fl.position.set(b[0] - sx * 1.25, b[1] - 0.8, b[2]); fl.rotation.y = Math.PI / 2 * 0; g.add(fl); flags.push({ geo, base: geo.attributes.position.array.slice(), ph: sx });
    }
    g.position.set(x, 0, z); g.rotation.y = face; scene.add(g); return g;
  }

  /* ---------- Tritonenbrunnen (Kö-Graben): Felsen, Triton mit Fisch, Wasserbogen in den Graben ---------- */
  const ROCK = M('lm-rock', THREE.MeshLambertMaterial, { color: 0x6f6a60, flatShading: true }, 0.4, 0x3a3428);
  const STATUE = M('lm-statue', THREE.MeshLambertMaterial, { color: 0x86857c }, 0.6, 0x5a5546);
  const JET = M('lm-jet', THREE.MeshLambertMaterial, { color: 0xe8f4ff, transparent: true, opacity: 0.75, depthWrite: false }, 0.6, 0x9fc8ff);
  let spray = null;
  function triton(x, z, face) {
    const g = new THREE.Group(), K = kit(g); let sd = 3; const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 16; i++) { const a = rr() * Math.PI * 2, d = 0.8 + rr() * 2.2, s = 0.3 + rr() * 0.45; K.add(new THREE.DodecahedronGeometry(1, 0), ROCK, [Math.cos(a) * d, s * 0.5, Math.sin(a) * d - 1.2], [s * 1.2, s, s], [rr() * 3, rr() * 3, 0]); }
    K.add(new THREE.DodecahedronGeometry(1, 0), ROCK, [0.1, 0.75, -1.3], [1.4, 1.0, 1.1]);
    // Triton: Oberkörper, Kopf mit Bart, Arme um den Fisch, Fischschwanz
    K.limb(STATUE, [0.2, 1.9, -1.0], [0.0, 3.1, -0.9], 0.45, 0.4); K.ell(STATUE, [0.0, 3.0, -0.9], [0.62, 0.3, 0.38]); K.ell(STATUE, [0.0, 3.45, -0.85], [0.24, 0.27, 0.24]); K.ell(STATUE, [0.0, 3.28, -0.66], [0.17, 0.2, 0.12]);
    K.limb(STATUE, [0.32, 2.9, -0.8], [0.6, 2.35, -0.2], 0.12, 0.1); K.limb(STATUE, [-0.32, 2.9, -0.8], [-0.4, 2.3, -0.1], 0.12, 0.1);
    K.limb(STATUE, [0.2, 1.9, -1.0], [0.9, 1.3, -2.2], 0.33, 0.2); K.limb(STATUE, [0.9, 1.3, -2.2], [1.6, 2.4, -3.0], 0.2, 0.08); K.add(new THREE.ConeGeometry(0.4, 0.7, 4), STATUE, [1.75, 2.7, -3.05], [1, 1, 0.25], [0, 0, -0.5]);
    // großer Fisch, Schwanz hoch eingerollt, Maul speit Richtung Graben
    K.ell(STATUE, [0.1, 1.95, 0.3], [0.5, 0.45, 1.0], [-0.25, 0, 0]); K.limb(STATUE, [0.1, 2.1, -0.4], [-0.4, 3.4, -1.6], 0.35, 0.16); K.limb(STATUE, [-0.4, 3.4, -1.6], [-0.2, 4.5, -1.2], 0.16, 0.08); K.add(new THREE.ConeGeometry(0.45, 0.8, 4), STATUE, [-0.18, 4.75, -1.1], [1, 1, 0.25], [0.3, 0, 0.2]);
    K.ell(STATUE, [0.1, 1.75, 1.15], [0.36, 0.32, 0.3]);
    // Wasserbogen und Sprühnebel
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.1, 1.75, 1.35), new THREE.Vector3(0.1, 3.8, 6.5), new THREE.Vector3(0.1, 0.05, 11.5));
    K.add(new THREE.TubeGeometry(curve, 24, 0.13, 6), JET, [0, 0, 0]).castShadow = false;
    const sp = [], N = 260; for (let i = 0; i < N; i++) { const t = 0.15 + rr() * 0.85, p = curve.getPoint(t); sp.push(p.x + (rr() - 0.5) * 0.9 * t, p.y + (rr() - 0.5) * 0.5, p.z + (rr() - 0.5) * 0.9 * t); }
    for (let i = 0; i < 80; i++) { const a = rr() * Math.PI * 2, d = rr() * 1.6; sp.push(0.1 + Math.cos(a) * d, 0.1 + rr() * 0.7, 11.5 + Math.sin(a) * d); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    spray = new THREE.Points(sg, M('lm-spray', THREE.PointsMaterial, { color: 0xffffff, size: 0.16, transparent: true, opacity: 0.7, depthWrite: false })); g.add(spray);
    K.add(new THREE.CircleGeometry(1.7, 16), M('lm-foam', THREE.MeshBasicMaterial, { color: 0xeaf3ff, transparent: true, opacity: 0.55, depthWrite: false }), [0.1, 0.09, 11.5], null, [-Math.PI / 2, 0, 0]);
    g.position.set(x, 0, z); g.rotation.y = face; scene.add(g); return g;
  }

  function update(t) {
    for (const f of flags) { const p = f.geo.attributes.position.array, b = f.base; for (let i = 0; i < p.length; i += 3) { const u = (b[i] + 1.2) / 2.4; p[i + 2] = b[i + 2] + Math.sin(t * 3.2 + b[i] * 2.4 + f.ph) * 0.22 * u; } f.geo.attributes.position.needsUpdate = true; }
    if (spray) spray.rotation.z = Math.sin(t * 7) * 0.004;
  }

  const find = (re) => sights.find((g) => re.test(g.name));
  const jw = find(/Jan-Wellem/), rh = find(/Rathaus/);
  // genaue Lage aus dem LoD2-Bauwerk des Denkmals (Sockel + Figur), Pferd blickt nach Osten parallel zur Rathausfront
  if (jw) { const sn = [jw.x + OFF.jw[0], jw.z + OFF.jw[1], 0]; built.push(['Jan-Wellem-Reiterdenkmal', janWellem(sn[0], sn[1], sn[2])]); }
  const rb = find(/Radschläger/); if (rb) built.push(['Radschlägerbrunnen', radschlaeger(rb.x, rb.z, 0)]);
  const bp = at(sights, /Burgplatz & Schlossturm/, OFF.schloss); if (bp) built.push(['Schlossturm', schlossturm(bp[0], bp[1])]);
  const rt = at(sights, /Marktplatz & Rathaus/, OFF.rathaus); if (rt) built.push(['Rathausturm', rathausTurm(rt[0], rt[1], 0.15)]);
  const tb = find(/Tritonenbrunnen/); if (tb) built.push(['Tritonenbrunnen', triton(tb.x, tb.z, 0)]);
  return { built, update };
}
