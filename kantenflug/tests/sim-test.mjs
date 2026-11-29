// Logik-Tests: Fahrgefühl, jeder Trick, jede Lektion, jedes Ziel, unsinnige Spielweisen.   node tests/sim-test.mjs
import { createGame, step, C, HZ, LESSONS, goalsFor, mult } from '../src/sim/sim.js';
import { PARKS, PARK_ORDER, height, slope } from '../src/sim/park.js';

let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x === undefined ? '' : '  -> ' + JSON.stringify(x).slice(0, 400))); } };
const P = PARKS.dachviertel, N = { x: 0, y: 0, jump: false, flip: false, grab: false, grind: false };
const run = (s, n, i, seen) => { for (let k = 0; k < n; k++) { step(s, { ...N, ...(typeof i === 'function' ? i(s, k) : i) }); if (seen) for (const e of s.events) seen.push(e); } return s; };
const until = (s, i, done, max = 900, seen) => { for (let k = 0; k < max; k++) { if (done(s)) return true; run(s, 1, i, seen); } return done(s); };
function at(x, v = 0, extra = {}) { const s = createGame({ mode: 'training' }); Object.assign(s.p, { x, y: height(P, x), v, ...extra }); return s; }
// Gleichgewicht halten wie ein Mensch: reagiert erst nach "lag" Takten und nur bei sichtbarer Abweichung
function balancer(lag = 12) { const q = []; return (s) => { q.push(s.p.bal + s.p.balV * 0.25); const b = q.length > lag ? q.shift() : 0; return b > 0.12 ? -1 : b < -0.12 ? 1 : 0; }; }

console.log('Strecke und Fahrt');
{
  let worst = 0; for (let x = 0.05; x < P.length - 0.05; x += 0.05) worst = Math.max(worst, Math.abs(height(P, x + 0.05) - height(P, x)));
  ok('Profil ohne Sprünge', worst < 0.3, worst);
  ok('Hohe Rampen an beiden Enden', height(P, 0) > 3 && height(P, P.length) > 3, [height(P, 0), height(P, P.length)]);
  const s = at(8); until(s, { x: 1 }, (g) => g.p.v >= 9.5, 300); ok('Anschieben bis fast Höchsttempo', s.p.v >= 9.5 && s.tick < 150, [s.p.v, s.tick]);
  const l = at(15, -9.5); const air = []; until(l, { x: -1 }, (g) => g.p.state === 'air', 300, air);
  ok('Mit Anlauf an der linken Rampe abheben', l.p.state === 'air' && l.p.vertAir, l.p);
  let top = 0; until(l, {}, (g) => { top = Math.max(top, g.p.y); return g.p.state !== 'air'; }, 300);
  ok('Über die Kante und sauber zurück in die Rampe', l.p.state === 'ground' && top > 3.9 && l.p.v > 3, [top, l.p.state, l.p.v]);
  // Pumpen: mit „runter“ auf den Schrägen wird man schneller als ohne
  const speed = (pump) => { const g = at(8, -8); let m = 0; run(g, 1500, (q) => ({ y: pump && Math.abs(slope(P, q.p.x)) > 0.2 ? -1 : 0 })); run(g, 1, N); let top2 = 0; run(g, 400, (q) => { top2 = Math.max(top2, q.p.y); return { y: pump ? -1 : 0 }; }); return top2; };
  const free = createGame({ mode: 'training' }); Object.assign(free.p, { x: 51, v: 9 }); const tops = (pump) => { const g = at(51, 9); let air2 = []; let prev = 'ground'; for (let k = 0; k < 900; k++) { run(g, 1, { y: pump ? -1 : 0 }); if (g.p.state === 'air') air2.push(g.p.y); } return Math.max(0, ...air2); };
  ok('Pumpen bringt Höhe', tops(true) > tops(false) + 0.2, [tops(true), tops(false)]);
}

