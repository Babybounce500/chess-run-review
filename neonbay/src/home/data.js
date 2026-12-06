// Echte Fortschrittsdaten für die Wohnung: Medaillen, Pokale, Postkarten, Fuhrpark. Nur lesen, nichts verändern.
import { QUESTS, RACES, VEHICLES, vehiclesOf } from '../story/engine.js';
import { ARCS, arcIds } from '../story/arcs.js';
import { CARDS } from '../content/shops.js';
import { CITIES } from '../cities/index.js';

const CAR_COLORS = { wacht: '#ff7a3d', van: '#d9a02c', sport: '#e5483a', kompakt: '#37c9a8', limo: '#2a2a3a', buggy: '#ffd34d', roller: '#c43d7a', taxi: '#ffd34d' };

export function homeData(story) {
  const done = QUESTS.filter((q) => story.done[q.id]).length, total = QUESTS.length;
  const medals = [];
  for (const r of RACES) { const b = story.best && story.best[r.id]; if (b && b.medal >= 1 && b.medal <= 3) medals.push({ id: r.id, medal: b.medal }); }
  medals.sort((a, b) => a.medal - b.medal);
  const cups = ARCS.map((a) => ({ id: a.id, name: 'Pokal ' + (CITIES[a.city] ? CITIES[a.city].name : a.city), got: arcIds(a).every((i) => story.done[i]) }));
  cups.push({ id: 'album', name: 'Albumpokal', got: !!story.album });
  const cards = Object.keys(CARDS).filter((c) => (story.cards || []).includes(c));
  const owned = new Set([...vehiclesOf(story), ...Object.keys(story.owned || {}).filter((k) => VEHICLES[k]), ...(Array.isArray(story.owned) ? story.owned.filter((k) => VEHICLES[k]) : [])]);
  const fleet = [...owned].map((k) => ({ id: k, name: VEHICLES[k].name, color: CAR_COLORS[k] || '#37e6e0' }));
  return { done, total, medals, cups, cards, keepsakes: story.keepsakes || [], fleet };
}
