// Wohnungstür dieser Stadt: freie Stelle auf dem Gehweg, wie bei den Ladentüren. Die Außenwelt bleibt unverändert.
import { DOORS } from './catalog.js';
import { walkSpot } from '../places.js';

export const DOOR_RANGE = 2.4;
const cache = new WeakMap();

export function homeDoorFor(world) {
  if (cache.has(world)) return cache.get(world);
  const d = DOORS.find((x) => x.city === (world.city || 'neonbay')), p = d ? walkSpot(world, d.at[0], d.at[1]) : null;
  const door = d && p ? { ...d, x: p.x, z: p.z } : null;
  cache.set(world, door);
  return door;
}
export function nearestHomeDoor(world, st, range = DOOR_RANGE) {
  const d = homeDoorFor(world);
  return d && Math.hypot(d.x - st.player.x, d.z - st.player.z) < range ? d : null;
}
