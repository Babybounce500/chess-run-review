// Tests für alle Level ohne Browser: Durchlauf, Rückweg, Erreichbarkeit, Stationstexte, Zeitfenster,
// Gegner, Spielstand, Zufallsläufe.   node tests/levels-test.mjs
import { createGame, step, travel, respawn, nextMissing, playerBox, crateBox, moverAt, foeAt, C, HZ } from '../src/sim/sim.js';
import { SPIKE, HOP } from '../src/sim/foes.js';
import { LEVELS, levelById } from '../src/sim/levels/index.js';
import { createPilot, playLevel, search, ROUTES, BACK, SEEDWAYS } from './pilot.mjs';
import { readProgress, unlocked, summary, record, packRun, readRun, applyRun } from '../src/ui/save.js';

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 500) : '')); } return !!cond; };
const N = { x: 0, y: 0, jump: false, arm: false };
const r2 = (v) => Math.round(v * 100) / 100;
const run = (s, L, n, input) => { for (let i = 0; i < n; i++) step(s, typeof input === 'function' ? input(i, s) : input, L); return s; };
// Spielstand an einem Ort (nur für gezielte Prüfungen)
function at(L, x, y, extra = {}) { const s = createGame(L); Object.assign(s.p, { x, y }, extra); return run(s, L, 3, N); }
const seeded = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const L1 = levelById('lichtung'), L2 = levelById('pilzgrotte'), L3 = levelById('windwipfel');
const surfaces = (L) => [...L.solids.filter((b) => !b.id.startsWith('rand')).map((b) => ({ id: b.id, x: b.x + b.w / 2, y: b.y + b.h })), ...L.ledges.map((l) => ({ id: l.id, x: l.x + l.w / 2, y: l.y }))];
const onCheckpoint = (c) => (g) => g.p.ground && Math.abs(g.p.x - c.x) < 0.9 && Math.abs(g.p.y - c.y) < 0.3;

console.log('Aufbau der Level');
ok('Drei Level in fester Reihenfolge', LEVELS.map((l) => l.id).join() === 'lichtung,pilzgrotte,windwipfel', LEVELS.map((l) => l.id));
for (const L of LEVELS) {
  const ids = [...L.solids, ...L.ledges, ...L.movers].map((b) => b.id);
  ok(L.id + ': Flächen eindeutig benannt', new Set(ids).size === ids.length, ids);
  const inside = L.seeds.filter((q) => L.solids.some((b) => q.x > b.x && q.x < b.x + b.w && q.y > b.y && q.y < b.y + b.h));
  ok(L.id + ': kein Klangsamen steckt im Boden, drei Verstecke, jeder Samen hat einen Lichtpunkt', !inside.length && L.seeds.filter((q) => q.gold).length === 3 && L.seeds.every((q) => L.checkpoints[q.cp]), inside);
  // Lichtpunkte: sicherer Stand, auch nach langer Zeit kein Gegner in der Nähe
  const unsafe = [];
  L.checkpoints.forEach((c, i) => {
    const s = createGame(L); s.cp = i; respawn(s, L); run(s, L, 240, N);
    if (!s.p.ground || s.hits || s.falls || Math.abs(s.p.x - c.x) > 0.05) unsafe.push({ i, why: 'Stand' });
    for (let t = 0; t < 2000; t += 3) for (const f of L.foes || []) { const q = foeAt(f, t); if (q.x < c.x + 1.6 && q.x + q.w > c.x - 1.6 && q.y < c.y + 2 && q.y + q.h > c.y - 0.5) { unsafe.push({ i, why: 'Gegner', t }); t = 1e9; break; } }
  });
  ok(L.id + ': ' + L.checkpoints.length + ' Lichtpunkte sicher (fester Stand, kein Gegner daneben)', !unsafe.length, unsafe);
}

console.log('Durchlauf je Level, nur mit Eingaben');
const runs = {};
for (const L of LEVELS) {
  let r = null; try { r = runs[L.id] = playLevel(L); } catch (e) { ok(L.id + ': Durchlauf ohne Hänger', false, e.message); continue; }
  const s = r.s;
  ok(L.id + ': alle ' + L.seeds.length + ' Klangsamen samt Verstecken gesammelt, Level geschafft', s.finished && s.count === L.seeds.length && s.gold === 3, [s.count, s.gold, s.finished]);
  ok(L.id + ': ohne Absturz und ohne Treffer', s.falls === 0 && s.hits === 0, [s.falls, s.hits]);
  const again = createGame(L); for (const l of r.log) step(again, { x: l[0], y: l[1], jump: !!l[2], arm: !!l[3] }, L);
  ok(L.id + ': gleiche Eingaben, gleicher Zustand (deterministisch)', JSON.stringify({ ...again, events: 0 }) === JSON.stringify({ ...s, events: 0 }));
  let copy = createGame(L); r.log.forEach((l, i) => { step(copy, { x: l[0], y: l[1], jump: !!l[2], arm: !!l[3] }, L); if (i % 89 === 0) copy = JSON.parse(JSON.stringify(copy)); });
  ok(L.id + ': Zustand ist reines JSON', JSON.stringify({ ...copy, events: 0 }) === JSON.stringify({ ...s, events: 0 }));
  console.log('    ' + L.id + ': ' + r.log.length + ' Takte, Zeit ' + r2(s.finishTime) + ' s (ein Mensch braucht deutlich länger)');
}

