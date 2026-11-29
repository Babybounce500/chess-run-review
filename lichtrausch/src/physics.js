// Fahrphysik des Lichtrenners (Arcade): Gas, Bremse, Haftungsgrenze, Drift, Nitro, Sprünge, Wände.
import { clamp, approach, wrapAngle } from './util.js';
import { locate, pointAt, frameAt } from './track.js';

export const DT = 1 / 60;
export const RADIUS = 1.3;
export const GRAVITY = 28;
// Mindesttempo im Looping (m/s, rund 122 km/h). Wer langsamer ist, wird vom Haftfeld angeschoben.
export const LOOP_MIN = 34;

export const BASE_STATS = { top: 56, accel: 25, grip: 40, boost: 22, energyMax: 100, regen: 2.2, shield: 0 };

export function createCar(entry, stats) {
  return {
    id: entry.id, name: entry.name, color: entry.color, isPlayer: !!entry.isPlayer, persona: entry.persona || null,
    stats: { ...BASE_STATS, ...stats },
    x: 0, y: 0, z: 0, h: 0, v: 0, vy: 0, steer: 0, slip: 0,
    path: -1, idx: 0, bidx: 0, s: 0, d: 0, lap: -1, prog: 0, best: 0,
    grounded: true, airTime: 0, drift: 0, driftTime: 0, energy: 40, boosting: false, boostT: 0, stun: 0, ghost: 0, wallT: 0,
    trailOn: false, out: false, finished: false, place: 0, time: 0, lapStart: 0, laps: [], stall: 0, stallProg: 0, wrong: 0, draft: 0,
    hp: 100, resets: 0, wallHits: 0, kills: 0, hitCool: 0, loop: -1, lu: 0, frame: null, loopsDone: 0
  };
}

export function placeOnTrack(car, track, s, d) {
  const L = track.length, p = pointAt(track, s, d);
  car.loop = -1; car.frame = null; car.x = p.x; car.z = p.z; car.y = p.y; car.h = p.h; car.path = -1; car.idx = p.i; car.s = ((s % L) + L) % L; car.d = d; car.vy = 0; car.grounded = true; car.slip = 0; car.steer = 0; car.drift = 0;
}

const maxYaw = (car, drifting) => {
  const v = Math.abs(car.v), grip = car.stats.grip * (drifting ? 1.55 : 1);
  return Math.min((drifting ? 2.3 : 1.9) * Math.min(1, v / 14), grip / Math.max(v, 1));
};
export const yawLimit = maxYaw;

// input: { steer -1..1 (rechts positiv), gas 0..1, brake 0..1, drift, boost, trail }
export function driveCar(car, input, events, dt = DT) {
  const st = car.stats;
  const stunned = car.stun > 0;
  car.stun = Math.max(0, car.stun - dt); car.ghost = Math.max(0, car.ghost - dt); car.hitCool = Math.max(0, car.hitCool - dt); car.boostT = Math.max(0, car.boostT - dt);
  const want = clamp(input.steer || 0, -1, 1) * (stunned ? 0.35 : 1);
  car.steer = approach(car.steer, want, dt * (Math.abs(want) < Math.abs(car.steer) ? 9 : 6.5));

  // Drift: Taste + Lenken ab Tempo; hält, solange die Taste gedrückt bleibt
  if (car.drift === 0 && input.drift && car.grounded && car.v > 20 && Math.abs(car.steer) > 0.25 && !stunned) { car.drift = Math.sign(car.steer); car.driftTime = 0; events.push({ type: 'drift', car }); }
  if (car.drift !== 0 && (!input.drift || car.v < 15 || stunned)) {
    if (car.driftTime > 0.8 && !stunned) { car.boostT = Math.max(car.boostT, Math.min(0.9, car.driftTime * 0.4)); events.push({ type: 'driftboost', car }); }
    car.drift = 0;
  }

  // Tempo
  const wantBoost = !!input.boost && car.energy > (car.boosting ? 0 : 8) && !stunned && car.v > 5;
  if (wantBoost && !car.boosting) events.push({ type: 'boost', car });
  car.boosting = wantBoost;
  if (car.boosting) car.energy = Math.max(0, car.energy - 26 * dt);
  const fast = car.boosting || car.boostT > 0;
  const top = st.top + (fast ? st.boost : 0) + car.draft * 4;
  if (car.grounded) {
    if (input.brake > 0) car.v = Math.max(-10, car.v - (car.v > 0 ? 52 : 14) * input.brake * dt);
    else if ((input.gas > 0 || fast) && car.v < top) car.v = Math.min(top, car.v + (st.accel * (fast ? 1.9 : 1) * (1 - 0.6 * clamp(car.v / top, 0, 1))) * Math.max(input.gas, fast ? 1 : 0) * dt + (car.v < 0 ? 20 * dt : 0));
    else if (input.gas <= 0) car.v = approach(car.v, 0, (7 + Math.abs(car.v) * 0.1) * dt);
    if (car.v > top) car.v = Math.max(top, car.v - 15 * dt);
    if (stunned) car.v = approach(car.v, 14, 14 * dt);
  }

  // Lenken
  let yaw;
  if (car.drift !== 0) {
    car.driftTime += dt;
    const lim = maxYaw(car, true), k = clamp(0.66 + 0.34 * car.steer * car.drift, 0.25, 1);
    yaw = car.drift * lim * k;
    car.v = Math.max(0, car.v - car.v * 0.045 * dt);
    if (car.v > 24 && car.grounded) car.energy = Math.min(st.energyMax, car.energy + 15 * dt);
  } else yaw = car.steer * maxYaw(car, false) * (car.v < 0 ? -1 : 1);
  if (!car.grounded) yaw *= 0.3;
  car.h = wrapAngle(car.h - yaw * dt);
  car.slip += ((car.drift * 0.38) - car.slip) * Math.min(1, dt * 7);
  car.energy = Math.min(st.energyMax, car.energy + (st.regen + car.draft * 7) * dt);

  car.x += Math.sin(car.h) * car.v * dt;
  car.z += Math.cos(car.h) * car.v * dt;
}

