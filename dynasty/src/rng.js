// Zufall nur aus dem Startwert; der Zustand liegt in der Welt (w.rng) und wird mitgespeichert.
export function rand(w) { w.rng = (w.rng + 0x6d2b79f5) >>> 0; let t = w.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const int = (w, a, b) => a + Math.floor(rand(w) * (b - a + 1));
export const pick = (w, list) => list[Math.floor(rand(w) * list.length)];
export const normal = (w, mean = 0, sd = 1) => mean + sd * Math.sqrt(-2 * Math.log(1 - rand(w))) * Math.cos(2 * Math.PI * rand(w));
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function shuffle(w, list) { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rand(w) * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; }
export function poisson(w, mean) { const l = Math.exp(-mean); let k = 0, p = 1; do { k++; p *= rand(w); } while (p > l && k < 14); return k - 1; }
