// Logiktests ohne Browser: Strecken, Fahrphysik, Lichtspuren, alle Modi. node tests/sim-test.mjs
import { RACE_TRACKS, ARENAS, getTrack } from '../src/tracks.js';
import { createRace, stepRace, ranking, COUNTDOWN } from '../src/race.js';
import { DT, RADIUS, placeOnTrack, driveCar } from '../src/physics.js';
import { locate, frameAt } from '../src/track.js';
import { loopCamera, loopWeight } from '../src/loopcam.js';
import { LOOP_MIN, respawn } from '../src/physics.js';
import { createStore, freshProgress, sanitize } from '../src/save.js';
import { TRACKS, timeKey } from '../src/tracks.js';
import { unlockedTracks } from '../src/campaign.js';
import { PERSONAS } from '../src/ai.js';
import { CHARACTERS, freeConfig, FREE_MODES } from '../src/campaign.js';
import { proBot, lazyBot, gasBot, runRace } from './bots.mjs';

let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 600) : '')); } };
const idle = { steer: 0, gas: 0, brake: 0, drift: false, boost: false, trail: false };
const fresh = { medals: {}, upgrades: {}, credits: 0 };
const solo = (id, laps) => createRace({ track: getTrack(id), mode: 'time', laps, player: { name: 'T', stats: {} } });
const started = (race) => { race.t = -DT / 2; stepRace(race, idle); return race; };

console.log('Strecken');
ok('mindestens 6 Rennstrecken und 2 Arenen', RACE_TRACKS.length >= 6 && ARENAS.length >= 2, [RACE_TRACKS.length, ARENAS.length]);
for (const def of RACE_TRACKS) {
  const t = getTrack(def.id), P = t.main;
  let gap = Infinity, radius = Infinity;
  for (let i = 0; i < P.n; i++) {
    if (P.loop[i] >= 0) continue;
    radius = Math.min(radius, 1 / Math.max(1e-6, Math.abs(P.k[i])) - P.hw[i]);
    for (let j = i + 2; j < P.n; j += 3) { if (P.loop[j] >= 0 || Math.min(j - i, P.n - (j - i)) * P.ds < 90) continue; gap = Math.min(gap, Math.hypot(P.x[i] - P.x[j], P.z[i] - P.z[j]) - P.hw[i] - P.hw[j]); }
  }
  ok(def.id + ': Länge über 1200 m, keine Überschneidung, Kurven weiter als die Bahn', t.length > 1200 && gap > 10 && radius > 8, { len: t.length, gap, radius });
  ok(def.id + ': Pylonen lassen eine Durchfahrt', t.blocks.every((b) => { const Q = b.branch < 0 ? P : t.branches[b.branch].path; const q = locate(Q, b.x, b.z, -1); return q.hw - Math.abs(q.d) + q.hw - b.r > 2 * RADIUS + 1.5; }));
  ok(def.id + ': Abkürzungen zweigen flach ab und münden flach ein', t.branches.every((b) => { const Q = b.path, d = (a, c) => Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c))); return d(Q.h[2], P.h[b.i0]) < 0.75 && d(Q.h[Q.n - 3], P.h[b.i1]) < 0.75; }), t.branches.map((b) => [b.path.h[2], P.h[b.i0], b.path.h[b.path.n - 3], P.h[b.i1]]));
  ok(def.id + ': Sprünge liegen auf weiten Bögen', t.jumps.every((j) => { for (let m = -14; m <= (j.s1 - j.s0) / P.ds + 10; m++) if (Math.abs(P.k[P.idx(j.i0 + m)]) > 1 / 80) return false; return true; }));
}
const feature = (f) => RACE_TRACKS.filter((d) => f(getTrack(d.id))).length;
ok('Höhen, Sprünge, Tunnel, Pylonen und Abkürzungen kommen vor', feature((t) => t.main.y.some((y) => y > 20)) >= 1 && feature((t) => t.jumps.length) >= 3 && feature((t) => t.main.tunnel.some((v) => v)) >= 2 && feature((t) => t.blocks.length) >= 2 && feature((t) => t.branches.length) >= 2);
ok('jede Strecke hat eigene Farben', new Set(RACE_TRACKS.map((d) => d.theme.edge)).size === RACE_TRACKS.length);

