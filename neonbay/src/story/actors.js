// Gesteuerte Fahrzeuge der Aufgaben (fahren auf festen Wegen) und Begleiter zu Fuß. Reine Logik.
import { createCar, carOverlap, carPenetration, speedOf, wrapAngle } from '../vehicles.js';
import { pathAt, pathProject, routePath, expandNodes, nodeId, routeBetween, makePath } from '../roadnet.js';
import { deepest, isFree } from '../world.js';
import { specOf } from '../config.js';

const pose = {}, ahead = {};

// Weg aus Knotenpunkten [[Spalte, Zeile], ...] oder aus freien Punkten
export function pathFromNodes(world, list) { return routePath(world, expandNodes(world, list.map(([i, j]) => nodeId(world, i, j)))); }
export { makePath, routeBetween };

let ids = 900000;
// cfg: { type, color, paint, path, s, speed, loop, role }
export function createActor(st, cfg) {
  const p = pathAt(cfg.path, cfg.s || 0, {});
  const car = createCar(p.x, p.z, p.h, cfg.color || 0, cfg.type);
  car.id = ++ids; if (cfg.paint) car.paint = cfg.paint;
  car.actor = { role: cfg.role || '', s: cfg.s || 0, v: 0, speed: cfg.speed || 0, ox: 0, oz: 0, px: p.x, pz: p.z, loop: !!cfg.loop, done: false, lateral: cfg.lateral || 0, hail: 0 };
  Object.defineProperty(car, 'path', { value: cfg.path, writable: true, enumerable: false });
  st.actors.push(car);
  return car;
}
export function setPath(car, path, s = 0) { car.path = path; car.actor.s = s; car.actor.done = false; const p = pathAt(path, s, pose); car.actor.ox = car.x - p.x; car.actor.oz = car.z - p.z; }

// Enge einer Kurve vor dem Fahrzeug -> Höchsttempo
function curveLimit(path, s, top, grip = 1) {
  pathAt(path, s + 1, pose); const h0 = pose.h;
  let limit = top;
  for (let d = 5; d <= 26; d += 5) { pathAt(path, Math.min(path.len, s + d), ahead); const turn = Math.abs(wrapAngle(ahead.h - h0)); if (turn > 0.5) limit = Math.min(limit, Math.sqrt(36 + 7 * Math.max(0, d - 6)) * grip); }
  return limit;
}

// Verkehr beiseiteschieben, damit Aufgabenfahrzeuge nicht durch andere hindurchfahren
function shove(world, st, car) {
  const L = st.life; if (!L) return;
  for (let i = L.cars.length - 1; i >= 0; i--) {
    const o = L.cars[i], n = {};
    if (carOverlap(o, car, n) <= 0.01) continue;
    const x = o.x, z = o.z, side = -(o.x - car.x) * Math.cos(car.h) + (o.z - car.z) * Math.sin(car.h) >= 0 ? 1 : -1;
    for (let k = 0; k < 14 && carOverlap(o, car) > 0.01; k++) { o.x -= Math.cos(car.h) * side * 0.3; o.z += Math.sin(car.h) * side * 0.3; }
    if (carOverlap(o, car) > 0.01 || carPenetration(world, o.x, o.z, o.h, null, specOf(o)) > 0.02) { o.x = x; o.z = z; L.cars.splice(i, 1); }
  }
}

