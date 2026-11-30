// Karriere, Werkstatt, Richter und Geisterfahrer ohne Browser.   node tests/career-test.mjs
import { createGame, step, goalsFor } from '../src/sim/sim.js';
import { PARKS, PARK_ORDER, slope } from '../src/sim/park.js';
import { EVENTS, UPGRADES, LOOKS, judge, evaluate, settle, freshProfile, checkProfile, unlocked, buyUpgrade, buyLook, targetText, progressText, starCount } from '../src/sim/career.js';
import { tidy, record, player, encode, decode, checkGhost, VERSION } from '../src/sim/replay.js';

let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x === undefined ? '' : '  -> ' + JSON.stringify(x).slice(0, 400))); } };
const N = { x: 0, y: 0, jump: false, flip: false, grab: false, grind: false };

console.log('Daten');
ok('Neun Auftritte, drei je Park, in Parkreihenfolge', EVENTS.length === 9 && PARK_ORDER.every((p, i) => EVENTS.slice(i * 3, i * 3 + 3).every((e) => e.park === p)));
ok('Jeder Auftritt hat einen Zieltext', EVENTS.every((e) => targetText(e).startsWith('Ziel:')));
ok('Stern-Schwellen steigen', EVENTS.filter((e) => e.targets).every((e) => e.targets[0] < e.targets[1] && e.targets[1] < e.targets[2]));
ok('Zielaufträge verlangen nie mehr Ziele, als der Park hat', EVENTS.filter((e) => e.type === 'goals').every((e) => e.targets[2] <= goalsFor(e.park).length));
ok('Drei Sterne im Finale sind überhaupt möglich', EVENTS.filter((e) => e.type === 'final').every((e) => e.marks.reduce((a, b) => a + b, 0) + 6 <= 40));

console.log('Richter und Sterne');
const result = (park, extra) => { const s = createGame({ park }); Object.assign(s, extra); s.stats = { ...s.stats, ...(extra.stats || {}) }; return s; };
{
  const idle = createGame(); const m = judge(EVENTS[2], idle);
  ok('Nichtstun bekommt keine Richterpunkte', m.every((v) => v === 0) && evaluate(EVENTS[2], idle).stars === 0, m);
  const great = result('dachviertel', { score: 40000, used: Object.fromEntries('abcdefghijklmn'.split('').map((k) => [k, 1])), stats: { bestCombo: 15000, bests: 0, bails: 0 } });
  ok('Starker Lauf: drei Sterne im Finale', evaluate(EVENTS[2], great).stars === 3, evaluate(EVENTS[2], great));
  const falls = result('dachviertel', { score: 40000, used: great.used, stats: { bestCombo: 15000, bails: 8 } });
  ok('Stürze kosten Sauberkeit', judge(EVENTS[2], falls)[3] === 0 && judge(EVENTS[2], great)[3] === 10);
  ok('Noten bleiben zwischen 0 und 10', judge(EVENTS[2], great).every((v) => v >= 0 && v <= 10));
  ok('Anzeige im Lauf nennt den Rivalen', progressText(EVENTS[2], great).includes('Juno'));
}

console.log('Profil, Verbuchen, Werkstatt');
{
  const p = freshProfile();
  ok('Anfangs ist nur der erste Auftritt offen', unlocked(p, 'd1') && !unlocked(p, 'd2') && !unlocked(p, 'g3'));
  const r = settle(p, EVENTS[0], result('dachviertel', { score: 8000 }));
  ok('Zwei Sterne: verbucht, Funken, nächster Auftritt offen', r.stars === 2 && p.stars.d1 === 2 && p.credits === 40 + 300 && unlocked(p, 'd2'), [r, p]);
  const again = settle(p, EVENTS[0], result('dachviertel', { score: 3500 }));
  ok('Schlechtere Wiederholung behält die Sterne und gibt nur Fahrgeld', p.stars.d1 === 2 && again.newStars === 0 && again.earned === 17, again);
  ok('Fahrgeld ist gedeckelt', settle(p, EVENTS[0], result('dachviertel', { score: 500000 })).earned === 200 + 150);
  const q = freshProfile(); ok('Ohne Funken kein Kauf', !buyUpgrade(q, 'pop') && !buyLook(q, 'deck', 'gold') && q.credits === 0);
  q.credits = 2000; ok('Drei Stufen, dann Schluss', buyUpgrade(q, 'pop') && buyUpgrade(q, 'pop') && buyUpgrade(q, 'pop') && !buyUpgrade(q, 'pop') && q.credits === 2000 - 950, q);
  ok('Aussehen kaufen und ohne Aufpreis wechseln', buyLook(q, 'outfit', 'glut') && buyLook(q, 'outfit', 'lagune') && buyLook(q, 'outfit', 'glut') && q.credits === 1050 - 200 && q.outfit === 'glut', q);
  const dirty = checkProfile({ credits: -5, stars: { d1: 99, zz: 3 }, upgrades: { pop: 40, x: 1 }, owned: { gold: 'ja' }, deck: 'gold', outfit: '<img>' });
  ok('Manipulierter Speicher wird entschärft', dirty.credits === 0 && dirty.stars.d1 === 3 && !dirty.stars.zz && dirty.upgrades.pop === 3 && dirty.deck === 'standard' && dirty.outfit === 'lagune', dirty);
  ok('Unsinn ergibt ein frisches Profil', JSON.stringify(checkProfile('x')) === JSON.stringify(freshProfile()) && JSON.stringify(checkProfile(null)) === JSON.stringify(freshProfile()));
  ok('Echtes Profil übersteht Speichern', JSON.stringify(checkProfile(JSON.parse(JSON.stringify(q)))) === JSON.stringify(q), [checkProfile(q), q]);
  const all = freshProfile(); for (const e of EVENTS) all.stars[e.id] = 3; ok('27 Sterne möglich', starCount(all) === 27 && EVENTS.every((e) => unlocked(all, e.id)));
}

