// Schnittstelle für die Oberfläche: Alles läuft über die Welt (w) und Nummern, der Zustand liegt in w.market.
// Antworten haben immer { ok, status, code, text } und je nach Schritt talk, counter, breakdown, offer.
import { askingPrice, marketValue } from '../value.js';
import { SQUAD } from '../config.js';
import { openWindow as openSeasonWindow } from '../market.js';
import { buildSquads } from '../squad.js';
import { R, TEXT, market, stamp, say, no, block, has, playerOf } from './rules.js';
import { fullWages, commitments, slots, canSpare, affordable, loanDemand, bestRole, reluctance, loanCheck, playerDemand, wageCap } from './valuation.js';
import { openTalk, offerClub, offerContract, demandFor, closeTalk, withdraw } from './negotiation.js';
import { squadPlan, respond, listPlayer, publicOffer, transferBudget } from './ai.js';
import { release, exerciseOption, note } from './obligations.js';
import { hireScouts, assignScout, scoutView, scoutCost } from './scouting.js';

export { marketDay, closeWindow } from '../market.js';
// Von Hand öffnet die Oberfläche nur das Sommerfenster; das Winterfenster öffnet die Saison selbst (seasonSteps)
export const openWindow = (w) => openSeasonWindow(w, 'summer');
export { assignScout, scoutView, TEXT };

const mine = (w) => (w.manager === undefined || w.manager === null ? null : w.manager);
const copy = (v) => (v === undefined || v === null ? v : JSON.parse(JSON.stringify(v)));
const find = (w, id) => market(w).talks.find((t) => t.id === id);
const active = (t) => t.stage !== 'fertig' && t.stage !== 'abbruch';
// Gegnerische Geheimnisse (Schmerzgrenze, Konkurrenzwert) bleiben verborgen
const view = (t) => ({ id: t.id, type: t.type, p: t.p, seller: t.seller, stage: t.stage, patience: { ...t.patience }, terms: copy(t.terms), contract: copy(t.contract), counter: copy(t.counter),
  rival: t.rival && t.rival.club >= 0 ? { club: t.rival.club, wage: t.rival.contract.wage, signing: t.rival.contract.signing } : null, deadline: t.deadline, last: t.last });
function answer(res, t) {
  const out = { ...res }; if (out.breakdown) { const { pain, ...rest } = out.breakdown; out.breakdown = copy(rest); }
  if (out.counter) out.counter = copy(out.counter);
  if (t) out.talk = view(t);
  return out;
}

export function setManager(w, clubId) {
  if (clubId !== null && !(Number.isInteger(clubId) && w.clubs[clubId])) return no('ungueltig');
  const m = market(w); m.talks = []; m.inbox = []; m.fair = 1; w.manager = clubId;
  if (clubId !== null) hireScouts(w);
  return say('angenommen', 'ok');
}
// Kasse, Budgets, Verpflichtungen und Soll-Kader auf einen Blick
export function overview(w) {
  const id = mine(w); if (id === null) return null;
  const c = w.clubs[id], m = market(w), squads = buildSquads(w);
  return { club: id, cash: c.cash, revenue: c.revenue, ban: c.ban || 0, transferBudget: Math.round(transferBudget(w, c)),
    wages: Math.round(fullWages(w, squads, id)), wageCap: Math.round(c.revenue * wageCap(w, id)), commitments: commitments(w, id), commitLimit: Math.round(c.revenue * R.commit),
    slots: slots(w, squads, id), size: squads[id].length, wish: SQUAD.wish, cheap: Math.floor(c.revenue * R.cheap), scoutCost: scoutCost(w, id), window: copy(m.window), plan: squadPlan(w, squads, id),
    owe: copy(m.dues.filter((d) => d.from === id)), due: copy(m.dues.filter((d) => d.to === id)), news: copy(m.ticker.slice(-12)) };
}
// Preisvorstellung mit Aufschlüsselung (Faktoren auf den Marktwert)
export function quote(w, playerId) {
  const p = playerOf(w, playerId); if (!p) return no('kein_spieler');
  if (p.club === null) return say('angenommen', 'ok', { price: 0, free: true });
  const squads = buildSquads(w), buyer = mine(w) === null ? null : w.clubs[mine(w)], win = market(w).window;
  const ask = askingPrice(w, squads, p, buyer, win ? win.type : 'summer');
  const loan = buyer && !p.loan ? loanDemand(w, squads, p, buyer, win ? win.type : 'summer') : null;
  // Auch Unverkäufliche kann man vielleicht leihen: Die Leihforderung steht immer dabei
  const lend = loan && { minValue: loan.pain, use: loan.parts.use, wagePart: loan.parts.wage, minShare: loan.share, minOption: loan.option };
  if (ask.price === null) return no('kein_ersatz', { price: null, release: p.release || 0, loan: lend });
  return say('angenommen', 'ok', { price: ask.price, parts: { ...ask.parts }, reason: ask.reason, release: p.release || 0, loan: lend });
}

