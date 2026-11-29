// Baut ein Level aus Grundformen (alles selbst erzeugt, keine Modelldateien).
// Gleiches Material wird je Abschnitt zu einem Netz zusammengefasst, damit wenige Zeichenbefehle nötig sind.
import { rgb, seeded, THEMES, buildBackdrop } from './themes.js';

const B = window.BABYLON;
const CHUNK = 24;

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

// Baustoffe je Aussehen
const STYLE = {
  lichtung: { soil: '#4a2f4e', soilDark: '#2e1f3d', moss: '#3fae6a', mossLight: '#7ddc72', body: '#a5683f', drip: ['#2fd6a2', 0.28], grip: ['#7a4a3a', '#2fd6a2'], leaves: ['#2f9b7a', '#55c98a'] },
  grotte: { soil: '#33405e', soilDark: '#232c48', moss: '#2aa6a0', mossLight: '#8affe0', body: '#6a5a86', drip: ['#6af0e0', 0.55], grip: ['#5a3c66', '#7affd0'], leaves: ['#3a8a96', '#5ac0b0'] },
  wipfel: { soil: '#8a5c46', soilDark: '#5e3c34', moss: '#58b84a', mossLight: '#a8e060', body: '#b07a4c', drip: ['#e8c060', 0.15], grip: ['#7a4a3a', '#f0d070'], leaves: ['#3f9a4c', '#77c455'] }
};