console.log('Rückweg: vom Ende zurück bis zum Anfang, ohne Versetzen');
for (const L of LEVELS) {
  const r = createPilot(L); for (const l of runs[L.id].log) r.tick({ x: l[0], y: l[1], jump: !!l[2], arm: !!l[3] });
  const falls = r.s.falls; let error = '';
  try { for (const w of BACK[L.id]) r.go(w, { allowHurt: false }); } catch (e) { error = e.message; }
  const c = L.checkpoints[0];
  ok(L.id + ': zurück zum ersten Lichtpunkt', !error && Math.abs(r.s.p.x - c.x) < 1.2 && r.s.p.ground && r.s.falls === falls, error || r.s.p);
}

console.log('Keine Sackgassen: von jeder Fläche aus geht es zu einem Lichtpunkt');
for (const L of LEVELS) {
  const stuck = [];
  for (const f of surfaces(L)) {
    const s = at(L, f.x, f.y);
    const cps = L.checkpoints.slice().sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y));
    if (!cps.slice(0, 4).some((c) => search(L, s, onCheckpoint(c), [c.x, c.y + 0.7], { limit: 15000 }))) stuck.push(f.id);
  }
  ok(L.id + ': von allen ' + surfaces(L).length + ' Flächen', !stuck.length, stuck);
  const missed = [...surfaces(L).map((f) => f.id), ...L.movers.map((m) => m.id)].filter((id) => !runs[L.id].landed.has(id) && id !== 'faehre');
  // Was der Durchlauf nicht betritt, wird vom nächsten Lichtpunkt aus gesucht
  const never = missed.filter((id) => {
    const f = surfaces(L).find((q) => q.id === id); if (!f) return true;
    return !L.checkpoints.some((c) => { const s = at(L, c.x, c.y); return search(L, s, (g) => g.p.ground && g.p.on === id, [f.x, f.y + 0.7], { limit: 12000 }); });
  });
  ok(L.id + ': jede Fläche ist wirklich betretbar', !never.length, never);
}

console.log('Zum fehlenden Samen: vom Reiseziel aus erreichbar');
for (const L of LEVELS) {
  const bad = [];
  for (let i = 0; i < L.seeds.length; i++) {
    const s = createGame(L); s.got = s.got.map((v, k) => k !== i); s.count = L.seeds.length - 1;
    if (nextMissing(s, L) !== i || !travel(s, L) || s.cp !== L.seeds[i].cp || !s.assisted) { bad.push({ i, why: 'Reise' }); continue; }
    s.got = createGame(L).got; s.count = 0; run(s, L, 3, N);
    const pilot = createPilot(L); pilot.s = s;
    try { for (const w of [...((SEEDWAYS[L.id] || {})[i] || []), { seed: i }]) pilot.go(w); if (!pilot.s.got[i]) bad.push({ i }); }
    catch (e) { bad.push({ i, why: e.message }); }
  }
  ok(L.id + ': alle ' + L.seeds.length + ' Samen vom passenden Lichtpunkt', !bad.length, bad);
}

