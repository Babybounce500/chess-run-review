// Oberfläche: zuerst fürs Handy. Alle Ansichten werden als Text gebaut; Klicks laufen über data-act.
import * as G from '../app/game.js';
import { ticker } from '../app/ticker.js';
import * as store from './store.js';
import { LEAGUES, IDENTITY, ATTR } from '../config.js';
import { SLOTS } from '../matchteam.js';
import { marketValue } from '../value.js';
import { archetypeOf } from '../character/archetypes.js';
import { clubProfile } from '../character/clubs.js';
import { comparisonText, legendText } from '../character/legends.js';

const $ = (s) => document.querySelector(s);
import { esc, money } from './format.js';
import { marketView, playerActions, foreignSheet, talkSheet, search, number } from './market.js';
import * as API from '../transfer/api.js';
const ATTR_NAME = { pass: 'Pass', dribbling: 'Dribbling', schuss: 'Schuss', flanke: 'Flanke', tempo: 'Tempo', kraft: 'Kraft', ausdauer: 'Ausdauer', uebersicht: 'Übersicht', stellung: 'Stellung', zweikampf: 'Zweikampf', nerven: 'Nerven', reflexe: 'Reflexe', strafraum: 'Strafraum', fussspiel: 'Fußspiel' };
const COMP = { cup: 'Pokal', cont: 'Kontinentalliga', super: 'Superpokal', rel: 'Relegation' };
const compName = (id) => COMP[id] || (LEAGUES.find((l) => l.id === id) || { name: id }).name;
const date = (day) => (day < 0 ? 'Saisonstart' : 'Woche ' + Math.floor(day / 7) + (day % 7 ? ', Mi' : ', Sa'));

