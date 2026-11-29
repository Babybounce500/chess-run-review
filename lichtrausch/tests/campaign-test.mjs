// Kampagne komplett durchspielen (mit echten Einnahmen und Aufrüstung), faules Gas verliert die schweren Rennen.
import { EVENTS, CHAPTERS, CHARACTERS, UPGRADES, COSTS, raceConfig, applyResult, buyUpgrade, isUnlocked, nextEvent, totalMedals, unlockedTracks, playerStats, COLORS } from '../src/campaign.js';
import { createRace } from '../src/race.js';
import { freshProgress, createStore, sanitize } from '../src/save.js';
import { TRACKS } from '../src/tracks.js';
import { proBot, lazyBot, runRace } from './bots.mjs';

let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 900) : '')); } };

console.log('Aufbau');
ok('6 Kapitel mit je mindestens 3 Ereignissen, ' + EVENTS.length + ' insgesamt', CHAPTERS.length === 6 && CHAPTERS.every((c) => EVENTS.filter((e) => e.chapter === c.id).length >= 3));
ok('jedes Ereignis hat Gespräche vorher und nachher mit bekannten Figuren', EVENTS.every((e) => [...e.intro, ...e.outro].length >= 2 && [...e.intro, ...e.outro].every(([w, t]) => CHARACTERS[w] && t.length > 3 && t.length < 200)));
ok('alle Strecken und Gegner gibt es', EVENTS.every((e) => TRACKS.some((t) => t.id === e.track && !!t.arena === (e.mode === 'arena')) && (e.foes || []).every(([c]) => CHARACTERS[c] && CHARACTERS[c].persona)));
ok('alle Modi, Bossrennen in mindestens 4 Kapiteln, ein Finale', new Set(EVENTS.map((e) => e.mode)).size === 6 && new Set(EVENTS.filter((e) => e.boss).map((e) => e.chapter)).size >= 4 && EVENTS.filter((e) => e.final).length === 1);
ok('alle 7 Kampagnenstrecken kommen vor', TRACKS.filter((t) => !t.arena && !t.open).every((t) => EVENTS.some((e) => e.track === t.id)));
{
  const p = freshProgress();
  ok('am Anfang nur das erste Ereignis offen', EVENTS.filter((e) => isUnlocked(p, e.id)).length === 1 && unlockedTracks(p).has('hafen') && !unlockedTracks(p).has('kern'));
  applyResult(p, EVENTS[0], { won: false, medal: 0 });
  ok('Niederlage schaltet nichts frei, gibt Trostfunken', !isUnlocked(p, EVENTS[1].id) && p.credits > 0);
  const a = applyResult(p, EVENTS[0], { won: true, medal: 1 }), c1 = p.credits, b = applyResult(p, EVENTS[0], { won: true, medal: 3 }), d = applyResult(p, EVENTS[0], { won: true, medal: 1 });
  ok('Medaillen verbessern sich, nie schlechter, Wiederholen zahlt wenig', a.first && b.improved && !d.improved && p.medals.k1a === 3 && d.credits < a.credits && c1 > a.credits - 1);
  p.credits = 10000;
  let n = 0; for (const u of UPGRADES) while (buyUpgrade(p, u.id)) n++;
  ok('Aufrüsten: 3 Stufen je Teil, kostet Funken, verbessert Werte', n === UPGRADES.length * 3 && p.credits === 10000 - UPGRADES.length * COSTS.reduce((x, y) => x + y) && playerStats(p.upgrades).top > playerStats({}).top && !buyUpgrade(p, 'antrieb') && !buyUpgrade(p, 'quatsch'));
}

console.log('\nDurchspielen mit gutem Fahrer');
const progress = freshProgress();
const shop = ['antrieb', 'haftung', 'zelle', 'schub', 'antrieb', 'haftung', 'zelle', 'schub', 'antrieb', 'haftung', 'schub', 'zelle', 'schild', 'schild', 'schild'];
const log = []; let attempts = 0, stuck = null;
for (const ev of EVENTS) {
  if (!isUnlocked(progress, ev.id)) { stuck = ev.id + ' gesperrt'; break; }
  let won = false, tries = 0;
  while (!won && tries < 10) {
    tries++; attempts++;
    const race = createRace(raceConfig(ev, progress, null, tries * 7 + ev.chapter));
    const r = runRace(race, proBot(tries % 2 ? 'ace' : 'daredevil'), 420);
    if (!r) { stuck = ev.id + ' endet nicht'; break; }
    won = r.won; applyResult(progress, ev, r);
    while (shop.length && buyUpgrade(progress, shop[0])) shop.shift();
  }
  log.push(ev.id + ':' + (won ? progress.medals[ev.id] : 'X') + '/' + tries);
  if (!won) { stuck = stuck || ev.id + ' nicht geschafft'; break; }
}
console.log('    Ereignis:Medaille/Versuche  ' + log.join(' '));
ok('alle ' + EVENTS.length + ' Ereignisse geschafft, höchstens 10 Versuche je Ereignis', !stuck && nextEvent(progress) === null, stuck);
ok('insgesamt höchstens ' + EVENTS.length * 3 + ' Versuche', attempts <= EVENTS.length * 3, attempts);
ok('Aufrüstungen waren bezahlbar (mindestens 9 Stufen)', Object.values(progress.upgrades).reduce((a, b) => a + b, 0) >= 9, progress.upgrades);
ok('Farben werden durch Medaillen frei', totalMedals(progress) >= COLORS[3].medals, totalMedals(progress));
ok('Durchgespielter Stand übersteht Speichern und Laden', JSON.stringify(sanitize(progress).medals) === JSON.stringify(progress.medals));

