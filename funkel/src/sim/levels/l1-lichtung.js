// Level 1, die Lichtung: reine Daten. Einheiten in Metern, x nach rechts, y nach oben.
// Jede Fläche hat eine id, damit die Tests prüfen können, dass sie wirklich erreichbar ist.
const box = (id, x0, x1, y0, y1, extra = {}) => ({ id, x: x0, y: y0, w: x1 - x0, h: y1 - y0, ...extra });

// Je Samen der Lichtpunkt, von dem aus man ihn erreicht (Reihenfolge wie in "seeds")
const CP = [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 0, 1, 4];

export const ROOM = {
  id: 'lichtung', name: 'Lichtung', theme: 'lichtung',
  intro: 'Probiere an den Übungsstationen alles aus.',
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
  winds: [], foes: [],
  // Federpflanzen: von oben drauffallen schleudert hoch, mit gehaltenem Sprung noch höher
  feathers: [{ id: 'feder', x: 25.9, y: 0.7, w: 1.8 }],
  rings: [{ id: 'ring1', x: 42.6, y: 13 }, { id: 'ring2', x: 48.2, y: 13 }],
  crate: { x: 8.8, y: 0, w: 1.7, h: 2 },
  target: { x: 6.1, y: 1.15, r: 0.55 },
  checkpoints: [{ x: 3.4, y: 0 }, { x: 24.8, y: 0 }, { x: 37.6, y: 9.5 }, { x: 53, y: 8 }, { x: 66, y: 11 }],
  // Übungsstationen: Schild in der Welt, Text oben, Haken, sobald das Beschriebene wirklich getan wurde.
  // x0..x1, y0..y1: wo der Text erscheint; zone: wo mitgezählt wird (sonst dasselbe Feld); sign: Platz des Schilds
  stations: [
    { id: 'springen', title: 'Springen und Schlagen', text: 'SPRUNG kurz tippen: Hüpfer, halten: hoch. Spring dreimal und triff die Klangglocke mit ARM.', x0: 0, x1: 7.2, y0: -1, y1: 5, sign: [2, 0], need: [{ event: 'jump', n: 3 }, { event: 'hit', n: 1 }] },
    { id: 'ziehen', title: 'Kiste ziehen', text: 'Neben der Kiste ARM halten und von ihr weglaufen. Zieh sie zwei Meter weit.', x0: 7.2, x1: 11.4, y0: -1, y1: 6, zone: [0, 16], sign: [10.9, 0], need: [{ event: 'pulled', n: 1 }] },
    { id: 'luftsprung', title: 'Luftsprung und Zweig', text: 'In der Luft nochmal SPRUNG. Auf dem Zweig: runter und SPRUNG fällt hindurch.', x0: 11.4, x1: 16, y0: -1, y1: 8, zone: [9, 17], sign: [14.8, 0], need: [{ event: 'airjump', n: 1 }, { event: 'drop', n: 1 }] },
    { id: 'feder', title: 'Federpflanze', text: 'Spring auf die Federpflanze und halte SPRUNG: so fliegst du extra hoch.', x0: 24, x1: 28.5, y0: -1, y1: 6, zone: [23, 31.5], sign: [24.2, 0], need: [{ event: 'bounce', key: 'high', value: true, n: 1 }] },
    { id: 'wand', title: 'Wandsprung', text: 'Leuchtende Rinde: zur Rinde hin halten und bei jeder Berührung neu SPRUNG drücken. Schaff drei Abstöße.', x0: 31.5, x1: 36, y0: -1, y1: 12, sign: [31.4, 0], need: [{ event: 'walljump', n: 3 }] },
    { id: 'ring', title: 'Schwingen', text: 'Springen und ARM halten greift den Ring. Vorn SPRUNG drücken wirft dich weiter.', x0: 36, x1: 52, y0: 5, y1: 20, sign: [36.5, 9.5], need: [{ event: 'grab', key: 'what', value: 'ring', n: 1 }, { event: 'leap', n: 1 }] },
    { id: 'gleiten', title: 'Gleiten', text: 'Abspringen, in der Luft nochmal SPRUNG drücken und halten: der Schirm gleitet.', x0: 65, x1: 70, y0: 10, y1: 18, zone: [65, 85], sign: [65.4, 11], need: [{ event: 'glide', n: 1 }] }
  ],
  // Kurze Erklärungen ohne Übung (die erste passende gilt)
  hints: [
    { x0: 82, x1: 92, y0: -1, y1: 16, text: 'Zurück geht es mit der Schwebeplattform links: warten, aufsteigen, mitfahren.' },
    { x0: 0, x1: 3, y0: 6, y1: 12, text: 'Versteck gefunden!' },
    { x0: 16, x1: 24, y0: -5, y1: 10, text: 'Spring aufs Floß.' },
    { x0: 56, x1: 65, y0: -1, y1: 13, text: 'Der Aufzug bringt dich hinauf.' }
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
