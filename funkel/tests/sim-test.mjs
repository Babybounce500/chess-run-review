// Logik-Tests ohne Browser: Messwerte, Erreichbarkeit, 1000 Zufallsläufe.   node tests/sim-test.mjs
import { createGame, step, respawn, travel, nextMissing, playerBox, crateBox, C, HZ, moverAt } from '../src/sim/sim.js';
import { ROOM } from '../src/sim/levels/l1-lichtung.js';
import { createBot, playAll } from './bot.mjs';
import { createAuto } from '../src/ui/auto.js';

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 500) : '')); } };
const N = { x: 0, y: 0, jump: false, arm: false };
const r2 = (v) => Math.round(v * 100) / 100;

// ---------- Messraum ----------
const box = (id, x0, x1, y0, y1, e = {}) => ({ id, x: x0, y: y0, w: x1 - x0, h: y1 - y0, ...e });
function lab(extra = {}) {
  return {
    name: 'Messraum', killY: -30, start: { x: 10, y: 0 }, solids: [box('boden', 0, 200, -5, 0)], ledges: [], movers: [], feathers: [], rings: [],
    crate: { x: 190, y: 0, w: 1.7, h: 2 }, target: { x: 195, y: 30, r: 0.5 }, checkpoints: [{ x: 10, y: 0 }], seeds: [{ x: 199, y: 40 }], ...extra
  };
}
function game(room, at) { const s = createGame(room); if (at) Object.assign(s.p, at); for (let i = 0; i < 2; i++) step(s, N, room); return s; }
const run = (s, room, n, input) => { for (let i = 0; i < n; i++) step(s, typeof input === 'function' ? input(i, s) : input, room); return s; };
function apex(s, room, input, max = 400) { const y0 = s.p.y; let top = y0; for (let i = 0; i < max; i++) { step(s, input(i, s), room); top = Math.max(top, s.p.y); if (i > 3 && s.p.ground) break; } return top - y0; }
// Zweiter Sprung am Scheitel
const twice = (x, glide = false) => { let stage = 0; return (i, s) => { let jump = true; if (stage === 0 && i > 3 && s.p.vy < 0.5) { stage = 1; jump = false; } else if (stage === 1) stage = 2; else if (stage === 2 && !glide && s.p.vy < 0) jump = false; return { ...N, x, jump }; }; };

