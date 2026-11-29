// Die Pfannenschmiede von Meister Dengel.
import { J, DE } from '../kurz.js';

export default {
  name: 'Dengels Pfannenschmiede',
  sky: 'abend',
  camera: { frame: { x: [-4.6, 4.6], y: [-0.1, 3.15], z: [-2.4, 2.0] } },
  walk: { x: [-3.9, 3.9], z: [-0.6, 1.45] },
  spawns: { eingang: [-3.0, 0.7, 1.2] },
  portrait: {
    frame: { x: [-2.9, 2.9], y: [-0.1, 3.1], z: [-2.4, 3.6] },
    walk: { x: [-2.6, 2.6], z: [-0.6, 3.4] },
    spawns: { eingang: [-0.9, 2.9, 2.2] },
    objects: {
      ausgang: { at: [-2.3, 0, 3.2], stand: [-1.35, 3.0] },
      regal: { at: [-1.75, 0, -1.95], stand: [-1.6, -0.55] },
      esse: { at: [1.45, 0, -1.8], stand: [0.9, -0.5] },
      blasebalg: { at: [2.25, 0, 0.55], stand: [1.25, 0.7] },
      dengel: { at: [-0.15, 0, -0.35], stand: [-0.35, 0.65] },
      amboss: { at: [0.25, 0, 1.75], stand: [-0.7, 1.9] },
      trog: { at: [-1.95, 0, 1.15], stand: [-0.95, 1.2] },
      schild: { at: [-0.15, 2.45, -2.3], stand: [-0.1, -0.55] }
    },
    deco: { fass1: [2.3, 0, 2.9], fass2: [3.6, 0, -1.4], laterne: [-3.4, 0, -0.6] }
  },
  lights: [[2.45, 1.25, -0.9, 0xff8a30, 6, 6], [-3.4, 2.4, -0.4, 0xffb450, 7, 7]],
  deco: [
    ['hofboden', {}],
    ['meer', { y: -0.55, x: 0 }],
    ['sonne', { at: [13, 3.2, -62] }],
    ['felsen', { at: [-19, -0.6, -40], s: 3.0 }],
    ['werkstatt', { at: [0.4, 0, -2.55] }],
    ['laternenpfahl', { id: 'laterne', at: [-3.9, 0, -0.9] }],
    ['fass', { id: 'fass1', at: [4.7, 0, 0.7] }],
    ['fass', { id: 'fass2', at: [-4.9, 0, 1.5], s: 0.8 }],
    ['kiste', { at: [5.1, 0, -1.2], s: 0.9 }]
  ],
  objects: {
    ausgang: {
      name: 'Weg zum Hafen', prop: 'wegschild', at: [-3.95, 0, 0.55], stand: [-3.0, 0.75], text: ['HAFEN', '←'],
      exit: { to: 'hafen', spawn: 'weg' },
      look: 'Ein Schild zum Hafen. Es zeigt zur Abwechslung in die richtige Richtung.',
      take: 'Wenn ich das Schild mitnehme, findet Dengel nie wieder Kundschaft. Er hat eh kaum welche.',
      talk: 'Das Schild schweigt richtungsweisend.', use: [],
      items: { '*': 'Das Schild braucht nichts. Es hat seine Aufgabe gefunden.', kompass: [{ needle: ['ausgang', 'ruhig'] }, J('Ehrlicher Weg. Selten hier.')] }
    },
    regal: {
      name: 'Pfannenregal', prop: 'pfannenregal', at: [-2.35, 0, -1.65], stand: [-2.1, -0.5], gone: 'pfanne_genommen',
      look: ['Pfannen in allen Größen. Eine hat die Form eines Seesterns. Bestellt und nie abgeholt.', 'Siebzehn Pfannen. Keine einzige Klinge. Fast schon verdächtig gründlich.'],
      take: [
        { if: '!pfanne_genommen', do: [{ anim: ['joris', 'greifen'] }, { wait: 0.4 }, { sound: 'pfanne' }, { set: 'pfanne_genommen' }, { give: 'pfanne' }, DE('Nimm ruhig. Pfannen darf jeder. Pfannen tun keinem weh, außer mit Anlauf.')] },
        { do: 'Eine Pfanne reicht. Ich habe nur zwei Hände und einen Magen.' }
      ],
      talk: 'Ich frage die Pfannen nach ihrem Befinden. Sie wirken eingebrannt.',
      use: 'Kochen kann ich. Behauptet jedenfalls niemand das Gegenteil, der es überlebt hat.',
      items: { '*': 'Das hänge ich nicht dazu. Es würde sich zwischen den Pfannen minderwertig fühlen.', kompass: [{ needle: ['regal', 'unruhig'] }, J('Die Nadel zittert. Hinter so viel Pfanne versteckt sich etwas.')] }
    },
    schild: {
      name: 'Verrußtes Schild', prop: 'russschild', at: [-0.35, 2.35, -2.35], stand: [-0.5, -0.5],
      look: [{ if: 'dengel_gestanden', do: ['Jetzt erkenne ich es: zwei gekreuzte Säbel und „Dengel & Klinge“.'] }, { do: ['Ein Schild, dick mit Ruß bedeckt. Darunter schimmert etwas Langes, Spitzes. Oder ein sehr schlanker Pfannenstiel.'] }],
      take: 'Hängt fest. Vermutlich seit dem Tag, an dem jemand es nicht mehr sehen wollte.',
      talk: 'Was verbirgst du? Es rußt verschwiegen.',
      use: [[{ sound: 'quietsch' }, J('Ich wische mit dem Ärmel. Jetzt ist das Schild gleich schwarz und mein Ärmel auch.')]],
      items: { '*': 'Damit bekomme ich den Ruß nicht ab.', kompass: [{ needle: ['schild', 'luege'] }, J('Die Nadel zeigt auf das Schild. Es verschweigt etwas. Genauer: Jemand hat es übermalt.')] }
    },
    dengel: {
      name: 'Meister Dengel', actor: 'dengel', at: [0.45, 0, -0.85], ry: -0.15, stand: [-0.45, -0.1], idle: ['haemmern', 'umsehen', 'huefte'],
      look: [{ if: 'dengel_gestanden', do: ['Meister Dengel wirkt erleichtert. Und ein bisschen wie jemand, der wieder etwas Spitzes vorhat.'] }, { do: ['Meister Dengel. Arme wie Ankerketten, Schürze voller Brandlöcher, Blick eines Mannes, der „nur Pfannen“ sagt und weiche Knie bekommt.'] }],
      take: [[DE('Ich wiege so viel wie dreißig Pfannen. Viel Erfolg.')]],
      talk: [{ dialog: 'dengel' }],
      use: 'Man benutzt keinen Schmied. Man bittet ihn. Höflich.',
      items: {
        '*': [[DE('Ist das eine Pfanne? Nein? Dann geht es mich nichts an.')], [DE('Hübsch. Kann man darin braten? Dann weg damit.')]],
        kompass: [
          { if: 'dengel_gestanden', do: [{ needle: ['dengel', 'ruhig'] }, J('Jetzt ist er ehrlich. Die Nadel ruht auf ihren Lorbeeren.')] },
          { if: ['dengel_behauptet', '!dengel_erwischt'], do: [{ anim: ['joris', 'zeigen'] }, { needle: ['dengel', 'luege'] }, { set: 'dengel_erwischt' }, J('Die Nadel springt auf Dengel! Nur Pfannen? Von wegen.'), { mood: ['dengel', 'erschrocken'] }, DE('Nimm das petzende Blech weg.')] },
          { if: 'dengel_erwischt', do: [{ needle: ['dengel', 'luege'] }, J('Sie zeigt noch immer auf ihn. Ich sollte ihn darauf ansprechen.')] },
          { do: [{ needle: ['dengel', 'unruhig'] }, J('Noch unentschlossen. Erst muss er etwas behaupten.')] }
        ],
        pfanne: [[DE('Das ist eine von meinen. Gute Arbeit. Bring sie jemandem, der kocht.')]],
        kohle: [[DE('Kohle! Ab damit in die Esse, nicht in meine Arme.')]],
        pfannensaebel: [[DE('Pass gut auf ihn auf. Und brate nichts damit.')]]
      }
    },
    esse: {
      name: [{ if: 'esse_brennt', text: 'Lodernde Esse' }, { text: 'Kalte Esse' }], prop: 'esse', at: [2.35, 0, -1.55], stand: [1.75, -0.5], open: 'kohle_drin', glow: 'esse_brennt',
      look: [{ if: 'esse_brennt', do: ['Die Glut faucht. Endlich ein Feuer, das weiß, was es will.'] }, { if: 'kohle_drin', do: ['Kohle liegt bereit, aber nur ein einsames Fünkchen glimmt. Es braucht Luft.'] }, { do: ['Eine kalte Esse. Nicht ein Krümel Kohle. Hier wurde lange nur lauwarm gedengelt.'] }],
      take: 'Eine Esse in der Tasche ist selbst für meinen Mantel zu viel.',
      talk: [{ if: 'esse_brennt', do: 'Ich sage der Glut, dass sie gut aussieht. Sie errötet.' }, { do: 'Ich hauche ihr Mut zu. Das reicht nicht ganz.' }],
      use: [{ if: 'esse_brennt', do: 'Hände weg, sie ist jetzt bei der Arbeit.' }, { if: 'kohle_drin', do: 'Zum Anfachen ist der Blasebalg nebenan da.' }, { do: 'Ohne Kohle passiert hier gar nichts.' }],
      items: {
        '*': 'Das werfe ich nicht in die Esse. Ich hänge daran, oder jemand anderes tut es.',
        kohle: [{ anim: ['joris', 'greifen'] }, { wait: 0.4 }, { sound: 'plumps' }, { lose: 'kohle' }, { set: 'kohle_drin' }, J('Kohle drin. Das letzte Fünkchen schaut interessiert.')],
        pfanne: 'Braten, ohne Feuer? So verzweifelt bin ich noch nicht.',
        kompass: [{ needle: ['esse', 'ruhig'] }, J('Asche lügt nicht.')]
      }
    },
    blasebalg: {
      name: 'Blasebalg', prop: 'blasebalg', at: [3.7, 0, -0.9], ry: -0.6, stand: [2.85, -0.25], glow: 'esse_brennt',
      look: [{ if: 'esse_brennt', do: ['Er schnauft zufrieden vor sich hin. Rückwärts, aber zufrieden.'] }, { do: ['Ein großer Blasebalg. Daran klebt ein Zettel: „Seit dem Flautendrehen: Drücken SAUGT.“'] }],
      take: [
        { if: 'esse_brennt', do: 'Das Feuer brennt. Weiteres Ziehen wäre Angeberei.' },
        { if: 'kohle_drin', do: [{ anim: ['joris', 'greifen'] }, { wait: 0.4 }, { sound: 'blasebalg' }, { wait: 0.5 }, { sound: 'blasebalg' }, { set: 'esse_brennt' }, J('Wenn Drücken saugt, dann ZIEHE ich eben. Und es pustet!'), { anim: ['dengel', 'staunen'] }, DE('Feuer! Seit drei Tagen das erste Feuer! Sag mir Bescheid, ob du immer noch was Spitzes willst.')] },
        { do: [{ sound: 'blasebalg' }, J('Ich ziehe am Griff. Er bläst Asche in die Gegend. Ohne Kohle hat das keinen Sinn.')] }
      ],
      talk: 'Schnauf mal. Er schweigt, beleidigt luftleer.',
      use: [
        { if: 'esse_brennt', do: 'Läuft. Ich fasse nichts mehr an, was läuft.' },
        { do: [{ sound: 'zisch' }, J('Ich drücke kräftig. Er SAUGT. Der Zettel hatte recht. In dieser Windlage ist alles verkehrt herum.')] }
      ],
      items: { '*': 'Der Blasebalg will das nicht einatmen.', kompass: [{ needle: ['blasebalg', 'dumm'] }, J('Die Nadel schlägt aus, sobald ich ans Drücken denke. Dann eben nicht drücken.')] }
    },
    amboss: {
      name: 'Amboss', prop: 'amboss', at: [1.5, 0, 0.0], stand: [0.55, 0.45],
      look: ['Ein Amboss, blank von tausend Pfannenböden.', 'Schwer, geduldig und völlig unbeeindruckt von mir.'],
      take: 'Ich habe es versucht. Mein Rücken hat Nein gesagt, bevor ich fragen konnte.',
      talk: 'Ein Gespräch mit einem Amboss ist sehr einseitig. Und sehr hart.',
      use: [[{ sound: 'amboss' }, J('KLING! Dengel schaut, als hätte ich sein Klavier verstimmt.')]],
      items: { '*': 'Draufhauen würde ihm nicht schaden, dem anderen Ding schon.', pfanne: [[{ sound: 'amboss' }, DE('He! Die ist fertig! Die wird nicht nachgedengelt!')]], kompass: [{ needle: ['amboss', 'ruhig'] }, J('Härter als jede Lüge.')] }
    },
    trog: {
      name: 'Löschtrog', prop: 'trog', at: [-2.75, 0, -0.25], ry: 0.4, stand: [-1.85, 0.1],
      look: ['Ein Trog voll Löschwasser. Obenauf schwimmt eine Möwenfeder, natürlich mit dem Kiel voran.'],
      take: 'Löschwasser zum Mitnehmen. Nein, ich habe nichts mehr, woraus man trinken kann.',
      talk: 'Blubb sage ich. Der Trog bleibt still. Das Hafenbecken war gesprächiger.',
      use: [[{ sound: 'platsch' }, J('Ich tauche die Finger ein. Kalt, nass, ehrlich.')]],
      items: { '*': 'Das wird nicht gewässert.', kompass: [{ needle: ['trog', 'ruhig'] }, J('Stilles Wasser, stille Nadel.')] }
    }
  }
};