console.log('Übungsstationen: wer genau das Beschriebene tut, schafft sie');
{
  const done = (L, s, id) => s.stations[L.stations.findIndex((q) => q.id === id)].done;
  // Jump so lange halten, dann am Scheitel loslassen und erneut drücken (Luftsprung bzw. Schirm)
  const doubleTap = (x, extra = {}) => { let stage = 0; return (i, s) => { let jump = true; if (stage === 0 && i > 6 && s.p.vy < 1) { stage = 1; jump = false; } else if (stage === 1) stage = 2; return { ...N, x, jump, ...extra }; }; };
  let s = at(L1, 3.4, 0);
  for (let k = 0; k < 3; k++) { run(s, L1, 8, { ...N, jump: true }); run(s, L1, 50, N); }
  ok('Lichtung "Springen": nach drei Sprüngen noch offen (die Glocke fehlt)', !done(L1, s, 'springen') && s.stations[0].n[0] === 3, s.stations[0]);
  run(s, L1, 14, { ...N, x: 1 }); run(s, L1, 20, N); step(s, { ...N, arm: true }, L1); run(s, L1, 30, N);
  ok('Lichtung "Springen und Schlagen": drei Sprünge und Glocke', done(L1, s, 'springen'), [s.stations[0], s.p.x]);
  s = at(L1, 7.5, 0); run(s, L1, 3, { ...N, x: 1 }); run(s, L1, 10, N); step(s, { ...N, arm: true }, L1); run(s, L1, 8, { ...N, arm: true }); run(s, L1, 90, { ...N, x: -1, arm: true });
  ok('Lichtung "Kiste ziehen": daneben ARM halten und weglaufen', done(L1, s, 'ziehen') && s.crate.x < L1.crate.x - 2, [s.crate.x, s.stations[1]]);
  s = at(L1, 11.2, 0); { let stage = 0; run(s, L1, 120, (i, g) => { if (g.p.ground && i > 10) return N; let jump = true; if (stage === 0 && i > 8 && g.p.vy < 1) { stage = 1; jump = false; } else if (stage === 1) stage = 2; else if (stage === 2 && g.p.vy < 0) jump = false; return { ...N, x: Math.max(-1, Math.min(1, 13 - g.p.x)), jump }; }); }
  const onTwig = s.p.on === 'zweig'; run(s, L1, 10, N); run(s, L1, 3, { ...N, y: -1, jump: true }); run(s, L1, 40, N);
  ok('Lichtung "Luftsprung und Zweig": hinauf mit Luftsprung, runter + Sprung fällt durch', onTwig && done(L1, s, 'luftsprung') && s.p.on === 'wiese', [onTwig, s.p.on, s.stations[2]]);
  s = at(L1, 24.4, 0); run(s, L1, 100, (i, g) => ({ ...N, x: Math.max(-1, Math.min(1, 26.8 - g.p.x)), jump: true }));
  ok('Lichtung "Federpflanze": darauf fallen und SPRUNG halten', done(L1, s, 'feder'), [s.stations[3], s.p.x, s.p.y]);
  s = at(L1, 34.5, 0); { let dir = 1, pressed = false; run(s, L1, 200, (i, g) => { const q = g.p; let jump; if (q.ground) { jump = !pressed; } else if (q.wall && q.vy < 4 && !pressed) { jump = true; dir = -q.wall; } else if (q.wall && q.vy < 4) jump = false; else jump = q.vy > 4; pressed = jump; return { ...N, x: dir, jump }; }); }
  ok('Lichtung "Wandsprung": zur Rinde halten, bei jeder Berührung neu drücken', done(L1, s, 'wand'), s.stations[4]);
  s = at(L1, 36.8, 9.5); { let hang = 0, leapt = false; run(s, L1, 200, (i, g) => { const q = g.p, ring = q.arm && q.arm.mode === 'ring'; hang = ring ? hang + 1 : 0; const now = ring && hang > 25 && q.arm.th > 0.4 && q.arm.w > 0.5; if (now) leapt = true; return { ...N, x: ring ? (q.vx >= 0 ? 1 : -1) : 1, arm: q.x > 38.2, jump: ring ? now : !leapt && q.x > 38 }; }); }
  ok('Lichtung "Schwingen": springen, ARM halten, vorn SPRUNG', done(L1, s, 'ring'), s.stations[5]);
  s = at(L1, 66, 11); { const f = doubleTap(1); run(s, L1, 80, f); }
  ok('Lichtung "Gleiten": abspringen, nochmal drücken und halten', done(L1, s, 'gleiten') && s.p.gliding, [s.p, s.stations[6]]);

  s = at(L2, 8, 0); run(s, L2, 130, (i, g) => ({ ...N, x: g.p.x < (g.p.vy > 0 && g.p.y > 5.7 ? 15.5 : 11.2) ? 1 : 0, jump: i < 18 || g.p.vy !== 0 }));
  ok('Pilzgrotte "Federpilz": SPRUNG halten, so kommt man auf den großen Pilzhut', done(L2, s, 'federpilz') && s.p.on === 'hutsims', [s.p.on, s.p.x, s.p.y]);
  for (const how of ['stomp', 'punch', 'run']) {
    s = at(L2, 33.5, 0);
    for (let i = 0; i < 600 && !s.foes[0] && !s.hits; i++) {
      const q = foeAt(L2.foes[0], s.tick), d = q.x - (s.p.x + C.PW / 2);
      const input = how === 'run' ? { ...N, x: 1 } : how === 'punch' ? { ...N, x: d > 2.6 ? 1 : 0, arm: d < 3 && d > 0.4 && i % 40 < 3 } : { ...N, x: d > 1.7 || !s.p.ground ? Math.max(-1, Math.min(1, (q.x + q.w / 2 - s.p.x) / 1)) : 0, jump: d < 2.2 && (s.p.ground ? i % 30 < 20 : s.p.vy > 0) };
      step(s, input, L2);
    }
    if (how === 'run') ok('Pilzgrotte "Murkel": hineinrennen kostet genau ein Licht', s.hits === 1 && s.light === 2 && !s.foes[0], [s.hits, s.light]);
    else ok('Pilzgrotte "Murkel": ' + (how === 'stomp' ? 'auf den Kopf springen' : 'mit ARM treffen') + ' vertreibt ihn', !!s.foes[0] && s.hits === 0 && done(L2, s, 'murkel') && s.events !== null, [s.foes[0], s.hits]);
  }
  s = at(L2, 53.5, 0); { let dir = 1, pressed = false; run(s, L2, 200, (i, g) => { const q = g.p; let jump; if (q.ground) { jump = !pressed; } else if (q.wall && q.vy < 4 && !pressed) { jump = true; dir = -q.wall; } else if (q.wall && q.vy < 4) jump = false; else jump = q.vy > 4; pressed = jump; return { ...N, x: dir, jump }; }); }
  ok('Pilzgrotte "Rindenschacht": Wandsprünge zählen', done(L2, s, 'schacht'), s.stations[2]);

  s = at(L3, 7.6, 0); { let stage = 0; run(s, L3, 170, (i, g) => { let jump = true; if (stage === 0 && i > 8 && g.p.vy < 3) { stage = 1; jump = false; } else if (stage === 1) stage = 2; return { ...N, x: g.p.x < 10.6 ? 0.7 : g.p.x > 11.2 ? -0.5 : 0, jump }; }); }
  ok('Windwipfel "Aufwind": hineinspringen, nochmal drücken und halten trägt hinauf', done(L3, s, 'aufwind') && s.p.y > 10, [s.p.y, s.stations[0]]);
  s = at(L3, 60, 5); { let hang = 0, leapt = false; run(s, L3, 220, (i, g) => { const q = g.p, ring = q.arm && q.arm.mode === 'ring'; hang = ring ? hang + 1 : 0; const now = ring && hang > 25 && q.arm.th > 0.4 && q.arm.w > 0.5; if (now) leapt = true; return { ...N, x: ring ? (q.vx >= 0 ? 1 : -1) : 1, arm: q.x > 60.4, jump: ring ? now : !leapt && q.x > 60.2 }; }); }
  ok('Windwipfel "Ringe": springen, ARM halten, vorn SPRUNG', done(L3, s, 'ringe'), [s.stations[1], s.p.x]);
  // Ohne Tat kein Haken
  for (const L of LEVELS) { const g = createGame(L); run(g, L, 600, N); ok(L.id + ': wer nur dasteht, schafft keine Station', g.stations.every((q) => !q.done)); }
}

