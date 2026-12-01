// Verhandlung in drei Runden als Zustandsmaschine. Das Gespräch ist ein reines JSON-Objekt.
//   verein -> spieler -> abschluss -> fertig        (jederzeit -> abbruch)
// Arten: kauf, leihe, frei, klausel, vorvertrag, verlaengerung. Mensch und KI benutzen dieselben Funktionen.
import { STARTERS } from '../config.js';
import { rand, int, clamp } from '../rng.js';
import { yearsLeft, askingPrice as painPrice } from '../value.js';
import { R, say, no, market, stamp, isHuman, block, blocked, playerOf, cleanTerms, cleanContract, fixedFee } from './rules.js';
import { worth, sellerValue, buyerCost, loanDemand, playerDemand, judgeContract, utility, bestRole, maxBid, affordable, canLend, fair, wageCap, remember, tooBig } from './valuation.js';
import { transfer, startLoan, sink, note, tie } from './obligations.js';

const EMPTY = () => ({ now: 0, rates: [], bonus: [], sellOn: 0, buyback: 0, loan: null });
const club = (w, id) => w.clubs[id];
const windowType = (w) => (w.market && w.market.window ? w.market.window.type : 'summer');
const fits = (w, squads, p, t) => {
  const c = w.clubs[t.buyer];
  return p.club === t.seller && !p.pre && !p.loan && (t.type === 'verlaengerung' || (!!(w.market && w.market.window) && t.stamp === stamp(w) && p.moved !== stamp(w) && c.id !== p.club));
};

// Gespräch eröffnen. Verändert die Welt nicht; der Aufrufer bewahrt das Gespräch auf.
export function openTalk(w, squads, { player, buyer, type = 'kauf' }) {
  const m = market(w), p = playerOf(w, player), c = Number.isInteger(buyer) ? w.clubs[buyer] : null;
  if (!p || !c) return no('kein_spieler');
  if (!['kauf', 'leihe', 'frei', 'klausel', 'vorvertrag', 'verlaengerung'].includes(type)) return no('ungueltig');
  const renewal = type === 'verlaengerung';
  if (renewal) { if ((p.loan ? p.loan.from : p.club) !== buyer) return no('nicht_eigener'); if (p.loan) return no('verliehen'); }
  else {
    if (!m.window) return no('kein_fenster');
    if (p.club === buyer) return no('eigener');
    if (p.loan) return no('verliehen');
    if (p.moved === stamp(w)) return no('frisch');
  }
  if (p.pre) return no('vorvertrag_da');
  // Wer den Menschen um einen Spieler bittet, tut das über ein Angebot (siehe respond)
  if ((type === 'kauf' || type === 'leihe') && isHuman(w, p.club)) return no('kein_angebot');
  if (blocked(w, buyer, p.id)) return no('gesperrt');
  if (p.club === null) type = 'frei'; else if (type === 'frei') return no('ungueltig');
  const win = windowType(w);
  if (type === 'vorvertrag' && !(win === 'winter' && yearsLeft(w, p) === 1)) return no('kein_vorvertrag');
  const t = { id: 0, type, p: p.id, buyer, seller: p.club, stamp: stamp(w), stage: 'verein', patience: { verein: 3, spieler: 3 }, pain: 0, terms: null, contract: null, counter: null, rival: null, med: 0, deadline: m.window ? Math.min(m.window.days, m.window.day + 3) : 0, last: null };
  if (type === 'kauf') {
    const ask = painPrice(w, squads, p, c, win); if (ask.price === null) return no('kein_ersatz');
    t.pain = ask.price;
  } else if (type === 'leihe') {
    if (!canLend(w, squads, p, buyer)) return no('kein_ersatz');
    if (yearsLeft(w, p) < (fair(w, buyer) ? 1 : 2)) return no('laufzeit');
    t.pain = loanDemand(w, squads, p, c, win).pain;
  } else {
    if (type === 'klausel') {
      const sum = p.buyback && p.buyback[0] === buyer ? p.buyback[1] : p.release; if (!sum) return no('keine_klausel');
      t.terms = { ...EMPTY(), now: sum };
    } else t.terms = EMPTY();
    t.stage = 'spieler';
  }
  return say('offen', 'ok', { talk: t });
}

