// Messungen mit gespielten Eingaben "wie ein Mensch": ungenauer Stick, Reaktionszeit, einfache Gewohnheiten.
//   node tools/measure-human.mjs [abwehr|pass|angriff|alles] [anzahl]
// Die Skripte benutzen nur die Eingaben, die auch ein Spieler hat. So sind Vorher und Nachher vergleichbar.
import { sim, ACT, dirOf, teamOf, isKeeper, lane } from '../src/sim.js';
import { PITCH } from '../src/config.js';

const STEP = 1 / 60;
const hyp = Math.hypot;
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const gauss = (r) => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
const input = (o) => sim.cleanInput(o);
const turned = (x, z, a) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
const median = (a) => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y); return Math.round(b[Math.floor(b.length / 2)] * 100) / 100; };

// Eine echte Spielsituation: Computer gegen Computer, bis die Bedingung erfüllt ist
export function situation(seed, level, cond) {
  const s = sim.create(seed, { levels: [level, level] }), r = rng(seed * 31 + 7);
  const wait = 600 + Math.floor(r() * 7000);
  for (let k = 0; k < 20000; k++) {
    sim.step(s, [sim.cpu(s, 0), sim.cpu(s, 1)], STEP);
    if (s.ph === 'over') return null;
    if (k > wait && s.ph === 'play' && s.half === 1 && s.clock < 165 && cond(s)) { s.bot = [false, false]; return s; }
  }
  return null;
}
const fieldOwner = (s, team) => s.ball.own >= 0 && teamOf(s.ball.own) === team && !isKeeper(s.ball.own) && !s.ball.hands;

