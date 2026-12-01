// Karriere des Spielers, ohne DOM: Transferfenster, Spieltage, Saisonende, nächste Saison.
// Gespeichert werden der Stand zu Saisonbeginn und alle Entscheidungen; beim Laden wird nachgerechnet.
import { createWorld, serialize, load } from '../world.js';
import { buildSquads } from '../squad.js';
import { seasonSteps } from '../season.js';
import { available, freshness, chosen } from '../matchday.js';
import { pickEleven, teamRating } from '../matchteam.js';
import { cleanTactic, legs } from '../tactics.js';
import { ensureBoard, afterMatch, judge } from './board.js';
import { tally } from '../comp/schedule.js';
import { ranking } from '../comp/competitions.js';
import { ENTRY } from '../comp/continental.js';
import { renamePlayer, renameClub } from '../character/editor.js';
import * as API from '../transfer/api.js';

// Liga, in der der Verein diese Saison spielt (am Saisonende steht der Auf- oder Abstieg schon in der Welt)
export const leagueOf = (g) => (over(g) && Object.keys(g.report.tables).find((l) => g.report.tables[l].some((r) => r.club === g.club))) || g.world.clubs[g.club].league;
// Entscheidungen am Markt, die die Welt verändern
const ACTIONS = ['startTalk', 'bidClub', 'bidPlayer', 'signDeal', 'cancelTalk', 'answerOffer', 'offerForSale', 'terminate', 'useOption', 'assignScout'];
export const newWorld = (seed) => createWorld(seed);
// Fertige Welt aus einer Datei; der Zufall wird neu gemischt, damit jede Karriere anders läuft
export function readyWorld(text, seed) { const w = load(text); if (w) w.rng = (seed >>> 0) || 1; return w; }

// Wer neu anfängt (oder nach einer Entlassung wechselt), übernimmt nie einen Verein im Minus
export const startCash = (c) => Math.max(c.cash, Math.round(c.revenue * 0.15));
export function startCareer(world, club) {
  world.clubs[club].cash = startCash(world.clubs[club]);
  API.setManager(world, club); world.my = { club, lineup: null };
  const g = { base: serialize(world), club, log: [] };
  open(g, load(g.base)); return g;
}
function open(g, world) {
  g.world = world; g.start = buildSquads(world)[g.club].map((id) => [id, world.players[id].n]);
  ensureBoard(world, g.club);
  g.gen = seasonSteps(world, { days: true }); g.season = null; g.report = null; g.played = 0; g.half = null; g.counted = 0; g.dayStart = 0;
  step(g);
}
// Der Vorstand bewertet jedes eigene Spiel genau einmal
function review(g, matches) {
  for (const m of matches.slice(g.counted)) if (m.home === g.club || m.away === g.club) afterMatch(g.world, g.club, m);
  g.counted = matches.length;
}
// Bis zum nächsten Haltepunkt: phase = 'markt' | 'saison' | 'halbzeit' | 'ende'. input = Entscheidung zur Halbzeit
function step(g, input) {
  const r = g.gen.next(input);
  if (r.done) { g.phase = 'ende'; g.report = r.value; g.window = null; g.half = null; review(g, r.value.comp.matches); judge(g.world, g.club, r.value); return; }
  const v = r.value;
  if (v.type === 'halbzeit') { g.phase = 'halbzeit'; g.half = v; return; }
  g.half = null; if (g.season) review(g, g.season.out.matches);
  if (v.type === 'markt') { g.phase = 'markt'; g.window = { type: v.window, day: v.day, days: v.days }; return; }
  g.phase = 'saison'; g.window = null; g.season = v.season; g.played = v.type === 'plan' ? 0 : v.season.days.indexOf(v.day) + 1;
}
export const over = (g) => g.phase === 'ende';
export const today = (g) => (g.season && g.played ? g.season.days[g.played - 1] : -1);
export const played = (g) => (g.phase === 'saison' || g.phase === 'halbzeit' ? g.played : 99);
// Spielt der Verein im Europapokal? Während der Saison laut Auslosung, davor und am Saisonende laut Rangliste.
export function qualified(g) {
  if (g.season && !over(g)) return g.season.out.continental.entry.includes(g.club);
  const league = g.world.clubs[g.club].league;
  return ranking(g.world, league).slice(0, ENTRY[league] || 0).includes(g.club);
}
// Spieler, die zu Saisonbeginn da waren und es nicht mehr sind
export const gone = (g) => { const now = new Set(buildSquads(g.world)[g.club]); return g.start.filter(([id]) => !now.has(id)).map(([id, name]) => ({ id, name, retired: !g.world.players[id] })); };
// Verträge, die am Ende dieser Saison auslaufen
export const expiring = (g) => (over(g) ? [] : squad(g).filter((p) => p.until - g.world.year <= 1 && !p.loan && !p.pre).sort((a, b) => b.ab - a.ab));
export const loanedOut = (g) => Object.values(g.world.players).filter((p) => p.loan && p.loan.from === g.club);
export const squad = (g) => buildSquads(g.world)[g.club].map((id) => g.world.players[id]);

