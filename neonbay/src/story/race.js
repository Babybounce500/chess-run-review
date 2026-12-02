// Benefizrennen: abgesperrte Strecke, Countdown, Kontrolltore, Gegner, Platzierung, Bestzeit, Medaillen.
import RACES from '../content/races.js';
import { createActor, stepActor, makePath } from './actors.js';
import { routePath, expandNodes, nodeId, pathAt, pathProject } from '../roadnet.js';
import { CHARACTERS } from '../content/characters.js';
import { createCar } from '../vehicles.js';
import { takeover } from './cars.js';

export const raceById = (id) => RACES.find((r) => r.id === id);
export const MEDALS = [null, 'Gold', 'Silber', 'Bronze'];

// Strecke und Kontrolltore eines Rennens
export function raceCourse(world, def) {
  const list = def.nodes || def.points;
  const full = list.slice(); for (let l = 1; l < def.laps; l++) full.push(...list.slice(1));
  let path;
  if (def.nodes) path = routePath(world, expandNodes(world, full.map(([i, j]) => nodeId(world, i, j))));
  else path = makePath(full);
  const gates = []; let s = 14;
  for (let k = 1; k < full.length; k++) {
    let x, z; if (def.nodes) { const n = world.roads.nodes[nodeId(world, ...full[k])]; x = n.x; z = n.z; } else [x, z] = full[k];
    const pr = pathProject(path, x, z, s, s + 340); s = pr.s;
    const p = pathAt(path, pr.s, {});
    gates.push({ x: p.x, z: p.z, s: pr.s, r: def.nodes ? 11 : 7.5 });
  }
  return { path, gates };
}

export function initRace(world, st, step, vars) {
  const def = raceById(step.race), { path, gates } = raceCourse(world, def);
  Object.defineProperty(vars, 'course', { value: { path, gates }, writable: true, enumerable: false });
  Object.assign(vars, { grip: def.grip || 0, count: 3.6, time: 0, gate: 0, bonus: 0, s: 8, place: def.rivals.length + 1, total: gates.length, finished: false, rivalTimes: [] });
  // Strecke absperren: kein Verkehr
  if (st.life) { st.life.closed = true; st.life.cars.length = 0; }
  // Startaufstellung. Mit Wagenwahl (step.rental): Der Veranstalter stellt den Rennwagen, der eigene bleibt stehen.
  const grid = pathAt(path, 8, {});
  const pick = st.rental !== undefined ? st.rental : (step.rental ? step.rental[0] : null); st.rental = undefined;
  if (pick) { const car = createCar(grid.x, grid.z, grid.h, 4, pick); takeover(st, car, { owner: def.giver || 'lotte', quest: true, race: true }); }
  st.car.x = grid.x; st.car.z = grid.z; st.car.h = grid.h; st.car.vx = st.car.vz = st.car.w = 0; st.car.damage = Math.min(st.car.damage, 30);
  st.mode = 'car'; st.player.x = grid.x; st.player.z = grid.z; st.player.h = grid.h;
  def.rivals.forEach((speed, i) => {
    const car = createActor(st, { path, s: 15 + i * 6.2, speed: 0, carType: undefined, type: (def.rivalTypes || ['sport', 'kompakt', 'limo', 'buggy', 'sport'])[i % (def.rivalTypes || [0, 1, 2, 3, 4]).length], color: (i * 3 + 1) % 8, lateral: i % 2 ? 0.3 : -3.1, role: 'rival' });
    car.actor.base = speed; car.actor.name = (def.names || ['Rasko', 'Mette', 'Okko', 'Fenja', 'Bosse'])[i] || 'Gegner ' + (i + 1);
  });
  if (def.names) st.actors.filter((c) => c.actor.role === 'rival')[0].paint = CHARACTERS.rasko.look.jacket;
}

export function updateRace(world, st, step, vars, dt, events) {
  const def = raceById(step.race);
  const { path, gates } = vars.course, rivals = st.actors.filter((c) => c.actor.role === 'rival');
  if (vars.count > 0) {
    const before = Math.ceil(vars.count - 0.6); vars.count = Math.max(0, vars.count - dt); const after = Math.ceil(vars.count - 0.6);
    st.car.vx = st.car.vz = st.car.w = 0;
    if (after !== before && after > 0) events.push({ type: 'count', n: after });
    if (vars.count === 0) events.push({ type: 'go' });
    for (const c of rivals) { c.vx = c.vz = 0; }
    return null;
  }
  vars.time += dt;
  const me = st.mode === 'car' ? st.car : st.player;
  const pr = pathProject(path, me.x, me.z, Math.max(0, vars.s - 12), Math.min(path.len, vars.s + 40));
  if (pr.d < 25) vars.s = pr.s;
  const g = gates[vars.gate];
  if (g) {
    const d = Math.hypot(me.x - g.x, me.z - g.z);
    if (d < g.r && st.mode === 'car') {
      vars.gate++; vars.s = Math.max(vars.s, g.s - 4);
      const clean = def.bonus && d < 3.2; if (clean) vars.bonus += def.bonus;
      events.push({ type: 'gate', n: vars.gate, of: gates.length, bonus: !!clean });
    }
  }
  const done = vars.gate >= gates.length;
  for (const c of rivals) {
    const a = c.actor;
    const lead = a.s - vars.s, rubber = lead > 70 ? 0.88 : lead < -70 ? 1.07 : 1;
    a.speed = a.done || a.finish ? 0 : a.base * rubber * (def.grip ? 0.92 : 1);
    stepActor(world, st, c, dt, { accel: 6.5 });
    if (!a.finish && a.s >= gates[gates.length - 1].s - 1) { a.finish = vars.time; vars.rivalTimes.push(vars.time); }
  }
  const mine = vars.time - vars.bonus;
  const ahead = rivals.filter((c) => (c.actor.finish ? c.actor.finish < mine || !done : !done && c.actor.s > vars.s)).length;
  vars.place = 1 + ahead;
  if (done) { vars.finished = true; return { time: Math.round(mine * 100) / 100, place: vars.place }; }
  if (vars.time > path.len / 5 + 70) return { time: vars.time, place: rivals.length + 1, timeout: true };
  return null;
}

export function recordRace(story, id, result) {
  const medal = result.place <= 3 ? result.place : 0, old = story.best[id];
  const better = !old || result.time < old.time;
  story.best[id] = { time: better ? result.time : old.time, place: old ? Math.min(old.place, result.place) : result.place, medal: old && old.medal ? (medal ? Math.min(medal, old.medal) : old.medal) : medal };
  return { medal, record: better && !!old };
}