console.log('Tricks');
for (const [name, y] of [['Kickflip', 0], ['Heelflip', 1], ['Pop Shove-it', -1]]) {
  const s = at(8, 5); run(s, 20, { jump: true }); run(s, 3, N); run(s, 1, { flip: true, y }); until(s, {}, (g) => g.p.state !== 'air');
  ok(name + ' vom Boden aus schaffbar', s.p.state === 'ground' && s.stats.flips === 1 && s.combo.items.some((i) => i.name === name), [s.p.state, s.combo.items]);
}
{
  const early = at(8, 5); run(early, 20, { jump: true }); run(early, 1, N); until(early, {}, (g) => g.p.vy < -2.5); run(early, 1, { flip: true }); until(early, {}, (g) => g.p.state !== 'air');
  ok('Zu später Flip führt zum Sturz', early.p.state === 'bail', early.p.state);
  // Fenster für Menschen: wie spät darf Flip nach dem Absprung kommen?
  let latest = 0; for (let d = 0; d < 60; d++) { const g = at(8, 5); run(g, 22, { jump: true }); run(g, 1, N); run(g, d, N); if (g.p.state !== 'air') break; run(g, 1, { flip: true }); until(g, {}, (q) => q.p.state !== 'air'); if (g.p.state === 'ground') latest = d; }
  console.log('    Flip darf bis ' + (latest / HZ).toFixed(2) + ' s nach dem Absprung kommen');
  ok('Mindestens 0,25 s Zeit für den Flip', latest / HZ >= 0.25, latest);
  const vert = () => { const g = at(15, -10); until(g, { x: -1 }, (q) => q.p.state === 'air', 300); return g; };
  for (const [name, y] of [['Indy Grab', 0], ['Melon Grab', 1], ['Tail Grab', -1]]) { const g = vert(); run(g, 24, { grab: true, y }); until(g, {}, (q) => q.p.state !== 'air'); ok(name + ' in der Rampe', g.p.state === 'ground' && g.combo.items.some((i) => i.name === name), [g.p.state, g.combo.items]); }
  const one = vert(); run(one, 40, { grab: true }); ok('Ein Griff ergibt genau einen Eintrag', one.combo.items.filter((i) => i.name === 'Indy Grab').length === 1 && one.stats.grabs === 1, one.combo.items);
  const held = vert(); until(held, { grab: true }, (q) => q.p.state !== 'air'); ok('Grab nicht losgelassen: Sturz', held.p.state === 'bail');
  for (const [target, frames] of [[180, 25], [360, 50]]) { const g = vert(); run(g, 1, N); run(g, frames, { x: 1 }); until(g, {}, (q) => q.p.state !== 'air'); ok('Drehung ' + target + ' steht', g.p.state === 'ground' && g.combo.items.some((i) => i.name === 'Spin ' + target), [g.p.state, g.p.rot, g.combo.items]); }
  const half = vert(); run(half, 1, N); run(half, 13, { x: 1 }); until(half, {}, (q) => q.p.state !== 'air'); ok('Viertel-Drehung: Sturz', half.p.state === 'bail', half.p);
  let window = 0; for (let f = 1; f < 70; f++) { const g = vert(); run(g, 1, N); run(g, f, { x: 1 }); until(g, {}, (q) => q.p.state !== 'air'); if (g.p.state === 'ground' && g.stats.spin360) window++; }
  console.log('    360er: Fenster zum Loslassen ' + (window / HZ).toFixed(2) + ' s');
  ok('360er-Fenster mindestens 0,18 s', window / HZ >= 0.18, window);
  const keep = at(15, -10); until(keep, { x: -1 }, (q) => q.p.state === 'air', 300); until(keep, { x: -1 }, (q) => q.p.state !== 'air');
  ok('Gehaltene Richtung beim Abheben dreht nicht', keep.p.state === 'ground' && keep.stats.spins === 0, keep.p);
}

