// Stadtverkehr: Autos folgen den Spuren, halten an Ampeln, weichen aus und stauen sich nicht fest.
// Reine Logik, fester Takt, Zufall nur aus dem gespeicherten Startwert.
import { DT, TRAFFIC, specOf } from './config.js';
import { roadNet, pathAt, pathProject, lightAt } from './roadnet.js';
import { createCar, stepParked, speedOf, carOverlap, carPenetration, wrapAngle } from './vehicles.js';
import { rand, randInt, pickW } from './rng.js';

const pose = {};
const half = (c) => specOf(c).length / 2;

function chooseNext(L, net, lane) { const list = net.links[lane].next; return list[randInt(L, 0, list.length - 1)]; }

// Neues Auto auf eine freie Spur setzen, bevorzugt im Ring um den Mittelpunkt (null = überall)
export function spawnCar(world, st, L, focus, near = TRAFFIC.spawnNear, far = TRAFFIC.spawnFar) {
  const net = roadNet(world);
  for (let tries = 0; tries < 40; tries++) {
    const lane = net.links[randInt(L, 0, net.laneCount - 1)];
    if (lane.len < 14) continue;
    const s = 5 + rand(L) * (lane.len - 12);
    pathAt(lane, s, pose);
    if (focus) { const d = Math.hypot(pose.x - focus.x, pose.z - focus.z); if (d < near || d > far) continue; }
    if (L.cars.some((o) => Math.abs(o.x - pose.x) < 11 && Math.abs(o.z - pose.z) < 11)) continue;
    if ([st.car, st.stash, ...st.parked, ...(L.extra || [])].some((o) => o && Math.hypot(o.x - pose.x, o.z - pose.z) < 9)) continue;
    const car = createCar(pose.x, pose.z, pose.h, randInt(L, 0, 7), pickW(L, world.traffic || TRAFFIC.types));
    car.id = L.nextId++;
    car.t = { link: lane.id, s, v: 3 + rand(L) * 4, next: chooseNext(L, net, lane.id), box: -1, wait: 0, still: 0, shift: 0, knock: 0, px: pose.x, pz: pose.z, honk: 0, pace: 0.88 + rand(L) * 0.2, hail: 0, blocker: -1 };
    car.vx = Math.sin(pose.h) * car.t.v; car.vz = Math.cos(pose.h) * car.t.v;
    L.cars.push(car); return car;
  }
  return null;
}

/* ---------- Hindernisse ---------- */
// Jedes Hindernis als Kreise [x, z, r, art, auto]
const CELL = 24;
function buildObstacles(st, L, peds) {
  const grid = new Map();
  const add = (x, z, r, kind, car) => { const k = Math.floor(x / CELL) * 1000 + Math.floor(z / CELL); let c = grid.get(k); if (!c) grid.set(k, c = []); c.push({ x, z, r, kind, car }); };
  const body = (c, kind) => { const sp = specOf(c), s = Math.sin(c.h), k = Math.cos(c.h), e = sp.length / 2 - sp.width / 2; for (const o of [-e, 0, e]) add(c.x + s * o, c.z + k * o, sp.width / 2, kind, c); };
  for (const c of L.cars) body(c, 'ai');
  for (const c of L.extra || []) body(c, 'ai');
  body(st.car, 'own'); if (st.stash) body(st.stash, 'parked');
  for (const c of st.parked) body(c, 'parked');
  if (st.mode === 'foot') add(st.player.x, st.player.z, 0.55, 'man', null);
  for (const p of peds) if (p.road) add(p.x, p.z, 0.45, 'ped', null);
  return grid;
}
function around(grid, x, z, fn) {
  const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const c = grid.get(a * 1000 + b); if (c) for (let n = 0; n < c.length; n++) fn(c[n]); }
}

