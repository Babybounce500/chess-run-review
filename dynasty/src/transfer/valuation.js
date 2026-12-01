// Bewertung: Was ist ein Paket dem Verkäufer wert, was kostet es den Käufer, was verlangt der Spieler, was darf er kosten?
// Grundsatz: Die KI rechnet immer vorsichtig gegen sich selbst. Als Verkäufer zinst sie ab und misstraut Bedingungen,
// als Käufer zählt sie ihre Schulden voll und Bedingungen eher zu hoch.
import { STARTERS, TARGET, MINIMUM, SQUAD, AGENT } from '../config.js';
import { clamp } from '../rng.js';
import { marketValue, wantsToJoin, wageDemand, rankIn, yearsLeft, askingPrice } from '../value.js';
import { wageBill } from '../squad.js';
import { R, market, isHuman } from './rules.js';

export const worth = (w, p) => marketValue(w, p).value;
const withContract = (w, p, years) => worth(w, { ...p, until: w.year + years });
const countAt = (w, squad, pos) => squad.reduce((n, id) => n + (w.players[id].pos === pos ? 1 : 0), 0);

// ---------- Verkäufer ----------
// Wie oft spielt er beim neuen Verein? Grundlage für die Wahrscheinlichkeit von Einsatzboni
export function bonusChance(w, squads, p, buyer, apps) {
  const rank = rankIn(w, squads[buyer.id], p), games = rank < STARTERS[p.pos] ? 30 : rank < STARTERS[p.pos] + 1 ? 15 : 5;
  const years = p.age >= 32 ? 1.5 : 3;
  return clamp(games * years / apps - 0.4, 0, 1);
}
const expectedLater = (w, p) => worth(w, p) * (p.age <= 22 ? 1.5 : p.age <= 25 ? 1.15 : p.age <= 28 ? 0.8 : 0.4);

// Barwert eines Angebots für den abgebenden Verein, aufgeschlüsselt
export function sellerValue(w, squads, p, buyer, terms, pain) {
  const parts = [], V = worth(w, p), disc = (v, years) => v / Math.pow(1 + R.sellerRate, years);
  const add = (code, text, nominal, value) => { if (nominal || value) parts.push({ code, text, nominal: Math.round(nominal), value: Math.round(value) }); };
  const base = pain ?? V;
  add('sofort', 'Sofortzahlung', terms.now, terms.now);
  terms.rates.forEach((v, i) => add('rate', 'Rate nach ' + (i + 1) + ' Jahr(en), abgezinst', v, disc(v, i + 1)));
  let bonus = 0, nominal = 0;
  for (const b of terms.bonus) { nominal += b.sum; bonus += disc(b.sum * bonusChance(w, squads, p, buyer, b.apps) * 0.7, 2); }
  bonus = Math.min(bonus, base * R.softBonus);
  const share = Math.min(terms.sellOn * expectedLater(w, p) * 0.35, base * R.softSellOn);
  const back = terms.buyback ? Math.min(Math.max(0, V * 1.6 - terms.buyback) * 0.15, base * R.softBuyback) : 0;
  const soft = bonus + share + back, cut = soft > base * R.softAll ? base * R.softAll / soft : 1;
  add('bonus', 'Einsatzboni nach Wahrscheinlichkeit', nominal, bonus * cut);
  add('weiterverkauf', 'Beteiligung am Weiterverkauf', 0, share * cut);
  add('rueckkauf', 'Rückkaufrecht', 0, back * cut);
  return { total: parts.reduce((a, x) => a + x.value, 0), parts };
}
// Was kostet das Paket den Käufer? Jede mögliche Zahlung zum vollen Betrag, sonst ließe er sich
// mit riesigen "unwahrscheinlichen" Boni beliebig teuer machen
export function buyerCost(w, p, terms) {
  if (terms.loan) return terms.loan.fee + (terms.loan.duty ? terms.loan.option : 0);
  const V = worth(w, p);
  let cost = terms.now + terms.rates.reduce((a, b) => a + b, 0);
  for (const b of terms.bonus) cost += b.sum;
  cost += terms.sellOn * Math.max(V, expectedLater(w, p));
  if (terms.buyback) cost += Math.max(0, Math.max(V * 1.6, expectedLater(w, p) * 1.5) - terms.buyback) * 0.5;
  return Math.round(cost);
}
// Leihe: Was verlangt der Besitzer?
export function loanDemand(w, squads, p, buyer, windowType) {
  const sale = askingPrice(w, squads, p, buyer, windowType), young = p.age <= 22;
  const starter = rankIn(w, squads[p.club], p) < STARTERS[p.pos];
  const parts = { use: Math.round(worth(w, p) * (young ? 0.02 : 0.08)), wage: Math.round(p.wage * 0.5) };
  // Kaufsumme: nie unter dem Verkaufspreis und nie unter der erwarteten Entwicklung
  const option = sale.price === null ? null : Math.round(Math.max(sale.price, expectedLater(w, p)) * 1.15);
  return { pain: parts.use + parts.wage, parts, share: young ? 0.25 : 0.5, option, sale: sale.price, starter };
}

