// Alle Stellwerte. Längen in Metern, Zeiten in Sekunden, Winkel in Bogenmaß.
export const DT = 1 / 60;
export const SEED = 20261127;                       // Startwert der Stadt "Neon Bay"

export const MAP = {
  half: 300,                                        // Karte reicht von -300 bis +300
  edge: 296,                                        // ab hier steht die Randmauer
  seaZ: 262,                                        // Wasser im Westen
  harbourX: 140, harbourZ: 232,                     // Hafenbecken im Osten
  pierX0: 212, pierX1: 226, pierZ1: 285,
  beachZ: 232
};

export const CITY = {
  vRoads: 8, hRoads: 7,
  vFrom: -282, vTo: 282, hFrom: -282, hTo: 178,
  road: 12, avenue: 18, beachRoad: 16,
  sidewalk: 4, alley: 9, merges: 6,
  curbCars: 26
};

// Grundfahrzeug (Wacht-Auto); alle weiteren Typen leiten sich davon ab (alle Namen erfunden)
export const CAR = {
  length: 4.5, width: 2.0, radius: 1.0, offsets: [-1.25, -0.42, 0.42, 1.25], wheelbase: 2.7,
  engine: 11.5, topParam: 48,                        // Antrieb fällt bis zu diesem Tempo auf null; mit Luftwiderstand rund 135 km/h
  maxSpeed: 40,                                      // harte Obergrenze (144 km/h)
  reverseAccel: 7, reverseMax: 9,
  brake: 23, roll: 1.2, drag: 0.0016,
  steerLow: 0.7, steerHigh: 0.15, steerFadeSpeed: 32,
  steerIn: 4.5, steerBack: 7.5,                      // wie schnell die Lenkung folgt
  latGrip: 21,                                       // maximale Querbeschleunigung beim Lenken
  sideRate: 10, sideMax: 26,                         // wie schnell seitliches Rutschen abgebaut wird
  driftRate: 1.5, driftMax: 7.5, driftYaw: 2.25,     // Handbremse
  handDecel: 5.5,
  driftRecover: 1.7,                                 // pro Sekunde ohne Handbremse
  yawResponse: 11, yawResponseDrift: 5,
  restitution: 0.22,
  damageFrom: 5, damagePer: 1.5                      // Schaden ab dieser Aufprallgeschwindigkeit
};

