// Verkehr und Passanten ohne Browser: node tests/life-test.mjs   (Dauerlauf: 30 simulierte Minuten; SOAK=<Minuten>)
import v8 from 'node:v8';
import vm from 'node:vm';
import { createWorld } from '../src/world.js';
import { createState, step, allCars } from '../src/sim.js';
import { createLife } from '../src/life.js';
import { roadNet, lightAt, routePath, routeBetween, pathAt, expandNodes } from '../src/roadnet.js';
import { npcList, primaryAction } from '../src/interact.js';
import { createCar, carOverlap, carPenetration, speedOf } from '../src/vehicles.js';
import { isFree } from '../src/world.js';
import { createRng } from '../src/rng.js';
import { SEED, DT, specOf } from '../src/config.js';
import { RESIDENTS, homeOf } from '../src/content/characters.js';

v8.setFlagsFromString('--expose-gc'); const gc = vm.runInNewContext('gc');
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 500) : '')); } };
const section = (t) => console.log('\n' + t);
const world = createWorld(SEED), net = roadNet(world);

// Liegt eine Figur in einem Auto? (eigene Rechnung)
const inCar = (p, c) => { const S = specOf(c), s = Math.sin(c.h), k = Math.cos(c.h); return S.offsets.some((o) => Math.hypot(p.x - c.x - s * o, p.z - c.z - k * o) < S.radius + 0.2); };

section('Spurgraph und Ampeln');
ok('jede Spur hat eine Fortsetzung', net.links.slice(0, net.laneCount).every((l) => l.next.length > 0));
{
  let both = 0, greens = [0, 0];
  for (let t = 0; t < 6000; t += 7) for (let n = 0; n < world.roads.nodes.length; n++) { if (!net.lights[n]) continue; const h = lightAt(world, n, 'h', t).color, v = lightAt(world, n, 'v', t).color; if (h !== 'red' && v !== 'red') both++; if (h === 'green') greens[0]++; if (v === 'green') greens[1]++; }
  ok('Ampeln geben nie beide Richtungen frei', both === 0, both);
  ok('beide Richtungen bekommen Grün', greens[0] > 100 && greens[1] > 100, greens);
}
{
  const rng = createRng(3); let bad = 0, off = 0;
  for (let k = 0; k < 300; k++) {
    const a = { x: rng.range(-270, 270), z: rng.range(-270, 180) }, b = { x: rng.range(-270, 270), z: rng.range(-270, 180) };
    const path = routeBetween(world, a, b), end = pathAt(path, path.len);
    if (Math.hypot(end.x - b.x, end.z - b.z) > 0.1 || path.len > 1800) bad++;
  }
  ok('300 Wege durch die Stadt gefunden', bad === 0, bad);
  const loop = routePath(world, expandNodes(world, [0, 7, world.roads.nodes.length - 1, 0]));
  for (let s = 0; s < loop.len; s += 0.5) { const p = pathAt(loop, s); if (!isFree(world, p.x, p.z, 0.9)) off++; }
  ok('Spurwege laufen frei auf der Straße', off === 0, off);
}

section('Figuren');
{
  const st = createState(world), list = npcList(world, st);
  ok('alle Bewohner stehen frei in der Stadt', list.length === RESIDENTS.filter((id) => homeOf(id, world.city || 'neonbay')).length && list.every((n) => isFree(world, n.x, n.z, 0.5)), list.filter((n) => !isFree(world, n.x, n.z, 0.5)));
  const n = list[0]; st.player.x = n.x - 1.6; st.player.z = n.z;
  const act = primaryAction(world, st); ok('neben einer Figur: Reden angeboten', act && act.kind === 'talk' && act.id === n.id, act);
  const ev = step(world, st, { use: true }); ok('E löst das Gespräch aus', ev.some((e) => e.type === 'talk' && e.id === n.id), ev);
  for (let i = 0; i < 120; i++) step(world, st, { mx: 1 });
  ok('man läuft nicht durch Figuren hindurch', npcList(world, st).every((q) => Math.hypot(q.x - st.player.x, q.z - st.player.z) > 0.55));
}

