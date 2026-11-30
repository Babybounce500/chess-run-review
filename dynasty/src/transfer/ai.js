// Computerclubs mit Plan: Soll-Kader -> Bedarf -> Kandidaten -> Budget. Verkäufe erzeugen neuen Bedarf.
// Sie verhandeln über dieselben Funktionen wie der Mensch. Dazu Angebote an den Verein des Menschen.
import { IDENTITY, TARGET, MINIMUM, STARTERS, SQUAD, POS } from '../config.js';
import { rand, int, shuffle } from '../rng.js';
import { askingPrice, wantsToJoin, wageDemand, rankIn, yearsLeft } from '../value.js';
import { R, say, no, market, stamp, isHuman, block, blocked, playerOf, cleanTerms, fixedFee } from './rules.js';
import { worth, sellerValue, buyerCost, loanDemand, playerDemand, judgeContract, bestRole, maxBid, affordable, canSpare, commitments, fullWages } from './valuation.js';
import { transfer, startLoan, release, sink, note } from './obligations.js';
import { openTalk, offerClub, offerContract, closeTalk } from './negotiation.js';

export const wageBudget = (club) => club.revenue * IDENTITY[club.identity].wage;
// Ablösebudget: Kasse und ein Teil der Einnahmen, abzüglich eines Teils der offenen Verpflichtungen
export const transferBudget = (w, club) => (club.ban > w.year ? 0 : Math.max(0, (club.cash * 0.75 + club.revenue * 0.06) * IDENTITY[club.identity].spend - commitments(w, club.id) * 0.3));
const contractYears = (w, p) => (p.age >= 32 ? 1 : p.age >= 29 ? int(w, 1, 3) : int(w, 2, 5));
const squadOf = (w, squads, club, pos) => squads[club].map((id) => w.players[id]).filter((p) => p.pos === pos).sort((a, b) => b.ab - a.ab || a.id - b.id);

// Soll-Kader je Position: Stamm, Ersatz, Talent. Liefert die Lücken, die größte zuerst.
export function squadPlan(w, squads, clubId) {
  const club = w.clubs[clubId];
  return POS.map((pos) => {
    const list = squadOf(w, squads, clubId, pos), first = list.slice(0, STARTERS[pos]), weakest = first[STARTERS[pos] - 1];
    const starter = weakest ? Math.max(0, club.level - weakest.ab) : 25;
    const depth = Math.max(0, TARGET[pos] - list.length);
    const talent = list.some((p) => p.age <= 21 && p.pot >= club.level) ? 0 : 1;
    const old = first.length && first.every((p) => p.age >= 31) ? 1 : 0;
    const leaving = first.filter((p) => p.until - w.year <= 1).length;
    const gap = starter + depth * 3 + old * 3 + talent * 0.5;
    const floor = list.length >= TARGET[pos] - 1 && weakest ? weakest.ab + 1.5 : club.level - 9;
    return { pos, gap: Math.round(gap * 10) / 10, starter: Math.round(starter * 10) / 10, depth, talent, old, leaving, count: list.length, target: TARGET[pos], floor };
  }).sort((a, b) => b.gap - a.gap);
}
function need(w, squads, club) {
  let best = null;
  for (const n of squadPlan(w, squads, club.id)) { const gap = n.gap + rand(w) * 4; if (!best || gap > best.score) best = { ...n, score: gap }; }
  return best;
}

