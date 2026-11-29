// Das ganze Spiel als Daten. Neue Etappen ergänzen Szenen, Gegenstände, Gespräche und Aufgaben.
import { speakers, figures } from './figures.js';
import { items, combos } from './items.js';
import { dialogs } from './dialogs.js';
import hafen from './scenes/hafen.js';
import taverne from './scenes/taverne.js';
import { J } from './kurz.js';

export default {
  title: 'Die flüsternde Brise',
  hero: 'joris', compass: 'kompass', endFlag: 'ende_etappe1',
  start: { scene: 'hafen', spawn: 'start', inv: ['kompass'] },
  intro: [
    { wait: 0.6 }, { sound: 'moewe' }, J('Quiek-Kajüte. Das kleinste Hafennest im Archipel der Dreizehn Dummheiten.'),
    J('Alle Möwen fliegen rückwärts, und nachts spielt der Geister-Leuchtturm Seemannslieder auf dem Kazoo.'),
    { anim: ['joris', 'kompass'] }, J('Ich will kein richtiger Pirat werden. Ich will nur wissen, WARUM. Der Hafenmeister weiß bestimmt etwas.')
  ],
  speakers, figures, items, combos, dialogs,
  scenes: { hafen, taverne },
  goal: 'Herausfinden, warum alle Möwen rückwärts fliegen',
  // Aufgaben mit drei Tippstufen. Tipp: Text oder [{ if, text }, { text }]
  tasks: [
    {
      id: 'brodel', title: 'Dem Hafenmeister auf den Zahn fühlen', active: [], done: 'gestanden',
      tips: [
        'Am Hafen weiß einer mehr, als er sagt. Rede mit Hafenmeister Brodel.',
        [{ if: '!brodel_behauptet', text: 'Frag Brodel nach den Möwen und dann nach dem Zettel.' }, { if: '!luege_entlarvt', text: 'Seine Möwengeschichte klingt faul. Dein Kompass zeigt auf Flunkerer.' }, { text: 'Die Nadel hat ihn überführt. Sag es ihm ins Gesicht.' }],
        [{ if: '!brodel_behauptet', text: 'Reden: „Warum fliegen hier alle Möwen rückwärts?“, danach „Darf ich den Zettel sehen?“' }, { if: '!luege_entlarvt', text: 'Wähle den Sturmkompass im Inventar und tippe auf Brodel.' }, { text: 'Sprich Brodel an und wähle „Mein Kompass zeigt genau auf Ihre Möwengeschichte.“' }]
      ]
    },
    {
      id: 'schluessel', title: 'Den Schuppenschlüssel aus dem Becken fischen', active: 'gestanden', done: 'schluessel_geangelt',
      tips: [
        'Zum Angeln braucht es etwas Langes und etwas Krummes.',
        [{ if: ['!leine_genommen'], text: 'Am Fischernetz hängt ein loses Stück Leine.' }, { if: ['!gabel_weg', '!nuss_unten', '!has:holzbein'], text: 'Marenna gibt ihre Haargabel für einen Becher her. Hoch oben an der Palme hängt einer. In der Taverne lehnt etwas Langes.' }, { if: ['!gabel_weg', '!nuss_unten'], text: 'Das Holzbein ist lang genug für die Kokosnuss an der Palme.' }, { if: '!gabel_weg', text: 'Marenna sucht etwas, woraus man trinken kann.' }, { text: 'Leine und Gabel passen zusammen. Dann an die Blubberstelle.' }],
        [{ if: ['!leine_genommen'], text: 'Fischernetz antippen und „Nehmen“.' }, { if: ['!gabel_weg', '!nuss_genommen', '!has:holzbein'], text: 'In der Taverne das Holzbein nehmen.' }, { if: ['!gabel_weg', '!nuss_unten'], text: 'Holzbein auf die Palme anwenden.' }, { if: ['!gabel_weg', '!nuss_genommen'], text: 'Die heruntergefallene Kokosnuss aufheben.' }, { if: '!gabel_weg', text: 'Gib Marenna die Kokosnuss.' }, { if: '!angel_gebaut', text: 'Im Inventar die Leine antippen, dann die Gabel.' }, { text: 'Gabelangel auf das Hafenbecken neben dem Pfosten anwenden.' }]
      ]
    },
    {
      id: 'schuppen', title: 'Den Hafenschuppen aufschließen', active: 'schluessel_geangelt', done: 'notiz_genommen',
      tips: [
        [{ if: '!schluessel_blank', text: 'Der Rost muss weg. Jemand am Hafen hat etwas sehr Bissiges.' }, { text: 'Der Schlüssel glänzt. Das Schloss wartet.' }],
        [{ if: ['!saft_getauscht', '!has:holzbein', '!bein_genommen'], text: 'Fipsi tauscht seinen Zitronensaft gegen Krach. In der Taverne lehnt etwas Quietschendes.' }, { if: '!saft_getauscht', text: 'Fipsi will Krach. Dein Holzbein quietscht in drei Tonlagen.' }, { if: '!schluessel_blank', text: 'Saft und rostiger Schlüssel vertragen sich auf eine ungemütliche Art.' }, { if: '!schuppen_offen', text: 'Der blanke Schlüssel gehört ins Schloss am Schuppen.' }, { text: 'Vor der Tür steht eine Kiste.' }],
        [{ if: ['!saft_getauscht', '!bein_genommen'], text: 'In der Taverne das Holzbein nehmen.' }, { if: ['!saft_getauscht', '!nuss_unten'], text: 'Erst mit dem Holzbein die Kokosnuss von der Palme holen, dann das Bein an Fipsi geben.' }, { if: '!saft_getauscht', text: 'Holzbein auf Fipsi anwenden.' }, { if: '!schluessel_blank', text: 'Zitronensaft im Inventar antippen, dann den rostigen Schlüssel.' }, { if: '!schuppen_offen', text: 'Blanken Schlüssel auf den Schuppen anwenden.' }, { text: 'Kiste antippen und „Nehmen“.' }]
      ]
    },
    {
      id: 'notiz', title: 'Die leere Sturm-Notiz zum Sprechen bringen', active: 'notiz_genommen', done: 'notiz_gelesen',
      tips: ['Der Zettel riecht nach Zitrone. Man hat mit Saft geschrieben.', 'Zitronenschrift wird bei Wärme sichtbar. In der Taverne ist es an einer Stelle besonders warm.', 'Geh in die Taverne und wende die Notiz auf die Kerze an.']
    },
    {
      id: 'lied', title: 'Jemanden finden, der die Melodie kennt', active: 'notiz_gelesen', done: 'ende_etappe1',
      tips: ['„Der nichts vergisst und alles nachplappert.“', 'In der Taverne sitzt jemand mit Federn auf einer Stange.', 'Wende die lesbare Notiz auf den Papagei Kiekser an.']
    }
  ],
  replies: { self: 'Das probiere ich lieber nicht an mir selbst aus.' },
  endCard: { title: 'Fortsetzung folgt …', text: 'Der Geist hat geniest, der Papagei hat gesungen, und Joris weiß jetzt: Irgendwo klemmt ein sehr großer Korken. Als Nächstes warten Pfannenschmiede, Kartenstube und eine Seekarte durchs Nebelriff.' }
};
