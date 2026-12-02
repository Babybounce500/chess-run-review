// Passanten: gehen auf den Gehwegen, warten, queren an Ampeln, springen zur Seite und fliehen.
// Niemand kann überfahren werden: Am Ende jedes Takts steht keine Figur in einem Auto.
import { DT, PEDS, specOf } from './config.js';
import { deepest, isFree } from './world.js';
import { roadNet, lightAt, nearestNode } from './roadnet.js';
import { speedOf, wrapAngle } from './vehicles.js';
import { rand, randInt } from './rng.js';

export const PED_R = 0.35;
const loop = (b, o) => ({ x0: b.x0 + o, x1: b.x1 - o, z0: b.z0 + o, z1: b.z1 - o });
export const perimeter = (r) => 2 * (r.x1 - r.x0 + r.z1 - r.z0);
// Punkt auf dem Rundweg: u läuft ab der Nordwestecke nach Osten, Süden, Westen, Norden
export function loopPoint(r, u) {
  const w = r.x1 - r.x0, d = r.z1 - r.z0, per = 2 * (w + d); u = ((u % per) + per) % per;
  if (u < w) return [r.x0 + u, r.z0];
  if (u < w + d) return [r.x1, r.z0 + u - w];
  if (u < 2 * w + d) return [r.x1 - (u - w - d), r.z1];
  return [r.x0, r.z1 - (u - 2 * w - d)];
}
const corners = (r) => { const w = r.x1 - r.x0, d = r.z1 - r.z0; return [0, w, w + d, 2 * w + d]; };

function place(world, L, p, focus, near, far) {
  for (let tries = 0; tries < 30; tries++) {
    const block = randInt(L, 0, world.blocks.length - 1), o = 2.1 + rand(L) * 1.1, r = loop(world.blocks[block], o), u = rand(L) * perimeter(r), [x, z] = loopPoint(r, u);
    if (focus) { const d = Math.hypot(x - focus.x, z - focus.z); if (d < near || d > far) continue; }
    if (!isFree(world, x, z, PED_R + 0.05)) continue;
    Object.assign(p, { x, z, y: 0, block, o, u, dir: rand(L) < 0.5 ? 1 : -1, speed: 1.0 + rand(L) * 0.7, state: 'walk', t: 0, vx: 0, vz: 0, road: false, walked: rand(L) * 9, h: 0, cross: null });
    return true;
  }
  return false;
}
export function spawnPed(world, st, L, focus, near = PEDS.near, far = PEDS.far) {
  const p = { id: L.nextId++, look: randInt(L, 0, 4095) };
  if (!place(world, L, p, focus, near, far)) return null;
  L.peds.push(p); return p;
}

// Ziel jenseits der Straße von einer Ecke aus (axis 'x' oder 'z')
function crossTarget(world, p, corner, axis) {
  const b = world.blocks[p.block], east = corner === 1 || corner === 2, south = corner === 2 || corner === 3;
  for (let k = 0; k < world.blocks.length; k++) {
    const c = world.blocks[k]; if (k === p.block) continue;
    if (axis === 'x') { const gap = east ? c.x0 - b.x1 : b.x0 - c.x1; if (gap < 5 || gap > 19 || Math.abs((south ? c.z1 : c.z0) - (south ? b.z1 : b.z0)) > 0.5) continue; }
    else { const gap = south ? c.z0 - b.z1 : b.z0 - c.z1; if (gap < 5 || gap > 19 || Math.abs((east ? c.x1 : c.x0) - (east ? b.x1 : b.x0)) > 0.5) continue; }
    const r = loop(c, p.o), x = axis === 'x' ? (east ? r.x0 : r.x1) : (east ? r.x1 : r.x0), z = axis === 'x' ? (south ? r.z1 : r.z0) : (south ? r.z0 : r.z1);
    const w = r.x1 - r.x0, d = r.z1 - r.z0, u = Math.abs(z - r.z0) < 0.1 ? (Math.abs(x - r.x0) < 0.1 ? 0 : w) : (Math.abs(x - r.x1) < 0.1 ? w + d : 2 * w + d);
    return { block: k, x, z, u };
  }
  return null;
}
function safeToCross(world, st, L, p) {
  const node = nearestNode(world, (p.x + p.cross.x) / 2, (p.z + p.cross.z) / 2), axis = Math.abs(p.cross.x - p.x) > Math.abs(p.cross.z - p.z) ? 'v' : 'h';
  if (roadNet(world).lights[node]) { const l = lightAt(world, node, axis, st.tick); return l.color === 'red' && l.left > 7.5; }
  const mx = (p.x + p.cross.x) / 2, mz = (p.z + p.cross.z) / 2;
  return ![st.car, ...L.cars].some((c) => speedOf(c) > 1 && Math.abs(c.x - mx) < 18 && Math.abs(c.z - mz) < 18);
}

