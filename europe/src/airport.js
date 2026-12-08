// Flughafen: Bahnen, Rollwege, Vorfeld und Befeuerung aus OSM (meta.aero), dazu Flugzeuge, die parken, landen, rollen und starten.
// Flugzeuge sind frei erfundene Typen und Lackierungen (keine Airline-Marken).
export function createAirport({ THREE, scene, D, MATS }) {
  const A = D.aero, out = { update() {}, stats: () => null, spawnArrival() {}, spawnDeparture() {} };
  if (!A || !A.runways || !A.runways.length) return out;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const len = (p) => { let l = 0; for (let k = 1; k < p.length; k++) l += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]); return l; };

  /* ---------- Boden: Vorfeld, Rollwege, Bahnen, Markierungen (eine Mesh, Vertex-Farben) ---------- */
  const GP = [], GC = [];
  const tri = (a, b, c, col) => { if ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < 0) [b, c] = [c, b]; GP.push(...a, ...b, ...c);   // immer nach oben zeigend
    for (let i = 0; i < 3; i++) GC.push(col.r, col.g, col.b); };
  const quad = (a, b, c, d, col) => { tri(a, b, c, col); tri(a, c, d, col); };
  const C = (h) => new THREE.Color(h), APRON = C(0x9a9d9f), TAXI = C(0x5a5e63), RWY = C(0x3b3e43), WHITE = C(0xf2f2f0), YELLOW = C(0xf2c230);
  const seg = (a, b, hw, y, col) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * hw, nz = dx / l * hw; quad([a[0] + nx, y, a[1] + nz], [b[0] + nx, y, b[1] + nz], [b[0] - nx, y, b[1] - nz], [a[0] - nx, y, a[1] - nz], col); };
  const disc = (p, r, y, col) => { const n = 10; for (let i = 0; i < n; i++) { const a0 = i / n * TAU, a1 = (i + 1) / n * TAU; tri([p[0], y, p[1]], [p[0] + Math.cos(a1) * r, y, p[1] + Math.sin(a1) * r], [p[0] + Math.cos(a0) * r, y, p[1] + Math.sin(a0) * r], col); } };
  const line = (p, hw, y, col, joints = true) => { for (let k = 1; k < p.length; k++) seg(p[k - 1], p[k], hw, y, col); if (joints) for (let k = 1; k < p.length - 1; k++) disc(p[k], hw, y, col); };
  for (const pol of A.aprons) {
    const P = pol.slice(); if (P.length > 3 && P[0][0] === P[P.length - 1][0] && P[0][1] === P[P.length - 1][1]) P.pop();
    const V2 = P.map((q) => new THREE.Vector2(q[0], q[1])); let T; try { T = THREE.ShapeUtils.triangulateShape(V2, []); } catch (e) { continue; }
    for (const t of T) tri([V2[t[0]].x, 0.05, V2[t[0]].y], [V2[t[1]].x, 0.05, V2[t[1]].y], [V2[t[2]].x, 0.05, V2[t[2]].y], APRON);
  }
  for (const t of A.taxi) line(t.p, t.w / 2, 0.065, TAXI);
  for (const t of A.taxi) line(t.p, 0.25, 0.072, YELLOW, false);
  for (const r of A.runways) line(r.p, r.w / 2, 0.08, RWY);
  // Bahnen mit Kennung: gerade Achse aus Anfang und Ende
  const RW = A.runways.filter((r) => r.ref).map((r) => { const a = r.p[0], b = r.p[r.p.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { ref: r.ref, w: r.w, a, b, l, u: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }; }).sort((x, y) => y.l - x.l);
  const along = (R, end, s, o) => { const [ux, uz] = end ? [-R.u[0], -R.u[1]] : R.u, p = end ? R.b : R.a; return [p[0] + ux * s - uz * o, p[1] + uz * s + ux * o]; };
  const bar = (R, end, s0, s1, o, hw, col = WHITE) => seg(along(R, end, s0, o), along(R, end, s1, o), hw, 0.092, col);
  for (const R of RW) {
    for (const o of [-(R.w / 2 - 1.2), R.w / 2 - 1.2]) bar(R, 0, 0, R.l, o, 0.45);
    for (let s = 90; s < R.l - 90; s += 50) bar(R, 0, s, s + 30, 0, 0.45);
    for (const end of [0, 1]) {
      for (let i = 0; i < 6; i++) for (const sg of [-1, 1]) bar(R, end, 6, 36, sg * (3.6 + i * 3.4), 0.9);
      for (const sg of [-1, 1]) bar(R, end, 400, 445, sg * 9.5, 4.5);
      for (const [s, n] of [[150, 3], [550, 2], [700, 2], [850, 1]]) for (let i = 0; i < n; i++) for (const sg of [-1, 1]) bar(R, end, s, s + 22, sg * (5.5 + i * 3), 0.9);
    }
  }
  {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(GP, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(GC, 3));
    const N = new Float32Array(GP.length); for (let i = 1; i < N.length; i += 3) N[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.computeBoundingSphere();
    const gm = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x2a2d33 }); gm.userData.glow = 1; MATS.set('aero-ground', gm);   // nachts leicht ausgeleuchtetes Vorfeld
    const m = new THREE.Mesh(g, gm); m.receiveShadow = true; scene.add(m);
  }
  // Bahnnummern (Zahl oben, Buchstabe zur Schwelle hin), Schrift zeigt in die Bahn hinein
  for (const R of RW) {
    const [r0, r1] = R.ref.split('/'), hd = ((Math.atan2(R.u[0], -R.u[1]) * 180 / Math.PI) + 360) % 360, first = Math.abs(((+r0.slice(0, 2) * 10 - hd + 540) % 360) - 180) < 30;
    for (const [end, txt] of [[0, first ? r0 : r1], [1, first ? r1 : r0]]) {
      if (!txt) continue; const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; const x = cv.getContext('2d');
      x.fillStyle = '#f2f2f0'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 210px Arial, sans-serif'; x.fillText(txt.slice(0, 2), 128, 150); x.fillText(txt.slice(2) || '', 128, 380);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 28).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
      const p = along(R, end, 62, 0), d = end ? [-R.u[0], -R.u[1]] : R.u; m.position.set(p[0], 0.1, p[1]); m.rotation.y = Math.atan2(-d[0], -d[1]); scene.add(m);
    }
  }
  /* ---------- Befeuerung (nachts): Rand weiß, Mitte weiß, Schwellen grün, Rollwege grün, Anflug weiß ---------- */
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; })();
  const LP = { w: [], g: [], r: [], b: [] }, put = (k, p, y = 0.4) => LP[k].push(p[0], y, p[1]);
  for (const R of RW) {
    for (let s = 0; s <= R.l; s += 60) for (const o of [-(R.w / 2 + 1), R.w / 2 + 1]) put('w', along(R, 0, s, o));
    for (let s = 15; s < R.l; s += 30) put('w', along(R, 0, s, 0), 0.2);
    for (const end of [0, 1]) {
      for (let o = -R.w / 2; o <= R.w / 2 + 0.1; o += R.w / 9) { put('g', along(R, end, -1, o)); put('r', along(R, end, 1.5, o)); }
      for (let s = 30; s <= 900; s += 30) put('w', along(R, end, -s, 0), 0.8);
      for (let o = -15; o <= 15; o += 5) put('w', along(R, end, -300, o), 0.8);
    }
  }
  for (const t of A.taxi) { const p = t.p; for (let k = 1; k < p.length; k++) { const a = p[k - 1], b = p[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < l; s += 30) put('g', [a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l], 0.25); } }
  const lights = {};
  for (const [k, col, size] of [['w', 0xfff4d6, 5.5], ['g', 0x5dff7a, 3.6], ['r', 0xff4a3a, 4.5]]) {
    if (!LP[k].length) continue; const mat = new THREE.PointsMaterial({ map: glowTex, color: col, size, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
    mat.userData.night = 1; MATS.set('aero-' + k, mat);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(LP[k], 3)); g.computeBoundingSphere();
    const pts = new THREE.Points(g, mat); pts.frustumCulled = false; scene.add(pts); lights[k] = LP[k].length / 3;
  }

  /* ---------- Flugzeugmodelle ---------- */
  const TYPES = {
    regional: { L: 30, R: 1.6, span: 28, cr: 4.6, ct: 1.4, sw: 0.42, eng: [0.34], eR: 0.8, eL: 3.4, fin: 5.2, stab: 10, gear: 1.2 },
    narrow: { L: 38, R: 2.0, span: 34, cr: 6, ct: 1.6, sw: 0.47, eng: [0.34], eR: 1.0, eL: 4.2, fin: 6.4, stab: 12.5, gear: 1.5 },
    wide: { L: 63, R: 3.0, span: 60, cr: 10.5, ct: 2.6, sw: 0.6, eng: [0.33], eR: 1.75, eL: 6.6, fin: 10, stab: 21, gear: 2.3 },
    jumbo: { L: 70, R: 3.25, span: 64, cr: 12, ct: 3, sw: 0.65, eng: [0.3, 0.6], eR: 1.35, eL: 5.6, fin: 12, stab: 22, gear: 2.4, hump: 1 }
  };
  function colored(g, hex) { g = g.index ? g.toNonIndexed() : g; if (!g.attributes.normal) g.computeVertexNormals(); const c = C(hex), n = g.attributes.position.count, A2 = new Float32Array(n * 3); for (let i = 0; i < n; i++) { A2[i * 3] = c.r; A2[i * 3 + 1] = c.g; A2[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(A2, 3)); return g; }
  function merge(list) {
    let n = 0; for (const g of list) n += g.attributes.position.count; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), Cc = new Float32Array(n * 3); let o = 0;
    for (const g of list) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); Cc.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
    const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(P, 3)); m.setAttribute('normal', new THREE.BufferAttribute(N, 3)); m.setAttribute('color', new THREE.BufferAttribute(Cc, 3)); m.computeBoundingSphere(); return m;
  }
  function prism(P, d) {
    const Q = P.map((p) => p.clone().add(d)), T = [], f = (a, b, c) => T.push(a, b, c);
    f(P[0], P[1], P[2]); f(P[0], P[2], P[3]); f(Q[0], Q[2], Q[1]); f(Q[0], Q[3], Q[2]);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; f(P[i], Q[i], Q[j]); f(P[i], Q[j], P[j]); }
    const g = new THREE.BufferGeometry().setFromPoints(T); g.computeVertexNormals(); return g;
  }
  const at = (g, x, y, z) => g.translate(x, y, z);
  function buildType(T) {
    const { L, R } = T, yc = T.gear + R, Lt = 0.3 * L, Ln = 0.13 * L, body = [], acc = [], gear = [];
    // Rumpf: Drehkörper mit runder Nase und nach oben gezogenem Heck, unten hellgrau
    const prof = []; for (let i = 0; i <= 30; i++) { const a = -L / 2 + L * i / 30; let r = R; if (a < -L / 2 + Lt) { const u = (a + L / 2) / Lt; r = R * (0.12 + 0.88 * Math.sin(u * Math.PI / 2)); } else if (a > L / 2 - Ln) { const u = (L / 2 - a) / Ln; r = R * Math.sqrt(Math.max(0, 1 - (1 - u) * (1 - u))); } prof.push(new THREE.Vector2(Math.max(r, 0.001), a)); }
    const fus = colored(new THREE.LatheGeometry(prof, 18).rotateX(Math.PI / 2), 0xf4f5f7), fp = fus.attributes.position, fc = fus.attributes.color;
    for (let i = 0; i < fp.count; i++) { const z = fp.getZ(i), y = fp.getY(i); if (z < -L / 2 + Lt) { const u = (z + L / 2) / Lt; fp.setY(i, y + R * 0.55 * Math.pow(1 - u, 1.5)); } if (y < -0.35 * R) fc.setXYZ(i, 0.74, 0.76, 0.79); fp.setY(i, fp.getY(i) + yc); }
    fus.computeVertexNormals(); body.push(fus);
    if (T.hump) body.push(colored(at(new THREE.SphereGeometry(R * 0.86, 16, 10).scale(1, 0.62, (L * 0.2) / (R * 0.86)), 0, yc + R * 0.5, L / 2 - Ln - L * 0.1), 0xf4f5f7));
    const wy = yc + 0.25 * R, wx = Math.sqrt(1 - 0.0625) * R + 0.03;
    for (const sx of [-1, 1]) { body.push(colored(at(new THREE.BoxGeometry(0.06, 0.36, L * 0.62), sx * wx, wy, L * 0.03), 0x1d2733)); acc.push(colored(at(new THREE.BoxGeometry(0.06, R * 0.18, L * 0.7), sx * (R * 0.99 + 0.03), yc - 0.12 * R, L * 0.02), 0xffffff)); }
    body.push(colored(at(new THREE.BoxGeometry(R * 1.56, 0.45, 0.9), 0, yc + R * 0.42, L / 2 - Ln * 0.55), 0x1d2733));
    // Tragflächen (Tiefdecker mit Pfeilung und V-Stellung), Höhenleitwerk
    const wr = R * 0.85, wyR = yc - R * 0.5, zl0 = L * 0.08, th = 0.35 + R * 0.1, half = T.span / 2;
    const wingY = (x) => wyR + x * 0.06, wingLE = (x) => zl0 - (x - wr) * T.sw;
    for (const sx of [-1, 1]) {
      body.push(colored(prism([V(sx * wr, wyR, zl0), V(sx * half, wingY(half), wingLE(half)), V(sx * half, wingY(half), wingLE(half) - T.ct), V(sx * wr, wyR, zl0 - T.cr)], V(0, -th, 0)), 0xd5d9de));
      acc.push(colored(prism([V(sx * half, wingY(half), wingLE(half)), V(sx * half, wingY(half) + T.span * 0.045, wingLE(half) - T.ct * 0.9), V(sx * half, wingY(half) + T.span * 0.045, wingLE(half) - T.ct * 1.3), V(sx * half, wingY(half), wingLE(half) - T.ct)], V(sx * -0.12, 0, 0)), 0xffffff));
      const zs = -L / 2 + 0.16 * L, ys = yc + R * 0.3, hs = T.stab / 2;
      body.push(colored(prism([V(sx * R * 0.3, ys, zs), V(sx * hs, ys + hs * 0.05, zs - hs * 0.6), V(sx * hs, ys + hs * 0.05, zs - hs * 0.6 - 0.04 * L), V(sx * R * 0.3, ys, zs - 0.1 * L)], V(0, -0.25, 0)), 0xc9ced4));
      // Triebwerke unter den Flächen
      for (const f of T.eng) {
        const x = sx * f * half, y = wingY(Math.abs(x)) - T.eR - 0.35, front = wingLE(Math.abs(x)) + T.eL * 0.45, zc = front - T.eL / 2;
        body.push(colored(at(new THREE.CylinderGeometry(T.eR, T.eR * 0.82, T.eL, 16, 1, true).rotateX(Math.PI / 2), x, y, zc), 0xe3e6ea));
        body.push(colored(at(new THREE.CircleGeometry(T.eR * 0.9, 16), x, y, front - 0.15), 0x1c1f24));
        body.push(colored(at(new THREE.ConeGeometry(T.eR * 0.55, T.eL * 0.3, 12).rotateX(-Math.PI / 2), x, y, front - T.eL - T.eL * 0.1), 0x55595f));
        body.push(colored(at(new THREE.BoxGeometry(0.35, T.eR * 0.9, T.eL * 0.6), x, y + T.eR * 0.8, zc - T.eL * 0.05), 0xd5d9de));
        acc.push(colored(at(new THREE.CylinderGeometry(T.eR * 1.01, T.eR * 1.01, T.eL * 0.22, 16, 1, true).rotateX(Math.PI / 2), x, y, front - T.eL * 0.13), 0xffffff));
      }
    }
    // Seitenleitwerk in Lackierungsfarbe
    { const zr = -L / 2 + 0.6, zl = zr + 0.17 * L, yb = yc + R * 0.35, yt = yc + R + T.fin, tl = zl - T.fin * 0.85, t = 0.22 + R * 0.08;
      acc.push(colored(prism([V(-t / 2, yb, zl), V(-t / 2, yt, tl), V(-t / 2, yt, tl - 0.085 * L), V(-t / 2, yb, zr)], V(t, 0, 0)), 0xffffff)); }
    // Fahrwerk
    const s = T.gear / 1.5, wheel = (x, y, z, r, w) => gear.push(colored(at(new THREE.CylinderGeometry(r, r, w, 12).rotateZ(Math.PI / 2), x, y, z), 0x161616));
    { const z = L / 2 - 0.14 * L; gear.push(colored(at(new THREE.CylinderGeometry(0.12 * s, 0.12 * s, yc - R * 0.6), 0, (yc - R * 0.6) / 2 + 0.3 * s, z), 0x9aa0a6)); wheel(-0.28 * s, 0.42 * s, z, 0.42 * s, 0.28 * s); wheel(0.28 * s, 0.42 * s, z, 0.42 * s, 0.28 * s); }
    for (const sx of [-1, 1]) { const x = sx * R * 0.72, z = zl0 - T.cr * 0.72, h = wyR - 0.2; gear.push(colored(at(new THREE.CylinderGeometry(0.18 * s, 0.18 * s, h), x, h / 2 + 0.3 * s, z), 0x9aa0a6)); for (const dz of T.L > 50 ? [-0.85 * s, 0.85 * s] : [0]) for (const dx of [-0.42 * s, 0.42 * s]) wheel(x + dx, 0.6 * s, z + dz, 0.6 * s, 0.4 * s); }
    return { body: merge(body), acc: merge(acc), gear: merge(gear), yc, T };
  }
  const MODELS = {}; for (const k of Object.keys(TYPES)) MODELS[k] = buildType(TYPES[k]);
  const BODY = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x8d96a3 }), ACC = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x5a6068 });
  BODY.userData.glow = 0.32; ACC.userData.glow = 0.3; MATS.set('aero-body', BODY); MATS.set('aero-acc', ACC);   // Flutlicht auf dem Vorfeld
  const LIVERY = [0x1f4e9c, 0xc62828, 0x2e7d32, 0xef6c00, 0x283593, 0x6a1b9a, 0x00838f, 0x37474f, 0xf9a825, 0xad1457, 0x0d47a1, 0x4e342e];

  /* ---------- Parkpositionen: Typ nach Abstand zum Nachbarn, Ausrichtung zum Terminal ---------- */
  const TN = []; for (const t of A.taxi) for (const q of t.p) TN.push(q);
  const nearTaxi = (x, z) => { let b = null, d = 1e9; for (const q of TN) { const e = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (e < d) { d = e; b = q; } } return [b, Math.sqrt(d)]; };
  const ST = [];
  for (const s of A.stands) {
    let nn = 1e9; for (const o of A.stands) if (o !== s) nn = Math.min(nn, Math.hypot(o.x - s.x, o.z - s.z));
    let h = s.h; if (h === null || h === undefined) { const [q, d] = nearTaxi(s.x, s.z); if (!q || d > 260) continue; h = Math.atan2(s.x - q[0], s.z - q[1]); }
    const type = nn >= 64 ? (rnd() < 0.22 ? 'jumbo' : 'wide') : nn >= 36 ? 'narrow' : nn >= 26 ? 'regional' : null; if (!type) continue;
    const L = TYPES[type].L, k = s.w ? L * 0.4 : s.g ? L / 2 + 10 : 0, x = s.x - Math.sin(h) * k, z = s.z - Math.cos(h) * k;
    ST.push({ x, z, h, type, occ: rnd() < 0.78, res: false, liv: LIVERY[Math.floor(rnd() * LIVERY.length)], idx: 0 });
  }
  const INST = {}, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), ONE = V(1, 1, 1), ZERO = V(0, 0, 0), Y = V(0, 1, 0), col = new THREE.Color();
  for (const k of Object.keys(TYPES)) {
    const list = ST.filter((s) => s.type === k); if (!list.length) continue; list.forEach((s, i) => (s.idx = i));
    const mk = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, list.length); m.frustumCulled = false; m.castShadow = false; scene.add(m); return m; };
    INST[k] = { body: mk(MODELS[k].body, BODY), acc: mk(MODELS[k].acc, ACC), gear: mk(MODELS[k].gear, BODY) };
  }
  function showStand(s, on) {
    const I = INST[s.type]; Q.setFromAxisAngle(Y, s.h); M4.compose(V(s.x, 0, s.z), Q, on ? ONE : ZERO);
    for (const m of [I.body, I.acc, I.gear]) { m.setMatrixAt(s.idx, M4); m.instanceMatrix.needsUpdate = true; }
    I.acc.setColorAt(s.idx, col.set(s.liv)); I.acc.instanceColor.needsUpdate = true;
  }
  for (const s of ST) showStand(s, s.occ);

  /* ---------- Rollwegnetz für den Weg zwischen Bahn und Parkposition ---------- */
  const NODES = [], ADJ = [], KEY = new Map();
  const nid = (p) => { const k = Math.round(p[0] / 3) + ',' + Math.round(p[1] / 3); let i = KEY.get(k); if (i === undefined) { i = NODES.length; NODES.push(p); ADJ.push([]); KEY.set(k, i); } return i; };
  for (const t of A.taxi) for (let k = 1; k < t.p.length; k++) { const a = nid(t.p[k - 1]), b = nid(t.p[k]); if (a === b) continue; const l = Math.hypot(NODES[a][0] - NODES[b][0], NODES[a][1] - NODES[b][1]); ADJ[a].push([b, l]); ADJ[b].push([a, l]); }
  const nearestNode = (x, z) => { let b = -1, d = 1e18; for (let i = 0; i < NODES.length; i++) { const e = (NODES[i][0] - x) ** 2 + (NODES[i][1] - z) ** 2; if (e < d) { d = e; b = i; } } return b; };
  function route(s, t) {
    if (s < 0 || t < 0) return null; const dist = new Float64Array(NODES.length).fill(Infinity), prev = new Int32Array(NODES.length).fill(-1), H = [[0, s]]; dist[s] = 0;
    const push = (e) => { H.push(e); let i = H.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } };
    const pop = () => { const top = H[0], last = H.pop(); if (H.length) { H[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < H.length && H[l][0] < H[m][0]) m = l; if (r < H.length && H[r][0] < H[m][0]) m = r; if (m === i) break; [H[m], H[i]] = [H[i], H[m]]; i = m; } } return top; };
    while (H.length) { const [d, u] = pop(); if (u === t) break; if (d > dist[u]) continue; for (const [v, l] of ADJ[u]) if (d + l < dist[v]) { dist[v] = d + l; prev[v] = u; push([d + l, v]); } }
    if (!isFinite(dist[t])) return null; const P = []; for (let u = t; u >= 0; u = prev[u]) P.push(NODES[u]); return P.reverse();
  }
  const taxiPath = (from, to) => { const r = route(nearestNode(from[0], from[1]), nearestNode(to[0], to[1])); return [from, ...(r || []), to]; };

  /* ---------- Verkehr: Landung auf der langen Bahn, Start auf der anderen (Betriebsrichtung nach Westen) ---------- */
  const ARR = RW[0], DEP = RW[1] || RW[0];
  const dirW = (R) => (R.a[0] > R.b[0] ? { thr: R.a, u: R.u, far: R.b } : { thr: R.b, u: [-R.u[0], -R.u[1]], far: R.a });
  const LAND = dirW(ARR), TKO = dirW(DEP), GS = Math.tan(3 * Math.PI / 180);
  const glow = (hex, size) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: hex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.scale.set(size, size, 1); m.visible = false; return m; };
  const moving = [];
  function makePlane(type, liv) {
    const Md = MODELS[type], T = Md.T, g = new THREE.Group(); g.rotation.order = 'YXZ';
    const accMat = ACC.clone(); accMat.color.set(liv);
    const gear = new THREE.Mesh(Md.gear, BODY); g.add(new THREE.Mesh(Md.body, BODY), new THREE.Mesh(Md.acc, accMat), gear);
    const half = T.span / 2, wy = Md.yc - T.R * 0.5 + half * 0.06;
    const L = { red: glow(0xff3030, 2.2), green: glow(0x30ff60, 2.2), tail: glow(0xffffff, 1.8), beacon: glow(0xff2020, 3), strobeL: glow(0xffffff, 4), strobeR: glow(0xffffff, 4), land: glow(0xfff2d0, 26) };
    L.red.position.set(-half, wy, 0); L.green.position.set(half, wy, 0); L.tail.position.set(0, Md.yc + T.R * 0.3, -T.L / 2); L.beacon.position.set(0, Md.yc + T.R + 0.2, 0);
    L.strobeL.position.copy(L.red.position); L.strobeR.position.copy(L.green.position); L.land.position.set(0, T.gear * 0.6, T.L / 2 - 0.14 * T.L + 2);
    for (const s of Object.values(L)) g.add(s);
    scene.add(g); return { type, T, yc: Md.yc, liv, g, gear, L, accMat, x: 0, z: 0, y: 0, h: 0, pitch: 0, v: 0, t: 0 };
  }
  function drop(P) { scene.remove(P.g); P.accMat.dispose(); moving.splice(moving.indexOf(P), 1); }
  const freeStands = () => ST.filter((s) => !s.occ && !s.res), busyStands = () => ST.filter((s) => s.occ && !s.res);
  function spawnArrival(s0 = -9000) {
    const fr = freeStands(); if (!fr.length) return null; const st = fr[Math.floor(rnd() * fr.length)]; st.res = true;
    const P = makePlane(st.type, LIVERY[Math.floor(rnd() * LIVERY.length)]); P.phase = 'app'; P.s = s0; P.v = 72; P.stand = st; P.h = Math.atan2(LAND.u[0], LAND.u[1]); moving.push(P); return P;
  }
  function spawnDeparture() {
    const bs = busyStands(); if (!bs.length) return null; const st = bs[Math.floor(rnd() * bs.length)];
    st.occ = false; st.res = true; showStand(st, false);
    const P = makePlane(st.type, st.liv); P.phase = 'push'; P.stand = st; P.x = st.x; P.z = st.z; P.h = st.h; P.push = 0; P.v = 0; moving.push(P); return P;
  }
  const turn = (a, b, k) => { let d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a + d * Math.min(1, k); };
  function follow(P, dt, speed) {
    // entlang P.path fahren; true, wenn am Ende
    let rem = speed * dt; P.v = speed;
    while (rem > 0 && P.pi < P.path.length) { const q = P.path[P.pi], dx = q[0] - P.x, dz = q[1] - P.z, d = Math.hypot(dx, dz); if (d < 0.5) { P.pi++; continue; } const m = Math.min(rem, d); P.x += dx / d * m; P.z += dz / d * m; rem -= m; P.h = turn(P.h, Math.atan2(dx, dz), dt * 2.2); if (m === d) P.pi++; }
    return P.pi >= P.path.length;
  }
  let tArr = 6, tDep = 3, runwayBusy = null;
  function step(P, dt) {
    P.t += dt;
    if (P.phase === 'app' || P.phase === 'roll') {
      if (P.phase === 'app') { P.s += P.v * dt; const td = 320; let alt = Math.max(0, (td - P.s) * GS); if (alt < 14) alt = 14 * Math.pow(alt / 14, 1.6); P.y = alt; P.pitch = alt > 14 ? 0.04 : 0.04 + (1 - alt / 14) * 0.05; P.v = Math.max(66, P.v - dt * 0.4); if (alt <= 0.02) { P.phase = 'roll'; P.y = 0; } }
      else { P.v = Math.max(13, P.v - dt * 2.6); P.s += P.v * dt; P.pitch = Math.max(0, P.pitch - dt * 0.05); if (P.v <= 13.5 && P.s > 900) { const st = P.stand, nose = [Math.sin(st.h), Math.cos(st.h)], ent = [st.x - nose[0] * (P.T.L * 0.6 + 35), st.z - nose[1] * (P.T.L * 0.6 + 35)]; P.path = [...taxiPath([P.x + LAND.u[0] * 60, P.z + LAND.u[1] * 60], ent), [st.x, st.z]]; P.pi = 0; P.phase = 'taxi-in'; } }
      if (P.phase === 'app' || P.phase === 'roll') { P.x = LAND.thr[0] + LAND.u[0] * P.s; P.z = LAND.thr[1] + LAND.u[1] * P.s; P.h = Math.atan2(LAND.u[0], LAND.u[1]); }
    } else if (P.phase === 'taxi-in') {
      const last = P.pi >= P.path.length - 1; if (follow(P, dt, last ? 3 : 11)) { const st = P.stand; st.occ = true; st.res = false; st.liv = P.liv; showStand(st, true); drop(P); return; }
    } else if (P.phase === 'push') {
      if (P.t < 2) return; const d = dt * 2.6; P.push += d; P.x -= Math.sin(P.h) * d; P.z -= Math.cos(P.h) * d;
      if (P.push > P.T.L * 0.5 + 28) { P.stand.res = false; const hold = [TKO.thr[0] - TKO.u[0] * 5, TKO.thr[1] - TKO.u[1] * 5]; P.path = taxiPath([P.x, P.z], hold); P.path.pop(); P.pi = 0; P.phase = 'taxi-out'; }
    } else if (P.phase === 'taxi-out') {
      if (follow(P, dt, 11)) P.phase = 'hold';
    } else if (P.phase === 'hold') {
      if (!runwayBusy) { runwayBusy = P; P.path = [[TKO.thr[0] + TKO.u[0] * 20, TKO.thr[1] + TKO.u[1] * 20], [TKO.thr[0] + TKO.u[0] * 60, TKO.thr[1] + TKO.u[1] * 60]]; P.pi = 0; P.phase = 'lineup'; }
    } else if (P.phase === 'lineup') {
      if (follow(P, dt, 6)) { P.phase = 'tko'; P.t = 0; P.s = 60; P.v = 5; }
    } else if (P.phase === 'tko') {
      if (P.t < 2.5) return; P.v = Math.min(95, P.v + dt * (P.y > 0 ? 1.2 : 2.4)); P.s += P.v * dt;
      if (P.v > 74 || P.y > 0) { P.pitch = Math.min(0.17, P.pitch + dt * 0.05); if (P.pitch > 0.07) P.y += P.v * Math.sin(P.pitch * 0.85) * dt; }
      P.x = TKO.thr[0] + TKO.u[0] * P.s; P.z = TKO.thr[1] + TKO.u[1] * P.s; P.h = Math.atan2(TKO.u[0], TKO.u[1]);
      if (P.y > 60 && runwayBusy === P) runwayBusy = null; if (P.y > 1400 || P.s > 16000) { if (runwayBusy === P) runwayBusy = null; drop(P); return; }
    }
  }
  function update(dt, night = 0, now = 0) {
    dt = Math.min(dt, 0.1);
    if ((tArr -= dt) <= 0) { tArr = 38 + rnd() * 22; if (moving.filter((p) => p.phase === 'app' || p.phase === 'roll').length < 3) spawnArrival(); }
    if ((tDep -= dt) <= 0) { tDep = 40 + rnd() * 25; if (moving.filter((p) => /push|taxi-out|hold|lineup|tko/.test(p.phase)).length < 3) spawnDeparture(); }
    for (const P of moving.slice()) {
      step(P, dt); if (!moving.includes(P)) continue;
      P.accMat.emissiveIntensity = ACC.emissiveIntensity; P.g.position.set(P.x, P.y, P.z); P.g.rotation.y = P.h; P.g.rotation.x = -P.pitch; P.gear.visible = P.y < 150 || P.phase === 'app';
      const on = night > 0.15, L = P.L, blink = (now * 1000) % 1200;
      L.red.visible = L.green.visible = L.tail.visible = on; L.beacon.visible = on && blink < 150; L.strobeL.visible = L.strobeR.visible = on && blink > 600 && blink < 680;
      L.land.visible = on && /app|roll|tko|lineup/.test(P.phase); L.land.scale.setScalar(P.phase === 'app' || P.phase === 'tko' ? 26 : 12);
    }
  }
  spawnArrival(-2600);   // gleich zu Beginn ein Flugzeug im Endanflug
  out.update = update; out.spawnArrival = spawnArrival; out.spawnDeparture = spawnDeparture;
  out.stats = () => ({ runways: RW.map((r) => r.ref), stands: ST.length, parked: ST.filter((s) => s.occ).length, moving: moving.map((p) => p.phase + ':' + p.type), lights, nodes: NODES.length, pos: moving.map((p) => [Math.round(p.x), Math.round(p.y), Math.round(p.z)]) });
  out.planes = moving; out.stands = ST; out.land = LAND; out.tko = TKO;
  return out;
}
