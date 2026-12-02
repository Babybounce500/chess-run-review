import assert from 'node:assert/strict';
import { CITIES } from '../src/cities/index.js';
import { createWorld } from '../src/world.js';
import { createState, step } from '../src/sim.js';
import { createLife } from '../src/life.js';
import { carOverlap, carPenetration } from '../src/vehicles.js';
import { DT, specOf } from '../src/config.js';

for (const id of ['kronhafen', 'solseco']) {
  const world = createWorld(CITIES[id]), state = createState(world), life = createLife(world, state, { cars: 32, peds: 0 }, 12345, false);
  const ticks = Math.round(30 * 60 / DT);
  let maxStill = 0, maxOverlap = 0, wallHits = 0, minCars = Infinity, speed = 0, samples = 0;
  for (let i = 0; i < ticks; i++) {
    step(world, state, {});
    if (i % 5 === 0) {
      for (const car of life.cars) { maxStill = Math.max(maxStill, car.t.still); speed += car.t.v; samples++; }
    }
    if (i % 30 === 0) {
      minCars = Math.min(minCars, life.cars.length);
      for (let a = 0; a < life.cars.length; a++) {
        const car = life.cars[a];
        if (carPenetration(world, car.x, car.z, car.h, null, specOf(car)) > 0.05) wallHits++;
        for (let b = a + 1; b < life.cars.length; b++) maxOverlap = Math.max(maxOverlap, carOverlap(car, life.cars[b]));
      }
    }
  }
  const avgKmh = speed / samples * 3.6, types = new Set(life.cars.map((car) => car.type));
  assert.ok(maxStill < 60, id + ' traffic does not remain stuck');
  assert.ok(avgKmh > 10, id + ' traffic keeps moving');
  assert.equal(wallHits, 0, id + ' traffic stays out of walls and water');
  assert.ok(maxOverlap < 0.3, id + ' traffic cars do not overlap');
  assert.ok(minCars >= 28, id + ' traffic population remains');
  if (id === 'kronhafen') assert.ok(types.has('taxi'), 'Kronhafen traffic includes taxis');
  if (id === 'solseco') assert.ok(types.has('buggy'), 'Sol Seco traffic includes buggies');
  console.log('ok', id + ': 30 Verkehrsminuten, Durchschnitt ' + avgKmh.toFixed(1) + ' km/h, ' + types.size + ' Fahrzeugtypen');
}
