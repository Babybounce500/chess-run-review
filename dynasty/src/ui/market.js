// Transfermarkt: Übersicht, Angebote, Suche, Verhandlung in drei Runden.
import * as G from '../app/game.js';
import * as API from '../transfer/api.js';
import { R } from '../transfer/rules.js';
import { esc, money } from './format.js';

const POS = ['alle', 'TW', 'IV', 'AV', 'ZM', 'FL', 'ST'];
const ROLE = { stamm: 'Stammspieler', rotation: 'Rotation', talent: 'Talent', ergaenzung: 'Ergänzung' };
const TYPE = { kauf: 'Kauf', leihe: 'Leihe', frei: 'Ablösefrei', klausel: 'Ausstiegsklausel', vorvertrag: 'Vorvertrag', verlaengerung: 'Verlängerung' };
export const search = { pos: 'alle', price: 'budget', free: false, willing: false, loan: false };
export const resetSearch = () => Object.assign(search, { pos: 'alle', price: 'budget', free: false, willing: false, loan: false });
const extra = (o) => (o.premium > 1 ? Math.round((o.premium - 1) * 100) : 0);
export const mood = (o) => (!o.ok ? 'will nicht' : extra(o) ? 'zögert (+' + extra(o) + ' %)' : 'interessiert');
const range = (r) => (r[0] === r[1] ? String(r[0]) : r[0] + '–' + r[1]);
const worth = (r) => (r[0] === r[1] ? money(r[0]) : money(r[0]) + ' – ' + money(r[1]));
export const terms = (t) => {
  if (!t) return '';
  if (t.loan) return `Leihe: Gebühr ${money(t.loan.fee)}, Gehaltsanteil ${Math.round(t.loan.share * 100)} %${t.loan.option ? `, Kauf${t.loan.duty ? 'pflicht' : 'option'} ${money(t.loan.option)}` : ''}`;
  const parts = [money(t.now) + ' sofort'];
  if (t.rates && t.rates.length) parts.push('Raten ' + t.rates.map(money).join(' + '));
  if (t.bonus && t.bonus.length) parts.push(t.bonus.map((b) => money(b.sum) + ' ab ' + b.apps + ' Einsätzen').join(', '));
  if (t.sellOn) parts.push(Math.round(t.sellOn * 100) + ' % vom Weiterverkauf');
  if (t.buyback) parts.push('Rückkauf ' + money(t.buyback));
  return parts.join(' · ');
};
const row = (w, id, right, sub, act = 'player') => { const p = w.players[id]; return `<button class="player" data-act="${act}" data-id="${id}"><i class="pos">${p.pos}</i><span><b>${esc(p.n)}</b><small>${esc(sub)}</small></span><em class="wide">${esc(right)}</em></button>`; };