console.log('Messwerte (Meter, Sekunden)');
const M = {};
{
  const R = lab();
  M.sprungKurz = apex(game(R), R, (i) => ({ ...N, jump: i < 1 }));
  M.sprungMittel = apex(game(R), R, (i) => ({ ...N, jump: i < 8 }));
  M.sprungVoll = apex(game(R), R, (i) => ({ ...N, jump: true }));
  M.doppelsprung = apex(game(R), R, twice(0));
  let s = game(R); let t = 0; while (s.p.vx < C.RUN - 0.01 && t < 100) { step(s, { ...N, x: 1 }, R); t++; } M.anlaufZeit = t / HZ; M.tempo = s.p.vx;
  const x0 = s.p.x; let n = 0; while (Math.abs(s.p.vx) > 0.01 && n < 100) { step(s, N, R); n++; } M.bremsweg = s.p.x - x0;
  const dist = (input) => { const g = game(R); run(g, R, 30, { ...N, x: 1 }); const a = g.p.x; for (let i = 0; i < 600; i++) { step(g, input(i, g), R); if (i > 3 && g.p.ground) break; } return g.p.x - a; };
  M.weiteSprung = dist(() => ({ ...N, x: 1, jump: true }));
  M.weiteDoppel = dist(twice(1));
  M.weiteGleiten = dist(twice(1, true));
  s = game(R); let v = 0; const inp = twice(0, true); for (let i = 0; i < 90; i++) { step(s, inp(i, s), R); if (s.p.gliding) v = s.p.vy; } M.gleitSinken = -v;
  const FR = lab({ feathers: [{ id: 'f', x: 8, y: 0.7, w: 4 }] });
  for (const [key, held] of [['federOhne', false], ['federMit', true]]) { const g = game(FR); Object.assign(g.p, { y: 2, vy: -1, ground: false, on: '' }); let top = 0, hit = false; for (let i = 0; i < 200; i++) { step(g, { ...N, jump: held }, FR); if (g.events.some((e) => e.type === 'bounce')) { if (hit) break; hit = true; } if (hit) top = Math.max(top, g.p.y); } M[key] = top; }
}
console.log('  ' + Object.entries(M).map(([k, v]) => k + '=' + r2(v)).join('  '));
ok('Sprunghöhe hängt von der Tastendauer ab', M.sprungKurz < M.sprungMittel - 0.3 && M.sprungMittel < M.sprungVoll - 0.3, M);
ok('Voller Sprung 2,7 bis 3,2 m', M.sprungVoll > 2.7 && M.sprungVoll < 3.2, M.sprungVoll);
ok('Doppelsprung 4,6 bis 5,2 m', M.doppelsprung > 4.6 && M.doppelsprung < 5.2, M.doppelsprung);
ok('Höchsttempo nach höchstens 0,2 s', M.anlaufZeit <= 0.2 && Math.abs(M.tempo - C.RUN) < 0.01, M);
ok('Bremsweg unter 0,6 m', M.bremsweg > 0 && M.bremsweg < 0.6, M.bremsweg);
ok('Weiten: Sprung < Doppelsprung < Gleiten', M.weiteSprung < M.weiteDoppel && M.weiteDoppel < M.weiteGleiten, M);
ok('Gleiten sinkt mit 2,2 m/s', Math.abs(M.gleitSinken - C.GLIDE_FALL) < 0.05, M.gleitSinken);
ok('Federpflanze: mit Sprungtaste höher', M.federMit > M.federOhne + 1 && M.federMit > 6, M);
ok('Versteck 1 ist vom Boden aus zu hoch, von der Kiste erreichbar', M.doppelsprung < ROOM.solids.find((b) => b.id === 'versteckAst').y + 0.6 && M.doppelsprung + ROOM.crate.h > ROOM.solids.find((b) => b.id === 'versteckAst').y + 0.9, M.doppelsprung);