console.log('\nAlle Strecken von jeder Gegnerart zu Ende fahrbar');
for (const def of RACE_TRACKS) {
  const bad = [];
  for (const persona of Object.keys(PERSONAS)) for (const seed of [1, 7]) {
    const race = createRace({ track: getTrack(def.id), mode: 'time', laps: def.laps, seed, player: { name: 'T', stats: {} } });
    const r = runRace(race, proBot(persona), 300);
    if (!r || !race.player.finished || race.player.resets > 1) bad.push({ persona, seed, done: !!r, resets: race.player.resets });
  }
  ok(def.id + ': ' + Object.keys(PERSONAS).length + ' Fahrweisen kommen an, höchstens 1 Zurücksetzen', !bad.length, bad);
}
console.log('\nVolle Felder: niemand bleibt hängen');
for (const def of RACE_TRACKS) {
  let worst = 0, done = 0, resets = 0, nan = false;
  for (const seed of [2, 11, 23]) {
    const race = createRace(freeConfig({ mode: 'race', track: def.id, count: 5, progress: fresh, seed }));
    const still = race.cars.map(() => ({ p: -999, t: 0 }));
    runRace(race, proBot('clean'), 300, (r) => { if (r.state !== 'racing') return; r.cars.forEach((c, i) => { if (!Number.isFinite(c.x + c.z + c.v + c.y)) nan = true; if (c.prog > still[i].p + 5) still[i] = { p: c.prog, t: r.t }; else if (!c.finished) worst = Math.max(worst, r.t - still[i].t); }); });
    // weiterfahren, bis alle Gegner im Ziel sind
    for (let i = 0; i < 60 * 60 && race.cars.some((c) => !c.finished); i++) stepRace(race, { ...idle, gas: 0 });
    done += race.cars.filter((c) => c.finished || c.lap >= race.laps).length; resets += race.cars.reduce((a, c) => a + c.resets, 0);
  }
  ok(def.id + ': alle 18 Fahrer im Ziel, nie länger als 9 s ohne Fortschritt', done === 18 && worst < 9 && !nan, { done, worst: +worst.toFixed(1), resets, nan });
}

