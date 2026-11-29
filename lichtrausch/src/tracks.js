// Streckendaten. points: [x, z, Höhe, halbeBreite?]. u = Anteil der Runde (0..1), d = seitlich (-1 links .. 1 rechts).
// par = Richtzeit je Runde (Grundlage der Zeitfahr-Medaillen), gemessen mit tools/par-times.mjs.
import { buildTrack } from './track.js';

export const TRACKS = [
  {
    id: 'hafen', name: 'Hafenring', info: 'Breite Bögen am Datenhafen. Zum Eingewöhnen.', width: 14, scale: 1.45, laps: 3,
    par: [23, 24.6, 27.4], theme: { sky: 0x020a18, fog: 0x05182e, road: 0x071426, edge: 0x22e6ff, edge2: 0x2a6bff, grid: 0x0c3c6a, deco: 0x38b8ff },
    points: [[0, 0], [0, 120], [30, 200], [110, 232], [190, 200], [228, 120], [215, 40], [240, -50], [200, -130], [100, -152], [28, -122], [0, -70]],
    pads: [{ u: 0.07, d: -0.4 }, { u: 0.55, d: 0.3 }], pickups: [{ u: 0.2, d: 0.5 }, { u: 0.21, d: -0.5 }, { u: 0.45, d: 0 }, { u: 0.72, d: -0.4 }, { u: 0.86, d: 0.4 }]
  },
  {
    id: 'schlucht', name: 'Neonschlucht', info: 'Auf und ab durch die Magenta-Schlucht, S-Kurven und eine Sprungkante.', width: 12.5, scale: 1.35, laps: 2,
    par: [33.5, 35.8, 39.9], theme: { sky: 0x12021a, fog: 0x2c0838, road: 0x180826, edge: 0xff3fd2, edge2: 0x8a3dff, grid: 0x4a1262, deco: 0xff5ab8 },
    points: [[0, 0, 0], [0, 150, 0], [40, 225, 5], [22, 300, 10], [80, 368, 14], [180, 362, 12], [222, 290, 7], [182, 220, 4], [228, 150, 2], [318, 128, 8], [340, 40, 12], [280, -42, 8], [180, -32, 4], [118, -102, 2], [40, -120, 0], [0, -80, 0]],
    rev: 2, jumps: [{ u: 0.07, gap: 18 }, { u: 0.236, height: 3.4 }, { u: 0.638, height: 4.2 }], pads: [{ u: 0.045, d: 0 }, { u: 0.598, d: -0.3 }], pickups: [{ u: 0.18, d: 0 }, { u: 0.33, d: 0.5 }, { u: 0.5, d: -0.5 }, { u: 0.78, d: 0.3 }, { u: 0.9, d: -0.3 }]
  },
  {
    id: 'glasfaser', name: 'Glasfaser-Tunnel', info: 'Sehr schnell. Lange Röhren durch das grüne Leitungsfeld.', width: 13, scale: 1.4, laps: 2,
    par: [37.1, 39.6, 44.1], theme: { sky: 0x01100b, fog: 0x033022, road: 0x04180f, edge: 0x3dffa0, edge2: 0x00b7c9, grid: 0x0a5236, deco: 0x7dffc0 },
    points: [[0, 0, 0], [0, 200, 0], [60, 300, -4], [180, 322, -8], [280, 262, -8], [302, 160, -4], [262, 80, 0], [302, -20, 4], [380, -82, 6], [360, -182, 4], [240, -212, 0], [130, -160, -3], [40, -182, 0], [0, -110, 0]],
    rev: 2, loops: [{ u: 0.068, r: 15 }], jumps: [{ u: 0.698, height: 3.4 }], tunnels: [[0.12, 0.24], [0.44, 0.58], [0.755, 0.805]], pads: [{ u: 0.032, d: 0 }, { u: 0.2, d: -0.35 }, { u: 0.5, d: 0 }, { u: 0.9, d: 0 }], pickups: [{ u: 0.15, d: 0 }, { u: 0.36, d: -0.4 }, { u: 0.66, d: 0.4 }, { u: 0.84, d: 0 }]
  },
  {
    id: 'sprungwerk', name: 'Sprungwerk', info: 'Drei Sprünge über offene Schächte. Wer bremst, fällt.', width: 13, scale: 1.25, laps: 2,
    par: [46.9, 50, 55.9], theme: { sky: 0x160802, fog: 0x381604, road: 0x1c0e05, edge: 0xff8a1f, edge2: 0xffd23c, grid: 0x5c2a08, deco: 0xffa34d },
    points: [[0, 0, 0], [0, 180, 0], [4, 262, 2], [52, 322, 5], [132, 322, 8], [178, 262, 8], [180, 100, 5], [184, 0, 3], [222, -60, 2], [300, -62, 2], [350, 0, 4], [352, 200, 6], [400, 262, 6], [470, 232, 6], [482, 120, 5], [482, -120, 2], [430, -192, 0], [300, -202, 0], [120, -202, 0], [32, -170, 0], [0, -100, 0]],
    rev: 2, loops: [{ u: 0.655, r: 17 }], jumps: [{ u: 0.07, gap: 18 }, { u: 0.262, height: 4.2 }, { u: 0.455, gap: 20, height: 3.4 }, { u: 0.85, gap: 22, height: 3.6 }], pads: [{ u: 0.62, d: 0 }, { u: 0.04, d: 0 }, { u: 0.43, d: 0 }, { u: 0.82, d: 0 }], pickups: [{ u: 0.11, d: -0.4 }, { u: 0.3, d: 0.4 }, { u: 0.6, d: 0 }, { u: 0.74, d: -0.4 }, { u: 0.92, d: 0.4 }]
  },
  {
    id: 'nadel', name: 'Nadelöhr', info: 'Eng und verwinkelt: Schikanen, Sperrpylonen und eine Abkürzung.', width: 12, scale: 1.55, laps: 2,
    par: [32.5, 34.6, 38.7], theme: { sky: 0x0a0418, fog: 0x1a0a3a, road: 0x100a22, edge: 0xb06bff, edge2: 0xff2f55, grid: 0x321a72, deco: 0xc99cff },
    points: [[0, 0], [0, 100], [-30, 155], [-8, 215], [62, 232], [108, 196], [158, 214], [215, 252], [276, 220], [278, 140], [214, 108], [204, 48], [262, 8], [272, -72], [202, -112], [132, -80], [72, -122], [12, -104]],
    shortcuts: [{ u0: 0.248, u1: 0.578, width: 7, points: [[128, 170], [170, 126]] }],
    blocks: [{ u: 0.08, d: -0.45 }, { u: 0.11, d: 0.45 }, { u: 0.62, d: 0.5 }, { u: 0.66, d: -0.5 }, { u: 0.93, d: 0.35 }, { u: 0.36, d: 0.4, branch: 0, r: 1.3 }, { u: 0.64, d: -0.4, branch: 0, r: 1.3 }],
    rev: 2, jumps: [{ u: 0.446, height: 3.2 }],
    pads: [{ u: 0.74, d: 0 }], pickups: [{ u: 0.3, d: 0, branch: 0 }, { u: 0.75, d: 0, branch: 0 }, { u: 0.15, d: 0 }, { u: 0.58, d: -0.3 }, { u: 0.82, d: 0.3 }]
  },
  {
    id: 'himmel', name: 'Himmelsleiter', info: 'Steil hinauf ins weiße Funkdach und im Sturzflug zurück.', width: 12, scale: 1.45, laps: 2,
    par: [39, 41.6, 46.4], theme: { sky: 0x050c1c, fog: 0x1b3050, road: 0x0c1830, edge: 0xd8f4ff, edge2: 0x58a8ff, grid: 0x1d4468, deco: 0xeaf8ff },
    points: [[0, 0, 0], [0, 150, 8], [60, 242, 18], [172, 262, 28], [258, 202, 36], [250, 105, 42], [172, 70, 46], [150, -12, 50], [228, -62, 52], [332, -30, 46], [400, -92, 30], [362, -190, 18], [240, -212, 10], [100, -182, 4], [20, -112, 0]],
    shortcuts: [{ u0: 0.325, u1: 0.605, width: 7, points: [[304, 78, 43], [326, 24, 45]] }],
    rev: 2, loops: [{ u: 0.835, r: 16 }], jumps: [{ u: 0.108, height: 3.4 }, { u: 0.74, gap: 22, height: 3 }],
    blocks: [{ u: 0.32, d: 0.42, branch: 0, r: 1.3 }, { u: 0.55, d: -0.42, branch: 0, r: 1.3 }],
    pads: [{ u: 0.08, d: 0 }, { u: 0.71, d: 0 }], pickups: [{ u: 0.18, d: 0.4 }, { u: 0.25, d: -0.4 }, { u: 0.7, d: 0, branch: 0 }, { u: 0.5, d: 0 }, { u: 0.9, d: 0 }]
  },
  {
    id: 'kern', name: 'Der Kern', info: 'Das Herz des Netzes: lang, eng, Sprünge, Tunnel, Pylonen.', width: 12, scale: 1.2, laps: 2,
    par: [54.9, 58.5, 65.3], theme: { sky: 0x140206, fog: 0x34060e, road: 0x1a060a, edge: 0xff2a3d, edge2: 0xffc23c, grid: 0x5a0d18, deco: 0xff6a4d },
    points: [[0, 0, 0], [0, 160, 0], [50, 242, 4], [30, 330, 8], [112, 400, 10], [220, 382, 8], [252, 300, 6], [202, 230, 4], [242, 160, 4], [340, 168, 6], [420, 250, 8], [502, 212, 10], [502, 102, 10], [420, 52, 8], [300, 52, 4], [250, -20, 2], [320, -92, 2], [450, -82, 4], [522, -150, 4], [470, -242, 2], [340, -232, 0], [250, -170, 0], [160, -222, 0], [60, -202, 0], [0, -120, 0]],
    rev: 2, loops: [{ u: 0.646, r: 16 }], jumps: [{ u: 0.028, gap: 20 }, { u: 0.524, height: 3.2 }, { u: 0.774, height: 3.6 }], tunnels: [[0.3, 0.4], [0.82, 0.9]],
    blocks: [{ u: 0.34, d: 0.45 }, { u: 0.37, d: -0.45 }, { u: 0.72, d: 0.4 }, { u: 0.945, d: -0.4 }],
    pads: [{ u: 0.012, d: 0 }, { u: 0.56, d: -0.3 }, { u: 0.8, d: 0 }], pickups: [{ u: 0.12, d: 0 }, { u: 0.27, d: 0.4 }, { u: 0.46, d: -0.4 }, { u: 0.595, d: 0 }, { u: 0.88, d: 0 }]
  },
  {
    id: 'wirbel', name: 'Wirbelwerk', info: 'Die Stuntbahn: drei Loopings, vier Rampen. Sofort frei wählbar.', width: 13.5, scale: 1.4, laps: 2, open: true,
    par: [45.6, 48.6, 54.2], theme: { sky: 0x03041a, fog: 0x10104a, road: 0x0a0c2c, edge: 0xc6ff2e, edge2: 0xff4fa0, grid: 0x23287a, deco: 0x8ea0ff },
    points: [[0, 0, 0], [0, 150, 0], [0, 300, 0], [4, 372, 2], [50, 420, 4], [150, 432, 6], [290, 432, 6], [390, 420, 4], [434, 360, 2], [438, 250, 0], [438, 60, 0], [434, -40, 2], [384, -92, 4], [270, -104, 4], [120, -104, 2], [40, -92, 0], [4, -56, 0]],
    loops: [{ u: 0.085, r: 16, w: 10 }, { u: 0.378, r: 19 }, { u: 0.64, r: 16 }],
    jumps: [{ u: 0.15, height: 3.6 }, { u: 0.45, height: 4.4 }, { u: 0.57, gap: 20, height: 3.4 }, { u: 0.835, height: 4 }],
    pads: [{ u: 0.05, d: 0 }, { u: 0.34, d: 0 }, { u: 0.545, d: 0 }, { u: 0.61, d: 0 }], pickups: [{ u: 0.22, d: 0.4 }, { u: 0.25, d: -0.4 }, { u: 0.5, d: 0 }, { u: 0.75, d: -0.4 }, { u: 0.9, d: 0.4 }]
  },
  { id: 'ring', name: 'Ringarena', info: 'Runde Arena. Nur Spuren, Wände und Nerven.', theme: { sky: 0x020812, fog: 0x06182c, road: 0x061222, edge: 0x22e6ff, edge2: 0xff3fd2, grid: 0x10507e, deco: 0x38b8ff }, arena: { shape: 'circle', r: 110, pillars: [] } },
  { id: 'quader', name: 'Quaderfeld', info: 'Eckige Arena mit Säulen.', theme: { sky: 0x100402, fog: 0x2a1004, road: 0x160a04, edge: 0xffa01f, edge2: 0x3dffa0, grid: 0x6a3208, deco: 0xffb35a }, arena: { shape: 'square', r: 105, pillars: [[-48, -48, 8], [48, -48, 8], [-48, 48, 8], [48, 48, 8], [0, 0, 11]] } }
];

export const RACE_TRACKS = TRACKS.filter((t) => !t.arena);
export const ARENAS = TRACKS.filter((t) => t.arena);
// Bestzeiten und Geister gelten nur für die Fassung der Strecke, auf der sie gefahren wurden
export const timeKey = (id) => { const d = TRACKS.find((t) => t.id === id); return d && d.rev > 1 ? id + '@' + d.rev : id; };
const cache = new Map();
export function getTrack(id) {
  if (!cache.has(id)) { const def = TRACKS.find((t) => t.id === id); if (!def) throw new Error('Unbekannte Strecke ' + id); cache.set(id, buildTrack(def)); }
  return cache.get(id);
}
