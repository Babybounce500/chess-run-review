// Alle Stellwerte der Welt. Geld in Tausend, Können 1 bis 99.
export const YEAR0 = 2030;
export const WARMUP = 10;                  // Saisons Vorlauf, damit die Welt im Gleichgewicht startet
export const INFLATION = 0.025;            // Teuerung je Saison

export const LEAGUES = [
  { id: 'a1', country: 'Aldovia', name: 'Aldovia Erste Liga', tier: 1, size: 18, level: 71, spread: 6, factor: 1.0 },
  { id: 'a2', country: 'Aldovia', name: 'Aldovia Zweite Liga', tier: 2, size: 18, level: 61, spread: 3, factor: 0.75 },
  { id: 'cm', country: 'Castelmar', name: 'Castelmar Liga', tier: 1, size: 12, level: 72, spread: 6, factor: 1.05 },
  { id: 'nv', country: 'Nordvik', name: 'Nordvik Liga', tier: 1, size: 12, level: 66, spread: 5, factor: 0.85 },
  { id: 'vl', country: 'Velonien', name: 'Velonische Liga', tier: 1, size: 12, level: 69, spread: 6, factor: 0.95 },
  { id: 'ro', country: 'Rothmark', name: 'Rothmark Liga', tier: 1, size: 12, level: 67, spread: 5, factor: 0.9 },
  { id: 'is', country: 'Isteria', name: 'Isteria Liga', tier: 1, size: 12, level: 65, spread: 5, factor: 0.85 }
];

export const POS = ['TW', 'IV', 'AV', 'ZM', 'FL', 'ST'];
export const TARGET = { TW: 3, IV: 4, AV: 4, ZM: 5, FL: 4, ST: 4 };      // Soll-Kader (24)
export const STARTERS = { TW: 1, IV: 2, AV: 2, ZM: 3, FL: 1, ST: 2 };    // erste Elf
export const MINIMUM = { TW: 2, IV: 3, AV: 2, ZM: 3, FL: 2, ST: 2 };
export const SQUAD = { min: 18, max: 28, wish: 22 };

export const ATTR = ['pass', 'dribbling', 'schuss', 'flanke', 'tempo', 'kraft', 'ausdauer', 'uebersicht', 'stellung', 'zweikampf', 'nerven', 'reflexe', 'strafraum', 'fussspiel'];
//                  pass drib schu flan temp kraf ausd uebe stel zwei nerv refl stra fuss
export const WEIGHT = {
  TW: [0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 2, 5, 4, 2],
  IV: [1, 0, 0, 0, 2, 3, 1, 1, 4, 5, 2, 0, 0, 0],
  AV: [2, 1, 0, 3, 4, 1, 3, 1, 2, 3, 1, 0, 0, 0],
  ZM: [5, 2, 1, 0, 1, 1, 3, 5, 2, 2, 2, 0, 0, 0],
  FL: [2, 5, 2, 4, 5, 0, 2, 2, 0, 0, 1, 0, 0, 0],
  ST: [1, 3, 6, 0, 3, 2, 1, 1, 3, 0, 3, 0, 0, 0]
};
// Werte, die im Alter schneller (positiv) oder langsamer (negativ) nachlassen
export const AGING = [-0.3, 0, -0.1, 0, 1.2, 0.2, 0.8, -0.6, -0.5, 0, -0.5, 0.4, -0.2, -0.2];

export const IDENTITY = {
  normal:     { name: 'Traditionsverein', wage: 0.60, spend: 0.8,  sell: 1.0 },
  ausbilder:  { name: 'Ausbildungsverein', wage: 0.56, spend: 0.65, sell: 0.95 },
  verkaeufer: { name: 'Verkäuferverein',   wage: 0.55, spend: 0.6,  sell: 0.88 },
  investor:   { name: 'Investorenklub',    wage: 0.66, spend: 1.0,  sell: 1.1 },
  sparer:     { name: 'Sparverein',        wage: 0.52, spend: 0.5,  sell: 1.0 }
};
export const AGENT = 0.08;                 // Beraterhonorar (Geld verlässt den Markt)
export const UPKEEP = 0.30;                // laufende Kosten als Anteil der Einnahmen
