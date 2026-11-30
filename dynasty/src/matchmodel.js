// Schnelles Rechenmodell: erwartete Tore aus den Werten beider Elfen.
// Die Beiwerte stehen in matchmodel-data.js (einmal an 12800 Spielen der Engine bestimmt, siehe tools/calibrate.mjs).
import { MIX, mixOf } from '../engine/sim.js';
import { COEF } from './matchmodel-data.js';

const OUT = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const GROUPS = {                                  // welche Plätze der Elf in welche Kennzahl eingehen
  shot: [5, 6, 7, 8, 9, 9, 9, 10, 10, 10], power: [5, 6, 7, 8, 9, 9, 10, 10], pass: [1, 2, 3, 4, 5, 6, 7, 8], touch: OUT, carry: [5, 6, 7, 8, 9, 10],
  tackle: [1, 1, 2, 2, 3, 3, 4, 4, 5, 6, 7, 8], speed: OUT, stamina: OUT, save: [0], reach: [0]
};
export const OWN = ['shot', 'power', 'pass', 'touch', 'carry', 'speed', 'stamina', 'tackle'];
export const OPP = ['tackle', 'save', 'reach', 'speed', 'pass', 'shot'];
export const SIZE = 1 + OWN.length + OPP.length;
export function profile(team) {
  const p = {};
  for (const key in GROUPS) p[key] = GROUPS[key].reduce((a, i) => a + mixOf(team[i], key), 0) / GROUPS[key].length;
  return p;
}
// Merkmale für die Tore von "own": alles relativ zur Mitte beider Mannschaften, wie in der Engine
export function features(own, opp) {
  const rel = (side, other, key) => (side[key] - (side[key] + other[key]) / 2) / 10;
  return [1, ...OWN.map((k) => rel(own, opp, k)), ...OPP.map((k) => rel(opp, own, k))];
}
export const goalMean = (own, opp, coef = COEF) => Math.max(0.05, Math.min(6, Math.exp(features(own, opp).reduce((a, v, i) => a + v * coef[i], 0))));
export function odds(la, lb) {
  const dist = (l) => { const d = [Math.exp(-l)]; for (let k = 1; k <= 14; k++) d.push(d[k - 1] * l / k); return d; };
  const a = dist(la), b = dist(lb); let w = 0, d = 0, l = 0;
  a.forEach((x, i) => b.forEach((y, j) => { if (i > j) w += x * y; else if (i === j) d += x * y; else l += x * y; }));
  return { w, d, l };
}
export const KEYS = Object.keys(MIX);
