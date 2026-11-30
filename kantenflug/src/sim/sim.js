// Spiellogik ohne Browser: fester Takt (60/s), gleiche Eingaben ergeben denselben Ablauf. Zustand ist reines JSON.
// Eingabe: { x: -1..1, y: -1..1 (oben positiv), jump, flip, grab, grind }  (Knöpfe als bool)
import { PARKS, height, slope, railY } from './park.js';

export const HZ = 60, DT = 1 / HZ;
export const C = {
  G: 12, ROLL: 0.22, PUSH: 7.5, PUSH_MAX: 10, VMAX: 13.5, PUMP: 4.2,
  POP: 4.3, POP_CHARGE: 1.6, CHARGE_TIME: 0.35, COYOTE: 0.1, BUFFER: 0.14,
  SPIN: 430, SPIN_TOL: 50, FLIP_TIME: 0.42, GRAB_MIN: 0.15,
  GRACE: 0.5, BAIL_TIME: 1.1, RAIL_SNAP_UP: 0.75, RAIL_SNAP_DOWN: 0.4, RUN_TIME: 90, VERT: 1.15
};
export const TRICKS = {
  Kickflip: 300, Heelflip: 320, 'Pop Shove-it': 280,
  'Indy Grab': 220, 'Melon Grab': 260, 'Tail Grab': 240,
  '50-50': 200, '5-0': 240, Nosegrind: 280, Manual: 120,
  'Spin 180': 220, 'Spin 360': 550, 'Spin 540': 950, 'Spin 720': 1500, 'Dachsprung': 600, 'Hafenbecken': 800, 'Gletscherspalte': 1100, 'Spine-Transfer': 450,
  Backflip: 650, Frontflip: 700, Cork: 800, Boardslide: 220, Nosepress: 300, Tailpress: 260, Butter: 140
};
// Sportarten als Daten. Reihenfolge der Tricks: ohne Richtung, mit hoch, mit runter
export const SPORTS = {
  skate: { flips: ['Kickflip', 'Heelflip', 'Pop Shove-it'], grinds: ['50-50', 'Nosegrind', '5-0'], manual: 'Manual', flipTime: C.FLIP_TIME, spin: C.SPIN, roll: C.ROLL },
  snow: { flips: ['Backflip', 'Frontflip', 'Cork'], grinds: ['Boardslide', 'Nosepress', 'Tailpress'], manual: 'Butter', flipTime: 0.5, spin: 480, roll: 0.13 }
};
export const sportOf = (parkId) => SPORTS[PARKS[parkId].sport || 'skate'];
const pick = (list, iy) => list[iy > 0.5 ? 1 : iy < -0.5 ? 2 : 0];
const GRAB_RATE = 260, GRIND_RATE = 230, MANUAL_RATE = 150;
const DECAY = [1, 0.75, 0.55, 0.4, 0.3, 0.22, 0.16];
// Ziele je Park: Punkte, Kombo, Drehung, eine bestimmte Stange, der Sprung, gegebenenfalls Spine, Buchstaben
export function goalsFor(parkId) {
  const P = PARKS[parkId], G = P.goals, n = (v) => v.toLocaleString('de-DE'), rail = P.rails.find((r) => r.id === G.rail.id);
  return [
    { id: 'p1', text: n(G.p1) + ' Punkte', test: (s) => s.score >= G.p1 },
    { id: 'p2', text: n(G.p2) + ' Punkte', test: (s) => s.score >= G.p2 },
    { id: 'combo', text: 'Eine Kombo über ' + n(G.combo), test: (s) => s.stats.bestCombo >= G.combo },
    { id: 'spin', text: 'Eine 360er-Drehung stehen', test: (s) => s.stats.spin360 },
    { id: 'rail', text: rail.name + ' ' + String(G.rail.seconds).replace('.', ',') + ' s grinden', test: (s) => s.stats.longRail >= G.rail.seconds },
    { id: 'gap', text: G.gap + ' schaffen', test: (s) => s.stats.gap },
    ...(G.transfer ? [{ id: 'transfer', text: 'Über eine Spine auf die andere Seite', test: (s) => s.stats.transfer > 0 }] : []),
    { id: 'letters', text: P.letters.map((l) => l.c).join('-') + ' einsammeln', test: (s) => s.letters.every(Boolean) }
  ];
}
export const LESSONS = [
  { id: 'push', text: 'Links oder rechts halten: anschieben.', done: (s) => Math.abs(s.p.v) > 6 },
  { id: 'jump', text: 'Sprung halten, dann loslassen: Ollie. Länger halten = höher.', done: (s, e) => e.has('pop') },
  { id: 'flip', text: 'In der Luft Flip drücken (mit hoch oder runter: anderer Trick). Drehen lassen vor der Landung.', done: (s, e) => e.has('landed') && s.stats.flips > 0 },
  { id: 'vert', text: 'Mit Anlauf in die hohe Rampe fahren und oben abheben. Auf geraden Rampenstücken „runter“ halten gibt Schwung.', done: (s, e) => e.has('landed') && s.stats.vert > 0 },
  { id: 'grab', text: 'In großer Höhe Grab halten und vor der Landung loslassen.', done: (s, e) => e.has('landed') && s.stats.grabs > 0 },
  { id: 'spin', text: 'In der Luft links oder rechts neu drücken: drehen. Bei halber oder ganzer Drehung loslassen.', done: (s, e) => e.has('landed') && s.stats.spins > 0 },
  { id: 'grind', text: 'Über eine Stange springen und Grind halten. Mit links/rechts die Balance halten.', done: (s) => s.stats.grindTime >= 0.5 },
  { id: 'manual', text: 'Am Boden Grind tippen: Manual. Balance halten, nochmal tippen zum Absetzen.', done: (s) => s.stats.manualTime >= 0.8 },
  { id: 'combo', text: 'Kombo: nach der Landung sofort Manual oder neuer Sprung. Verschiedene Tricks erhöhen den Faktor.', done: (s) => s.stats.bestMult >= 3 }
];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
function rnd(s) { s.seed = (s.seed * 48271) % 2147483647; return s.seed / 2147483647; }

