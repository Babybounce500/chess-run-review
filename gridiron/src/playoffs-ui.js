// Playoffs: Teamwahl, Turnierbaum, Pokalfeier.
import { TEAMS, ROUNDS, team, createCup, nextMatch, report, serialize, load } from './playoffs.js';

const SAVE = 'gridiron_playoffs', TITLES = 'gridiron_titles';
const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k === 'class') e.className = v; else if (k === 'onclick') e.onclick = v; else e.setAttribute(k, v); e.append(...kids.filter(Boolean)); return e; };
const badge = (id) => h('i', { class: 'badge', style: 'background:' + hex(team(id).color) });
const CUP_SVG = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 6h28v16c0 11-6 18-14 18S18 33 18 22zM18 12H8c0 11 4 15 12 17M46 12h10c0 11-4 15-12 17M28 40h8l2 11H26zM18 51h28v7H18z" fill="#ffd34d" stroke="#8a5a00" stroke-width="2" fill-rule="evenodd"/></svg>';

export function createPlayoffsUi({ audio, level, onPlay }) {
  const box = h('section', { id: 'playoffs', class: 'sheet', hidden: '' }), card = h('div', { class: 'card' });
  box.append(card); document.body.append(box);
  let cup = load(read(SAVE) || ''), pick = cup ? cup.you : TEAMS[0].id, saved = true;
  const save = () => { saved = write(SAVE, cup ? serialize(cup) : ''); };
  const click = (fn) => () => { if (audio) audio.play('ui'); fn(); };
  const button = (text, fn, cls = '', id) => h('button', Object.assign({ type: 'button', class: cls, onclick: click(fn) }, id ? { id } : {}), text);
  const titles = () => Math.max(0, Math.floor(Number(read(TITLES)) || 0));
  const close = () => { box.hidden = true; };

  function choose() {
    card.textContent = '';
    const grid = h('div', { class: 'teams', role: 'group', 'aria-label': 'Dein Team' });
    for (const t of TEAMS) grid.append(h('button', { type: 'button', 'data-team': t.id, 'aria-pressed': String(t.id === pick), onclick: click(() => { pick = t.id; choose(); }) }, badge(t.id), h('span', {}, t.name), h('small', {}, '★'.repeat(t.rating))));
    card.append(h('h2', {}, 'Playoffs'), h('p', { class: 'note' }, 'Drei Siege bis zum Gitterpokal. Wer verliert, ist raus. Im Finale hat jede Seite drei Angriffsserien.'), grid,
      button('Playoffs starten', () => { cup = createCup(pick, level(), crypto.getRandomValues(new Uint32Array(1))[0]); save(); bracket(); }, 'primary', 'poStart'), button('Zurück', close, 'ghost', 'poBack'));
  }
  function bracket() {
    if (!cup) return choose();
    card.textContent = '';
    const m = nextMatch(cup), tree = h('div', { class: 'tree' });
    ROUNDS.forEach((name, r) => {
      const col = h('div', { class: 'round' }, h('h3', {}, name)), res = cup.results[r], list = cup.rounds[r];
      if (res) for (const [a, b, x, y, w] of res) col.append(h('div', { class: 'pair' + (a === cup.you || b === cup.you ? ' mine' : '') }, ...[[a, x], [b, y]].map(([id, n]) => h('p', { class: id === w ? 'won' : '' }, badge(id), h('span', {}, team(id).name), h('b', {}, String(n))))));
      else if (list) for (let i = 0; i < list.length; i += 2) col.append(h('div', { class: 'pair' + (list[i] === cup.you || list[i + 1] === cup.you ? ' mine next' : '') }, ...[list[i], list[i + 1]].map((id) => h('p', {}, badge(id), h('span', {}, team(id).name), h('b', {}, '–')))));
      else col.append(h('div', { class: 'pair open' }, h('p', {}, h('span', {}, 'noch offen'))));
      tree.append(col);
    });
    card.append(h('h2', {}, 'Playoffs · ' + team(cup.you).name));
    if (cup.champion === cup.you) {
      const trophy = h('div', { class: 'trophy' }); trophy.innerHTML = CUP_SVG;
      for (let i = 0; i < 36; i++) trophy.append(h('i', { style: `left:${(i * 37) % 100}%;animation-delay:${(i % 12) * 0.17}s;background:${['#ffd34d', '#35f0ff', '#ff6fd0', '#59d66b'][i % 4]}` }));
      card.append(trophy, h('p', { class: 'champ', id: 'poChamp' }, 'CHAMPION! Der Gitterpokal gehört dir.'), h('p', { class: 'note' }, 'Titel insgesamt: ' + titles()));
    } else if (cup.out) card.append(h('p', { class: 'champ out', id: 'poOut' }, 'Ausgeschieden. Den Pokal holen die ' + team(cup.champion).name + '.'));
    else card.append(h('p', { class: 'note' }, m.title + ' gegen ' + team(m.foe).name + ' · Stärke ' + { easy: 'leicht', normal: 'normal', hard: 'schwer' }[m.level] + (m.final ? ' · drei Serien je Seite' : '')));
    if (!saved) card.append(h('p', { class: 'note' }, 'Achtung: Dieses Gerät speichert gerade nicht.'));
    if (m) card.append(button(m.final ? 'Ins Finale' : 'Spiel starten', () => { close(); onPlay(m); }, 'primary', 'poPlay'));
    card.append(tree, button('Neue Playoffs', () => { cup = null; save(); choose(); }, 'ghost', 'poNew'), button('Zurück', close, 'ghost', 'poBack'));
  }
  return {
    open() { box.hidden = false; (cup ? bracket : choose)(); box.scrollTop = 0; },
    resume() { box.hidden = false; bracket(); box.scrollTop = 0; },
    // Ergebnis eines gespielten Playoff-Spiels
    result(mine, theirs, won) {
      if (!report(cup, mine, theirs, won)) return false;
      if (cup.champion === cup.you) { write(TITLES, String(titles() + 1)); if (audio) audio.play('fanfare'); }
      save(); return true;
    },
    info: () => (cup ? JSON.parse(serialize(cup)) : null)
  };
}
