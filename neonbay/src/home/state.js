// Wohnung im Spielstand und ihre Regeln: Schlüssel kaufen, Möbel kaufen und aufrüsten, Wohnung ausbauen, schlafen.
// Reine Logik ohne Oberfläche. Alles oder nichts, nie ins Minus. story.home = { has, level, keys: [Stadt], items: { platz: { id, tier } } }
import { CATALOG, SLOTS, LEVELS, KEY_PRICE_FIRST, KEY_PRICE_EXTRA, slotById } from './catalog.js';

const CITY_KEYS = ['neonbay', 'kronhafen', 'solseco'];
export const freshHome = () => ({ has: false, level: 0, keys: [], items: {} });

// Strenge Prüfung gespeicherter Daten: nur bekannte Werte, Plätze nur bis zur erreichten Stufe
export function sanitizeHome(raw) {
  const h = freshHome();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return h;
  const level = Number.isFinite(raw.level) ? Math.max(0, Math.min(3, Math.round(raw.level))) : 0;
  const keys = [...new Set((Array.isArray(raw.keys) ? raw.keys : []).filter((k) => CITY_KEYS.includes(k)))];
  if (raw.has !== true || level < 1 || !keys.length) return h;
  h.has = true; h.level = level; h.keys = keys;
  const items = raw.items && typeof raw.items === 'object' && !Array.isArray(raw.items) ? raw.items : {};
  for (const slot of SLOTS) {
    if (!Object.prototype.hasOwnProperty.call(items, slot.id) || slot.level > level) continue;
    const it = items[slot.id];
    if (it && typeof it === 'object' && it.id === slot.item && Number.isFinite(it.tier)) h.items[slot.id] = { id: slot.item, tier: Math.max(1, Math.min(3, Math.round(it.tier))) };
  }
  return h;
}
export const homeOf = (story) => (story.home && typeof story.home === 'object' ? story.home : (story.home = freshHome()));
export const hasKey = (story, city) => { const h = homeOf(story); return h.has && h.keys.includes(city); };
export const keyPrice = (story) => (homeOf(story).has ? KEY_PRICE_EXTRA : KEY_PRICE_FIRST);

export function buyKey(story, city) {
  const h = homeOf(story);
  if (!CITY_KEYS.includes(city)) return { ok: false, text: 'Diese Wohnung gibt es nicht.' };
  if (hasKey(story, city)) return { ok: false, text: 'Den Schlüssel hast du schon.' };
  const price = keyPrice(story);
  if (story.money < price) return { ok: false, text: 'Dafür fehlen dir ' + (price - story.money) + ' Geld.' };
  story.money -= price;
  if (!h.has) { h.has = true; h.level = 1; h.keys = []; h.items = {}; }
  h.keys.push(city);
  return { ok: true, price, text: price === KEY_PRICE_FIRST ? 'Der Schlüssel gehört dir. Willkommen zu Hause!' : 'Zweitwohnung gemietet. Deine Kisten kommen mit der Fähre mit.' };
}

// Zeile für Anzeige: Platz, Möbel, Stufe, nächster Preis
export function slotInfo(story, slotId) {
  const h = homeOf(story), slot = slotById(slotId); if (!slot) return null;
  const cat = CATALOG[slot.item], placed = h.items[slotId] || null, tier = placed ? placed.tier : 0, next = cat.tiers[tier] || null;
  return { slot, cat, placed, tier, locked: slot.level > h.level, next, nextPrice: next ? next.price : 0, name: placed ? cat.tiers[tier - 1].name : cat.name };
}
export const slotsOpen = (story) => SLOTS.filter((s) => s.level <= homeOf(story).level);

// Möbel kaufen (Stufe 1) oder auf die nächste Stufe bringen
export function buyItem(story, slotId) {
  const h = homeOf(story), info = slotInfo(story, slotId);
  if (!h.has || !info) return { ok: false, text: 'Das gibt es nicht.' };
  if (info.locked) return { ok: false, text: 'Dafür brauchst du eine größere Wohnung.' };
  if (!info.next) return { ok: false, text: 'Das ist schon ganz oben ausgebaut.' };
  if (story.money < info.nextPrice) return { ok: false, text: 'Dafür fehlen dir ' + (info.nextPrice - story.money) + ' Geld.' };
  story.money -= info.nextPrice;
  h.items[slotId] = { id: info.slot.item, tier: info.tier + 1 };
  return { ok: true, price: info.nextPrice, tier: info.tier + 1, text: (info.placed ? 'Aufgerüstet: ' : 'Neu in der Wohnung: ') + info.next.name + '.' };
}
export function nextLevel(story) { const h = homeOf(story); return h.has && h.level < 3 ? LEVELS[h.level + 1] : null; }
export function buyLevel(story) {
  const h = homeOf(story), nx = nextLevel(story);
  if (!nx) return { ok: false, text: h.has ? 'Größer geht es nicht.' : 'Erst brauchst du einen Schlüssel.' };
  if (story.money < nx.price) return { ok: false, text: 'Dafür fehlen dir ' + (nx.price - story.money) + ' Geld.' };
  story.money -= nx.price; h.level = nx.level;
  return { ok: true, price: nx.price, text: nx.name + ': mehr Platz für neue Möbel.' };
}

// Schlafen: Spielstand sichern (macht der Aufrufer), Wagen wird etwas wieder heil (nach Bettstufe)
export const HEAL = [0, 20, 35, 50];
export function sleep(st) {
  const h = homeOf(st.story), bed = h.items.bed, heal = HEAL[bed ? bed.tier : 0], before = st.car.damage;
  if (heal) { st.car.damage = Math.max(0, st.car.damage - heal); if (st.stash && typeof st.stash.damage === 'number') st.stash.damage = Math.max(0, st.stash.damage - heal); }
  return { heal, healed: Math.round(before - st.car.damage) };
}