/* ---------- Abwehr ---------- */
// style: 'druck' = Taste halten und in Reichweite antippen; 'stick' = selbst hinlaufen und antippen; 'zweiter' = wie druck, mit zweitem Mann
export function defender(style, seed) {
  const r = rng(seed), seen = [];
  let tapAt = 0, release = 0, swAt = 1, err = 0, errAt = 0;
  return (s, t) => {
    const i = s.ctl[0], p = s.pl[i], b = s.ball;
    seen.push([b.x, b.z]); if (seen.length > 13) seen.shift();             // 0,2 s Reaktionszeit
    const [bx, bz] = seen[0], gap = hyp(b.x - p.x, b.z - p.z);
    if (t >= errAt) { err = gauss(r) * 0.35; errAt = t + 0.4; }
    const o = { x: 0, z: 0, pass: false, sprint: gap > 3.5, switch: false, second: false };
    if (style === 'stick') { const d = hyp(bx - p.x, bz - p.z) || 1; [o.x, o.z] = turned((bx - p.x) / d, (bz - p.z) / d, err); } else o.pass = true;
    if (style === 'zweiter') o.second = true;
    // kurz loslassen und neu drücken = antippen
    if (gap < 2.0 && t >= tapAt) { release = t + 0.07; tapAt = t + 0.55 + r() * 0.4; }
    if (style === 'stick') o.pass = t < release; else if (t < release - 0.035) o.pass = false;
    if (gap > 9 && t >= swAt) { o.switch = true; swAt = t + 1.5; }
    return input(o);
  };
}
export function defenceInMatch(n, level, style) {
  let won = 0, tackled = 0, done = 0; const times = [];
  for (let k = 0; done < n && k < n * 3; k++) {
    const s = situation(5000 + k * 131, level, (v) => fieldOwner(v, 1) && v.ball.x * dirOf(v, 1) > -20 && v.ball.x * dirOf(v, 1) < 30);
    if (!s) continue; done++;
    const me = defender(style, 900 + k), tkl = s.stats.tkl[0];
    for (let f = 0; f < 600; f++) {
      sim.step(s, [me(s, f / 60), sim.cpu(s, 1)], STEP);
      if (s.ph !== 'play') break;
      if (s.ball.own >= 0 && teamOf(s.ball.own) === 0) { won++; times.push((f + 1) / 60); if (s.stats.tkl[0] > tkl) tackled++; break; }
    }
  }
  return { n: done, gewonnenProzent: pct(won, done), davonImZweikampfProzent: pct(tackled, done), zeitMedianSek: median(times) };
}
// Eins gegen eins ohne Mitspieler. carrier: 'gerade' läuft zum Tor, 'geschickt' weicht aus und sprintet an
export function duelCarrier(kind, seed) {
  const r = rng(seed); let side = r() < 0.5 ? -1 : 1, cutAt = 0;
  return (s, t) => {
    const i = s.ball.own >= 11 ? s.ball.own : s.ctl[1], p = s.pl[i], d = s.pl[s.ctl[0]], dir = dirOf(s, 1);
    let x = dir, z = -p.z / 30, sprint = false;
    if (kind === 'geschickt') {
      const dx = d.x - p.x, dz = d.z - p.z, gap = hyp(dx, dz) || 1;
      if (t >= cutAt && gap < 3.2) { side = (dz * dir > 0 ? -1 : 1) * (r() < 0.85 ? 1 : -1); cutAt = t + 0.55 + r() * 0.35; }
      if (gap < 5) { x = -dx / gap + dir * 0.7 - (dz / gap) * side * 0.9; z = -dz / gap + (dx / gap) * side * 0.9; sprint = gap < 3.5; }
      if (Math.abs(p.z) > PITCH.halfW - 7) z -= Math.sign(p.z) * 1.5;
      if (Math.abs(p.x) > PITCH.halfL - 12) x -= Math.sign(p.x) * 1.5;
    }
    const l = hyp(x, z) || 1; return input({ x: x / l, z: z / l, sprint });
  };
}
export function duels(n, carrier, style, seconds = 6) {
  let won = 0; const times = [];
  for (let k = 0; k < n; k++) {
    const r = rng(77 + k * 13), s = sim.create(300 + k, { level: 'normal' }); s.ph = 'play'; s.rs = null; s.bot = [false, false];
    const dir = dirOf(s, 1);
    const park = () => { for (let j = 0; j < 22; j++) if (j !== 15 && j !== 7) { const p = s.pl[j]; p.x = (j % 11 - 5) * 9; p.z = (j < 11 ? -1 : 1) * 33; p.vx = p.vz = 0; p.tx = p.x; p.tz = p.z; p.act = ACT.run; } };
    park();
    const c = s.pl[15]; c.x = -dir * (4 + r() * 8); c.z = (r() - 0.5) * 24; c.vx = c.vz = 0; c.f = dir > 0 ? 0 : Math.PI; c.act = ACT.run; c.cd = 0;
    const d = s.pl[7]; d.x = c.x + dir * (5 + r() * 4); d.z = c.z + (r() - 0.5) * 8; d.vx = d.vz = 0; d.act = ACT.run; d.cd = 0; d.f = Math.atan2(c.z - d.z, c.x - d.x);
    Object.assign(s.ball, { own: 15, last: 15, hands: false, x: c.x + dir * 0.6, z: c.z, y: 0.11, vx: 0, vz: 0, vy: 0 }); s.ctl = [7, 15]; s.poss = 1; s.imm = s.t + 0.3; s.think = [99, 99];
    const att = duelCarrier(carrier, 40 + k), def = defender(style === 'zweiter' ? 'druck' : style, 900 + k);
    for (let f = 0; f < seconds * 60; f++) {
      s.think = [99, 99]; s.ctl[0] = 7; park();
      sim.step(s, [def(s, f / 60), att(s, f / 60)], STEP);
      if (s.ph !== 'play') break;
      if (s.ball.own === 7) { won++; times.push((f + 1) / 60); break; }
    }
  }
  return { n, gewonnenProzent: pct(won, n), zeitMedianSek: median(times) };
}

