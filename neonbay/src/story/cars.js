// Fahrzeuge übernehmen und zurückgeben, eigenes Fahrzeug wählen. Reine Logik.
import { createCar, carFree, carOverlap } from '../vehicles.js';
import { roadPoses } from '../world.js';
import { specOf } from '../config.js';
import { createPlayer, exitSpot } from '../player.js';

export const VEHICLES = {
  wacht: { name: 'Wacht-Auto', chapter: 1, note: 'Ausgewogen' },
  van: { name: 'Transporter „Lastesel“', chapter: 2, note: 'Schwer, träge, stabil' },
  sport: { name: 'Sportwagen „Brandung GT“', chapter: 3, note: 'Schnell, driftfreudig' },
  kompakt: { name: 'Kleinwagen „Pfiffikus“', chapter: 4, note: 'Wendig, empfindlich' },
  limo: { name: 'Limousine „Kontor 300“', chapter: 6, note: 'Komfortabel, schwer' },
  buggy: { name: 'Buggy „Strandfloh“', chapter: 9, note: 'Leicht, rutscht im Sand' },
  // Zum Kaufen im Autohaus (buy: true, price in Geld); Besitz liegt in story.owned
  roller: { name: 'Roller „Flitzer 50“', buy: true, price: 2000, note: 'Motorrad: langsam, wendig, fragil' },
  taxi: { name: 'Taxi „Kronhafen“', buy: true, price: 2800, note: 'Gelb, Dachschild, ausdauernd' },
  oldie: { name: 'Oldtimer „Veteran Brummer“', buy: true, price: 4500, note: 'Gemächlich mit Chrom und Charakter' },
  suv: { name: 'Geländewagen „Dünenbulle“', buy: true, price: 6500, note: 'Hoch, robust, sicher im Sand' },
  roadster: { name: 'Cabrio „Sonnenkind“', buy: true, price: 9000, note: 'Offen, leicht, flott' },
  volt: { name: 'E-Auto „Voltix Strom“', buy: true, price: 12000, note: 'Elektrisch: sofort voller Schub' },
  bike: { name: 'Sportmotorrad „Sturmreiter SR“', buy: true, price: 14000, note: 'Motorrad: sehr schnell und kippelig' },
  aero: { name: 'E-Limousine „Elektra Aero“', buy: true, price: 22000, note: 'Elektrisch: lang, glatt, kräftig' },
  super: { name: 'Supersportwagen „Nachtfalke R“', buy: true, price: 32000, note: 'Sehr schnell, wenig Spielraum' },
  hyper: { name: 'Hypersportwagen „Aurum Vandal“', buy: true, price: 50000, note: 'Das Schnellste der Stadt' }
};
export const isBuyable = (id) => !!(VEHICLES[id] && VEHICLES[id].buy);
export const PAINTS = {
  standard: { name: 'Werkslack', hex: null, price: 0 },
  gold: { name: 'Dünengold', hex: '#e8b83c', price: 0 },
  lagune: { name: 'Lagune', hex: '#1fb8b0', price: 250 },
  nacht: { name: 'Mitternacht', hex: '#32285c', price: 250 },
  koralle: { name: 'Koralle', hex: '#ff5a6e', price: 400 },
  kupfer: { name: 'Kupfer', hex: '#b8683c', price: 0 },
  duene2: { name: 'Dünengold 2', hex: '#e8c86a', price: 0 },
  wachtgold: { name: 'Wachtgold', hex: '#f2c230', price: 0 }
};
const free = (world, st, car, ignore = []) => carFree(world, car.x, car.z, car.h, specOf(car)) && [st.car, st.stash, ...st.parked, ...st.actors].every((o) => !o || o === car || ignore.includes(o) || carOverlap(car, o) <= 0);

// Fahrzeug nahe (x, z) auf die Straße setzen; gibt Erfolg zurück
export function placeOnRoad(world, st, car, x, z, ignore) {
  for (const q of roadPoses(world, x, z)) {
    const probe = createCar(q.x, q.z, q.h, 0, car.type);
    if (!free(world, st, probe, [car, ...(ignore || [])])) continue;
    Object.assign(car, { x: q.x, z: q.z, h: q.h, vx: 0, vz: 0, w: 0, steer: 0, drift: 0, braking: false, reversing: false });
    if (st.life) st.life.cars = st.life.cars.filter((o) => Math.hypot(o.x - q.x, o.z - q.z) > 9);
    return true;
  }
  return false;
}
export function dressOwn(story, car) {
  const type = story.vehicle;
  if (type === 'wacht') delete car.type; else car.type = type;
  const paint = PAINTS[story.paint] && PAINTS[story.paint].hex;
  if (paint) car.paint = paint; else delete car.paint;
  car.own = true;
}
// Ein anderes Fahrzeug übernehmen: das eigene bleibt stehen
export function takeover(st, car, info) {
  const old = st.car;
  car.borrowed = info; delete car.t; delete car.actor; car.vx = car.vz = car.w = 0; car.steer = 0; car.drift = 0; car.damage = car.damage || 0;
  if (!old.borrowed) st.stash = old;
  st.car = car; st.mode = 'car';
  Object.assign(st.player, createPlayer(car.x, car.z, car.h), { walked: st.player.walked });
}
// Zurück zum eigenen Fahrzeug. near: dorthin stellen und gleich hineinsetzen
export function release(world, st, near) {
  if (!st.car.borrowed) return false;
  const borrowed = st.car, own = st.stash || createCar(borrowed.x, borrowed.z, borrowed.h);
  st.car = own; st.stash = null;
  if (near) {
    if (!placeOnRoad(world, st, own, near.x, near.z)) placeOnRoad(world, st, own, borrowed.x, borrowed.z);
    st.mode = 'car'; Object.assign(st.player, createPlayer(own.x, own.z, own.h), { walked: st.player.walked });
  } else if (st.mode === 'car') {
    const q = exitSpot(world, borrowed, [borrowed, own, ...st.parked]) || { x: borrowed.x, z: borrowed.z };
    st.mode = 'foot'; Object.assign(st.player, createPlayer(q.x, q.z, borrowed.h), { walked: st.player.walked });
  }
  return true;
}