console.log('Wegtipps stimmen mit dem Verhalten überein');
{
  // "Auf dem Pilz im Graben SPRUNG halten, dann trägt er dich hinüber"
  let s = at(L2, 20, 0); run(s, L2, 200, (i, g) => ({ ...N, x: g.p.x < 32 ? 1 : 0, jump: g.p.x > 21.6 && g.p.x < 31 }));
  ok('Grabenpilz: laufen und SPRUNG halten führt hinüber', s.p.ground && s.p.on === 'halle' && s.falls === 0, [s.p.x, s.p.on, s.falls]);
  // "Zurück nach oben: auf dem Pilz SPRUNG halten und am höchsten Punkt nochmal drücken"
  s = at(L2, 101.8, 2); { let bounced = false, stage = 0; run(s, L2, 360, (i, g) => { if (g.events.some((e) => e.type === 'bounce')) bounced = true; let jump = true; if (!bounced) jump = i > 2; else if (stage === 0 && g.p.vy < 1.5) { stage = 1; jump = false; } else if (g.p.ground) jump = false; return { ...N, x: bounced ? (g.p.y > 9.6 ? -1 : 0) : Math.max(-1, Math.min(1, (99.5 - g.p.x))), jump }; }); }
  ok('Steigpilz: SPRUNG halten, oben nochmal drücken bringt auf die Terrasse', s.p.on === 'terrasse', [s.p.x, s.p.y, s.p.on]);
  // "Der letzte Pilz hebt dich aufs Dach"
  s = at(L2, 113, 2); for (let i = 0; i < 300 && s.p.on !== 'dach'; i++) step(s, { ...N, x: Math.max(-1, Math.min(1, (s.p.y > 8.2 ? 119.5 : 115.8) - s.p.x)), jump: true }, L2);
  ok('Endpilz: hebt aufs Dach', s.p.on === 'dach', [s.p.x, s.p.y, s.p.on]);
  // Stachling: vor den Stacheln immer eine sichtbare Ankündigung von mindestens 0,8 s
  const f = L2.foes[2]; let warn = 0, shortest = 1e9, prevSpiky = false;
  for (let t = 0; t < SPIKE.PERIOD * 4; t++) { const q = foeAt(f, t); if (q.spiky && !prevSpiky && t > SPIKE.OUT) shortest = Math.min(shortest, warn); warn = q.warn ? warn + 1 : 0; prevSpiky = q.spiky; }
  ok('Stachling: zittert mindestens 0,8 s, bevor die Stacheln kommen', shortest >= 48, shortest);
  ok('Stachling: mindestens 2,5 s am Stück ohne Stacheln und ohne Zittern', SPIKE.WARN >= 150, SPIKE.WARN);
  ok('Hüpfling: duckt sich mindestens 0,5 s, bevor er springt', HOP.AIR - HOP.CROUCH >= 30);
  // "Sitzt er ruhig, triff ihn mit ARM oder spring ihm auf den Kopf" (mit 0,2 bis 0,4 s Reaktionszeit)
  {
    const h = L2.foes[3], rnd = seeded(9); let punchOk = 0, stompOk = 0, n = 0;
    for (let start = 0; start < HOP.PERIOD * 2; start += 5) for (const how of ['punch', 'stomp']) {
      const g = createGame(L2); g.tick = HOP.PERIOD * 2 + start; Object.assign(g.p, { x: 87.8, y: 9.5 }); run(g, L2, 2, N);
      const wait = 12 + Math.floor(rnd() * 12); let calm = 0, go = false, pressed = false;
      for (let i = 0; i < 900 && !g.foes[3] && !g.hits; i++) {
        const q = foeAt(h, g.tick), right = q.x > g.p.x, gap = right ? q.x - (g.p.x + C.PW / 2) : g.p.x - C.PW / 2 - (q.x + q.w), dir = right ? 1 : -1;
        calm = !q.air && !q.crouch && right && q.x > 93 ? calm + 1 : !q.air && !q.crouch && q.x < 92 ? calm + 1 : 0;
        if (calm > wait) go = true; if (q.air || q.crouch) go = go && gap < 2.5;
        let input = { ...N, x: g.p.x > 88 && !go ? -1 : 0 };
        if (go && how === 'punch') { const swing = gap < 3 && !g.p.arm && g.p.armCool === 0 && !pressed; pressed = swing; input = { ...N, x: gap > 2.6 ? dir : dir * 0.31, arm: swing }; if (gap <= 2.6 && !swing) input.x = 0; }
        else if (go) input = { ...N, x: g.p.ground && gap > 1.6 ? dir : Math.max(-1, Math.min(1, (q.x + q.w / 2 - g.p.x))), jump: gap < 2 && (g.p.ground ? i % 40 < 25 : g.p.vy > 0) };
        step(g, input, L2);
      }
      n += 0.5; if (g.foes[3] && !g.hits) { if (how === 'punch') punchOk++; else stompOk++; }
    }
    console.log('    Hüpfling ohne Treffer: mit Arm ' + Math.round(100 * punchOk / n) + ' %, von oben ' + Math.round(100 * stompOk / n) + ' %');
    ok('Hüpfling: mit Arm im ruhigen Moment fast immer ohne Treffer', punchOk / n >= 0.85, punchOk / n);
    ok('Hüpfling: von oben meist ohne Treffer', stompOk / n >= 0.6, stompOk / n);
  }
  // "Zurück nach oben: in den Aufwind links, Schirm öffnen und oben zum Stamm gleiten"
  const m = createPilot(L3); m.s = at(L3, 70.3, -2.2);
  let error = ''; try { m.go({ on: 'stamm', x: 63 }); } catch (e) { error = e.message; }
  ok('Nestchen: über den Aufwind zurück auf den Stamm', !error && m.events.some((e) => e.type === 'glide'), error);
  // "Unter dem ersten Ast fängt dich eine Moosbank auf" und "mit Sprung und Luftsprung zurück zur Astgabel"
  { let caught = 0, tries = 0; for (let d = 0; d < 300; d += 20) { const g = createGame(L3); g.tick = d; Object.assign(g.p, { x: 32.4, y: 2 }); run(g, L3, 2, N); run(g, L3, 150, (i, q) => ({ ...N, x: q.p.x < 33.6 && q.p.ground ? 1 : 0 })); tries++; if (!g.falls && (g.p.on === 'moosbank' || g.p.on === 'schaukelA')) caught++; }
    ok('Wer einfach vom ersten Ast läuft, landet auf Ast oder Moosbank, nie im Nichts', caught >= tries - 2, [caught, tries]);
    const g = at(L3, 35, -2); let stage = 0; run(g, L3, 150, (i, q) => { if (q.p.on === 'astgabel') return N; let jump = true; if (stage === 0 && i > 8 && q.p.vy < 1) { stage = 1; jump = false; } else if (stage === 1) stage = 2; return { ...N, x: q.p.y > 2.2 ? -1 : q.p.x < 34.4 ? 0.3 : -0.2, jump }; });
    ok('Von der Moosbank mit Luftsprung zurück zur Astgabel', g.p.on === 'astgabel', [g.p.x, g.p.y, g.p.on]); }
  // "Zurück geht es über die Aufwinde im Westen"
  ok('Gipfel: Rückweg nutzt die Aufwinde', (() => { const r = createPilot(L3); r.s = at(L3, 128, 8); const seen = new Set(); try { for (const w of BACK.windwipfel.slice(0, 3)) r.go(w); } catch (e) { return false; } return r.s.p.on === 'wipfel' && r.log.some((l) => l[2]); })());
}

