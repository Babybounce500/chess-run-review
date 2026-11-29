// Gegnersteuerung. Dieselbe Physik wie der Spieler, nur Tasten werden berechnet.
import { clamp, wrapAngle, rng } from './util.js';
import { yawLimit } from './physics.js';
import { pointAt } from './track.js';

// Persönlichkeiten: corner = Kurvenmut, line = Ideallinie, drift, boost = ab welcher Energie, aggro = Rempeln,
// trail = Spur als Waffe, cut = Lust auf Abkürzungen, wobble = Unruhe, pace = Motorfaktor, dodge = Ausweichen
export const PERSONAS = {
  rookie:   { label: 'Neuling', corner: 0.86, line: 0.6, drift: 0, boost: 85, aggro: 0.1, trail: 0, cut: 0.1, wobble: 2.2, pace: 0.93, dodge: 0.4 },
  clean:    { label: 'Linienfahrerin', corner: 1.08, line: 1.15, drift: 1, boost: 45, aggro: 0.05, trail: 0.15, cut: 0.35, wobble: 0.3, pace: 1.0, dodge: 1 },
  bully:    { label: 'Rammer', corner: 0.98, line: 0.8, drift: 0.5, boost: 55, aggro: 1, trail: 0.25, cut: 0.3, wobble: 0.9, pace: 1.01, dodge: 0.5 },
  weaver:   { label: 'Spurweberin', corner: 1.02, line: 0.9, drift: 1, boost: 60, aggro: 0.35, trail: 1, cut: 0.5, wobble: 1.2, pace: 0.99, dodge: 0.9 },
  daredevil:{ label: 'Draufgänger', corner: 1.18, line: 1.0, drift: 1, boost: 20, aggro: 0.5, trail: 0.4, cut: 1, wobble: 1.6, pace: 1.0, dodge: 0.65 },
  warden:   { label: 'Verwalter', corner: 1.2, line: 1.1, drift: 1, boost: 28, aggro: 0.7, trail: 0.85, cut: 0.8, wobble: 0.2, pace: 1.03, dodge: 1 },
  ace:      { label: 'Ass', corner: 1.2, line: 1.15, drift: 1, boost: 14, aggro: 0.2, trail: 0.5, cut: 1, wobble: 0, pace: 1.0, dodge: 1 }
};

export function createBrain(personaId, seed, skill = 1) {
  const p = PERSONAS[personaId] || PERSONAS.clean, r = rng(seed);
  return { p, id: personaId, skill, r, phase: r() * 7, cutKey: -1, cut: false, trailT: 0, dir: 1, avoid: 0 };
}

// Punkt in dist Metern voraus entlang der gewählten Route
function route(track, car, brain, dist) {
  const P = track.main, L = track.length;
  const onMain = (s) => { const i = P.idx(Math.round((((s % L) + L) % L) / P.ds)); if (P.loop[i] >= 0) { const q = pointAt(track, s); return { x: q.x, z: q.z, k: 0, hw: 6.5, tx: P.tx[i], tz: P.tz[i], gap: 0, loop: true, branch: -1 }; } return { x: P.x[i], z: P.z[i], k: P.k[i], hw: P.hw[i], tx: P.tx[i], tz: P.tz[i], gap: P.gap[i], branch: -1 }; };
  const onBranch = (b, m) => { const Q = track.branches[b].path, i = clamp(Math.round(m / Q.ds), 0, Q.n - 1); return { x: Q.x[i], z: Q.z[i], k: Q.k[i], hw: Q.hw[i], tx: Q.tx[i], tz: Q.tz[i], gap: 0, branch: b }; };
  if (car.path >= 0) {
    const B = track.branches[car.path], m = car.bidx * B.path.ds + dist;
    return m <= B.path.length ? onBranch(car.path, m) : onMain(B.s1 + m - B.path.length);
  }
  if (brain.cut && brain.cutKey >= 0) {
    const B = track.branches[brain.cutKey], to = B.s0 - car.s;
    if (to > -30 && dist > to) { const m = dist - to; return m <= B.path.length ? onBranch(brain.cutKey, m) : onMain(B.s1 + m - B.path.length); }
  }
  return onMain(car.s + dist);
}