// ---------- Ein Geschäft der KI, über dieselben Schritte wie beim Menschen ----------
export function aiDeal(w, squads, buyerId, p, { type = 'kauf', panic = false, loan = null } = {}) {
  const buyer = w.clubs[buyerId];
  if (p.loan || p.pre || p.moved === stamp(w) || blocked(w, buyerId, p.id)) return false;
  if (p.club === null) type = 'frei';
  // Vorab prüfen, ob der Spieler überhaupt will, damit keine sinnlosen Gespräche entstehen
  if (type !== 'verlaengerung' && type !== 'leihe') { if (!wantsToJoin(w, squads, p, buyer, wageDemand(w, p) * 1.05).ok) return false; }
  const open = openTalk(w, squads, { player: p.id, buyer: buyerId, type }); if (!open.ok) return false;
  const t = open.talk, role = bestRole(w, squads, p, buyer);
  if (t.stage === 'verein') {
    let offer;
    if (type === 'leihe') offer = { loan };
    else {
      const bid = maxBid(w, squads, buyer, p, { panic }), target = Math.ceil(t.pain * (1 + rand(w) * (panic ? 0.1 : 0.05)));
      if (bid.max < t.pain) return false;
      const budget = transferBudget(w, buyer) * (panic ? 1.2 : 1), con = playerDemand(w, squads, p, buyer, { role, fee: target });
      const cost = con.signing + con.agent;
      offer = { now: target, rates: [], bonus: [], sellOn: 0 };
      // Junge Spieler werden manchmal mit Beteiligung am Weiterverkauf abgegeben
      if (p.age <= 22 && rand(w) < 0.2) offer.sellOn = 0.1;
      if (target + cost > budget) {
        // Raten: so bemessen, dass der Barwert beim Verkäufer stimmt
        const now = Math.round(target * 0.5), factor = 1 / (1 + R.sellerRate) + 1 / (1 + R.sellerRate) ** 2, rate = Math.ceil((target - now) / factor);
        if (now + cost > budget) return false;
        offer.now = now; offer.rates = [rate, rate];
      }
      if (offer.sellOn) { const clean = cleanTerms(offer), v = sellerValue(w, squads, p, buyer, clean, t.pain).total; offer.now = Math.max(0, offer.now - Math.max(0, Math.floor(v - target))); }
      if (buyerCost(w, p, cleanTerms(offer)) > bid.max * 1.12) return false;
      if (affordable(w, squads, buyerId, { now: offer.now + cost, later: offer.rates.reduce((a, b) => a + b, 0), wage: con.wage, fee: target })) return false;
    }
    let res = offerClub(w, squads, t, offer);
    if (res.status === 'gegenangebot' && res.counter && type !== 'leihe' && buyerCost(w, p, res.counter) <= maxBid(w, squads, buyer, p, { panic }).max * 1.12) res = offerClub(w, squads, t, res.counter);
    if (res.status !== 'angenommen') return false;
  }
  if (t.type === 'leihe' && !t.terms.loan.option) { if (!offerContract(w, squads, t, { wage: p.wage, role }).ok) return false; }
  else {
    const d = playerDemand(w, squads, p, buyer, { role, fee: t.terms ? fixedFee(t.terms) : 0 });
    if (type !== 'frei' && type !== 'vorvertrag' && wageBudget(buyer) * 1.04 - fullWages(w, squads, buyerId) < d.wage && squads[buyerId].length >= SQUAD.min + 2) return false;
    const years = Math.min(d.maxYears, contractYears(w, p));
    const contract = { wage: Math.round(d.wage * (1 + rand(w) * 0.03)), signing: d.signing, agent: d.agent, years, role };
    if (judgeContract(w, squads, p, buyer, { ...contract, release: 0 }, d)) return false;
    if (!offerContract(w, squads, t, contract).ok) return false;
  }
  const done = closeTalk(w, squads, t, { anyway: !(p.inj > 60) });
  if (done.status !== 'fertig') return false;
  return t;
}

function announce(w, squads, p, from, to, kind) {
  const win = market(w).window; if (!win) return;
  const last = win.day >= win.days, row = market(w).log[market(w).log.length - 1];
  if (!last && !(row && row.fee > w.clubs[to].revenue * 0.2)) return;
  const time = last ? String(10 + Math.floor(rand(w) * 14)).padStart(2, '0') + ':' + String(Math.floor(rand(w) * 60)).padStart(2, '0') + ' ' : '';
  note(w, time + (kind === 'leihe' ? p.n + ' wird an ' + w.clubs[to].name + ' verliehen.' : p.n + ' wechselt zu ' + w.clubs[to].name + (row && row.fee ? ' für ' + (row.fee >= 1000 ? String(Math.round(row.fee / 100) / 10).replace('.', ',') + ' Millionen' : row.fee + ' Tausend') : ' ablösefrei') + '.'));
}

