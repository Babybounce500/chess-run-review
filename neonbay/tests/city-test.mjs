import assert from 'node:assert/strict';
import { CITIES } from '../src/cities/index.js';
import { createWorld, isFree } from '../src/world.js';
import { createState, serialize, restore } from '../src/sim.js';
import { carPenetration } from '../src/vehicles.js';
import { routeBetween } from '../src/roadnet.js';
import { createSaves, slotKey } from '../src/save.js';
import { startJob, updateJob, jobGuide, cancelJob, sanitizeJob } from '../src/jobs.js';

const overlap = (a, b) => a.x0 < b.x1 - 0.01 && a.x1 > b.x0 + 0.01 && a.z0 < b.z1 - 0.01 && a.z1 > b.z0 + 0.01;
const report = (name, ok) => { assert.ok(ok, name); console.log('ok', name); };

for (const profile of Object.values(CITIES)) {
  const world = createWorld(profile), again = createWorld(profile), state = createState(world);
  report(profile.name + ': reproduzierbar aus Profil-Startwert', JSON.stringify(world) === JSON.stringify(again));
  report(profile.name + ': sämtliche Straßenknoten verbunden', (() => {
    const seen = new Set([0]), queue = [0];
    while (queue.length) {
      const node = queue.pop();
      for (const segment of world.roads.segs) {
        const next = segment.a === node ? segment.b : segment.b === node ? segment.a : -1;
        if (next >= 0 && !seen.has(next)) { seen.add(next); queue.push(next); }
      }
    }
    return seen.size === world.roads.nodes.length;
  })());
  report(profile.name + ': Startposition frei und im Kartengebiet', Math.abs(state.car.x) < world.map.edge && Math.abs(state.car.z) < world.map.edge && isFree(world, state.car.x, state.car.z, 1));
  report(profile.name + ': Wegberechnung zwischen gegenüberliegenden Vierteln', routeBetween(world, { x: -220, z: -180 }, { x: 220, z: 180 })?.pts?.length > 2);
  report(profile.name + ': keine Gebäude in befahrbaren Straßen', world.buildings.every((building) => world.roads.segs.every((segment) => !overlap(building, segment.rect))));
  report(profile.name + ': gespeicherte Stadt wird passend geladen', restore(world, serialize(state))?.city === profile.id);
  const other = createWorld(Object.values(CITIES).find((candidate) => candidate.id !== profile.id));
  report(profile.name + ': fremde Stadt-Spielstände werden abgelehnt', restore(other, serialize(state)) === null);
}

