// Die Kartenstube mit Gouverneurin Lady Pumpernickel, Barnaby und drei Seekarten.
import { J, L, BA } from '../kurz.js';

// Eine der falschen Karten
const falsch = (id, name, at, stand, seed, blick, dumm) => ({
  name, prop: 'kartenstaender', at, stand, seed,
  look: blick,
  take: [
    { if: 'karte_genommen', do: 'Ich habe schon eine Karte. Genau eine, hat sie gesagt.' },
    { if: '!siegel_frei', do: [[L('Finger weg! Ohne Siegel verlässt keine Karte diese Stube.')]] },
    { do: [[J('Ich greife zu …'), L('Falsch! Die führt geradewegs in meine Käsevorratskammer. Zurück damit.')], [J('Diese vielleicht?'), L('Nein. Die hat mein Neffe gemalt. Hängen Sie sie wieder hin.')]] }
  ],
  talk: 'Ich frage die Karte nach dem Weg. Sie zuckt mit den Rändern.',
  use: 'Erst sollte ich wissen, ob sie die richtige ist.',
  items: { '*': 'Das hilft der Karte auch nicht weiter.', kompass: [{ needle: [id, 'dumm'] }, J(dumm)] }
});

export default {
  name: 'Die Kartenstube',
  sky: 'nacht',
  camera: { frame: { x: [-4.45, 4.45], y: [-0.1, 3.0], z: [-2.2, 1.8] } },
  walk: { x: [-3.7, 3.7], z: [-0.45, 1.45] },
  spawns: { eingang: [-3.3, 0.7, 1.2] },
  portrait: {
    frame: { x: [-2.9, 2.9], y: [-0.1, 3.1], z: [-2.2, 3.6] },
    walk: { x: [-2.6, 2.6], z: [-0.45, 3.4] },
    spawns: { eingang: [-1.0, 2.7, 2.2] },
    objects: {
      ausgang: { at: [-3.0, 0, 2.6], stand: [-2.0, 2.7] },
      lady: { at: [-1.9, 0, -0.3], stand: [-1.1, 0.5] },
      kaese: { at: [-0.6, 0, 1.2], stand: [0.45, 1.35] },
      karte_rot: { at: [-0.55, 0, -1.75], stand: [-0.5, -0.4] },
      karte_blau: { at: [0.75, 0, -1.75], stand: [0.7, -0.4] },
      karte_gruen: { at: [2.05, 0, -1.75], stand: [1.9, -0.4] },
      barnaby: { at: [1.85, 0, 1.0], stand: [1.1, 1.9], scale: 1.25 },
      globus: { at: [1.9, 0, 3.0], stand: [0.9, 2.9] },
      bild: { at: [-2.15, 2.25, -2.42], stand: [-1.7, -0.4] }
    },
    deco: { regal: [1.1, 2.5, -2.32], laterne1: [-2.9, 2.75, -0.8], laterne2: [3.2, 2.75, -0.6] }
  },
  lights: [[-2.7, 2.5, -0.9, 0xffc470, 7, 7], [2.8, 2.5, -0.5, 0xffc470, 7, 7]],
  deco: [
    ['stube', {}],
    ['kartenregal', { id: 'regal', at: [1.8, 2.35, -2.32] }],
    ['haengelaterne', { id: 'laterne1', at: [-3.2, 2.75, -0.8] }],
    ['haengelaterne', { id: 'laterne2', at: [4.3, 2.75, -0.6] }],
    ['teppich', { at: [0.2, 0.012, 0.7] }],
    ['fass', { at: [4.7, 0, -1.6], s: 0.8 }]
  ],
  objects: {
    ausgang: {
      name: 'Tür zum Hafen', prop: 'innentuer', at: [-4.65, 0, 0.35], ry: 1.25, stand: [-3.65, 0.55],
      exit: { to: 'hafen', spawn: 'weg', sound: 'tuer' },
      look: 'Hinaus zum Hafen, weg vom Käsegeruch.', take: 'Eine Tür aus dem Amtsgebäude? Das gäbe Formulare.', talk: 'Die Tür ist verbeamtet und schweigt bis Dienstschluss.', use: [],
      items: { '*': 'Die Tür nimmt nichts an. Bestechungsverbot.', kompass: [{ needle: ['ausgang', 'ruhig'] }, J('Der Ausgang ist echt.')] }
    },
    lady: {
      name: 'Gouverneurin Lady Pumpernickel', actor: 'lady', at: [-2.35, 0, -1.0], ry: 0.35, stand: [-1.55, -0.2], idle: ['putzen', 'umsehen', 'huefte'],
      look: [{ if: 'siegel_frei', do: ['Lady Pumpernickel betrachtet sich zufrieden im Käse.'] }, { do: ['Lady Pumpernickel. Gouverneurin, Perücke wie Schlagsahne, Poliertuch im Anschlag. Gesetze erlässt sie nur, wenn kein Käse stumpf ist.'] }],
      take: [[L('Ich bin unveräußerliches Eigentum der Verwaltung.')]],
      talk: [{ dialog: 'lady' }],
      use: 'Die Gouverneurin benutzt andere. Nicht umgekehrt.',
      items: {
        '*': [[L('Ist das Käse? Nein. Dann legen Sie einen Antrag vor.')], [L('Entfernen Sie das aus meinem Amtsbereich.')]],
        kompass: [{ needle: ['lady', 'ruhig'] }, J('Erstaunlich: Eine Politikerin, bei der die Nadel schweigt.'), L('Ich lüge nie. Ich poliere nur die Tatsachen.')],
        wimpeltuch: [[L('Ein Poliertuch! Nicht mir, junger Mann. Dem Großen Käse!')]],
        seekarte_roh: [{ anim: ['lady', 'greifen'] }, { wait: 0.5 }, { sound: 'stempel' }, { lose: 'seekarte_roh' }, { set: 'karte_gesiegelt' }, { give: 'seekarte' }, L('Die grüne. Gute Wahl. WUMMS – amtlich gesiegelt mit echtem Rindenwachs.')],
        seekarte: [[L('Zweimal siegeln wäre Verschwendung von Wachs und Würde.')]]
      }
    },
    kaese: {
      name: [{ if: 'siegel_frei', text: 'Glänzender Großer Käse' }, { text: 'Der Große Käse' }], prop: 'grosskaese', at: [-0.95, 0, -0.75], stand: [-0.2, 0.1], open: 'siegel_frei',
      look: [{ if: 'siegel_frei', do: ['Er glänzt so, dass ich mich darin kämmen könnte. Das Siegel liegt frei.'] }, { do: ['Ein Käserad so groß wie ein Wagenrad. Matt. Beschämend matt. Darunter lugt das Amtssiegel hervor.'] }],
      take: [[L('HAND WEG VOM KÄSE.'), { anim: ['joris', 'erschrecken'] }]],
      talk: 'Guten Tag, Käse. Er reift schweigend.',
      use: [{ if: 'siegel_frei', do: 'Noch glänzender geht nicht, ohne dass jemand blind wird.' }, { do: 'Mit bloßen Fingern gibt das nur Abdrücke. Ich brauche ein Tuch.' }],
      items: {
        '*': 'Damit poliert man keinen Staatskäse.',
        wimpeltuch: [{ anim: ['joris', 'polieren'] }, { sound: 'polieren' }, { wait: 1.2 }, { sound: 'polieren' }, { lose: 'wimpeltuch' }, { set: 'siegel_frei' }, { anim: ['lady', 'jubeln'] }, L('Dieser Glanz! Ich sehe zwei Gouverneurinnen!'), L('Das Siegel ist frei. Wählen Sie EINE Karte von den dreien und bringen Sie sie mir.')],
        kompass: [{ needle: ['kaese', 'ruhig'] }, J('Der Käse ist ehrlich alt.')]
      }
    },
    karte_rot: falsch('karte_rot', 'Seekarte mit rotem Band', [0.65, 0, -1.75], [0.55, -0.4], 1,
      'Eine Karte mit rotem Band. Quer darüber: „Abkürzung!!!“ Drei Ausrufezeichen sind selten ein gutes Zeichen.',
      'Die Nadel tanzt. Diese Abkürzung ist ein sehr dummer Einfall.'),
    karte_blau: falsch('karte_blau', 'Seekarte mit blauem Band', [1.9, 0, -1.75], [1.75, -0.4], 2,
      'Blaues Band. Sehr ordentlich gezeichnet. Das Nebelriff fehlt komplett – wie angenehm. Zu angenehm.',
      'Die Nadel schlägt aus. Wer ein Riff einfach weglässt, plant etwas Dummes.'),
    karte_gruen: {
      name: 'Seekarte mit grünem Band', prop: 'kartenstaender', at: [3.15, 0, -1.75], stand: [2.9, -0.4], seed: 3, visible: '!karte_genommen',
      look: ['Grünes Band, Fettflecken, eine tote Mücke. Sieht benutzt aus.', 'Am Rand steht: „Hier links, sonst blubb.“'],
      take: [
        { if: '!siegel_frei', do: [[L('Finger weg! Ohne Siegel verlässt keine Karte diese Stube.')]] },
        { if: '!karte_c_geprueft', do: 'Blind zugreifen? Bei drei Karten sollte ich erst prüfen, welche nicht flunkert.' },
        { do: [{ anim: ['joris', 'greifen'] }, { wait: 0.4 }, { sound: 'papier' }, { set: 'karte_genommen' }, { give: 'seekarte_roh' }, J('Die grüne nehme ich. Jetzt fehlt nur noch das Siegel der Lady.')] }
      ],
      talk: 'Wohin führst du? Die Mücke auf der Karte weiß es, sagt es aber nicht mehr.',
      use: 'Ich studiere sie. Ich verstehe Mücke.',
      items: { '*': 'Das macht die Karte nicht genauer.', kompass: [{ needle: ['karte_gruen', 'ruhig'] }, { set: 'karte_c_geprueft' }, J('Die Nadel bleibt völlig ruhig. Diese Karte ist ehrlich!')] }
    },
    barnaby: {
      name: 'Barnaby, einäugiger Kartengutachter', prop: 'krabbe', at: [3.55, 0, 0.25], ry: -0.5, stand: [2.7, 0.55], speaker: 'barnaby',
      look: ['Barnaby ist umgezogen. Seine Kiste steht jetzt amtlich in der Ecke.'],
      take: [[BA('Anfassen kostet. Immer noch. Dreifach.'), { sound: 'knack' }]],
      talk: [{ dialog: 'barnaby' }],
      use: 'Barnaby lässt sich nur befragen, nicht bedienen.',
      items: {
        '*': [[BA('Erstens: keine Karte. Zweitens: auch keine Muschel. Drittens: nicht mein Fachgebiet.')]],
        seekarte_roh: [[BA('Erstens: echt. Zweitens: ungesiegelt. Drittens: Die Lady stempelt so gern.')]],
        seekarte: [[BA('Erstens: gesiegelt. Zweitens: gültig. Drittens: Gute Reise, und iss die Mücke nicht.')]],
        kompass: [{ needle: ['barnaby', 'wirr'] }, J('Wieder drei Runden. Treu.'), BA('Konstanz ist eine Zier.')]
      }
    },
    globus: {
      name: 'Globus', prop: 'globus', at: [-3.75, 0, -1.75], stand: [-3.1, -0.4],
      look: 'Ein Globus mit genau dreizehn Inseln. Auf jeder steht eine andere Dummheit.',
      take: 'Die Welt passt nicht in meinen Mantel.', talk: 'Hallo, Welt. Sie dreht sich weg.',
      use: [[{ sound: 'quietsch' }, J('Ich drehe ihn. Er dreht sich rückwärts. Auch hier.')]],
      items: { '*': 'Auf der Welt ist dafür kein Platz.', kompass: [{ needle: ['globus', 'dumm'] }, J('Die Nadel zeigt auf alle dreizehn Inseln nacheinander.')] }
    },
    bild: {
      name: 'Amtliches Käsegemälde', prop: 'steckbriefkaese', at: [-1.2, 2.25, -2.42], stand: [-1.0, -0.4],
      look: '„Die Gouverneurin überreicht sich selbst den Käseorden.“ Öl auf Leinwand, Rinde auf Rahmen.',
      take: 'Kunstraub wäre mein erstes echtes Piratenstück. Ich will aber keins.', talk: 'Das Bild guckt, als schulde ich ihm Steuern.', use: 'Man hängt es nicht um. Nie.',
      items: { '*': 'Das gehört nicht an die Wand.', kompass: [{ needle: ['bild', 'luege'] }, J('Die Nadel zeigt auf die Unterschrift: „Gemalt nach der Natur“. Von wegen.')] }
    }
  }
};