// Nächstes bekanntes eigenes Spiel (Pokal und K.-o. werden erst am Spieltag gelost)
export function nextFixture(g) {
  if (!g.season || over(g)) return null;
  const from = today(g);
  return g.season.out.fixtures.filter((f) => f.day > from && (f.home === g.club || f.away === g.club)).sort((a, b) => a.day - b.day)[0] || null;
}
export const myMatches = (g) => (g.season ? g.season.out.matches.filter((m) => m.home === g.club || m.away === g.club) : []);

// Verfügbarkeit eines Spielers am nächsten Spieltag
export function condition(g, p) {
  const days = g.season ? g.season.days : null, day = days ? days[Math.min(g.played, days.length - 1)] : 0;
  return { day, fit: Math.round(freshness(p, day)), injured: p.inj > day ? p.inj - day : 0, banned: p.ban || 0, ok: available(p, day) };
}
// Die Elf, wie sie beim nächsten Spiel auflaufen würde
export function eleven(g) {
  const list = squad(g).map((p) => ({ p, c: condition(g, p) })).filter((x) => x.c.ok);
  const fit = list.map((x) => x.p), old = fit.map((p) => p.fit);
  for (const x of list) x.p.fit = x.c.fit;                                      // nur für die Auswahl
  const out = chosen(g.world, g.club, fit) || pickEleven(fit);
  fit.forEach((p, i) => { if (old[i] === undefined) delete p.fit; else p.fit = old[i]; });
  return out;
}

// ---------- Entscheidungen (werden mitgeschrieben) ----------
const ids = (v) => (Array.isArray(v) && v.length <= 11 && v.every(Number.isInteger) ? v.slice() : null);
function apply(g, entry) {
  const [kind, a, b, c] = entry;
  if (kind === 'go') { if (!over(g)) step(g, null); return true; }
  if (kind === 'half') { if (g.phase === 'halbzeit') step(g, a && typeof a === 'object' ? a : null); return true; }
  if (kind === 'fair') { g.world.market.fair = 1; return true; }
  if (kind === 'tact') { g.world.my.tactic = cleanTactic(a, cleanTactic(g.world.my.tactic)); return true; }
  if (kind === 'line') { g.world.my.lineup = ids(a); return true; }
  if (kind === 'name') return (a === 'player' ? renamePlayer(g.world, b, c) : renameClub(g.world, b, { name: c }));
  if (kind === 'api' && ACTIONS.includes(a) && Array.isArray(b) && b.length <= 3) return API[a](g.world, ...JSON.parse(JSON.stringify(b)));
  return undefined;
}
function act(g, entry) {
  const result = apply(g, entry);
  const last = g.log[g.log.length - 1];
  if ((entry[0] === 'line' || entry[0] === 'tact') && last && last[0] === entry[0]) g.log[g.log.length - 1] = entry; else g.log.push(entry);
  return result;
}
// lineup = Liste mit 11 Spielernummern oder null (Trainerstab entscheidet)
export const setLineup = (g, lineup) => act(g, ['line', lineup ? lineup.slice(0, 11) : null]);
export function swap(g, slot, id) {
  const list = eleven(g).eleven.map((p) => (p ? p.id : 0)), other = list.indexOf(id);
  if (other >= 0) list[other] = list[slot];
  list[slot] = id; setLineup(g, list);
}
export const market = (g, name, ...args) => act(g, ['api', name, JSON.parse(JSON.stringify(args))]);
export const rename = (g, kind, id, name) => act(g, ['name', kind, id, name]);

// Vertrag mit einem Tipp verlängern: zur genannten Forderung. Antwort { ok, code, text }
export function renew(g, id) {
  const talk = market(g, 'startTalk', { player: id, type: 'verlaengerung' }); if (!talk.ok || !talk.talk) return talk;
  const tid = talk.talk.id, [look] = API.outlook(g.world, [id]);
  // Ein schon ausgehandeltes Gespräch wird nur noch unterschrieben
  if (talk.talk.stage === 'abschluss') return market(g, 'signDeal', tid);
  const stop = (r) => { if (r.talk && !['fertig', 'abbruch'].includes(r.talk.stage)) market(g, 'cancelTalk', tid); return r; };
  const want = API.playerWants(g.world, tid, look.role); if (!want.ok) return want;
  const offer = market(g, 'bidPlayer', tid, { wage: want.wage, signing: want.signing, agent: want.agent, years: Math.min(3, want.maxYears), role: look.role });
  if (!offer.ok) return stop(offer);
  const done = market(g, 'signDeal', tid); return done.ok ? done : stop(done);
}

