// Parks als reine Daten plus Höhenprofil. Einheiten in Metern, x nach rechts, y nach oben.
const quarter = (toe, side, w = 4, h = 3.2) => ({ type: 'quarter', toe, side, w, h, x0: side < 0 ? toe - w : toe, x1: side < 0 ? toe : toe + w });
const bank = (x0, x1, y0, y1) => ({ type: 'bank', x0, x1, y0, y1 });
// Kicker: geschwungene Rampe mit Absprungkante bei "lip"
const kicker = (x0, lip, h, back, dir = 1) => ({ type: 'kicker', x0: dir > 0 ? x0 : lip - back, x1: dir > 0 ? lip + back : x0, from: x0, lip, h, back, dir });

export const PARKS = {
  dachviertel: {
    id: 'dachviertel', name: 'Dachviertel', theme: 'abend', length: 60, start: 8,
    pieces: [
      quarter(4, -1),
      bank(18, 20.6, 0, 1.1), bank(20.6, 25.4, 1.1, 1.1), bank(25.4, 28, 1.1, 0),   // Funbox
      kicker(31.5, 34.5, 1.0, 0.9),
      bank(39, 39.6, 0, 0.7), bank(39.6, 42, 0.7, 0),                                // Landehügel
      quarter(56, 1)
    ],
    lips: [{ x: 34.5, dir: 1, name: 'Kicker' }],
    rails: [
      { id: 'bank', name: 'Bordstein', x1: 10, x2: 15, y: 0.55 },
      { id: 'box', name: 'Funbox-Rail', x1: 20.8, x2: 25.2, y: 1.65 },
      { id: 'lang', name: 'Lange Stange', x1: 43.2, x2: 53, y: 0.85 }
    ],
    gap: { name: 'Dachsprung', from: [33.4, 34.6], to: 38.4 },
    letters: [
      { c: 'K', x: 1.3, y: 4.4 }, { c: 'A', x: 12.5, y: 1.5 }, { c: 'N', x: 23, y: 3.0 },
      { c: 'T', x: 37.2, y: 2.2 }, { c: 'E', x: 58.7, y: 4.4 }
    ]
  }
};

export function pieceHeight(p, x) {
  if (p.type === 'bank') return p.y0 + (p.y1 - p.y0) * ((x - p.x0) / (p.x1 - p.x0));
  if (p.type === 'quarter') {
    const R = (p.w * p.w + p.h * p.h) / (2 * p.h), d = Math.max(0, Math.min(p.w, (x - p.toe) * p.side));
    return R - Math.sqrt(R * R - d * d);
  }
  // Kicker: vorn quadratisch ansteigend, hinten sanft abfallend
  const a = (x - p.from) / (p.lip - p.from);
  if (a <= 1) return p.h * Math.max(0, a) ** 1.6;
  const b = Math.min(1, Math.abs(x - p.lip) / p.back);
  return p.h * (1 - b) * (1 - b);
}

export function height(park, x) {
  for (const p of park.pieces) if (x >= p.x0 && x <= p.x1) return pieceHeight(p, x);
  return 0;
}
export function slope(park, x) {
  const e = 0.03, a = Math.max(0, x - e), b = Math.min(park.length, x + e);
  return (height(park, b) - height(park, a)) / (b - a);
}