let answer = null, role = 'rotation', hasSave = false, lastSheet = '', lastScroll = 0;
let game = null, setup = null, view = 'home', tab = 'a1', sheet = null, live = null, timer = 0, pick = null, note = '';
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
    <div class="in">${p ? `<p>„${esc(p.spitzname)}“ · seit ${p.gegruendet}</p><p>${esc(p.text)}</p>` : ''}<p class="small">Umsatz ${money(c.revenue)} · Kasse ${money(c.cash)}</p><button class="main" data-act="take" data-id="${c.id}">Diesen Verein übernehmen</button></div></details>`;
  }).join('')).join('');
  return `<header class="bar"><b>Wähle deinen Verein</b><button data-act="back">Zurück</button></header><div class="page">${lists}</div>`;
}
const resultLine = (m) => `<button class="row" data-act="report" data-day="${m.day}" data-home="${m.home}"><small>${esc(compName(m.comp))} · ${date(m.day)}</small><span class="${m.home === game.club ? 'me' : ''}">${cname(m.home)}</span><b>${m.hg}:${m.ag}${m.pens ? ' i.E.' : m.et ? ' n.V.' : ''}</b><span class="${m.away === game.club ? 'me' : ''}">${cname(m.away)}</span></button>`;
function tableHtml(id, short) {
  const rows = G.standings(game, id), mine = rows.findIndex((r) => r.club === game.club);
  const list = rows.map((r, i) => ({ r, i })).filter(({ i }) => !short || Math.abs(i - Math.max(2, Math.min(rows.length - 3, mine))) <= 2);
  return `<div class="scroll"><table><tr><th>#</th><th>Verein</th><th>Sp.</th>${short ? '' : '<th>S</th><th>U</th><th>N</th><th>Tore</th>'}<th>Diff.</th><th>Pkt.</th></tr>${list.map(({ r, i }) => `<tr class="${r.club === game.club ? 'me' : ''}"><td>${i + 1}</td><td>${dot(r.club)}${cname(r.club)}</td><td>${r.played}</td>${short ? '' : `<td>${r.won}</td><td>${r.drawn}</td><td>${r.lost}</td><td>${r.gf}:${r.ga}</td>`}<td>${r.gf - r.ga}</td><td><b>${r.points}</b></td></tr>`).join('')}</table></div>`;
}
function homeView() {
  const next = G.nextFixture(game), mine = G.myMatches(game).slice(-3).reverse(), me = club(game.club), out = G.over(game) || !game.season ? [] : G.squad(game).filter((p) => !G.condition(game, p).ok);
  if (G.over(game)) {
    const r = game.report, my = Object.keys(r.tables).find((l) => r.tables[l].some((x) => x.club === me.id)), place = r.tables[my].findIndex((x) => x.club === me.id) + 1;
    const moved = r.up.includes(me.id) ? 'Aufstieg!' : r.down.includes(me.id) ? 'Abstieg.' : '';
    const final = r.tables[my].map((x, i) => `<tr class="${x.club === me.id ? 'me' : ''}"><td>${i + 1}</td><td>${dot(x.club)}${cname(x.club)}</td><td>${x.points}</td></tr>`).join('');
    return `<div class="card pad next"><h2>Saison ${r.year} beendet</h2><p>Ihr seid <b>Platz ${place}</b> in der ${esc(compName(my))}. ${moved}</p><dl><dt>Meister</dt><dd>${cname(r.champions[my])}</dd><dt>Pokal</dt><dd>${cname(r.comp.cup.winner)}</dd><dt>Kontinentalliga</dt><dd>${cname(r.comp.continental.winner)}</dd><dt>Torschützenkönig</dt><dd>${r.scorers[0] ? esc(r.scorers[0].name) + ' (' + r.scorers[0].goals + ')' : '–'}</dd><dt>Kasse</dt><dd>${money(me.cash)}</dd></dl><button class="main" data-act="season">Nächste Saison ▶</button></div><div class="scroll"><table><tr><th>#</th><th>Verein</th><th>Pkt.</th></tr>${final}</table></div>`;
  }
  if (game.phase === 'markt') {
    const win = game.window, offers = API.offers(W()).length;
    return `<div class="card pad next"><b>${win.type === 'summer' ? 'Sommerfenster' : 'Winterfenster'} · Tag ${win.day} von ${win.days}</b>${offers ? `<p class="type">${offers} ${offers === 1 ? 'Angebot' : 'Angebote'} für eure Spieler.</p>` : ''}<button class="main" data-act="view" data-view="market">Zum Transfermarkt</button><div class="two"><button data-act="go">Nächster Markttag ▶</button><button data-act="skipwindow">Fenster zu Ende laufen lassen</button></div></div>${win.type === 'winter' ? tableHtml(me.league, true) : ''}`;
  }
  const nextText = next ? `<small>${esc(compName(next.comp))} · ${esc(next.label)} · ${date(next.day)}</small><div class="vs"><span>${dot(next.home)}${cname(next.home)}</span><b>–</b><span>${dot(next.away)}${cname(next.away)}</span></div>` : '<small>Der nächste Gegner wird noch gelost.</small>';
  return `<div class="card pad next">${nextText}<button class="main" data-act="play">Weiter ▶</button><div class="two"><button data-act="to" data-day="own">Bis zum nächsten eigenen Spiel</button><button data-act="view" data-view="squad">Aufstellung</button></div></div>
  ${out.length ? `<div class="card pad"><h3>Nicht einsatzbereit</h3>${out.map((p) => { const c = G.condition(game, p); return `<button class="row slim" data-act="player" data-id="${p.id}"><span>${esc(p.n)}</span><b class="bad">${c.banned ? 'gesperrt' : 'verletzt, ' + Math.ceil(c.injured / 7) + ' Wo.'}</b></button>`; }).join('')}</div>` : ''}
  ${mine.length ? `<h3>Zuletzt</h3>${mine.map(resultLine).join('')}` : ''}<h3>${esc(compName(me.league))}</h3>${tableHtml(me.league, true)}`;
}
function playerRow(p, extra = '') {
  const c = G.condition(game, p), t = archetypeOf(p);
  return `<button class="player" data-act="${extra || 'player'}" data-id="${p.id}"><i class="pos">${p.pos}</i><span><b>${esc(p.n)}</b><small>${p.age} J.${t ? ' · ' + esc(t.name) : ''}${!c.ok ? ' · <u>' + (c.banned ? 'gesperrt' : 'verletzt') + '</u>' : ''}</small></span><span class="fit" title="Frische"><i style="width:${c.fit}%" class="${c.fit < 70 ? 'low' : ''}"></i></span><em class="${p.ab >= 80 ? 'top' : ''}">${Math.round(p.ab)}</em></button>`;
}
function squadView() {
  const { eleven } = G.eleven(game), ids = new Set(eleven.filter(Boolean).map((p) => p.id));
  const rest = G.squad(game).filter((p) => !ids.has(p.id)).sort((a, b) => ['TW', 'IV', 'AV', 'ZM', 'FL', 'ST'].indexOf(a.pos) - ['TW', 'IV', 'AV', 'ZM', 'FL', 'ST'].indexOf(b.pos) || b.ab - a.ab);
  const field = [[9, 10], [5, 6, 7, 8], [1, 2, 3, 4], [0]].map((line) => `<div class="line">${line.map((i) => { const p = eleven[i]; return `<button class="slot ${pick === i ? 'on' : ''}" data-act="slot" data-id="${i}"><b>${p ? Math.round(p.ab) : '–'}</b><span>${p ? esc(p.n.split(' ').pop()) : 'leer'}</span><small>${SLOTS[i]}${p && p.pos !== SLOTS[i] ? ' ⚠' : ''}</small></button>`; }).join('')}</div>`).join('');
  return `<div class="pitch">${field}</div><p class="small center">${pick === null ? 'Platz antippen, dann einen Spieler wählen.' : 'Wer soll auf ' + SLOTS[pick] + ' spielen?'}</p>
  <div class="two"><button data-act="auto">${W().my.lineup ? 'Trainerstab aufstellen lassen' : 'Trainerstab stellt auf ✓'}</button>${pick === null ? '' : '<button data-act="cancel">Abbrechen</button>'}</div>
  <h3>${pick === null ? 'Bank und Reserve' : 'Spieler wählen'}</h3>${(pick === null ? rest : G.squad(game).sort((a, b) => (b.pos === SLOTS[pick]) - (a.pos === SLOTS[pick]) || b.ab - a.ab).filter((p) => G.condition(game, p).ok)).map((p) => playerRow(p, pick === null ? '' : 'put')).join('')}`;
}
function compView() {
  if (!game.season) return '<p class="card pad">Der Spielplan steht nach dem Sommerfenster.</p>';
  const o = game.season.out, tabs = [...LEAGUES.map((l) => [l.id, l.id === 'a1' ? '1. Liga' : l.id === 'a2' ? '2. Liga' : l.country]), ['cup', 'Pokal'], ['cont', 'Kontinental'], ['plan', 'Mein Plan']];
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
  return `<div class="live"><header><div>${dot(m.home)}<span>${cname(m.home)}</span></div><b>${last.score[0]}:${last.score[1]}</b><div>${dot(m.away)}<span>${cname(m.away)}</span></div></header><p class="clock">${done ? 'Abpfiff' : last.minute + '. Minute'} · ${esc(compName(m.comp))}</p>
  <div class="feedbox">${feed(shown)}</div><footer>${done ? '<button class="main" data-act="leave">Weiter</button>' : `<button data-act="speed">Tempo ${live.fast ? '▶▶' : '▶'}</button><button class="main" data-act="skip">Zum Ergebnis</button>`}</footer></div>`;
}