export function marketView(g) {
  const w = g.world, o = API.overview(w), win = g.window;
  const head = win ? `<div class="card pad next"><b>${win.type === 'summer' ? 'Sommerfenster' : 'Winterfenster'} · Tag ${win.day} von ${win.days}</b><button class="main" data-act="go">Nächster Markttag ▶</button><button data-act="skipwindow">Fenster zu Ende laufen lassen</button></div>`
    : '<p class="card pad">Das Transferfenster ist geschlossen. Verlängern und Beobachten geht jederzeit.</p>';
  const cash = `<div class="card pad"><dl><dt>Kasse</dt><dd>${money(o.cash)}</dd><dt>Ablösebudget</dt><dd>${money(o.transferBudget)}</dd><dt>Gehälter / Deckel</dt><dd>${money(o.wages)} / ${money(o.wageCap)}</dd><dt>Offene Verpflichtungen</dt><dd>${money(o.commitments)}</dd></dl>${o.ban ? '<p class="bad">Transfersperre für Ablösen.</p>' : ''}
  ${o.size < o.wish ? `<p class="small">Euer Kader hat ${o.size} Spieler. Bis ${o.wish} dürft ihr jeden mit höchstens ${money(o.cheap)} Gehalt holen, auch über dem Deckel.</p>` : ''}
  <p class="small">Dringendster Bedarf: ${esc(o.plan.slice(0, 3).map((n) => n.pos + ' (' + n.count + '/' + n.target + ')').join(', '))}</p></div>`;
  const offers = API.offers(w), talks = API.talks(w).filter((t) => w.players[t.p]);
  const inbox = offers.length ? `<h3>Angebote für eure Spieler</h3>${offers.map((x) => `<div class="card pad"><b>${esc(w.clubs[x.from].name)}</b> will ${esc(w.players[x.p].n)}<p class="small">${esc(terms(x.terms))} · gilt bis Tag ${x.until}</p><div class="two"><button class="main" data-act="accept" data-id="${x.id}">Annehmen</button><button data-act="reject" data-id="${x.id}">Ablehnen</button></div>
    <div class="form"><label>Gegenforderung ${x.type === 'leihe' ? '(Leihgebühr)' : '(sofort)'} in Tsd.<input id="ask${x.id}" type="text" inputmode="numeric" value="${Math.round((x.terms.loan ? x.terms.loan.fee : x.terms.now) * 1.25)}"></label><button data-act="demand" data-id="${x.id}">Fordern</button></div></div>`).join('')}` : '';
  const open = talks.length ? `<h3>Gespräche (${talks.filter((t) => !['fertig', 'abbruch'].includes(t.stage)).length} von ${R.talks} offen)</h3>${talks.map((t) => row(w, t.p, t.stage === 'fertig' ? '✓' : t.stage === 'abbruch' ? '✕' : '›', TYPE[t.type] + (win && !['fertig', 'abbruch'].includes(t.stage) && t.type !== 'verlaengerung' ? ' · Frist bis Tag ' + t.deadline : '') + ' · ' + { verein: 'mit dem Verein', spieler: 'mit dem Spieler', abschluss: 'vor der Unterschrift', fertig: 'abgeschlossen', abbruch: 'gescheitert' }[t.stage], 'talk').replace('data-id="' + t.p + '"', 'data-id="' + t.id + '"')).join('')}` : '';
  const list = [];
  for (const id in w.players) {
    const p = w.players[id]; if (p.club === g.club || (search.pos !== 'alle' && p.pos !== search.pos) || (search.free && p.club !== null)) continue;
    const v = API.scoutView(w, p.id), mid = (v.value[0] + v.value[1]) / 2, limit = search.price === 'budget' ? o.transferBudget : Number(search.price) || Infinity;
    // Eine Leihe kostet keine Ablöse, darum gilt dort kein Preisfilter
    if (p.club !== null && !search.loan && mid > limit) continue;
    list.push({ v, score: (v.ab[0] + v.ab[1]) / 2 + (v.pot[0] + v.pot[1]) / 12 });
  }
  list.sort((a, b) => b.score - a.score || a.v.id - b.v.id);
  const shown = [];
  for (let i = 0; i < list.length && shown.length < 30; i += 60) {
    const part = list.slice(i, i + 60);
    API.outlook(w, part.map((x) => x.v.id)).forEach((o, k) => { if (shown.length < 30 && !(search.willing && !o.ok) && !(search.loan && !(o.loan && o.loan.ok))) shown.push({ v: part[k].v, o }); });
  }
  const limits = [['budget', 'im Budget'], ['2000', 'bis 2 Mio.'], ['10000', 'bis 10 Mio.'], ['0', 'jeder Preis']];
  const found = `<h3>Spieler suchen</h3><nav class="chips">${POS.map((p) => `<button class="${search.pos === p ? 'on' : ''}" data-act="fpos" data-id="${p}">${p}</button>`).join('')}</nav>
  <nav class="chips">${limits.map(([v, n]) => `<button class="${search.price === v ? 'on' : ''}" data-act="fmax" data-id="${v}">${n}</button>`).join('')}</nav>
  <nav class="chips"><button class="${search.willing ? 'on' : ''}" data-act="fwill">kommt zu uns</button><button class="${search.loan ? 'on' : ''}" data-act="floan">leihbar</button><button class="${search.free ? 'on' : ''}" data-act="ffree">vereinslos</button></nav>
  ${shown.map(({ v, o }) => row(w, v.id, range(v.ab), `${v.age} J. · ${v.club === null ? 'vereinslos' : w.clubs[v.club].name} · ${search.loan ? 'Leihe möglich' : worth(v.value)} · ${mood(o)}`)).join('') || '<p class="card pad">Niemand gefunden.</p>'}`;
  const news = o.news.length ? `<h3>Ticker</h3><div class="card pad">${[...o.news].reverse().map((n) => `<p class="small">${esc(n.text)}</p>`).join('')}</div>` : '';
  return '<div class="market">' + head + cash + inbox + open + found + news + '</div>';
}

