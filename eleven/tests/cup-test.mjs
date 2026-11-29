// Weltturnier und Kader ohne Grafik.   node tests/cup-test.mjs
import { createCup, playRound, simulate, simulateRest, shootout, table, userMatch, alive, winnerOf, serialize, load, groupOf, overall, finished } from '../src/tournament.js';
import { NATIONS, CLUBS, POSITIONS, pickKits, colorGap, CLASH, byCode } from '../src/teams.js';
import { checkSquad, loadSquads, importText, exportText, squadOf, cleanName } from '../src/squads.js';
import { flagSvg } from '../src/flags.js';

let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 300) : '')); } };

console.log('Mannschaften');
{
  ok('32 Länder mit eigenem Kürzel und Namen', NATIONS.length === 32 && new Set(NATIONS.map((t) => t.code)).size === 32 && new Set(NATIONS.map((t) => t.name)).size === 32 && NATIONS.every((t) => /^[A-Z]{3}$/.test(t.code)));
  const bad = [...NATIONS, ...CLUBS].map((t) => [t.code, checkSquad(t.players)]).filter(([, e]) => e);
  ok('jeder Kader hat elf gültige, eindeutige Namen und Nummern', !bad.length && POSITIONS.length === 11, bad);
  const all = NATIONS.flatMap((t) => t.players.map((p) => p.n.toLowerCase()));
  ok('auch über alle Länder hinweg kein Name doppelt (' + all.length + ')', new Set(all).size === all.length);
  ok('Stärken liegen zwischen 55 und 95', NATIONS.every((t) => Object.values(t.str).every((v) => v >= 55 && v <= 95)));
  ok('jedes Land hat eine gezeichnete Flagge', NATIONS.every((t) => { const s = flagSvg(t); return s.startsWith('<svg') && /<(rect|polygon)/.test(s) && !/undefined|NaN|href/.test(s); }));
  ok('Flaggen sind verschieden', new Set(NATIONS.map((t) => flagSvg(t).replace(/aria-label="[^"]*"/, ''))).size === 32);
  const clash = []; for (const a of NATIONS) for (const b of NATIONS) if (a !== b) { const [x, y] = pickKits(a, b); if (colorGap(x.shirt, y.shirt) < CLASH || [x.gk, y.gk].some((g) => g === x.shirt || g === y.shirt) || x.gk === y.gk) clash.push([a.code, b.code]); }
  ok('keine Paarung mit verwechselbaren Trikots (992 Paarungen)', !clash.length, clash.slice(0, 5));
}

console.log('Turnier');
{
  let bad = [], champs = new Map(), etSeen = 0, penSeen = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const c = createCup({ team: NATIONS[seed % 32].code, seed });
    simulateRest(c);
    const games = c.games.flat();
    if (!finished(c) || c.games.length !== 7 || games.length !== 63 || !games.every((m) => m.done)) bad.push([seed, 'unvollständig']);
    if (games.slice(48).some((m) => !winnerOf(m))) bad.push([seed, 'K.-o. ohne Sieger']);
    if (c.groups.some((g) => g.length !== 4)) bad.push([seed, 'Gruppen']);
    for (const m of games) { if (m.et) etSeen++; if (m.pa !== null) penSeen++; }
    champs.set(c.champion, (champs.get(c.champion) || 0) + 1);
    if (!load(serialize(c))) bad.push([seed, 'Endstand lässt sich nicht laden']);
  }
  ok('400 Turniere laufen bis zum Titelträger', !bad.length, bad.slice(0, 5));
  ok('Verlängerung und Elfmeterschießen kommen vor', etSeen > 200 && penSeen > 80, [etSeen, penSeen]);
  const order = NATIONS.map((t) => t.code).sort((a, b) => overall(b) - overall(a)), sum = (l) => l.reduce((s, k) => s + (champs.get(k) || 0), 0);
  ok('starke Länder gewinnen deutlich öfter (beste 8: ' + sum(order.slice(0, 8)) + ', schwächste 8: ' + sum(order.slice(-8)) + ' von 400)', sum(order.slice(0, 8)) > 200 && sum(order.slice(-8)) < 30);
  ok('trotzdem verschiedene Sieger (' + champs.size + ')', champs.size >= 8);
  const a = createCup({ team: 'GER', seed: 5 }), b = createCup({ team: 'GER', seed: 5 }); simulateRest(a); simulateRest(b);
  ok('gleicher Startwert, gleiches Turnier', serialize(a) === serialize(b));
  ok('jede Gruppe hat eine Mannschaft aus jedem Stärketopf', createCup({ seed: 9 }).groups.every((g) => g.map((k) => Math.floor(NATIONS.map((t) => t.code).sort((x, y) => overall(y) - overall(x) || (x < y ? -1 : 1)).indexOf(k) / 8)).sort().join() === '0,1,2,3'));
}

console.log('Tabelle und Gleichstand');
{
  const c = createCup({ team: 'GER', seed: 3 }), g = c.groups[0], set = (a, b, ga, gb) => { const m = c.games.flat().find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a)); const flip = m.a !== a; Object.assign(m, { ga: flip ? gb : ga, gb: flip ? ga : gb, done: true }); };
  const [A, B, C, D] = g;
  set(A, B, 2, 0); set(A, C, 1, 0); set(A, D, 3, 0); set(B, C, 1, 1); set(B, D, 2, 0); set(C, D, 0, 0);
  let t = table(c, 0);
  ok('Punkte, Spiele und Tore stimmen', t[0].code === A && t[0].pts === 9 && t[0].gd === 6 && t[0].p === 3 && t.reduce((s, r) => s + r.gd, 0) === 0, t);
  ok('Reihenfolge nach Punkten', t[1].code === B && t[3].code === D, t.map((r) => [r.code, r.pts]));
  // B und C punktgleich: Tordifferenz entscheidet
  set(A, B, 0, 0); set(A, C, 0, 0); set(A, D, 0, 0); set(B, C, 0, 0); set(B, D, 3, 0); set(C, D, 1, 0); t = table(c, 0);
  ok('bei gleichen Punkten die Tordifferenz', t[0].code === B && t[1].code === C, t.map((r) => [r.code, r.pts, r.gd]));
  // gleiche Differenz: mehr Tore
  set(B, D, 3, 2); set(C, D, 1, 0); t = table(c, 0); ok('dann die erzielten Tore', t[0].code === B && t[1].code === C, t.map((r) => [r.code, r.gd, r.gf]));
  // alles gleich bis auf den direkten Vergleich
  set(A, B, 0, 1); set(A, C, 2, 0); set(A, D, 1, 0); set(B, C, 0, 1); set(B, D, 1, 0); set(C, D, 1, 0);
  set(A, B, 1, 0); set(B, C, 2, 0); set(C, A, 1, 0); set(A, D, 1, 0); set(B, D, 1, 0); set(C, D, 2, 1); t = table(c, 0);
  ok('Dreiervergleich bleibt eindeutig', t.slice(0, 3).map((r) => r.pts).join() === '6,6,6' && t[3].code === D, t.map((r) => [r.code, r.pts, r.gd, r.gf]));
  set(A, B, 1, 0); set(A, C, 0, 1); set(A, D, 2, 0); set(B, C, 2, 0); set(B, D, 1, 0); set(C, D, 1, 0);
  // A: 6 Punkte, +2, 3 Tore; B: 6, +2, 3 -> direkter Vergleich A vor B
  t = table(c, 0); const ia = t.findIndex((r) => r.code === A), ib = t.findIndex((r) => r.code === B);
  ok('völliger Gleichstand: direkter Vergleich', t[ia].pts === t[ib].pts && t[ia].gd === t[ib].gd && t[ia].gf === t[ib].gf && ia < ib, t.map((r) => [r.code, r.pts, r.gd, r.gf]));
  for (const x of g) for (const y of g) if (x < y) set(x, y, 0, 0);
  t = table(c, 0); ok('sonst entscheidet das Los', t.map((r) => r.code).join() === g.slice().sort((x, y) => c.lot[x] - c.lot[y]).join());
}

