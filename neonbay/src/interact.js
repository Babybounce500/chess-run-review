// Wer steht wo, und was kann man gerade tun? Reine Logik.
import { CHARACTERS, RESIDENTS } from './content/characters.js';
import { walkSpot } from './places.js';
import { speedOf } from './vehicles.js';
import { distanceToCar } from './player.js';
import { PLAYER } from './config.js';

export const TALK_RANGE = 2.6;

// Figuren, die gerade in der Stadt stehen: Bewohner an ihrem Platz, dazu Besetzungen aus laufenden Aufgaben
export function npcList(world, st) {
  if (world.city && world.city !== 'neonbay') return [];
  const cast = st.cast || {}, out = [];
  for (const id of RESIDENTS) {
    if (cast[id]) continue;
    const c = CHARACTERS[id], q = walkSpot(world, c.home[0], c.home[1]);
    out.push({ id, who: id, x: q.x, z: q.z });
  }
  for (const id of Object.keys(cast)) { const c = cast[id]; if (!c.hidden) out.push({ id, who: c.who || id, x: c.x, z: c.z, h: c.h, y: c.y || 0, walked: c.walked || 0, quest: true }); }
  return out;
}
export function nearestNpc(world, st, range = TALK_RANGE) {
  let best = null, bd = range;
  for (const n of npcList(world, st)) { const d = Math.hypot(n.x - st.player.x, n.z - st.player.z); if (d < bd && !n.silent) { bd = d; best = n; } }
  return best;
}

export const canEnter = (st) => st.mode === 'foot' && st.player.grounded && speedOf(st.car) <= PLAYER.enterMaxSpeed && distanceToCar(st.car, st.player.x, st.player.z) <= PLAYER.enterRange;
export const canExit = (st) => st.mode === 'car' && speedOf(st.car) <= PLAYER.exitMaxSpeed;

// Haupthandlung (Taste E) in der jetzigen Lage
export function primaryAction(world, st) {
  if (st.talk) return null;
  if (st.mode === 'car') return canExit(st) ? { kind: 'exit', label: 'Aussteigen' } : null;
  const n = nearestNpc(world, st);
  // Steht man deutlich näher an der Figur als am Auto, wird geredet, sonst eingestiegen
  const door = canEnter(st) ? distanceToCar(st.car, st.player.x, st.player.z) : Infinity;
  if (n && st.player.grounded && Math.hypot(n.x - st.player.x, n.z - st.player.z) < door - 0.3) return { kind: 'talk', id: n.id, who: n.who, label: 'Mit ' + CHARACTERS[n.who].name.split(' ')[0] + ' sprechen' };
  if (canEnter(st)) return { kind: 'enter', label: 'Einsteigen' };
  return null;
}