// Was man mit einem Spieler am Markt tun kann
export function playerActions(g, p) {
  const w = g.world, own = p.club === g.club, win = g.window, b = (act, text, extra = '') => `<button data-act="${act}" data-id="${p.id}" ${extra}>${text}</button>`;
  if (own) {
    const list = [], [o] = API.outlook(w, [p.id]);
    if (!p.loan && !p.pre) list.push(`<p class="type ${o.ok ? '' : 'warn'}">${o.ok ? (extra(o) ? 'Er zögert: Eine Verlängerung kostet ' + extra(o) + ' % Aufschlag.' : 'Er verlängert zum normalen Gehalt.') : esc(o.text)}</p>`);
    if (!p.loan && !p.pre) list.push(b('begin', 'Vertrag verlängern', 'data-type="verlaengerung"'));
    if (p.loan && p.loan.option) list.push(b('option', 'Kaufoption ziehen (' + money(p.loan.option) + ')'));
    if (win && !p.loan && !p.pre) list.push(b('sell', 'Zum Verkauf anbieten'), b('lend', 'Zum Verleih anbieten'), b('release', 'Vertrag auflösen'));
    return list.join('') || '<p class="small">Verkauf und Verleih sind nur im Transferfenster möglich.</p>';
  }
  const q = API.quote(w, p.id), list = [];
  const price = q.free ? 'Vereinslos, keine Ablöse.' : q.price === null ? 'Unverkäuflich: ' + q.text : 'Preisvorstellung: ' + money(q.price) + (q.reason ? ' (' + q.reason + ')' : '');
  if (win) {
    if (p.club === null) list.push(b('begin', 'Verpflichten', 'data-type="frei"'));
    else {
      if (q.price !== null) list.push(b('begin', 'Über Kauf verhandeln', 'data-type="kauf"'));
      list.push(b('begin', 'Leihe anfragen', 'data-type="leihe"'));
      if (q.release || p.release) list.push(b('begin', 'Klausel ziehen (' + money(q.release || p.release) + ')', 'data-type="klausel"'));
      if (win.type === 'winter' && p.until - w.year <= 1) list.push(b('begin', 'Vorvertrag', 'data-type="vorvertrag"'));
    }
  }
  const scouts = w.market.scouts.map((s) => b('scout', 'Scout ' + s.id + (s.target && s.target.player === p.id ? ' beobachtet ✓' : ' ansetzen'), 'data-scout="' + s.id + '"'));
  const [o] = API.outlook(w, [p.id]);
  const hint = `<p class="type ${o.ok ? '' : 'warn'}">${o.ok ? (extra(o) ? 'Er zögert: Ein Wechsel kostet ' + extra(o) + ' % Gehaltsaufschlag.' : 'Er kann sich den Wechsel vorstellen.') : 'Fester Wechsel: ' + esc(o.text)}${o.loan ? '<br>' + (o.loan.ok ? 'Leihe ist möglich.' : 'Keine Leihe: ' + esc(o.loan.text)) : ''}</p>`;
  return `<p>${esc(price)}</p>${hint}${win ? '' : '<p class="small">Verhandeln geht nur im Transferfenster.</p>'}${list.join('')}<div class="two">${scouts.join('')}</div>`;
}
export function foreignSheet(g, p, actions) {
  const w = g.world, v = API.scoutView(w, p.id), names = ['Pass', 'Dribbling', 'Schuss', 'Flanke', 'Tempo', 'Kraft', 'Ausdauer', 'Übersicht', 'Stellung', 'Zweikampf', 'Nerven', 'Reflexe', 'Strafraum', 'Fußspiel'];
  const show = p.pos === 'TW' ? [11, 12, 13, 8, 10, 5, 4, 0] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  return `<p class="small">Kenntnisstand ${Math.round(v.knowledge * 100)} %. Beobachten macht die Spannen schmaler.</p>
  <dl><dt>Stärke</dt><dd>${range(v.ab)}</dd><dt>Potenzial</dt><dd>${range(v.pot)}</dd><dt>Geschätzter Wert</dt><dd>${worth(v.value)}</dd></dl>
  <div class="attrs">${show.map((i) => `<div><span>${names[i]}</span><i><u style="margin-left:${v.attributes[i][0]}%;width:${Math.max(2, v.attributes[i][1] - v.attributes[i][0])}%"></u></i><b class="r">${range(v.attributes[i])}</b></div>`).join('')}</div>${actions}`;
}