console.log('Elfmeterschießen (Berechnung)');
{
  const c = createCup({ seed: 8 }); let bad = 0, long = 0;
  for (let k = 0; k < 20000; k++) { const [a, b] = shootout(c, NATIONS[k % 32].code, NATIONS[(k + 7) % 32].code); if (a === b || a < 0 || b < 0 || a > 40) bad++; if (Math.max(a, b) > 5) long++; }
  ok('20000 Elfmeterschießen enden mit einem Sieger', bad === 0 && long > 100, [bad, long]);
}

console.log('Eigene Spiele, Speichern und Laden');
{
  const c = createCup({ team: 'GHA', seed: 11, level: 'hard', len: 120 });
  ok('eigenes Spiel am ersten Spieltag', !!userMatch(c) && [userMatch(c).a, userMatch(c).b].includes('GHA') && c.len === 120 && c.level === 'hard');
  const m = userMatch(c), opp = m.a === 'GHA' ? m.b : m.a; playRound(c, { gf: 4, ga: 1 });
  ok('Ergebnis aus eigener Sicht richtig eingetragen', table(c, groupOf(c, 'GHA')).find((r) => r.code === 'GHA').gf === 4 && winnerOf(m) === 'GHA' && opp !== 'GHA');
  ok('andere Spiele der Runde sind berechnet, nächster Spieltag offen', c.round === 1 && c.games[0].every((x) => x.done) && c.games[1].every((x) => !x.done));
  const copy = load(serialize(c)); ok('mitten drin speichern und laden', !!copy && serialize(copy) === serialize(c));
  playRound(c, { gf: 3, ga: 0 }); playRound(copy, { gf: 3, ga: 0 }); ok('nach dem Laden geht es genauso weiter', serialize(copy) === serialize(c));
  playRound(c, { gf: 3, ga: 0 }); ok('Gruppensieger steht im Achtelfinale', c.round === 3 && alive(c) && !!userMatch(c) && !!load(serialize(c)));
  ok('K.-o. ohne Sieger wird nicht angenommen', playRound(c, { gf: 1, ga: 1 }) === false && c.round === 3 && !userMatch(c).done);
  ok('K.-o. mit Elfmetern', playRound(c, { gf: 1, ga: 1, et: true, pf: 5, pa: 4 }) && c.round === 4 && alive(c));
  playRound(c, { gf: 0, ga: 2 }); ok('verloren: ausgeschieden', !alive(c) && !userMatch(c));
  simulateRest(c); ok('Rest wird zu Ende gerechnet', finished(c) && c.champion !== 'GHA' && !!load(serialize(c)));
  const win = createCup({ team: 'CAN', seed: 4 }); while (!finished(win)) playRound(win, { gf: 2, ga: 0 }); ok('sieben eigene Siege: Titel', win.champion === 'CAN' && alive(win));
  const good = () => JSON.parse(serialize(createCup({ seed: 2 })));
  const junk = [null, '', 'x', '{}', '[]', 'null', '{"v":1}', '123'];
  const broken = (fn) => { const d = good(); fn(d); junk.push(JSON.stringify(d)); };
  broken((d) => { d.v = 2; }); broken((d) => { d.team = 'XXX'; }); broken((d) => { d.level = 'gott'; }); broken((d) => { d.len = 5; }); broken((d) => { d.round = 9; }); broken((d) => { d.round = 3; }); broken((d) => { d.groups[0][0] = d.groups[1][0]; }); broken((d) => { d.groups.pop(); }); broken((d) => { delete d.lot; });
  broken((d) => { d.games[0].pop(); }); broken((d) => { d.games[0][0].a = '<b>'; }); broken((d) => { d.games[0][0].ga = -1; }); broken((d) => { d.games[0][0].done = true; }); broken((d) => { d.games[1] = null; }); broken((d) => { d.champion = 'GER'; });
  const leaked = junk.filter((j) => load(j) !== null);
  ok(junk.length + ' kaputte Spielstände werden abgelehnt', !leaked.length, leaked.slice(0, 1));
}

