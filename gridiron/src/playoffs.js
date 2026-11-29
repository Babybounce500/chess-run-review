// Playoffs: acht erfundene Teams, Viertelfinale, Halbfinale und das Gitterpokal-Finale. Reine Logik ohne DOM.
export const TEAMS = [
  { id: 'haie', name: 'Hafen Haie', color: 0x1fd1c1, rating: 4 },
  { id: 'fuechse', name: 'Neon Füchse', color: 0xff8a30, rating: 3 },
  { id: 'baeren', name: 'Beton Bären', color: 0xb6bfd6, rating: 3 },
  { id: 'falken', name: 'Skyline Falken', color: 0x3fb8ff, rating: 5 },
  { id: 'kraken', name: 'Kanal Kraken', color: 0xb36bff, rating: 4 },
  { id: 'woelfe', name: 'Funken Wölfe', color: 0xff4d5e, rating: 4 },
  { id: 'dachse', name: 'Dach Dachse', color: 0x59d66b, rating: 2 },
  { id: 'mammuts', name: 'Mitternachts Mammuts', color: 0xffd34d, rating: 5 }
];
export const ROUNDS = ['Viertelfinale', 'Halbfinale', 'Gitterpokal-Finale'];
export const team = (id) => TEAMS.find((t) => t.id === id);
// Gegnerstärke je Runde, abhängig von der gewählten Schwierigkeit
const LADDER = { easy: ['easy', 'easy', 'normal'], normal: ['easy', 'normal', 'hard'], hard: ['normal', 'hard', 'hard'] };

function rnd(s) { s.rng = (Math.imul(s.rng, 48271) >>> 0) % 2147483647 || 1; return s.rng / 2147483647; }

export function createCup(you, level, seed) {
  if (!team(you)) return null;
  const c = { v: 1, you, level: LADDER[level] ? level : 'normal', rng: (seed % 2147483646) + 1, round: 0, rounds: [], results: [], out: false, champion: null };
  const others = TEAMS.map((t) => t.id).filter((id) => id !== you);
  for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(rnd(c) * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; }
  c.rounds = [[you, ...others]];
  return c;
}
// Die Paarung des Spielers in der laufenden Runde
export function nextMatch(c) {
  if (!c || c.out || c.champion) return null;
  const list = c.rounds[c.round], i = list.indexOf(c.you), foe = list[i ^ 1];
  return { round: c.round, title: ROUNDS[c.round], you: c.you, foe, level: LADDER[c.level][c.round], drives: c.round === ROUNDS.length - 1 ? 3 : 2, final: c.round === ROUNDS.length - 1 };
}
function simulate(c, a, b) {
  const score = (me, other) => { let p = 0; for (let k = 0; k < 3; k++) { const r = rnd(c) + (team(me).rating - team(other).rating) * 0.06; p += r > 0.62 ? 7 : r > 0.5 ? 6 : r > 0.36 ? 3 : r > 0.31 ? 8 : 0; } return p; };
  let x = score(a, b), y = score(b, a);
  if (x === y) { if (rnd(c) + (team(a).rating - team(b).rating) * 0.08 > 0.5) x += 3; else y += 3; }
  return [x, y];
}
// Ergebnis des gespielten Spiels eintragen. mine/theirs: Punkte; won: Sieger laut Spiel (entscheidet auch bei Gleichstand nach Raumgewinn)
export function report(c, mine, theirs, won) {
  const m = nextMatch(c); if (!m || typeof won !== 'boolean') return false;
  const list = c.rounds[c.round], winners = [], res = [];
  for (let i = 0; i < list.length; i += 2) {
    const a = list[i], b = list[i + 1];
    if (a === c.you || b === c.you) {
      const sc = a === c.you ? [mine, theirs] : [theirs, mine], w = (a === c.you) === won ? a : b;
      winners.push(w); res.push([a, b, sc[0], sc[1], w]);
    } else { const sc = simulate(c, a, b), w = sc[0] > sc[1] ? a : b; winners.push(w); res.push([a, b, sc[0], sc[1], w]); }
  }
  c.results.push(res);
  if (!won) {
    c.out = true;
    // das Turnier zu Ende rechnen, damit der Sieger feststeht
    let rest = winners;
    while (rest.length > 1) { const next = [], r = []; for (let i = 0; i < rest.length; i += 2) { const sc = simulate(c, rest[i], rest[i + 1]), w = sc[0] > sc[1] ? rest[i] : rest[i + 1]; next.push(w); r.push([rest[i], rest[i + 1], sc[0], sc[1], w]); } c.rounds.push(rest); c.results.push(r); rest = next; }
    c.rounds.push(rest); c.champion = rest[0];
    return true;
  }
  c.rounds.push(winners);
  if (winners.length === 1) c.champion = winners[0]; else c.round++;
  return true;
}
export const serialize = (c) => JSON.stringify(c);
// Streng prüfen: ein veränderter oder kaputter Stand wird verworfen
export function load(text) {
  let c; try { c = JSON.parse(text); } catch (e) { return null; }
  if (!c || c.v !== 1 || !team(c.you) || !LADDER[c.level] || !Number.isInteger(c.rng) || c.rng < 1 || !Number.isInteger(c.round) || c.round < 0 || c.round > 2) return null;
  if (typeof c.out !== 'boolean' || !(c.champion === null || team(c.champion))) return null;
  if (!Array.isArray(c.rounds) || !c.rounds.length || c.rounds.length > 4 || !c.rounds.every((r, i) => Array.isArray(r) && r.length === 8 >> i && r.every((id) => team(id)) && new Set(r).size === r.length)) return null;
  const score = (n) => Number.isInteger(n) && n >= 0 && n < 1000;
  if (!Array.isArray(c.results) || c.results.length > 3 || !c.results.every((r) => Array.isArray(r) && r.every((m) => Array.isArray(m) && m.length === 5 && team(m[0]) && team(m[1]) && score(m[2]) && score(m[3]) && (m[4] === m[0] || m[4] === m[1])))) return null;
  if (!c.champion && !c.out && (c.rounds.length !== c.round + 1 || !c.rounds[c.round].includes(c.you))) return null;
  return c;
}