// Freie Strecke vor dem Auto entlang seines Wegs
function gapAhead(net, car, grid, look) {
  const t = car.t, sp = specOf(car), obs = [];
  around(grid, car.x, car.z, (o) => { if (o.car !== car && Math.abs(o.x - car.x) < look + 5 && Math.abs(o.z - car.z) < look + 5) obs.push(o); });
  if (!obs.length) return { gap: Infinity, hit: null };
  const front = sp.length / 2, hx = Math.sin(car.h), hz = Math.cos(car.h);
  let link = net.links[t.link], s = t.s, hops = 0;
  for (let d = front - 0.4; d <= look; d += 1.1) {
    let u = s + d;
    while (u > link.len && hops < 2) { const nid = link.lane ? t.next : link.out; u -= link.len; s -= link.len; link = net.links[nid]; hops++; }
    pathAt(link, u, pose);
    const sx = -Math.cos(pose.h) * t.shift, sz = Math.sin(pose.h) * t.shift;
    for (const o of obs) {
      const r = o.r + sp.width / 2 - 0.12, dx = o.x - pose.x - sx, dz = o.z - pose.z - sz;
      if (dx * dx + dz * dz >= r * r) continue;
      if ((o.x - car.x) * hx + (o.z - car.z) * hz < 0.6) continue;                  // liegt neben oder hinter uns
      return { gap: d - front - 1.0, hit: o };
    }
  }
  return { gap: Infinity, hit: null };
}

/* ---------- Kreuzungen ---------- */
// Dürfen zwei Abbiegewünsche gleichzeitig durch die Kreuzung?
function compatible(a, b) {
  if (a.in === b.in) return true;
  const opposite = a.d[0] === -b.d[0] && a.d[1] === -b.d[1];
  return opposite && a.kind !== 'left' && b.kind !== 'left';
}
function mayEnter(world, st, L, net, car, turn) {
  const t = car.t, node = turn.node, lane = net.links[turn.in];
  const light = lightAt(world, node, lane.dir, st.tick);
  if (light.color === 'red' || (light.color === 'yellow' && lane.len - t.s - half(car) > t.v * t.v / 14)) return false;
  // Wer lange warten musste, bekommt Vorrang vor allen, die seinen Weg kreuzen
  const first = L.prio[node];
  if (first && first.car !== car.id) {
    const o = L.cars.find((c) => c.id === first.car);
    if (!o || o.t.box >= 0 || o.t.next !== first.turn || o.t.knocked) delete L.prio[node];
    else if (!compatible(net.links[first.turn], turn) && lightAt(world, node, net.links[net.links[first.turn].in].dir, st.tick).color !== 'red') return false;
  }
  const exit = net.links[turn.out];
  for (const o of L.cars) {
    if (o === car) continue;
    if (o.t.box === node) { const other = net.links[o.t.boxTurn]; if (!compatible(other, turn) || other.out === turn.out) return false; }
    // Ausfahrt muss Platz haben, sonst nicht auf die Kreuzung fahren
    if (o.t.link === exit.id && o.t.s < half(car) + half(o) + 3) return false;
  }
  return true;
}