console.log('Gnadenzeit, Merkpuffer, Wand, Arm');
{
  const R = lab({ solids: [box('stufe', 0, 20, -5, 0)], killY: -60 });
  const coyote = (wait) => { const s = game(R, { x: 19 }); let left = -1; for (let i = 0; i < 200; i++) { const jump = left >= wait; step(s, { ...N, x: 1, jump }, R); if (!s.p.ground && left < 0) left = 0; else if (left >= 0) left++; if (s.events.some((e) => e.type === 'jump')) return 'sprung'; if (s.events.some((e) => e.type === 'airjump')) return 'luft'; } return 'nichts'; };
  const results = [0, 2, 4, 6, 9, 14].map((w) => coyote(w));
  ok('Gnadenzeit: kurz nach der Kante noch normaler Sprung, später Luftsprung', results[0] === 'sprung' && results[1] === 'sprung' && results[2] === 'sprung' && results[4] === 'luft' && results[5] === 'luft', results);
  let window = 0; while (window < 30 && coyote(window) === 'sprung') window++; console.log('  Gnadenzeit: ' + window + ' Takte nach Verlassen der Kante'); ok('Gnadenzeit 5 bis 8 Takte', window >= 5 && window <= 8, window);
  const F = lab();
  const buffer = (h) => { const s = game(F); Object.assign(s.p, { y: h, vy: -5, ground: false, on: '', air: 0, coyote: 0 }); for (let i = 0; i < 60; i++) { step(s, { ...N, jump: i < 2 }, F); if (s.events.some((e) => e.type === 'jump')) return true; } return false; };
  ok('Merkpuffer: Druck knapp vor der Landung zählt, viel zu früh nicht', buffer(0.4) && buffer(0.7) && !buffer(4), [buffer(0.4), buffer(0.7), buffer(4)]);
  const s0 = game(F); Object.assign(s0.p, { y: 0.4, vy: -6, ground: false, on: '' }); step(s0, { ...N, jump: true }, F); ok('Knapp über dem Boden wird der Luftsprung nicht verschwendet', s0.p.air === 1 && !s0.events.some((e) => e.type === 'airjump'));
  const W = lab({ solids: [box('boden', 0, 200, -5, 0), box('rinde', 20, 22, 0, 30, { grip: true }), box('glatt', 40, 42, 0, 30)] });
  const w = game(W, { x: 19.6 }); Object.assign(w.p, { y: 12, vy: -1, ground: false, on: '' }); run(w, W, 30, { ...N, x: 1 }); ok('Wandrutschen an Rinde, höchstens 3,2 m/s', w.p.sliding && w.p.vy >= -C.SLIDE_FALL - 1e-6, w.p);
  const y0 = w.p.y; step(w, { ...N, x: 1, jump: true }, W); ok('Wandsprung stößt ab und gibt den Luftsprung zurück', w.p.vx < -8 && w.p.vy > 12 && w.p.air === 1 && w.p.face === -1, w.p); run(w, W, 20, { ...N, x: 1, jump: true }); ok('Wandsprung gewinnt Höhe', w.p.y > y0 + 2, [y0, w.p.y]);
  const g = game(W, { x: 39.6 }); Object.assign(g.p, { y: 12, vy: -1, ground: false, on: '' }); run(g, W, 20, { ...N, x: 1 }); ok('Glatte Wand: kein Rutschen, kein Wandsprung', !g.p.sliding && g.p.wall === 0 && g.p.vy < -5, g.p);
  const D = lab({ ledges: [{ id: 'ast', x: 5, y: 2.5, w: 10 }] });
  const d = game(D, { y: 2.5 }); ok('Steht auf dem Zweig', d.p.on === 'ast', d.p); run(d, D, 3, { ...N, y: -1, jump: true }); run(d, D, 40, N); ok('Runter + Sprung fällt durch den Zweig', d.p.on === 'boden' && d.p.y === 0, d.p);
  const u = game(D); run(u, D, 25, { ...N, jump: true }); run(u, D, 40, { ...N, jump: true }); ok('Von unten durch den Zweig hinauf', u.p.on === 'ast', u.p);
  const a = createGame(ROOM); run(a, ROOM, 2, N); a.p.x = 4.4; step(a, { ...N, arm: true }, ROOM); run(a, ROOM, 30, N); ok('Armschlag trifft das Übungsziel genau einmal', a.target.hits === 1 && a.p.arm === null, a.target);
  const c = createGame(ROOM); c.p.x = 7.5; run(c, ROOM, 2, N); step(c, { ...N, x: 1 }, ROOM); run(c, ROOM, 10, N); step(c, { ...N, arm: true }, ROOM); run(c, ROOM, 8, { ...N, arm: true }); const grabbed = c.p.arm && c.p.arm.mode === 'pull'; const cx = c.crate.x; run(c, ROOM, 60, { ...N, x: -1, arm: true }); ok('Kiste greifen und ziehen', grabbed && c.crate.x < cx - 2, [grabbed, cx, c.crate.x]); step(c, N, ROOM); const cx2 = c.crate.x; run(c, ROOM, 30, { ...N, x: -1 }); ok('Loslassen: Kiste bleibt stehen', c.p.arm === null && c.crate.x === cx2, c.crate);
  c.p.x = 20; c.p.y = -4.9; run(c, ROOM, 60, N); ok('Absturz: zurück zum letzten Lichtpunkt', c.p.dead === 0 && c.falls === 1 && c.p.y === 0 && Math.abs(c.p.x - ROOM.checkpoints[c.cp].x) < 0.01, c.p);
  c.crate.x = 17; c.crate.y = 0; run(c, ROOM, 60, N); ok('Kiste im Graben kommt zurück', c.crate.x === ROOM.crate.x && c.crate.y === 0, c.crate);
  c.crate.x = 2; respawn(c, ROOM, true); ok('Neustart am Lichtpunkt stellt die Kiste zurück', c.crate.x === ROOM.crate.x, c.crate);
}