// Gegenvorschlag: gleiche Form wie das Angebot, aber sicher über der Schmerzgrenze
function counterSale(w, squads, p, buyer, offer, pain) {
  const t = { ...offer, rates: [...offer.rates], bonus: offer.bonus.map((b) => ({ ...b })) };
  const target = Math.ceil(pain * 1.03);
  for (let i = 0; i < 4; i++) { const gap = target - sellerValue(w, squads, p, buyer, t, pain).total; if (gap <= 0) break; t.now += Math.ceil(gap) + 1; }
  return t;
}
function counterLoan(offer, d) {
  const l = { ...offer.loan }; l.share = Math.max(l.share, d.share);
  if (l.option && d.option !== null && !(l.duty && !l.apps)) l.option = Math.max(l.option, d.option);
  if (l.option && l.duty && !l.apps) l.option = Math.max(l.option, Math.ceil((d.sale - l.fee) * 1.1 * 1.03));
  return l;
}
function stop(w, t, code, windows) {
  t.stage = 'abbruch'; t.counter = null; t.last = code;
  if (windows) block(w, t.buyer, t.p, t.stamp + windows);
}
// Reaktion auf ein zu schwaches Angebot: Geduld sinkt, Gegenvorschlag oder Abbruch
function lose(w, t, side, ratio, code, extra) {
  if (ratio < R.insult) { stop(w, t, 'beleidigend', 3); return say('abbruch', 'beleidigend', extra); }
  t.patience[side] -= ratio < R.low ? 2 : 1;
  if (t.patience[side] <= 0) { stop(w, t, 'geduld', 2); return say('abbruch', 'geduld', { ...extra, reason: code }); }
  t.last = code;
  return say(extra.counter ? 'gegenangebot' : 'abgelehnt', ratio < R.low && code === 'zu_niedrig' ? 'deutlich_zu_niedrig' : code, { ...extra, patience: t.patience[side] });
}

// Runde 1: Angebot an den abgebenden Verein
export function offerClub(w, squads, t, offer) {
  if (!t || t.stage !== 'verein') return no('falsche_stufe');
  const terms = cleanTerms(offer); if (!terms || (t.type === 'leihe') !== !!terms.loan) return no('ungueltig');
  // Ein leeres Angebot ist ein Eingabefehler, keine Beleidigung
  if (!terms.loan && !terms.now && !terms.rates.some(Boolean) && !terms.bonus.length && !terms.sellOn) return no('ungueltig');
  const p = w.players[t.p]; if (!p || !fits(w, squads, p, t)) { if (t) t.stage = 'abbruch'; return say('abbruch', 'zurueckgezogen'); }
  const buyer = club(w, t.buyer), win = windowType(w);
  if (t.type === 'leihe') {
    const l = terms.loan, d = loanDemand(w, squads, p, buyer, win), forced = l.option && l.duty && !l.apps;
    if (d.starter && !forced) { return lose(w, t, 'verein', 0.9, 'stammspieler', {}); }
    t.pain = Math.max(t.pain, d.pain);
    const value = Math.round(l.fee + p.wage * l.share), counter = () => ({ ...EMPTY(), loan: counterLoan(terms, d) });
    const breakdown = { pain: t.pain, value, parts: [{ code: 'gebuehr', text: 'Leihgebühr', value: l.fee }, { code: 'gehalt', text: 'Übernommenes Gehalt', value: Math.round(p.wage * l.share) }], demand: d.parts };
    let code = null, ratio = value / Math.max(1, t.pain);
    if (l.option) {
      if (d.sale === null) code = 'kein_ersatz';
      else if (forced) { const sale = l.fee + l.option / (1 + R.sellerRate); if (sale < d.sale) { code = 'option_zu_niedrig'; ratio = sale / d.sale; } }
      else if (l.option < d.option) { code = 'option_zu_niedrig'; ratio = l.option / d.option; }
    }
    if (!code && l.share < d.share) { code = 'gehaltsanteil'; ratio = Math.max(R.insult, Math.min(ratio, 0.9)); }
    if (!code && value < t.pain) code = 'zu_niedrig';
    if (code === 'kein_ersatz') return lose(w, t, 'verein', 0.9, code, { breakdown });
    if (code) {
      const c = counter(); c.loan.fee = Math.max(c.loan.fee, Math.ceil(t.pain * 1.03 - p.wage * c.loan.share));
      c.loan.fee = Math.max(0, c.loan.fee); t.counter = c;
      return lose(w, t, 'verein', ratio, code, { counter: c, breakdown });
    }
    t.terms = terms; t.counter = null; t.stage = 'spieler'; return say('angenommen', 'ok', { breakdown });
  }
  const ask = painPrice(w, squads, p, buyer, win);
  if (ask.price === null) { stop(w, t, 'kein_ersatz'); return say('abbruch', 'kein_ersatz'); }
  t.pain = Math.max(t.pain, ask.price);
  if (terms.buyback && terms.buyback < worth(w, p) * R.buybackMin) return no('klausel_zu_niedrig');
  const v = sellerValue(w, squads, p, buyer, terms, t.pain), breakdown = { pain: t.pain, value: v.total, parts: v.parts, price: ask.parts, reason: ask.reason };
  if (v.total >= t.pain) { t.terms = terms; t.counter = null; t.stage = 'spieler'; return say('angenommen', 'ok', { breakdown }); }
  const hard = terms.now + terms.rates.reduce((a, b, i) => a + b / Math.pow(1 + R.sellerRate, i + 1), 0), nominal = buyerCost(w, p, terms);
  const code = nominal >= t.pain * 1.05 && hard < t.pain * (1 - R.softAll) ? 'zu_viel_unsicher' : 'zu_niedrig';
  t.counter = counterSale(w, squads, p, buyer, terms, t.pain);
  return lose(w, t, 'verein', v.total / t.pain, code, { counter: t.counter, breakdown });
}