console.log('\nFahrphysik');
{
  const race = solo('hafen', 3);
  for (let i = 0; i < 60; i++) stepRace(race, { ...idle, gas: 1 });
  ok('Countdown: vor dem Start bewegt sich nichts', race.state === 'countdown' && race.player.v === 0);
  started(race);
  for (let i = 0; i < 360; i++) stepRace(race, proBot()(race));
  ok('Beschleunigung: über 150 km/h nach 6 s', race.player.v * 3.6 > 150, race.player.v);
  const c = race.player; placeOnTrack(c, race.track, 100, 0); c.v = 50;
  for (let i = 0; i < 60; i++) stepRace(race, { ...idle, brake: 1 });
  ok('Bremse verzögert stark', c.v < 5, c.v);
  placeOnTrack(c, race.track, 100, 0); c.v = 55; c.energy = 90;
  let top = 0; for (let i = 0; i < 70; i++) { stepRace(race, { ...idle, gas: 1, boost: true }); top = Math.max(top, c.v); }
  ok('Nitro: schneller als die Spitze, verbraucht Energie', top > c.stats.top + 8 && c.energy < 70, { top, e: c.energy });
  const before = c.v; stepRace(race, { ...idle, gas: 1 });
  ok('Nitro loslassen: Tempo fällt weich', before - c.v < 1, before - c.v);
  c.energy = 0; c.v = 40; for (let i = 0; i < 30; i++) stepRace(race, { ...idle, gas: 1, boost: true });
  ok('ohne Energie kein Nitro', !c.boosting && c.v <= c.stats.top);
  const field = started(createRace({ track: getTrack('ring'), mode: 'arena', player: { name: 'A', stats: {} }, opponents: [{ name: 'B', persona: 'clean', stats: {} }] }));
  const turn = (drift) => { const c = field.player; c.x = 0; c.z = 0; c.h = 0; c.steer = 0; c.drift = 0; c.v = 28; c.energy = 20; c.boostT = 0; const h = c.h; for (let i = 0; i < 40; i++) driveCar(c, { ...idle, gas: 1, steer: 1, drift }, [], DT); return { a: Math.abs(Math.atan2(Math.sin(c.h - h), Math.cos(c.h - h))), e: c.energy, d: c.drift }; };
  const grip = turn(false), drift = turn(true);
  ok('Drift lenkt enger und lädt Energie', drift.a > grip.a * 1.2 && drift.e > grip.e + 3 && drift.d !== 0, { grip, drift });
  for (let i = 0; i < 30; i++) driveCar(field.player, { ...idle, gas: 1, steer: 0.3, drift: true }, [], DT);
  driveCar(field.player, { ...idle, gas: 1 }, [], DT);
  ok('Drift loslassen gibt einen Stoß', field.player.boostT > 0, field.player.boostT);
  placeOnTrack(c, race.track, 300, 0); c.v = 45; c.h += 0.8; let inside = true; const walls = c.wallHits;
  for (let i = 0; i < 240; i++) { stepRace(race, { ...idle, gas: 1 }); const q = locate(race.track.main, c.x, c.z, c.idx); if (Math.abs(q.d) > q.hw - RADIUS + 0.2) inside = false; }
  ok('Wand: bleibt auf der Bahn, kostet Tempo, kein Festhängen', inside && c.wallHits > walls && c.v > 25, { v: c.v, w: c.wallHits - walls });
  placeOnTrack(c, race.track, 300, 0); c.h += Math.PI / 2; c.v = 0; const p0 = c.prog;
  c.lap = 0; c.prog = c.s; const s0 = c.s;
  for (let i = 0; i < 300; i++) stepRace(race, { ...idle, gas: 1 });
  ok('quer zur Wand aus dem Stand: dreht sich frei', Math.abs(c.s - s0) > 60 && c.v > 20, { moved: c.s - s0, v: c.v, p0 });
}
{
  const race = started(solo('sprungwerk', 2)), c = race.player, j = race.track.jumps[0];
  const jump = (v, boost) => { placeOnTrack(c, race.track, j.s0 - 40, 0); c.v = v; c.energy = 100; c.resets = 0; c.lap = 0; let air = 0, fell = false; for (let i = 0; i < 400 && c.s < j.s1 + 60; i++) { if (v < 30 && c.grounded) c.v = v; const ev = stepRace(race, { ...idle, gas: v > 30 ? 1 : 0, brake: 0, boost }); air = Math.max(air, c.airTime); if (ev.some((e) => e.type === 'respawn' && e.why === 'fall')) { fell = true; break; } } return { air, fell, s: c.s }; };
  const fast = jump(52, false); ok('Sprung mit Tempo: Flug und Landung', !fast.fell && fast.air > 0.4, fast);
  const slow = jump(22, false); ok('Sprung zu langsam: Absturz, danach hinter der Lücke weiter', slow.fell && c.s > j.s1 && c.s < j.s1 + 40, { slow, s: c.s, s1: j.s1 });
}
for (const id of ['nadel', 'himmel']) {
  const race = started(solo(id, 1)), c = race.player, B = race.track.branches[0];
  const bot = proBot('daredevil'); let on = 0, jumps = 0, last = c.prog;
  runRace(race, bot, 200, () => { if (c.path === 0) on++; if (Math.abs(c.prog - last) > 25) jumps++; last = c.prog; });
  ok(id + ': Abkürzung wird gefahren, zählt stetig, spart Weg', on > 60 && jumps === 0 && c.finished && B.path.length < (B.s1 - B.s0) * 0.8, { on, jumps, len: B.path.length, main: B.s1 - B.s0 });
}
{
  const race = started(solo('hafen', 1)), c = race.player;
  placeOnTrack(c, race.track, 30, 0); c.lap = 0; c.prog = 30;
  for (let i = 0; i < 400; i++) { const k = locate(race.track.main, c.x, c.z, c.idx); stepRace(race, { ...idle, gas: 0, brake: 1, steer: Math.max(-1, Math.min(1, k.d * 0.1)) }); }
  ok('rückwärts über die Linie zählt keine Runde', c.lap <= 0 && !c.finished, { lap: c.lap, prog: c.prog });
}