console.log('\nFaules Dauer-Gas (voll aufgerüstet) gegen die schweren Rennen');
const maxed = { medals: {}, credits: 0, upgrades: Object.fromEntries(UPGRADES.map((u) => [u.id, 3])) };
for (const level of ['normal', 'leicht']) {
  const wins = [];
  for (const ev of EVENTS.filter((e) => (level === 'normal' ? e.chapter >= 3 || e.boss : e.boss && e.chapter >= 4))) {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = runRace(createRace(raceConfig(ev, maxed, null, seed, level)), lazyBot(), 420);
      if (!r || r.won) wins.push([ev.id, seed, r && r.place, r && r.reason]);
    }
  }
  // Die Arena hat Zufall im Feld: dort darf Glück selten zum zweiten Platz reichen
  const hard = wins.filter(([id]) => EVENTS.find((e) => e.id === id).mode !== 'arena'), arena = wins.length - hard.length;
  ok(level + ': gewinnt kein Rennen, Duell, Zeitfahren, Verfolgung oder Ausscheidung', !hard.length, hard);
  if (level === 'normal') ok('Arena: faules Gas gewinnt höchstens jede dritte Runde', arena <= 4, wins);
}
{
  const wins = [];
  for (const ev of EVENTS.filter((e) => e.chapter === 2)) for (const seed of [1, 2, 3]) { const r = runRace(createRace(raceConfig(ev, { upgrades: { antrieb: 2, haftung: 1, zelle: 1, schub: 1 } }, null, seed)), lazyBot(), 420); if (r.won && r.place === 1) wins.push([ev.id, seed]); }
  ok('Kapitel 2 mit üblicher Aufrüstung: faules Gas wird nie Erster', !wins.length, wins);
}

console.log('\nSpeichern');
const fake = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
{
  const f = fake(), s = createStore(f), p = freshProgress(); p.credits = 777; p.medals.k1a = 2; p.upgrades.antrieb = 1;
  s.save(p, 2); s.setActive(2);
  ok('Speichern und Laden je Platz, Präfix lightgrid_', s.load().credits === 777 && s.load(1).credits === 0 && s.active() === 2 && [...f.m.keys()].every((k) => k.startsWith('lightgrid_')), [...f.m.keys()]);
  ok('Platzzustände', s.slot(1).state === 'empty' && s.slot(2).state === 'ok');
  s.erase(2); ok('Löschen', s.slot(2).state === 'empty');
}
{
  const bad = ['kein json', '{', 'null', '[]', '42', '"x"', '{"v":99}', '{}', 'x'.repeat(500000)];
  const damaged = bad.every((v) => { const s = createStore(fake({ lightgrid_slot_1: v })); return s.slot(1).state === 'damaged' && s.load(1).credits === 0; });
  ok('kaputte Daten ergeben einen frischen Stand, kein Absturz', damaged);
  const f = fake({ lightgrid_slot_1: 'kaputt' }); createStore(f).load(1);
  ok('Beschädigtes wird aufgehoben', f.m.get('lightgrid_rettung_1') === 'kaputt');
  const evil = JSON.parse('{"v":1,"medals":{"k1a":99,"k1b":-3,"fremd":3,"__proto__":{"x":1},"k1c":"3"},"credits":-50,"upgrades":{"antrieb":50,"schub":"2","constructor":1},"color":"<img>","times":{"hafen":1e99,"kern@2":80},"wins":null,"extra":"<script>"}');
  const c = sanitize(evil);
  ok('Fremdwerte werden begrenzt oder verworfen', c.medals.k1a === 3 && !('k1b' in c.medals) && !('fremd' in c.medals) && !('k1c' in c.medals) && c.credits === 0 && c.upgrades.antrieb === 3 && !('schub' in c.upgrades) && c.color === 'cyan' && c.times['kern@2'] === 80 && c.times.hafen === 3600 && !('extra' in c) && ({}).x === undefined, c);
}
{
  const s = createStore(fake()), p = freshProgress(); p.credits = 5; p.medals.k1a = 1;
  const back = s.import(s.export(p));
  ok('Export und Import', back && back.credits === 5 && back.medals.k1a === 1);
  ok('Import lehnt Müll ab', [null, '', 'abc', '{"spiel":"anderes","stand":{"v":1}}', '{"spiel":"lichtrausch"}', 'x'.repeat(200000)].every((t) => s.import(t) === null));
}
{
  const blocked = { getItem() { throw new Error('zu'); }, setItem() { throw new Error('zu'); }, removeItem() { throw new Error('zu'); } };
  const s = createStore(blocked), p = freshProgress(); p.credits = 9;
  const saved = s.save(p, 1);
  ok('gesperrter Speicher: kein Absturz, Stand bleibt im Arbeitsspeicher, Hinweis', saved === false && s.load(1).credits === 9 && s.broken && s.settings().quality === 'auto');
  const n = createStore(null); n.save(p, 1); ok('ganz ohne Speicher', n.load(1).credits === 9);
}
{
  const s = createStore(fake({ lightgrid_settings: '{"quality":"ultra","camera":99,"difficulty":"x"}', lightgrid_ghost_hafen: '{"time":1,"p":[[1,2]]}' }));
  ok('Einstellungen und Geist werden geprüft', s.settings().quality === 'auto' && s.settings().camera === 2 && s.settings().difficulty === 'normal' && s.ghost('hafen') === null);
  const g = Array.from({ length: 50 }, (_, i) => [i, 0, i, 0]); s.saveGhost('hafen', 60, g);
  ok('Geist speichern und laden', s.ghost('hafen').p.length === 50);
}
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
