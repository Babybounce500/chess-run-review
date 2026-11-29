// Parks als reine Daten plus Höhenprofil. Einheiten in Metern, x nach rechts, y nach oben.
const quarter = (toe, side, w = 4, h = 3.2) => ({ type: 'quarter', toe, side, w, h, x0: side < 0 ? toe - w : toe, x1: side < 0 ? toe : toe + w });
const bank = (x0, x1, y0, y1) => ({ type: 'bank', x0, x1, y0, y1 });
// Kicker: geschwungene Rampe mit Absprungkante bei "lip"
const kicker = (x0, lip, h, back, dir = 1) => ({ type: 'kicker', x0: dir > 0 ? x0 : lip - back, x1: dir > 0 ? lip + back : x0, from: x0, lip, h, back, dir });
// Spine: zwei hohe Rampen Rücken an Rücken, oben drüber geht es auf die andere Seite
const spine = (top, w, h) => ({ type: 'spine', top, w, h, x0: top - w, x1: top + w });
const letters = (word, spots) => [...word].map((c, i) => ({ c, x: spots[i][0], y: spots[i][1] }));

export const PARKS = {
  dachviertel: {
    id: 'dachviertel', name: 'Dachviertel', level: 'Einstieg', theme: 'abend', length: 60, start: 8,
    info: 'Zwei hohe Rampen, Funbox, ein Sprung und drei Stangen.',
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
    gaps: [{ name: 'Dachsprung', from: [33.4, 34.6], to: 38.4 }],
    goals: { p1: 10000, p2: 30000, combo: 6000, rail: { id: 'lang', seconds: 1 }, gap: 'Dachsprung' },
    letters: letters('KANTE', [[1.3, 4.4], [12.5, 1.5], [23, 3.0], [37.2, 2.2], [58.7, 4.4]])
  },
  hafen: {
    id: 'hafen', name: 'Hafendocks', level: 'Fortgeschritten', theme: 'hafen', length: 76, start: 9,
    info: 'Sprung übers Hafenbecken, eine Spine zum Überfliegen und ein Treppengeländer.',
    pieces: [
      quarter(4.4, -1, 4.4, 3.6),
      bank(12, 13, 0, 0.5), bank(13, 16, 0.5, 0.5), bank(16, 17, 0.5, 0),            // Verladerampe
      kicker(19.5, 22.8, 1.25, 1.0),
      bank(27.4, 28.2, 0, 0.9), bank(28.2, 31, 0.9, 0),
      spine(38, 3, 2.2),
      bank(45.5, 48, 0, 1.6), bank(48, 51.5, 1.6, 1.6), bank(51.5, 56, 1.6, 0),      // Treppe
      quarter(71.6, 1, 4.4, 3.6)
    ],
    lips: [{ x: 22.8, dir: 1, name: 'Kicker' }, { x: 38, spine: true, name: 'Spine' }],
    rails: [
      { id: 'kai', name: 'Kaikante', x1: 12.6, x2: 16.4, y: 1.05 },
      { id: 'treppe', name: 'Treppengeländer', x1: 51.3, x2: 56.8, y: 2.2, y2: 0.65 },
      { id: 'kran', name: 'Kranschiene', x1: 59.5, x2: 69, y: 1.0 }
    ],
    gaps: [{ name: 'Hafenbecken', from: [21.6, 22.9], to: 27.2 }],
    goals: { p1: 18000, p2: 45000, combo: 10000, rail: { id: 'treppe', seconds: 0.5 }, gap: 'Hafenbecken', transfer: true },
    letters: letters('DOCKS', [[1.5, 4.8], [14.5, 1.9], [25.5, 2.6], [38, 4.1], [74.5, 4.8]])
  },
  gipfel: {
    id: 'gipfel', name: 'Gipfelrinne', level: 'Profi', sport: 'snow', theme: 'schnee', length: 86, start: 10,
    info: 'Snowboard: hohe Schneewände, Schanze über die Gletscherspalte, ein Grat und Boxen zum Rutschen.',
    pieces: [
      quarter(4.8, -1, 4.8, 3.7),
      kicker(13.5, 17.4, 1.5, 1.1),
      bank(22.8, 23.8, 0, 1.1), bank(23.8, 27.4, 1.1, 0),
      spine(35, 3, 2.3),
      bank(42, 44.6, 0, 1.2), bank(44.6, 49.4, 1.2, 1.2), bank(49.4, 52, 1.2, 0),    // Schneetisch
      spine(65, 3.2, 2.4),
      quarter(81.2, 1, 4.8, 3.7)
    ],
    lips: [{ x: 17.4, dir: 1, name: 'Schanze' }, { x: 35, spine: true, name: 'Grat' }, { x: 65, spine: true, name: 'Grat' }],
    rails: [
      { id: 'box', name: 'Gipfelbox', x1: 44.9, x2: 50.2, y: 2.2 },
      { id: 'abfahrt', name: 'Schrägbox', x1: 53.6, x2: 60, y: 1.75, y2: 0.6 },
      { id: 'rohr', name: 'Eisrohr', x1: 70, x2: 78, y: 0.75 }
    ],
    gaps: [{ name: 'Gletscherspalte', from: [16.1, 17.5], to: 22.6 }],
    goals: { p1: 25000, p2: 65000, combo: 15000, rail: { id: 'box', seconds: 0.5 }, gap: 'Gletscherspalte', transfer: true },
    letters: letters('FROST', [[1.6, 5.0], [20.2, 3.0], [35, 4.2], [47, 3.6], [84.4, 5.0]])
  }
};
export const PARK_ORDER = ['dachviertel', 'hafen', 'gipfel'];

export const railY = (r, x) => (r.y2 === undefined ? r.y : r.y + (r.y2 - r.y) * Math.max(0, Math.min(1, (x - r.x1) / (r.x2 - r.x1))));
const curve = (w, h, d) => { const R = (w * w + h * h) / (2 * h), e = Math.max(0, Math.min(w, d)); return R - Math.sqrt(R * R - e * e); };

export function pieceHeight(p, x) {
  if (p.type === 'bank') return p.y0 + (p.y1 - p.y0) * ((x - p.x0) / (p.x1 - p.x0));
  if (p.type === 'quarter') return curve(p.w, p.h, (x - p.toe) * p.side);
  if (p.type === 'spine') return curve(p.w, p.h, p.w - Math.abs(x - p.top));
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
