// Läden: Ladentür finden, Waren anzeigen, kaufen. Reine Logik ohne Oberfläche; Geld und Spielstand liegen in st.story / st.car.
import { SHOPS, CARDS, ALBUM_REWARD, DONATE } from './content/shops.js';
import { PAINTS, VEHICLES } from './story/cars.js';
import { walkSpot, anchorPoint } from './places.js';
import { CHARACTERS } from './content/characters.js';
import { OUTFITS } from './content/outfits.js';
import { AMOUNTS, TARGETS, WACHT_TRUST, rankOf } from './content/donations.js';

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
  if (item.type === 'outfit') {
    const o = OUTFITS[item.id], have = (story.outfits || []).includes(item.id), worn = story.outfit === item.id;
    return { name: 'Outfit: ' + o.name, note: worn ? 'das trägst du gerade' : have ? 'gehört dir' : o.note, price: item.price, can: !have, wear: have && !worn, id: item.id };
  }
  if (item.type === 'vehicle') { const v = VEHICLES[item.id], have = (story.owned || []).includes(item.id); return { name: v.name, note: have ? 'gehört dir, in der Werkstatt wählbar' : v.note, price: v.price, can: !have, id: item.id }; }
  if (item.type === 'donate') {
    const t = TARGETS[item.to || 'wacht'], given = (story.donations || {})[item.to || 'wacht'] || 0;
    const note = item.to && t.goal ? (given >= t.goal ? 'Ziel erreicht: ' + t.done : 'gesammelt ' + given + ' von ' + t.goal + ' Geld') : item.to ? '' : 'Vertrauen im Viertel wächst';
    return { name: 'Spende: ' + t.name, note: note || t.desc, price: DONATE.price, can: true, amounts: AMOUNTS };
  }
  return { name: '?', note: '', price: 0, can: false };
}
export const owner = (shop) => (CHARACTERS[shop.owner] ? CHARACTERS[shop.owner].name : shop.owner);

// Spende buchen: Summen je Ziel, Gesamtsumme, Titel, Erinnerungsstück, Vertrauen (nur Wacht-Kasse)
export function donate(s, to, amount) {
  const t = TARGETS[to]; s.donations = s.donations || {};
  const before = s.donatedTotal || 0, was = s.donations[to] || 0;
  s.donations[to] = was + amount; s.donatedTotal = before + amount; s.donated = (s.donated || 0) + 1;
  if (to === 'wacht') s.trust = Math.min(100, s.trust + (WACHT_TRUST[amount] || 3));
  const tier = AMOUNTS.indexOf(amount), parts = [t.thanks[Math.max(0, tier)]];
  if (t.goal && was < t.goal && s.donations[to] >= t.goal) parts.push(t.done);
  const r0 = rankOf(before), r1 = rankOf(s.donatedTotal);
  if (r1 !== r0) { parts.push('Neuer Titel: ' + r1.title + '.'); if (r1.keepsake && !s.keepsakes.includes(r1.keepsake)) { s.keepsakes.push(r1.keepsake); parts.push('Erinnerungsstück: ' + r1.keepsake + ' (im Album).'); } }
  return { ok: true, text: parts.join(' '), event: 'donate' };
}

// Kaufen: gibt { ok, text, event? } zurück. Alles oder nichts, nie ins Minus.
export function buy(world, st, shopId, index, amount) {
  const shop = shopsFor(world).find((s) => s.id === shopId), s = st.story;
  if (!shop) return { ok: false, text: 'Diesen Laden gibt es hier nicht.' };
  if (Math.hypot(shop.x - st.player.x, shop.z - st.player.z) > SHOP_RANGE + 6 && st.mode === 'foot') return { ok: false, text: 'Du bist zu weit weg.' };
  const item = shop.items[index]; if (!item) return { ok: false, text: 'Das gibt es nicht.' };
  return purchase(st, item, amount);
}
// Gemeinsamer Kaufkern für Läden und Menü
function purchase(st, item, amount) {
  const s = st.story, d = describe(s, st.car, item);
  if (!d.can) return { ok: false, text: item.type === 'repair' ? 'Dein Wagen ist in Ordnung.' : item.type === 'outfit' ? 'Dieses Outfit hast du schon.' : 'Das hast du schon.' };
  const price = item.type === 'donate' && AMOUNTS.includes(amount) ? amount : d.price;
  if (s.money < price) return { ok: false, text: 'Dafür fehlen dir ' + (price - s.money) + ' Geld.' };
  s.money -= price;
  if (item.type === 'outfit') {
    s.outfits = s.outfits || []; s.outfits.push(item.id); s.outfit = item.id;
    return { ok: true, text: 'Gekauft und angezogen: ' + OUTFITS[item.id].name + '.', event: 'outfit' };
  }
  if (item.type === 'vehicle') { s.owned = s.owned || []; s.owned.push(item.id); return { ok: true, text: VEHICLES[item.id].name + ' gehört jetzt dir. Wähle ihn in der Werkstatt (Menü Fahrzeug).', event: 'vehicle' }; }
  if (item.type === 'repair') { st.car.damage = 0; if (st.stash) st.stash.damage = 0; return { ok: true, text: 'Repariert. Der Wagen glänzt wieder.' }; }
  if (item.type === 'paint') { s.paints.push(item.id); s.paint = item.id; return { ok: true, text: 'Lack „' + PAINTS[item.id].name + '“ aufgetragen.', event: 'paint' }; }
  if (item.type === 'donate') return donate(s, item.to || 'wacht', price);
  // Postkarte
  s.cards = s.cards || []; s.cards.push(item.id);
  const all = Object.keys(CARDS).every((c) => s.cards.includes(c));
  if (all && !s.album) { s.album = true; s.money += ALBUM_REWARD; if (!s.keepsakes.includes('Postkartenalbum')) s.keepsakes.push('Postkartenalbum'); return { ok: true, text: 'Album komplett! Belohnung: ' + ALBUM_REWARD + ' Geld.', event: 'album' }; }
  return { ok: true, text: 'Postkarte im Album (' + s.cards.length + ' von ' + Object.keys(CARDS).length + ').' };
}

// Bestellen im Menü: Waren aller Läden einer Art (Auto, Outfit, Postkarte), ohne Weg zum Laden. Gleiche Preise.
export const ONLINE_TYPES = { vehicle: 'Fahrzeuge', outfit: 'Outfits', card: 'Postkarten' };
export function onlineItems(type) {
  const seen = new Set(), out = [];
  for (const sh of SHOPS) for (const it of sh.items) if (it.type === type && !seen.has(it.id)) { seen.add(it.id); out.push(it); }
  return out;
}
export function buyOnline(st, type, id) {
  if (!ONLINE_TYPES[type]) return { ok: false, text: 'Das gibt es nicht.' };
  const item = onlineItems(type).find((i) => i.id === id);
  if (!item) return { ok: false, text: 'Das gibt es nicht.' };
  return purchase(st, item);
}
