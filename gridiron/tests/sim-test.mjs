// Tests der Spiellogik ohne Browser:  node tests/sim-test.mjs
import fs from 'node:fs';
import { sim, passerOf, targetsOf, scripted, lateralTarget, kickAim, kickPow, kickJudge, kickDist, fgOk, cpuKicks, CALL_KICK, decide, controlled, openness, canPass, rushLeft, switchDefender, PHASES } from '../src/sim.js';
import { STEP } from '../src/kit/realtime.js';
import { FIELD, MATCH, POINTS, TIME, ACT, ACTION, PASS, PLAYS, FORMATIONS, TARGETS, SPEED, MOVE, KICK } from '../src/config.js';

let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 500) : '')); } };
const I = (o = {}) => sim.cleanInput(o);
const hyp = Math.hypot;
function run(s, sec, a = {}, b = {}) { for (let i = 0; i < Math.round(sec / STEP); i++) sim.step(s, [I(typeof a === 'function' ? a(s) : a), I(typeof b === 'function' ? b(s) : b)], STEP); return s; }
// Angriff / Abwehr als Eingaben der richtigen Seite
function drive(s, sec, off = {}, def = {}) { for (let i = 0; i < Math.round(sec / STEP); i++) { const o = I(typeof off === 'function' ? off(s) : off), d = I(typeof def === 'function' ? def(s) : def); sim.step(s, s.off === 0 ? [o, d] : [d, o], STEP); } return s; }
function until(s, pred, off = {}, def = {}, max = 20) { for (let i = 0; i < max / STEP; i++) { if (pred(s)) return true; drive(s, STEP, off, def); } return pred(s); }
function seeded(first) { for (let seed = 1; ; seed++) { const s = sim.create(seed); if (s.off === first) return s; } }
// Spielzug bis zum Snap bringen
function live(seed = 1, play = 0, form = 0) {
  const s = sim.create(seed);
  drive(s, STEP, { p: play, n: s.play }, { p: form, n: s.play });
  until(s, (x) => x.pt >= TIME.setMin + 0.02);
  drive(s, STEP, { a: true });
  return s;
}
// Verteidiger weit wegstellen, damit einzelne Regeln allein geprüft werden
const park = (s, keep = []) => { for (let i = 4; i < 8; i++) if (!keep.includes(i)) Object.assign(s.pl[i], { x: -7.5 + (i - 4) * 0.8, z: -1.5, vx: 0, vz: 0, act: ACT.down, at: 0, dur: 999 }); };
const events = (s, type) => s.events.filter((e) => e.type === type);

console.log('Aufbau und Gleichstand');
{
  const src = fs.readFileSync(new URL('../src/sim.js', import.meta.url), 'utf8');
  ok('Keine Zufallsfunktion des Browsers, kein Zugriff auf Seite oder Uhr', !/Math\.random|document\.|window\.|Date\.now|performance\./.test(src));
  const a = sim.create(7), b = sim.create(7);
  for (let i = 0; i < 3000; i++) for (const s of [a, b]) sim.step(s, [I(sim.cpu(s, 0, 'normal')), I(sim.cpu(s, 1, 'hard'))], STEP);
  ok('Gleicher Startwert und gleiche Eingaben: identischer Zustand', JSON.stringify(a) === JSON.stringify(b));
  const c = sim.create(8); ok('Anderer Startwert: andere Partie', JSON.stringify(sim.create(7)) !== JSON.stringify(c));
  ok('Zustand ist reines JSON', JSON.stringify(JSON.parse(JSON.stringify(a))) === JSON.stringify(a));
  ok('Beide Seiten können beginnen', new Set(Array.from({ length: 20 }, (_, i) => sim.create(i).off)).size === 2);
}

console.log('Eingaben prüfen');
{
  const g = sim.cleanInput({ x: 99, z: -99, a: 'ja', b: 1, r: 7, p: 2.5, n: -1 });
  ok('Unsinn wird begrenzt', hyp(g.x, g.z) <= 1.0001 && g.a === false && g.b === false && g.r === -1 && g.p === -1 && g.n === 0, g);
  const h = sim.cleanInput(null), k = sim.cleanInput({ x: NaN, z: Infinity });
  ok('Leere und kaputte Eingabe ist gültig', h.x === 0 && h.r === -1 && k.x === 0 && k.z === 0);
}

console.log('Verdeckte Wahl');
for (const off of [0, 1]) {
  const s = seeded(off);
  const mine = off === 0 ? { p: 2, n: s.play } : { p: 1, n: s.play };            // Wahl des Gastgebers (Spieler 0)
  run(s, 0.1, mine, {});
  const packed = sim.pack(s), view = sim.unpack(JSON.parse(JSON.stringify(packed))), key = off === 0 ? 'o' : 'd';
  ok((off === 0 ? 'Gastgeber greift an' : 'Gastgeber verteidigt') + ': Gast erfährt nur „festgelegt“, nicht was', s.call[key] === mine.p && view.call[key] === 9, [s.call, view.call]);
  const before = s.call[key]; run(s, 0.3, { p: 0, n: s.play }, {});
  ok('Festgelegt bleibt festgelegt', s.call[key] === before);
  run(s, 0.1, {}, { p: 2, n: s.play });
  ok('Sobald beide gewählt haben, geht es weiter und beides ist sichtbar', s.ph === 'set' && sim.unpack(sim.pack(s)).call[key] === before);
}
{
  const s = sim.create(3); drive(s, 0.2, { p: 1, n: s.play + 5 }, { p: 1, n: 0 });
  ok('Wahl für einen anderen Spielzug zählt nicht', s.call.o === -1 && s.call.d === -1 && s.ph === 'pick');
  until(s, (x) => x.ph !== 'pick');
  ok('Ohne Wahl wird nach Ablauf gelost', s.ph === 'set' && s.call.o >= 0 && s.call.d >= 0 && s.t >= TIME.pick - 0.05, [s.t, s.call]);
}

console.log('Snap und Aufstellung');
{
  const s = sim.create(5); drive(s, STEP, { p: 0, n: s.play }, { p: 1, n: s.play });
  drive(s, 0.2, {}); drive(s, 0.05, { a: true }); ok('Snap erst nach kurzer Aufstellzeit', s.ph === 'set');
  drive(s, TIME.setMin); drive(s, 0.05, { a: true }); ok('Snap per Knopf', s.ph === 'live');
  const t = sim.create(5); drive(t, STEP, { p: 0, n: t.play }, { p: 1, n: t.play }); until(t, (x) => x.ph === 'live'); ok('Automatischer Snap, wenn niemand drückt', t.ph === 'live' && t.t <= TIME.setMax + 0.2);
  const u = sim.create(5); drive(u, STEP, { p: 0, n: u.play }, { p: 0, n: u.play }); const dc = u.dc;
  drive(u, 0.05, {}, { b: true }); ok('Abwehr wechselt vor dem Snap die Figur', u.dc !== dc, [dc, u.dc]);
  const x0 = u.pl[u.dc].x; drive(u, 0.8, {}, { x: 1, z: -1 }); ok('Abwehr stellt sich selbst, aber nicht über die Linie', u.pl[u.dc].x > x0 + 0.5 && u.pl[u.dc].z >= u.los + 0.99, [x0, u.pl[u.dc].x, u.pl[u.dc].z, u.los]);
}

