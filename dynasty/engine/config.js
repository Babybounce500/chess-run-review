// Alle Stellwerte. Längen in Metern, Zeiten in Sekunden.
export const PITCH = { halfL: 52.5, halfW: 34, goalHalf: 3.66, goalH: 2.44, goalDepth: 2.2, boxDepth: 16.5, boxHalf: 20.16, sixDepth: 5.5, sixHalf: 9.16, circle: 9.15, spot: 11 };

export const MATCH = {
  half: 180,          // Länge einer Halbzeit (Uhr)
  stoppage: 3,        // so lange darf ein laufender Schuss die Halbzeit verlängern
  setMin: 0.8,        // frühestens dann darf eine Standardsituation ausgeführt werden
  setAuto: 6,         // spätestens dann führt der Computer sie aus
  goalPause: 5.2,     // Jubel, dann läuft die Wiederholung (siehe replay.js), dann Anstoß
  halfPause: 3.5
};

export const BALL = { r: 0.11, g: 9.81, bounce: 0.58, grip: 0.86, roll: 3.1, drag: 0.12, postR: 0.07, maxV: 38 };

export const MOVE = {
  speed: { gk: 6.0, def: 6.7, mid: 6.8, fwd: 7.0 },
  sprint: 1.24, carry: 0.89, carrySprint: 0.9,
  accel: 17, brake: 24, turn: 26,
  drain: 0.13, regen: 0.06, tired: 0.84,      // Ausdauer: Verbrauch, Erholung, Tempo ohne Ausdauer
  bump: 0.75
};

export const KICK = {
  full: 0.8,                    // Haltezeit für volle Stärke
  windup: 0.1,
  buffer: 0.2,                  // früher Druck gilt noch so lange, wenn der Ball ankommt
  passEnd: 7.5,                 // Ankunftstempo eines flachen Passes
  loftFrom: 30,                 // ab dieser Entfernung fliegt der Ball
  shotMin: 18, shotMax: 31,
  passErr: 0.045, shotErr: 0.055,  // Streuung in Radiant, ohne Druck
  longFrom: 19, longSpread: 7      // Fernschüsse streuen zusätzlich: ab dieser Entfernung, je so viele Meter einmal mehr
};

export const TACKLE = {
  reach: 1.15, cooldown: 1.0, immune: 0.65,
  base: 0.40, front: 0.14, behind: -0.2, sprinting: 0.12,
  slideTime: 0.55, slideSpeed: 9.2, slideDown: 0.65, slideReach: 1.05
};

// Pressen und Stochern der geführten Spieler (DRUCK, ZWEITER MANN)
export const PRESS = {
  tapRange: 2.6,                 // Antippen stochert, wenn der Ball so nah ist
  autoRange: 1.55, wait: 0.1, helperWait: 0.26,   // beim Halten stochert der Spieler von selbst
  pokeTime: 0.32, lunge: 3.2, leg: 0.85, foot: 0.95, body: 1.25, cooldown: 0.65, miss: 0.28,
  early: 0.25,                   // so früh vor Ende der Schonzeit nach der Annahme darf gestochert werden
  least: 0.08, front: 0.72, side: 0.54, behind: 0.18, shield: 0.24, helper: 0.2, manual: 0.18, clean: 0.62,
  close: 4.5, stick: 0.45, keepHelper: 2.5, grace: 0.22
};

// Wirkung der Mannschaftsstärken (Abweichung vom Durchschnitt, siehe sim.js)
export const STRENGTH = {
  speed: 0.06,                    // Lauftempo je Mannschaftsteil
  pass: 0.5, touch: 0.14,         // Mittelfeld: Passstreuung, erster Kontakt
  shot: 0.55, power: 0.08,        // Angriff: Schussstreuung, Schusstempo
  tackle: 0.22,                   // Abwehr gegen Mittelfeld/Angriff im Zweikampf
  save: 0.3, reach: 0.12          // Torwart: Haltechance, Reichweite
};

// Elfmeterschießen
export const PENS = { aimWait: 1.2, autoShoot: 9, speed: 22, wide: 3.55, reach: 1.5, result: 1.7 };

// Torwart beim Schuss: Haltechance und Reichweite
export const KEEPER = {
  reach: 0.95, dive: 1.1,
  base: 1.06, speed: 0.015,     // je m/s über 15 sinkt die Chance
  off: 0.28,                    // Abzug, wenn der Ball weit neben dem Körper vorbeizieht
  high: 0.1,
  long: 0.55,                   // Zuschlag je Sekunde Flugzeit über 0,5 s (lange Schüsse sieht er kommen)
  level: 0.55, stretch: 0.45    // Unterschied zwischen den Stufen: Haltechance und Reichweite
};

// Passhilfe der geführten Spieler: 0 aus, 1 halb, 2 voll
export const ASSIST = [
  { cone: 0.5,  aim: 0.3,  open: 0,   fit: 18, pull: 0,    lead: 0,    err: 1,    touch: 0,    reach: 0.98 },
  { cone: 1.0,  aim: 0.55, open: 0.5, fit: 9,  pull: 0.65, lead: 0.5,  err: 0.75, touch: 0.7,  reach: 1.05 },
  { cone: 1.4,  aim: 0.75, open: 1.2, fit: 7,  pull: 1,    lead: 0.7,  err: 0.45, touch: 0.92, reach: 1.15 }
];

// Computerstufen: nur Reaktion und Entscheidungsgüte, Tempo und Physik sind für alle gleich
export const LEVELS = {
  easy:   { think: 0.36, react: 0.37, noise: 0.95, shotRange: 22, press: 3.6, tackleWait: 0.32, keeper: 0.33, sense: 0.55, aim: 1.28 },
  normal: { think: 0.25, react: 0.28, noise: 0.6,  shotRange: 24, press: 4.0, tackleWait: 0.23, keeper: 0.27, sense: 0.73, aim: 1.1 },
  hard:   { think: 0.16, react: 0.19, noise: 0.3,  shotRange: 25, press: 4.5, tackleWait: 0.15, keeper: 0.22, sense: 0.9,  aim: 0.95 }
};

// 4-4-2 im Angriffsblick: x = nach vorn (Mitte 0), z = seitlich
export const FORMATION = [
  { r: 'gk',  n: 'TW', x: -50, z: 0 },
  { r: 'def', n: 'LV', x: -31, z: -22 },
  { r: 'def', n: 'IV', x: -35, z: -7.5 },
  { r: 'def', n: 'IV', x: -35, z: 7.5 },
  { r: 'def', n: 'RV', x: -31, z: 22 },
  { r: 'mid', n: 'LM', x: -10, z: -23 },
  { r: 'mid', n: 'ZM', x: -16, z: -7 },
  { r: 'mid', n: 'ZM', x: -10, z: 7 },
  { r: 'mid', n: 'RM', x: -8,  z: 23 },
  { r: 'fwd', n: 'ST', x: 8,   z: -9 },
  { r: 'fwd', n: 'ST', x: 11,  z: 8 }
];
