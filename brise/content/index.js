// Das ganze Spiel als Daten. Neue Etappen ergänzen Szenen, Gegenstände, Gespräche und Aufgaben.
import { speakers, figures } from './figures.js';
import { items, combos } from './items.js';
import { dialogs } from './dialogs.js';
import hafen from './scenes/hafen.js';
import taverne from './scenes/taverne.js';
import { J } from './kurz.js';
import { pairs, duels, GRAETE_MIN } from './duels.js';
import schmiede from './scenes/schmiede.js';
import kartenstube from './scenes/kartenstube.js';

export default {
  title: 'Die flüsternde Brise',
  hero: 'joris', compass: 'kompass', endFlag: 'ende_insel1',
  start: { scene: 'hafen', spawn: 'start', inv: ['kompass'] },
  intro: [
    { wait: 0.6 }, { sound: 'moewe' }, J('Quiek-Kajüte. Das kleinste Hafennest im Archipel der Dreizehn Dummheiten.'),
    J('Alle Möwen fliegen rückwärts, und nachts spielt der Geister-Leuchtturm Seemannslieder auf dem Kazoo.'),
    { anim: ['joris', 'kompass'] }, J('Ich will kein richtiger Pirat werden. Ich will nur wissen, WARUM. Der Hafenmeister weiß bestimmt etwas.')
  ],
  speakers, figures, items, combos, dialogs, pairs, duels,
  scenes: { hafen, taverne, schmiede, kartenstube },
  // Läuft von selbst, sobald die Bedingung erfüllt ist (auch beim Laden eines alten Spielstands)
  triggers: [
    { flag: 'kapitel2', if: 'ende_etappe1', do: [
      { card: { title: 'Teil 2: Kurs aufs Nebelriff', text: 'Der Korken klemmt auf dem Leuchtturmfels. Hin kommt nur, wer eine gesiegelte Seekarte hat und einen Kahn mit Kapitän. Die Wege zur Pfannenschmiede und zur Kartenstube sind wieder offen – nimm den Wegweiser am Hafen.' } },
      J('Also: Karte, Kahn und ein loses Mundwerk. Käpt’n Gräte am Hafen hat den einzigen tauglichen Kahn.'),
      J('Womit ich anfange, ist egal. Hauptsache, ich fange an.')
    ] }
  ],
  goal: [{ if: 'kapitel2', text: 'Die Quiek-Kajüte verlassen: durchs Nebelriff zum Schluckauf-Atoll' }, { text: 'Herausfinden, warum alle Möwen rückwärts fliegen' }],
  // Aufgaben mit drei Tippstufen. Tipp: Text oder [{ if, text }, { text }]
  tasks: [
    {
      id: 'brodel', title: 'Dem Hafenmeister auf den Zahn fühlen', active: '!kapitel2', done: 'gestanden',
      tips: [
        'Am Hafen weiß einer mehr, als er sagt. Rede mit Hafenmeister Brodel.',
        [{ if: '!brodel_behauptet', text: 'Frag Brodel nach den Möwen und dann nach dem Zettel.' }, { if: '!luege_entlarvt', text: 'Seine Möwengeschichte klingt faul. Dein Kompass zeigt auf Flunkerer.' }, { text: 'Die Nadel hat ihn überführt. Sag es ihm ins Gesicht.' }],
        [{ if: '!brodel_behauptet', text: 'Reden: „Warum fliegen hier alle Möwen rückwärts?“, danach „Darf ich den Zettel sehen?“' }, { if: '!luege_entlarvt', text: 'Wähle den Sturmkompass im Inventar und tippe auf Brodel.' }, { text: 'Sprich Brodel an und wähle „Mein Kompass zeigt genau auf Ihre Möwengeschichte.“' }]
      ]
    },
    {
      id: 'schluessel', title: 'Den Schuppenschlüssel aus dem Becken fischen', active: ['gestanden', '!kapitel2'], done: 'schluessel_geangelt',
      tips: [
        'Zum Angeln braucht es etwas Langes und etwas Krummes.',
        [{ if: ['!leine_genommen'], text: 'Am Fischernetz hängt ein loses Stück Leine.' }, { if: ['!gabel_weg', '!nuss_unten', '!has:holzbein'], text: 'Marenna gibt ihre Haargabel für einen Becher her. Hoch oben an der Palme hängt einer. In der Taverne lehnt etwas Langes.' }, { if: ['!gabel_weg', '!nuss_unten'], text: 'Das Holzbein ist lang genug für die Kokosnuss an der Palme.' }, { if: '!gabel_weg', text: 'Marenna sucht etwas, woraus man trinken kann.' }, { text: 'Leine und Gabel passen zusammen. Dann an die Blubberstelle.' }],
        [{ if: ['!leine_genommen'], text: 'Fischernetz antippen und „Nehmen“.' }, { if: ['!gabel_weg', '!nuss_genommen', '!has:holzbein'], text: 'In der Taverne das Holzbein nehmen.' }, { if: ['!gabel_weg', '!nuss_unten'], text: 'Holzbein auf die Palme anwenden.' }, { if: ['!gabel_weg', '!nuss_genommen'], text: 'Die heruntergefallene Kokosnuss aufheben.' }, { if: '!gabel_weg', text: 'Gib Marenna die Kokosnuss.' }, { if: '!angel_gebaut', text: 'Im Inventar die Leine antippen, dann die Gabel.' }, { text: 'Gabelangel auf das Hafenbecken neben dem Pfosten anwenden.' }]
      ]
    },
    {
      id: 'schuppen', title: 'Den Hafenschuppen aufschließen', active: ['schluessel_geangelt', '!kapitel2'], done: 'notiz_genommen',
      tips: [
        [{ if: '!schluessel_blank', text: 'Der Rost muss weg. Jemand am Hafen hat etwas sehr Bissiges.' }, { text: 'Der Schlüssel glänzt. Das Schloss wartet.' }],
        [{ if: ['!saft_getauscht', '!has:holzbein', '!bein_genommen'], text: 'Fipsi tauscht seinen Zitronensaft gegen Krach. In der Taverne lehnt etwas Quietschendes.' }, { if: '!saft_getauscht', text: 'Fipsi will Krach. Dein Holzbein quietscht in drei Tonlagen.' }, { if: '!schluessel_blank', text: 'Saft und rostiger Schlüssel vertragen sich auf eine ungemütliche Art.' }, { if: '!schuppen_offen', text: 'Der blanke Schlüssel gehört ins Schloss am Schuppen.' }, { text: 'Vor der Tür steht eine Kiste.' }],
        [{ if: ['!saft_getauscht', '!bein_genommen'], text: 'In der Taverne das Holzbein nehmen.' }, { if: ['!saft_getauscht', '!nuss_unten'], text: 'Erst mit dem Holzbein die Kokosnuss von der Palme holen, dann das Bein an Fipsi geben.' }, { if: '!saft_getauscht', text: 'Holzbein auf Fipsi anwenden.' }, { if: '!schluessel_blank', text: 'Zitronensaft im Inventar antippen, dann den rostigen Schlüssel.' }, { if: '!schuppen_offen', text: 'Blanken Schlüssel auf den Schuppen anwenden.' }, { text: 'Kiste antippen und „Nehmen“.' }]
      ]
    },
    {
      id: 'notiz', title: 'Die leere Sturm-Notiz zum Sprechen bringen', active: ['notiz_genommen', '!kapitel2'], done: 'notiz_gelesen',
      tips: ['Der Zettel riecht nach Zitrone. Man hat mit Saft geschrieben.', 'Zitronenschrift wird bei Wärme sichtbar. In der Taverne ist es an einer Stelle besonders warm.', 'Geh in die Taverne und wende die Notiz auf die Kerze an.']
    },
    {
      id: 'lied', title: 'Jemanden finden, der die Melodie kennt', active: ['notiz_gelesen', '!kapitel2'], done: 'ende_etappe1',
      tips: ['„Der nichts vergisst und alles nachplappert.“', 'In der Taverne sitzt jemand mit Federn auf einer Stange.', 'Wende die lesbare Notiz auf den Papagei Kiekser an.']
    },
    {
      id: 'saebel', title: 'Einen Säbel beschaffen', active: 'kapitel2', done: 'saebel_fertig',
      tips: [
        'In der Pfannenschmiede wird angeblich nur Rundes geschmiedet.',
        [{ if: '!dengel_behauptet', text: 'Bitte Meister Dengel um einen Säbel.' }, { if: '!dengel_gestanden', text: 'Seine Ausrede ist faul. Du hast ein Gerät gegen Flunkerei.' }, { if: '!kohle_drin', text: 'Für Feuer braucht es Kohle. Marenna tauscht sie gegen Kochgeschirr.' }, { if: '!esse_brennt', text: 'Der Blasebalg macht alles verkehrt herum: Drücken saugt.' }, { text: 'Das Feuer brennt. Sag es Dengel.' }],
        [{ if: '!dengel_behauptet', text: 'Schmiede: Dengel ansprechen, „Ich brauche einen Säbel.“' }, { if: ['!dengel_erwischt', '!dengel_gestanden'], text: 'Sturmkompass auf Meister Dengel anwenden.' }, { if: '!dengel_gestanden', text: 'Dengel ansprechen: „Mein Kompass sagt, das war geflunkert.“' }, { if: ['!kohle_drin', '!has:kohle', '!has:pfanne'], text: 'Am Pfannenregal eine Pfanne nehmen.' }, { if: ['!kohle_drin', '!has:kohle'], text: 'Die Pfanne Tante Marenna in der Taverne geben.' }, { if: '!kohle_drin', text: 'Kohle auf die Esse anwenden.' }, { if: '!esse_brennt', text: 'Blasebalg antippen und „Nehmen“ – also ziehen statt drücken.' }, { text: 'Dengel ansprechen: „Das Feuer brennt.“' }]
      ]
    },
    {
      id: 'karte', title: 'Eine gesiegelte Seekarte holen', active: 'kapitel2', done: 'karte_gesiegelt',
      tips: [
        'Karten und Siegel verwaltet die Gouverneurin in der Kartenstube.',
        [{ if: '!siegel_frei', text: 'Der Große Käse muss glänzen. Am Hafen flattert weiches Tuch.' }, { if: ['!karte_c_geprueft', '!karte_genommen'], text: 'Drei Karten, eine ehrlich. Dein Kompass merkt den Unterschied.' }, { if: '!karte_genommen', text: 'Die ruhige Karte ist die richtige.' }, { text: 'Ohne Siegel gilt sie nicht.' }],
        [{ if: ['!siegel_frei', '!has:wimpeltuch'], text: 'Am Hafen den losen Wimpel nehmen.' }, { if: '!siegel_frei', text: 'Wimpel auf den Großen Käse in der Kartenstube anwenden.' }, { if: ['!karte_c_geprueft', '!karte_genommen'], text: 'Sturmkompass auf die Karte mit dem grünen Band anwenden.' }, { if: '!karte_genommen', text: 'Die grüne Seekarte nehmen.' }, { text: 'Die Karte der Lady geben.' }]
      ]
    },
    {
      id: 'konter', title: 'Mindestens vier Konter lernen', active: 'kapitel2', done: GRAETE_MIN,
      tips: [
        'Wer reden kann, bringt es dir bei. Frag herum.',
        'Fipsi, Hafenmeister Brodel und Barnaby verraten Konter im Gespräch. Marenna und Dengel, wenn du mit ihnen ins Geschäft kommst.',
        [{ if: '!k.loeffel', text: 'Fipsi: „Bring mir bei, wie man frech antwortet.“' }, { if: '!k.schlaf', text: 'Brodel: „Wie wehrt man sich gegen Käpt’n Gräte?“' }, { if: '!k.netz', text: 'Barnaby in der Kartenstube: „Hast du einen Konter für mich?“' }, { if: '!k.ohr', text: 'Mit Fipsi ein Gefecht üben und gewinnen.' }, { if: '!k.vogel', text: 'Marenna eine Pfanne bringen.' }, { text: 'Dengel den Säbel schmieden lassen.' }]
      ]
    },
    {
      id: 'fahrt', title: 'Käpt’n Gräte schlagen und ablegen', active: 'kapitel2', done: 'ende_insel1',
      tips: [
        'Gräte wartet am Hafen. Er nimmt nur mit, wer ihn sprachlos macht.',
        [{ if: '!graete_besiegt', text: 'Zum Gefecht brauchst du Säbel und mindestens vier Konter. Jeder Spruch hat einen Konter, der zum Sinn passt – Gräte formuliert nur anders.' }, { text: 'Er braucht noch die gesiegelte Karte.' }],
        [{ if: '!graete_besiegt', text: 'Gräte ansprechen und herausfordern. Unter „Aufgaben“ stehen deine Konter mit Stichwort: Klinge, Aussehen, Tempo, Plan, Geschwätz, Harmlosigkeit.' }, { text: 'Gräte die gesiegelte Karte geben.' }]
      ]
    }
  ],
  replies: { self: 'Das probiere ich lieber nicht an mir selbst aus.' },
  endCard: { cam: 'abfahrt', title: 'Fortsetzung folgt …', foot: 'Insel 1 geschafft.', text: 'Joris hat eine gesiegelte Karte, einen Säbel mit Deckel und einen beleidigten, aber fahrbereiten Kapitän. Die Quiek-Kajüte verschwindet im Abendrot. Voraus liegt das Schluckauf-Atoll.' }
};
