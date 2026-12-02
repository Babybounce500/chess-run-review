// Listen im Menü und in der Pause: Aufgaben, Werkstatt, Spielstände samt Export und Import.
import { MAIN, SIDE, RACES, CHAPTERS, VEHICLES, PAINTS, chapterOf, nextMain, isOpen, vehiclesOf, questById } from '../story/engine.js';
import { endingOf, ENDINGS } from '../content/missions.js';
import { CHARACTERS } from '../content/characters.js';
import { MEDALS } from '../story/race.js';
import { SLOTS } from '../save.js';
import { CITIES } from '../cities/index.js';

const h = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const button = (txt, fn, cls = '') => { const b = h('button', cls, txt); b.type = 'button'; b.onclick = fn; return b; };
// Knopf mit Rückfrage: erst beim zweiten Druck wird gehandelt
const sure = (txt, question, fn, cls) => { const b = button(txt, () => { if (b.dataset.sure) return fn(); b.dataset.sure = '1'; b.textContent = question; }, cls); return b; };

// ctx: { state(), replay(id), track(id), abort(), restart(), vehicle(type), paint(id), refresh() }
export function tasksPanel(ctx) {
  return (box) => {
    const st = ctx.state(), s = st.story, ch = chapterOf(s), m = nextMain(s);
    if (st.city && st.city !== 'neonbay') {
      const city = CITIES[st.city];
      box.appendChild(h('p', 'lead', city ? city.name + ' · freie Fahrt' : 'Freie Fahrt'));
      box.appendChild(h('p', 'stats', 'Die Neon-Bay-Geschichte und ihre Missionen sind nur in Neon Bay verfügbar. Die Straßen dieser Stadt sind offen zum Erkunden.'));
      return;
    }
    box.appendChild(h('p', 'lead', m ? 'Kapitel ' + ch + ': ' + CHAPTERS[ch].title + ' · ' + CHAPTERS[ch].mood : 'Geschichte abgeschlossen: ' + ENDINGS[s.ending || endingOf(s)]));
    box.appendChild(h('p', 'stats', 'Vertrauen im Viertel ' + Math.round(s.trust) + ' / 100 · Geld ' + s.money + (s.keepsakes.length ? ' · ' + s.keepsakes.join(', ') : '')));
    if (st.quest) {
      const q = questById(st.quest.id), row = h('div', 'row now');
      row.append(h('span', '', 'Läuft: ' + q.title), button('Neu starten', () => ctx.restart()), sure('Abbrechen', 'Wirklich?', () => ctx.abort()));
      box.appendChild(row);
    }
    const section = (title, list, note) => {
      box.appendChild(h('h3', '', title));
      if (note) box.appendChild(h('p', 'stats', note));
      for (const q of list) {
        const open = isOpen(s, q), done = !!s.done[q.id], best = s.best[q.id], row = h('div', 'row');
        const label = h('span', '');
        label.append(h('b', '', q.no + ' ' + (open || done ? q.title : '???')), h('small', '', done ? 'erledigt' + (best ? ' · ' + MEDALS[best.medal] + ' · ' + best.time.toFixed(1) + ' s' : '') : open ? 'bei ' + CHARACTERS[q.giver].name + (best ? ' · Bestzeit ' + best.time.toFixed(1) + ' s' : '') : 'ab Kapitel ' + q.chapter));
        row.appendChild(label); row.dataset.id = q.id;
        if (!st.quest && (done || (q.race && open))) row.appendChild(button(done ? 'Wiederholen' : 'Starten', () => ctx.replay(q.id)));
        else if (!st.quest && open) row.appendChild(button(s.track === q.id ? '◉ Ziel' : 'Ziel zeigen', () => { ctx.track(q.id); ctx.refresh(); }));
        box.appendChild(row);
      }
    };
    const races = RACES.filter((r) => !r.hidden).map((r) => ({ ...questById(r.id) }));
    section('Hauptaufgaben', MAIN.filter((q) => q.chapter <= ch), m ? '' : 'Alle 15 erledigt.');
    section('Nebenaufgaben', SIDE);
    section('Benefizrennen', races);
  };
}

