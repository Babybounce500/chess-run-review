// Kader-Hilfen. squads[clubId] = Liste der Spieler-Nummern; wird aus den Spielern aufgebaut und mitgeführt.
import { STARTERS, POS } from './config.js';

export function buildSquads(w) {
  const squads = w.clubs.map(() => []);
  for (const id in w.players) { const p = w.players[id]; if (p.club !== null) squads[p.club].push(p.id); }
  return squads;
}
export function lineup(w, squad) {
  const rest = squad.map((id) => w.players[id]).sort((a, b) => b.ab - a.ab || a.id - b.id), eleven = [];
  for (const pos of POS) {
    for (let k = 0; k < STARTERS[pos]; k++) {
      let i = rest.findIndex((p) => p.pos === pos);
      if (i < 0) i = rest.findIndex((p) => p.alt.includes(pos));
      const fit = i >= 0 ? (rest[i].pos === pos ? 0 : 3) : 12;
      if (i < 0) i = rest.findIndex((p) => p.pos !== 'TW');
      if (i < 0) continue;
      eleven.push({ p: rest[i], pos, ab: rest[i].ab - fit }); rest.splice(i, 1);
    }
  }
  return eleven;
}
export function strength(w, squad) {
  const e = lineup(w, squad); if (!e.length) return 20;
  return e.reduce((a, x) => a + x.ab + x.p.form * 0.4, 0) / e.length - (11 - e.length) * 5;
}
// Bei Leihspielern zählt nur der übernommene Anteil (den Rest zahlt der Besitzer, siehe finance.js)
export const wageBill = (w, squad) => squad.reduce((a, id) => { const p = w.players[id]; return a + (p.loan ? p.wage * p.loan.share : p.wage); }, 0);

export function move(w, squads, p, clubId) {
  if (p.club !== null) { const s = squads[p.club]; const i = s.indexOf(p.id); if (i >= 0) s.splice(i, 1); }
  p.club = clubId; p.free = 0;
  if (clubId !== null) squads[clubId].push(p.id);
  else { p.wage = 0; p.until = w.year; for (const key of ['loan', 'role', 'release', 'sellOn', 'buyback', 'pre', 'upset']) delete p[key]; }
}
