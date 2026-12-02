// Freie Taxi- und Lieferaufträge für alle Stadtprofile, unabhängig von der Neon-Bay-Geschichte.
import { createRng } from './rng.js';
import { walkSpot } from './places.js';
import { routeBetween } from './roadnet.js';
import { isFree } from './world.js';

const TYPES = new Set(['taxi', 'delivery', 'race']);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const routeLength = (world, a, b) => routeBetween(world, a, b)?.len || 0;

function candidateStops(world) {
  const out = [];
  for (let i = 0; i < world.roads.nodes.length; i += 2) {
    const n = world.roads.nodes[i], p = walkSpot(world, n.x, n.z);
    if (Math.abs(p.x) < world.map.edge - 3 && Math.abs(p.z) < world.map.edge - 3 && isFree(world, p.x, p.z, 0.42)) out.push(p);
  }
  return out;
}

// Wer vermittelt hier die Aufträge? (Anzeige und Fahrgast)
export const BROKER = { kronhafen: 'Dora', solseco: 'Chuy' };
// Der Fahrgast eines Taxiauftrags steht am Abholpunkt und winkt; er verschwindet, sobald er einsteigt
const waiting = (state, stop) => { state.cast = state.cast || {}; state.cast.fahrgast = { who: state.jobsStarted % 2 ? 'fahrgast1' : 'fahrgast2', x: stop.x, z: stop.z, silent: true, wave: true }; };
const clearRider = (state) => { if (state.cast) delete state.cast.fahrgast; };

export function startJob(world, state, kind, events = []) {
  if (!TYPES.has(kind) || state.city === 'neonbay' || state.quest || state.job || state.car.borrowed || (kind === 'race' && state.city !== 'solseco')) return false;
  if (kind === 'race') {
    const edge = world.map.edge, stops = [
      { x: -220, z: -edge + 34 }, { x: 220, z: -edge + 34 },
      { x: 220, z: edge - 34 }, { x: -220, z: edge - 34 }
    ];
    if (stops.some((p) => !isFree(world, p.x, p.z, 1))) return false;
    const from = { x: state.car.x, z: state.car.z };
    const total = stops.reduce((sum, p, i) => {
      const previous = i ? stops[i - 1] : from;
      return sum + distance(previous, p);
    }, 0);
    const time = Math.max(180, total / 13 + 80);
    state.job = { kind, stops, index: 0, left: time, total, penalty: 0, payout: 250, started: (state.jobsStarted || 0) + 1, startDamage: state.car.damage || 0 };
    state.jobsStarted = state.job.started;
    events.push({ type: 'jobStart', kind, stops: stops.length, time });
    return true;
  }
  const points = candidateStops(world), seed = (world.seed ^ Math.imul((state.jobsStarted || 0) + 1, 0x9e3779b1)) >>> 0, rng = createRng(seed);
  if (points.length < 3) return false;
  const count = kind === 'taxi' ? 2 : rng.int(2, 4);
  const stops = [];
  let from = { x: state.car.x, z: state.car.z }, total = 0;
  for (let i = 0; i < count; i++) {
    let best = null, bestD = 0;
    for (let attempt = 0; attempt < 80; attempt++) {
      const p = rng.pick(points), d = routeLength(world, from, p);
      if (d >= (kind === 'taxi' || i > 0 ? 150 : 90)) { best = p; bestD = d; break; }
    }
    if (!best) return false;
    total += bestD; stops.push({ x: best.x, z: best.z }); from = best;
  }
  const time = Math.max(90, total / 8 + count * 32);
  state.job = {
    kind, stops, index: 0, left: time, total, penalty: 0,
    payout: Math.round(55 + total * 0.18 + count * 28),
    started: (state.jobsStarted || 0) + 1, startDamage: state.car.damage || 0
  };
  state.jobsStarted = state.job.started;
  if (kind === 'taxi') waiting(state, stops[0]);
  events.push({ type: 'jobStart', kind, stops: stops.length, time });
  return true;
}

