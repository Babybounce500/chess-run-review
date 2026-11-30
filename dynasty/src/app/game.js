// Karriere des Spielers, ohne DOM: Transferfenster, Spieltage, Saisonende, nächste Saison.
// Gespeichert werden der Stand zu Saisonbeginn und alle Entscheidungen; beim Laden wird nachgerechnet.
import { createWorld, serialize, load } from '../world.js';
import { buildSquads } from '../squad.js';
import { seasonSteps } from '../season.js';
import { available, freshness, chosen } from '../matchday.js';
import { pickEleven } from '../matchteam.js';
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

export function startCareer(world, club) {
  API.setManager(world, club); world.my = { club, lineup: null };
  const g = { base: serialize(world), club, log: [] };
  open(g, load(g.base)); return g;
}
function open(g, world) {
  g.world = world; g.start = buildSquads(world)[g.club].map((id) => [id, world.players[id].n]);
  g.gen = seasonSteps(world, { days: true }); g.season = null; g.report = null; g.played = 0;
  step(g);
}
// Bis zum nächsten Haltepunkt: phase = 'markt' | 'saison' | 'ende'
function step(g) {
  const r = g.gen.next();
  if (r.done) { g.phase = 'ende'; g.report = r.value; g.window = null; return; }
  const v = r.value;
  if (v.type === 'markt') { g.phase = 'markt'; g.window = { type: v.window, day: v.day, days: v.days }; return; }
  g.phase = 'saison'; g.window = null; g.season = v.season; g.played = v.type === 'plan' ? 0 : v.season.days.indexOf(v.day) + 1;
}
export const over = (g) => g.phase === 'ende';
export const today = (g) => (g.season && g.played ? g.season.days[g.played - 1] : -1);
export const played = (g) => (g.phase === 'saison' ? g.played : 99);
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
  if (kind === 'go') { if (!over(g)) step(g); return true; }
  if (kind === 'line') { g.world.my.lineup = ids(a); return true; }
  if (kind === 'name') return (a === 'player' ? renamePlayer(g.world, b, c) : renameClub(g.world, b, { name: c }));
  if (kind === 'api' && ACTIONS.includes(a) && Array.isArray(b) && b.length <= 3) return API[a](g.world, ...JSON.parse(JSON.stringify(b)));
  return undefined;
}
function act(g, entry) {
  const result = apply(g, entry);
  const last = g.log[g.log.length - 1];
  if (entry[0] === 'line' && last && last[0] === 'line') g.log[g.log.length - 1] = entry; else g.log.push(entry);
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

// Einen Schritt weiter: Markttag oder Spieltag. Liefert die dabei gespielten Spiele.
export function advance(g) {
  if (over(g)) return null;
  const before = g.season ? g.season.out.matches.length : 0, season = g.season;
  act(g, ['go']);
  const matches = g.season && g.season === season ? g.season.out.matches.slice(before) : [];
  return { phase: g.phase, day: today(g), matches, mine: matches.find((m) => m.home === g.club || m.away === g.club) || null };
}
export function nextSeason(g) {
  if (!over(g)) return false;
  g.world.my.lineup = null;
  g.base = serialize(g.world); g.log = []; open(g, load(g.base)); return true;
}
export function standings(g, comp) {
  if (over(g) && g.report.tables[comp]) return g.report.tables[comp];          // nach Auf- und Abstieg gilt die gespielte Liga
  const ids_ = comp === 'cont' ? (g.season ? g.season.out.continental.entry : []) : g.world.clubs.filter((c) => c.league === comp).map((c) => c.id);
  const list = g.season ? g.season.out.matches.filter((m) => m.comp === comp && (comp !== 'cont' || m.label.startsWith('Ligaphase'))) : [];
  return [...tally(ids_, list).values()].sort((a, b) => b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || g.world.clubs[a.club].name.localeCompare(g.world.clubs[b.club].name, 'de'));
}

export const pack = (g) => JSON.stringify({ app: 'eleven-dynasty', v: 2, club: g.club, base: g.base, log: g.log });
export function unpack(text) {
  let d; try { d = JSON.parse(text); } catch (e) { return null; }
  if (!d || d.app !== 'eleven-dynasty' || d.v !== 2 || typeof d.base !== 'string' || !Number.isInteger(d.club) || !Array.isArray(d.log) || d.log.length > 40000) return null;
  const world = load(d.base); if (!world || !world.clubs[d.club] || !world.my || world.my.club !== d.club) return null;
  const g = { base: d.base, club: d.club, log: [] };
  try {
    open(g, world);
    for (const entry of d.log) { if (!Array.isArray(entry) || apply(g, entry) === undefined) return null; g.log.push(entry); }
  } catch (e) { return null; }
  return g;
}