export function aiDrive(car, race, brain, dt) {
  const input = { steer: 0, gas: 1, brake: 0, drift: false, boost: false, trail: false };
  if (race.track.arena) return arenaDrive(car, race, brain, dt, input);
  const track = race.track, p = brain.p, skill = brain.skill;
  // im Looping: Gas geben und zur Mitte
  if (car.loop >= 0) { input.steer = clamp(-car.d * 0.3, -1, 1); input.boost = car.energy > Math.max(30, p.boost); return input; }
  // Abkürzung: einmal je Anfahrt entscheiden
  for (let b = 0; b < track.branches.length; b++) {
    const to = track.branches[b].s0 - car.s;
    if (to > 20 && to < 130 && (brain.cutKey !== b || brain.cutLap !== car.lap)) { brain.cutKey = b; brain.cutLap = car.lap; brain.cut = brain.r() < p.cut; }
  }
  if (brain.cutKey >= 0 && brain.cut && car.path < 0) { const B = track.branches[brain.cutKey]; if (car.s > B.s0 + 50 || car.s < B.s0 - 160) brain.cut = false; }

  // erlaubtes Tempo aus den Kurven voraus
  const grip = car.stats.grip * Math.min(1.5, p.corner * skill * (p.drift ? 1.18 : 1));
  let vmax = 999, jumpNear = false;
  for (let d = 4; d <= 170; d += 6) {
    const q = route(track, car, brain, d), k = Math.max(0, Math.abs(q.k) - 0.0016);
    if (q.gap && d < 80) jumpNear = true;
    if (k > 0) vmax = Math.min(vmax, Math.sqrt(grip * 1.08 / k + 2 * 34 * Math.max(0, d - 12)));
  }
  if (jumpNear) vmax = Math.max(vmax, 46);

  // Ziel quer zur Bahn
  const look = clamp(9 + car.v * 0.34, 12, 34);
  const far = route(track, car, brain, look + 26), aim = route(track, car, brain, look);
  const room = Math.max(0, aim.hw - 2.6);
  let off = clamp((far.k * 0.75 + aim.k * 0.25) * 380 * p.line, -0.75, 0.75) * room;
  off += Math.sin(race.t * 0.9 + brain.phase) * p.wobble;

  if (car.energy < 80) for (const q of race.pickups) {
    if (q.off > 0 || q.branch !== aim.branch) continue; const ds = q.s - car.s;
    if (ds > 8 && ds < 55 && Math.abs(q.d - off) < 6) off = q.d;
  }
  for (const q of track.pads) { if (q.branch !== aim.branch) continue; const ds = q.s - car.s; if (ds > 6 && ds < 45 && Math.abs(q.d - off) < 5 * p.line) off = q.d; }

  // andere Fahrer: rempeln oder ausweichen, Spur zünden
  let threat = false;
  for (const o of race.cars) {
    if (o === car || o.out) continue;
    const dx = o.x - car.x, dz = o.z - car.z, f = dx * Math.sin(car.h) + dz * Math.cos(car.h), side = -dx * Math.cos(car.h) + dz * Math.sin(car.h);
    if (f > -2 && f < 14 && Math.abs(side) < 9) {
      if (brain.r() < 1 && p.aggro > 0.55 && f < 5) off = clamp(o.d, -room, room);
      else if (f > 2 && Math.abs(o.d - off) < 3.2) off = clamp(o.d + (o.d > 0 ? -4.2 : 4.2), -room, room);
    }
    if (f < -3 && f > -26 && Math.abs(side) < 7 && (race.mode !== 'chase' || o.isPlayer)) threat = true;
  }
  for (const q of track.blocks) {
    if (q.branch !== aim.branch) continue; const ds = ((q.s - car.s + track.length * 1.5) % track.length) - track.length * 0.5;
    if (ds > -3 && ds < 20 + car.v * 0.7 && Math.abs(q.d - off) < q.r + 3.2) { off = q.d > 0 ? q.d - q.r - 4 : q.d + q.r + 4; if (ds < 25) vmax = Math.min(vmax, 40); }
  }
  // fremde Lichtspuren voraus
  brain.avoid = Math.max(0, brain.avoid - dt);
  if (p.dodge > 0.3) {
    const blocked = (o) => {
      for (let j = 0; j < race.trails.list.length; j++) {
        if (race.cars[j] === car) continue; const pts = race.trails.list[j];
        for (let i = 0; i < pts.length; i += 2) {
          const dx = pts[i].x - car.x, dz = pts[i].z - car.z, f = dx * Math.sin(car.h) + dz * Math.cos(car.h);
          if (f < 3 || f > 10 + car.v * 0.55 * p.dodge) continue;
          const q = route(track, car, brain, f), lat = -(pts[i].x - q.x) * q.tz + (pts[i].z - q.z) * q.tx;
          if (Math.abs(lat - o) < 2.4) return true;
        }
      }
      return false;
    };
    if (blocked(off)) { const alt = [off - 5, off + 5, -room, room, 0].map((o) => clamp(o, -room, room)).find((o) => !blocked(o)); if (alt !== undefined) { off = alt; brain.avoid = 0.4; brain.avoidOff = alt; } else vmax = Math.min(vmax, car.v - 6); }
    else if (brain.avoid > 0) off = brain.avoidOff;
  }
  // Testfahrer in der Verfolgung: auf das Ziel zuhalten
  const prey = race.mode === 'chase' && car.isPlayer ? race.cars[1] : null, preyGap = prey ? prey.prog - car.prog : 0;
  if (prey && preyGap > -4 && preyGap < 45) off = prey.d;
  // Ziel auf der Flucht: ausweichen, solange der Verfolger dicht dran ist
  const lead = race.mode === 'chase' && !car.isPlayer ? car.prog - race.player.prog : -1, hunted = lead > 0 && lead < 32;
  if (hunted) off = race.player.d > 0 ? -room * 0.85 : room * 0.85;
  if (prey && preyGap < -3) vmax = Math.min(vmax, Math.max(22, prey.v - 9));
  off = clamp(off, -room, room);
  if (aim.loop || far.loop) off = clamp(off * 0.2, -2.5, 2.5);
  if (aim.gap) off *= 0.3;

  const tx = aim.x - aim.tz * off, tz = aim.z + aim.tx * off;
  const alpha = wrapAngle(Math.atan2(tx - car.x, tz - car.z) - car.h);
  const dist = Math.max(6, Math.hypot(tx - car.x, tz - car.z));
  const want = (-2 * Math.max(car.v, 8) * Math.sin(alpha)) / dist; // Drehrate, rechts positiv
  const norm = want / Math.max(0.05, yawLimit(car, false));
  if (car.drift !== 0) {
    const lim = yawLimit(car, true), need = (want * car.drift) / Math.max(0.05, lim);
    if (need > 0.3) { input.drift = true; input.steer = clamp((need - 0.66) / 0.34, -1, 1) * car.drift; }
    else input.steer = clamp(norm, -1, 1);
  } else {
    input.steer = clamp(norm * 1.1, -1, 1);
    if (p.drift && Math.abs(norm) > 1.0 && car.v > 26 && brain.r() < p.drift * 0.35) input.drift = true;
  }
  if (car.v > vmax + 1.5) { input.gas = 0; if (car.v > vmax + 4) input.brake = clamp((car.v - vmax - 3) / 8, 0, 1); }

  const clear = vmax > car.stats.top + car.stats.boost * 0.55 && Math.abs(alpha) < 0.16 && car.drift === 0;
  input.boost = clear && (car.boosting ? car.energy > 2 : car.energy >= p.boost);
  if (jumpNear && car.v < 46 && car.energy > 8) input.boost = true;
  if (prey && preyGap > 0 && preyGap < 30 && car.energy > 5 && Math.abs(alpha) < 0.3 && car.v < vmax) input.boost = true;

  if (hunted && car.energy > 10 && Math.abs(alpha) < 0.35 && car.v < vmax) input.boost = true;

  brain.trailT = Math.max(0, brain.trailT - dt);
  if (brain.trailT <= 0 && threat && car.energy > 30 && brain.r() < p.trail * dt * 2.2) brain.trailT = 0.7 + p.trail;
  input.trail = brain.trailT > 0;
  if (input.trail && p.trail < 0.9 && car.energy < 22) input.trail = false;
  return input;
}