export function createGame({ park = 'dachviertel', mode = 'run', seed = 7, mods = {} } = {}) {
  const P = PARKS[park];
  return {
    park, mode, seed, mods: { push: mods.push || 0, pop: mods.pop || 0, balance: mods.balance || 0, spin: mods.spin || 0 }, tick: 0, time: mode === 'run' ? C.RUN_TIME : 0, over: false, score: 0,
    p: { x: P.start, y: height(P, P.start), v: 0, vx: 0, vy: 0, state: 'ground', face: 1, charge: 0, air: 0, rot: 0, spinArmed: false, flip: null, grab: null, rail: -1, bal: 0, balV: 0, hold: 0, bail: 0, takeoffX: 0, lastRail: -1, vertAir: false, spine: null },
    combo: { items: [], grace: 0 }, used: {}, letters: P.letters.map(() => false), lesson: 0, goals: {},
    stats: { bestCombo: 0, bestMult: 0, spin360: false, longRail: 0, gap: false, transfer: 0, flips: 0, grabs: 0, spins: 0, vert: 0, grindTime: 0, manualTime: 0, bails: 0 },
    prev: { jump: false, flip: false, grab: false, grind: false, x: 0 }, buffer: 0, coyote: 0, events: []
  };
}

export const mult = (s) => Math.min(10, new Set(s.combo.items.map((i) => i.name)).size);
export const comboPoints = (s) => Math.round(s.combo.items.reduce((a, i) => a + i.pts, 0));
function emit(s, type, extra) { s.events.push({ type, ...extra }); }
// Wiederholungen desselben Tricks bringen im Lauf immer weniger
function addTrick(s, name, base = TRICKS[name]) {
  const n = s.used[name] || 0; s.used[name] = n + 1;
  const item = { name, pts: base * DECAY[Math.min(n, DECAY.length - 1)], factor: DECAY[Math.min(n, DECAY.length - 1)] };
  s.combo.items.push(item); s.combo.grace = 0;
  emit(s, 'trick', { name });
  return item;
}
function commit(s) {
  if (!s.combo.items.length) return;
  const m = mult(s), total = Math.round(comboPoints(s) * m);
  s.score += total; s.stats.bestCombo = Math.max(s.stats.bestCombo, total); s.stats.bestMult = Math.max(s.stats.bestMult, m);
  emit(s, 'commit', { total, mult: m });
  s.combo = { items: [], grace: 0 };
}
function bail(s, reason) {
  const p = s.p, P = PARKS[s.park];
  p.state = 'bail'; p.bail = C.BAIL_TIME; p.flip = null; p.grab = null; p.rot = 0; p.bal = 0; p.balV = 0; p.rail = -1;
  p.y = height(P, p.x); p.v = clamp(p.v * 0.15, -1.5, 1.5); p.vx = p.vy = 0;
  s.combo = { items: [], grace: 0 }; s.stats.bails++;
  emit(s, 'bail', { reason });
}
function takeoff(s, vx, vy, vert) {
  const p = s.p;
  p.state = 'air'; p.vx = vx; p.vy = vy; p.air = 0; p.rot = 0; p.spinArmed = false; p.vertAir = vert; p.takeoffX = p.x; p.charge = 0; p.spine = null;
  s.combo.grace = 0;
}
function pop(s, theta) {
  const p = s.p, power = C.POP + 0.22 * s.mods.pop + C.POP_CHARGE * clamp(p.charge / C.CHARGE_TIME, 0, 1);
  if (Math.abs(theta) > C.VERT * 0.8) takeoff(s, -Math.sign(theta) * 0.9, Math.max(0, p.v * Math.sin(theta)) * 0.95 + power * 0.7, true);
  else takeoff(s, p.v * Math.cos(theta), p.v * Math.sin(theta) + power, false);
  emit(s, 'pop');
}
const tip = (s) => (rnd(s) < 0.5 ? -1 : 1) * (0.25 + rnd(s) * 0.15);   // erster Kipp-Stoß
function balance(s, inX, dt) {
  const p = s.p; p.hold += dt;
  if (s.tick % 18 === 0) p.balV += (rnd(s) - 0.5) * (0.9 + Math.min(1.2, p.hold * 0.35)) * (1 - 0.14 * s.mods.balance);
  p.balV += (p.bal * (1.8 + p.hold * 0.4) * (1 - 0.1 * s.mods.balance) + inX * 3.4) * dt;
  p.balV *= 1 - 1.4 * dt;
  p.bal += p.balV * dt;
  return Math.abs(p.bal) < 1;
}

