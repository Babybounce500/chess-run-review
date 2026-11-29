// Rennablauf und Regeln aller Modi. Reine Simulation mit festem Zeitschritt.
import { DT, RADIUS, createCar, placeOnTrack, driveCar, settleCar, settleArena, respawn } from './physics.js';
import { createTrails, emitTrail, hitTrail, breakTrail } from './trails.js';
import { createBrain, aiDrive } from './ai.js';
import { clamp, wrapAngle } from './util.js';

export const MODE_NAMES = { race: 'Rennen', time: 'Zeitfahren', elim: 'Ausscheidung', chase: 'Verfolgung', duel: 'Duell', arena: 'Lichtspur-Arena' };
export const COUNTDOWN = 3.2;
const NONE = { steer: 0, gas: 0, brake: 0, drift: false, boost: false, trail: false };

// cfg: { track, mode, laps, seed, player:{name,color,stats}, opponents:[{name,color,persona,skill,stats}], limit, rubber, times:[gold,silber,bronze] }
export function createRace(cfg) {
  const { track } = cfg, mode = cfg.mode || 'race', seed = cfg.seed || 1;
  const cars = [], brains = [];
  const entries = [{ id: 'player', isPlayer: true, ...cfg.player }, ...(mode === 'time' ? [] : cfg.opponents || [])];
  entries.forEach((e, i) => {
    const brain = e.isPlayer ? null : createBrain(e.persona || 'clean', seed * 31 + i * 977, e.skill || 1);
    const stats = { ...e.stats };
    if (brain) stats.top = (stats.top || 56) * brain.p.pace * (0.9 + 0.1 * (e.skill || 1));
    // In der Arena zählt Wendigkeit: weniger Tempo, mehr Haftung
    if (track.arena) { stats.top = 30 + ((stats.top || 56) - 56) * 0.25; stats.grip = (stats.grip || 40) * 1.5; stats.boost = 12; }
    const c = createCar({ id: e.id || 'ki' + i, name: e.name, color: e.color, isPlayer: e.isPlayer, persona: e.persona }, stats);
    c.baseTop = c.stats.top; cars.push(c); brains.push(brain);
  });
  const race = {
    cfg, track, mode, laps: cfg.laps || track.def.laps || 3, limit: cfg.limit || 0, seed, cars, brains, player: cars[0],
    t: -COUNTDOWN, state: 'countdown', events: [], result: null, finishCount: 0, outCount: 0, elimTimer: 0, elimEvery: cfg.elimEvery || 22, away: 0,
    trails: createTrails(cars, mode === 'arena' ? 7 : 3.2),
    pickups: track.pickups.map((p) => ({ ...p, off: 0 })), ghost: []
  };
  if (track.arena) {
    const n = cars.length, r = track.arena.r * 0.7;
    cars.forEach((c, i) => { const a = (i / n) * Math.PI * 2 + 0.4 + ((seed * 0.37) % 1) * 0.5; c.x = Math.sin(a) * r; c.z = Math.cos(a) * r; c.h = wrapAngle(a + Math.PI / 2 + 0.2 + ((seed * 0.61 + i * 0.13) % 1) * 0.3); c.energy = 60; });
  } else {
    // Startaufstellung: Spieler hinten, in der Verfolgung flieht das Ziel voraus
    const order = mode === 'chase' ? [0, 1, 2, 3, 4, 5] : [...cars.keys()].slice(1).concat(0);
    order.filter((i) => i < cars.length).forEach((ci, slot) => {
      const c = cars[ci]; let back = 10 + Math.floor(slot / 2) * 8 + (slot % 2) * 3, side = slot % 2 ? 4 : -4;
      if (mode === 'time') { back = 12; side = 0; }
      if (mode === 'chase') { back = ci === 0 ? 30 : 2; side = 0; }
      placeOnTrack(c, track, track.length - back, side);
      c.lap = -1; c.prog = c.best = -back; c.stallProg = c.prog;
    });
    if (mode === 'chase') { const t = cars[1]; placeOnTrack(t, track, 45, 0); t.lap = 0; t.prog = t.best = t.stallProg = 45; t.energy = 80; }
  }
  return race;
}

