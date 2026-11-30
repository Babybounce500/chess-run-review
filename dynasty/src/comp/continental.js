// Kontinentalliga: 36 Vereine, vier Lostöpfe, je zwei Gegner pro Topf (einmal daheim, einmal auswärts),
// keine Gegner aus dem eigenen Land, acht Spieltage ohne Doppeltermin.
// Verfahren: ein fertiges Gerüst aus Losplätzen wählen und die Vereine passend darauf setzen.
import { shuffle, rand, int, pick } from '../rng.js';
import { FRAMES } from './frames.js';

export const ENTRY = { a1: 8, cm: 7, vl: 6, ro: 5, nv: 5, is: 5 };
export const POTS = 4, ROUNDS = 8, PER_COUNTRY = 3;
const potOf = (slot) => Math.floor(slot / 9);
export const decode = (code) => Array.from({ length: ROUNDS }, (_, d) => Array.from({ length: 18 }, (_, m) => [parseInt(code[d * 36 + m * 2], 36), parseInt(code[d * 36 + m * 2 + 1], 36)]));

// Lostöpfe nach Stärke, aber höchstens drei Vereine eines Landes je Topf (sonst gäbe es keine gültige Auslosung)
export function pots(teams) {
  const list = teams.map((t, rank) => ({ t, rank, pot: potOf(rank) }));
  const count = (p, c) => list.filter((x) => x.pot === p && x.t.country === c).length;
  for (let guard = 0; guard < 60; guard++) {
    const full = list.find((x) => count(x.pot, x.t.country) > PER_COUNTRY); if (!full) break;
    // den Tausch mit dem kleinsten Rangabstand suchen, der keine neue Überfüllung erzeugt
    let best = null;
    for (const a of list.filter((x) => x.pot === full.pot && x.t.country === full.t.country)) for (const b of list) {
      if (b.pot === a.pot || b.t.country === a.t.country || count(b.pot, a.t.country) >= PER_COUNTRY || count(a.pot, b.t.country) >= PER_COUNTRY) continue;
      const gap = Math.abs(a.rank - b.rank); if (!best || gap < best.gap) best = { a, b, gap };
    }
    if (!best) break;
    [best.a.pot, best.b.pot] = [best.b.pot, best.a.pot];
  }
  return list.sort((a, b) => a.pot - b.pot || a.rank - b.rank).map((x) => x.t);
}
// Vereine innerhalb ihres Topfs so auf die Plätze verteilen, dass keine Landsleute aufeinandertreffen
function seat(w, edges, teams) {
  const seats = []; for (let p = 0; p < POTS; p++) seats.push(...shuffle(w, teams.slice(p * 9, p * 9 + 9)));
  const near = seats.map(() => []); for (const [a, b] of edges) { near[a].push(b); near[b].push(a); }
  const bad = (i) => near[i].reduce((n, j) => n + (seats[i].country === seats[j].country ? 1 : 0), 0);
  let now = edges.reduce((n, [a, b]) => n + (seats[a].country === seats[b].country ? 1 : 0), 0);
  for (let i = 0; i < 4000 && now; i++) {
    const p = int(w, 0, 3), a = p * 9 + int(w, 0, 8), b = p * 9 + int(w, 0, 8); if (a === b || seats[a].country === seats[b].country) continue;
    const link = () => (near[a].includes(b) && seats[a].country === seats[b].country ? 1 : 0);
    const before = bad(a) + bad(b) - link();
    [seats[a], seats[b]] = [seats[b], seats[a]];
    const diff = bad(a) + bad(b) - link() - before;
    if (diff <= 0 || rand(w) < 0.003) now += diff; else [seats[a], seats[b]] = [seats[b], seats[a]];
  }
  return now ? null : seats;
}
// teams: [{ id, country }] in Topfreihenfolge (siehe pots) -> acht Spieltage mit Paarungen [heim, gast]
export function draw(w, teams) {
  if (teams.length !== 36) throw new Error('36 Vereine nötig');
  for (let attempt = 0; attempt < 600; attempt++) {
    const frame = decode(pick(w, FRAMES)), seats = seat(w, frame.flat(), teams); if (!seats) continue;
    const days = shuffle(w, frame).map((day) => day.map(([a, b]) => [seats[a].id, seats[b].id]));
    orient(w, days, new Map(teams.map((t, i) => [t.id, potOf(i)])));
    return days;
  }
  throw new Error('Auslosung nicht gelungen');
}
// Heimrecht: je Topfpaar bilden die Paarungen Ringe; jeder Ring wird in eine Richtung durchlaufen
function orient(w, days, pot) {
  const groups = new Map();
  for (const day of days) for (const m of day) { const k = [pot.get(m[0]), pot.get(m[1])].sort().join('-'); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(m); }
  for (const list of groups.values()) {
    const open = new Set(list);
    while (open.size) {
      const m = open.values().next().value; if (rand(w) < 0.5) m.reverse();
      open.delete(m); let at = m[1];
      for (;;) { const next = [...open].find((x) => x[0] === at || x[1] === at); if (!next) break; if (next[0] !== at) next.reverse(); open.delete(next); at = next[1]; }
    }
  }
}
