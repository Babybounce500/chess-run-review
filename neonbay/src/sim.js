// Spielzustand und Regeln. Reines JSON, fester Takt (60 Hz), ohne DOM und Grafik.
import { DT, MAP, PLAYER, specOf } from './config.js';
import { isFree, roadPoses } from './world.js';
import { createCar, stepCar, stepParked, speedOf, forwardSpeed, sideSpeed, carFree, carPenetration, carOverlap, unstick } from './vehicles.js';
import { createPlayer, stepPlayer, exitSpot, penetrationOnFoot } from './player.js';
import { stepTraffic } from './traffic.js';
import { stepPeds, startle } from './peds.js';
import { canEnter, canExit, npcList } from './interact.js';
import { attachStory, actions, press, updateStory, frozen, resumeQuest, progressOf, themeOf, questById, snapshot, carFrom, stepsFor } from './story/engine.js';
import { sanitizeStory, sanitizeSnapshot, sanitizeCarData } from './story/validate.js';
import { updateJob, sanitizeJob } from './jobs.js';
export { canEnter, canExit };

export const SAVE_VERSION = 5;                         // 1 bis 4 = ältere Stände (Neon Bay, Profile, Aufträge); 5 = Geschichte über drei Städte
const SAVED = 0.021;                                   // so viel Berührung lässt die laufende Simulation höchstens zu
export function allCars(st) {
  const list = [st.car, ...st.parked];
  if (st.stash) list.push(st.stash);
  if (st.actors && st.actors.length) list.push(...st.actors);
  if (st.life) list.push(...st.life.cars);
  return list;
}

export function createState(world) {
  const s = world.spawn;
  return attachStory({
    tick: 0, seed: world.seed, city: world.city || 'neonbay', mode: 'foot',
    car: Object.assign(createCar(s.car.x, s.car.z, s.car.h), { own: true }),
    player: createPlayer(s.player.x, s.player.z, s.player.h),
    parked: world.parked.map((p) => createCar(p.x, p.z, p.h, p.color)),
    stash: null, job: null, jobsStarted: 0, jobsStreak: 0, weather: world.map?.theme || 'evening', drifting: false, driftCool: 0, odometer: 0
  });
}

function enter(world, st, events) {
  if (!canEnter(st)) return false;
  st.mode = 'car'; st.player.vx = st.player.vz = 0; st.player.sprinting = false; events.push({ type: 'enter' }); return true;
}
function leave(world, st, events) {
  if (st.mode !== 'car') return false;
  if (!canExit(st)) { events.push({ type: 'tooFast' }); return false; }
  const q = exitSpot(world, st.car, allCars(st));
  if (!q) { events.push({ type: 'noExit' }); return false; }
  const car = st.car; car.vx = car.vz = car.w = 0; car.steer = 0; car.drift = 0; car.braking = car.reversing = false;
  st.player = Object.assign(createPlayer(q.x, q.z, car.h), { walked: st.player.walked });
  st.mode = 'foot'; st.drifting = false; events.push({ type: 'exit' }); return true;
}

// Nässe senkt die Haftung (Kapitel 4 und 5, Regenrennen)
export function gripOf(st) {
  if (st.quest && st.quest.vars.grip) return st.quest.vars.grip;
  return st.weather === 'rain' ? 0.86 : st.weather === 'storm' ? 0.82 : 1;
}