function soak(label, minutes, want, focus, drive) {
  section(label);
  const st = createState(world), L = createLife(world, st, want, 12345, focus);
  const rng = createRng(7);
  let maxStill = 0, overlap = 0, wall = 0, hidden = 0, pedWall = 0, speedSum = 0, speedN = 0, crossings = 0, dodges = 0, knocked = 0, dist = new Map(), minCars = 1e9, minPeds = 1e9, heap = [];
  const ticks = Math.round(minutes * 60 / DT), t0 = Date.now();
  let path = null, s = 0;
  for (let i = 0; i < ticks; i++) {
    let input = {};
    if (drive) {
      // wilde Fahrt quer durch die Stadt: Autopilot mit viel Gas und Hupe
      st.mode = 'car';
      if (!path || s > path.len - 8 || i % 3600 === 0) { path = routeBetween(world, st.car, { x: rng.range(-260, 260), z: rng.range(-260, 180) }); s = 0; }
      for (let k = 0; k < 40 && s < path.len; k++) { const p = pathAt(path, s + 9); if (Math.hypot(p.x - st.car.x, p.z - st.car.z) < 9) s += 1; else break; }
      const t = pathAt(path, s + 9), want2 = Math.atan2(t.x - st.car.x, t.z - st.car.z), diff = Math.atan2(Math.sin(want2 - st.car.h), Math.cos(want2 - st.car.h));
      const stuck = i % 600 < 70 && speedOf(st.car) < 1;
      input = { steer: Math.max(-1, Math.min(1, -diff * 2)) * (stuck ? -1 : 1), gas: stuck ? 0 : speedOf(st.car) < 17 ? 1 : 0, brake: stuck ? 1 : 0, horn: i % 700 === 0 };
    }
    for (const e of step(world, st, input)) { if (e.type === 'dodge') dodges++; if (e.type === 'bumped') knocked++; }
    if (i % 5 === 0) {
      const cars = allCars(st);
      for (const p of L.peds) { if (cars.some((c) => Math.abs(c.x - p.x) < 5 && Math.abs(c.z - p.z) < 5 && inCar(p, c))) hidden++; if (!isFree(world, p.x, p.z, 0.2)) pedWall++; if (p.state === 'cross') crossings++; }
      for (const c of L.cars) { maxStill = Math.max(maxStill, c.t.still); speedSum += c.t.v; speedN++; const prev = dist.get(c.id); if (prev) prev.d += Math.hypot(c.x - prev.x, c.z - prev.z), prev.x = c.x, prev.z = c.z; else dist.set(c.id, { x: c.x, z: c.z, d: 0 }); }
    }
    if (i % 30 === 0) {
      for (let a = 0; a < L.cars.length; a++) { for (let b = a + 1; b < L.cars.length; b++) if (!L.cars[a].t.knocked && !L.cars[b].t.knocked) overlap = Math.max(overlap, carOverlap(L.cars[a], L.cars[b])); if (carPenetration(world, L.cars[a].x, L.cars[a].z, L.cars[a].h, null, specOf(L.cars[a])) > 0.05) wall++; }
      minCars = Math.min(minCars, L.cars.length); minPeds = Math.min(minPeds, L.peds.length);
    }
    if (i % Math.floor(ticks / 12) === 0) { gc(); heap.push(process.memoryUsage().heapUsed / 1e6); }
  }
  const avg = speedSum / speedN, moved = [...dist.values()].map((d) => d.d);
  console.log(`    ${minutes} min, ${(Date.now() - t0) / 1000 | 0} s Rechenzeit: ${L.cars.length} Autos, ${L.peds.length} Passanten (kleinster Bestand ${minCars}/${minPeds}), Tempo im Mittel ${(avg * 3.6).toFixed(1)} km/h`);
  console.log(`    längster Stand ${maxStill.toFixed(1)} s, Notumsetzungen ${L.stats.rescued}, gelöste Blockaden ${L.stats.nudges}, größte Überlappung ${(overlap * 100).toFixed(0)} cm, Stöße ${knocked}, Sprünge zur Seite ${dodges}`);
  console.log(`    Speicher (MB): ${heap.map((h) => h.toFixed(1)).join(' ')}`);
  return { st, L, maxStill, overlap, wall, hidden, pedWall, avg, crossings, dodges, knocked, minCars, minPeds, heap, moved };
}