console.log('\nLichtspur');
{
  const mk = (shield = 0) => { const race = started(createRace({ track: getTrack('hafen'), mode: 'race', laps: 3, rubber: 0, player: { name: 'A', stats: { shield } }, opponents: [{ name: 'B', persona: 'clean', stats: {} }] })); placeOnTrack(race.cars[0], race.track, 130, 0); placeOnTrack(race.cars[1], race.track, 30, 0); return race; };
  const race = mk(), me = race.player, foe = race.cars[1];
  me.energy = 100; me.v = 30; foe.v = 0;
  for (let i = 0; i < 60; i++) { foe.stall = 0; foe.v = 0; stepRace(race, { ...idle, gas: 1, trail: true }); }
  ok('Spur entsteht und kostet Energie', race.trails.list[0].length > 10 && me.energy < 90, { n: race.trails.list[0].length, e: me.energy });
  // Gegner quer in die Spur setzen
  const p = race.trails.list[0][Math.floor(race.trails.list[0].length / 2)];
  foe.x = p.x - Math.sin(foe.h) * 1.2; foe.z = p.z - Math.cos(foe.h) * 1.2; foe.v = 40; foe.hitCool = 0; foe.ghost = 0;
  const ev = stepRace(race, { ...idle, gas: 1, trail: true });
  ok('Gegner in der Spur: gebremst, betäubt, Treffer gezählt', ev.some((e) => e.type === 'trailhit' && e.car === foe) && foe.v < 25 && foe.stun > 0.4 && me.kills === 1, { v: foe.v, stun: foe.stun });
  const v1 = foe.v; foe.x = p.x - Math.sin(foe.h) * 1.2; foe.z = p.z - Math.cos(foe.h) * 1.2; const ev2 = stepRace(race, idle);
  ok('kurz danach unverwundbar', !ev2.some((e) => e.type === 'trailhit' && e.car === foe), v1);
  const own = race.trails.list[0][2]; me.hitCool = 0; me.x = own.x; me.z = own.z; me.y = own.y;
  ok('eigene Spur schadet im Rennen nicht', !stepRace(race, idle).some((e) => e.type === 'trailhit' && e.car === me));
  for (let i = 0; i < 260; i++) stepRace(race, idle);
  ok('Spur verlischt nach gut 3 s', race.trails.list[0].length === 0, race.trails.list[0].length);
  const lost = (shield) => { const r = mk(shield), a = r.cars[0], b = r.cars[1]; for (let i = 0; i < 40; i++) { b.v = 30; b.energy = 90; r.trails.list[1].push(); stepRace(r, idle); } r.trails.list[1] = [{ x: a.x - 5, y: a.y, z: a.z, t: r.t, end: false }, { x: a.x + 5, y: a.y, z: a.z, t: r.t, end: false }]; a.v = 40; a.hitCool = 0; a.ghost = 0; a.h = 0; a.z -= 1.2; stepRace(r, idle); return { v: a.v, stun: a.stun }; };
  const s0 = lost(0), s3 = lost(3);
  ok('Prallschild mildert den Treffer', s3.v > s0.v + 5 && s3.stun < s0.stun, { s0, s3 });
}

