// Autopilot für die Tests: sucht Eingabefolgen (kurze Blöcke) vom aktuellen Spielstand zu einem Ziel.
// Er spielt ausschließlich über step(): kein Versetzen, keine Schummelwerte. Alle Eingaben werden mitgeschrieben.
import { createGame, step, moverAt } from '../src/sim/sim.js';
import { playAll } from './bot.mjs';
import { LEVELS } from '../src/sim/levels/index.js';

const N = { x: 0, y: 0, jump: false, arm: false };
const ACTS = [];
for (const x of [1, 0, -1]) for (const jump of [false, true]) for (const arm of [false, true]) ACTS.push({ x, y: 0, jump, arm });
ACTS.push({ x: 0, y: -1, jump: true, arm: false });

// Schnelle Kopie des Zustands (reines JSON mit bekannter Form)
export function clone(s) {
  return {
    ...s, p: { ...s.p, arm: s.p.arm ? { ...s.p.arm } : null }, got: s.got.slice(), crate: s.crate ? { ...s.crate } : null, target: { ...s.target },
    foes: s.foes.slice(), stations: s.stations.map((q) => ({ n: q.n.slice(), done: q.done })), prev: { ...s.prev }, events: []
  };
}

// Sucht von "start" aus, bis goal(zustand) gilt. target: [x, y] oder Funktion (Zustand) -> [x, y] als Richtungshilfe
export function search(level, start, goal, target, { limit = 40000, block = 8, allowHurt = false, allowFall = false } = {}) {
  // Die Uhrzeit unterscheidet Zustände nur dort, wo sich in der Nähe etwas bewegt
  const moving = [...level.movers.map((m) => [Math.min(m.x0, m.x1) - 7, Math.max(m.x0, m.x1) + m.w + 7]), ...(level.foes || []).map((f) => [f.x0 - 7, f.x1 + 7])];
  const timed = (x) => moving.some(([a, b]) => x > a && x < b);
  const key = (g) => {
    const p = g.p, a = p.arm;
    return [Math.round(p.x * 2.5), Math.round(p.y * 2.5), Math.round(p.vx / 3), Math.round(p.vy / 4), p.air, p.on, p.glideArmed ? 1 : 0, g.prev.jump ? 1 : 0, g.prev.arm ? 1 : 0,
      a ? a.mode + (a.ring ?? '') + Math.round((a.th || 0) * 4) + ':' + Math.round((a.w || 0) * 1.5) : '', p.armCool ? 1 : 0, g.count, g.foes.reduce((n, v, i) => n + (v ? 1 << i : 0), 0),
      g.crate ? Math.round(g.crate.x * 2) : '', timed(p.x) ? Math.floor(g.tick / 24) % 60 : 0].join('|');
  };
  const heap = [];
  const push = (n) => { heap.push(n); let i = heap.length - 1; while (i) { const j = (i - 1) >> 1; if (heap[j].c <= heap[i].c) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } };
  const pop = () => { const top = heap[0], end = heap.pop(); if (heap.length) { heap[0] = end; let i = 0; for (;;) { let m = 2 * i + 1; if (m >= heap.length) break; if (m + 1 < heap.length && heap[m + 1].c < heap[m].c) m++; if (heap[i].c <= heap[m].c) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return top; };
  // Den Arm probiert er nur dort, wo er etwas bewirken kann
  const reach = [...level.rings.map((r) => [r.x - 8, r.x + 8]), ...(level.foes || []).map((f) => [f.x0 - 6, f.x1 + 6]), ...(level.crate ? [[0, 16]] : [])];
  const armUseful = (g) => !!g.p.arm || reach.some(([a, b]) => g.p.x > a && g.p.x < b);
  const aim = typeof target === 'function' ? target : () => target;
  const root = { s: clone(start), c: 0, d: 0, parent: null, input: null, ticks: 0 };
  if (goal(root.s)) return { inputs: [], state: root.s, nodes: 0 };
  const seen = new Set([key(root.s)]); push(root);
  const hits0 = start.hits, falls0 = start.falls;
  for (let n = 0; heap.length && n < limit; n++) {
    const cur = pop();
    const useArm = armUseful(cur.s);
    for (const act of ACTS) {
      if (act.arm && !useArm) continue;
      if (act.y < 0 && !level.ledges.some((l) => l.id === cur.s.p.on) && !level.movers.some((m) => m.id === cur.s.p.on)) continue;
      const g = clone(cur.s); let bad = false, done = 0;
      for (let i = 0; i < block; i++) {
        step(g, act, level);
        if ((!allowFall && g.falls > falls0) || (!allowHurt && g.hits > hits0)) { bad = true; break; }
        if (goal(g)) { done = i + 1; break; }
      }
      if (bad) continue;
      const node = { s: g, d: cur.d + 1, parent: cur, input: act, ticks: done || block };
      if (done) {
        const chain = []; for (let q = node; q.parent; q = q.parent) chain.unshift(q);
        const inputs = []; for (const q of chain) for (let i = 0; i < q.ticks; i++) inputs.push(q.input);
        return { inputs, state: g, nodes: n };
      }
      const k = key(g); if (seen.has(k)) continue; seen.add(k);
      const [tx, ty] = aim(g);
      node.c = Math.hypot(g.p.x - tx, (g.p.y + 0.7 - ty) * 1.3) + node.d * 0.12;
      push(node);
    }
  }
  return null;
}

export function createPilot(level) {
  const s = createGame(level), log = [], events = [], landed = new Set(), marks = [];
  const pilot = { s, level, log, events, landed, marks };
  pilot.tick = (input) => {
    const i = { ...N, ...input }; log.push([i.x, i.y, i.jump ? 1 : 0, i.arm ? 1 : 0]); step(pilot.s, i, level);
    if (pilot.s.p.ground && pilot.s.p.on) landed.add(pilot.s.p.on);
    for (const e of pilot.s.events) events.push({ ...e, tick: pilot.s.tick });
  };
  // Ein Wegpunkt: { seed: i } | { on: 'fläche', x? } | { foe: i } | { at: [x, y], r } ; via: Richtungshilfe
  pilot.go = (w, opts = {}) => {
    let goal, target;
    if (w.crate !== undefined) {
      // Kiste ziehen: greifen und nach links laufen, bis sie weit genug ist
      for (let i = 0; i < 4; i++) pilot.tick({ x: 1 });
      for (let i = 0; i < 12; i++) pilot.tick({});
      pilot.tick({ arm: true }); for (let i = 0; i < 8; i++) pilot.tick({ arm: true });
      for (let i = 0; i < 600 && pilot.s.crate.x > w.crate; i++) pilot.tick({ x: -1, arm: true });
      for (let i = 0; i < 20; i++) pilot.tick({});
      if (pilot.s.crate.x > w.crate + 0.1) throw new Error('Kiste nicht gezogen: ' + pilot.s.crate.x);
      return true;
    }
    if (w.seed !== undefined) { const q = level.seeds[w.seed]; goal = (g) => g.got[w.seed]; target = [q.x, q.y]; }
    else if (w.on !== undefined) {
      const area = level.solids.find((b) => b.id === w.on) || level.ledges.find((l) => l.id === w.on) || (w.on === 'kiste' ? { x: pilot.s.crate.x, y: pilot.s.crate.y, w: level.crate.w, h: level.crate.h } : null), m = level.movers.find((q) => q.id === w.on);
      const tx = (g) => (m ? moverAt(m, g.tick).x + m.w / 2 : w.x !== undefined ? w.x : area.x + area.w / 2);
      const ty = (g) => (m ? moverAt(m, g.tick).y : area.h !== undefined ? area.y + area.h : area.y) + 0.7;
      goal = (g) => g.p.ground && g.p.on === w.on && (w.x === undefined || Math.abs(g.p.x - w.x) < (w.r || 1));
      target = (g) => [tx(g), ty(g)];
    } else if (w.foe !== undefined) { goal = (g) => !!g.foes[w.foe] && g.p.ground; target = (g) => (g.foes[w.foe] ? [g.p.x, g.p.y] : [(level.foes[w.foe].x0 + level.foes[w.foe].x1) / 2, level.foes[w.foe].y + 1]); }
    else { goal = (g) => Math.hypot(g.p.x - w.at[0], g.p.y - w.at[1]) < (w.r || 0.6) && (w.air || g.p.ground); target = [w.at[0], w.at[1] + 0.7]; }
    if (w.via) target = w.via;
    if (goal(pilot.s)) return true;
    // Erst fein und ohne Schaden, dann großzügiger
    let found = null;
    for (const o of [{ block: 8, limit: 12000 }, { block: 6, limit: 30000 }, { block: 10, limit: 60000 }]) { found = search(level, pilot.s, goal, target, { ...o, ...opts }); if (found) break; }
    if (!found) throw new Error('Autopilot hängt bei ' + JSON.stringify(w) + ': x=' + pilot.s.p.x.toFixed(2) + ' y=' + pilot.s.p.y.toFixed(2) + ' auf=' + pilot.s.p.on + ' Takt=' + pilot.s.tick);
    for (const i of found.inputs) pilot.tick(i);
    marks.push({ w, tick: pilot.s.tick });
    return true;
  };
  return pilot;
}

// Wege durch die neuen Level: die Wegpunkte in Spielreihenfolge. Zahlen sind Klangsamen.
export const ROUTES = {
  pilzgrotte: [0, 1, 2, 3, { on: 'eingang', x: 20.5 }, 4, 5, 6, { on: 'halle', x: 32 }, 7, { foe: 0 }, 8, { foe: 1 },
    { on: 'halle', x: 53.5 }, 9, 10, 11, 24, { on: 'rindeRechts' }, 12, 13, 14, { on: 'galerie', x: 68.6 },
    15, 16, { on: 'sporenbalkon' }, 25, 17, 18, { on: 'terrasse', x: 87.4 }, 19, { foe: 3, optional: true }, { on: 'tiefe', x: 101.8 }, 20, 21, { on: 'dach' }, 22, 23, 26, { on: 'giebel' }, { on: 'tiefe', x: 119 }],
  windwipfel: [0, 1, 2, 22, 3, 4, { on: 'astgabel', x: 27 }, 5, 6, { on: 'schaukelA' }, { on: 'schaukelB' }, 7, 8, { on: 'stamm', x: 56.8 }, 9, 23, { on: 'stamm', x: 63 }, 10, 11, 12, { on: 'buche', x: 83 },
    13, 14, 15, 16, { on: 'wipfel', x: 99.4 }, 24, { on: 'wipfel', x: 101 }, 17, { on: 'schaukelD' }, 18, 19, { on: 'gipfel', x: 128 }, 20, 21]
};

// Rückwege vom Ende des Durchlaufs bis zum ersten Lichtpunkt (ebenfalls nur Eingaben)
export const BACK = {
  lichtung: [{ on: 'faehre' }, { on: 'turm', x: 66 }, { on: 'grund', x: 59 }, { on: 'klippe', x: 53 }, { on: 'rindeRechts', x: 37.6 }, { on: 'ufer', x: 24.8 }, { on: 'wiese', x: 12 }, { at: [3.4, 0] }],
  pilzgrotte: [{ on: 'terrasse', x: 87.4 }, { on: 'galerie', x: 68.6 }, { on: 'rindeRechts', x: 56.5 }, { on: 'halle', x: 31.8 }, { on: 'eingang', x: 18 }, { at: [3, 0] }],
  windwipfel: [{ on: 'schaukelD' }, { at: [120, 15], r: 2.5, air: true }, { on: 'wipfel', x: 99.4 }, { on: 'buche', x: 83 }, { on: 'stamm', x: 63 }, { on: 'stamm', x: 56.8 }, { on: 'schaukelC' }, { on: 'schaukelB' }, { on: 'schaukelA' }, { on: 'astgabel', x: 27 }, { on: 'startkrone', x: 3 }]
};
// Zwischenziele für Samen, die man nicht in einem Zug erreicht
export const SEEDWAYS = {
  lichtung: { 26: [{ at: [7.5, 0] }, { crate: 3.05 }, { on: 'kiste', x: 3.8, r: 1.2 }], 28: [{ at: [67, 11] }, { at: [78, 9], r: 4, air: true }] },
  pilzgrotte: { 11: [{ on: 'halle', x: 53.5 }], 26: [{ on: 'dach' }] }
};

const cache = new Map();
// Vollständiger Durchlauf eines Levels (Lichtung: der von Hand geschriebene Spieler)
export function playLevel(level) {
  if (cache.has(level.id)) return cache.get(level.id);
  let run;
  if (level.id === 'lichtung') run = playAll();
  else {
    run = createPilot(level);
    for (const step_ of ROUTES[level.id]) {
      const w = typeof step_ === 'number' ? { seed: step_ } : step_;
      try { run.go(w, w.opts); } catch (e) { if (!w.optional) throw e; }
    }
  }
  cache.set(level.id, run);
  return run;
}
export { LEVELS };
