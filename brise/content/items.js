// Gegenstände: look = Ansehen, no = eigene Absage beim sinnlosen Kombinieren, self = auf sich selbst anwenden.
import { J } from './kurz.js';

export const items = {
  kompass: {
    name: 'Sturmkompass', short: 'Sturm­kompass', icon: 'kompass',
    look: ['Mein Sturmkompass. Verflucht seit einem Dienstag. Er zeigt nicht nach Norden, sondern dorthin, wo gerade jemand flunkert oder etwas Dummes plant.',
      'Die Nadel kann man nicht bestechen. Ich hab’s mit Keksen versucht.'],
    self: [[J('Ich halte mir den Kompass vor die Nase …'), { needle: ['joris', 'dumm'] }, J('Er zeigt auf mich. Offenbar habe ich gerade eine Idee.')],
      'Ich frage mich selbst nichts, worauf ich die Antwort nicht verkraften würde.'],
    no: 'Den Kompass baue ich nirgendwo ein. Der ist nachtragend.'
  },
  leine: {
    name: 'Angelleine', icon: 'leine',
    look: ['Ein gutes Stück Leine aus einem Netz. Es riecht nach drei Generationen Hering.', 'Lang genug zum Angeln. Es fehlt nur etwas, das sich festkrallt.'],
    self: 'Ich binde mich nicht fest. Ich habe Reisepläne.', no: 'Die Leine verheddert sich damit beleidigt.'
  },
  holzbein: {
    name: 'Quietschendes Holzbein', short: 'Holzbein', icon: 'holzbein',
    look: ['Ein Holzbein ohne Besitzer. Es quietscht in drei Tonlagen, eine davon nur für Hunde.', 'Solide Eiche. Eine ganze Beinlänge Verlängerung für meinen Arm.'],
    self: [[{ sound: 'quietsch' }, J('Als drittes Bein taugt es nicht. Ich hab ja schon zwei, die machen, was sie wollen.')]],
    no: [[{ sound: 'quietsch' }, J('Das Bein quietscht dagegen. Das ist ein Nein.')]]
  },
  kokosnuss: {
    name: 'Halbvolle Kokosnuss', short: 'Kokos­nuss', icon: 'kokosnuss',
    look: ['Beim Sturz ist oben ein sauberer Deckel abgesprungen. Halbvoll. Oder halb leer, je nach Weltanschauung.', 'Ein erstklassiger Becher, wenn man keine Henkel erwartet.'],
    self: 'Ich nippe nicht. Wer weiß, wem ich damit noch eine Freude machen kann.', no: 'Das passt nicht in die Nuss. Ich habe geschüttelt.'
  },
  gabel: {
    name: 'Krumme Haargabel', icon: 'gabel',
    look: ['Marennas Haargabel. Drei Zinken, davon zwei mit eigenem Kopf.', 'So krumm, wie sie ist, wäre sie ein prima Haken.'],
    self: 'Ich habe schon eine Frisur. Sie heißt „Wind“.', no: 'Die Gabel pikst. Mehr Ideen hat sie dazu nicht.'
  },
  angel: {
    name: 'Gabelangel', icon: 'angel',
    look: ['Leine plus Gabel gleich Angel. Die Fische werden lachen. Ein Schlüssel kann nicht lachen.'],
    self: 'Ich bin kein guter Fang.', no: 'Nein, die Angel ist fertig. Mehr Technik verträgt sie nicht.'
  },
  rostschluessel: {
    name: 'Rostiger Schlüssel', short: 'Rost­schlüssel', icon: 'rostschluessel',
    look: ['Der Schuppenschlüssel. Unter dem Rost steckt irgendwo ein Schlüssel. Hoffentlich.', 'So verrostet bekommt man den in kein Schloss. Da müsste etwas Bissiges ran.'],
    self: 'Ich habe kein Schloss. Meine Gefühle sind offen wie ein Scheunentor.', no: 'Das nimmt den Rost nicht ab. Es verteilt ihn nur.'
  },
  zitronensaft: {
    name: 'Zitronensaft mit Attitüde', short: 'Zitronen­saft', icon: 'zitronensaft',
    look: ['Ein Fläschchen Zitronensaft. Das Etikett sagt: „Was guckst du so?“', 'Fipsi schwört, der Saft frisst Rost. Und Selbstvertrauen.'],
    self: [[J('Nur ein Tropfen auf die Zunge … AUA. Er hat zurückgebissen.'), { mood: ['joris', 'sauer'] }]], no: 'Der Saft weigert sich. Er ist wählerisch.'
  },
  blankschluessel: {
    name: 'Blanker Schlüssel', short: 'Blanker Schlüssel', icon: 'blankschluessel',
    look: ['Er glänzt, als hätte er nie im Hafenbecken gelegen. Er riecht allerdings sehr gelb.'],
    self: 'Ich klimpere kurz damit und fühle mich wichtig.', no: 'Den blanken Schlüssel mache ich damit nicht wieder schmutzig.'
  },
  notiz: {
    name: 'Leere Sturm-Notiz', short: 'Leere Notiz', icon: 'notiz',
    look: ['Ein Zettel, vom Sturm zerknittert. Kein einziges Wort. Er duftet nach Zitrone.', 'Wer schreibt eine Nachricht mit nichts? Jemand mit Zitronensaft und viel Geduld.'],
    self: 'Ich lese zwischen den Zeilen. Dort ist es auch leer.', no: 'Das bringt keine Schrift hervor. Der Zettel bleibt stur.'
  },
  notiz_lesbar: {
    name: 'Lesbare Sturm-Notiz', short: 'Sturm-Notiz', icon: 'notiz_lesbar',
    look: ['„Alles fliegt rückwärts, weil der Große Wind-Korken oben auf dem Leuchtturmfels klemmt. Wer ihn ziehen will, braucht die Melodie. Frag den, der nichts vergisst und alles nachplappert.“'],
    self: 'Ich habe den Text dreimal gelesen. Er wird nicht weniger beunruhigend.', no: 'Die Notiz ist jetzt wichtig. Die wird nicht verbastelt.'
  }
};

export const combos = [
  { a: 'leine', b: 'gabel', do: [{ lose: 'leine' }, { lose: 'gabel' }, { sound: 'basteln' }, { set: 'angel_gebaut' }, { give: 'angel' }, J('Ein Knoten, noch ein Knoten, ein Knoten zur Sicherheit. Fertig ist die Gabelangel!')] },
  { a: 'zitronensaft', b: 'rostschluessel', do: [{ sound: 'zisch' }, { lose: 'zitronensaft' }, { lose: 'rostschluessel' }, { set: 'schluessel_blank' }, { give: 'blankschluessel' }, J('Zisch! Der Saft beschimpft den Rost, bis der freiwillig geht.')] },
  { a: 'angel', b: 'rostschluessel', do: 'Den Schlüssel habe ich gerade erst herausgefischt. Zurückwerfen ist nur bei Fischen höflich.' }
];