console.log('Motorik');
{
  const s = live(11, 0, 0); park(s); const q = s.pl[0];
  drive(s, 0.1, { x: 1 }); const v1 = hyp(q.vx, q.vz); drive(s, 0.7, { x: 1 }); const v2 = hyp(q.vx, q.vz);
  ok('Kein Blitzstart: erst beschleunigen', v1 > 0.3 && v1 < SPEED.qb * 0.45 && v2 > SPEED.qb * 0.8, [v1, v2]);
  drive(s, 0.08, { x: -1 }); ok('Richtungswechsel braucht Zeit', q.vx > -1, q.vx); drive(s, 0.8, { x: -1 }); ok('... klappt dann', q.vx < -4, q.vx);
  drive(s, 1, {}); ok('Bremsen bis zum Stand', hyp(q.vx, q.vz) < 0.1);
  const t = live(11, 3, 0); park(t); until(t, (x) => x.ball.own === 3); const r = t.pl[3];
  drive(t, 1.0, { z: 1 }); const z0 = r.z, x0 = r.x; let steps = 0; while (r.vx < r.vz && steps++ < 120) drive(t, STEP, { x: 1 });
  ok('Wenderadius: bei Tempo führt die Kurve ein Stück weiter', r.z - z0 > 0.5 && r.x - x0 > 0.2 && steps * STEP > 0.12, [r.z - z0, r.x - x0, steps]);
  const u = live(11, 3, 0); park(u); until(u, (x) => x.ball.own === 3); drive(u, 0.9, { z: 1 }); const base = hyp(u.pl[3].vx, u.pl[3].vz); drive(u, 0.7, { z: 1, d: true });
  ok('Sprint ist schneller und kostet Ausdauer', hyp(u.pl[3].vx, u.pl[3].vz) > base * 1.1 && u.pl[3].st < 0.75, [base, hyp(u.pl[3].vx, u.pl[3].vz), u.pl[3].st]);
}

console.log('Pass');
function throwWith(holdSec, k = 0, play = 0, seed = 21) {
  const s = live(seed, play, 0); park(s); drive(s, 0.6);
  const key = ['a', 'b', 'c'][k]; drive(s, holdSec, { [key]: true }); until(s, (x) => x.ball.m === 'air', {}, {}, 1); return s;
}
{
  const flat = throwWith(0.05), high = throwWith(0.4);
  ok('Kurz drücken: flacher Pass', flat.ball.m === 'air' && !flat.ball.high && events(flat, 'throw')[0].high === 0);
  ok('Halten: hoher Pass mit mehr Bogen und längerer Flugzeit', high.ball.high && high.ball.apex > flat.ball.apex * 2.5 && high.ball.T > flat.ball.T * 1.2, [flat.ball.apex, high.ball.apex, flat.ball.T, high.ball.T]);
  const auto = live(22, 0, 0); park(auto); drive(auto, 0.6); drive(auto, PASS.maxHold + 0.4, { b: true }); ok('Zu lange gehalten: wirft von selbst (hoch)', events(auto, 'throw').length === 1 && events(auto, 'throw')[0].high === 1);
  for (let k = 0; k < 3; k++) { const s = throwWith(0.05, k); ok('Passknopf ' + (k + 1) + ' geht zum richtigen Empfänger', s.ball.tgt === TARGETS[k], s.ball.tgt); }
  const tap = live(23, 0, 0); park(tap); drive(tap, 0.6); drive(tap, 0.05, { r: 2 }); until(tap, (x) => x.ball.m === 'air', {}, {}, 1); ok('Antippen des Empfängers wirft ebenfalls', tap.ball.tgt === TARGETS[2]);
  const buf = live(24, 0, 0); park(buf); drive(buf, PASS.ready - 0.08); drive(buf, 0.04, { a: true }); until(buf, (x) => x.ball.m === 'air', {}, {}, 0.6); ok('Eingabepuffer: knapp zu früh gedrückt zählt trotzdem', buf.ball.m === 'air');
  let caughtN = 0; const types = {};
  for (let i = 0; i < 90; i++) { const s = throwWith(i % 2 ? 0.05 : 0.35, i % 3, i % 3, 300 + i); until(s, (x) => x.ball.m !== 'air', {}, {}, 4); if (s.ball.m === 'held' && s.ball.own > 0) caughtN++; else types[s.res && s.res.type] = 1; }
  ok('Freier Empfänger fängt fast immer (Wurf mit Vorhalten)', caughtN >= 75, [caughtN, types]);
  const c = throwWith(0.05, 0, 0, 21); until(c, (x) => x.ball.m !== 'air', {}, {}, 4);
  ok('Nach dem Fang steuert der Angriff den Fänger', c.ball.m === 'held' && controlled(c, c.off) === c.ball.own && c.scr);
  const x = c.pl[c.ball.own].x; drive(c, 0.5, { x: x > 0 ? -1 : 1, z: 0.3 }); ok('... und lenkt ihn', Math.abs(c.pl[c.ball.own].x - x) > 0.4);
  const sc = live(25, 0, 0); park(sc); drive(sc, 1.6, { z: 1 }); ok('Quarterback über der Linie: kein Pass mehr', sc.pl[0].z > sc.los && sc.scr && !canPass(sc));
  drive(sc, 0.1, { a: true }); ok('... Knopf A ist dann der Haken', sc.ball.m === 'held' && events(sc, 'juke').length === 1);
  const rp = live(26, 3, 0); park(rp); ok('Laufspielzug: kein Pass', !canPass(rp)); drive(rp, 0.6); ok('Laufspielzug: Läufer bekommt den Ball', rp.ball.own === 3 && events(rp, 'handoff').length === 1 && controlled(rp, rp.off) === 3);
  const op = live(27, 0, 0); park(op); drive(op, 1); ok('Freiheitsanzeige: ohne Gegner frei', openness(op, 0) > 2.4);
  Object.assign(op.pl[5], { x: op.pl[1].x + 0.3, z: op.pl[1].z + 0.3, vx: op.pl[1].vx, vz: op.pl[1].vz, act: 0 }); ok('Freiheitsanzeige: mit Bewacher zu', openness(op, 0) < 1.4, openness(op, 0));
}