export function citiesPanel(ctx) {
  return (box) => {
    box.appendChild(h('p', 'lead', ctx.blocked ? 'Während einer Aufgabe oder mit geliehenem Wagen ist die Fähre gesperrt.' : 'Wähle eine Stadt. Dein Stand in der aktuellen Stadt wird zuerst gespeichert.'));
    for (const city of Object.values(CITIES)) {
      const row = h('div', 'row'), label = h('span', '');
      label.append(h('b', '', city.name), h('small', '', city.description));
      row.appendChild(label);
      const current = city.id === ctx.city;
      const b = button(current ? 'Hier' : 'Mitnehmen', () => ctx.select(city.id));
      b.disabled = current || ctx.blocked;
      row.appendChild(b); box.appendChild(row);
    }
  };
}

export function jobsPanel(ctx) {
  return (box) => {
    const state = ctx.state();
    if (state.city === 'neonbay') {
      box.appendChild(h('p', 'lead', 'Taxi- und Lieferaufträge gibt es in Kronhafen und Sol Seco. In Sol Seco wartet zusätzlich ein Wüstenrennen.'));
      return;
    }
    if (state.job) {
      const job = state.job;
      const title = job.kind === 'taxi' ? 'Taxifahrt läuft' : job.kind === 'race' ? 'Wüstenrennen · Tor ' + (job.index + 1) + ' von ' + job.stops.length : 'Lieferung ' + (job.index + 1) + ' von ' + job.stops.length;
      box.appendChild(h('p', 'lead', title));
      box.appendChild(h('p', 'stats', Math.ceil(job.left) + ' Sekunden · ' + (job.kind === 'race' ? 'Strafabzug ' : 'Trinkgeldabzug ') + job.penalty + ' · Serie ' + (state.jobsStreak || 0)));
      box.appendChild(button('Auftrag abbrechen', () => ctx.cancel()));
    } else {
      box.appendChild(h('p', 'lead', 'Nimm einen Auftrag an. Zeit und sauberes Fahren beeinflussen den Lohn.'));
      box.appendChild(button('Taxifahrt starten', () => ctx.start('taxi'), 'primary'));
      box.appendChild(button('Lieferung starten', () => ctx.start('delivery'), 'primary'));
      if (state.city === 'solseco') box.appendChild(button('Wüstenrennen starten', () => ctx.start('race')));
    }
  };
}

export function garagePanel(ctx) {
  return (box) => {
    const st = ctx.state(), s = st.story, locked = !!st.quest || !!st.car.borrowed;
    if (locked) box.appendChild(h('p', 'lead', 'Während einer Aufgabe oder mit geliehenem Wagen nicht möglich.'));
    box.appendChild(h('h3', '', 'Fahrzeug'));
    const open = vehiclesOf(s);
    for (const [id, v] of Object.entries(VEHICLES)) {
      const row = h('div', 'row'), label = h('span', ''); label.append(h('b', '', open.includes(id) ? v.name : '???'), h('small', '', open.includes(id) ? v.note : 'ab Kapitel ' + v.chapter));
      row.appendChild(label); row.dataset.id = id;
      if (open.includes(id)) { const b = button(s.vehicle === id ? 'Gewählt' : 'Nehmen', () => { ctx.vehicle(id); ctx.refresh(); }); b.disabled = locked || s.vehicle === id; row.appendChild(b); }
      box.appendChild(row);
    }
    box.appendChild(h('h3', '', 'Lack · Geld ' + s.money));
    for (const [id, p] of Object.entries(PAINTS)) {
      const have = s.paints.includes(id), row = h('div', 'row'), label = h('span', '');
      const dot = h('i', 'dot'); dot.style.background = p.hex || '#ff7a2d';
      label.append(dot, h('b', '', p.name), h('small', '', have ? '' : p.price ? p.price + ' Geld' : 'Belohnung einer Nebenaufgabe'));
      row.appendChild(label); row.dataset.id = id;
      const b = button(s.paint === id ? 'Gewählt' : have ? 'Lackieren' : 'Kaufen', () => { ctx.paint(id); ctx.refresh(); }); b.disabled = s.paint === id || (!have && (!p.price || s.money < p.price)); row.appendChild(b);
      box.appendChild(row);
    }
  };
}

