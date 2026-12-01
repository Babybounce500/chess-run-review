// Vorstand: Saisonziele, Vertrauen, Urteil am Saisonende, Entlassung und neue Angebote. Liegt in w.board.
import { ranking } from '../comp/competitions.js';
import { CUP_NAMES } from '../comp/calendar.js';
import { clamp } from '../rng.js';

export const FIRED = 20, WARN = 32, START = 55;
const say = (b, text) => { b.news.push(text); if (b.news.length > 8) b.news.shift(); };
// Erwarteter Platz nach Wirtschaftskraft (level) innerhalb der Liga
const expected = (w, id) => { const c = w.clubs[id], list = w.clubs.filter((x) => x.league === c.league).sort((a, b) => b.level - a.level || a.id - b.id); return list.findIndex((x) => x.id === id) + 1; };

export function goalsFor(w, id) {
  const c = w.clubs[id], r = expected(w, id), first = c.league === 'a1';
  const league = first
    ? r <= 3 ? [3, 'Unter die ersten drei'] : r <= 8 ? [8, 'Europapokal erreichen (Platz 1–8)'] : r <= 13 ? [12, 'Gesichertes Mittelfeld (Platz 12 oder besser)'] : [15, 'Klassenerhalt ohne Relegation (Platz 15 oder besser)']
    : r <= 4 ? [3, 'Aufsteigen oder in die Relegation (Platz 1–3)'] : r <= 10 ? [9, 'Obere Tabellenhälfte'] : [15, 'Ruhige Saison (Platz 15 oder besser)'];
  const cup = first && r <= 5 ? 3 : r <= 12 && first ? 2 : 1;
  const goals = [{ id: 'liga', target: league[0], text: league[1], weight: 3 }, { id: 'pokal', target: cup, text: 'Pokal: mindestens ' + CUP_NAMES[cup], weight: 1 }, { id: 'kasse', target: 0, text: 'Kasse am Saisonende nicht im Minus', weight: 1 }];
  const entry = ranking(w, c.league).slice(0, first ? 8 : 0);
  if (entry.includes(id) && r <= 8) goals.push({ id: 'europa', target: 1, text: 'Europapokal: die Ligaphase überstehen', weight: 1 });
  return goals;
}
export function ensureBoard(w, club) {
  let b = w.board;
  const valid = b && b.club === club && Number.isFinite(b.trust) && Array.isArray(b.news) && Array.isArray(b.goals);
  if (!valid) b = w.board = { club, trust: START, year: 0, judged: 0, goals: [], news: [], verdict: null, offers: null, seasons: 0, titles: 0 };
  if (b.year !== w.year) {
    b.year = w.year; b.goals = goalsFor(w, club); b.verdict = null; b.offers = null;
    say(b, 'Vorstand: Ziel für ' + w.year + ' – ' + b.goals[0].text + '.');
  }
  return b;
}
// Nach jedem eigenen Spiel: gemessen an der Erwartung steigt oder sinkt das Vertrauen
export function afterMatch(w, club, m) {
  const b = w.board; if (!b) return;
  const home = m.home === club, other = w.clubs[home ? m.away : m.home], me = w.clubs[club];
  const f = home ? m.hg : m.ag, g = home ? m.ag : m.hg;
  const hope = clamp(1.35 + (me.level - other.level) * 0.08 + (home ? 0.25 : -0.25), 0.2, 2.7), points = f > g ? 3 : f === g ? 1 : 0;
  let change = (points - hope) * 1.1;
  if (me.rival === other.id) change *= 2;
  const before = b.trust; b.trust = Math.round(clamp(b.trust + change, 0, 100) * 10) / 10;
  if (before >= WARN && b.trust < WARN) say(b, 'Vorstand: Die Geduld wird dünn. Wir brauchen Ergebnisse.');
  if (before < 75 && b.trust >= 75) say(b, 'Vorstand: Hervorragende Arbeit, weiter so.');
}
// Stand eines Ziels: { done: true|false|null, now: Text }
export function progress(w, club, goal, { place, cupRound, inEurope, europeAlive }) {
  if (goal.id === 'liga') return { done: place ? place <= goal.target : null, now: place ? 'Platz ' + place : 'noch offen' };
  if (goal.id === 'pokal') return { done: cupRound >= goal.target ? true : null, now: cupRound < 0 ? 'noch offen' : CUP_NAMES[cupRound] };
  if (goal.id === 'kasse') return { done: w.clubs[club].cash >= 0, now: w.clubs[club].cash >= 0 ? 'im Plus' : 'im Minus' };
  return { done: europeAlive ? true : inEurope ? null : false, now: europeAlive ? 'K.-o.-Runde erreicht' : inEurope ? 'läuft' : 'nicht dabei' };
}
// Wie weit kam der Verein?
export function reached(club, comp) {
  let cupRound = -1; comp.cup.rounds.forEach((r, i) => { if (r.ties.some((m) => m.home === club || m.away === club)) cupRound = i; });
  const inEurope = comp.continental.entry.includes(club), europeAlive = comp.continental.ties.some((s) => s.ties.some((t) => t.high === club || t.low === club));
  return { cupRound, inEurope, europeAlive };
}
export function judge(w, club, report) {
  const b = w.board; if (!b || b.judged === report.year) return b && b.verdict;
  b.judged = report.year; b.seasons++;
  const league = Object.keys(report.tables).find((l) => report.tables[l].some((r) => r.club === club)), place = report.tables[league].findIndex((r) => r.club === club) + 1;
  const facts = { place, ...reached(club, report.comp) }, lines = [];
  let change = 0;
  for (const goal of b.goals) {
    const met = progress(w, club, goal, facts).done === true;
    if (goal.id === 'liga') change += met ? 16 + Math.min(10, Math.max(0, goal.target - place - 2) * 2) : -Math.min(30, 12 + (place - goal.target) * 3);
    else change += met ? 5 : goal.id === 'kasse' ? -9 : -4;
    lines.push({ text: goal.text, met });
  }
  const champion = report.champions[league] === club, cupWin = report.comp.cup.winner === club, euroWin = report.comp.continental.winner === club;
  const titles = (champion ? 1 : 0) + (cupWin ? 1 : 0) + (euroWin ? 1 : 0); b.titles += titles; change += titles * 14;
  if (report.up.includes(club)) change += 18;
  if (report.down.includes(club)) change -= 24;
  b.trust = Math.round(clamp(b.trust + change, 0, 100) * 10) / 10;
  const fired = b.trust < FIRED;
  b.verdict = { year: report.year, lines, change: Math.round(change), fired, titles };
  if (fired) {
    // Drei Vereine, die eine Nummer kleiner sind
    const me = w.clubs[club];
    const list = w.clubs.filter((c) => c.id !== club && (c.league === 'a1' || c.league === 'a2') && c.rep < me.rep + 2).sort((x, y) => y.rep - x.rep || x.id - y.id);
    const pool = list.length >= 3 ? list : w.clubs.filter((c) => c.id !== club && c.league === 'a2').sort((x, y) => x.rep - y.rep);
    b.offers = [pool[0], pool[Math.floor(pool.length / 3)], pool[Math.floor(pool.length * 2 / 3)]].filter(Boolean).map((c) => c.id).filter((v, i, a) => a.indexOf(v) === i);
    say(b, 'Vorstand: Wir trennen uns mit sofortiger Wirkung.');
  } else say(b, change >= 0 ? 'Vorstand: Wir sind mit der Saison zufrieden.' : 'Vorstand: Das war zu wenig. Nächstes Jahr muss mehr kommen.');
  return b.verdict;
}