console.log('Zeitfenster für Menschen (unperfekte Spieler)');
{
  // Ein einfacher Spieler: bis zur Kante, abspringen, am Scheitel nochmal drücken und halten, zur Mitte des Ziels lenken.
  // Sein Absprung kommt zu beliebiger Zeit (start) und mit unsauberem zweiten Druck (second).
  function hop(L, from, to, start, second, dir) {
    const area = (id, tick) => { const m = L.movers.find((q) => q.id === id); if (m) { const a = moverAt(m, tick); return { x: a.x, y: a.y, w: m.w }; } const b = L.solids.find((q) => q.id === id) || L.ledges.find((q) => q.id === id); return { x: b.x, y: b.h === undefined ? b.y : b.y + b.h, w: b.w }; };
    const s = createGame(L); s.tick = start; const a = area(from, start);
    Object.assign(s.p, { x: a.x + a.w / 2, y: a.y + 0.01, on: from });
    run(s, L, 2, N);
    let air = -1, stage = 0, jumped = false;
    for (let i = 0; i < 360; i++) {
      const q = s.p, f = area(from, s.tick), g = area(to, s.tick + 20);
      let x = 0, jump = false;
      const edge = dir > 0 ? f.x + f.w - 0.35 : f.x + 0.35;
      if (!jumped) { x = dir; if ((dir > 0 ? q.x >= edge - 0.25 : q.x <= edge + 0.25) || !q.ground) { jumped = true; jump = true; air = 0; } }
      else {
        air++; jump = true;
        if (stage === 0 && air >= second) { stage = 1; jump = false; } else if (stage === 1) stage = 2;
        x = Math.max(-1, Math.min(1, (g.x + g.w / 2 - q.x) / 1.2));
      }
      step(s, { ...N, x, jump }, L);
      if (s.p.ground && s.p.on === to) return true;
      if (s.p.dead || s.falls) return false;
    }
    return false;
  }
  const hops = [
    ['windwipfel', 'astgabel', 'schaukelA', 1], ['windwipfel', 'schaukelA', 'schaukelB', 1], ['windwipfel', 'schaukelB', 'schaukelC', 1], ['windwipfel', 'schaukelC', 'stamm', 1],
    ['windwipfel', 'stamm', 'schaukelC', -1], ['windwipfel', 'schaukelC', 'schaukelB', -1], ['windwipfel', 'schaukelB', 'schaukelA', -1], ['windwipfel', 'schaukelA', 'astgabel', -1]
  ];
  for (const [id, from, to, dir] of hops) {
    const L = levelById(id); let good = 0, total = 0, run_ = 0, longest = 0;
    const per = 3300;   // gemeinsame Wiederholung aller drei Äste
    for (let start = 0; start < per; start += 15) {
      // gut ist ein Zeitpunkt, wenn der Sprung auch mit schlampigem zweiten Druck gelingt (2 von 3)
      const n = [14, 22, 32].filter((second) => hop(L, from, to, start + 600, second, dir)).length;
      total += 3; good += n; if (n >= 2) { run_ += 15; longest = Math.max(longest, run_); } else run_ = 0;
    }
    console.log('    ' + from + ' -> ' + to + ': ' + Math.round(100 * good / total) + ' % der Versuche, längstes Fenster ' + r2(longest / HZ) + ' s');
    ok(from + ' -> ' + to + ': zu mindestens 60 % der Zeit machbar, Fenster mindestens 1 s', good / total >= 0.6 && longest >= 60, [good / total, longest]);
  }
  // Lichtung: Floß und Aufzug lassen reichlich Zeit
  const board = (L, id, x, y, target) => { let run_ = 0, longest = 0; const m = L.movers.find((q) => q.id === id); for (let start = 0; start < m.period * 2; start += 6) { const s = createGame(L); s.tick = start; Object.assign(s.p, { x, y }); run(s, L, 2, N); for (let i = 0; i < 60 && !(s.p.ground && s.p.on === id); i++) step(s, { ...N, x: Math.max(-1, Math.min(1, (target(moverAt(m, s.tick)) - s.p.x) / 1)), jump: i < 14 }, L); if (s.p.on === id) { run_ += 6; longest = Math.max(longest, run_); } else run_ = 0; } return longest; };
  const raft = board(L1, 'floss', 15.4, 0, (a) => a.x + 1.5), lift = board(L1, 'aufzug', 58.6, 0, (a) => a.x + 1.5);
  ok('Floß: Einsteigefenster mindestens 1 s', raft >= 60, raft); ok('Aufzug: Einsteigefenster mindestens 1 s', lift >= 60, lift);
  // Ringe im Windwipfel: wie lange nach Schwungbeginn führt SPRUNG zum nächsten Ring?
  const ringWindow = (L, from, at_, want) => {
    const s = createGame(L); Object.assign(s.p, at_); run(s, L, 2, N);
    let i = 0; while (!(s.p.arm && s.p.arm.mode === 'ring') && i++ < 90) step(s, { ...N, x: 1, arm: true, jump: i < 20 }, L);
    let run_ = 0, longest = 0;
    for (let k = 0; k < 240; k++) {
      const g = structuredClone(s); let hit_ = false;
      if (g.p.arm && g.p.arm.mode === 'ring') for (let t = 0; t < 100 && !hit_ && !g.p.dead; t++) { step(g, { ...N, x: 1, arm: t > 1, jump: t === 0 }, L); hit_ = want(g); }
      if (hit_) { run_++; longest = Math.max(longest, run_); } else run_ = 0;
      step(s, { ...N, x: s.p.vx >= 0 ? 1 : -1, arm: true }, L);
    }
    return longest;
  };
  const ring1 = ringWindow(L3, 0, { x: 60.4, y: 5 }, (g) => g.p.arm && g.p.arm.ring === 1);
  console.log('    Ring-Fenster Übungsring -> Ring A: ' + ring1 + ' Takte');
  ok('Ringe: Absprungfenster zum nächsten Ring mindestens 0,2 s', ring1 >= 12, ring1);
  // Sporenbalkon: wie lange darf man mit dem Luftsprung oben warten?
  let run_ = 0, longest = 0;
  for (let press = 5; press < 70; press++) {
    const s = createGame(L2); Object.assign(s.p, { x: 80.3, y: 7.5, ground: false, on: '', vy: -3, air: 0 }); s.prev.jump = true;
    let since = -1;
    for (let t = 0; t < 200 && s.p.on !== 'sporenbalkon' && !s.p.dead; t++) { if (since >= 0) since++; const jump = since !== press - 1; step(s, { ...N, x: since >= press ? (s.p.x > 77 ? -1 : 0) : 0, jump }, L2); if (since < 0 && s.events.some((e) => e.type === 'bounce')) since = 0; }
    if (s.p.on === 'sporenbalkon') { run_++; longest = Math.max(longest, run_); } else run_ = 0;
  }
  ok('Sporenbalkon (Versteck): Fenster für den Luftsprung mindestens 0,25 s', longest >= 15, longest);
}

