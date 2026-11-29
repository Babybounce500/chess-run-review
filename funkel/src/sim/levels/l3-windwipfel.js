// Level 3, die Windwipfel: hoch über dem Wald. Aufwinde, Ringe, schwankende Äste, lange Gleitflüge.
// Rhythmus: weit und ruhig; jede neue Sache zuerst über festem Holz.
const box = (id, x0, x1, y0, y1, extra = {}) => ({ id, x: x0, y: y0, w: x1 - x0, h: y1 - y0, ...extra });
// Aufwind: wer darin den Schirm offen hat, steigt mit höchstens "lift" Metern je Sekunde
const wind = (id, x0, x1, y0, y1, lift = 5.5) => ({ id, x: x0, y: y0, w: x1 - x0, h: y1 - y0, lift });

export const WINDWIPFEL = {
  id: 'windwipfel', name: 'Windwipfel', theme: 'wipfel',
  intro: 'Gleiten, Aufwinde, Ringe und Äste, die im Wind schaukeln.',
  minX: 0, maxX: 134, minY: -6, maxY: 28, killY: -7, light: 3,
  start: { x: 3, y: 0 },
  solids: [
    box('randLinks', -3, 0, -9, 34),
    box('randRechts', 134, 137, -9, 34),
    box('startkrone', 0, 14, -3, 0),
    box('hochsitz', 14.6, 18.8, 7.4, 8),
    box('astgabel', 25, 33, 1.2, 2),
    box('moosbank', 33.4, 40.6, -2.6, -2),   // Auffangnetz: der erste Schaukelast lässt sich gefahrlos ausprobieren
    box('stamm', 55, 66, 4.1, 5),
    box('nestchen', 68.6, 72, -2.8, -2.2),
    box('buche', 81, 92, 5.1, 6),
    box('wipfel', 97.6, 103.6, 15.3, 16),
    box('ausguck', 98.4, 101.6, 21.6, 22.1),
    box('gipfel', 126, 134, 6.6, 8)
  ],
  ledges: [],
  movers: [
    { id: 'schaukelA', x0: 35, y0: 2.4, x1: 36.6, y1: 2.4, w: 3.4, period: 300, bob: 0.45 },
    { id: 'schaukelB', x0: 41.8, y0: 3.2, x1: 43.8, y1: 3.2, w: 3.2, period: 330, bob: 0.5, offset: 110 },
    { id: 'schaukelC', x0: 48.8, y0: 4, x1: 50.2, y1: 4, w: 3.2, period: 300, bob: 0.4, offset: 200 },
    { id: 'schaukelD', x0: 111, y0: 8, x1: 114, y1: 8, w: 3.6, period: 360, bob: 0.6 }
  ],
  feathers: [],
  rings: [{ id: 'uebungsring', x: 63.4, y: 10.4 }, { id: 'ringA', x: 69.4, y: 11.2 }, { id: 'ringB', x: 75.4, y: 11.4 }],
  winds: [
    wind('anfang', 9, 12.8, 0, 13, 5),
    wind('mulde', 66.2, 68.8, -3.5, 7, 6),
    wind('saeule', 92.6, 96.6, -4, 19, 6),
    wind('westwind', 104.6, 108.2, 4, 24.5, 6),
    wind('ostwind', 118.4, 122, 0, 17.5, 6)
  ],
  crate: null, target: null, foes: [],
  checkpoints: [{ x: 3, y: 0 }, { x: 27, y: 2 }, { x: 56.8, y: 5 }, { x: 83, y: 6 }, { x: 99.4, y: 16 }, { x: 128, y: 8 }],
  stations: [
    { id: 'aufwind', title: 'Aufwind', text: 'Spring in den Aufwind, drück in der Luft nochmal SPRUNG und halte: der Schirm trägt dich hinauf.', x0: 5, x1: 14, y0: -1, y1: 14, sign: [6.8, 0], need: [{ event: 'updraft', n: 1 }] },
    { id: 'ringe', title: 'Ringe', text: 'Spring und halte ARM: du greifst den Ring. Vorn SPRUNG drücken wirft dich zum nächsten.', x0: 58, x1: 66, y0: 4, y1: 15, zone: [55, 79], sign: [60.2, 5], need: [{ event: 'grab', key: 'what', value: 'ring', n: 1 }, { event: 'leap', n: 1 }] }
  ],
  hints: [
    { x0: 8, x1: 14, y0: 11, y1: 18, text: 'Versteck gefunden!' },
    { x0: 14, x1: 25, y0: -5, y1: 16, text: 'Weit hinüber: Luftsprung und SPRUNG halten.' },
    { x0: 33, x1: 41, y0: -3, y1: -0.5, text: 'Weich gelandet. Mit Sprung und Luftsprung kommst du zurück zur Astgabel.' },
    { x0: 28, x1: 55, y0: -1, y1: 12, text: 'Die Äste schaukeln und tragen dich mit. Nimm ruhig den Luftsprung dazu. Unter dem ersten Ast fängt dich eine Moosbank auf.' },
    { x0: 68, x1: 73, y0: -4, y1: 0, text: 'Zurück nach oben: in den Aufwind links, Schirm öffnen und oben zum Stamm gleiten.' },
    { x0: 84, x1: 92.6, y0: 5, y1: 12, text: 'Im großen Aufwind weit nach oben: Schirm halten, oben nach rechts.' },
    { x0: 97.6, x1: 104.6, y0: 15, y1: 20, text: 'Langer Flug: nach rechts springen und gleiten. Die Aufwinde unterwegs helfen.' },
    { x0: 126, x1: 134, y0: 7, y1: 14, text: 'Zurück geht es über die Aufwinde im Westen.' }
  ],
  seeds: [
    { x: 6, y: 0.9, cp: 0 }, { x: 10.9, y: 5, cp: 0 }, { x: 10.9, y: 9, cp: 0 }, { x: 16.7, y: 8.9, cp: 0 }, { x: 21.8, y: 6.4, cp: 0 },
    { x: 30.5, y: 2.9, cp: 1 }, { x: 37.6, y: 4.8, cp: 1 }, { x: 44.4, y: 5.8, cp: 1 }, { x: 51, y: 6.4, cp: 1 },
    { x: 63.4, y: 7, cp: 2 }, { x: 69.4, y: 7.8, cp: 2 }, { x: 72.4, y: 9.4, cp: 2 }, { x: 75.4, y: 8, cp: 2 },
    { x: 87, y: 6.9, cp: 3 }, { x: 94.6, y: 9, cp: 3 }, { x: 94.6, y: 13, cp: 3 }, { x: 94.6, y: 17.6, cp: 3 },
    { x: 106.4, y: 17, cp: 4 }, { x: 112.5, y: 12.4, cp: 4 }, { x: 120.2, y: 12.4, cp: 4 },
    { x: 130.6, y: 8.9, cp: 5 }, { x: 132.6, y: 11, cp: 5 },
    { x: 10.9, y: 13.3, cp: 0, gold: true, name: 'Ganz oben im ersten Aufwind' },
    { x: 70.6, y: -1.2, cp: 2, gold: true, name: 'Nestchen unter dem Stamm' },
    { x: 99.8, y: 23.1, cp: 4, gold: true, name: 'Ausguck über dem Wipfel' }
  ]
};