console.log('Abfangen und Abwehren');
function contest(pressAt, seed) {
  // Verteidiger steht am Zielpunkt; er drückt BALL!, wenn der Ball noch pressAt Sekunden braucht (null = nie)
  const s = throwWith(0.35, 0, 0, seed); const b = s.ball, d = s.pl[7];
  Object.assign(d, { x: b.tx + 0.35, z: b.tz + 0.35, vx: 0, vz: 0, act: ACT.run, at: 0, dur: 0, cd: 0 }); s.dc = 7;
  let pressed = false;
  for (let i = 0; i < 300 && s.ph === 'live' && s.ball.m === 'air'; i++) {
    const left = s.ball.T - s.ball.t, press = pressAt !== null && !pressed && left <= pressAt; if (press) pressed = true;
    d.x = b.tx + 0.35; d.z = b.tz + 0.35; d.vx = d.vz = 0;
    drive(s, STEP, {}, { c: press, x: 0.0, z: 0.0 });
  }
  return s.ball.m === 'held' && s.ball.own === 7 ? 'int' : s.res && s.res.type === 'swat' ? 'swat' : s.ball.m === 'held' ? 'catch' : 'inc';
}
{
  const tally = (at) => { const t = { int: 0, swat: 0, catch: 0, inc: 0 }; for (let i = 0; i < 120; i++) t[contest(at, 500 + i)]++; return t; };
  const good = tally(0.2), early = tally(1.0), none = tally(null);
  ok('Richtig getimter Sprung: meist abgefangen oder abgewehrt', good.int + good.swat > 85 && good.int > 25, good);
  ok('Zu früh gesprungen: deutlich schlechter', early.int + early.swat < (good.int + good.swat) * 0.65, early);
  ok('Nur danebenstehen reicht selten', none.int + none.swat < (good.int + good.swat) * 0.65 && none.catch > 45, none);
  const k = live(31, 0, 0); park(k); drive(k, 0.6); drive(k, 0.05, { a: true }); until(k, (x) => x.ball.m === 'air');
  Object.assign(k.pl[6], { x: (k.ball.fx + k.ball.tx) / 2, z: (k.ball.fz + k.ball.tz) / 2, act: 0 });
  let blocked = 0; for (let i = 0; i < 80; i++) { const c = JSON.parse(JSON.stringify(k)); c.rng = 1000 + i * 77; const p = c.pl[6]; for (let n = 0; n < 200 && c.ball.m === 'air' && c.ph === 'live'; n++) { if (c.ball.t / c.ball.T < 0.84) { p.x = c.ball.x; p.z = c.ball.z; } drive(c, STEP); } if (c.res && (c.res.type === 'swat' || c.res.type === 'int')) blocked++; }
  ok('Verteidiger in der Wurfbahn kommt an flache Bälle', blocked > 12, blocked);
}

console.log('Ballflug und Kontakt');
{
  const body = (seed, who) => { const s = throwWith(0.05, 0, 0, seed), b = s.ball; const p = s.pl[who]; let through = false;
    for (let n = 0; n < 200 && s.ball.m === 'air' && s.ph === 'live'; n++) { const u = (s.ball.t + STEP) / s.ball.T; if (u > 0.4 && u < 0.7) { const x = b.fx + (b.tx - b.fx) * u, z = b.fz + (b.tz - b.fz) * u; Object.assign(p, { x, z, vx: 0, vz: 0, act: ACT.run }); } drive(s, STEP); if (s.ball.m === 'air' && s.ball.t / s.ball.T > 0.45 && s.ball.t / s.ball.T < 0.65 && s.ball.y < PASS.bodyTop - 0.1 && hyp(p.x - s.ball.x, p.z - s.ball.z) < PASS.body - 0.15) through = true; }
    return { s, through }; };
  let def = 0, own = 0, thr = 0; for (let i = 0; i < 40; i++) { const a = body(700 + i, 6); if (a.s.res && (a.s.res.type === 'swat' || a.s.res.type === 'int')) def++; if (a.through) thr++; const b = body(700 + i, 2); if (events(b.s, 'tip').length) own++; if (b.through) thr++; }
  ok('Kein Ball geht durch einen Körper: Verteidiger lenken ab oder fangen', def === 40 && thr === 0, [def, thr]);
  ok('Mitspieler mitten in der Bahn fälschen ab', own === 40, own);
  let tight = 0; for (let i = 0; i < 60; i++) { const s = throwWith(0.35, 0, 0, 800 + i), b = s.ball; for (let n = 0; n < 300 && s.ball.m === 'air' && s.ph === 'live'; n++) { Object.assign(s.pl[7], { x: b.tx + 1.15, z: b.tz, vx: 0, vz: 0, act: ACT.run }); drive(s, STEP); } if (events(s, 'catch').some((e) => e.p === 1)) tight++; }
  ok('Umkämpfter Fang wird als solcher gemeldet', tight > 20, tight);
}

console.log('Tackle, Haken, Stoßarm');
// Läufer läuft nach vorn, Verteidiger kommt frontal; liefert den Zustand kurz vor dem Kontakt
function duel(gap, seed = 41) {
  const s = live(seed, 3, 0); park(s, [7]); until(s, (x) => x.ball.own === 3); drive(s, 0.3, { z: 1 });
  const r = s.pl[3]; Object.assign(r, { x: 0, z: s.los, vx: 0, vz: 4 }); Object.assign(s.pl[7], { x: 0, z: r.z + gap, vx: 0, vz: 0, act: 0, cd: 0, f: Math.PI }); s.dc = 7; s.touched[1 - s.off] = true; s.idle[1 - s.off] = 0; return s;
}
const hold = { x: 0.001, z: -0.13 };
{
  let s = duel(2.6); drive(s, 0.02, { z: 1 }, { a: true, z: -1 }); until(s, (x) => x.ph !== 'live', { z: 1 }, hold, 1);
  ok('Hechten im richtigen Abstand tackelt', s.res && s.res.type === 'tackle' && events(s, 'tackle').length === 1 && s.pl[3].act === ACT.down, s.res);
  const gain = s.res.gain; ok('Schwung: Ballpunkt liegt dort, wo der Träger fällt', Math.abs(s.res.spot - s.pl[3].z) < 2 && Number.isFinite(gain), [s.res.spot, s.pl[3].z]);
  s = duel(9); drive(s, 0.02, {}, { a: true, z: -1 }); drive(s, ACTION.dive.dur + 0.1, {}, hold); ok('Zu früh gehechtet: Verteidiger liegt am Boden', s.ph === 'live' && s.pl[7].act === ACT.down, [s.ph, s.pl[7].act]);
  const x = s.pl[7].x, z = s.pl[7].z; drive(s, 0.2, {}, { x: 1 }); ok('... und kann kurz nichts tun', hyp(s.pl[7].x - x, s.pl[7].z - z) < 0.4);
  let escaped = 0, caughtStill = 0;
  for (let i = 0; i < 20; i++) {
    const j = duel(2.7, 60 + i); drive(j, 0.02, { z: 1 }, { a: true, z: -1 }); let done = false;
    for (let n = 0; n < 60 && j.ph === 'live'; n++) { const d = Math.abs(j.pl[7].z - j.pl[3].z); const press = !done && d < 1.9; if (press) done = true; drive(j, STEP, { z: 1, x: 1, a: press }, hold); }
    if (j.ph === 'live') escaped++;
    const k = duel(2.7, 60 + i); drive(k, 0.02, { z: 1 }, { a: true, z: -1 }); drive(k, 0.6, { z: 1 }, hold); if (k.ph !== 'live') caughtStill++;
  }
  ok('Haken im richtigen Moment weicht dem Hechtsprung aus', escaped >= 17 && caughtStill >= 17, [escaped, caughtStill]);
  let shed = 0; for (let i = 0; i < 40; i++) { const j = duel(2.0, 80 + i); drive(j, 0.02, { z: 1 }); for (let n = 0; n < 40 && j.ph === 'live'; n++) drive(j, STEP, { z: 1, b: j.pl[7].z - j.pl[3].z < 1.7 }, { x: 0.001, z: -0.6 }); if (j.pl[7].act === ACT.stumble && j.ph === 'live') shed++; }
  ok('Stoßarm schiebt den Verteidiger von vorn meist weg', shed >= 28, shed);
  const g = duel(1.4); until(g, (x) => x.ph !== 'live', {}, { x: 0.001, z: -0.8 }, 2); ok('Festhalten: Körperkontakt bringt den Träger nach kurzer Zeit zu Boden', g.res && g.res.type === 'tackle' && events(g, 'grab').length >= 1);
  const w = duel(8); const dc = w.dc; Object.assign(w.pl[5], { x: w.pl[3].x + 1, z: w.pl[3].z + 3, act: 0 }); drive(w, 0.05, {}, { b: true }); ok('Wechsel nimmt den Verteidiger am Ball', w.dc === 5, [dc, w.dc]);
}

