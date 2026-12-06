// Kronhafen: Kapitel 6 bis 8 der Fortsetzung „Die Wacht auf Reisen“ (alle Namen erfunden).
// Orte: ['w', '@anker', dx, dz] freie Stelle zu Fuß, ['r', '@anker', dx, dz] Lage auf der Fahrbahn, ['p', x, z] genau dieser Punkt.
// Wege: Knoten [Spalte, Zeile] des Straßennetzes (9 × 9; die zwei Brücken liegen in den Zeilen 2 und 6, zwischen Spalte 4 und 5).
// SCHWIERIGKEIT (Neon Bay = 1,0 ist der Maßstab und bleibt unverändert; Kronhafen gestaffelt härter, Sol Seco am härtesten):
//   Rennen   Gegnertempo x1,12, Kurventempo x1,28, Beschleunigung x1,25, Gummiband 0,93 bis 1,10, Zeitlimit Länge/9 + 30 s,
//            Gold nur mit Zeitvorgabe (goldTime), 4 bis 5 Gegner, Preisgeld x1,3 (siehe src/story/race.js DIFFICULTY, src/content/races.js)
//   Verfolgung (chase)  Zieltempo 10 -> 10,5 m/s (m73) bzw. 12,5 m/s (m82), 4 bzw. 6 s Nähe statt 3, Entkommen-Frist 22 s statt 25 s (m73) bzw. 22 s statt 28 s (m82)
//   Abhängen (shake)    mehr Verfolger (3 statt 2, 2 statt 1), Verfolger x1,08 schneller (hunt), 6 s Fangzeit, 6 bis 7 s außer Sicht
//   Folgen/Begleiten    Zieltempo x1,12 (8 -> 9), engeres Abstandsfenster, ein dritter Sperrwagen beim Geleit (m83)
//   Zeitlimits          rund 10 % enger (m62 125 s, m71 150 s, m72 110 s, m81 235 s, Nebenaufgaben ebenso); nie enger als
//                       Luftlinie x 1,4 / Gehtempo 3,4 m/s (zu Fuß) bzw. 9 m/s (Auto) plus 40 % Reserve: tests/fairness-test.mjs
//   Suchgebiete         höchstens 120 m Durchmesser (m73: Radius 60, m81: Radius 60)
//   Nebenaufgaben kn7 bis kn11: Minispiele (slalom, photo, memory, collect, timing), wiederholbar, Bestzeit und Medaille (mini: true)
// Schaffbarkeit: der Test-Bot (tests/bot.mjs) spielt alles durch (tests/story-cities-test.mjs, tests/minigames-test.mjs, tests/race-balance-test.mjs).
const J = 'juno', NI = 'nia', D = 'dora', V = 'voigt', E = 'emil', BX = 'brix', T = 'tim', K = 'kern', B = 'brandt';
const yes = (text = 'Ich bin dabei.') => ({ choice: [{ text, accept: true }, { text: 'Später.', accept: false }] });
// Ändern sich nach Wahlen aus Neon Bay: siehe v (Varianten) und if (Bedingungen) an den Schritten.
const main = [
  /* ---------- Kapitel 6: Ankunft im Regen ---------- */
  { id: 'm61', no: '6.1', chapter: 6, title: 'Die Fähre kommt an', giver: NI, reward: { money: 60, trust: 2 },
    offer: [[NI, 'Der Kurier wartet. Fahren wir zur Redaktion?'], yes('Fahren wir.')], steps: [
    { type: 'arrive', text: 'Du bist angekommen', at: ['w', '@ferry'], h: 1.57, cast: [{ who: NI, at: ['w', '@ferry', 3, -3] }], lines: [
      [NI, 'Willkommen in der Stadt, in der niemand grüßt.'], [J, 'Ich habe gegrüßt.'], [NI, 'Eben.'],
      [NI, 'Dein Wacht-Auto steht am Anleger. Gretas Idee.'], [J, 'Das war klar.']] },
    { type: 'goto', text: 'Fahr zur Redaktion des Kronen-Kurier', at: ['w', '@redaktion', -6, 6], r: 12, mode: 'car', stop: true },
    { type: 'talk', who: V, text: 'Sprich mit Chefredakteur Voigt', lines: [
      [V, 'Nia. Du bringst Regen mit.'], [NI, 'Und einen Datenträger. Und Juno.'], [V, 'Die Wacht von der Bucht. Ich habe von euch gelesen.'],
      [J, 'Wir suchen die Nordkontor Treuhand.'], [V, 'Dann sucht ihr eine Bank, die nicht gefunden werden will. Fragt Dora von der Gelben Linie.']] }
  ] },
  { id: 'm62', no: '6.2', chapter: 6, title: 'Gelbe Linie', giver: D, reward: { money: 120, trust: 3 },
    offer: [[D, 'Du fährst für uns, bis du weißt, wohin. Wer nicht fährt, sieht nichts.'], [D, 'Zwei Fahrgäste. Sanft, bitte. Pfützen sind keine Hindernisse, aber Fahrgäste sind empfindlich.'], yes('Ich fahre.')], steps: [
    { type: 'ferry', text: 'Bring die erste Fahrgästin ohne Stöße zum Park', time: 125, to: ['r', '@park', 0, 4], r: 10, seats: 1, load: { name: 'Laune der Fahrgästin', min: 50 }, people: [{ who: 'fahrgast1', at: ['w', '@taxihof', 12, -6] }],
      after: [['fahrgast1', 'Sanft wie ein Kinderwagen. Danke!']] },
    { type: 'ferry', text: 'Bring den zweiten Fahrgast zum Taxihof', time: 125, to: ['r', '@taxihof', -4, 4], r: 10, seats: 1, load: { name: 'Laune des Fahrgasts', min: 50 }, people: [{ who: 'fahrgast2', at: ['w', '@park', 10, 4] }],
      after: [['fahrgast2', 'Pünktlich und trocken. Das ist selten geworden.']] },
    { type: 'talk', who: D, text: 'Melde dich bei Dora', lines: [
      [D, 'Zwei von zwei. Ich zahle sofort, nicht nach Monatsende wie die Treuhand.'], [J, 'Die Treuhand zahlt nach Monatsende?'],
      [D, 'Sie zahlt nie. Sie „berät“. Frag Nia nach dem Buchhalter, der das aufgeschrieben hat.'], [D, 'Hier ist dein Funkgerät. Wenn es knackt, geh ran.']] }
  ] },
  { id: 'm63', no: '6.3', chapter: 6, title: 'Der Buchhalter', giver: NI, reward: { money: 100, trust: 2 },
    offer: [[NI, 'Emil Stahl hat die Bücher der Treuhand geführt. Seit drei Wochen ist er weg.'], [NI, 'Ein Fahrradkurier weiß, wo er steckt. Folg ihm, ohne dass er es merkt.'], yes('Ich folge ihm.')], steps: [
    { type: 'follow', text: 'Folge Tim mit Abstand, nicht zu nah und nicht zu weit', route: [[3, 5], [3, 3], [1, 3], [1, 5], [2, 5]], start: 20, carType: 'kompakt', paint: '#37c9a8', speed: 9, min: 8, max: 55, lose: 10 },
    { type: 'talk', who: E, at: ['w', '@keller'], text: 'Sprich mit Emil Stahl im Keller', lines: [
      [E, 'Wer hat dich geschickt? Wer weiß, dass ich hier bin?'], [J, 'Nia und eine Taxifahrerin. Sonst niemand.'],
      [E, 'Sie bezahlen nie in bar. Immer „Beratung“. Das ist ihr Muster.'], [J, 'Das Muster kenne ich aus Neon Bay.'],
      { choice: [
        { text: 'Wir brauchen deine Bücher.', flag: 'm63', value: 'buecher', reply: [[E, 'Dann nehmt sie. Aber sagt niemandem, woher.']] },
        { text: 'Wir bringen dich in Sicherheit.', flag: 'm63', value: 'sicher', trust: 5, reply: [[E, 'Das hat mir seit Wochen niemand gesagt.']] }] }] }
  ] },

  /* ---------- Kapitel 7: Backstein und Beton ---------- */
  { id: 'm71', no: '7.1', chapter: 7, title: 'Das Brückenrennen', giver: D, reward: { money: 150, trust: 3 },
    offer: [[D, 'Kerns Wagen stehen an beiden Brücken.'], [D, 'Heute Nacht ist Brückenrennen der Taxigenossen, alles gesperrt.'], [D, 'Im Trubel schaffst du Emil hinüber. Zuerst das Rennen: Platz drei reicht.'], yes('Ich bin dabei.')], steps: [
    { type: 'dialog', text: 'Wähle deinen Rennwagen', lines: [
      [D, 'Such dir einen Wagen aus. Der Verein stellt ihn, du bringst ihn heil zurück.'],
      { choice: [{ text: 'Sportwagen „Brandung GT“ (schnell, driftfreudig)', rental: 'sport', reply: [[D, 'Der hat Charakter. Und Durst.']] },
        { text: 'Taxi „Kontor 300“ (schwer, stabil)', rental: 'limo', reply: [[D, 'Mutig. Er rollt wie ein Schrank.']] },
        { text: 'Mein eigener Wagen', rental: null, reply: [[D, 'Auch gut. Treu bleiben.']] }] }] },
    { type: 'race', race: 'krw', text: 'Brückenrennen der Gelben Linie', need: 3, rental: ['sport', 'limo', null] },
    { type: 'ferry', text: 'Bring Emil in dem Trubel ins Verlagsviertel', time: 150, to: ['r', '@verlag', 0, 0], r: 10, seats: 1, load: { name: 'Emils Nerven', min: 40 }, people: [{ who: E, at: ['w', '@keller', 6, 3] }],
      after: [[K, 'Fahrer, Sie hatten meinen Buchhalter. Bringen Sie ihn zurück, es gibt keine Rechnung.'], [J, 'Ich nehme Barzahlung nicht an.']] },
    { type: 'shake', text: 'Häng Kerns drei Wagen ab: um Häuserecken außer Sicht', count: 3, hunt: 1.08, carType: 'limo', color: 7, hidden: 7, caught: 6,
      v: [{ if: { choice: ['m31', 'spott'] }, set: { count: 4, text: 'Raskos Leute helfen Kern. Häng alle vier ab' } },
        { if: { choice: ['m31', 'respekt'] }, set: { count: 2, text: 'Raskos Jungs halten die Brücke frei. Häng die zwei restlichen ab' } }],
      after: [[D, 'Du bist durch. Emil ist beim Verlag in Sicherheit.']] }
  ] },
  { id: 'm72', no: '7.2', chapter: 7, title: 'Der Preis des Schweigens', giver: V, reward: { money: 120, trust: 3 },
    offer: [[V, 'Kern trifft sich im Kronenkino mit einem Mann der Hafenbehörde. Ich brauche Fotos.'], [V, 'Drei Bilder, dann in die Druckerei, bevor sie schließt.'], yes('Ich mache die Fotos.')], steps: [
    { type: 'points', text: 'Fotografiere die Übergabe von drei Stellen am Kino (zu Fuß)', mode: 'foot', spots: [['w', '@kino', -12, 8], ['w', '@kino', 14, -8], ['w', '@kino', 0, 26]], r: 4,
      cast: [{ who: K, at: ['w', '@kino', 4, 4] }, { who: 'baumgart', at: ['w', '@kino', 7, 4] }],
      after: [['baumgart', 'Der Hafen bleibt ruhig, Herr Kern. Dafür sorge ich.'], [K, 'Ihr Honorar liegt bei Frau Brandt.'], [J, 'Drei Bilder. Das reicht für eine Geschichte.']] },
    { type: 'goto', text: 'Bring die Fotos zur Redaktion, bevor die Druckerei schließt', at: ['w', '@redaktion', -6, 6], r: 12, mode: 'car', stop: true, time: 110 },
    { type: 'talk', who: V, text: 'Zeig Voigt die Fotos', lines: [
      [V, 'Ein Foto ist kein Beweis. Zwei sind eine Spur. Drei sind eine Geschichte.'], [V, 'Drucke ich sofort oder warten wir auf mehr?'],
      { choice: [
        { text: 'Drucken. Heute noch.', flag: 'm72', value: 'veroeffentlichen', trust: 3, reply: [[V, 'Dann zittert die Treuhand ab morgen früh. Und sie weiß, wer es war.']] },
        { text: 'Wir warten auf mehr Beweise.', flag: 'm72', value: 'warten', reply: [[V, 'Vernünftig. Aber lange halte ich die Seite nicht frei.']] }] }] }
  ] },
  { id: 'm73', no: '7.3', chapter: 7, title: 'Der falsche Funk', giver: D, reward: { money: 130, trust: 3 },
    offer: [[D, 'Mein Funk spricht nicht mehr mit mir. Das ist unhöflich.'], [D, 'Drei Aufträge kamen von einem Dispatcher, den es nicht gibt. Schau nach.'], yes('Ich schaue nach.')], steps: [
    { type: 'search', text: 'Suche die drei falschen Fahrgäste und den Funksender (zu Fuß)', center: ['p', -214, 40], radius: 60, time: 240, sight: 45,
      spots: [['w', '@keller', 10, 8], ['w', '@keller', -6, -12], ['w', '@taxihof', 14, -10], ['w', '@taxihof', -16, 10]],
      finds: [[[J, 'Ein Fahrgast ohne Ziel. Er wartet auf jemanden, der nicht kommt.']], [[J, 'Hier steht schon wieder einer. Gleiche Jacke.']], [[J, 'Dritter falscher Fahrgast. Er telefoniert gar nicht.']], [[J, 'Da: ein Funksender hinter dem Taxihof. Kein Taxi dieser Stadt hört darauf.']]] },
    { type: 'chase', text: 'Stell den Wagen mit Kerns Helfern, bevor er entkommt', route: [[1, 6], [1, 3], [3, 3], [3, 1]], start: 40, carType: 'van', paint: '#1d1a24', speed: 10.5, need: 4, escape: 400, escapeTime: 22,
      after: [[D, 'Mein Funk spricht wieder. Er sagt Danke.'], [K, 'Ich notiere mir Ihr Kennzeichen, Fräulein Wacht.']] }
  ] },

  /* ---------- Kapitel 8: Der Turm ---------- */
  { id: 'm81', no: '8.1', chapter: 8, title: 'Das Archiv der Hafenbehörde', giver: BX, reward: { money: 180, trust: 3 },
    offer: [[BX, 'Die Behörde hat Kisten im Lager vergessen.'], [BX, 'Wir tragen täglich Container, Aktenkisten sind Federgewicht.'], [BX, 'Findest du drei im Dunkeln, fahren wir sie zum Taxihof.'], yes('Ich suche sie.')], steps: [
    { type: 'search', text: 'Finde drei Aktenkisten im Hafen (zu Fuß, im Regen)', center: ['p', 210, 17], radius: 60, time: 160,
      spots: [['w', '@docks', -14, -10], ['w', '@docks', 18, -6], ['w', '@docks', -6, 22]],
      finds: [[[J, 'Kiste eins: „Treuhand, Zahlungen Küste“.']], [[J, 'Kiste zwei: Kontoauszüge, sauber geordnet.']], [[BX, 'Kiste drei! Und unsere Jungs halten Wache.']]],
      v: [{ if: { choice: ['m72', 'veroeffentlichen'] }, set: { time: 120, text: 'Finde drei Aktenkisten, Kerns Leute sind schon da (zu Fuß)' } }] },
    { if: { choice: ['m72', 'veroeffentlichen'] }, type: 'shake', text: 'Kerns Wagen sind da: häng beide ab', count: 2, hunt: 1.08, carType: 'limo', color: 7, hidden: 6, caught: 6 },
    { type: 'goto', text: 'Bring die Kisten ohne harte Stöße zum Taxihof', at: ['r', '@taxihof', 0, 5], r: 10, mode: 'car', stop: true, time: 235, load: { name: 'Aktenkisten', min: 40 },
      after: [[BX, 'Wir tragen, ihr fahrt. So geht Arbeitsteilung.']] }
  ] },
  { id: 'm82', no: '8.2', chapter: 8, title: 'Zwei Wahrheiten', giver: D, reward: { money: 200, trust: 4 },
    offer: [[D, 'Die Kisten sind da. Emil wartet am Taxihof und braucht jemanden, der Kürzel lesen kann.'], yes('Ich gehe hin.')], steps: [
    { type: 'talk', who: 'yusuf', at: ['w', '@taxihof', 6, 4], text: 'Prüfe die Bücher mit Yusuf', cast: [{ who: E, at: ['w', '@taxihof', 3, 6] }],
      lines: [[E, 'Hier. Der Kontoauszug „Marina Neon Bay“.'], ['yusuf', 'Die Zahlungen laufen über drei Firmen. Alles führt zur Treuhand.'], [J, 'Und zu Veil.'], ['yusuf', 'Wasserdicht. Ich bleibe dabei, bis es hält.']],
      v: [{ if: { choice: ['m41', 'hilft'] }, set: { who: 'hendrik', lines: [[E, 'Hier. Der Kontoauszug „Marina Neon Bay“.'], ['hendrik', 'Das ist Veils Handschrift. Ich erkenne die Kürzel. Ich habe sie selbst oft genug abgezeichnet.'], [J, 'Damit sagst du aus?'], ['hendrik', 'Mit Namen. Diesmal auf der richtigen Seite.']] } }] },
    { if: { ending: 1 }, type: 'chase', text: 'Veil flieht über die Brücke: stell ihn, bevor er entkommt', route: [[2, 5], [4, 5], [4, 6], [5, 6], [6, 6]], start: 6, carType: 'limo', paint: '#f4f1f8', speed: 12.5, need: 6, escape: 500, escapeTime: 22,
      after: [['yusuf', 'Konstantin Veil. Diesmal bleiben Sie stehen.'], ['veil', 'Frau Brandt hat mir die Marina verkauft. Ich habe nur gebaut.']] },
    { if: { ending: [2, 3] }, type: 'dialog', text: 'Veil wird per Video zugeschaltet', lines: [
      ['veil', 'Frau Brandt hat mir die Marina verkauft. Ich habe nur gebaut.'], [J, 'Dann sagen Sie das dem Gericht.'], ['veil', 'Ich habe nichts mehr zu verlieren. Sie haben alles.'], [E, 'Das war der Beweis, auf den ich gewartet habe.']] }
  ] },
  { id: 'm83', no: '8.3', chapter: 8, title: 'Die Wacht am Fluss', giver: D, reward: { money: 400, trust: 5 },
    offer: [[D, 'Alles ist da. Die Bücher, die Kisten, Emil. Jetzt muss es zum Turm und auf Sendung.'], [D, 'Kerns Sperren stehen an jeder Brücke. Ich fahre vor, du fährst durch.'], yes('Wir bringen es durch.')], steps: [
    { type: 'escort', text: 'Begleite den Transporter mit den Beweisen und dränge Kerns Sperren ab', route: [[3, 5], [4, 5], [4, 6], [5, 6], [6, 6], [6, 4]], start: 8, carType: 'van', paint: '#f2c230', speed: 9, blockers: [{ at: 0.2, carType: 'limo', color: 7 }, { at: 0.5, carType: 'limo', color: 7 }, { at: 0.78, carType: 'sport', color: 7 }],
      after: [[D, 'Beweise sind am Turm. Jetzt der Strom für die Sendung.']] },
    { type: 'switches', text: 'Schalte am Verlagsdach: Blau, Rot, Gelb', spots: [['w', '@redaktion', -8, -10], ['w', '@redaktion', 0, -10], ['w', '@redaktion', 8, -10]], names: ['Rot', 'Gelb', 'Blau'], order: [2, 0, 1],
      cast: [{ who: V, at: ['w', '@redaktion', 0, -4] }], after: [[V, 'Die Presse läuft! Der Kronen-Kurier ist wieder da!'], [J, 'Jetzt fehlt nur noch jemand, der Rede und Antwort steht.']] },
    { type: 'follow', autoCar: true, text: 'Folge Ottilie Brandt bis zur Plaza, wo Nia live sendet', route: [[6, 4], [6, 6], [5, 6], [5, 7]], start: 6, carType: 'limo', paint: '#1d1a24', speed: 9, min: 6, max: 80, lose: 10 },
    { type: 'talk', who: NI, at: ['w', '@plaza', -6, 0], text: 'Zu Nia auf die Plaza', cast: [{ who: B, at: ['w', '@plaza', 2, 2] }, { who: V, at: ['w', '@plaza', -3, 4] }],
      lines: [[NI, 'Wir sind live. Frau Brandt, wer bezahlt die Marina in Neon Bay?'], [B, 'Ich sehe hier keine Beweise.'], [J, 'Dann sieh genauer hin.'], [V, 'Zahlungen, Kürzel, Fotos. Alles gedruckt, alles gesendet.']],
      v: [{ if: { not: { nia: 5 } }, set: { who: V, lines: [[V, 'Nia sendet nicht? Dann sage ich es selbst. Frau Brandt, hier sind die Beweise.'], [B, 'Ich sehe hier keine Beweise.'], [J, 'Dann sieh genauer hin.'], [V, 'Zahlungen, Kürzel, Fotos. Alles gedruckt.']] } }] },
    { type: 'ending', city: 'kronhafen' }
  ] },
  { id: 'm90', no: '8.4', chapter: 8, title: 'Das Wasser ist das Geld', giver: NI, reward: { money: 200, trust: 0 }, carry: { min: 35 }, depart: { to: 'solseco', quest: 'm91' },
    offer: [[NI, 'Brandt hat noch etwas gesagt. Auf dem Weg zum Wagen.'], [NI, 'Ich zeige dir die Verträge. Und die Busfahrkarte.'], yes('Zeig mir die Verträge.')], steps: [
    { type: 'talk', who: NI, text: 'Sprich mit Nia über Brandts letzte Worte', lines: [
      [NI, 'Brandt sagte: „Sie suchen das Falsche. Das Wasser ist das Geld. Fragen Sie Sol Seco.“'], [J, 'Was ist Sol Seco?'],
      [NI, 'Eine Stadt in der Wüste. Dort kauft Seco Aqua Partners die Brunnenrechte.'], [NI, 'Die Firma gehört der Treuhand.'], [J, 'Dann gehen die Brunnen leer.'],
      [NI, 'Im Sommer. Danach kauft jemand die Häuser für nichts.']] },
    { type: 'talk', who: D, text: 'Hol die Fahrkarte bei Dora am Taxihof', lines: [
      [D, 'Nimm den Bus. Einen Wagen von uns lasse ich dir mit. Wüstenstaub kennt keine Marke.'], [J, 'Danke, Dora.'], [D, 'Komm heil zurück. Der Funk fragt sonst nach dir.']] },
    { type: 'dialog', text: 'Ab zum Busbahnhof', lines: [[NI, 'Der Bus kam damals nicht, hast du gesagt.'], [J, 'Diesmal komme ich an.'], [NI, 'Dann los. Der Fahrer wartet nicht auf Heldinnen.']] }
  ] }
];