// ---------- Marktgedächtnis und Gebotsgrenze der KI ----------
export function memoryCap(w, p) {
  if (!p.deal) return Infinity;
  const [year, cost, ab] = p.deal, t = w.year - year, m = R.memory;
  if (t >= m.years) return Infinity;
  return Math.round(cost * (m.now + m.step * t) * Math.exp(m.ability * Math.max(0, p.ab - ab)));
}
export const remember = (w, p, cost) => { p.deal = [w.year, Math.max(0, Math.round(cost)), p.ab]; };

// Höchstgebot eines KI-Vereins für diesen Spieler (gleich, ob der Verkäufer Mensch oder KI ist)
export function maxBid(w, squads, buyer, p, { listed = false, panic = false } = {}) {
  const squad = squads[buyer.id], rank = rankIn(w, squad, p), count = countAt(w, squad, p.pos);
  const better = squad.map((id) => w.players[id]).filter((q) => q.pos === p.pos).sort((a, b) => b.ab - a.ab)[STARTERS[p.pos] - 1];
  let factor = 0;
  if (rank < STARTERS[p.pos]) factor = 1.15 + clamp((p.ab - (better ? better.ab : p.ab - 6)) / 20, 0, R.bidTop - 1.15);
  else if (count < TARGET[p.pos]) factor = 1.02;
  else if (p.age <= 21 && p.pot > buyer.level + 3) factor = 1.0;
  else if (p.ab > buyer.level - 3 && count <= TARGET[p.pos]) factor = 0.9;
  if (!factor) return { max: 0, factor: 0, memory: null };
  if (panic) factor += 0.1;
  if (listed) factor *= R.bidListed;
  // Ausverkauf trifft den Menschen: Er handelt den Preis bis ans Limit hoch, Computerclubs verlangen nur ihren Preis
  const outs = p.club !== null && isHuman(w, p.club) ? w.clubs[p.club].outs || 0 : 0, sellout = Math.max(R.sellout.floor, 1 - R.sellout.step * Math.max(0, outs + 1 - R.sellout.free));
  factor *= sellout;
  const memory = memoryCap(w, p), max = Math.round(Math.min(worth(w, p) * factor, memory));
  return { max, factor, sellout, memory: memory === Infinity ? null : memory };
}

// ---------- Spieler und Berater ----------
export const annuity = (years) => { let a = 0; for (let t = 0; t < years; t++) a += 1 / Math.pow(1.05, t); return a; };
export const maxYears = (p) => (p.age >= 34 ? 1 : p.age >= 32 ? 2 : p.age >= 30 ? 3 : 5);

