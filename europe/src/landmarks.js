// Detailmodelle einzelner Sehenswürdigkeiten nach Originalfotos (Wikimedia Commons), aus einfachen Grundkörpern gebaut.
// Jan-Wellem-Reiterdenkmal (Marktplatz) und Radschlägerbrunnen (Burgplatz). Nachts angestrahlt über userData.glow (daynight.js).
// Lagen der Detailmodelle als Versatz zur jeweiligen Sehenswürdigkeit (in Metern, UTM) – gilt für jede Karte, egal welcher Nullpunkt
const OFF = { jw: [-0.2, -4.4], schloss: [-40.1, -100.8], rathaus: [-6.2, -2.1], benrath: [18.5, 0.5], benrathLod: [18.0, 1.5], caecilia: [29.9, -18.9], caeciliaLod: [31.5, -18.4] };
const at = (sights, re, off) => { const g = sights.find((q) => re.test(q.name)); return g ? [g.x + off[0], g.z + off[1]] : null; };
// LoD2-Bauwerke, die durch ein Detailmodell ersetzt werden: [x, z, Radius um den Grundriss-Mittelpunkt]
export function replaceList(sights) { const out = []; const p = at(sights, /Burgplatz & Schlossturm/, OFF.schloss); if (p) out.push([p[0], p[1], 3]);
  const b = at(sights, /^Schloss Benrath$/, OFF.benrathLod); if (b) out.push([b[0], b[1], 3]); const c = at(sights, /^St\. Cäcilia \(Benrath\)$/, OFF.caeciliaLod); if (c) out.push([c[0], c[1], 3]); return out; }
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

  /* ---------- Bausteine für Gebäude: Prismen (Dächer, Giebel), Kegelstumpf (Mansarde), Spitzbogenfenster ---------- */
  function prismX(K, mat, pts, x0, x1) { const sh = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y))); const m = K.add(new THREE.ExtrudeGeometry(sh, { depth: x1 - x0, bevelEnabled: false }), mat, [x0, 0, 0], null, [0, Math.PI / 2, 0]); return m; }
  function prismZ(K, mat, pts, z0, z1) { const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); return K.add(new THREE.ExtrudeGeometry(sh, { depth: z1 - z0, bevelEnabled: false }), mat, [0, 0, z0]); }
  function frustum(K, mat, x0, x1, z0, z1, y0, y1, ix, iz = ix) {
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0 + ix, y1, z0 + iz], [x1 - ix, y1, z0 + iz], [x1 - ix, y1, z1 - iz], [x0 + ix, y1, z1 - iz]];
    const F = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]], P = [];
    for (const [a, b, c, d] of F) for (const k of [a, c, b, a, d, c]) P.push(...v[k]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return K.add(g, mat, [0, 0, 0]);
  }
  const archCache = new Map();
  function archGeo(w, h, pointed) { const key = w + ':' + h + ':' + pointed; if (archCache.has(key)) return archCache.get(key);
    const sh = new THREE.Shape(), hs = h - (pointed ? w * 0.87 : w / 2); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, hs);
    if (pointed) { for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 3; sh.lineTo(-w / 2 + w * Math.cos(a), hs + w * Math.sin(a)); } for (let i = 1; i <= 8; i++) { const a = 2 * Math.PI / 3 + i / 8 * Math.PI / 3; sh.lineTo(w / 2 + w * Math.cos(a), hs + w * Math.sin(a)); } }
    else for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI; sh.lineTo(Math.cos(a) * w / 2, hs + Math.sin(a) * w / 2); }
    sh.lineTo(-w / 2, 0); const g = new THREE.ShapeGeometry(sh); archCache.set(key, g); return g; }
  // Fenster in einer Wand: Rahmen (größer, etwas davor) und Glas; ry dreht die Fläche (0 = blickt nach +z)
  function archWin(K, frame, x, y, z, w, h, ry, pointed = true, fw = 0.35, glass = WIN) {
    const n = [Math.sin(ry), Math.cos(ry)];
    K.add(archGeo(w + fw * 2, h + fw, pointed), frame, [x + n[0] * 0.04, y - fw * 0.5, z + n[1] * 0.04], null, [0, ry, 0]).castShadow = false;
    K.add(archGeo(w, h, pointed), glass, [x + n[0] * 0.08, y, z + n[1] * 0.08], null, [0, ry, 0]).castShadow = false;
    if (glass !== WIN) { K.add(geoBox, frame, [x + n[0] * 0.1, y + h * 0.45, z + n[1] * 0.1], [n[1] ? w : 0.06, 0.08, n[1] ? 0.06 : w], [0, 0, 0]).castShadow = false; K.add(geoBox, frame, [x + n[0] * 0.1, y + h * 0.42, z + n[1] * 0.1], [n[1] ? 0.08 : 0.06, h * 0.84, n[1] ? 0.06 : 0.08]).castShadow = false; }
  }

  /* ---------- Schloss Benrath (Nicolas de Pigage, 1755–1770): rosa Corps de Logis, weiße Gliederung, Mansarddach mit Ochsenaugen, Mittelrisalit mit Giebel und Uhr, Freitreppe ---------- */
  const PGLASS = M('lm-paleglass', THREE.MeshLambertMaterial, { color: 0x8c9ba6 }, 1.2, 0xffc77a);
  const PINK = M('lm-pink', THREE.MeshLambertMaterial, { color: 0xe6b2b6 }, 0.85, 0x9a6a6e);
  const WHITE = M('lm-white', THREE.MeshLambertMaterial, { color: 0xf3f0ea }, 0.9, 0x9a8f7a);
  const MANS = M('lm-mansard', THREE.MeshLambertMaterial, { color: 0x5d6673 }, 0.35, 0x2f3440);
  const GREYST = M('lm-greystone', THREE.MeshLambertMaterial, { color: 0x9c9a94 }, 0.5, 0x5a564c);
  function benrath(x, z, rot) {
    const g = new THREE.Group(), K = kit(g), X = 23.2, Z0 = -15, Z1 = 12, E = 8.2;
    // Sockel, Baukörper, Risalite (vorn Mitte, hinten Mitte, Endpavillons)
    K.box(GREYST, -X - 0.4, 0, Z0 - 0.4, X + 0.4, 1.0, Z1 + 0.4);
    K.box(PINK, -X, 1.0, Z0, X, E, Z1);
    K.box(PINK, -5.5, 1.0, Z0 - 0.8, 5.5, E, Z0 + 0.1); K.box(PINK, -5, 1.0, Z1 - 0.1, 5, E, Z1 + 3.8);
    for (const sx of [-1, 1]) K.box(PINK, sx > 0 ? X - 0.1 : -X - 2.4, 1.0, -5, sx > 0 ? X + 2.4 : -X + 0.1, E, 2.5);
    // weiße Gliederung: Ecklisenen, Lisenen zwischen den Fensterachsen, Gurtgesims, Kranzgesims
    const AX = [8.4, 12.6, 16.8, 21.0];
    for (const zf of [Z0 - 0.02, Z1 + 0.02]) { for (const sx of [-1, 1]) for (const lx of [5.9, 10.5, 14.7, 18.9, 23.0]) K.box(WHITE, sx * lx - 0.35, 1.0, zf - 0.08, sx * lx + 0.35, E, zf + 0.08); }
    for (const sx of [-1, 1]) for (const zz of [Z0 - 0.8, Z1 + 3.8]) K.box(WHITE, sx * 5.5 - 0.45, 1.0, zz - 0.1, sx * 5.5 + 0.45, E, zz + 0.1);
    K.box(WHITE, -X - 0.35, E, Z0 - 0.35, X + 0.35, E + 0.55, Z1 + 0.35); K.box(WHITE, -5.9, E, Z0 - 1.2, 5.9, E + 0.55, Z0); K.box(WHITE, -5.4, E, Z1, 5.4, E + 0.55, Z1 + 4.2);
    for (const sx of [-1, 1]) K.box(WHITE, sx > 0 ? X : -X - 2.8, E, -5.4, sx > 0 ? X + 2.8 : -X, E + 0.55, 2.9);
    // hohe Fenstertüren mit Segmentbogen, weiße Rahmen, grüngraue Läden-Andeutung durch Sprossen
    const FR = WHITE;
    for (const [zf, ry] of [[Z0, Math.PI], [Z1, 0]]) for (const sx of [-1, 1]) for (const ax of AX) archWin(K, FR, sx * ax, 2.0, zf + (ry ? -0.02 : 0.02), 1.7, 4.6, ry, false, 0.28, PGLASS);
    // drei Bogentüren im Mittelrisalit (Hofseite) und drei Fenstertüren zum Garten
    for (const dx of [-3.2, 0, 3.2]) { archWin(K, FR, dx, 1.05, Z0 - 0.82, 2.0, 4.9, Math.PI, false, 0.3, PGLASS); archWin(K, FR, dx, 2.0, Z1 + 3.82, 1.8, 4.6, 0, false, 0.28, PGLASS); }
    // Seitenfenster an den Endpavillons
    for (const sx of [-1, 1]) for (const zz of [-2.6, 0.2]) archWin(K, FR, sx * (X + 2.42), 2.0, zz, 1.5, 4.4, sx * Math.PI / 2, false, 0.26, PGLASS);
    // Dreiecksgiebel mit Relief über dem Mittelrisalit
    prismZ(K, WHITE, [[-5.9, E + 0.55], [5.9, E + 0.55], [0, E + 2.9]], Z0 - 1.25, Z0 - 0.2);
    prismZ(K, PINK, [[-4.6, E + 0.85], [4.6, E + 0.85], [0, E + 2.4]], Z0 - 1.3, Z0 - 1.2);
    for (const [rx, rs] of [[-1.6, 0.5], [0, 0.65], [1.6, 0.5]]) K.ell(WHITE, [rx, E + 1.35, Z0 - 1.3], [rs, rs * 0.7, 0.18]);
    // Mansarddach: steiler Unterteil, flacher Oberteil, Ochsenaugen-Gauben ringsum
    frustum(K, MANS, -X - 0.2, X + 0.2, Z0 - 0.2, Z1 + 0.2, E + 0.55, E + 4.4, 1.6);
    frustum(K, MANS, -X + 1.4, X - 1.4, Z0 + 1.4, Z1 - 1.4, E + 4.4, 14.7, 4.5);
    // Dach über den Risaliten (vorn als Haube mit Uhr)
    frustum(K, MANS, -5.6, 5.6, Z0 - 1.0, Z0 + 2.0, E + 2.7, E + 5.0, 1.2, 0.8);
    frustum(K, MANS, -5.1, 5.1, Z1 - 1.0, Z1 + 4.0, E + 0.55, E + 4.4, 1.4);
    const OX = [-20.8, -16.6, -12.4, -8.3, 8.3, 12.4, 16.6, 20.8];
    for (const [zf, dir] of [[Z0 + 0.6, -1], [Z1 - 0.6, 1]]) for (const ox of OX) {
      const t = K.add(new THREE.TorusGeometry(0.62, 0.17, 6, 16), WHITE, [ox, E + 2.6, zf + dir * 0.15], [1, 1.25, 1], [-dir * 0.55, 0, 0]); t.castShadow = false;
      K.add(new THREE.CircleGeometry(0.6, 16), WIN, [ox, E + 2.6, zf + dir * 0.12], [1, 1.25, 1], [-dir * 0.55, dir < 0 ? Math.PI : 0, 0]).castShadow = false;
      K.ell(WHITE, [ox, E + 3.55, zf + dir * 0.05], [0.5, 0.22, 0.18]);
    }
    for (const sx of [-1, 1]) for (const oz of [-9, -2, 6]) { const t = K.add(new THREE.TorusGeometry(0.6, 0.16, 6, 16), WHITE, [sx * (X - 0.4), E + 2.6, oz], [1, 1.25, 1], [0, Math.PI / 2, sx * 0.55]); t.castShadow = false; }
    // Uhr mit Zierrahmen auf dem Mittelrisalit
    K.box(WHITE, -1.4, E + 4.2, Z0 - 0.2, 1.4, E + 6.6, Z0 + 0.4); K.ell(WHITE, [0, E + 6.6, Z0 + 0.1], [1.4, 0.6, 0.3]);
    K.add(new THREE.CircleGeometry(0.85, 24), M('lm-dial', THREE.MeshLambertMaterial, { color: 0xf3efe2 }, 1.2, 0xfff0c8), [0, E + 5.3, Z0 - 0.22], null, [0, Math.PI, 0]);
    K.add(new THREE.TorusGeometry(0.88, 0.07, 6, 24), GOLD, [0, E + 5.3, Z0 - 0.24]);
    K.box(IRON, -0.04, E + 5.3, Z0 - 0.27, 0.04, E + 5.95, Z0 - 0.25); K.box(IRON, 0, E + 5.27, Z0 - 0.27, 0.5, E + 5.33, Z0 - 0.25);
    // Dachgeländer und Vasen an den Ecken
    for (const [ax, az, bx, bz] of [[-X + 6, Z0 + 6, X - 6, Z0 + 6], [-X + 6, Z1 - 6, X - 6, Z1 - 6], [-X + 6, Z0 + 6, -X + 6, Z1 - 6], [X - 6, Z0 + 6, X - 6, Z1 - 6]]) K.box(IRON, Math.min(ax, bx) - 0.04, 14.7, Math.min(az, bz) - 0.04, Math.max(ax, bx) + 0.04, 15.3, Math.max(az, bz) + 0.04);
    // breite Freitreppe zum Ehrenhof mit Löwen auf den Wangen
    for (let i = 0; i < 6; i++) K.box(GREYST, -13 + i * 0.6, 0, Z0 - 0.8 - 6.5 + i * 1.08, 13 - i * 0.6, 0.17 * (i + 1), Z0 - 0.8);
    for (const sx of [-1, 1]) { K.box(GREYST, sx * 13.6 - 0.7, 0, Z0 - 7.6, sx * 13.6 + 0.7, 1.1, Z0 - 0.8); K.box(WHITE, sx * 13.6 - 0.5, 1.1, Z0 - 7.4, sx * 13.6 + 0.5, 1.6, Z0 - 6.2);
      K.ell(WHITE, [sx * 13.6, 2.05, Z0 - 6.8], [0.42, 0.45, 0.75]); K.ell(WHITE, [sx * 13.6, 2.45, Z0 - 7.35], [0.3, 0.32, 0.3]); }
    g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
    const c = Math.cos(-rot), s2 = Math.sin(-rot), W = (u, v) => [x + u * c - v * s2, z + u * s2 + v * c];
    addSolid && addSolid([W(-X - 2.4, Z0 - 0.8), W(X + 2.4, Z0 - 0.8), W(X + 2.4, Z1 + 3.8), W(-X - 2.4, Z1 + 3.8)]);
    return g;
  }

  /* ---------- St. Cäcilia Benrath (1901–1903, neugotisch): roter Backstein, Westturm mit vier Wimpergen und Schieferhelm, Spitzbogenfenster, Strebepfeiler ---------- */
  const RBRICK = M('lm-redbrick', THREE.MeshLambertMaterial, { color: 0xc2613f }, 0.7, 0x7a3420);
  const SANDST = M('lm-sandstone', THREE.MeshLambertMaterial, { color: 0xcdbb97 }, 0.8, 0x8a7656);
  const SLATE2 = M('lm-slate2', THREE.MeshLambertMaterial, { color: 0x4e535c }, 0.35, 0x2a2c33);
  function caecilia(x, z, rot) {
    const g = new THREE.Group(), K = kit(g);
    const T0 = -24.7, T1 = -16.3, TW = (T1 - T0) / 2, TC = (T0 + T1) / 2, NX0 = -16.3, NX1 = 13.5, NZ = 10.5, EV = 13.5;
    // Langhaus: Wände, Sockel, Traufgesims, Satteldach mit kleinen Gauben
    K.box(RBRICK, NX0, 0, -NZ, NX1, EV, NZ); K.box(SANDST, NX0 - 0.1, 0, -NZ - 0.15, NX1, 0.9, NZ + 0.15); K.box(SANDST, NX0, EV, -NZ - 0.3, NX1, EV + 0.4, NZ + 0.3);
    prismX(K, SLATE2, [[-NZ - 0.6, EV + 0.4], [NZ + 0.6, EV + 0.4], [0, EV + 11.5]], NX0, NX1 + 0.2);
    for (const sz of [-1, 1]) for (const dx of [-9, -1, 7]) { const gz = sz * (NZ - 2.6); K.box(SLATE2, dx - 0.7, EV + 2.4, gz - 0.6, dx + 0.7, EV + 3.6, gz + 0.6); prismX(K, SLATE2, [[gz - 0.8, EV + 3.6], [gz + 0.8, EV + 3.6], [gz, EV + 4.4]], dx - 0.75, dx + 0.75); K.box(WIN, dx - 0.4, EV + 2.6, gz + sz * 0.62, dx + 0.4, EV + 3.3, gz + sz * 0.64); }
    // Strebepfeiler und Spitzbogenfenster mit Sandsteinrahmen auf beiden Langseiten
    const bays = [-13.6, -8.2, -2.8, 2.6];
    for (const sz of [-1, 1]) { for (const bx of [-16.0, -10.9, -5.5, -0.1, 5.3]) { K.box(RBRICK, bx - 0.55, 0, sz * NZ - (sz > 0 ? 0 : 1.2), bx + 0.55, EV - 1.6, sz * NZ + (sz > 0 ? 1.2 : 0)); prismX(K, SANDST, [[sz * NZ, EV - 1.6], [sz * (NZ + 1.25), EV - 1.6], [sz * NZ, EV + 0.2]], bx - 0.6, bx + 0.6); for (const y of [0.9, 6.5]) K.box(SANDST, bx - 0.6, y, sz * NZ - (sz > 0 ? 0 : 1.3), bx + 0.6, y + 0.3, sz * NZ + (sz > 0 ? 1.3 : 0)); }
      for (const bx of bays) archWin(K, SANDST, bx, 2.6, sz * (NZ + 0.02), 2.6, 9.4, sz > 0 ? 0 : Math.PI, true, 0.32); }
    // Querhaus mit Giebeln und großen Maßwerkfenstern
    const QX0 = 4.5, QX1 = 13.5, QZ = 16.5;
    for (const sz of [-1, 1]) { K.box(RBRICK, QX0, 0, sz > 0 ? NZ : -QZ, QX1, EV, sz > 0 ? QZ : -NZ); K.box(SANDST, QX0, EV, sz > 0 ? NZ : -QZ - 0.3, QX1, EV + 0.4, sz > 0 ? QZ + 0.3 : -NZ);
      prismZ(K, RBRICK, [[QX0, EV + 0.4], [QX1, EV + 0.4], [(QX0 + QX1) / 2, EV + 9.5]], sz > 0 ? QZ - 0.6 : -QZ, sz > 0 ? QZ : -QZ + 0.6);
      archWin(K, SANDST, (QX0 + QX1) / 2, 2.4, sz * (QZ + 0.02), 4.2, 10.6, sz > 0 ? 0 : Math.PI, true, 0.38);
      K.add(new THREE.TorusGeometry(1.0, 0.16, 6, 18), SANDST, [(QX0 + QX1) / 2, EV + 4.6, sz * (QZ + 0.05)]).castShadow = false; }
    prismZ(K, SLATE2, [[QX0 - 0.4, EV + 0.4], [QX1 + 0.4, EV + 0.4], [(QX0 + QX1) / 2, EV + 9.9]], -QZ - 0.5, QZ + 0.5);
    // Chor mit 5/8-Schluss
    const CR = 7.2, CX = NX1 + 3.2; K.box(RBRICK, NX1, 0, -CR, CX, EV - 0.5, CR);
    K.add(new THREE.CylinderGeometry(CR, CR, EV - 0.5, 8, 1, false, 0, Math.PI), RBRICK, [CX, (EV - 0.5) / 2, 0]);
    K.add(new THREE.ConeGeometry(CR + 0.4, 7.5, 8, 1, false, 0, Math.PI), SLATE2, [CX, EV - 0.5 + 3.75, 0]);
    prismX(K, SLATE2, [[-CR - 0.4, EV - 0.5], [CR + 0.4, EV - 0.5], [0, EV + 7]], NX1, CX);
    for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (i + 0.5) / 4 * Math.PI, r = CR * Math.cos(Math.PI / 8) + 0.02; archWin(K, SANDST, CX + Math.cos(a) * r, 2.8, Math.sin(a) * r, 1.8, 7.6, Math.atan2(Math.cos(a), Math.sin(a)), true, 0.28); }
    // Westturm: Schaft mit Gesimsen, Bogenfries, Portal, Uhr, Schallarkaden, vier Wimperge, achteckiger Schieferhelm
    const TH = 40;
    K.box(RBRICK, T0, 0, -TW, T1, TH, TW); K.box(SANDST, T0 - 0.15, 0, -TW - 0.15, T1 + 0.15, 1.0, TW + 0.15);
    for (const y of [12.5, 24.5, 31.5]) K.box(SANDST, T0 - 0.2, y, -TW - 0.2, T1 + 0.2, y + 0.45, TW + 0.2);
    for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) K.box(RBRICK, TC + sx * TW - (sx > 0 ? 0.9 : 0.25), 0, sz * TW - (sz > 0 ? 0.9 : 0.25), TC + sx * TW + (sx > 0 ? 0.25 : 0.9), 30, sz * TW + (sz > 0 ? 0.25 : 0.9));
    const faces = [[TC, -TW - 0.26, Math.PI, 'x'], [TC, TW + 0.26, 0, 'x'], [T0 - 0.26, 0, -Math.PI / 2, 'z'], [T1 + 0.26, 0, Math.PI / 2, 'z']];
    for (const [fx, fz, ry, ax] of faces) {
      const off = (d) => (ax === 'x' ? [fx + d, fz] : [fx, fz + d]);
      for (let i = -3; i <= 3; i++) { const [px, pz] = off(i * 1.0); K.add(archGeo(0.7, 0.9, false), RBRICK, [px, 23.4, pz], null, [0, ry, 0]).castShadow = false; }
      { const [px, pz] = off(0); archWin(K, SANDST, px, 14.0, pz, 1.4, 7.5, ry, true, 0.25); K.add(new THREE.CircleGeometry(1.05, 24), M('lm-dial2', THREE.MeshLambertMaterial, { color: 0x1d2a3a }, 1.0, 0x3a5070), [px + Math.sin(ry) * 0.05, 27.9, pz + Math.cos(ry) * 0.05], null, [0, ry, 0]).castShadow = false;
        K.add(new THREE.TorusGeometry(1.08, 0.09, 6, 24), GOLD, [px + Math.sin(ry) * 0.07, 27.9, pz + Math.cos(ry) * 0.07], null, [0, ry, 0]).castShadow = false;
        for (let h = 0; h < 12; h++) { const a = h / 12 * Math.PI * 2; K.add(geoBox, GOLD, [px + Math.sin(ry) * 0.09 + (ax === 'x' ? Math.cos(a) * 0.85 : 0), 27.9 + Math.sin(a) * 0.85, pz + Math.cos(ry) * 0.09 + (ax === 'z' ? Math.cos(a) * 0.85 : 0)], [0.12, 0.12, 0.12]).castShadow = false; } }
      for (const d of [-1.5, 1.5]) { const [px, pz] = off(d); archWin(K, SANDST, px, 32.6, pz, 1.2, 6.2, ry, true, 0.22); }
    }
    // Westportal
    archWin(K, SANDST, T0 - 0.27, 1.0, 0, 2.6, 5.4, -Math.PI / 2, true, 0.55); K.add(archGeo(2.0, 4.6, true), M('lm-door2', THREE.MeshLambertMaterial, { color: 0x4a2f22 }), [T0 - 0.36, 1.0, 0], null, [0, -Math.PI / 2, 0]).castShadow = false;
    // Wimperge (Ziergiebel) über jeder Turmseite und Helm
    prismX(K, RBRICK, [[-TW - 0.3, TH], [TW + 0.3, TH], [0, TH + 6.2]], T0 - 0.3, T0 + 0.9); prismX(K, RBRICK, [[-TW - 0.3, TH], [TW + 0.3, TH], [0, TH + 6.2]], T1 - 0.9, T1 + 0.3);
    prismZ(K, RBRICK, [[T0 - 0.3, TH], [T1 + 0.3, TH], [TC, TH + 6.2]], -TW - 0.3, -TW + 0.9); prismZ(K, RBRICK, [[T0 - 0.3, TH], [T1 + 0.3, TH], [TC, TH + 6.2]], TW - 0.9, TW + 0.3);
    for (const [fx, fz, ry] of faces) archWin(K, SANDST, fx + Math.sin(ry) * 0.62, TH + 0.6, fz + Math.cos(ry) * 0.62, 1.0, 3.6, ry, true, 0.18);
    K.box(SLATE2, T0 + 0.2, TH, -TW + 0.2, T1 - 0.2, TH + 4.5, TW - 0.2);
    K.add(new THREE.ConeGeometry(TW * 1.02, 27, 8), SLATE2, [TC, TH + 4.5 + 13.5, 0], null, [0, Math.PI / 8, 0]);
    for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) K.add(new THREE.ConeGeometry(0.55, 4.2, 6), SANDST, [TC + sx * (TW - 0.1), TH + 2.4, sz * (TW - 0.1)]);
    K.limb(IRON, [TC, TH + 31.4, 0], [TC, TH + 34.2, 0], 0.07); K.ell(GOLD, [TC, TH + 32.2, 0], [0.32, 0.32, 0.32]);
    K.box(GOLD, TC - 0.05, TH + 33.4, -0.05, TC + 0.05, TH + 35.0, 0.05); K.ell(GOLD, [TC + 0.15, TH + 35.25, 0], [0.45, 0.32, 0.08]);
    g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
    const c = Math.cos(-rot), s2 = Math.sin(-rot), W = (u, v) => [x + u * c - v * s2, z + u * s2 + v * c];
    addSolid && addSolid([W(T0, -QZ), W(CX + CR, -QZ), W(CX + CR, QZ), W(T0, QZ)]);
    return g;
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
  const sb = at(sights, /^Schloss Benrath$/, OFF.benrath); if (sb) built.push(['Schloss Benrath', benrath(sb[0], sb[1], -1.5 * Math.PI / 180)]);
  const sc = at(sights, /^St\. Cäcilia \(Benrath\)$/, OFF.caecilia); if (sc) built.push(['St. Cäcilia', caecilia(sc[0], sc[1], -9 * Math.PI / 180)]);
  return { built, update };
}
