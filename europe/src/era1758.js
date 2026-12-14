// Zeitalter 1758: Farben und Texturen der alten Stadt, Kutsche, Luftballon, Segelschiff, fliegende Brücke, Stadtvolk,
// der Kupferstich als Boden und die Pergament-Oberfläche. Wird nur geladen, wenn die Karte meta.era === 1758 hat.
export function createEra({ THREE, scene, D, canvasTex, nightTex, NIGHT, hex, PLAIN, MATS, Soup }) {
  const shade = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
  let seed = 58; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296, pick = (a) => a[Math.floor(rnd() * a.length)];

  /* ---------- Texturen: Sprossenfenster mit Läden, Ziegelverband ---------- */
  const FRONT = canvasTex(128, 128, (x) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 160; i++) { x.fillStyle = 'rgba(90,60,30,.06)'; x.fillRect((i * 37) % 128, (i * 61) % 128, 9, 4); }
    x.fillStyle = 'rgba(60,35,20,.22)'; x.fillRect(0, 0, 128, 5);
    x.fillStyle = '#e8dfc8'; x.fillRect(42, 28, 44, 68); x.fillStyle = '#35424a'; x.fillRect(46, 32, 36, 60);
    x.fillStyle = '#e8dfc8'; x.fillRect(62, 32, 4, 60); for (const y of [47, 62, 77]) x.fillRect(46, y, 36, 3);
    x.fillStyle = '#4f6b4a'; x.fillRect(26, 28, 14, 68); x.fillRect(88, 28, 14, 68);
    x.fillStyle = 'rgba(0,0,0,.3)'; for (let y = 34; y < 94; y += 8) { x.fillRect(27, y, 12, 2); x.fillRect(89, y, 12, 2); }
    x.fillStyle = '#cabfa6'; x.fillRect(38, 96, 52, 6);
  });
  NIGHT.set(FRONT.uuid, nightTex(128, 128, [[46, 32, 36, 60]], { color: '#ffb45a', p: 0.5 }));
  const BRICK = canvasTex(128, 128, (x) => {
    x.fillStyle = '#d9d0c4'; x.fillRect(0, 0, 128, 128);
    for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) { const k = 205 + ((i * 31 + j * 17) % 7) * 7; x.fillStyle = `rgb(${k},${k},${k})`; x.fillRect(i * 17 + (j % 2) * 8, j * 8, 15, 6.5); }
  });
  const BRICKS = [0xa4533c, 0x93452f, 0xb0654a, 0x8d4a38].map(hex), PLASTER = [0xe9dcc0, 0xd9b98a, 0xcaa06c, 0xf1e9d8, 0xc9b9a0, 0xbf7a5c, 0xaebaa8].map(hex);
  const TILES = [0x9d4630, 0x8a3c2a, 0xa9573a, 0x7c3b2e].map(hex), SLATE = hex(0x474955), WHITE = hex(0xece4d2), STONE = hex(0xc3b79e), COPPER = hex(0x5d9584), GOLD = hex(0xd9ac3a), GRASS = hex(0x6f8f46), WOOD = hex(0x7a5836), BARRACK = hex(0xb08a66), CASTLE = hex(0xd8c29a), BURNT = hex(0x5c4a40), CHAR = hex(0x2a201a), RUBBLE = hex(0x8d7862), DARK = hex(0x14100d), MAUER = hex(0xc4775a), CORDON = hex(0xcfc4ab);

  // je Kachel: eigene Sammler für Putz und Ziegel
  function chunk() {
    const front = new Soup(7), brick = new Soup(9), plain = new Soup();
    function add(b) {
      const f = b.f.slice(5), W = b.w, R = b.r, v = (a, k) => [a[k] / 10, a[k + 1] / 10, a[k + 2] / 10];
      const wall = f === 'brick' ? pick(BRICKS) : f === 'plaster' ? pick(PLASTER) : f === 'white' ? WHITE : f === 'stone' ? STONE : f === 'castle' ? CASTLE : f === 'barrack' ? BARRACK : f === 'church' ? BRICKS[1] : f === 'wall' ? MAUER : f === 'wood' ? WOOD : f === 'burnt' ? BURNT : f === 'dark' ? DARK : f === 'cordon' ? CORDON : STONE;
      const windows = f === 'brick' || f === 'plaster' || f === 'castle' || f === 'barrack', target = windows ? front : f === 'church' || f === 'wall' || f === 'white' || f === 'stone' || f === 'burnt' || f === 'cordon' ? brick : plain;
      const cw = f === 'castle' ? 3 : f === 'wall' || f === 'stone' || f === 'church' || f === 'white' ? 2.4 : 2.7, fh = f === 'castle' ? 4.4 : windows ? 2.9 : 2.4;
      for (let k = 0; k + 8 < W.length; k += 9) {
        const p0 = v(W, k), p1 = v(W, k + 3), p2 = v(W, k + 6), ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
        const nx = uy * vz - uz * vy, nz = ux * vy - uy * vx, l = Math.hypot(nx, nz) || 1, tx = -nz / l, tz = nx / l, uv = (p) => [(p[0] * tx + p[2] * tz) / cw, p[1] / fh];
        target.tri(p0, p1, p2, wall, [...uv(p0), ...uv(p1), ...uv(p2)]);
      }
      const house = f === 'brick' || f === 'plaster', roof = f === 'cordon' ? CORDON : f === 'char' ? CHAR : f === 'rubble' ? RUBBLE : f === 'wall' ? GRASS : f === 'slate' || f === 'church' || f === 'white' ? SLATE : f === 'copper' ? COPPER : f === 'gold' ? GOLD : f === 'wood' ? WOOD : house ? (rnd() < 0.72 ? pick(TILES) : SLATE) : f === 'barrack' ? TILES[1] : SLATE;
      for (let k = 0; k + 8 < R.length; k += 9) plain.tri(v(R, k), v(R, k + 3), v(R, k + 6), shade(roof, 0.9 + ((k / 9) % 4 < 2 ? 0.14 : 0)));
    }
    return { add, meshes: () => [front.mesh(FRONT, {}, true), brick.mesh(BRICK, {}, true), plain.mesh(PLAIN, {}, true)].filter((m) => m.geometry.attributes.position.count) };
  }

  /* ---------- Fahrzeuge ---------- */
  const VEHICLES = {
    kutsche: { name: 'Kutsche', icon: '🐎', vmax: 11, acc: 4, brake: 10, steer: 0.55, wb: 3.6, cam: [9.5, 4.2], info: 'Zweispänner für die Gassen' },
    ballon: { name: 'Luftballon', icon: '🎈', vmax: 22, fly: true, cam: [34, 9], info: 'Die Stadt wie ein Kupferstecher sehen' }
  };
  const horses = [];
  function vehicle(kind, group) {
    horses.length = 0;
    const s = new Soup(), put = () => group.add(s.mesh(PLAIN, {}, true));
    const wheel = (x, y, z, r) => { const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color: 0x8a5a22 }); g.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 6, 20).rotateY(Math.PI / 2), mat)); for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.06, r * 2, 0.06), mat); sp.rotation.x = i * Math.PI / 5; g.add(sp); } g.position.set(x, y, z); group.add(g); };
    if (kind === 'kutsche') {
      const blue = hex(0x243a63), gold = hex(0xd4a537), black = hex(0x1d1a17), glass = hex(0x6d8495);
      s.box(-0.8, 0.55, -1.7, 0.8, 1.9, 0.2, blue); s.box(-0.84, 1.9, -1.76, 0.84, 2.02, 0.26, black); s.box(-0.82, 0.5, -1.72, 0.82, 0.62, 0.22, gold); s.box(-0.82, 1.2, -1.72, 0.82, 1.26, 0.22, gold);
      s.box(-0.83, 1.35, -1.15, 0.83, 1.78, -0.35, glass); s.box(-0.6, 0.9, 0.2, 0.6, 1.05, 0.9, black); s.box(-0.25, 1.05, 0.45, 0.25, 1.75, 0.8, hex(0x6b1f1f)); s.box(-0.14, 1.75, 0.5, 0.14, 2.0, 0.74, hex(0xe0b896)); s.box(-0.28, 2.0, 0.42, 0.28, 2.07, 0.82, black);
      s.box(-0.05, 0.55, 0.9, 0.05, 0.62, 3.2, black);
      for (const x of [-0.55, 0.55]) { const brown = hex(x < 0 ? 0x5a3620 : 0x3a2618); s.box(x - 0.28, 0.75, 1.9, x + 0.28, 1.4, 3.4, brown); s.box(x - 0.16, 1.2, 3.2, x + 0.16, 2.0, 3.6, brown); s.box(x - 0.14, 1.75, 3.5, x + 0.14, 2.05, 4.05, brown); s.box(x - 0.04, 1.2, 1.75, x + 0.04, 1.35, 1.95, black);
        for (const [lx, lz] of [[-0.18, 2.05], [0.18, 2.05], [-0.18, 3.25], [0.18, 3.25]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.95, 0.13), new THREE.MeshLambertMaterial({ color: 0x2a1c12 })); leg.geometry.translate(0, -0.47, 0); leg.position.set(x + lx, 0.8, lz); group.add(leg); horses.push(leg); } }
      put(); wheel(-0.95, 0.45, -1.3, 0.75); wheel(0.95, 0.45, -1.3, 0.75); wheel(-0.9, 0.15, 0.4, 0.45); wheel(0.9, 0.15, 0.4, 0.45);
    } else if (kind === 'ballon') {
      const env = new THREE.SphereGeometry(5.2, 24, 18), col = [], pos = env.attributes.position, A = new THREE.Color(0x1f3563), B = new THREE.Color(0xd9a93c), C = new THREE.Color(0x8e2a22);
      for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), stripe = Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI / 6)) % 2, c = Math.abs(y) < 0.9 ? C : stripe ? A : B; col.push(c.r, c.g, c.b); if (y < 0) { const k = 1 - 0.45 * (-y / 5.2) ** 2; pos.setXYZ(i, x * k, y * 1.15, z * k); } }
      env.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); env.computeVertexNormals();
      const m = new THREE.Mesh(env, new THREE.MeshLambertMaterial({ vertexColors: true })); m.position.y = 10.6; group.add(m);
      s.box(-1.1, 0, -1.1, 1.1, 1.1, 1.1, hex(0x8a6a3a)); s.box(-1.18, 1.05, -1.18, 1.18, 1.2, 1.18, hex(0x5a4020));
      for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { s.box(x - 0.03, 1.1, z - 0.03, x + 0.03, 3.4, z + 0.03, hex(0x3a2c1c)); s.quad([x, 3.4, z], [x + 0.05, 3.4, z], [x * 1.9 + 0.05, 6.4, z * 1.9], [x * 1.9, 6.4, z * 1.9], hex(0x3a2c1c)); }
      s.box(-0.2, 1.2, -0.2, 0.2, 2.0, 0.2, hex(0x6b1f1f)); s.box(-0.14, 2.0, -0.14, 0.14, 2.3, 0.14, hex(0xe0b896)); s.box(-0.26, 2.3, -0.26, 0.26, 2.37, 0.26, hex(0x1d1a17)); s.box(-0.3, 3.2, -0.3, 0.3, 3.8, 0.3, hex(0xffb24a)); put();
    } else {   // Rheinschiff mit Segel
      const hull = hex(0x6a4a2a), rim = hex(0x8e2a22), deck = hex(0x9a7a50), sail = hex(0xe9dfc4), black = hex(0x2a2018);
      s.box(-2.6, -0.5, -9, 2.6, 1.1, 7, hull); s.box(-2.65, 0.85, -9.05, 2.65, 1.15, 7.05, rim); s.tri([-2.6, 1.1, 7], [2.6, 1.1, 7], [0, 1.6, 12], deck); s.tri([-2.6, -0.5, 7], [0, 1.6, 12], [-2.6, 1.1, 7], hull); s.tri([2.6, -0.5, 7], [2.6, 1.1, 7], [0, 1.6, 12], hull);
      s.box(-2.2, 1.1, -8.5, 2.2, 2.6, -5, deck); s.box(-2.3, 2.6, -8.7, 2.3, 2.85, -4.8, rim); s.box(-0.14, 1.1, -0.14, 0.14, 12, 0.14, black);
      s.quad([-4.4, 4, 0.4], [4.4, 4, 0.4], [3.6, 10.6, 0.7], [-3.6, 10.6, 0.7], sail); s.box(-4.6, 10.6, 0.1, 4.6, 10.85, 0.35, black); s.quad([0, 2.4, 11.6], [0, 9.6, 0.6], [0, 4, 0.7], [0, 2.4, 1.2], sail); s.box(-0.02, 11.4, 0.14, 0.02, 12, 1.9, rim); put();
    }
  }

  /* ---------- Kupferstich als Boden ---------- */
  const st = D.stich, toWorld = (px, py) => { const x = px - st.b[0], y = py - st.b[1], d = st.a[0] ** 2 + st.a[1] ** 2; return [(x * st.a[0] + y * st.a[1]) / d, (y * st.a[0] - x * st.a[1]) / d]; };
  const sheet = (() => {
    const c = [[0, 0], [st.w, 0], [st.w, st.h], [0, st.h]].map(([x, y]) => toWorld(x, y)), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(c.flatMap(([x, z]) => [x, 0.6, z]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); g.setIndex([0, 2, 1, 0, 3, 2]);
    const tex = new THREE.TextureLoader().load(`data/${D.id}/plan.jpg`); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, fog: false })); m.renderOrder = 5; m.visible = false; scene.add(m); return m;
  })();
  let sheetOn = false, rise = 1, rising = false, t0 = 0;
  const grow = () => { rise = 0.01; rising = true; t0 = 0; sheetOn = false; sheet.material.opacity = 0.95; sheet.visible = true; };

  /* ---------- Fliegende Brücke ---------- */
  const F = D.faehre, ferry = new THREE.Group(), boats = [];
  {
    const s = new Soup(); s.box(-6, -0.1, -4.5, 6, 0.8, 4.5, hex(0x7a5836)); for (const x of [-6, 5.8]) s.box(x, 0.8, -4.5, x + 0.2, 1.6, 4.5, hex(0x5a3a20)); s.box(-1.6, 0.8, -2, 1.6, 3.2, 1, hex(0xd9b98a)); s.tri([-1.9, 3.2, 1.2], [1.9, 3.2, 1.2], [0, 4.4, 1.2], hex(0x8a3c2a)); s.tri([-1.9, 3.2, -2.2], [0, 4.4, -2.2], [1.9, 3.2, -2.2], hex(0x8a3c2a));
    s.quad([-1.9, 3.2, -2.2], [-1.9, 3.2, 1.2], [0, 4.4, 1.2], [0, 4.4, -2.2], hex(0x9d4630)); s.quad([1.9, 3.2, -2.2], [0, 4.4, -2.2], [0, 4.4, 1.2], [1.9, 3.2, 1.2], hex(0x9d4630)); s.box(3.4, 0.8, -0.1, 3.6, 9, 0.1, hex(0x2a2018)); s.box(3.5, 8.2, 0, 3.55, 9, 1.6, hex(0x8e2a22));
    ferry.add(s.mesh(PLAIN, {}, true)); scene.add(ferry);
    for (let i = 0; i < 7; i++) { const b = new Soup(); b.box(-0.8, 0, -2, 0.8, 0.7, 2, hex(0x5a3a20)); b.box(-0.06, 0.7, -0.06, 0.06, 2.2, 0.06, hex(0x2a2018)); const m = b.mesh(PLAIN, {}, true); scene.add(m); boats.push(m); }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 2 }, () => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: 0x2a2018 })));
  }
  const chain = scene.children[scene.children.length - 1];
  const polar = (p) => [Math.hypot(p[0] - F.anker[0], p[1] - F.anker[1]), Math.atan2(p[1] - F.anker[1], p[0] - F.anker[0])], P0 = polar(F.stadt), P1 = polar(F.land);
  function moveFerry(t) {
    const u = 0.5 - 0.5 * Math.max(-1, Math.min(1, Math.cos(t * 0.09) * 1.35)); let da = P1[1] - P0[1]; da = Math.atan2(Math.sin(da), Math.cos(da));
    const r = P0[0] + (P1[0] - P0[0]) * u, a = P0[1] + da * u, x = F.anker[0] + Math.cos(a) * r, z = F.anker[1] + Math.sin(a) * r;
    ferry.position.set(x, 0.1, z); ferry.rotation.y = Math.atan2(F.anker[0] - x, F.anker[1] - z);
    boats.forEach((b, i) => { const k = (i + 1) / 8; b.position.set(F.anker[0] + (x - F.anker[0]) * k, 0, F.anker[1] + (z - F.anker[1]) * k); b.rotation.y = ferry.rotation.y; });
    const pos = chain.geometry.attributes.position; pos.setXYZ(0, F.anker[0], 0.8, F.anker[1]); pos.setXYZ(1, x, 1.2, z); pos.needsUpdate = true; chain.frustumCulled = false;
  }

  /* ---------- Stadtvolk: Rock, Dreispitz, Haube ---------- */
  let folk = null;
  function people(roads) {
    const ways = roads.filter((r) => r.p.length > 1 && Math.abs(r.p[0][0]) < 1100); if (!ways.length) return;
    const N = 170, part = (geo) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial(), N); m.frustumCulled = false; scene.add(m); return m; };
    const coat = part(new THREE.CylinderGeometry(0.17, 0.36, 1.25, 7).translate(0, 0.66, 0)), head = part(new THREE.SphereGeometry(0.16, 8, 6).translate(0, 1.46, 0)), hat = part(new THREE.CylinderGeometry(0.3, 0.3, 0.09, 3).translate(0, 1.62, 0));
    const COATS = [0x6b1f1f, 0x243a63, 0x3f4b2c, 0x5a4636, 0x8a7a5a, 0x2c2a2a, 0x7a3b52, 0xb9a37c], col = new THREE.Color(), list = [];
    for (let i = 0; i < N; i++) { const w = ways[Math.floor(rnd() * ways.length)].p, cum = [0]; for (let k = 1; k < w.length; k++) cum.push(cum[k - 1] + Math.hypot(w[k][0] - w[k - 1][0], w[k][1] - w[k - 1][1])); const len = cum[cum.length - 1];
      list.push({ w, cum, len, s: rnd() * len, d: rnd() < 0.5 ? 1 : -1, v: 0.8 + rnd() * 0.7, off: (rnd() - 0.5) * 3 });
      coat.setColorAt(i, col.setHex(pick(COATS))); head.setColorAt(i, col.setHex(0xe0b896)); const bonnet = rnd() < 0.3; hat.setColorAt(i, col.setHex(bonnet ? 0xece4d2 : 0x1d1a17)); }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
    folk = (dt, t) => { list.forEach((o, i) => { o.s += o.v * o.d * dt; if (o.s > o.len) { o.s = o.len; o.d = -1; } if (o.s < 0) { o.s = 0; o.d = 1; }
      let k = 1; while (k < o.cum.length - 1 && o.cum[k] < o.s) k++; const a = o.w[k - 1], b = o.w[k], l = o.cum[k] - o.cum[k - 1] || 1, u = (o.s - o.cum[k - 1]) / l, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
      M.compose(V.set(a[0] + (b[0] - a[0]) * u - dz * o.off, 0.3 + Math.abs(Math.sin(t * 6 * o.v + i)) * 0.05, a[1] + (b[1] - a[1]) * u + dx * o.off), Q.setFromAxisAngle(UP, Math.atan2(dx * o.d, dz * o.d)), ONE);
      for (const m of [coat, head, hat]) m.setMatrixAt(i, M); }); for (const m of [coat, head, hat]) m.instanceMatrix.needsUpdate = true; };
  }

  /* ---------- Rauch über den getroffenen Häusern ---------- */
  const PUFF = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const smoke = [];
  for (const [x, y, z] of D.brand || []) for (let i = 0; i < 7; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: PUFF, color: 0x45403c, transparent: true, opacity: 0, depthWrite: false })); scene.add(m);
    smoke.push({ m, x, y, z, ph: (i + rnd() * 0.6) / 7, v: 0.05 + rnd() * 0.02 });
  }
  function moveSmoke(t) {
    for (const o of smoke) { const u = (t * o.v + o.ph) % 1; o.m.visible = !rising; o.m.position.set(o.x + u * u * 16, o.y + u * 44, o.z + u * 6); o.m.scale.setScalar(4 + u * 17); o.m.material.opacity = 0.85 * Math.min(1, u * 8) * (1 - u); }
  }

  /* ---------- Besatzung: Posten und marschierende Trupps (Franzosen weißgrau, Pfälzer blau) ---------- */
  const army = (() => {
    const posten = D.posten || [], trupps = D.trupps || [], N = posten.length + trupps.reduce((a, t) => a + t.n + 1, 0); if (!N) return null;
    const part = (geo, color) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial(color === undefined ? {} : { color }), N); m.frustumCulled = false; scene.add(m); return m; };
    const coat = part(new THREE.CylinderGeometry(0.2, 0.33, 0.8, 7).translate(0, 1.05, 0)), legs = part(new THREE.BoxGeometry(0.34, 0.65, 0.2).translate(0, 0.33, 0), 0x25201c), head = part(new THREE.SphereGeometry(0.16, 8, 6).translate(0, 1.6, 0), 0xe0b896),
      hat = part(new THREE.CylinderGeometry(0.31, 0.31, 0.1, 3).translate(0, 1.76, 0), 0x17140f), gun = part(new THREE.BoxGeometry(0.06, 1.5, 0.06).rotateX(-0.25).translate(0.3, 1.6, 0), 0x3a2a1a),
      drum = part(new THREE.CylinderGeometry(0.28, 0.28, 0.34, 10).rotateZ(1.3).translate(0, 0.95, 0.38), 0x9a2f22);
    const FR = new THREE.Color(0xdcd8c8), PF = new THREE.Color(0x2b4a86), list = [];
    posten.forEach(([x, z, h], i) => list.push({ x, z, h, c: i % 4 < 2 ? FR : PF }));
    trupps.forEach((tr, k) => { const cum = [0]; for (let i = 1; i < tr.p.length; i++) cum.push(cum[i - 1] + Math.hypot(tr.p[i][0] - tr.p[i - 1][0], tr.p[i][1] - tr.p[i - 1][1]));
      for (let i = 0; i <= tr.n; i++) list.push({ tr, cum, i, c: k % 2 ? PF : FR, drum: i === 0 }); });
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Vector3(0, 0, 0);
    list.forEach((o, i) => coat.setColorAt(i, o.c));
    return (t) => { list.forEach((o, i) => {
      let x = o.x, z = o.z, h = o.h, y = 0.25;
      if (o.tr) {   // Kolonne zu zweit, hin und zurück
        const len = o.cum[o.cum.length - 1], span = Math.max(1, len - o.tr.n * 0.6 - 2), u = (t * 1.25) % (2 * span), back = u > span, lead = back ? 2 * span - u : u + o.tr.n * 0.6 + 1.5, gap = o.i ? 1.5 + Math.floor((o.i - 1) / 2) * 1.2 : 0, d = Math.max(0, Math.min(len, back ? lead + gap : lead - gap));
        let k = 1; while (k < o.cum.length - 1 && o.cum[k] < d) k++; const a = o.tr.p[k - 1], b = o.tr.p[k], l = o.cum[k] - o.cum[k - 1] || 1, f = (d - o.cum[k - 1]) / l, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, side = o.i ? (o.i % 2 ? 0.55 : -0.55) : 0;
        x = a[0] + (b[0] - a[0]) * f - dz * side; z = a[1] + (b[1] - a[1]) * f + dx * side; h = Math.atan2(back ? -dx : dx, back ? -dz : dz); y += Math.abs(Math.sin(t * 5.5 + (o.i % 2) * 0.2)) * 0.07;
      }
      M.compose(V.set(x, y, z), Q.setFromAxisAngle(UP, h), ONE); for (const m of [coat, legs, head, hat]) m.setMatrixAt(i, M);
      gun.setMatrixAt(i, o.drum ? M.scale(ZERO) : M); M.compose(V, Q, o.drum ? ONE : ZERO); drum.setMatrixAt(i, M);
    }); for (const m of [coat, legs, head, hat, gun, drum]) m.instanceMatrix.needsUpdate = true; };
  })();

  /* ---------- Geschütze auf den Wällen ---------- */
  if (D.kanonen && D.kanonen.length) {
    const N = D.kanonen.length, part = (geo, color) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color }), N); m.frustumCulled = false; scene.add(m); return m; };
    const parts = [part(new THREE.CylinderGeometry(0.19, 0.3, 2.9, 10).rotateX(Math.PI / 2).translate(0, 1.15, 0.7), 0x24231f), part(new THREE.BoxGeometry(0.75, 0.45, 1.7).translate(0, 0.75, -0.2), 0x6b4a28),
      part(new THREE.CylinderGeometry(0.55, 0.55, 0.18, 12).rotateZ(Math.PI / 2).translate(0.55, 0.55, 0.1), 0x4a3420), part(new THREE.CylinderGeometry(0.55, 0.55, 0.18, 12).rotateZ(Math.PI / 2).translate(-0.55, 0.55, 0.1), 0x4a3420)];
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), ONE = new THREE.Vector3(1.15, 1.15, 1.15);
    D.kanonen.forEach(([x, y, z, h], i) => { M.compose(V.set(x, y, z), Q.setFromAxisAngle(UP, h), ONE); for (const m of parts) m.setMatrixAt(i, M); });
  }

  /* ---------- Oberfläche ---------- */
  function ui() {
    document.documentElement.classList.add('era'); document.title = 'Düsseldorp, Juni 1758 – Zeitmaschine';
    const c = document.createElement('div'); c.id = 'cartouche'; c.innerHTML = '<b>Düsseldorp</b><small>Ende Juni 1758 · nach der Beschießung</small>'; document.body.append(c);
    const b = document.createElement('button'); b.id = 'stichbtn'; b.textContent = '📜 Kupferstich'; b.title = 'Den Stich auf den Boden legen (X)'; document.body.append(b);
    const g = document.createElement('button'); g.id = 'growbtn'; g.textContent = '✨ Stadt wachsen lassen'; document.body.append(g);
    const flip = () => { sheetOn = !sheetOn; rising = false; rise = 1; b.classList.toggle('on', sheetOn); };
    b.addEventListener('click', flip); g.addEventListener('click', () => { grow(); g.blur(); }); addEventListener('keydown', (e) => { if (e.code === 'KeyX' && e.target.tagName !== 'INPUT') flip(); });
    const qb = document.createElement('button'); qb.id = 'quellenbtn'; qb.textContent = '📚 Quellen'; document.body.append(qb);
    const q = document.createElement('div'); q.id = 'quellen'; q.hidden = true; document.body.append(q);
    q.innerHTML = '<button id="qzu">✕</button><h3>Pläne</h3><ul><li><a href="https://commons.wikimedia.org/wiki/File:1758_D%C3%BCsseldorf,_Plan_der_Stadt_mit_den_Festungsbauten,_der_Extension_und_dem_linksrheinischen_Br%C3%BCckenkopf.jpg" target="_blank" rel="noopener">Plan de Dusseldorp, le Rouge, Paris 1758</a> – Grundlage für Blöcke, Gassen und Wälle (gemeinfrei)</li><li><a href="https://commons.wikimedia.org/wiki/File:Festungsplan_v._D%C3%BCsseldorf,_kolor._Handzeichnung,_1759.jpg" target="_blank" rel="noopener">Plan de Düsseldorf, aufgenommen 1759, mit Legende</a> – Gegenprobe und Gebäudenamen (gemeinfrei)</li></ul>'
      + '<h3>Zum Juni 1758</h3><ul><li><a href="https://www.duesseldorf.de/stadtarchiv/stadtgeschichte/zeitleiste/zeitleiste-04-1700-bis-1800/1758" target="_blank" rel="noopener">Stadtarchiv Düsseldorf: 1758</a> – Beschießung am 27./28. Juni, französisch-pfälzische Besatzung, 144 beschädigte Häuser nach Pigage</li></ul>'
      + '<h3>Belegt</h3><ul><li>Verlauf der Gassen und Wälle nach dem Stich; heutige Straßennamen nur dort, wo die Linien beim Abgleich zusammenfallen (Passpunkte: mittlere Abweichung rund 10 m)</li><li>Lage von Lambertus, Andreas, reformierter Kirche, Franziskanern, Rathaus und Kaserne</li><li>Datum und Umfang der Beschießung</li></ul>'
      + '<h3>Wahrscheinlich</h3><ul><li>Genaue Lage der Stadttore</li><li>Düssel-Arm in der Stadt und in den Gräben</li><li>Ufermauer am Rhein mit Rheintor (Legende 1759, Nr. 24)</li></ul>'
      + '<h3>Angenommen</h3><ul><li>Form, Höhe, Farbe und Zahl der Bürgerhäuser; welche davon getroffen sind; Rauch und Trümmer</li><li>Aufrisse der Kirchen, des Schlosses und der Tore</li><li>Höhe der Wälle, Brustwehr, Kanonen, Wachtürmchen und die Lage jeder Kasematten-Öffnung</li><li>Zahl, Standorte und Uniformfarben der Soldaten, Kleidung der Passanten</li><li>Luftballon (den gab es erst ab 1783)</li><li>Die farbigen Stationsbilder: mit KI (Gemini) nach Beschreibungen erzeugt, keine historischen Ansichten</li></ul>'
      + '<h3>Bewusst weggelassen oder noch nicht gebaut</h3><ul><li>Das Fort am linken Ufer: le Rouge zeichnet es noch, laut Legende von 1759 wurde es 1748 geschleift</li><li>Noch nicht gebaut: südlicher Düssel-Arm mit Hafen, mehrere Kirchen und Klöster, Mühlen, Rheinkran, die Häuser südlich der Festung</li></ul>';
    const zeig = (v) => { q.hidden = !v; }; qb.addEventListener('click', () => zeig(q.hidden)); q.querySelector('#qzu').addEventListener('click', () => zeig(false));
    for (const el of [qb, q]) el.addEventListener('pointerdown', (ev) => ev.stopPropagation()); q.addEventListener('wheel', (ev) => ev.stopPropagation());
    for (const el of [b, g]) el.addEventListener('pointerdown', (e) => e.stopPropagation());
    const v = document.createElement('div'); v.id = 'erabild'; v.hidden = true; document.body.append(v);   // Stationsbild groß ansehen
    window.__eraBild = (g) => { v.innerHTML = ''; const i = new Image(), t = document.createElement('p'); i.src = g.img; i.alt = g.name; t.textContent = g.name + ' · ' + (g.credit || ''); v.append(i, t); v.hidden = false; };
    v.addEventListener('click', () => (v.hidden = true)); v.addEventListener('pointerdown', (ev) => ev.stopPropagation()); addEventListener('keydown', (ev) => { if (ev.code === 'Escape') v.hidden = true; });
    const h = document.getElementById('help'); if (h) h.textContent = 'W A S D / Pfeile: fahren · G: Kutsche oder Luftballon (Ballon: Leertaste hoch, Shift runter) · N: Wohin? und Ballonfahrt · X: Kupferstich · V: Vogelschau · T: Tag/Nacht';
    const at = document.getElementById('attr'); if (at) at.textContent = 'Rekonstruktion nach le Rouge 1758 (Wikimedia Commons, gemeinfrei) · Hausformen und Höhen sind angenommen · Prototyp';
  }

  function update(dt, t, loaded) {
    moveFerry(t); moveSmoke(t); if (folk) folk(dt, t); if (army) army(t);
    if (rising) { t0 += Math.min(dt, 0.05); const u = Math.max(0, Math.min(1, (t0 - 1.6) / 5)); rise = 0.01 + 0.99 * u * u * (3 - 2 * u); sheet.material.opacity = 0.95 * (1 - Math.max(0, (u - 0.35) / 0.65)); if (u >= 1) rising = false; }
    else sheet.material.opacity += ((sheetOn ? 0.92 : 0) - sheet.material.opacity) * Math.min(1, dt * 4);
    sheet.visible = sheet.material.opacity > 0.02;
    for (const ch of loaded.values()) ch.group.scale.y = rise;
  }
  return { chunk, VEHICLES, vehicle, horses, ui, update, grow, people };
}
