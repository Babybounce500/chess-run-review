// Weltturnier: 32 Länder, acht Vierergruppen, dann K.-o. bis zum Finale. Ohne Grafik und DOM,
// Zufall nur aus dem Startwert, der Stand ist reines JSON (so wird er gespeichert).
import { NATIONS, byCode } from './teams.js';

export const ROUNDS = ['Gruppenphase, 1. Spieltag', 'Gruppenphase, 2. Spieltag', 'Gruppenphase, 3. Spieltag', 'Achtelfinale', 'Viertelfinale', 'Halbfinale', 'Finale'];
export const LETTERS = 'ABCDEFGH';
export const LENGTHS = [120, 180, 300];                                 // Sekunden je Halbzeit
const DAYS = [[[0, 1], [2, 3]], [[0, 2], [3, 1]], [[3, 0], [1, 2]]];
// Achtelfinale: [Gruppe, Platz] gegen [Gruppe, Platz]; die Reihenfolge ergibt den weiteren Baum
const BRACKET = [[[0, 0], [1, 1]], [[2, 0], [3, 1]], [[4, 0], [5, 1]], [[6, 0], [7, 1]], [[1, 0], [0, 1]], [[3, 0], [2, 1]], [[5, 0], [4, 1]], [[7, 0], [6, 1]]];