console.log('Rusher und Mitläufer');
for (let f = 0; f < 3; f++) {
  const s = live(51, 0, f), rushers = FORMATIONS[f].job.map((j, i) => (j === 'rush' ? 4 + i : -1)).filter((i) => i >= 0);
  drive(s, FORMATIONS[f].rushWait - 0.15);
  ok(FORMATIONS[f].name + ': Rusher zählt erst und bleibt hinter der Linie', rushers.every((i) => s.pl[i].z > s.los + 0.6) && rushLeft(s) > 0, rushers.map((i) => s.pl[i].z - s.los));
  until(s, (x) => x.ph !== 'live', {}, {}, 6); ok(FORMATIONS[f].name + ': wer stehen bleibt, wird gesackt', s.res.type === 'sack' && s.res.gain < 0, s.res);
}
{
  const s = live(52, 0, 1); const z = s.pl[7].z; drive(s, 1.2); ok('Ohne Stickeingabe läuft die gesteuerte Abwehrfigur selbst mit', hyp(s.pl[7].vx, s.pl[7].vz) > 0.5 || Math.abs(s.pl[7].z - z) > 1);
  const t = live(52, 0, 1); drive(t, 0.8, {}, { x: 1 }); ok('Mit Stick folgt sie der Eingabe', t.pl[t.dc].vx > 4, t.pl[t.dc].vx);
  switchDefender(t); ok('switchDefender wählt eine Abwehrfigur', t.dc >= 4 && t.dc <= 7);
}

console.log('Versuche, Punkte, Ende');
function endPlay(s, z, x = 0) {                    // Träger an eine Stelle setzen und tackeln lassen
  park(s); until(s, (v) => v.ball.own === 3); Object.assign(s.pl[3], { x, z, vx: 0, vz: 0 }); Object.assign(s.pl[7], { x, z: z + 0.4, act: 0, vx: 0, vz: 0, at: 0, blk: 0 }); until(s, (v) => v.ph !== 'live', {}, {}, 2); return s;
}
function nextPlay(s) { until(s, (v) => v.ph === 'pick', {}, {}, 8); drive(s, STEP, { p: 3, n: s.play }, { p: 0, n: s.play }); until(s, (v) => v.ph === 'live', { a: false }, {}, 8); return s; }
{
  const s = live(61, 3, 0), off = s.off; endPlay(s, s.los + 4);
  ok('Tackle: zweiter Versuch ab neuem Punkt', s.down === 2 && s.res.gain > 3.2 && s.res.gain < 4.8 && Math.abs(s.los - s.res.spot) < 0.01, [s.down, s.res]);
  nextPlay(s); endPlay(s, s.line + 0.8); ok('Gelbe Linie erreicht: neue vier Versuche', s.down === 1 && s.res.first && Math.abs(s.line - Math.min(FIELD.goal, s.los + MATCH.gain)) < 0.02 && events(s, 'first').length >= 1);
  for (let i = 0; i < 4; i++) { nextPlay(s); endPlay(s, s.los + 0.3); }
  ok('Vier Versuche ohne Erfolg: Ballwechsel', s.res.over && s.drv[off] === 1 && events(s, 'downs').length >= 1, s.res);
  until(s, (v) => v.ph === 'pick', {}, {}, 8); ok('Jetzt greift die andere Seite an, vom Startpunkt', s.off === 1 - off && s.down === 1 && s.los === MATCH.start);
  const t = live(62, 3, 0), o = t.off; park(t); until(t, (v) => v.ball.own === 3); Object.assign(t.pl[3], { z: FIELD.goal - 0.5, vz: 3 }); until(t, (v) => v.ph !== 'live', { z: 1 }, {}, 2);
  ok('Touchdown zählt 6 Punkte, die Serie läuft bis zum Zusatzversuch weiter', t.res.type === 'td' && t.sc[o] === 6 && t.sc[1 - o] === 0 && !t.res.over && t.drv[o] === 0, [t.sc, t.res]);
  const u = live(63, 3, 0); park(u); until(u, (v) => v.ball.own === 3); until(u, (v) => v.ph !== 'live', { x: 1 }, {}, 4); ok('Seitenaus beendet den Spielzug', u.res.type === 'oob' && u.sc.join() === '0,0', u.res);
  const v = throwWith(0.05, 0, 0, 64); Object.assign(v.pl[v.ball.tgt], { x: -v.ball.tx, z: v.ball.tz - 9, act: ACT.down, at: 0, dur: 99 }); const los = v.los; until(v, (x) => x.ph !== 'live', {}, {}, 4);
  ok('Unvollständiger Pass: gleicher Punkt, nächster Versuch', v.res.type === 'incomplete' && v.los === los && v.down === 2, v.res);
  const w = throwWith(0.35, 0, 0, 65); intercept: for (let n = 0; n < 40; n++) { const c = JSON.parse(JSON.stringify(w)); c.rng = n * 991 + 3; const d = c.pl[5]; Object.assign(d, { x: c.ball.tx, z: c.ball.tz, act: 0, cd: 0, at: 0 }); let j = false; for (let i = 0; i < 300 && c.ph === 'live'; i++) { d.x = c.ball.tx; d.z = c.ball.tz; if (d.act === 0 && !j && c.ball.T - c.ball.t < 0.2) { d.act = ACT.jump; d.at = 0; d.dur = ACTION.jump.dur; j = true; } c.pl[c.ball.m === 'air' ? c.ball.tgt : 0].x = c.ball.tx + 1.2; drive(c, STEP); } if (c.res && c.res.type === 'int') { ok('Abgefangen: Serie vorbei, andere Seite kommt dran', c.res.over && c.drv[c.off] === 1 && events(c, 'int').length === 1); break intercept; } if (n === 39) ok('Abgefangen: Serie vorbei', false); }
  const m = live(66, 3, 0); m.t = MATCH.timeCap + 1; m.yd = [m.off === 0 ? 30 : 0, m.off === 1 ? 30 : 0]; const leader = m.off; endPlay(m, m.los + 2); until(m, (x) => x.ph === 'over', {}, {}, 8);
  ok('Zeitnotbremse beendet die Partie, bei Gleichstand zählt der Raumgewinn', m.win === leader && m.yardWin, [m.win, leader, m.yd]);
}
{
  const d = (sc, drv, ot = 0, yd = [0, 0], t = 10) => { const s = sim.create(1); Object.assign(s, { sc, drv, ot, yd, t, events: [] }); const r = decide(s); return [r, s.ot]; };
  ok('Offen, solange aufgeholt werden kann', d([7, 0], [1, 1])[0] === null && d([0, 0], [2, 1])[0] === null && d([8, 0], [2, 1])[0] === null);
  ok('Genau 8 Rückstand mit einer eigenen Serie ist noch offen, ebenso 10 mit Safety-Chance', d([8, 0], [2, 1])[0] === null && d([0, 8], [1, 2])[0] === null && d([10, 0], [1, 1])[0] === null);
  ok('Vorzeitiges Ende, wenn nicht mehr aufholbar', d([9, 0], [2, 1])[0] === 0 && d([0, 9], [1, 2])[0] === 1 && d([11, 0], [1, 1])[0] === 0 && d([0, 11], [1, 1])[0] === 1);
  ok('Nach allen Serien gewinnt, wer führt', d([10, 7], [2, 2])[0] === 0 && d([2, 3], [2, 2])[0] === 1);
  ok('Gleichstand: Verlängerung', d([7, 7], [2, 2]).join() === ',1');
  ok('Verlängerung entschieden', d([13, 7], [3, 3], 1)[0] === 0);
  ok('Letzte Verlängerung ohne Sieger: Raumgewinn, sonst unentschieden', d([7, 7], [5, 5], MATCH.otRounds, [40, 55])[0] === 1 && d([7, 7], [5, 5], MATCH.otRounds, [7, 7])[0] === -1);
}