// Bedarf -> Kandidaten -> Budget. Gibt den abgebenden Verein zurück, damit er Ersatz suchen kann.
function tryBuy(w, squads, club, pool, { panic = false, pos = null } = {}) {
  if (squads[club.id].length >= SQUAD.max - 1) return null;
  const n = pos ? squadPlan(w, squads, club.id).find((x) => x.pos === pos) : need(w, squads, club);
  if (!pos && n.gap < 3) return null;
  const list = pool[n.pos]; if (!list.length) return null;
  const budget = transferBudget(w, club) * (panic ? 1.2 : 1), room = wageBudget(club) * 1.04 - fullWages(w, squads, club.id), win = market(w).window.type, now = stamp(w);
  let best = null;
  for (let k = 0; k < 45; k++) {
    const p = list[Math.floor(rand(w) * list.length)];
    if (!p || p.club === club.id || p.ab < n.floor - (panic ? 2 : 0) || p.ab > club.level + 9 || p.moved === now || p.loan || p.pre) continue;
    const wage = Math.round(wageDemand(w, p) * (p.club === null ? 1 : 1.08));
    if (wage > Math.max(room, squads[club.id].length < SQUAD.min + 2 ? wage : 0)) continue;
    let fee = 0, signing = wage * 0.2;
    if (p.club !== null) {
      if (isHuman(w, p.club)) fee = worth(w, p);
      else { const ask = askingPrice(w, squads, p, club, win); if (ask.price === null) continue; fee = ask.price; }
      if (fee > budget * 1.7) continue;
    }
    if (!wantsToJoin(w, squads, p, club, wage).ok) continue;
    const bid = maxBid(w, squads, club, p, { panic });
    if (p.club !== null && bid.max < fee && !(p.release && p.release <= bid.max)) continue;
    if (p.club === null) { signing = playerDemand(w, squads, p, club, {}).signing; if (signing > budget + club.revenue * 0.04) continue; }
    const score = (p.ab - n.floor) + Math.max(0, p.pot - p.ab) * (club.identity === 'ausbilder' ? 0.6 : 0.25) - (fee + signing + wage * 2) / Math.max(200, budget + Math.max(0, room)) * 6 - Math.max(0, p.age - 29) * 1.5;
    if (!best || score > best.score) best = { p, score };
  }
  if (!best) return null;
  const p = best.p, from = p.club;
  if (from !== null && isHuman(w, from)) { createOffer(w, squads, club.id, p, { panic }); return null; }
  if (from !== null && p.release && p.release <= maxBid(w, squads, club, p, { panic }).max && p.release <= budget && aiDeal(w, squads, club.id, p, { type: 'klausel' })) { announce(w, squads, p, from, club.id); return { from, pos: p.pos }; }
  if (!aiDeal(w, squads, club.id, p, { panic })) return null;
  announce(w, squads, p, from, club.id);
  return from === null ? null : { from, pos: p.pos };
}

// Überflüssige und zu teure Spieler abgeben
export function trim(w, squads, club) {
  const free = (p) => !p.loan && !p.pre && p.moved !== stamp(w);
  const spare = () => squads[club.id].map((id) => w.players[id]).filter((p) => !p.loan && !p.pre && squadOf(w, squads, club.id, p.pos).length > MINIMUM[p.pos] && !(p.age < 21 && p.pot > club.level + 3))
    .sort((a, b) => (a.ab + (a.pot - a.ab) * 0.15 - a.wage / Math.max(1, club.revenue) * 60) - (b.ab + (b.pot - b.ab) * 0.15 - b.wage / Math.max(1, club.revenue) * 60));
  for (let guard = 0; guard < 12; guard++) {
    const size = squads[club.id].length, over = fullWages(w, squads, club.id) > wageBudget(club) * 1.1 || (club.cash < -club.revenue * 0.1 && size > SQUAD.min + 2);
    if (size <= SQUAD.min || (size <= SQUAD.max && !over)) return;
    const p = spare()[0]; if (!p) return;
    // erst verkaufen versuchen, sonst auflösen (Abfindung)
    let sold = false;
    if (free(p) && market(w).window) {
      const buyers = shuffle(w, w.clubs.filter((c) => c.id !== club.id && !isHuman(w, c.id) && Math.abs(c.level - p.ab) < 7 && squads[c.id].length < SQUAD.max - 2)).slice(0, 12);
      sold = buyers.some((c) => aiDeal(w, squads, c.id, p));
    }
    if (!sold) { sink(w, club.id, p.wage * 0.3); release(w, squads, p, 0); delete p.moved; }
  }
}

