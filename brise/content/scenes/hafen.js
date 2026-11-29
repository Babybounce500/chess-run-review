// Hafenplatz der Quiek-Kajüte: Daten für Bühne (deco, objects) und Regeln.
// Koordinaten: x nach rechts, z zur Kamera hin, y nach oben. stand = wo Joris hingeht.
import { J, BR, F, BA, G } from '../kurz.js';
import { finale2 } from '../abfahrt.js';

export default {
  name: 'Hafenplatz, Quiek-Kajüte',
  sky: 'abend',
  camera: {
    frame: { x: [-4.7, 4.7], y: [-0.1, 3.15], z: [-2.5, 2.35] },
    shots: { duell: { x: [-2.6, 3.0], y: [-0.2, 2.6], z: [-0.2, 0.9] }, abfahrt: { x: [-4.6, 5.0], y: [-0.5, 3.4], z: [-11, -8], pitch: 28 } }
  },
  walk: { x: [-4.2, 4.2], z: [-1.25, 1.25] },
  spawns: { start: [-2.0, 0.75, 0.5], tuer: [-3.5, -0.75, 0.7], weg: [0.1, -0.6, 0.2] },
  duel: { you: [-0.85, 0.35], foe: [1.25, 0.35] },
  heroGone: 'abfahrt',
  portrait: {
    frame: { x: [-3.05, 3.05], y: [-0.1, 3.2], z: [-2.5, 4.3] },
    walk: { x: [-2.75, 2.75], z: [-1.25, 4.3], blocks: [[-0.05, 3.3, 1.45, 3.1]] },
    spawns: { start: [-1.6, 1.0, 0.5], tuer: [-2.2, -0.75, 0.7], weg: [0.2, -0.6, 0.2] },
    duel: { you: [-1.1, 0.4], foe: [1.0, 0.4] },
    shots: { duell: { x: [-2.0, 1.9], y: [0, 2.5], z: [-0.2, 0.9] }, abfahrt: { x: [-3.2, 3.4], y: [-0.5, 3.4], z: [-11, -8], pitch: 32 } },
    objects: {
      taverne: { at: [-2.55, 0, -2.3], stand: [-2.35, -0.9] },
      wegweiser: { at: [0.75, 0, -1.95], stand: [0.3, -1.0] },
      palme: { at: [-0.75, 0, -2.35], stand: [-0.8, -1.2] },
      nuss: { at: [-1.2, 0, -1.45], stand: [-1.0, -0.95] },
      fipsi: { at: [-1.65, 0, 0.2], stand: [-0.75, 0.55] },
      brodel: { at: [1.35, 0, -0.35], stand: [0.5, 0.3] },
      schuppen: { at: [2.35, 0, -2.4], stand: [2.1, -1.2] },
      kiste: { at: [2.8, 0, -1.4], stand: [2.4, -0.8] },
      netz: { at: [-2.1, 0, 2.2], stand: [-1.1, 2.1] },
      barnaby: { at: [1.75, 0, 3.85], stand: [0.75, 3.8], scale: 1.25 },
      graete: { at: [1.6, 0, 3.85], stand: [0.55, 3.8] },
      wimpel: { at: [-2.2, 0, 4.0], stand: [-1.3, 3.8] },
      leuchtturm: { at: [2.0, -1.3, -9.5], scale: 0.75 },
      moewe: { at: [0.9, 2.9, -1.6], stand: [0.6, -0.9], scale: 1.2 }
    },
    deco: { fass1: [-3.5, 0, 0.9], fass2: [-3.7, 0, 1.6], fass3: [3.6, 0, -1.7], kisten: [3.7, 0, 4.4], laterne: [2.45, 0, 0.7], kiste: [-2.6, 0, -1.2] }
  },
  lights: [[-3.15, 2.25, -1.5, 0xffb450, 9, 7], [3.9, 2.4, 0.1, 0xffa040, 8, 7]],
  deco: [
    ['kai', {}],
    ['meer', { y: -0.55 }],
    ['sonne', { at: [-11, 3.0, -62] }],
    ['felsen', { at: [-17, -0.6, -42], s: 3.2 }],
    ['felsen', { at: [19, -0.6, -34], s: 2.2 }],
    ['schiff', { at: [-8.5, -0.5, -16], ry: 0.35 }],
    ['kahn', { id: 'kahn', at: [0.3, -0.55, -9.0], gone: 'abfahrt', crew: ['joris', 'graete', 'nebelbart'] }],
    ['boot', { at: [6.3, -0.45, 1.9], ry: 1.2 }],
    ['laternenpfahl', { id: 'laterne', at: [3.9, 0, -0.1] }],
    ['fass', { id: 'fass1', at: [-4.75, 0, -0.55] }],
    ['fass', { id: 'fass2', at: [-5.25, 0, 0.05], s: 0.85 }],
    ['fass', { id: 'fass3', at: [4.85, 0, -1.7] }],
    ['kisten', { id: 'kisten', at: [5.2, 0, -0.5] }],
    ['kiste', { id: 'kiste', at: [-0.55, 0, -1.85], s: 0.75 }],
    ['poller', { at: [0.15, 0, 1.5] }],
    ['poller', { at: [3.15, 0, 1.5] }],
    ['wimpel', { from: [-3.2, 3.2, -2.1], to: [2.9, 3.05, -2.4] }]
  ],
  objects: {
    taverne: {
      name: 'Tür zur Schiefen Möwe', prop: 'tavernenhaus', at: [-3.7, 0, -2.2], ry: 0.18, stand: [-3.5, -0.9],
      exit: { to: 'taverne', spawn: 'tuer', sound: 'tuer' },
      look: ['„Zur schiefen Möwe“. Wirtin: Tante Marenna. Das Schild hängt gerade, damit der Name stimmt, ist das Haus schief.', 'Es riecht nach Fischsuppe und Geheimnissen. Hauptsächlich nach Fischsuppe.'],
      take: 'Ein ganzes Wirtshaus passt nicht in meine Manteltasche. Ich habe nachgemessen.',
      talk: [[J('Hallo, Tür!'), J('Sie knarrt unverbindlich.')], 'Mit Türen rede ich erst wieder, wenn eine antwortet.'],
      use: [],
      items: { '*': ['Die Tür braucht das nicht. Sie ist offen.', 'Ich klopfe damit an. Drinnen ruft jemand: „Ist offen, du Held!“'], kompass: [{ needle: ['taverne', 'ruhig'] }, J('Die Nadel döst. Türen lügen nicht, die quietschen nur.')] }
    },
    wegweiser: {
      name: [{ if: 'kapitel2', text: 'Wegweiser: weiterreisen' }, { text: 'Wegweiser' }], direct: 'kapitel2', prop: 'wegweiser', at: [0.75, 0, -2.15], stand: [0.25, -1.15],
      look: [{ if: 'kapitel2', do: ['Schmiede und Kartenstube sind wieder offen. Der Sperrzettel hängt nur noch an einer Ecke.'] }, { do: [{ cycle: ['Drei Schilder: „Pfannenschmiede“, „Kartenstube“, „Leuchtturm (nicht empfohlen)“.', 'Darunter klebt ein Zettel: „Wege zur Schmiede und Kartenstube wegen rückwärts fliegender Möwen vorerst gesperrt. Die Gouverneurin (poliert gerade Käse).“'] }] }],
      take: 'Ohne Wegweiser finde ich nicht mal heraus, wo ich nicht hingehen soll.',
      talk: 'Er zeigt in drei Richtungen gleichzeitig. Mit so jemandem kann man nicht diskutieren.',
      use: [{ if: 'kapitel2', do: [{ dialog: 'reise' }] }, { do: [{ sound: 'quietsch' }, J('Ich drehe das Leuchtturmschild. Es dreht sich beleidigt zurück.')] }],
      items: { '*': 'Das beeindruckt den Wegweiser nicht. Er hat seine Richtung gefunden.', kompass: [{ needle: ['wegweiser', 'dumm'] }, J('Die Nadel zittert beim Leuchtturmschild. Da oben wartet eine große Dummheit. Vermutlich auf mich.')] }
    },
    palme: {
      name: 'Palme', prop: 'palme', at: [-1.75, 0, -2.1], stand: [-1.75, -1.1], gone: 'nuss_unten',
      look: [
        { if: '!nuss_unten', do: ['Oben hängt eine einzelne Kokosnuss. Sie hängt genau eine Armlänge zu hoch. Oder eine Beinlänge.'] },
        { do: ['Eine Palme ohne Nuss. Sie sieht erleichtert aus.', 'Die Palme wedelt. Nachtragend ist sie nicht.'] }
      ],
      take: 'Die Palme ist mit der Insel verwachsen. Die beiden wollen zusammenbleiben.',
      talk: [[J('Na, alte Palme?'), J('Sie raschelt. Ich nehme das als „Frag nicht“.')], 'Sie schweigt. Palmen sind gute Zuhörer und schlechte Ratgeber.'],
      use: [{ if: '!nuss_unten', do: ['Ich rüttle am Stamm. Die Nuss rührt sich nicht. Ich brauche etwas Langes, mit dem ich oben hinkomme.'] }, { do: 'Noch einmal rütteln bringt höchstens eine beleidigte Eidechse.' }],
      items: {
        '*': 'Damit komme ich nicht bis zur Krone. Und werfen möchte ich es nicht.',
        holzbein: [
          { if: '!nuss_unten', do: [{ anim: ['joris', 'schlagen'] }, { wait: 0.5 }, { sound: 'quietsch' }, { wait: 0.25 }, { sound: 'plumps' }, { set: 'nuss_unten' }, J('Quiiietsch – KLONK! Die Nuss gibt sich geschlagen.'), { anim: ['fipsi', 'staunen'] }, F('Nicht schlecht, Langer. Und scheußlich laut. Ich mag das.')] },
          { do: 'Oben ist nichts mehr. Ich würde nur noch Blätter beleidigen.' }
        ],
        angel: 'Eine Angel in der Palme. Damit fängt man höchstens Spott.',
        kompass: [{ needle: ['palme', 'ruhig'] }, J('Die Palme ist ehrlich bis in die Wurzeln.')]
      }
    },
    nuss: {
      name: 'Heruntergefallene Kokosnuss', prop: 'kokosnuss_boden', at: [-2.25, 0, -1.25], stand: [-2.0, -0.75], visible: ['nuss_unten', '!nuss_genommen'],
      look: 'Oben ist ein Deckel abgeplatzt. Halbvoll. Ein Becher mit Haaren.',
      take: [{ anim: ['joris', 'buecken'] }, { wait: 0.45 }, { sound: 'nehmen' }, { set: 'nuss_genommen' }, { give: 'kokosnuss' }, J('Eingesackt. Vorsichtig, sie schwappt.')],
      talk: 'Ich rede nicht mit Obst. Ist eine Kokosnuss Obst? Siehst du, jetzt bin ich verunsichert.',
      use: 'Erst mitnehmen. Auf dem Pflaster trinkt es sich so unwürdig.',
      items: { '*': 'Die Nuss möchte nur mitgenommen werden.', kompass: [{ needle: ['nuss', 'ruhig'] }, J('Die Nadel bleibt ruhig. In der Nuss ist wirklich nur Kokosmilch.')] }
    },
    fipsi: {
      name: 'Fipsi der Frechdachs', actor: 'fipsi', at: [-0.65, 0, -1.15], ry: 0.35, stand: [0.15, -0.5], idle: ['wippen', 'jonglieren_stein', 'umsehen'],
      look: [{ if: '!saft_getauscht', do: ['Fipsi. Etwa zehn Jahre alt, davon elf auf der Straße. Aus der Jackentasche guckt ein Fläschchen Zitronensaft.'] }, { do: 'Fipsi übt auf dem Holzbein einen Marsch. Die Nachbarn üben Auswandern.' }],
      take: [[F('Finger weg! Ich bin nicht mal als Souvenir zu haben.')]],
      talk: [{ dialog: 'fipsi' }],
      use: 'Man benutzt keine Menschen. Fipsi sieht das anders, aber das ist sein Problem.',
      items: {
        '*': [[F('Und was soll ich damit? Ich nehm nur Sachen, die Krach machen.')], [F('Nee. Zu leise.')]],
        holzbein: [
          { if: 'nuss_unten', do: [{ sound: 'quietsch' }, F('Das quietscht ja wie eine Möwe im Rückwärtsgang. GEKAUFT!'), { lose: 'holzbein' }, { sound: 'nehmen' }, { give: 'zitronensaft' }, { set: 'saft_getauscht' }, F('Hier, mein Zitronensaft. Vorsicht, der hat Attitüde. Frisst Rost zum Frühstück.'), { anim: ['fipsi', 'jubeln'] }] },
          { do: [F('Ein Quietschebein! Will ich haben. Aber du guckst die ganze Zeit zur Palme hoch.'), F('Mach erst, was du damit vorhast. Dann reden wir.')] }
        ],
        kokosnuss: [[F('Behalt die Suppenschüssel. Tante Marenna sucht seit Tagen Becher, frag die.')]],
        notiz: [[F('Leerer Zettel? Mein Zeugnis sah genauso aus. Bis Mutter es an die Kerze hielt.')]],
        kompass: [{ needle: ['fipsi', 'dumm'] }, J('Die Nadel zeigt auf Fipsi und vibriert vor Begeisterung. Er plant etwas.'), F('Das Ding petzt! Wehe, du erzählst das mit den Heringen im Briefkasten.')]
      }
    },
    brodel: {
      name: 'Hafenmeister Brodel', actor: 'brodel', at: [2.0, 0, -1.05], ry: -0.4, stand: [1.15, -0.4], idle: ['kratzen', 'bauch', 'umsehen'],
      look: [{ if: '!gestanden', do: ['Hafenmeister Brodel. Er bewacht seinen Schuppen mit dem Bauch. Am Gürtel hängt ein leerer Schlüsselring.'] }, { do: 'Brodel schaut betreten zum Hafenbecken. Lügen steht ihm nicht, Ehrlichkeit auch nur knapp.' }],
      take: [[BR('Ich bin im Dienst! Mitnehmen kann man mich erst nach Feierabend.')]],
      talk: [{ dialog: 'brodel' }],
      use: 'Brodel lässt sich nicht benutzen. Er lässt sich kaum bewegen.',
      items: {
        '*': [[BR('Steck das wieder ein, bevor ich ein Formular dafür finden muss.')], [BR('Dafür bin ich nicht zuständig. Ich bin für Schiffe zuständig und für Schläfchen.')]],
        kompass: [
          { if: 'gestanden', do: [{ needle: ['brodel', 'ruhig'] }, J('Die Nadel ruht. Im Moment ist Brodel bis auf die Knochen ehrlich.')] },
          { if: ['brodel_behauptet', '!luege_entlarvt'], do: [{ anim: ['joris', 'zeigen'] }, { needle: ['brodel', 'luege'] }, { set: 'luege_entlarvt' }, J('Die Nadel schnappt herum und zeigt mitten auf Brodel. Von wegen Möwe!'), { mood: ['brodel', 'erschrocken'] }, BR('Das … das Ding ist bestimmt kaputt.'), J('Darüber sollten wir reden.')] },
          { if: 'luege_entlarvt', do: [{ needle: ['brodel', 'luege'] }, J('Zeigt immer noch auf ihn. Ich sollte ihn darauf ansprechen.')] },
          { do: [{ needle: ['brodel', 'unruhig'] }, J('Die Nadel zittert unentschlossen. Bisher hat er nichts behauptet. Erst reden, dann prüfen.')] }
        ],
        rostschluessel: [[BR('Mein Schlüssel! Äh – der sieht ja aus. Mach das Schloss selbst auf, ich fasse keinen Rost an.')]],
        blankschluessel: [[BR('So blank war der nie! Schließ ruhig auf. Ich muss mich noch von dem Anblick erholen.')]],
        zitronensaft: [[BR('Saft? Im Dienst? Nur mit Schirmchen.')]]
      }
    },
    schuppen: {
      name: [{ if: 'schuppen_offen', text: 'Offener Hafenschuppen' }, { text: 'Hafenschuppen' }], prop: 'schuppen', at: [3.35, 0, -2.35], ry: -0.12, open: 'schuppen_offen', stand: [2.9, -1.05],
      look: [{ if: 'schuppen_offen', do: ['Offen! Drinnen: Taue, ein Anker und der Geruch von unerledigtem Papierkram.'] }, { do: ['Der Hafenschuppen. Die Tür hat ein dickes Schloss, auf dem „Brodel. Pfoten weg.“ steht.'] }],
      take: 'Zu groß, zu schwer, zu wenig meins.',
      talk: 'Ich flüstere durchs Schlüsselloch: „Ist da wer?“ Der Schuppen hat Anstand und schweigt.',
      use: [
        { if: 'schuppen_offen', do: ['Ich stecke den Kopf hinein. Alles Wichtige liegt in der Kiste vor der Tür.'] },
        { if: 'has:blankschluessel', do: ['Mit der Hand allein geht das nicht auf. Dafür habe ich doch den blanken Schlüssel.'] },
        { do: ['Abgeschlossen. Ohne Schlüssel geht hier nichts.'] }
      ],
      items: {
        '*': [{ if: 'schuppen_offen', do: 'Der Schuppen ist schon offen. Mehr kann man von ihm nicht verlangen.' }, { do: 'Damit bekomme ich das Schloss nicht auf. Es verlangt seinen eigenen Schlüssel.' }],
        blankschluessel: [{ anim: ['joris', 'greifen'] }, { wait: 0.4 }, { sound: 'schloss' }, { set: 'schuppen_offen' }, { lose: 'blankschluessel' }, J('Klick! Er passt wie angegossen und bleibt auch gleich stecken.'), BR('Die Kiste vor der Tür. Da drin ist, was ich nachts am Leuchtturmfels gefunden habe.')],
        rostschluessel: [[{ sound: 'quietsch' }, J('Der Rost ist so dick, dass der Schlüssel nicht mal bis zum Bart reingeht. Der braucht etwas Bissiges.')]],
        gabel: 'Ich stochere im Schloss. Das Schloss lacht auf Schlossisch.',
        holzbein: [[{ sound: 'quietsch' }, J('Die Tür eintreten, mit Leihbein? Brodel guckt. Lieber nicht.')]],
        kompass: [{ needle: ['schuppen', 'unruhig'] }, J('Die Nadel wackelt. Hinter dieser Tür liegt etwas, das mit sehr großen Dummheiten zu tun hat.')]
      }
    },
    kiste: {
      name: 'Kiste mit Fundsachen', prop: 'fundkiste', at: [3.95, 0, -1.45], stand: [3.4, -0.85], visible: ['schuppen_offen', '!notiz_genommen'],
      look: 'Fundsachen: ein linker Stiefel, ein Gebiss und obenauf ein zerknitterter Zettel.',
      take: [{ anim: ['joris', 'buecken'] }, { wait: 0.45 }, { sound: 'papier' }, { set: 'notiz_genommen' }, { give: 'notiz' }, J('Den Zettel nehme ich. Das Gebiss darf bleiben.'), J('Nanu. Er ist völlig leer. Und er riecht nach Zitrone.'), BR('Leer? Dann frag den Papagei in der Möwe. Der ruft seit gestern dauernd „Warm! Wärmer!“')],
      talk: 'Ich grüße das Gebiss. Es klappert nicht zurück, zum Glück.',
      use: 'Wühlen kann ich später. Erst nehme ich, was wichtig aussieht.',
      items: { '*': 'Das kommt mir nicht in die Fundsachen. Ich brauche es noch.', kompass: [{ needle: ['kiste', 'unruhig'] }, J('Die Nadel zuckt beim Zettel. Da steht mehr drauf, als man sieht.')] }
    },
    netz: {
      name: 'Fischernetz', prop: 'netz', at: [-3.75, 0, 0.75], ry: 0.55, stand: [-2.85, 0.75], gone: 'leine_genommen',
      look: [{ if: '!leine_genommen', do: ['Ein altes Netz zum Trocknen. Unten baumelt ein langes loses Stück Leine.'] }, { do: 'Das Netz hat jetzt ein Loch mehr. Bei so vielen fällt das nicht auf.' }],
      take: [
        { if: '!leine_genommen', do: [{ anim: ['joris', 'greifen'] }, { wait: 0.4 }, { sound: 'nehmen' }, { set: 'leine_genommen' }, { give: 'leine' }, J('Das lose Stück nehme ich. Für Wissenschaft und Notfälle.')] },
        { do: 'Mehr Netz brauche ich nicht. Ich fange keine Wale, ich fange Antworten.' }
      ],
      talk: 'Ich spreche das Netz an. Es hängt an jedem Wort.',
      use: [{ if: '!leine_genommen', do: ['Ich zupfe am losen Ende. Das könnte ich einfach mitnehmen.'] }, { do: 'Zum Fischen ist das Netz zu löchrig und ich zu ungeduldig.' }],
      items: { '*': 'Ich will das nicht im Netz verheddern. Da findet es keiner wieder.', kompass: [{ needle: ['netz', 'ruhig'] }, J('Ein ehrliches Netz. Jedes Loch ist echt.')] }
    },
    becken: {
      name: [{ if: ['gestanden', '!schluessel_geangelt'], text: 'Blubberstelle (hier liegt der Schlüssel)' }, { text: 'Hafenbecken' }], prop: 'becken', at: [1.65, -0.12, 2.27], stand: [1.65, 1.2], glow: ['gestanden', '!schluessel_geangelt'],
      look: [
        { if: ['gestanden', '!schluessel_geangelt'], do: ['Genau neben dem Pfosten, wo es blubbert, blitzt etwas Rostiges. Zu tief für den Arm.'] },
        { do: ['Hafenwasser. Trüb wie eine Steuererklärung.', 'Es blubbert neben dem Pfosten. Vielleicht ein Fisch mit Verdauung.'] }
      ],
      take: 'Wasser zum Mitnehmen habe ich genug. In den Stiefeln.',
      talk: [[J('Blubb.'), J('Es blubbt zurück. Wir verstehen uns, kommen aber nicht weiter.')]],
      use: [{ if: ['gestanden', '!schluessel_geangelt'], do: ['Hineinfassen? Zu tief. Ich bräuchte eine Angel: etwas Langes mit etwas Krummem dran.'] }, { do: 'Ich bade grundsätzlich nur an Feiertagen.' }],
      items: {
        '*': 'Das werfe ich nicht ins Wasser. Es kann vermutlich nicht schwimmen.',
        angel: [
          { if: 'schluessel_geangelt', do: 'Hier ist nichts mehr zu holen außer Algen mit Charakter.' },
          { if: 'gestanden', do: [{ anim: ['joris', 'angeln'] }, { sound: 'platsch' }, { wait: 0.9 }, { sound: 'nehmen' }, { set: 'schluessel_geangelt' }, { lose: 'angel' }, { give: 'rostschluessel' }, J('Hab ihn! Den Schlüssel. Die Angel hat dabei ihr Leben ausgehaucht.'), J('Er ist völlig verrostet. So kommt der in kein Schloss.')] },
          { do: 'Ich angle nicht ins Blaue. Erst muss ich wissen, was ich hier suche und wo genau.' }
        ],
        leine: 'Nur mit Leine fange ich nichts. Unten muss etwas Krummes dran.',
        gabel: 'Die Gabel allein ist zu kurz. Mit einer Leine dran sähe das anders aus.',
        holzbein: [[{ sound: 'platsch' }, J('Ich stochere mit dem Bein. Zu kurz, und jetzt ist es nass und quietscht beleidigt.')]],
        kompass: [{ if: ['gestanden', '!schluessel_geangelt'], do: [{ needle: ['becken', 'ruhig'] }, J('Die Nadel bleibt ruhig. Diesmal hat Brodel die Wahrheit gesagt.')] }, { do: [{ needle: ['becken', 'ruhig'] }, J('Wasser lügt nicht. Es spiegelt nur.')] }]
      }
    },
    barnaby: {
      name: 'Barnaby, einäugiger Kartengutachter', visible: '!kapitel2', prop: 'krabbe', at: [3.65, 0, 0.8], ry: -0.5, stand: [2.8, 0.75], speaker: 'barnaby',
      look: ['Eine Krabbe mit Augenklappe auf einer Kiste. Schildchen: „Barnaby, Gutachten aller Art. Immer drei Meinungen.“', 'Barnaby hat ein Auge und drei Ansichten. Die Rechnung geht nirgends auf.'],
      take: [[BA('Anfassen kostet. Erstens zwei Muscheln. Zweitens meine Würde. Drittens KNEIF.'), { sound: 'knack' }]],
      talk: [{ dialog: 'barnaby' }],
      use: 'Barnaby ist kein Nussknacker, auch wenn er die Zangen dazu hat.',
      items: {
        '*': [[BA('Gutachten: Erstens wertlos. Zweitens unbezahlbar. Drittens, nimm es weg, es kitzelt.')], [BA('Erstens: Fälschung. Zweitens: Original einer Fälschung. Drittens: Mittagspause.')]],
        notiz: [[BA('Erstens: leer. Zweitens: voll mit Unsichtbarem. Drittens: Unsichtbares wird bei Wärme scheu und zeigt sich.')]],
        notiz_lesbar: [[BA('Erstens: echt. Zweitens: dringend. Drittens: der Vogel in der Möwe plappert alles nach. Auch Melodien.')]],
        kompass: [{ needle: ['barnaby', 'wirr'] }, J('Die Nadel dreht drei Runden und gibt auf.'), BA('Drei Meinungen. Eine stimmt immer.')]
      }
    },
    graete: {
      name: 'Käpt’n Gräte', actor: 'graete', at: [3.65, 0, 0.7], ry: -0.7, stand: [2.7, 0.8], visible: ['kapitel2', '!abfahrt'], idle: ['huefte', 'umsehen', 'kratzen'],
      look: ['Käpt’n Gräte. Lang, dünn, grätig. Er sieht aus, als hätte er heute schon drei Leute sprachlos gemacht.'],
      take: [[G('Mich nimmt man nicht. Man wird von mir mitgenommen.')]],
      talk: [{ dialog: 'graete' }],
      use: 'Gräte lässt sich nicht benutzen. Er benutzt Fremdwörter.',
      items: {
        '*': [[G('Beeindruckt mich nicht.')], [G('Steck das ein, bevor ich darüber spotte.')]],
        pfannensaebel: [[G('Schöner Deckel. Wenn du fechten willst, sprich mich an und fordere mich ordentlich heraus.')]],
        seekarte_roh: [[G('Ohne Siegel ist das Geschmiere.')]],
        seekarte: [{ if: 'graete_besiegt', do: finale2 }, { do: [G('Gute Karte. Aber erst schlägst du mich im Wortgefecht.')] }],
        kompass: [{ needle: ['graete', 'dumm'] }, J('Die Nadel zeigt auf ihn. Er hat vor, quer durchs Nebelriff zu segeln. Mit mir.')]
      }
    },
    wimpel: {
      name: 'Loser Wimpel', prop: 'wimpelpfahl', at: [0.05, 0, -2.45], stand: [-0.1, -1.2], visible: 'kapitel2', gone: 'wimpel_genommen',
      look: [{ if: '!wimpel_genommen', do: ['Ein einzelner Wimpel hat sich losgerissen. Weiches Segeltuch, wie zum Polieren gemacht.'] }, { do: ['Ein nackter Pfahl. Er schämt sich ein bisschen.'] }],
      take: [{ if: '!wimpel_genommen', do: [{ anim: ['joris', 'greifen'] }, { wait: 0.4 }, { sound: 'nehmen' }, { set: 'wimpel_genommen' }, { give: 'wimpeltuch' }, J('Eingesteckt. Der Hafen hat noch fünfzehn andere.')] }, { do: 'Mehr Wimpel brauche ich nicht.' }],
      talk: 'Er flattert rückwärts und sagt nichts.', use: [{ if: '!wimpel_genommen', do: 'Ich zupfe daran. Er sitzt locker. Ich könnte ihn einfach nehmen.' }, { do: 'Am Pfahl rütteln bringt nichts mehr.' }],
      items: { '*': 'Das hisse ich nicht.', kompass: [{ needle: ['wimpel', 'ruhig'] }, J('Ein aufrichtiger Wimpel.')] }
    },
    moewe: {
      name: 'Rückwärtsmöwe', prop: 'moewe', at: [1.05, 2.75, -1.6], stand: [0.9, -0.9],
      look: ['Eine Möwe fliegt mit dem Schwanz voran. Sie guckt dabei sehr konzentriert über die Schulter.', 'Rückwärts. Alle. Seit drei Tagen. Genau deswegen bin ich hier.'],
      take: 'Selbst wenn ich drankäme: Sie würde mir den Hut klauen, nur rückwärts.',
      talk: [[J('He, Möwe! Warum rückwärts?'), { sound: 'moewe' }, J('„Räwk“ rückwärts gesprochen. Auch keine Hilfe.')]],
      use: 'Eine Möwe benutzt man nicht. Man erduldet sie.',
      items: { '*': 'Werfen bringt nichts. Sie würde es rückwärts fangen.', kompass: [{ needle: ['moewe', 'dumm'] }, J('Die Nadel zeigt erst auf die Möwe, dann weiter zum Leuchtturm. Der Unsinn kommt von dort oben.')] }
    },
    leuchtturm: {
      name: 'Geister-Leuchtturm', prop: 'leuchtturm', at: [3.3, -0.6, -22], stand: [1.8, -1.2],
      look: ['Der Geister-Leuchtturm auf dem Leuchtturmfels. Nachts spielt dort jemand Seemannslieder auf dem Kazoo.', 'Ganz oben steckt irgendetwas Rundes. Von hier sieht es aus wie ein Korken, so groß wie ein Fass.'],
      take: 'Der ist weit weg. Und selbst nah wäre er unhandlich.',
      talk: [[J('HE! LEUCHTTURM!'), { wait: 0.3 }, { sound: 'kazoo_fern' }, J('Er hat mit einem Kazoo geantwortet. Ich bin gerührt und beunruhigt.')]],
      use: 'Dafür müsste ich erst einmal hinkommen. Ohne Seekarte und Plan sinke ich unterwegs.',
      items: { '*': 'Bis dort drüben werfe ich nicht. Mein Wurfarm ist eher dekorativ.', kompass: [{ needle: ['leuchtturm', 'dumm'] }, J('Die Nadel steht stramm Richtung Leuchtturm. Die dümmste Sache im ganzen Archipel passiert genau dort.')] }
    }
  }
};