// Rolle, die der Spieler mindestens erwartet, und ob man ihm eine Zusage glaubt
export function roleCheck(w, squads, p, buyer, role) {
  const squad = squads[buyer.id].filter((id) => id !== p.id), rank = rankIn(w, squad, p), starter = rank < STARTERS[p.pos];
  if (role === 'talent' && p.age > 21) return 'unglaubwuerdig';
  if (role === 'stamm') {
    const promised = squad.filter((id) => { const q = w.players[id]; return q.pos === p.pos && q.role && q.role[0] === 'stamm'; }).length;
    const mates = squad.map((id) => w.players[id]).filter((q) => q.pos === p.pos).sort((a, b) => b.ab - a.ab);
    if (promised >= STARTERS[p.pos] || (mates[STARTERS[p.pos] - 1] && p.ab < mates[STARTERS[p.pos] - 1].ab - 4)) return 'unglaubwuerdig';
  }
  if (starter && p.age > 21 && p.trait.minutes >= 1 && role !== 'stamm' && (p.trait.minutes >= 2 || role === 'ergaenzung')) {
    const promised = squad.filter((id) => { const q = w.players[id]; return q.pos === p.pos && q.role && q.role[0] === 'stamm'; }).length;
    if (promised < STARTERS[p.pos]) return 'rolle';
  }
  return null;
}
export function bestRole(w, squads, p, buyer) {
  const rank = rankIn(w, squads[buyer.id].filter((id) => id !== p.id), p);
  const wish = rank < STARTERS[p.pos] ? ['stamm', 'rotation'] : p.age <= 21 ? ['talent', 'ergaenzung'] : rank < STARTERS[p.pos] + 1 ? ['rotation', 'ergaenzung'] : ['ergaenzung', 'rotation'];
  return wish.find((r) => !roleCheck(w, squads, p, buyer, r)) || wish[0];
}
const ROLE_WAGE = { stamm: 0.96, rotation: 1.0, talent: 0.98, ergaenzung: 1.07 };