console.log('Erreichbarkeit: ein Spieler spielt den ganzen Raum nur mit Eingaben');
let bot = null;
{
  try { bot = playAll(createBot()); } catch (e) { ok('Durchlauf ohne Hänger', false, e.message); }
  if (bot) {
    const s = bot.s;
    ok('Durchlauf ohne Hänger', true);
    ok('Alle ' + ROOM.seeds.length + ' Klangsamen eingesammelt, davon 3 Verstecke', s.count === ROOM.seeds.length && s.gold === 3, [s.count, s.gold]);
    const surfaces = [...ROOM.solids.filter((b) => !b.id.startsWith('rand')).map((b) => b.id), ...ROOM.ledges.map((l) => l.id), ...ROOM.movers.filter((m) => m.id !== 'faehre').map((m) => m.id), 'kiste']; // die Fähre ist der Rückweg und wird eigens geprüft
    const missing = surfaces.filter((id) => !bot.landed.has(id));
    ok('Auf jeder der ' + surfaces.length + ' Flächen gestanden', missing.length === 0, missing);
    const count = (t, f = () => true) => bot.events.filter((e) => e.type === t && f(e)).length;
    ok('Federpflanze, beide Ringe, Kiste, Wandsprung und Gleiten benutzt', count('bounce') >= 1 && count('grab', (e) => e.i === 0) && count('grab', (e) => e.i === 1) && count('grab', (e) => e.what === 'kiste') && count('walljump') >= 3 && count('glide') >= 1);
    ok('Kein Absturz im Durchlauf', s.falls === 0, s.falls);
    ok('Raum als geschafft gewertet, Zeit gemessen', s.finished && s.finishTime > 10 && s.finishTime < 120, s.finishTime);
    console.log('  Durchlauf: ' + s.tick + ' Takte, Zeit ' + r2(s.finishTime) + ' s; Abschnitte ' + bot.marks.map((m) => m.name + ' ' + r2(m.tick / HZ)).join(', '));
    const again = createGame(ROOM); for (const l of bot.log) step(again, { x: l[0], y: l[1], jump: !!l[2], arm: !!l[3] }, ROOM);
    ok('Gleiche Eingaben, gleicher Zustand (deterministisch)', JSON.stringify(again) === JSON.stringify(s));
    const json = createGame(ROOM); let copy = json; bot.log.forEach((l, i) => { step(copy, { x: l[0], y: l[1], jump: !!l[2], arm: !!l[3] }, ROOM); if (i % 97 === 0) copy = JSON.parse(JSON.stringify(copy)); });
    ok('Zustand ist reines JSON (Speichern und Weiterrechnen)', JSON.stringify(copy) === JSON.stringify(s));
  }
}

console.log('Ring mit gehaltenem Arm, Wegweiser, Ziel ohne Verstecke');
{
  const edge = () => { const s = createGame(ROOM); s.cp = 2; Object.assign(s.p, { x: 36.8, y: 9.5 }); run(s, ROOM, 3, N); return s; };
  for (const from of [37, 37.8, 38.4]) {
    const s = edge(); let got = false;
    for (let t = 0; t < 120 && !got && !s.p.dead; t++) { step(s, { ...N, x: 1, arm: s.p.x >= from, jump: s.p.x > 38.3 }, ROOM); got = !!s.p.arm && s.p.arm.mode === 'ring'; }
    ok('Arm schon ab x=' + from + ' gehalten: Ring wird in der Luft gegriffen', got, s.p);
  }
  // Mit gehaltenem Arm abspringen: der zweite Ring wird von selbst gegriffen, nicht noch einmal der erste
  const s = edge(); const grabs = []; let hang = 0;
  for (let t = 0; t < 600 && grabs.length < 2 && !s.p.dead; t++) {
    const ring = !!s.p.arm && s.p.arm.mode === 'ring'; hang = ring ? hang + 1 : 0;
    const leapNow = ring && hang > 30 && s.p.arm.th > 0.5 && s.p.arm.w > 0.5;
    step(s, { ...N, x: ring ? (s.p.vx >= 0 ? 1 : -1) : 1, arm: s.p.x > 38.4 || grabs.length > 0, jump: ring ? leapNow : s.p.x > 38.2 && grabs.length === 0 }, ROOM);
    for (const e of s.events) if (e.type === 'grab' && e.what === 'ring') grabs.push(e.i);
  }
  ok('Arm halten: erst Ring 1, dann Ring 2', grabs.join() === '0,1', grabs);
  const g = createGame(ROOM); run(g, ROOM, 3, N); run(g, ROOM, 60, { ...N, arm: true }); ok('Am Boden greift der gehaltene Arm nichts von selbst', !g.p.arm || g.p.arm.mode !== 'ring');
  const f = createGame(ROOM); const last = 25; ROOM.seeds.forEach((q, i) => { if (!q.gold && i !== last) f.got[i] = true; }); f.count = 25;
  Object.assign(f.p, { x: ROOM.seeds[last].x, y: ROOM.seeds[last].y - 0.5 }); step(f, N, ROOM);
  ok('Alle 26 Klangsamen ohne Verstecke: geschafft', f.finished && f.gold === 0, [f.finished, f.count]);
  ok('Danach zeigt der Wegweiser auf ein Versteck', ROOM.seeds[nextMissing(f, ROOM, f.p)].gold === true);
  const w = createGame(ROOM); w.got = w.got.map((v, i) => i !== 12 && i !== 27); w.count = 27; w.cp = 4;
  ok('Wegweiser nennt zuerst den normalen Samen', nextMissing(w, ROOM, { x: 28, y: 13 }) === 12);
  ok('Reise geht zum passenden Lichtpunkt und zählt als Hilfe', travel(w, ROOM) && w.cp === 1 && w.p.x === ROOM.checkpoints[1].x && w.assisted, [w.cp, w.p.x]);
  ok('Jeder Samen hat einen gültigen Lichtpunkt', ROOM.seeds.every((q) => ROOM.checkpoints[q.cp]));
  const behind = ROOM.seeds.map((q, i) => i).filter((i) => !ROOM.seeds[i].gold && ROOM.checkpoints[ROOM.seeds[i].cp].x > ROOM.seeds[i].x + 0.5);
  ok('Kein Lichtpunkt liegt hinter seinem Klangsamen', behind.length === 0, behind);
}