// Wie viel freie Fläche ist von hier aus erreichbar? (grobes Raster, gedeckelt)
const CELL = 5;
function openArea(race, x, z) {
  const A = race.track.arena, n = Math.ceil((A.r * 2) / CELL);
  let g = race.grid;
  if (!g || g.t !== race.t) {
    g = race.grid = { t: race.t, map: g ? g.map.fill(0) : new Uint8Array(n * n) };
    const mark = (px, pz) => { const i = Math.floor((px + A.r) / CELL), j = Math.floor((pz + A.r) / CELL); if (i >= 0 && j >= 0 && i < n && j < n) g.map[j * n + i] = 1; };
    for (const pts of race.trails.list) for (const q of pts) if (!q.end) mark(q.x, q.z);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const px = (i + 0.5) * CELL - A.r, pz = (j + 0.5) * CELL - A.r; if ((A.shape === 'circle' && Math.hypot(px, pz) > A.r - 3) || A.pillars.some(([a, b, r]) => Math.hypot(px - a, pz - b) < r + 1)) g.map[j * n + i] = 1; }
  }
  const si = Math.floor((x + A.r) / CELL), sj = Math.floor((z + A.r) / CELL);
  if (si < 0 || sj < 0 || si >= n || sj >= n) return 0;
  const seen = new Uint8Array(n * n), queue = [sj * n + si]; seen[queue[0]] = 1;
  for (let k = 0; k < queue.length && queue.length < 160; k++) {
    const c = queue[k], i = c % n, j = (c - i) / n;
    for (const d of [i > 0 ? c - 1 : -1, i < n - 1 ? c + 1 : -1, j > 0 ? c - n : -1, j < n - 1 ? c + n : -1]) if (d >= 0 && !seen[d] && !g.map[d]) { seen[d] = 1; queue.push(d); }
  }
  return Math.min(160, queue.length);
}

