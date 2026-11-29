// Je Level ein eigenes Aussehen: Himmel, Licht, Dunst, Baustoffe und Hintergrund. Alles aus Grundformen.
const B = window.BABYLON;
export const rgb = (hex) => B.Color3.FromHexString(hex);
// Feste Zufallsfolge: jedes Level sieht jedes Mal gleich aus
export function seeded(n) { return () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; }

export const THEMES = {
  lichtung: {
    clear: [0.05, 0.04, 0.17], fog: '#2c2263', density: 0.016,
    hemi: ['#b9c8ff', '#5a2f6e', 0.82], sun: ['#ffc59a', 0.75], exposure: 1.08,
    sky: [[0, '#0d0b2b'], [0.34, '#241a5e'], [0.52, '#4a2f86'], [0.64, '#b4558f'], [0.72, '#ff9c6e'], [0.8, '#3a2a63'], [1, '#150f30']],
    fly: '#fff7a8', echo: ['#4f4772', '#ff8ad0'], mist: '#3b6fd0'
  },
  grotte: {
    clear: [0.02, 0.07, 0.1], fog: '#12404e', density: 0.017,
    hemi: ['#c4f0ff', '#8a4aa0', 1.0], sun: ['#ffd0f0', 0.62], exposure: 1.12,
    sky: [[0, '#03101a'], [0.3, '#0a2634'], [0.55, '#145060'], [0.68, '#1c6a6c'], [0.8, '#123845'], [1, '#07131c']],
    fly: '#8affe8', echo: ['#2c4858', '#38b8a0'], mist: '#28d0c0'
  },
  wipfel: {
    clear: [0.55, 0.75, 0.95], fog: '#b4d2f0', density: 0.015,
    hemi: ['#fff6e8', '#6a80b0', 0.86], sun: ['#ffe0a8', 0.72], exposure: 1.0,
    sky: [[0, '#2a5cb0'], [0.3, '#4f8fd8'], [0.5, '#8fc4ee'], [0.62, '#ffe3c0'], [0.72, '#ffc9a8'], [0.82, '#b8cdea'], [1, '#8fb0d8']],
    fly: '#fff4b0', echo: ['#8a90b8', '#ffb45c'], mist: '#ffffff'
  }
};

// Viele gleiche Hintergrundteile als ein Netz mit Kopien (billig zu zeichnen)
export function crowd(mesh, material, items, { colors = false } = {}) {
  const mats = new Float32Array(items.length * 16), cols = colors ? new Float32Array(items.length * 4) : null;
  const m = new B.Matrix(), q = new B.Quaternion();
  items.forEach((it, i) => {
    const [rx = 0, ry = 0, rz = 0] = it.r || [];
    B.Quaternion.RotationYawPitchRollToRef(ry, rx, rz, q);
    B.Matrix.ComposeToRef(new B.Vector3(...it.s), q, new B.Vector3(...it.p), m);
    m.copyToArray(mats, i * 16);
    if (cols) { const c = rgb(it.c); cols.set([c.r, c.g, c.b, 1], i * 4); }
  });
  mesh.material = material; mesh.thinInstanceSetBuffer('matrix', mats, 16, true);
  if (cols) mesh.thinInstanceSetBuffer('color', cols, 4, true);
  mesh.alwaysSelectAsActiveMesh = true; mesh.isPickable = false; mesh.freezeWorldMatrix(); mesh.doNotSyncBoundingInfo = true;
  return { mesh, full: items.length };
}

function sky(scene, theme, room) {
  const plane = B.MeshBuilder.CreatePlane('sky', { width: 340, height: 130 }, scene);
  const mat = new B.StandardMaterial('skyMat', scene);
  const tex = new B.DynamicTexture('skyTex', { width: 4, height: 256 }, scene, false);
  const g = tex.getContext(), grad = g.createLinearGradient(0, 0, 0, 256);
  for (const [s, c] of theme.sky) grad.addColorStop(s, c);
  g.fillStyle = grad; g.fillRect(0, 0, 4, 256); tex.update();
  mat.disableLighting = true; mat.emissiveTexture = tex; mat.fogEnabled = false; mat.diffuseColor = B.Color3.Black(); mat.specularColor = B.Color3.Black();
  plane.material = mat; plane.position.set((room.minX + room.maxX) / 2, 14, 75); plane.isPickable = false; plane.freezeWorldMatrix();
  return plane;
}

