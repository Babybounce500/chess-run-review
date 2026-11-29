// Schlussbild von Insel 1: Grätes Kahn legt ab.
import { J, G, BR, F } from './kurz.js';

export const finale2 = [
  { lose: 'seekarte' }, { sound: 'papier' }, G('Gesiegelt, mit Mücke. Das ist die echte. Alle Mann an Bord!'),
  J('Wir sind zwei.'), G('Dann eben beide Mann.'),
  { sound: 'platsch' }, { set: 'abfahrt' }, { cam: 'abfahrt' }, { wait: 1.2 },
  BR('Gute Fahrt! Und kein Wort über mein Nickerchen!'), F('Bring mir was Lautes mit!'),
  { sound: 'geist' }, { say: ['nebelbart', 'Ich komme mit. Jemand muss euch den Weg niesen. HATSCHI!'] }, { sound: 'niesen' },
  { sound: 'moewe' }, J('Die Möwen fliegen uns rückwärts hinterher. Warte nur, Korken. Wir kommen.'),
  { sound: 'kazoo_fern' }, { wait: 1.6 }, { sound: 'ende' }, { end: true }
];