// Arena: freie Richtung suchen, Gegnern den Weg abschneiden
function arenaDrive(car, race, brain, dt, input) {
  const A = race.track.arena, p = brain.p;
  const wallAt = (x, z) => (A.shape === 'circle' ? Math.hypot(x, z) > A.r - 4 : Math.max(Math.abs(x), Math.abs(z)) > A.r - 4) || A.pillars.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r + 3);
  const trailAt = (x, z) => {
    for (let o = 0; o < race.trails.list.length; o++) {
      const pts = race.trails.list[o], n = race.cars[o] === car ? pts.length - 8 : pts.length;
      for (let i = 0; i < n; i++) { const q = pts[i]; if (!q.end && Math.abs(q.x - x) < 2.8 && Math.abs(q.z - z) < 2.8) return true; }
    }
    // wo die anderen gleich sein werden, liegt bald eine Spur
    for (const o of race.cars) { if (o === car || o.out) continue; const fx = Math.sin(o.h) * o.v, fz = Math.cos(o.h) * o.v; for (let t = 0; t <= 0.5; t += 0.1) if (Math.abs(o.x + fx * t - x) < 2.4 && Math.abs(o.z + fz * t - z) < 2.4) return true; }
    return false;
  };
  // wie weit bleibt der Weg frei? erst turn fahren, dann die beste Anschlusslenkung
  const run = (x, z, h, turn, steps) => {
    const v = Math.max(20, car.v); let t = 0;
    for (; t < steps; t++) { h -= turn * yawLimit(car, false) * 0.07; x += Math.sin(h) * v * 0.07; z += Math.cos(h) * v * 0.07; if (wallAt(x, z) || trailAt(x, z)) break; }
    return { t, x, z, h };
  };
  const free = (turn) => { const a = run(car.x, car.z, car.h, turn, 8); if (a.t < 8) return { t: a.t, area: 0 }; let m = 0; for (const next of [-1, 0, 1]) { m = Math.max(m, run(a.x, a.z, a.h, next, 14).t); if (m === 14) break; } return { t: 8 + m, area: openArea(race, a.x, a.z) }; };
  // Beute: nächster Gegner, Punkt vor seiner Nase
  let prey = null, bd = 1e9;
  for (const o of race.cars) { if (o === car || o.out) continue; const d = Math.hypot(o.x - car.x, o.z - car.z); if (d < bd) { bd = d; prey = o; } }
  let want = Math.sin(race.t * 0.7 + brain.phase) * 0.4;
  if (prey) { const tx = prey.x + Math.sin(prey.h) * 34, tz = prey.z + Math.cos(prey.h) * 34; want = clamp(-wrapAngle(Math.atan2(tx - car.x, tz - car.z) - car.h) * 1.6, -1, 1) * Math.max(0.25, p.aggro); }
  brain.think = (brain.think || 0) - dt;
  if (brain.think <= 0) {
    brain.think = 0.14 - Math.min(0.08, p.dodge * 0.07 * brain.skill);
    let best = want, bs = -1e9;
    for (const turn of [want, 0, -0.45, 0.45, -1, 1]) { const f = free(turn), score = f.t * 10 + f.area * 0.2 * Math.min(1, brain.skill) - Math.abs(turn - want) * 3 + brain.r() * (2 - p.dodge) * (3 - brain.skill * 2); if (score > bs) { bs = score; best = turn; } }
    brain.turn = best; brain.room = (bs + 3) / 10;
  }
  input.steer = brain.turn || 0;
    input.boost = brain.room > 19 && car.energy > Math.max(40, p.boost) && bd < 40 && p.aggro > 0.4;
  input.trail = true;
  return input;
}