console.log('Gegner');
{
  // Drei Treffer: zurück zum Lichtpunkt, Samen bleiben, Vertriebene bleiben weg
  const s = at(L2, 34, 0); s.cp = 1; s.got[7] = true; s.count = 1; s.foes[1] = 1;
  let hits = 0;
  for (let i = 0; i < 1500 && !s.downs; i++) { const f = foeAt(L2.foes[0], s.tick); step(s, { ...N, x: Math.sign(f.x + f.w / 2 - s.p.x) }, L2); if (s.events.some((e) => e.type === 'hurt')) hits++; }
  ok('Jeder Treffer kostet ein Licht, nach dem dritten geht die Laterne aus', s.downs === 1 && hits === 3 && s.light === 0, [s.downs, hits, s.light]);
  run(s, L2, 60, N);
  ok('Danach am Lichtpunkt mit vollem Licht, Samen und Vertriebene bleiben', Math.abs(s.p.x - L2.checkpoints[1].x) < 0.1 && s.light === 3 && s.got[7] && s.count === 1 && s.foes[1] === 1, [s.p.x, s.light, s.count]);
  const p = at(L2, 36, 0); for (let i = 0; i < 400 && p.hits < 1; i++) step(p, { ...N, x: 1 }, L2); const light = p.light; run(p, L2, 60, N);
  ok('Nach einem Treffer schützt eine kurze Pause vor dem nächsten', p.light === light && light === 2, [p.light, p.hits]);
  // Stacheln: Schlag prallt ab, Sprung darauf tut weh
  const spikyTick = (() => { for (let t = SPIKE.OUT; ; t++) if (foeAt(L2.foes[2], t).spiky) return t; })();
  const q = createGame(L2); q.tick = spikyTick; const f = foeAt(L2.foes[2], q.tick + 6); Object.assign(q.p, { x: f.x - 2, y: 9.5 }); step(q, { ...N, x: 0.31, arm: true }, L2); let clank = false; for (let i = 0; i < 20; i++) { step(q, N, L2); clank = clank || q.events.some((e) => e.type === 'clank'); }
  ok('Ausgefahrene Stacheln: der Arm prallt ab, der Stachling bleibt', clank && !q.foes[2], [clank, q.foes[2]]);
  const j = createGame(L2); j.tick = spikyTick; const g = foeAt(L2.foes[2], j.tick + 8); Object.assign(j.p, { x: g.x + g.w / 2, y: 11.6, ground: false, on: '', vy: -4 }); run(j, L2, 30, N);
  ok('Auf die Stacheln springen tut weh', j.hits === 1 && !j.foes[2], [j.hits, j.foes[2]]);
  // Dauerdrücken ist nicht die beste Spielweise: am Stachling wird ein Hämmerer getroffen, ein Aufmerksamer nicht
  const duel = (policy) => {
    let wins = 0, clean = 0, n = 0;
    for (let start = 0; start < SPIKE.PERIOD * 4; start += 11) {
      const d = createGame(L2); d.tick = start; Object.assign(d.p, { x: 58.6, y: 9.5 }); run(d, L2, 2, N); d.p.inv = 0; d.hits = 0;
      const mem = { n };
      for (let i = 0; i < 900 && !d.foes[2] && !d.downs; i++) step(d, policy(d, i, mem), L2);
      n++; if (d.foes[2]) wins++; if (d.foes[2] && !d.hits) clean++;
    }
    return { wins: wins / n, clean: clean / n };
  };
  const masher = duel((d, i) => ({ ...N, x: 1, arm: i % 2 === 0 }));
  const jumper = duel((d, i) => ({ ...N, x: 1, jump: i % 2 === 0 }));
  // Der Aufmerksame wartet, bis die Stacheln eingezogen sind (mit 0,3 s Reaktionszeit), und schlägt dann einmal
  const rnd = seeded(5);
  const careful = duel((d, i, mem) => {
    const f = foeAt(L2.foes[2], d.tick), gap = f.x - (d.p.x + C.PW / 2);
    mem.calm = !f.spiky && !f.warn ? (mem.calm || 0) + 1 : 0;
    if (mem.wait === undefined) mem.wait = 14 + Math.floor(rnd() * 12);
    if (mem.calm > mem.wait) { const swing = gap < 3.1 && gap > 0 && d.p.armCool === 0 && !d.p.arm && !mem.last; mem.last = swing; return { ...N, x: gap > 2.7 ? 1 : gap < 1 ? -1 : 0.31 * 0, arm: swing }; }
    return { ...N, x: gap < 3.4 ? -1 : gap > 4.2 ? 1 : 0 };
  });
  console.log('    Stachling ohne Treffer besiegt: aufmerksam ' + Math.round(careful.clean * 100) + ' %, Armhämmern ' + Math.round(masher.clean * 100) + ' %, Sprunghämmern ' + Math.round(jumper.clean * 100) + ' %');
  ok('Aufmerksam und mit Reaktionszeit klappt es fast immer ohne Treffer', careful.clean >= 0.9, careful);
  ok('Armtaste hämmern ist deutlich schlechter', masher.clean <= careful.clean - 0.25, masher);
  ok('Sprungtaste hämmern ist deutlich schlechter', jumper.clean <= careful.clean - 0.25, jumper);
  const w = at(L1, 6.1, 0); let punches = 0; for (let i = 0; i < 200; i++) { step(w, { ...N, arm: i % 2 === 0 }, L1); punches += w.events.filter((e) => e.type === 'punch').length; }
  const miss = at(L1, 14, 0); let air = 0; for (let i = 0; i < 200; i++) { step(miss, { ...N, arm: i % 2 === 0 }, L1); air += miss.events.filter((e) => e.type === 'punch').length; }
  ok('Nach einem Schlag ins Leere kurze Pause (höchstens 2 Schläge je Sekunde)', air <= 7 && punches > air, [air, punches]);
  const early = at(L1, 14, 0); step(early, { ...N, arm: true }, L1); run(early, L1, 25, N); step(early, { ...N, arm: true }, L1); let second = false; for (let i = 0; i < 12; i++) { step(early, N, L1); second = second || early.events.some((e) => e.type === 'punch'); }
  ok('Ein knapp zu früher zweiter Druck wird gemerkt', second);
}