console.log('Grind, Manual, Kombo');
function grindRail(lag) { const s = at(39, 7); until(s, { x: 1 }, (g) => g.p.x >= 41.2); run(s, 8, { jump: true }); run(s, 1, N); const b = balancer(lag); until(s, { grind: true }, (g) => g.p.state === 'grind' || g.p.state !== 'air', 90); return { s, b }; }
{
  const { s, b } = grindRail(12); ok('Auf die lange Stange aufsetzen', s.p.state === 'grind', [s.p, s.combo.items]);
  until(s, (g) => ({ x: b(g), grind: true }), (g) => g.p.state !== 'grind', 400);
  ok('Mit 0,2 s Reaktionszeit über 1 s grinden', s.stats.longRail >= 1, s.stats);
  const idle = grindRail(12).s; Object.assign(idle.p, { v: 2.5 }); until(idle, { grind: true }, (g) => g.p.state !== 'grind', 400); ok('Ohne Gegenlenken stürzt man', idle.p.state === 'bail' && idle.stats.grindTime < 3.2, [idle.p.state, idle.stats.grindTime]);
  let held = 0; for (let k = 0; k < 20; k++) { const g = grindRail(14); g.s.seed = 100 + k * 977; until(g.s, (q) => ({ x: g.b(q), grind: true }), (q) => q.p.state !== 'grind', 400); if (g.s.stats.longRail >= 1) held++; }
  ok('Langsamer Spieler schafft die Stange meistens (mindestens 15 von 20)', held >= 15, held);
  const m = at(8, 7); run(m, 1, { grind: true }); ok('Manual am Boden', m.p.state === 'manual'); const bm = balancer(12); run(m, 60, (g) => ({ x: bm(g) })); ok('Manual 1 s haltbar', m.stats.manualTime >= 0.8 && m.p.state === 'manual', [m.p.state, m.stats.manualTime]);
  run(m, 1, { grind: true }); run(m, 60, N); ok('Absetzen wertet die Kombo', m.score > 0 && m.combo.items.length === 0, m.score);
  // Kombo: Flip, Landung, sofort Manual hält die Kombo offen und erhöht den Faktor
  const c = at(8, 6); run(c, 20, { jump: true }); run(c, 2, N); run(c, 1, { flip: true }); until(c, {}, (g) => g.p.state === 'ground'); run(c, 3, N); run(c, 1, { grind: true }); ok('Kombo wächst über das Manual', c.p.state === 'manual' && mult(c) === 2, [c.p.state, mult(c)]);
  const rep = createGame({ mode: 'training' }); rep.p.v = 5; const gains = []; for (let k = 0; k < 4; k++) { rep.p.x = 8; rep.p.y = 0; rep.p.v = 5; const before = rep.score; run(rep, 20, { jump: true }); run(rep, 2, N); run(rep, 1, { flip: true }); until(rep, {}, (g) => g.p.state === 'ground'); run(rep, 60, N); gains.push(rep.score - before); }
  ok('Wiederholter Trick bringt immer weniger', gains[0] > gains[1] && gains[1] > gains[2] && gains[3] < gains[0] * 0.6, gains);
}