const side = [
  { id: 'kn1', no: 'kn1', chapter: 6, title: 'Der Regenschirmkurier', giver: T, reward: { money: 90 },
    offer: [[T, 'Es schüttet! Ich habe fünf Schirme für Leute, die nass werden. Du?'], yes('Ich bringe sie.')], steps: [
    { type: 'points', text: 'Bring fünf Schirme an Passanten (zu Fuß, nicht trödeln)', mode: 'foot', time: 165, r: 4, spots: [['w', '@park', 12, 6], ['w', '@park', -14, 10], ['w', '@taxihof', 10, -10], ['w', '@taxihof', -12, 8], ['w', '@keller', 10, 6]],
      after: [[T, 'Fünf Schirme, fünf Trockene. Ich schreibe dich in mein Heft.']] }
  ] },
  { id: 'kn2', no: 'kn2', chapter: 6, title: 'Taxi nach Plan', giver: D, reward: { money: 80, trust: 4 },
    offer: [[D, 'Der Fahrplan ist heilig. Drei Fahrgäste, eine Fahrt, ohne Stöße.'], yes('Ich fahre sie.')], steps: [
    { type: 'ferry', text: 'Fahre drei Fahrgäste zusammen zur Kellerwohnung', time: 180, to: ['r', '@keller', 0, 5], r: 10, seats: 3, load: { name: 'Laune der Fahrgäste', min: 50 },
      people: [{ who: 'fahrgast1', at: ['w', '@taxihof', 10, -8] }, { who: 'fahrgast2', at: ['w', '@taxihof', -10, 8] }, { who: 'bewohner', at: ['w', '@park', 10, 6] }], after: [[D, 'Alle drei heil und pünktlich. Das spricht sich herum.']] }
  ] },
  { id: 'kn3', no: 'kn3', chapter: 7, title: 'Brix’ Brotzeit', giver: BX, reward: { trust: 6, money: 60 },
    offer: [[BX, 'Meine Leute essen kalt, wenn du trödelst. Drei Posten, noch warm.'], yes('Ich liefere.')], steps: [
    { type: 'points', text: 'Bringe das Essen warm zu drei Posten im Hafen', mode: 'car', stop: true, ordered: true, time: 170, r: 8, load: { name: 'Brotzeit', min: 50 },
      spots: [['r', 220, -79], ['r', 220, 73], ['r', 134, 73]], after: [[BX, 'Noch dampfend. Die Jungs singen schon.']] }
  ] },
  { id: 'kn4', no: 'kn4', chapter: 7, title: 'Die Parkbank', giver: T, reward: { keepsake: 'Messingschlüssel', money: 40 },
    offer: [[T, 'Ich habe einen Schlüssel verloren. Der ist nicht meiner, der gehört der Bank im Park.'], yes('Ich suche ihn.')], steps: [
    { type: 'search', text: 'Finde im Park die Hinweise zum Schlüssel (zu Fuß)', center: ['p', -34, -79], radius: 55,
      spots: [['w', '@park', 8, 10], ['w', '@park', -20, -10], ['w', '@park', 24, -6]],
      finds: [[[J, 'Ein Zettel: „Unter der dritten Bank.“']], [[J, 'Ein Kreidestrich. Wer das malt, kennt den Park.']], [[J, 'Da: ein Messingschlüssel mit Anhänger „Kronen-Park“.']]] },
    { type: 'talk', who: T, text: 'Bring Tim den Schlüssel', lines: [[T, 'Er war die ganze Zeit hier! Ich habe überall gesucht.'], [J, 'Manchmal liegt er unter der dritten Bank.'], [T, 'Behalte ihn. Er bringt Glück.']] }
  ] },
  { id: 'kn5', no: 'kn5', chapter: 8, title: 'Nachtschicht', giver: D, reward: { color: 'kupfer', money: 100 },
    offer: [[D, 'Nachtschicht! Vier Fahrten, null Beulen. Das gibt den Kupferlack.'], yes('Ich fahre.')], steps: [
    { type: 'points', text: 'Vier Nachtfahrten, sanft und ohne Beule', mode: 'car', stop: true, ordered: true, time: 215, r: 8, load: { name: 'Laune der Nachtfahrgäste', min: 45 },
      spots: [['r', '@park', 0, 4], ['r', '@taxihof', 0, 4], ['r', '@keller', 0, 5], ['r', '@turm', -6, 0]], after: [[D, 'Kupfer steht dir. Und mehr Trinkgeld.']] }
  ] },
  { id: 'kn6', no: 'kn6', chapter: 8, title: 'Voigts letzte Seite', giver: V, reward: { money: 160, map: true },
    offer: [[V, 'Die letzte Seite braucht drei Stimmen. Hol sie an ihren Orten ab.'], yes('Ich hole sie.')], steps: [
    { type: 'points', text: 'Besuche drei Zeugen für die letzte Seite', time: 240, r: 5, spots: [['w', '@turm', 10, 8], ['w', '@plaza', 8, 6], ['w', '@docks', -12, 10]],
      after: [[V, 'Drei Stimmen. Das ist keine Zeitung mehr, das ist eine Stadt.']] }
  ] },

  /* ---------- Minispiele als Nebenaufgaben (wiederholbar, mit Bestzeit und Medaille; mini: true) ---------- */
  { id: 'kn7', no: 'kn7', chapter: 6, title: 'Pfützenslalom', giver: D, mini: true, reward: { money: 70, trust: 2 },
    offer: [[D, 'Die Jungfahrer lernen bei mir den Pfützenslalom: zehn Tore, links und rechts, auf Zeit.'], [D, 'Ein ausgelassenes Tor kostet zwei Sekunden. Nach oben ist Platz für Bestzeiten.'], yes('Ich fahre den Slalom.')], steps: [
    { type: 'slalom', text: 'Fahre den Pfützenslalom: zehn Tore im Wechsel, auf Zeit', route: [[0, 3], [3, 3]], gates: 10, gap: 17, lateral: 3.6, start: 26, time: 70, medals: [19.5, 25],
      after: [[D, 'Sauber! Wer das kann, kommt auch durch Kerns Sperren.']] }
  ] },
  { id: 'kn8', no: 'kn8', chapter: 7, title: 'Gesichter der Stadt', giver: V, mini: true, reward: { money: 80 },
    offer: [[V, 'Für die Sonntagsseite brauche ich drei Gesichter der Stadt. Nicht zu nah, nicht zu fern.'], [V, 'Kamera hoch, Motiv ins Bild, auslösen. Zu Fuß, sonst wackelt es.'], yes('Ich mache die Fotos.')], steps: [
    { type: 'photo', text: 'Fotografiere drei Menschen aus sechs bis 22 Metern Abstand (zu Fuß)', range: [6, 22], cone: 0.4, time: 300, medals: [95, 140],
      subjects: [{ who: 'fahrgast1', at: ['w', '@park', 16, 12] }, { who: 'fahrgast2', at: ['w', '@plaza', -14, 10] }, { who: 'bewohner', at: ['w', '@redaktion', 14, -14] }],
      after: [[V, 'Scharf, ehrlich und unaufgeregt. So will ich meine Stadt sehen.']] }
  ] },
  { id: 'kn9', no: 'kn9', chapter: 7, title: 'Funkcode', giver: D, mini: true, reward: { money: 90, trust: 2 },
    offer: [[D, 'Der Dispatcher-Kasten im Taxihof hat ein Codeschloss. Die Folge ändert sich bei jeder Schicht.'], [D, 'Merk dir die Farben und tipp sie nach. Drei Fehlversuche, dann sperrt er.'], yes('Ich knacke ihn.')], steps: [
    { type: 'memory', text: 'Knacke das Codeschloss am Funkkasten im Taxihof', at: ['w', '@taxihof', -6, 8], label: 'Funkkasten bedienen', names: ['Rot', 'Gelb', 'Blau', 'Grün'], lives: 3,
      codes: [[0, 2, 1], [3, 1, 0, 2], [2, 2, 0, 1, 3]], win: 'Der Kasten klickt. Funk offen, alle Kanäle klar.',
      after: [[D, 'Gleich beim ersten Mal? Ich stelle dich als Dispatcherin ein.']] }
  ] },
  { id: 'kn10', no: 'kn10', chapter: 7, title: 'Hafenpakete', giver: BX, mini: true, reward: { money: 80, trust: 3 },
    offer: [[BX, 'Beim Entladen sind Pakete von der Rampe gefallen. Zehn Stück im ganzen Hafenhof.'], [BX, 'Immer die nächsten drei sind zu sehen. Jedes Paket gibt dir ein paar Sekunden dazu.'], yes('Ich sammle sie ein.')], steps: [
    { type: 'collect', text: 'Sammle die Pakete im Hafenhof ein (zu Fuß, jedes gibt Zeit)', mode: 'foot', window: 3, time: 40, bonus: 6, r: 2.4, medals: [30, 45],
      spots: [['w', '@docks', 10, 6], ['w', '@docks', 34, 14], ['w', '@docks', 46, -6], ['w', '@docks', 30, -26], ['w', '@docks', 8, -30], ['w', '@docks', -16, -20], ['w', '@docks', -30, 4], ['w', '@docks', -14, 28], ['w', '@docks', 12, 40], ['w', '@docks', 38, 34]],
      after: [[BX, 'Zehn von zehn, und keins ist im Wasser. Das gibt es hier selten.']] }
  ] },
  { id: 'kn11', no: 'kn11', chapter: 8, title: 'Ruhige Hand', giver: NI, mini: true, reward: { money: 90, trust: 2 },
    offer: [[NI, 'Die Interviewbänder dürfen nicht rütteln. Ich brauche jemanden, der gleichmäßig fährt.'], [NI, 'Zwischen Startlinie und Ziel vierzig bis fünfzig, dreiviertel der Zeit im Band.'], yes('Ich fahre ruhig.')], steps: [
    { type: 'timing', text: 'Fahre gleichmäßig zwischen Startlinie und Ziel (40 bis 50 km/h)', mode: 'car', from: ['r', -270, -79], to: ['r', -90, -79], band: [11, 14], need: 0.75, r: 10, time: 140,
      after: [[NI, 'Nicht ein Wackler auf dem Band. Danke, das ist Gold wert.']] }
  ] }
];

