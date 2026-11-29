// Oberfläche des Weltturniers: Mannschaftswahl, Turnierübersicht, Tabellen, K.-o.-Baum, Siegerehrung, Kader-Editor.
import { NATIONS, POSITIONS, byCode } from './teams.js';
import { flagSvg } from './flags.js';
import { createCup, playRound, simulateRest, table, userMatch, alive, finished, isKnockout, winnerOf, serialize, load, groupOf, overall, ROUNDS, LETTERS, LENGTHS } from './tournament.js';
import { loadSquads, squadOf, checkSquad, exportText, importText, cleanName, MAX_NAME } from './squads.js';

const SAVE = 'elevennights_cup', SQUADS = 'elevennights_squads';
const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const write = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } };
const LEVEL = { easy: 'Leicht', normal: 'Normal', hard: 'Schwer' };

function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
  return e;
}
const flag = (code) => { const s = h('span', { class: 'fl', html: flagSvg(byCode(code)) }); return s; };
const team = (code, mine) => h('span', { class: 'tm' + (mine ? ' mine' : '') }, flag(code), h('b', {}, byCode(code).name));
const stars = (v) => { const n = Math.max(1, Math.min(5, Math.round((v - 60) / 6))); return '★'.repeat(n) + '☆'.repeat(5 - n); };