// Forderung für die laufende Runde 2 (auch als Anzeige für die Oberfläche)
export function demandFor(w, squads, t, role, release = 0) {
  const p = w.players[t.p], buyer = club(w, t.buyer);
  return playerDemand(w, squads, p, buyer, { role: role || bestRole(w, squads, p, buyer), fee: t.terms ? fixedFee(t.terms) : 0, release });
}
// Runde 2: Angebot an Spieler und Berater
export function offerContract(w, squads, t, offer) {
  if (!t || t.stage !== 'spieler') return no('falsche_stufe');
  const c = cleanContract(offer); if (!c) return no('ungueltig');
  const p = w.players[t.p]; if (!p || !fits(w, squads, p, t)) { t.stage = 'abbruch'; return say('abbruch', 'zurueckgezogen'); }
  const buyer = club(w, t.buyer), renewal = t.type === 'verlaengerung';
  // Leihe ohne Kaufrecht: Der Vertrag bleibt, es geht nur um die Rolle
  if (t.type === 'leihe' && !t.terms.loan.option) {
    const better = squads[buyer.id].filter((id) => { const q = w.players[id]; return q.pos === p.pos && q.ab > p.ab; }).length;
    if (tooBig(p, buyer)) { stop(w, t, 'verein_zu_klein', 1); return say('abbruch', 'verein_zu_klein'); }
    if (better > STARTERS[p.pos] + (fair(w, buyer.id) ? 1 : 0) && p.age > 22) return lose(w, t, 'spieler', 0.9, 'spielzeit', {});
    if (c.role === 'stamm' && better >= STARTERS[p.pos]) return lose(w, t, 'spieler', 0.9, 'unglaubwuerdig', {});
    t.contract = { wage: p.wage, signing: 0, agent: 0, years: 1, role: c.role, release: 0 }; t.stage = 'abschluss'; return say('angenommen', 'ok');
  }
  if (!c.wage || !c.years) return no('ungueltig');
  if (c.release && c.release < worth(w, p) * R.releaseMin) return no('klausel_zu_niedrig');
  const d = demandFor(w, squads, t, c.role, c.release);
  let code = judgeContract(w, squads, p, buyer, c, d, { renewal });
  if (!code && t.rival && utility(w, squads, p, buyer, c, d) <= t.rival.utility) code = 'konkurrent_vorn';
  if (!code) { t.contract = c; t.counter = null; t.stage = 'abschluss'; return say('angenommen', 'ok', { demand: d }); }
  // Gegenforderung nur, wo Geld oder Bedingungen das Problem lösen
  const money = ['gehalt', 'gesamtpaket', 'berater', 'laufzeit', 'rolle', 'unglaubwuerdig', 'konkurrent_vorn'].includes(code);
  if (!money) { stop(w, t, code, 1); return say('abbruch', code); }
  const role = code === 'rolle' || code === 'unglaubwuerdig' ? bestRole(w, squads, p, buyer) : c.role, dd = demandFor(w, squads, t, role, c.release);
  const push = t.rival ? Math.max(1, t.rival.utility - utility(w, squads, p, buyer, { ...dd, years: clamp(c.years || 3, 1, dd.maxYears) }, dd) + 1.02) : 1;
  const counter = { wage: Math.ceil(Math.max(c.wage, dd.wage * push)), signing: Math.max(c.signing, Math.ceil(dd.signing * push)), agent: Math.max(c.agent, dd.agent), years: clamp(c.years || 3, 1, dd.maxYears), role, release: c.release };
  t.counter = counter;
  const ratio = (c.wage * 3 + c.signing) / Math.max(1, d.wage * 3 + d.signing);
  return lose(w, t, 'spieler', code === 'konkurrent_vorn' || code === 'rolle' || code === 'laufzeit' ? 0.9 : Math.min(0.99, ratio), code, { counter, demand: d });
}