console.log('Grinden und die Kombo-Rezepte aus der Anleitung');
{
  // Für jede Stange: aus einem breiten Bereich vor ihr springen und danach nur "Grind" halten
  for (const r of P.rails) {
    let hits = 0, tries = 0;
    for (let d = 0.5; d <= 3.0; d += 0.25) for (const hold of [6, 14, 22]) { const g = at(r.x1 - d, 6); run(g, hold, { jump: true }); until(g, { grind: true }, (q) => q.p.state === 'grind' || (q.p.state !== 'air' && q.tick > hold + 4), 120); tries++; if (g.p.state === 'grind') hits++; }
    console.log('    ' + r.name + ': ' + hits + ' von ' + tries + ' Sprüngen landen auf der Stange');
    ok(r.name + ': mindestens die Hälfte der Sprünge davor gelingt', hits / tries >= 0.5, [hits, tries]);
  }
  const names = (g, seen) => seen.filter((e) => e.type === 'trick').map((e) => e.name);
  const a = at(8, 6), s1 = []; run(a, 20, { jump: true }, s1); run(a, 2, N, s1); run(a, 1, { flip: true }, s1); until(a, {}, (q) => q.p.state === 'ground', 200, s1); run(a, 3, N, s1); run(a, 1, { grind: true }, s1); run(a, 6, N, s1); run(a, 20, { jump: true }, s1); run(a, 2, N, s1); run(a, 1, { flip: true, y: 1 }, s1); until(a, {}, (q) => q.p.state !== 'air', 200, s1); run(a, 60, N, s1);
  ok('Rezept Boden-Dreier ergibt drei Tricks in einer Kombo', ['Kickflip', 'Manual', 'Heelflip'].every((n) => names(a, s1).includes(n)) && a.stats.bestMult === 3, [names(a, s1), a.stats.bestMult]);
  const b = at(41.2, 7), s2 = [], bb = balancer(12); run(b, 8, { jump: true }, s2); run(b, 1, N, s2); run(b, 1, { flip: true }, s2); until(b, { grind: true }, (q) => q.p.state === 'grind' || q.p.state !== 'air', 120, s2); const onRail = b.p.state === 'grind'; run(b, 30, (q) => ({ x: bb(q), grind: true }), s2); run(b, 1, { jump: true }, s2); run(b, 1, N, s2); run(b, 1, { flip: true, y: -1 }, s2); until(b, {}, (q) => q.p.state !== 'air', 200, s2); run(b, 60, N, s2);
  ok('Rezept Stangenkette gelingt', onRail && ['Kickflip', '50-50', 'Pop Shove-it'].every((n) => names(b, s2).includes(n)) && b.stats.bestMult === 3, [onRail, names(b, s2), b.p.state, b.stats]);
  const c = at(15, -10.5), s3 = []; until(c, { x: -1 }, (q) => q.p.state === 'air', 300, s3); run(c, 18, { grab: true }, s3); run(c, 1, N, s3); run(c, 25, { x: 1 }, s3); until(c, {}, (q) => q.p.state !== 'air', 300, s3); run(c, 60, N, s3);
  ok('Rezept Rampen-Klassiker gelingt', ['Indy Grab', 'Spin 180'].every((n) => names(c, s3).includes(n)) && c.p.state === 'ground', [names(c, s3), c.p.state]);
}

console.log('Dachsprung, Buchstaben, Ziele');
{
  const g = at(28.6, 8.5); until(g, { x: 1 }, (q) => q.p.state === 'air', 90); until(g, { x: 1 }, (q) => q.p.state !== 'air');
  ok('Dachsprung mit Anlauf', g.stats.gap && g.p.state === 'ground', [g.p, g.stats.gap]);
  // jeder Buchstabe ist mit Eingaben erreichbar (Suche über Tempo und Absprung)
  const got = P.letters.map(() => false);
  for (let x = 2; x < 59; x += 1.5) for (const v of [-13, -11, -9, -6, -3, 3, 6, 9, 11, 13]) for (const hold of [0, 22]) {
    const q = at(x, v); for (let k = 0; k < 240; k++) { run(q, 1, { jump: k < hold, x: Math.sign(v) }); q.letters.forEach((on, i) => { if (on) got[i] = true; }); }
  }
  ok('Alle Buchstaben erreichbar', got.every(Boolean), got);
  const idle = createGame(); until(idle, {}, (q) => q.over, 6000); ok('Nichtstun: Lauf endet, 0 Punkte, kein Ziel', idle.over && idle.score === 0 && !Object.keys(idle.goals).length, [idle.score, idle.goals]);
  const spam = (make) => { const q = createGame(); for (let k = 0; k < 7000 && !q.over; k++) run(q, 1, make(q, k)); return q; };
  const hop = spam((q, k) => ({ x: Math.floor(k / 200) % 2 ? 1 : -1, jump: k % 20 < 6 })), flips = spam((q, k) => ({ x: Math.floor(k / 200) % 2 ? 1 : -1, jump: k % 30 < 10, flip: k % 30 > 14 && k % 30 < 18 }));
  let seed = 5; const R = () => (seed = (seed * 48271) % 2147483647) / 2147483647; let cur = {}; const random = spam((q, k) => { if (k % 9 === 0) cur = { x: Math.floor(R() * 3) - 1, y: Math.floor(R() * 3) - 1, jump: R() < 0.4, flip: R() < 0.3, grab: R() < 0.25, grind: R() < 0.25 }; return cur; });
  console.log('    Punkte: Sprung hämmern ' + hop.score + ', Sprung+Flip hämmern ' + flips.score + ', wahllos ' + random.score);
  ok('Sprung hämmern bringt höchstens wenig', hop.score < 4000, hop.score);
  ok('Sprung und Flip hämmern verfehlt das erste Punkteziel', flips.score < 10000, flips.score);
  ok('Wahllos drücken verfehlt das erste Punkteziel', random.score < 10000, random.score);
  ok('Läufe enden immer', hop.over && flips.over && random.over, [hop.over, flips.over, random.over]);
}

