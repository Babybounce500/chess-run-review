// Geldflüsse und alles, was aus abgeschlossenen Geschäften folgt: Raten, Boni, Beteiligungen, Leihen,
// Vorverträge, versprochene Rollen. Geld wandert nur zwischen Vereinen oder in die "Senke" (Spieler und Berater).
import { SQUAD } from '../config.js';
import { move } from '../squad.js';
import { R, market, stamp, say, playerOf } from './rules.js';
import { remember, worth } from './valuation.js';

// Zahlung zwischen Vereinen; cut = [Verein, Anteil] aus einer Weiterverkaufsbeteiligung
export function pay(w, from, to, sum, cut) {
  if (!(sum > 0)) return;
  sum = Math.round(sum);
  const share = cut && cut[0] !== to ? Math.round(sum * cut[1]) : 0;
  w.clubs[from].cash -= sum; w.clubs[from].spent += sum;
  w.clubs[to].cash += sum - share; w.clubs[to].sales += sum - share;
  if (share) { w.clubs[cut[0]].cash += share; w.clubs[cut[0]].sales += share; }
}
// Geld verlässt den Markt (Handgeld, Berater, Entschädigungen)
export function sink(w, club, sum) {
  if (!(sum > 0)) return;
  sum = Math.round(sum); w.clubs[club].cash -= sum; w.clubs[club].spent += sum; market(w).sink += sum;
}
export function note(w, text) { const m = market(w), win = m.window; m.ticker.push({ year: w.year, day: win ? win.day : 0, text }); if (m.ticker.length > 40) m.ticker.splice(0, m.ticker.length - 40); }
const entry = (w, p, from, to, fee, value, kind) => ({ player: p.id, name: p.n, from, to, fee: Math.round(fee), age: p.age, ab: p.ab, value, kind });

function applyContract(w, p, c, half) {
  p.wage = c.wage; p.until = w.year + c.years;
  if (c.release) p.release = c.release; else delete p.release;
  if (c.role && c.role !== 'ergaenzung') p.role = [c.role, w.year, half ? 1 : 0]; else delete p.role;
}
// Gehört der Spieler (auch verliehen) noch dem Verein?
// Im Winter teilt sich das Saisongehalt: sonst ließe sich eine halbe Saison gratis spielen
function halfSeason(w, from, before, to, after) {
  if (stamp(w) % 2 !== 1 || !market(w).window) return;
  const add = (club, sum) => { if (club !== null && sum) w.clubs[club].adj = Math.round((w.clubs[club].adj || 0) + sum); };
  add(from, before / 2); add(to, -after / 2);
}
export function tie(w, p) { const m = market(w); if (!m.bound.includes(p.id)) m.bound.push(p.id); }
export const ownerOf = (p) => (p.loan ? p.loan.from : p.club);

