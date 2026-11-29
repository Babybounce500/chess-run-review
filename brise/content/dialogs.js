// Gespräche: Knoten mit Antwortauswahl. to: nächster Knoten, null = Ende, ohne to = Auswahl bleibt offen.
// once: Frage verschwindet nach dem ersten Stellen.
import { J, BR, F, M, K, BA, DE, L, G } from './kurz.js';
import { pairs, GRAETE_MIN, UEBUNG_MIN } from './duels.js';
import { finale2 } from './abfahrt.js';

const konter = (id) => 'Dann antwortest du: „' + pairs[id].counter + '“';

export const dialogs = {
  reise: {
    start: 'wohin',
    nodes: {
      wohin: {
        do: [J('Wohin soll es gehen?')],
        choices: [
          { id: 'schmiede', silent: true, text: 'Zur Pfannenschmiede', do: [{ sound: 'schritt' }, { go: 'schmiede', spawn: 'eingang' }], to: null },
          { id: 'stube', silent: true, text: 'Zur Kartenstube', do: [{ sound: 'schritt' }, { go: 'kartenstube', spawn: 'eingang' }], to: null },
          { id: 'bleiben', silent: true, text: 'Am Hafen bleiben', do: [J('Erst mal bleibe ich hier.')], to: null }
        ]
      }
    }
  },
  dengel: {
    start: [{ if: 'saebel_fertig', node: 'fertig' }, { node: 'hallo' }],
    nodes: {
      hallo: {
        do: [{ cycle: [DE('Pfannen! Ich schmiede Pfannen. Nur Pfannen. Immer Pfannen.'), DE('Wenn es keine Pfanne ist, ist es nicht von mir.')] }],
        choices: [
          { id: 'auftrag', if: '!dengel_gestanden', text: 'Ich brauche einen Säbel.', do: [{ set: 'dengel_behauptet' }, { anim: ['dengel', 'zucken'] }, DE('Kann ich nicht! Ich habe mein Leben lang ausschließlich Pfannen geschmiedet. Ehrenwort.')] },
          { id: 'kompass', if: ['dengel_erwischt', '!dengel_gestanden'], text: 'Mein Kompass sagt, das war geflunkert.', do: [{ mood: ['dengel', 'traurig'] }, DE('… Na gut. „Dengel und Klinge“ hieß der Laden. Bis ich mir selbst in den Zeh gestochen habe.'), DE('Dir schmiede ich einen Säbel. Aber nur mit richtigem Feuer. Kohle ist alle, und der Blasebalg macht seit drei Tagen alles verkehrt herum.'), { set: 'dengel_gestanden' }] },
          { id: 'schmieden', if: ['dengel_gestanden', 'esse_brennt'], text: 'Das Feuer brennt. Jetzt der Säbel!', do: [DE('Zurücktreten!'), { anim: ['dengel', 'haemmern'] }, { sound: 'amboss' }, { wait: 0.7 }, { sound: 'amboss' }, { wait: 0.7 }, { anim: ['dengel', 'haemmern'] }, { sound: 'zisch' }, { wait: 0.6 }, { set: 'saebel_fertig' }, { give: 'pfannensaebel' }, DE('Fertig. Der Deckel am Knauf ist gratis.'), DE('Und wenn dich einer für harmlos hält, sag ihm:'), DE(pairs.blech.counter), { learn: 'blech' }], to: null },
          { id: 'feuer', if: ['dengel_gestanden', '!esse_brennt'], text: 'Wie bekomme ich das Feuer an?', do: [{ when: '!kohle_drin', then: [DE('Erst Kohle in die Esse. Marenna hortet welche, die tauscht gegen Kochgeschirr.')], else: [DE('Luft! Aber Drücken saugt zurzeit. Denk mal verkehrt herum.')] }] },
          { id: 'warum', once: true, text: 'Warum ausgerechnet Pfannen?', do: [DE('Pfannen widersprechen nicht.')] },
          { id: 'tschuess', text: 'Ich lasse Sie dengeln.', do: [DE('Gedengelt wird erst, wenn’s heiß ist.')], to: null }
        ]
      },
      fertig: {
        do: [{ cycle: [DE('Na, hält der Säbel?'), DE('Seit es wieder brennt, pfeife ich beim Schmieden.')] }],
        choices: [
          { id: 'blech', text: 'Wie war der Spruch noch?', do: [DE(pairs.blech.counter)] },
          { id: 'tschuess', text: 'Hält. Bis dann.', do: [DE('Frohes Fechten.')], to: null }
        ]
      }
    }
  },
  lady: {
    start: 'hallo',
    nodes: {
      hallo: {
        do: [{ cycle: [L('Sprechen Sie. Aber hauchen Sie den Käse nicht an.'), L('Audienz. Kurz, bitte, er trocknet.')] }],
        choices: [
          { id: 'karte', if: '!karte_gesiegelt', text: 'Ich brauche eine Seekarte durchs Nebelriff.', do: [L('Karten gibt es nur mit Siegel. Das Siegel klemmt unter dem Großen Käse.'), L('Und den hebe ich erst an, wenn er glänzt. Mein Poliertuch haben die Möwen.')] },
          { id: 'welche', if: ['siegel_frei', '!karte_genommen'], text: 'Welche der drei Karten ist die richtige?', do: [L('Wenn ich das wüsste, hinge nur eine da. Haben Sie kein Instrument gegen Schwindel?')] },
          { id: 'stempeln', if: 'has:seekarte_roh', text: 'Bitte siegeln Sie diese Karte.', do: [{ anim: ['lady', 'greifen'] }, { sound: 'stempel' }, { lose: 'seekarte_roh' }, { set: 'karte_gesiegelt' }, { give: 'seekarte' }, L('WUMMS. Amtlich. Verlieren Sie sie nicht im Meer.')] },
          { id: 'kaese', once: true, text: 'Warum polieren Sie Käse, statt zu regieren?', do: [L('Ein Gesetz hat noch nie so geglänzt.')] },
          { id: 'tschuess', text: 'Ich empfehle mich.', do: [L('Wem? Egal. Gehen Sie.')], to: null }
        ]
      }
    }
  },
  graete: {
    start: [{ if: 'graete_besiegt', node: 'sieger' }, { node: 'hallo' }],
    nodes: {
      hallo: {
        do: [{ cycle: [G('Käpt’n Gräte. Mein Kahn ist der einzige, der durchs Nebelriff kommt. Mit darf, wer mich im Wortgefecht schlägt.'), G('Schon wieder du. Hast du inzwischen Worte gefunden?')] }],
        choices: [
          { id: 'fordern', if: ['has:pfannensaebel', GRAETE_MIN], text: 'Ich fordere Sie heraus!', do: [G('Dann zieh blank, Landratte!'), { duel: 'graete' }], to: null },
          { id: 'ohnesaebel', if: '!has:pfannensaebel', text: 'Ich fordere Sie heraus!', do: [G('Womit? Mit dem Kompass? Besorg dir erst eine Klinge.')] },
          { id: 'ohneworte', if: ['has:pfannensaebel', { not: GRAETE_MIN }], text: 'Ich fordere Sie heraus!', do: [G('Mit so dünnem Wortschatz? Unter vier Kontern fange ich gar nicht erst an.')] },
          { id: 'was', once: true, text: 'Was braucht man für die Überfahrt?', do: [G('Eine Seekarte mit Siegel. Einen Säbel. Und mindestens vier gute Antworten.')] },
          { id: 'tschuess', text: 'Ich komme wieder.', do: [G('Drohen kannst du also schon.')], to: null }
        ]
      },
      sieger: {
        do: [{ cycle: [G('Du hast gewonnen. Reib es mir nicht unter die Nase.'), G('Der Kahn wartet.')] }],
        choices: [
          { id: 'los', if: 'has:seekarte', text: 'Hier ist die gesiegelte Karte. Leinen los!', do: finale2, to: null },
          { id: 'karte', if: '!has:seekarte', text: 'Können wir ablegen?', do: [G('Ohne Siegel kein Segel. Die Kartenstube hat das Wachs.')] },
          { id: 'tschuess', text: 'Gleich. Ich verabschiede mich noch.', do: [G('Mach nicht so lang. Der Wind läuft rückwärts, nicht die Zeit.')], to: null }
        ]
      }
    }
  },
  brodel: {
    start: [{ if: 'gestanden', node: 'danach' }, { node: 'hallo' }],
    nodes: {
      hallo: {
        do: [BR('Halt. Hafenmeisterei. Wenn du ein Schiff bist, melde dich an. Wenn nicht, auch.')],
        choices: [
          { id: 'moewen', once: true, text: 'Warum fliegen hier alle Möwen rückwärts?', do: [BR('Seit drei Nächten. Seit der Leuchtturm Kazoo spielt. Ich hab da oben was gefunden, einen Zettel. Der liegt sicher im Schuppen.')] },
          { id: 'zettel', if: 'asked.brodel.moewen', text: 'Darf ich den Zettel sehen?', do: [{ set: 'brodel_behauptet' }, { anim: ['brodel', 'zucken'] }, BR('Ginge. Aber mein Schlüssel ist weg. Eine Möwe hat ihn geklaut! Ist damit rückwärts davon. Ganz bestimmt. Ehrenwort.')] },
          { id: 'kompass', if: ['luege_entlarvt'], text: 'Mein Kompass zeigt genau auf Ihre Möwengeschichte.', do: [{ mood: ['brodel', 'traurig'] }, { anim: ['brodel', 'kratzen'] }, BR('Schon gut, schon gut! Es war keine Möwe.'), BR('Ich hab auf der Kaimauer ein Nickerchen gemacht. Beim Umdrehen ist der Schlüssel ins Becken geplumpst.'), BR('Neben dem Pfosten, wo es so blubbert. Fisch ihn raus, dann gehört dir, was im Schuppen liegt. Aber sag’s keinem.'), { set: 'gestanden' }], to: null },
          { id: 'wer', once: true, text: 'Was macht ein Hafenmeister eigentlich?', do: [BR('Ich zähle Schiffe. Heute: eins, und das parkt schief.')] },
          { id: 'tschuess', text: 'Ich lasse Sie dann mal weiterbewachen.', do: [BR('Tu das. Leise.')], to: null }
        ]
      },
      danach: {
        do: [{ cycle: [BR('Na? Pssst, ja? Das mit dem Nickerchen.'), BR('Der Pfosten mit den Blubberblasen. Ich guck auch weg.')] }],
        choices: [
          { id: 'hilfe', if: '!schluessel_geangelt', text: 'Wie bekomme ich den Schlüssel da raus?', do: [BR('Angeln! Leine hängt am Netz da drüben. Und einen Haken … frag in der Möwe, die haben krummes Besteck.')] },
          { id: 'graete', if: ['kapitel2', '!k.schlaf'], text: 'Wie wehrt man sich gegen Käpt’n Gräte?', do: [BR('Der hänselt einen wegen Langsamkeit. Immer. Ich weiß das aus Erfahrung.'), BR(konter('schlaf')), { learn: 'schlaf' }] },
          { id: 'rost', if: ['schluessel_geangelt', '!schuppen_offen'], text: 'Der Schlüssel ist ziemlich verrostet.', do: [BR('Fipsi hat da so einen Saft. Der Junge tauscht nur gegen Krach.')] },
          { id: 'zettel2', if: ['notiz_genommen', '!notiz_gelesen'], text: 'Der Zettel ist leer.', do: [BR('Riecht nach Zitrone, oder? Der Papagei in der Möwe ruft ständig „Warm, wärmer!“. Vielleicht weiß der was.')] },
          { id: 'tschuess', text: 'Schönen Feierabend.', do: [BR('Den hatte ich vorhin schon. Beim Nickerchen.')], to: null }
        ]
      }
    }
  },
  fipsi: {
    start: 'hallo',
    nodes: {
      hallo: {
        do: [{ cycle: [F('Na, Langer? Willst du was kaufen, was tauschen oder was lernen? Lernen kostet extra.'), F('Du schon wieder. Mein Lieblingskunde. Zahlt nie.')] }],
        choices: [
          { id: 'flasche', if: '!saft_getauscht', text: 'Was hast du da in der Jacke?', do: [F('Zitronensaft mit Attitüde. Frisst Rost, putzt Anker, beleidigt Fische.'), { set: 'fipsi_saft_gefragt' }] },
          { id: 'preis', if: ['fipsi_saft_gefragt', '!saft_getauscht'], text: 'Was willst du für den Saft haben?', do: [F('Geld ist langweilig. Ich will was, das richtig fiesen Krach macht. Was Quietschiges!')] },
          { id: 'brodel', once: true, text: 'Was hältst du vom Hafenmeister?', do: [F('Der schwindelt, sobald er den Mund aufmacht. Halt ihm deinen Wackelzeiger unter die Nase, wenn er was Wichtiges erzählt.')] },
          { id: 'nuss', if: '!nuss_unten', once: true, text: 'Wie kommt man an die Kokosnuss?', do: [F('Klettern kostet drei Muscheln. Selber machen: was Langes nehmen und feste hauen.')] },
          { id: 'lehre', if: ['kapitel2', '!k.loeffel'], text: 'Bring mir bei, wie man frech antwortet.', do: [F('Endlich fragt mal einer den Fachmann. Sagt einer: „Dein Säbel taugt nur als Löffel“ …'), F(konter('loeffel')), { learn: 'loeffel' }, F('Wenn du zwei Konter kennst, üben wir.')] },
          { id: 'ueben', if: ['kapitel2', UEBUNG_MIN], text: 'Lass uns ein Gefecht üben.', do: [F('Holzlöffel hoch, Langer!'), { duel: 'uebung' }], to: null },
          { id: 'zufrueh', if: ['kapitel2', { not: UEBUNG_MIN }], text: 'Lass uns ein Gefecht üben.', do: [F('Mit so wenig Mundwerk? Lern erst zwei Konter. Brodel, die Krabbe, Marenna – alle haben was auf Lager.')] },
          { id: 'tschuess', text: 'Bis später, Frechdachs.', do: [F('Frechdachs mit Diplom, bitte.')], to: null }
        ]
      }
    }
  },
  barnaby: {
    start: 'hallo',
    nodes: {
      hallo: {
        do: [{ cycle: [BA('Barnaby. Gutachter. Ich habe zu allem drei Meinungen und ein Auge.'), BA('Frag. Erstens gratis, zweitens auch, drittens verrechnen wir.')] }],
        choices: [
          { id: 'wind', text: 'Was ist mit dem Wind los?', do: [BA('Erstens: Er hat sich verlaufen. Zweitens: Er ist beleidigt. Drittens: Oben am Turm steckt etwas im Weg.')] },
          { id: 'konter', if: ['kapitel2', '!k.netz'], text: 'Hast du einen Konter für mich?', do: [BA('Erstens: Gräte spottet über Pläne. Zweitens: Er hat recht. Drittens: Egal.'), BA(konter('netz')), { learn: 'netz' }] },
          { id: 'rat2', if: 'kapitel2', text: 'Was fehlt mir für die Überfahrt?', do: [
            { when: '!saebel_fertig', then: [BA('Erstens: ein Säbel. Zweitens: Der Schmied behauptet Unsinn. Drittens: Frag deinen Kompass.')], else: [
              { when: '!karte_gesiegelt', then: [BA('Erstens: eine Karte. Zweitens: ein Siegel. Drittens: Käse will Glanz, und am Hafen flattert weiches Tuch.')], else: [
                { when: { not: GRAETE_MIN }, then: [BA('Erstens: vier Konter. Zweitens: Reden hilft. Drittens: Üben beim Frechdachs bringt einen geheimen.')], else: [BA('Erstens: Gräte steht am Hafen. Zweitens: Fordere ihn. Drittens: Nimm die Karte mit.')] }
              ] }
            ] }
          ] },
          { id: 'rat', if: '!kapitel2', text: 'Einen Rat, bitte.', do: [
            { when: '!gestanden', then: [BA('Erstens: Hör dem Hafenmeister zu. Zweitens: Glaub ihm nicht. Drittens: Wozu hast du einen Kompass?')], else: [
              { when: '!schluessel_geangelt', then: [BA('Erstens: Was versunken ist, angelt man. Zweitens: Marennas Frisur hält mehr zusammen als Haare. Drittens: Sie hat Durst und keinen Becher.')], else: [
                { when: '!schuppen_offen', then: [BA('Erstens: Rost ist hartnäckig. Zweitens: Säure ist hartnäckiger. Drittens: Der Bengel handelt mit beidem, Ärger und Zitrone.')], else: [
                  { when: '!notiz_gelesen', then: [BA('Erstens: Unsichtbare Tinte. Zweitens: Wärme. Drittens: In der Möwe brennt etwas auf dem Tisch.')], else: [BA('Erstens: Ein Lied braucht einen Sänger. Zweitens: mit Federn. Drittens: Geh schon!')] }
                ] }
              ] }
            ] }
          ] },
          { id: 'karte', once: true, if: '!kapitel2', text: 'Begutachtest du auch Seekarten?', do: [BA('In der Kartenstube, sobald die Möwen wieder vorwärts fliegen. Vorher werde ich dort nur angekleckert.')] },
          { id: 'tschuess', text: 'Danke, das waren genug Meinungen.', do: [BA('Es gibt nie genug. Es gibt immer drei.')], to: null }
        ]
      }
    }
  },
  marenna: {
    start: 'hallo',
    nodes: {
      hallo: {
        do: [{ when: '!gabel_weg', then: [M('Willkommen in der Möwe, Schätzchen. Trinken kannst du aus der Hand, mir sind die Becher ausgegangen.')], else: [M('Mein Lieblingsgast mit Becher! Was gibt’s?')] }],
        choices: [
          { id: 'becher', once: true, if: '!gabel_weg', text: 'Wo sind denn alle Becher hin?', do: [M('Die Möwen. Kommen rückwärts durchs Fenster, da merkt man erst beim Rausfliegen, dass sie reingekommen sind.'), M('Bring mir irgendwas, woraus man trinken kann, und du hast was gut.')] },
          { id: 'gabel', if: '!gabel_weg', text: 'Darf ich mir die Gabel in Ihrem Haar leihen?', do: [M('Meine beste Haargabel? Gegen einen Becher, sofort. Ohne Becher: niemals.')] },
          { id: 'vogel', once: true, text: 'Was ist mit dem Papagei?', do: [M('Kiekser hört jede Nacht dem Leuchtturm zu und singt es morgens nach. Mein Schlaf ist ruiniert.')] },
          { id: 'geist', once: true, text: 'Wer spielt nachts auf dem Leuchtturm?', do: [M('Man sagt, Käpt’n Nebelbart. Ein Geist. Soll furchtbar verschnupft sein, der Arme.')] },
          { id: 'frech', if: ['kapitel2', '!k.vogel'], text: 'Kennen Sie freche Antworten?', do: [M('Hunderte. Aber ich rede nur beim Kochen, und meine Pfanne ist durchgebrannt.'), M('Bring mir eine neue, dann kriegst du Kohle und einen Spruch dazu.')] },
          { id: 'tschuess', text: 'Ich seh mich noch etwas um.', do: [M('Nur zu. Was du umwirfst, gehört dir.')], to: null }
        ]
      }
    }
  },
  kiekser: {
    start: 'hallo',
    nodes: {
      hallo: {
        do: [{ when: ['has:notiz'], then: [{ sound: 'papagei' }, K('WARM! Wärmer! HEISS! Krah!')], else: [{ sound: 'papagei' }, { cycle: [K('KRAH! Kundschaft!'), K('Wer da? Du da! Krah!')] }] }],
        choices: [
          { id: 'warm', if: 'has:notiz', text: 'Was heißt hier „warm“?', do: [K('Zettel friert! Zettel will ans LICHT! Kleines Licht auf Tisch!')] },
          { id: 'singen', text: 'Sing mir was.', do: [{ sound: 'kazoo_fern' }, K('Tuuu-tü-tuuu … nee. Ohne Text sing ich nicht. Bring was Geschriebenes!')] },
          { id: 'nach', once: true, text: 'Sprich mir nach: Joris ist großartig.', do: [K('Joris ist GROSSER ART! Was für eine Art? Krah!')] },
          { id: 'tschuess', text: 'Tschüss, Vogel.', do: [K('Tschüss, Futterspender ohne Futter!')], to: null }
        ]
      }
    }
  }
};
