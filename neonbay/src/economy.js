// Wirtschaft: Kosten für Heranholen und Reparatur des Wagens. Reine Logik; Geld liegt in st.story.money.
import { recover } from './sim.js';

export const FETCH = { base: 10, perMeter: 0.15, max: 60, near: 2 };   // Heranholen: 10 + 0,15 je Meter, höchstens 60
export const REPAIR = { perPoint: 2, max: 200 };                       // Reparatur: 2 je Schadenspunkt, höchstens 200

// Kostenvoranschlag. Während einer Aufgabe, eines Auftrags oder mit geliehenem Wagen ist alles kostenlos,
// damit nie jemand festhängt.
export function recoverQuote(st) {
  const car = st.car, from = st.mode === 'car' ? car : st.player;
  const dist = Math.hypot(car.x - from.x, car.z - from.z);
  const fetch = dist < FETCH.near ? 0 : Math.min(FETCH.max, Math.round(FETCH.base + FETCH.perMeter * dist));
  const repair = Math.min(REPAIR.max, Math.round(REPAIR.perPoint * Math.max(0, car.damage || 0)));
  const free = !!(st.quest || st.job || car.borrowed);
  return { dist, fetch, repair, total: free ? 0 : fetch + repair, free };
}
export const quoteLabel = (q) => (q.free || q.total === 0 ? 'kostenlos' : q.total + ' Geld');

// Wagen holen und reparieren. Rückgabe { ok, text, cost }; bei zu wenig Geld geschieht nichts.
export function recoverPaid(world, st) {
  const q = recoverQuote(st), s = st.story;
  if (!q.free && s.money < q.total) return { ok: false, cost: 0, text: 'Das kostet ' + q.total + ' Geld (Heranholen ' + q.fetch + ', Reparatur ' + q.repair + '). Dir fehlen ' + (q.total - s.money) + '.' };
  if (!recover(world, st)) return { ok: false, cost: 0, text: 'Hier findet sich keine freie Stelle für den Wagen.' };
  s.money -= q.total;
  return { ok: true, cost: q.total, text: q.total ? 'Dein Auto steht repariert auf der nächsten Straße. Kosten: ' + q.total + ' Geld.' : 'Dein Auto steht repariert auf der nächsten Straße.' };
}