const spec = (name, o) => ({ ...CAR, name, ...o });
export const SPECS = {
  wacht: spec('Wacht-Auto', {}),
  sport: spec('Brandung GT', { engine: 14.5, topParam: 56, maxSpeed: 47, latGrip: 24, driftYaw: 2.4, damagePer: 1.6 }),
  limo: spec('Kontor 300', { length: 4.7, offsets: [-1.35, -0.45, 0.45, 1.35], engine: 8.6, topParam: 42, latGrip: 18, wheelbase: 2.9, sideRate: 9 }),
  taxi: spec('Kronhafen Taxi', { length: 4.7, offsets: [-1.35, -0.45, 0.45, 1.35], engine: 9.4, topParam: 44, latGrip: 19, wheelbase: 2.9, sideRate: 9.5, damagePer: 1.3 }),
  // Gekaufte Fahrzeuge (Autohaus). Alle Namen erfunden.
  hyper: spec('Aurum Vandal', { length: 4.6, width: 2.04, radius: 0.98, offsets: [-1.4, -0.47, 0.47, 1.4], wheelbase: 2.85, engine: 22, topParam: 84, maxSpeed: 62, brake: 31, latGrip: 30, steerLow: 0.62, steerHigh: 0.1, steerFadeSpeed: 38, sideRate: 12, driftYaw: 2.5, yawResponse: 12, damagePer: 2.1 }),
  super: spec('Nachtfalke R', { length: 4.5, width: 1.98, offsets: [-1.35, -0.45, 0.45, 1.35], wheelbase: 2.75, engine: 18, topParam: 70, maxSpeed: 54, brake: 28, latGrip: 27, steerLow: 0.66, steerHigh: 0.12, steerFadeSpeed: 36, sideRate: 11, driftYaw: 2.45, damagePer: 1.9 }),
  volt: spec('Voltix Strom', { length: 4.1, width: 1.84, radius: 0.92, offsets: [-1.05, -0.35, 0.35, 1.05], wheelbase: 2.5, engine: 17, topParam: 50, maxSpeed: 40, brake: 26, latGrip: 23, steerLow: 0.72, sideRate: 11.5, yawResponse: 13, damagePer: 1.7 }),
  aero: spec('Elektra Aero', { length: 4.9, width: 1.94, offsets: [-1.45, -0.48, 0.48, 1.45], wheelbase: 3.05, engine: 23, topParam: 62, maxSpeed: 49, brake: 28, latGrip: 25, steerLow: 0.66, steerHigh: 0.12, steerFadeSpeed: 34, sideRate: 10.5, damagePer: 1.7 }),
  roadster: spec('Sonnenkind', { length: 4.2, width: 1.88, radius: 0.94, offsets: [-1.15, -0.38, 0.38, 1.15], wheelbase: 2.55, engine: 13.5, topParam: 54, maxSpeed: 44, brake: 25, latGrip: 25, steerLow: 0.76, sideRate: 11, yawResponse: 13, driftYaw: 2.55, damagePer: 1.8 }),
  suv: spec('Dünenbulle', { length: 4.9, width: 2.1, radius: 1.06, offsets: [-1.5, -0.5, 0.5, 1.5], wheelbase: 3.1, engine: 11, topParam: 44, maxSpeed: 36, brake: 21, latGrip: 17.5, steerLow: 0.66, sideRate: 8.5, sideMax: 22, driftYaw: 1.9, yawResponse: 9, damagePer: 0.7, damageFrom: 7 }),
  oldie: spec('Veteran Brummer', { length: 4.7, width: 1.92, offsets: [-1.38, -0.46, 0.46, 1.38], wheelbase: 2.85, engine: 7, topParam: 38, maxSpeed: 31, brake: 17, latGrip: 15, steerLow: 0.7, sideRate: 8, yawResponse: 8.5, driftYaw: 1.7, damagePer: 1.4 }),
  // Motorräder: schmale Spur, vier kleine Kreise hintereinander
  roller: spec('Flitzer 50', { length: 1.9, width: 0.8, radius: 0.4, offsets: [-0.6, -0.2, 0.2, 0.6], wheelbase: 1.25, engine: 8.5, topParam: 36, maxSpeed: 24, brake: 17, latGrip: 20, steerLow: 0.98, steerHigh: 0.3, steerFadeSpeed: 24, steerIn: 6, steerBack: 9, sideRate: 12, yawResponse: 17, driftYaw: 2.8, damagePer: 3.2, damageFrom: 3.5 }),
  bike: spec('Sturmreiter SR', { length: 2.1, width: 0.86, radius: 0.43, offsets: [-0.68, -0.23, 0.23, 0.68], wheelbase: 1.45, engine: 17.5, topParam: 66, maxSpeed: 50, brake: 26, latGrip: 26, steerLow: 0.9, steerHigh: 0.17, steerFadeSpeed: 34, steerIn: 5.5, steerBack: 8.5, sideRate: 12.5, yawResponse: 15, driftYaw: 2.6, damagePer: 3.2, damageFrom: 3.5 }),
  van: spec('Lastesel', { length: 5.4, width: 2.2, radius: 1.1, offsets: [-1.6, -0.54, 0.54, 1.6], wheelbase: 3.4, engine: 7.2, topParam: 36, maxSpeed: 31, brake: 18, latGrip: 14.5, steerLow: 0.66, sideRate: 8, driftYaw: 1.5, yawResponse: 7.5, damagePer: 1.0 }),
  kompakt: spec('Pfiffikus', { length: 3.6, width: 1.8, radius: 0.9, offsets: [-0.9, -0.3, 0.3, 0.9], wheelbase: 2.2, engine: 12.5, topParam: 44, maxSpeed: 37, latGrip: 25, steerLow: 0.76, sideRate: 11.5, yawResponse: 14, damagePer: 1.9 }),
  buggy: spec('Strandfloh', { length: 3.4, width: 1.9, radius: 0.95, offsets: [-0.75, -0.25, 0.25, 0.75], wheelbase: 2.1, engine: 10.5, topParam: 38, maxSpeed: 30, latGrip: 19, sideRate: 6.5, sideMax: 18, driftRate: 1.1, driftYaw: 2.6, damagePer: 1.2 })
};
export const specOf = (car) => (car && SPECS[car.type]) || CAR;

// Verkehr und Passanten
export const TRAFFIC = {
  types: [['limo', 5], ['kompakt', 3], ['van', 2], ['buggy', 1]],
  spawnNear: 55, spawnFar: 190, despawn: 230, stuck: 28
};
export const PEDS = { near: 18, far: 105, despawn: 135 };

export const PLAYER = {
  radius: 0.4, walk: 3.4, sprint: 6.8, accel: 32, turn: 14,
  gravity: 18, jump: 5.6, jumpBuffer: 0.12,
  enterRange: 1.9, enterMaxSpeed: 3, exitMaxSpeed: 4.5
};

// Qualitätsstufen
export const QUALITY = {
  low: { label: 'Niedrig', ratio: 0.8, maxRatio: 1, view: 180, particles: false, cars: 12, peds: 20 },
  medium: { label: 'Mittel', ratio: 1, maxRatio: 1.25, view: 240, particles: true, cars: 18, peds: 34 },
  high: { label: 'Hoch', ratio: 1, maxRatio: 1.5, view: 310, particles: true, cars: 26, peds: 52 }
};
export const CHUNK = 100;
