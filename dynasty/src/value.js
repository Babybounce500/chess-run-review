// Marktwert, Gehaltsforderung, Preisvorstellung des Verkäufers und Wechselwille. Jede Zahl ist aufschlüsselbar.
import { IDENTITY, STARTERS, MINIMUM, TARGET } from './config.js';
import { clamp } from './rng.js';

const curve = (table, x) => {
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) { const [x1, y1] = table[i - 1], [x2, y2] = table[i]; if (x <= x2) return y1 + (y2 - y1) * (x - x1) / (x2 - x1); }
  return table[table.length - 1][1];
};
const AGE = [[16, 0.8], [18, 0.95], [21, 1.15], [24, 1.2], [26, 1.1], [28, 0.9], [30, 0.62], [32, 0.38], [34, 0.2], [37, 0.08]];
const CONTRACT = [[0, 0.12], [1, 0.52], [2, 0.84], [3, 1], [4, 1.08], [5, 1.12]];
const POSITION = { TW: 0.8, IV: 0.9, AV: 0.85, ZM: 1, FL: 1.05, ST: 1.2 };

export const priceIndex = (w) => w.index;
export const wageDemand = (w, p, factor = 1) => Math.max(10, Math.round(34 * Math.pow(1.132, p.ab - 50) * (p.age < 20 ? 0.55 : p.age < 23 ? 0.8 : p.age > 32 ? 0.85 : 1) * factor * w.index));
export const yearsLeft = (w, p) => (p.club === null ? 0 : Math.max(0, p.until - w.year));

export function marketValue(w, p) {
  const league = p.club === null ? null : w.leagues[w.clubs[p.club].league];
  const youth = curve([[19, 1], [23, 0.55], [26, 0.2], [28, 0]], p.age);
  const parts = {
    base: 55 * Math.pow(1.165, p.ab - 50),
    age: curve(AGE, p.age),
    potential: 1 + Math.min(14, Math.max(0, p.pot - p.ab)) * 0.07 * youth,
    contract: curve(CONTRACT, yearsLeft(w, p)),
    position: POSITION[p.pos],
    form: 1 + p.form * 0.03,
    league: league ? league.factor : 0.8,
    index: w.index
  };
  const value = Object.values(parts).reduce((a, b) => a * b, 1);
  return { value: Math.max(10, Math.round(value)), parts };
}

// Rang des Spielers auf seiner Position im Verein: 0 = bester
export function rankIn(w, squad, p) { let r = 0; for (const id of squad) { const q = w.players[id]; if (q.pos === p.pos && q.id !== p.id && (q.ab > p.ab || (q.ab === p.ab && q.id < p.id))) r++; } return r; }

// Aufschlag für erwartete Entwicklung: Der Verein kennt sein Talent und verschenkt die nächsten Jahre nicht
export function talentPremium(p) {
  if (p.age > 23) return 1;
  const gain = Math.max(0, p.pot - p.ab) * (p.age <= 21 ? 0.5 : 0.3);
  return Math.min(3, 1 + (Math.pow(1.165, gain) - 1) * 0.55);
}
// Ab welcher Ablöse der Verein verkauft. null = unverkäuflich (mit Grund)
export function askingPrice(w, squads, p, buyer, window = 'summer') {
  const seller = w.clubs[p.club], squad = squads[p.club];
  const same = squad.filter((id) => w.players[id].pos === p.pos).length, rank = rankIn(w, squad, p);
  if (same <= MINIMUM[p.pos] || squad.length <= 18) return { price: null, reason: 'Kein Ersatz im Kader' };
  const parts = {
    market: marketValue(w, p).value,
    importance: rank < STARTERS[p.pos] ? 1.35 : rank < STARTERS[p.pos] + 1 ? 1.12 : 0.88,
    replacement: same <= MINIMUM[p.pos] + 1 ? 1.15 : 1,
    money: seller.cash < 0 ? 0.82 : seller.cash > seller.revenue * 0.8 ? 1.1 : 1,
    rival: buyer && seller.rival === buyer.id ? 1.3 : 1,
    window: window === 'winter' ? 1.15 : 1,
    identity: IDENTITY[seller.identity].sell,
    surplus: (same > TARGET[p.pos] && rank > STARTERS[p.pos]) || squad.length > 27 ? 0.85 : 1,
    unhappy: p.upset ? 0.92 : 1,
    talent: talentPremium(p),
    floor: 1
  };
  // Untergrenze: Unter Wert wird nur verkauft, wer überzählig ist oder wenn das Geld fehlt
  const product = Object.values(parts).reduce((a, b) => a * b, 1), least = parts.market * parts.talent * (parts.surplus < 1 || seller.cash < 0 ? 0.75 : 0.9);
  if (product < least) parts.floor = least / product;
  const price = Math.round(Math.max(product, least));
  return { price, parts, reason: rank < STARTERS[p.pos] ? 'Stammspieler' : 'verhandelbar' };
}

// Will der Spieler zum neuen Verein? Liefert Punktzahl und den wichtigsten Grund.
export function wantsToJoin(w, squads, p, buyer, wage) {
  const from = p.club === null ? null : w.clubs[p.club];
  const better = squads[buyer.id].filter((id) => { const q = w.players[id]; return q.pos === p.pos && q.ab > p.ab; }).length;
  const plays = better < STARTERS[p.pos];
  const reasons = [
    ['Ansehen des Vereins', from ? (buyer.rep - from.rep) * (0.5 + p.trait.ambition * 0.35) : 6],
    ['Spielzeit', (plays ? 6 : -7 - (better - STARTERS[p.pos]) * 3) * (0.5 + p.trait.minutes * 0.4)],
    ['Gehalt', clamp((wage / Math.max(10, p.wage || wage) - 1) * 30, -25, 18)],
    ['Treue zum Verein', from ? -p.trait.loyalty * 4 : 0]
  ];
  const score = reasons.reduce((a, r) => a + r[1], 0);
  const main = [...reasons].sort((a, b) => (score > 0 ? b[1] - a[1] : a[1] - b[1]))[0][0];
  return { ok: score > 0, score, reason: main, plays };
}
