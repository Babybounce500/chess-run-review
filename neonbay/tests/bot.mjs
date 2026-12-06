// Automatischer Spieler für die Logiktests: bedient das Spiel nur über Eingaben (wie ein Mensch mit Tasten).
// Wegsuche auf einem Raster, Fahren mit Vorausschau, Gespräche weiterklicken.
import { step, allCars } from '../src/sim.js';
import { isFree, roadPoses } from '../src/world.js';
import { makePath, pathAt, pathProject } from '../src/roadnet.js';
import { onRoadway } from '../src/places.js';
import { actions, answer, questById, stepsOf } from '../src/story/engine.js';
import { current, isChoice } from '../src/dialog.js';
import { npcList } from '../src/interact.js';
import { speedOf, forwardSpeed, wrapAngle } from '../src/vehicles.js';
import { distanceToCar } from '../src/player.js';
import { DT, specOf } from '../src/config.js';

const grids = new WeakMap();
function gridFor(world, car) {
  let g = grids.get(world); if (!g) grids.set(world, g = {});
  const key = car ? 'car' : 'foot'; if (g[key]) return g[key];
  const cell = car ? 2 : 1, n = Math.ceil(600 / cell), free = new Uint8Array(n * n), cost = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -300 + (i + 0.5) * cell, z = -300 + (j + 0.5) * cell;
    let ok = isFree(world, x, z, car ? 1.45 : 0.46);
    if (ok && car && world.parked.some((p) => Math.hypot(p.x - x, p.z - z) < 2.9)) ok = false;
    free[j * n + i] = ok ? 1 : 0;
    cost[j * n + i] = car ? (onRoadway(world, x, z, -1.2) ? 1 : onRoadway(world, x, z) ? 1.5 : isFree(world, x, z, 3) ? 2.4 : 5) : (isFree(world, x, z, 1) ? 1 : 1.6);
  }
  return (g[key] = { cell, n, free, cost });
}
// A* mit Haufen; gibt eine Punktfolge zurück
export function findPath(world, a, b, car, avoid = []) {
  const { cell, n, free, cost } = gridFor(world, car);
  const idx = (x, z) => Math.max(0, Math.min(n - 1, Math.floor((z + 300) / cell))) * n + Math.max(0, Math.min(n - 1, Math.floor((x + 300) / cell)));
  const nearestFree = (p) => { const s = idx(p.x, p.z); if (free[s]) return s; for (let r = 1; r < 40; r++) { let best = -1, bd = Infinity; for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const k = s + dj * n + di; if (k >= 0 && k < n * n && free[k] && Math.hypot(di, dj) < bd) { bd = Math.hypot(di, dj); best = k; } } if (best >= 0) return best; } return s; };
  const start = nearestFree(a), goal = nearestFree(b), gx = goal % n, gz = (goal / n) | 0;
  const dist = new Float64Array(n * n).fill(Infinity), prev = new Int32Array(n * n).fill(-1), done = new Uint8Array(n * n);
  const heap = [], push = (k, p) => { heap.push([p, k]); let i = heap.length - 1; while (i) { const m = (i - 1) >> 1; if (heap[m][0] <= p) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } return top[1]; };
  dist[start] = 0; push(start, 0);
  while (heap.length) {
    const u = pop(); if (u === goal) break; if (done[u]) continue; done[u] = 1;
    const ux = u % n, uz = (u / n) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const vx = ux + di, vz = uz + dj; if (vx < 0 || vz < 0 || vx >= n || vz >= n) continue;
      const v = vz * n + vx; if (!free[v] || done[v] || (avoid.length && avoid.some((o) => Math.hypot(-300 + (vx + 0.5) * cell - o.x, -300 + (vz + 0.5) * cell - o.z) < o.r)) || (di && dj && (!free[uz * n + vx] || !free[vz * n + ux]))) continue;
      const d = dist[u] + (di && dj ? Math.SQRT2 : 1) * cost[v];
      if (d < dist[v]) { dist[v] = d; prev[v] = u; push(v, d + Math.hypot(vx - gx, vz - gz)); }
    }
  }
  if (!Number.isFinite(dist[goal])) return null;
  const out = [];
  for (let k = goal; k !== -1; k = prev[k]) out.unshift([-300 + (k % n + 0.5) * cell, -300 + (((k / n) | 0) + 0.5) * cell]);
  out.push([b.x, b.z]);
  // glätten
  for (let pass = 0; pass < (car ? 6 : avoid.length ? 0 : 1); pass++) for (let i = 1; i < out.length - 1; i++) {
    const x = (out[i - 1][0] + out[i][0] * 2 + out[i + 1][0]) / 4, z = (out[i - 1][1] + out[i][1] * 2 + out[i + 1][1]) / 4;
    if (isFree(world, x, z, car ? 1.3 : 0.45)) out[i] = [x, z];
  }
  return out.length > 1 ? out : [[a.x, a.z], [b.x, b.z]];
}

