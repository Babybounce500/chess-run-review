// Baut den Wald aus Grundformen (alles selbst erzeugt, keine Modelldateien).
// Gleiches Material wird je Abschnitt zu einem Netz zusammengefasst, damit wenige Zeichenbefehle nötig sind.
const B = window.BABYLON;
const CHUNK = 24;

export const rgb = (hex) => B.Color3.FromHexString(hex);

export function createKit(scene) {
  const mats = new Map(), batches = new Map(), glowing = [];
  // glow > 0: leuchtet selbst (und landet im Leuchteffekt)
  function mat(hex, { glow = 0, unlit = false, alpha = 1, fog = true } = {}) {
    const key = hex + '|' + glow + '|' + unlit + '|' + alpha + '|' + fog;
    let m = mats.get(key);
    if (!m) {
      m = new B.StandardMaterial('m' + mats.size, scene);
      const c = rgb(hex);
      m.specularColor = B.Color3.Black();
      if (unlit) { m.disableLighting = true; m.emissiveColor = c; m.diffuseColor = B.Color3.Black(); }
      else { m.diffuseColor = c; m.emissiveColor = c.scale(glow); }
      m.alpha = alpha; m.fogEnabled = fog; m.glows = glow > 0;
      mats.set(key, m);
    }
    return m;
  }
  function place(mesh, m, x, y, z = 0, { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, parent = null } = {}) {
    mesh.material = m; mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); mesh.scaling.set(sx, sy, sz); mesh.isPickable = false;
    if (parent) mesh.parent = parent;
    if (m.glows) glowing.push(mesh);
    return mesh;
  }
  const make = {
    box: (w, h, d) => B.MeshBuilder.CreateBox('b', { width: w, height: h, depth: d }, scene),
    ball: (d, seg = 10) => B.MeshBuilder.CreateSphere('s', { diameter: d, segments: seg }, scene),
    rock: (r, sub = 1) => B.MeshBuilder.CreateIcoSphere('i', { radius: r, subdivisions: sub, flat: true }, scene),
    cyl: (h, top, bottom, t = 8) => B.MeshBuilder.CreateCylinder('c', { height: h, diameterTop: top, diameterBottom: bottom, tessellation: t }, scene),
    torus: (d, th, t = 24) => B.MeshBuilder.CreateTorus('t', { diameter: d, thickness: th, tessellation: t }, scene),
    plane: (w, h) => B.MeshBuilder.CreatePlane('p', { width: w, height: h }, scene),
    tube: (path, radius, t = 6) => B.MeshBuilder.CreateTube('tu', { path, radius, tessellation: t, cap: B.Mesh.CAP_ALL }, scene)
  };
  // Matte, undurchsichtige Teile teilen sich ein Material: die Farbe steckt dann in den Eckpunkten
  let painted = null;
  function paint(mesh, m) {
    if (!painted) { painted = new B.StandardMaterial('bemalt', scene); painted.specularColor = B.Color3.Black(); painted.diffuseColor = B.Color3.White(); }
    const n = mesh.getTotalVertices(), c = m.diffuseColor, data = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) data.set([c.r, c.g, c.b, 1], i * 4);
    mesh.setVerticesData(B.VertexBuffer.ColorKind, data); mesh.material = painted;
  }
  // unbewegliche Teile sammeln
  function still(mesh, m, x, y, z, o) {
    place(mesh, m, x, y, z, o);
    if (!m.glows && !m.disableLighting && m.alpha === 1 && m.fogEnabled) { paint(mesh, m); m = painted; }
    const g = glowing.indexOf(mesh); if (g >= 0) glowing.splice(g, 1);
    const key = m.name + ':' + Math.floor(x / CHUNK);
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(mesh);
    return mesh;
  }
  function bake() {
    for (const list of batches.values()) {
      const m = list[0].material;
      const one = list.length > 1 ? B.Mesh.MergeMeshes(list, true, true) : list[0];
      one.material = m; one.isPickable = false; one.freezeWorldMatrix(); one.doNotSyncBoundingInfo = true;
      if (m.glows) glowing.push(one);
      baked.push(one);
    }
    batches.clear();
    return baked;
  }
  const baked = [];
  // Bewegliche Gruppe: ihre Teile je Material zu einem Netz zusammenfassen (sie bewegen sich gemeinsam)
  function fuse(node) {
    const parent = node.parent, pos = node.position.clone(); node.parent = null; node.position.setAll(0); node.computeWorldMatrix(true);
    const by = new Map();
    for (const m of node.getChildMeshes(true)) { if (m.getChildMeshes().length) continue; if (!by.has(m.material)) by.set(m.material, []); by.get(m.material).push(m); }
    for (const [material, list] of by) {
      if (list.length < 2) continue;
      for (const m of list) { const g = glowing.indexOf(m); if (g >= 0) glowing.splice(g, 1); m.parent = null; m.computeWorldMatrix(true); }
      const one = B.Mesh.MergeMeshes(list, true, true); one.material = material; one.parent = node; one.isPickable = false;
      if (material.glows) glowing.push(one);
    }
    node.parent = parent; node.position.copyFrom(pos);
  }
  return { mat, make, place, still, bake, fuse, glowing, mats };
}

