// Die Schiefe Möwe: Tante Marennas Taverne.
import { J, M, K, F } from '../kurz.js';

// Schlussbild der ersten Etappe
const finale = [
  { lose: 'notiz_lesbar' }, { sound: 'papier' }, J('Kiekser, hör zu: „Wer den Korken ziehen will, braucht die Melodie.“'),
  { anim: ['kiekser', 'aufplustern'] }, K('MELODIE! KRAH! Kann ich. Hab ich nachts vom Fenster gehört. Rückwärts, aber mit Gefühl!'),
  { sound: 'kazoo' }, { anim: ['kiekser', 'singen'] }, { cam: 'fenster' }, { wait: 3.6 },
  { set: 'geist_da' }, { sound: 'geist' }, { wait: 1.6 },
  { anim: ['nebelbart', 'niesen'] }, { wait: 0.7 }, { sound: 'niesen' }, { say: ['nebelbart', 'Ha … haa … HATSCHI! Verzeihung. Seit dreihundert Jahren Seewasser in der Nase.'] },
  { anim: ['joris', 'erschrecken'] }, J('Ein Geist! Mit Schnupfen!'),
  { say: ['nebelbart', 'Käpt’n Nebelbart. Nicht böse, nur erkältet. Wer hat mein Lied gesungen?'] },
  K('ICH! Fast richtig!'),
  { say: ['nebelbart', 'Der Große Wind-Korken klemmt, Junge. Seitdem bläst alles verkehrt herum, und mir läuft die Nase nach oben.'] },
  J('Dann ziehen wir ihn heraus.'),
  { say: ['nebelbart', 'Dafür brauchst du die ganze Melodie, eine Seekarte durchs Nebelriff und jemanden, der dümmer ist als der Korken fest.'] },
  { needle: ['joris', 'dumm'] }, J('… Der Kompass zeigt auf mich.'),
  { say: ['nebelbart', 'Großartig. Wir sehen uns in der Kartenstube. HATSCHI!'] }, { sound: 'niesen' },
  { unset: 'geist_da' }, { wait: 0.8 }, { set: 'ende_etappe1' }
];

