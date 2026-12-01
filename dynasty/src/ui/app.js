// Oberfläche: zuerst fürs Handy. Alle Ansichten werden als Text gebaut; Klicks laufen über data-act.
import * as G from '../app/game.js';
import { ticker } from '../app/ticker.js';
import * as store from './store.js';
import { LEAGUES, IDENTITY, ATTR } from '../config.js';
import { ENTRY } from '../comp/continental.js';
import { STYLES, PRESSING } from '../tactics.js';
import { inbox } from '../app/inbox.js';
import { progress, reached } from '../app/board.js';
import { SLOTS, misfit } from '../matchteam.js';
import { marketValue } from '../value.js';
import { archetypeOf } from '../character/archetypes.js';
import { clubProfile } from '../character/clubs.js';
import { comparisonText, legendText } from '../character/legends.js';

const $ = (s) => document.querySelector(s);
import { esc, money } from './format.js';
import { marketView, playerActions, foreignSheet, talkSheet, search, number, value, resetSearch } from './market.js';
import * as API from '../transfer/api.js';
const ATTR_NAME = { pass: 'Pass', dribbling: 'Dribbling', schuss: 'Schuss', flanke: 'Flanke', tempo: 'Tempo', kraft: 'Kraft', ausdauer: 'Ausdauer', uebersicht: 'Übersicht', stellung: 'Stellung', zweikampf: 'Zweikampf', nerven: 'Nerven', reflexe: 'Reflexe', strafraum: 'Strafraum', fussspiel: 'Fußspiel' };
const COMP = { cup: 'Pokal', cont: 'Europapokal', super: 'Superpokal', rel: 'Relegation' };
const compName = (id) => COMP[id] || (LEAGUES.find((l) => l.id === id) || { name: id }).name;
const date = (day) => (day < 0 ? 'Saisonstart' : 'Woche ' + Math.floor(day / 7) + (day % 7 ? ', Mi' : ', Sa'));

let answer = null, role = 'rotation', hasSave = false, lastSheet = '', lastScroll = 0;
let game = null, setup = null, view = 'home', tab = 'a1', sheet = null, live = null, timer = 0, note = '', fresh = false, lastTap = 0, openTactic = false;
let drafts = {}, draftKey = '';                                           // angefangene Eingaben überleben das Neuzeichnen
const W = () => game.world, club = (id) => W().clubs[id], cname = (id) => esc(club(id).name);
const dot = (id) => { const c = (game ? W() : setup).clubs[id]; return `<i class="dot" style="--a:${esc(c.color[0])};--b:${esc(c.color[1])}"></i>`; };

function toast(text) { note = text; const t = $('#toast'); t.textContent = text; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 3200); }
function busy(text, work) { $('#busy').hidden = false; $('#busyText').textContent = text; setTimeout(() => { try { work(); } catch (e) { console.error(e); toast('Fehler: ' + e.message); } $('#busy').hidden = true; render(); }, 40); }
let saving = Promise.resolve();
const save = () => { const text = G.pack(game); saving = saving.then(() => store.write(text)).then((ok) => { if (!ok) toast('Speichern nicht möglich.'); }); return saving; };