// Feste Zufallsfolge: der Wald sieht jedes Mal gleich aus
export function seeded(n) { return () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; }

export function buildWorld(scene, kit, room) {
  const { mat, make, still } = kit, rnd = seeded(4711);
  const soil = mat('#4a2f4e'), soilDark = mat('#2e1f3d'), moss = mat('#3fae6a'), mossLight = mat('#7ddc72'), bark = mat('#7a4a3a'), barkDark = mat('#533048'),
    vine = mat('#2fd6a2', { glow: 0.28 }), wood = mat('#a5683f'), leaf = mat('#2f9b7a'), leaf2 = mat('#55c98a'), stone = mat('#5a5f8a');

  for (const b of room.solids) {
    if (b.id.startsWith('rand')) {
      // Raumgrenzen als dicke dunkle Baumstämme
      const x = b.id === 'randLinks' ? b.x + b.w - 1.1 : b.x + 1.1;
      still(make.cyl(34, 2.0, 2.6, 10), barkDark, x, 7, 0.4);
      for (let i = 0; i < 12; i++) still(make.rock(0.7 + rnd() * 0.6), leaf, x + (rnd() - 0.5) * 2, -1 + i * 2.2 + rnd(), 1.8 + rnd());
      continue;
    }
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, top = b.y + b.h;
    if (b.grip) {
      // Griffige Rinde: heller Bewuchs mit leuchtenden Ranken, damit man sie sofort erkennt
      still(make.box(b.w, b.h - 0.2, 2.4), bark, cx, cy - 0.1, 0.2);
      for (let y = Math.max(b.y + 0.35, -2); y < top - 0.3; y += 0.55) {
        still(make.box(b.w + 0.12, 0.1, 0.1), vine, cx, y + (rnd() - 0.5) * 0.15, -1.04, { rz: (rnd() - 0.5) * 0.25 });
        for (const side of [b.x, b.x + b.w]) still(make.rock(0.11 + rnd() * 0.07, 1), mossLight, side, y + rnd() * 0.3, -0.9 + rnd() * 0.6);
      }
    } else if (b.tower) {
      still(make.box(b.w, b.h - 0.25, 2.6), stone, cx, cy - 0.12, 0.3);
      for (let y = 1.2; y < top - 0.5; y += 1.8) still(make.box(b.w + 0.2, 0.18, 2.8), soilDark, cx, y, 0.3);
      for (let y = 2; y < top - 1; y += 1.8) still(make.torus(0.5, 0.1, 14), mat('#ffd46b', { glow: 0.7 }), cx, y, -1.02, { rx: Math.PI / 2 });
    } else if (b.floor) {
      still(make.box(b.w, b.h - 0.3, 3.2), soil, cx, cy - 0.15, 0.4);
      for (let x = b.x + 0.5; x < b.x + b.w - 0.3; x += 1.1) still(make.rock(0.18 + rnd() * 0.3, 1), soilDark, x + rnd() * 0.5, top - 1 - rnd() * 4.5, -1.2, { sz: 0.5 });
    } else {
      still(make.box(b.w, b.h - 0.14, 2.2), wood, cx, cy - 0.07, 0.1);
      for (let x = b.x + 0.25; x < b.x + b.w; x += 0.6) still(make.cyl(0.3 + rnd() * 0.7, 0.1, 0.02, 5), vine, x, b.y - 0.2, -0.5 + rnd());
    }
    // Moosdecke: die Oberkante liegt genau auf der Standhöhe
    const depth = b.floor ? 3.3 : b.grip ? 2.5 : b.tower ? 2.7 : 2.35, dz = b.floor ? 0.4 : b.tower ? 0.3 : 0.15;
    still(make.box(b.w, 0.28, depth), moss, cx, top - 0.14, dz);
    for (let x = b.x + 0.2; x < b.x + b.w - 0.1; x += 0.42) {
      still(make.rock(0.2, 1), moss, x, top - 0.3, dz - depth / 2 + 0.06, { sy: 0.55 + rnd() * 0.6 });
      if (rnd() < 0.45) still(make.cyl(0.22 + rnd() * 0.28, 0, 0.09, 4), mossLight, x, top + 0.1, 0.7 + rnd() * 0.8, { rz: (rnd() - 0.5) * 0.6 });
    }
  }

  // Zweige (nur von oben): Ast mit Blättern
  for (const l of room.ledges) {
    still(make.cyl(l.w, 0.34, 0.42, 8), wood, l.x + l.w / 2, l.y - 0.2, 0.1, { rz: Math.PI / 2 });
    still(make.box(l.w, 0.1, 1.2), mossLight, l.x + l.w / 2, l.y - 0.05, 0.1);
    for (let i = 0; i < l.w * 3; i++) still(make.rock(0.22 + rnd() * 0.16, 1), i % 2 ? leaf : leaf2, l.x + rnd() * l.w, l.y - 0.42 - rnd() * 0.25, 0.35 + rnd() * 0.7, { sy: 0.6 });
  }

  // Boden der Gräben: leuchtender Nebel weit unten
  const mist = mat('#3b6fd0', { unlit: true, alpha: 0.28, fog: false });
  for (const [a, b] of [[16, 24], [38.6, 52], [68, 92]]) for (let i = 0; i < 3; i++) still(make.plane(b - a, 1.4 - i * 0.3), mist, (a + b) / 2, -5.2 + i * 0.55, 1.5 - i * 0.8);

  // Hängeranken zu den Ringen
  for (const r of room.rings) { still(make.cyl(14, 0.07, 0.09, 5), leaf, r.x, r.y + 7.35, 0.05); for (let i = 0; i < 7; i++) still(make.rock(0.2, 1), leaf2, r.x + (i % 2 ? 0.18 : -0.18), r.y + 1 + i * 0.9, 0.1, { sy: 0.45, rz: i % 2 ? 0.5 : -0.5 }); }

  // Pilze als Farbtupfer hinter der Spielebene
  const caps = ['#ff5fa8', '#39d8ff', '#ffb43c', '#b277ff'].map((c) => mat(c, { glow: 0.55 })), stem = mat('#d8cbe8');
  for (const b of room.solids.filter((s) => s.floor)) for (let x = b.x + 1; x < b.x + b.w - 0.6; x += 2.3 + rnd() * 1.6) {
    const h = 0.4 + rnd() * 1.1, top = b.y + b.h, z = 1.35 + rnd() * 0.5;
    still(make.cyl(h, 0.14, 0.24, 6), stem, x, top + h / 2, z);
    still(make.ball(0.5 + h * 0.45, 8), caps[Math.floor(rnd() * 4)], x, top + h, z, { sy: 0.5 });
  }

  buildBackdrop(scene, kit, room);
}