console.log('Wertung: Zusatzversuch und Safety');
// Bis zum Touchdown laufen und weiter zum Zusatzversuch
function touchdown(seed) { const s = live(seed, 3, 0); park(s); until(s, (v) => v.ball.own === 3); Object.assign(s.pl[3], { z: FIELD.goal - 0.5, vz: 3 }); until(s, (v) => v.ph !== 'live', { z: 1 }, {}, 2); return s; }
{
  const s = touchdown(62), o = s.off; until(s, (v) => v.ph === 'pick', {}, {}, 8);
  ok('Nach dem Touchdown: Zusatzversuch derselben Seite von kurz vor der Endzone', s.pat === 1 && s.off === o && s.los === MATCH.tryLine && s.line === FIELD.goal && events(s, 'try').length === 1, [s.pat, s.off, s.los]);
  drive(s, STEP, { p: 3, n: s.play }, { p: 0, n: s.play }); until(s, (v) => v.ph === 'live', {}, {}, 8); const plays = s.plays;
  park(s); until(s, (v) => v.ball.own === 3); until(s, (v) => v.ph !== 'live', { z: 1 }, {}, 4);
  ok('Zwei-Punkte-Versuch gelungen: +2, Serie beendet', s.res.type === 'two' && s.sc[o] === 8 && s.res.over && s.drv[o] === 1 && s.plays === plays, [s.res, s.sc, s.drv]);
  until(s, (v) => v.ph === 'pick', {}, {}, 8); ok('Danach greift die andere Seite normal an', s.pat === 0 && s.off === 1 - o && s.los === MATCH.start && s.down === 1);
  for (const [name, end] of [['gestoppt', (v) => endPlay(v, v.los + 1)], ['im Aus', (v) => { park(v); until(v, (x) => x.ball.own === 3); until(v, (x) => x.ph !== 'live', { x: 1 }, {}, 4); }]]) {
    const u = touchdown(63), a = u.off; until(u, (v) => v.ph === 'pick', {}, {}, 8); const yd = u.yd[a];
    drive(u, STEP, { p: 3, n: u.play }, { p: 0, n: u.play }); until(u, (v) => v.ph === 'live', {}, {}, 8); end(u);
    ok('Zusatzversuch ' + name + ': keine Punkte, kein zweiter Versuch, kein Raumgewinn', u.res.type === 'notry' && u.sc[a] === 6 && u.res.over && u.drv[a] === 1 && u.yd[a] === yd, [u.res, u.sc]);
  }
  // Safety: Ballträger in der eigenen Endzone gestoppt
  const f = live(71, 3, 0), a = f.off; f.los = 2; endPlay(f, -1.5);
  ok('Safety: 2 Punkte für die Abwehr, Serie beendet', f.res.type === 'safety' && f.sc[1 - a] === 2 && f.sc[a] === 0 && f.res.over && f.drv[a] === 1 && events(f, 'safety').length === 1, [f.res, f.sc]);
  until(f, (v) => v.ph === 'pick', {}, {}, 8); ok('Nach dem Safety bekommt die Seite mit den Punkten den Ball, weiter vorn', f.off === 1 - a && f.los === MATCH.safetyStart && f.down === 1, [f.off, f.los]);
  const g = live(72, 3, 0), b = g.off; g.los = 2; park(g); until(g, (v) => v.ball.own === 3); Object.assign(g.pl[3], { x: 7.4, z: -2, vx: 3, vz: 0 }); until(g, (v) => v.ph !== 'live', { x: 1 }, {}, 3);
  ok('Seitenaus in der eigenen Endzone ist auch ein Safety', g.res.type === 'safety' && g.sc[1 - b] === 2, g.res);
  const h = live(73, 3, 0), c = h.off; h.los = 2; endPlay(h, 0.6);
  ok('Knapp vor der eigenen Endzone: kein Safety, Ball mindestens auf der 1', h.res.type !== 'safety' && h.sc[1 - c] === 0 && h.los >= MATCH.minSpot, [h.res, h.los]);
  const k = live(74, 0, 0); k.los = 3; for (const q of k.pl) q.z -= k.pl[0].z + 3.6 - 3; park(k); k.pl[0].z = -2; Object.assign(k.pl[4], { x: k.pl[0].x, z: -1.5, act: 0, at: 0, cd: 0 }); until(k, (v) => v.ph !== 'live', {}, { x: 0.001, z: -0.1 }, 6);
  ok('Sack in der eigenen Endzone ist ein Safety', k.res && k.res.type === 'safety', k.res);
}