export function stepActor(world, st, car, dt, opts = {}) {
  const a = car.actor, path = car.path; if (!path) return;
  // Stöße verschieben das Fahrzeug vom Weg; der Versatz baut sich wieder ab
  if (Math.abs(car.x - a.px) > 1e-7 || Math.abs(car.z - a.pz) > 1e-7) { a.ox += car.x - a.px; a.oz += car.z - a.pz; const m = Math.hypot(a.ox, a.oz); if (m > 2.2) { a.ox *= 2.2 / m; a.oz *= 2.2 / m; } }
  let want = a.speed;
  if (a.hail > 0) { a.hail -= dt; want = 0; }
  if (want > 0) want = curveLimit(path, a.s, want, opts.grip || 1);   // opts.grip: Rennfahrer nehmen Kurven schneller
  if (!a.loop) want = Math.min(want, Math.sqrt(Math.max(0, 8 * (path.len - a.s - 0.3))));
  // Nicht in die Spielfigur hineinfahren
  if (st.mode === 'foot') { const dx = st.player.x - car.x, dz = st.player.z - car.z, along = dx * Math.sin(car.h) + dz * Math.cos(car.h), side = -dx * Math.cos(car.h) + dz * Math.sin(car.h); if (along > 0 && along < 5 + a.v * 0.7 && Math.abs(side) < 2.1) want = 0; }
  a.v += Math.max(-14 * dt, Math.min((opts.accel || 5) * dt, want - a.v));
  if (a.v < 0.02) a.v = 0;
  const old = { x: car.x, z: car.z, h: car.h, s: a.s };
  a.s += a.v * dt;
  if (a.loop) { if (a.s >= path.len) a.s -= path.len; }
  else if (a.s >= path.len - 0.7) { a.s = Math.min(a.s, path.len); a.done = true; a.v = 0; }
  const k = Math.max(0, 1 - dt * 1.4); a.ox *= k; a.oz *= k;
  pathAt(path, a.s, pose);
  car.x = pose.x - Math.cos(pose.h) * a.lateral + a.ox; car.z = pose.z + Math.sin(pose.h) * a.lateral + a.oz;
  car.h = wrapAngle(car.h + wrapAngle(pose.h - car.h) * Math.min(1, dt * 9));
  if (carPenetration(world, car.x, car.z, car.h, null, specOf(car)) > 0.05 && (a.ox || a.oz)) { car.x -= a.ox; car.z -= a.oz; a.ox = a.oz = 0; }
  // Nie in das Spielerfahrzeug hineinfahren
  for (const o of [st.car, st.stash, ...(opts.solid || [])]) {
    if (!o || o === car) continue;
    const after = carOverlap(car, o); if (after <= 0.02) continue;
    const nx = car.x, nz = car.z, nh = car.h; car.x = old.x; car.z = old.z; car.h = old.h; const before = carOverlap(car, o);
    if (after > before + 1e-6) { a.s = old.s; a.v = 0; break; }
    car.x = nx; car.z = nz; car.h = nh;
  }
  shove(world, st, car);
  car.vx = (car.x - old.x) / dt; car.vz = (car.z - old.z) / dt; car.w = 0; car.braking = want < a.v - 1;
  a.px = car.x; a.pz = car.z;
}

/* ---------- Begleiter zu Fuß: folgen der Spur der Spielfigur ---------- */
export function createFollower(who, x, z) { return { who, x, z, y: 0, h: 0, walked: 0, moving: 0, trail: [], active: false }; }
export function stepFollower(world, st, f, dt) {
  f.moving = 0;
  if (!f.active || st.mode !== 'foot') return;
  const p = st.player, last = f.trail[f.trail.length - 1] || [f.x, f.z];
  const dist = Math.hypot(p.x - f.x, p.z - f.z);
  if (dist > 28) return;                                    // zu weit weg: bleibt stehen und wartet
  if (Math.hypot(p.x - last[0], p.z - last[1]) > 0.6) f.trail.push([p.x, p.z]);
  if (f.trail.length > 90) f.trail.shift();
  if (dist < 1.7) { f.trail.length = 0; return; }
  let t = f.trail[0] || [p.x, p.z];
  while (f.trail.length > 1 && Math.hypot(t[0] - f.x, t[1] - f.z) < 0.35) { f.trail.shift(); t = f.trail[0]; }
  const dx = t[0] - f.x, dz = t[1] - f.z, d = Math.hypot(dx, dz) || 1, speed = Math.min(dist > 5 ? 6.4 : 3.6, d / dt);
  const px = f.x, pz = f.z, n = {};
  f.x += dx / d * speed * dt; f.z += dz / d * speed * dt;
  for (let i = 0; i < 4; i++) { if (deepest(world, f.x, f.z, 0.35, n) <= 0.001) break; f.x += n.nx * (n.depth + 0.001); f.z += n.nz * (n.depth + 0.001); }
  if (!isFree(world, f.x, f.z, 0.3)) { f.x = px; f.z = pz; }
  const m = Math.hypot(f.x - px, f.z - pz); f.walked += m; f.moving = m > 0.001 ? 1 : 0;
  if (m > 0.001) f.h = Math.atan2(f.x - px, f.z - pz);
  // hängt der Begleiter, holt er auf dem Weg auf
  f.stuck = m < speed * dt * 0.2 ? (f.stuck || 0) + dt : 0;
  if (f.stuck > 1.5 && f.trail.length) { const q = f.trail.shift(); f.x = q[0]; f.z = q[1]; f.stuck = 0; }
}
export { speedOf, pathProject, pathAt };