// ---------- Ansichten ----------
function startView(has) {
  return `<section class="intro"><h1>ELEVEN<br><span>DYNASTY</span></h1><p>Führe einen Verein über Jahrzehnte.</p>
  ${has ? '<button class="main" data-act="resume">Karriere fortsetzen</button>' : ''}
  <button class="${has ? '' : 'main'}" data-act="new">Neue Karriere</button>
  <label class="file">Spielstand laden<input type="file" id="import" accept=".json,application/json"></label>
  <p class="small">Alle Namen, Vereine und Länder sind frei erfunden.</p></section>`;
}
function chooseView() {
  const lists = ['a1', 'a2'].map((l) => `<h2>${esc(setup.leagues[l].name)}</h2>` + setup.clubs.filter((c) => c.league === l).sort((a, b) => b.rep - a.rep).map((c) => {
    const p = clubProfile(setup, c.id), stars = Math.max(1, Math.min(5, Math.round((c.rep - 30) / 13)));
    return `<details class="card"><summary>${dot(c.id)}<span><b>${esc(c.name)}</b><small>${esc(p ? p.art : IDENTITY[c.identity].name)} · ${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}</small></span><em>${money(c.revenue)}</em></summary>
    <div class="in">${p ? `<p>„${esc(p.spitzname)}“ · seit ${p.gegruendet}</p><p>${esc(p.text)}</p>` : ''}<p class="small">Umsatz ${money(c.revenue)} · Startkasse ${money(G.startCash(c))}</p><button class="main" data-act="take" data-id="${c.id}">Diesen Verein übernehmen</button></div></details>`;
  }).join('')).join('');
  return `<header class="bar"><b>Wähle deinen Verein</b><button data-act="back">Zurück</button></header><div class="page">${lists}</div>`;
}
const resultLine = (m) => `<button class="row" data-act="report" data-day="${m.day}" data-home="${m.home}"><small>${esc(compName(m.comp))} · ${date(m.day)}</small><span class="${m.home === game.club ? 'me' : ''}">${cname(m.home)}</span><b>${m.hg}:${m.ag}${m.pens ? ' i.E.' : m.et ? ' n.V.' : ''}</b><span class="${m.away === game.club ? 'me' : ''}">${cname(m.away)}</span></button>`;
function tableHtml(id, short) {
  const rows = G.standings(game, id), mine = rows.findIndex((r) => r.club === game.club);
  const list = rows.map((r, i) => ({ r, i })).filter(({ i }) => !short || Math.abs(i - Math.max(2, Math.min(rows.length - 3, mine))) <= 2);
  const legend = ENTRY[id] ? `<p class="small">Grüner Strich: Platz 1–${ENTRY[id]} qualifiziert für den Europapokal.</p>` : '';
  return legend + `<div class="scroll"><table><tr><th>#</th><th>Verein</th><th>Sp.</th>${short ? '' : '<th>S</th><th>U</th><th>N</th><th>Tore</th>'}<th>Diff.</th><th>Pkt.</th></tr>${list.map(({ r, i }) => `<tr class="${r.club === game.club ? 'me' : ''} ${i < (ENTRY[id] || 0) ? 'q' : ''}"><td>${i + 1}</td><td>${dot(r.club)}${cname(r.club)}</td><td>${r.played}</td>${short ? '' : `<td>${r.won}</td><td>${r.drawn}</td><td>${r.lost}</td><td>${r.gf}:${r.ga}</td>`}<td>${r.gf - r.ga}</td><td><b>${r.points}</b></td></tr>`).join('')}</table></div>`;
}
// Posteingang: die vier wichtigsten Nachrichten offen, der Rest eingeklappt
const mail = (m) => `<button class="mail ${m.level}" data-act="${m.act}" ${Object.entries(m.data).map(([k, v]) => 'data-' + k + '="' + esc(v) + '"').join(' ')}><i>${m.icon}</i><span><b>${esc(m.title)}</b><small>${esc(m.text)}</small></span></button>`;
function inboxHtml() {
  const list = inbox(game); if (!list.length) return '';
  return `<h3>Posteingang (${list.length})</h3>${list.slice(0, 4).map(mail).join('')}${list.length > 4 ? `<details class="card more"><summary><span><b>${list.length - 4} weitere</b></span></summary><div class="in">${list.slice(4).map(mail).join('')}</div></details>` : ''}`;
}
function contractsSheet() {
  const list = G.expiring(game), looks = API.outlook(W(), list.map((p) => p.id)), willing = looks.filter((o) => o.ok);
  const said = answer ? `<p class="type ${answer.ok ? '' : 'warn'}">${esc(answer.text)}</p>` : '';
  const all = willing.length > 1 ? `<button class="main" data-act="renewall">Alle ${willing.length} verlängern, die bleiben wollen</button>` : '';
  const rows = list.map((p, i) => { const o = looks[i]; return playerRow(p) + (o.ok ? `<button class="renew" data-act="renew" data-id="${p.id}">Verlängern: ${money(o.wage)} im Jahr (bisher ${money(p.wage)}), ${o.years} ${o.years === 1 ? 'Jahr' : 'Jahre'}, einmalig ${money(o.signing + o.agent)}</button>` : `<p class="small bad">${esc(o.text)}</p>`); }).join('');
  return `<div class="sheetbox"><header><span><b>Auslaufende Verträge (${list.length})</b><small>Ohne Verlängerung gehen sie am Saisonende</small></span><button data-act="close" aria-label="Schließen">✕</button></header>${said}${all}${rows || '<p>Alles geregelt.</p>'}</div>`;
}
const choice = (act, list, now) => `<div class="seg">${list.map((x, i) => `<button class="${i === now ? 'on' : ''}" aria-pressed="${i === now}" data-act="${act}" data-id="${i}">${x[0]}</button>`).join('')}</div><p class="small">${list[now][1]}</p>`;
const tacticBlock = (t, style, press) => `<b>Ausrichtung</b>${choice(style, STYLES, t.style)}<b>Pressing</b>${choice(press, PRESSING, t.press)}`;
// Vergleich und Taktik vor dem Spiel
function prepareHtml() {
  const v = G.preview(game), t = G.tactic(game); if (!v) return '';
  const diff = v.own - v.other, word = diff > 3 ? 'Ihr seid klar stärker.' : diff > 1 ? 'Leichte Vorteile für euch.' : diff < -3 ? 'Der Gegner ist klar stärker.' : diff < -1 ? 'Leichte Vorteile für den Gegner.' : 'Ein Duell auf Augenhöhe.';
  return `<div class="compare"><span>Eure Elf <b>${Math.round(v.own)}</b></span><span>Gegner <b>${Math.round(v.other)}</b></span></div><p class="small">${word} ${v.home ? 'Heimspiel.' : 'Auswärts.'} Kondition: ${v.legs > 0.4 ? 'frisch' : v.legs > -0.4 ? 'ordentlich' : 'müde'}.</p>
  <details class="tactics" id="tacticBox" ${openTactic ? 'open' : ''}><summary data-act="tbox">Taktik: ${STYLES[t.style][0]} · Pressing ${PRESSING[t.press][0].toLowerCase()}</summary><div>${tacticBlock(t, 'style', 'press')}</div></details>`;
}
function boardHtml() {
  const b = W().board; if (!b) return '';
  const facts = game.season ? { place: G.standings(game, G.leagueOf(game))[0].played ? G.standings(game, G.leagueOf(game)).findIndex((r) => r.club === game.club) + 1 : 0, ...reached(game.club, game.season.out) } : { place: 0, cupRound: -1, inEurope: G.qualified(game), europeAlive: false };
  return `<div class="card pad"><h3>Vorstand</h3>${trustBar(b)}<p class="small">Ergebnisse gegen die Erwartung und erreichte Ziele zählen. Unter 20 % am Saisonende folgt die Entlassung.</p>${b.goals.map((goal) => { const st = progress(W(), game.club, goal, facts); return `<div class="goal"><i class="${st.done === true ? 'yes' : st.done === false ? 'no' : ''}">${st.done === true ? '✓' : st.done === false ? '✗' : '○'}</i><span><b>${esc(goal.text)}</b><small>${goal.weight > 1 ? 'Hauptziel · ' : ''}${esc(st.now)}</small></span></div>`; }).join('')}${b.titles ? `<p>Titel in deiner Laufbahn: <b>${b.titles}</b></p>` : ''}</div>`;
}
const trustBar = (b) => `<div class="trust"><span>Vertrauen</span><i><u style="width:${b.trust}%" class="${b.trust < 32 ? 'low' : ''}"></u></i><b>${Math.round(b.trust)} %</b></div>`;
function verdictHtml() {
  const b = W().board, v = b && b.verdict; if (!v) return '';
  const offers = v.fired ? `<p class="type warn"><b>Entlassen.</b> Diese Vereine melden sich:</p>${b.offers.map((id) => `<button class="main" data-act="join" data-id="${id}">${cname(id)} · ${esc(compName(club(id).league))}</button>`).join('')}` : '';
  return `${v.lines.map((l) => `<div class="goal"><i class="${l.met ? 'yes' : 'no'}">${l.met ? '✓' : '✗'}</i><span><b>${esc(l.text)}</b></span></div>`).join('')}${trustBar(b)}${offers}`;
}
// Spielt der Verein (nächste Saison) im Europapokal?
function europeNote(next) {
  const me = club(game.club), places = ENTRY[me.league] || 0;
  if (G.qualified(game)) return `<p class="type europe"><b>★ Europapokal!</b> ${next ? 'Ihr seid für die nächste Saison qualifiziert.' : 'Ihr spielt diese Saison mit, die ersten Spiele kommen nach dem 2. Spieltag.'}</p>`;
  return next ? `<p class="small">Kein Europapokal: ${places ? 'In eurer Liga braucht es Platz 1 bis ' + places + '.' : 'Aus der Zweiten Liga kann man sich nicht qualifizieren.'}</p>` : '';
}
function homeView() {
  const next = G.nextFixture(game), mine = G.myMatches(game).slice(-3).reverse(), me = club(game.club);
  if (G.over(game)) {
    const r = game.report, my = G.leagueOf(game), place = r.tables[my].findIndex((x) => x.club === me.id) + 1;
    const moved = r.up.includes(me.id) ? 'Aufstieg!' : r.down.includes(me.id) ? 'Abstieg.' : '';
    const final = r.tables[my].map((x, i) => `<tr class="${x.club === me.id ? 'me' : ''}"><td>${i + 1}</td><td>${dot(x.club)}${cname(x.club)}</td><td>${x.points}</td></tr>`).join('');
    const left = G.gone(game), leftHtml = left.length ? `<details class="card"><summary><span><b>Abgänge (${left.length})</b></span></summary><div class="in">${left.map((x) => `<p>${esc(x.name)}${x.retired ? ' · Karriereende' : ''}</p>`).join('')}</div></details>` : '';
    return `<div class="card pad next"><h2>Saison ${r.year} beendet</h2><p>Ihr seid <b>Platz ${place}</b> in der ${esc(compName(my))}. ${moved}</p><dl><dt>Meister</dt><dd>${cname(r.champions[my])}</dd><dt>Pokal</dt><dd>${cname(r.comp.cup.winner)}</dd><dt>Europapokal</dt><dd>${cname(r.comp.continental.winner)}</dd><dt>Torschützenkönig</dt><dd>${r.scorers[0] ? esc(r.scorers[0].name) + ' (' + r.scorers[0].goals + ')' : '–'}</dd><dt>Kasse</dt><dd>${money(me.cash)}</dd></dl>${verdictHtml()}${europeNote(true)}${G.fired(game) ? '' : '<button class="main" data-act="season">Nächste Saison ▶</button>'}</div>${leftHtml}<div class="scroll"><table><tr><th>#</th><th>Verein</th><th>Pkt.</th></tr>${final}</table></div>`;
  }
  if (game.phase === 'markt') {
    const win = game.window, offers = API.offers(W()).length;
    return `<div class="card pad next"><b>${win.type === 'summer' ? 'Sommerfenster' : 'Winterfenster'} · Tag ${win.day} von ${win.days}</b>${offers ? `<p class="type">${offers} ${offers === 1 ? 'Angebot' : 'Angebote'} für eure Spieler.</p>` : ''}<button class="main" data-act="view" data-view="market">Zum Transfermarkt</button><div class="two"><button data-act="go">Nächster Markttag ▶</button><button data-act="skipwindow">Fenster zu Ende laufen lassen</button></div></div>${inboxHtml()}${win.type === 'winter' ? tableHtml(me.league, true) : ''}`;
  }
  const nextText = next ? `<small>${esc(compName(next.comp))} · ${esc(next.label)} · ${date(next.day)}</small><div class="vs"><span>${dot(next.home)}${cname(next.home)}</span><b>–</b><span>${dot(next.away)}${cname(next.away)}</span></div>` : '<small>Der nächste Gegner wird noch gelost.</small>';
  return `<div class="card pad next">${nextText}${prepareHtml()}<button class="main" data-act="play">Weiter ▶</button><div class="two"><button data-act="to" data-day="own">Bis zum nächsten eigenen Spiel</button><button data-act="view" data-view="squad">Aufstellung</button></div></div>
  ${inboxHtml()}
  ${mine.length ? `<h3>Zuletzt</h3>${mine.map(resultLine).join('')}` : ''}<h3>${esc(compName(me.league))}</h3>${tableHtml(me.league, true)}`;
}
function playerRow(p, extra = '', slot = null) {
  const c = G.condition(game, p), t = archetypeOf(p), cut = slot === null ? 0 : misfit(p, SLOTS[slot]), ending = p.until - W().year <= 1;
  return `<button class="player" data-act="${extra || 'player'}" data-id="${p.id}"><i class="pos">${p.pos}</i><span><b>${esc(p.n)}</b><small>${p.age} J. · <span class="${ending ? 'bad' : ''}">bis ${p.until}</span>${t ? ' · ' + esc(t.name) : ''}${!c.ok ? ' · <u>' + (c.banned ? 'gesperrt' : 'verletzt') + '</u>' : ''}</small></span><span class="fit" title="Frische"><i style="width:${c.fit}%" class="${c.fit < 70 ? 'low' : ''}"></i></span><em class="${cut ? 'bad' : p.ab >= 80 ? 'top' : ''}">${Math.round(p.ab - cut)}</em></button>`;
}
function squadView() {
  const { eleven } = G.eleven(game), ids = new Set(eleven.filter(Boolean).map((p) => p.id));
  const rest = G.squad(game).filter((p) => !ids.has(p.id)).sort((a, b) => ['TW', 'IV', 'AV', 'ZM', 'FL', 'ST'].indexOf(a.pos) - ['TW', 'IV', 'AV', 'ZM', 'FL', 'ST'].indexOf(b.pos) || b.ab - a.ab);
  const field = [[9, 10], [5, 6, 7, 8], [1, 2, 3, 4], [0]].map((line) => `<div class="line">${line.map((i) => { const p = eleven[i]; const cut = p ? misfit(p, SLOTS[i]) : 0; return `<button class="slot ${sheet && sheet.type === 'pick' && sheet.id === i ? 'on' : ''}" data-act="slot" data-id="${i}"><b class="${cut ? 'bad' : ''}">${p ? Math.round(p.ab - cut) : '–'}</b><span>${p ? esc(p.n.split(' ').pop()) : 'leer'}</span><small>${SLOTS[i]}${p && p.pos !== SLOTS[i] ? ' ⚠' : ''}</small></button>`; }).join('')}</div>`).join('');
  const away = G.loanedOut(game);
  return `<div class="pitch">${field}</div><p class="small center">Platz antippen, dann einen Spieler wählen. Rote Zahl: falsche Position.</p>
  <div class="two"><button data-act="auto">${W().my.lineup ? 'Trainerstab aufstellen lassen' : 'Trainerstab stellt auf ✓'}</button></div>
  <h3>Bank und Reserve</h3>${rest.map((p) => playerRow(p)).join('')}${away.length ? `<h3>Verliehen</h3>${away.map((p) => playerRow(p)).join('')}` : ''}`;
}
function pickSheet(slot) {
  const list = G.squad(game).filter((p) => G.condition(game, p).ok).sort((a, b) => b.ab - misfit(b, SLOTS[slot]) - (a.ab - misfit(a, SLOTS[slot])));
  return `<div class="sheetbox"><header><span><b>Wer spielt auf ${SLOTS[slot]}?</b><small>Zahl = Stärke auf dieser Position</small></span><button data-act="close" aria-label="Schließen">✕</button></header>${list.map((p) => playerRow(p, 'put', slot)).join('')}</div>`;
}
function compView() {
  if (!game.season) return '<p class="card pad">Der Spielplan steht nach dem Sommerfenster.</p>';
  const o = game.season.out, tabs = [['a1', '1. Liga'], ['a2', '2. Liga'], ['cont', 'Europapokal'], ['cup', 'Pokal'], ['plan', 'Mein Plan'], ...LEAGUES.filter((l) => l.country !== 'Aldovia').map((l) => [l.id, l.country])];
  let body;
  if (tab === 'cup') body = o.cup.rounds.length ? [...o.cup.rounds].reverse().map((r) => `<h3>${esc(r.name)}</h3>${r.ties.map(resultLine).join('')}`).join('') : '<p class="card pad">Die erste Runde wird noch gelost.</p>';
  else if (tab === 'cont') { const ko = o.matches.filter((m) => m.comp === 'cont' && !m.label.startsWith('Ligaphase')).reverse(); body = (ko.length ? '<h3>K.-o.-Runde</h3>' + ko.map(resultLine).join('') : '') + '<h3>Ligaphase</h3>' + tableHtml('cont'); }
  else if (tab === 'plan') { const played = G.myMatches(game), from = G.today(game), ahead = o.fixtures.filter((f) => f.day > from && (f.home === game.club || f.away === game.club)).sort((a, b) => a.day - b.day).slice(0, 12); body = '<h3>Kommende Spiele</h3>' + ahead.map((f) => `<div class="row"><small>${esc(compName(f.comp))} · ${date(f.day)}</small><span>${cname(f.home)}</span><b>–</b><span>${cname(f.away)}</span></div>`).join('') + (played.length ? '<h3>Gespielt</h3>' + [...played].reverse().map(resultLine).join('') : ''); }
  else body = tableHtml(tab);
  return `<nav class="chips">${tabs.map(([id, n]) => `<button class="${tab === id ? 'on' : ''}" data-act="tab" data-id="${id}">${esc(n)}</button>`).join('')}</nav>${body}`;
}
function clubView() {
  const c = club(game.club), p = clubProfile(W(), c.id), b = c.books;
  const scorers = G.squad(game).filter((q) => q.goals).sort((x, y) => y.goals - x.goals).slice(0, 5);
  return `<div class="card pad"><h2>${dot(c.id)}${cname(c.id)}</h2>${p ? `<p><b>„${esc(p.spitzname)}“</b> · ${esc(p.art)} · seit ${p.gegruendet}</p><p>${esc(p.text)}</p>` : ''}<button data-act="rename" data-kind="club" data-id="${c.id}">Verein umbenennen</button></div>
  ${boardHtml()}
  <div class="card pad"><h3>Finanzen</h3><dl><dt>Kasse</dt><dd>${money(c.cash)}</dd><dt>Umsatz</dt><dd>${money(c.revenue)}</dd>${b ? `<dt>Gehälter (letzte Saison)</dt><dd>${money(b.wages)}</dd><dt>Preisgeld</dt><dd>${money(c.prize || 0)}</dd>` : ''}<dt>Jugendarbeit</dt><dd>${'★'.repeat(c.youth)}${'☆'.repeat(5 - c.youth)}</dd></dl></div>
  ${scorers.length ? `<div class="card pad"><h3>Unsere Torjäger</h3><dl>${scorers.map((q) => `<dt>${esc(q.n)}</dt><dd>${q.goals}</dd>`).join('')}</dl></div>` : ''}
  <details class="card"><summary><span><b>Ruhmeshalle</b><small>Größen der Fußballgeschichte</small></span></summary><div class="in">${(W().hall || []).slice(0, 24).map((e) => `<p>${esc(legendText(W(), e))}</p>`).join('') || '<p>Noch leer.</p>'}</div></details>
  <div class="card pad"><h3>Spielstand</h3><div class="two"><button data-act="export">Als Datei sichern</button><button data-act="quit">Zum Startbildschirm</button></div></div>`;
}
function playerSheet(id) {
  const p = W().players[id]; if (!p) return '';
  const said = answer ? `<p class="type ${answer.ok ? '' : 'warn'}">${esc(answer.text)}</p>` : '';
  if (p.club !== game.club) { const kind = archetypeOf(p); return `<div class="sheetbox"><header><span><b>${esc(p.n)}</b><small>${p.pos} · ${p.age} Jahre · ${esc(p.nat)}${p.club !== null ? ' · ' + cname(p.club) : ' · vereinslos'}</small></span><button data-act="close" aria-label="Schließen">✕</button></header>${said}${kind ? `<p class="type"><b>${esc(kind.name)}</b> ${esc(kind.text)}</p>` : ''}${foreignSheet(game, p, playerActions(game, p))}</div>`; }
  const t = archetypeOf(p), c = G.condition(game, p), v = marketValue(W(), p), like = comparisonText(W(), p);
  return `<div class="sheetbox"><header><span><b>${esc(p.n)}</b><small>${p.pos} · ${p.age} Jahre · ${esc(p.nat)}${p.club !== null ? ' · ' + cname(p.club) : ''}</small></span><em>${Math.round(p.ab)}</em><button data-act="close" aria-label="Schließen">✕</button></header>
  ${said}${t ? `<p class="type"><b>${esc(t.name)}</b> ${esc(t.text)}</p>` : ''}${like ? `<p class="small">${esc(like)}</p>` : ''}
  <div class="attrs">${(p.pos === 'TW' ? [11, 12, 13, 8, 10, 5, 4, 0] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).map((i) => `<div><span>${ATTR_NAME[ATTR[i]]}</span><i><u style="width:${p.a[i]}%" class="${p.a[i] >= 75 ? 'good' : p.a[i] < 45 ? 'weak' : ''}"></u></i><b>${p.a[i]}</b></div>`).join('')}</div>
  <dl><dt>Marktwert</dt><dd>${money(v.value)}</dd><dt>Gehalt im Jahr</dt><dd>${money(p.wage)}</dd><dt>Vertrag bis</dt><dd>${p.until}</dd><dt>Frische</dt><dd>${c.fit} %</dd><dt>Spiele / Tore / Vorlagen</dt><dd>${p.games || 0} / ${p.goals || 0} / ${p.assists || 0}</dd></dl>
  ${playerActions(game, p)}<button data-act="rename" data-kind="player" data-id="${p.id}">Umbenennen</button></div>`;
}
function reportSheet(day, home) {
  const m = game.season.out.matches.find((x) => x.day === day && x.home === home); if (!m) return '';
  return `<div class="sheetbox"><header><span><b>${cname(m.home)} ${m.hg}:${m.ag} ${cname(m.away)}</b><small>${esc(compName(m.comp))} · ${esc(m.label)}${m.pens ? ' · ' + m.pens[0] + ':' + m.pens[1] + ' im Elfmeterschießen' : ''}</small></span><button data-act="close" aria-label="Schließen">✕</button></header>${feed(ticker(W(), m, club(m.home).rival === m.away))}</div>`;
}
const feed = (lines) => `<ol class="feed">${[...lines].reverse().map((l) => `<li class="${l.kind}"><i>${l.minute}′</i><span>${esc(l.text)}</span></li>`).join('')}</ol>`;
function liveView() {
  const m = live.match, shown = live.lines.slice(0, live.n), last = shown[shown.length - 1] || live.lines[0], done = live.n >= live.lines.length;
  return `<div class="live"><header><div>${dot(m.home)}<span>${cname(m.home)}</span></div><b>${last.score[0]}:${last.score[1]}</b><div>${dot(m.away)}<span>${cname(m.away)}</span></div></header><p class="clock">${done ? (live.half ? 'Halbzeit' : 'Abpfiff') : last.minute + '. Minute'} · ${esc(compName(m.comp))}</p>
  <div class="feedbox">${done && live.half ? halftimeHtml() : ''}${feed(shown)}</div><footer>${done ? (live.half ? '<button class="main" data-act="second">2. Halbzeit anpfeifen ▶</button>' : '<button class="main" data-act="leave">Weiter</button>') : `<button data-act="speed">Tempo ${live.fast ? '▶▶' : '▶'}</button><button class="main" data-act="skip">${live.half ? 'Zur Halbzeit' : 'Zum Ergebnis'}</button>`}</footer></div>`;
}
function halftimeHtml() {
  const h = live.half, plan = live.plan, P = (id) => W().players[id], gone = new Set(plan.swaps.map((x) => x[0])), used = new Set(plan.swaps.map((x) => x[1]));
  const option = (id) => { const p = P(id); return `<option value="${id}">${p.pos} ${esc(p.n)} (${Math.round(p.ab)})</option>`; };
  const outs = h.eleven.filter((id) => P(id) && !gone.has(id)), ins = h.bench.filter((id) => P(id) && !used.has(id));
  const swaps = plan.swaps.map(([a, b], i) => `<button class="row slim" data-act="unsub" data-id="${i}"><span>${esc(P(b).n)} für ${esc(P(a).n)}</span><b>✕</b></button>`).join('');
  return `<div class="card pad halftime"><h2>Halbzeit</h2>${tacticBlock(plan, 'hstyle', 'hpress')}<b>Wechsel (${plan.swaps.length} von 3)</b>${swaps}
  ${plan.swaps.length < 3 && ins.length ? `<div class="form"><label>Raus<select id="subOut"><option value="">– wählen –</option>${outs.map(option).join('')}</select></label><label>Rein<select id="subIn"><option value="">– wählen –</option>${ins.map(option).join('')}</select></label></div><button data-act="sub">Wechsel vormerken</button>` : ''}</div>`;
}

