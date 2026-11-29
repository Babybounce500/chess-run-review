// Alle Menüs, Gespräche und Ergebnisseiten. Zeigt an und meldet Klicks; der Zustand liegt in main.js.
import { CHAPTERS, EVENTS, CHARACTERS, UPGRADES, COSTS, MAX_LEVEL, COLORS, MEDAL_NAMES, FREE_MODES, DIFFICULTY, isUnlocked, nextEvent, totalMedals, unlockedTracks, playerStats } from '../campaign.js';
import { TRACKS, timeKey } from '../tracks.js';
import { MODE_NAMES } from '../race.js';
import { SLOTS } from '../save.js';
import { fmtTime } from '../util.js';

export const HELP = `
<table class="keys">
<tr><th></th><th>Tastatur</th><th>Gamepad</th><th>Handy</th></tr>
<tr><td>Lenken</td><td>A / D oder ← →</td><td>linker Stick</td><td>Lenkfeld links</td></tr>
<tr><td>Gas</td><td>W oder ↑</td><td>RT</td><td>automatisch (abschaltbar)</td></tr>
<tr><td>Bremse</td><td>S oder ↓</td><td>LT</td><td>BREMSE</td></tr>
<tr><td>Drift</td><td>Leertaste + lenken</td><td>A</td><td>DRIFT</td></tr>
<tr><td>Nitro</td><td>Umschalt oder J</td><td>X oder RB</td><td>NITRO</td></tr>
<tr><td>Lichtspur</td><td>E, F oder K (halten)</td><td>B oder LB</td><td>SPUR</td></tr>
<tr><td>Zurücksetzen</td><td>R</td><td>Y</td><td>Pause-Menü</td></tr>
<tr><td>Kamera</td><td>C</td><td>Ansicht-Taste</td><td>Optionen</td></tr>
<tr><td>Pause</td><td>P oder Esc</td><td>Start</td><td>II oben</td></tr>
</table>
<ul>
<li><b>Energie</b> speist Nitro und Lichtspur. Sie lädt beim Driften, in der Luft, im Windschatten und an den grünen Kristallen.</li>
<li><b>Drift:</b> lenken und Drift halten. Engere Kurven, und beim Loslassen ein Stoß nach vorn.</li>
<li><b>Lichtspur:</b> Wer hineinfährt, wird gebremst. In der Arena ist man dann raus, auch an der eigenen.</li>
<li><b>Loopings</b> brauchen rund 120 km/h. Wer langsamer ankommt, wird vom Haftfeld angeschoben, verliert aber Zeit. Oben nur lenken, abstürzen kann man nicht.</li>
<li><b>Rampen</b> werfen dich in die Luft. Flug lädt Energie.</li>
<li><b>Gelbe Pfeilfelder</b> beschleunigen, <b>gelbe Nebenbahnen</b> sind Abkürzungen.</li>
</ul>`;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const stars = (m) => `<span class="medal m${m}">${m ? MEDAL_NAMES[m] : 'offen'}</span>`;
const trackName = (id) => TRACKS.find((t) => t.id === id).name;