// ---------- Leihen für Talente ----------
function loans(w, squads) {
  const incoming = new Map();
  for (const owner of shuffle(w, [...w.clubs])) {
    if (isHuman(w, owner.id)) continue;
    const talents = squads[owner.id].map((id) => w.players[id]).filter((p) => p.age <= 21 && p.pot >= p.ab + 5 && !p.loan && rankIn(w, squads[owner.id], p) > STARTERS[p.pos] && yearsLeft(w, p) >= 2).sort((a, b) => b.pot - a.pot);
    let sent = 0;
    for (const p of talents) {
      if (sent >= 2 || squads[owner.id].length <= SQUAD.min + 3 || !canSpare(w, squads, p)) break;
      const fit = shuffle(w, w.clubs.filter((c) => c.id !== owner.id && !isHuman(w, c.id) && c.level >= p.ab - 3 && c.level <= p.ab + 9 && (incoming.get(c.id) || 0) < 2 && squads[c.id].length < SQUAD.max - 3)).slice(0, 6);
      for (const c of fit) {
        if (squadOf(w, squads, c.id, p.pos).length >= TARGET[p.pos] + 1) continue;
        const d = loanDemand(w, squads, p, c, 'summer'), share = 0.75;
        const l = { fee: Math.max(0, Math.ceil(d.pain - p.wage * share)), share, option: rand(w) < 0.15 && d.option ? d.option : 0, duty: false };
        if (affordable(w, squads, c.id, { now: l.fee, wage: p.wage * share, fee: l.fee })) continue;
        if (!aiDeal(w, squads, c.id, p, { type: 'leihe', loan: l })) continue;
        incoming.set(c.id, (incoming.get(c.id) || 0) + 1); sent++; announce(w, squads, p, owner.id, c.id, 'leihe'); break;
      }
    }
  }
}

// ---------- Winter: früh verlängern, sonst droht der Vorvertrag ----------
export function wanted(w, squads, club, p) {
  const rank = rankIn(w, squads[club.id], p);
  return rank < TARGET[p.pos] && (p.ab >= club.level - 9 || (p.age <= 21 && p.pot >= club.level)) && !(p.age >= 35 && rank >= STARTERS[p.pos]);
}
function earlyRenewals(w, squads) {
  for (const club of w.clubs) {
    if (isHuman(w, club.id)) continue;
    for (const id of [...squads[club.id]]) {
      const p = w.players[id];
      if (p.loan || p.pre || p.until - w.year !== 1 || !wanted(w, squads, club, p) || rand(w) > 0.55) continue;
      const open = openTalk(w, squads, { player: id, buyer: club.id, type: 'verlaengerung' }); if (!open.ok) continue;
      const d = playerDemand(w, squads, p, club, { role: 'rotation' });
      if (fullWages(w, squads, club.id) - p.wage + d.wage > wageBudget(club) * 1.08) continue;
      const c = { wage: d.wage, signing: d.signing, agent: d.agent, years: Math.min(d.maxYears, contractYears(w, p)), role: 'rotation' };
      if (judgeContract(w, squads, p, club, { ...c, release: 0 }, d, { renewal: true })) continue;
      if (offerContract(w, squads, open.talk, c).ok) closeTalk(w, squads, open.talk);
    }
  }
}
function precontractRound(w, squads, mine = false) {
  // Dem Menschen bleiben die ersten Wintertage, um selbst zu verlängern
  const open = Object.values(w.players).filter((p) => p.club !== null && p.until - w.year === 1 && !p.loan && !p.pre && isHuman(w, p.club) === mine);
  for (const club of shuffle(w, [...w.clubs])) {
    if (isHuman(w, club.id) || rand(w) > 0.25) continue;
    const n = need(w, squads, club), room = wageBudget(club) * 1.04 - fullWages(w, squads, club.id);
    const list = open.filter((p) => p.pos === n.pos && !p.pre && p.club !== club.id && p.ab >= n.floor && p.ab <= club.level + 8 && p.age <= 32 && wageDemand(w, p) * 1.08 <= room)
      .sort((a, b) => b.ab - a.ab || a.id - b.id).slice(0, 6);
    for (const p of list) if (aiDeal(w, squads, club.id, p, { type: 'vorvertrag' })) break;
  }
}