// Rollpositionen und Eingaben über das Neuzeichnen retten
function render() {
  const root = $('#app'), chips = [...root.querySelectorAll('.chips')].map((e) => e.scrollLeft), feedOld = root.querySelector('.feedbox'), feedAt = feedOld ? [feedOld.scrollTop, feedOld.scrollHeight] : null;
  draw(root);
  root.querySelectorAll('.chips').forEach((e, i) => { if (chips[i]) e.scrollLeft = chips[i]; });
  const feedNew = root.querySelector('.feedbox'); if (feedNew && feedAt && feedAt[0] > 4) feedNew.scrollTop = feedAt[0] + feedNew.scrollHeight - feedAt[1];
  const talk = sheet && sheet.type === 'talk' && game ? API.talks(W()).find((t) => t.id === sheet.id) : null, key = sheet ? sheet.type + sheet.id + (talk ? talk.stage : '') : view;
  if (key !== draftKey) { drafts = {}; draftKey = key; }
  for (const id in drafts) { const e = document.getElementById(id); if (e) { if (e.type === 'checkbox') e.checked = drafts[id]; else e.value = drafts[id]; } }
  const box = root.querySelector('.sheetbox'); if (box && fresh) box.scrollTop = 0; fresh = false;
  if (sheet && !(history.state && history.state.sheet)) history.pushState({ sheet: true }, '');
}
function draw(root) {
  if (!game) { root.innerHTML = setup ? chooseView() : startView(hasSave); return; }
  if (live) { root.innerHTML = liveView(); return; }
  const views = { home: homeView, squad: squadView, market: () => marketView(game), comp: compView, club: clubView }, c = club(game.club);
  const rows = G.standings(game, G.leagueOf(game)), place = rows.findIndex((r) => r.club === c.id) + 1;
  const old = root.querySelector('.sheetbox'); lastScroll = old ? old.scrollTop : 0;
  const scroll = root.querySelector('.page') ? root.querySelector('.page').scrollTop : 0, same = root.dataset.view === view;
  root.innerHTML = `<header class="bar">${dot(c.id)}<span><b>${cname(c.id)}</b><small>Saison ${G.over(game) ? game.report.year : W().year} · ${G.over(game) ? 'Saisonende' : date(G.today(game))} · Platz ${rows[0].played ? place : '–'}</small></span><em class="${c.cash < 0 ? 'bad' : ''}">${money(c.cash)}</em></header><div class="page">${views[view]()}</div>
  <nav class="tabs">${[['home', '⌂', 'Zentrale'], ['squad', '▦', 'Kader'], ['market', '⇄', 'Markt'], ['comp', '≡', 'Spiele'], ['club', '★', 'Verein']].map(([id, icon, n]) => `<button class="${view === id ? 'on' : ''}" data-act="view" data-view="${id}"><i>${icon}</i>${n}</button>`).join('')}</nav>
  ${sheet ? `<div class="sheet" data-act="close">${sheet.type === 'player' ? playerSheet(sheet.id) : sheet.type === 'talk' ? talkSheet(game, sheet.id, answer, role) : sheet.type === 'pick' ? pickSheet(sheet.id) : sheet.type === 'contracts' ? contractsSheet() : reportSheet(sheet.day, sheet.home)}</div>` : ''}`;
  root.dataset.view = view; if (same) root.querySelector('.page').scrollTop = scroll;
  const box = root.querySelector('.sheetbox'), key = sheet ? sheet.type + sheet.id : ''; if (box && key === lastSheet) box.scrollTop = lastScroll; lastSheet = key;
}

