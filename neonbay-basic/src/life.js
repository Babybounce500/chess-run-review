// Leben in der Stadt: Verkehr und Passanten. Wird nicht gespeichert, sondern beim Laden neu erzeugt.
import { spawnCar } from './traffic.js';
import { spawnPed } from './peds.js';

export function createLife(world, st, want = { cars: 26, peds: 52 }, seed = world.seed ^ 0x5eed, focus = true) {
  const L = { seed: seed >>> 0, cars: [], peds: [], extra: [], events: [], prio: {}, want: { ...want }, nextId: 1, focus, stats: { rescued: 0, nudges: 0 }, grid: null };
  const at = focus ? (st.mode === 'car' ? st.car : st.player) : null;
  for (let i = 0; i < want.cars * 3 && L.cars.length < want.cars; i++) spawnCar(world, st, L, at, 20, 190);
  for (let i = 0; i < want.peds * 3 && L.peds.length < want.peds; i++) spawnPed(world, st, L, at, 6, 100);
  st.life = L;
  return L;
}
export function setCounts(st, want) { if (st.life) st.life.want = { cars: want.cars, peds: want.peds }; }