console.log('Neue Parks');
for (const id of PARK_ORDER) {
  const Q = PARKS[id];
  const put = (x, v, extra = {}) => { const g = createGame({ park: id, mode: 'training' }); Object.assign(g.p, { x, y: height(Q, x), v, ...extra }); return g; };
  let worst = 0; for (let x = 0.05; x < Q.length - 0.1; x += 0.05) worst = Math.max(worst, Math.abs(height(Q, x + 0.05) - height(Q, x)));
  ok(Q.name + ': Profil ohne Sprünge', worst < 0.35, worst);
  ok(Q.name + ': Teile überlappen nicht', Q.pieces.slice().sort((a, b) => a.x0 - b.x0).every((p, i, l) => !i || p.x0 >= l[i - 1].x1 - 1e-9), Q.pieces.map((p) => [p.x0, p.x1]));
  // Keine Sackgasse: von überall kommt man nur mit „links“ oder „rechts“ halten und Pendeln an beide Enden
  const stuck = [];
  for (let x = 1; x < Q.length - 1; x += 1.5) for (const goal of [2, Q.length - 2]) {
    // Wie ein Mensch: aufs Ziel zu halten; geht es nicht voran, kurz zurückfahren und Anlauf nehmen
    const g = put(x, 0); let there = false, best = Math.abs(goal - x), since = 0, back = 0;
    for (let k = 0; k < 7200 && !there; k++) {
      const toward = Math.sign(goal - g.p.x) || 1; run(g, 1, { x: g.p.state === 'air' ? 0 : back > 0 ? -toward : toward });
      const d = Math.abs(goal - g.p.x); there = d < 3; if (back > 0) back--; else if (d < best - 0.3) { best = d; since = 0; } else if (++since > 240) { back = 70 + (k % 4) * 40; since = 0; best += 3; }
    }
    if (!there) stuck.push([+x.toFixed(1), goal, +g.p.x.toFixed(1)]);
  }
  ok(Q.name + ': von überall an beide Enden (keine Sackgasse)', stuck.length === 0, stuck.slice(0, 8));
  for (const r of Q.rails) {
    let hits = 0, tries = 0; const dirs = r.y2 !== undefined && r.y2 > r.y ? [1] : [1, -1];
    for (const d of dirs) for (let off = 0.5; off <= 3; off += 0.25) for (const hold of [6, 14, 22]) { const start = d > 0 ? r.x1 - off : r.x2 + off; if (start < 1 || start > Q.length - 1) continue; const g = put(start, 7 * d); run(g, hold, { jump: true }); until(g, { grind: true }, (q) => q.p.state === 'grind' || (q.p.state !== 'air' && q.tick > hold + 4), 120); tries++; if (g.p.state === 'grind') hits++; }
    console.log('    ' + r.name + ': ' + hits + ' von ' + tries);
    ok(Q.name + ' / ' + r.name + ': Stange gut erreichbar', hits / tries >= 0.2, [hits, tries]);
  }
  // Ziel-Stange lang genug grindbar
  { const r = Q.rails.find((q) => q.id === Q.goals.rail.id); let good = 0; for (const d of [1, -1]) for (let off = 0.4; off <= 3.4; off += 0.2) for (const v of [5, 7, 9]) for (const hold of [2, 8, 16]) { const start = d > 0 ? r.x1 - off : r.x2 + off; const g = put(start, v * d), b = balancer(12); run(g, hold, { jump: true }); until(g, { grind: true }, (q) => q.p.state === 'grind' || (q.p.state !== 'air' && q.tick > hold + 4), 120); if (g.p.state === 'grind') { until(g, (q) => ({ x: b(q), grind: true }), (q) => q.p.state !== 'grind', 400); if (g.stats.longRail >= Q.goals.rail.seconds) good++; } }
    console.log('    Zielstange ' + r.name + ': ' + good + ' Anläufe schaffen die Zeit'); ok(Q.name + ': Stangenziel schaffbar (mehrere Anläufe)', good >= 8, good); }
  // Sprung über die Lücke und Fenster im Anlauftempo
  { const G = Q.gaps[0], speeds = []; for (let v = 5; v <= 10.01; v += 0.25) { const g = put(G.from[0] - 2.2, v); until(g, { x: 1 }, (q) => q.p.state === 'air', 90); until(g, {}, (q) => q.p.state !== 'air', 300); if (g.stats.gap && g.p.state === 'ground') speeds.push(v); }
    console.log('    ' + G.name + ' ab Tempo ' + (speeds[0] ?? 'nie')); ok(Q.name + ': Sprung mit vollem Anschwung sicher, auch etwas langsamer', speeds.length >= 6 && speeds.includes(10), speeds); }
  for (const l of Q.lips.filter((q) => q.spine)) for (const d of [1, -1]) {
    const go = (hold) => { const g = put(l.x - d * 6, 10 * d); until(g, (q) => ({ x: Math.abs(q.p.x - l.x) > 1.2 ? d : hold }), (q) => q.p.state === 'air', 120); until(g, { x: hold }, (q) => q.p.state !== 'air', 300); return g; };
    const over = go(d), back = go(-d);
    ok(Q.name + ': Spine bei ' + l.x + (d > 0 ? ' nach rechts' : ' nach links') + ' hinüber und zurück', over.p.state === 'ground' && (over.p.x - l.x) * d > 0.3 && over.stats.transfer === 1 && back.p.state === 'ground' && (back.p.x - l.x) * d < 0, [over.p.x, over.p.state, over.stats.transfer, back.p.x, back.p.state]);
  }
  const got = Q.letters.map(() => false);
  for (let x = 1.5; x < Q.length - 1; x += 1.2) for (const v of [-13, -11, -10, -8, -6, -3, 3, 6, 8, 10, 11, 13]) for (const hold of [0, 22]) { if (got.every(Boolean)) break; const q = put(x, v); for (let k = 0; k < 200; k++) { run(q, 1, { jump: k < hold, x: q.p.state === 'air' ? 0 : Math.sign(v) }); q.letters.forEach((on, i) => { if (on) got[i] = true; }); } }
  ok(Q.name + ': alle Buchstaben erreichbar', got.every(Boolean), got);
  let seed = 9 + Q.length; const R = () => (seed = (seed * 48271) % 2147483647) / 2147483647; let cur = {}, bad = null; const g = createGame({ park: id }); for (let k = 0; k < 9000 && !g.over; k++) { if (k % 9 === 0) cur = { x: Math.floor(R() * 3) - 1, y: Math.floor(R() * 3) - 1, jump: R() < 0.4, flip: R() < 0.3, grab: R() < 0.25, grind: R() < 0.3 }; run(g, 1, cur); if (!(g.p.x >= 0 && g.p.x <= Q.length && Number.isFinite(g.p.y + g.p.v) && g.p.y > -0.5 && g.p.y < 14)) { bad = g.p; break; } }
  ok(Q.name + ': wahllose Eingaben bleiben im Park und verfehlen das erste Punkteziel', !bad && g.over && g.score < Q.goals.p1, [bad, g.score, g.over]);
}
{ const g = createGame({ park: 'gipfel', mode: 'training' }); Object.assign(g.p, { v: 6 }); run(g, 22, { jump: true }); run(g, 2, N); run(g, 1, { flip: true }); until(g, {}, (q) => q.p.state !== 'air'); ok('Snowboard: Backflip aus dem Stand schaffbar', g.p.state === 'ground' && g.combo.items.some((i) => i.name === 'Backflip'), [g.p.state, g.combo.items]);
  let latest = 0; for (let d = 0; d < 50; d++) { const q = createGame({ park: 'gipfel', mode: 'training' }); Object.assign(q.p, { v: 6 }); run(q, 22, { jump: true }); run(q, 1, N); run(q, d, N); if (q.p.state !== 'air') break; run(q, 1, { flip: true }); until(q, {}, (w) => w.p.state !== 'air'); if (q.p.state === 'ground') latest = d; } console.log('    Backflip darf bis ' + (latest / HZ).toFixed(2) + ' s nach dem Absprung kommen'); ok('Snowboard: mindestens 0,2 s Zeit für den Backflip', latest / HZ >= 0.2, latest); }