console.log('Spielstand');
{
  const p = readProgress(null, LEVELS, 0);
  ok('Neu: nur Level 1 offen, alles leer', unlocked(p, LEVELS, 0) && !unlocked(p, LEVELS, 1) && !unlocked(p, LEVELS, 2) && summary(p, L1).seeds === 0 && summary(p, L1).best === 0);
  const junk = [42, 'x', [], {}, { v: 2 }, { v: 1, levels: [] }, { v: 1, levels: { lichtung: 5, pilzgrotte: { got: 'ja', done: 'ja', best: -3 } } }, { v: 1, levels: { lichtung: { got: [1, 2], done: 1, best: '12' } } }];
  ok('Kaputte Speicherwerte werden verworfen', junk.every((j) => { const q = readProgress(j, LEVELS, 'abc'); return !unlocked(q, LEVELS, 1) && LEVELS.every((l) => summary(q, l).seeds === 0 && summary(q, l).best === 0 && q.levels[l.id].got.length === l.seeds.length); }));
  const old = readProgress(null, LEVELS, 61.5);
  ok('Alte Bestzeit der Bewegungsprobe: Lichtung geschafft, Level 2 offen', summary(old, L1).best === 61.5 && summary(old, L1).done && summary(old, L1).seeds === 26 && unlocked(old, LEVELS, 1) && !unlocked(old, LEVELS, 2), summary(old, L1));
  const s = runs.lichtung.s, q = readProgress(null, LEVELS);
  ok('Geschaffter Lauf: Bestzeit, Samen, nächstes Level offen', record(q, L1, s, true) && summary(q, L1).best === s.finishTime && unlocked(q, LEVELS, 1) && !unlocked(q, LEVELS, 2));
  ok('Langsamerer Lauf und Reisehilfe ändern die Bestzeit nicht', !record(q, L1, { ...s, finishTime: s.finishTime + 5 }, true) && !record(q, L1, { ...s, finishTime: 1 }, false) && summary(q, L1).best === s.finishTime);
  ok('Speichern und Laden ergibt dasselbe', JSON.stringify(readProgress(JSON.parse(JSON.stringify(q)), LEVELS)) === JSON.stringify(q));
  const mid = createGame(L2); mid.got[0] = mid.got[7] = true; mid.count = 2; mid.cp = 1; mid.time = 33.5; mid.foes[0] = 200; mid.stations[0].done = true;
  const back = applyRun(createGame(L2), L2, readRun(JSON.parse(JSON.stringify(packRun(mid))), L2)); respawn(back, L2);
  ok('Angefangener Lauf: Samen, Lichtpunkt, Zeit, Vertriebene und Stationen kommen zurück', back.count === 2 && back.cp === 1 && back.time === 33.5 && !!back.foes[0] && !back.foes[1] && back.stations[0].done && back.p.x === L2.checkpoints[1].x, back);
  ok('Kaputte oder leere Läufe werden verworfen', [null, 3, {}, { got: [] }, { got: L2.seeds.map(() => false) }, { got: L2.seeds.map(() => true) }].every((v) => readRun(v, L2) === null));
  const odd = readRun({ got: L2.seeds.map((v, i) => i === 0), cp: 99, time: 'x', foes: 'a' }, L2);
  ok('Unsinnige Einzelwerte im Lauf werden ersetzt', odd && odd.cp === 0 && odd.time === 0 && odd.foes.every((v) => !v), odd);
}