// ---------- Angebote an den Verein des Menschen ----------
function createOffer(w, squads, buyerId, p, { listed = false, panic = false, loan = false } = {}) {
  const m = market(w), buyer = w.clubs[buyerId];
  if (p.loan || p.pre || p.moved === stamp(w) || blocked(w, buyerId, p.id) || m.inbox.some((o) => o.p === p.id && o.from === buyerId)) return null;
  // Jeder Computerclub kauft dem Menschen höchstens einen Spieler je Saison ab
  if (!loan && (buyer.fromHuman || 0) >= w.year) return null;
  if (m.inbox.filter((o) => o.p === p.id).length >= 3 || m.inbox.length >= 8) return null;
  const role = bestRole(w, squads, p, buyer), d = playerDemand(w, squads, p, buyer, { role });
  if (!loan && judgeContract(w, squads, p, buyer, { wage: d.wage, signing: d.signing, agent: d.agent, years: Math.min(3, d.maxYears), role, release: 0 }, d)) return null;
  let terms, max;
  if (loan) {
    const plays = squadOf(w, squads, buyerId, p.pos).length <= TARGET[p.pos] && p.ab >= buyer.level - 8 && p.ab <= buyer.level + 10;
    if (!plays || yearsLeft(w, p) < 2) return null;
    max = Math.round(Math.min(worth(w, p) * 0.05, transferBudget(w, buyer)));
    terms = cleanTerms({ loan: { fee: Math.round(max * 0.6), share: p.age <= 22 ? 0.6 : 0.8, option: 0 } });
    if (affordable(w, squads, buyerId, { now: max, wage: p.wage * terms.loan.share, fee: max })) return null;
  } else {
    // Ausstiegsklausel: Der Verein kann nicht ablehnen
    const bid = maxBid(w, squads, buyer, p, { listed, panic });
    if (p.release && p.release <= bid.max && p.release <= transferBudget(w, buyer)) {
      const from = p.club;
      if (aiDeal(w, squads, buyerId, p, { type: 'klausel' })) note(w, buyer.name + ' zieht die Ausstiegsklausel von ' + p.n + ' (bisher ' + w.clubs[from].name + ').');
      return null;
    }
    max = Math.round(Math.min(bid.max, Math.max(0, transferBudget(w, buyer) - d.signing - d.agent) * 1.3));
    if (max < worth(w, p) * 0.5 || max < 10) return null;
    const now = Math.round(max * (0.76 + rand(w) * 0.12));
    terms = cleanTerms({ now });
    if (affordable(w, squads, buyerId, { now: max + d.signing + d.agent, wage: d.wage, fee: max })) return null;
  }
  const o = { id: m.nextId++, p: p.id, from: buyerId, type: loan ? 'leihe' : 'kauf', listed, terms, max, patience: 3, until: Math.min(m.window.days, m.window.day + 2) };
  m.inbox.push(o); note(w, buyer.name + ' bietet für ' + p.n + '.');
  return o;
}
const drop = (w, o) => { const m = market(w); m.inbox = m.inbox.filter((x) => x.id !== o.id); };
function complete(w, squads, o, terms) {
  const p = w.players[o.p], buyer = w.clubs[o.from], loan = o.type === 'leihe';
  const role = bestRole(w, squads, p, buyer), d = playerDemand(w, squads, p, buyer, { role, fee: fixedFee(terms) });
  const c = { wage: d.wage, signing: d.signing, agent: d.agent, years: Math.min(3, d.maxYears), role, release: 0 };
  const cost = buyerCost(w, p, terms);
  const money = affordable(w, squads, o.from, loan ? { now: terms.loan.fee, wage: p.wage * terms.loan.share, fee: terms.loan.fee }
    : { now: terms.now + c.signing + c.agent, later: Math.max(0, cost - terms.now), wage: c.wage, fee: cost });
  if (money) { drop(w, o); return say('abbruch', 'zurueckgezogen', { reason: money }); }
  if (!loan && judgeContract(w, squads, p, buyer, c, d)) { drop(w, o); block(w, o.from, p.id, stamp(w) + 1); return say('abbruch', 'spieler_lehnt_ab'); }
  if (loan) startLoan(w, squads, p, o.from, terms.loan, { role: 'rotation' });
  else { transfer(w, squads, p, o.from, terms, c); buyer.fromHuman = w.year; }
  market(w).inbox = market(w).inbox.filter((x) => x.p !== p.id);
  return say('fertig', 'ok', { player: p.id, to: o.from, terms });
}
// action: annehmen, ablehnen, fordern (mit terms)
export function respond(w, squads, offerId, reply) {
  const { action, terms } = reply || {};
  const m = market(w), o = m.inbox.find((x) => x.id === offerId);
  if (!o || !m.window) return no('kein_angebot');
  const p = w.players[o.p];
  if (!p || !isHuman(w, p.club) || p.loan || p.pre || p.moved === stamp(w)) { drop(w, o); return no('kein_angebot'); }
  if (action === 'ablehnen') { drop(w, o); block(w, o.from, p.id, stamp(w) + 1); return say('abbruch', 'zurueckgezogen'); }
  if (action !== 'annehmen' && action !== 'fordern') return no('ungueltig');
  if (!canSpare(w, squads, p)) return no('mindestkader');
  const buyer = w.clubs[o.from];
  // Das Höchstgebot kann sinken (Kader geändert), aber nie steigen
  const max = o.type === 'kauf' ? Math.min(o.max, maxBid(w, squads, buyer, p, { listed: o.listed, panic: m.window.day >= m.window.days }).max) : o.max;
  if (action === 'annehmen') {
    if (buyerCost(w, p, o.terms) > max * 1.001) { drop(w, o); return say('abbruch', 'zurueckgezogen'); }
    return complete(w, squads, o, o.terms);
  }
  const want = cleanTerms(terms); if (!want || (o.type === 'leihe') !== !!want.loan) return no('ungueltig');
  if (want.buyback && want.buyback < worth(w, p) * R.buybackMin) return no('klausel_zu_niedrig');
  if (want.loan && (want.loan.option || want.loan.share > Math.max(o.terms.loan.share, 0.8))) return no('zu_teuer');
  const cost = buyerCost(w, p, want);
  if (cost <= max) return complete(w, squads, o, want);
  const ratio = cost / Math.max(1, max);
  if (ratio > 2) { drop(w, o); block(w, o.from, p.id, stamp(w) + 3); return say('abbruch', 'beleidigend'); }
  o.patience -= ratio > 1.35 ? 2 : 1;
  if (o.patience <= 0) { drop(w, o); block(w, o.from, p.id, stamp(w) + 2); return say('abbruch', 'geduld'); }
  // Nachbessern: halber Weg zum eigenen Limit
  const current = buyerCost(w, p, o.terms), add = Math.max(0, Math.floor((max - current) * 0.5));
  o.terms = o.type === 'leihe' ? { ...o.terms, loan: { ...o.terms.loan, fee: o.terms.loan.fee + add } } : { ...o.terms, now: o.terms.now + add };
  return say('gegenangebot', 'zu_teuer', { offer: publicOffer(o), patience: o.patience });
}
// Ohne das verdeckte Limit
export const publicOffer = (o) => ({ id: o.id, p: o.p, from: o.from, type: o.type, terms: o.terms, patience: o.patience, until: o.until });

