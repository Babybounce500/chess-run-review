// Scouting: Fremde Werte erscheinen als Spanne, die mit Beobachtung schmaler wird.
// Jeder Scout hat eine Heimatregion und seinen eigenen, festen Irrtum (aus Scout und Spieler berechnet, kein Würfeln).
import { LEAGUES } from '../config.js';
import { clamp, int, rand } from '../rng.js';
import { marketValue } from '../value.js';
import { market, say, no, isHuman, has, playerOf } from './rules.js';

export const SCOUTS = 3;
// Fester Wert zwischen -1 und 1
function noise(a, b, c) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + c * 7919, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x2c1b3c6d); h ^= h >>> 13;
  return ((h >>> 0) / 4294967295) * 2 - 1;
}
// Scouts anlegen, wenn ein Verein einen Manager bekommt
export function hireScouts(w) {
  const m = market(w); if (m.scouts.length) return;
  const home = w.clubs[w.manager].league, regions = [home, ...LEAGUES.map((l) => l.id).filter((id) => id !== home)];
  for (let i = 0; i < SCOUTS; i++) m.scouts.push({ id: i + 1, region: i === 0 ? home : regions[int(w, 1, regions.length - 1)], skill: Math.round((0.45 + rand(w) * 0.45) * 100) / 100, seed: int(w, 1, 1e9), target: null });
}
export const scoutCost = (w, club) => (isHuman(w, club) && w.market ? w.market.scouts.reduce((a, s) => a + Math.round(s.skill * s.skill * 120 * w.index), 0) : 0);

// Auftrag: ein Spieler oder eine ganze Liga
export function assignScout(w, scoutId, target) {
  const s = market(w).scouts.find((x) => x.id === scoutId);
  const p = target && typeof target === 'object' ? playerOf(w, target.player) : null, league = target && typeof target === 'object' && has(w.leagues, target.league) ? target.league : null;
  if (!s || (target !== null && !p && !league)) return no('ungueltig');
  s.target = target === null ? null : p ? { player: p.id } : { league };
  return say('angenommen', 'ok');
}
const leagueOf = (w, p) => (p.club === null ? null : w.clubs[p.club].league);
function observe(w, days) {
  const m = market(w), round = (v) => Math.round(Math.min(1, v) * 1000) / 1000;
  for (const s of m.scouts) {
    const t = s.target; if (!t) continue;
    if (t.player !== undefined) {
      const p = w.players[t.player]; if (!p) { s.target = null; continue; }
      const gain = s.skill * (leagueOf(w, p) === s.region ? 0.14 : 0.06) * days;
      m.seen[p.id] = round((m.seen[p.id] || 0) + gain);
    } else m.areas[t.league] = round(Math.min(0.5, (m.areas[t.league] || 0) + s.skill * (t.league === s.region ? 0.025 : 0.01) * days));
  }
}
export const scoutDay = (w) => observe(w, 1);
export function scoutSeason(w) {
  if (!w.market || !w.market.scouts.length) return;
  observe(w, 6);
  for (const id in w.market.areas) w.market.areas[id] = Math.round(w.market.areas[id] * 0.8 * 1000) / 1000;
}
// Kenntnisstand 0 bis 1
export function knowledge(w, p) {
  const m = market(w);
  if (w.manager === undefined || w.manager === null) return 0;
  const owner = p.loan ? p.loan.from : p.club;
  if (owner === w.manager || p.club === w.manager) return 1;
  const league = leagueOf(w, p), own = w.clubs[w.manager].league;
  return clamp((league === own ? 0.35 : 0.1) + (m.areas[league] || 0) + (m.seen[p.id] || 0), 0, 1);
}
// Wer die Region kennt, irrt weniger
function expert(w, p) {
  const m = market(w), league = leagueOf(w, p);
  let best = null, score = -1;
  for (const s of m.scouts) { const v = s.skill + (s.region === league ? 0.3 : 0) + (s.target && s.target.player === p.id ? 0.2 : 0); if (v > score) { score = v; best = s; } }
  return best;
}
// Das, was der Manager über einen Spieler sehen darf. Nie die verdeckten Rohwerte für Fremde ausgeben.
export function scoutView(w, playerId) {
  const p = playerOf(w, playerId); if (!p) return null;
  const k = knowledge(w, p), s = expert(w, p);
  const range = (truth, spread, salt, lo = 1, hi = 99) => {
    const half = spread * (1 - k);
    if (half < 0.5) return [Math.round(truth), Math.round(truth)];
    const centre = truth + (s ? noise(s.seed, p.id, salt) * (1 - s.skill * 0.6) : 0) * half;
    return [clamp(Math.floor(centre - half), lo, hi), clamp(Math.ceil(centre + half), lo, hi)];
  };
  const ab = range(p.ab, 10, 1), pot = range(p.pot, 16, 2);
  pot[0] = Math.max(pot[0], ab[0]); pot[1] = Math.max(pot[1], ab[1]);
  const value = (i) => marketValue(w, { ...p, ab: ab[i], pot: pot[i] }).value;
  return { id: p.id, name: p.n, age: p.age, pos: p.pos, alt: [...p.alt], club: p.club, knowledge: Math.round(k * 100) / 100, ab, pot, value: [value(0), value(1)],
    attributes: p.a.map((v, i) => range(v, 14, 10 + i)), scout: s && k < 1 ? s.id : null };
}
