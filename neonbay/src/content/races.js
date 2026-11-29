// Benefizrennen von Lotte (und Raskos Wette). nodes: Straßenknoten [Spalte, Zeile]; points: freie Punkte.
export default [
  { id: 'r1', no: '1', chapter: 1, title: 'Promenadenlauf', note: 'Strand und Allee, Einsteiger', laps: 1, rivals: [11, 12.5, 14],
    nodes: [[2, 6], [3, 6], [3, 4], [5, 4], [5, 6], [3, 6]] },
  { id: 'r2', no: '2', chapter: 2, title: 'Containerkurs', note: 'Eng. Saubere Tordurchfahrt: eine Sekunde Zeitbonus', laps: 2, rivals: [10.5, 11.5, 13], bonus: 1,
    points: [[160, 192], [200, 192], [240, 192], [284, 193], [286, 213], [240, 213], [200, 214], [150, 213], [147, 193], [160, 192]] },
  { id: 'r3', no: '3', chapter: 3, title: 'Neonschleife', note: 'Altstadt und Hochhäuser bei Nacht, zwei Runden', laps: 2, rivals: [11.5, 12.5, 13.5, 14.5, 15.5],
    nodes: [[1, 3], [3, 3], [3, 1], [1, 1], [1, 3]] },
  { id: 'r4', no: '4', chapter: 4, title: 'Regenrunde', note: 'Allee im Regen, rutschig', laps: 2, rivals: [12, 13.5, 15], grip: 0.74,
    nodes: [[3, 5], [3, 1], [4, 1], [4, 5], [3, 5]] },
  { id: 'r5', no: '5', chapter: 5, title: 'Küstenpokal', note: 'Die ganze Stadt, drei Runden', laps: 3, rivals: [13, 14.5, 16, 17.5],
    nodes: [[3, 6], [0, 6], [0, 1], [6, 1], [6, 6], [3, 6]] },
  { id: 'rw', no: 'W', chapter: 3, title: 'Raskos Wette', note: 'Gegen Raskos Fahrer', hidden: true, laps: 1, rivals: [14.5, 12, 11], names: ['Rasko', 'Sirko', 'Plank'],
    nodes: [[6, 4], [5, 4], [5, 2], [3, 2], [3, 4], [5, 4]] }
];
