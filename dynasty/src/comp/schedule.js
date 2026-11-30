// Spielpläne: Hin- und Rückrunde nach dem Kreisverfahren, Tabellen mit fester Reihenfolge bei Gleichstand.
import { rand, shuffle } from '../rng.js';

export function doubleRoundRobin(w, ids) {
  const list = shuffle(w, [...ids]), n = list.length, rounds = [];
  if (n % 2) throw new Error('Gerade Anzahl nötig');
  for (let r = 0; r < n - 1; r++) {
    const round = [];
    for (let i = 0; i < n / 2; i++) {
      const a = list[i], b = list[n - 1 - i], flip = i === 0 ? r % 2 === 1 : i % 2 === 1;
      round.push(flip ? [b, a] : [a, b]);
    }
    rounds.push(round); list.splice(1, 0, list.pop());
  }
  return rounds.concat(rounds.map((round) => round.map(([a, b]) => [b, a])));
}

const empty = (club) => ({ club, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0, awayGoals: 0, awayWins: 0 });
export function tally(ids, matches) {
  const row = new Map(ids.map((id) => [id, empty(id)]));
  for (const m of matches) {
    for (const [id, f, g, away] of [[m.home, m.hg, m.ag, false], [m.away, m.ag, m.hg, true]]) {
      const r = row.get(id); if (!r) continue;
      r.played++; r.gf += f; r.ga += g; if (away) r.awayGoals += f;
      if (f > g) { r.won++; r.points += 3; if (away) r.awayWins++; } else if (f === g) { r.drawn++; r.points++; } else r.lost++;
    }
  }
  return row;
}
const main = (a, b) => b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf;
// Liga: Punkte, Differenz, Tore, direkter Vergleich (Punkte, Differenz, Tore), Los
export function leagueTable(w, ids, matches) {
  const rows = [...tally(ids, matches).values()].map((r) => ({ ...r, lot: rand(w) })).sort((a, b) => main(a, b) || a.lot - b.lot);
  for (let i = 0; i < rows.length;) {
    let j = i + 1; while (j < rows.length && main(rows[i], rows[j]) === 0) j++;
    if (j - i > 1) {
      const group = rows.slice(i, j), among = group.map((r) => r.club), direct = tally(among, matches.filter((m) => among.includes(m.home) && among.includes(m.away)));
      group.sort((a, b) => main(direct.get(a.club), direct.get(b.club)) || a.lot - b.lot); rows.splice(i, group.length, ...group);
    }
    i = j;
  }
  return rows;
}
// Ligaphase: Punkte, Differenz, Tore, Auswärtstore, Siege, Auswärtssiege, Los
export function phaseTable(w, ids, matches) {
  return [...tally(ids, matches).values()].map((r) => ({ ...r, lot: rand(w) }))
    .sort((a, b) => main(a, b) || b.awayGoals - a.awayGoals || b.won - a.won || b.awayWins - a.awayWins || a.lot - b.lot);
}
