// Posteingang der Zentrale: alles, was Aufmerksamkeit braucht, nach Wichtigkeit. Wird aus dem Spielstand abgeleitet.
import * as G from './game.js';
import * as API from '../transfer/api.js';
import { WARN } from './board.js';

const money = (t) => (Math.abs(t) >= 1000 ? (t / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' Mio.' : Math.round(t) + ' Tsd.');
// Jede Nachricht: { icon, title, text, level: 'warn'|'info'|'good', act, data }
export function inbox(g) {
  const w = g.world, me = w.clubs[g.club], out = [], add = (level, icon, title, text, act, data) => out.push({ level, icon, title, text, act, data });
  const squad = G.squad(g), b = w.board, name = (id) => (w.players[id] ? w.players[id].n : 'ein Spieler');
  if (b && b.trust < WARN) add('warn', '⚠', 'Der Vorstand wird unruhig', 'Vertrauen ' + Math.round(b.trust) + ' %. Unter 20 % am Saisonende droht die Entlassung.', 'view', { view: 'club' });
  if (me.cash < 0) add('warn', '€', 'Kasse im Minus', money(me.cash) + '. Große Schulden führen zu Notverkäufen.', 'view', { view: 'club' });
  if (me.ban > w.year) add('warn', '⛔', 'Transfersperre', 'Ablösen sind derzeit nicht erlaubt.', 'view', { view: 'market' });
  const keepers = squad.filter((p) => p.pos === 'TW').length;
  if (squad.length < 19 || keepers < 2) add('warn', '▦', 'Der Kader ist dünn', squad.length + ' Spieler, ' + keepers + ' Torhüter.', 'view', { view: 'market' });
  if (g.window) for (const o of API.offers(w)) add('info', '⇄', w.clubs[o.from].name + ' will ' + name(o.p), (o.type === 'leihe' ? 'Leihanfrage' : 'Kaufangebot') + ', gilt bis Tag ' + o.until, 'view', { view: 'market' });
  if (g.window) for (const t of API.talks(w)) if (!['fertig', 'abbruch'].includes(t.stage) && w.players[t.p] && t.type !== 'verlaengerung') add('info', '✎', 'Offenes Gespräch: ' + name(t.p), 'Frist bis Tag ' + t.deadline, 'talk', { id: t.id });
  const ending = G.expiring(g);
  if (ending.length) {
    const best = ending[0];
    add(g.window && g.window.type === 'winter' ? 'warn' : 'info', '✍', ending.length + (ending.length === 1 ? ' Vertrag läuft' : ' Verträge laufen') + ' aus', 'Wichtigster: ' + best.n + ' (' + best.pos + ', ' + Math.round(best.ab) + ')', 'contracts', {});
  }
  if (g.season && !G.over(g)) {
    for (const p of squad) { const c = G.condition(g, p); if (!c.ok) add('info', '✚', p.n + (c.banned ? ' ist gesperrt' : ' ist verletzt'), c.banned ? c.banned + ' Spiel(e)' : 'Noch etwa ' + Math.ceil(c.injured / 7) + ' Wochen', 'player', { id: p.id }); }
    const next = G.nextFixture(g);
    if (next && (next.home === me.rival || next.away === me.rival)) add('info', '⚔', 'Derbytag steht an', 'Gegen ' + w.clubs[me.rival].name + '. Das Vertrauen zählt doppelt.', 'prepare', {});
    const tired = G.eleven(g).eleven.filter((p) => p && G.condition(g, p).fit < 75);
    if (tired.length >= 3) add('info', '◔', 'Müde Beine in der Startelf', tired.length + ' Spieler unter 75 % Frische.', 'view', { view: 'squad' });
  }
  if (G.qualified(g) && (g.window ? g.window.type === 'summer' : G.over(g) || G.played(g) < 4)) add('good', '★', 'Europapokal', G.over(g) ? 'Für die nächste Saison qualifiziert.' : 'Ihr seid diese Saison dabei.', 'view', { view: 'comp' });
  for (const t of b ? b.news.slice(-2).reverse() : []) add(/dünn|trennen|zu wenig/.test(t) ? 'warn' : 'info', '★', 'Vorstand', t.replace(/^Vorstand: /, ''), 'view', { view: 'club' });
  const rank = { warn: 0, good: 1, info: 2 };
  return out.sort((a, b2) => rank[a.level] - rank[b2.level]);
}
