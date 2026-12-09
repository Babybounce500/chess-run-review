// Altstadt Düsseldorf: Detailmodelle entlang der Altstadt-Tour (Lagen aus data/duesseldorf/altstadt-models.json, tools/bake-altstadt.mjs).
// Torbauten über Hausdurchgängen, Wibbel-Spieluhr und Tapas-Gasse, Likörstube unter Arkaden, Gießerjunge, Schwanenbrunnen, Hoppeditz,
// Haus des Karnevals mit Jeck-Wandbild, Pegeluhr (1902), Kasematten an der unteren Rheinpromenade, U-Bahn Heinrich-Heine-Allee mit Pavillon,
// Carsch-Haus (Otto Engler, 1915, neoklassizistisch), Mutter-Ey-Denkmal, Biergarten an der Neanderkirche, Bolkerstraße als „längste Theke der Welt“.
// Keine Laden- oder Brauereinamen: Schilder tragen nur Gattungswörter.
import { person } from './nb/figure.js';

// LoD2-Bauwerke, die hier durch Detailmodelle ersetzt werden: [x, z, Radius um den Grundriss-Mittelpunkt]
export function altReplace(A) { const out = []; if (!A) return out; for (const k of ['carsch', 'hdk', 'pegel']) for (const l of (A[k] && A[k].lod) || []) out.push([l.x, l.z, 2]); for (const c of A.clear || []) out.push(c); return out; }