console.log('Zufallsläufe: nie durch Boden oder Wände, nie außerhalb');
for (const L of [L2, L3]) {
  const rnd = seeded(12345 + L.seeds.length), E = 1e-5;
  const over = (a, b) => a.x < b.x + b.w - E && a.x + a.w > b.x + E && a.y < b.y + b.h - E && a.y + a.h > b.y + E;
  const starts = [...L.checkpoints, ...surfaces(L), ...L.winds.map((w) => ({ x: w.x + w.w / 2, y: Math.max(1, w.y + w.h / 2) })), ...L.rings.map((r) => ({ x: r.x - 2, y: r.y - 3 })), ...(L.foes || []).map((f) => ({ x: f.x0 - 2, y: f.y }))]
    .filter((p) => !L.solids.some((b) => over({ x: p.x - C.PW / 2, y: p.y, w: C.PW, h: C.PH }, b)));
  const counts = {}, bad = []; let ticks = 0, outside = 0, dead = 0;
  const RUNS = 700, LEN = 1500;
  for (let r = 0; r < RUNS && bad.length < 5; r++) {
    const s = createGame(L), st = starts[r % starts.length]; Object.assign(s.p, { x: st.x, y: st.y }); s.tick = r * 7;
    let input = { ...N }, hold = 0; const lean = r % 2 ? 1 : -1;
    for (let t = 0; t < LEN; t++) {
      if (hold-- <= 0) { hold = 1 + Math.floor(rnd() * (rnd() < 0.2 ? 90 : 18)); const q = rnd(); input = { x: q < 0.4 ? lean : q < 0.65 ? -lean : q < 0.8 ? 0 : rnd() * 2 - 1, y: rnd() < 0.2 ? -1 : rnd() < 0.25 ? 1 : 0, jump: rnd() < 0.55, arm: rnd() < 0.3 }; }
      const a = playerBox(s.p), was = s.p.dead;
      step(s, input, L); ticks++;
      for (const e of s.events) counts[e.type] = (counts[e.type] || 0) + 1;
      if (was || s.p.dead || s.events.some((e) => e.type === 'respawn')) continue;
      const b = playerBox(s.p), why = (what, other) => bad.push({ run: r, t, what, other, x: r2(s.p.x), y: r2(s.p.y) });
      for (const w of L.solids) {
        if (over(b, w)) why('in', w.id);
        const sideX = (o) => o.x < w.x + w.w - E && o.x + o.w > w.x + E, sideY = (o) => o.y < w.y + w.h - E && o.y + o.h > w.y + E;
        if (sideX(a) && sideX(b) && ((a.y >= w.y + w.h - E && b.y < w.y + w.h - E) || (a.y + a.h <= w.y + E && b.y + b.h > w.y + E))) why('senkrecht durch', w.id);
        if (sideY(a) && sideY(b) && ((a.x >= w.x + w.w - E && b.x < w.x + w.w - E) || (a.x + a.w <= w.x + E && b.x + b.w > w.x + E))) why('waagerecht durch', w.id);
      }
      if (Math.abs(b.x - a.x) > 0.75 || Math.abs(b.y - a.y) > 0.75) why('Sprung in der Position', [r2(b.x - a.x), r2(b.y - a.y)]);
      if (s.p.x < L.minX || s.p.x > L.maxX || s.p.y > 40) outside++;
      if (!Number.isFinite(s.p.x + s.p.y + s.p.vx + s.p.vy) || s.light < 0 || s.light > 3) why('ungültiger Wert', s.light);
    }
    dead += s.falls + s.downs;
  }
  console.log('    ' + L.id + ': ' + ticks + ' Takte, ' + dead + ' Rücksetzungen; ' + ['jump', 'airjump', 'walljump', 'glide', 'bounce', 'grab', 'defeat', 'hurt', 'down', 'drop'].filter((k) => counts[k]).map((k) => k + ' ' + counts[k]).join(', '));
  ok(L.id + ': ' + RUNS + ' Läufe, nie in oder durch Boden und Wände', ticks === RUNS * LEN && !bad.length, bad);
  ok(L.id + ': nie außerhalb des Levels', outside === 0, outside);
  const must = L === L2 ? ['jump', 'airjump', 'walljump', 'glide', 'bounce', 'defeat', 'hurt', 'down', 'fall', 'drop'] : ['jump', 'airjump', 'glide', 'grab', 'updraft', 'fall'];
  ok(L.id + ': Zufallsläufe haben alle Mechaniken ausgelöst', must.every((k) => counts[k] > 0), counts);
}

console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