// Stumme Klangblüten, Leuchtpilze oder Windspiele: je mehr Klang zurückkehrt, desto heller und lebendiger
function echoes(kit, theme, room, kind) {
  const { mat, make, place } = kit, list = [];
  const echo = mat(theme.echo[0], { glow: 0.02 }); echo.name = 'klang';
  const n = Math.round((room.maxX - room.minX) / 16);
  const rnd = seeded(31);
  for (let i = 0; i < n; i++) {
    const x = room.minX + 6 + i * ((room.maxX - room.minX - 10) / n) + rnd() * 5, s = 0.9 + rnd() * 0.8, z = (kind === 'pilze' ? 12 : kind === 'spiele' ? 9 : 5) + rnd() * 4;
    if (kind === 'blueten') {
      const y = -1 - rnd() * 2;
      place(make.cyl(7 * s, 0.16 * s, 0.35 * s, 6), mat('#2a6a6e'), x, y + 3.5 * s, z);
      const h = place(make.cyl(1.7 * s, 2.1 * s, 0.25 * s, 14), echo, x - 0.3 * s, y + 7.4 * s, z - 0.3, { rz: 0.45, rx: -0.5 }); list.push(h);
      place(make.torus(2.1 * s, 0.16 * s, 24), echo, 0, 0.85 * s, 0, { parent: h }); place(make.ball(0.5 * s, 8), echo, 0, 0.8 * s, 0, { parent: h });
    } else if (kind === 'pilze') {
      const y = -8 + rnd() * 2, hgt = 4 + rnd() * 4;
      place(make.cyl(hgt, 0.25 * s, 0.6 * s, 8), mat('#33606e'), x, y + hgt / 2, z);
      const cap = place(make.cyl(2.6 * s, 0.1, 2 * s, 14), echo, x, y + hgt + 0.9 * s, z); list.push(cap);
      place(make.torus(2 * s, 0.14 * s, 20), echo, 0, -1.3 * s, 0, { parent: cap });
    } else {
      // Windspiel an einem langen Ast: Ring mit drei Klangröhren
      const y = 8 + rnd() * 10;
      place(make.cyl(24, 0.04, 0.04, 4), mat('#8a7a92'), x, y + 13.5 * s, z + 2);
      const g = place(make.torus(1.5 * s, 0.18 * s, 20), echo, x, y + 1.5 * s, z + 2); list.push(g);
      for (let k = -1; k <= 1; k++) place(make.cyl((1.5 - Math.abs(k) * 0.4) * s, 0.2 * s, 0.2 * s, 8), echo, k * 0.45 * s, -1.1 * s, 0, { parent: g });
    }
  }
  echo.glows = true;
  return { material: echo, list };
}

