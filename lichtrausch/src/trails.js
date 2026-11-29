// Lichtspuren: Punktketten je Fahrer. Hindernis und Waffe zugleich.
export const TRAIL_GAP = 1.6;

export function createTrails(cars, life) { return { life, list: cars.map(() => []) }; }

export function emitTrail(trails, ci, car, on, time) {
  const pts = trails.list[ci];
  while (pts.length && time - pts[0].t > trails.life) pts.shift();
  if (!on) { if (pts.length) pts[pts.length - 1].end = true; return; }
  // Austritt knapp hinter dem Heck
  const f = car.frame ? car.frame.f : [Math.sin(car.h), 0, Math.cos(car.h)], u = car.frame ? car.frame.u : [0, 1, 0];
  const x = car.x - f[0] * 2.1, y = car.y - f[1] * 2.1, z = car.z - f[2] * 2.1, last = pts[pts.length - 1];
  if (last && !last.end) { const d = Math.hypot(x - last.x, y - last.y, z - last.z); if (d < TRAIL_GAP) return; if (d > 14) last.end = true; }
  // oben (u) und quer (nx, nz) merken, damit die Spur auch im Looping richtig steht
  pts.push({ x, y, z, t: time, end: false, ux: u[0], uy: u[1], uz: u[2], nx: -Math.cos(car.h), nz: Math.sin(car.h) });
}

function segDist2(px, py, pz, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = dx * dx + dy * dy + dz * dz;
  let t = l ? ((px - a.x) * dx + (py - a.y) * dy + (pz - a.z) * dz) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = px - a.x - dx * t, ey = py - a.y - dy * t, ez = pz - a.z - dz * t; return ex * ex + ey * ey + ez * ez;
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
      if (Math.abs(a.x - x) > 18 || Math.abs(a.z - z) > 18 || Math.abs(a.y - y) > 18) continue;
      if (segDist2(x, y, z, a, b) < r2) return { owner: o, index: i };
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