export default {
  name: 'Zur schiefen Möwe',
  sky: 'nacht',
  camera: {
    frame: { x: [-4.35, 4.35], y: [-0.1, 3.0], z: [-2.2, 1.9] }, 
    shots: { fenster: { x: [-1.2, 2.6], y: [0.5, 3.0], z: [-2.6, -0.8] } }
  },
  walk: { x: [-3.7, 3.7], z: [-0.1, 1.45] },
  portrait: {
    frame: { x: [-2.9, 2.9], y: [-0.1, 3.1], z: [-2.2, 3.5] },
    walk: { x: [-2.6, 2.6], z: [-0.1, 3.3], blocks: [[0.45, 3.0, 1.1, 1.75]] },
    spawns: { tuer: [-1.8, 2.0, 1.4] },
    shots: { fenster: { x: [-1.4, 2.4], y: [0.3, 3.0], z: [-2.6, 0.2] } },
    objects: {
      ausgang: { at: [-3.05, 0, 2.2], stand: [-2.15, 2.25] },
      holzbein: { at: [-2.5, 0, -1.9], stand: [-2.0, -0.05] },
      kiekser: { at: [-1.75, 0, -0.45], stand: [-0.9, 0.35], scale: 1.2 },
      kerze: { at: [-0.35, 0, 1.55], stand: [-0.4, 2.4] },
      marenna: { at: [1.75, 0, 0.55], stand: [0.55, 0.65] },
      steckbrief: { at: [-1.1, 1.9, -2.42], stand: [-0.7, -0.05] },
      fenster: { at: [0.55, 1.85, -2.42], stand: [0.6, -0.05] },
      geist: { at: [0.7, 0.25, -1.0], stand: [0.3, 0.3] }
    },
    deco: { tresen: [1.75, 0, 1.4], regal: [1.95, 2.25, -2.32], kaese: [-2.3, 1.95, -2.42], laterne1: [-2.8, 2.75, -1.2], laterne2: [3.4, 2.75, -0.6], hocker1: [-1.35, 0, 1.5], hocker2: [-2.5, 0, 0.8], teppich: [-1.2, 0.012, 2.6], fass1: [3.2, 0, -1.65], fass2: [2.5, 0, 3.0] }
  },
  spawns: { tuer: [-3.45, 0.4, 1.2] },
  lights: [[-0.05, 1.35, -0.35, 0xffa648, 5, 6], [-2.6, 2.5, -1.4, 0xffb860, 7, 7], [2.9, 2.5, -0.9, 0xffb860, 7, 7]],
  deco: [
    ['schankraum', { fenster: [0.55, 1.85] }],
    ['tresen', { id: 'tresen', at: [3.2, 0, -0.62] }],
    ['kaeseportrait', { id: 'kaese', at: [-3.35, 1.9, -2.42] }],
    ['regal', { id: 'regal', at: [3.15, 2.15, -2.32] }],
    ['fass', { id: 'fass1', at: [4.55, 0, -1.65] }],
    ['fass', { id: 'fass2', at: [4.6, 0, -0.8], s: 0.8 }],
    ['haengelaterne', { id: 'laterne1', at: [-2.6, 2.75, -1.4] }],
    ['haengelaterne', { id: 'laterne2', at: [4.35, 2.75, -0.9] }],
    ['hocker', { id: 'hocker1', at: [-0.8, 0, -0.65] }],
    ['hocker', { id: 'hocker2', at: [0.75, 0, -0.75] }],
    ['teppich', { id: 'teppich', at: [-2.9, 0.012, 0.6] }]
  ],
  objects: {
    ausgang: {
      name: 'Tür zum Hafenplatz', prop: 'innentuer', at: [-4.55, 0, 0.35], ry: 1.25, stand: [-3.55, 0.5],
      exit: { to: 'hafen', spawn: 'tuer', sound: 'tuer' },
      look: 'Die Tür nach draußen. Dahinter: Abendrot, Hafen, Rückwärtsmöwen.',
      take: 'Wenn ich die Tür mitnehme, zieht es. Marenna zieht dann auch: mich, an den Ohren.',
      talk: 'Die Tür und ich haben uns beim Reinkommen alles gesagt.',
      use: [],
      items: { '*': 'Das braucht die Tür nicht. Sie braucht nur eine Klinke, und die hat sie.', kompass: [{ needle: ['ausgang', 'ruhig'] }, J('Nichts. Die Tür führt ehrlich nach draußen.')] }
    },
    holzbein: {
      name: 'Holzbein in der Ecke', prop: 'holzbein_ecke', at: [-2.65, 0, -1.95], stand: [-2.1, -0.1], visible: '!bein_genommen',
      look: 'Ein einzelnes Holzbein lehnt in der Ecke und wartet auf bessere Zeiten.',
      take: [{ anim: ['joris', 'greifen'] }, { wait: 0.4 }, { sound: 'quietsch' }, { set: 'bein_genommen' }, { give: 'holzbein' }, M('Nimm’s ruhig. Der Besitzer hat jetzt eins aus Kork. Das da quietscht ihm zu sehr.')],
      talk: 'Ich frage das Bein, wie es ihm geht. Es steht halt so rum.',
      use: 'Erst nehmen, dann Unfug.',
      items: { '*': 'Das Bein will damit nichts zu tun haben.', kompass: [{ needle: ['holzbein', 'dumm'] }, J('Die Nadel wippt. Mit diesem Bein wird noch etwas Dummes passieren. Ich freue mich.')] }
    },
    marenna: {
      name: 'Tante Marenna', actor: 'marenna', at: [3.0, 0, -1.15], ry: -0.4, stand: [1.85, 0.15], idle: ['putzen', 'umsehen', 'huefte'],
      look: [{ if: '!gabel_weg', do: ['Tante Marenna, Wirtin der Möwe. In ihrem Dutt steckt eine krumme Gabel als Haarnadel.'] }, { do: 'Marenna trinkt zufrieden aus der Kokosnuss. Ihr Dutt hängt etwas schief.' }],
      take: [[M('Mich nimmt keiner mit. Ich hab Suppe auf dem Feuer.')]],
      talk: [{ dialog: 'marenna' }],
      use: 'Ich benutze Tante Marenna nicht. Ich habe gesehen, was sie mit einem Kochlöffel kann.',
      items: {
        '*': [[M('Schön. Leg’s nicht auf meinen Tresen.')], [M('Damit kann ich weder kochen noch kassieren, Schätzchen.')]],
        kokosnuss: [{ anim: ['joris', 'greifen'] }, { lose: 'kokosnuss' }, { sound: 'schluerf' }, M('Ein Becher! Mit Inhalt! Du bist der erste brauchbare Mann in dieser Woche.'), { set: 'gabel_weg' }, { mood: ['marenna', 'froh'] }, M('Hier, meine Haargabel. Abgemacht ist abgemacht.'), { sound: 'nehmen' }, { give: 'gabel' }],
        notiz: [[M('Zitronenschrift! Damit hat mir mein dritter Verehrer geschrieben. Man muss ihr einheizen, dann redet sie.')]],
        notiz_lesbar: [[M('Melodie, soso. Nachts singt mein Papagei Sachen, die ich ihm nie beigebracht habe.')]],
        pfanne: [{ anim: ['joris', 'greifen'] }, { lose: 'pfanne' }, { sound: 'pfanne' }, { mood: ['marenna', 'froh'] }, M('Eine Pfanne ohne Loch! Ich könnte weinen. Hier, mein bester Sack Holzkohle.'), { set: 'kohle_getauscht' }, { give: 'kohle' }, M('Und weil du ein Schatz bist: Spottet einer über deine Kleider, dann sag …'), M('„Wenigstens interessiert sich ein Vogel für mich. Um dich fliegen alle einen Bogen.“'), { learn: 'vogel' }],
        zitronensaft: [[M('Fipsis Saft? Der hat mir mal die Pfanne blank gebissen. Für Rost ist er unschlagbar.')]],
        kompass: [{ needle: ['marenna', 'ruhig'] }, J('Die Nadel rührt sich nicht. Bei Marenna wird nicht geflunkert.'), M('Natürlich nicht. Außer beim Alter der Suppe.')]
      }
    },
    kiekser: {
      name: 'Papagei Kiekser', prop: 'papagei', at: [-1.75, 0, -1.35], ry: 0.35, stand: [-0.85, 0.15], speaker: 'kiekser',
      look: ['Kiekser. Ein Papagei, der alles nachplappert und das meiste verbessert.', 'Er schaut mich an, als hätte ich ihm Geld geliehen. Oder umgekehrt.'],
      take: [[K('FINGER! LECKER!'), J('Verstanden.')]],
      talk: [{ dialog: 'kiekser' }],
      use: 'Papageien haben keinen Knopf. Ich habe gesucht.',
      items: {
        '*': [[K('NÖ! Krah!')], [K('Kenn ich! Langweilig!')]],
        notiz: [[K('Kalt! EISKALT! Leeres Blatt singt nicht! Krah!')]],
        notiz_lesbar: finale,
        kokosnuss: [[K('Zu groß! Passt nicht in den Schnabel!')]],
        zitronensaft: [[K('SAUER! Weg damit!')]],
        kompass: [{ needle: ['kiekser', 'dumm'] }, J('Die Nadel zeigt auf den Vogel und tanzt.'), K('Selber dumm! Krah!')]
      }
    },
    kerze: {
      name: 'Kerze auf dem Tisch', prop: 'tisch_kerze', at: [-0.05, 0, -0.8], stand: [0.1, 0.1],
      look: ['Eine dicke Kerze auf einem wackligen Tisch. Die Flamme ist gemütlich warm.', 'Wachs, Docht, Wärme. Das Einzige in dieser Taverne, das nicht redet.'],
      take: [[M('Die Kerze bleibt! Sonst esst ihr alle im Dunkeln und lobt die Suppe nicht mehr.')]],
      talk: 'Ich puste sanft Hallo. Die Flamme duckt sich.',
      use: [{ if: 'has:notiz', do: ['Ich wärme mir die Finger. Vielleicht würde Wärme auch etwas anderem guttun, das ich dabeihabe.'] }, { do: 'Ich halte die Hände darüber. Warm. Mehr passiert nicht.' }],
      items: {
        '*': 'Das halte ich nicht ins Feuer. Ich brauche es noch und ich mag meine Augenbrauen.',
        notiz: [{ anim: ['joris', 'greifen'] }, { wait: 0.5 }, { sound: 'knistern' }, J('Ganz vorsichtig über die Flamme …'), { lose: 'notiz' }, { set: 'notiz_gelesen' }, { give: 'notiz_lesbar' }, J('Da! Braune Buchstaben! „Der Große Wind-Korken klemmt auf dem Leuchtturmfels. Wer ihn ziehen will, braucht die Melodie.“'), J('„Frag den, der nichts vergisst und alles nachplappert.“'), { anim: ['kiekser', 'aufplustern'] }],
        holzbein: 'Das Bein anzünden? Dann quietscht und brennt es. Nein.',
        kompass: [{ needle: ['kerze', 'ruhig'] }, J('Eine aufrichtige Flamme.')]
      }
    },
    steckbrief: {
      name: 'Steckbrief', prop: 'steckbrief', at: [-0.95, 1.9, -2.42], stand: [-0.35, 0.1],
      look: ['„GESUCHT: Käpt’n Nebelbart, Geisterpirat. Besondere Kennzeichen: durchsichtig, niest. Belohnung: ein Taschentuch.“'],
      take: 'Er ist festgenagelt. Genau wie meine Meinung, dass Steckbriefe hängen bleiben sollen.',
      talk: 'Das gezeichnete Gesicht guckt, als müsste es gleich niesen.',
      use: 'Ich male ihm keinen Schnurrbart. Er hat schon einen sehr großen.',
      items: { '*': 'Auf den Steckbrief passt das nicht.', kompass: [{ needle: ['steckbrief', 'luege'] }, J('Die Nadel zeigt auf das Wort „gefährlich“ im Kleingedruckten. Gelogen. Interessant.')] }
    },
    fenster: {
      name: 'Fenster zum Leuchtturm', prop: 'fensterrahmen', at: [0.55, 1.85, -2.42], stand: [0.8, 0.0],
      look: ['Draußen wird es Nacht. In der Ferne blinkt der Geister-Leuchtturm.', 'Ab und zu weht ein Kazoo herüber. Falsch, aber hartnäckig.'],
      take: 'Die Aussicht ist unverkäuflich.',
      talk: [[J('Gute Nacht, Leuchtturm.'), { sound: 'kazoo_fern' }, J('Er tutet zurück. Das war nicht abgesprochen.')]],
      use: 'Das Fenster klemmt. Wie offenbar alles, was mit Wind zu tun hat.',
      items: { '*': 'Aus dem Fenster werfe ich nichts. Draußen fliegt alles zurück.', kompass: [{ needle: ['fenster', 'dumm'] }, J('Die Nadel zeigt hinaus zum Turm. Natürlich.')] }
    },
    geist: {
      name: 'Käpt’n Nebelbart', actor: 'nebelbart', at: [1.25, 0.25, -1.6], ry: -0.25, stand: [0.6, 0.0], visible: 'geist_da', float: true, idle: ['umsehen'],
      look: 'Durchsichtig und verschnupft.', take: 'Nebel kann man nicht einstecken.', talk: [[{ say: ['nebelbart', 'Hatschi.'] }]], use: 'Nein.',
      items: { '*': 'Es fällt durch ihn hindurch.', kompass: [{ needle: ['geist', 'ruhig'] }, J('Er ist durch und durch ehrlich. Man sieht es ja.')] }
    }
  }
};