export const tactic = (g) => cleanTactic(g.world.my.tactic);
export const setTactic = (g, t) => act(g, ['tact', { ...tactic(g), ...t }]);
// Vergleich vor dem Spiel: Stärke beider Elfen und Frische der eigenen
export function preview(g) {
  const f = nextFixture(g); if (!f) return null;
  const rival = f.home === g.club ? f.away : f.home, day = f.day, squads = buildSquads(g.world);
  const theirs = pickEleven(squads[rival].map((id) => g.world.players[id]).filter((p) => !(p.inj > day) && !p.ban)).eleven;
  const mine = eleven(g).eleven, fresh = mine.map((p) => (p ? { ...p, fit: condition(g, p).fit } : null));
  return { fixture: f, rival, home: f.home === g.club, own: teamRating(fresh), other: teamRating(theirs.map((p) => (p ? { ...p, fit: 100 } : null))), legs: legs(fresh) };
}
const result = (g, from) => { const matches = g.season ? g.season.out.matches.slice(from) : []; return { phase: g.phase, day: today(g), matches, mine: matches.find((m) => m.home === g.club || m.away === g.club) || null }; };
// Einen Schritt weiter: Markttag oder Spieltag. Hält beim eigenen Spiel zur Halbzeit an.
export function advance(g) {
  if (over(g)) return null;
  if (g.phase === 'halbzeit') return half(g, null);
  const before = g.season ? g.season.out.matches.length : 0, season = g.season;
  g.dayStart = before; act(g, ['go']);
  return g.season === season ? result(g, before) : { phase: g.phase, day: today(g), matches: [], mine: null };
}
// Zweite Halbzeit anpfeifen. choice = { style, press, swaps: [[raus, rein]] } oder null
export function half(g, choice) {
  if (g.phase !== 'halbzeit') return null;
  const clean = choice ? { ...cleanTactic(choice, g.half.tactic), swaps: (Array.isArray(choice.swaps) ? choice.swaps : []).slice(0, 3).map((x) => [Number(x[0]), Number(x[1])]) } : null;
  act(g, ['half', clean]);
  return result(g, g.dayStart);
}
export const fired = (g) => over(g) && !!(g.world.board && g.world.board.verdict && g.world.board.verdict.fired);
export function nextSeason(g, newClub) {
  if (!over(g)) return false;
  const w = g.world, keep = tactic(g);
  if (fired(g)) {
    // Entlassen: nur mit einem der Angebote geht es weiter
    if (!w.board.offers.includes(newClub)) return false;
    const { seasons, titles } = w.board;
    w.clubs[newClub].cash = startCash(w.clubs[newClub]); API.setManager(w, newClub); g.club = newClub; w.board = null; ensureBoard(w, newClub); w.board.year = 0; w.board.seasons = seasons; w.board.titles = titles;
  }
  w.my = { club: g.club, lineup: null, tactic: keep };
  g.base = serialize(w); g.log = []; open(g, load(g.base)); return true;
}
export function standings(g, comp) {
  if (over(g) && g.report.tables[comp]) return g.report.tables[comp];          // nach Auf- und Abstieg gilt die gespielte Liga
  const ids_ = comp === 'cont' ? (g.season ? g.season.out.continental.entry : []) : g.world.clubs.filter((c) => c.league === comp).map((c) => c.id);
  const list = g.season ? g.season.out.matches.filter((m) => m.comp === comp && (comp !== 'cont' || m.label.startsWith('Ligaphase'))) : [];
  return [...tally(ids_, list).values()].sort((a, b) => b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || g.world.clubs[a.club].name.localeCompare(g.world.clubs[b.club].name, 'de'));
}

export const pack = (g) => JSON.stringify({ app: 'eleven-dynasty', v: 3, club: g.club, base: g.base, log: g.log });
export function unpack(text) {
  let d; try { d = JSON.parse(text); } catch (e) { return null; }
  if (!d || d.app !== 'eleven-dynasty' || (d.v !== 2 && d.v !== 3) || typeof d.base !== 'string' || !Number.isInteger(d.club) || !Array.isArray(d.log) || d.log.length > 40000) return null;
  const world = load(d.base); if (!world || !world.clubs[d.club] || !world.my || world.my.club !== d.club) return null;
  const g = { base: d.base, club: d.club, log: [] };
  try {
    open(g, world);
    for (const entry of d.log) { if (!Array.isArray(entry) || apply(g, entry) === undefined) return null; g.log.push(entry);
      // Alte Stände kannten keine Halbzeit: Ein Spieltag war ein Schritt
      if (d.v === 2 && entry[0] === 'go' && g.phase === 'halbzeit') { step(g, null); g.log.push(['half', null]); } }
    // Laufende Karrieren bekommen die faireren Marktregeln ab jetzt, ohne die Vergangenheit umzuschreiben
    if (g.world.market && !g.world.market.fair) act(g, ['fair']);
  } catch (e) { return null; }
  return g;
}