export function createBot(world, st) {
  return { world, st, nav: null, stuck: 0, back: 0, ticks: 0, fails: [], events: [], log: [], hold: {} };
}
function navTo(bot, goal, car) {
  const st = bot.st, me = car ? st.car : st.player;
  let n = bot.nav;
  if (!n || n.car !== car || Math.hypot(n.goal.x - goal.x, n.goal.z - goal.z) > (car ? 5 : 1.5) || (n.age += DT) > (n.every || 30)) {
    // zu Fuß um nahe Fahrzeuge herum
    const avoid = car ? [] : allCars(st).filter((c) => Math.hypot(c.x - me.x, c.z - me.z) < 30).flatMap((c) => { const S = specOf(c); return S.offsets.map((o) => ({ x: c.x + Math.sin(c.h) * o, z: c.z + Math.cos(c.h) * o, r: S.radius + 0.45 })); }).filter((o) => Math.hypot(o.x - me.x, o.z - me.z) > o.r && Math.hypot(o.x - goal.x, o.z - goal.z) > o.r);
    const pts = findPath(bot.world, me, goal, car, avoid) || findPath(bot.world, me, goal, car); if (!pts) return null;
    n = bot.nav = { car, goal: { x: goal.x, z: goal.z }, path: makePath(pts), s: 0, age: 0 };
  }
  const pr = pathProject(n.path, me.x, me.z, n.s - 4, n.s + 25);
  n.s = pr.s; if (pr.d > 9) n.age = 99;
  return n;
}
function walkInput(bot, goal, sprint) {
  const p = bot.st.player, d = Math.hypot(goal.x - p.x, goal.z - p.z);
  let tx = goal.x, tz = goal.z;
  if (d > 0.8) { const n = navTo(bot, goal, false); if (n) { const q = pathAt(n.path, Math.min(n.path.len, n.s + 1.1)); tx = q.x; tz = q.z; } }
  const dx = tx - p.x, dz = tz - p.z, l = Math.hypot(dx, dz) || 1;
  // an Hindernissen (Autos, Figuren) seitlich vorbei
  bot.stuck = Math.hypot(p.vx, p.vz) < 0.6 ? bot.stuck + DT : Math.max(0, bot.stuck - DT * 0.5);
  if (bot.stuck > 0.8) { bot.back = 0.8; bot.stuck = 0; bot.side = -(bot.side || 1); if (bot.nav) bot.nav.age = 99; }
  if (bot.back > 0) { bot.back -= DT; return { mx: -dz / l * bot.side + dx / l * 0.2, mz: dx / l * bot.side + dz / l * 0.2, jump: bot.back > 0.7 }; }
  return { mx: dx / l, mz: dz / l, sprint: sprint && d > 5 };
}
// Fahren entlang eines Wegs; top = Höchsttempo, stopAt = Strecke bis zum Halt
function steerAlong(bot, path, s, top, stopDist, grip = 1, lat = 0) {
  const c = bot.st.car, v = forwardSpeed(c), look = 4.5 + Math.abs(v) * 0.45;
  const q = pathAt(path, Math.min(path.len, s + look));
  if (lat) { q.x -= Math.cos(q.h) * lat; q.z += Math.sin(q.h) * lat; }      // seitlich versetzt zielen (Überholen)
  const diff = wrapAngle(Math.atan2(q.x - c.x, q.z - c.z) - c.h);
  let limit = top;
  const h0 = pathAt(path, Math.min(path.len, s + 1)).h;
  for (let d = 4; d < 45; d += 4) { const h = pathAt(path, Math.min(path.len, s + d + 3)).h, turn = Math.abs(wrapAngle(h - h0)); if (turn > 0.35) { const corner = (turn > 1.1 ? 6.5 : turn > 0.7 ? 8.5 : 12) * grip; limit = Math.min(limit, Math.sqrt(corner * corner + 2 * 9 * Math.max(0, d - 5))); } }
  if (Math.abs(diff) > 0.6) limit = Math.min(limit, 7);
  if (stopDist !== undefined) limit = Math.min(limit, Math.sqrt(2 * 7 * Math.max(0, stopDist)));
  const input = { steer: Math.max(-1, Math.min(1, -diff * 2.2)), gas: 0, brake: 0 };
  if (v < limit - 0.5) input.gas = 1; else if (v > limit + 1) input.brake = Math.min(1, (v - limit) / 4);
  if (limit < 0.6) { input.gas = 0; input.brake = v > 0.3 ? 1 : 0; }
  // festgefahren: zurücksetzen
  bot.stuck = Math.abs(v) < 0.7 && limit > 2 ? bot.stuck + DT : Math.max(0, bot.stuck - DT);
  if (bot.stuck > 1.4) { bot.back = 1.1; bot.stuck = 0; bot.side = Math.abs(diff) > 0.2 ? Math.sign(diff) : -(bot.side || 1); bot.backs = (bot.backs || 0) + 1; }
  if (bot.back > 0) { bot.back -= DT; if (bot.back <= 0 && bot.nav) bot.nav.age = 99; return { steer: bot.side, gas: 0, brake: 1 }; }
  return input;
}
// Überholen im Rennen: ein Gegner voraus auf meiner Linie -> seitlich versetzt am Gegner vorbeizielen (Versatz zur Wegmitte in m)
function overtake(bot, path) {
  const me = bot.st.car, S = Math.sin(me.h), C = Math.cos(me.h);
  let best = null;
  for (const r of bot.st.actors) {
    if (!r.actor || r.actor.role !== 'rival') continue;
    const dx = r.x - me.x, dz = r.z - me.z, along = dx * S + dz * C, side = -dx * C + dz * S;
    if (along > 1 && along < 26 + Math.max(0, forwardSpeed(me)) * 0.5 && Math.abs(side) < 3.4 && (!best || along < best.along)) best = { r, along, side };
  }
  if (!best) { bot.pass = 0; return bot.lat = (bot.lat || 0) * 0.96; }
  const pr = pathProject(path, best.r.x, best.r.z), pp = pathAt(path, pr.s), rl = -(best.r.x - pp.x) * Math.cos(pp.h) + (best.r.z - pp.z) * Math.sin(pp.h);
  if (!bot.pass) bot.pass = best.side >= 0 ? -1 : 1;                                  // Seite einmal wählen und beibehalten
  const want = Math.max(-5.2, Math.min(5.2, rl + bot.pass * 3.6));
  bot.lat = (bot.lat || 0) + (want - (bot.lat || 0)) * 0.15;
  return bot.lat;
}
function driveInput(bot, goal, { top = 24, stop = false, near = 0 } = {}) {
  const c = bot.st.car, d = Math.hypot(goal.x - c.x, goal.z - c.z);
  if (stop && d < Math.max(2.5, near)) return { gas: 0, brake: forwardSpeed(c) > 0.4 ? 1 : 0 };
  let n = navTo(bot, goal, true);
  if (!n) { const q = roadPoses(bot.world, goal.x, goal.z)[0]; if (q) n = navTo(bot, q, true); }      // Ziel abseits der Straße: bis zur nächsten Fahrbahn fahren
  if (!n) return {};
  const input = steerAlong(bot, n.path, n.s, top, stop ? Math.max(0, n.path.len - n.s - 1.5) : undefined);
  // Ziel hinter uns und nah: rückwärts hin
  const diff = wrapAngle(Math.atan2(goal.x - c.x, goal.z - c.z) - c.h);
  if (d < 13 && Math.abs(diff) > 2.1 && bot.back <= 0) return forwardSpeed(c) > 1.5 ? { brake: 1 } : { brake: 0.6, steer: Math.sign(diff) * 0.5 };
  return input;
}
// Zu einem Ziel gelangen: zu Fuß oder mit dem Auto, wie es passt
function travel(bot, goal, { foot = false, r = 5, stop = true, top, sprint = true, needCar = false } = {}) {
  const st = bot.st;
  if (foot) {
    if (st.mode === 'car') return leaveCar(bot);
    return walkInput(bot, goal, sprint);
  }
  if (st.mode === 'foot') {
    if (!needCar && Math.hypot(goal.x - st.player.x, goal.z - st.player.z) < 30) return walkInput(bot, goal, sprint);
    if (distanceToCar(st.car, st.player.x, st.player.z) <= 1.6) { const a = actions(bot.world, st).primary; if (a && (a.kind === 'enter')) return { use: true }; }
    return walkToCar(bot);
  }
  return driveInput(bot, goal, { stop, near: r * 0.55, top });
}
function leaveCar(bot) {
  const st = bot.st;
  if (speedOf(st.car) > 0.6) return { brake: forwardSpeed(st.car) > 0.3 ? 1 : 0, gas: forwardSpeed(st.car) < -0.3 ? 1 : 0 };
  return { use: true };
}
function walkToCar(bot) {
  const st = bot.st, c = st.car, S = specOf(c), side = S.width / 2 + 0.8;
  const spots = [[-1, 0], [1, 0]].map(([k]) => ({ x: c.x - Math.cos(c.h) * side * k, z: c.z + Math.sin(c.h) * side * k })).filter((q) => isFree(bot.world, q.x, q.z, 0.45));
  const p = st.player, q = spots.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] || c;
  return walkInput(bot, q, true);
}
function interact(bot, who) {
  const st = bot.st, n = npcList(bot.world, st).find((n) => n.who === who);
  if (!n) return {};
  const a = actions(bot.world, st).primary;
  if (st.mode === 'foot' && a && a.kind === 'talk' && a.who === who) return bot.ticks % 20 === 0 ? { use: true } : {};
  const me = st.mode === 'car' ? st.car : st.player, d = Math.hypot(n.x - me.x, n.z - me.z);
  if (st.mode === 'car') return d < 24 ? leaveCar(bot) : driveInput(bot, n, { stop: true, near: 16 });
  if (d < 2.2) return distanceToCar(st.car, st.player.x, st.player.z) < 3 ? walkInput(bot, { x: n.x + (n.x - st.car.x) * 0.5, z: n.z + (n.z - st.car.z) * 0.5 }, false) : walkInput(bot, n, false);
  return travel(bot, n, { r: 12 });
}
// Hinter einem Fahrzeug herfahren, Wunschabstand "gap"
function pursue(bot, target, gap, top = 30) {
  const st = bot.st;
  if (st.mode === 'foot') return walkToCarAndEnter(bot);
  const c = st.car, d = Math.hypot(target.x - c.x, target.z - c.z), tv = speedOf(target);
  const lead = Math.min(14, tv * 0.7);
  const goal = { x: target.x + Math.sin(target.h) * (d > 25 ? lead : 0), z: target.z + Math.cos(target.h) * (d > 25 ? lead : 0) };
  if (!bot.nav || bot.nav.every !== 0.7) bot.nav = null;
  const n = navTo(bot, goal, true); if (!n) return {};
  n.every = 0.7;
  const speed = Math.max(0, Math.min(top, tv + (d - gap) * 0.9));
  return steerAlong(bot, n.path, n.s, speed);
}
function walkToCarAndEnter(bot) {
  const st = bot.st, a = actions(bot.world, st).primary;
  if (a && a.kind === 'enter') return { use: true };
  return walkToCar(bot);
}