// Wer könnte sonst noch bieten?
function rivalFor(w, squads, t, p, d) {
  const list = w.clubs.filter((c) => c.id !== t.buyer && c.id !== p.club && !isHuman(w, c.id) && Math.abs(c.level - p.ab) < 7);
  if (!list.length) return null;
  const win = windowType(w), fee = t.terms ? fixedFee(t.terms) : 0;
  // Reihum alle passenden Vereine prüfen, ab einer zufälligen Stelle
  const start = int(w, 0, list.length - 1);
  for (let i = 0; i < list.length; i++) {
    const c = list[(start + i) % list.length];
    if (t.type === 'kauf') { const ask = painPrice(w, squads, p, c, win); if (ask.price === null || maxBid(w, squads, c, p, { panic: true }).max < ask.price) continue; }
    else if (!maxBid(w, squads, c, p).factor) continue;
    const role = bestRole(w, squads, p, c), rd = playerDemand(w, squads, p, c, { role, fee });
    // Der Konkurrent legt drauf, so weit sein Budget reicht
    const extra = 1.05 + rand(w) * 0.3, con = { wage: Math.round(rd.wage * extra), signing: Math.round(rd.signing * extra), agent: rd.agent, years: Math.min(3, rd.maxYears), role, release: 0 };
    if (judgeContract(w, squads, p, c, con, rd)) continue;
    // Er darf die Hälfte in Raten zahlen
    if (affordable(w, squads, c.id, { now: fee * 0.5 + con.signing + con.agent, later: fee * 0.5, wage: con.wage, fee })) continue;
    return { club: c.id, contract: con, utility: Math.round(utility(w, squads, p, c, con, d) * 1000) / 1000 };
  }
  return null;
}