export function ranking(race) {
  return race.cars.slice().sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished) return a.place - b.place;
    if (a.out !== b.out) return a.out ? 1 : -1;
    if (a.out) return a.place - b.place;
    return race.track.arena ? b.kills - a.kills : b.prog - a.prog;
  });
}
export const positionOf = (race, car) => ranking(race).indexOf(car) + 1;

export function stepRace(race, playerInput = NONE, dt = DT) {
  const { track, cars, mode, events } = race;
  events.length = 0;
  race.t += dt;
  if (race.state === 'countdown') {
    const before = Math.ceil(-(race.t - dt)), now = Math.ceil(-race.t);
    if (race.t - dt <= -COUNTDOWN + 1e-9 || (now < before && now > 0)) events.push({ type: 'tick', n: Math.min(3, Math.max(1, now)) });
    if (race.t >= 0) { race.state = 'racing'; events.push({ type: 'go' }); }
    return events;
  }
  const done = race.state === 'done';

  cars.forEach((c, i) => {
    if (c.out) return;
    let input = c.isPlayer && !(done || c.finished) ? playerInput : null;
    if (!input) input = aiDrive(c, race, race.brains[i] || (race.autoBrain || (race.autoBrain = createBrain('clean', 5))), dt);
    // Gummiband: nur mild
    if (!c.isPlayer && !track.arena && mode !== 'chase' && race.cfg.rubber !== 0) { const gap = race.player.prog - c.prog; c.stats.top = c.baseTop * (1 + clamp(gap / 400, -1, 1) * (race.cfg.rubber ?? 0.035)); }
    // Verfolgung: überholt der Verfolger das Ziel, holt es wieder auf
    if (mode === 'chase' && !c.isPlayer) { const past = race.player.prog - c.prog; c.stats.top = c.baseTop * (past > 0 ? 1 + Math.min(0.22, past / 120) : 1); }
    // Windschatten
    c.draft = 0;
    for (const o of cars) { if (o === c || o.out) continue; const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz); if (d > 4 && d < 24 && (dx * Math.sin(c.h) + dz * Math.cos(c.h)) / d > 0.96) { c.draft = 1; break; } }
    driveCar(c, input, events, dt);
    const was = c.trailOn;
    c.trailOn = track.arena ? race.t > 1.2 : !!input.trail && c.energy > (was ? 0.5 : 8) && c.stun <= 0 && c.v > 10 && c.grounded;
    if (c.trailOn && !track.arena) { c.energy = Math.max(0, c.energy - 17 * dt); if (!was) events.push({ type: 'trail', car: c }); }
  });

  // Fahrer gegeneinander
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j];
    if (a.out || b.out || a.ghost > 0 || b.ghost > 0 || Math.abs(a.y - b.y) > 2) continue;
    let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    if (d >= RADIUS * 2) continue;
    if (d < 0.01) { dx = Math.cos(a.h); dz = -Math.sin(a.h); d = 1; }
    const nx = dx / d, nz = dz / d, push = (RADIUS * 2 - d) / 2;
    a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
    const av = a.v * (Math.sin(a.h) * nx + Math.cos(a.h) * nz), bv = b.v * (Math.sin(b.h) * nx + Math.cos(b.h) * nz), closing = av - bv;
    if (closing > 1.5) {
      const rear = av > Math.abs(bv) ? a : b, front = rear === a ? b : a, k = Math.min(0.5, closing / 60);
      rear.v *= 1 - k * 0.35; front.v = Math.min(front.v + closing * 0.18, front.stats.top + front.stats.boost);
      if (mode === 'chase' && (a.isPlayer || b.isPlayer)) {
        const me = a.isPlayer ? a : b, t = me === a ? b : a;
        if (t.hitCool <= 0 && (closing > 3 || me.boosting)) { t.hp -= (me.boosting || me.boostT > 0 ? 34 : 22); t.hitCool = 1.1; t.v *= 0.86; events.push({ type: 'ram', car: t, by: me }); }
      } else if (closing > 4) events.push({ type: 'bump', car: a, other: b, impact: closing });
    }
  }

  cars.forEach((c, i) => {
    if (c.out) { emitTrail(race.trails, i, c, false, race.t); return; }
    if (track.arena) settleArena(c, track, events, dt);
    else {
      // Pylonen
      for (const q of track.blocks) {
        const dx = c.x - q.x, dz = c.z - q.z, d = Math.hypot(dx, dz), m = q.r + RADIUS;
        if (d >= m || Math.abs(c.y - q.y) > 3) continue;
        const nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0, side = -dx * Math.cos(c.h) + dz * Math.sin(c.h) >= 0 ? 1 : -1;
        c.x = q.x + nx * m - Math.cos(c.h) * side * 0.22; c.z = q.z + nz * m + Math.sin(c.h) * side * 0.22;
        if (c.hitCool <= 0 && c.v > 12) { c.v *= 0.55; c.hitCool = 0.7; c.drift = 0; c.wallHits++; events.push({ type: 'wall', car: c, impact: 20 }); }
      }
      settleCar(c, track, events, dt);
      for (const q of track.pads) if (Math.hypot(c.x - q.x, c.z - q.z) < 3.4 && Math.abs(c.y - q.y) < 3 && c.boostT < 0.5) { c.boostT = 1.1; c.v = Math.max(c.v, c.stats.top + c.stats.boost * 0.7); events.push({ type: 'pad', car: c }); }
      for (const q of race.pickups) if (q.off <= 0 && Math.hypot(c.x - q.x, c.z - q.z) < 3 && Math.abs(c.y - q.y) < 3) { q.off = 6; c.energy = Math.min(c.stats.energyMax, c.energy + 28); events.push({ type: 'pickup', car: c, item: q }); }
    }
    emitTrail(race.trails, i, c, c.trailOn, race.t);
  });
  for (const q of race.pickups) q.off = Math.max(0, q.off - dt);

  // Treffer an Lichtspuren
  cars.forEach((c, i) => {
    if (c.out || c.ghost > 0 || c.hitCool > 0) return;
    const nose = c.frame ? c.frame.f : [Math.sin(c.h), 0, Math.cos(c.h)];
    const hit = hitTrail(race.trails, i, c.x + nose[0] * 1.2, c.y + nose[1] * 1.2, c.z + nose[2] * 1.2, c.frame ? 1.1 : 0.9, track.arena ? 7 : -1);
    if (!hit) return;
    const owner = cars[hit.owner];
    if (owner !== c) owner.kills++;
    if (mode === 'arena') { c.out = true; c.v = 0; c.trailOn = false; c.place = cars.length - race.outCount; race.outCount++; race.trails.list[i].length = 0; events.push({ type: 'wipe', car: c, by: owner }); return; }
    const sh = c.stats.shield;
    c.v *= 0.5 + sh * 0.12; c.stun = 0.75 * (1 - sh * 0.22); c.energy = Math.max(0, c.energy - 18 * (1 - sh * 0.25)); c.hitCool = 1.8; c.drift = 0;
    breakTrail(race.trails, hit.owner, hit.index);
    if (mode === 'chase' && owner.isPlayer && !c.isPlayer) c.hp -= 34;
    events.push({ type: 'trailhit', car: c, by: owner });
  });

  // Festhängen: wer 4 s kaum vorankommt, wird neu eingesetzt (Gegner immer, Spieler nur bei Gas)
  if (!track.arena) cars.forEach((c) => {
    if (c.out) return;
    c.stall += dt;
    if (c.prog > c.stallProg + 12) { c.stallProg = c.prog; c.stall = 0; }
    if (c.stall > (c.isPlayer && !c.finished ? 7 : 4) && (!c.isPlayer || c.finished || playerInput.gas > 0)) respawn(c, track, events, 'stuck');
  });
  if (race.state !== 'racing') return events;
  rules(race, playerInput, dt);
  return events;
}