// Zuordnung zur Strecke (Hauptbahn oder Abkürzung), Wände, Höhe, Rundenzählung
// Im Looping fährt der Renner wie auf einer Schiene: Weg und seitliche Lage, nie ein Absturz.
function rideLoop(car, track, events, dt) {
  const l = track.loops[car.loop], len = l.s1 - l.s0;
  // Schwerkraft entlang der Bahn; darunter hält und schiebt das Haftfeld
  car.v -= 11 * frameAt(track, l.s0 + car.lu).f[1] * dt;
  if (car.v < LOOP_MIN) car.v = Math.min(LOOP_MIN, car.v + 48 * dt);
  car.lu += Math.max(car.v, 8) * dt;
  const done = car.lu >= len, s = done ? l.s1 : l.s0 + car.lu;
  const hw = frameAt(track, s).hw - RADIUS;
  car.d = clamp(car.d + car.steer * 9 * dt, -hw, hw);
  const q = frameAt(track, s, car.d);
  car.x = q.x; car.y = q.y; car.z = q.z; car.h = Math.atan2(l.fx, l.fz); car.drift = 0; car.slip = 0;
  car.s = Math.min(s, track.length - 0.001); car.grounded = true; car.vy = 0; car.wrong = 0; car.wallT = 0; car.idx = track.main.idx(Math.floor(car.s / track.main.ds));
  car.frame = { f: q.f, u: q.u };
  if (done) {
    const over = car.lu - len;
    car.s = l.s1 + over; car.idx = track.main.idx(l.last + 1); car.loop = -1; car.frame = null; car.loopsDone++;
    car.x += l.fx * over; car.z += l.fz * over;
    events.push({ type: 'loopexit', car });
  }
  car.prog = car.lap * track.length + car.s; if (car.prog > car.best) car.best = car.prog;
}