export function step(s, input) {
  s.events = [];
  const P = PARKS[s.park], p = s.p, dt = DT, sport = sportOf(s.park);
  const ix = clamp(+input.x || 0, -1, 1), iy = clamp(+input.y || 0, -1, 1);
  const now = { jump: !!input.jump, flip: !!input.flip, grab: !!input.grab, grind: !!input.grind };
  const down = (k) => now[k] && !s.prev[k], up = (k) => !now[k] && s.prev[k];
  const jumpDown = down('jump'), jumpUp = up('jump'), flipDown = down('flip'), grindDown = down('grind');
  const xPressed = Math.abs(ix) > 0.4 && Math.abs(s.prev.x) <= 0.4;
  s.prev = { ...now, x: ix };
  if (s.over) return s;
  s.tick++;
  if (s.mode === 'run') s.time = Math.max(0, Math.round((s.time - dt) * 1e6) / 1e6);

  if (p.state === 'bail') {
    p.bail -= dt; p.x = clamp(p.x + p.v * dt, 0.05, P.length - 0.05); p.v -= C.G * Math.sin(Math.atan(slope(P, p.x))) * dt; p.v *= 1 - 2.5 * dt; p.y = height(P, p.x);
    if (p.bail <= 0) { p.state = 'ground'; p.bail = 0; emit(s, 'up'); }
  } else if (p.state === 'ground' || p.state === 'manual') {
    const theta = Math.atan(slope(P, p.x)), manual = p.state === 'manual';
    p.v -= C.G * Math.sin(theta) * dt;
    p.v -= Math.sign(p.v) * Math.min(Math.abs(p.v), (manual ? sport.roll * 1.6 : sport.roll) * dt);
    if (!manual && Math.abs(ix) > 0.15 && Math.abs(theta) < 0.5 && !(p.v * ix > 0 && Math.abs(p.v) >= C.PUSH_MAX + 0.4 * s.mods.push)) p.v += ix * (C.PUSH + 0.6 * s.mods.push) * (p.v * ix < 0 ? 1.6 : 1) * dt;
    // Pumpen: auf Schrägen „runter“ halten, während es bergab geht
    if (!manual && iy < -0.5 && Math.abs(theta) > 0.2 && p.v * Math.sin(theta) < 0) p.v += Math.sign(p.v) * C.PUMP * dt;
    p.v = clamp(p.v, -C.VMAX, C.VMAX);
    if (Math.abs(p.v) > 0.6) p.face = Math.sign(p.v);
    const from = p.x; let x = p.x + p.v * Math.cos(theta) * dt;
    s.coyote = C.COYOTE;
    // Absprungkante eines Kickers
    const crossed = (l, d) => (d > 0 ? from < l.x && x >= l.x : from > l.x && x <= l.x);
    const lip = P.lips.find((l) => (l.spine ? crossed(l, Math.sign(p.v)) && Math.abs(p.v) > 2 : crossed(l, l.dir) && p.v * l.dir > 4));
    // Oberkante der hohen Rampen
    const edge = x <= 0.02 ? -1 : x >= P.length - 0.02 ? 1 : 0;
    if (lip && lip.spine) {
      // Oben an der Spine: normal hinüber, mit gehaltener Gegenrichtung zurück in die eigene Seite
      const d = Math.sign(p.v), speed = Math.abs(p.v), back = ix * d < -0.4;
      p.x = lip.x + (back ? -d : d) * 0.04; p.y = height(P, p.x);
      if (manual) commitManualEnd(s);
      takeoff(s, (back ? -d * 0.9 : d * 2.1), speed * 0.92 + (now.jump ? 2.2 : 0), true); p.spine = { x: lip.x, dir: d }; emit(s, 'vert'); s.buffer = 0;
    } else if (lip) {
      p.x = lip.x; p.y = height(P, lip.x); const a = Math.atan(slope(P, lip.x - lip.dir * 0.05)), speed = Math.abs(p.v);
      if (manual) commitManualEnd(s);
      takeoff(s, lip.dir * speed * Math.cos(a), speed * Math.abs(Math.sin(a)) + (now.jump ? 2.2 : 0.6), false); emit(s, 'lip');
    } else if (edge && p.v * edge > 0) {
      p.x = edge < 0 ? 0.02 : P.length - 0.02; p.y = height(P, p.x);
      const speed = Math.abs(p.v);
      if (speed > 1.5) { if (manual) commitManualEnd(s); takeoff(s, -edge * 0.9, speed * 0.96 + (now.jump ? 2.6 : 0), true); emit(s, 'vert'); s.buffer = 0; }
      else p.v = -p.v * 0.5;
    } else { p.x = clamp(x, 0.02, P.length - 0.02); p.y = height(P, p.x); }

    if (p.state === 'ground' || p.state === 'manual') {
      if (jumpDown || s.buffer > 0) { p.charge = Math.max(p.charge, 0.0001); s.buffer = 0; }
      if (p.charge > 0) {
        p.charge += dt; s.combo.grace = 0;
        if (jumpUp || !now.jump) { if (manual) commitManualEnd(s); pop(s, Math.atan(slope(P, p.x))); }
      }
    }
    if (p.state === 'manual') {
      const item = s.combo.items[s.combo.items.length - 1];
      item.pts += MANUAL_RATE * item.factor * dt; s.stats.manualTime = Math.max(s.stats.manualTime, p.hold);
      if (grindDown) commitManualEnd(s);
      else if (Math.abs(slope(P, p.x)) > 0.32 || Math.abs(p.v) < 0.7) commitManualEnd(s);
      else if (!balance(s, ix, dt)) bail(s, 'Balance verloren');
    } else if (p.state === 'ground') {
      if (grindDown && Math.abs(slope(P, p.x)) < 0.12 && Math.abs(p.v) > 1.5) {
        p.state = 'manual'; p.bal = 0; p.balV = tip(s); p.hold = 0; addTrick(s, sport.manual);
      } else if (s.combo.items.length && p.charge === 0) {
        if (s.combo.grace <= 0) s.combo.grace = C.GRACE;
        else if ((s.combo.grace -= dt) <= 0) commit(s);
      }
    }
  } else if (p.state === 'grind') {
    const r = P.rails[p.rail], item = s.combo.items[s.combo.items.length - 1], tilt = r.y2 === undefined ? 0 : (r.y2 - r.y) / (r.x2 - r.x1);
    p.v = p.v * (1 - 0.22 * dt) - C.G * Math.sin(Math.atan(tilt)) * 0.6 * dt; p.x += p.v * dt; p.y = railY(r, p.x);
    item.pts += GRIND_RATE * item.factor * dt; s.stats.grindTime = Math.max(s.stats.grindTime, p.hold);
    if (r.id === P.goals.rail.id) s.stats.longRail = Math.max(s.stats.longRail, p.hold);
    if (jumpDown) { p.lastRail = p.rail; p.rail = -1; takeoff(s, p.v, C.POP + 0.9 + Math.max(0, p.v * tilt), false); emit(s, 'pop'); }
    else if (p.x < r.x1 || p.x > r.x2 || Math.abs(p.v) < 0.8) { p.lastRail = p.rail; p.rail = -1; takeoff(s, p.v, 1.2 + p.v * tilt, false); }
    else if (!balance(s, ix, dt)) bail(s, 'Von der Stange gerutscht');
  } else if (p.state === 'air') {
    p.air += dt;
    if (jumpDown) s.buffer = C.BUFFER; else s.buffer = Math.max(0, s.buffer - dt);
    // Drehen erst, wenn die Richtung in der Luft neu gedrückt wurde (sonst dreht man beim Anschieben aus Versehen)
    if (xPressed) p.spinArmed = true;
    if (Math.abs(ix) <= 0.4) p.spinArmed = false;
    if (p.spinArmed) p.rot += ix * sport.spin * (1 + 0.07 * s.mods.spin) * dt;
    else if (p.rot !== 0) { const off = p.rot - Math.round(p.rot / 180) * 180; if (Math.abs(off) < C.SPIN_TOL) p.rot -= Math.sign(off) * Math.min(Math.abs(off), 200 * dt); }
    if (flipDown && !p.flip && !p.grab) p.flip = { name: pick(sport.flips, iy), t: 0, done: false };
    if (p.flip && !p.flip.done) { p.flip.t += dt; if (p.flip.t >= sport.flipTime) { p.flip.done = true; addTrick(s, p.flip.name); s.stats.flips++; } }
    else if (p.flip && p.flip.done && flipDown) p.flip = { name: pick(sport.flips, iy), t: 0, done: false };
    if (now.grab && (!p.flip || p.flip.done)) {
      if (!p.grab) p.grab = { name: iy > 0.5 ? 'Melon Grab' : iy < -0.5 ? 'Tail Grab' : 'Indy Grab', t: 0, item: null };
      p.grab.t += dt;
      if (p.grab.item === null && p.grab.t >= C.GRAB_MIN) { addTrick(s, p.grab.name); p.grab.item = s.combo.items.length - 1; s.stats.grabs++; }
      else if (p.grab.item !== null) { const item = s.combo.items[p.grab.item]; item.pts += GRAB_RATE * item.factor * dt; }
    } else if (p.grab) p.grab = null;

    const prevY = p.y;
    p.vy -= C.G * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.x < 0.03) { p.x = 0.03; p.vx = Math.abs(p.vx) * 0.3; }
    if (p.x > P.length - 0.03) { p.x = P.length - 0.03; p.vx = -Math.abs(p.vx) * 0.3; }
    // Auf eine Stange aufsetzen
    // Während ein Flip läuft, greift die Stange noch nicht (kein Sturz, nur etwas Geduld)
    if (now.grind && p.vy <= 2.5 && !(p.flip && !p.flip.done)) {
      const i = P.rails.findIndex((r, k) => p.x >= r.x1 - 0.1 && p.x <= r.x2 + 0.1 && p.y <= railY(r, p.x) + C.RAIL_SNAP_UP && Math.max(prevY, p.y) >= railY(r, p.x) - C.RAIL_SNAP_DOWN && !(k === p.lastRail && p.air < 0.25));
      if (i >= 0 && Math.abs(p.vx) > 0.8) {
        if (!landSpin(s)) { /* Sturz durch Drehung */ }
        else {
          const r = P.rails[i]; p.state = 'grind'; p.rail = i; p.x = clamp(p.x, r.x1, r.x2); p.y = railY(r, p.x); p.v = Math.sign(p.vx) * Math.max(3.2, Math.abs(p.vx));
          p.flip = null; p.grab = null; p.rot = 0; p.bal = 0; p.balV = tip(s); p.hold = 0; p.face = Math.sign(p.v);
          addTrick(s, pick(sport.grinds, iy)); emit(s, 'grind', { rail: r.id });
        }
      }
    }
    if (p.state === 'air') {
      const ground = height(P, p.x), sl = slope(P, p.x);
      if (p.y <= ground && p.vy - sl * p.vx <= 0 && p.air > 0.05) {
        p.y = ground; const theta = Math.atan(sl);
        if (p.flip && !p.flip.done) bail(s, 'Flip nicht fertig');
        else if (p.grab) bail(s, 'Grab zu spät losgelassen');
        else if (landSpin(s)) {
          const along = p.vx * Math.cos(theta) + p.vy * Math.sin(theta);
          p.v = clamp(along * 0.97, -C.VMAX, C.VMAX); p.state = 'ground'; p.flip = null; p.rot = 0; p.lastRail = -1;
          if (p.vertAir && p.air > 0.5) s.stats.vert++;
          for (const G of P.gaps) if (p.takeoffX >= G.from[0] && p.takeoffX <= G.from[1] && p.x >= G.to) { if (G.name === P.goals.gap) s.stats.gap = true; addTrick(s, G.name); }
          if (p.spine && (p.x - p.spine.x) * p.spine.dir > 0.3) { s.stats.transfer++; addTrick(s, 'Spine-Transfer'); }
          p.spine = null;
          if (Math.abs(p.v) > 0.6) p.face = Math.sign(p.v);
          emit(s, 'landed', { x: p.x });
        }
      }
    }
  }
  // Buchstaben
  P.letters.forEach((l, i) => { if (!s.letters[i] && Math.abs(l.x - p.x) < 0.75 && Math.abs(l.y - (p.y + 0.8)) < 0.95) { s.letters[i] = true; emit(s, 'letter', { i, c: l.c }); } });
  const goals = goalsFor(s.park);
  for (const g of goals) if (s.mode === 'run' && !s.goals[g.id] && g.test(s)) { s.goals[g.id] = true; emit(s, 'goal', { id: g.id, text: g.text }); }
  if (s.mode === 'training' && s.lesson < LESSONS.length) {
    const types = new Set(s.events.map((e) => e.type));
    if (LESSONS[s.lesson].done(s, types)) { s.lesson++; emit(s, 'lesson', { n: s.lesson }); }
  }
  // Zeit abgelaufen: eine offene Kombo darf noch zu Ende gefahren werden
  if (s.mode === 'run' && s.time <= 0 && !s.combo.items.length && (p.state === 'ground' || p.state === 'bail')) {
    for (const g of goals) if (!s.goals[g.id] && g.test(s)) s.goals[g.id] = true;
    s.over = true; emit(s, 'over');
  }
  return s;
}
function commitManualEnd(s) { s.p.state = 'ground'; s.p.hold = 0; s.p.bal = 0; s.p.balV = 0; s.combo.grace = C.GRACE; }
// Drehung bei der Landung werten; schief aufgekommen heißt Sturz
function landSpin(s) {
  const p = s.p, halves = Math.round(Math.abs(p.rot) / 180), off = Math.abs(Math.abs(p.rot) - halves * 180);
  if (off > C.SPIN_TOL) { bail(s, 'Drehung nicht fertig'); return false; }
  if (halves > 0) { addTrick(s, 'Spin ' + Math.min(720, halves * 180)); s.stats.spins++; if (halves >= 2) s.stats.spin360 = true; }
  p.rot = 0;
  return true;
}