// Figur schrittweise bewegen und aus Hindernissen schieben
const n = {};
function walk(world, p, vx, vz, dt) {
  const px = p.x, pz = p.z;
  p.x += vx * dt; p.z += vz * dt;
  for (let i = 0; i < 4; i++) { if (deepest(world, p.x, p.z, PED_R, n) <= 0.001) break; p.x += n.nx * (n.depth + 0.001); p.z += n.nz * (n.depth + 0.001); }
  if (deepest(world, p.x, p.z, PED_R, n) > 0.05 || Math.hypot(p.x - px, p.z - pz) > Math.hypot(vx, vz) * dt + 0.5) { p.x = px; p.z = pz; }
  const m = Math.hypot(p.x - px, p.z - pz); p.walked += m;
  if (m > 0.001) p.h = wrapAngle(p.h + wrapAngle(Math.atan2(vx, vz) - p.h) * Math.min(1, dt * 12));
}

function overlapsCar(c, x, z, pad) {
  if (Math.abs(c.x - x) > 5 || Math.abs(c.z - z) > 5) return null;
  const S = specOf(c), s = Math.sin(c.h), k = Math.cos(c.h);
  let best = null;
  for (const off of S.offsets) { const dx = x - c.x - s * off, dz = z - c.z - k * off, d = Math.hypot(dx, dz), depth = S.radius + PED_R + pad - d; if (depth > 0 && (!best || depth > best.depth)) best = { depth, nx: d > 1e-6 ? dx / d : -k, nz: d > 1e-6 ? dz / d : s }; }
  return best;
}
const clearOfCars = (cars, x, z) => !cars.some((c) => overlapsCar(c, x, z, 0));
// Sicherheitsnetz: aus jedem Auto heraus an eine freie Stelle
function eject(world, p, cars) {
  const hit = cars.map((c) => ({ c, o: overlapsCar(c, p.x, p.z, 0.02) })).find((e) => e.o);
  if (!hit) return false;
  const c = hit.c, s = Math.sin(c.h), k = Math.cos(c.h), side = (-(p.x - c.x) * k + (p.z - c.z) * s) >= 0 ? 1 : -1, w = specOf(c).width / 2 + PED_R + 0.25;
  const along = (p.x - c.x) * s + (p.z - c.z) * k;
  const tries = [[p.x + hit.o.nx * (hit.o.depth + 0.05), p.z + hit.o.nz * (hit.o.depth + 0.05)]];
  for (const q of [side, -side]) tries.push([c.x - k * w * q + s * along, c.z + s * w * q + k * along]);
  for (let r = 0.8; r <= 7; r += 0.4) for (let a = 0; a < 16; a++) tries.push([p.x + Math.sin(a * Math.PI / 8) * r, p.z + Math.cos(a * Math.PI / 8) * r]);
  for (const [x, z] of tries) if (isFree(world, x, z, PED_R) && clearOfCars(cars, x, z)) { p.x = x; p.z = z; return true; }
  return false;
}

