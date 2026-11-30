// Prüfung der Transferfelder eines geladenen Spielstands. false = kaputt.
import { cleanTerms, cleanContract, R } from './rules.js';

const num = Number.isFinite, pos = (v) => num(v) && v >= 0, int = Number.isInteger;
const obj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const all = (v, test) => Array.isArray(v) && v.every(test);
const role = (v) => typeof v === 'string' && Object.prototype.hasOwnProperty.call(R.roles, v);
const contract = (c) => obj(c) && !!cleanContract(c);

export function validMarket(w) {
  const club = (v) => int(v) && !!w.clubs[v];
  const cut = (v) => Array.isArray(v) && v.length === 2 && club(v[0]) && num(v[1]) && v[1] >= 0 && v[1] <= R.maxSellOn;
  if (!(w.manager === undefined || w.manager === null || club(w.manager))) return false;
  if (!w.clubs.every((c) => num(c.sales) && num(c.spent) && (c.ban === undefined || num(c.ban)) && (c.outs === undefined || pos(c.outs)) && (c.adj === undefined || num(c.adj)) && (c.fromHuman === undefined || num(c.fromHuman)))) return false;
  for (const id in w.players) {
    const p = w.players[id];
    if (!num(p.wage) || !num(p.until)) return false;
    const l = p.loan;
    if (l !== undefined && !(obj(l) && p.club !== null && club(l.from) && l.from !== p.club && num(l.share) && l.share >= 0 && l.share <= 1 && pos(l.option) && typeof l.duty === 'boolean' && pos(l.apps) && pos(l.fee) && pos(l.base) && typeof l.use === 'boolean' && (l.option ? contract(l.contract) : l.contract === null))) return false;
    if (p.sellOn !== undefined && !cut(p.sellOn)) return false;
    if (p.buyback !== undefined && !(Array.isArray(p.buyback) && club(p.buyback[0]) && pos(p.buyback[1]))) return false;
    if (p.release !== undefined && !pos(p.release)) return false;
    if (p.role !== undefined && !(Array.isArray(p.role) && role(p.role[0]) && num(p.role[1]) && num(p.role[2]))) return false;
    if (p.deal !== undefined && !(Array.isArray(p.deal) && p.deal.length === 3 && num(p.deal[0]) && pos(p.deal[1]) && num(p.deal[2]))) return false;
    if (p.pre !== undefined && !(contract(p.pre) && club(p.pre.to) && p.club !== null)) return false;
    if (p.upset !== undefined && !pos(p.upset)) return false;
    if (p.moved !== undefined && !num(p.moved)) return false;
  }
  const m = w.market; if (m === undefined) return true;
  if (!obj(m) || !pos(m.done) || !pos(m.sink) || !int(m.nextId)) return false;
  const win = m.window;
  if (!(win === null || (obj(win) && R.days[win.type] && num(win.year) && int(win.day) && win.day >= 1 && win.day <= win.days + 1 && win.days === R.days[win.type]))) return false;
  const due = (d) => obj(d) && club(d.from) && club(d.to) && pos(d.sum) && (d.cut === undefined || cut(d.cut)) && (d.k === 'rate' ? num(d.year) : d.k === 'bonus' && int(d.p) && pos(d.apps) && pos(d.have) && pos(d.base));
  const terms = (t) => t === null || !!cleanTerms(t);
  const talk = (t) => obj(t) && int(t.id) && typeof t.type === 'string' && int(t.p) && club(t.buyer) && (t.seller === null || club(t.seller)) && ['verein', 'spieler', 'abschluss', 'fertig', 'abbruch'].includes(t.stage)
    && obj(t.patience) && num(t.patience.verein) && num(t.patience.spieler) && pos(t.pain) && num(t.stamp) && num(t.deadline) && num(t.med) && terms(t.terms) && (t.contract === null || contract(t.contract))
    && (t.counter === null || (obj(t.counter) && (t.counter.wage === undefined ? !!cleanTerms(t.counter) : contract(t.counter))))
    && (t.rival === null || (obj(t.rival) && num(t.rival.utility) && (t.rival.club === -1 || (club(t.rival.club) && contract(t.rival.contract)))))
    && (t.stage !== 'abschluss' || contract(t.contract));
  const offer = (o) => obj(o) && int(o.id) && int(o.p) && club(o.from) && (o.type === 'kauf' || o.type === 'leihe') && obj(o.terms) && !!cleanTerms(o.terms) && pos(o.max) && num(o.patience) && num(o.until);
  const numbers = (v) => obj(v) && Object.values(v).every(pos);
  return all(m.dues, due) && all(m.bound, int) && all(m.talks, talk) && all(m.inbox, offer)
    && all(m.blocks, (b) => obj(b) && club(b.buyer) && int(b.p) && num(b.until))
    && all(m.ticker, (t) => obj(t) && num(t.year) && num(t.day) && typeof t.text === 'string')
    && all(m.log, obj) && all(m.listed, int) && (m.season === undefined || all(m.season, obj))
    && all(m.scouts, (s) => obj(s) && int(s.id) && !!w.leagues[s.region] && pos(s.skill) && s.skill <= 1 && num(s.seed) && (s.target === null || obj(s.target)))
    && numbers(m.seen) && numbers(m.areas);
}