export function buildWorld(scene, kit, room, name) {
  const { mat, make, still } = kit, rnd = seeded(4711), S = STYLE[name], theme = THEMES[name];
  const soil = mat(S.soil), soilDark = mat(S.soilDark), moss = mat(S.moss), mossLight = mat(S.mossLight), bark = mat(S.grip[0]),
    vine = mat(S.grip[1], { glow: 0.3 }), wood = mat(S.body), leaf = mat(S.leaves[0]), leaf2 = mat(S.leaves[1]), drip = mat(S.drip[0], { glow: S.drip[1] }), stone = mat('#5a5f8a');

  for (const b of room.solids) {
    if (b.id.startsWith('rand')) {
      const x = b.id === 'randLinks' ? b.x + b.w - 1.1 : b.x + 1.1;
      if (name === 'grotte') {
        // Raumgrenzen als Felswände
        for (let i = 0; i < 22; i++) still(make.rock(1.1 + rnd() * 0.5, 1), i % 3 ? soil : soilDark, x + (b.id === 'randLinks' ? -0.5 : 0.5) + (rnd() - 0.5) * 0.4, -6 + i * 1.6, 0.4 + rnd() * 0.6);
        for (let i = 0; i < 7; i++) still(make.rock(0.2, 1), drip, x + (b.id === 'randLinks' ? 0.8 : -0.8), 1 + i * 3.7, 0.2);
      } else {
        still(make.cyl(40, 2.0, 2.6, 10), mat('#533048'), x, 10, 0.4);
        for (let i = 0; i < 15; i++) still(make.rock(0.7 + rnd() * 0.6), leaf, x + (rnd() - 0.5) * 2, -1 + i * 2.2 + rnd(), 1.8 + rnd());
      }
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
      // Grotte: glimmende Kristalle in der Wand
      if (name === 'grotte') for (let x = b.x + 1; x < b.x + b.w - 0.6; x += 2.6) still(make.cyl(0.5 + rnd() * 0.4, 0, 0.22, 5), mat(rnd() < 0.5 ? '#7ae8ff' : '#c08aff', { glow: 0.6 }), x + rnd(), top - 1.2 - rnd() * 3.5, -1.3, { rz: (rnd() - 0.5) * 1.6 });
    } else {
      still(make.box(b.w, b.h - 0.14, 2.2), wood, cx, cy - 0.07, 0.1);
      for (let x = b.x + 0.25; x < b.x + b.w; x += 0.6) still(make.cyl(0.3 + rnd() * 0.7, 0.1, 0.02, 5), drip, x, b.y - 0.2, -0.5 + rnd());
      if (name === 'wipfel') {
        // Schwebende Krone: Blätterbausch darunter, bei großen ein Stamm in die Tiefe
        for (let i = 0; i < b.w * 2.2; i++) still(make.rock(0.45 + rnd() * 0.5, 1), i % 2 ? leaf : leaf2, b.x + rnd() * b.w, b.y - 0.35 - rnd() * 0.75, 0.7 + rnd() * 0.9, { sy: 0.7 });
        // Rindenfurchen und Laub auch vorn, damit die Krone nicht wie ein Klotz wirkt
        for (let x = b.x + 0.5; x < b.x + b.w - 0.3; x += 0.9 + rnd() * 0.8) { still(make.box(0.09, b.h * (0.35 + rnd() * 0.4), 0.06), soilDark, x, b.y + b.h * (0.25 + rnd() * 0.3), -1.04); still(make.rock(0.3 + rnd() * 0.35, 1), rnd() < 0.5 ? leaf : leaf2, x, b.y + rnd() * 0.15, -0.95, { sy: 0.7 }); }
        if (b.w >= 8) still(make.cyl(16, 1.1, 1.9, 8), soilDark, cx, b.y - 8.2, 2.3);
      }
      if (name === 'grotte') still(make.cyl(14, 0.5, 0.9, 7), soilDark, cx, b.y - 7, 1.9);
    }
    // Deckschicht: die Oberkante liegt genau auf der Standhöhe
    const depth = b.floor ? 3.3 : b.grip ? 2.5 : b.tower ? 2.7 : 2.35, dz = b.floor ? 0.4 : b.tower ? 0.3 : 0.15;
    still(make.box(b.w, 0.28, depth), moss, cx, top - 0.14, dz);
    // Helle Vorderkante: daran erkennt man in den neuen Leveln, worauf man stehen kann
    if (name !== 'lichtung') still(make.box(b.w, 0.08, 0.08), mat(name === 'grotte' ? '#8affe0' : '#f4ff9a', { glow: 0.55 }), cx, top - 0.05, dz - depth / 2 - 0.02);
    for (let x = b.x + 0.2; x < b.x + b.w - 0.1; x += 0.42) {
      still(make.rock(0.2, 1), moss, x, top - 0.3, dz - depth / 2 + 0.06, { sy: 0.55 + rnd() * 0.6 });
      if (rnd() < 0.45) still(make.cyl(0.22 + rnd() * 0.28, 0, 0.09, 4), mossLight, x, top + 0.1, 0.7 + rnd() * 0.8, { rz: (rnd() - 0.5) * 0.6 });
    }
  }

  // Flächen, die man nur von oben betritt
  for (const l of room.ledges) {
    if (name === 'grotte') {
      // Pilzhut als Sims: flache Kappe mit hellem Rand, Stiel hinter der Spielebene
      const cap = mat('#b0508c'), rim = mat('#ffc8f0', { glow: 0.55 });
      still(make.cyl(0.34, l.w, l.w * 0.62, 18), cap, l.x + l.w / 2, l.y - 0.24, 0.15, { sz: 1.8 / l.w });
      still(make.box(l.w, 0.09, 1.3), rim, l.x + l.w / 2, l.y - 0.045, 0.1);
      for (let i = 0; i < l.w * 1.6; i++) still(make.ball(0.16, 6), rim, l.x + 0.25 + i * 0.62, l.y - 0.28, -0.72);
      still(make.cyl(12, 0.35, 0.6, 7), mat('#7a6a96'), l.x + l.w / 2, l.y - 6.3, 1.5);
    } else {
      still(make.cyl(l.w, 0.34, 0.42, 8), wood, l.x + l.w / 2, l.y - 0.2, 0.1, { rz: Math.PI / 2 });
      still(make.box(l.w, 0.1, 1.2), mossLight, l.x + l.w / 2, l.y - 0.05, 0.1);
      for (let i = 0; i < l.w * 3; i++) still(make.rock(0.22 + rnd() * 0.16, 1), i % 2 ? leaf : leaf2, l.x + rnd() * l.w, l.y - 0.42 - rnd() * 0.25, 0.35 + rnd() * 0.7, { sy: 0.6 });
    }
  }

  // Tiefe unter Abgründen: Nebelschleier
  const floors = room.solids.filter((b) => !b.id.startsWith('rand'));
  const mist = mat(theme.mist, { unlit: true, alpha: name === 'wipfel' ? 0.34 : 0.26, fog: false });
  const gaps = room.id === 'lichtung' ? [[16, 24], [38.6, 52], [68, 92]] : room.id === 'pilzgrotte' ? [[22, 30], [70, 86]] : [[room.minX, room.maxX]];
  for (const [a, b] of gaps) for (let i = 0; i < 3; i++) still(make.plane(b - a, 1.4 - i * 0.3), mist, (a + b) / 2, (room.killY - 0.2) + i * 0.55, 1.5 - i * 0.8);

  // Hängeranken zu den Ringen
  for (const r of room.rings) { still(make.cyl(18, 0.07, 0.09, 5), leaf, r.x, r.y + 9.35, 0.05); for (let i = 0; i < 9; i++) still(make.rock(0.2, 1), leaf2, r.x + (i % 2 ? 0.18 : -0.18), r.y + 1 + i * 0.9, 0.1, { sy: 0.45, rz: i % 2 ? 0.5 : -0.5 }); }

  // Pilze als Farbtupfer hinter der Spielebene
  if (name !== 'wipfel') {
    // In der Grotte klein und gedeckt: Zierde soll nicht wie ein Federpilz aussehen
    const deco = name === 'grotte';
    const caps = (deco ? ['#3a6aa8', '#6a4a9a', '#2a8a8a', '#8a4a7a'] : ['#ff5fa8', '#39d8ff', '#ffb43c', '#b277ff']).map((c) => mat(c, { glow: deco ? 0.2 : 0.55 })), stem = mat(deco ? '#7a8aa8' : '#d8cbe8');
    for (const b of floors.filter((s) => s.floor)) for (let x = b.x + 1; x < b.x + b.w - 0.6; x += 2.3 + rnd() * 1.6) {
      const h = deco ? 0.2 + rnd() * 0.45 : 0.4 + rnd() * 1.1, top = b.y + b.h, z = 1.35 + rnd() * 0.5;
      still(make.cyl(h, 0.14, 0.24, 6), stem, x, top + h / 2, z);
      still(deco ? make.cyl(0.35 + h * 0.4, 0.02, 0.3 + h * 0.5, 8) : make.ball(0.5 + h * 0.45, 8), caps[Math.floor(rnd() * 4)], x, top + h, z, deco ? {} : { sy: 0.5 });
    }
  } else {
    const petals = ['#ffd0e0', '#fff09a', '#ffffff'].map((c) => mat(c, { glow: 0.25 }));
    for (const b of floors) for (let x = b.x + 0.7; x < b.x + b.w - 0.5; x += 1.4 + rnd() * 1.8) {
      const top = b.y + b.h, z = 1 + rnd() * 0.35;
      still(make.cyl(0.4, 0.04, 0.06, 5), leaf, x, top + 0.2, z); still(make.rock(0.14, 1), petals[Math.floor(rnd() * 3)], x, top + 0.44, z, { sz: 0.6 });
    }
  }

  return buildBackdrop(scene, kit, room, name);
}
