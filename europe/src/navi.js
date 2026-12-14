// Navi für die Europe Edition: Straßen- und Ortssuche mit Vorschlägen, Karte zum Antippen, Route über das echte Straßennetz,
// Abbiegehinweise, leuchtende Spur auf der Straße, Zielsäule, Minikarte und Standortmarke unter dem Auto.
// Daten: data/<stadt>/nav.json (tools/bake-nav.mjs) – © OpenStreetMap-Mitwirkende (ODbL).
export async function createNavi({ THREE, scene, D, city, CHUNKED, car, view, places = [], sights = [], camera = null, onTour = null }) {
  const $ = (id) => document.getElementById(id);
  let N = null;
  try { N = await (await fetch(CHUNKED ? `data/${city}/nav.json` : `data/${city}.nav.json`)).json(); } catch (e) { console.warn('Navi: kein Straßennetz', e); }
  const HALF = D.half;

  /* ---------- Graph ---------- */
  const X = [], Z = [], Y = [], adj = [], keyOf = new Map(), edgeName = [];
  const node = (x, z, y) => { const k = Math.round(x * 2) + ',' + Math.round(z * 2); let i = keyOf.get(k); if (i === undefined) { i = X.length; keyOf.set(k, i); X.push(x); Z.push(z); Y.push(y); adj.push([]); } return i; };
  const COST = [1, 1, 1.1, 1.45, 2.2];
  const segs = [];   // für "nächste Straße": [a, b, wayIdx]
  if (N) N.w.forEach((w, wi) => {
    let prev = -1;
    for (let i = 2; i + 2 < w.length; i += 3) { const n = node(w[i], w[i + 1], w[i + 2]); if (prev >= 0 && prev !== n) { const l = Math.hypot(X[n] - X[prev], Z[n] - Z[prev]), c = l * COST[w[1]]; adj[prev].push(n, c, wi); adj[n].push(prev, c, wi); segs.push(prev, n, wi); } prev = n; }
  });
  // Zusammenhang: Start/Ziel immer ins größte Netz legen
  const comp = new Int32Array(X.length).fill(-1); let mainComp = 0;
  { let best = 0; for (let s = 0, c = 0; s < X.length; s++) { if (comp[s] >= 0) continue; let n = 0; const st = [s]; comp[s] = c; while (st.length) { const q = st.pop(); n++; const a = adj[q]; for (let j = 0; j < a.length; j += 3) if (comp[a[j]] < 0) { comp[a[j]] = c; st.push(a[j]); } } if (n > best) { best = n; mainComp = c; } c++; } }
  const CELL = 60, sgrid = new Map();
  for (let i = 0; i < segs.length; i += 3) { const a = segs[i], b = segs[i + 1]; for (let x = Math.floor(Math.min(X[a], X[b]) / CELL); x <= Math.floor(Math.max(X[a], X[b]) / CELL); x++) for (let z = Math.floor(Math.min(Z[a], Z[b]) / CELL); z <= Math.floor(Math.max(Z[a], Z[b]) / CELL); z++) { const k = x + ',' + z; (sgrid.get(k) || sgrid.set(k, []).get(k)).push(i); } }
  // Nächster Punkt auf einer Straße (im Hauptnetz, wenn möglich)
  function nearest(x, z, onlyMain = true) {   // onlyMain: true = Hauptnetz, false = egal, Zahl = dieses Teilnetz
    const want = onlyMain === true ? mainComp : onlyMain === false ? -1 : onlyMain;
    let best = null;
    for (let r = 0; r < (want < 0 ? 14 : 140) && !best; r++) {
      const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
      for (let ix = gx - r; ix <= gx + r; ix++) for (let iz = gz - r; iz <= gz + r; iz++) {
        if (Math.max(Math.abs(ix - gx), Math.abs(iz - gz)) !== r) continue;
        for (const i of sgrid.get(ix + ',' + iz) || []) {
          const a = segs[i], b = segs[i + 1]; if (want >= 0 && comp[a] !== want) continue;
          const dx = X[b] - X[a], dz = Z[b] - Z[a], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - X[a]) * dx + (z - Z[a]) * dz) / l2)), px = X[a] + t * dx, pz = Z[a] + t * dz, d = Math.hypot(x - px, z - pz);
          if (!best || d < best.d) best = { a, b, t, x: px, z: pz, y: Y[a] + (Y[b] - Y[a]) * t, d, w: segs[i + 2] };
        }
      }
      if (best && r > 0) break;
    }
    return best;
  }
  const nameOfWay = (wi) => (wi >= 0 && N.w[wi][0] >= 0 ? N.names[N.w[wi][0]] : '');

  /* ---------- Routensuche (A*) ---------- */
  function astar(starts, goals, gx, gz) {
    const n = X.length, g = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), via = new Int32Array(n).fill(-1), done = new Uint8Array(n), goalCost = new Map(goals.map(([i, c]) => [i, c]));
    const heap = [], push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    const h = (i) => Math.hypot(X[i] - gx, Z[i] - gz);
    for (const [i, c] of starts) { if (c < g[i]) { g[i] = c; push(i, c + h(i)); } }
    let bestEnd = -1, bestCost = Infinity;
    while (heap.length) {
      const [f, i] = pop(); if (done[i]) continue; done[i] = 1; if (f >= bestCost) break;
      if (goalCost.has(i)) { const c = g[i] + goalCost.get(i); if (c < bestCost) { bestCost = c; bestEnd = i; } }
      const a = adj[i]; for (let j = 0; j < a.length; j += 3) { const o = a[j], c = g[i] + a[j + 1]; if (c < g[o]) { g[o] = c; from[o] = i; via[o] = a[j + 2]; push(o, c + h(o)); } }
    }
    if (bestEnd < 0) return null;
    const ids = [], ways = []; for (let i = bestEnd; i >= 0; i = from[i]) { ids.push(i); ways.push(via[i]); }
    return { ids: ids.reverse(), ways: ways.reverse() };
  }
  function route(fx, fz, tx, tz) {
    // Ziel zuerst: im Teilnetz des Ziels suchen (z. B. andere Rheinseite ohne Brücke im Ausschnitt)
    const B = nearest(tx, tz, false); if (!B) return null; const A = nearest(fx, fz, comp[B.a]); if (!A) return null;
    const cl = (p, i) => Math.hypot(X[i] - p.x, Z[i] - p.z);
    const pts = [[fx, fz, car.y]], names = [nameOfWay(A.w)];
    if (A.w === B.w && Math.abs(A.a - B.a) + Math.abs(A.b - B.b) === 0) { pts.push([A.x, A.z, A.y], [B.x, B.z, B.y]); names.push(nameOfWay(A.w), nameOfWay(B.w)); }
    else {
      const r = astar([[A.a, cl(A, A.a)], [A.b, cl(A, A.b)]], [[B.a, cl(B, B.a)], [B.b, cl(B, B.b)]], B.x, B.z); if (!r) return null;
      pts.push([A.x, A.z, A.y]); names.push(nameOfWay(A.w));
      r.ids.forEach((i, k) => { pts.push([X[i], Z[i], Y[i]]); names.push(k ? nameOfWay(r.ways[k]) : nameOfWay(A.w)); });
      pts.push([B.x, B.z, B.y]); names.push(nameOfWay(B.w));
    }
    // doppelte Punkte entfernen
    const P = [], NM = []; pts.forEach((p, i) => { if (!P.length || Math.hypot(p[0] - P[P.length - 1][0], p[1] - P[P.length - 1][1]) > 0.3) { P.push(p); NM.push(names[i]); } });
    const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    return { pts: P, names: NM, cum, len: cum[cum.length - 1], end: [B.x, B.z, B.y], maneuvers: maneuvers(P, NM, cum) };
  }
  // Abbiegehinweise: Richtungswechsel über rund 15 m vor und nach einem Punkt
  function maneuvers(P, NM, cum) {
    const at = (s) => { let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const t = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t]; };
    const out = []; let lastS = -1e9;
    for (let i = 1; i < P.length - 1; i++) {
      const s = cum[i]; if (s < 8 || cum[cum.length - 1] - s < 8) continue;
      const a = at(Math.max(0, s - 15)), b = at(Math.min(cum[cum.length - 1], s + 15));
      const h1 = Math.atan2(P[i][0] - a[0], P[i][1] - a[1]), h2 = Math.atan2(b[0] - P[i][0], b[1] - P[i][1]); let d = h2 - h1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      const deg = d * 180 / Math.PI, newName = NM[i + 1] && NM[i + 1] !== NM[i];
      if (Math.abs(deg) < 30 && !(newName && Math.abs(deg) > 12)) continue;
      if (s - lastS < 25 && out.length) { out[out.length - 1] = mk(s, deg, NM[i + 1] || NM[i]); lastS = s; continue; }
      out.push(mk(s, deg, NM[i + 1] || NM[i])); lastS = s;
    }
    out.push({ s: cum[cum.length - 1], dir: 'ziel', text: 'Ziel erreicht', name: '' });
    return out;
  }
  // Drehrichtung: Winkel in Weltkoordinaten (x nach rechts von Norden aus gesehen) -> links/rechts aus Fahrersicht
  function mk(s, deg, name) {
    const a = Math.abs(deg), right = deg < 0;   // heading = atan2(dx, dz); Abnahme = Drehung nach rechts (aus Fahrersicht in diesem Koordinatensystem)
    const dir = a > 120 ? 'wenden' : a > 55 ? (right ? 'rechts' : 'links') : a > 12 ? (right ? 'leicht rechts' : 'leicht links') : 'geradeaus';
    const verb = dir === 'wenden' ? 'Wenden' : dir === 'geradeaus' ? 'Geradeaus' : dir.startsWith('leicht') ? (right ? 'Leicht rechts halten' : 'Leicht links halten') : (right ? 'Rechts abbiegen' : 'Links abbiegen');
    return { s, dir, text: verb, name };
  }

  /* ---------- Suche ---------- */
  const norm = (s) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/straße|strasse|str\.?(?=\s|$)/g, 'str').replace(/[^a-z0-9]+/g, ' ').trim();
  const entries = [];
  if (N) {
    const byName = new Map();
    for (let i = 0; i < segs.length; i += 3) { const nm = nameOfWay(segs[i + 2]); if (!nm) continue; const a = segs[i], b = segs[i + 1], l = Math.hypot(X[b] - X[a], Z[b] - Z[a]); (byName.get(nm) || byName.set(nm, []).get(nm)).push([(X[a] + X[b]) / 2, (Z[a] + Z[b]) / 2, l]); }
    for (const [nm, list] of byName) {
      // gleiche Namen, die weit auseinander liegen, sind verschiedene Straßen
      const groups = [];
      for (const q of list) { const hit = groups.filter((gr) => gr.pts.some((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 400)); if (!hit.length) groups.push({ pts: [q] }); else { const g = hit[0]; g.pts.push(q); for (const o of hit.slice(1)) { g.pts.push(...o.pts); groups.splice(groups.indexOf(o), 1); } } }
      for (const g of groups) { let sx = 0, sz = 0, L = 0; for (const p of g.pts) { sx += p[0] * p[2]; sz += p[1] * p[2]; L += p[2]; } sx /= L || 1; sz /= L || 1; let best = g.pts[0], bd = 1e9; for (const p of g.pts) { const d = Math.hypot(p[0] - sx, p[1] - sz); if (d < bd) { bd = d; best = p; } } entries.push({ name: nm, x: best[0], z: best[1], len: L, kind: 'street', key: norm(nm) }); }
    }
  }
  for (const p of places) if (!sights.some((g) => Math.hypot(g.x - p.x, g.z - p.z) < 60)) entries.push({ ...p, key: norm(p.name) });
  for (const g of sights) entries.push({ ...g, kind: 'sight', key: norm(g.name + ' ' + (g.desc || '').slice(0, 0)), len: 2000 });
  const dirName = (dx, dz) => { const a = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360; return ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'][Math.round(a / 45) % 8]; };
  const fmtDist = (m) => m < 950 ? Math.max(10, Math.round(m / 10) * 10) + ' m' : (m / 1000).toFixed(m < 9500 ? 1 : 0).replace('.', ',') + ' km';
  function search(q) {
    const nq = norm(q); if (!nq) return [];
    const words = nq.split(' ');
    const scored = [];
    for (const e of entries) {
      let sc = 0; const k = e.key;
      if (k === nq) sc = 100; else if (k.startsWith(nq)) sc = 80; else if (k.split(' ').some((w) => w.startsWith(nq))) sc = 65; else if (k.includes(nq)) sc = 50;
      else if (words.every((w) => k.includes(w))) sc = 40;
      else { let j = 0; for (const ch of k) if (ch === nq[j]) j++; if (j === nq.length && nq.length >= 3) sc = 20; }
      if (!sc) continue;
      const d = Math.hypot(e.x - car.x, e.z - car.z); sc += (e.kind !== 'street' ? 6 : 0) - Math.min(8, d / 800) + Math.min(4, e.len ? e.len / 300 : 0);
      scored.push({ e, sc, d });
    }
    return scored.sort((a, b) => b.sc - a.sc).slice(0, 8);
  }

  /* ---------- 3D: Spur auf der Straße, Zielsäule, Standortmarke ---------- */
  const SPUR = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); x.fillStyle = 'rgba(40,170,255,0.55)'; x.fillRect(0, 0, 64, 128); x.fillStyle = 'rgba(255,255,255,0.95)'; x.beginPath(); x.moveTo(32, 18); x.lineTo(56, 52); x.lineTo(46, 60); x.lineTo(32, 40); x.lineTo(18, 60); x.lineTo(8, 52); x.closePath(); x.fill(); x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(0, 0, 5, 128); x.fillRect(59, 0, 5, 128); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
  const spurMat = new THREE.MeshBasicMaterial({ map: SPUR, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const spur = new THREE.Mesh(new THREE.BufferGeometry(), spurMat); spur.frustumCulled = false; spur.renderOrder = 4; spur.visible = false; scene.add(spur);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 260, 24, 1, true).translate(0, 130, 0), new THREE.MeshBasicMaterial({ color: 0x38c6ff, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  const goalRing = new THREE.Mesh(new THREE.RingGeometry(5, 7, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x38c6ff, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beam.visible = goalRing.visible = false; beam.frustumCulled = goalRing.frustumCulled = false; scene.add(beam, goalRing);
  // Standortmarke: blauer Punkt mit Richtungspfeil und pulsierendem Ring auf dem Boden unter dem Auto
  const puck = new THREE.Group();
  { const disc = new THREE.Mesh(new THREE.CircleGeometry(3.2, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a8cff, transparent: true, opacity: 0.35, depthWrite: false, fog: false }));
    const edge = new THREE.Mesh(new THREE.RingGeometry(3.0, 3.4, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
    const arrow = new THREE.Shape([[0, 5.2], [2.2, 1.6], [0, 2.6], [-2.2, 1.6]].map(([a, b]) => new THREE.Vector2(a, b)));
    const arr = new THREE.Mesh(new THREE.ShapeGeometry(arrow).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a8cff, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    const pulse = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a8cff, transparent: true, opacity: 0.6, depthWrite: false, fog: false }));
    puck.add(disc, edge, arr, pulse); puck.userData.pulse = pulse; for (const m of puck.children) { m.renderOrder = 6; m.frustumCulled = false; } scene.add(puck); }

  // Stecknadeln über den Sehenswürdigkeiten (anklickbar)
  const pins = [];
  for (const g of sights) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.fillStyle = '#ff9f1c'; x.beginPath(); x.moveTo(64, 124); x.lineTo(40, 84); x.lineTo(88, 84); x.fill(); x.beginPath(); x.arc(64, 56, 50, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 56, 41, 0, 7); x.fill();
    x.font = '52px "Segoe UI Emoji","Apple Color Emoji",system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(g.icon || '⭐', 64, 60);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, fog: false, transparent: true })); sp.center.set(0.5, 0); sp.position.set(g.x, 32, g.z); sp.scale.set(14, 14, 1); sp.renderOrder = 20; sp.userData.sight = g; scene.add(sp); pins.push(sp);
  }
  if (camera && pins.length) {
    const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); let down = null;
    addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    addEventListener('pointerup', (e) => { if (!down || e.target.id !== 'gl' || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; v2.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(v2, camera); const hit = ray.intersectObjects(pins.filter((p) => p.visible))[0]; if (hit) openSight(hit.object.userData.sight); });
  }
  let R = null, dest = null, prog = 0, rerouteT = 0, spurT = 0, arrived = 0;
  function buildSpur() {
    if (!R || R.pts.length < 2) { spur.visible = false; return; }   // Ziel liegt auf dem Startpunkt
    const P = R.pts, cum = R.cum, s0 = prog, W = 1.7, pos = [], uv = [], idx = [];
    let i = 1; while (i < P.length - 1 && cum[i] < s0) i++;
    const t0 = (s0 - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), first = [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t0, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t0, P[i - 1][2] + (P[i][2] - P[i - 1][2]) * t0];
    const Q = [first, ...P.slice(i)], S = [s0, ...cum.slice(i)];
    for (let k = 0; k < Q.length; k++) {
      const a = Q[Math.max(0, k - 1)], b = Q[Math.min(Q.length - 1, k + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const y = (Q[k][2] || 0) + 0.32; pos.push(Q[k][0] - dz * W, y, Q[k][1] + dx * W, Q[k][0] + dz * W, y, Q[k][1] - dx * W); uv.push(0, S[k] / 3.4, 1, S[k] / 3.4);
      if (k) { const o = (k - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    spur.geometry.dispose(); spur.geometry = g; spur.visible = true;
  }
  function project(x, z) {   // Fortschritt auf der Route (nur in der Nähe des bisherigen Standes suchen)
    let best = { d: 1e9, s: prog }; const P = R.pts, cum = R.cum;
    for (let i = 1; i < P.length; i++) { if (cum[i] < prog - 60 || cum[i - 1] > prog + 250) continue; const a = P[i - 1], b = P[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), d = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); if (d < best.d) best = { d, s: cum[i - 1] + t * Math.sqrt(l2) }; }
    return best;
  }
  function setDest(e) {
    dest = e; prog = 0; arrived = 0; R = route(car.x, car.z, e.x, e.z);
    if (!R) { toast('Keine Route gefunden'); dest = null; return; }
    beam.position.set(R.end[0], R.end[2], R.end[1]); goalRing.position.set(R.end[0], R.end[2] + 0.35, R.end[1]); beam.visible = goalRing.visible = true;
    buildSpur(); remember(e); closePanel(); updCard();
  }
  function clearDest() { dest = R = null; spur.visible = beam.visible = goalRing.visible = false; $('navcard').hidden = true; }

  /* ---------- Oberfläche ---------- */
  const ui = document.createElement('div');
  ui.innerHTML = `
  <button id="navbtn" title="Navi (N)"><span>🧭</span> Wohin?</button>
  <div id="navcard" hidden><div id="navarrow"></div><div id="navtxt"><b id="navdist"></b><span id="navinstr"></span><small id="naveta"></small></div><button id="navstop" title="Route beenden">✕</button></div>
  <canvas id="minimap" width="340" height="340"></canvas>
  <div id="navpanel" hidden><div id="navbox">
    <div id="navhead"><input id="navq" type="search" autocomplete="off" spellcheck="false" placeholder="Straße oder Ort eingeben, z. B. Königsallee"><button id="navclose" title="Schließen (Esc)">✕</button></div>
    <div id="navsights"></div>
    <ul id="navlist"></ul>
    <div id="navmapwrap"><canvas id="navmap"></canvas><div id="navmaphint">Tippe auf die Karte, um dort hinzufahren · Mausrad/zwei Finger: Zoom · Ziehen: verschieben</div></div>
  </div></div>
  <div id="navtoast" hidden></div>
  <div id="sightmodal" hidden><div id="sightbox"><button id="sightclose" title="Schließen (Esc)">✕</button><div id="sightimg"></div><div id="sightbody"><small id="sighthere"></small><h2 id="sightname"></h2><p id="sightdesc"></p><div id="sightbtns"><button id="sightgo">🧭 Hinfahren</button><button id="sightback">Zurück</button></div><small id="sightcredit"></small></div></div></div>`;
  document.body.append(...ui.children);
  const q = $('navq'), list = $('navlist'), panel = $('navpanel');
  let sel = 0, results = [];
  const recent = () => { try { return JSON.parse(localStorage.getItem('eu-navi-' + city) || '[]'); } catch (e) { return []; } };
  function remember(e) { if (!e.name) return; const r = recent().filter((x) => x.name !== e.name); r.unshift({ name: e.name, x: Math.round(e.x), z: Math.round(e.z), kind: e.kind }); try { localStorage.setItem('eu-navi-' + city, JSON.stringify(r.slice(0, 6))); } catch (err) {} }
  const icon = (e) => e.icon || ICON[e.kind] || '📍';
  const ICON = { sight: '⭐', street: '🛣️', church: '⛪', tower: '🗼', recent: '🕘', map: '📍', bridge: '🌉' };
  function render() {
    const v = q.value.trim();
    results = v ? search(v).map((r) => r.e) : recent().map((r) => ({ ...r, kind: 'recent' }));
    sel = Math.min(sel, Math.max(0, results.length - 1));
    list.innerHTML = '';
    renderTiles(!v);
    if (!v && !results.length) { list.innerHTML = '<li class="empty">Tippe die ersten Buchstaben einer Straße – Vorschläge erscheinen sofort.</li>'; return; }
    if (v && !results.length) { list.innerHTML = '<li class="empty">Nichts gefunden. Prüfe die Schreibweise oder tippe auf die Karte.</li>'; return; }
    if (!v) { const h = document.createElement('li'); h.className = 'hdr'; h.textContent = 'Zuletzt'; list.append(h); }
    results.forEach((e, i) => {
      const li = document.createElement('li'), d = Math.hypot(e.x - car.x, e.z - car.z);
      li.className = i === sel ? 'on' : ''; li.innerHTML = `<i>${icon(e)}</i><span>${hl(e.name, v)}</span><em>${fmtDist(d)} · ${dirName(e.x - car.x, e.z - car.z)}</em>`;
      li.addEventListener('pointerdown', (ev) => { ev.preventDefault(); e.kind === 'sight' ? openSight(e) : setDest(e); }); li.addEventListener('pointerenter', () => { sel = i; for (const [j, el] of [...list.querySelectorAll('li:not(.hdr)')].entries()) el.className = j === sel ? 'on' : ''; });
      list.append(li);
    });
  }
  // Sehenswürdigkeiten als Bildkacheln (nächste zuerst), solange nichts getippt ist
  const tiles = $('navsights');
  function renderTiles(show) {
    tiles.hidden = !show || !sights.length; if (tiles.hidden) return;
    const arr = sights.map((g) => ({ g, d: Math.hypot(g.x - car.x, g.z - car.z) })).sort((a, b) => a.d - b.d);
    tiles.innerHTML = '<div class="hdr">Sehenswürdigkeiten</div><div class="row"></div>' + (onTour ? '<div class="tourbtns">' + (D.era ? '<button data-t="heli">🎈 Ballonfahrt</button><button data-t="ship">⛵ Rheinfahrt</button>' : '<button data-t="heli">🚁 Rundflug</button><button data-t="ship">🚢 Schiffstour</button>') + ((D.streams || []).some((w) => /Düssel/.test(w.n)) ? '<button data-t="duessel">🛶 Düsselfahrt</button>' : '') + (city === 'duesseldorf' ? '<button data-t="altstadt">🚶 Altstadt-Tour</button>' : '') + '</div>' : ''); const row = tiles.querySelector('.row'); for (const b of tiles.querySelectorAll('[data-t]')) b.addEventListener('click', () => { closePanel(); onTour(b.dataset.t); });
    for (const { g, d } of arr) { const b = document.createElement('button'); b.className = 'tile'; if (g.img) b.style.backgroundImage = 'linear-gradient(180deg,rgba(0,0,0,0) 35%,rgba(0,0,0,.85)),url("' + g.img.replace(/"/g, '%22') + '")'; b.innerHTML = '<i>' + esc(g.icon || '⭐') + '</i><b>' + esc(g.name) + '</b><em>' + fmtDist(d) + '</em>'; b.addEventListener('click', () => openSight(g)); row.append(b); }
  }
  // Infokarte zu einer Sehenswürdigkeit: großes Bild, Text, Hinfahren
  const modal = $('sightmodal'); let cur = null;
  function openSight(g, here = false) {
    cur = g; modal.hidden = false; $('sightname').textContent = (g.icon ? g.icon + ' ' : '') + g.name; $('sightdesc').textContent = g.desc || 'Noch keine Beschreibung.';
    $('sighthere').textContent = here ? '🏁 Du bist da!' : fmtDist(Math.hypot(g.x - car.x, g.z - car.z)) + ' entfernt · ' + dirName(g.x - car.x, g.z - car.z);
    const im = $('sightimg'); im.innerHTML = ''; im.hidden = !g.img; if (g.img) { const i = new Image(); i.alt = g.name; i.referrerPolicy = 'no-referrer'; i.src = g.img; i.onerror = () => (im.hidden = true); im.append(i); }
    $('sightcredit').innerHTML = g.credit ? esc(g.credit) + (g.page ? ' <a href="' + esc(g.page) + '" target="_blank" rel="noopener">Dateiseite</a>' : '') : g.img ? 'Bild: <a href="' + esc(g.page || g.img) + '" target="_blank" rel="noopener">Wikimedia Commons</a> (Urheber und Lizenz auf der Dateiseite)' : '';
    $('sightgo').hidden = here; setTimeout(() => (here ? $('sightback') : $('sightgo')).focus(), 30);
  }
  function closeSight() { modal.hidden = true; cur = null; if (document.activeElement && modal.contains(document.activeElement)) document.activeElement.blur(); }
  $('sightgo').addEventListener('click', () => { const g = cur; closeSight(); setDest(g); });
  $('sightback').addEventListener('click', closeSight); $('sightclose').addEventListener('click', closeSight);
  modal.addEventListener('pointerdown', (e) => { if (e.target === modal) closeSight(); e.stopPropagation(); });
  modal.addEventListener('keydown', (e) => { if (modal.hidden) return; e.stopPropagation(); if (e.key === 'Escape') closeSight(); });
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function hl(name, v) { if (!v) return esc(name); const i = name.toLowerCase().indexOf(v.toLowerCase()); return i < 0 ? esc(name) : esc(name.slice(0, i)) + '<b>' + esc(name.slice(i, i + v.length)) + '</b>' + esc(name.slice(i + v.length)); }
  q.addEventListener('input', () => { sel = 0; render(); });
  q.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'ArrowDown') { sel = Math.min(results.length - 1, sel + 1); render(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); render(); e.preventDefault(); }
    else if (e.key === 'Enter') { const r = results[sel]; if (r) r.kind === 'sight' ? openSight(r) : setDest(r); }
    else if (e.key === 'Escape') closePanel();
  });
  function openPanel() { panel.hidden = false; q.value = ''; sel = 0; render(); mapView = { cx: car.x, cz: car.z, s: 0.25 }; drawBig(); setTimeout(() => q.focus(), 30); }
  function closePanel() { panel.hidden = true; q.blur(); }
  $('navbtn').addEventListener('click', () => (panel.hidden ? openPanel() : closePanel()));
  $('navclose').addEventListener('click', closePanel);
  panel.addEventListener('pointerdown', (e) => { if (e.target === panel) closePanel(); e.stopPropagation(); });
  $('navstop').addEventListener('click', (e) => { e.stopPropagation(); clearDest(); toast('Route beendet'); });
  addEventListener('keydown', (e) => { if (e.target === q || !modal.hidden) return; if (e.code === 'KeyN') { e.preventDefault(); panel.hidden ? openPanel() : closePanel(); } else if (e.code === 'Escape' && !panel.hidden) closePanel(); });
  let toastT = null; function toast(t) { const el = $('navtoast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (el.hidden = true), 2600); }

  /* ---------- Kartengrundlage (einmal gezeichnet) ---------- */
  const PX = Math.min(1 / 3, 4096 / (2 * (HALF + 200))), SIZE = Math.ceil(2 * (HALF + 200) * PX), base = document.createElement('canvas'); base.width = base.height = SIZE;
  { const x = base.getContext('2d'), T = (v) => (v + HALF + 200) * PX;
    x.fillStyle = '#e9e4da'; x.fillRect(0, 0, SIZE, SIZE);
    const poly = (p, col) => { x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(T(q[0]), T(q[1])) : x.moveTo(T(q[0]), T(q[1])))); x.closePath(); x.fillStyle = col; x.fill(); };
    for (const g of D.green || []) if (g.p && g.p.length > 2) poly(g.p, g.k === 3 ? '#ddd5c6' : g.k === 1 ? '#b5d39a' : '#c8e2ad');
    for (const w of D.water || []) if (w.p) poly(w.p, '#9ccbea');
    x.lineCap = x.lineJoin = 'round';
    if (N) for (const pass of [0, 1]) for (const w of N.w) { const c = w[1]; if (c === 4) continue; x.beginPath(); for (let i = 2; i + 2 < w.length; i += 3) (i === 2 ? x.moveTo : x.lineTo).call(x, T(w[i]), T(w[i + 1])); const width = [5, 4, 2.6, 1.6][c] || 1.4; if (pass === 0) { x.lineWidth = width + 1.4; x.strokeStyle = c <= 1 ? '#c9a24a' : '#b9b2a6'; } else { x.lineWidth = width; x.strokeStyle = c === 0 ? '#ffc94d' : c === 1 ? '#ffe39a' : '#ffffff'; } x.stroke(); }
  }
  const toBase = (v) => (v + HALF + 200) * PX;

  /* ---------- Minikarte (dreht mit dem Auto) ---------- */
  const mm = $('minimap'), mctx = mm.getContext('2d');
  function drawMini() {
    const S = mm.width, r = S / 2, range = 260 + Math.min(260, Math.abs(car.v) * 8), s = r / range, yaw = car.h;
    mctx.save(); mctx.clearRect(0, 0, S, S); mctx.beginPath(); mctx.arc(r, r, r - 2, 0, Math.PI * 2); mctx.clip();
    mctx.translate(r, r); mctx.rotate(Math.PI + yaw); mctx.scale(s / PX, s / PX); mctx.translate(-toBase(car.x), -toBase(car.z)); mctx.drawImage(base, 0, 0);
    if (R) { mctx.lineCap = mctx.lineJoin = 'round'; for (const [w, c] of [[12, '#0b4f8a'], [7, '#38c6ff']]) { mctx.beginPath(); let first = true; for (let i = 0; i < R.pts.length; i++) { if (R.cum[i] < prog - 2) continue; const p = R.pts[i]; first ? mctx.moveTo(toBase(p[0]), toBase(p[1])) : mctx.lineTo(toBase(p[0]), toBase(p[1])); first = false; } mctx.lineWidth = w / (s / PX) ; mctx.strokeStyle = c; mctx.stroke(); }
      mctx.beginPath(); mctx.arc(toBase(R.end[0]), toBase(R.end[1]), 9 / (s / PX), 0, 7); mctx.fillStyle = '#ff3b5c'; mctx.fill(); mctx.lineWidth = 3 / (s / PX); mctx.strokeStyle = '#fff'; mctx.stroke(); }
    mctx.restore();
    // Auto in der Mitte, Nordpfeil am Rand
    mctx.save(); mctx.translate(r, r); mctx.beginPath(); mctx.moveTo(0, -14); mctx.lineTo(10, 11); mctx.lineTo(0, 5); mctx.lineTo(-10, 11); mctx.closePath(); mctx.fillStyle = '#1a8cff'; mctx.fill(); mctx.lineWidth = 3; mctx.strokeStyle = '#fff'; mctx.stroke();
    mctx.restore();
    // Norden (Weltrichtung -z) nach der Kartendrehung um PI + yaw
    mctx.save(); mctx.translate(r, r); const ang = Math.PI + yaw, kx = Math.sin(ang) * (r - 17), ky = -Math.cos(ang) * (r - 17);
    mctx.beginPath(); mctx.arc(kx, ky, 13, 0, 7); mctx.fillStyle = '#1d1a2a'; mctx.fill(); mctx.fillStyle = '#fff'; mctx.font = 'bold 16px system-ui'; mctx.textAlign = 'center'; mctx.textBaseline = 'middle'; mctx.fillText('N', kx, ky + 1); mctx.restore();
    mctx.beginPath(); mctx.arc(r, r, r - 2, 0, Math.PI * 2); mctx.lineWidth = 4; mctx.strokeStyle = 'rgba(255,255,255,.85)'; mctx.stroke();
  }

  /* ---------- Große Karte im Navi (Antippen = Ziel) ---------- */
  const big = $('navmap'), bctx = big.getContext('2d'); let mapView = { cx: 0, cz: 0, s: 0.25 };   // s = Bildpunkte je Meter
  function drawBig(cv = big, view = mapView) { const big = cv, bctx = cv.getContext('2d'), mapView = view;
    const w = big.clientWidth, h = big.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!w || !h) return; if (big.width !== Math.round(w * dpr)) { big.width = Math.round(w * dpr); big.height = Math.round(h * dpr); }
    const s = mapView.s * dpr; bctx.setTransform(1, 0, 0, 1, 0, 0); bctx.fillStyle = '#cfc9bd'; bctx.fillRect(0, 0, big.width, big.height);
    bctx.save(); bctx.translate(big.width / 2, big.height / 2); bctx.scale(s / PX, s / PX); bctx.translate(-toBase(mapView.cx), -toBase(mapView.cz)); bctx.imageSmoothingEnabled = true; bctx.drawImage(base, 0, 0);
    if (R) { bctx.lineCap = bctx.lineJoin = 'round'; bctx.beginPath(); R.pts.forEach((p, i) => (i ? bctx.lineTo(toBase(p[0]), toBase(p[1])) : bctx.moveTo(toBase(p[0]), toBase(p[1])))); bctx.lineWidth = 6 * dpr / (s / PX); bctx.strokeStyle = '#1a8cff'; bctx.stroke(); }
    bctx.restore();
    const W2 = (x, z) => [big.width / 2 + (x - mapView.cx) * s, big.height / 2 + (z - mapView.cz) * s];
    // Straßennamen der großen Straßen bei genug Zoom
    if (mapView.s > 0.5) { bctx.font = `600 ${11 * dpr}px system-ui`; bctx.textAlign = 'center'; bctx.fillStyle = '#3a3346'; const seen = new Set(); for (const e of entries) { if (e.kind !== 'street' || e.len < 120 || seen.has(e.name)) continue; const [px, py] = W2(e.x, e.z); if (px < 0 || py < 0 || px > big.width || py > big.height) continue; seen.add(e.name); bctx.lineWidth = 3 * dpr; bctx.strokeStyle = 'rgba(255,255,255,.85)'; bctx.strokeText(e.name, px, py); bctx.fillText(e.name, px, py); } }
    for (const p of [...places, ...sights.map((g) => ({ ...g, kind: 'sight' }))]) { const [px, py] = W2(p.x, p.z); if (p.kind === 'sight') { bctx.beginPath(); bctx.arc(px, py, 13 * dpr, 0, 7); bctx.fillStyle = '#fff'; bctx.fill(); bctx.lineWidth = 2.5 * dpr; bctx.strokeStyle = '#ff9f1c'; bctx.stroke(); } bctx.font = `${15 * dpr}px system-ui`; bctx.textAlign = 'center'; bctx.textBaseline = 'middle'; bctx.fillText(icon(p), px, py + dpr); bctx.textBaseline = 'alphabetic'; }
    if (R) { const [px, py] = W2(R.end[0], R.end[1]); bctx.beginPath(); bctx.arc(px, py, 8 * dpr, 0, 7); bctx.fillStyle = '#ff3b5c'; bctx.fill(); bctx.lineWidth = 3 * dpr; bctx.strokeStyle = '#fff'; bctx.stroke(); }
    { const [px, py] = W2(car.x, car.z); bctx.save(); bctx.translate(px, py); bctx.rotate(Math.PI - car.h); bctx.beginPath(); bctx.moveTo(0, -12 * dpr); bctx.lineTo(9 * dpr, 10 * dpr); bctx.lineTo(0, 5 * dpr); bctx.lineTo(-9 * dpr, 10 * dpr); bctx.closePath(); bctx.fillStyle = '#1a8cff'; bctx.fill(); bctx.lineWidth = 2.5 * dpr; bctx.strokeStyle = '#fff'; bctx.stroke(); bctx.restore(); }
  }
  { let dragM = null, moved = 0; const pts = new Map();
    big.addEventListener('pointerdown', (e) => { big.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); dragM = { x: e.clientX, y: e.clientY, d: pts.size === 2 ? dist2() : 0 }; moved = 0; });
    const dist2 = () => { const a = [...pts.values()]; return a.length === 2 ? Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) : 0; };
    big.addEventListener('pointermove', (e) => { if (!dragM || !pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const d = dist2(); if (dragM.d) { mapView.s = Math.max(0.05, Math.min(3, mapView.s * d / dragM.d)); } dragM.d = d; moved = 99; drawBig(); return; }
      const dx = e.clientX - dragM.x, dy = e.clientY - dragM.y; moved += Math.abs(dx) + Math.abs(dy); mapView.cx -= dx / mapView.s; mapView.cz -= dy / mapView.s; dragM.x = e.clientX; dragM.y = e.clientY; drawBig(); });
    big.addEventListener('pointerup', (e) => { pts.delete(e.pointerId); if (dragM && moved < 6 && pts.size === 0) { const r = big.getBoundingClientRect(), hit = sights.find((g) => Math.hypot(r.left + r.width / 2 + (g.x - mapView.cx) * mapView.s - e.clientX, r.top + r.height / 2 + (g.z - mapView.cz) * mapView.s - e.clientY) < 16); if (hit) { pts.delete(e.pointerId); dragM = null; openSight(hit); return; } const x = mapView.cx + (e.clientX - r.left - r.width / 2) / mapView.s, z = mapView.cz + (e.clientY - r.top - r.height / 2) / mapView.s, n = nearest(x, z); if (n) setDest({ name: nameOfWay(n.w) || 'Kartenpunkt', x: n.x, z: n.z, kind: 'map' }); } if (!pts.size) dragM = null; });
    big.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); const r = big.getBoundingClientRect(), mx = (e.clientX - r.left - r.width / 2), my = (e.clientY - r.top - r.height / 2), wx = mapView.cx + mx / mapView.s, wz = mapView.cz + my / mapView.s; mapView.s = Math.max(0.05, Math.min(3, mapView.s * (1 - e.deltaY * 0.0015))); mapView.cx = wx - mx / mapView.s; mapView.cz = wz - my / mapView.s; drawBig(); }, { passive: false });
  }

  /* ---------- Stadtplan (Vollbild): Radar antippen oder M ---------- */
  const cm = document.createElement('div'); cm.id = 'citymap'; cm.hidden = true;
  cm.innerHTML = '<canvas></canvas><div class="cm-bar"><b>🗺️ Stadtplan</b><span>Ziehen: verschieben · Mausrad / zwei Finger: zoomen</span><button class="cm-me">📍 Ich</button><button class="cm-x">✕</button></div>';
  document.body.append(cm);
  const cmc = cm.querySelector('canvas'), cmView = { cx: 0, cz: 0, s: 0.6 };
  const cmDraw = () => { if (!cm.hidden) drawBig(cmc, cmView); };
  function openCity() { closePanel(); cm.hidden = false; Object.assign(cmView, { cx: car.x, cz: car.z, s: 0.6 }); requestAnimationFrame(cmDraw); }
  function closeCity() { cm.hidden = true; }
  mm.style.pointerEvents = 'auto'; mm.style.cursor = 'pointer'; mm.title = 'Stadtplan öffnen (M)';
  mm.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); openCity(); });
  cm.querySelector('.cm-x').addEventListener('click', closeCity);
  cm.querySelector('.cm-me').addEventListener('click', () => { cmView.cx = car.x; cmView.cz = car.z; cmDraw(); });
  addEventListener('keydown', (e) => {
    if (document.activeElement === q || !modal.hidden) return;
    if (e.code === 'KeyM') { e.preventDefault(); e.stopImmediatePropagation(); cm.hidden ? openCity() : closeCity(); }
    else if (e.code === 'Escape' && !cm.hidden) { e.preventDefault(); e.stopImmediatePropagation(); closeCity(); }
  }, true);
  { const pts = new Map(); let last = null, pd = 0;
    const d2 = () => { const a = [...pts.values()]; return a.length === 2 ? Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) : 0; };
    cmc.addEventListener('pointerdown', (e) => { cmc.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); last = [e.clientX, e.clientY]; pd = d2(); });
    cmc.addEventListener('pointermove', (e) => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const d = d2(); if (pd) cmView.s = Math.max(0.05, Math.min(4, cmView.s * d / pd)); pd = d; cmDraw(); return; }
      cmView.cx -= (e.clientX - last[0]) / cmView.s; cmView.cz -= (e.clientY - last[1]) / cmView.s; last = [e.clientX, e.clientY]; cmDraw(); });
    const up = (e) => { pts.delete(e.pointerId); pd = d2(); const a = [...pts.values()]; if (a.length) last = a[0]; };
    cmc.addEventListener('pointerup', up); cmc.addEventListener('pointercancel', up);
    cmc.addEventListener('wheel', (e) => { e.preventDefault(); const r = cmc.getBoundingClientRect(), mx = e.clientX - r.left - r.width / 2, my = e.clientY - r.top - r.height / 2, wx = cmView.cx + mx / cmView.s, wz = cmView.cz + my / cmView.s; cmView.s = Math.max(0.05, Math.min(4, cmView.s * (1 - e.deltaY * 0.0015))); cmView.cx = wx - mx / cmView.s; cmView.cz = wz - my / cmView.s; cmDraw(); }, { passive: false });
    addEventListener('resize', cmDraw); }

  /* ---------- Anzeige der nächsten Anweisung ---------- */
  const ARROWS = { 'links': '⬅', 'rechts': '➡', 'leicht links': '⬉', 'leicht rechts': '⬈', 'geradeaus': '⬆', 'wenden': '⮌', 'ziel': '🏁' };
  function updCard() {
    if (!R) return; const card = $('navcard'); card.hidden = false;
    const next = R.maneuvers.find((m) => m.s > prog + 3) || R.maneuvers[R.maneuvers.length - 1], dist = Math.max(0, next.s - prog), rest = Math.max(0, R.len - prog);
    $('navarrow').textContent = ARROWS[next.dir] || '⬆';
    $('navdist').textContent = fmtDist(dist);
    $('navinstr').textContent = next.dir === 'ziel' ? 'Ziel: ' + (dest.name || 'Kartenpunkt') : next.text + (next.name ? ' auf ' + next.name : '');
    { const key = $('navinstr').textContent + (dist < 60); if (key !== card.dataset.key) { card.dataset.key = key; kurz(card); } }   // Handy: nach ein paar Sekunden einklappen
    $('naveta').textContent = `${dest.name || 'Ziel'} · noch ${fmtDist(rest)} · ca. ${Math.max(1, Math.round(rest / 9 / 60))} min`;
  }

  let kurzT = 0;
  function kurz(card) { card.classList.remove('mini'); clearTimeout(kurzT); kurzT = setTimeout(() => card.classList.add('mini'), 4000); }
  $('navcard').addEventListener('click', (e) => { if (e.target.id !== 'navstop') kurz($('navcard')); });

  /* ---------- Je Bild ---------- */
  let miniT = 0, time = 0;
  function update(dt) {
    time += dt;
    const air = view().view === 'air', sc = air ? Math.max(1, view().orbit.dist / 45) : 0.55;
    if (puck.userData.air !== air) { puck.userData.air = air; for (const m of puck.children) { m.material.depthTest = !air; m.renderOrder = air ? 30 : 6; } }
    puck.position.set(car.x, car.y + 0.12, car.z); puck.rotation.y = car.h; puck.scale.setScalar(sc);
    const ph = (time * 0.8) % 1, pl = puck.userData.pulse; pl.scale.setScalar(3.4 + ph * (air ? 6 : 3)); pl.material.opacity = 0.6 * (1 - ph);
    SPUR.offset.y = -time * 0.9;
    if (R) {
      const p = project(car.x, car.z);
      if (p.d < 30) { prog = Math.max(prog, p.s); rerouteT = 0; } else if ((rerouteT += dt) > 1.2) { rerouteT = 0; const d0 = dest; R = route(car.x, car.z, d0.x, d0.z); prog = 0; if (R) { toast('Route wird neu berechnet'); buildSpur(); } else clearDest(); }
      if (R && R.len - prog < 18 && Math.hypot(car.x - R.end[0], car.z - R.end[1]) < 22) { const was = dest; clearDest(); if (was.kind === 'sight') openSight(was, true); else toast('🏁 Ziel erreicht: ' + (was.name || 'Kartenpunkt')); }
      if (R && (spurT += dt) > 0.35) { spurT = 0; buildSpur(); updCard(); }
      beam.material.opacity = 0.22 + 0.08 * Math.sin(time * 3); goalRing.scale.setScalar(1 + 0.15 * Math.sin(time * 3));
    }
    for (const sp of pins) { const d = Math.hypot(sp.position.x - car.x, sp.position.z - car.z), air = view().view === 'air', k = air ? Math.max(1, view().orbit.dist / 160) : Math.min(2.2, Math.max(0.6, d / 250)); sp.scale.set(14 * k, 14 * k, 1); sp.position.y = air ? 20 : 26 + Math.min(20, d / 40); sp.visible = air || d < 1600; }
    if ((miniT += dt) > 1 / 20) { miniT = 0; drawMini(); if (!panel.hidden) drawBig(); if (!cm.hidden && (cmT = (cmT || 0) + 1) % 2 === 0) cmDraw(); }
  }
  let cmT = 0;
  return { cityMap: { open: openCity, close: closeCity, isOpen: () => !cm.hidden, view: cmView }, update, route, search, setDest, clearDest, open: openPanel, close: closePanel, state: () => ({ R, prog, dest }), openSight, sights, pins, entries, nearest, comp, mainComp, typing: () => document.activeElement === q };
}