function render() {
  const root = $('#app');
  if (!game) { root.innerHTML = setup ? chooseView() : startView(hasSave); return; }
  if (live) { root.innerHTML = liveView(); return; }
  const views = { home: homeView, squad: squadView, market: () => marketView(game), comp: compView, club: clubView }, c = club(game.club);
  const rows = G.standings(game, c.league), place = rows.findIndex((r) => r.club === c.id) + 1;
  const old = root.querySelector('.sheetbox'); lastScroll = old ? old.scrollTop : 0;
  const scroll = root.querySelector('.page') ? root.querySelector('.page').scrollTop : 0, same = root.dataset.view === view;
  root.innerHTML = `<header class="bar">${dot(c.id)}<span><b>${cname(c.id)}</b><small>Saison ${W().year} · ${date(G.today(game))} · Platz ${rows[0].played ? place : '–'}</small></span><em>${money(c.cash)}</em></header><div class="page">${views[view]()}</div>
  <nav class="tabs">${[['home', '⌂', 'Zentrale'], ['squad', '▦', 'Kader'], ['market', '⇄', 'Markt'], ['comp', '≡', 'Spiele'], ['club', '★', 'Verein']].map(([id, icon, n]) => `<button class="${view === id ? 'on' : ''}" data-act="view" data-view="${id}"><i>${icon}</i>${n}</button>`).join('')}</nav>
  ${sheet ? `<div class="sheet" data-act="close">${sheet.type === 'player' ? playerSheet(sheet.id) : sheet.type === 'talk' ? talkSheet(game, sheet.id, answer, role) : reportSheet(sheet.day, sheet.home)}</div>` : ''}`;
  root.dataset.view = view; if (same) root.querySelector('.page').scrollTop = scroll;
  const box = root.querySelector('.sheetbox'), key = sheet ? sheet.type + sheet.id : ''; if (box && key === lastSheet) box.scrollTop = lastScroll; lastSheet = key;
}