console.log('\nModi');
for (const mode of FREE_MODES) {
  const track = mode === 'arena' ? 'ring' : 'schlucht';
  let n = 0, won = 0, results = [];
  for (const seed of [1, 2, 3, 4]) { const race = createRace(freeConfig({ mode, track, count: 3, progress: fresh, seed })); const r = runRace(race, proBot(), 300); if (r) { n++; results.push(r); if (r.won) won++; } }
  ok(mode + ': endet immer, ein guter Fahrer kann gewinnen', n === 4 && won >= 1, { n, won, results: results.map((r) => [r.place, r.reason]) });
}
for (const arena of ARENAS) {
  const race = createRace(freeConfig({ mode: 'arena', track: arena.id, count: 4, progress: fresh, seed: 5 }));
  let out = false;
  runRace(race, proBot(), 200, (r) => { for (const c of r.cars) if (!c.out) { const A = r.track.arena; if ((A.shape === 'circle' ? Math.hypot(c.x, c.z) : Math.max(Math.abs(c.x), Math.abs(c.z))) > A.r) out = true; } });
  ok(arena.id + ': niemand verlässt das Feld, Runde dauert mindestens 5 s', !out && race.t > 5 && race.result, { t: race.t, out });
}
{
  const race = createRace(freeConfig({ mode: 'elim', track: 'hafen', count: 3, progress: fresh, seed: 2 })), outs = [];
  runRace(race, proBot(), 200, (r, ev) => { for (const e of ev) if (e.type === 'eliminated') outs.push(+r.t.toFixed(0)); });
  ok('Ausscheidung: alle 20 s fliegt einer raus', outs.length >= 1 && outs[0] >= 19 && outs[0] <= 21, outs);
  const lazy = createRace(freeConfig({ mode: 'chase', track: 'hafen', progress: fresh, seed: 2 })); const r = runRace(lazy, () => idle, 200);
  ok('Verfolgung: wer stehen bleibt, verliert (entkommen)', r && !r.won && r.reason === 'entkommen', r);
  const t = createRace(freeConfig({ mode: 'time', track: 'hafen', progress: fresh, seed: 2 })); runRace(t, proBot(), 200);
  ok('Zeitfahren: allein, Zeit und Geisteraufzeichnung', t.cars.length === 1 && t.ghost.length > 300 && t.player.laps.length === 3 && Math.abs(t.player.laps.reduce((a, b) => a + b, 0) - t.result.time) < 0.1, { n: t.ghost.length, laps: t.player.laps, time: t.result.time });
}
{
  const a = createRace(freeConfig({ mode: 'race', track: 'kern', count: 5, progress: fresh, seed: 9 })), b = createRace(freeConfig({ mode: 'race', track: 'kern', count: 5, progress: fresh, seed: 9 }));
  const ra = runRace(a, proBot(), 300), rb = runRace(b, proBot(), 300);
  ok('gleicher Startwert ergibt dasselbe Rennen', ra.time === rb.time && ranking(a).map((c) => c.id).join() === ranking(b).map((c) => c.id).join(), [ra.time, rb.time]);
  ok('Gegnerfiguren haben alle eine Fahrweise', Object.values(CHARACTERS).filter((c) => c.persona).every((c) => PERSONAS[c.persona]));
  ok('Countdown dauert gut 3 s', COUNTDOWN > 2.5 && COUNTDOWN < 4);
}
console.log('\nFaules Fahren');
{
  const rows = [];
  for (const def of RACE_TRACKS) {
    const t = (bot) => { const r = solo(def.id, def.laps); runRace(r, bot, 500); return r.player.finished ? r.result.time : Infinity; };
    const pro = t(proBot()), lazy = t(lazyBot()), gas = t(gasBot());
    rows.push({ id: def.id, pro: +pro.toFixed(1), lazy: +lazy.toFixed(1), gas: Number.isFinite(gas) ? +gas.toFixed(1) : 'nie' });
  }
  console.log('   ', JSON.stringify(rows));
  ok('Dauer-Gas mit grobem Lenken kommt an und ist überall mindestens 10 % langsamer', rows.every((r) => Number.isFinite(r.lazy) && r.lazy > r.pro * 1.1), rows);
  ok('Dauer-Gas ganz ohne Lenken ist überall mindestens 25 % langsamer', rows.every((r) => r.gas === 'nie' || r.gas > r.pro * 1.25), rows);
}