const field = (id, label, value, extra = '') => `<label>${label}<input id="${id}" type="text" inputmode="numeric" value="${Math.round(value)}" ${extra}></label>`;
export function talkSheet(g, talkId, last, role) {
  const w = g.world, t = API.talks(w).find((x) => x.id === talkId), say = last ? `<p class="type ${last.ok ? '' : 'warn'}">${esc(last.text)}</p>` : '';
  if (!t || !w.players[t.p]) return `<div class="sheetbox"><header><span><b>Gespräch beendet</b></span><button data-act="close" aria-label="Schließen">✕</button></header>${say}</div>`;
  const p = w.players[t.p], who = t.stage === 'verein' ? esc(w.clubs[t.seller].name) : esc(p.n);
  let body = '';
  if (t.stage === 'verein') {
    const c = t.counter || t.terms, q = API.quote(w, p.id), base = q.price || 0;
    if (t.type === 'leihe') {
      const l = (c && c.loan) || { fee: q.loan ? q.loan.minValue : 0, share: q.loan ? q.loan.minShare : 0.5, option: 0 };
      body = `<div class="form">${field('fee', 'Leihgebühr in Tsd.', l.fee)}${field('share', 'Gehaltsanteil in %', l.share * 100, 'max="100"')}${field('option', 'Kaufoption in Tsd. (0 = keine)', l.option || 0)}<label class="check"><input id="duty" type="checkbox"> Kaufpflicht</label></div><button class="main" data-act="bidloan">Anbieten</button>`;
    } else {
      const x = c || { now: base, rates: [], bonus: [], sellOn: 0 };
      const budget = API.overview(w).transferBudget;
      body = `${base ? `<p class="small">Preisvorstellung ${money(base)} · euer Ablösebudget ${money(budget)}</p>` : ''}${base > budget ? '<p class="type warn">Das liegt über eurem Budget. Ohne Raten wird die Unterschrift an der Kasse scheitern.</p>' : ''}<div class="form">${field('now', 'Sofort in Tsd.', x.now)}${field('rn', 'Anzahl Jahresraten (0–4)', x.rates.length, 'max="4"')}${field('rs', 'Je Rate in Tsd.', x.rates[0] || 0)}${field('ba', 'Bonus ab Einsätzen', x.bonus[0] ? x.bonus[0].apps : 20)}${field('bs', 'Bonus in Tsd. (0 = keiner)', x.bonus[0] ? x.bonus[0].sum : 0)}${field('so', 'Weiterverkauf in %', (x.sellOn || 0) * 100, 'max="40"')}</div><button class="main" data-act="bidclub">Anbieten</button>`;
    }
    if (t.counter) body += `<p class="small">Gegenvorschlag: ${esc(terms(t.counter))}</p><button data-act="takecounter">Gegenvorschlag annehmen</button>`;
  } else if (t.stage === 'spieler') {
    const d = API.playerWants(w, t.id, role), ok = d.ok;
    const c = t.counter && t.counter.wage !== undefined ? t.counter : { wage: ok ? d.wage : p.wage, signing: ok ? d.signing : 0, agent: ok ? d.agent : 0, years: Math.min(3, ok ? d.maxYears : 3) };
    body = `${t.rival ? `<p class="type warn">${esc(w.clubs[t.rival.club].name)} bietet mit: ${money(t.rival.wage)} Gehalt, ${money(t.rival.signing)} Handgeld.</p>` : ''}
    <nav class="chips">${Object.keys(R.roles).map((r) => `<button class="${r === role ? 'on' : ''}" data-act="role" data-id="${r}">${ROLE[r]}</button>`).join('')}</nav>
    <p class="small">Platz unter dem Gehaltsdeckel: ${money(Math.max(0, API.overview(w).wageCap - API.overview(w).wages))} im Jahr${API.overview(w).size < API.overview(w).wish ? ' (bis ' + money(API.overview(w).cheap) + ' geht bei dünnem Kader immer)' : ''}.</p>
    ${ok && d.parts.stay > 1 ? `<p class="small">Er zögert, darum sind ${Math.round((d.parts.stay - 1) * 100)} % Aufschlag in der Forderung. Eine größere Rolle senkt ihn.</p>` : ''}
    ${ok ? `<p class="small">Forderung: ${money(d.wage)} im Jahr, ${money(d.signing)} Handgeld, ${money(d.agent)} Berater, höchstens ${d.maxYears} Jahre.</p>` : ''}
    <div class="form">${field('wage', 'Gehalt im Jahr in Tsd.', c.wage)}${field('signing', 'Handgeld in Tsd.', c.signing)}${field('agent', 'Berater in Tsd.', c.agent)}${field('years', 'Vertragsjahre', c.years || 3, 'max="5"')}</div><button class="main" data-act="bidplayer">Vertrag anbieten</button>`;
  } else if (t.stage === 'abschluss') {
    const c = t.contract;
    body = `<dl><dt>Ablöse</dt><dd>${esc(t.terms ? terms(t.terms) : 'keine')}</dd><dt>Gehalt</dt><dd>${money(c.wage)}</dd><dt>Handgeld / Berater</dt><dd>${money(c.signing)} / ${money(c.agent)}</dd><dt>Laufzeit</dt><dd>${c.years} Jahre</dd><dt>Rolle</dt><dd>${ROLE[c.role]}</dd></dl><button class="main" data-act="sign">Unterschreiben</button>${last && last.code === 'befund' ? '<button data-act="signanyway">Trotz Befund unterschreiben</button>' : ''}`;
  } else body = `<p>${t.stage === 'fertig' ? (t.type === 'verlaengerung' ? 'Der Vertrag ist verlängert.' : 'Der Wechsel ist perfekt.') : 'Die Gespräche sind gescheitert.'}</p>`;
  const dots = t.stage === 'verein' || t.stage === 'spieler' ? `<p class="small">Geduld: ${'●'.repeat(Math.max(0, t.patience[t.stage]))}${'○'.repeat(Math.max(0, 3 - t.patience[t.stage]))}</p>` : '';
  const steps = ['verein', 'spieler', 'abschluss'].map((s, i) => `<span class="${t.stage === s ? 'on' : ''}">${i + 1}. ${['Verein', 'Spieler', 'Abschluss'][i]}</span>`).join('');
  return `<div class="sheetbox"><header><span><b>${esc(p.n)}</b><small>${TYPE[t.type]} · Gespräch mit ${who}</small></span><button data-act="close" aria-label="Schließen">✕</button></header><p class="steps">${steps}</p>${say}${dots}${body}${t.stage !== 'fertig' && t.stage !== 'abbruch' ? '<button data-act="cancel-talk">Gespräch abbrechen</button>' : ''}</div>`;
}
// Zahl aus einem Feld; Punkte sind Tausendertrenner. null = leer oder keine Zahl
export const value = (id) => { const e = document.getElementById(id), t = e ? e.value.replace(/[\s.]/g, '').replace(',', '.') : ''; const v = Number(t); return t !== '' && Number.isFinite(v) && v >= 0 ? Math.round(v) : null; };
export const number = (id) => value(id) || 0;