const kron = createWorld(CITIES.kronhafen);
const river = CITIES.kronhafen.map.river;
report('Kronhafen: Wasser trennt die Straße nur an Brücken', kron.roads.segs.filter((s) => s.dir === 'h' && s.ax < river.x1 && s.bx > river.x0).every((s) => CITIES.kronhafen.map.bridgeRows.includes(s.j)));
report('Kronhafen: keine Gebäude über dem Fluss', kron.buildings.every((b) => !overlap(b, river)));
report('Kronhafen: vier Parks mit Wegen und Teichen', kron.parks.length === 4 && kron.parks.every((p) => p.paths.length === 2 && !!p.lake));
report('Kronhafen: zwei Brücken mit beidseitigen Geländern', kron.bridges.length === 2 && kron.colliders.filter((c) => c.kind === 'bridgeRail').length === 4);
report('Kronhafen: Taxis sind Teil des Verkehrs', kron.traffic.some(([type]) => type === 'taxi'));
const kronStyles = new Set(kron.buildings.map((b) => b.architecture));
report('Kronhafen: Backstein, Feuertreppen und Sägezahnhallen', ['fire-escape', 'sawtooth-warehouse', 'artdeco'].every((style) => kronStyles.has(style)) && kron.buildings.filter((b) => b.shopfront).length > 40 && kron.signs.some((s) => s.blade));
const sol = createWorld(CITIES.solseco);
report('Sol Seco: Wüste hat kein Wasser und niedrige Häuser', sol.water.length === 0 && sol.buildings.every((b) => b.floors >= 1 && b.floors <= 3));
report('Sol Seco: Kakteen, Palmen, Wassertürme und Mastschilder', sol.props.some((p) => p.kind === 'cactus') && sol.props.some((p) => p.kind === 'palm') && sol.props.some((p) => p.kind === 'watertower') && sol.signs.some((s) => s.mast));
const solStyles = new Set(sol.buildings.map((b) => b.architecture));
report('Sol Seco: Marktarkaden, Werkstätten und Lehmhäuser', ['mercado-arcade', 'desert-workshop', 'mission-house'].every((style) => solStyles.has(style)) && sol.buildings.some((b) => b.shopfront) && sol.blocks.some((b) => b.type === 'taller'));
report('Sol Seco: schmalere Gassen und aufgelockerte Blockform', CITIES.solseco.roads.alley === 6 && CITIES.solseco.roads.merges === 2);
report('Sol Seco: Buggys ergänzen den Verkehr', sol.traffic.some(([type]) => type === 'buggy'));
report('Neon Bay behält bisherige Speicherschlüssel', slotKey(1) === 'neonbay_save' && slotKey(2) === 'neonbay_save_2');
report('Neue Städte haben getrennte Speicherplätze', slotKey(1, 'kronhafen') !== slotKey(1, 'solseco') && slotKey(1, 'kronhafen').startsWith('neonbay_'));
{
  const data = new Map(), raw = { get: (key) => data.get(key) ?? null, set: (key, value) => (data.set(key, value), true), del: (key) => data.delete(key) };
  const state = createState(kron), saves = createSaves(kron, raw);
  state.story.money = 777; state.story.done.m11 = true; state.jobsStreak = 3;
  report('Kronhafen speichert separat vom Neon-Bay-Spielstand', saves.save(state) && data.has(slotKey(1, 'kronhafen')) && !data.has('neonbay_save'));
  report('Ein weiterer Stadt-Spielstand startet leer', createSaves(createWorld(CITIES.solseco), raw).load().empty === true);
  const solWorld = createWorld(CITIES.solseco), solSaves = createSaves(solWorld, raw), freshSol = solSaves.hydrate(createState(solWorld));
  report('Geschichte, Geld und Serienbonus gelten in allen Städten', freshSol.story.money === 777 && freshSol.story.done.m11 === true && freshSol.jobsStreak === 3);
}

const old = serialize(createState(createWorld(CITIES.neonbay)));
old.v = 2; delete old.city;
report('Alte Neon-Bay-Stände bleiben lesbar', !!restore(createWorld(CITIES.neonbay), old));

for (const id of ['kronhafen', 'solseco']) {
  const world = createWorld(CITIES[id]), state = createState(world);
  for (let i = 0; i < 600; i++) state.tick++;
  report(CITIES[id].name + ': freies Fahren ohne Story-Absturz', carPenetration(world, state.car.x, state.car.z, state.car.h) < 0.05);
  const events = [];
  report(CITIES[id].name + ': Taxi- und Lieferauftrag starten', startJob(world, state, 'taxi', events) && !!jobGuide(state));
  const savedJob = sanitizeJob(state.job, world);
  report(CITIES[id].name + ': laufender Auftrag wird sicher geprüft', !!savedJob && savedJob.stops.length === 2);
  state.job = savedJob;
  state.mode = 'car';
  for (const stop of state.job.stops) {
    state.car.x = stop.x; state.car.z = stop.z;
    updateJob(world, state, 1, []);
  }
  report(CITIES[id].name + ': Taxi-Abschluss vergütet und räumt auf', !state.job && state.story.money > 0);
  report(CITIES[id].name + ': Lieferauftrag kann abgebrochen werden', startJob(world, state, 'delivery', []) && cancelJob(state) && !state.job);
}