function decide(bot) {
  const st = bot.st, world = bot.world, Q = st.quest;
  const s = stepsOf(st)[Q.step], v = Q.vars, me = st.mode === 'car' ? st.car : st.player;
  const nearest = (list) => list.sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
  const actor = (role) => st.actors.find((c) => c.actor.role.startsWith(role));
  const use = (kind) => { const a = actions(world, st).primary; return a && a.kind === kind; };
  switch (s.type) {
    case 'talk': return interact(bot, s.who);
    case 'enter': return walkToCarAndEnter(bot);
    case 'goto': return travel(bot, v.at, { foot: s.mode === 'foot' || (!s.mode && Math.hypot(v.at.x - me.x, v.at.z - me.z) < 140), r: s.r || 6, stop: !!s.stop, needCar: s.mode === 'car' });
    case 'points': { const open = v.list.map((p, i) => ({ ...p, i })).filter((p) => !v.done[p.i]); const goal = s.ordered ? open[0] : nearest(open); if (!goal) return {}; if (s.mode === 'foot') { if (Math.hypot(goal.x - me.x, goal.z - me.z) > 60 && st.mode === 'car') return driveInput(bot, goal, { stop: true, near: 20 }); if (st.mode === 'foot' && Math.hypot(goal.x - me.x, goal.z - me.z) > 90 && Math.hypot(goal.x - st.car.x, goal.z - st.car.z) < Math.hypot(goal.x - me.x, goal.z - me.z) * 1.5) return walkToCarAndEnter(bot); return travel(bot, goal, { foot: true }); } return travel(bot, goal, { r: s.r || 6, stop: !!s.stop, needCar: s.mode === 'car' }); }
    case 'search': { const open = v.list.map((p, i) => ({ ...p, i })).filter((p) => !v.done[p.i]); const goal = s.ordered ? open[0] : nearest(open); if (!goal) return {}; if (st.mode === 'car') return Math.hypot(goal.x - me.x, goal.z - me.z) < 35 ? leaveCar(bot) : driveInput(bot, goal, { stop: true, near: 22 }); return walkInput(bot, goal, true); }
    case 'lead': { if (st.mode === 'car') return Math.hypot(v.f.x - me.x, v.f.z - me.z) < 25 ? leaveCar(bot) : driveInput(bot, v.f, { stop: true, near: 15 }); return walkInput(bot, v.f.active ? v.to : v.f, !v.f.active); }
    case 'ferry': { const aboard = v.people.filter((p) => p.state === 1).length, wait = v.people.filter((p) => p.state === 0); const goal = aboard >= s.seats || !wait.length ? v.to : nearest(wait.map((p) => ({ x: p.x, z: p.z }))); if (st.mode === 'foot') return walkToCarAndEnter(bot); return driveInput(bot, goal, { stop: true, near: 5, top: s.load ? 12 : 22 }); }
    case 'borrow': { const c = actor('driver'); if (!c) return {}; if (st.mode === 'car') return leaveCar(bot); const a = actions(world, st); if (a.primary && a.primary.kind === 'borrow') return { use: true }; if (a.secondary && a.secondary.kind === 'hail' && Math.hypot(c.x - me.x, c.z - me.z) < 24 && !(c.actor.hail > 1)) return { alt: true }; if (c.actor.v < 0.5) return walkInput(bot, { x: c.x - Math.cos(c.h) * 1.9, z: c.z + Math.sin(c.h) * 1.9 }, true); const at = v.at, wx = at.x - Math.cos(at.h) * 4.5, wz = at.z + Math.sin(at.h) * 4.5; return Math.hypot(wx - me.x, wz - me.z) > 1.5 ? walkInput(bot, { x: wx, z: wz }, true) : {}; }
    case 'giveback': return st.mode === 'foot' ? walkToCarAndEnter(bot) : driveInput(bot, v.at, { stop: true, near: 5 });
    case 'chase': { const c = actor('target'); return pursue(bot, c, 7.5, 28); }
    case 'follow': { const c = actor('target'); if (c.actor.done) return pursue(bot, c, Math.min(16, s.max * 0.5)); return pursue(bot, c, Math.min(24, (s.min + s.max) / 2), 20); }
    case 'recover': {
      if (v.cur >= 0 && st.car.borrowed && st.car.borrowed.i === v.cur) return st.mode === 'foot' ? walkToCarAndEnter(bot) : driveInput(bot, v.to, { stop: true, near: 5, top: s.gentle ? 11 : 22 });
      const c = nearest(st.actors.filter((c) => c.actor.role.startsWith('take'))); if (!c) return {};
      if (use('borrow')) return { use: true };
      const d = Math.hypot(c.x - me.x, c.z - me.z);
      if (st.mode === 'car') return d < 22 ? leaveCar(bot) : driveInput(bot, c, { stop: true, near: 14 });
      return d > 90 && Math.hypot(st.car.x - me.x, st.car.z - me.z) < 40 ? walkToCarAndEnter(bot) : walkInput(bot, { x: c.x - Math.cos(c.h) * (specOf(c).width / 2 + 0.9), z: c.z + Math.sin(c.h) * (specOf(c).width / 2 + 0.9) }, true);
    }
    case 'escort': { const truck = actor('truck'), b = actor('blocker'); if (b) return pursue(bot, b, 5.5, 26); return pursue(bot, truck, 13, 22); }
    case 'find': { const c = actor('lost'); return travel(bot, c, { r: 14 }); }
    case 'shake': {
      if (st.mode === 'foot') return walkToCarAndEnter(bot);
      // fortlaufend zu weit entfernten Kreuzungen flüchten
      const hunters = st.actors.filter((c) => c.actor.role === 'hunter');
      if (!bot.flee || Math.hypot(bot.flee.x - me.x, bot.flee.z - me.z) < 18) {
        const opts = world.roads.nodes.filter((n) => { const d = Math.hypot(n.x - me.x, n.z - me.z); return d > 70 && d < 190; });
        const score = (n) => Math.min(...hunters.map((h) => Math.hypot(n.x - h.x, n.z - h.z))) - Math.abs(wrapAngle(Math.atan2(n.x - me.x, n.z - me.z) - me.h)) * 35;
        bot.flee = opts.sort((a, b) => score(b) - score(a))[0];
      }
      return driveInput(bot, bot.flee, { top: 27 });
    }
    case 'switches': { const i = s.order[v.pos], goal = v.list[i]; if (st.mode === 'car') return Math.hypot(goal.x - me.x, goal.z - me.z) < 30 ? leaveCar(bot) : driveInput(bot, goal, { stop: true, near: 18 }); const a = actions(world, st).primary; if (a && a.kind === 'switch' && a.i === i) return bot.ticks % 20 === 0 ? { use: true } : {}; return walkInput(bot, goal, true); }
    case 'gather': { const open = s.people.map((p, i) => ({ who: p.who, ...v.list[i], i })).filter((p) => !v.done[p.i]); const goal = nearest(open); return goal ? interact(bot, goal.who) : {}; }
    case 'catch': { const b = v.bird; if (st.mode === 'car') return leaveCar(bot); return walkInput(bot, b, true); }
    case 'drift': {
      if (st.mode === 'foot') return walkToCarAndEnter(bot);
      // breite Straße im Zielgebiet: anfahren, dann mit Handbremse schlingern
      const c = st.car, centre = { x: s.center[1], z: s.center[2] };
      const x0 = -200, z0 = 19;
      if (!bot.drift) bot.drift = { phase: 'go', t: 0, dir: 1 };
      const dr = bot.drift; dr.t += DT;
      if (dr.phase === 'go') { const end = { x: x0 + 62 * dr.dir, z: z0 }; if (Math.abs(c.z - z0) < 5 && Math.cos(c.h - (dr.dir > 0 ? Math.PI / 2 : -Math.PI / 2)) > 0.9 && speedOf(c) > 13) { dr.phase = 'slide'; dr.t = 0; } if (Math.hypot(c.x - end.x, c.z - end.z) < 14 || dr.t > 14) { dr.dir *= -1; dr.t = 0; } return driveInput(bot, { x: x0 + 62 * dr.dir, z: z0 }, { top: 19 }); }
      if (dr.t > 1.6 || speedOf(c) < 5 || Math.hypot(c.x - centre.x, c.z - centre.z) > s.radius) { dr.phase = 'go'; dr.t = 0; }
      const wob = Math.floor(dr.t / 0.55) % 2 ? -1 : 1;
      return { steer: wob, hand: dr.t % 0.55 < 0.3, gas: 1 };
    }
    // Minispiele
    case 'slalom': { if (st.mode === 'foot') return walkToCarAndEnter(bot); if (v.count > 0) return {}; const g = v.gates[v.k]; return g ? driveInput(bot, g, { top: bot.slalomTop || 13 }) : {}; }
    case 'timing': { if (st.mode === 'foot') return walkToCarAndEnter(bot); return v.phase === 0 ? driveInput(bot, v.from, { top: 14 }) : driveInput(bot, v.to, { top: (s.band[0] + s.band[1]) / 2 }); }
    case 'collect': { const open = v.done.map((d, i) => i).filter((i) => !v.done[i]).slice(0, s.window || 99).map((i) => ({ ...v.list[i], i })); const goal = nearest(open); if (!goal) return {}; return travel(bot, goal, { foot: s.mode === 'foot', r: s.r || 3, stop: false, needCar: s.mode === 'car', top: 16 }); }
    case 'photo': {
      if (st.mode === 'car') return leaveCar(bot);
      if (actions(world, st).primary && actions(world, st).primary.kind === 'photo') return bot.ticks % 12 === 0 ? { use: true } : {};
      const open = v.list.map((p, i) => ({ ...p, i })).filter((p) => !v.done[p.i]), goal = nearest(open); if (!goal) return {};
      const [lo, hi] = s.range || [6, 24], d = Math.hypot(goal.x - me.x, goal.z - me.z);
      if (d < lo + 1) return walkInput(bot, { x: me.x - (goal.x - me.x), z: me.z - (goal.z - me.z) }, false);   // zu nah: zurück
      return walkInput(bot, goal, d > hi);
    }
    case 'memory': {
      if (st.mode === 'car') return leaveCar(bot);
      bot.pick = () => s.codes[v.round][st.talk.picked.length]; bot.memPick = true;
      const a = actions(world, st).primary; if (a && a.kind === 'memory') return bot.ticks % 20 === 0 ? { use: true } : {};
      return walkInput(bot, v.at, true);
    }
    case 'race': {
      const { path, gates } = v.course; if (v.count > 0) return {};
      const pr = pathProject(path, st.car.x, st.car.z, v.s - 10, v.s + 30);
      const g = gates[v.gate];
      if (pr.d > 10 && g) return driveInput(bot, g, { top: 18 });
      return steerAlong(bot, path, pr.s, bot.raceTop || 32, undefined, bot.raceGrip || 1.3, overtake(bot, path));
    }
    default: return {};
  }
}