/* ---------- Pässe ---------- */
export function passes(n, sigmaDeg = 30, help = 2) {
  let done = 0, arrived = 0, intended = 0, marked = 0, chosenRight = 0;
  const through = { n: 0, arrived: 0 };
  for (let k = 0; done < n && k < n * 3; k++) {
    const s = situation(9000 + k * 97, 'normal', (v) => fieldOwner(v, 0) && v.pl[v.ball.own].act === ACT.run && v.t - v.imm + 0.65 > 0.25);
    if (!s) continue;
    const r = rng(1234 + k), i = s.ball.own, p = s.pl[i], d = dirOf(s, 0);
    // Wunschziel: ein vernünftiger Mitspieler mit halbwegs freier Linie
    const options = [];
    for (let j = 1; j < 11; j++) if (j !== i) { const q = s.pl[j], l = hyp(q.x - p.x, q.z - p.z); if (l > 6 && l < 32 && lane(s, 0, p.x, p.z, q.x + q.vx * 0.5, q.z + q.vz * 0.5) > 0.6) options.push(j); }
    if (!options.length) continue; done++;
    const want = options[Math.floor(r() * options.length)], q = s.pl[want], l = hyp(q.x - p.x, q.z - p.z);
    const kind = (q.x - p.x) * d > 6 && r() < 0.2 ? 'through' : 'pass';
    const [x, z] = turned((q.x - p.x) / l, (q.z - p.z) / l, gauss(r) * sigmaDeg * Math.PI / 180);
    const hold = Math.max(0.05, Math.min(0.7, (l - 9) / 40 + gauss(r) * 0.1));
    s.ctl[0] = i; s.man[0] = -9; s.prev[0] = { pass: false, through: false, shoot: false, switch: false, second: false }; s.chg[0] = { k: '', t: 0 };
    const before = s.stats.pas[0];
    let f = 0, sent = false, result = null, chosen = -1;
    for (; f < 360 && result === null; f++) {
      const t = f / 60, o = t < hold ? { x, z, [kind]: true, help } : t < hold + 0.25 ? { x, z, help } : { help };
      sim.step(s, [input(o), sim.cpu(s, 1)], STEP);
      if (!sent) { if (s.stats.pas[0] > before) { sent = true; chosen = s.pass ? s.pass.to : -1; } else if (s.ball.own !== i || s.ph !== 'play') result = -1; else if (t > 1.5) result = -1; continue; }
      if (s.ball.own >= 0) result = s.ball.own === i ? -1 : s.ball.own; else if (s.ph !== 'play') result = -1;
    }
    const ok = result !== null && result >= 0 && result < 11;
    if (ok) arrived++; if (result === want) intended++; if (chosen === want) chosenRight++; if (ok && result === chosen) marked++;
    if (kind === 'through') { through.n++; if (ok) through.arrived++; }
  }
  return { n: done, streuungGrad: sigmaDeg, hilfe: help, angekommenProzent: pct(arrived, done), beimGewolltenProzent: pct(intended, done), gewolltGewaehltProzent: pct(chosenRight, done), beimGewaehltenProzent: pct(marked, done), steilAngekommenProzent: pct(through.arrived, through.n), steilAnzahl: through.n };
}