export function settleCar(car, track, events, dt = DT) {
  const P = track.main, L = track.length;
  if (car.loop >= 0) return rideLoop(car, track, events, dt);
  let main = null, br = null, brIndex = -1;
  const mainHint = car.path < 0 ? car.idx : P.idx(Math.round(car.s / P.ds));
  main = locate(P, car.x, car.z, mainHint);
  for (let b = 0; b < track.branches.length; b++) {
    const B = track.branches[b];
    if (car.path !== b && (car.s < B.s0 - 25 || car.s > B.s0 + 45) && (car.s < B.s1 - 45 || car.s > B.s1 + 25)) continue;
    const q = locate(B.path, car.x, car.z, car.path === b ? car.bidx : -1);
    if (!br || Math.abs(q.d) - q.hw < Math.abs(br.d) - br.hw) { br = q; brIndex = b; }
  }
  const pen = (q) => Math.max(0, Math.abs(q.d) - (q.hw - RADIUS)) + (q.end ? 100 : 0) + (Math.abs(q.y - car.y) > 9 ? 50 : 0);
  let use = main, path = -1;
  if (br) {
    const pm = pen(main), pb = pen(br);
    // am Ende der Abkürzung immer zurück auf die Hauptbahn
    if (car.path === brIndex) { const leave = br.end || (pm === 0 && (pb > 0 || Math.abs(main.d) + 2 < Math.abs(br.d))) || (br.i > track.branches[brIndex].path.n - 5 && pm < 2.5); if (!leave) { use = br; path = brIndex; } }
    else if (pb === 0 && (pm > 0 || Math.abs(br.d) + 1.5 < Math.abs(main.d))) { use = br; path = brIndex; }
    if (br.end && car.path !== brIndex) { use = main; path = -1; }
  } else if (car.path >= 0) {
    // weit weg von beiden Enden: Abkürzung behalten
    const B = track.branches[car.path]; const q = locate(B.path, car.x, car.z, car.bidx); use = q; path = car.path;
  }
  const P2 = path < 0 ? P : track.branches[path].path;
  const prevS = car.s;
  car.path = path;
  if (path < 0) { car.idx = use.i; car.s = ((use.i * P.ds + use.along) % L + L) % L; }
  else { const B = track.branches[path]; car.bidx = use.i; const j = B.path.idx(use.i + (use.along >= 0 ? 1 : -1)), f = Math.min(1, Math.abs(use.along) / B.path.ds); car.s = B.smap[use.i] + (B.smap[j] - B.smap[use.i]) * f; }
  car.d = use.d;

  // Looping: an der Einfahrt auf die Schiene, an der Ausfahrt nicht rückwärts hinein
  if (path < 0) for (let k = 0; k < track.loops.length; k++) {
    const l = track.loops[k];
    const inAlong = (car.x - l.ex) * l.fx + (car.z - l.ez) * l.fz, inSide = -(car.x - l.ex) * l.fz + (car.z - l.ez) * l.fx;
    if (car.s > l.s0 - 30 && car.s < l.s0 + 4 && inAlong >= 0 && inAlong < 14 && Math.abs(inSide) < use.hw + 3 && car.v > 0 && Math.cos(car.h - Math.atan2(l.fx, l.fz)) > 0.2) {
      car.loop = k; car.lu = inAlong; car.d = clamp(inSide, -(use.hw - RADIUS), use.hw - RADIUS); car.drift = 0;
      events.push({ type: 'loop', car });
      if (car.v < LOOP_MIN) { car.v = Math.max(car.v, LOOP_MIN * 0.8); events.push({ type: 'loopassist', car }); }
      return rideLoop(car, track, events, 0);
    }
    const outAlong = (car.x - l.hx) * l.fx + (car.z - l.hz) * l.fz;
    if (car.s >= l.s1 - 3 && car.s < l.s1 + 20 && outAlong < 0 && outAlong > -14) { car.x -= l.fx * outAlong; car.z -= l.fz * outAlong; car.v = Math.max(0, car.v); car.s = l.s1; car.idx = P.idx(l.last + 1); car.prog = car.lap * L + car.s; }
  }

  // Wand
  const lim = use.hw - RADIUS;
  if (Math.abs(use.d) > lim) {
    const side = Math.sign(use.d), over = Math.abs(use.d) - lim, i = use.i;
    car.x -= -P2.tz[i] * side * over; car.z -= P2.tx[i] * side * over;
    car.d = side * lim;
    const th = P2.h[i];
    let rel = wrapAngle(car.h - th); const back = Math.abs(rel) > Math.PI * 0.62; if (back) rel = wrapAngle(car.h - th - Math.PI);
    const impact = Math.abs(Math.sin(rel)) * Math.abs(car.v);
    if (car.wallT <= 0 && impact > 7) { car.v *= 1 - clamp(impact * 0.011, 0.08, 0.45); car.wallHits++; car.drift = 0; events.push({ type: 'wall', car, impact }); }
    else if (car.v > 26) car.v -= 24 * dt;
    car.wallT = 0.25;
    // Nase entlang der Wand drehen, damit niemand hängen bleibt
    const toward = (back ? th + Math.PI : th) + side * 0.06 * (back ? -1 : 1);
    car.h = wrapAngle(car.h + wrapAngle(toward - car.h) * Math.min(1, dt * 9));
  } else car.wallT = Math.max(0, car.wallT - dt);

  // Höhe: Boden, Kuppen, Sprünge
  const ni = path < 0 ? car.idx : -1;
  const overGap = ni >= 0 && P.gap[ni] === 1;
  const ground = overGap ? -Infinity : use.y;
  if (car.grounded) {
    const slopeV = (ground - car.y) / dt;
    if (ground === -Infinity || slopeV < car.vy - GRAVITY * dt * 2.2) { car.grounded = false; car.airTime = 0; car.drift = 0; }
    else { car.vy = clamp(slopeV, -30, 30); car.y = ground; }
  }
  if (!car.grounded) {
    car.airTime += dt; car.vy -= GRAVITY * dt; car.y += car.vy * dt;
    if (ground !== -Infinity && car.y <= ground) {
      if (ground - car.y > 2.2) respawn(car, track, events, 'fall');
      else { car.y = ground; car.grounded = true; if (car.airTime > 0.28) events.push({ type: 'land', car, air: car.airTime }); if (car.airTime > 0.4) car.energy = Math.min(car.stats.energyMax, car.energy + car.airTime * 10); car.vy = 0; }
    } else if (ground === -Infinity) {
      const j = track.jumps.find((q) => !q.kicker && car.s >= q.s0 - 4 && car.s <= q.s1 + 4);
      if (!j || car.y < pointAt(track, j.s1 + 2).y - 5) respawn(car, track, events, 'fall');
    }
  }

  // Runden: Sprung der Wegmarke über Start/Ziel
  const delta = car.s - prevS;
  if (delta < -L / 2) car.lap++; else if (delta > L / 2) car.lap--;
  car.prog = car.lap * L + car.s;
  if (car.prog > car.best) car.best = car.prog;
  car.wrong = Math.cos(car.h - P2.h[use.i]) < -0.35 && car.v > 4 ? car.wrong + dt : 0;
}

