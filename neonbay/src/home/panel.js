// Tafeln für die Wohnung: Schlüssel kaufen, Wohnungsmappe (Überblick), einzelnes Möbel. Das Gerüst (Tafel mit Titel) liefert die Hülle.
import { CATALOG, SLOTS, LEVELS, KEY_PRICE_FIRST } from './catalog.js';
import { homeOf, slotInfo, nextLevel, keyPrice } from './state.js';

const h = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const button = (txt, fn, cls = '') => { const b = h('button', cls, txt); b.type = 'button'; b.onclick = fn; return b; };
const row = (title, note, right) => { const r = h('div', 'row'), l = h('span', ''); l.append(h('b', '', title), h('small', '', note)); r.append(l); if (right) r.append(right); return r; };

// Schlüssel: ctx { state(), city, house, said(), buy(), leave() }
export function keyPanel(ctx) {
  return (box) => {
    const s = ctx.state().story, price = keyPrice(s), first = !homeOf(s).has;
    box.appendChild(h('p', 'lead', first ? 'Eine Wohnung für Juno' : 'Zweitwohnung in dieser Stadt'));
    box.appendChild(h('p', 'stats', ctx.house + ' · ' + (first ? 'Einzimmerwohnung, leer, mit Blick aufs Wasser. Einmal bezahlen, danach gehört sie dir: Möbel kaufen, aufrüsten, ausbauen.' : 'Deine Möbel kommen mit der Fähre mit. Auch hier gehört dir alles, was du dir eingerichtet hast.')));
    box.appendChild(h('p', 'stats', 'Geld ' + s.money));
    if (ctx.said()) box.appendChild(h('p', 'lead', ctx.said()));
    const b = button('Schlüssel kaufen · ' + price + ' Geld', () => ctx.buy()); b.disabled = s.money < price; box.appendChild(b);
    box.appendChild(button('Später', () => ctx.leave()));
  };
}

// Wohnungsmappe / Möbel: ctx { state(), slot() ('plan' oder Platz), said(), buy(slotId), level(), open(slotOrPlan), close() }
export function homePanel(ctx) {
  return (box) => {
    const s = ctx.state().story, hm = homeOf(s), slotId = ctx.slot();
    if (ctx.said()) box.appendChild(h('p', 'lead', ctx.said()));
    if (slotId !== 'plan') {
      const info = slotInfo(s, slotId); if (!info) return;
      box.appendChild(h('p', 'lead', info.cat.name + (info.placed ? ' · ' + info.cat.tiers[info.tier - 1].name : ' · noch leer')));
      box.appendChild(h('p', 'stats', 'Geld ' + s.money));
      info.cat.tiers.forEach((t, i) => {
        const have = info.tier >= i + 1, nextOne = info.tier === i, r = row('Stufe ' + (i + 1) + ': ' + t.name, have ? (info.tier === i + 1 ? 'steht bei dir' : 'schon überholt') : nextOne ? 'als Nächstes' : 'erst die Stufe davor', nextOne ? (() => { const b = button(t.price + ' Geld', () => ctx.buy(slotId)); b.disabled = s.money < t.price; return b; })() : h('span', '', have ? '✓' : '○'));
        box.appendChild(r);
      });
      box.appendChild(button('Zur Mappe', () => ctx.open('plan'))); box.appendChild(button('Zurück in die Wohnung', () => ctx.close()));
      return;
    }
    const lv = LEVELS[hm.level], nx = nextLevel(s);
    box.appendChild(h('p', 'lead', 'Wohnungsmappe · ' + lv.name));
    box.appendChild(h('p', 'stats', 'Geld ' + s.money + ' · Wohnungen: ' + hm.keys.length + ' (Hausrat reist per Fähre mit)'));
    if (nx) { const b = button(nx.price + ' Geld', () => ctx.buy('level')); b.disabled = s.money < nx.price; box.appendChild(row('Ausbau: ' + nx.name, 'Mehr Platz und neue Plätze für Möbel', b)); }
    else box.appendChild(row('Ausbau abgeschlossen', 'Ein Dachloft über der Bucht. Größer geht es nicht.'));
    for (const slot of SLOTS) {
      const info = slotInfo(s, slot.id);
      if (info.locked) { box.appendChild(row(info.cat.name, 'ab ' + LEVELS[slot.level].name, h('span', '', '🔒'))); continue; }
      const label = info.next ? button(info.nextPrice + ' Geld', () => ctx.buy(slot.id)) : h('span', '', '✓ fertig');
      if (info.next) label.disabled = s.money < info.nextPrice;
      box.appendChild(row(info.cat.name, info.placed ? 'Stufe ' + info.tier + ' · ' + info.cat.tiers[info.tier - 1].name + (info.next ? ' → ' + info.next.name : '') : 'noch leer → ' + info.next.name, label));
    }
    box.appendChild(button('Zurück in die Wohnung', () => ctx.close()));
  };
}
export { KEY_PRICE_FIRST };
