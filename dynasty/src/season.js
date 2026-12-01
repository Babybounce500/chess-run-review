// Eine Saison: Sommerfenster, Kalender mit allen Wettbewerben (Winterfenster in der Pause), Kasse, Jahreswechsel.
import { INFLATION, SQUAD } from './config.js';
import { rand, int, clamp } from './rng.js';
import { buildSquads, move } from './squad.js';
import { openWindow, marketDay, closeWindow, contracts, fill } from './market.js';
import { market } from './transfer/rules.js';
import { seasonEnd, payRates, precontracts, cleanup } from './transfer/obligations.js';
import { scoutSeason } from './transfer/scouting.js';
import { createSeason } from './comp/competitions.js';
import { WINTER, SEASON_DAYS } from './comp/calendar.js';
import { playMatch } from './matchday.js';
import { prizes, revenues, closeBooks, reputation, ambitions } from './finance.js';
import { develop, retires, youngster } from './player.js';
import { wageDemand } from './value.js';

// Ein Transferfenster innerhalb der Saison. Mit Manager hält der Ablauf an jedem Markttag an.
function* windowSteps(w, squads, type, transfers) {
  const m = market(w), due = w.year * 2 + (type === 'winter' ? 1 : 0), human = w.manager !== undefined && w.manager !== null;
  // Schon von der Oberfläche gespielt: nur die Wechsel für den Bericht übernehmen
  if (!m.window && m.done >= due) { if (m.season) transfers.push(...m.season.splice(0)); return; }
  if (!m.window) openWindow(w, type);
  while (human && m.window && m.window.day <= m.window.days) {
    yield { type: 'markt', window: type, day: m.window.day, days: m.window.days };
    if (m.window) marketDay(w);
  }
  if (m.window) { const { log } = closeWindow(w); if (!human) transfers.push(...log); }
  if (m.season) transfers.push(...m.season.splice(0));
  const fresh = buildSquads(w);
  squads.forEach((s, i) => { s.length = 0; s.push(...fresh[i]); });
}
// Die Saison als Folge von Haltepunkten; das Ergebnis ist der Saisonbericht
// days = true: zusätzlich vor dem ersten und nach jedem Spieltag anhalten (Oberfläche)
export function* seasonSteps(w, { days = false } = {}) {
  // Doppelte Namen vermeiden; nur aus dem Spielstand abgeleitet, damit Laden und Weiterspielen identisch bleibt
  w.names = new Set(Object.values(w.players).map((p) => p.n));
  const squads = buildSquads(w), transfers = [];
  yield* windowSteps(w, squads, 'summer', transfers);

  const season = createSeason(w, (home, away, day, opts) => playMatch(w, squads, home, away, day, { ...opts, pause: days }));
  let winter = false;
  if (days) yield { type: 'plan', season };
  for (const day of season.days) {
    if (!winter && day > WINTER) { winter = true; yield* windowSteps(w, squads, 'winter', transfers); }
    for (const job of season.jobs.get(day)) yield* job();          // hält nur beim eigenen Spiel zur Halbzeit an (days)
    if (days) yield { type: 'tag', season, day };
  }
  const comp = season.out, tables = comp.tables;

  // Einsatzanteile (für die Entwicklung) und Torjäger
  const games = new Map(); for (const m of comp.matches) for (const id of [m.home, m.away]) games.set(id, (games.get(id) || 0) + 1);
  const all = Object.values(w.players);
  for (const p of all) p.apps = p.club === null ? 0 : clamp((p.mins || 0) / (Math.max(1, games.get(p.club) || 1) * 78), 0, 1);
  const scorers = all.filter((p) => p.goals).sort((a, b) => b.goals - a.goals || (b.assists || 0) - (a.assists || 0) || a.id - b.id).slice(0, 15)
    .map((p) => ({ id: p.id, name: p.n, club: p.club, goals: p.goals, assists: p.assists || 0, games: p.games }));

  revenues(w, tables, prizes(w, comp));
  const broke = closeBooks(w, squads);
  reputation(w, tables);
  for (const c of w.clubs) c.coef = Math.round((c.coef || 0) * 0.7);
  for (const m of comp.matches) if (m.comp === 'cont') { const home = w.clubs[m.home], away = w.clubs[m.away]; if (m.hg > m.ag) home.coef += 2; else if (m.hg < m.ag) away.coef += 2; else { home.coef++; away.coef++; } }
  const winner = w.clubs[comp.continental.winner], holder = w.clubs[comp.cup.winner];
  winner.rep = clamp(winner.rep + 2, 20, 99); holder.rep = clamp(holder.rep + 0.8, 20, 99);

  // Auf- und Abstieg mit Relegation
  const playoffUp = comp.relegation.winner === comp.relegation.low;
  const down = tables.a1.slice(-2).map((r) => r.club).concat(playoffUp ? [comp.relegation.top] : []).map((id) => w.clubs[id]);
  const up = tables.a2.slice(0, 2).map((r) => r.club).concat(playoffUp ? [comp.relegation.low] : []).map((id) => w.clubs[id]);
  for (const c of down) { c.league = 'a2'; c.parachute = Math.round(c.revenue * 0.22); }
  for (const c of up) c.league = 'a1';

  const champions = {}; for (const id in tables) champions[id] = tables[id][0].club;
  w.rank = Object.fromEntries(Object.entries(tables).map(([id, t]) => [id, t.map((r) => r.club)]));
  w.cupHolder = comp.cup.winner;
  w.history.push({ year: w.year, champions, cup: comp.cup.winner, continental: comp.continental.winner, scorer: scorers[0] ? { name: scorers[0].name, goals: scorers[0].goals } : null });
  const report = { year: w.year, champions, up: up.map((c) => c.id), down: down.map((c) => c.id), transfers, broke, tables, comp, scorers };
  // Folgen der Verträge: versprochene Rollen, Einsatzboni, Ende der Leihen
  report.market = seasonEnd(w, squads, report);

  // Jahreswechsel
  w.year++; w.index *= 1 + INFLATION;
  payRates(w);
  for (const id in w.players) {
    const p = w.players[id];
    if (p.club === null) p.free++;
    develop(w, p, p.apps);
    // Saisonwerte zurücksetzen, lange Verletzungen laufen weiter
    for (const key of ['mins', 'games', 'goals', 'assists', 'yellow', 'ban', 'fit', 'last']) delete p[key];
    if (p.inj > SEASON_DAYS) p.inj -= SEASON_DAYS; else delete p.inj;
    if (retires(w, p)) { if (p.club !== null) move(w, squads, p, null); delete w.players[id]; }
  }
  precontracts(w, squads, report);
  contracts(w, squads);
  for (const c of w.clubs) {
    const league = w.leagues[c.league];
    for (let k = int(w, 1, 2); k > 0; k--) {
      if (squads[c.id].length >= SQUAD.max) break;
      const y = youngster(w, league.country, league.level, c.youth); w.players[y.id] = y; move(w, squads, y, c.id); y.wage = wageDemand(w, y, 0.8); y.until = w.year + int(w, 2, 4);
    }
    // Jugendspieler ohne Perspektive verlassen volle Kader
    fill(w, squads, c);
  }
  // Vereinslose ohne Aussicht hören auf
  for (const id in w.players) { const p = w.players[id]; if (p.club === null && p.ab < 52 && p.pot < 60 && rand(w) < 0.6) delete w.players[id]; }
  ambitions(w);
  scoutSeason(w);
  cleanup(w);
  return report;
}
// Eine ganze Saison am Stück. onStop wird an jedem Haltepunkt gerufen (nur mit Manager).
export function playSeason(w, onStop) {
  const steps = seasonSteps(w);
  let step = steps.next();
  while (!step.done) { if (onStop) onStop(w, step.value); step = steps.next(); }
  return step.value;
}
