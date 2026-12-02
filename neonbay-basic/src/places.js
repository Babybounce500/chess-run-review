// Benannte Stellen in der Stadt: aus Wunschkoordinaten werden freie Plätze auf Gehwegen oder Fahrbahnen.
import { isFree, roadPoses } from './world.js';
import { carFree, createCar, carOverlap } from './vehicles.js';
import { specOf } from './config.js';

export const onRoadway = (world, x, z, pad = 0) => world.roads.segs.some((s) => x > s.rect.x0 - pad && x < s.rect.x1 + pad && z > s.rect.z0 - pad && z < s.rect.z1 + pad)
  || world.roads.nodes.some((n) => Math.abs(x - n.x) < world.roads.vw[n.i] / 2 + pad && Math.abs(z - n.z) < world.roads.hw[n.j] / 2 + pad);

const walkCache = new WeakMap(), roadCache = new WeakMap();
// Freie Stelle zu Fuß nahe (x, z), nicht auf der Fahrbahn, mit Platz ringsum
export function walkSpot(world, x, z) {
  let map = walkCache.get(world); if (!map) walkCache.set(world, map = new Map());
  const key = x + ',' + z; let q = map.get(key); if (q) return q;
  for (let r = 0; r < 60 && !q; r += 1) for (let a = 0; a < Math.max(1, Math.round(r * 4)); a++) {
    const w = a / Math.max(1, Math.round(r * 4)) * Math.PI * 2, px = x + Math.sin(w) * r, pz = z + Math.cos(w) * r;
    if (isFree(world, px, pz, 1.3) && !onRoadway(world, px, pz, 0.8)) { q = { x: Math.round(px * 100) / 100, z: Math.round(pz * 100) / 100 }; break; }
  }
  q = q || { x, z }; map.set(key, q); return q;
}
// Freie Fahrzeuglage auf der Fahrbahn nahe (x, z); h = Wunschrichtung (optional)
export function roadSpot(world, x, z, h, type) {
  let map = roadCache.get(world); if (!map) roadCache.set(world, map = new Map());
  const key = [x, z, h, type].join(','); let q = map.get(key); if (q) return q;
  const spec = specOf({ type });
  const list = roadPoses(world, x, z).filter((p) => h === undefined || Math.cos(p.h - h) > 0.5);
  for (const p of list) {
    const probe = createCar(p.x, p.z, p.h, 0, type);
    if (!carFree(world, p.x, p.z, p.h, spec) || world.parked.some((o) => carOverlap(probe, createCar(o.x, o.z, o.h)) > 0)) continue;
    q = { x: p.x, z: p.z, h: p.h }; break;
  }
  q = q || { x, z, h: h || 0 }; map.set(key, q); return q;
}