console.log('Kicken');
// Kick wählen: nach dem Touchdown oder aus Reichweite
function toKick(s) { until(s, (v) => v.ph === 'pick', {}, {}, 8); drive(s, STEP, { p: CALL_KICK, n: s.play }, { p: 0, n: s.play }); return s; }
function fieldKick(seed, los = 28) { const s = sim.create(seed); s.los = los; return toKick(s); }
// Zu den gewünschten Zeigerständen drücken (Zeit in der Stufe)
function shoot(s, tAim, tPow) { for (const [st, t] of [[0, tAim], [1, tPow]]) { until(s, (v) => v.kick.t >= t - STEP * 1.5, {}, {}, 6); drive(s, STEP, { a: true, kt: t, ks: st }); drive(s, STEP); } until(s, (v) => v.ph !== 'kick', {}, {}, 6); return s; }
const T0 = KICK.aimPeriod / 2, POW = (p) => (p / 2) * KICK.powPeriod;
{
  const s = fieldKick(101), o = s.off; ok('Feldtor in Reichweite: Kick-Phase mit Distanz und Wind', s.ph === 'kick' && s.kick.d === kickDist(28) && Math.abs(s.kick.wind) <= KICK.wind, s.kick);
  s.kick.wind = 0; shoot(s, T0, POW(0.82));
  ok('Gerade und kräftig genug: Feldtor, 3 Punkte, Serie beendet', s.res.type === 'fg' && s.sc[o] === 3 && s.res.over && s.drv[o] === 1 && events(s, 'good').length === 1, [s.res, s.kick]);
  until(s, (v) => v.ph === 'pick', {}, {}, 8); ok('Danach greift die andere Seite an', s.off === 1 - o && s.kick === null);
  for (const [name, a, p, code] of [['zu kurz', T0, 0.3, 2], ['links', KICK.aimPeriod * 0.75, 0.82, 3], ['rechts', KICK.aimPeriod * 0.25 + KICK.aimPeriod, 0.82, 4]]) {
    const k = fieldKick(101), q = k.off; k.kick.wind = 0; shoot(k, a, POW(p)); ok('Fehlschuss ' + name + ': keine Punkte, Ballwechsel', k.res.type === 'fgmiss' && k.kick.res === code && k.sc[q] === 0 && k.res.over && events(k, 'wide').length === 1, [k.res, k.kick]);
  }
  ok('Weit außer Reichweite: Tritt nicht wählbar', (() => { const k = sim.create(102); drive(k, STEP, { p: CALL_KICK, n: k.play }, { p: 0, n: k.play }); return !fgOk(k) && k.call.o === -1 && k.ph === 'pick'; })());
  ok('Wind versetzt den Ball seitlich', kickJudge({ pow: 0.85, d: 29, dev: 0.07, wind: 0, z0: 0 }) === 1 && kickJudge({ pow: 0.85, d: 29, dev: 0.07, wind: 2, z0: 0 }) === 4);
  ok('Weiter ist schwerer: dieselbe Richtung und Kraft', kickJudge({ pow: 0.6, d: 16, dev: 0.12, wind: 0, z0: 0 }) === 1 && kickJudge({ pow: 0.6, d: 30, dev: 0.12, wind: 0, z0: 0 }) !== 1);
  const idle = fieldKick(103); until(idle, (v) => v.ph !== 'kick', {}, {}, 15); ok('Ohne Druck wird von selbst getreten', idle.ph === 'dead' && /^fg/.test(idle.res.type));
  // Netz: gesehener Zeigerstand zählt nur, wenn er frisch ist
  const lag = fieldKick(104); until(lag, (v) => v.kick.t >= 1.0, {}, {}, 3); const now = lag.kick.t; drive(lag, STEP, { a: true, kt: now - 0.2, ks: 0 });
  const old = fieldKick(104); until(old, (v) => v.kick.t >= 1.5, {}, {}, 3); drive(old, STEP, { a: true, kt: 0.4, ks: 0 });
  ok('Mitspieler-Verzögerung: frischer Stand gilt, veralteter nicht', Math.abs(lag.kick.aim - kickAim(now - 0.2)) < 0.011 && Math.abs(old.kick.aim - kickAim(0.4)) > 0.2, [lag.kick.aim, old.kick.aim]);
  const t = touchdown(105), q = t.off; toKick(t); ok('Extrapunkt: Kick von der festen Linie', t.ph === 'kick' && t.pat === 1 && t.los === KICK.xpLos); t.kick.wind = 0; shoot(t, T0, POW(0.65));
  ok('Extrapunkt gelungen: 7 Punkte, Serie beendet', t.res.type === 'xp' && t.sc[q] === 7 && t.drv[q] === 1, [t.res, t.sc]);
  const u = touchdown(105); until(u, (v) => v.ph === 'pick', {}, {}, 8); until(u, (v) => v.ph !== 'pick', {}, {}, 10); ok('Ohne Wahl nach dem Touchdown: Extrapunkt', u.ph === 'kick');
  // Computer
  const rate = (level, los) => { let g = 0; for (let i = 0; i < 150; i++) { const k = fieldKick(2000 + i, los); for (let n = 0; n < 1200 && k.ph === 'kick'; n++) { const c = sim.cpu(k, k.off, level); drive(k, STEP, c); } if (k.kick.res === 1) g++; } return g / 150; };
  const r = { easyXp: rate('easy', KICK.xpLos), normalXp: rate('normal', KICK.xpLos), hardXp: rate('hard', KICK.xpLos), easy: rate('easy', 22), normal: rate('normal', 22), hard: rate('hard', 22) };
  console.log('    Trefferquoten Computer (Extrapunkt und langes Feldtor): ' + Object.entries(r).map(([k, v]) => k + ' ' + Math.round(v * 100) + '%').join(', '));
  ok('Computer trifft je nach Stufe, nie immer daneben', r.normalXp > 0.75 && r.hardXp >= r.normalXp - 0.03 && r.normalXp >= r.easyXp && r.hard > r.easy && r.normal > 0.35, r);
  const c = sim.create(1); Object.assign(c, { pat: 0, los: 28, down: 4, line: 36, sc: [0, 0], drv: [0, 0], t: 10 });
  ok('Computer: vierter Versuch in Reichweite tritt', cpuKicks(c, 'normal') === true);
  c.down = 1; ok('... im ersten Versuch nicht', cpuKicks(c, 'normal') === false);
  c.down = 4; c.los = 12; ok('... außer Reichweite nicht', cpuKicks(c, 'normal') === false);
  Object.assign(c, { los: 28, sc: c.off === 0 ? [0, 7] : [7, 0], drv: [1, 1] }); ok('... bei 7 Rückstand in der letzten Serie nicht', cpuKicks(c, 'normal') === false);
  let two = 0, one = 0; for (let i = 0; i < 100; i++) { const d = sim.create(i); d.pat = 1; d.sc = d.off === 0 ? [6, 8] : [8, 6]; if (!cpuKicks(d, 'hard')) two++; d.sc = [6, 6]; if (cpuKicks(d, 'hard')) one++; }
  ok('Computer geht bei 2 Rückstand meist auf zwei Punkte, bei Gleichstand meist auf den Extrapunkt', two > 70 && one > 80, [two, one]);
  const n = sim.unpack(JSON.parse(JSON.stringify(sim.pack(fieldKick(106))))); ok('Kick-Zustand übersteht das Netz', !!n && n.ph === 'kick' && n.kick.d > 0 && n.ball.m === 'kick');
  const good = sim.pack(fieldKick(106));
  const bad = [(d) => { d.kk = null; }, (d) => { d.kk = [1]; }, (d) => { d.kk[0] = 7; }, (d) => { d.kk[1] = 'x'; }, (d) => { d.kk[2] = 9; }, (d) => { d.kk[5] = 0; }, (d) => { d.call = [0, 0]; }, (d) => { d.kk = {}; }].filter((f) => { const d = JSON.parse(JSON.stringify(good)); f(d); return sim.unpack(d) !== null; });
  ok('Unsinnige Kick-Daten werden abgelehnt', bad.length === 0, bad.map(String));
}

