// Gespräche: Knoten mit Antwortauswahl. to: nächster Knoten, null = Ende, ohne to = Auswahl bleibt offen.
// once: Frage verschwindet nach dem ersten Stellen.
import { J, BR, F, M, K, BA } from './kurz.js';

export const dialogs = {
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
          { id: 'rat', text: 'Einen Rat, bitte.', do: [
            { when: '!gestanden', then: [BA('Erstens: Hör dem Hafenmeister zu. Zweitens: Glaub ihm nicht. Drittens: Wozu hast du einen Kompass?')], else: [
              { when: '!schluessel_geangelt', then: [BA('Erstens: Was versunken ist, angelt man. Zweitens: Marennas Frisur hält mehr zusammen als Haare. Drittens: Sie hat Durst und keinen Becher.')], else: [
                { when: '!schuppen_offen', then: [BA('Erstens: Rost ist hartnäckig. Zweitens: Säure ist hartnäckiger. Drittens: Der Bengel handelt mit beidem, Ärger und Zitrone.')], else: [
                  { when: '!notiz_gelesen', then: [BA('Erstens: Unsichtbare Tinte. Zweitens: Wärme. Drittens: In der Möwe brennt etwas auf dem Tisch.')], else: [BA('Erstens: Ein Lied braucht einen Sänger. Zweitens: mit Federn. Drittens: Geh schon!')] }
                ] }
              ] }
            ] }
          ] },
          { id: 'karte', once: true, text: 'Begutachtest du auch Seekarten?', do: [BA('In der Kartenstube, sobald die Möwen wieder vorwärts fliegen. Vorher werde ich dort nur angekleckert.')] },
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
