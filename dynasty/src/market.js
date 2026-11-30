// Transferfenster als Ablauf über Tage, Vertragsende und Mindestkader. Die Logik des Markts liegt in transfer/.
import { TARGET, MINIMUM, SQUAD, POS } from './config.js';
import { int, clamp } from './rng.js';
import { wageDemand } from './value.js';
import { buildSquads, move } from './squad.js';
import { youngster } from './player.js';
import { R, market, stamp, isHuman, say, no, has } from './transfer/rules.js';
import { playerDemand, stays, fullWages, remember, worth } from './transfer/valuation.js';
import { sink } from './transfer/obligations.js';
import { scoutDay } from './transfer/scouting.js';
import { wageBudget, trim, wanted, startMarket, aiDay, endMarket } from './transfer/ai.js';

export { wageBudget };

// ---------- Fenster: öffnen, Tag für Tag, schließen ----------
export function openWindow(w, type = 'summer') {
  const m = market(w);
  if (m.window) return no('falsche_stufe');
  if (!has(R.days, type)) return no('ungueltig');
  if (m.done >= w.year * 2 + (type === 'winter' ? 1 : 0)) return no('falsche_stufe');
  m.window = { type, year: w.year, day: 1, days: R.days[type] }; m.log = []; m.inbox = []; m.listed = []; m.talks = [];
  startMarket(w, buildSquads(w));
  return say('angenommen', 'ok', { window: { ...m.window } });
}
// Die Computerclubs handeln einen Tag lang, dann rückt die Uhr vor
export function marketDay(w) {
  const m = market(w);
  if (!m.window) return no('kein_fenster');
  if (m.window.day > m.window.days) return say('angenommen', 'ok', { done: true, day: m.window.day });
  aiDay(w, buildSquads(w)); scoutDay(w); m.window.day++;
  return say('angenommen', 'ok', { done: m.window.day > m.window.days, day: m.window.day });
}
export function closeWindow(w) {
  const m = market(w);
  if (!m.window) return no('kein_fenster');
  while (m.window.day <= m.window.days) marketDay(w);
  const squads = buildSquads(w);
  endMarket(w, squads);
  w.names = new Set(Object.values(w.players).map((p) => p.n));
  for (const c of w.clubs) { if (!isHuman(w, c.id)) trim(w, squads, c); fill(w, squads, c); }
  const log = m.log;
  // Beim Menschen für den Saisonbericht merken
  if (w.manager !== undefined && w.manager !== null) m.season = (m.season || []).concat(log);
  m.done = stamp(w); m.window = null; m.log = []; m.talks = []; m.inbox = []; m.listed = [];
  return say('angenommen', 'ok', { log });
}
// Ganzes Fenster ohne Eingriff (bereits offene werden zu Ende gespielt)
export function transferWindow(w, squads, type) {
  if (!market(w).window) openWindow(w, type);
  const { log } = closeWindow(w), fresh = buildSquads(w);
  squads.forEach((s, i) => { s.length = 0; s.push(...fresh[i]); });
  return log;
}

// Mindestgrößen sicherstellen: erst Vereinslose, sonst Nachwuchs
export function fill(w, squads, club) {
  const count = (pos) => squads[club.id].filter((id) => w.players[id].pos === pos).length;
  const add = (pos) => {
    // Voller Kader: zuerst den schwächsten Entbehrlichen gehen lassen
    if (squads[club.id].length >= SQUAD.max) {
      const out = squads[club.id].map((id) => w.players[id]).filter((p) => p.pos !== pos && !p.loan && !p.pre && count(p.pos) > MINIMUM[p.pos]).sort((a, b) => a.ab - b.ab)[0];
      if (out) move(w, squads, out, null);
    }
    // Der Mensch bekommt als Notlösung nur schwache Vereinslose, sonst gäbe es gute Spieler ohne Handgeld
    const cap = club.level + (isHuman(w, club.id) ? -6 : 4);
    let best = null;
    for (const id in w.players) { const p = w.players[id]; if (p.club === null && p.pos === pos && p.ab <= cap && (!best || p.ab > best.ab)) best = p; }
    if (best && best.ab > club.level - 14) {
      move(w, squads, best, club.id); best.wage = wageDemand(w, best, 0.9); best.until = w.year + (best.age >= 32 ? 1 : int(w, 1, 3));
      remember(w, best, worth(w, best) * 0.1);
    } else { const y = youngster(w, w.leagues[club.league].country, w.leagues[club.league].level, club.youth, pos); w.players[y.id] = y; move(w, squads, y, club.id); y.wage = wageDemand(w, y, 0.8); y.until = w.year + 3; }
  };
  for (const pos of POS) while (count(pos) < MINIMUM[pos]) add(pos);
  let guard = 0;
  while (squads[club.id].length < SQUAD.min + 1 && guard++ < 14) add(POS.map((pos) => [pos, TARGET[pos] - count(pos)]).sort((a, b) => b[1] - a[1])[0][0]);
}

// Vertragsende: verlängern oder gehen lassen. Beim Menschen gilt: Wer nicht verlängert wurde, geht.
export function contracts(w, squads) {
  for (const club of w.clubs) {
    const list = squads[club.id].map((id) => w.players[id]).filter((p) => p.until <= w.year && !p.loan).sort((a, b) => b.ab - a.ab);
    for (const p of list) {
      if (isHuman(w, club.id)) { move(w, squads, p, null); continue; }
      const d = playerDemand(w, squads, p, club, { role: 'rotation' }), wage = d.wage;
      const fits = fullWages(w, squads, club.id) - p.wage + wage <= wageBudget(club) * 1.08;
      if (wanted(w, squads, club, p) && fits && (p.upset || 0) < 2 && stays(w, squads, p, club, wage)) {
        sink(w, club.id, d.signing + d.agent);
        p.wage = wage; p.until = w.year + clamp(p.age >= 32 ? 1 : p.age >= 29 ? int(w, 1, 3) : int(w, 2, 5), 1, 5); delete p.upset; delete p.release;
      } else move(w, squads, p, null);
    }
  }
}