// Forderung von Spieler und Berater, aufgeschlüsselt
export function playerDemand(w, squads, p, buyer, { role = 'rotation', fee = 0, release = 0 } = {}) {
  const hesitate = fair(w, buyer.id) ? reluctance(w, squads, p, buyer, role) : null;
  const renewal = p.club === buyer.id, V = worth(w, p);
  const base = wageDemand(w, p);
  const join = renewal ? null : wantsToJoin(w, squads, p, buyer, base);
  const parts = {
    base,
    change: renewal ? 1.02 : p.club === null ? 1 : 1.05,
    appeal: join ? clamp(1 - join.score * 0.004, 0.95, 1.12) : 1,
    role: ROLE_WAGE[role],
    upset: p.upset && renewal ? 1.2 : 1,
    release: release && release <= V * 3 ? 0.96 : 1,
    stay: hesitate ? hesitate.premium : 1
  };
  const wage = Math.max(10, Math.round(Object.values(parts).reduce((a, b) => a * b, 1)));
  // Wer billig oder ablösefrei zu haben ist, will am gesparten Geld beteiligt werden
  const relief = renewal ? 0 : Math.round(0.45 * Math.max(0, withContract(w, p.club === null ? { ...p, club: buyer.id } : p, 3) - (p.club === null ? worth(w, { ...p, club: buyer.id, until: w.year }) : V)));
  const signing = Math.round(wage * 0.2) + relief, agent = Math.max(2, Math.round(wage * 0.1 + fee * AGENT));
  return { wage, signing, agent, relief, minWage: Math.ceil(wage * R.wageFloor), minAgent: Math.ceil(agent * R.agentFloor), maxYears: maxYears(p), parts };
}
// ---------- Fairer Markt für den Menschen ----------
// Wer zögert, verlangt mehr Geld, statt das Gespräch zu beenden. Die zugesagte Rolle zählt mit.
// Computerclubs rechnen weiter wie bisher.
export const fair = (w, club) => isHuman(w, club) && !!(w.market && w.market.fair);
const PULL = { stamm: 8, rotation: 5, talent: 4, ergaenzung: 0 };
export function reluctance(w, squads, p, buyer, role) {
  const renewal = p.club === buyer.id, join = wantsToJoin(w, squads, renewal ? { ...p, club: null } : p, buyer, wageDemand(w, p));
  let score = join.score + (PULL[role] || 0);
  // Einem Verein im Ausverkauf (mehr als zwei Verkäufe in dieser Saison) kommt niemand entgegen: sonst lohnt sich Handeln im großen Stil
  if (!renewal && (buyer.outs || 0) > R.sellout.free) { const stay = join.score > 0 && !tooBig(p, buyer); return { ok: stay, premium: 1, deficit: Math.max(0, -join.score), code: stay ? null : tooBig(p, buyer) ? 'verein_zu_klein' : joinCode(join) }; }
  // Eigene Spieler kennen das Umfeld; Vereinslose wollen wieder spielen
  if (renewal) score += 6 + p.trait.loyalty * 5 - p.trait.ambition * Math.max(0, p.ab - buyer.level - 2) * 2;
  else if (p.club === null) score += 8;
  const gone = tooBig(p, buyer) && (!renewal || p.trait.ambition === 2);
  const deficit = Math.max(0, -score), ok = !gone && deficit <= (renewal ? 35 : 20);
  const premium = ok && deficit > 0 ? Math.round((1.03 + deficit * (renewal ? 0.008 : 0.012)) * 100) / 100 : 1;
  const code = ok ? null : renewal ? 'will_gehen' : gone ? 'verein_zu_klein' : joinCode(join);
  return { ok, premium, deficit, code };
}
// Würde der Besitzer ihn verleihen und käme er? null = ja, sonst Grundcode
export function loanCheck(w, squads, p, buyer) {
  if (p.club === null || p.club === buyer.id) return 'kein_spieler';
  if (p.loan) return 'verliehen';
  if (p.pre) return 'vorvertrag_da';
  if (!canLend(w, squads, p, buyer.id)) return 'kein_ersatz';
  if (yearsLeft(w, p) < (fair(w, buyer.id) ? 1 : 2)) return 'laufzeit';
  if (rankIn(w, squads[p.club], p) < STARTERS[p.pos]) return 'stammspieler';
  if (tooBig(p, buyer)) return 'verein_zu_klein';
  const better = squads[buyer.id].filter((id) => { const q = w.players[id]; return q.pos === p.pos && q.ab > p.ab; }).length;
  if (better > STARTERS[p.pos] + (fair(w, buyer.id) ? 1 : 0) && p.age > 22) return 'spielzeit';
  return null;
}
// An den Menschen verleiht man auch aus dünnem Kader, solange die erste Elf der Position bleibt
export function canLend(w, squads, p, buyer) {
  if (!fair(w, buyer)) return canSpare(w, squads, p);
  return p.club !== null && squads[p.club].length > 16 && countAt(w, squads[p.club], p.pos) > STARTERS[p.pos];
}

// Bleibt er beim eigenen Verein?
export function stays(w, squads, p, club, wage) {
  return wantsToJoin(w, squads, { ...p, club: null }, club, wage).score + p.trait.loyalty * 5 - p.trait.ambition * Math.max(0, p.ab - club.level - 2) * 2 > 0;
}
// Weit über dem Niveau eines Vereins spielt niemand freiwillig, auch nicht für viel Geld
export const tooBig = (p, club) => p.ab > club.level + 14;
// Nimmt der Spieler den Vertrag an? null = ja, sonst Grundcode
export function judgeContract(w, squads, p, buyer, c, demand, { renewal = false } = {}) {
  if (renewal && (p.upset || 0) >= 2) return 'getaeuscht';
  if (c.years < 1 || c.years > demand.maxYears) return 'laufzeit';
  const role = roleCheck(w, squads, p, buyer, c.role); if (role) return role;
  if (c.wage < demand.minWage) return 'gehalt';
  const a = annuity(c.years);
  if (c.wage * a + c.signing < demand.wage * a + demand.signing - 1) return 'gesamtpaket';
  if (c.agent < demand.minAgent) return 'berater';
  // Der Mensch hat den Aufschlag oben schon bezahlt: Es zählt nur noch, ob Geld überhaupt hilft
  if (fair(w, buyer.id)) return reluctance(w, squads, p, buyer, c.role).code;
  if (renewal) return stays(w, squads, p, buyer, c.wage) ? null : 'will_gehen';
  if (tooBig(p, buyer)) return 'verein_zu_klein';
  const join = wantsToJoin(w, squads, p, buyer, c.wage);
  return join.ok ? null : joinCode(join);
}
export const joinCode = (join) => ({ 'Ansehen des Vereins': 'verein_zu_klein', 'Spielzeit': 'spielzeit', 'Gehalt': 'gehalt', 'Treue zum Verein': 'treue' })[join.reason] || 'wechsel_nein';
// Nutzen eines Vertrags aus Sicht des Spielers, zum Vergleich konkurrierender Angebote
export function utility(w, squads, p, buyer, c, demand) {
  const a = annuity(Math.max(1, c.years));
  return (c.wage * a + c.signing) / Math.max(1, demand.wage * a + demand.signing) + wantsToJoin(w, squads, p, buyer, c.wage).score / 150;
}