// Runde 3: Prüfungen, Konkurrenz, Medizincheck, Unterschrift
export function closeTalk(w, squads, t, options) {
  const anyway = !!(options && options.anyway);
  if (!t || t.stage !== 'abschluss') return no('falsche_stufe');
  const p = w.players[t.p]; if (!p || !fits(w, squads, p, t)) { t.stage = 'abbruch'; return say('abbruch', 'zurueckgezogen'); }
  const buyer = club(w, t.buyer), terms = t.terms || EMPTY(), c = t.contract, win = windowType(w), m = market(w);
  const loan = terms.loan, fee = fixedFee(terms), pre = t.type === 'vorvertrag', renewal = t.type === 'verlaengerung';
  const now = pre ? 0 : loan ? loan.fee : terms.now + c.signing + c.agent;
  const later = pre ? c.signing + c.agent : loan ? (loan.duty ? loan.option + c.signing + c.agent : 0) : terms.rates.reduce((a, b) => a + b, 0) + terms.bonus.reduce((a, b) => a + b.sum * 0.5, 0);
  const wage = renewal ? Math.max(0, c.wage - p.wage) : loan ? p.wage * loan.share : c.wage;
  const small = (renewal || t.type === 'frei') && now <= buyer.revenue * R.smallFee;
  const money = affordable(w, squads, t.buyer, { now: small ? 0 : now, later, wage, fee: t.type === 'frei' || pre || renewal ? 0 : fee + (loan ? loan.option : 0), slot: renewal ? 0 : 1, cap: renewal && fair(w, t.buyer) ? R.renewCap : wageCap(w, t.buyer) });
  if (money) return no(money);
  // Der Verkäufer prüft noch einmal: Unter der Schmerzgrenze wird nie unterschrieben
  if (t.type === 'kauf') {
    const ask = painPrice(w, squads, p, buyer, win);
    if (ask.price === null) { stop(w, t, 'kein_ersatz'); return say('abbruch', 'kein_ersatz'); }
    t.pain = Math.max(t.pain, ask.price);
    if (sellerValue(w, squads, p, buyer, terms, t.pain).total < t.pain) { t.stage = 'verein'; t.counter = counterSale(w, squads, p, buyer, terms, t.pain); return say('gegenangebot', 'preis_gestiegen', { counter: t.counter }); }
  }
  if (t.type === 'leihe' && !canLend(w, squads, p, t.buyer)) { stop(w, t, 'kein_ersatz'); return say('abbruch', 'kein_ersatz'); }
  const human = isHuman(w, t.buyer);
  // Konkurrenz meldet sich höchstens einmal
  if (human && !renewal && !loan && !t.rival && m.window) {
    t.rival = { club: -1, utility: 0 };
    const hot = clamp(0.1 + (p.ab - 62) * 0.012 + (m.window.day >= m.window.days ? 0.1 : 0), 0.05, 0.45);
    if (rand(w) < hot) {
      const d = demandFor(w, squads, t, c.role, c.release), r = rivalFor(w, squads, t, p, d);
      if (r && r.utility >= utility(w, squads, p, buyer, c, d)) {
        t.rival = r; t.stage = 'spieler'; t.contract = null; t.deadline = Math.min(m.window.days, m.window.day + 1); t.patience.spieler = Math.max(t.patience.spieler, 2);
        note(w, club(w, r.club).name + ' steigt in den Poker um ' + p.n + ' ein.');
        return say('konkurrenz', 'konkurrenz', { rival: { club: r.club, wage: r.contract.wage, signing: r.contract.signing }, deadline: t.deadline });
      }
    }
  }
  // Medizincheck
  if (!renewal && !t.med) {
    const hurt = p.inj > (win === 'winter' ? 150 : 14), risk = hurt ? 0.5 : p.age >= 32 ? 0.05 : 0.015;
    t.med = rand(w) < risk ? 2 : 1;
  }
  if (t.med === 2 && !anyway) return say('befund', 'befund', { injured: p.inj > 0 });
  if (renewal) {
    const before = worth(w, p);
    sink(w, t.buyer, c.signing + c.agent); p.wage = c.wage; p.until = p.until - w.year <= 1 ? Math.max(p.until + 1, w.year + c.years) : w.year + c.years;
    if (c.release) p.release = c.release; else delete p.release;
    if (c.role !== 'ergaenzung') p.role = [c.role, w.year, m.window && win === 'winter' ? 1 : 0]; else delete p.role;
    delete p.upset;
    // Eine Verlängerung hebt den Marktwert, nicht aber sofort den erzielbaren Preis
    if (human) remember(w, p, Math.min(before, p.deal && w.year - p.deal[0] < R.memory.years ? p.deal[1] : before) + c.signing + c.agent);
  } else if (pre) {
    p.pre = { to: t.buyer, wage: c.wage, signing: c.signing, agent: c.agent, years: c.years, role: c.role, release: c.release }; tie(w, p);
    note(w, p.n + ' unterschreibt einen Vorvertrag bei ' + buyer.name + '.');
  } else if (loan) startLoan(w, squads, p, t.buyer, loan, c);
  else {
    transfer(w, squads, p, t.buyer, terms, c);
    // Gewöhnlich bleibt in KI-Verträgen keine Klausel; manche gestandenen Spieler verlangen eine
    if (!human && !p.release && p.age >= 25 && p.trait.ambition === 2 && rand(w) < 0.2) p.release = Math.round(worth(w, p) * 3);
  }
  t.stage = 'fertig'; t.last = 'ok';
  return say('fertig', 'ok');
}
// Gespräch beenden. Wer schon geboten hatte, muss eine Pause abwarten.
export function withdraw(w, t) {
  if (!t || t.stage === 'fertig' || t.stage === 'abbruch') return no('falsche_stufe');
  // Auch nach Befund oder Konkurrenz, sonst ließe sich beides durch Neubeginn neu auswürfeln
  const used = t.patience.verein < 3 || t.patience.spieler < 3 || t.med === 2 || !!(t.rival && t.rival.club >= 0);
  stop(w, t, 'zurueckgezogen', used ? 1 : 0);
  return say('abbruch', 'zurueckgezogen');
}