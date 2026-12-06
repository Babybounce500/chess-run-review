// Album (Postkarten, Outfits, Fahrzeuge, Spenden) und Garderobe als Tafeln der Pause. Bilder werden gemalt (albumart.js).
import { CARDS, ALBUM_REWARD, cardsOf } from '../shops.js';
import { OUTFITS, OUTFIT_IDS, lookFor } from '../content/outfits.js';
import { TARGETS, TARGET_IDS, RANKS, rankOf, nextRank } from '../content/donations.js';
import { VEHICLES } from '../story/engine.js';
import { drawCard, drawOutfit, ART_W, ART_H } from './albumart.js';

const h = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const button = (txt, fn, cls = '') => { const b = h('button', cls, txt); b.type = 'button'; b.onclick = fn; return b; };
const CITY = { nb: 'Neon Bay', kh: 'Kronhafen', so: 'Sol Seco' };
const TABS = [['cards', 'Postkarten'], ['outfits', 'Outfits'], ['vehicles', 'Fahrzeuge'], ['donations', 'Spenden']];
const ui = { tab: 'cards', big: null };       // gemerkt, solange die Seite offen ist
export const albumUi = ui;

const bar = (value, max, label) => {
  const wrap = h('div', 'meter'), fill = h('i'); fill.style.width = Math.round(Math.max(0, Math.min(1, max ? value / max : 0)) * 100) + '%';
  wrap.append(fill); wrap.setAttribute('role', 'img'); wrap.setAttribute('aria-label', label); return wrap;
};

function cardsTab(box, ctx, s) {
  const have = new Set(cardsOf(s));
  if (ui.big && CARDS[ui.big] && have.has(ui.big)) {
    const c = h('canvas', 'artbig'); c.width = ART_W * 3; c.height = ART_H * 3; drawCard(c, ui.big);
    box.append(c, h('p', 'lead', CARDS[ui.big]), h('p', 'stats', CITY[ui.big.slice(0, 2)] + ' · Postkarte ' + ui.big.slice(3)), button('Zurück zum Album', () => { ui.big = null; ctx.refresh(); }));
    return;
  }
  ui.big = null;
  box.appendChild(h('p', 'stats', 'Postkarten ' + have.size + ' von ' + Object.keys(CARDS).length + (s.album ? ' · Album komplett' : ' · Das vollständige Album bringt ' + ALBUM_REWARD + ' Geld') + '. Tippe auf eine Karte für die Großansicht.'));
  for (const city of ['nb', 'kh', 'so']) {
    box.appendChild(h('h3', '', CITY[city]));
    const grid = h('div', 'artgrid');
    for (const id of Object.keys(CARDS).filter((c) => c.startsWith(city))) {
      const known = have.has(id), t = h('button', 'tile' + (known ? '' : ' lock')); t.type = 'button'; t.dataset.card = id;
      const c = h('canvas'); c.width = ART_W; c.height = ART_H; drawCard(c, id, known);
      t.append(c, h('small', '', known ? CARDS[id] : '???'));
      t.onclick = () => { if (known) { ui.big = id; ctx.refresh(); } };
      t.setAttribute('aria-label', known ? 'Postkarte ' + CARDS[id] + ' ansehen' : 'Noch nicht gefunden');
      grid.appendChild(t);
    }
    box.appendChild(grid);
  }
}