console.log('\nLoopings');
const looped = RACE_TRACKS.filter((d) => getTrack(d.id).loops.length);
ok('Hafenring bleibt einfach (kein Looping, keine Rampe)', !getTrack('hafen').loops.length && !getTrack('hafen').jumps.length);
ok('mindestens 2 Loopings auf alten Strecken, 3 auf dem Wirbelwerk', looped.filter((d) => d.id !== 'wirbel').length >= 2 && getTrack('wirbel').loops.length === 3, looped.map((d) => [d.id, getTrack(d.id).loops.length]));
ok('Rampen auf jeder Strecke ab der zweiten', RACE_TRACKS.slice(1).every((d) => getTrack(d.id).jumps.some((j) => j.kicker)), RACE_TRACKS.map((d) => [d.id, getTrack(d.id).jumps.length]));
ok('Wirbelwerk ist sofort im freien Rennen wählbar', unlockedTracks(freshProgress()).has('wirbel'));
for (const d of looped) {
  const t = getTrack(d.id), P = t.main, bad = [];
  for (const l of t.loops) {
    let minUp = 1, top = -1e9, turn = 0, step = 0, clear = 1e9;
    const base = P.y[l.first];
    for (let i = l.first - 4; i <= l.last + 4; i++) {
      const j = i + 1; minUp = Math.min(minUp, P.uy[i]); top = Math.max(top, P.y[i] - base);
      turn = Math.max(turn, Math.acos(Math.min(1, P.ux[i] * P.ux[j] + P.uy[i] * P.uy[j] + P.uz[i] * P.uz[j])) * 180 / Math.PI);
      step = Math.max(step, Math.hypot(P.x[j] - P.x[i], P.y[j] - P.y[i], P.z[j] - P.z[i]) / P.ds);
      for (let k = i + 14; k <= l.last + 4; k++) clear = Math.min(clear, Math.hypot(P.x[k] - P.x[i], P.y[k] - P.y[i], P.z[k] - P.z[i]) - P.hw[i] - P.hw[k]);
    }
    const flat = [l.first - 2, l.last + 2].every((i) => P.uy[i] > 0.999 && P.loop[i] < 0);
    if (!(minUp < -0.9 && top > l.R * 1.9 && turn < 17 && step < 1.4 && clear > 0.5 && flat)) bad.push({ minUp, top, R: l.R, turn, step, clear, flat });
  }
  ok(d.id + ': Looping steht auf dem Kopf, läuft stetig, Ein- und Ausfahrt berühren sich nicht', !bad.length, bad);
  const fails = [];
  for (const persona of Object.keys(PERSONAS)) {
    const race = createRace({ track: t, mode: 'time', laps: 1, player: { name: 'T', stats: {} } });
    runRace(race, proBot(persona), 300);
    if (!race.player.finished || race.player.loopsDone !== t.loops.length || race.player.resets > 1) fails.push({ persona, done: race.player.finished, loops: race.player.loopsDone, resets: race.player.resets });
  }
  ok(d.id + ': alle Fahrweisen durchfahren jeden Looping', !fails.length, fails);
}
for (const id of looped.map((d) => d.id)) {
  const t = getTrack(id), l = t.loops[0];
  const approach = (v, d, gas) => {
    const race = started(solo(id, 1)), c = race.player;
    placeOnTrack(c, t, l.s0 - 8, d); c.lap = 0; c.prog = c.s; c.v = v;
    const seen = []; let low = 999, maxY = -999, jumpS = 0, last = c.prog, back = 0;
    for (let i = 0; i < 900 && c.s < l.s1 + 12; i++) {
      seen.push(...stepRace(race, { ...idle, gas }).map((e) => e.type));
      if (c.loop >= 0) { low = Math.min(low, c.v); maxY = Math.max(maxY, c.y); }
      jumpS = Math.max(jumpS, Math.abs(c.prog - last)); if (c.prog < last - 0.5) back++; last = c.prog;
    }
    return { out: c.s >= l.s1 + 12, assist: seen.includes('loopassist'), respawn: seen.includes('respawn'), low, height: maxY - t.main.y[l.first], jumpS, back, c };
  };
  const slow = approach(6, 0, 1), fast = approach(55, 5, 1), noGas = approach(14, -4, 0);
  ok(id + ': zu langsam: Haftfeld schiebt an, kommt ohne Gas und ohne Absturz durch', slow.assist && slow.out && !slow.respawn && noGas.assist && noGas.out && noGas.low >= LOOP_MIN * 0.75, { slow: [slow.out, slow.assist, slow.low], noGas: [noGas.out, noGas.assist, noGas.low] });
  ok(id + ': schnell: kein Anschub nötig, Weg zählt stetig, Scheitel erreicht', fast.out && !fast.assist && fast.jumpS < 3 && fast.back === 0 && fast.height > l.R * 1.9, fast.c ? { a: fast.assist, j: fast.jumpS, back: fast.back, h: fast.height } : fast);
  // rückwärts in die Ausfahrt: bleibt dort stehen, danach normal weiter
  const race = started(solo(id, 1)), c = race.player;
  placeOnTrack(c, t, l.s1 + 8, 0); c.lap = 0; c.prog = c.s;
  for (let i = 0; i < 240; i++) stepRace(race, { ...idle, brake: 1 });
  const stuckBack = c.s >= l.s1 - 3 && c.loop < 0;
  for (let i = 0; i < 180; i++) stepRace(race, { ...idle, gas: 1 });
  ok(id + ': rückwärts nicht in den Looping, danach freie Fahrt', stuckBack && c.s > l.s1 + 40, { stuckBack, s: c.s, s1: l.s1 });
  const ev = []; placeOnTrack(c, t, l.s0 + 40, 0); respawn(c, t, ev);
  ok(id + ': Zurücksetzen landet hinter dem Looping', c.s > l.s1 && c.s < l.s1 + 40 && c.loop === -1, { s: c.s, s1: l.s1 });
  // Kamera: Bild für Bild keine Sprünge, über Kopf mitgedreht
  let prev = null, maxMove = 0, maxTurn = 0, minUp = 1, behind = 99;
  for (let s = l.s0 - 40; s < l.s1 + 60; s += 70 / 60) {
    const cam = loopCamera(t, s, 2, 9, 3.5);
    if (prev) { maxMove = Math.max(maxMove, Math.hypot(...cam.pos.map((v, i) => v - prev.pos[i]))); maxTurn = Math.max(maxTurn, Math.acos(Math.min(1, cam.up.reduce((a, v, i) => a + v * prev.up[i], 0))) * 180 / Math.PI); }
    minUp = Math.min(minUp, cam.up[1]); prev = cam;
  }
  const wIn = loopWeight(t, l.s0 + 20), wOut = loopWeight(t, l.s0 - 60);
  ok(id + ': Kamera läuft ohne Ruck mit (je Bild unter 2 m und 12 Grad), auch über Kopf', maxMove < 2 && maxTurn < 12 && minUp < -0.85 && wIn === 1 && wOut === 0, { maxMove, maxTurn, minUp, wIn, wOut });
}
{
  const t = getTrack('wirbel'), l = t.loops[1];
  const race = started(createRace({ track: t, mode: 'race', laps: 2, rubber: 0, player: { name: 'A', stats: {} }, opponents: [{ name: 'B', persona: 'clean', stats: {} }] }));
  const a = race.cars[0], b = race.cars[1];
  placeOnTrack(a, t, l.s0 - 6, 0); a.lap = 0; a.v = 48; a.energy = 100; placeOnTrack(b, t, l.s1 + 200, 0); b.lap = 0;
  for (let i = 0; i < 92; i++) { a.energy = 100; stepRace(race, { ...idle, gas: 1, trail: true }); }
  const pts = race.trails.list[0], high = pts.filter((p) => p.y - t.main.y[l.first] > l.R);
  ok('Lichtspur steigt mit in den Looping und liegt richtig herum', high.length > 4 && pts.some((p) => p.uy < -0.5), { n: pts.length, high: high.length });
  const p = high[Math.floor(high.length / 2)], q = pts[pts.indexOf(p) + 1];
  const f = frameAt(t, l.s0 + 60);
  b.x = p.x; b.y = p.y; b.z = p.z; b.frame = { f: [0, 0, 0], u: f.u }; b.hitCool = 0; b.ghost = 0;
  const { hitTrail } = await import('../src/trails.js');
  ok('Spurtreffer im Raum: an der Stelle ja, 8 m daneben (auch in der Höhe) nein', !!hitTrail(race.trails, 1, p.x, p.y, p.z, 1) && !!q && !hitTrail(race.trails, 1, p.x, p.y - 8, p.z, 1));
}
console.log('\nRampen');
for (const d of RACE_TRACKS.slice(1)) {
  const t = getTrack(d.id), rows = [];
  for (const j of t.jumps.filter((q) => q.kicker)) {
    const run = (v) => {
      const race = started(solo(d.id, 1)), c = race.player;
      placeOnTrack(c, t, j.s0 - j.ramp * t.main.ds - 14, 0); c.lap = 0; c.prog = c.s;
      let air = 0, lift = 0, fell = false, landed = false;
      for (let i = 0; i < 700 && c.s < j.s0 + 110; i++) {
        if (c.s < j.s0 - 4) c.v = v;
        const k = locate(t.main, c.x, c.z, c.idx);
        const ev = stepRace(race, { ...idle, gas: 1, steer: Math.max(-1, Math.min(1, k.d * 0.06)) });
        if (ev.some((e) => e.type === 'respawn')) fell = true;
        if (ev.some((e) => e.type === 'land')) landed = true;
        air = Math.max(air, c.airTime); if (!c.grounded) lift = Math.max(lift, c.y - locate(t.main, c.x, c.z, c.idx).y);
      }
      return { air: +air.toFixed(2), lift: +lift.toFixed(1), fell, landed, grounded: c.grounded };
    };
    rows.push({ fast: run(55), slow: run(14) });
  }
  ok(d.id + ': Rampen geben spürbaren Flug (über 0,55 s, 3 m), saubere Landung, langsam kein Absturz', rows.every((r) => r.fast.air > 0.55 && r.fast.lift > 3 && r.fast.landed && r.fast.grounded && !r.fast.fell && !r.slow.fell && r.slow.grounded), rows);
}
console.log('\nSpeicherstände nach Streckenumbau');
{
  const old = { v: 1, medals: { k1a: 3, k5b: 2 }, credits: 500, upgrades: { antrieb: 2 }, color: 'cyan', times: { hafen: 50, himmel: 60, kern: 90 } };
  const s = sanitize(old);
  ok('alter Stand lädt: Medaillen und Funken bleiben, Zeiten umgebauter Strecken verfallen', s.medals.k5b === 2 && s.credits === 500 && s.times.hafen === 50 && !('himmel' in s.times) && !(timeKey('himmel') in s.times), s.times);
  const m = new Map(), store = createStore({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) });
  const g = Array.from({ length: 40 }, (_, i) => [i, 300, i, 0]); store.saveGhost('wirbel', 80, g); store.saveGhost('kern', 99, g);
  m.set('lightgrid_ghost_himmel', JSON.stringify({ time: 60, p: g }));
  ok('Geister gelten je Streckenfassung', store.ghost('wirbel') && store.ghost('kern') && m.has('lightgrid_ghost_kern@2') && store.ghost('himmel') === null);
  ok('jede Strecke hat Richtzeiten für das freie Zeitfahren', TRACKS.filter((d) => !d.arena).every((d) => d.par && d.par[0] < d.par[1] && d.par[1] < d.par[2]));
}
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