// Dauerhafter Wechsel. deal: { terms, contract, extra (zusätzlich gezahlt, z. B. Leihgebühr) }
export function transfer(w, squads, p, to, terms, contract, { extra = 0, log = true } = {}) {
  const from = ownerOf(p), value = worth(w, p), winter = stamp(w) % 2 === 1;
  const cut = p.sellOn && from !== null ? p.sellOn : undefined;
  if (from !== null) {
    pay(w, to, from, terms.now, cut);
    terms.rates.forEach((sum, i) => { if (sum > 0) market(w).dues.push({ k: 'rate', from: to, to: from, sum, year: w.year + i + 1, ...(cut ? { cut: [...cut] } : {}) }); });
    for (const b of terms.bonus) market(w).dues.push({ k: 'bonus', from: to, to: from, p: p.id, apps: b.apps, sum: b.sum, have: 0, base: p.games || 0, ...(cut ? { cut: [...cut] } : {}) });
  }
  sink(w, to, contract.signing + contract.agent);
  if (from !== null) w.clubs[from].outs = (w.clubs[from].outs || 0) + 1;
  // Alte Klauseln verfallen mit dem Verkauf
  for (const key of ['sellOn', 'buyback', 'upset', 'pre', 'loan']) delete p[key];
  if (from !== null && terms.sellOn) p.sellOn = [from, terms.sellOn];
  if (from !== null && terms.buyback) p.buyback = [from, terms.buyback];
  const fee = from === null ? 0 : terms.now + terms.rates.reduce((a, b) => a + b, 0);
  halfSeason(w, from, p.wage, to, contract.wage);
  move(w, squads, p, to); applyContract(w, p, contract, winter); p.moved = stamp(w);
  remember(w, p, fee + extra + contract.signing + contract.agent);
  const row = entry(w, p, from, to, fee + extra, value, from === null ? 'frei' : 'kauf');
  if (log) market(w).log.push(row);
  return row;
}
export function startLoan(w, squads, p, to, l, contract) {
  const from = p.club, value = worth(w, p), winter = stamp(w) % 2 === 1;
  pay(w, to, from, l.fee, p.sellOn);
  halfSeason(w, from, p.wage * l.share, to, p.wage * l.share);
  p.loan = { from, share: l.share, option: l.option, duty: l.duty, apps: l.apps, fee: l.fee, base: p.games || 0, use: false,
    contract: l.option ? { wage: contract.wage, signing: contract.signing, agent: contract.agent, years: contract.years, role: contract.role, release: contract.release } : null };
  tie(w, p); delete p.role; move(w, squads, p, to); p.moved = stamp(w);
  if (contract.role && contract.role !== 'ergaenzung') p.role = [contract.role, w.year, winter ? 1 : 0];
  market(w).log.push(entry(w, p, from, to, 0, value, 'leihe'));
}
// Vertrag auflösen: Abfindung für den Rest der Laufzeit
export function release(w, squads, p, share = 0.5) {
  const club = p.club, cost = Math.round(p.wage * Math.max(0, p.until - w.year) * share);
  sink(w, club, cost); halfSeason(w, club, p.wage, null, 0); move(w, squads, p, null); p.moved = stamp(w);
  return cost;
}