export function createMenus(root, app) {
  const box = document.createElement('div'); box.id = 'menus'; root.appendChild(box);
  let current = '', stack = [], dialog = null;

  function panel(name, html, cls = '') {
    current = name;
    box.innerHTML = `<section class="sheet ${cls}" data-screen="${name}"><div class="card">${html}</div></section>`;
    box.hidden = false;
    box.querySelector('.sheet').scrollTop = 0;
    const first = box.querySelector('[data-first]') || box.querySelector('button:not([disabled])');
    if (first && app.wantsFocus()) first.focus({ preventScroll: true });
  }
  const head = (title, extra = '') => `<div class="head"><button type="button" data-do="back" class="ghost small">Zurück</button><h2>${title}</h2>${extra}</div>`;
  const btn = (action, label, cls = '', attrs = '') => `<button type="button" data-do="${action}" class="${cls}" ${attrs}>${label}</button>`;

  const screens = {
    menu() {
      const p = app.progress, next = nextEvent(p);
      panel('menu', `<h1><span>LICHT</span><em>RAUSCH</em></h1><p class="sub">Neonrennen im Netz von Lumen</p>
        ${btn('campaign', next ? (totalMedals(p) ? 'Kampagne fortsetzen' : 'Kampagne beginnen') : 'Kampagne (geschafft)', 'primary', 'data-first')}
        <div class="menu2">${btn('free', 'Freies Rennen')}${btn('garage', 'Garage')}${btn('slots', 'Spielstände')}${btn('options', 'Optionen')}${btn('help', 'Steuerung')}</div>
        <p class="note">Platz ${app.slot} · ${totalMedals(p)} Medaillenpunkte · ${p.credits} Funken${app.storageBroken() ? '<br><b>Speichern ist in diesem Browser blockiert.</b> Der Stand geht beim Schließen verloren.' : ''}</p>`, 'home');
    },
    campaign() {
      const p = app.progress, next = nextEvent(p);
      const chapters = CHAPTERS.map((c) => {
        const list = EVENTS.filter((e) => e.chapter === c.id), open = isUnlocked(p, list[0].id);
        return `<div class="chapter ${open ? '' : 'locked'}"><h3>Kapitel ${c.id}: ${c.title}</h3><p>${open ? c.text : 'Noch verschlossen.'}</p>${open ? list.map((e) => {
          const un = isUnlocked(p, e.id), m = p.medals[e.id] || 0;
          return btn('brief:' + e.id, `<b>${e.title}</b><small>${MODE_NAMES[e.mode]} · ${trackName(e.track)}</small>${un ? stars(m) : '<span class="medal">gesperrt</span>'}`, 'event' + (e.boss ? ' boss' : '') + (next && next.id === e.id ? ' next' : ''), (un ? '' : 'disabled') + (next && next.id === e.id ? ' data-first' : '') + ` data-id="${e.id}"`);
        }).join('') : ''}</div>`;
      }).join('');
      panel('campaign', head('Kampagne', btn('garage', 'Garage', 'small')) + (p.finished ? '<p class="win">Der Kern ist offen. Alle Rennen bleiben für Gold-Medaillen befahrbar.</p>' : '') + chapters, 'wide');
      if (app.wantsFocus()) { const n = box.querySelector('.event.next'); if (n) n.scrollIntoView({ block: 'center' }); }
    },
    brief(id) {
      const e = EVENTS.find((x) => x.id === id), p = app.progress, m = p.medals[id] || 0;
      const goal = e.mode === 'time' ? `Gold ${fmtTime(e.times[0])} · Silber ${fmtTime(e.times[1])} · Bronze ${fmtTime(e.times[2])}`
        : e.mode === 'duel' ? 'Schlage den Rivalen. Je größer der Vorsprung, desto besser die Medaille.'
        : e.mode === 'chase' ? `Bringe die Schildanzeige des Ziels auf null (Rammen oder Lichtspur), in ${e.limit} Sekunden. Lass es nicht entkommen.`
        : e.mode === 'elim' ? `Alle ${e.every} Sekunden fliegt der Letzte raus. Platz 1 bis 3 bringt eine Medaille.`
        : e.mode === 'arena' ? 'Bleib übrig. Platz 1 ist Gold, Platz 2 nach mindestens 12 Sekunden Silber.' : `${e.laps} Runden. Platz 1 bis 3 bringt eine Medaille.`;
      const foes = (e.foes || []).map(([c]) => `<li style="--c:${CHARACTERS[c].color}">${CHARACTERS[c].name}<small>${CHARACTERS[c].role}</small></li>`).join('');
      panel('brief', head(e.title) + `<p class="tag">${MODE_NAMES[e.mode]} · ${trackName(e.track)}</p><p>${goal}</p>${foes ? `<ul class="foes">${foes}</ul>` : ''}<p>Deine Medaille: ${stars(m)}</p>
        ${btn('start:' + id, 'Zum Start', 'primary', 'data-first')}<div class="menu2">${e.intro ? btn('talk:' + id, 'Gespräch ansehen') : ''}${btn('garage', 'Garage')}</div>`);
    },
    free(sel) {
      const open = unlockedTracks(app.progress);
      const arena = sel.mode === 'arena';
      const list = TRACKS.filter((t) => !!t.arena === arena);
      if (!list.some((t) => t.id === sel.track && open.has(t.id))) sel.track = (list.find((t) => open.has(t.id)) || list[0]).id;
      const t = TRACKS.find((x) => x.id === sel.track), best = app.progress.times[timeKey(sel.track)];
      panel('free', head('Freies Rennen') + `<h3>Modus</h3><div class="chips">${FREE_MODES.map((m) => btn('fmode:' + m, MODE_NAMES[m], sel.mode === m ? 'on' : '')).join('')}</div>
        <h3>Strecke</h3><div class="chips">${list.map((x) => btn('ftrack:' + x.id, open.has(x.id) ? x.name : x.name + ' (gesperrt)', sel.track === x.id ? 'on' : '', open.has(x.id) ? '' : 'disabled')).join('')}</div>
        <p>${t.info}${sel.mode === 'time' && best ? `<br>Deine Bestzeit: <b>${fmtTime(best)}</b>` : ''}</p>
        ${sel.mode === 'race' || sel.mode === 'elim' ? `<h3>Gegner</h3><div class="chips">${[1, 3, 5].map((n) => btn('fcount:' + n, String(n), sel.count === n ? 'on' : '')).join('')}</div>` : ''}
        ${btn('fstart', 'Losfahren', 'primary', 'data-first')}<p class="note">Strecken werden durch die Kampagne freigeschaltet. Schwierigkeit: ${DIFFICULTY[app.settings.difficulty].name} (in den Optionen).</p>`, 'wide');
    },
    garage() {
      const p = app.progress, s = playerStats(p.upgrades), medals = totalMedals(p);
      panel('garage', head('Garage') + `<p class="tag">${p.credits} Funken</p>
        <div class="upgrades">${UPGRADES.map((u) => { const l = p.upgrades[u.id] || 0; return `<div class="up"><div><b>${u.name}</b><small>${u.text}</small><span class="pips">${Array.from({ length: MAX_LEVEL }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</span></div>${l >= MAX_LEVEL ? '<span class="max">voll</span>' : btn('buy:' + u.id, `Stufe ${l + 1}<small>${COSTS[l]} Funken</small>`, '', p.credits >= COSTS[l] ? '' : 'disabled')}</div>`; }).join('')}</div>
        <p class="stats">Spitze ${Math.round(s.top * 3.6)} km/h · mit Nitro ${Math.round((s.top + s.boost) * 3.6)} km/h · Beschleunigung ${Math.round(s.accel)} · Haftung ${Math.round(s.grip)} · Energie ${s.energyMax}</p>
        <h3>Lichtfarbe</h3><div class="chips">${COLORS.map((c) => btn('color:' + c.id, `<i style="background:${c.hex}"></i>${c.name}${medals < c.medals ? ` (${c.medals} Punkte)` : ''}`, 'swatch' + (p.color === c.id ? ' on' : ''), medals < c.medals ? 'disabled' : '')).join('')}</div>`, 'wide');
    },
    slots(note = '') {
      const rows = Array.from({ length: SLOTS }, (_, i) => {
        const n = i + 1, s = app.store.slot(n), d = s.data;
        const text = s.state === 'ok' ? `${totalMedals(d)} Medaillenpunkte · ${d.credits} Funken${d.finished ? ' · durchgespielt' : ''}` : s.state === 'damaged' ? 'beschädigt (wird beim Wählen gesichert und neu begonnen)' : 'leer';
        return `<div class="slot ${n === app.slot ? 'on' : ''}"><div><b>Platz ${n}</b><small>${text}</small></div>${btn('use:' + n, n === app.slot ? 'aktiv' : 'Wählen', 'small', n === app.slot ? 'disabled' : '')}${btn('erase:' + n, 'Löschen', 'small danger', s.state === 'empty' ? 'disabled' : '')}</div>`;
      }).join('');
      panel('slots', head('Spielstände') + rows + `<h3>Sichern und übertragen</h3><div class="menu2">${btn('export', 'Aktiven Platz exportieren')}${btn('import', 'In aktiven Platz importieren')}</div>
        <textarea id="transfer" rows="4" spellcheck="false" placeholder="Hier erscheint der Export. Zum Importieren den Text hier einfügen." aria-label="Spielstand als Text"></textarea><p class="note" id="slotNote" role="status">${esc(note)}</p>`, 'wide');
    },
    options() {
      const s = app.settings, a = app.audio;
      const row = (label, action, value) => `<div class="opt"><span>${label}</span>${btn(action, value)}</div>`;
      panel('options', head('Optionen') + row('Ton (nur bei Ereignissen)', 'opt:sound', a.enabled() ? 'an' : 'aus') + row('Motorton', 'opt:engine', a.engineEnabled() ? 'an' : 'aus')
        + row('Grafik', 'opt:quality', { auto: 'Auto', low: 'Niedrig', medium: 'Mittel', high: 'Hoch' }[s.quality]) + row('Gas-Automatik (Handy)', 'opt:autogas', s.autogas ? 'an' : 'aus')
        + row('Kamerawackeln', 'opt:shake', s.shake ? 'an' : 'aus') + row('Kamera', 'opt:camera', ['Verfolger', 'Weit', 'Tief'][s.camera]) + row('Schwierigkeit', 'opt:difficulty', DIFFICULTY[s.difficulty].name));
    },
    help() { panel('help', head('Steuerung') + HELP, 'wide'); },
    pause() {
      const r = app.race;
      panel('pause', `<h2>Pause</h2><p class="tag">${MODE_NAMES[r.mode]} · ${r.track.name}</p>${btn('resume', 'Weiter', 'primary', 'data-first')}
        <div class="menu2">${btn('restart', 'Neu starten')}${r.track.arena ? '' : btn('reset', 'Auf die Bahn zurücksetzen')}${btn('options', 'Optionen')}${btn('help', 'Steuerung')}</div>${btn('quit', 'Abbrechen', 'ghost')}`, 'dim');
    },
    result(info) {
      const { result: r, reward, event, board, record } = info;
      const title = r.mode === 'time' ? (r.won ? 'Zeit geschafft' : 'Zu langsam') : r.won ? (r.place === 1 ? 'Sieg!' : r.place + '. Platz') : r.reason === 'entkommen' ? 'Entkommen' : r.reason === 'zeit' ? 'Zeit abgelaufen' : r.reason === 'raus' ? 'Ausgeschieden' : r.place + '. Platz';
      const nxt = event && reward && reward.medal ? EVENTS[EVENTS.findIndex((e) => e.id === event.id) + 1] : null;
      panel('result', `<h2 class="${r.won ? 'win' : 'lose'}">${title}</h2>
        ${r.medal ? `<p class="big">${stars(r.medal)}</p>` : '<p>Keine Medaille.</p>'}
        <p>Zeit ${fmtTime(r.time)}${r.best ? ' · beste Runde ' + fmtTime(r.best) : ''}${record ? ' · <b>neue Bestzeit</b>' : ''}<br>Wandtreffer ${r.hits} · Gegner mit Spur erwischt ${r.kills}</p>
        ${board ? `<ol class="board">${board.map((c) => `<li class="${c.me ? 'me' : ''}" style="--c:${c.color}">${esc(c.name)}</li>`).join('')}</ol>` : ''}
        ${reward ? `<p class="tag">+${reward.credits} Funken</p>` : ''}
        ${nxt ? btn('brief:' + nxt.id, 'Weiter: ' + nxt.title, 'primary', 'data-first') : ''}
        <div class="menu2">${btn('restart', r.won ? 'Noch einmal' : 'Neuer Versuch', nxt ? '' : 'primary', nxt ? '' : 'data-first')}${event ? btn('garage', 'Garage') + btn('campaign', 'Kampagne') : btn('free', 'Freies Rennen')}${btn('quit', 'Hauptmenü')}</div>`, 'dim');
    }
  };

  // Gespräch: Zeile für Zeile, überspringbar
  function talk(lines, done) {
    dialog = { lines, i: 0, done };
    renderTalk();
  }
  function renderTalk() {
    const [who, text] = dialog.lines[dialog.i], c = CHARACTERS[who];
    panel('talk', `<div class="talk" style="--c:${c.color}"><div class="face">${esc(c.name.split(' ').map((w) => w[0]).join('').slice(0, 2))}</div><div><b>${c.name}</b><small>${c.role === 'du' ? 'das bist du' : c.role}</small></div></div>
      <p class="line">${text}</p><div class="menu2">${btn('next', dialog.i < dialog.lines.length - 1 ? 'Weiter' : 'Fertig', 'primary', 'data-first')}${btn('skip', 'Überspringen', 'ghost')}</div>`, 'talksheet');
  }
  function advance(skip) {
    if (!dialog) return;
    if (!skip && dialog.i < dialog.lines.length - 1) { dialog.i++; renderTalk(); return; }
    const d = dialog.done; dialog = null; d();
  }

  box.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-do]'); if (!b || b.disabled) return;
    const [action, arg] = b.dataset.do.split(':');
    app.do(action, arg, b);
  });

  return {
    // Argument merken, damit „Zurück“ dieselbe Seite wieder aufbauen kann
    show(name, arg) { this.lastArg = arg; screens[name](arg); },
    hide() { box.hidden = true; box.innerHTML = ''; current = ''; },
    talk, advance,
    get current() { return current; },
    stack,
    note(text) { const n = box.querySelector('#slotNote'); if (n) n.textContent = text; },
    // Auswahl mit Pfeiltasten und Steuerkreuz
    nav(dir) {
      const list = [...box.querySelectorAll('button:not([disabled]), textarea, summary')];
      if (!list.length) return;
      let i = list.indexOf(document.activeElement);
      if (dir === 'ok') { if (i >= 0) list[i].click(); else list[0].focus(); return; }
      i = i < 0 ? 0 : (i + (dir === 'up' || dir === 'left' ? -1 : 1) + list.length) % list.length;
      list[i].focus(); list[i].scrollIntoView({ block: 'nearest' });
    }
  };
}
