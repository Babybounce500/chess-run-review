// Läden: Ladentür finden, Waren anzeigen, kaufen. Reine Logik ohne Oberfläche; Geld und Spielstand liegen in st.story / st.car.
import { SHOPS, CARDS, ALBUM_REWARD, DONATE } from './content/shops.js';
import { PAINTS } from './story/cars.js';
import { walkSpot, anchorPoint } from './places.js';
import { CHARACTERS } from './content/characters.js';

export { SHOPS, CARDS, ALBUM_REWARD, DONATE };
export const SHOP_RANGE = 2.6;
const cache = new WeakMap();

// Ladentüren dieser Stadt mit freier Stelle davor
export function shopsFor(world) {
  const city = world.city || 'neonbay';
  let list = cache.get(world);
  if (!list) {
    list = SHOPS.filter((s) => s.city === city && world.anchors && world.anchors[s.at[0].slice(1)]).map((s) => {
      const [anchor, dx, dz] = s.at, a = anchorPoint(world, anchor.slice(1), dx, dz), p = walkSpot(world, a.x, a.z);
      return { ...s, x: p.x, z: p.z };
    });
    cache.set(world, list);
  }
  return list;
}
export const shopById = (id) => SHOPS.find((s) => s.id === id) || null;
export function nearestShop(world, st, range = SHOP_RANGE) {
  let best = null, bd = range;
  for (const s of shopsFor(world)) { const d = Math.hypot(s.x - st.player.x, s.z - st.player.z); if (d < bd) { bd = d; best = s; } }
  return best;
}

export const cardsOf = (story) => (story.cards || []).filter((c) => CARDS[c]);
// Zeile einer Ware für die Anzeige: Name, Preis, Zustand
export function describe(story, car, item) {
  if (item.type === 'repair') return { name: 'Auto reparieren', note: car.damage > 1 ? 'Schaden ' + Math.round(car.damage) + ' %' : 'Dein Wagen ist heil', price: item.price, can: car.damage > 1 };
  if (item.type === 'card') { const have = (story.cards || []).includes(item.id); return { name: 'Postkarte: ' + CARDS[item.id], note: have ? 'schon im Album' : 'fürs Sammelalbum', price: item.price, can: !have }; }
  if (item.type === 'paint') { const p = PAINTS[item.id], have = story.paints.includes(item.id); return { name: 'Lack „' + p.name + '“', note: have ? 'gehört dir' : 'für deinen Wagen', price: p.price, can: !have }; }
  if (item.type === 'donate') { const left = DONATE.max - (story.donated || 0); return { name: 'Spende an die Wacht', note: left > 0 ? 'Vertrauen +' + DONATE.trust + ' (noch ' + left + '×)' : 'Die Wacht ist versorgt', price: DONATE.price, can: left > 0 }; }
  return { name: '?', note: '', price: 0, can: false };
}
export const owner = (shop) => (CHARACTERS[shop.owner] ? CHARACTERS[shop.owner].name : shop.owner);

// Kaufen: gibt { ok, text, event? } zurück. Alles oder nichts, nie ins Minus.
export function buy(world, st, shopId, index) {
  const shop = shopsFor(world).find((s) => s.id === shopId), s = st.story;
  if (!shop) return { ok: false, text: 'Diesen Laden gibt es hier nicht.' };
  if (Math.hypot(shop.x - st.player.x, shop.z - st.player.z) > SHOP_RANGE + 6 && st.mode === 'foot') return { ok: false, text: 'Du bist zu weit weg.' };
  const item = shop.items[index]; if (!item) return { ok: false, text: 'Das gibt es nicht.' };
  const d = describe(s, st.car, item);
  if (!d.can) return { ok: false, text: item.type === 'repair' ? 'Dein Wagen ist in Ordnung.' : item.type === 'donate' ? 'Die Wacht ist versorgt.' : 'Das hast du schon.' };
  if (s.money < d.price) return { ok: false, text: 'Dafür fehlen dir ' + (d.price - s.money) + ' Geld.' };
  s.money -= d.price;
  if (item.type === 'repair') { st.car.damage = 0; if (st.stash) st.stash.damage = 0; return { ok: true, text: 'Repariert. Der Wagen glänzt wieder.' }; }
  if (item.type === 'paint') { s.paints.push(item.id); s.paint = item.id; return { ok: true, text: 'Lack „' + PAINTS[item.id].name + '“ aufgetragen.', event: 'paint' }; }
  if (item.type === 'donate') { s.donated = (s.donated || 0) + 1; s.trust = Math.min(100, s.trust + DONATE.trust); return { ok: true, text: 'Danke! Das Viertel merkt es sich.' }; }
  // Postkarte
  s.cards = s.cards || []; s.cards.push(item.id);
  const all = Object.keys(CARDS).every((c) => s.cards.includes(c));
  if (all && !s.album) { s.album = true; s.money += ALBUM_REWARD; if (!s.keepsakes.includes('Postkartenalbum')) s.keepsakes.push('Postkartenalbum'); return { ok: true, text: 'Album komplett! Belohnung: ' + ALBUM_REWARD + ' Geld.', event: 'album' }; }
  return { ok: true, text: 'Postkarte im Album (' + s.cards.length + ' von ' + Object.keys(CARDS).length + ').' };
}