// ---------- Saisonende (vor dem Jahreswechsel) ----------
export function seasonEnd(w, squads, report) {
  const m = market(w), events = [];
  // Versprochene Rollen prüfen
  for (const id in w.players) {
    const p = w.players[id]; if (!p.role || p.club === null) continue;
    const [role, year, half] = p.role;
    if (half && year === w.year) continue;
    if (p.inj > 200) continue;
    if ((p.apps || 0) + 1e-9 < R.roles[role]) {
      const cost = Math.round(p.wage * R.penalty); sink(w, p.club, cost); p.upset = Math.min(3, (p.upset || 0) + 1); delete p.role;
      events.push({ code: 'versprechen_gebrochen', player: p.id, club: p.club, cost, text: p.n + ' fühlt sich getäuscht: Die zugesagte Rolle wurde nicht eingehalten.' });
    } else { if (p.upset) { if (p.upset > 1) p.upset--; else delete p.upset; } if (w.year > year) delete p.role; }
  }
  // Einsatzboni zählen
  m.dues = m.dues.filter((d) => {
    if (d.k !== 'bonus') return true;
    const p = w.players[d.p];
    if (!p || ownerOf(p) !== d.from) return false;
    d.have += Math.max(0, (p.games || 0) - d.base); d.base = 0;
    if (d.have < d.apps) return true;
    pay(w, d.from, d.to, d.sum, d.cut);
    events.push({ code: 'bonus_faellig', player: p.id, club: d.from, cost: d.sum, text: 'Einsatzbonus für ' + p.n + ' ist fällig.' });
    return false;
  });
  // Leihen beenden: Kaufpflicht, gezogene Option oder Rückkehr
  for (const id in w.players) {
    const p = w.players[id]; if (!p.loan) continue;
    const l = p.loan, borrower = p.club, owner = l.from, games = Math.max(0, (p.games || 0) - l.base);
    let buy = l.option > 0 && l.duty && games >= l.apps;
    if (!buy && l.option > 0) {
      const human = w.manager === borrower, c = w.clubs[borrower];
      buy = human ? l.use : worth(w, p) > l.option * 1.05 && c.cash > l.option && squads[borrower].length <= SQUAD.max;
    }
    if (buy && l.contract) {
      const row = transfer(w, squads, p, borrower, { now: l.option, rates: [], bonus: [], sellOn: 0, buyback: 0 }, l.contract, { extra: l.fee, log: false });
      if (report) report.transfers.push(row);
      events.push({ code: 'leihe_gekauft', player: p.id, club: borrower, cost: l.option, text: p.n + ' wird fest verpflichtet.' });
    } else {
      delete p.loan; delete p.role; move(w, squads, p, owner);
      events.push({ code: 'leihe_zurueck', player: p.id, club: owner, text: p.n + ' kehrt von der Leihe zurück.' });
    }
  }
  return events;
}
// ---------- Neues Jahr (nach dem Jahreswechsel) ----------
export function payRates(w) {
  const m = market(w);
  m.dues = m.dues.filter((d) => { if (d.k !== 'rate' || d.year > w.year) return true; pay(w, d.from, d.to, d.sum, d.cut); return false; });
}
export function precontracts(w, squads, report) {
  for (const id in w.players) {
    const p = w.players[id]; if (!p.pre) continue;
    const c = p.pre, from = p.club;
    delete p.pre;
    // Platz schaffen, falls nötig
    if (squads[c.to].length >= SQUAD.max) {
      const out = squads[c.to].map((i) => w.players[i]).filter((q) => !q.loan && !q.pre && q.pos !== 'TW').sort((a, b) => a.ab - b.ab)[0];
      if (out) release(w, squads, out, 0.5);
    }
    // Der Vertrag beim alten Verein ist ausgelaufen: ablösefrei
    if (from !== null) move(w, squads, p, null);
    const row = transfer(w, squads, p, c.to, { now: 0, rates: [], bonus: [], sellOn: 0, buyback: 0 }, c, { log: false });
    row.from = from; row.kind = 'vorvertrag'; delete p.moved; if (report) report.transfers.push(row);
  }
}
// Abgelaufene Einträge entfernen, damit der Spielstand klein bleibt
export function cleanup(w) {
  const m = market(w), now = w.year * 2;
  m.dues = m.dues.filter((d) => d.k === 'rate' || w.players[d.p]);
  m.bound = m.bound.filter((id) => w.players[id] && (w.players[id].loan || w.players[id].pre));
  m.blocks = m.blocks.filter((b) => b.until > now && w.players[b.p]);
  m.talks = []; m.inbox = []; m.listed = []; m.log = []; delete m.season;
  for (const id in m.seen) if (!w.players[id]) delete m.seen[id]; else if ((m.seen[id] = Math.round(m.seen[id] * 0.8 * 100) / 100) < 0.05) delete m.seen[id];
  for (const id in w.players) {
    const p = w.players[id];
    delete p.moved;
    if (p.deal && w.year - p.deal[0] >= R.memory.years) delete p.deal;
    if (p.buyback && w.year - (p.deal ? p.deal[0] : 0) > 6) delete p.buyback;
    if (p.release && p.club === null) delete p.release;
  }
}
// Kaufoption der Leihe ziehen (wirkt am Saisonende)
export function exerciseOption(w, squads, playerId, club) {
  const p = playerOf(w, playerId);
  if (!p || !p.loan || p.club !== club || !p.loan.option) return say('abgelehnt', 'keine_klausel');
  const c = w.clubs[club], total = p.loan.option + p.loan.contract.signing + p.loan.contract.agent;
  if (!p.loan.duty && !p.loan.use) {
    // Schon gezogene Optionen anderer Leihen sind mitzurechnen
    const reserved = market(w).bound.map((id) => w.players[id]).reduce((a, q) => a + (q && q !== p && q.loan && q.club === club && (q.loan.use || q.loan.duty) ? q.loan.option + q.loan.contract.signing + q.loan.contract.agent : 0), 0);
    if (c.ban && c.ban > w.year) return say('abgelehnt', 'transfersperre');
    if (c.cash - reserved - total < -c.revenue * R.overdraft) return say('abgelehnt', 'kasse');
  }
  p.loan.use = true; return say('angenommen', 'ok', { cost: total });
}