function rules(race, input, dt) {
  const { cars, mode, player: me, events, track } = race;
  if (mode === 'time' && race.ghost.length < 3000 && Math.floor(race.t * 10) >= race.ghost.length) race.ghost.push([Math.round(me.x * 10), Math.round(me.y * 10), Math.round(me.z * 10), Math.round(me.h * 100)]);
  if (!track.arena) for (const c of cars) {
    if (c.finished || c.out) continue;
    if (c.lap > c.laps.length) { const total = c.laps.reduce((a, b) => a + b, 0); c.laps.push(race.t - total); events.push({ type: 'lap', car: c, time: c.laps[c.laps.length - 1] }); }
    if ((mode === 'race' || mode === 'duel' || mode === 'time') && c.lap >= race.laps) { c.finished = true; c.place = ++race.finishCount; c.time = race.t; events.push({ type: 'finish', car: c }); }
  }
  if (mode === 'race' || mode === 'duel' || mode === 'time') {
    if (me.finished) return finish(race, true, me.place, 'ziel');
    if (race.limit && race.t > race.limit) return finish(race, false, positionOf(race, me), 'zeit');
  } else if (mode === 'elim') {
    race.elimTimer += dt;
    if (race.elimTimer >= race.elimEvery) {
      race.elimTimer = 0;
      const alive = ranking(race).filter((c) => !c.out), last = alive[alive.length - 1];
      last.out = true; last.place = alive.length; last.trailOn = false; events.push({ type: 'eliminated', car: last });
      if (last === me) return finish(race, false, last.place, 'raus');
      if (alive.length === 2) { me.place = 1; return finish(race, true, 1, 'letzter'); }
    }
  } else if (mode === 'chase') {
    const t = cars[1], gap = t.prog - me.prog;
    race.away = gap > 330 ? race.away + dt : Math.max(0, race.away - dt * 2);
    if (t.hp <= 0) { t.hp = 0; t.out = true; t.place = 2; events.push({ type: 'wipe', car: t, by: me }); return finish(race, true, 1, 'gestellt'); }
    if (race.away > 5) return finish(race, false, 2, 'entkommen');
    if (race.t > race.limit) return finish(race, false, 2, 'zeit');
  } else if (mode === 'arena') {
    const alive = cars.filter((c) => !c.out);
    if (me.out) return finish(race, false, me.place, 'raus');
    if (alive.length === 1) return finish(race, true, 1, 'letzter');
    if (race.t > (race.limit || 120)) { const p = 1 + alive.filter((c) => c !== me && c.kills > me.kills).length; return finish(race, p === 1, p, 'zeit'); }
  }
}

