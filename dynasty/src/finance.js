// Einnahmen, Ausgaben, Rücklagen und Zahlungsunfähigkeit.
import { IDENTITY, UPKEEP } from './config.js';
import { rand, clamp } from './rng.js';
import { wageBill, move } from './squad.js';
import { loanRest } from './transfer/valuation.js';
import { scoutCost } from './transfer/scouting.js';

// Einnahmentopf je Liga (ohne Teuerung): wird beim Anlegen der Welt festgelegt
// Ein kleiner Teil jedes Ligatopfs wird als Preisgeld in den Pokalen ausgeschüttet
export const CUT = { continental: 0.05, cup: 0.03 };
export function prizes(w, comp) {
  const money = new Map(), add = (id, v) => money.set(id, (money.get(id) || 0) + v);
  const total = Object.values(w.leagues).reduce((a, l) => a + l.pool * w.index, 0), home = (w.leagues.a1.pool + w.leagues.a2.pool) * w.index;
  // Kontinentalliga: 45 % Startgeld, 25 % nach Platz, 30 % für jede erreichte Runde
  const cont = total * CUT.continental, table = comp.continental.table, posSum = (table.length * (table.length + 1)) / 2;
  table.forEach((r, i) => add(r.club, cont * (0.45 / table.length + 0.25 * (table.length - i) / posSum)));
  const stages = comp.continental.ties.slice(1).map((s) => s.ties.flatMap((t) => [t.high, t.low])).concat([[comp.continental.final.home, comp.continental.final.away], [comp.continental.winner]]);
  for (const list of stages) for (const id of list) add(id, cont * 0.3 / stages.length / list.length);
  const cup = home * CUT.cup, rounds = comp.cup.rounds.slice(1).map((r) => r.ties.flatMap((m) => [m.home, m.away])).concat([[comp.cup.winner]]);
  for (const list of rounds) for (const id of list) add(id, cup / rounds.length / list.length);
  return money;
}
export function revenues(w, tables, money = new Map()) {
  for (const league in tables) {
    const home = league === 'a1' || league === 'a2';
    const t = tables[league], pool = w.leagues[league].pool * w.index * (1 - CUT.continental - (home ? CUT.cup : 0)), n = t.length;
    const repSum = t.reduce((a, r) => a + Math.pow(w.clubs[r.club].rep, 3), 0), posSum = (n * (n + 1)) / 2;
    t.forEach((r, i) => {
      const c = w.clubs[r.club];
      let income = pool * (0.46 / n + 0.28 * (n - i) / posSum + 0.26 * Math.pow(c.rep, 3) / repSum);
      if (c.identity === 'investor') income += pool / n * 0.07;
      // Abfederung nach einem Abstieg
      if (c.parachute) { income += c.parachute; c.parachute = 0; }
      c.prize = Math.round(money.get(c.id) || 0); c.revenue = Math.round(income + c.prize);
    });
  }
}

export function closeBooks(w, squads) {
  let broke = 0;
  const rest = loanRest(w);
  for (const c of w.clubs) {
    // Gehälter samt Anteilen für verliehene Spieler; beim Menschen kommen die Scouts dazu
    const wages = Math.max(0, wageBill(w, squads[c.id]) + (rest.get(c.id) || 0) + (c.adj || 0)), upkeep = c.revenue * UPKEEP + scoutCost(w, c.id);
    if (c.ban && c.ban <= w.year) delete c.ban;
    delete c.outs; delete c.adj;
    c.books = { revenue: c.revenue, wages: Math.round(wages), upkeep: Math.round(upkeep), sales: Math.round(c.sales), spent: Math.round(c.spent) };
    c.cash = Math.round(c.cash + c.revenue - wages - upkeep);
    c.sales = 0; c.spent = 0;
    // Große Rücklagen fließen in Stadion, Jugend und an die Eigentümer
    if (c.cash > c.revenue * 0.9) {
      const spend = (c.cash - c.revenue * 0.9) * 0.7; c.cash = Math.round(c.cash - spend); c.invested = Math.round((c.invested || 0) + spend);
      if (rand(w) < spend / Math.max(1, c.revenue) * 0.8) c.youth = clamp(c.youth + 1, 1, 5);
    } else if (rand(w) < 0.08) c.youth = clamp(c.youth - 1, 1, 5);
    // Zahlungsunfähig: Notverkauf der teuersten Verträge, Ansehen leidet
    if (c.cash < -c.revenue * 0.35) {
      broke++; c.insolvencies = (c.insolvencies || 0) + 1;
      const dear = squads[c.id].map((id) => w.players[id]).filter((p) => !p.loan && !p.pre).sort((a, b) => b.wage - a.wage).slice(0, 3);
      for (const p of dear) move(w, squads, p, null);
      // Danach zwei Fenster lang keine Ablösen; offene Raten bleiben bestehen
      // Computerclubs werden entschuldet; beim Menschen bleibt das Minus stehen, sonst wäre die Pleite eine Geldquelle
      if (w.manager !== c.id) c.cash = 0;
      c.rep = clamp(c.rep - 4, 20, 99); c.ban = w.year + 2;
    }
  }
  return broke;
}

// Ansehen und sportlicher Anspruch folgen den Ergebnissen, ziehen aber langsam zur Ausgangslage zurück
export function reputation(w, tables) {
  for (const league in tables) {
    const t = tables[league], n = t.length, base = w.leagues[league].level;
    t.forEach((r, i) => {
      const c = w.clubs[r.club], place = 1 - i / (n - 1);                       // 1 = Meister
      c.rep = Math.round(clamp(c.rep * 0.88 + (base - 14 + place * 30) * 0.08 + c.home * 0.04, 20, 99) * 10) / 10;
    });
  }
}
export function ambitions(w) {
  for (const league in w.leagues) {
    const list = w.clubs.filter((c) => c.league === league), mean = list.reduce((a, c) => a + c.revenue, 0) / list.length;
    // Anspruch ergibt sich aus der Wirtschaftskraft
    for (const c of list) c.level = Math.round(clamp(w.leagues[league].level + Math.log(c.revenue / mean) * 10, 40, 90) * 10) / 10;
  }
}