console.log('Kader-Editor');
{
  const text = exportText({}); const back = importText(text);
  ok('Ausgeben und wieder Einlesen aller 32 Kader', !back.error && Object.keys(back.squads).length === 32 && JSON.stringify(back.squads.GER) === JSON.stringify(byCode('GER').players), back.error);
  const own = byCode('GER').players.map((p, i) => ({ n: 'Eigen ' + 'ABCDEFGHIJK'[i], num: 12 + i }));
  const one = importText(exportText({ GER: own }, ['GER']));
  ok('eigene Namen und Nummern bleiben erhalten', !one.error && one.squads.GER[0].n === 'Eigen A' && one.squads.GER[10].num === 22);
  ok('eigener Kader ersetzt den mitgelieferten, andere bleiben', squadOf(one.squads, 'GER')[0].n === 'Eigen A' && squadOf(one.squads, 'FRA') === byCode('FRA').players && byCode('GER').players[0].n !== 'Eigen A');
  const line = exportText({}, ['GER']).split('\n').slice(1, 12);
  const junk = ['', '   ', 'hallo', '<script>alert(1)</script>', '{"GER":[]}', 'XXX;1;Name', 'GER;1;Nur einer', line.concat('GER;12;Zwölfter').join('\n'),
    line.map((l, i) => (i === 3 ? 'GER;200;Zu hoch' : l)).join('\n'), line.map((l, i) => (i === 3 ? 'GER;0;Null' : l)).join('\n'), line.map((l, i) => (i === 3 ? 'GER;1;Doppelte Nummer' : l)).join('\n'),
    line.map((l, i) => (i === 3 ? line[2].replace(';3;', ';4;') : l)).join('\n'), line.map((l, i) => (i === 3 ? 'GER;4;<img src=x>' : l)).join('\n'), line.map((l, i) => (i === 3 ? 'GER;4;' : l)).join('\n'),
    line.map((l, i) => (i === 3 ? 'GER;4;Ein viel zu langer Spielername' : l)).join('\n'), line.map((l, i) => (i === 3 ? 'GER;vier;Name' : l)).join('\n'), 'x'.repeat(70000), null, 5, {}];
  const leaked = junk.filter((j) => { try { return !importText(j).error; } catch (e) { return true; } });
  ok(junk.length + ' unbrauchbare Texte werden abgelehnt', !leaked.length, leaked.slice(0, 2));
  ok('gespeicherter Unsinn wird verworfen', [null, 'x', '[]', '{"GER":5}', '{"GER":[{"n":"a","num":1}]}', '{"__proto__":{"a":1}}'].every((j) => Object.keys(loadSquads(j)).length === 0) && Object.keys(loadSquads(JSON.stringify({ GER: own }))).join() === 'GER');
  ok('Leerzeichen werden aufgeräumt', cleanName('  Zwei   Teile ') === 'Zwei Teile');
}

console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