function advance(world, st, L, net, car, dt) {
  const t = car.t, link = net.links[t.link], sp = specOf(car);
  let cruise = link.speed * t.pace;
  if (link.lane) { const turn = net.links[t.next], left = link.len - t.s; if (turn.speed < cruise) cruise = Math.min(cruise, Math.sqrt(turn.speed * turn.speed + 2 * 3 * Math.max(0, left - 3))); }
  const look = Math.max(sp.length / 2 + 4, sp.length / 2 + 2 + t.v * t.v / 8);
  const found = gapAhead(net, car, L.grid, Math.min(26, look));
  let gap = found.gap;
  if (t.ignore > 0) { t.ignore -= dt; if (found.hit && found.hit.kind === 'ai') gap = Infinity; }
  t.blocker = found.hit && found.hit.car && found.hit.car.id !== undefined ? found.hit.car.id : -1;
  t.why = found.hit ? found.hit.kind : '';
  // Haltelinie
  if (link.lane && t.box < 0) {
    const toLine = link.len - t.s - sp.length / 2;
    if (toLine < Math.max(4, t.v * t.v / 9 + 2)) {
      const turn = net.links[t.next];
      if (gap > toLine + 1 && mayEnter(world, st, L, net, car, turn)) { t.box = turn.node; t.boxTurn = turn.id; }
      else { if (toLine - 0.3 < gap) { gap = toLine - 0.3; if (!t.why) t.why = 'line'; } if (t.v < 0.2) { t.wait += dt; if (t.wait > 12 && !L.prio[turn.node]) L.prio[turn.node] = { car: car.id, turn: turn.id }; } }
    }
  }
  if (t.hail > 0) { t.hail -= dt; gap = Math.min(gap, t.hailGap || 0); t.hailGap = Math.max(0, (t.hailGap || 0) - t.v * dt); }
  const want = gap === Infinity ? cruise : Math.min(cruise, Math.sqrt(2 * 5 * Math.max(0, gap)));
  t.v += Math.max(-12 * dt, Math.min(3.2 * dt, want - t.v));
  if (gap <= 0.05) t.v = 0;

  // Stehende Fahrzeuge in der Spur vorsichtig umfahren
  const blockedByThing = found.hit && (found.hit.kind === 'parked' || found.hit.kind === 'own') && speedOf(found.hit.car) < 0.4 && !(found.hit.kind === 'own' && st.mode === 'car' && speedOf(st.car) > 0.4);
  if (blockedByThing && t.v < 1.5 && link.lane) t.pass = (t.pass || 0) + dt; else if (!t.passing) t.pass = 0;
  if (t.pass > 3.5 && !t.passing) { t.passing = 6 + t.v; t.pass = 0; }
  if (t.passing > 0) { t.passing -= Math.max(t.v, 0.6) * dt * 0.5; }
  const wantShift = t.passing > 0 ? -2.9 : 0;                                          // negativ = zur Straßenmitte
  const nextShift = t.shift + Math.max(-1.6 * dt, Math.min(1.6 * dt, (wantShift - t.shift) * Math.min(1, t.v * 0.4 + 0.35)));

  const old = { x: car.x, z: car.z, h: car.h, s: t.s, link: t.link, next: t.next, shift: t.shift };
  t.shift = nextShift;
  t.s += t.v * dt;
  if (t.s >= link.len) {
    if (link.lane) {
      if (t.box < 0) { t.s = link.len; t.v = 0; }
      else { t.s -= link.len; t.link = t.next; }
    } else { t.s -= link.len; t.link = link.out; t.next = chooseNext(L, net, link.out); }
  }
  const now = net.links[t.link];
  if (t.box >= 0 && now.lane && t.link === net.links[t.boxTurn].out && t.s > sp.length / 2 + 1.2) t.box = -1;
  pathAt(now, t.s, pose);
  const nx = pose.x - Math.cos(pose.h) * t.shift, nz = pose.z + Math.sin(pose.h) * t.shift;
  const nh = wrapAngle(car.h + wrapAngle(pose.h - car.h) * Math.min(1, dt * 10));
  car.x = nx; car.z = nz; car.h = nh;
  // Nie in ein anderes Fahrzeug hineinfahren
  const solid = [st.car, st.stash, ...st.parked, ...(L.extra || [])];
  for (const o of solid) {
    if (!o) continue;
    const after = carOverlap(car, o);
    if (after > 0.02) { const nowX = car.x, nowZ = car.z, nowH = car.h; car.x = old.x; car.z = old.z; car.h = old.h; const before = carOverlap(car, o); if (after > before + 1e-6) { t.s = old.s; t.link = old.link; t.next = old.next; t.shift = old.shift; t.v = 0; break; } car.x = nowX; car.z = nowZ; car.h = nowH; }
  }
  car.vx = (car.x - old.x) / dt; car.vz = (car.z - old.z) / dt; car.w = wrapAngle(car.h - old.h) / dt;
  car.braking = want < t.v - 0.5 || t.v === 0;
  t.px = car.x; t.pz = car.z;
  t.still = t.v < 0.25 ? t.still + dt : 0;
  if (t.v >= 0.25) t.wait = 0;
  // Gegenseitige Blockade: das Auto mit der kleineren Nummer darf sich durchschieben
  if (t.still > 6 && t.blocker >= 0) { const o = L.cars.find((c) => c.id === t.blocker); if (o && car.id < o.id && o.t.blocker === car.id) { t.ignore = 2.5; L.stats.nudges++; } }
  if (t.still > 3 && found.hit && (found.hit.kind === 'man' || found.hit.kind === 'own')) { t.honk -= dt; if (t.honk <= 0) { t.honk = 7; L.events.push({ type: 'trafficHorn', x: car.x, z: car.z }); } }
}