console.log('Werkstatt wirkt im Spiel');
{
  const jumpTop = (mods) => { const s = createGame({ mode: 'training', mods }); let top = 0; for (let k = 0; k < 120; k++) { step(s, { ...N, jump: k < 24 }); top = Math.max(top, s.p.y); } return top; };
  ok('Sprungkraft: höherer Sprung', jumpTop({ pop: 3 }) > jumpTop({}) + 0.25, [jumpTop({}), jumpTop({ pop: 3 })]);
  const speed = (mods) => { const s = createGame({ mode: 'training', mods }); for (let k = 0; k < 90; k++) step(s, { ...N, x: 1 }); return s.p.v; };
  ok('Kugellager: schneller', speed({ push: 3 }) > speed({}) + 0.5, [speed({}), speed({ push: 3 })]);
  const holds = (mods) => { let sum = 0; for (let i = 1; i <= 30; i++) { const s = createGame({ mode: 'training', seed: i * 977, mods }); s.p.v = 12; step(s, { ...N, grind: true }); let t = 0; while (s.p.state === 'manual' && t < 600) { s.p.v = 6; s.p.x = 8; step(s, N); t++; } sum += t; } return sum / 30 / 60; };
  ok('Gleichgewicht: länger ohne Eingriff', holds({ balance: 3 }) > holds({}) + 0.15, [holds({}), holds({ balance: 3 })]);
  const rot = (mods) => { const s = createGame({ mode: 'training', mods }); s.p.v = 5; for (let k = 0; k < 22; k++) step(s, { ...N, jump: true }); step(s, N); step(s, N); for (let k = 0; k < 15; k++) step(s, { ...N, x: 1 }); return s.p.rot; };
  ok('Drehfreude: schneller drehen', rot({ spin: 3 }) > rot({}) * 1.15, [rot({}), rot({ spin: 3 })]);
  ok('Ohne Werkstatt unverändert', JSON.stringify(createGame({ mods: {} })) === JSON.stringify(createGame()));
}

console.log('Erreichbarkeit: ein einfacher Testfahrer');
// Pendelt zwischen den Rampen, greift in der Luft und dreht eine halbe Drehung
function driver(parkId, mods = {}) {
  const s = createGame({ park: parkId, seed: 5, mods }), P = PARKS[parkId]; let dir = -1, air = 0, prevState = 'ground', still = 0;
  for (let k = 0; k < 8000 && !s.over; k++) {
    const p = s.p; let i = { ...N, x: dir, y: Math.abs(slope(P, p.x)) > 0.2 ? -1 : 0 };
    if (p.state === 'air') { air++; i = { ...N }; if (p.vertAir) { if (air > 4 && air < 22) i.grab = true; if (air >= 26 && air < 51) i.x = 1; } }
    else { if (prevState === 'air') { dir = Math.sign(p.v) || -dir; } air = 0; still = Math.abs(p.v) < 0.5 ? still + 1 : 0; if (still > 45) { dir = -dir; still = 0; } }
    prevState = p.state; step(s, i);
  }
  return s;
}
{
  const s = driver('dachviertel'); console.log('    Testfahrer Dachviertel: ' + s.score + ' Punkte, Stürze ' + s.stats.bails + ', beste Kombo ' + s.stats.bestCombo);
  ok('Der erste Auftritt ist mit zwei einfachen Tricks schaffbar', evaluate(EVENTS[0], s).stars >= 1, s.score);
}