// ---------- Gespräche ----------
export function startTalk(w, request) {
  const { player, type = 'kauf' } = request || {}, id = mine(w);
  if (id === null || !playerOf(w, player)) return no(id === null ? 'ungueltig' : 'kein_spieler');
  const m = market(w), old = m.talks.find((t) => t.p === player && active(t));
  if (old) return answer(say('offen', 'ok'), old);
  if (m.talks.filter(active).length >= R.talks) return no('zu_viele');
  const res = openTalk(w, buildSquads(w), { player, buyer: id, type }); if (!res.ok) return res;
  const t = res.talk; t.id = m.nextId++;
  m.talks = m.talks.filter((x) => x.p !== player); if (m.talks.length >= 24) m.talks = m.talks.filter(active);
  m.talks.push(t);
  return answer(say('offen', 'ok'), t);
}
export const talks = (w) => market(w).talks.map(view);
// Vorab sichtbar: Kommt (oder bleibt) er, was kostet das Zögern, geht eine Leihe? Nur Anzeige.
export function outlook(w, ids) {
  const me = mine(w); if (me === null) return [];
  const squads = buildSquads(w), club = w.clubs[me];
  return ids.map((id) => {
    const p = playerOf(w, id); if (!p) return null;
    const own = p.club === me, role = bestRole(w, squads, p, club);
    const r = own && (p.upset || 0) >= 2 ? { ok: false, premium: 1, code: 'getaeuscht' } : reluctance(w, squads, p, club, role);
    const d = playerDemand(w, squads, p, club, { role });
    const loan = own || p.club === null ? null : loanCheck(w, squads, p, club);
    return { id, role, ok: r.ok, premium: r.premium, text: r.code ? TEXT[r.code] : '', wage: d.wage, signing: d.signing, agent: d.agent, years: Math.min(3, d.maxYears),
      loan: own || p.club === null ? null : { ok: !loan, text: loan ? TEXT[loan] || loan : '' } };
  });
}
// Die Rolle, die man dem Spieler bei diesem Kader glaubt (nur Anzeige)
export function suggestRole(w, talkId) { const t = find(w, talkId), p = t && w.players[t.p]; return p ? bestRole(w, buildSquads(w), p, w.clubs[t.buyer]) : 'rotation'; }
export function bidClub(w, talkId, terms) { const t = find(w, talkId); if (!t) return no('kein_angebot'); return answer(offerClub(w, buildSquads(w), t, terms), t); }
export function playerWants(w, talkId, role) {
  const t = find(w, talkId); if (!t || t.stage !== 'spieler') return no('falsche_stufe');
  if (role !== undefined && !has(R.roles, role)) return no('ungueltig');
  const d = demandFor(w, buildSquads(w), t, role);
  return say('angenommen', 'ok', { wage: d.wage, signing: d.signing, agent: d.agent, minWage: d.minWage, minAgent: d.minAgent, maxYears: d.maxYears, parts: { ...d.parts }, relief: d.relief });
}
export function bidPlayer(w, talkId, contract) { const t = find(w, talkId); if (!t) return no('kein_angebot'); return answer(offerContract(w, buildSquads(w), t, contract), t); }
export function signDeal(w, talkId, options) { const t = find(w, talkId); if (!t) return no('kein_angebot'); return answer(closeTalk(w, buildSquads(w), t, options), t); }
export function cancelTalk(w, talkId) { const t = find(w, talkId); if (!t) return no('kein_angebot'); return answer(withdraw(w, t), t); }

// ---------- Angebote an euch, eigene Spieler ----------
export const offers = (w) => market(w).inbox.map(publicOffer);
export const answerOffer = (w, offerId, reply) => respond(w, buildSquads(w), offerId, reply);
export const offerForSale = (w, playerId, options) => listPlayer(w, buildSquads(w), playerId, options);
export function terminate(w, playerId) {
  const id = mine(w), p = playerOf(w, playerId), squads = buildSquads(w);
  if (!p || id === null || p.club !== id) return no('nicht_eigener');
  if (!market(w).window) return no('kein_fenster');
  if (p.loan || p.pre) return no('verliehen');
  if (!canSpare(w, squads, p)) return no('mindestkader');
  const cost = Math.round(p.wage * Math.max(0, p.until - w.year) * 0.5);
  const money = affordable(w, squads, id, { now: cost, slot: 0 }); if (money) return no(money);
  release(w, squads, p); block(w, id, p.id, stamp(w) + 2); note(w, p.n + ' verlässt den Verein.');
  return say('angenommen', 'ok', { cost });
}
export const useOption = (w, playerId) => exerciseOption(w, buildSquads(w), playerId, mine(w));
// Genaue Werte nur für eigene Spieler, sonst scoutView benutzen
export const playerValue = (w, playerId) => { const p = playerOf(w, playerId); return p && (p.club === mine(w) || (p.loan && p.loan.from === mine(w))) ? marketValue(w, p) : null; };