// Hausdurchgang der Schneider-Wibbel-Gasse freischneiden: Grundrisse werden um einen Streifen entlang des Durchgangs gekürzt.
// Gibt eine Funktion zurück: Grundriss [[x,z],...] -> Teilstücke (Liste von Grundrissen) oder null, wenn nichts geschnitten wird.
export function altClip(A, path) {
  if (!A) return null;
  const S = [];   // nur die Schneider-Wibbel-Gasse wird freigeschnitten; alle anderen Wege laufen außen herum
  for (const p of A.passages || []) { if (p.id !== 45685265) continue; const L = p.len / 2 + 2.5; S.push([p.x - p.ux * L, p.z - p.uz * L, p.x + p.ux * L, p.z + p.uz * L, 2.4]); }
  const area = (P) => { let a = 0; for (let i = 0, n = P.length; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
  const half = (P, f) => { const out = []; for (let i = 0, n = P.length; i < n; i++) { const a = P[i], b = P[(i + 1) % n], fa = f(a), fb = f(b); if (fa >= 0) out.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return out; };
  const sub = (P, s) => { const [ax, az, bx, bz, w] = s, L = Math.hypot(bx - ax, bz - az); if (L < 0.05) return [P]; const ux = (bx - ax) / L, uz = (bz - az) / L, sd = (q) => (q[0] - ax) * -uz + (q[1] - az) * ux, tt = (q) => (q[0] - ax) * ux + (q[1] - az) * uz;
    const r = [half(P, (q) => -sd(q) - w), half(P, (q) => sd(q) - w)], mid = half(half(P, (q) => w - sd(q)), (q) => w + sd(q)); r.push(half(mid, (q) => -tt(q)), half(mid, (q) => tt(q) - L)); return r.filter((q) => q.length >= 3); };
  return (fp) => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of fp) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
    let list = [fp], hit = false;
    for (const s of S) { const m = s[4] + 0.5; if (Math.max(s[0], s[2]) + m < x0 || Math.min(s[0], s[2]) - m > x1 || Math.max(s[1], s[3]) + m < z0 || Math.min(s[1], s[3]) - m > z1) continue; list = list.flatMap((P) => sub(P, s)); hit = true; }
    if (!hit) return null;
    if (Math.abs(list.reduce((a, P) => a + area(P), 0) - area(fp)) < 0.3) return null;
    return list.filter((P) => area(P) > 1.5);
  };
}

export function createAltstadt({ THREE, scene, MATS, addSolid, A, tourPath }) {
  if (!A) return { update() {}, built: [] };
  const built = [], live = [];
  const M = (key, o, glow) => { let m = MATS.get(key); if (!m) { m = new THREE.MeshLambertMaterial(o); if (glow) m.userData.glow = glow; MATS.set(key, m); } return m; };
  const BRONZE = MATS.get('lm-bronze') || M('alt-bronze', { color: 0x5f9783, emissive: 0x3d6f60 }, 0.4);
  const GOLD = MATS.get('lm-gold') || M('alt-gold', { color: 0xd8a93c, emissive: 0x9a6d1c }, 0.9);
  const STONE = M('alt-stone', { color: 0xc9bea4, emissive: 0x6b5a40 }, 0.5), STONE2 = M('alt-stone2', { color: 0xa8a092, emissive: 0x5a4c38 }, 0.4);
  const SAND = M('alt-carsch', { color: 0xbdb5a5, emissive: 0x6d6250 }, 0.55), SANDL = M('alt-carschl', { color: 0xd6cfbf, emissive: 0x7a6e58 }, 0.6);
  const COPPER = M('alt-copper', { color: 0x6fa58f, emissive: 0x2f5a4c }, 0.3), SLATE = M('alt-slate', { color: 0x4b4f58 });
  const WHITE = M('alt-white', { color: 0xf2eee4, emissive: 0x8a8070 }, 0.6), DARK = M('alt-dark', { color: 0x23262b }), PIT = M('alt-pit', { color: 0x15171a });
  const STEEL = M('alt-steel', { color: 0x5d646c }), WOOD = M('alt-wood', { color: 0x4a2e1e }), WOODL = M('alt-woodl', { color: 0x8a5a36 });
  const WIN = M('alt-win', { color: 0x2b3440, emissive: 0xffb764 }, 1.3), SHOP = M('alt-shop', { color: 0x46525e, emissive: 0xffc98a }, 1.6);
  const LAMP = M('alt-lamp', { color: 0xfff0c8, emissive: 0xffc46a }, 2.2), FAIRY = M('alt-fairy', { color: 0xfff3d0, emissive: 0xffd27a }, 2.6);
  const BEER = M('alt-beer', { color: 0x4a2a12, emissive: 0x2a1406 }, 0.3), FOAM = M('alt-foam', { color: 0xf4ecd8 }), RED = M('alt-red', { color: 0xb3262a });
  const WATER = MATS.get('lm-water') || M('alt-water', { color: 0x3f6f78, transparent: true, opacity: 0.85 });
  const GLASS = M('alt-glass', { color: 0x9fc4d6, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
  const PLANT = M('alt-plant', { color: 0x3f6b35 }), BLUE = M('alt-ublue', { color: 0x1d4f9c, emissive: 0x1d4f9c }, 0.8);
  const geoBox = new THREE.BoxGeometry(1, 1, 1), geoCyl = new THREE.CylinderGeometry(1, 1, 1, 12), geoSph = new THREE.SphereGeometry(1, 10, 7);
  const DS = (mat) => { const k = mat.uuid + '-ds'; let m = MATS.get(k); if (!m) { m = mat.clone(); m.side = THREE.DoubleSide; if (mat.userData.glow) m.userData.glow = mat.userData.glow; MATS.set(k, m); } return m; };
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const texMat = (key, w, h, draw, glow = 0) => { let m = MATS.get(key); if (!m) { const t = tex(w, h, draw); m = new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, ...(glow ? { emissive: 0xffffff, emissiveMap: t } : {}) }); if (glow) m.userData.nk = glow; MATS.set(key, m); } return m; };
  const sign = (word, bg = '#6d1b1b', fg = '#ffe2a0', font = 'bold 78px Georgia') => texMat('alt-sign-' + word + bg, 512, 128, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(10, 10, w - 20, h - 20); x.fillStyle = fg; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(word, w / 2, h / 2 + 4, w - 50); }, 0.5);

  // Gruppe an (x, z), deren lokale z-Achse in Richtung (fx, fz) zeigt; lokale x-Achse = (fz, -fx)
  const grp = (x, z, fx, fz) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(fx, fz); return g; };
  const kit = (g) => {
    const add = (geo, mat, p, s, r) => { const m = new THREE.Mesh(geo, mat); m.position.set(p[0], p[1], p[2]); if (s) m.scale.set(s[0], s[1], s[2]); if (r) m.rotation.set(r[0], r[1], r[2]); g.add(m); return m; };
    return { add,
      box: (mat, x0, y0, z0, x1, y1, z1, r) => add(geoBox, mat, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)], r),
      cyl: (mat, x, y0, z, r, h, rt = r, seg = 12) => add(seg === 12 && rt === r ? geoCyl : new THREE.CylinderGeometry(rt, r, 1, seg), mat, [x, y0 + h / 2, z], seg === 12 && rt === r ? [r, h, r] : [1, h, 1]),
      sph: (mat, x, y, z, sx, sy = sx, sz = sx) => add(geoSph, mat, [x, y, z], [sx, sy, sz]),
      rod: (mat, a, b, r) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); const m = add(geoCyl, mat, [0, 0, 0], [r, L, r]); m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m; } };
  };
  // statische Teile je Material zusammenführen (eine Zeichenoperation pro Material statt tausender Kleinteile)
  const BATCH = new Map();
  function collect(g) {
    g.updateMatrixWorld(true);
    g.traverse((o) => { if (!o.isMesh) return; let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); if (!geo.attributes.normal) geo.computeVertexNormals();
      let b = BATCH.get(o.material); if (!b) { b = { p: [], n: [], uv: [] }; BATCH.set(o.material, b); }
      const P = geo.attributes.position.array, N = geo.attributes.normal.array, U = geo.attributes.uv && geo.attributes.uv.array; for (let i = 0; i < P.length; i++) { b.p.push(P[i]); b.n.push(N[i]); } const nv = P.length / 3; for (let i = 0; i < nv; i++) { b.uv.push(U ? U[i * 2] : 0, U ? U[i * 2 + 1] : 0); } geo.dispose(); });
  }
  function flush() { for (const [mat, b] of BATCH) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); geo.computeBoundingSphere(); const m = new THREE.Mesh(geo, mat); m.renderOrder = mat.transparent ? 3 : 0; scene.add(m); } BATCH.clear(); }
  const solidRect = (g, x0, z0, x1, z1) => { g.updateMatrixWorld(true); const v = (x, z) => { const p = new THREE.Vector3(x, 0, z).applyMatrix4(g.matrixWorld); return [p.x, p.z]; }; addSolid && addSolid([v(x0, z0), v(x1, z0), v(x1, z1), v(x0, z1)]); };
  const statue = (look, pose) => { const f = person(look); f.animate({ grounded: true }, 0, 0, 0.016); if (pose) pose(f.rig); f.group.traverse((o) => { if (o.isMesh) o.material = BRONZE; }); return f.group; };
  const archCache = new Map();
  const archShape = (w, h) => { const k = w + ':' + h; if (!archCache.has(k)) { const s = new THREE.Shape(), r = w / 2, hs = h - r; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, hs); for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI; s.lineTo(Math.cos(a) * r, hs + Math.sin(a) * r); } s.lineTo(-r, 0); archCache.set(k, new THREE.ShapeGeometry(s)); } return archCache.get(k); };
  // Bogenzwickel: Fläche zwischen Rundbogen (Kämpfer y0, Scheitel apex) und Unterkante des Torbaus (y1)
  const spandrel = (W, y0, apex, y1) => { const s = new THREE.Shape(), hw = W / 2, ri = hw - 0.18; s.moveTo(-hw, y0); s.lineTo(-ri, y0); for (let i = 1; i < 16; i++) { const a = Math.PI - i / 16 * Math.PI; s.lineTo(Math.cos(a) * ri, y0 + Math.sin(a) * (apex - y0)); } s.lineTo(ri, y0); s.lineTo(hw, y0); s.lineTo(hw, y1); s.lineTo(-hw, y1); s.lineTo(-hw, y0); return new THREE.ShapeGeometry(s); };

  /* ---------- Torbauten über den Hausdurchgängen ---------- */
  const PLASTER = [0xe8dcc4, 0xd9c7a8, 0xe3d3b0, 0xcfc0a6, 0xe6d6c9, 0xd8cdb8].map((c, i) => M('alt-plaster' + i, { color: c, emissive: 0x6a5a40 }, 0.35));
  for (const p of A.passages) {
    const g = grp(p.x, p.z, -p.uz, p.ux), K = kit(g), L2 = p.len / 2, z0 = -p.wl - 0.25, z1 = p.wr + 0.25, W = z1 - z0, zc = (z0 + z1) / 2, wall = PLASTER[Math.abs(p.id) % PLASTER.length];
    K.box(wall, -L2, 3.7, z0, L2, p.top, z1); K.box(STONE2, -L2 - 0.12, p.top - 0.35, z0, L2 + 0.12, p.top, z1);   // Baukörper und Traufgesims
    K.box(SLATE, -L2, p.top, z0, L2, p.top + 0.25, z1);
    for (const sx of [-1, 1]) {   // Bogen mit Sandsteinrahmen an beiden Enden, Fenster darüber
      K.add(spandrel(W, 2.5, 3.55, 3.7), DS(wall), [sx * L2, 0, zc], null, [0, Math.PI / 2, 0]);
      K.add(new THREE.TorusGeometry((W - 0.36) / 2, 0.16, 6, 18, Math.PI), STONE, [sx * (L2 + 0.03), 2.5, zc], [1, (3.55 - 2.5) / ((W - 0.36) / 2), 1], [0, Math.PI / 2, 0]);
      for (const zz of [z0 + 0.09, z1 - 0.09]) K.box(STONE, sx * L2 - 0.16, 0, zz - 0.09, sx * L2 + 0.16, 2.5, zz + 0.09);
      const n = Math.max(1, Math.floor((W - 0.6) / 1.7)); for (let y = 4.6; y + 1.5 < p.top - 0.5; y += 3.1) for (let i = 0; i < n; i++) { const zz = zc + (i - (n - 1) / 2) * 1.7; K.box(WIN, sx * L2 - 0.05, y, zz - 0.42, sx * L2 + 0.05, y + 1.45, zz + 0.42); K.box(WHITE, sx * L2 - 0.1, y - 0.12, zz - 0.52, sx * L2 + 0.1, y, zz + 0.52); }
    }
    K.box(LAMP, -0.18, 3.5, zc - 0.18, 0.18, 3.68, zc + 0.18);
    if (p.id === 45685265) { const s = K.add(new THREE.PlaneGeometry(2.8, 0.55), sign('Schneider-Wibbel-Gasse', '#20324a', '#f3e3b0', 'bold 50px Georgia'), [-L2 - 0.08, 4.1, zc], null, [0, -Math.PI / 2, 0]); s.renderOrder = 1; }
    collect(g);
  }
  built.push(['Torbauten', A.passages.length]);

  /* ---------- Schneider-Wibbel-Spieluhr: blaues Zifferblatt mit Goldziffern, darunter das Fenster mit dem Schneider ---------- */
  const handsW = [];
  if (A.walls.clock) { const w = A.walls.clock, g = grp(w.x + w.nx * 0.04, w.z + w.nz * 0.04, w.nx, w.nz), K = kit(g);
    const dial = texMat('alt-wibbeldial', 512, 512, (x, W) => { const c = W / 2; x.fillStyle = '#1d3d8f'; x.beginPath(); x.arc(c, c, c - 4, 0, 7); x.fill(); x.strokeStyle = '#e8b84a'; x.lineWidth = 22; x.stroke(); x.lineWidth = 4; x.beginPath(); x.arc(c, c, c * 0.62, 0, 7); x.stroke();
      x.fillStyle = '#f0c45a'; x.font = 'bold 54px Georgia'; x.textAlign = 'center'; x.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { const a = i / 12 * Math.PI * 2 - Math.PI / 2; x.save(); x.translate(c + Math.cos(a) * c * 0.78, c + Math.sin(a) * c * 0.78); x.rotate(a + Math.PI / 2); x.fillText(t, 0, 0); x.restore(); });
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; x.strokeStyle = '#f0c45a'; x.lineWidth = 5; x.beginPath(); x.moveTo(c + Math.cos(a) * c * 0.2, c + Math.sin(a) * c * 0.2); x.lineTo(c + Math.cos(a) * c * (i % 2 ? 0.42 : 0.55), c + Math.sin(a) * c * (i % 2 ? 0.42 : 0.55)); x.stroke(); } x.fillStyle = '#f0c45a'; x.beginPath(); x.arc(c, c, 34, 0, 7); x.fill(); }, 0.8);
    K.box(WOOD, -1.25, 4.35, 0, 1.25, 7.25, 0.16); K.box(GOLD, -1.35, 7.25, -0.02, 1.35, 7.42, 0.24); K.box(GOLD, -1.35, 4.25, -0.02, 1.35, 4.38, 0.24);
    for (const sx of [-1, 1]) K.box(GOLD, sx * 1.27 - 0.07, 4.35, 0.12, sx * 1.27 + 0.07, 7.25, 0.24);
    K.add(new THREE.CircleGeometry(1.08, 40), dial, [0, 5.8, 0.18]); K.add(new THREE.TorusGeometry(1.1, 0.07, 6, 36), GOLD, [0, 5.8, 0.2]);
    K.add(new THREE.ConeGeometry(0.55, 0.7, 4), GOLD, [0, 7.78, 0.1], null, [0, Math.PI / 4, 0]); K.sph(GOLD, 0, 8.2, 0.1, 0.12);
    // Fenster mit Schneider Wibbel (Figur mit Nadel), rotbrauner Rahmen
    K.box(M('alt-wibbelframe', { color: 0x7a3524 }), -0.85, 2.45, 0, 0.85, 4.15, 0.42); K.box(DARK, -0.68, 2.6, 0.3, 0.68, 4.0, 0.44); K.box(WHITE, -0.95, 2.35, 0, 0.95, 2.47, 0.55);
    g.updateMatrixWorld(true); collect(g);
    const live1 = grp(w.x + w.nx * 0.04, w.z + w.nz * 0.04, w.nx, w.nz), L = kit(live1);
    for (const [len, wd] of [[0.62, 0.07], [0.88, 0.045]]) { const h = new THREE.Group(); h.position.set(0, 5.8, 0.24); const m = new THREE.Mesh(geoBox, GOLD); m.scale.set(wd, len, 0.03); m.position.y = len / 2 - 0.08; h.add(m); live1.add(h); handsW.push(h); }
    const wib = person({ skin: '#e8bf9c', hair: '#8a8580', cut: 3, outfit: 'coat', jacket: '#3a2a5a', inner: '#f4ede4', pants: '#2b2433', shoes: '#211c2b', extras: ['glasses'], size: 0.42 });
    wib.group.position.set(0, 2.45, 0.38); live1.add(wib.group); wib.animate({ grounded: true }, 0, 0, 0.016);
    const needle = new THREE.Mesh(geoBox, STEEL); needle.scale.set(0.012, 0.18, 0.012); needle.position.set(0, -0.3, 0.05); wib.rig.arms[0].b.add(needle);
    scene.add(live1); live.push({ kind: 'wibbel', fig: wib }); built.push(['Wibbel-Spieluhr', 1]);
  }

  /* ---------- Tapas-Gasse: Markisen, Bistrotische, Laternen, Schilder ---------- */
  const STRIPE = [['#b3262a', '#f2c230'], ['#8f1d2c', '#f3e6c8'], ['#c2501f', '#f2d27a']].map(([a, b], i) => texMat('alt-stripe' + i, 128, 64, (x, w, h) => { for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? b : a; x.fillRect(k * w / 8, 0, w / 8, h); } x.fillStyle = a; x.fillRect(0, h - 10, w, 10); }));
  const WORDS = ['TAPAS', 'BODEGA', 'CERVECERÍA', 'PAELLA', 'SANGRÍA', 'VINOS', 'TABERNA'];
  A.stalls.forEach((f, i) => {
    const g = grp(f.x, f.z, f.fx, f.fz), K = kit(g), wd = 3.2;
    K.add(geoBox, STRIPE[i % 3], [0, 2.85, 0.6], [wd, 0.06, 1.3], [0.32, 0, 0]);
    K.add(new THREE.PlaneGeometry(2.4, 0.55), sign(WORDS[i % WORDS.length], i % 2 ? '#5a1414' : '#1f3a2a', '#f5d98a'), [0, 3.55, 0.06]);
    K.box(STEEL, -0.03, 2.5, 0.02, 0.03, 2.56, 0.45); K.sph(LAMP, 0, 2.38, 0.45, 0.14, 0.18, 0.14);
    if (f.d > 1.9) { K.cyl(DARK, 0, 0, 0.85, 0.05, 0.72); K.cyl(DARK, 0, 0.72, 0.85, 0.34, 0.04); for (const sx of [-0.55, 0.55]) { K.box(WOODL, sx - 0.2, 0.44, 0.65, sx + 0.2, 0.48, 1.05); K.box(WOODL, sx - 0.2, 0.48, sx > 0 ? 1.0 : 0.65, sx + 0.2, 0.9, sx > 0 ? 1.05 : 0.7); }
      K.cyl(M('alt-wine', { color: 0x6a0f22 }), -0.1, 0.76, 0.85, 0.035, 0.12); K.cyl(M('alt-candle', { color: 0xfff1c0, emissive: 0xffb050 }, 2), 0.12, 0.76, 0.85, 0.03, 0.07); }
    K.cyl(M('alt-pot', { color: 0xa0522d }), wd / 2 - 0.2, 0, 0.3, 0.28, 0.5, 0.22); K.sph(PLANT, wd / 2 - 0.2, 0.8, 0.3, 0.38, 0.45, 0.38);
    collect(g);
  });
  // Lichterkette quer über die Gasse
  for (let i = 0; i + 1 < A.stalls.length; i++) { const a = A.stalls[i], b = A.stalls[i + 1]; if (a.fx * b.fx + a.fz * b.fz > -0.5) continue; const g = new THREE.Group(), K = kit(g); for (let t = 0.05; t < 1; t += 0.09) { const sag = Math.sin(t * Math.PI) * 0.6; K.sph(FAIRY, a.x + (b.x - a.x) * t, 4.6 - sag, a.z + (b.z - a.z) * t, 0.07); } collect(g); }
  built.push(['Tapas-Gasse', A.stalls.length]);

  /* ---------- Likörstube unter Arkaden (Flinger Straße 1): Durchgang, Ausschankfenster, Stehfässer ---------- */
  if (A.walls.kab) { const w = A.walls.kab, g = grp(w.x, w.z, w.nx, w.nz), K = kit(g), D = 3.4;
    for (const sx of [-2.9, 0, 2.9]) { K.cyl(STONE, sx, 0, D - 0.2, 0.22, 3.5); K.box(STONE, sx - 0.32, 3.5, D - 0.52, sx + 0.32, 3.7, D + 0.12); }
    K.box(STONE, -3.3, 3.7, -0.05, 3.3, 4.25, D + 0.2); K.box(STONE2, -3.4, 4.25, D - 0.1, 3.4, 4.45, D + 0.3);
    K.box(WOOD, -2.7, 0, 0.0, 2.7, 3.5, 0.14);   // dunkle Holzfront
    K.box(M('alt-kabglass', { color: 0x5a3a20, emissive: 0xffa040 }, 1.8), -0.62, 1.0, 0.14, 0.62, 1.95, 0.17); K.box(WOODL, -0.8, 0.95, 0.12, 0.8, 1.03, 0.5); K.box(WOODL, -0.8, 1.95, 0.12, 0.8, 2.05, 0.22);
    for (let i = 0; i < 5; i++) K.cyl(RED, -0.5 + i * 0.25, 1.03, 0.36, 0.028, 0.08);
    K.box(SHOP, 1.3, 0.05, 0.14, 2.3, 2.6, 0.17); K.add(new THREE.PlaneGeometry(1.9, 0.42), sign('Likörstube', '#2a1a10', '#e9c47a', 'bold 64px Georgia'), [-0.0, 2.55, 0.2]);
    for (const sx of [-1.7, 1.7]) { K.cyl(WOODL, sx, 0, 2.0, 0.34, 1.0, 0.3); K.cyl(DARK, sx, 0.4, 2.0, 0.355, 0.05); K.cyl(RED, sx - 0.1, 1.0, 2.0, 0.028, 0.08); K.cyl(RED, sx + 0.1, 1.0, 1.95, 0.028, 0.08); }
    K.box(STEEL, -0.02, 3.2, 1.6, 0.02, 3.7, 1.64); K.sph(LAMP, 0, 3.1, 1.62, 0.16, 0.2, 0.16);
    collect(g); for (const sx of [-2.9, 0, 2.9]) solidRect(g, sx - 0.25, D - 0.45, sx + 0.25, D + 0.05);
    built.push(['Likörstube', 1]);
  }

  /* ---------- Gießerjunge (Willi Hoselmann, 1932), Schwanenbrunnen, Hoppeditz-Denkmal ---------- */
  { const [x, z] = A.spots.giess, g = grp(x, z, 0, -1), K = kit(g);
    K.box(STONE2, -0.65, 0, -0.65, 0.65, 0.25, 0.65); K.box(STONE, -0.5, 0.25, -0.5, 0.5, 1.35, 0.5); K.box(STONE2, -0.58, 1.35, -0.58, 0.58, 1.5, 0.58);
    const s = statue({ skin: '#000', hair: '#000', cut: 5, outfit: 'tee', size: 0.62, extras: ['apron'] }, (r) => { r.arms[0].a.rotation.x = -1.1; r.arms[0].b.rotation.x = -0.4; r.arms[1].a.rotation.x = 0.35; r.skull.rotation.x = 0.25; });
    s.position.y = 1.5; g.add(s); s.updateMatrixWorld(true);
    K.rod(BRONZE, [0.28, 2.0, 0.55], [0.32, 1.62, 0.95], 0.025); K.sph(BRONZE, 0.32, 1.6, 0.98, 0.11, 0.06, 0.11);   // Gießkelle
    collect(g); solidRect(g, -0.65, -0.65, 0.65, 0.65); built.push(['Gießerjunge', 1]); }
  if (A.swan) { const [x, z] = A.swan, g = grp(x, z, 0, -1), K = kit(g);
    K.cyl(STONE, 0, 0, 0, 1.6, 0.55, 1.6, 20); K.cyl(WATER, 0, 0.45, 0, 1.42, 0.04, 1.42, 20); K.cyl(STONE2, 0, 0.45, 0, 0.35, 0.6);
    const SW = M('alt-swan', { color: 0xf1efe8, emissive: 0x8a8070 }, 0.4); K.sph(SW, 0, 1.3, 0, 0.42, 0.3, 0.7); K.sph(SW, 0, 1.45, -0.45, 0.3, 0.22, 0.35);
    K.rod(SW, [0, 1.45, 0.45], [0, 2.05, 0.62], 0.1); K.rod(SW, [0, 2.05, 0.62], [0, 2.3, 0.45], 0.09); K.sph(SW, 0, 2.32, 0.4, 0.13, 0.12, 0.16); K.add(new THREE.ConeGeometry(0.06, 0.2, 6), M('alt-beak', { color: 0xd9781f }), [0, 2.28, 0.25], null, [-1.9, 0, 0]);
    for (const sx of [-1, 1]) K.sph(SW, sx * 0.38, 1.42, 0.05, 0.08, 0.26, 0.5);
    const JET = M('alt-jet', { color: 0xcfe6f0, transparent: true, opacity: 0.6, depthWrite: false });
    K.rod(JET, [0, 2.22, 0.15], [0, 1.6, -0.5], 0.03); K.rod(JET, [0, 1.6, -0.5], [0, 0.5, -0.95], 0.035);
    collect(g); solidRect(g, -1.6, -1.6, 1.6, 1.6); built.push(['Schwanenbrunnen', 1]); }
  { const [x, z] = A.spots.hopp, g = grp(x, z, 0, -1), K = kit(g);
    K.box(STONE2, -0.7, 0, -0.7, 0.7, 1.1, 0.7); K.box(STONE, -0.78, 1.1, -0.78, 0.78, 1.25, 0.78);
    const s = statue({ skin: '#000', hair: '#000', cut: 2, outfit: 'jacket', size: 0.95, width: 1.05 }, (r) => { r.arms[0].a.rotation.z = -2.4; r.arms[0].b.rotation.x = -0.3; r.arms[1].a.rotation.x = -0.5; r.legs[0].a.rotation.x = -0.25; r.skull.rotation.z = 0.15;
      for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.32, 8), BRONZE); c.position.set(sx * 0.1, 0.2, 0); c.rotation.z = -sx * 0.9; r.skull.add(c); const b = new THREE.Mesh(geoSph, BRONZE); b.scale.setScalar(0.035); b.position.set(sx * 0.24, 0.3, 0); r.skull.add(b); } });
    s.position.y = 1.25; g.add(s); collect(g); solidRect(g, -0.7, -0.7, 0.7, 0.7); built.push(['Hoppeditz-Denkmal', 1]); }

  /* ---------- Burgplatz: Radschlägerbrunnen (1954) und Stadterhebungsmonument (1988) ---------- */
  if (A.burg) {
    { const [x, z] = A.burg.rad, g = grp(x, z, 0, -1), K = kit(g);
      K.cyl(STONE2, 0, 0, 0, 1.7, 0.55, 1.7, 24); K.cyl(WATER, 0, 0.5, 0, 1.55, 0.05, 1.55, 24); K.cyl(STONE, 0, 0.5, 0, 0.55, 1.0, 0.45, 14); K.cyl(STONE2, 0, 1.45, 0, 0.7, 0.12, 0.7, 14);
      const s = statue({ skin: '#000', hair: '#000', cut: 5, outfit: 'tee', size: 0.95 }, (r) => { r.arms[0].a.rotation.z = -2.7; r.arms[1].a.rotation.z = 2.7; r.legs[0].a.rotation.z = -0.8; r.legs[1].a.rotation.z = 0.8; r.legs[0].a.rotation.x = 0.0; r.legs[1].a.rotation.x = 0.0; });
      s.position.set(0, 2.05, 0); s.rotation.z = 0.55; g.add(s);
      const JET = M('alt-jet', { color: 0xcfe6f0, transparent: true, opacity: 0.6, depthWrite: false });
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; K.rod(JET, [Math.cos(a) * 1.05, 0.55, Math.sin(a) * 1.05], [Math.cos(a) * 0.6, 1.3, Math.sin(a) * 0.6], 0.025); }
      collect(g); solidRect(g, -1.7, -1.7, 1.7, 1.7); built.push(['Radschlägerbrunnen', 1]); }
    { const [x, z] = A.burg.erh, g = grp(x, z, 0, -1), K = kit(g);
      K.box(STONE2, -2.2, 0, -1.3, 2.2, 0.2, 1.3); K.box(STONE, -1.9, 0.2, -1.0, 1.9, 0.5, 1.0); K.box(STONE2, -1.6, 0.5, -0.7, 1.6, 1.1, 0.7);
      K.box(BRONZE, -1.35, 1.1, -0.5, 1.35, 1.25, 0.5);
      for (const [fx, fz, rot, sz] of [[-1.0, 0.1, 0.7, 0.62], [-0.45, -0.15, 0.2, 0.66], [0.15, 0.1, -0.3, 0.6], [0.75, -0.1, -0.8, 0.64]]) {
        const f = statue({ skin: '#000', hair: '#000', cut: 2, outfit: 'jacket', size: sz }, (r) => { r.arms[0].a.rotation.z = -1.3; r.arms[1].a.rotation.x = -0.6; r.legs[0].a.rotation.x = -0.35; }); f.position.set(fx, 1.25, fz); f.rotation.y = rot; g.add(f); }
      K.cyl(BRONZE, 0, 1.25, 0.15, 0.2, 2.6, 0.14, 10); K.box(BRONZE, -0.3, 3.8, 0.0, 0.3, 4.2, 0.3);
      K.add(new THREE.PlaneGeometry(1.5, 0.4), sign('1288', '#2b2b2b', '#d8a93c', 'bold 86px Georgia'), [0, 0.8, 0.71]);
      collect(g); solidRect(g, -2.2, -1.3, 2.2, 1.3); built.push(['Stadterhebungsmonument', 1]); }
  }

  /* ---------- Haus des Karnevals (Zollstraße 9, Barock) mit Jeck-Wandbild an der Seite ---------- */
  { const H = A.hdk, g = grp(H.x, H.z, -H.uz, H.ux), K = kit(g), a = H.a / 2, b = H.b / 2, E = 12.2, top = Math.max(15.5, (H.lod[0] && H.lod[0].h) || 17);
    const OCHRE = M('alt-ochre', { color: 0xe6cf8c, emissive: 0x7a6a3a }, 0.5);
    K.box(STONE2, -a - 0.1, 0, -b - 0.1, a + 0.1, 0.7, b + 0.1); K.box(OCHRE, -a, 0.7, -b, a, E, b); K.box(WHITE, -a - 0.25, E, -b - 0.25, a + 0.25, E + 0.45, b + 0.25); K.box(WHITE, -a - 0.08, 4.3, -b - 0.08, a + 0.08, 4.55, b + 0.08);
    { // Mansarddach
      const v = [[-a - 0.2, E + 0.45, -b - 0.2], [a + 0.2, E + 0.45, -b - 0.2], [a + 0.2, E + 0.45, b + 0.2], [-a - 0.2, E + 0.45, b + 0.2], [-a + 1.6, top - 1.2, -b + 1.6], [a - 1.6, top - 1.2, -b + 1.6], [a - 1.6, top - 1.2, b - 1.6], [-a + 1.6, top - 1.2, b - 1.6]];
      const F = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]], P = []; for (const [p, q, r, s] of F) for (const k of [p, r, q, p, s, r]) P.push(...v[k]); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.computeVertexNormals(); K.add(geo, DS(SLATE), [0, 0, 0]);
      K.add(new THREE.ConeGeometry(Math.min(a, b) * 0.8, 1.6, 4), SLATE, [0, top - 0.4, 0], [1.2, 1, 1], [0, Math.PI / 4, 0]); }
    // Welche Seite zeigt zur Zollstraße (Norden, -z) und welche nach Osten (+x, Wandbild)?
    const faces = [[1, 0, a, b], [-1, 0, a, b], [0, 1, b, a], [0, -1, b, a]].map(([u, v, d, w]) => ({ u, v, d, w, nx: -H.uz * v + H.ux * u, nz: H.ux * v + H.uz * u }));
    const front = faces.reduce((p, q) => (q.nz < p.nz ? q : p)), mural = faces.filter((f) => f !== front).reduce((p, q) => (q.nx > p.nx ? q : p));
    for (const f of faces) {
      const n = Math.max(2, Math.floor(f.w * 2 / 2.3)), at = (s, y, out) => (f.u ? [f.u * (f.d + out), y, s] : [s, y, f.v * (f.d + out)]), ry = f.u ? (f.u > 0 ? Math.PI / 2 : -Math.PI / 2) : (f.v > 0 ? 0 : Math.PI);
      if (f === mural) { const img = texMat('alt-jeck', 1024, 1024, drawJeck, 0.35); K.add(new THREE.PlaneGeometry(f.w * 2 - 1.2, E - 1.6), img, at(0, (E + 0.7) / 2 + 0.2, 0.05), null, [0, ry, 0]); continue; }
      for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * (f.w * 2 / n); for (const y of [1.6, 5.4, 8.6]) { const door = f === front && y < 2 && i === Math.floor(n / 2);
        K.add(door ? archShape(1.6, 3.0) : archShape(1.0, y < 2 ? 2.2 : 1.9), door ? WOOD : WIN, at(s, door ? 0.7 : y, 0.04), null, [0, ry, 0]);
        if (!door) K.add(geoBox, WHITE, at(s, y - 0.06, 0.06), f.u ? [0.12, 0.12, 1.3] : [1.3, 0.12, 0.12]); } }
      if (f === front) { K.add(new THREE.PlaneGeometry(4.6, 0.7), sign('HAUS DES KARNEVALS', '#b51f2e', '#fff3d6', 'bold 54px Georgia'), at(0, 4.0, 0.1), null, [0, ry, 0]); }
    }
    collect(g); solidRect(g, -a, -b, a, b); built.push(['Haus des Karnevals', 1]);
  }
  function drawJeck(x, w, h) {
    x.fillStyle = '#e7ddc7'; x.fillRect(0, 0, w, h);
    const splash = (cx, cy, r, c) => { x.fillStyle = c; x.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, rr = r * (0.75 + 0.35 * Math.abs(Math.sin(i * 2.7))); x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.fill(); };
    splash(180, 220, 200, '#2f7dd1'); splash(840, 260, 210, '#f2c230'); splash(220, 820, 190, '#3aa657'); splash(820, 800, 220, '#e0457b'); splash(520, 520, 330, '#f6f1e6');
    // Narrenkappe rot-weiß mit Schellen
    x.fillStyle = '#c8102e'; x.beginPath(); x.moveTo(330, 360); x.quadraticCurveTo(250, 140, 140, 170); x.quadraticCurveTo(300, 230, 420, 330); x.fill();
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(400, 330); x.quadraticCurveTo(520, 90, 520, 90); x.quadraticCurveTo(560, 200, 620, 330); x.fill();
    x.fillStyle = '#c8102e'; x.beginPath(); x.moveTo(600, 330); x.quadraticCurveTo(760, 140, 880, 180); x.quadraticCurveTo(740, 240, 690, 360); x.fill();
    x.fillStyle = '#f2c230'; for (const [cx, cy] of [[140, 170], [520, 90], [880, 180]]) { x.beginPath(); x.arc(cx, cy, 30, 0, 7); x.fill(); }
    x.fillStyle = '#c8102e'; x.fillRect(320, 330, 390, 50); x.fillStyle = '#fff'; for (let i = 0; i < 6; i++) x.fillRect(330 + i * 65, 335, 30, 40);
    // Gesicht
    x.fillStyle = '#f4d2b0'; x.beginPath(); x.ellipse(515, 560, 190, 210, 0, 0, 7); x.fill(); x.lineWidth = 12; x.strokeStyle = '#1b1b1b'; x.stroke();
    x.fillStyle = '#fff'; for (const sx of [-1, 1]) { x.beginPath(); x.ellipse(515 + sx * 75, 510, 48, 58, 0, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#1b1b1b'; x.beginPath(); x.arc(515 + sx * 70, 520, 20, 0, 7); x.fill(); x.fillStyle = '#fff'; }
    x.fillStyle = '#d9262e'; x.beginPath(); x.arc(515, 590, 34, 0, 7); x.fill();
    x.lineWidth = 16; x.strokeStyle = '#1b1b1b'; x.beginPath(); x.arc(515, 620, 115, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke();
    x.fillStyle = 'rgba(230,70,90,.55)'; for (const sx of [-1, 1]) { x.beginPath(); x.arc(515 + sx * 120, 620, 34, 0, 7); x.fill(); }
    // Schriftzug im Graffiti-Stil
    x.save(); x.translate(512, 890); x.rotate(-0.06); x.font = 'bold 150px Impact, Arial Black, sans-serif'; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = 26; x.strokeStyle = '#1b1b1b'; x.strokeText('HELAU!', 0, 0); x.fillStyle = '#f2c230'; x.fillText('HELAU!', 0, 0); x.lineWidth = 6; x.strokeStyle = '#c8102e'; x.strokeText('HELAU!', 0, 0); x.restore();
    x.font = 'bold 60px Impact, Arial Black, sans-serif'; x.fillStyle = '#1b1b1b'; x.save(); x.translate(860, 980); x.rotate(-0.1); x.fillText('11.11.', 0, 0); x.restore();
    for (let i = 0; i < 60; i++) { x.fillStyle = ['#c8102e', '#2f7dd1', '#f2c230', '#3aa657'][i % 4]; x.beginPath(); x.arc((i * 397) % w, (i * 911) % h, 4 + (i % 5) * 2, 0, 7); x.fill(); }
  }

  /* ---------- Pegeluhr (1902, Jugendstil): Säule mit Uhrkopf, zwei Seiten Uhrzeit, zwei Seiten Rheinpegel ---------- */
  const handsP = [];
  { const P = A.pegel, g = grp(P.x, P.z, -1, 0), K = kit(g), H = (P.lod[0] && P.lod[0].h) || 12.8;
    K.box(STONE2, -1.45, 0, -1.45, 1.45, 0.35, 1.45); K.box(STONE, -1.15, 0.35, -1.15, 1.15, 2.4, 1.15); K.box(STONE2, -1.3, 2.4, -1.3, 1.3, 2.7, 1.3);
    K.cyl(STONE, 0, 2.7, 0, 0.62, H - 6.2, 0.52, 16); for (const y of [3.2, 5.6, 7.6]) K.cyl(BRONZE, 0, y, 0, 0.66, 0.22, 0.66, 16);
    K.cyl(STONE, 0, H - 3.5, 0, 0.55, 0.6, 1.05, 16); const y0 = H - 2.9, y1 = H - 0.95;
    K.box(STONE, -1.0, y0, -1.0, 1.0, y1, 1.0); K.box(BRONZE, -1.1, y1, -1.1, 1.1, y1 + 0.18, 1.1);
    K.add(new THREE.ConeGeometry(1.25, H - y1 - 0.5, 4), COPPER, [0, y1 + 0.18 + (H - y1 - 0.5) / 2, 0], null, [0, Math.PI / 4, 0]); K.sph(GOLD, 0, H - 0.25, 0, 0.16); K.box(GOLD, -0.03, H - 0.25, -0.03, 0.03, H + 0.05, 0.03);
    const tdial = texMat('alt-dial-time', 256, 256, (x, W) => { const c = W / 2; x.fillStyle = '#f5f0e2'; x.beginPath(); x.arc(c, c, c - 3, 0, 7); x.fill(); x.lineWidth = 8; x.strokeStyle = '#1c2430'; x.stroke(); x.fillStyle = '#1c2430'; x.font = 'bold 30px Georgia'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2 - Math.PI / 2; x.fillText(String(i), c + Math.cos(a) * c * 0.76, c + Math.sin(a) * c * 0.76); } }, 0.9);
    const pdial = texMat('alt-dial-pegel', 256, 256, (x, W) => { const c = W / 2; x.fillStyle = '#eef3f6'; x.beginPath(); x.arc(c, c, c - 3, 0, 7); x.fill(); x.lineWidth = 8; x.strokeStyle = '#1d4f9c'; x.stroke(); x.fillStyle = '#1d4f9c'; x.font = 'bold 24px Georgia'; x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5; x.fillText(String(i), c + Math.cos(a) * c * 0.74, c + Math.sin(a) * c * 0.74); x.fillRect(c + Math.cos(a) * c * 0.88 - 2, c + Math.sin(a) * c * 0.88 - 2, 5, 5); } x.font = 'bold 26px Georgia'; x.fillText('PEGEL', c, c + 52); x.font = '20px Georgia'; x.fillText('Meter', c, c + 80); }, 0.9);
    const live2 = grp(P.x, P.z, -1, 0);
    for (const [rx, rz, ry, kind] of [[0, 1, 0, 't'], [0, -1, Math.PI, 't'], [1, 0, Math.PI / 2, 'p'], [-1, 0, -Math.PI / 2, 'p']]) {
      const c = [rx * 1.02, (y0 + y1) / 2, rz * 1.02]; K.add(new THREE.CircleGeometry(0.78, 32), kind === 't' ? tdial : pdial, c, null, [0, ry, 0]); K.add(new THREE.TorusGeometry(0.8, 0.06, 6, 32), BRONZE, c, null, [0, ry, 0]);
      const hands = kind === 't' ? [[0.42, 0.06, 'h'], [0.62, 0.04, 'm']] : [[0.6, 0.05, 'p']];
      for (const [len, wd, k] of hands) { const h = new THREE.Group(); h.position.set(rx * 1.07, c[1], rz * 1.07); h.rotation.y = ry; const piv = new THREE.Group(); h.add(piv); const m = new THREE.Mesh(geoBox, M('alt-hand', { color: 0x1c2430 })); m.scale.set(wd, len, 0.02); m.position.y = len / 2 - 0.06; piv.add(m); live2.add(h); handsP.push({ piv, k }); }
    }
    collect(g); scene.add(live2); solidRect(g, -1.45, -1.45, 1.45, 1.45); built.push(['Pegeluhr', 1]);
  }

  /* ---------- Kasematten: Gewölbebögen in der Ufermauer unter der oberen Promenade, Terrassen an der unteren ---------- */
  { const K0 = A.kas, line = K0.line; let s = 0; const UMB = [M('alt-umb0', { color: 0xf3efe6 }), M('alt-umb1', { color: 0x2f4a6a }), M('alt-umb2', { color: 0x8a1d2c })];
    const KWORDS = ['KASEMATTEN', 'BAR', 'KÜCHE', 'TERRASSE', 'ALTBIER'];
    let bay = 0;
    for (let k = 0; k < line.length - 1; k++) {
      const a = line[k], b = line[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux;
      const x0 = Math.max(0, K0.from - s), x1 = Math.min(L, K0.to - s); s += L; if (x1 <= x0) continue;
      const g = grp(a[0], a[1], nx, nz), Kk = kit(g), F = -K0.front, B = -K0.back, Hh = 2.5;   // niedrig: liegt am Ufer unterhalb der Promenade (Boden ist flach), der Blick zum Rhein bleibt frei
      Kk.box(STONE, x0, 0, F, x1, Hh, B); Kk.box(STONE2, x0, Hh - 0.35, F - 0.15, x1, Hh, B); Kk.box(STONE2, x0, 0, F - 0.1, x1, 0.4, F);
      for (let x = x0 + 0.6; x < x1 - 0.5; x += 1.25) Kk.box(STONE2, x - 0.08, Hh, F + 0.1, x + 0.08, Hh + 0.35, F + 0.26);   // niedrige Brüstung
      Kk.box(STONE2, x0, Hh + 0.35, F + 0.05, x1, Hh + 0.45, F + 0.32); Kk.box(M('alt-pave', { color: 0x9a948a }), x0, Hh - 0.02, F, x1, Hh + 0.02, B);
      const nb = Math.floor((x1 - x0) / 4.6);
      for (let i = 0; i < nb; i++) { const xc = x0 + (i + 0.5) * (x1 - x0) / nb; bay++;
        Kk.box(STONE2, xc - 2.3, 0, F - 0.22, xc - 1.6, Hh - 0.3, F); Kk.box(STONE2, xc + 1.6, 0, F - 0.22, xc + 2.3, Hh - 0.3, F);
        Kk.add(archShape(3.0, 2.2), SHOP, [xc, 0, F - 0.02], null, [0, Math.PI, 0]); Kk.add(new THREE.TorusGeometry(1.5, 0.12, 6, 16, Math.PI), STONE2, [xc, 0.7, F - 0.06], null, [0, Math.PI, 0]);
        Kk.box(WOOD, xc - 0.45, 0, F - 0.06, xc + 0.45, 1.75, F - 0.03); Kk.sph(LAMP, xc - 1.95, 2.0, F - 0.35, 0.13, 0.17, 0.13);
        if (bay % 3 === 1) Kk.add(new THREE.PlaneGeometry(1.8, 0.34), sign(KWORDS[(bay / 3 | 0) % KWORDS.length], '#1f2b3a', '#f1d58a', 'bold 64px Georgia'), [xc, 2.3, F - 0.08], null, [0, Math.PI, 0]);
        // Terrasse auf der unteren Promenade: Tisch, Stühle, Sonnenschirm
        if (bay % 2) { const tz = F - 3.4, um = UMB[bay % 3]; Kk.cyl(DARK, xc, 0, tz, 0.05, 0.74); Kk.cyl(WOODL, xc, 0.74, tz, 0.45, 0.05); for (const [dx, dz] of [[0.75, 0], [-0.75, 0], [0, 0.75], [0, -0.75]]) Kk.box(DARK, xc + dx - 0.2, 0.45, tz + dz - 0.2, xc + dx + 0.2, 0.5, tz + dz + 0.2);
          Kk.cyl(STEEL, xc, 0.74, tz, 0.03, 1.7); Kk.add(new THREE.ConeGeometry(1.5, 0.55, 8, 1, true), DS(um), [xc, 2.6, tz]); }
      }
      for (let x = x0 + 0.3; x < x1; x += 0.8) Kk.sph(FAIRY, x, 2.45 - Math.abs(Math.sin(x * 0.68)) * 0.3, F - 0.5, 0.05);   // Lichterkette vor den Bögen
      // Platanen und Laternen auf der oberen Promenade (landseitig)
      for (let x = x0 + 6; x < x1; x += 14) { Kk.cyl(M('alt-trunk', { color: 0x8a7c66 }), x, 0, 4.4, 0.2, 3.0); Kk.sph(M('alt-crown', { color: 0x4f7a3c }), x, 4.6, 4.4, 2.0, 1.6, 2.0); }
      for (let x = x0 + 8.5; x < x1; x += 18) { Kk.cyl(STEEL, x, 0, 1.2, 0.07, 4.6); Kk.cyl(LAMP, x, 4.6, 1.2, 0.32, 0.12); }
      collect(g); solidRect(g, x0, F, x1, B);
    }
    built.push(['Kasematten', bay]);
  }

  /* ---------- U-Bahn Heinrich-Heine-Allee: Treppenabgänge mit Glasbrüstung und U-Schild, Glaspavillon vor dem Carsch-Haus ---------- */
  const uTex = texMat('alt-u', 128, 128, (x, w, h) => { x.fillStyle = '#1d4f9c'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(6, 6, w - 12, h - 12); x.fillStyle = '#fff'; x.font = 'bold 96px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('U', w / 2, h / 2 + 6); }, 0.8);
  const stairs = texMat('alt-stairs', 64, 256, (x, w, h) => { for (let i = 0; i < 24; i++) { const k = 1 - i / 24; x.fillStyle = `rgb(${120 * k + 20},${120 * k + 22},${124 * k + 26})`; x.fillRect(0, i * h / 24, w, h / 24 - 2); x.fillStyle = `rgb(${200 * k + 20},${200 * k + 20},${190 * k + 20})`; x.fillRect(0, i * h / 24 + h / 24 - 3, w, 2); } });
  const uSign = (K, x, y, z) => { K.cyl(DARK, x, 0, z, 0.06, y); K.box(BLUE, x - 0.33, y, z - 0.33, x + 0.33, y + 0.66, z + 0.33); for (const r of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) K.add(new THREE.PlaneGeometry(0.62, 0.62), uTex, [x + Math.sin(r) * 0.335, y + 0.33, z + Math.cos(r) * 0.335], null, [0, r, 0]); };
  for (const e of A.ubahn) {
    const g = grp(e.x, e.z, e.ux, e.uz), K = kit(g);
    K.add(new THREE.PlaneGeometry(2.8, 6.8), stairs, [0, 0.05, 0], null, [-Math.PI / 2, 0, 0]);
    for (const sx of [-1, 1]) { K.box(STONE2, sx * 1.55 - 0.15, 0, -3.55, sx * 1.55 + 0.15, 0.55, 3.4); K.add(geoBox, GLASS, [sx * 1.55, 1.05, -0.1], [0.04, 1.0, 6.9]); K.box(STEEL, sx * 1.55 - 0.05, 1.5, -3.55, sx * 1.55 + 0.05, 1.58, 3.4); }
    K.box(STONE2, -1.7, 0, -3.7, 1.7, 0.55, -3.4); K.add(geoBox, GLASS, [0, 1.05, -3.55], [3.1, 1.0, 0.04]); K.box(STEEL, -1.7, 1.5, -3.6, 1.7, 1.58, -3.5);
    uSign(K, 1.95, 2.6, 3.2); collect(g); solidRect(g, -1.7, -3.7, 1.7, 3.4);
  }
  { const [x, z] = [A.pavilion.x, A.pavilion.z], g = grp(x, z, 0, 1), K = kit(g), R = 3.4, H = 3.3;
    K.add(new THREE.CircleGeometry(R - 0.3, 16), stairs, [0, 0.05, 0], null, [-Math.PI / 2, 0, 0]);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, b = (i + 1) / 8 * Math.PI * 2; K.cyl(STEEL, Math.cos(a) * R, 0, Math.sin(a) * R, 0.07, H);
      if (i !== 2) { const mx = (Math.cos(a) + Math.cos(b)) / 2 * R * 0.99, mz = (Math.sin(a) + Math.sin(b)) / 2 * R * 0.99, wdt = 2 * R * Math.sin(Math.PI / 8); K.add(geoBox, GLASS, [mx, H / 2, mz], [wdt, H, 0.03], [0, -(a + b) / 2 + Math.PI / 2, 0]); } }
    K.cyl(STEEL, 0, H, 0, R + 0.25, 0.22, R + 0.25, 8); K.add(new THREE.CylinderGeometry(0.7, R + 0.5, 1.0, 8), COPPER, [0, H + 0.72, 0]); K.sph(COPPER, 0, H + 1.25, 0, 0.3);
    uSign(K, R + 0.9, 2.8, 0.6); collect(g); built.push(['U-Bahn Heinrich-Heine-Allee', A.ubahn.length + 1]);
    { const pts = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; pts.push([x + Math.cos(a) * (R + 0.2), z + Math.sin(a) * (R + 0.2)]); } addSolid && addSolid(pts); } }

  /* ---------- Carsch-Haus (Otto Engler, 1913–1915): Sandstein, Kolossalpilaster, Säulenportikus zum Heinrich-Heine-Platz, Kupfer-Mansarde ---------- */
  { const C = A.carsch, g = grp(C.x, C.z, -C.uz, C.ux), K = kit(g), a = C.a / 2, b = C.b / 2, Htop = (C.lod[0] && C.lod[0].h) || 30.8, E1 = 19.6, E2 = 23.6;
    K.box(STONE2, -a - 0.2, 0, -b - 0.2, a + 0.2, 0.7, b + 0.2); K.box(SAND, -a, 0.7, -b, a, E2, b);
    K.box(SANDL, -a - 0.25, 5.4, -b - 0.25, a + 0.25, 6.0, b + 0.25);                                  // Gurtgesims über den Läden
    K.box(SANDL, -a - 0.55, E1, -b - 0.55, a + 0.55, E1 + 1.4, b + 0.55); K.box(SAND, -a - 0.75, E1 + 1.4, -b - 0.75, a + 0.75, E1 + 1.7, b + 0.75);   // Hauptgesims
    K.box(SANDL, -a - 0.2, E2, -b - 0.2, a + 0.2, E2 + 0.45, b + 0.2);
    // Mansarde aus Kupfer mit Gauben
    { const t = 2.4, v = [[-a, E2 + 0.45, -b], [a, E2 + 0.45, -b], [a, E2 + 0.45, b], [-a, E2 + 0.45, b], [-a + t, Htop, -b + t], [a - t, Htop, -b + t], [a - t, Htop, b - t], [-a + t, Htop, b - t]];
      const F = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]], P = []; for (const [p, q, r, s] of F) for (const k of [p, r, q, p, s, r]) P.push(...v[k]); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.computeVertexNormals(); K.add(geo, DS(COPPER), [0, 0, 0]);
      for (let x = -a + 3; x <= a - 3; x += 4.1) for (const sz of [-1, 1]) { const zz = sz * (b - 1.0); K.box(SANDL, x - 0.75, E2 + 1.2, zz - 0.5, x + 0.75, E2 + 3.3, zz + 0.5); K.box(WIN, x - 0.5, E2 + 1.4, zz + sz * 0.48, x + 0.5, E2 + 3.0, zz + sz * 0.52); K.add(new THREE.ConeGeometry(1.0, 0.7, 4), COPPER, [x, E2 + 3.6, zz], [1, 1, 0.75], [0, Math.PI / 4, 0]); }
      for (let z = -b + 3; z <= b - 3; z += 4.1) for (const sx of [-1, 1]) { const xx = sx * (a - 1.0); K.box(SANDL, xx - 0.5, E2 + 1.2, z - 0.75, xx + 0.5, E2 + 3.3, z + 0.75); K.box(WIN, xx + sx * 0.48, E2 + 1.4, z - 0.5, xx + sx * 0.52, E2 + 3.0, z + 0.5); } }
    // Fassaden: Läden im Erdgeschoss, Kolossalpilaster über drei Geschosse, Fensterreihen, Attikafenster
    const face = (along, half, depth, sideSign, onX) => { const n = Math.round(half * 2 / 4.1), st = half * 2 / n;
      for (let i = 0; i <= n; i++) { const s = -half + i * st, P = (u0, y0, d0, u1, y1, d1) => (onX ? K.box(SANDL, sideSign * d0, y0, u0, sideSign * d1, y1, u1) : K.box(SANDL, u0, y0, sideSign * d0, u1, y1, sideSign * d1));
        P(s - 0.42, 6.0, depth - 0.02, s + 0.42, E1, depth + 0.32); P(s - 0.55, E1 - 0.9, depth - 0.02, s + 0.55, E1, depth + 0.42); P(s - 0.5, 0.7, depth - 0.02, s + 0.5, 5.4, depth + 0.2); }
      for (let i = 0; i < n; i++) { const s = -half + (i + 0.5) * st, B = (mat, u0, y0, d0, u1, y1, d1) => (onX ? K.box(mat, sideSign * d0, y0, u0, sideSign * d1, y1, u1) : K.box(mat, u0, y0, sideSign * d0, u1, y1, sideSign * d1));
        B(SHOP, s - st / 2 + 0.55, 0.9, depth - 0.02, s + st / 2 - 0.55, 4.9, depth + 0.04);
        for (const y of [7.0, 10.8, 14.6]) { B(WIN, s - 0.8, y, depth - 0.02, s + 0.8, y + 2.3, depth + 0.05); B(SANDL, s - 0.95, y - 0.2, depth - 0.02, s + 0.95, y, depth + 0.16); }
        B(SANDL, s - 1.0, 17.9, depth - 0.02, s + 1.0, 18.6, depth + 0.12); B(WIN, s - 0.6, E1 + 2.0, depth - 0.02, s + 0.6, E2 - 0.5, depth + 0.05); } };
    face('x', a, b, 1, false); face('x', a, b, -1, false); face('z', b, a, 1, true); face('z', b, a, -1, true);
    // Portikus mit vier Säulen und Giebel zur Platzseite (die Schmalseite, die nach Norden zeigt)
    const north = C.uz < 0 ? 1 : -1;   // +u zeigt nach Norden, wenn uz < 0
    const PX = north * (a + 1.6);
    for (const zz of [-4.8, -1.6, 1.6, 4.8]) { K.cyl(SANDL, PX, 6.0, zz, 0.62, E1 - 6.0 - 0.6, 0.55, 16); K.box(SANDL, PX - 0.75, E1 - 0.6, zz - 0.75, PX + 0.75, E1, zz + 0.75); K.box(STONE2, PX - 0.8, 5.4, zz - 0.8, PX + 0.8, 6.0, zz + 0.8); }
    K.box(SANDL, Math.min(PX, north * a) - 0.9, E1, -6.2, Math.max(PX, north * a) + 0.9, E1 + 1.7, 6.2);
    { const sh = new THREE.Shape([new THREE.Vector2(-6.4, 0), new THREE.Vector2(6.4, 0), new THREE.Vector2(0, 3.0)]); K.add(new THREE.ExtrudeGeometry(sh, { depth: 1.6, bevelEnabled: false }), SANDL, [PX - north * 0.8, E1 + 1.7, 0], null, [0, Math.PI / 2, 0]); }
    collect(g); solidRect(g, -a, -b, a, b); built.push(['Carsch-Haus', 1]);
  }

  /* ---------- Mutter-Ey-Denkmal (Bert Gerresheim, 2016) ---------- */
  { const [x, z] = A.spots.mey, w = A.walls.mey, f = w ? [w.nx, w.nz] : [0, 1], g = grp(x, z, f[0], f[1]), K = kit(g);
    K.cyl(STONE2, 0, 0, 0, 0.95, 0.35, 0.95, 16);
    const s = statue({ skin: '#000', hair: '#000', cut: 6, outfit: 'coat', size: 1.0, width: 1.35, skirt: true }, (r) => { r.arms[0].a.rotation.x = -0.9; r.arms[1].a.rotation.x = -0.9; r.arms[0].b.rotation.x = -0.6; r.arms[1].b.rotation.x = -0.6; });
    s.position.y = 0.35; g.add(s); K.box(BRONZE, -0.42, 1.25, 0.42, 0.42, 1.85, 0.48); K.box(M('alt-canvas', { color: 0x9a8a66 }), -0.34, 1.32, 0.485, 0.34, 1.78, 0.49);
    collect(g); solidRect(g, -0.9, -0.9, 0.9, 0.9); built.push(['Mutter-Ey-Denkmal', 1]); }

  /* ---------- Biergarten an der Neanderkirche ---------- */
  { const near = (x, z, d) => tourPath && tourPath.some((p, i) => { const q = tourPath[i + 1]; if (!q) return false; const dx = q[0] - p[0], dz = q[1] - p[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / L2)); return Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t) < d; });
    const pick = []; for (const [x, z] of A.garden) { if (near(x, z, 2.6)) continue; if (pick.every((q) => Math.hypot(q[0] - x, q[1] - z) > 3.6)) pick.push([x, z]); if (pick.length >= 6) break; }
    const g = new THREE.Group(), K = kit(g), GREEN = M('alt-umbg', { color: 0x2f6b3a });
    for (const [x, z] of pick) { K.box(WOODL, x - 1.1, 0.72, z - 0.3, x + 1.1, 0.77, z + 0.3); for (const sx of [-0.9, 0.9]) K.box(DARK, x + sx - 0.04, 0, z - 0.25, x + sx + 0.04, 0.72, z + 0.25); for (const sz of [-0.65, 0.65]) K.box(WOODL, x - 1.1, 0.44, z + sz - 0.14, x + 1.1, 0.48, z + sz + 0.14);
      for (let i = 0; i < 4; i++) { K.cyl(BEER, x - 0.6 + i * 0.4, 0.77, z + (i % 2 ? 0.1 : -0.1), 0.04, 0.14); K.cyl(FOAM, x - 0.6 + i * 0.4, 0.91, z + (i % 2 ? 0.1 : -0.1), 0.042, 0.02); }
      K.cyl(STEEL, x, 0.77, z, 0.035, 1.6); K.add(new THREE.ConeGeometry(1.7, 0.5, 8, 1, true), DS(GREEN), [x, 2.55, z]); K.sph(FAIRY, x, 2.3, z, 0.08); }
    for (let i = 0; i + 1 < pick.length; i++) { const [ax, az] = pick[i], [bx, bz] = pick[i + 1]; for (let t = 0; t <= 1; t += 0.12) K.sph(FAIRY, ax + (bx - ax) * t, 2.9 - Math.sin(t * Math.PI) * 0.4, az + (bz - az) * t, 0.06); }
    if (pick.length) { const [x, z] = pick[0]; K.box(WOOD, x - 1.3, 0, z - 2.4, x + 1.3, 1.1, z - 1.6); K.box(WOODL, x - 1.4, 1.1, z - 2.5, x + 1.4, 1.18, z - 1.5); K.cyl(GOLD, x - 0.6, 1.18, z - 2.0, 0.05, 0.4); K.cyl(GOLD, x + 0.6, 1.18, z - 2.0, 0.05, 0.4);
      for (const sx of [-1.8, 1.8]) { K.cyl(WOODL, x + sx, 0, z - 2.0, 0.38, 0.95, 0.33); }
      K.box(WOOD, x - 0.06, 0, z - 2.6, x + 0.06, 3.2, z - 2.5); K.add(new THREE.PlaneGeometry(2.2, 0.55), sign('BRAUHAUS', '#203a26', '#f0d37f', 'bold 80px Georgia'), [x, 3.3, z - 2.55]); }
    collect(g); built.push(['Biergarten', pick.length]); }

  /* ---------- Bolkerstraße: „längste Theke der Welt“ – Markisen, Kneipenschilder, Stehfässer, Lichterketten, Banner ---------- */
  { const PUB = ['Altbier', 'Kneipe', 'Brauhaus', 'Bar', 'Theke', 'Weinstube', 'Pils', 'Cocktails', 'Imbiss'], COL = ['#1e3d2b', '#5a1616', '#2a2340', '#3a2a14'];
    const AWN = COL.map((c, i) => M('alt-awn' + i, { color: new THREE.Color(c).getHex() }));
    A.theke.forEach((f, i) => { const g = grp(f.x, f.z, f.fx, f.fz), K = kit(g);
      K.add(geoBox, AWN[i % 4], [0, 3.05, 0.65], [3.4, 0.07, 1.35], [0.3, 0, 0]);
      K.box(STEEL, 1.0, 3.6, 0.0, 1.06, 3.66, 0.95); K.add(new THREE.PlaneGeometry(0.85, 0.5), sign(PUB[i % PUB.length], COL[(i + 1) % 4], '#f3dc9a', 'bold 70px Georgia'), [1.03, 3.3, 0.85], null, [0, Math.PI / 2, 0]);
      if (f.d > 2.4) { K.cyl(WOODL, -0.6, 0, 1.15, 0.34, 1.05, 0.3); K.cyl(DARK, -0.6, 0.45, 1.15, 0.352, 0.05); for (let k = 0; k < 3; k++) { K.cyl(BEER, -0.75 + k * 0.15, 1.05, 1.1 + (k % 2) * 0.12, 0.035, 0.13); K.cyl(FOAM, -0.75 + k * 0.15, 1.18, 1.1 + (k % 2) * 0.12, 0.037, 0.02); } }
      for (let x = -1.5; x <= 1.5; x += 0.5) K.sph(FAIRY, x, 4.25 - Math.abs(Math.sin(x * 2)) * 0.15, 0.25, 0.06);
      K.box(STEEL, -1.6, 2.6, 0.02, -1.55, 2.66, 0.45); K.sph(LAMP, -1.58, 2.45, 0.45, 0.13, 0.17, 0.13);
      collect(g); });
    // Banner an beiden Enden quer über die Straße
    const pairs = []; for (let i = 0; i + 1 < A.theke.length; i++) { const a = A.theke[i], b = A.theke[i + 1]; if (a.fx * b.fx + a.fz * b.fz < -0.8 && Math.hypot(a.x - b.x, a.z - b.z) < 14) pairs.push([a, b]); }
    const ban = texMat('alt-theke', 1024, 128, (x, w, h) => { x.fillStyle = '#7a1420'; x.fillRect(0, 0, w, h); x.fillStyle = '#f5d98a'; x.fillRect(0, 8, w, 4); x.fillRect(0, h - 12, w, 4); x.font = 'bold 72px Georgia'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('LÄNGSTE THEKE DER WELT', w / 2, h / 2 + 4); }, 0.6);
    for (const [a, b] of [pairs[0], pairs[pairs.length - 1]].filter(Boolean)) { const g = new THREE.Group(), K = kit(g), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, L = Math.hypot(b.x - a.x, b.z - a.z);
      K.add(new THREE.PlaneGeometry(Math.min(8, L - 1.2), 0.95), ban, [mx, 5.6, mz], null, [0, Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2, 0]); K.rod(STEEL, [a.x, 6.0, a.z], [b.x, 6.0, b.z], 0.02); collect(g); }
    built.push(['Bolkerstraße', A.theke.length]);
  }

  flush();

  function update(hours, t) {
    const h = ((hours % 12) + 12) % 12, m = (hours % 1) * 60;
    if (handsW.length) { handsW[0].rotation.z = -h / 12 * Math.PI * 2; handsW[1].rotation.z = -m / 60 * Math.PI * 2; }
    for (const p of handsP) p.piv.rotation.z = p.k === 'h' ? -h / 12 * Math.PI * 2 : p.k === 'm' ? -m / 60 * Math.PI * 2 : -(0.75 * Math.PI + 3.4 / 10 * 1.5 * Math.PI + Math.PI / 2);
    for (const L of live) if (L.kind === 'wibbel') { const play = m < 2.5; L.fig.rig.arms[0].a.rotation.x = play ? -1.2 + Math.sin(t * 6) * 0.5 : -0.2; L.fig.rig.arms[0].b.rotation.x = play ? -0.6 + Math.sin(t * 6 + 1) * 0.3 : -0.2; L.fig.rig.skull.rotation.z = play ? Math.sin(t * 3) * 0.15 : 0; }
  }
  return { update, built };
}