const minutes = Number(process.env.SOAK) || 30;
{
  const r = soak('Dauerlauf: ganze Stadt, 40 Autos, ohne Umsetzen um die Spielfigur', minutes, { cars: 40, peds: 60 }, false, false);
  ok('kein Stau-Hänger: nie länger als 60 s im Stand', r.maxStill < 60, r.maxStill);
  ok('Verkehr bleibt in Fluss (Mittel über 14 km/h)', r.avg * 3.6 > 14, r.avg * 3.6);
  ok('Notumsetzungen höchstens 3', r.L.stats.rescued <= 3, r.L.stats.rescued);
  ok('Autos fahren nicht ineinander (unter 30 cm)', r.overlap < 0.3, r.overlap);
  ok('Verkehr nie in Wänden', r.wall === 0, r.wall);
  ok('Passanten nie in einem Auto', r.hidden === 0, r.hidden);
  ok('Passanten nie in Wänden', r.pedWall === 0, r.pedWall);
  ok('Passanten queren Straßen', r.crossings > 100, r.crossings);
  ok('Bestand bleibt erhalten', r.minCars >= 38 && r.minPeds >= 58, [r.minCars, r.minPeds]);
  const a = r.heap.slice(2, 6).reduce((x, y) => x + y) / 4, b = r.heap.slice(-4).reduce((x, y) => x + y) / 4;
  ok('Speicher wächst nicht (unter 6 MB Unterschied)', b - a < 6, [a, b]);
}
{
  const r = soak('Dauerlauf: wilde Fahrt mit der Spielfigur durch den Verkehr', Math.max(2, minutes / 3), { cars: 26, peds: 52 }, true, true);
  ok('Passanten nie in einem Auto (auch nicht im Spielerauto)', r.hidden === 0, r.hidden);
  ok('Passanten nie in Wänden', r.pedWall === 0, r.pedWall);
  ok('Passanten springen zur Seite', r.dodges > 5, r.dodges);
  ok('Verkehr nach Stößen nie in Wänden', r.wall === 0, r.wall);
  ok('kein Stau-Hänger trotz Unfällen (nie länger als 60 s)', r.maxStill < 60, r.maxStill);
  ok('Bestand bleibt erhalten', r.minCars >= 20 && r.minPeds >= 45, [r.minCars, r.minPeds]);
  const a = r.heap.slice(2, 6).reduce((x, y) => x + y) / 4, b = r.heap.slice(-4).reduce((x, y) => x + y) / 4;
  ok('Speicher wächst nicht (unter 6 MB Unterschied)', b - a < 6, [a, b]);
}
{
  section('Anhalten vor Hindernissen');
  const st = createState(world), L = createLife(world, st, { cars: 0, peds: 0 }, 1, false);
  const lane = net.links.slice(0, net.laneCount).find((l) => l.len > 50);
  const { spawnCar } = await import('../src/traffic.js');
  L.want.cars = 1; spawnCar(world, st, L, null); const c = L.cars[0];
  c.t.link = lane.id; c.t.s = 3; c.t.next = lane.next[0]; const p = pathAt(lane, 3); c.x = c.t.px = p.x; c.z = c.t.pz = p.z; c.h = p.h;
  const q = pathAt(lane, 30); st.player.x = q.x; st.player.z = q.z;
  for (let i = 0; i < 700; i++) { st.player.x = q.x; st.player.z = q.z; step(world, st, {}); }
  const gap = Math.hypot(c.x - q.x, c.z - q.z);
  ok('Verkehr hält vor der Spielfigur', c.t.v < 0.1 && gap > 2.5 && gap < 8, [c.t.v, gap]);
}
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
