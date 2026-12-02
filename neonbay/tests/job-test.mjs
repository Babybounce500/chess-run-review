import assert from 'node:assert/strict';
import { CITIES } from '../src/cities/index.js';
import { createWorld } from '../src/world.js';
import { createState } from '../src/sim.js';
import { routeBetween } from '../src/roadnet.js';
import { navTarget } from '../src/nav.js';
import { startJob, updateJob, sanitizeJob, jobGuide } from '../src/jobs.js';

for (const id of ['kronhafen', 'solseco']) {
  const world = createWorld(CITIES[id]), state = createState(world);
  state.mode = 'car';
  let clean = 0, streakBonus = 0;
  for (let n = 0; n < 100; n++) {
    const kind = n % 2 ? 'delivery' : 'taxi', events = [];
    assert.ok(startJob(world, state, kind, events), id + ' Auftrag ' + n + ' startet');
    const job = state.job, stops = job.stops;
    assert.ok(job.left > job.total / 12 + 20, id + ' Auftrag ' + n + ' hat ein erreichbares Zeitlimit');
    assert.ok(kind !== 'delivery' || stops.length >= 2 && stops.length <= 4, id + ' Lieferstopps liegen zwischen 2 und 4');
    let from = { x: state.car.x, z: state.car.z };
    for (let i = 0; i < stops.length; i++) {
      const stop = stops[i];
      const path = routeBetween(world, from, stop);
      assert.ok(path && path.len >= (kind === 'taxi' || i > 0 ? 145 : 85), id + ' Ziel ist per Straßennetz erreichbar');
      const driveSeconds = path.len / 10;
      state.car.x = stop.x; state.car.z = stop.z;
      updateJob(world, state, driveSeconds, events);
      if (i < stops.length - 1) assert.ok(state.job, id + ' Ziel bleibt innerhalb des Zeitlimits');
      else assert.equal(state.job, null, id + ' letzter Halt schließt den Auftrag ab');
      from = stop;
    }
    assert.equal(state.job, null, id + ' Auftrag ' + n + ' wird abgeschlossen');
    assert.ok(events.some((e) => e.type === 'jobDone'), id + ' Abschluss erzeugt Belohnungsereignis');
    if (events.some((e) => e.type === 'jobDone' && e.clean)) clean++;
    if (events.some((e) => e.type === 'jobDone' && e.streakBonus > 0)) streakBonus++;
  }
  assert.equal(clean, 100, id + ' 100 saubere Aufträge behalten die Bonusserie');
  assert.ok(streakBonus >= 98, id + ' Serienbonus setzt spätestens beim dritten Auftrag ein');
  assert.equal(state.jobsStreak, 100, id + ' Serie bleibt über Aufträge hinweg erhalten');
  console.log('ok', id + ': 100 Taxi- und Lieferaufträge erreichbar, fristgerecht und bezahlt');
}

console.log('200 automatisierte Stadtaufträge bestanden');

const desert = createWorld(CITIES.solseco), racer = createState(desert);
racer.mode = 'car';
assert.equal(startJob(createWorld(CITIES.kronhafen), createState(createWorld(CITIES.kronhafen)), 'race'), false, 'Wüstenrennen ist auf Sol Seco begrenzt');
assert.ok(startJob(desert, racer, 'race'), 'Wüstenrennen startet auf Sol Seco');
assert.equal(racer.job.stops.length, 4, 'Runde enthält vier offene Kontrollpunkte');
assert.ok(sanitizeJob(racer.job, desert), 'Rennen kann sicher gespeichert und geladen werden');
assert.equal(sanitizeJob(racer.job, createWorld(CITIES.kronhafen)), null, 'Wüstenrennen wird in anderen Städten verworfen');
const raceGuide = jobGuide(racer);
assert.equal(raceGuide.targets.length, 4, 'alle vier Tore werden in der 3D-Szene markiert');
assert.deepEqual(navTarget(raceGuide.targets), raceGuide.targets[0], 'Navigation zeigt zuerst auf das nächste Tor');
const raceStops = racer.job.stops, raceEvents = [];
let previous = { x: racer.car.x, z: racer.car.z };
for (const stop of raceStops) {
  const seconds = Math.hypot(stop.x - previous.x, stop.z - previous.z) / 10;
  racer.car.x = stop.x; racer.car.z = stop.z;
  updateJob(desert, racer, seconds, raceEvents);
  previous = stop;
}
assert.equal(racer.job, null, 'Runde wird am vierten Kontrollpunkt abgeschlossen');
assert.ok(raceEvents.some((event) => event.type === 'jobDone' && event.kind === 'race'), 'Wüstenrennen vergütet den Abschluss');
console.log('ok Sol Seco: vier Kontrollpunkte fürs Wüstenrennen, Stadt-Lock und Bezahlung geprüft');
