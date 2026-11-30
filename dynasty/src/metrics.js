// Messwerte für die Abnahme. Verändert die Welt nicht.
import { POS } from './config.js';
import { marketValue } from './value.js';
import { buildSquads } from './squad.js';

export function measure(w, report) {
  const squads = buildSquads(w), players = Object.values(w.players), inClub = players.filter((p) => p.club !== null);
  const values = inClub.map((p) => marketValue(w, p).value).sort((a, b) => b - a);
  const top = values.slice(0, 500).reduce((a, b) => a + b, 0) / 500;
  const sizes = squads.map((s) => s.length), keepers = squads.map((s) => s.filter((id) => w.players[id].pos === 'TW').length);
  const leagues = {};
  for (const id in w.leagues) {
    const list = inClub.filter((p) => w.clubs[p.club].league === id);
    leagues[id] = { age: list.reduce((a, p) => a + p.age, 0) / list.length, ab: list.reduce((a, p) => a + p.ab, 0) / list.length };
  }
  const paid = report ? report.transfers.filter((t) => t.fee > 0) : [];
  return {
    year: w.year, players: players.length, free: players.length - inClub.length, top500: top, topValue: values[0], index: w.index,
    sizeMin: Math.min(...sizes), sizeMax: Math.max(...sizes), keeperMin: Math.min(...keepers),
    leagues, broke: report ? report.broke : 0,
    hoard: Math.max(...w.clubs.map((c) => c.cash / Math.max(1, c.revenue))), debt: Math.min(...w.clubs.map((c) => c.cash / Math.max(1, c.revenue))),
    transfers: report ? report.transfers.length : 0, paid: paid.length,
    feeMean: paid.length ? paid.reduce((a, t) => a + t.fee, 0) / paid.length : 0,
    feeTop: paid.length ? Math.max(...paid.map((t) => t.fee)) : 0,
    feePerValue: paid.length ? paid.reduce((a, t) => a + t.fee / Math.max(1, t.value), 0) / paid.length : 0,
    wageShare: w.clubs.reduce((a, c) => a + (c.books ? c.books.wages : 0), 0) / Math.max(1, w.clubs.reduce((a, c) => a + (c.books ? c.books.revenue : 0), 0)),
    positions: Object.fromEntries(POS.map((pos) => [pos, inClub.filter((p) => p.pos === pos).length]))
  };
}
// Jährliches Wachstum aus einer Ausgleichsgeraden (robuster als nur Anfang gegen Ende)
export function growth(series) {
  const n = series.length, ys = series.map(Math.log), mx = (n - 1) / 2, my = ys.reduce((a, b) => a + b, 0) / n;
  let a = 0, b = 0; for (let i = 0; i < n; i++) { a += (i - mx) * (ys[i] - my); b += (i - mx) ** 2; }
  return Math.exp(a / b) - 1;
}
