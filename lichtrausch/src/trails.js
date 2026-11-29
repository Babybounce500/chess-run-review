// Lichtspuren: Punktketten je Fahrer. Hindernis und Waffe zugleich.
export const TRAIL_GAP = 1.6;

export function createTrails(cars, life) { return { life, list: cars.map(() => []) }; }

export function emitTrail(trails, ci, car, on, time) {
  const pts = trails.list[ci];
  while (pts.length && time - pts[0].t > trails.life) pts.shift();
  if (!on) { if (pts.length) pts[pts.length - 1].end = true; return; }
  // Austritt knapp hinter dem Heck
  const x = car.x - Math.sin(car.h) * 2.1, z = car.z - Math.cos(car.h) * 2.1, last = pts[pts.length - 1];
  if (last && !last.end) { const d = Math.hypot(x - last.x, z - last.z); if (d < TRAIL_GAP) return; if (d > 14) last.end = true; }
  pts.push({ x, y: car.y, z, t: time, end: false });
}

function segDist2(px, pz, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz;
  let t = l ? ((px - a.x) * dx + (pz - a.z) * dz) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = px - a.x - dx * t, ez = pz - a.z - dz * t; return ex * ex + ez * ez;
}

// Liefert { owner, index } des ersten getroffenen Segments. skipOwn: wie viele eigene Endpunkte ignoriert werden (-1 = eigene ganz).
export function hitTrail(trails, ci, x, y, z, radius, skipOwn = -1) {
  const r2 = radius * radius;
  for (let o = 0; o < trails.list.length; o++) {
    const pts = trails.list[o];
    let n = pts.length;
    if (o === ci) { if (skipOwn < 0) continue; n -= skipOwn; }
    for (let i = 1; i < n; i++) {
      const a = pts[i - 1], b = pts[i];
      if (a.end) continue;
      if (Math.abs(a.x - x) > 18 || Math.abs(a.z - z) > 18 || Math.abs(a.y - y) > 2.4) continue;
      if (segDist2(x, z, a, b) < r2) return { owner: o, index: i };
    }
  }
  return null;
}

// nach einem Treffer die Stelle aufbrechen
export function breakTrail(trails, owner, index, span = 4) {
  const pts = trails.list[owner];
  if (!pts.length) return;
  const from = Math.max(0, index - span), to = Math.min(pts.length, index + span);
  for (let i = from; i < to; i++) pts[i].end = true;
}