// Einen Takt spielen
export function tickBot(bot) {
  const st = bot.st; bot.ticks++;
  if (st.talk) { const line = current(st); const ev = answer(bot.world, st, isChoice(line) ? (bot.pick ? bot.pick(line) : 0) : 0, []); bot.events.push(...ev); return ev; }
  const input = st.quest && !st.quest.failed ? decide(bot) : {};
  if (process.env.BOTLOG && bot.ticks % Number(process.env.BOTLOG) === 0) console.log("in", JSON.stringify(input), "pl", st.player.x.toFixed(2), st.player.z.toFixed(2), st.mode, bot.nav && [bot.nav.s.toFixed(1), bot.nav.path.len.toFixed(1)]);
  const events = step(bot.world, st, input);
  for (const e of events) { if (e.type === 'fail') bot.fails.push(st.quest.id + ' Ziel ' + st.quest.step + ': ' + e.reason); if (e.type === 'step' || e.type === 'moved') { bot.nav = null; bot.stuck = 0; bot.back = 0; bot.flee = null; bot.drift = null; if (e.type === 'step' && bot.memPick) { bot.pick = null; bot.memPick = false; } } }
  bot.events.push(...events);
  return events;
}
// Läuft, bis die laufende Aufgabe erledigt ist oder die Zeit um ist. Rückgabe: Sekunden oder null.
export function playQuest(bot, seconds = 600, until) {
  const st = bot.st, id = st.quest && st.quest.id; let t = 0;
  while (st.quest && st.quest.id === id) {
    tickBot(bot); t += DT;
    if (until && until(bot)) return t;
    if (t > seconds) return null;
  }
  while (st.talk) tickBot(bot);
  return t;
}
export { interact, walkInput, allCars };