console.log('Trickspielzüge');
{
  // Flohtrick: Übergabe, Rückwurf, dann Vorwärtspass des Quarterbacks
  const s = live(301, 4, 0); park(s); drive(s, 0.6); ok('Flohtrick: erst Übergabe, noch kein Pass', s.ball.own === 3 && !canPass(s) && controlled(s, s.off) === 0 && events(s, 'handoff').length === 1);
  until(s, (v) => v.ball.m === 'air', {}, {}, 2); ok('... Rückwurf geht nach hinten', s.ball.lat && s.ball.tgt === 0 && s.ball.tz < s.ball.fz && !s.passed, [s.ball.fz, s.ball.tz]);
  until(s, (v) => v.ball.m === 'held', {}, {}, 2); ok('... Quarterback hat den Ball und darf werfen', s.ball.own === 0 && canPass(s) && !s.scr);
  drive(s, 0.3); drive(s, 0.05, { a: true }); until(s, (v) => v.ball.m === 'air', {}, {}, 1); ok('... tiefer Vorwärtspass', !s.ball.lat && s.passed);
  until(s, (v) => v.ball.m !== 'air', {}, {}, 5); ok('Nach dem Vorwärtspass kein zweiter, auch nicht für den Quarterback', s.passed && !canPass(Object.assign(JSON.parse(JSON.stringify(s)), { ph: 'live', scr: false, ball: Object.assign({}, s.ball, { m: 'held', own: 0 }) })));
  // Doppelwurf
  const d = live(302, 5, 0); park(d); until(d, (v) => v.ball.m === 'air', {}, {}, 2); ok('Doppelwurf: Rückwurf auf den linken Empfänger', d.ball.lat && d.ball.tgt === 1 && d.ball.tz < d.ball.fz, [d.ball.fz, d.ball.tz]);
  until(d, (v) => v.ball.m === 'held', {}, {}, 2); ok('... jetzt wirft er', d.ball.own === 1 && passerOf(d) === 1 && canPass(d) && controlled(d, d.off) === 1);
  drive(d, 0.8); const q = { z: d.pl[0].z }; drive(d, 0.05, { c: true }); until(d, (v) => v.ball.m === 'air', {}, {}, 1); ok('... auch der Quarterback ist anspielbar', d.ball.tgt === targetsOf(5)[2] && d.ball.tgt === 0, [d.ball.tgt, q.z]);
  const e = live(303, 5, 0); park(e); until(e, (v) => v.ball.m === 'held' && v.ball.own === 1 && v.sg === 1, {}, {}, 3); Object.assign(e.pl[1], { z: e.los + 0.6 }); drive(e, 0.05); ok('Werfer über der Linie: kein Vorwärtspass', e.scr && !canPass(e));
  drive(e, 0.3, { a: true }); ok('... Knopf wirft dann nicht', e.ball.m === 'held' && events(e, 'throw').length === 0);
  // Haken-Leiter
  const h = live(304, 6, 0); park(h); drive(h, 1.3); drive(h, 0.05, { a: true }); until(h, (v) => v.ball.m === 'held' && v.ball.own > 0, {}, {}, 3); const c = h.ball.own;
  until(h, (v) => lateralTarget(v, v.ball.own) >= 0, { z: 1 }, {}, 3); const to = lateralTarget(h, c);
  ok('Haken-Leiter: nach dem Fang läuft einer schräg dahinter', to >= 0 && h.pl[to].z < h.pl[c].z, [c, to]);
  drive(h, STEP, { c: true }); ok('... Ablegen geht nur nach hinten', h.ball.m === 'air' && h.ball.lat && h.ball.tgt === to && h.ball.tz < h.ball.fz, [h.ball.m, h.ball.fz, h.ball.tz]);
  until(h, (v) => v.ball.m !== 'air', {}, {}, 2); ok('... gefangen: weiterlaufen, aber nicht mehr nach vorn werfen', h.ball.m === 'held' && h.ball.own === to && h.scr && !canPass(h));
  const n = live(305, 1, 0); park(n); drive(n, 1.2, {}); drive(n, 0.05, { a: true }); until(n, (v) => v.ball.m === 'held' && v.ball.own > 0, {}, {}, 3); drive(n, 0.6, { z: 1 }); drive(n, 0.05, { c: true }); ok('Andere Spielzüge haben kein Abspiel', n.ball.m === 'held');
  // Verpatzter Rückwurf
  const f = live(306, 4, 0); park(f); until(f, (v) => v.ball.m === 'air', {}, {}, 2); Object.assign(f.pl[0], { act: ACT.down, at: 0, dur: 99 }); const los = f.los, spot = f.ball.tz; until(f, (v) => v.ph !== 'live', {}, {}, 3);
  ok('Verpatzter Rückwurf: Ball dort tot, wo er herunterkommt, nächster Versuch', f.res.type === 'lost' && f.down === 2 && f.los < los && Math.abs(f.res.spot - Math.max(1, spot)) < 0.6, [f.res, spot, los]);
  const g = live(307, 4, 0); park(g); g.los = 1; for (const p of g.pl.slice(0, 4)) p.z -= 11; until(g, (v) => v.ball.m === 'air', {}, {}, 2); g.pl[0].act = ACT.down; g.pl[0].dur = 99; until(g, (v) => v.ph !== 'live', {}, {}, 3); ok('Verlorener Rückwurf in der eigenen Endzone: Safety', g.res.type === 'safety', g.res);
  // Computer
  const used = {}, done_ = {}; let laterals = 0, illegal = 0;
  for (let i = 0; i < 120; i++) {
    const m = sim.create(3000 + i); let last = 0, passes = 0, play = -1;
    for (let k = 0; k < 60 * 400 && m.win === null; k++) {
      sim.step(m, [I(sim.cpu(m, 0, 'normal')), I(sim.cpu(m, 1, 'normal'))], STEP);
      for (const ev of m.events) { if (ev.id <= last) continue; last = ev.id; if (ev.type === 'snap') { passes = 0; play = m.call.o; used[play] = (used[play] || 0) + 1; } if (ev.type === 'throw' && m.ball.m === 'air' && !m.ball.lat) { passes++; if (passes > 1 || m.ball.fz > m.los + 0.2) illegal++; } if (ev.type === 'lateral') { laterals++; if (m.ball.m === 'air' && !(m.ball.tz < m.ball.fz)) illegal++; } if (ev.type === 'catch' && play >= 4 && ev.k >= 0) done_[play] = (done_[play] || 0) + 1; }
    }
  }
  console.log('    120 Partien: Spielzüge ' + JSON.stringify(used) + ', Fänge bei Tricks ' + JSON.stringify(done_) + ', Rückwürfe ' + laterals);
  ok('Computer nutzt alle drei neuen Spielzüge mit Erfolg', [4, 5, 6].every((k) => used[k] > 20 && done_[k] > used[k] * 0.4), [used, done_]);
  ok('In 120 Partien kein regelwidriger Pass oder Rückwurf', illegal === 0 && laterals > 100, [illegal, laterals]);
}

console.log('500 Computerpartien');
{
  let ended = 0, max = 0, sum = 0, tsum = 0, ties = 0, ot = 0; const types = {}, values = {};
  for (let i = 0; i < 500; i++) {
    const m = sim.create(10000 + i), lv = ['easy', 'normal', 'hard']; let last = 0;
    for (let k = 0; k < 60 * 420 && m.win === null; k++) { sim.step(m, [I(sim.cpu(m, 0, lv[i % 3])), I(sim.cpu(m, 1, lv[(i >> 2) % 3]))], STEP); if (k % 6 === 0) for (const ev of m.events) if (ev.id > last) { last = ev.id; if (['td', 'two', 'notry', 'good', 'wide', 'safety'].includes(ev.type)) types[ev.type] = (types[ev.type] || 0) + 1; if (ev.type === 'good') values[ev.k] = (values[ev.k] || 0) + 1; } }
    if (m.win !== null) ended++; if (m.win === -1) ties++; if (m.ot) ot++; max = Math.max(max, ...m.sc); sum += m.sc[0] + m.sc[1]; tsum += m.t;
  }
  console.log('    beendet ' + ended + '/500, Punkte je Partie ' + (sum / 500).toFixed(1) + ', höchster Einzelstand ' + max + ', Dauer ' + (tsum / 500).toFixed(0) + ' s, Verlängerung ' + ot + ', unentschieden ' + ties + ', ' + JSON.stringify(types) + ' Tritte ' + JSON.stringify(values));
  ok('500 Computerpartien enden alle', ended === 500, ended);
  ok('Ergebnisse sind plausibel (im Mittel 5 bis 35 Punkte, nie über 60)', sum / 500 > 5 && sum / 500 < 35 && max <= 60, [sum / 500, max]);
  ok('Alle Wertungsarten kommen vor: Touchdown, Extrapunkt, zwei Punkte, Feldtor', types.td > 100 && values[1] > 50 && values[3] > 10 && types.two > 5, [types, values]);
}

