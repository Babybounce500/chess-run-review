// Oberfläche der Karriere: Auftritte und Werkstatt. Liest und ändert nur das Profil.
import { EVENTS, UPGRADES, UPGRADE_COST, LOOKS, RIVALS, unlocked, starCount, targetText, buyUpgrade, buyLook } from '../sim/career.js';
import { PARKS } from '../sim/park.js';

const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
export const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

export function buildCareer(target, profile, { tab, onTab, onStart, onChange }) {
  const head = el('p', starCount(profile) + ' von 27 Sternen · ' + profile.credits + ' Funken', 'wallet');
  const tabs = el('div', undefined, 'row');
  for (const [id, name] of [['events', 'Auftritte'], ['shop', 'Werkstatt']]) { const b = el('button', name); b.type = 'button'; b.dataset.tab = id; b.setAttribute('aria-pressed', String(tab === id)); b.onclick = () => onTab(id); tabs.appendChild(b); }
  const body = el('div', undefined, 'careerBody');
  if (tab === 'events') {
    let park = '';
    for (const e of EVENTS) {
      if (e.park !== park) { park = e.park; body.appendChild(el('h3', PARKS[park].name + (PARKS[park].sport === 'snow' ? ' · Snowboard' : ''))); }
      const open = unlocked(profile, e.id), b = el('button', undefined, 'event'); b.type = 'button'; b.dataset.event = e.id; b.disabled = !open;
      b.append(el('b', e.title + (e.rival ? ' · gegen ' + RIVALS[e.rival] : '')), el('span', stars(profile.stars[e.id] || 0), 'stars'), el('small', open ? e.text + ' ' + targetText(e) : 'Erst den Auftritt davor mit einem Stern schaffen.'));
      b.onclick = () => onStart(e.id); body.appendChild(b);
    }
  } else {
    body.appendChild(el('h3', 'Werte (nur in der Karriere)'));
    for (const u of UPGRADES) {
      const level = profile.upgrades[u.id], b = el('button', undefined, 'event'); b.type = 'button'; b.dataset.upgrade = u.id; b.disabled = level >= 3 || profile.credits < UPGRADE_COST[level];
      b.append(el('b', u.name + ' ' + '●'.repeat(level) + '○'.repeat(3 - level)), el('span', level >= 3 ? 'voll' : UPGRADE_COST[level] + ' Funken', 'stars'), el('small', u.text));
      b.onclick = () => { if (buyUpgrade(profile, u.id)) onChange(); }; body.appendChild(b);
    }
    for (const [kind, title] of [['outfit', 'Kleidung'], ['deck', 'Brett']]) {
      body.appendChild(el('h3', title)); const grid = el('div', undefined, 'looks');
      for (const item of LOOKS[kind]) {
        const own = profile.owned[item.id], b = el('button', undefined); b.type = 'button'; b.dataset.look = item.id; b.disabled = !own && profile.credits < item.cost; b.setAttribute('aria-pressed', String(profile[kind] === item.id));
        const dot = el('i'); dot.style.background = item.color === null ? 'linear-gradient(135deg,#1fe0c8,#ffc23c)' : '#' + item.color.toString(16).padStart(6, '0'); b.append(dot, el('span', item.name), el('small', own ? (profile[kind] === item.id ? 'an' : 'gehört dir') : item.cost + ' Funken'));
        b.onclick = () => { if (buyLook(profile, kind, item.id)) onChange(); }; grid.appendChild(b);
      }
      body.appendChild(grid);
    }
  }
  target.replaceChildren(head, tabs, body);
}
