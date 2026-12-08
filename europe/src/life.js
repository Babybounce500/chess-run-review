// Leben in der Stadt: Autoverkehr und Passanten auf den echten Straßen (nav.json).
// Modelle aus Neon Bay: Autos (trafficGeometry, je Typ ein InstancedMesh) und Passanten (createCrowd).
// Verkehr fährt rechts, folgt den Straßenzügen, wechselt an Kreuzungen und hält Abstand. Fußgänger gehen am Straßenrand.
import { trafficGeometry, CAR_COLORS } from './nb/vehiclemodels.js';
import { createCrowd, randomLook } from './nb/crowd.js';

export function createLife({ THREE, scene, N, car, blocked, surfaceAt, cars: CARS = 34, peds: PEDS = 56 }) {
  const ways = N.w.map((w) => { const p = []; for (let i = 2; i + 2 < w.length; i += 3) p.push([w[i], w[i + 1], w[i + 2] || 0]); const cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { c: w[1], p, cum, len: cum[cum.length - 1] }; }).filter((w) => w.len > 4);
  // Gitter: Wege je Zelle (Spawnen) und Wegenden (Abbiegen)
  const C = 60, cells = new Map(), ends = new Map(), key = (x, z) => Math.floor(x / C) + ',' + Math.floor(z / C), ek = (x, z) => Math.round(x / 3) + ',' + Math.round(z / 3);
  ways.forEach((w, i) => { const seen = new Set(); for (const q of w.p) { const k = key(q[0], q[1]); if (!seen.has(k)) { seen.add(k); (cells.get(k) || cells.set(k, []).get(k)).push(i); } } for (const [e, d] of [[w.p[0], 1], [w.p[w.p.length - 1], -1]]) (ends.get(ek(e[0], e[1])) || ends.set(ek(e[0], e[1]), []).get(ek(e[0], e[1]))).push([i, d]); });
  const near = (x, z, r, f) => { const out = []; for (let gx = Math.floor((x - r) / C); gx <= Math.floor((x + r) / C); gx++) for (let gz = Math.floor((z - r) / C); gz <= Math.floor((z + r) / C); gz++) for (const i of cells.get(gx + ',' + gz) || []) if (f(ways[i])) out.push(i); return out; };
  const at = (w, s, o) => { s = Math.max(0, Math.min(w.len, s)); let i = 1; while (i < w.p.length - 1 && w.cum[i] < s) i++; const a = w.p[i - 1], b = w.p[i], l = w.cum[i] - w.cum[i - 1] || 1, t = (s - w.cum[i - 1]) / l, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; o.x = a[0] + (b[0] - a[0]) * t; o.z = a[1] + (b[1] - a[1]) * t; o.y = a[2] + (b[2] - a[2]) * t; o.dx = dx; o.dz = dz; return o; };
  const HALF = [5, 4, 3.4, 2.9, 2.4];   // halbe Fahrbahnbreite je Klasse
  const rnd = Math.random, pick = (a) => a[Math.floor(rnd() * a.length)], tmp = {};

  /* ---------- Autos ---------- */
  const TYPES = ['kompakt', 'kombi', 'limo', 'volt', 'suv', 'van', 'taxi'], WEIGHT = [5, 5, 4, 3, 3, 2, 2];
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), mesh = {};
  for (const t of TYPES) { const m = new THREE.InstancedMesh(trafficGeometry(t), mat, CARS); m.count = 0; m.frustumCulled = false; scene.add(m); mesh[t] = m; }
  const wtype = () => { let r = rnd() * WEIGHT.reduce((a, b) => a + b); for (let i = 0; i < TYPES.length; i++) if ((r -= WEIGHT[i]) < 0) return TYPES[i]; return TYPES[0]; };
  const colour = new THREE.Color(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V3 = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  const traffic = [];
  function spawnCar(minD, maxD) {
    const cand = near(car.x, car.z, maxD, (w) => w.c <= 3 && w.len > 30); if (!cand.length) return;
    for (let k = 0; k < 8; k++) {
      const w = ways[pick(cand)], s = 8 + rnd() * (w.len - 16), d = rnd() < 0.5 ? 1 : -1; at(w, s, tmp);
      const dist = Math.hypot(tmp.x - car.x, tmp.z - car.z); if (dist < minD || dist > maxD) continue;
      if (traffic.some((o) => Math.hypot(o.x - tmp.x, o.z - tmp.z) < 14)) continue;
      const type = wtype();
      traffic.push({ w, s, d, v: 6, type, vmax: [16, 13.5, 11.5, 9][w.c] * (0.85 + rnd() * 0.3), col: type === 'taxi' ? '#efe6c8' : pick(CAR_COLORS), x: tmp.x, z: tmp.z, y: tmp.y, h: 0, turn: 0 });
      return;
    }
  }
  function nextWay(o) {
    const e = o.d > 0 ? o.w.p[o.w.p.length - 1] : o.w.p[0], opts = (ends.get(ek(e[0], e[1])) || []).filter(([i]) => ways[i] !== o.w && ways[i].c <= 3);
    if (!opts.length) { o.d = -o.d; return; }   // Sackgasse: wenden
    const [i, d] = pick(opts); o.w = ways[i]; o.d = d; o.s = d > 0 ? 0 : o.w.len;
  }
  function stepCars(dt) {
    for (let i = traffic.length - 1; i >= 0; i--) { const o = traffic[i]; if (Math.hypot(o.x - car.x, o.z - car.z) > 420) traffic.splice(i, 1); }
    let tries = 3; while (traffic.length < CARS && tries--) spawnCar(traffic.length < CARS / 2 ? 40 : 140, 360);
    for (const o of traffic) {
      // Abstand: nächstes Fahrzeug (auch Spieler) im Kegel vor uns
      const fx = Math.sin(o.h), fz = Math.cos(o.h); let gap = 99;
      for (const q of traffic.concat([car])) { if (q === o) continue; const dx = q.x - o.x, dz = q.z - o.z, ahead = dx * fx + dz * fz; if (ahead <= 0 || ahead > 30) continue; if (Math.abs(dx * fz - dz * fx) < 2.4) gap = Math.min(gap, ahead); }
      const want = gap < 7 ? 0 : Math.min(o.vmax, (gap - 7) * 0.9);
      o.v += (want - o.v) * Math.min(1, dt * (want < o.v ? 3 : 0.8));
      o.s += o.d * o.v * dt; if (o.s > o.w.len || o.s < 0) nextWay(o);
      at(o.w, o.s, tmp); const dx = tmp.dx * o.d, dz = tmp.dz * o.d, off = HALF[o.w.c] * 0.5 + 0.4;
      const h = Math.atan2(dx, dz); let dh = ((h - o.h + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; o.h += dh * Math.min(1, dt * 5);
      o.x = tmp.x - dz * off; o.z = tmp.z + dx * off; o.y = tmp.y;   // rechte Spur
    }
    for (const t of TYPES) mesh[t].count = 0;
    for (const o of traffic) { const m = mesh[o.type], n = m.count++; M4.compose(V3.set(o.x, o.y, o.z), Q.setFromEuler(E.set(0, o.h, 0)), ONE); m.setMatrixAt(n, M4); m.setColorAt(n, colour.set(o.col)); }
    for (const t of TYPES) { const m = mesh[t]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }

  /* ---------- Passanten ---------- */
  const crowd = createCrowd(scene), people = [];
  function spawnPed(minD, maxD) {
    const cand = near(car.x, car.z, maxD, (w) => w.len > 20); if (!cand.length) return;
    for (let k = 0; k < 8; k++) {
      const w = ways[pick(cand)], s = rnd() * w.len, side = rnd() < 0.5 ? 1 : -1; at(w, s, tmp);
      const off = HALF[w.c] + 1.3, x = tmp.x - tmp.dz * off * side, z = tmp.z + tmp.dx * off * side, dist = Math.hypot(x - car.x, z - car.z);
      if (dist < minD || dist > maxD || blocked(x, z, 0)) continue;
      people.push({ w, s, side, d: rnd() < 0.5 ? 1 : -1, v: 1.1 + rnd() * 0.6, look: randomLook(Math.floor(rnd() * 4096)), x, z, y: tmp.y, h: 0, walked: rnd() * 10, pause: 0 });
      return;
    }
  }
  function stepPeds(dt) {
    for (let i = people.length - 1; i >= 0; i--) { const o = people[i]; if (Math.hypot(o.x - car.x, o.z - car.z) > 230) people.splice(i, 1); }
    let tries = 4; while (people.length < PEDS && tries--) spawnPed(people.length < PEDS / 2 ? 15 : 90, 200);
    crowd.begin();
    for (const o of people) {
      // Auto kommt schnell auf den Gehweg zu: stehen bleiben
      const dc = Math.hypot(car.x - o.x, car.z - o.z), scared = dc < 6 && Math.abs(car.v) > 3;
      if (o.pause > 0) o.pause -= dt; else if (rnd() < dt * 0.02) o.pause = 2 + rnd() * 4;
      const v = o.pause > 0 || scared ? 0 : o.v;
      const ns = o.s + o.d * v * dt; at(o.w, ns, tmp);
      const off = HALF[o.w.c] + 1.3, nx = tmp.x - tmp.dz * off * o.side, nz = tmp.z + tmp.dx * off * o.side;
      if (ns < 0 || ns > o.w.len || blocked(nx, nz, 0)) { o.d = -o.d; }
      else { o.s = ns; if (v) { const h = Math.atan2(nx - o.x, nz - o.z); let dh = ((h - o.h + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; o.h += dh * Math.min(1, dt * 6); } o.x = nx; o.z = nz; o.y = tmp.y; o.walked += v * dt; }
      if (dc < 160) crowd.add({ x: o.x, z: o.z, y: o.y, h: o.h, walked: o.walked, moving: v ? 1 : 0, look: o.look, far: dc > 45 });
    }
    crowd.end();
  }
  let on = true;
  function setOn(v) { on = v; if (!on) { traffic.length = 0; people.length = 0; for (const t of TYPES) mesh[t].count = 0; crowd.begin(); crowd.end(); } }
  // Spieler stößt mit dem Auto gegen ein Verkehrsauto: abprallen
  function bump() { for (const o of traffic) { const dx = car.x - o.x, dz = car.z - o.z, d = Math.hypot(dx, dz); if (d < 2.6 && Math.abs(car.y - o.y) < 2) { car.v *= -0.25; car.x += dx / (d || 1) * (2.6 - d); car.z += dz / (d || 1) * (2.6 - d); o.v = 0; return true; } } return false; }
  return { update(dt, drivingCar = true) { if (!on) return; stepCars(dt); stepPeds(dt); return drivingCar && bump(); }, setOn, on: () => on, stats: () => ({ cars: traffic.length, peds: people.length, drawn: crowd.count() }), traffic, people };
}
