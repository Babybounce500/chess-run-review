// Nebenaufgaben nach dem Drehbuch (alle Namen erfunden). Aufbau wie in missions.js.
const J = 'juno';
const yes = (text = 'Mach ich.') => ({ choice: [{ text, accept: true }, { text: 'Später.', accept: false }] });

export default [
  { id: 's1', no: '1', chapter: 1, title: 'Möwenalarm', giver: 'fiete', reward: { money: 80 }, offer: [['fiete', 'Eine Möwe hat meine Brötchentüte! Die dicke da!'], yes()], steps: [
    { type: 'catch', text: 'Hol die Brötchentüte zurück: berühre die Möwe dreimal', times: 3, spots: [['p', 188, 193], ['p', 150, 199], ['p', 104, 205], ['p', 64, 202], ['p', 24, 207], ['p', -18, 201], ['p', 30, 195]], after: [[J, 'Tüte gerettet. Ein Brötchen fehlt.']] },
    { type: 'talk', who: 'fiete', text: 'Bring Fiete die Tüte', lines: [['fiete', 'Mein Held! Die Möwe heißt übrigens Gerda. Sie kommt wieder.']] }
  ] },
  { id: 's2', no: '2', chapter: 1, title: 'Der verlorene Hund „Krümel“', giver: 'jens', reward: { trust: 10 }, offer: [['pelle', 'Krümel ist weg. Er jagt immer die Fahrräder.'], ['jens', 'Hilfst du uns suchen?'], yes('Wir finden ihn.')], steps: [
    { type: 'search', text: 'Suche Krümels Spuren', spots: [['w', -122, 10], ['w', -80, 106], ['w', -118, 192]], center: ['p', -105, 105], radius: 110, ordered: true, finds: [[[J, 'Pfotenabdrücke. Er ist nach Süden gelaufen.']], [[J, 'Ein angeknabbertes Würstchenpapier.']], [[J, 'Da wedelt etwas hinter der Palme!']]] },
    { type: 'lead', who: 'kruemel', from: ['w', -130, 196], to: ['w', -92, -24], r: 6, text: 'Bring Krümel zu Pelle (zu Fuß)', lines: [[J, 'Na komm, Krümel. Dein Mensch wartet.']] },
    { type: 'talk', who: 'pelle', text: 'Übergib Krümel an Pelle', lines: [['pelle', 'Krümel! Du stinkst nach Wurst!'], ['jens', 'Danke. Wirklich. So etwas vergessen wir nicht.']] }
  ] },
  { id: 's3', no: '3', chapter: 2, title: 'Eis, bevor es schmilzt', giver: 'rosi', reward: { money: 200 }, offer: [['rosi', 'Drei Lieferungen, null Kühlung. Fährst du? Sanft, bitte!'], yes()], steps: [
    { type: 'points', text: 'Liefere das Eis aus: schnell und sanft', spots: [['r', -36, 100], ['r', -128, 19], ['r', 47, -61]], r: 8, mode: 'car', stop: true, ordered: true, time: 130, load: { name: 'Eis', min: 40 }, after: [['rosi', 'Noch fest! Fast alles. Du kriegst Trinkgeld.']] }
  ] },
  { id: 's4', no: '4', chapter: 2, title: 'Oma Hildes Taxi', giver: 'hilde', reward: { trust: 8, money: 40 }, offer: [['hilde', 'Mein Arzt wohnt im Hochhausviertel. Ich komme ungern zu spät.'], ['hilde', 'Und ich komme ungern durchgeschüttelt an.'], yes('Steigen Sie ein.')], steps: [
    { type: 'ferry', text: 'Fahr Oma Hilde pünktlich und ohne Stöße ins Hochhausviertel', time: 110, to: ['r', 47, -214], r: 9, seats: 1, load: { name: 'Hildes Laune', min: 55 }, people: [{ who: 'hilde', at: ['w', -168, -22] }], after: [['hilde', 'Wie auf Wolken. Meine Nachbarn erfahren das.']] }
  ] },
  { id: 's5', no: '5', chapter: 3, title: 'Maliks Probefahrt', giver: 'malik', reward: { color: 'gold', money: 60 }, offer: [['malik', 'Neue Reifen. Quäl sie in der Altstadt. Ich zähle Driftpunkte.'], yes('Zähl gut mit.')], steps: [
    { type: 'drift', text: 'Sammle Driftpunkte in der Altstadt', center: ['p', -190, 20], radius: 100, score: 300, time: 150, after: [['malik', 'Wunderschön gequalmt. Der Lack „Dünengold“ gehört dir.']] }
  ] },
  { id: 's6', no: '6', chapter: 3, title: 'Nias Fotojagd', giver: 'nia', reward: { money: 220, map: true }, offer: [['nia', 'Ich brauche fünf Aussichtspunkte für die Serie.'], yes()], steps: [
    { type: 'points', text: 'Besuche fünf Aussichtspunkte (zu Fuß)', spots: [['w', 219, 280], ['w', -250, 40], ['w', -6, -150], ['w', 80, 196], ['w', -150, 200]], r: 4, mode: 'foot', after: [['nia', 'Starke Bilder. Hier, meine Stadtkarte mit allen Ecken.']] }
  ] },
  { id: 's7', no: '7', chapter: 4, title: 'Falschparker mit Herz', giver: 'yusuf', reward: { trust: 10 }, offer: [['yusuf', 'Drei Wagen blockieren Rettungswege. Abschleppen kostet die Leute zu viel.'], ['yusuf', 'Setz sie um. Behutsam.'], yes()], steps: [
    { type: 'recover', text: 'Setze die drei Wagen behutsam auf den Sammelplatz um', to: ['r', 47, -61], r: 9, gentle: 'Wagen', cars: [{ at: ['r', -36, -100], carType: 'limo', color: 6 }, { at: ['r', 114, -132], carType: 'kompakt', color: 0 }, { at: ['r', 0, -132], carType: 'van', color: 2 }], after: [['yusuf', 'Kein Kratzer, kein Bußgeld. So geht es auch.']] }
  ] },
  { id: 's8', no: '8', chapter: 4, title: 'Fietes alte Boje', giver: 'fiete', reward: { keepsake: 'Fietes Boje', money: 60 }, offer: [['fiete', 'Meine erste Boje. Rot-weiß, mit ihrem Namen drauf. Hilfst du suchen?'], yes('Erzähl mir davon.')], steps: [
    { type: 'search', text: 'Erste Etappe: Fundstück im Containerhof', spots: [['w', 150, 210]], center: ['p', 160, 210], radius: 26, finds: [[[J, 'Ein verrosteter Haken mit eingeritztem H.']]] },
    { type: 'talk', who: 'fiete', text: 'Zeig Fiete den Haken', lines: [['fiete', 'H wie Helga. Mein erstes Boot. Und die erste Liebe, leider dieselbe Reihenfolge.']] },
    { type: 'search', text: 'Zweite Etappe: Fundstück hinten am Kran', spots: [['w', 284, 224]], center: ['p', 276, 220], radius: 24, finds: [[[J, 'Ein Stück rot-weißes Tau.']]] },
    { type: 'talk', who: 'fiete', text: 'Zurück zu Fiete', lines: [['fiete', 'Das Tau! Die Strömung zieht alles an den Westrand der Promenade.']] },
    { type: 'search', text: 'Dritte Etappe: die Boje am Westende der Promenade', spots: [['w', -270, 224]], center: ['p', -255, 218], radius: 30, finds: [[[J, 'Da ist sie. Verblasst, aber ganz.']]] },
    { type: 'talk', who: 'fiete', text: 'Bring Fiete seine Boje', lines: [['fiete', 'Behalte sie. Geschichten brauchen jemanden, der sie weiterträgt.'], [J, 'Ich passe auf sie auf.']] }
  ] }
];