// ---------- Spieltag ----------
function startLive(m) {
  live = { match: m, lines: ticker(W(), m, club(m.home).rival === m.away), n: 1, fast: false };
  render(); schedule();
}
function schedule() {
  clearTimeout(timer); if (!live || live.n >= live.lines.length) return;
  const line = live.lines[live.n - 1], wait = (line.kind === 'goal' ? 2200 : 1300) / (live.fast ? 3.5 : 1);
  timer = setTimeout(() => { live.n++; render(); schedule(); }, wait);
}
function play() {
  const r = G.advance(game); if (!r) return;
  save(); pick = null;
  if (r.mine) startLive(r.mine); else { if (r.phase === 'saison' && r.matches.length) toast(date(r.day) + ': ' + r.matches.length + ' Spiele ohne dein Team'); render(); }
}
// Bis zum eigenen Spiel; an Transferfenstern und am Saisonende wird angehalten
function toOwn() {
  busy('Die Tage vergehen …', () => { let r; do { r = G.advance(game); } while (r && !r.mine && r.phase === 'saison'); save(); if (r && r.mine) startLive(r.mine); });
}
// Eine Entscheidung am Markt ausführen und die Antwort zeigen
function deal(name, ...args) { answer = G.market(game, name, ...args); save(); return answer; }
function reply(name, ...args) { const r = deal(name, ...args); if (!sheet) toast(r.text); render(); return r; }