// ---------- Spieltag ----------
const lines = (m) => ticker(W(), m, club(m.home).rival === m.away);
function startLive(m) {
  live = { match: m, lines: lines(m), n: 1, fast: false, half: null, plan: null };
  render(); schedule();
}
// Erste Hälfte des eigenen Spiels; danach wird in der Halbzeit entschieden
function startHalf() {
  const h = game.half, part = { day: h.day, home: h.home, away: h.away, comp: h.comp, hg: h.hg, ag: h.ag, split: true, partial: true, events: { goals: h.goals, cards: [], injuries: [] } };
  live = { match: part, lines: lines(part), n: 1, fast: false, half: h, plan: { ...h.tactic, swaps: [] } };
  render(); schedule();
}
function secondHalf() {
  const r = G.half(game, live.plan); if (!r || !r.mine) { live = null; render(); return; }
  save();
  const first = live.lines, rest = lines(r.mine).filter((l) => l.minute > 45);
  live = { match: r.mine, lines: first.concat(rest), n: first.length + 1, fast: live.fast, half: null, plan: null };
  render(); schedule();
}
function schedule() {
  clearTimeout(timer); if (!live || live.n >= live.lines.length) return;
  const line = live.lines[live.n - 1], wait = (line.kind === 'goal' ? 2200 : 1300) / (live.fast ? 3.5 : 1);
  timer = setTimeout(() => { live.n++; render(); schedule(); }, wait);
}
function play() {
  const r = G.advance(game); if (!r) return;
  save();
  if (r.phase === 'halbzeit') startHalf(); else if (r.mine) startLive(r.mine); else { if (r.phase === 'saison' && r.matches.length) toast(date(r.day) + ': ' + r.matches.length + ' Spiele ohne dein Team'); render(); }
}
// Bis zum eigenen Spiel; an Transferfenstern und am Saisonende wird angehalten
function toOwn() {
  busy('Die Tage vergehen …', () => { let r; do { r = G.advance(game); } while (r && !r.mine && r.phase === 'saison'); save(); if (r && r.phase === 'halbzeit') startHalf(); else if (r && r.mine) startLive(r.mine); });
}
// Eine Entscheidung am Markt ausführen und die Antwort zeigen
function deal(name, ...args) { answer = G.market(game, name, ...args); fresh = true; save(); return answer; }
function reply(name, ...args) { const r = deal(name, ...args); if (!sheet) toast(r.text); render(); return r; }