console.log('Keine Sackgassen: von jeder Station führt ein Weg zurück');
{
  // Zielgerichtete Suche über kurze Eingabeblöcke: zuerst die Zustände, die dem Ziel am nächsten sind
  const acts = []; for (const x of [-1, 0, 1]) for (const jump of [false, true]) for (const arm of [false, true]) acts.push({ x, y: 0, jump, arm });
  function route(from, goal, target, limit = 60000) {
    const s = createGame(ROOM); Object.assign(s.p, from); run(s, ROOM, 3, N);
    const key = (g) => { const p = g.p, a = p.arm; return [Math.round(p.x * 2), Math.round(p.y * 2), Math.round(p.vx / 3), Math.round(p.vy / 5), p.air, p.on, a ? a.mode + (a.ring ?? '') + Math.round((a.th || 0) * 3) + ':' + Math.round(a.w || 0) : '', p.glideArmed ? 1 : 0, g.prev.jump ? 1 : 0, g.prev.arm ? 1 : 0, Math.floor((g.tick % 5040) / 60)].join('|'); };
    const heap = [], push = (n) => { heap.push(n); let i = heap.length - 1; while (i) { const j = (i - 1) >> 1; if (heap[j].c <= heap[i].c) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } };
    const pop = () => { const top = heap[0], end = heap.pop(); if (heap.length) { heap[0] = end; let i = 0; for (;;) { let m = 2 * i + 1; if (m >= heap.length) break; if (m + 1 < heap.length && heap[m + 1].c < heap[m].c) m++; if (heap[i].c <= heap[m].c) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return top; };
    const seen = new Set([key(s)]); push({ s, c: 0, d: 0 });
    for (let n = 0; heap.length && n < limit; n++) {
      const cur = pop();
      for (const a of acts) {
        const g = structuredClone(cur.s); let dead = false;
        for (let i = 0; i < 8; i++) { step(g, a, ROOM); if (g.p.dead) { dead = true; break; } if (g.p.ground && goal.includes(g.p.on)) return n + 1; }
        if (dead) continue;
        const k = key(g); if (seen.has(k)) continue; seen.add(k);
        push({ s: g, d: cur.d + 1, c: Math.hypot(g.p.x - target[0], g.p.y - target[1]) + cur.d * 0.04 });
      }
    }
    return 0;
  }
  for (const [name, from, goal, target] of [
    ['Insel -> Turm', { x: 87.2, y: 5 }, ['turm'], [66.5, 11]],
    ['Turm -> Grund oder Aufzug', { x: 66, y: 11 }, ['grund', 'aufzug'], [58, 0]],
    ['Grund -> Klippe', { x: 58, y: 0 }, ['klippe'], [54, 8]],
    ['Klippe -> Aussicht', { x: 53, y: 8 }, ['rindeRechts'], [37.4, 9.5]],
    ['Aussicht -> Ufer', { x: 37.6, y: 9.5 }, ['ufer'], [30, 0]],
    ['Nest -> Ufer', { x: 28.4, y: 12.2 }, ['ufer'], [30, 0]],
    ['Ufer -> Wiese', { x: 24.8, y: 0 }, ['wiese'], [12, 0]],
    ['Ast -> Wiese', { x: 1.2, y: 6.4 }, ['wiese'], [6, 0]]
  ]) { const n = route(from, goal, target); ok('Rückweg ' + name, n > 0, n); }
  ok('Insel -> Turm führt über die Fähre', (() => { const s = createGame(ROOM); Object.assign(s.p, { x: 86, y: 5 }); run(s, ROOM, 2, N); const seenOn = []; for (let t = 0; t < 2400 && s.p.on !== 'turm'; t++) { const f = moverAt(ROOM.movers[2], s.tick); let x = 0; if (s.p.on === 'insel') x = f.x > 82.2 && f.x + 3 > s.p.x - 1.6 ? -1 : 0; else if (s.p.on === 'faehre') { x = f.x < 68.35 ? -1 : Math.max(-1, Math.min(1, f.x + 1.5 - s.p.x)); } else x = -1; step(s, { ...N, x }, ROOM); if (s.p.on && !seenOn.includes(s.p.on)) seenOn.push(s.p.on); } return s.p.on === 'turm' && seenOn.includes('faehre') && s.falls === 0; })(), 'nur laufen, ohne Sprung');
}

console.log('1000 Zufallsläufe: nie durch Boden oder Wände');
{
  let seed = 12345; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const E = 1e-5;
  const over = (a, b) => a.x < b.x + b.w - E && a.x + a.w > b.x + E && a.y < b.y + b.h - E && a.y + a.h > b.y + E;
  const starts = [...ROOM.checkpoints, ...ROOM.solids.filter((b) => !b.id.startsWith('rand')).map((b) => ({ x: b.x + b.w / 2, y: b.y + b.h })), { x: 34.5, y: 6 }, { x: 33.4, y: 0 }, { x: 40, y: 11 }, { x: 45, y: 12 }, { x: 20, y: 3 }, { x: 63.8, y: 8 }, { x: 75, y: 14 }]
    .filter((p) => !ROOM.solids.some((b) => over({ x: p.x - C.PW / 2, y: p.y, w: C.PW, h: C.PH }, b)));
  const seen = new Set(), counts = {}, bad = []; let ticks = 0, falls = 0, outside = 0;
  const RUNS = 1000, LEN = 1500;
  for (let r = 0; r < RUNS && bad.length < 5; r++) {
    const s = createGame(ROOM), st = starts[r % starts.length];
    Object.assign(s.p, { x: st.x, y: st.y });
    if (r % 3 === 1) { s.crate.x = 0.1 + rnd() * 13; }
    if (over(playerBox(s.p), crateBox(s))) s.crate.x = ROOM.crate.x;
    if (over(playerBox(s.p), crateBox(s))) s.p.y = ROOM.crate.h;
    let input = { ...N }, hold = 0; const lean = r % 2 ? 1 : -1;
    for (let t = 0; t < LEN; t++) {
      if (hold-- <= 0) { hold = 1 + Math.floor(rnd() * (rnd() < 0.2 ? 90 : 18)); const q = rnd(); input = { x: q < 0.4 ? lean : q < 0.65 ? -lean : q < 0.8 ? 0 : rnd() * 2 - 1, y: rnd() < 0.2 ? -1 : rnd() < 0.25 ? 1 : 0, jump: rnd() < 0.5, arm: rnd() < 0.3 }; }
      const a = playerBox(s.p), ac = crateBox(s), dead = s.p.dead;
      step(s, input, ROOM); ticks++;
      for (const e of s.events) { counts[e.type] = (counts[e.type] || 0) + 1; if (e.type === 'grab') counts['grab_' + e.what] = (counts['grab_' + e.what] || 0) + 1; }
      if (s.p.ground) seen.add(s.p.on);
      if (dead || s.p.dead || s.events.some((e) => e.type === 'respawn' || e.type === 'cratereset')) continue;
      const b = playerBox(s.p), cb = crateBox(s);
      const why = (what, other) => bad.push({ run: r, t, what, other, x: r2(s.p.x), y: r2(s.p.y), vx: r2(s.p.vx), vy: r2(s.p.vy), crate: r2(s.crate.x) });
      for (const w of ROOM.solids) {
        if (over(b, w)) why('Spieler in', w.id);
        if (over(cb, w)) why('Kiste in', w.id);
        const sideX = (o) => o.x < w.x + w.w - E && o.x + o.w > w.x + E, sideY = (o) => o.y < w.y + w.h - E && o.y + o.h > w.y + E;
        if (sideX(a) && sideX(b) && ((a.y >= w.y + w.h - E && b.y < w.y + w.h - E) || (a.y + a.h <= w.y + E && b.y + b.h > w.y + E))) why('senkrecht durch', w.id);
        if (sideY(a) && sideY(b) && ((a.x >= w.x + w.w - E && b.x < w.x + w.w - E) || (a.x + a.w <= w.x + E && b.x + b.w > w.x + E))) why('waagerecht durch', w.id);
      }
      if (over(b, cb)) why('Spieler in', 'kiste');
      if (Math.abs(b.x - a.x) > 0.75 || Math.abs(b.y - a.y) > 0.75) why('Sprung in der Position', [r2(b.x - a.x), r2(b.y - a.y)]);
      if (s.p.x < ROOM.minX || s.p.x > ROOM.maxX) outside++;
      if (!Number.isFinite(s.p.x + s.p.y + s.p.vx + s.p.vy)) why('keine Zahl', '');
    }
    falls += s.falls;
  }
  console.log('  ' + ticks + ' Takte, ' + falls + ' Abstürze, Ereignisse: ' + ['jump', 'airjump', 'walljump', 'glide', 'bounce', 'grab_ring', 'grab_kiste', 'drop', 'hit'].map((k) => k + ' ' + (counts[k] || 0)).join(', '));
  console.log('  betretene Flächen: ' + [...seen].sort().join(' '));
  ok('1000 Läufe gerechnet', ticks === RUNS * LEN, ticks);
  ok('Nie in oder durch Boden, Wand oder Kiste', bad.length === 0, bad);
  ok('Nie außerhalb des Raums', outside === 0, outside);
  ok('Zufallsläufe haben alle Bewegungsarten ausgelöst', ['jump', 'airjump', 'walljump', 'glide', 'bounce', 'grab_ring', 'grab_kiste', 'drop', 'hit', 'fall'].every((k) => counts[k] > 0), counts);
}

console.log('Automatische Qualität (simulierte Bildraten)');
{
  // fps(stufe) beschreibt ein gedachtes Gerät; gemessen wird, wohin die Automatik wechselt
  const device = (fps, seconds = 120) => { const changes = []; const auto = createAuto((n) => changes.push(n)); let t = 0; while (t < seconds) { const dt = 1 / fps(auto.level()); auto.frame(dt); t += dt; } return { end: auto.level(), changes }; };
  const strong = device(() => 60), mid = device((l) => (l === 'hoch' ? 30 : 60)), weak = device((l) => (l === 'niedrig' ? 52 : 25)), gap = device(() => 60, 3);
  ok('Starkes Gerät bleibt auf Mittel (Hoch nur von Hand)', strong.end === 'mittel' && strong.changes.length === 0, strong);
  ok('Mittleres Gerät bleibt ohne Pendeln auf Mittel', mid.end === 'mittel' && mid.changes.length === 0, mid);
  ok('Schwaches Gerät geht auf Niedrig und bleibt', weak.end === 'niedrig' && weak.changes.join() === 'niedrig', weak);
  ok('In den ersten Sekunden kein Wechsel', gap.changes.length === 0, gap);
  const auto = createAuto(() => { throw new Error('Wechsel'); }); for (let i = 0; i < 20; i++) auto.frame(2); ok('Lange Aussetzer (Tab gewechselt) zählen nicht', auto.level() === 'mittel');
}

console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
