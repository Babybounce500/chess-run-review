// Kameraführung an Loopings: die Kamera läuft hinter dem Renner auf der Bahn mit und dreht sich über Kopf mit.
// Reine Rechnung, damit sie ohne Browser prüfbar ist.
import { frameAt } from './track.js';
import { clamp, smooth } from './util.js';

const IN = 24, HOLD = 10, OUT = 24;

// Anteil der Schienenkamera bei Weg s: 0 = normale Verfolgerkamera, 1 = ganz auf der Bahn
export function loopWeight(track, s) {
  let w = 0;
  for (const l of track.loops) {
    if (s <= l.s0 - IN || s >= l.s1 + HOLD + OUT) continue;
    const v = s < l.s0 ? smooth(clamp((s - (l.s0 - IN)) / IN, 0, 1)) : s <= l.s1 + HOLD ? 1 : smooth(clamp(1 - (s - l.s1 - HOLD) / OUT, 0, 1));
    w = Math.max(w, v);
  }
  return w;
}

export function loopCamera(track, s, d, back, height) {
  const at = frameAt(track, s - back, d * 0.75), look = frameAt(track, s + 6, d * 0.75), mid = frameAt(track, s - back * 0.35);
  // höher als der halbe Radius säße die Kamera im Looping hinter der Bahn
  const h = Math.min(height, 4);
  return {
    pos: [at.x + at.u[0] * h, at.y + at.u[1] * h, at.z + at.u[2] * h],
    look: [look.x + look.u[0] * 1.3, look.y + look.u[1] * 1.3, look.z + look.u[2] * 1.3],
    up: mid.u
  };
}