// ---------- Bedienung ----------
const ACT = {
  new: () => busy('Die Fußballwelt entsteht …', () => { const seed = crypto.getRandomValues(new Uint32Array(1))[0] % 1000000 + 1; setup = G.newWorld(seed); }),
  back: () => { setup = null; render(); },
  take: (d) => busy('Saison wird vorbereitet …', () => { game = G.startCareer(setup, Number(d.id)); setup = null; view = 'home'; tab = club(game.club).league; save(); toast('Willkommen beim ' + club(game.club).name + '!'); }),
  resume: async () => { const text = await store.read(); busy('Spielstand wird geladen …', () => { const g = text && G.unpack(text); if (!g) { toast('Der Spielstand ist beschädigt.'); return; } game = g; view = 'home'; tab = club(g.club).league; }); },
  view: (d) => { view = d.view; pick = null; sheet = null; render(); $('.page').scrollTop = 0; },
  tab: (d) => { tab = d.id; render(); },
  play: () => play(), to: () => toOwn(), go: () => { sheet = null; play(); },
  skipwindow: () => busy('Der Markt läuft …', () => { sheet = null; let r; do { r = G.advance(game); } while (r && r.phase === 'markt'); save(); if (r && r.mine) startLive(r.mine); }),
  season: () => busy('Die neue Saison beginnt …', () => { G.nextSeason(game); view = 'home'; tab = club(game.club).league; save(); }),
  fpos: (d) => { search.pos = d.id; render(); }, fmax: (d) => { search.max = Number(d.id); render(); }, ffree: () => { search.free = !search.free; render(); },
  accept: (d) => reply('answerOffer', Number(d.id), { action: 'annehmen' }), reject: (d) => reply('answerOffer', Number(d.id), { action: 'ablehnen' }),
  demand: (d) => { const o = API.offers(W()).find((x) => x.id === Number(d.id)); if (!o) return; const sum = number('ask' + d.id), terms = o.terms.loan ? { loan: { ...o.terms.loan, fee: sum } } : { ...o.terms, now: sum }; reply('answerOffer', o.id, { action: 'fordern', terms }); },
  begin: (d) => { const r = deal('startTalk', { player: Number(d.id), type: d.type }); if (r.talk) { sheet = { type: 'talk', id: r.talk.id }; role = API.suggestRole(W(), r.talk.id); if (r.ok) answer = null; } render(); },
  talk: (d) => { sheet = { type: 'talk', id: Number(d.id) }; answer = null; role = API.suggestRole(W(), sheet.id); render(); },
  role: (d) => { role = d.id; render(); },
  bidclub: () => { const n = Math.min(4, number('rn')), bonus = number('bs'); reply('bidClub', sheet.id, { now: number('now'), rates: Array(n).fill(number('rs')), bonus: bonus ? [{ apps: Math.max(1, number('ba')), sum: bonus }] : [], sellOn: Math.min(40, number('so')) / 100 }); },
  bidloan: () => reply('bidClub', sheet.id, { loan: { fee: number('fee'), share: Math.min(100, number('share')) / 100, option: number('option'), duty: document.getElementById('duty').checked, apps: 0 } }),
  takecounter: () => { const t = API.talks(W()).find((x) => x.id === sheet.id); if (t && t.counter) reply('bidClub', sheet.id, t.counter); },
  bidplayer: () => reply('bidPlayer', sheet.id, { wage: number('wage'), signing: number('signing'), agent: number('agent'), years: Math.min(5, number('years')), role }),
  sign: () => reply('signDeal', sheet.id, {}), signanyway: () => reply('signDeal', sheet.id, { anyway: true }),
  'cancel-talk': () => { deal('cancelTalk', sheet.id); sheet = null; render(); },
  sell: (d) => { const r = deal('offerForSale', Number(d.id)); if (r.ok) { sheet = null; view = 'market'; toast('Angebote sind eingegangen.'); } render(); },
  lend: (d) => { const r = deal('offerForSale', Number(d.id), { loan: true }); if (r.ok) { sheet = null; view = 'market'; toast('Leihangebote sind eingegangen.'); } render(); },
  release: (d) => { if (window.confirm('Vertrag wirklich auflösen? Das kostet eine Abfindung.')) reply('terminate', Number(d.id)); },
  option: (d) => reply('useOption', Number(d.id)),
  scout: (d) => reply('assignScout', Number(d.scout), { player: Number(d.id) }),
  skip: () => { live.n = live.lines.length; clearTimeout(timer); render(); },
  speed: () => { live.fast = !live.fast; render(); schedule(); },
  leave: () => { live = null; render(); },
  player: (d) => { sheet = { type: 'player', id: Number(d.id) }; answer = null; render(); },
  report: (d) => { sheet = { type: 'report', day: Number(d.day), home: Number(d.home) }; render(); },
  close: () => { sheet = null; render(); },
  slot: (d) => { pick = pick === Number(d.id) ? null : Number(d.id); render(); },
  put: (d) => { G.swap(game, pick, Number(d.id)); pick = null; save(); render(); },
  cancel: () => { pick = null; render(); },
  auto: () => { G.setLineup(game, null); pick = null; save(); render(); },
  rename: (d) => {
    const id = Number(d.id), old = d.kind === 'player' ? W().players[id].n : club(id).name, name = window.prompt('Neuer Name', old); if (name === null || name === old) return;
    const r = G.rename(game, d.kind, id, name); if (r === false || (r && r.ok === false)) toast((r && r.error) || 'Dieser Name geht nicht.'); save(); render();
  },
  export: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([G.pack(game)], { type: 'application/json' })); a.download = 'eleven-dynasty-' + W().year + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); },
  quit: async () => { await save(); game = null; sheet = null; hasSave = true; render(); }
};
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el || !$('#busy').hidden) return;
  if (el.classList.contains('sheet') && e.target !== el) return;               // Klicks im Blatt schließen es nicht
  ACT[el.dataset.act]?.(el.dataset);
});
document.addEventListener('change', async (e) => {
  if (e.target.id !== 'import' || !e.target.files[0]) return;
  const file = e.target.files[0]; if (file.size > 4e6) { toast('Die Datei ist zu groß.'); return; }
  const text = await file.text();
  busy('Spielstand wird geladen …', () => { const g = G.unpack(text); if (!g) { toast('Das ist kein gültiger Spielstand.'); return; } game = g; view = 'home'; tab = club(g.club).league; save(); });
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheet) ACT.close(); });
if (new URLSearchParams(location.search).has('test')) window.__ed = { state: () => ({ game: !!game, setup: !!setup, view, live: live && { n: live.n, of: live.lines.length }, at: game && game.played, phase: game && game.phase, year: game && game.world.year, club: game && game.club }), saved: () => saving };
store.read().then((t) => { hasSave = !!t; render(); document.body.classList.add('ready'); });
