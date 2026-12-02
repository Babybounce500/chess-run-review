// Deterministischer Zufall aus einem Startwert (mulberry32).
export function createRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + next() * (hi - lo);
  next.int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  next.pick = (list) => list[Math.floor(next() * list.length)];
  next.chance = (p) => next() < p;
  return next;
}

// Zufall mit gespeichertem Zustand (Feld seed eines Objekts), damit Abläufe wiederholbar bleiben
export function rand(o) {
  o.seed = (o.seed + 0x6D2B79F5) >>> 0;
  let t = o.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randInt = (o, lo, hi) => lo + Math.floor(rand(o) * (hi - lo + 1));
// Gewichtete Auswahl aus [[Wert, Gewicht], ...]
export function pickW(o, list) { let sum = 0; for (const e of list) sum += e[1]; let r = rand(o) * sum; for (const e of list) { r -= e[1]; if (r < 0) return e[0]; } return list[list.length - 1][0]; }