// Nach einem Stoß: ausrollen, dann sanft auf die Spur zurück
function knocked(world, st, L, net, car, all, dt) {
  const t = car.t;
  t.knock -= dt; t.still += dt; t.v = 0;
  stepParked(world, car, all, dt);
  t.px = car.x; t.pz = car.z;
  if (t.knock > 0 || speedOf(car) > 0.1) return;
  const link = net.links[t.link], pr = pathProject(link, car.x, car.z);
  if (pr.d > 7) { t.knock = -1; t.lost = (t.lost || 0) + dt; return; }
  pathAt(link, pr.s, pose);
  const k = Math.min(1, dt * 1.6), old = { x: car.x, z: car.z, h: car.h };
  car.x += (pose.x - car.x) * k; car.z += (pose.z - car.z) * k; car.h = wrapAngle(car.h + wrapAngle(pose.h - car.h) * k);
  let bad = carPenetration(world, car.x, car.z, car.h, null, specOf(car)) > 0.02;
  for (const o of all) if (!bad && o !== car) { const a = carOverlap(car, o); if (a > 0.05) { const x = car.x, z = car.z, h = car.h; car.x = old.x; car.z = old.z; car.h = old.h; if (a > carOverlap(car, o)) bad = true; car.x = x; car.z = z; car.h = h; } }
  if (bad) { car.x = old.x; car.z = old.z; car.h = old.h; t.lost = (t.lost || 0) + dt; }
  else { t.s = pr.s; t.shift = 0; t.px = car.x; t.pz = car.z; if (Math.hypot(pose.x - car.x, pose.z - car.z) < 0.15 && Math.abs(wrapAngle(pose.h - car.h)) < 0.06) { t.knock = 0; t.knocked = false; t.lost = 0; t.still = 0; } }
}

export function stepTraffic(world, st, L, all, dt = DT) {
  const net = roadNet(world), focus = L.focus === false ? null : st.mode === 'car' ? st.car : st.player;
  // Wurde ein Auto angestoßen? (Der Stoß verschiebt es abseits seiner letzten Lage.)
  for (const c of L.cars) if (!c.t.knocked && (Math.abs(c.x - c.t.px) > 1e-7 || Math.abs(c.z - c.t.pz) > 1e-7)) { c.t.knocked = true; c.t.knock = 2.5; c.t.box = -1; L.events.push({ type: 'bumped', id: c.id, x: c.x, z: c.z }); }
  L.grid = buildObstacles(st, L, L.peds);
  for (let i = 0; i < L.cars.length; i++) {
    const c = L.cars[i];
    if (c.t.knocked) knocked(world, st, L, net, c, all, dt); else advance(world, st, L, net, c, dt);
  }
  L.grid = null;
  // Nachschub und Aufräumen
  for (let i = L.cars.length - 1; i >= 0; i--) {
    const c = L.cars[i], d = focus ? Math.hypot(c.x - focus.x, c.z - focus.z) : Infinity;
    // Wer abseits der Spur liegen bleibt, wird nach einer Weile auch näher an der Spielfigur abgeschleppt
    const stuck = (c.t.still > TRAFFIC.stuck || (c.t.lost || 0) > 6) && (!focus || d > 45) || (c.t.lost || 0) > 20 && d > 22;
    const away = focus && d > TRAFFIC.despawn;
    if (stuck) L.stats.rescued++;
    if (stuck || away || L.cars.length > L.want.cars && (!focus || d > 90)) L.cars.splice(i, 1);
  }
  L.cool = (L.cool || 0) - dt;
  if (!L.closed && L.cars.length < L.want.cars && L.cool <= 0) { L.cool = 0.25; spawnCar(world, st, L, focus); }
}

// Ein vorbeifahrendes Auto heranwinken: es bleibt bald stehen.
export function hail(L, car, seconds = 9) { car.t.hail = seconds; car.t.hailGap = Math.max(1.2, car.t.v * car.t.v / 12); }