// Neue Welt: zuerst eine fertige laden (sofort), sonst selbst berechnen (am Handy bis zu einer Minute)
async function newWorld() {
  const dice = crypto.getRandomValues(new Uint32Array(2));
  $('#busy').hidden = false; $('#busyText').textContent = 'Die Fußballwelt entsteht …';
  let world = null;
  try { const r = await fetch('welten/w' + (dice[0] % 8 + 1) + '.json'); if (r.ok) world = G.readyWorld(await r.text(), dice[1]); } catch (e) { /* selbst rechnen */ }
  if (world) { setup = world; $('#busy').hidden = true; resetSearch(); render(); }
  else busy('Die Fußballwelt wird berechnet, das kann etwas dauern …', () => { setup = G.newWorld(dice[1] % 1000000 + 1); resetSearch(); });
}
const overwrite = () => !hasSave || window.confirm('Der gespeicherte Spielstand wird überschrieben. Fortfahren?');
// ---------- Bedienung ----------
const ACT = {
  new: () => newWorld(),
  back: () => { setup = null; render(); },
  take: (d) => { if (overwrite()) busy('Saison wird vorbereitet …', () => { game = G.startCareer(setup, Number(d.id)); setup = null; hasSave = true; view = 'home'; tab = club(game.club).league; save(); toast('Willkommen! Du führst jetzt: ' + club(game.club).name); }); },
  resume: async () => { const text = await store.read(); busy('Spielstand wird geladen …', () => { const g = text && G.unpack(text); if (!g) { toast('Der Spielstand ist beschädigt.'); return; } game = g; view = 'home'; tab = club(g.club).league; if (g.phase === 'halbzeit') startHalf(); }); },
  view: (d) => { view = d.view; sheet = null; render(); $('.page').scrollTop = 0; },
  tab: (d) => { tab = d.id; render(); },
  play: () => play(), to: () => toOwn(), go: () => { sheet = null; play(); },
  skipwindow: () => { const open = API.offers(W()).length + API.talks(W()).filter((t) => !['fertig', 'abbruch'].includes(t.stage)).length; if (open && !window.confirm('Offene Angebote und Gespräche verfallen. Fenster trotzdem beenden?')) return; busy('Der Markt läuft …', () => { sheet = null; let r; do { r = G.advance(game); } while (r && r.phase === 'markt'); save(); }); },
  season: () => busy('Die neue Saison beginnt …', () => { G.nextSeason(game); view = 'home'; tab = club(game.club).league; save(); }),
  join: (d) => { if (window.confirm('Neue Aufgabe annehmen: ' + club(Number(d.id)).name + '?')) busy('Die neue Saison beginnt …', () => { G.nextSeason(game, Number(d.id)); view = 'home'; tab = club(game.club).league; save(); toast('Willkommen! Du führst jetzt: ' + club(game.club).name); }); },
  style: (d) => { G.setTactic(game, { style: Number(d.id) }); openTactic = true; save(); render(); }, press: (d) => { G.setTactic(game, { press: Number(d.id) }); openTactic = true; save(); render(); },
  tbox: () => { openTactic = !openTactic; render(); },
  hstyle: (d) => { live.plan.style = Number(d.id); render(); }, hpress: (d) => { live.plan.press = Number(d.id); render(); },
  sub: () => { const a = Number($('#subOut')?.value), b = Number($('#subIn')?.value); if (!a || !b) { toast('Wähle, wer rausgeht und wer reinkommt.'); return; } if (live.plan.swaps.length < 3) live.plan.swaps.push([a, b]); drafts = {}; render(); },
  unsub: (d) => { live.plan.swaps.splice(Number(d.id), 1); render(); },
  second: () => secondHalf(),
  contracts: () => { sheet = { type: 'contracts', id: 0 }; answer = null; render(); },
  renew: (d) => { const p = W().players[Number(d.id)], r = G.renew(game, p.id); answer = { ok: !!r.ok, text: p.n + ': ' + (r.ok ? 'Vertrag verlängert.' : r.text) }; save(); render(); },
  renewall: () => {
    const list = G.expiring(game), looks = API.outlook(W(), list.map((p) => p.id)), willing = list.filter((p, i) => looks[i].ok);
    const more = looks.reduce((a, o, i) => a + (o.ok ? o.wage - list[i].wage : 0), 0), once = looks.reduce((a, o) => a + (o.ok ? o.signing + o.agent : 0), 0);
    if (!window.confirm(willing.length + ' Verträge verlängern? Gehälter ' + (more >= 0 ? '+' : '−') + money(Math.abs(more)) + ' im Jahr, einmalig ' + money(once) + '.')) return;
    const failed = []; let done = 0;
    // Die Stärksten zuerst: Wird das Geld knapp, bleiben die wichtigen
    for (const p of willing) { const r = G.renew(game, p.id); if (r.ok) done++; else failed.push(p.n + ' (' + r.text + ')'); }
    answer = { ok: !failed.length, text: done + ' verlängert.' + (failed.length ? ' Nicht geklappt: ' + failed.join(' · ') : '') }; save(); render();
  },
  fwill: () => { search.willing = !search.willing; render(); }, floan: () => { search.loan = !search.loan; render(); },
  fpos: (d) => { search.pos = d.id; render(); }, fmax: (d) => { search.price = d.id; render(); }, ffree: () => { search.free = !search.free; render(); },
  accept: (d) => { const o = API.offers(W()).find((x) => x.id === Number(d.id)); if (o && window.confirm(W().players[o.p].n + (o.type === 'leihe' ? ' an ' : ' an ') + club(o.from).name + (o.type === 'leihe' ? ' verleihen?' : ' verkaufen?'))) reply('answerOffer', o.id, { action: 'annehmen' }); }, reject: (d) => reply('answerOffer', Number(d.id), { action: 'ablehnen' }),
  demand: (d) => { const o = API.offers(W()).find((x) => x.id === Number(d.id)); if (!o) return; const sum = value('ask' + d.id), now = o.terms.loan ? o.terms.loan.fee : o.terms.now; if (sum === null || sum <= now) { toast('Trag eine Summe über dem Angebot von ' + money(now) + ' ein.'); return; } const terms = o.terms.loan ? { loan: { ...o.terms.loan, fee: sum } } : { ...o.terms, now: sum }; reply('answerOffer', o.id, { action: 'fordern', terms }); },
  begin: (d) => { const r = deal('startTalk', { player: Number(d.id), type: d.type }); if (r.talk) { sheet = { type: 'talk', id: r.talk.id }; role = API.suggestRole(W(), r.talk.id); if (r.ok) answer = null; } render(); },
  talk: (d) => { sheet = { type: 'talk', id: Number(d.id) }; answer = null; role = API.suggestRole(W(), sheet.id); render(); },
  role: (d) => { role = d.id; render(); },
  bidclub: () => { if (value('now') === null) { toast('Trag eine Sofortzahlung ein.'); return; } const n = Math.min(4, number('rn')), bonus = number('bs'); reply('bidClub', sheet.id, { now: number('now'), rates: Array(n).fill(number('rs')), bonus: bonus ? [{ apps: Math.max(1, number('ba')), sum: bonus }] : [], sellOn: Math.min(40, number('so')) / 100 }); },
  bidloan: () => reply('bidClub', sheet.id, { loan: { fee: number('fee'), share: Math.min(100, number('share')) / 100, option: number('option'), duty: document.getElementById('duty').checked, apps: 0 } }),
  takecounter: () => { const t = API.talks(W()).find((x) => x.id === sheet.id); if (t && t.counter) reply('bidClub', sheet.id, t.counter); },
  bidplayer: () => { if (value('wage') === null) { toast('Trag ein Gehalt ein.'); return; } reply('bidPlayer', sheet.id, { wage: number('wage'), signing: number('signing'), agent: number('agent'), years: Math.min(5, number('years')), role }); },
  sign: () => reply('signDeal', sheet.id, {}), signanyway: () => reply('signDeal', sheet.id, { anyway: true }),
  'cancel-talk': () => { deal('cancelTalk', sheet.id); sheet = null; render(); },
  sell: (d) => { const r = deal('offerForSale', Number(d.id)); if (r.ok) { sheet = null; view = 'market'; toast('Angebote sind eingegangen.'); } render(); },
  lend: (d) => { const r = deal('offerForSale', Number(d.id), { loan: true }); if (r.ok) { sheet = null; view = 'market'; toast('Leihangebote sind eingegangen.'); } render(); },
  release: (d) => { const p = W().players[Number(d.id)], cost = Math.round(p.wage * Math.max(0, p.until - W().year) * 0.5); if (window.confirm('Vertrag von ' + p.n + ' auflösen? Abfindung: ' + money(cost))) reply('terminate', p.id); },
  option: (d) => reply('useOption', Number(d.id)),
  scout: (d) => { const r = deal('assignScout', Number(d.scout), { player: Number(d.id) }); if (r.ok) answer = { ok: true, text: 'Scout ' + d.scout + ' beobachtet den Spieler. Die Spannen werden mit jedem Markttag und jeder Saison schmaler.' }; render(); },
  skip: () => { live.n = live.lines.length; clearTimeout(timer); render(); },
  speed: () => { live.fast = !live.fast; render(); schedule(); },
  leave: () => { live = null; render(); },
  player: (d) => { sheet = { type: 'player', id: Number(d.id) }; answer = null; render(); },
  report: (d) => { sheet = { type: 'report', day: Number(d.day), home: Number(d.home) }; render(); },
  close: () => { if (history.state && history.state.sheet) history.back(); else { sheet = null; render(); } },
  slot: (d) => { sheet = { type: 'pick', id: Number(d.id) }; render(); },
  put: (d) => { const slot = sheet.id, p = W().players[Number(d.id)]; if (misfit(p, SLOTS[slot]) >= 30 && !window.confirm(p.n + ' ist auf dieser Position fast wertlos. Trotzdem aufstellen?')) return; G.swap(game, slot, p.id); save(); ACT.close(); },
  auto: () => { G.setLineup(game, null); save(); render(); },
  rename: (d) => {
    const id = Number(d.id), old = d.kind === 'player' ? W().players[id].n : club(id).name, name = window.prompt('Neuer Name', old); if (name === null || name === old) return;
    const r = G.rename(game, d.kind, id, name); if (r === false || (r && r.ok === false)) toast((r && r.errors && r.errors[0]) || 'Dieser Name geht nicht.'); save(); render();
  },
  export: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([G.pack(game)], { type: 'application/json' })); a.download = 'eleven-dynasty-' + W().year + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Datei gesichert: ' + a.download); },
  quit: async () => { await save(); game = null; sheet = null; hasSave = true; render(); }
};
const GUARD = new Set(['renew', 'renewall', 'accept', 'reject', 'demand', 'go', 'play', 'to', 'skip', 'leave', 'skipwindow', 'season', 'second', 'join', 'sign', 'signanyway', 'release', 'sell', 'lend', 'take']);
document.addEventListener('input', (e) => { if (e.target.id && e.target.type !== 'file') drafts[e.target.id] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; });
addEventListener('popstate', () => { if (sheet) { sheet = null; render(); } });
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el || !$('#busy').hidden) return;
  if (el.classList.contains('sheet') && e.target !== el) return;               // Klicks im Blatt schließen es nicht
  // Doppeltippen darf nichts Unumkehrbares auslösen, auch nicht den nachgerückten Knopf
  if (GUARD.has(el.dataset.act)) { const now = performance.now(); if (now - lastTap < 450) return; lastTap = now; }
  ACT[el.dataset.act]?.(el.dataset);
});
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'import' || !e.target.files[0]) return;
  const file = e.target.files[0]; if (file.size > 4e6) { toast('Die Datei ist zu groß.'); return; }
  const text = await file.text();
  if (!overwrite()) { e.target.value = ''; return; }
  busy('Spielstand wird geladen …', () => { const g = G.unpack(text); if (!g) { toast('Das ist kein gültiger Spielstand.'); return; } game = g; view = 'home'; tab = club(g.club).league; save(); if (g.phase === 'halbzeit') startHalf(); });
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheet) ACT.close(); });
if (new URLSearchParams(location.search).has('test')) window.__ed = { state: () => ({ game: !!game, setup: !!setup, view, live: live && { n: live.n, of: live.lines.length, half: !!live.half }, at: game && game.played, phase: game && game.phase, year: game && game.world.year, club: game && game.club }), saved: () => saving };
store.read().then((t) => { hasSave = !!t; render(); document.body.classList.add('ready'); });