function rand(c) { c.rng = (c.rng + 0x6d2b79f5) >>> 0; let t = c.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const overall = (code) => { const s = byCode(code).str; return (s.att + s.mid + s.def + s.gk) / 4; };
const match = (a, b) => ({ a, b, ga: 0, gb: 0, et: false, pa: null, pb: null, done: false });

export function createCup({ team, seed = 1, level = 'normal', len = 180 } = {}) {
  const c = { v: 1, rng: seed >>> 0, team: byCode(team) ? team : NATIONS[0].code, level: ['easy', 'normal', 'hard'].includes(level) ? level : 'normal', len: LENGTHS.includes(len) ? len : 180, round: 0, groups: [], games: [], champion: null };
  // Lostöpfe nach Stärke: jede Gruppe bekommt aus jedem Topf eine Mannschaft
  const order = NATIONS.map((t) => t.code).sort((a, b) => overall(b) - overall(a) || (a < b ? -1 : 1));
  c.groups = Array.from({ length: 8 }, () => []);
  for (let pot = 0; pot < 4; pot++) {
    const list = order.slice(pot * 8, pot * 8 + 8);
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rand(c) * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    list.forEach((code, g) => c.groups[g].push(code));
  }
  c.lot = {}; for (const t of NATIONS) c.lot[t.code] = rand(c);                       // Losentscheid bei völligem Gleichstand
  for (let day = 0; day < 3; day++) c.games.push(c.groups.flatMap((g) => DAYS[day].map(([i, j]) => match(g[i], g[j]))));
  return c;
}

// Torzahl nach Poisson
function poisson(c, mean) { const l = Math.exp(-mean); let k = 0, p = 1; do { k++; p *= rand(c); } while (p > l && k < 12); return k - 1; }
export function expectedGoals(a, b) { const x = byCode(a).str, y = byCode(b).str; return Math.max(0.2, Math.min(4.2, 1.35 * Math.exp((x.att * 0.65 + x.mid * 0.35 - y.def * 0.6 - y.gk * 0.25 - y.mid * 0.15) / 18))); }
export function shootout(c, a, b) {
  const p = (x, y) => 0.76 + (byCode(x).str.att - byCode(y).str.gk) / 250;
  let ga = 0, gb = 0, na = 0, nb = 0;
  for (let n = 0; n < 60; n++) {
    const first = na === nb;
    if (first) { na++; if (rand(c) < p(a, b)) ga++; } else { nb++; if (rand(c) < p(b, a)) gb++; }
    const left = (k) => Math.max(0, 5 - k);
    if (ga > gb + left(nb) || gb > ga + left(na)) return [ga, gb];
    if (na >= 5 && na === nb && ga !== gb) return [ga, gb];
  }
  return rand(c) < 0.5 ? [ga + 1, gb] : [ga, gb + 1];
}
// Ein Spiel ausrechnen (ohne es auf dem Platz zu spielen)
export function simulate(c, m, knockout) {
  m.ga = poisson(c, expectedGoals(m.a, m.b)); m.gb = poisson(c, expectedGoals(m.b, m.a));
  if (knockout && m.ga === m.gb) {
    m.et = true; m.ga += poisson(c, expectedGoals(m.a, m.b) / 3); m.gb += poisson(c, expectedGoals(m.b, m.a) / 3);
    if (m.ga === m.gb) [m.pa, m.pb] = shootout(c, m.a, m.b);
  }
  m.done = true;
}
export const winnerOf = (m) => (!m.done ? null : m.ga > m.gb ? m.a : m.gb > m.ga ? m.b : m.pa !== null ? (m.pa > m.pb ? m.a : m.b) : null);

// Tabelle: Punkte, Tordifferenz, Tore, dann der direkte Vergleich (Punkte, Differenz, Tore), zuletzt das Los
export function table(c, g) {
  const codes = c.groups[g], games = c.games.slice(0, 3).flat().filter((m) => m.done && codes.includes(m.a));
  const tally = (list, among) => {
    const rows = new Map(among.map((code) => [code, { code, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0 }]));
    for (const m of list) {
      if (!rows.has(m.a) || !rows.has(m.b)) continue;
      for (const [code, f, a] of [[m.a, m.ga, m.gb], [m.b, m.gb, m.ga]]) { const r = rows.get(code); r.p++; r.gf += f; r.ga += a; r.gd += f - a; if (f > a) { r.w++; r.pts += 3; } else if (f === a) { r.d++; r.pts++; } else r.l++; }
    }
    return rows;
  };
  const all = tally(games, codes), key = (r) => r.pts + ',' + r.gd + ',' + r.gf, main = (x, y) => y.pts - x.pts || y.gd - x.gd || y.gf - x.gf;
  const rows = [...all.values()].sort(main);
  for (let i = 0; i < rows.length;) {
    let j = i + 1; while (j < rows.length && key(rows[j]) === key(rows[i])) j++;
    if (j - i > 1) {
      const tied = rows.slice(i, j).map((r) => r.code), direct = tally(games, tied);
      rows.splice(i, j - i, ...rows.slice(i, j).sort((x, y) => main(direct.get(x.code), direct.get(y.code)) || c.lot[x.code] - c.lot[y.code]));
    }
    i = j;
  }
  return rows;
}

export const groupOf = (c, code) => c.groups.findIndex((g) => g.includes(code));
export const isKnockout = (c) => c.round >= 3;
export const finished = (c) => c.champion !== null;
// Das nächste Spiel der eigenen Mannschaft (null, wenn sie ausgeschieden ist oder alles vorbei)
export function userMatch(c) { if (finished(c)) return null; return c.games[c.round].find((m) => !m.done && (m.a === c.team || m.b === c.team)) || null; }

// Die laufende Runde abschließen. result = Ergebnis des selbst gespielten Spiels aus Sicht der eigenen Mannschaft:
// { gf, ga, et, pf, pa }. Alle anderen Spiele werden berechnet.
export function playRound(c, result = null) {
  if (finished(c)) return false;
  const ko = isKnockout(c), mine = userMatch(c);
  if (mine && result) {
    const home = mine.a === c.team, n = (v) => Math.max(0, Math.min(99, Math.round(Number(v) || 0)));
    mine.ga = n(home ? result.gf : result.ga); mine.gb = n(home ? result.ga : result.gf); mine.et = !!result.et;
    if (ko && mine.ga === mine.gb) {
      if (!Number.isFinite(result.pf) || !Number.isFinite(result.pa) || result.pf === result.pa) return false;       // K.-o. braucht einen Sieger
      mine.pa = n(home ? result.pf : result.pa); mine.pb = n(home ? result.pa : result.pf); mine.et = true;
    }
    mine.done = true;
  }
  for (const m of c.games[c.round]) if (!m.done) simulate(c, m, ko);
  advance(c); return true;
}
function advance(c) {
  if (c.round === 2) { const t = c.groups.map((_, g) => table(c, g)); c.games.push(BRACKET.map(([[g1, p1], [g2, p2]]) => match(t[g1][p1].code, t[g2][p2].code))); }
  else if (c.round >= 3 && c.round < 6) { const w = c.games[c.round].map(winnerOf); c.games.push(Array.from({ length: w.length / 2 }, (_, i) => match(w[i * 2], w[i * 2 + 1]))); }
  else if (c.round === 6) { c.champion = winnerOf(c.games[6][0]); return; }
  c.round++;
}
// Ist die eigene Mannschaft noch dabei?
export const alive = (c) => (finished(c) ? c.champion === c.team : c.round < 3 || c.games[c.round].some((m) => m.a === c.team || m.b === c.team));
export function simulateRest(c) { let n = 0; while (!finished(c) && n++ < 10) playRound(c); return c.champion; }

/* ---------- Speichern und Laden ---------- */
export const serialize = (c) => JSON.stringify(c);
// Nur ein in sich stimmiger Stand wird geladen, sonst null
export function load(text) {
  try {
    const c = JSON.parse(text); if (!c || c.v !== 1 || typeof c !== 'object') return null;
    const code = (v) => typeof v === 'string' && NATIONS.some((t) => t.code === v), int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
    if (!code(c.team) || !['easy', 'normal', 'hard'].includes(c.level) || !LENGTHS.includes(c.len) || !int(c.round, 0, 6) || !int(c.rng, 0, 4294967295)) return null;
    if (!Array.isArray(c.groups) || c.groups.length !== 8 || !c.groups.every((g) => Array.isArray(g) && g.length === 4 && g.every(code)) || new Set(c.groups.flat()).size !== 32) return null;
    if (!c.lot || !NATIONS.every((t) => Number.isFinite(c.lot[t.code]))) return null;
    const count = [16, 16, 16, 8, 4, 2, 1], rounds = Math.max(3, c.round + 1);
    if (!Array.isArray(c.games) || c.games.length !== rounds) return null;
    for (let r = 0; r < rounds; r++) {
      const list = c.games[r]; if (!Array.isArray(list) || list.length !== count[r]) return null;
      for (const m of list) {
        if (!m || !code(m.a) || !code(m.b) || m.a === m.b || !int(m.ga, 0, 99) || !int(m.gb, 0, 99) || typeof m.done !== 'boolean' || typeof m.et !== 'boolean') return null;
        if (!(m.pa === null && m.pb === null) && !(int(m.pa, 0, 99) && int(m.pb, 0, 99))) return null;
        if (m.done !== (r < c.round || c.champion !== null)) return null;
        if (m.done && r >= 3 && !winnerOf(m)) return null;
      }
    }
    if (c.champion !== null && (c.round !== 6 || c.champion !== winnerOf(c.games[6][0]))) return null;
    return c;
  } catch (e) { return null; }
}
