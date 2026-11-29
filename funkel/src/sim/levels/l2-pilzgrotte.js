// Level 2, die Pilzgrotte: Federpilze, Wandsprünge, erste Gegner. Reine Daten (Meter, x rechts, y oben).
// Rhythmus: erst gefahrlos federn, dann über den Abgrund; erst ein Gegner mit viel Platz, dann schwierigere.
const box = (id, x0, x1, y0, y1, extra = {}) => ({ id, x: x0, y: y0, w: x1 - x0, h: y1 - y0, ...extra });
// Federpilz: Fläche, auf der man von oben abfedert; stem = Länge des Stiels (nur fürs Bild)
const shroom = (id, x, y, w, stem) => ({ id, x, y, w, stem });

export const PILZGROTTE = {
  id: 'pilzgrotte', name: 'Pilzgrotte', theme: 'grotte',
  intro: 'Federpilze, glatte Abgründe und die ersten Murkel.',
  minX: 0, maxX: 122, minY: -6, maxY: 22, killY: -5, light: 3,
  start: { x: 3, y: 0 },
  solids: [
    box('randLinks', -3, 0, -9, 28),
    box('randRechts', 122, 125, -9, 28),
    box('eingang', 0, 22, -9, 0, { floor: true }),
    box('halle', 30, 55, -9, 0, { floor: true }),
    box('rindeLinks', 51, 52, 2.4, 11.5, { grip: true }),
    box('rindeRechts', 55, 57.6, -9, 9.5, { grip: true }),
    box('nische', 46.2, 49.2, 11.6, 12.2),
    box('galerie', 57.6, 70, -9, 9.5, { floor: true }),
    box('terrasse', 86, 98, -9, 9.5, { floor: true }),
    box('tiefe', 98, 122, -9, 2, { floor: true })
  ],
  ledges: [
    { id: 'hutsims', x: 13.4, y: 5.6, w: 4 },
    { id: 'galeriesims', x: 60.4, y: 12.3, w: 6.4 },
    { id: 'sporenbalkon', x: 75.2, y: 13.8, w: 3.4 },
    { id: 'dach', x: 117.4, y: 7.8, w: 4.4 },
    { id: 'giebel', x: 111.6, y: 11.2, w: 3 }
  ],
  movers: [],
  feathers: [
    shroom('uebungspilz', 10.2, 0.7, 2, 0.7),
    shroom('grabenpilz', 24.6, 0, 2.8, 5),
    shroom('pilzA', 72.4, 6.5, 2.6, 12),
    shroom('pilzB', 79.2, 6.5, 2.6, 12),
    shroom('steigpilz', 98.5, 2.7, 2, 0.7),
    shroom('endpilz', 114.8, 2.7, 2, 0.7)
  ],
  rings: [], winds: [], crate: null, target: null,
  foes: [
    { type: 'murkel', x0: 37, x1: 41, y: 0, speed: 1.2 },
    { type: 'murkel', x0: 43.5, x1: 48.5, y: 0, speed: 1.8, offset: 80 },
    { type: 'stachel', x0: 61.5, x1: 65.5, y: 9.5, speed: 1.2 },
    { type: 'huepfer', x0: 90.5, x1: 95.5, y: 9.5 },
    { type: 'murkel', x0: 104.4, x1: 107.4, y: 2, speed: 1.6 },
    { type: 'stachel', x0: 109, x1: 112.4, y: 2, speed: 1.1, offset: 120 }
  ],
  checkpoints: [{ x: 3, y: 0 }, { x: 31.8, y: 0 }, { x: 56.5, y: 9.5 }, { x: 68.6, y: 9.5 }, { x: 87.4, y: 9.5 }, { x: 101.8, y: 2 }],
  stations: [
    { id: 'federpilz', title: 'Federpilz', text: 'Spring auf den Federpilz und halte SPRUNG: so kommst du auf den großen Pilzhut.', x0: 5, x1: 18, y0: -1, y1: 8, sign: [7.8, 0], need: [{ event: 'bounce', key: 'high', value: true, n: 1 }] },
    { id: 'murkel', title: 'Der erste Murkel', text: 'Spring dem Murkel auf den Kopf oder triff ihn mit ARM. Rennst du hinein, kostet das ein Licht.', x0: 30, x1: 43, y0: -1, y1: 7, zone: [30, 52], sign: [33.6, 0], need: [{ event: 'defeat', n: 1 }] },
    { id: 'schacht', title: 'Rindenschacht', text: 'Zur Rinde hin halten und bei jeder Berührung neu SPRUNG drücken.', x0: 50, x1: 55, y0: -1, y1: 12, sign: [50.4, 0], need: [{ event: 'walljump', n: 3 }] }
  ],
  hints: [
    { x0: 18, x1: 30, y0: -3, y1: 12, text: 'Auf dem Pilz im Graben SPRUNG halten, dann trägt er dich hinüber.' },
    { x0: 46, x1: 50, y0: 11, y1: 18, text: 'Versteck gefunden!' },
    { x0: 55, x1: 66.5, y0: 9, y1: 16, text: 'Stachling: Er zittert, bevor die Stacheln kommen. Dann Abstand halten oder oben über den Sims.' },
    { x0: 66.5, x1: 86, y0: 1, y1: 20, text: 'Von Pilz zu Pilz: SPRUNG halten federt höher. Ein Luftsprung ganz oben reicht noch weiter.' },
    { x0: 86, x1: 97, y0: 9, y1: 16, text: 'Der Hüpfling duckt sich, bevor er springt. Sitzt er ruhig, triff ihn mit ARM oder spring ihm auf den Kopf.' },
    { x0: 97, x1: 102, y0: -1, y1: 9, text: 'Zurück nach oben: auf dem Pilz SPRUNG halten und am höchsten Punkt nochmal drücken.' },
    { x0: 113, x1: 122, y0: -1, y1: 7, text: 'Der letzte Pilz hebt dich aufs Dach.' }
  ],
  seeds: [
    { x: 5.4, y: 0.9, cp: 0 }, { x: 14.6, y: 6.5, cp: 0 }, { x: 16.4, y: 6.5, cp: 0 }, { x: 19.5, y: 0.9, cp: 0 },
    { x: 23.4, y: 2.8, cp: 0 }, { x: 26, y: 4.4, cp: 0 }, { x: 28.6, y: 2.8, cp: 0 },
    { x: 39, y: 2.4, cp: 1 }, { x: 46, y: 2.4, cp: 1 },
    { x: 53.5, y: 3.4, cp: 1 }, { x: 53.5, y: 5.8, cp: 1 }, { x: 53.5, y: 8.2, cp: 1 },
    { x: 59.4, y: 10.4, cp: 2 }, { x: 62.2, y: 13.2, cp: 2 }, { x: 65.2, y: 13.2, cp: 2 },
    { x: 73.7, y: 10.6, cp: 3 }, { x: 77, y: 10.2, cp: 3 }, { x: 80.5, y: 10.6, cp: 3 }, { x: 84, y: 11.4, cp: 3 },
    { x: 93, y: 12.4, cp: 4 },
    { x: 105.2, y: 4.4, cp: 5 }, { x: 110.6, y: 4.6, cp: 5 }, { x: 118.6, y: 8.7, cp: 5 }, { x: 120.8, y: 8.7, cp: 5 },
    { x: 47.4, y: 13.1, cp: 1, gold: true, name: 'Nische über der Halle' },
    { x: 76.9, y: 14.8, cp: 3, gold: true, name: 'Sporenbalkon' },
    { x: 112.8, y: 12.2, cp: 5, gold: true, name: 'Giebel über dem Dach' }
  ]
};