function finish(race, success, place, reason) {
  const { mode, player: me } = race;
  race.state = 'done';
  me.place = place; if (mode !== 'time') me.finished = me.finished || success;
  let medal = 0, won = false;
  const times = race.cfg.times;
  if (mode === 'time') { const t = me.time || Infinity; medal = !times ? (success ? 1 : 0) : t <= times[0] ? 3 : t <= times[1] ? 2 : t <= times[2] ? 1 : 0; won = medal > 0 || (!times && success); }
  else if (mode === 'chase') { won = success; if (won) { const left = 1 - race.t / race.limit; medal = left > 0.45 ? 3 : left > 0.22 ? 2 : 1; } }
  else if (mode === 'duel') { won = success && place === 1; if (won) { const o = race.cars[1], lead = (me.prog - o.prog) / Math.max(30, o.v); medal = lead > 2.5 ? 3 : lead > 0.9 ? 2 : 1; } }
  // Arena: Platz 1, oder Platz 2 nach mindestens 12 Sekunden
  else if (mode === 'arena') { medal = place === 1 ? 3 : place === 2 && race.t >= 12 ? 2 : 0; won = medal > 0; }
  else { if (success) medal = place <= 3 ? 4 - place : 0; won = medal > 0; }
  const best = me.laps.length ? Math.min(...me.laps) : null;
  race.result = { mode, won, place, medal, reason, time: me.time || race.t, best, kills: me.kills, hits: me.wallHits };
  race.events.push({ type: 'done', result: race.result });
}