const NONE = Object.freeze({});
// input: { mx, mz, sprint, jump, use, alt, gas, brake, steer, hand, horn }  (jump/use/alt/horn: einmaliger Druck)
export function step(world, st, input = NONE) {
  const events = [];
  if (st.talk) return events;                          // Während eines Gesprächs steht die Welt
  st.tick++;
  const held = frozen(st);
  if (held) input = NONE;
  if (st.life) st.life.extra = st.actors;
  if (input.use) {
    const a = actions(world, st).primary;
    if (a && a.kind === 'talk') events.push({ type: 'talk', id: a.id, who: a.who });
    if (!(a && press(world, st, 'primary', events))) { if (st.mode === 'car') leave(world, st, events); else enter(world, st, events); }
  }
  if (input.alt) press(world, st, 'secondary', events);
  if (st.talk) return events;
  const cars = allCars(st);
  if (st.mode === 'car') {
    const px = st.car.x, pz = st.car.z;
    if (!held) stepCar(world, st.car, input, cars, DT, events, gripOf(st));
    st.odometer += Math.hypot(st.car.x - px, st.car.z - pz);
    st.player.x = st.car.x; st.player.z = st.car.z; st.player.h = st.car.h; st.player.y = 0;
    if (input.horn) { events.push({ type: 'horn' }); if (st.life) startle(st.life, st.car); }
    st.driftCool = Math.max(0, st.driftCool - DT);
    const sliding = Math.abs(sideSpeed(st.car)) > 3.5 && speedOf(st.car) > 7;
    if (sliding && !st.drifting && st.driftCool === 0) { events.push({ type: 'screech' }); st.driftCool = 0.9; }
    st.drifting = sliding;
  } else {
    // Das stehende Auto rollt gegebenenfalls aus
    stepParked(world, st.car, cars, DT);
    stepPlayer(world, st.player, input, cars, DT, events);
  }
  for (const p of st.parked) stepParked(world, p, cars, DT);
  if (st.stash) stepParked(world, st.stash, cars, DT);
  for (const a of st.actors) if (a.actor.static) stepParked(world, a, cars, DT);
  if (st.life) {
    const L = st.life;
    stepTraffic(world, st, L, cars, DT);
    stepPeds(world, st, L, allCars(st), DT);
    if (L.events.length) { events.push(...L.events); L.events.length = 0; }
  }
  updateStory(world, st, DT, events);
  updateJob(world, st, DT, events);
  // Figuren stehen fest: Die Spielfigur geht nicht durch sie hindurch
  if (st.mode === 'foot') for (const q of npcList(world, st)) {
    if (q.silent) continue;
    const dx = st.player.x - q.x, dz = st.player.z - q.z, d = Math.hypot(dx, dz);
    if (d < 0.62 && d > 1e-6) { const x = q.x + dx / d * 0.62, z = q.z + dz / d * 0.62; if (isFree(world, x, z, PLAYER.radius - 0.01)) { st.player.x = x; st.player.z = z; } }
  }
  return events;
}

// Auto auf die nächste freie Straßenstelle holen und reparieren; zu Fuß steht man daneben.
export function recover(world, st) {
  const from = st.mode === 'car' ? st.car : st.player;
  for (const q of roadPoses(world, from.x, from.z)) {
    const probe = createCar(q.x, q.z, q.h, st.car.color, st.car.type);
    for (const k of ['paint', 'own', 'borrowed']) if (st.car[k]) probe[k] = st.car[k];
    if (!carFree(world, q.x, q.z, q.h, specOf(probe)) || [...st.parked, ...st.actors].some((o) => carOverlap(probe, o) > 0)) continue;
    if (st.life) st.life.cars = st.life.cars.filter((o) => Math.hypot(o.x - q.x, o.z - q.z) > 9);
    if (st.mode === 'foot') {
      const spot = exitSpot(world, probe, [probe, ...st.parked]);
      if (!spot) continue;
      st.car = probe; st.player = Object.assign(createPlayer(spot.x, spot.z, q.h), { walked: st.player.walked });
    } else { st.car = probe; st.player.x = q.x; st.player.z = q.z; st.player.h = q.h; }
    st.drifting = false;
    return true;
  }
  return false;
}