console.log('Aufzeichnung und Geisterfahrer');
{
  let codes = true; for (let c = 0; c < 144; c++) if (encode(decode(c)) !== c) codes = false; ok('Alle 144 Eingaben kommen verlustfrei zurück', codes);
  let seed = 31; const R = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (const park of PARK_ORDER) {
    const a = createGame({ park, seed: 4711 }), list = []; let cur = N;
    for (let k = 0; k < 9000 && !a.over; k++) { if (k % 14 === 0) cur = { x: R() * 2 - 1, y: R() * 2 - 1, jump: R() < 0.4, flip: R() < 0.25, grab: R() < 0.2, grind: R() < 0.3 }; const i = tidy(cur); record(list, i); step(a, i); }
    const ghost = { v: VERSION, seed: 4711, score: a.score, inputs: list }, stored = checkGhost(JSON.parse(JSON.stringify(ghost)));
    const b = createGame({ park, seed: stored.seed }), next = player(stored.inputs); let i; while ((i = next())) step(b, i);
    ok(park + ': Wiederholung ergibt exakt denselben Lauf (' + JSON.stringify(ghost).length + ' Zeichen)', JSON.stringify(a) === JSON.stringify(b) && JSON.stringify(ghost).length < 60000, [a.score, b.score, a.p, b.p]);
  }
  ok('Kaputte Aufzeichnungen werden verworfen', [null, 5, {}, { v: 1, seed: 1, score: 0, inputs: [999, 1] }, { v: 1, seed: 1, score: 0, inputs: [4, -1] }, { v: 2, seed: 1, score: 0, inputs: [] }, { v: 1, seed: 1, score: 0, inputs: [4, 999999] }, { v: 1, seed: 1, score: 0, inputs: [4] }].every((g) => checkGhost(g) === null));
}
console.log('Duell mit Freunden');
{
  const { pack, unpack, findCode, cleanName, PHYSICS } = await import('../src/sim/duel.js');
  const run = (park, seed) => { const g = createGame({ park, seed }), list = []; for (let k = 0; k < 9000 && !g.over; k++) { const c = k % 200; const i = tidy({ x: Math.floor(k / 400) % 2 ? -1 : 1, jump: c > 60 && c < 80, flip: c === 84, grind: c > 100 && c < 104 }); record(list, i); step(g, i); } return { park, seed, score: g.score, inputs: list }; };
  for (const park of PARK_ORDER) {
    const lauf = run(park, 4242), code = await pack({ ...lauf, name: 'Testi' }), back = await unpack('Schau mal: https://beispiel.invalid/kantenflug/#duell=' + code + ' viel Glück');
    ok(park + ': Code aus einer Nachricht gelesen, Lauf nachgerechnet (' + code.length + ' Zeichen)', !back.error && back.score === lauf.score && back.park === park && back.name === 'Testi' && code.length < 6000, [back.error, lauf.score]);
  }
  const lauf = run('dachviertel', 7), code = await pack({ ...lauf, name: 'A' });
  ok('Geschönte Punktzahl wird abgelehnt', !!(await unpack(await pack({ ...lauf, score: lauf.score + 5000, name: 'A' }))).error);
  ok('Abgeschnittener Code wird abgelehnt', !!(await unpack(code.slice(0, code.length - 30))).error);
  const enc = (o) => 'KFp.' + Buffer.from(JSON.stringify(o)).toString('base64url'), base = { f: PHYSICS, p: 'dachviertel', n: 'x', s: 7, q: lauf.score, i: lauf.inputs };
  ok('Gültiger ungepackter Code wird gelesen', (await unpack(enc(base))).score === lauf.score);
  const bad = [null, '', 'hallo', 'KFz.', enc(null), enc({ ...base, p: '__proto__' }), enc({ ...base, f: 1 }), enc({ ...base, i: [999, 1] }), enc({ ...base, s: -1 }), enc({ ...base, i: [4, 10], q: 0 }), 'KFp.' + 'A'.repeat(30000)];
  const answers = []; for (const b of bad) answers.push(await unpack(b));
  ok('Unsinn, fremde Version, unfertiger und übergroßer Code werden mit Meldung abgelehnt', answers.every((a) => typeof a.error === 'string' && a.error.length > 5), answers.map((a) => a.error));
  const zlib = await import('node:zlib'), bomb = 'KFz.' + zlib.deflateRawSync(Buffer.alloc(8000000, 32)).toString('base64url');
  const r = await unpack(bomb); ok('Aufgeblähter Code wird abgebrochen (' + bomb.length + ' Zeichen entpacken zu 8 MB)', !!r.error && bomb.length < 24000, [r.error, bomb.length]);
  const name = cleanName('  <b>Max\u0000\u202e   Muster mit sehr langem Namen ');
  ok('Namen werden entschärft', name.length <= 16 && !/[<>\u0000\u202e]/.test(name) && name.startsWith('bMax Muster') && cleanName(null) === '', name);
  ok('Code wird in Links gefunden', findCode('x#duell=' + code) === code && findCode('nichts') === null);
}

console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