export function createCupUi({ audio, onPlay, onClose }) {
  const root = h('section', { id: 'cup', class: 'sheet', hidden: true }); document.body.appendChild(root);
  let squads = loadSquads(read(SQUADS)), cup = load(read(SAVE) || ''), pick = cup ? cup.team : 'GER', level = 'normal', len = 180, view = 'home', saved = true;
  const save = () => { saved = write(SAVE, cup ? serialize(cup) : null); };
  const click = (fn) => () => { audio.play('ui'); fn(); };
  const button = (text, fn, cls = '', id) => h('button', { type: 'button', class: cls, id, onclick: click(fn) }, text);
  const seg = (list, value, set, label) => h('div', { class: 'seg', role: 'group', 'aria-label': label }, ...list.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(v === value), 'data-v': v, onclick: click(() => set(v)) }, t)));
  function show(next) {
    view = next; root.textContent = ''; root.hidden = false; root.dataset.view = next;
    const card = h('div', { class: 'card wide' }); root.appendChild(card);
    ({ setup, hub, tables, champion, editor })[next](card);
    root.scrollTop = 0;
  }
  const head = (card, title, sub) => card.append(h('header', {}, h('h2', {}, title), sub ? h('p', { class: 'sub' }, sub) : null));

  function setup(card) {
    head(card, 'Weltturnier', 'Wähle dein Land. 32 Mannschaften, acht Gruppen, dann K.-o. bis zum Finale.');
    const grid = h('div', { class: 'nations', role: 'listbox', 'aria-label': 'Mannschaft' });
    for (const t of NATIONS.slice().sort((a, b) => a.name.localeCompare(b.name, 'de'))) grid.append(h('button', { type: 'button', role: 'option', 'data-code': t.code, 'aria-pressed': String(t.code === pick), onclick: click(() => { pick = t.code; for (const b of grid.children) b.setAttribute('aria-pressed', String(b.dataset.code === pick)); info(); }) }, flag(t.code), h('span', {}, t.name)));
    const box = h('div', { class: 'strength' });
    const info = () => { const t = byCode(pick); box.textContent = ''; box.append(team(pick, true), ...[['Angriff', t.str.att], ['Mittelfeld', t.str.mid], ['Abwehr', t.str.def], ['Torwart', t.str.gk]].map(([n, v]) => h('span', { class: 'bar' }, h('i', {}, n), h('s', {}, h('u', { style: `width:${v}%` })), h('em', {}, String(v))))); };
    info();
    card.append(grid, box,
      h('div', { class: 'opts' }, h('label', {}, 'Schwierigkeit'), seg(Object.entries(LEVEL), level, (v) => { level = v; show('setup'); }, 'Schwierigkeit'), h('label', {}, 'Länge einer Halbzeit'), seg(LENGTHS.map((v) => [v, v / 60 + ' min']), len, (v) => { len = v; show('setup'); }, 'Spiellänge')),
      button('Turnier starten', () => { cup = createCup({ team: pick, seed: crypto.getRandomValues(new Uint32Array(1))[0], level, len }); save(); show('hub'); }, 'primary', 'cupStart'),
      h('div', { class: 'row' }, button('Kader bearbeiten', () => show('editor'), 'ghost', 'cupSquads'), button('Zurück', close, 'ghost', 'cupBack')));
  }

  function groupTable(g) {
    const t = h('table', { class: 'group' });
    t.append(h('tr', {}, ...['Gruppe ' + LETTERS[g], 'Sp', 'S', 'U', 'N', 'Tore', 'Diff', 'Pkt'].map((x) => h('th', {}, x))));
    table(cup, g).forEach((r, i) => t.append(h('tr', { class: (r.code === cup.team ? 'mine ' : '') + (i < 2 ? 'up' : '') }, h('td', {}, team(r.code)), ...[r.p, r.w, r.d, r.l, r.gf + ':' + r.ga, (r.gd > 0 ? '+' : '') + r.gd, r.pts].map((x) => h('td', {}, String(x))))));
    return t;
  }
  const result = (m) => (!m.done ? '– : –' : m.ga + ' : ' + m.gb + (m.pa !== null ? ' (' + m.pa + ':' + m.pb + ' i. E.)' : m.et ? ' n. V.' : ''));
  const fixture = (m) => h('div', { class: 'fix' + (m.a === cup.team || m.b === cup.team ? ' mine' : '') }, team(m.a), h('em', {}, result(m)), team(m.b));

  function hub(card) {
    if (finished(cup)) return champion(card);
    const m = userMatch(cup), g = groupOf(cup, cup.team);
    head(card, ROUNDS[cup.round], byCode(cup.team).name + ' · ' + LEVEL[cup.level] + ' · 2 × ' + cup.len / 60 + ' min');
    if (!saved) card.append(h('p', { class: 'err' }, 'Der Stand lässt sich in diesem Browser nicht speichern.'));
    if (m) {
      const A = byCode(m.a), B = byCode(m.b), side = (t) => h('div', { class: 'vs-team' }, flag(t.code), h('b', {}, t.name), h('small', {}, stars(overall(t.code))));
      const [first, second] = B.code === cup.team ? [B, A] : [A, B];                       // das eigene Land steht links wie auf der Anzeige
      card.append(h('div', { class: 'vs' }, side(first), h('em', {}, 'gegen'), side(second)));
      if (isKnockout(cup)) card.append(h('p', { class: 'note' }, 'K.-o.-Spiel: bei Gleichstand Verlängerung und Elfmeterschießen.'));
      card.append(button('Spiel anpfeifen', () => { root.hidden = true; onPlay(setupFor(m)); }, 'primary', 'cupPlay'),
        button('Ergebnis berechnen (nicht selbst spielen)', () => { playRound(cup); save(); show('hub'); }, 'ghost', 'cupSim'));
    } else {
      card.append(h('p', { class: 'out' }, byCode(cup.team).name + ' ist ausgeschieden.'), button('Turnier zu Ende rechnen', () => { simulateRest(cup); save(); show('champion'); }, 'primary', 'cupRest'));
    }
    if (cup.round < 3) card.append(groupTable(g), h('p', { class: 'note' }, 'Die ersten zwei jeder Gruppe kommen ins Achtelfinale.'));
    else { card.append(h('h3', {}, ROUNDS[cup.round])); for (const x of cup.games[cup.round]) card.append(fixture(x)); }
    card.append(h('div', { class: 'row' }, button('Alle Tabellen und Spiele', () => show('tables'), '', 'cupTables'), button('Kader', () => show('editor'), 'ghost', 'cupSquads')),
      h('div', { class: 'row' }, button('Hauptmenü', close, 'ghost', 'cupBack'), button('Turnier beenden', () => { if (confirmed()) { cup = null; save(); show('setup'); } }, 'ghost', 'cupQuit')));
  }
  let armed = 0;
  function confirmed() { const b = root.querySelector('#cupQuit'); if (Date.now() - armed < 4000) { armed = 0; return true; } armed = Date.now(); if (b) b.textContent = 'Wirklich beenden? Noch einmal tippen'; return false; }

  function tables(card) {
    head(card, 'Übersicht', 'Alle Ergebnisse bis jetzt');
    for (let r = cup.games.length - 1; r >= 3; r--) { card.append(h('h3', {}, ROUNDS[r])); for (const m of cup.games[r]) card.append(fixture(m)); }
    card.append(h('h3', {}, 'Gruppen'));
    for (let g = 0; g < 8; g++) card.append(groupTable(g));
    card.append(h('h3', {}, 'Gruppenspiele'));
    for (let r = 0; r < 3; r++) for (const m of cup.games[r]) if (m.done) card.append(fixture(m));
    card.append(button('Zurück', () => show('hub'), 'primary', 'cupHub'));
  }

  const TROPHY = '<svg class="trophy" viewBox="0 0 120 150" aria-label="Pokal"><defs><linearGradient id="gold" x1="0" x2="1"><stop offset="0" stop-color="#9a6a10"/><stop offset=".35" stop-color="#ffe58a"/><stop offset=".6" stop-color="#f4bb2a"/><stop offset="1" stop-color="#8a5a08"/></linearGradient></defs><path d="M30 12h60v26c0 25-13 40-30 40S30 63 30 38z" fill="url(#gold)"/><path d="M30 20H12c0 22 9 33 24 34M90 20h18c0 22-9 33-24 34" fill="none" stroke="url(#gold)" stroke-width="7"/><path d="M52 76h16l4 30H48z" fill="url(#gold)"/><path d="M38 106h44l6 16H32z" fill="url(#gold)"/><rect x="26" y="122" width="68" height="20" rx="4" fill="#1b2050"/><path d="M60 22l5.5 12 13 1.5-9.5 9 2.5 13L60 51l-11.5 6.5 2.5-13-9.5-9 13-1.5z" fill="#fff6c8"/></svg>';
  function champion(card) {
    const c = cup.champion, mine = c === cup.team, final = cup.games[6][0], other = winnerOf(final) === final.a ? final.b : final.a;
    // Ergebnis aus Sicht des Siegers
    const seen = final.a === c ? final : { ...final, ga: final.gb, gb: final.ga, pa: final.pb, pb: final.pa };
    root.dataset.view = 'champion';
    head(card, mine ? 'Weltturnier gewonnen!' : 'Sieger des Weltturniers', mine ? 'Der Pokal gehört dir.' : byCode(cup.team).name + ' hat es nicht geschafft.');
    const confetti = h('div', { class: 'confetti', 'aria-hidden': 'true' });
    const colors = [byCode(c).home.shirt, byCode(c).home.trim, 0xffd34d, 0xffffff];
    for (let i = 0; i < 60; i++) confetti.append(h('i', { style: `left:${(i * 37) % 100}%;background:#${colors[i % 4].toString(16).padStart(6, '0')};animation-delay:${-(i % 13) * 0.31}s;animation-duration:${3 + (i % 5) * 0.5}s` }));
    card.append(confetti, h('div', { class: 'winner' }, h('div', { html: TROPHY }), flag(c), h('b', {}, byCode(c).name), h('small', {}, 'Finale gegen ' + byCode(other).name + ': ' + result(seen))),
      h('div', { class: 'squadline' }, h('p', { class: 'note' }, squadOf(squads, c).map((p) => p.num + ' ' + p.n).join(' · '))),
      button('Neues Turnier', () => { cup = null; save(); show('setup'); }, 'primary', 'cupNew'),
      h('div', { class: 'row' }, button('Alle Ergebnisse', () => show('tables'), 'ghost', 'cupTables'), button('Hauptmenü', close, 'ghost', 'cupBack')));
  }

  let editCode = null;
  function editor(card) {
    const code = editCode || (cup ? cup.team : pick);
    head(card, 'Kader-Editor', 'Namen und Rückennummern ändern. Gespeichert wird nur in diesem Browser.');
    const select = h('select', { id: 'edTeam', 'aria-label': 'Mannschaft', onchange: (e) => { editCode = e.target.value; show('editor'); } }, ...NATIONS.map((t) => h('option', { value: t.code, selected: t.code === code }, t.name)));
    const rows = h('div', { class: 'players' });
    squadOf(squads, code).forEach((p, i) => rows.append(h('div', { class: 'pl' }, h('i', {}, POSITIONS[i]), h('input', { type: 'text', inputmode: 'numeric', class: 'num', maxlength: 2, value: p.num, 'aria-label': 'Nummer ' + (i + 1) }), h('input', { type: 'text', class: 'name', maxlength: MAX_NAME, value: p.n, autocomplete: 'off', 'aria-label': 'Name ' + (i + 1) }))));
    const msg = h('p', { class: 'note', id: 'edMsg', role: 'status' });
    const say = (text, bad) => { msg.textContent = text; msg.className = bad ? 'err' : 'note'; };
    const store = () => write(SQUADS, JSON.stringify(squads));
    const area = h('textarea', { id: 'edText', rows: 6, 'aria-label': 'Kader als Text', placeholder: 'Zeilen: KÜRZEL;Nummer;Name' });
    card.append(select, rows,
      h('div', { class: 'row' }, button('Speichern', () => {
        const list = [...rows.children].map((r) => ({ n: cleanName(r.querySelector('.name').value), num: Number(r.querySelector('.num').value) }));
        const e = checkSquad(list); if (e) return say(e, true); squads[code] = list; say(store() ? 'Gespeichert.' : 'Speichern nicht möglich.');
      }, 'primary', 'edSave'), button('Zurücksetzen', () => { delete squads[code]; store(); editCode = code; show('editor'); }, 'ghost', 'edReset')),
      msg, h('label', { for: 'edText' }, 'Als Text sichern oder übernehmen'), area,
      h('div', { class: 'row' }, button('Diese Mannschaft', () => { area.value = exportText(squads, [code]); area.select(); }, '', 'edOne'), button('Alle 32', () => { area.value = exportText(squads); area.select(); }, '', 'edAll'), button('Einlesen', () => {
        const r = importText(area.value); if (r.error) return say(r.error, true);
        Object.assign(squads, r.squads); store(); const text = area.value; editCode = code; show('editor'); root.querySelector('#edText').value = text; root.querySelector('#edMsg').textContent = Object.keys(r.squads).length + ' Kader übernommen.';
      }, '', 'edImport')),
      button('Zurück', () => { editCode = null; show(cup ? 'hub' : 'setup'); }, 'ghost', 'edBack'));
  }

  function setupFor(m) {
    const mine = byCode(cup.team), opp = byCode(m.a === cup.team ? m.b : m.a);
    return { teams: [mine, opp], squads: [squadOf(squads, mine.code), squadOf(squads, opp.code)], level: cup.level, len: cup.len, knockout: isKnockout(cup), title: ROUNDS[cup.round] };
  }
  function close() { root.hidden = true; onClose(); }

  return {
    open() { squads = loadSquads(read(SQUADS)); show(cup ? 'hub' : 'setup'); },
    hide() { root.hidden = true; },
    // Ergebnis eines selbst gespielten Spiels eintragen
    report(r) { if (!cup) return false; const ok = playRound(cup, r); if (ok) save(); return ok; },
    resume() { show(cup && finished(cup) ? 'champion' : cup ? 'hub' : 'setup'); },
    running: () => !!cup && !finished(cup),
    info: () => (cup ? { team: cup.team, round: cup.round, champion: cup.champion, alive: alive(cup) } : null),
    squads: () => squads
  };
}