console.log('Training: jede Lektion mit genau dem Beschriebenen');
{
  const s = createGame({ mode: 'training' }); const done = () => s.lesson;
  const air = () => until(s, {}, (q) => q.p.state !== 'air', 400);
  const park = (x, v) => { Object.assign(s.p, { x, y: height(P, x), v, state: 'ground', charge: 0 }); s.combo = { items: [], grace: 0 }; };
  park(8, 0); until(s, { x: 1 }, () => done() >= 1, 200);
  park(8, 4); run(s, 15, { jump: true }); run(s, 2, N); air();
  park(8, 4); run(s, 20, { jump: true }); run(s, 2, N); run(s, 1, { flip: true }); air(); run(s, 40, N);
  park(15, -10); until(s, { x: -1 }, (q) => q.p.state === 'air', 300); air(); run(s, 40, N);
  park(15, -10.5); until(s, { x: -1 }, (q) => q.p.state === 'air', 300); run(s, 24, { grab: true }); air(); run(s, 40, N);
  park(15, -10.5); until(s, { x: -1 }, (q) => q.p.state === 'air', 300); run(s, 1, N); run(s, 25, { x: 1 }); air(); run(s, 40, N);
  park(41.2, 7); run(s, 8, { jump: true }); run(s, 1, N); const b = balancer(12); until(s, { grind: true }, (q) => q.p.state === 'grind', 90); run(s, 45, (q) => ({ x: b(q), grind: true })); until(s, {}, (q) => q.p.state === 'ground', 300);
  park(8, 6); run(s, 1, { grind: true }); const bm = balancer(12); run(s, 60, (q) => ({ x: bm(q) })); run(s, 1, { grind: true }); run(s, 60, N);
  park(8, 6); run(s, 20, { jump: true }); run(s, 2, N); run(s, 1, { flip: true }); air(); run(s, 2, N); run(s, 1, { grind: true }); run(s, 15, N); run(s, 22, { jump: true }); run(s, 2, N); run(s, 1, { flip: true, y: 1 }); air(); run(s, 60, N);
  ok('Alle ' + LESSONS.length + ' Lektionen abgeschlossen', s.lesson === LESSONS.length, [s.lesson, LESSONS[s.lesson] && LESSONS[s.lesson].id, s.p, s.stats]);
  const a = createGame({ seed: 3 }), b2 = createGame({ seed: 3 }); const script = (q, k) => ({ x: k % 100 < 50 ? 1 : -1, jump: k % 70 < 12, flip: k % 70 === 16, grind: k % 200 === 90 }); for (let k = 0; k < 1500; k++) { run(a, 1, script(a, k)); run(b2, 1, script(b2, k)); }
  ok('Deterministisch', JSON.stringify(a) === JSON.stringify(b2));
  ok('Ziele sind eindeutig', ['dachviertel', 'hafen', 'gipfel'].every((p) => new Set(goalsFor(p).map((g) => g.id)).size === goalsFor(p).length));
}
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