// ctx: { saves, playing(), saveTo(n), loadSlot(n), newGame(n), removeSlot(n), refresh(), message(text) }
export function slotsPanel(ctx) {
  return (box) => {
    const { saves } = ctx;
    if (!saves.works()) box.appendChild(h('p', 'warn', 'Dieses Gerät speichert gerade nicht (privates Fenster, gesperrter oder voller Speicher). Der Fortschritt geht beim Schließen verloren.'));
    for (let n = 1; n <= SLOTS; n++) {
      const i = saves.info(n), row = h('div', 'slot'); row.dataset.slot = n;
      const head = h('span', ''); head.append(h('b', '', 'Platz ' + n + (saves.slot() === n ? ' (aktiv)' : '')),
        h('small', '', i.empty ? 'leer' : i.broken ? 'beschädigt, nicht lesbar' : 'Kapitel ' + i.chapter + ' · ' + i.mission + ' · Vertrauen ' + i.trust + ' · Geld ' + i.money + (i.at ? ' · ' + new Date(i.at).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '')));
      row.appendChild(head);
      const bar = h('div', 'rowbar');
      if (!i.empty && !i.broken) bar.appendChild(button('Laden', () => ctx.loadSlot(n)));
      if (ctx.playing()) bar.appendChild(i.empty ? button('Hier speichern', () => ctx.saveTo(n)) : sure('Hier speichern', 'Überschreiben?', () => ctx.saveTo(n)));
      bar.appendChild(i.empty ? button('Neues Spiel', () => ctx.newGame(n)) : sure('Neues Spiel', 'Wirklich löschen?', () => ctx.newGame(n)));
      if (!i.empty) bar.appendChild(sure('Löschen', 'Sicher?', () => { ctx.removeSlot(n); ctx.refresh(); }));
      row.appendChild(bar); box.appendChild(row);
    }
    box.appendChild(h('h3', '', 'Auf ein anderes Gerät mitnehmen'));
    const area = h('textarea'); area.id = 'saveText'; area.rows = 4; area.spellcheck = false; area.placeholder = 'Spielstand-Text'; area.setAttribute('aria-label', 'Spielstand als Text');
    const msg = h('p', 'stats'); msg.id = 'saveMsg'; msg.setAttribute('role', 'status');
    const bar = h('div', 'rowbar');
    const exp = button('Aktiven Stand exportieren', () => {
      if (ctx.playing()) ctx.saveTo(saves.slot(), true);
      const t = saves.exportText(); if (!t) { msg.textContent = 'Platz ' + saves.slot() + ' enthält keinen lesbaren Stand.'; return; }
      area.value = t; area.select();
      let copied = false; try { if (navigator.clipboard) { navigator.clipboard.writeText(t).catch(() => {}); copied = true; } } catch (e) { /* von Hand kopieren */ }
      msg.textContent = copied ? 'Text steht im Feld und in der Zwischenablage.' : 'Text im Feld markieren und kopieren.';
    });
    exp.id = 'btnExport';
    bar.appendChild(exp);
    for (let n = 1; n <= SLOTS; n++) {
      const b = sure('In Platz ' + n + ' einlesen', saves.info(n).empty ? 'Einlesen?' : 'Überschreiben?', () => {
        const r = ctx.importTo(area.value, n);
        if (r.ok) { ctx.message('Spielstand in Platz ' + n + ' eingelesen.'); ctx.refresh(); } else msg.textContent = r.error;
        b.textContent = 'In Platz ' + n + ' einlesen'; delete b.dataset.sure;
      });
      b.dataset.import = n; bar.appendChild(b);
    }
    box.append(area, bar, msg);
  };
}