// Der Mensch bietet einen Spieler an (einmal je Fenster)
export function listPlayer(w, squads, playerId, options) {
  const m = market(w), p = playerOf(w, playerId), loan = !!(options && options.loan);
  if (!m.window) return no('kein_fenster');
  if (!p || !isHuman(w, p.club)) return no('nicht_eigener');
  if (p.loan || p.pre || p.moved === stamp(w)) return no('frisch');
  if (m.listed.includes(p.id)) return no('schon_angeboten');
  if (!canSpare(w, squads, p)) return no('mindestkader');
  m.listed.push(p.id);
  const found = [];
  for (const c of shuffle(w, w.clubs.filter((c) => !isHuman(w, c.id) && Math.abs(c.level - p.ab) < 10))) {
    const o = createOffer(w, squads, c.id, p, { listed: true, loan });
    if (o) found.push(publicOffer(o));
    if (found.length >= 3 || p.club !== w.manager) break;
  }
  return found.length ? say('angenommen', 'ok', { offers: found }) : no('kein_interesse');
}

// Fristen: Konkurrenz greift zu, alte Gespräche und Angebote verfallen
function deadlines(w, squads, end) {
  const m = market(w), day = m.window.day;
  for (const t of m.talks) {
    if (t.stage === 'fertig' || t.stage === 'abbruch' || (t.type === 'verlaengerung' && !end) || (!end && day < t.deadline)) continue;
    const p = w.players[t.p];
    t.stage = 'abbruch'; t.last = 'frist';
    if (t.rival && t.rival.club >= 0 && p && p.club === t.seller && aiDeal(w, squads, t.rival.club, p, { panic: true })) { t.last = 'weggeschnappt'; note(w, p.n + ' wechselt zu ' + w.clubs[t.rival.club].name + '.'); }
  }
  m.inbox = m.inbox.filter((o) => !end && day < o.until);
}