export function respawn(car, track, events, why = 'reset') {
  const L = track.length;
  let s = car.s, lapAdd = 0;
  for (const l of track.loops) if (s >= l.s0 - 4 && s <= l.s1 + 2) s = l.s1 + 10;
  if (why === 'fall') { const j = track.jumps.find((q) => s >= q.s0 - 30 && s <= q.s1 + 30); if (j) s = j.s1 + 14; }
  for (const j of track.jumps) if (!j.kicker && s > j.s0 - 45 && s <= j.s1 + 6) s = j.s1 + 14;
  for (const b of track.blocks) if (b.branch < 0 && Math.abs(b.s - s) < 10) s = b.s + 12;
  if (s - car.s < -L / 2) lapAdd = 1;
  if (s >= L) { s -= L; lapAdd = 1; }
  placeOnTrack(car, track, s, 0);
  car.lap += lapAdd; car.prog = car.lap * L + car.s;
  car.v = why === 'fall' ? 24 : 20; car.ghost = 2; car.stun = why === 'fall' ? 0.35 : 0; car.resets++; car.stall = 0; car.stallProg = car.prog; car.wrong = 0; car.boosting = false; car.boostT = 0;
  events.push({ type: 'respawn', car, why });
}

// Flache Arena: runde oder eckige Grenze plus Säulen
export function settleArena(car, track, events, dt = DT) {
  const A = track.arena, lim = A.r - RADIUS;
  let nx = 0, nz = 0, hit = false;
  if (A.shape === 'circle') { const l = Math.hypot(car.x, car.z); if (l > lim) { nx = -car.x / l; nz = -car.z / l; car.x *= lim / l; car.z *= lim / l; hit = true; } }
  else {
    if (Math.abs(car.x) > lim) { nx = -Math.sign(car.x); car.x = Math.sign(car.x) * lim; hit = true; }
    if (Math.abs(car.z) > lim) { nz = -Math.sign(car.z); car.z = Math.sign(car.z) * lim; hit = true; }
  }
  for (const [px, pz, r] of A.pillars) { const dx = car.x - px, dz = car.z - pz, l = Math.hypot(dx, dz), m = r + RADIUS; if (l < m && l > 0.01) { nx = dx / l; nz = dz / l; car.x = px + nx * m; car.z = pz + nz * m; hit = true; } }
  if (hit) {
    const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    let fx = Math.sin(car.h), fz = Math.cos(car.h); const dot = fx * nx + fz * nz;
    if (dot < 0) {
      const impact = -dot * Math.abs(car.v);
      fx -= nx * dot * 1.35; fz -= nz * dot * 1.35; car.h = Math.atan2(fx, fz);
      if (car.wallT <= 0 && impact > 7) { car.v *= 0.72; car.wallHits++; events.push({ type: 'wall', car, impact }); }
      car.wallT = 0.25;
    }
  } else car.wallT = Math.max(0, car.wallT - dt);
  car.y = 0; car.grounded = true;
}