export function updateJob(world, state, dt, events = []) {
  const job = state.job;
  if (!job) return events;
  job.left = Math.max(0, job.left - dt);
  for (const e of events) if (e.type === 'crash' && e.speed > 2.5) job.penalty += Math.min(24, Math.ceil(e.speed * 0.8));
  const damage = Math.max(0, state.car.damage - (job.startDamage || 0));
  if (damage > 0) { job.penalty += Math.ceil(damage * 2); job.startDamage = state.car.damage; }
  if (job.left <= 0) {
    state.job = null; state.jobsStreak = 0; clearRider(state); events.push({ type: 'jobFail', kind: job.kind }); return events;
  }
  const target = job.stops[job.index];
  const radius = job.kind === 'race' ? 12 : 7;
  if (state.mode === 'car' && distance(state.car, target) <= radius) {
    job.index++; if (job.index === 1) clearRider(state);
    if (job.index >= job.stops.length) {
      const clean = job.penalty === 0;
      state.jobsStreak = clean ? (state.jobsStreak || 0) + 1 : 0;
      const cleanBonus = clean ? 25 : 0, streakBonus = state.jobsStreak >= 3 ? Math.min(200, 50 + (state.jobsStreak - 3) * 10) : 0;
      const reward = Math.max(10, job.payout + cleanBonus + streakBonus - job.penalty);
      state.story.money = Math.min(999999, state.story.money + reward);
      state.job = null; events.push({ type: 'jobDone', kind: job.kind, reward, clean, streak: state.jobsStreak, streakBonus });
    } else events.push({ type: 'jobStop', kind: job.kind, index: job.index, total: job.stops.length });
  }
  return events;
}

export function jobGuide(state) {
  const job = state.job;
  if (!job) return null;
  const target = job.stops[job.index];
  const step = job.index + 1, total = job.stops.length;
  const targets = job.kind === 'race'
    ? job.stops.map((p, i) => ({ x: p.x, z: p.z, beam: true, gate: true, r: 7, goal: i === job.index, next: i !== job.index }))
    : [{ x: target.x, z: target.z, tag: 'cyan', area: 6, big: true }];
  return {
    title: job.kind === 'taxi' ? 'Taxifahrt' : job.kind === 'race' ? 'Wüstenrennen' : 'Lieferauftrag',
    text: job.kind === 'taxi'
      ? (job.index === 0 ? 'Fahrgast abholen' : 'Fahrgast zum Ziel bringen')
      : job.kind === 'race' ? 'Tor ' + step + ' von ' + total : 'Lieferung ' + step + ' von ' + total,
    detail: job.kind === 'race' ? 'Offroad-Runde · saubere Serie: ' + (state.jobsStreak || 0) : 'Trinkgeld sinkt bei Zusammenstößen · saubere Serie: ' + (state.jobsStreak || 0),
    time: job.left,
    targets
  };
}

export function cancelJob(state) {
  if (!state.job) return false;
  state.job = null; clearRider(state);
  return true;
}

export function sanitizeJob(raw, world) {
  if (!raw || typeof raw !== 'object' || !TYPES.has(raw.kind) || (raw.kind === 'race' && world.city !== 'solseco')) return null;
  if (!Array.isArray(raw.stops) || raw.stops.length < 2 || raw.stops.length > 4) return null;
  if (raw.kind === 'race' && raw.stops.length !== 4) return null;
  const edge = world.map?.edge || 296;
  const stops = raw.stops.map((p) => {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z) || Math.abs(p.x) >= edge || Math.abs(p.z) >= edge || !isFree(world, p.x, p.z, 0.4)) return null;
    return { x: p.x, z: p.z };
  });
  if (stops.some((p) => !p)) return null;
  const index = Number.isInteger(raw.index) && raw.index >= 0 && raw.index < stops.length ? raw.index : -1;
  if (index < 0 || !Number.isFinite(raw.left) || raw.left <= 0 || raw.left > 1800) return null;
  return {
    kind: raw.kind, stops, index, left: raw.left,
    total: Number.isFinite(raw.total) ? Math.max(0, Math.min(50000, raw.total)) : 0,
    penalty: Number.isFinite(raw.penalty) ? Math.max(0, Math.min(999, raw.penalty)) : 0,
    payout: Number.isFinite(raw.payout) ? Math.max(0, Math.min(99999, raw.payout)) : 0,
    started: Number.isInteger(raw.started) ? Math.max(1, Math.min(999999, raw.started)) : 1,
    startDamage: Number.isFinite(raw.startDamage) ? Math.max(0, Math.min(100, raw.startDamage)) : 0
  };
}