// ---------- Vereinsfinanzen ----------
// Gehälter einschließlich der Anteile für verliehene Spieler
// Verliehene Spieler und solche mit Vorvertrag stehen in market.bound, damit niemand alle Spieler durchsuchen muss
export function* bound(w) { if (w.market) for (const id of w.market.bound) { const p = w.players[id]; if (p && (p.loan || p.pre)) yield p; } }
export function loanRest(w) {
  const rest = new Map();
  for (const p of bound(w)) if (p.loan) rest.set(p.loan.from, (rest.get(p.loan.from) || 0) + p.wage * (1 - p.loan.share));
  return rest;
}
export function fullWages(w, squads, club) {
  let sum = wageBill(w, squads[club]);
  for (const p of bound(w)) { if (p.loan && p.loan.from === club) sum += p.wage * (1 - p.loan.share); if (p.pre && p.pre.to === club) sum += p.pre.wage; }
  return sum;
}
export function commitments(w, club) {
  let sum = 0;
  for (const d of market(w).dues) if (d.from === club) sum += d.k === 'rate' ? d.sum : d.sum * 0.5;
  for (const p of bound(w)) {
    if (p.loan && p.club === club && (p.loan.duty || p.loan.use)) sum += p.loan.option + (p.loan.contract ? p.loan.contract.signing + p.loan.contract.agent : 0);
    if (p.pre && p.pre.to === club) sum += p.pre.signing + p.pre.agent;
  }
  return Math.round(sum);
}
// Belegte Plätze: Kader, verliehene Spieler (kommen zurück) und Vorverträge
export function slots(w, squads, club) {
  let n = squads[club].length;
  for (const p of bound(w)) if ((p.loan && p.loan.from === club) || (p.pre && p.pre.to === club)) n++;
  return n;
}
// Darf der Verein sich das leisten? null = ja
export const wageCap = (w, club) => (fair(w, club) ? R.humanCap : R.costCap);
export function affordable(w, squads, club, { now = 0, later = 0, wage = 0, fee = 0, slot = 1, cap = wageCap(w, club) }) {
  const c = w.clubs[club];
  if (fee > 0 && c.ban && c.ban > w.year) return 'transfersperre';
  if (slot && slots(w, squads, club) + slot > SQUAD.max) return 'kader_voll';
  if (now > 0 && c.cash - now < -c.revenue * R.overdraft) return 'kasse';
  if (later > 0 && commitments(w, club) + later > c.revenue * R.commit) return 'raten_limit';
  // Dem Menschen mit dünnem Kader bleibt immer der Weg zu günstigen Spielern
  const filling = fair(w, club) && squads[club].length < SQUAD.wish && wage <= c.revenue * R.cheap;
  if (wage > 0 && squads[club].length > SQUAD.min && !filling && fullWages(w, squads, club) + wage > c.revenue * cap) return 'gehaltsdeckel';
  return null;
}
export const canSpare = (w, squads, p) => p.club !== null && squads[p.club].length > SQUAD.min && countAt(w, squads[p.club], p.pos) > MINIMUM[p.pos];
export const expiring = (w, p) => p.club !== null && yearsLeft(w, p) <= 1;