export function buildBackdrop(scene, kit, room, name) {
  const { mat, make, still } = kit, theme = THEMES[name], rnd = seeded(99);
  const plane = sky(scene, theme, room), forest = [];
  const span = room.maxX - room.minX, from = room.minX;
  const solid = (hex, glow = 0) => { const m = new B.StandardMaterial('hg' + scene.materials.length, scene); m.diffuseColor = rgb(hex); m.specularColor = B.Color3.Black(); if (glow) m.emissiveColor = rgb(hex).scale(glow); return m; };

  if (name === 'lichtung') {
    still(make.ball(6, 20), mat('#fff1cf', { unlit: true, fog: false }), 62, 24, 60);
    for (let i = 0; i < 90; i++) still(make.rock(0.09 + rnd() * 0.1, 1), mat('#cfd6ff', { unlit: true, fog: false }), -30 + rnd() * 150, 16 + rnd() * 30, 70);
    const layers = [
      { z: 9.5, n: 22, h: [7, 13], trunk: '#3c2350', crown: ['#175a5c', '#1f6652', '#2c4474'], y: -7 },
      { z: 18, n: 30, h: [9, 17], trunk: '#33245c', crown: ['#2a4a80', '#3b3a86', '#215c74'], y: -9 },
      { z: 31, n: 40, h: [14, 28], trunk: '#2b2057', crown: ['#3a2c72', '#4b3480', '#2f3a78'], y: -12 }
    ];
    layers.forEach((L, li) => {
      const trunks = [], crowns = [], width = span + 40 + L.z * 2;
      for (let i = 0; i < L.n; i++) {
        const x = from - 20 - L.z + (i + rnd() * 0.8) * (width / L.n), h = L.h[0] + rnd() * (L.h[1] - L.h[0]), z = L.z + rnd() * 3.5, w = 0.7 + rnd() * 0.9;
        trunks.push({ s: [w, h, w], p: [x, L.y + h / 2, z] });
        for (let k = 0; k < 3; k++) {
          const r = (1.4 + rnd() * 1.5) * (1 + li * 0.35) * (k ? 0.72 : 1);
          crowns.push({ s: [r, r * 0.78, r], r: [rnd(), rnd() * 6, rnd()], p: [x + (k ? (k === 1 ? -1 : 1) * r * 0.85 : 0), L.y + h - (k ? r * 0.55 : 0), z + (rnd() - 0.5)], c: L.crown[Math.floor(rnd() * 3)] });
        }
      }
      forest.push(crowd(make.cyl(1, 0.35, 0.75, 6), mat(L.trunk), trunks), crowd(make.rock(1, 2), mat('#ffffff'), crowns, { colors: true }));
    });
    for (let x = -40; x < span + 50; x += 17) still(make.ball(24, 10), mat('#241a52'), x + rnd() * 6, -17, 38 + rnd() * 4, { sy: 0.7 + rnd() * 0.35 });
  } else if (name === 'grotte') {
    // Felswand in zwei Tiefen, Tropfsteine von oben, Leuchtpilzwälder
    for (const [z, n, size, cols] of [[22, 90, [3, 7], ['#173c50', '#1d4a58', '#2a3560']], [40, 80, [6, 12], ['#0e2c3c', '#14323f', '#1c2348']]]) {
      const rocks = [];
      for (let i = 0; i < n; i++) { const r = size[0] + rnd() * (size[1] - size[0]); rocks.push({ s: [r, r * (0.6 + rnd() * 0.8), r * 0.6], r: [rnd() * 3, rnd() * 6, rnd() * 3], p: [from - 30 + rnd() * (span + 60), (i % 3 === 0 ? 22 + rnd() * 12 : -12 + rnd() * 12), z + rnd() * 6], c: cols[Math.floor(rnd() * 3)] }); }
      forest.push(crowd(make.rock(1, 2), mat('#ffffff'), rocks, { colors: true }));
    }
    const spikes = [];
    for (let i = 0; i < 110; i++) { const h = 2 + rnd() * 6, z = 4 + rnd() * 16; spikes.push({ s: [0.6 + rnd(), h, 0.6 + rnd()], p: [from - 10 + rnd() * (span + 20), 24 - h / 2 + rnd() * 3 + (z < 8 ? 2 : -2), z], c: ['#2c6a74', '#3a4a86', '#245460'][Math.floor(rnd() * 3)] }); }
    forest.push(crowd(make.cyl(1, 1.2, 0.02, 6), mat('#ffffff'), spikes, { colors: true }));
    const caps = [], stems = [];
    for (let i = 0; i < 70; i++) {
      const h = 1.5 + rnd() * 6, z = 10 + rnd() * 10, x = from - 15 + rnd() * (span + 30), base = -10 + rnd() * 3, w = 0.7 + rnd() * 1.7;
      stems.push({ s: [0.25 + w * 0.12, h, 0.25 + w * 0.12], p: [x, base + h / 2, z] });
      caps.push({ s: [w * 1.5, w * 0.6, w * 1.2], r: [0, 0, (rnd() - 0.5) * 0.4], p: [x, base + h, z], c: ['#176a72', '#5a3668', '#34366e', '#1d5470'][Math.floor(rnd() * 4)] });
    }
    forest.push(crowd(make.cyl(1, 0.6, 1, 6), solid('#234a5c'), stems));
    forest.push(crowd(make.ball(1, 8), solid('#ffffff', 0.06), caps, { colors: true }));
    for (let i = 0; i < 80; i++) still(make.rock(0.08 + rnd() * 0.12, 1), mat('#a8fff0', { unlit: true, fog: false }), from - 20 + rnd() * (span + 40), -2 + rnd() * 26, 20 + rnd() * 1.5);
  } else {
    // Wipfel: Sonne, Wolken, tief unten ein Meer aus Baumkronen, ferne Riesenbäume
    still(make.ball(7, 20), mat('#fff4c8', { unlit: true, fog: false }), 30, 20, 62);
    const clouds = [];
    for (let i = 0; i < 34; i++) { const x = from - 40 + rnd() * (span + 80), y = -4 + rnd() * 34, z = 28 + rnd() * 24, w = 2.5 + rnd() * 4.5; for (let k = 0; k < 4; k++) { const r = w * (0.55 + rnd() * 0.55); clouds.push({ s: [r * 1.5, r * 0.55, r * 0.6], p: [x + (k - 1.5) * w * 0.75, y + rnd() * 0.8, z + rnd()] }); } }
    const white = new B.StandardMaterial('wolke', scene); white.disableLighting = true; white.emissiveColor = rgb('#fdf3ee'); white.diffuseColor = B.Color3.Black(); white.alpha = 1;
    forest.push(crowd(make.ball(1, 8), white, clouds));
    for (const [z, n, y, size, cols] of [[8, 90, -12.5, [1.6, 3.2], ['#2f8a58', '#4aa860', '#2a7468']], [20, 90, -14, [3, 5.5], ['#4a8a90', '#58a088', '#3c749a']]]) {
      const crowns = [];
      for (let i = 0; i < n; i++) { const r = size[0] + rnd() * (size[1] - size[0]); crowns.push({ s: [r, r * 0.8, r], r: [rnd(), rnd() * 6, rnd()], p: [from - 30 + (i / n) * (span + 60) + rnd() * 3, y + rnd() * 3, z + rnd() * 5], c: cols[Math.floor(rnd() * 3)] }); }
      forest.push(crowd(make.rock(1, 2), mat('#ffffff'), crowns, { colors: true }));
    }
    const trunks = [], tops = [];
    for (let i = 0; i < 12; i++) {
      const x = from - 10 + i * ((span + 20) / 11) + rnd() * 6, h = 18 + rnd() * 20, z = 24 + rnd() * 10;
      trunks.push({ s: [1 + rnd(), h, 1 + rnd()], p: [x, -14 + h / 2, z] });
      for (let k = 0; k < 5; k++) { const r = 2 + rnd() * 2.4; tops.push({ s: [r * 1.3, r * 0.7, r], r: [rnd(), rnd() * 6, 0], p: [x + (rnd() - 0.5) * 6, -14 + h - rnd() * 3, z + rnd() - 0.5], c: ['#5aa880', '#78bc78', '#e8a070'][Math.floor(rnd() * 3)] }); }
    }
    forest.push(crowd(make.cyl(1, 0.4, 0.8, 7), solid('#7a6878'), trunks), crowd(make.rock(1, 2), mat('#ffffff'), tops, { colors: true }));
  }
  const echo = echoes(kit, theme, room, name === 'lichtung' ? 'blueten' : name === 'grotte' ? 'pilze' : 'spiele');
  return { forest, back: [...forest.map((f) => f.mesh), plane], echo };
}
