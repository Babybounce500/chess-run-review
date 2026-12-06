// Benefizrennen von Lotte (und Raskos Wette). nodes: Straßenknoten [Spalte, Zeile]; points: freie Punkte.
// rivals: Basistempo der Gegner in m/s; der Faktor je Stadt (pace, Kurventempo, Gummiband, Zeitlimit) steht in src/story/race.js (DIFFICULTY).
// goldTime: Gold gibt es nur mit Platz 1 UND dieser Zeit (s); prize: Faktor auf das Preisgeld der Medaille.
// Gemessen mit tests/race-probe.mjs und geprüft von tests/race-balance-test.mjs: ein guter Bot gewinnt knapp, ein untätiger Spieler verliert.
export default [
  { id: 'r1', no: '1', chapter: 1, title: 'Promenadenlauf', note: 'Strand und Allee, Einsteiger', laps: 1, rivals: [16, 18, 20], prize: 1.1,
    nodes: [[2, 6], [3, 6], [3, 4], [5, 4], [5, 6], [3, 6]] },
  { id: 'r2', no: '2', chapter: 2, title: 'Containerkurs', note: 'Eng. Saubere Tordurchfahrt: eine Sekunde Zeitbonus', laps: 2, rivals: [13.5, 15, 16.5], prize: 1.1, bonus: 1,
    points: [[160, 192], [200, 192], [240, 192], [284, 193], [286, 213], [240, 213], [200, 214], [150, 213], [147, 193], [160, 192]] },
  { id: 'r3', no: '3', chapter: 3, title: 'Neonschleife', note: 'Altstadt und Hochhäuser bei Nacht, zwei Runden', laps: 2, rivals: [17, 18.5, 20, 21, 22], prize: 1.1,
    nodes: [[1, 3], [3, 3], [3, 1], [1, 1], [1, 3]] },
  { id: 'r4', no: '4', chapter: 4, title: 'Regenrunde', note: 'Allee im Regen, rutschig', laps: 2, rivals: [19, 21, 23], prize: 1.1, grip: 0.74,
    nodes: [[3, 5], [3, 1], [4, 1], [4, 5], [3, 5]] },
  { id: 'r5', no: '5', chapter: 5, title: 'Küstenpokal', note: 'Die ganze Stadt, drei Runden', laps: 3, rivals: [19, 21, 23, 25, 26.5], prize: 1.1,
    nodes: [[3, 6], [0, 6], [0, 1], [6, 1], [6, 6], [3, 6]] },
  { id: 'rw', no: 'W', chapter: 3, title: 'Raskos Wette', note: 'Gegen Raskos Fahrer', hidden: true, laps: 1, rivals: [22, 18.5, 17.5], names: ['Rasko', 'Sirko', 'Plank'],
    nodes: [[6, 4], [5, 4], [5, 2], [3, 2], [3, 4], [5, 4]] },
  // ---------- Kronhafen (Veranstalterin: Dora, Wagenwahl vor dem Start) ----------
  { id: 'kr1', no: 'kr1', city: 'kronhafen', giver: 'dora', chapter: 6, title: 'Flusslauf', note: 'Am Westufer entlang, Einsteiger', laps: 2, rivals: [17, 19, 21, 22], goldTime: 70, prize: 1.3, rivalTypes: ['limo', 'kompakt', 'sport'], rental: ['sport', 'limo', null],
    pre: [['dora', 'Such dir einen Wagen aus. Der Verein stellt ihn.'], { choice: [{ text: 'Brandung GT (schnell)', rental: 'sport', reply: [] }, { text: 'Kontor 300 (stabil)', rental: 'limo', reply: [] }, { text: 'Mein eigener Wagen', rental: null, reply: [] }] }],
    nodes: [[2, 3], [4, 3], [4, 5], [2, 5], [2, 3]] },
  { id: 'kr2', no: 'kr2', city: 'kronhafen', giver: 'dora', chapter: 7, title: 'Brückenpokal', note: 'Beide Brücken, Nacht. Saubere Tordurchfahrt: eine Sekunde Zeitbonus', laps: 1, rivals: [18, 19.5, 21, 22, 23], goldTime: 56, prize: 1.3, bonus: 1, rivalTypes: ['sport', 'limo', 'kompakt', 'sport'], rental: ['sport', 'limo', null],
    reward: { money: 0, color: 'kupfer', vehicle: 'limo' },
    pre: [['dora', 'Brückenpokal. Wer Gold holt, bekommt den Kupferlack und den Taxi-Wagen für immer.'], { choice: [{ text: 'Brandung GT (schnell)', rental: 'sport', reply: [] }, { text: 'Kontor 300 (stabil)', rental: 'limo', reply: [] }, { text: 'Mein eigener Wagen', rental: null, reply: [] }] }],
    nodes: [[4, 2], [5, 2], [5, 5], [6, 5], [6, 6], [5, 6], [4, 6], [4, 3], [3, 3], [3, 2], [4, 2]] },
  { id: 'kr3', no: 'kr3', city: 'kronhafen', giver: 'dora', chapter: 8, title: 'Kronenkurs', note: 'Die ganze Stadt im Regen, rutschig', laps: 2, rivals: [19, 20.5, 22, 23.5, 25], goldTime: 200, prize: 1.3, grip: 0.74, rivalTypes: ['sport', 'limo', 'sport'], rental: ['sport', 'limo', null],
    pre: [['dora', 'Kronenkurs im Regen. Haltung bewahren.'], { choice: [{ text: 'Brandung GT (schnell)', rental: 'sport', reply: [] }, { text: 'Kontor 300 (stabil, ruhig)', rental: 'limo', reply: [] }, { text: 'Mein eigener Wagen', rental: null, reply: [] }] }],
    nodes: [[1, 3], [7, 3], [7, 6], [1, 6], [1, 3]] },
  { id: 'krw', no: 'W', city: 'kronhafen', giver: 'dora', chapter: 7, title: 'Brückenrennen der Gelben Linie', note: 'Nachtrennen für Emil', hidden: true, laps: 1, rivals: [20, 18.5, 18], names: ['Moritz', 'Sanne', 'Piet'], rivalTypes: ['sport', 'limo', 'sport'],
    nodes: [[4, 2], [5, 2], [5, 5], [6, 5], [6, 6], [5, 6], [4, 6], [4, 3], [3, 3], [3, 2], [4, 2]] },
  // ---------- Sol Seco (Veranstalter: Chuy) ----------
  { id: 'sr1', no: 'sr1', city: 'solseco', giver: 'chuy', chapter: 9, title: 'Dorfrunde', note: 'Mercado und Stadtrand, Einsteiger', laps: 2, rivals: [17.5, 19, 20.5, 21.5], goldTime: 96, prize: 1.6, rivalTypes: ['buggy', 'kompakt', 'sport'], rental: ['buggy', 'sport', null],
    pre: [['chuy', 'Such dir einen Wagen aus. Der Verein stellt ihn.'], { choice: [{ text: 'Strandfloh (leicht)', rental: 'buggy', reply: [] }, { text: 'Brandung GT (schnell)', rental: 'sport', reply: [] }, { text: 'Mein eigener Wagen', rental: null, reply: [] }] }],
    nodes: [[2, 3], [4, 3], [4, 1], [2, 1], [2, 3]] },
  { id: 'sr2', no: 'sr2', city: 'solseco', giver: 'chuy', chapter: 10, title: 'Wüstenpokal', note: 'Staubsturm, schlechte Sicht', laps: 2, rivals: [19, 20.5, 22, 23.5], goldTime: 102, prize: 1.6, grip: 0.86, rivalTypes: ['buggy', 'sport', 'buggy'], rental: ['buggy', 'sport', null],
    reward: { money: 0, vehicle: 'buggy' },
    pre: [['chuy', 'Wüstenpokal. Wer Gold holt, behält den Strandfloh für die Freie Fahrt.'], { choice: [{ text: 'Strandfloh (leicht)', rental: 'buggy', reply: [] }, { text: 'Brandung GT (schnell)', rental: 'sport', reply: [] }, { text: 'Mein eigener Wagen', rental: null, reply: [] }] }],
    nodes: [[1, 1], [5, 1], [5, 3], [1, 3], [1, 1]] },
  { id: 'sr3', no: 'sr3', city: 'solseco', giver: 'chuy', chapter: 11, title: 'Salzpfanne', note: 'Die ganze Karte, drei Runden', laps: 3, rivals: [17, 18.5, 20, 21.5, 23, 24.5], goldTime: 245, prize: 1.6, rivalTypes: ['buggy', 'sport', 'sport', 'buggy'], rental: ['sport', 'buggy', null],
    pre: [['chuy', 'Salzpfanne. Drei Runden um alles. Gas und Gottvertrauen.'], { choice: [{ text: 'Brandung GT (schnell)', rental: 'sport', reply: [] }, { text: 'Strandfloh (leicht)', rental: 'buggy', reply: [] }, { text: 'Mein eigener Wagen', rental: null, reply: [] }] }],
    nodes: [[0, 0], [6, 0], [6, 5], [0, 5], [0, 0]] },
  { id: 'srw', no: 'W', city: 'solseco', giver: 'chuy', chapter: 10, title: 'Mercado-Rennen', note: 'Marlows Fahrer gegen die Genossenschaft', hidden: true, laps: 1, rivals: [20, 18.5, 17, 21], names: ['Ramiro', 'Luz', 'Beto'], rivalTypes: ['sport', 'buggy', 'sport'],
    nodes: [[1, 3], [3, 3], [3, 1], [5, 1], [5, 3], [1, 3]] }
];
