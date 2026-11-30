// Spieler: Entstehen, Entwickeln, Altern, Aufhören.
import { POS, WEIGHT, AGING, ATTR } from './config.js';
import { rand, int, normal, clamp, pick } from './rng.js';
import { playerName } from './names.js';
import { shape, maybeType, eligible, signature, livingStars, STAR_CHANCE, STAR_MAX } from './character/archetypes.js';
import { trackCareer, induct } from './character/legends.js';

export function abilityOf(pos, a) { const g = WEIGHT[pos]; let s = 0, n = 0; for (let i = 0; i < g.length; i++) { s += a[i] * g[i]; n += g[i]; } return s / n; }

const NEIGHBOUR = { TW: [], IV: ['AV', 'ZM'], AV: ['IV', 'FL'], ZM: ['IV', 'FL'], FL: ['AV', 'ST'], ST: ['FL', 'ZM'] };

export function createPlayer(w, { country, pos, age, ab, pot, typ, star }) {
  const keeper = pos === 'TW';
  const a = ATTR.map((_, i) => {
    const own = WEIGHT[pos][i] > 0, off = !own && (keeper || i >= 11);       // fachfremde Werte sind niedrig
    return clamp(Math.round(normal(w, off ? 22 : own ? ab : ab - 14, off ? 6 : 5)), 1, 99);
  });
  // Auf das gewünschte Können einstellen
  const shift = ab - abilityOf(pos, a);
  for (let i = 0; i < a.length; i++) if (WEIGHT[pos][i]) a[i] = clamp(Math.round(a[i] + shift), 1, 99);
  const p = { id: w.nextId++, n: playerName(w, country, w.names), nat: country, age, pos, alt: [], a, ab: 0, pot: 0, club: null, wage: 0, until: 0, form: 0, apps: 0, free: 0,
    trait: { ambition: int(w, 0, 2), loyalty: int(w, 0, 2), minutes: int(w, 0, 2) } };
  p.ab = round1(abilityOf(pos, a)); p.pot = round1(Math.max(p.ab, pot));
  if (NEIGHBOUR[pos].length && rand(w) < 0.35) p.alt.push(pick(w, NEIGHBOUR[pos]));
  return typ ? shape(p, typ, star) : maybeType(w, p);
}
const round1 = (v) => Math.round(v * 10) / 10;

// Nachwuchsspieler: Potenzial richtet sich nach der Liga, das Können liegt deutlich darunter
export function youngster(w, country, level, youth, pos = pick(w, POS)) {
  let pot = clamp(normal(w, level + 1 + (youth - 3) * 1.6, 7), 40, 95), age = int(w, 17, 20);
  let ab = clamp(pot - (23 - age) * 2.1 - Math.abs(normal(w, 2, 3)), 30, pot), typ, star = false;
  // Selten kommt ein Ausnahmetalent aus der Jugend: deutlich höheres Potenzial, etwas höheres Können
  if (rand(w) < STAR_CHANCE && livingStars(w) < STAR_MAX) {
    typ = pick(w, eligible(pos, 17, true)); star = true;
    if (typ === 'wunderkind') age = int(w, 16, 17);
    pot = Math.min(95, Math.max(pot + 9, 85 + int(w, 0, 6))); ab = Math.min(pot, ab + 4);
  }
  return createPlayer(w, { country, pos, age, ab, pot, typ, star });
}

// Eine Saison älter. minutes = Anteil gespielter Spiele (0..1)
export function develop(w, p, minutes) {
  const age = p.age;
  trackCareer(w, p);
  let delta;
  if (age <= 23) delta = Math.max(0, p.pot - p.ab) * (0.17 + 0.2 * minutes) + normal(w, 0.4, 1.2);
  else if (age <= 27) delta = Math.max(0, p.pot - p.ab) * (0.08 + 0.14 * minutes) + normal(w, 0.1, 1);
  else if (age <= 30) delta = normal(w, -0.6 + 0.4 * minutes, 0.9);
  else delta = normal(w, -(age - 29) * 0.75 + 0.5 * minutes, 1);
  for (let i = 0; i < p.a.length; i++) {
    if (!WEIGHT[p.pos][i] && !signature(p, i)) continue;
    const tilt = delta < 0 ? 1 + AGING[i] * 0.6 : 1;
    const raw = p.a[i] + delta * tilt, base = Math.floor(raw);
    p.a[i] = clamp(base + (rand(w) < raw - base ? 1 : 0), 1, 99);
  }
  p.ab = round1(abilityOf(p.pos, p.a));
  if (p.ab > p.pot) p.pot = p.ab;
  p.age = age + 1; p.form = clamp(Math.round(normal(w, 0, 1.3)), -3, 3); p.apps = 0;
}
// Hört der Spieler auf? Große Laufbahnen kommen dabei in die Ruhmeshalle.
export function retires(w, p) {
  const stop = ends(w, p);
  if (stop) induct(w, p);
  return stop;
}
function ends(w, p) {
  if (p.age >= 38) return true;
  if (!p.club && (p.free >= 2 || (p.age >= 32 && rand(w) < 0.5))) return true;
  return p.age >= 33 && rand(w) < (p.age - 32) * 0.108 * (p.pos === 'TW' ? 0.5 : 1);
}