export function stepPeds(world, st, L, cars, dt = DT) {
  const focus = L.focus === false ? null : st.mode === 'car' ? st.car : st.player;
  const movers = cars.filter((c) => speedOf(c) > 2.5);
  for (let i = L.peds.length - 1; i >= 0; i--) {
    const p = L.peds[i];
    if (focus) {
      const d = Math.hypot(p.x - focus.x, p.z - focus.z);
      if (d > PEDS.despawn || (L.peds.length > L.want.peds && d > 60)) { L.peds.splice(i, 1); continue; }
    }
    // Gefahr durch ein Auto: zur Seite springen
    if (p.state !== 'dodge') for (const c of movers) {
      const dx = p.x - c.x, dz = p.z - c.z; if (dx * dx + dz * dz > 400) continue;
      const v = speedOf(c), ux = c.vx / v, uz = c.vz / v, along = dx * ux + dz * uz, side = -dx * uz + dz * ux, w = specOf(c).width / 2;
      const player = c === st.car;
      if (along > -1.5 && along < 2.6 + v * (player ? 0.55 : 0.3) && Math.abs(side) < w + (player ? 1.15 : 0.55)) {
        const q = side > 0.05 ? 1 : side < -0.05 ? -1 : p.id % 2 ? 1 : -1;
        let vx = -uz * q, vz = ux * q;
        if (!isFree(world, p.x + vx * 1.8, p.z + vz * 1.8, PED_R)) { vx = -vx; vz = -vz; }
        p.state = 'dodge'; p.t = 0.45; p.vx = vx * 6.5; p.vz = vz * 6.5; p.from = [c.x, c.z]; p.cross = null;
        if (player && Math.hypot(dx, dz) < 14) L.events.push({ type: 'dodge', id: p.id, x: p.x, z: p.z });
        break;
      }
    }
    if (p.state === 'dodge') {
      p.t -= dt; p.y = Math.max(0, Math.sin((1 - p.t / 0.45) * Math.PI) * 0.45);
      walk(world, p, p.vx, p.vz, dt);
      if (p.t <= 0) { p.state = 'flee'; p.t = 1.6 + (p.id % 3) * 0.5; p.y = 0; }
    } else if (p.state === 'flee') {
      p.t -= dt;
      let dx = p.x - p.from[0], dz = p.z - p.from[1]; const d = Math.hypot(dx, dz) || 1;
      walk(world, p, dx / d * 3.8, dz / d * 3.8, dt);
      if (p.t <= 0 || d > 16) { p.state = 'back'; p.t = 0; }
    } else if (p.state === 'back') {
      const r = loop(world.blocks[p.block], p.o);
      const x = Math.max(r.x0, Math.min(r.x1, p.x)), z = Math.max(r.z0, Math.min(r.z1, p.z));
      const m = Math.min(Math.abs(x - r.x0), Math.abs(x - r.x1), Math.abs(z - r.z0), Math.abs(z - r.z1));
      const tx = m === Math.abs(x - r.x0) ? r.x0 : m === Math.abs(x - r.x1) ? r.x1 : x, tz = tx !== x ? z : m === Math.abs(z - r.z0) ? r.z0 : r.z1;
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz); p.t += dt;
      if (d < 0.25) {
        const w = r.x1 - r.x0, h = r.z1 - r.z0;
        p.u = Math.abs(tz - r.z0) < 0.01 ? tx - r.x0 : Math.abs(tx - r.x1) < 0.01 ? w + tz - r.z0 : Math.abs(tz - r.z1) < 0.01 ? w + h + r.x1 - tx : 2 * w + h + r.z1 - tz;
        p.state = 'walk'; p.t = 0;
      } else walk(world, p, dx / d * 1.8, dz / d * 1.8, dt);
      if (p.t > 12) { if (!focus || Math.hypot(p.x - focus.x, p.z - focus.z) > 30) place(world, L, p, focus, 40, PEDS.far); else p.t = 6; }
    } else if (p.state === 'idle') {
      p.t -= dt; if (p.t <= 0) p.state = 'walk';
    } else if (p.state === 'wait') {
      p.t += dt;
      if (safeToCross(world, st, L, p)) { p.state = 'cross'; p.t = 0; }
      else if (p.t > 22) { p.state = 'walk'; p.cross = null; }
    } else if (p.state === 'cross') {
      const dx = p.cross.x - p.x, dz = p.cross.z - p.z, d = Math.hypot(dx, dz); p.t += dt;
      if (d < 0.2) { p.block = p.cross.block; p.u = p.cross.u; p.cross = null; p.state = 'walk'; p.road = false; }
      else { walk(world, p, dx / d * 2.4, dz / d * 2.4, dt); if (p.t > 20) { p.state = 'back'; p.t = 0; p.cross = null; } }
    } else {
      const r = loop(world.blocks[p.block], p.o), per = perimeter(r), next = p.u + p.dir * p.speed * dt;
      const [x, z] = loopPoint(r, next);
      if (Math.hypot(x - p.x, z - p.z) > 0.6) { p.state = 'back'; p.t = 0; }
      else {
        // an Ecken manchmal die Straße queren
        const cs = corners(r);
        for (let c = 0; c < 4; c++) {
          const crossed = p.dir > 0 ? ((p.u % per) + per) % per <= cs[c] + 1e-9 && ((p.u % per) + per) % per + p.speed * dt > cs[c] : (((next % per) + per) % per) <= cs[c] && (((next % per) + per) % per) + p.speed * dt > cs[c];
          if (crossed && rand(L) < 0.3) { const t = crossTarget(world, p, c, rand(L) < 0.5 ? 'x' : 'z'); if (t) { p.cross = t; p.state = 'wait'; p.t = 0; } break; }
        }
        const dx = x - p.x, dz = z - p.z; p.walked += Math.hypot(dx, dz);
        if (Math.abs(dx) + Math.abs(dz) > 0.001) p.h = wrapAngle(p.h + wrapAngle(Math.atan2(dx, dz) - p.h) * Math.min(1, dt * 8));
        p.x = x; p.z = z; p.u = next;
        if (rand(L) < dt * 0.015) { p.state = 'idle'; p.t = 1.5 + rand(L) * 4; }
      }
    }
    // Der Spielfigur höflich ausweichen
    if (st.mode === 'foot' && p.state !== 'dodge') {
      const dx = p.x - st.player.x, dz = p.z - st.player.z, d = Math.hypot(dx, dz);
      if (d < 0.8 && d > 0.001) { walk(world, p, dx / d * 2.2, dz / d * 2.2, dt); if (p.state === 'walk') { p.state = 'back'; p.t = 0; } }
    }
    p.road = p.state === 'cross' || (p.road && (p.state === 'flee' || p.state === 'dodge' || p.state === 'back'));
    if (eject(world, p, cars)) { if (p.state === 'walk' || p.state === 'idle' || p.state === 'wait') { p.state = 'back'; p.t = 0; p.cross = null; } }
  }
  if (L.peds.length < L.want.peds) spawnPed(world, st, L, focus, 40, PEDS.far);
}
// Hupe: Passanten vor dem Auto gehen zur Seite
export function startle(L, car) {
  const s = Math.sin(car.h), c = Math.cos(car.h);
  for (const p of L.peds) {
    const dx = p.x - car.x, dz = p.z - car.z, along = dx * s + dz * c, side = -dx * c + dz * s;
    if (along > 0 && along < 12 && Math.abs(side) < 4 && p.state !== 'dodge') { const q = side >= 0 ? 1 : -1; p.state = 'dodge'; p.t = 0.45; p.vx = -c * q * 4; p.vz = s * q * 4; p.from = [car.x, car.z]; p.cross = null; }
  }
}
