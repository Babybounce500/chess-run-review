// Navigation zum Missionsziel: Weg über die Straßen von der Spielfigur zum Ziel. Reine Logik.
import { nodeRoute, makePath, pathAt, pathProject } from './roadnet.js';

const NEAR = 28;                                      // so nah geht es geradeaus
// Nächste Stelle auf einer Straßenmitte
function onRoad(world, p) {
  let best = null;
  for (const s of world.roads.segs) { const x = s.dir === 'h' ? Math.max(s.ax, Math.min(s.bx, p.x)) : s.ax, z = s.dir === 'v' ? Math.max(s.az, Math.min(s.bz, p.z)) : s.az, d = Math.hypot(p.x - x, p.z - z); if (!best || d < best.d) best = { s, d, x, z }; }
  return best;
}
// Kürzester Weg: zur Straße, über die Kreuzungen, von der Straße zum Ziel
export function streetRoute(world, a, b) {
  const R = world.roads, A = onRoad(world, a), B = onRoad(world, b), ends = [[a.x, a.z], [b.x, b.z]];
  if (A.s === B.s) return makePath([ends[0], [A.x, A.z], [B.x, B.z], ends[1]]);
  let best = null;
  for (const x of [A.s.a, A.s.b]) for (const y of [B.s.a, B.s.b]) {
    const part = nodeRoute(world, x, y); if (!part) continue;
    const path = makePath([[A.x, A.z], ...part.map((n) => [R.nodes[n].x, R.nodes[n].z]), [B.x, B.z]]);
    if (!best || path.len < best.len) best = path;
  }
  return makePath(best ? [ends[0], ...best.pts, ends[1]] : ends);
}
// Das erste Ziel, zu dem sich ein Weg lohnt
export const navTarget = (targets) => (targets || []).find((t) => !t.noArrow && !t.next && !t.spark) || null;

export function createNav(world) {
  let path = null, goal = null, age = 0;
  return {
    // me: Lage der Figur oder des Autos. Liefert { x, z, len, pts } oder null
    update(me, targets, dt) {
      const t = navTarget(targets);
      if (!t || (t.area && Math.hypot(t.x - me.x, t.z - me.z) < t.area)) { path = goal = null; return null; }
      age -= dt;
      const moved = !goal || Math.hypot(goal.x - t.x, goal.z - t.z) > 4, lost = path && pathProject(path, me.x, me.z).d > 12;
      if (!path || moved || lost || age <= 0) {
        age = 1.2; goal = { x: t.x, z: t.z };
        if (Math.hypot(t.x - me.x, t.z - me.z) < NEAR) path = makePath([[me.x, me.z], [t.x, t.z]]);
        else path = streetRoute(world, me, t);
      }
      // Gefahrenes Stück abschneiden: der Weg beginnt immer bei der Figur
      const at = pathProject(path, me.x, me.z, 0, Math.min(path.len, 40)).s, pts = [[me.x, me.z]];
      for (let i = 0; i < path.pts.length; i++) if (path.cum[i] > at + 1.5) pts.push(path.pts[i]);
      for (let i = pts.length - 1; i > 0; i--) if (Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) < 0.2) pts.splice(i, 1);
      if (pts.length < 2) pts.push([t.x, t.z]);
      const rest = makePath(pts);
      return { x: t.x, z: t.z, len: rest.len, pts, arrows: arrows(rest) };
    },
    reset() { path = goal = null; }
  };
}
// Pfeile auf der Straße: alle paar Meter, nur auf den nächsten rund 70 Metern
function arrows(path) {
  const out = [];
  for (let s = 6; s < Math.min(path.len - 2, 72) && out.length < 12; s += 6) out.push(pathAt(path, s));
  return out;
}