// Schlussszene von Kronhafen: wer mithilft, hängt von Vertrauen und Wahlen ab; zuletzt Brandts Satz, der nach Sol Seco führt
export function endingLines(story) {
  const t = story.trust, c = story.choices, lines = [[B, 'Ihr habt Kisten und Mut. Ich habe die Bank.'], [J, 'Und wir haben die Straße. Ein paar Taschenlampen mehr, als Sie rechnen.']];
  lines.push(['yusuf', 'Ottilie Brandt, Sie kommen mit. Ganz ruhig.']);
  if (c.m41 === 'hilft') lines.push(['hendrik', 'Ich bleibe bei den Büchern. Bis jedes Kürzel erklärt ist.']);
  if (c.m31 === 'respekt') lines.push(['rasko', 'Die Brücken waren meine Straße. Heute habe ich sie freigefahren.']);
  lines.push([BX, 'Die Docks stehen hinter euch. Auch wenn ihr nicht tragen könnt.'], [T, 'Ich habe den Funk gehört! Alle wissen es!'], [D, 'Meine Taxis stehen quer vor dem Turm. Keiner fährt mehr weg.']);
  const kind = t >= 75 ? 3 : t >= 45 ? 2 : 1;
  if (kind === 1) lines.push([V, 'Knapp. Aber es steht gedruckt. Das kann niemand zurücknehmen.']);
  else if (kind === 2) lines.push([V, 'Die Stadt ist aufgewacht. Das hat sie lange nicht getan.']);
  else lines.push([V, 'Hören Sie das? Kronhafen feiert. Zum ersten Mal ohne Rechnung.']);
  lines.push([B, 'Sie suchen das Falsche. Das Wasser ist das Geld. Fragen Sie Sol Seco.'], [NI, 'Hast du das gehört?'], [J, 'Jedes Wort.']);
  return lines;
}
export default { main, side, endingLines };