/* ---------- Speicherstand ---------- */
const r2 = (v) => Math.round(v * 1000) / 1000;
export function serialize(st) {
  const Q = st.quest, failed = Q && Q.failed, now = snapshot(st);
  return {
    v: SAVE_VERSION, city: st.city || 'neonbay', seed: st.seed, mode: st.mode, p: [r2(st.player.x), r2(st.player.z), r2(st.player.h)], car: [r2(st.car.x), r2(st.car.z), r2(st.car.h), r2(st.car.damage)],
    parked: st.parked.map((c) => [r2(c.x), r2(c.z), r2(c.h)]), km: r2(st.odometer), theme: st.weather,
    own: now.car, stash: now.stash, story: structuredClone(st.story), job: st.job ? structuredClone(st.job) : null, jobsStarted: st.jobsStarted || 0, jobsStreak: st.jobsStreak || 0,
    quest: Q ? { id: Q.id, step: failed ? 0 : Q.step, replay: !!Q.replay, cp: structuredClone(failed ? Q.cp0 : Q.cp), cp0: structuredClone(Q.cp0), keep: progressOf(st) } : null
  };
}
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const pose = (a, edge = MAP.edge) => Array.isArray(a) && a.length >= 3 && num(a[0]) && num(a[1]) && num(a[2]) && Math.abs(a[0]) < edge && Math.abs(a[1]) < edge;
// Prüft streng; gibt bei Unsinn null. Ungültige Einzelwerte fallen auf den Start zurück.
export function restore(world, data) {
  const city = world.city || 'neonbay', edge = world.map?.edge || MAP.edge;
  if (!data || typeof data !== 'object' || ![1, 2, 3, 4, SAVE_VERSION].includes(data.v) || data.seed !== world.seed || !pose(data.p, edge) || !pose(data.car, edge)) return null;
  if (data.v >= 3 ? data.city !== city : city !== 'neonbay') return null;
  const st = createState(world), v2 = data.v >= 2;
  const parkedOk = Array.isArray(data.parked) && data.parked.length === st.parked.length && data.parked.every((a) => pose(a) && carPenetration(world, a[0], a[1], a[2]) <= SAVED);
  if (parkedOk) data.parked.forEach((a, i) => Object.assign(st.parked[i], { x: a[0], z: a[1], h: a[2] }));
  if (v2) st.story = sanitizeStory(data.story);
  st.jobsStarted = Number.isInteger(data.jobsStarted) ? Math.max(0, Math.min(999999, data.jobsStarted)) : 0;
  st.jobsStreak = Number.isInteger(data.jobsStreak) ? Math.max(0, Math.min(999999, data.jobsStreak)) : 0;
  st.job = data.v >= 4 ? sanitizeJob(data.job, world) : null;
  const info = v2 ? sanitizeCarData(data.own, world.map) : null;
  const car = createCar(data.car[0], data.car[1], data.car[2], info ? info.color : 0, info && info.type ? info.type : undefined);
  // Stände aus der Zeit der gröberen Ecken: wenige Zentimeter werden herausgeschoben
  if (carPenetration(world, car.x, car.z, car.h, null, specOf(car)) > SAVED && carPenetration(world, car.x, car.z, car.h, null, specOf(car)) < 0.5) unstick(world, car);
  if (info && info.paint) car.paint = info.paint;
  if (info && info.borrowed) car.borrowed = info.borrowed; else car.own = true;
  if (carPenetration(world, car.x, car.z, car.h, null, specOf(car)) <= SAVED && st.parked.every((o) => carOverlap(car, o) < 0.25)) st.car = car;
  else if (info && !info.borrowed) {                    // Lage unbrauchbar: Startplatz, Fahrzeugwahl bleibt
    if (car.type) st.car.type = car.type;
    if (car.paint) st.car.paint = car.paint;
    if (carPenetration(world, st.car.x, st.car.z, st.car.h, null, specOf(st.car)) > SAVED) delete st.car.type;
  }
  const stash = v2 && st.car.borrowed ? sanitizeCarData(data.stash, world.map) : null;
  if (stash && carPenetration(world, stash.x, stash.z, stash.h, null, specOf(stash)) <= SAVED) st.stash = carFrom(stash);
  st.car.damage = num(data.car[3]) ? Math.max(0, Math.min(100, data.car[3])) : 0;
  st.odometer = num(data.km) && data.km >= 0 ? data.km : 0;
  if (data.mode === 'car') { st.mode = 'car'; st.player = createPlayer(st.car.x, st.car.z, st.car.h); }
  else {
    const [x, z, h] = data.p;
    if (isFree(world, x, z, PLAYER.radius - 0.02) && penetrationOnFoot(world, allCars(st), x, z) < 0.05) st.player = createPlayer(x, z, h);
    else { const q = exitSpot(world, st.car, allCars(st)); if (q) st.player = createPlayer(q.x, q.z, st.car.h); }
  }
  // Laufende Aufgabe: aktuelles Ziel neu aufbauen
  const Q = v2 && data.quest && typeof data.quest === 'object' ? data.quest : null;
  if (Q) {
    const q = typeof Q.id === 'string' ? questById(Q.id) : null, cp = sanitizeSnapshot(world, Q.cp), cp0 = sanitizeSnapshot(world, Q.cp0);
    if (q && (q.city || 'neonbay') === city && Number.isInteger(Q.step) && Q.step >= 0 && Q.step < stepsFor(q, st.story).length && cp && cp0) resumeQuest(world, st, { id: Q.id, step: Q.step, replay: Q.replay === true, cp, cp0, keep: Q.keep });
  }
  st.weather = themeOf(st, world) || world.map?.theme || 'evening';
  return st;
}
export { speedOf, forwardSpeed, sideSpeed };