// ---------- Fenster ----------
export function startMarket(w, squads) {
  const win = market(w).window;
  for (const c of w.clubs) if (!isHuman(w, c.id)) trim(w, squads, c);
  if (win.type === 'summer') loans(w, squads);
  else { earlyRenewals(w, squads); precontractRound(w, squads); }
}
export function aiDay(w, squads) {
  const m = market(w), win = m.window, last = win.day >= win.days;
  const pool = Object.fromEntries(POS.map((p) => [p, []]));
  for (const id in w.players) pool[w.players[id].pos].push(w.players[id]);
  if (last) note(w, 'Letzter Tag des Fensters: Die Telefone stehen nicht still.');
  const chance = win.type === 'summer' ? (last ? 0.7 : 0.55) : last ? 0.2 : 0.1;
  for (const club of shuffle(w, [...w.clubs])) {
    if (isHuman(w, club.id)) continue;
    // Panik am letzten Tag: wer eine echte Lücke hat, zahlt mehr
    const panic = last && squadPlan(w, squads, club.id)[0].gap >= 8;
    if (!panic && rand(w) >= chance) continue;
    // Kettenreaktion: Wer verkauft, sucht sofort Ersatz
    let sold = tryBuy(w, squads, club, pool, { panic });
    for (let depth = 0; sold && typeof sold === 'object' && depth < 3; depth++) {
      if (isHuman(w, sold.from)) break;
      sold = tryBuy(w, squads, w.clubs[sold.from], pool, { pos: sold.pos, panic: last });
    }
  }
  if (last && win.type === 'winter' && w.manager !== undefined && w.manager !== null) precontractRound(w, squads, true);
  deadlines(w, squads, false);
}
export function endMarket(w, squads) {
  deadlines(w, squads, true);
}