console.log('Netz');
{
  const s = sim.create(91); let max = 0, bad = 0, n = 0, rt = true;
  while (s.win === null && n++ < 40000) {
    sim.step(s, [I(sim.cpu(s, 0, 'normal')), I(sim.cpu(s, 1, 'normal'))], STEP);
    if (n % 3 === 0) { const text = JSON.stringify(sim.pack(s)); max = Math.max(max, text.length); const u = sim.unpack(JSON.parse(text)); if (!u) bad++; else if (JSON.stringify(sim.pack(u)) !== text) rt = false; }
  }
  ok('Zustand bleibt unter 4 kB', max < 4000, max);
  ok('Jeder gesendete Zustand wird angenommen', bad === 0, bad);
  ok('Auspacken und neu packen verändert nichts', rt);
  const good = JSON.parse(JSON.stringify(sim.pack(live(92))));
  const breakers = [null, 7, 'x', {}, [], (d) => { d.v = 1; }, (d) => { d.tr = 2; }, (d) => { d.sg = 9; }, (d) => { d.ps = 2; }, (d) => { d.rt = "x"; }, (d) => { d.b.pop(); }, (d) => { d.ph = 9; }, (d) => { d.o = 2; }, (d) => { d.p.pop(); }, (d) => { d.p[0][0] = 'a'; }, (d) => { d.p[0][5] = 77; }, (d) => { d.p[1] = null; }, (d) => { d.b[7] = 0; }, (d) => { d.b[4] = 99; }, (d) => { d.b = [1]; }, (d) => { d.sc = [1]; }, (d) => { d.sc = [-1, 0]; }, (d) => { d.call = [7, 0]; }, (d) => { d.dc = 0; }, (d) => { d.win = 5; }, (d) => { d.ev = 'x'; }, (d) => { d.ev = [{ id: 1, type: '<img>' }]; }, (d) => { d.ev = [{ id: 1, type: 'td', x: 'a' }]; }, (d) => { d.res = [99, 0, 0, 0, 0, 0]; }, (d) => { d.t = NaN; }, (d) => { d.h = [5, 0]; }, (d) => { d.los = 1e9; }];
  const passed = breakers.filter((f) => { if (typeof f !== 'function') return sim.unpack(f) !== null; const d = JSON.parse(JSON.stringify(good)); f(d); return sim.unpack(d) !== null; });
  ok('Unsinn aus dem Netz wird abgelehnt (' + breakers.length + ' Fälle)', passed.length === 0 && sim.unpack(good) !== null, passed.map(String));
  const extra = JSON.parse(JSON.stringify(good)); extra.ev = [{ id: 1, type: 'td', evil: '<script>' }]; ok('Fremde Felder in Ereignissen werden verworfen', sim.unpack(extra).events[0].evil === undefined);
  const a = live(93); drive(a, 0.5, { x: 1 }); const u1 = sim.unpack(sim.pack(a)); drive(a, 0.1, { x: 1 }); const u2 = sim.unpack(sim.pack(a)), mid = sim.lerp(u1, u2, 0.5);
  ok('Zwischenbild liegt zwischen zwei Zuständen', mid.pl[0].x > u1.pl[0].x && mid.pl[0].x < u2.pl[0].x && sim.lerp(null, u2, 0.5) === u2);
  ok('Kein Überblenden über Spielzuggrenzen', sim.lerp(Object.assign({}, u1, { play: 99 }), u2, 0.5) === u2);
}

console.log('Ganze Partien');
{
  const play = (seed, a, b) => { const s = sim.create(seed); let n = 0, finite = true; while (s.win === null && n++ < 60 * 400) { sim.step(s, [typeof a === 'string' ? I(sim.cpu(s, 0, a)) : I(a(s, n)), typeof b === 'string' ? I(sim.cpu(s, 1, b)) : I(b(s, n))], STEP); if (n % 20 === 0 && !s.pl.every((p) => Number.isFinite(p.x + p.z + p.vx + p.vz))) finite = false; } return { s, finite }; };
  let ended = 0, tmin = 1e9, tmax = 0, sum = 0; const types = new Set();
  for (let i = 0; i < 60; i++) { const { s } = play(700 + i, 'normal', 'normal'); if (s.win !== null) ended++; tmin = Math.min(tmin, s.t); tmax = Math.max(tmax, s.t); sum += s.t; for (const e of s.events) types.add(e.type); }
  console.log('    Dauer in Spielsekunden: ' + tmin.toFixed(0) + ' bis ' + tmax.toFixed(0) + ', Mittel ' + (sum / 60).toFixed(0));
  ok('60 Computerpartien enden alle', ended === 60, ended);
  ok('Dauer im Mittel 1,5 bis 4 Minuten, nie über 5,2', sum / 60 > 90 && sum / 60 < 240 && tmax < 312, [sum / 60, tmax]);
  const idle = play(5, () => ({}), () => ({}));
  ok('Auch wenn niemand etwas tut, endet die Partie', idle.s.win !== null && idle.s.t < 265, [idle.s.t, idle.s.sc]);
  let ok2 = true; for (let i = 0; i < 8; i++) { const mash = (k) => (s, n) => { const h = (n * 7 + k * 13 + i) >> 3; return { x: Math.sin(h * 1.3), z: Math.cos(h * 0.7), a: h % 5 === 0, b: h % 7 === 0, c: h % 4 === 0, d: h % 3 === 0, r: h % 11 === 0 ? h % 3 : -1, p: h % 4, n: s.play }; }; const r = play(900 + i, mash(0), mash(1)); ok2 = ok2 && r.s.win !== null && r.finite; }
  ok('Wildes Drücken auf beiden Seiten: keine kaputten Werte, Partie endet', ok2);
  const versus = (a, b, N) => { let w = 0, l = 0; for (let i = 0; i < N; i++) { const flip = i % 2, { s } = play(1200 + i, flip ? b : a, flip ? a : b); if (s.win === (flip ? 1 : 0)) w++; else if (s.win === (flip ? 0 : 1)) l++; } return [w, l]; };
  const hn = versus('hard', 'normal', 60), ne = versus('normal', 'easy', 60), he = versus('hard', 'easy', 40);
  console.log('    Siege:Niederlagen  schwer-normal ' + hn.join(':') + '  normal-leicht ' + ne.join(':') + '  schwer-leicht ' + he.join(':'));
  ok('Schwer schlägt Normal klar öfter', hn[0] > hn[1] * 1.3, hn);
  ok('Normal schlägt Leicht klar öfter', ne[0] > ne[1] * 1.8, ne);
  ok('Schwer schlägt Leicht fast immer', he[0] >= 32, he);
  const s = sim.create(3); sim.cpu(s, 1, 'easy'); ok('Handicap gilt nur für die Computerseite', s.bot[1] === 'easy' && s.bot[0] === null);
  ok('Phasenliste passt zur Logik', PHASES.length === 6 && PLAYS.length === 7 && CALL_KICK === 7 && FORMATIONS.length === 3 && MOVE.sprint > 1);
}
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