// Kleiderschrank: schematische Figur je Outfit, Anziehen per Knopf
export function outfitGrid(box, ctx, s) {
  const owned = new Set(['standard', ...(s.outfits || [])]), grid = h('div', 'artgrid outfits');
  for (const id of ['standard', ...OUTFIT_IDS]) {
    const o = OUTFITS[id], has = owned.has(id), worn = (s.outfit || 'standard') === id, t = h('div', 'tile' + (has ? '' : ' lock') + (worn ? ' worn' : '')); t.dataset.outfit = id;
    const c = h('canvas'); c.width = 200; c.height = 240; drawOutfit(c, lookFor(id), has); c.style.aspectRatio = '5 / 6';
    t.append(c, h('b', '', has ? o.name : '???'), h('small', '', has ? (worn ? 'getragen' : o.note) : 'in den Kleiderläden · ab ' + o.price + ' Geld'));
    if (has && !worn && ctx.wear) t.appendChild(button('Anziehen', () => { ctx.wear(id); ctx.refresh(); }));
    grid.appendChild(t);
  }
  box.appendChild(grid);
}
function outfitsTab(box, ctx, s) {
  box.appendChild(h('p', 'stats', 'Outfits ' + (1 + (s.outfits || []).length) + ' von ' + (1 + OUTFIT_IDS.length) + '. Gekauft wird in der Boutique, im Streetwear-Laden und in der Wüstenschneiderei.'));
  outfitGrid(box, ctx, s);
}
function vehiclesTab(box, ctx, s) {
  const list = (Array.isArray(s.owned) ? s.owned : []).filter((v) => VEHICLES[v]);
  box.appendChild(h('p', 'stats', list.length ? 'Deine eigenen Fahrzeuge (' + list.length + ').' : 'Noch kein eigenes Fahrzeug gekauft. Fahrzeuge gibt es im Autohaus.'));
  for (const id of list) { const row = h('div', 'row'), label = h('span', ''); label.append(h('b', '', VEHICLES[id].name), h('small', '', (VEHICLES[id].note || '') + (s.vehicle === id ? ' · fährst du gerade' : ''))); row.appendChild(label); box.appendChild(row); }
}
function donationsTab(box, ctx, s) {
  const total = s.donatedTotal || 0, rank = rankOf(total), next = nextRank(total);
  box.appendChild(h('p', 'lead', 'Wohltäter-Fortschritt · ' + rank.title));
  box.appendChild(h('p', 'stats', 'Insgesamt gespendet: ' + total + ' Geld' + (next ? ' · nächste Stufe „' + next.title + '“ ab ' + next.at + ' Geld' : ' · höchste Stufe erreicht')));
  box.appendChild(bar(total - rank.at, next ? next.at - rank.at : 1, 'Fortschritt zur nächsten Stufe'));
  const med = RANKS.find((r) => r.keepsake);
  box.appendChild(h('p', 'stats', 'Erinnerungsstück: ' + (s.keepsakes.includes(med.keepsake) ? med.keepsake + ' (erhalten)' : med.keepsake + ' ab ' + med.at + ' Geld')));
  box.appendChild(h('h3', '', 'Ziele'));
  for (const id of TARGET_IDS) {
    const t = TARGETS[id], given = (s.donations || {})[id] || 0, row = h('div', 'row'), label = h('span', '');
    const state = t.goal ? (given >= t.goal ? 'Ziel erreicht' : given + ' von ' + t.goal + ' Geld') : given + ' Geld gespendet';
    label.append(h('b', '', t.name), h('small', '', t.desc + ' · ' + state));
    if (t.goal) label.appendChild(bar(given, t.goal, t.name + ' Fortschritt'));
    row.appendChild(label); box.appendChild(row);
  }
  box.appendChild(h('h3', '', 'Stufen'));
  for (const r of RANKS.slice(1)) { const row = h('div', 'row'); row.append(h('span', '', r.title + (r.keepsake ? ' · ' + r.keepsake : '')), h('span', '', total >= r.at ? '✓' : 'ab ' + r.at)); box.appendChild(row); }
}

export function albumPanel(ctx) {
  return (box) => {
    const s = ctx.state().story;
    const tabs = h('div', 'tabs');
    for (const [id, name] of TABS) { const b = button(name, () => { ui.tab = id; ui.big = null; ctx.refresh(); }, id === ui.tab ? 'on' : ''); b.dataset.tab = id; b.setAttribute('aria-pressed', String(id === ui.tab)); tabs.appendChild(b); }
    box.appendChild(tabs);
    const kind = { cards: ['card', 'Postkarten'], outfits: ['outfit', 'Outfits'], vehicles: ['vehicle', 'Fahrzeuge'] }[ui.tab];
    if (kind && ctx.online) { const ob = button(kind[1] + ' bestellen', () => ctx.online(kind[0])); ob.id = 'orderCard'; box.appendChild(ob); }
    ({ cards: cardsTab, outfits: outfitsTab, vehicles: vehiclesTab, donations: donationsTab }[ui.tab] || cardsTab)(box, ctx, s);
  };
}

// Garderobe: nur die Outfits, mit Vorschau
export function wardrobePanel(ctx) {
  return (box) => {
    const s = ctx.state().story, worn = OUTFITS[s.outfit] || OUTFITS.standard;
    box.appendChild(h('p', 'lead', 'Garderobe · du trägst: ' + worn.name));
    box.appendChild(h('p', 'stats', (s.outfits || []).length ? 'Wähle ein Outfit. Kleidung kaufst du in der Boutique, im Streetwear-Laden und in der Wüstenschneiderei.' : 'Noch keine neuen Kleider. Kleiderläden gibt es in jeder Stadt.'));
    outfitGrid(box, ctx, s);
    if (ctx.online) { const ob = button('Outfits bestellen', () => ctx.online('outfit')); ob.id = 'orderOutfit'; box.appendChild(ob); }
    if (ctx.album) box.appendChild(button('Album öffnen', () => ctx.album()));
  };
}
