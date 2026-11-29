// Der Probenraum als reine Daten. Einheiten in Metern, x nach rechts, y nach oben.
// Jede Fläche hat eine id, damit die Tests prüfen können, dass sie wirklich erreichbar ist.
const box = (id, x0, x1, y0, y1, extra = {}) => ({ id, x: x0, y: y0, w: x1 - x0, h: y1 - y0, ...extra });

// Je Samen der Lichtpunkt, von dem aus man ihn erreicht (Reihenfolge wie in "seeds")
const CP = [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 0, 1, 4];

export const ROOM = {
  name: 'Probenlichtung',
  minX: 0, maxX: 92, minY: -6, maxY: 22, killY: -5,
  start: { x: 3.4, y: 0 },
  // Massive Klötze. grip: bewachsene Rinde, daran kann man rutschen und abspringen.
  solids: [
    box('randLinks', -3, 0, -9, 24),
    box('randRechts', 92, 95, -9, 24),
    box('wiese', 0, 16, -9, 0, { floor: true }),
    box('versteckAst', 0, 2.6, 5.8, 6.4),
    box('ufer', 24, 36, -9, 0, { floor: true }),
    box('rindeLinks', 32, 33, 2.4, 11.5, { grip: true }),
    box('rindeRechts', 36, 38.6, -9, 9.5, { grip: true }),
    box('nest', 27.2, 30.2, 11.6, 12.2),
    box('klippe', 52, 56, -9, 8, { floor: true }),
    box('grund', 56, 68, -9, 0, { floor: true }),
    box('turm', 65, 68, 0, 11, { tower: true }),
    box('insel', 85.5, 89, 3.8, 5)
  ],
  // Nur von oben begehbar (mit runter + Sprung fällt man durch)
  ledges: [
    { id: 'zweig', x: 11.6, y: 2.7, w: 2.8 },
    { id: 'krone', x: 27.8, y: 5.8, w: 3.4 }
  ],
  // Bewegte Plattformen: pendeln gleichmäßig zwischen zwei Punkten (x, y = linke Kante, Oberseite)
  movers: [
    { id: 'floss', x0: 16.2, y0: 0, x1: 20.8, y1: 0, w: 3, period: 300 },
    { id: 'aufzug', x0: 60, y0: 0.4, x1: 60, y1: 10.4, w: 3, period: 420 },
    // Rückweg: Von der schwebenden Insel trägt die Fähre wieder zum Turm
    { id: 'faehre', x0: 82.3, y0: 5, x1: 68.2, y1: 11, w: 3, period: 720 }
  ],
  // Federpflanzen: von oben drauffallen schleudert hoch, mit gehaltenem Sprung noch höher
  feathers: [{ id: 'feder', x: 25.9, y: 0.7, w: 1.8 }],
  rings: [{ id: 'ring1', x: 42.6, y: 13 }, { id: 'ring2', x: 48.2, y: 13 }],
  crate: { x: 8.8, y: 0, w: 1.7, h: 2 },
  target: { x: 6.1, y: 1.15, r: 0.55 },
  checkpoints: [{ x: 3.4, y: 0 }, { x: 24.8, y: 0 }, { x: 37.6, y: 9.5 }, { x: 53, y: 8 }, { x: 66, y: 11 }],
  // Kurze Erklärungen je Ecke des Raums (die erste passende gilt)
  hints: [
    { x0: 82, x1: 92, y0: -1, y1: 16, text: 'Zurück geht es mit der Schwebeplattform links: warten, aufsteigen, mitfahren.' },
    { x0: 0, x1: 3, y0: 6, y1: 12, text: 'Versteck gefunden!' },
    { x0: 0, x1: 7.2, y0: -1, y1: 5, text: 'Lauf und spring. Mit Arm triffst du die Übungsglocke.' },
    { x0: 7.2, x1: 12, y0: -1, y1: 6, text: 'Neben der Kiste Arm halten und weglaufen: du ziehst sie mit.' },
    { x0: 12, x1: 16, y0: -1, y1: 8, text: 'In der Luft nochmal springen. Runter + Sprung fällt durch Zweige.' },
    { x0: 16, x1: 24, y0: -5, y1: 10, text: 'Spring aufs Floß.' },
    { x0: 24, x1: 28, y0: -1, y1: 6, text: 'Auf die Federpflanze fallen und Sprung halten: extra hoch.' },
    { x0: 31.5, x1: 36, y0: -1, y1: 12, text: 'Leuchtende Rinde: Richtung rechts halten und bei jeder Berührung neu Sprung drücken.' },
    { x0: 36, x1: 52, y0: 5, y1: 20, text: 'Springen und Arm halten greift den Ring. Vorn Sprung drücken, dann Sprung nochmal halten: der Schirm trägt dich.' },
    { x0: 56, x1: 65, y0: -1, y1: 13, text: 'Der Aufzug bringt dich hinauf.' },
    { x0: 65, x1: 70, y0: 10, y1: 18, text: 'Abspringen, nochmal Sprung drücken und halten: der Schirm gleitet.' }
  ],
  // gold: die drei Verstecke
  seeds: [
    [4.6, 0.9], [9.6, 3.5], [11.8, 0.9], [13, 3.5],
    [18.2, 1.9], [20.4, 2.5], [22.6, 1.9],
    [26.8, 3.6], [26.8, 5], [29, 6.6], [30.4, 6.6],
    [34.5, 3.4], [34.5, 5.8], [34.5, 8.2], [37.4, 10.4],
    [42.6, 9.2], [45.4, 10.8], [48.2, 9.2],
    [54.4, 8.9], [61.5, 3.4], [61.5, 7.4], [58, 0.9], [66.8, 11.9],
    [72.5, 12.9], [77, 11.5], [81.5, 10.1],
    { x: 1, y: 7.2, gold: true, name: 'Ast über der Wiese' },
    { x: 28.2, y: 13, gold: true, name: 'Nest in der Krone' },
    { x: 87.6, y: 5.9, gold: true, name: 'Schwebende Insel' }
  ].map((s, i) => ({ ...(Array.isArray(s) ? { x: s[0], y: s[1] } : s), cp: CP[i] }))
};
