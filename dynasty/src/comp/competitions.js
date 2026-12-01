// Alle Wettbewerbe einer Saison. Jeder liefert Aufgaben je Kalendertag; gespielt wird zentral in season.js.
import { LEAGUES } from '../config.js';
import { shuffle, rand } from '../rng.js';
import { doubleRoundRobin, leagueTable, phaseTable } from './schedule.js';
import { draw, pots, ENTRY } from './continental.js';
import * as C from './calendar.js';

// Platzierungen der Vorsaison, sonst nach Ansehen
export const ranking = (w, league) => {
  const now = w.clubs.filter((c) => c.league === league), last = w.rank && w.rank[league];
  return now.sort((a, b) => (last ? (last.indexOf(a.id) + 1 || 99) - (last.indexOf(b.id) + 1 || 99) : 0) || b.rep - a.rep || a.id - b.id).map((c) => c.id);
};

export function createSeason(w, play) {
  const days = new Map(), add = (day, job) => { if (!days.has(day)) days.set(day, []); days.get(day).push(job); };
  const out = { fixtures: [], matches: [], tables: {}, cup: { rounds: [], winner: null }, continental: { entry: [], table: [], ties: [], winner: null }, supercup: null, relegation: null };
  function* game(comp, label, home, away, day, opts) { const m = yield* play(home, away, day, { ...opts, comp, label }); m.comp = comp; m.label = label; out.matches.push(m); return m; }

  // Ligen
  for (const L of LEAGUES) {
    const ids = w.clubs.filter((c) => c.league === L.id).map((c) => c.id), rounds = doubleRoundRobin(w, ids), weeks = L.size === 18 ? C.LEAGUE_WEEKS : C.ABROAD_WEEKS;
    rounds.forEach((round, r) => { for (const [h, a] of round) out.fixtures.push({ day: C.weekend(weeks[r]), comp: L.id, label: (r + 1) + '. Spieltag', home: h, away: a }); });
    rounds.forEach((round, r) => add(C.weekend(weeks[r]), function* () { for (const [h, a] of round) yield* game(L.id, (r + 1) + '. Spieltag', h, a, C.weekend(weeks[r])); }));
    add(C.weekend(weeks[weeks.length - 1]), function* () { out.tables[L.id] = leagueTable(w, ids, out.matches.filter((m) => m.comp === L.id)); });
  }

  // Superpokal: Meister gegen Pokalsieger der Vorsaison
  const champ = w.rank ? w.rank.a1[0] : ranking(w, 'a1')[0], holder = w.cupHolder !== undefined && w.cupHolder !== champ ? w.cupHolder : (w.rank ? w.rank.a1[1] : ranking(w, 'a1')[1]);
  out.fixtures.push({ day: C.SUPERCUP, comp: 'super', label: 'Superpokal', home: champ, away: holder });
  add(C.SUPERCUP, function* () { out.supercup = yield* game('super', 'Superpokal', champ, holder, C.SUPERCUP, { decide: true, neutral: true }); });

  // Nationaler Pokal: die acht Schwächsten spielen eine Vorrunde, Außenseiter haben Heimrecht
  const home = [...ranking(w, 'a1'), ...ranking(w, 'a2')], strength = new Map(home.map((id, i) => [id, i]));
  let alive = home.slice(0, home.length - 8), prelim = home.slice(home.length - 8);
  C.CUP_DAYS.forEach((day, r) => add(day, function* () {
    const field = shuffle(w, r === 0 ? [...prelim] : [...alive]), winners = [], ties = [];
    for (let i = 0; i < field.length; i += 2) {
      let [a, b] = [field[i], field[i + 1]];
      if (w.clubs[a].league === 'a1' && w.clubs[b].league === 'a2') [a, b] = [b, a];
      const final = r === C.CUP_DAYS.length - 1, m = yield* game('cup', C.CUP_NAMES[r], a, b, day, { decide: true, neutral: final });
      winners.push(m.winner); ties.push(m);
    }
    out.cup.rounds.push({ name: C.CUP_NAMES[r], ties });
    alive = r === 0 ? alive.concat(winners) : winners; if (alive.length === 1) out.cup.winner = alive[0];
  }));

  // Kontinentalliga
  const coef = (id) => (w.clubs[id].coef || 0) + w.clubs[id].rep;
  const seeded = pots(Object.entries(ENTRY).flatMap(([league, n]) => ranking(w, league).slice(0, n)).sort((a, b) => coef(b) - coef(a) || a - b)
    .map((id) => ({ id, country: w.leagues[w.clubs[id].league].country })));
  const entry = seeded.map((t) => t.id); out.continental.entry = entry;
  const plan = draw(w, seeded);
  plan.forEach((pairs, r) => { for (const [h, a] of pairs) out.fixtures.push({ day: C.PHASE_DAYS[r], comp: 'cont', label: 'Ligaphase, ' + (r + 1) + '. Spieltag', home: h, away: a }); });
  plan.forEach((pairs, r) => add(C.PHASE_DAYS[r], function* () {
    for (const [h, a] of pairs) yield* game('cont', 'Ligaphase, ' + (r + 1) + '. Spieltag', h, a, C.PHASE_DAYS[r]);
    if (r === plan.length - 1) out.continental.table = phaseTable(w, entry, out.matches.filter((m) => m.comp === 'cont'));
  }));
  // K.-o.: Platz 1-8 direkt weiter, 9-16 gesetzt gegen 17-24; der besser Platzierte spielt das Rückspiel daheim
  let field = [], place = new Map();
  C.KO_DAYS.forEach(([name, first, second], r) => {
    let pairs = [];
    add(first, function* () {
      const order = out.continental.table.map((x) => x.club); if (r === 0) order.forEach((id, i) => place.set(id, i));
      if (r === 0) { const low = shuffle(w, order.slice(16, 24)); pairs = order.slice(8, 16).map((high, i) => [high, low[i]]); }
      else if (r === 1) { const winners = shuffle(w, [...field]); pairs = order.slice(0, 8).map((high, i) => [high, winners[i]]); }
      else { const list = shuffle(w, [...field]); pairs = []; for (let i = 0; i < list.length; i += 2) pairs.push([list[i], list[i + 1]].sort((a, b) => place.get(a) - place.get(b))); }
      const ties = []; for (const [high, low] of pairs) ties.push({ high, low, first: yield* game('cont', name + ', Hinspiel', low, high, first) });
      pairs = ties;
    });
    add(second, function* () {
      const winners = []; for (const t of pairs) { const m = yield* game('cont', name + ', Rückspiel', t.high, t.low, second, { decide: true, lead: [t.first.ag, t.first.hg] }); t.second = m; t.winner = m.winner; winners.push(m.winner); }
      field = winners;
      out.continental.ties.push({ name, ties: pairs });
    });
  });
  add(C.FINAL_DAY, function* () { const m = yield* game('cont', 'Finale', field[0], field[1], C.FINAL_DAY, { decide: true, neutral: true }); out.continental.final = m; out.continental.winner = m.winner; });

  // Relegation: 16. der Ersten gegen den 3. der Zweiten Liga
  let rel = null;
  add(C.RELEGATION_DAYS[0], function* () { const top = out.tables.a1[15].club, low = out.tables.a2[2].club; rel = { top, low, first: yield* game('rel', 'Relegation, Hinspiel', low, top, C.RELEGATION_DAYS[0]) }; });
  add(C.RELEGATION_DAYS[1], function* () { rel.second = yield* game('rel', 'Relegation, Rückspiel', rel.top, rel.low, C.RELEGATION_DAYS[1], { decide: true, lead: [rel.first.ag, rel.first.hg] }); rel.winner = rel.second.winner; out.relegation = rel; });
  return { days: [...days.keys()].sort((a, b) => a - b), jobs: days, out };
}