/* ---------- Angriff ---------- */
// "Aufs Tor zulaufen und schießen": sprintet, sucht alle 0,1 s die freieste Richtung zum Tor und zielt auf die Ecke fern vom Torwart.
// alone: nur Schütze und Torwart (die anderen stehen weit weg); sonst Anstoßaufstellung gegen die ganze Mannschaft.
// range = Entfernung zum Tor, aus der geschossen wird
export function attacks(n, level, range = [10, 18], alone = false) {
  let goals = 0, shots = 0;
  for (let k = 0; k < n; k++) {
    const r = rng(4000 + k * 17), s = sim.create(700 + k, { levels: ['normal', level] }); s.ph = 'play'; s.rs = null; s.bot = [false, false];
    const d = dirOf(s, 0), p = s.pl[9];
    if (alone) {
      for (let j = 0; j < 22; j++) if (j !== 11) { s.pl[j].x = -d * 30; s.pl[j].z = (j % 2 ? 1 : -1) * (20 + (j % 5)); }
      s.pl[11].x = d * 50; s.pl[11].z = 0; p.x = d * (PITCH.halfL - range[1] - 8 - r() * 4); p.z = (r() - 0.5) * 24;
    } else { p.x = -d; p.z = (r() - 0.5) * 16; }
    p.f = d > 0 ? 0 : Math.PI;
    Object.assign(s.ball, { own: 9, last: 9, hands: false, x: p.x + d * 0.55, z: p.z, y: 0.11 }); s.ctl[0] = 9; s.poss = 0; s.imm = s.t + 0.65;
    const sc = s.sc[0], sh = s.stats.sh[0], at = range[0] + r() * (range[1] - range[0]), power = 0.45 + r() * 0.4;
    let hold = -1, dir = [d, 0], pick = 0;
    for (let f = 0; f < 900; f++) {
      if (alone) { s.think = [99, 99]; for (let j = 1; j < 22; j++) if (j !== 9 && j !== 11) { const q = s.pl[j]; q.x = -d * 30; q.z = (j % 2 ? 1 : -1) * (20 + (j % 5)); q.tx = q.x; q.tz = q.z; q.vx = q.vz = 0; } }
      const t = f / 60, i = s.ctl[0], q = s.pl[i], gx = d * PITCH.halfL, dist = hyp(gx - q.x, q.z);
      let o = {};
      if (s.ball.own === i) {
        if (t >= pick) {
          pick = t + 0.1; const base = Math.atan2(-q.z * (dist < 30 ? 0.8 : 0.15), gx - q.x); let best = -1e9;
          for (const off of [0, -0.5, 0.5, -1, 1, -1.6, 1.6]) {
            const a = base + off; let room = 99;
            if (!alone) for (const m of [2.5, 5]) { const x = q.x + Math.cos(a) * m, z = q.z + Math.sin(a) * m; for (let j = 11; j < 22; j++) { const e = s.pl[j]; room = Math.min(room, hyp(e.x + e.vx * 0.25 - x, e.z + e.vz * 0.25 - z)); } }
            let v = Math.min(5, room) + Math.cos(off) * 2.6; if (Math.abs(q.z + Math.sin(a) * 5) > PITCH.halfW - 2) v -= 8;
            if (v > best) { best = v; dir = [Math.cos(a), Math.sin(a)]; }
          }
        }
        o = { x: dir[0], z: dir[1], sprint: true };
        if (hold < 0 && dist < at && (gx - q.x) * d > 3 && Math.abs(q.z) < 18) hold = t;
        if (hold >= 0) { const cz = s.pl[11].z > q.z * 0.08 ? -1 : 1; o = { x: d * 0.6, z: cz * 0.8, shoot: t - hold < power * 0.8 }; }
      }
      sim.step(s, [input(o), sim.cpu(s, 1)], STEP);
      if (s.sc[0] > sc) { goals++; break; }
      if (s.ph !== 'play' || (s.ball.own >= 0 && teamOf(s.ball.own) === 1)) break;
    }
    if (s.stats.sh[0] > sh) shots++;
  }
  return { n, stufe: level, allein: alone, entfernung: range.join('-'), tore: goals, torProzent: pct(goals, n), schuesse: shots, jeSchussProzent: pct(goals, shots) };
}
// Die fünf Angriffsfälle, die auch der Test prüft
export const ATTACKS = { 'Durchbruch 10-14': [[10, 14], false], 'Durchbruch 14-18': [[14, 18], false], 'allein 8-17': [[8, 17], true], 'allein 18-22': [[18, 22], true], 'Fernschuss allein 25-32': [[25, 32], true] };

if (process.argv[1] && process.argv[1].endsWith('measure-human.mjs')) {
  const what = process.argv[2] || 'alles', n = Number(process.argv[3]) || 200;
  const show = (name, v) => console.log(name.padEnd(34) + JSON.stringify(v));
  if (what === 'abwehr' || what === 'alles') {
    for (const style of ['druck', 'stick', 'zweiter']) show('im Spiel, ' + style, defenceInMatch(n, 'normal', style));
    for (const style of ['druck', 'stick']) for (const c of ['gerade', 'geschickt']) show('1 gegen 1 ' + c + ', ' + style, duels(n, c, style));
  }
  if (what === 'pass' || what === 'alles') for (const help of [2, 1, 0]) show('Pass Hilfe ' + help, passes(n * 2, 30, help));
  if (what === 'angriff' || what === 'alles') for (const [name, a] of Object.entries(ATTACKS)) for (const lv of ['easy', 'normal', 'hard']) show(name + ' ' + lv, attacks(n, lv, ...a));
}