// Tiefe: Himmel, Mond, drei Baumreihen (als Vielfach-Kopien), stumme Riesenblüten
function buildBackdrop(scene, kit, room) {
  const { mat, make, still } = kit, rnd = seeded(99);
  const sky = B.MeshBuilder.CreatePlane('sky', { width: 320, height: 130 }, scene);
  const skyMat = new B.StandardMaterial('skyMat', scene);
  const tex = new B.DynamicTexture('skyTex', { width: 4, height: 256 }, scene, false);
  const g = tex.getContext(), grad = g.createLinearGradient(0, 0, 0, 256);
  [[0, '#0d0b2b'], [0.34, '#241a5e'], [0.52, '#4a2f86'], [0.64, '#b4558f'], [0.72, '#ff9c6e'], [0.8, '#3a2a63'], [1, '#150f30']].forEach(([s, c]) => grad.addColorStop(s, c));
  g.fillStyle = grad; g.fillRect(0, 0, 4, 256); tex.update();
  skyMat.disableLighting = true; skyMat.emissiveTexture = tex; skyMat.fogEnabled = false; skyMat.diffuseColor = B.Color3.Black(); skyMat.specularColor = B.Color3.Black();
  sky.material = skyMat; sky.position.set(46, 14, 75); sky.isPickable = false; sky.freezeWorldMatrix();
  still(make.ball(6, 20), mat('#fff1cf', { unlit: true, fog: false }), 62, 24, 60);
  for (let i = 0; i < 90; i++) still(make.rock(0.09 + rnd() * 0.1, 1), mat('#cfd6ff', { unlit: true, fog: false }), -30 + rnd() * 150, 16 + rnd() * 30, 70);

  const layers = [
    { z: 9.5, n: 22, h: [7, 13], trunk: '#3c2350', crown: ['#175a5c', '#1f6652', '#2c4474'], y: -7 },
    { z: 18, n: 30, h: [9, 17], trunk: '#33245c', crown: ['#2a4a80', '#3b3a86', '#215c74'], y: -9 },
    { z: 31, n: 40, h: [14, 28], trunk: '#2b2057', crown: ['#3a2c72', '#4b3480', '#2f3a78'], y: -12 }
  ];
  const forest = [];
  layers.forEach((L, li) => {
    const trunk = make.cyl(1, 0.35, 0.75, 6); trunk.material = mat(L.trunk);
    const crown = make.rock(1, 2); crown.material = mat('#ffffff');   // Farbe kommt je Kopie
    const tm = [], cm = [], cc = [], m = new B.Matrix(), q = new B.Quaternion();
    const span = room.maxX - room.minX + 40 + L.z * 2;
    for (let i = 0; i < L.n; i++) {
      const x = room.minX - 20 - L.z + (i + rnd() * 0.8) * (span / L.n), h = L.h[0] + rnd() * (L.h[1] - L.h[0]), z = L.z + rnd() * 3.5, w = 0.7 + rnd() * 0.9;
      B.Matrix.ComposeToRef(new B.Vector3(w, h, w), B.Quaternion.Identity(), new B.Vector3(x, L.y + h / 2, z), m); tm.push(...m.asArray());
      for (let k = 0; k < 3; k++) {
        const r = (1.4 + rnd() * 1.5) * (1 + li * 0.35) * (k ? 0.72 : 1), col = B.Color3.FromHexString(L.crown[Math.floor(rnd() * 3)]);
        B.Quaternion.RotationYawPitchRollToRef(rnd() * 6, rnd(), rnd(), q);
        B.Matrix.ComposeToRef(new B.Vector3(r, r * 0.78, r), q, new B.Vector3(x + (k ? (k === 1 ? -1 : 1) * r * 0.85 : 0), L.y + h - (k ? r * 0.55 : 0), z + (rnd() - 0.5)), m);
        cm.push(...m.asArray()); cc.push(col.r, col.g, col.b, 1);
      }
    }
    for (const [mesh, mats, cols] of [[trunk, tm, null], [crown, cm, cc]]) {
      mesh.thinInstanceSetBuffer('matrix', new Float32Array(mats), 16, true);
      if (cols) mesh.thinInstanceSetBuffer('color', new Float32Array(cols), 4, true);
      mesh.alwaysSelectAsActiveMesh = true; mesh.isPickable = false; mesh.freezeWorldMatrix(); mesh.doNotSyncBoundingInfo = true;
      forest.push({ mesh, full: mats.length / 16 });
    }
  });
  // Sanfte Hügel
  for (let x = -40; x < 140; x += 17) still(make.ball(24, 10), mat('#241a52'), x + rnd() * 6, -17, 38 + rnd() * 4, { sy: 0.7 + rnd() * 0.35 });

  // Grobe Dichte für die Qualitätsstufen
  scene.metadata = { forest, back: [...forest.map((f) => f.mesh), sky] };
}
