// Hauptmissionen nach dem Drehbuch „Die Wacht an der Bucht“ (alle Namen erfunden).
// Orte: ['w', x, z] freie Stelle zu Fuß, ['r', x, z] Lage auf der Fahrbahn, ['p', x, z] genau dieser Punkt.
// Wege: Knoten [Spalte, Zeile] des Straßennetzes.
const J = 'juno', G = 'greta';
const yes = (text = 'Ich bin dabei.') => ({ choice: [{ text, accept: true }, { text: 'Später.', accept: false }] });

export const CHAPTERS = [
  null,
  { title: 'Heimkehr', mood: 'Warmer Abend', theme: 'evening', unlock: 'Wacht-Auto, Nebenaufgaben 1 und 2, Rennen 1' },
  { title: 'Spuren im Hafen', mood: 'Blaue Stunde', theme: 'blue', unlock: 'Transporter, Fahrzeuge übernehmen, Nebenaufgaben 3 und 4, Rennen 2' },
  { title: 'Die Fahrerbande', mood: 'Neonnacht', theme: 'night', unlock: 'Sportwagen „Brandung GT“, Verfolgungen, Nebenaufgaben 5 und 6, Rennen 3' },
  { title: 'Verrat', mood: 'Regen', theme: 'rain', unlock: 'Kleinwagen „Pfiffikus“, Nebenaufgaben 7 und 8, Rennen 4' },
  { title: 'Sturmnacht', mood: 'Sturm', theme: 'storm', unlock: 'Finale und Rennen 5 „Küstenpokal“' },
  { title: 'Ankunft im Regen', mood: 'Dämmerung und Regen', theme: 'overcast', city: 'kronhafen', unlock: 'Taxi „Kontor 300“, Nebenaufgaben kn1 und kn2, Rennen kr1' },
  { title: 'Backstein und Beton', mood: 'Neonnacht', theme: 'citynight', city: 'kronhafen', unlock: 'Lack Kupfer, Nebenaufgaben kn3 und kn4, Rennen kr2' },
  { title: 'Der Turm', mood: 'Sturm über dem Fluss', theme: 'rain', city: 'kronhafen', unlock: 'Nebenaufgaben kn5 und kn6, Rennen kr3' },
  { title: 'Der Bus kam an', mood: 'Heißer Mittag', theme: 'noon', city: 'solseco', unlock: 'Buggy „Strandfloh“, Nebenaufgaben so1 und so2, Rennen sr1' },
  { title: 'Staub und Funken', mood: 'Abendglut', theme: 'desertnight', city: 'solseco', unlock: 'Nebenaufgaben so3 und so4, Rennen sr2' },
  { title: 'Das letzte Wasser', mood: 'Staubnacht', theme: 'desertnight', city: 'solseco', unlock: 'Nebenaufgaben so5 und so6, Rennen sr3, Finale' }
];

const MAIN = [
  /* ---------- Kapitel 1: Heimkehr ---------- */
  { id: 'm11', no: '1.1', chapter: 1, title: 'Willkommen zurück', giver: G, reward: { money: 50, trust: 2 }, steps: [
    { type: 'talk', who: G, at: ['w', -14, 191], text: 'Lauf zu Greta an der Promenade und sprich mit ihr', lines: [
      [G, 'Du bist spät. Drei Jahre, um genau zu sein.'], [J, 'Der Bus kam nicht.'], [G, 'Und jetzt willst du zur Hafenwacht.'],
      [J, 'Ich war Rettungsschwimmer. Ich kann helfen.'], [G, 'Hier. Schlüssel. Fahr die Runde, dann reden wir.']] },
    { type: 'enter', text: 'Steig ins Wacht-Auto', cast: [{ who: G, at: ['w', -14, 191] }] },
    { type: 'points', text: 'Fahr die drei Hafenpunkte ab', spots: [['r', 150, 178], ['p', 219, 200], ['r', 262, 178]], r: 8, mode: 'car' },
    { type: 'dialog', lines: [[G, 'Runde gedreht, nichts verbeult. Nicht schlecht.'], [G, 'Im Viertel häufen sich Unfälle. Gekappte Taue, verschwundene Wagen.'], [J, 'Zufall?'], [G, 'Frag mich morgen. Fiete am Steg braucht Hilfe.']] }
  ] },
  { id: 'm12', no: '1.2', chapter: 1, title: 'Fietes Netze', giver: 'fiete', reward: { money: 90, trust: 4 }, offer: [
    ['fiete', 'Meine Netze liegen noch beim Parkplatz. Holst du sie?'], ['fiete', 'Die Netze haben mehr Stürme gesehen als du. Fahr wie auf Eiern.'], yes()],
  steps: [
    { type: 'goto', text: 'Hol die Netze beim Parkplatz an der Werkstatt', at: ['r', 80, 100], r: 8, mode: 'car', stop: true, after: [[J, 'Eingeladen. Riecht nach dreißig Jahren Hering.']] },
    { type: 'goto', text: 'Bring die Netze ohne harte Stöße zum Steg', at: ['p', 219, 238], r: 6, mode: 'car', stop: true, load: { name: 'Netze', min: 40 } },
    { type: 'talk', who: 'fiete', text: 'Sag Fiete Bescheid', lines: [['fiete', 'Alle Maschen dran. Du fährst besser als mein Neffe.'], ['fiete', 'Weißt du, wer mir den Steg abkaufen will? Dieser Veil.'], [J, 'Verkaufst du?'], ['fiete', 'Eher lerne ich fliegen.']] }
  ] },
  { id: 'm13', no: '1.3', chapter: 1, title: 'Rauch am Fischmarkt', giver: G, reward: { money: 140, trust: 4 }, offer: [[G, 'Fischmarkt brennt. Lauf!'], yes('Bin unterwegs!')], steps: [
    { type: 'goto', text: 'Zur Brandstelle am Fischmarkt', at: ['w', 150, 213], r: 9, time: 90, fire: ['w', 143, 217] },
    { type: 'lead', who: 'bewohner', from: ['w', 150, 220], to: ['w', 176, 192], r: 5, text: 'Begleite die Anwohnerin zum Sammelpunkt (zu Fuß)', fire: ['w', 143, 217], lines: [['bewohner', 'Ich sehe nichts vor lauter Rauch!'], [J, 'Dicht hinter mir bleiben.']] },
    { type: 'lead', who: 'helfer', from: ['w', 160, 224], to: ['w', 176, 192], r: 5, text: 'Hol den zweiten Mann und bring ihn zum Sammelpunkt', fire: ['w', 143, 217], lines: [['helfer', 'Meine Kasse ist noch drin!'], [J, 'Die Kasse bleibt. Du kommst mit.']] },
    { type: 'talk', who: 'nia', at: ['w', 182, 189], text: 'Gib der Reporterin Auskunft', fire: ['w', 143, 217], lines: [
      ['nia', 'Nia Berger, Bucht-Kurier. Du warst als Erste da. Was ist passiert?'],
      { choice: [{ text: 'Ich sage nur, was ich sah.', trust: 8, flag: 'm13', value: 'ehrlich', reply: [['nia', 'Nüchtern. Selten hier. Das drucke ich so.']] }, { text: 'Das war Absicht!', trust: -8, flag: 'm13', value: 'absicht', nia: 1, reply: [['nia', 'Starke Worte. Ich suche den Beweis dazu.']] }] },
      [G, 'Alle draußen. Gute Arbeit, Juno.']] }
  ] },

  /* ---------- Kapitel 2: Spuren im Hafen ---------- */
  { id: 'm21', no: '2.1', chapter: 2, title: 'Das gekappte Tau', giver: G, reward: { money: 120, trust: 3 }, offer: [[G, 'Im Containerhof hat sich ein Kran fast losgerissen. Sieh dir das an.'], yes()], steps: [
    { type: 'search', text: 'Finde drei Hinweise im Containerhof', spots: [['w', 160, 215], ['w', 196, 209], ['w', 276, 216]], center: ['p', 218, 212], radius: 72, finds: [[[J, 'Glatter Schnitt. Das war kein Sturm.']], [[J, 'Ein Handschuh. Fast neu, Marke Baustelle.']], [[J, 'Reifenspur eines Lieferwagens. Ganz frisch.']]] },
    { type: 'talk', who: G, text: 'Zurück zu Greta', lines: [[J, 'Glatt durchtrennt. Dazu Spuren eines Lieferwagens.'], [G, 'Hendrik sagt, es war Verschleiß.'], ['hendrik', 'Alte Taue reißen. Man muss nicht gleich Gespenster sehen.'], [J, 'Gespenster tragen keine Messer.']] }
  ] },
  { id: 'm22', no: '2.2', chapter: 2, title: 'Der erste Lieferwagen', giver: 'yusuf', reward: { money: 180, trust: 4 }, offer: [['yusuf', 'Ein Lieferwagen mit Hilfsgütern wurde gerade gestohlen.'], ['yusuf', 'Dein Wagen steht zu weit weg. Wink dir ein Auto heran.'], yes()], steps: [
    { type: 'borrow', text: 'Halte ein vorbeifahrendes Auto an und übernimm es', at: ['r', -36, 60], driver: 'fahrerin', carType: 'kompakt', color: 1, lines: [['fahrerin', 'Meine Güte! Bring ihn heil zurück!'], [J, 'Versprochen.']] },
    { type: 'chase', text: 'Hol den gestohlenen Transporter ein und bleib dran, bis er hält', route: [[3, 4], [3, 2], [5, 2], [5, 4], [3, 4], [1, 4], [1, 2], [3, 2], [3, 4]], start: 55, carType: 'van', paint: '#d9d4e4', speed: 13, need: 6, escape: 110, escapeTime: 12, loop: true, after: [['rasko', 'Ey, nur ausgeliehen!'], [J, 'Dann gibst du ihn jetzt zurück.'], ['yusuf', 'Ich übernehme. Bring du den Wagen der Dame zurück.']] },
    { type: 'giveback', text: 'Bring der Fahrerin ihr Auto zurück', at: ['r', -36, 60], r: 9, after: [['fahrerin', 'Ohne einen Kratzer? Fast. Kriegt die Wacht etwas dafür?'], { choice: [{ text: 'Nein, das machen wir so.', trust: 8, flag: 'm22', value: 'umsonst', reply: [['fahrerin', 'Dann erzähle ich es jedem im Haus.']] }, { text: 'Die Stadtwache zahlt Sprit.', trust: -4, money: 60, flag: 'm22', value: 'bezahlt', reply: [['fahrerin', 'Na gut. Hier, für den Tank.']] }] }] }
  ] },
  { id: 'm23', no: '2.3', chapter: 2, title: 'Schatten folgen', giver: 'nia', reward: { money: 200, trust: 3 }, offer: [['nia', 'Der Wagen da hinten holt jeden Abend Umschläge ab.'], ['nia', 'Folge ihm. Nicht zu nah, nicht zu weit.'], yes()], steps: [
    { type: 'follow', text: 'Folge dem Wagen mit Abstand', route: [[0, 4], [1, 4], [1, 2], [3, 2], [3, 0]], start: 30, carType: 'limo', paint: '#2a2436', speed: 8.5, min: 8, max: 55, lose: 8 },
    { type: 'goto', text: 'Beobachte das Treffen aus der Nähe (aussteigen)', at: ['w', -22, -255], r: 9, mode: 'foot', cast: [{ who: 'veil', at: ['w', -18, -262] }, { who: 'rasko', at: ['w', -26, -263] }] },
    { type: 'dialog', cast: [{ who: 'veil', at: ['w', -18, -262] }, { who: 'rasko', at: ['w', -26, -263] }], lines: [['veil', 'Neon Bay hat Charme. Charme verkauft sich.'], ['rasko', 'Und die Leute im Hafen?'], ['veil', 'Menschen ziehen um, wenn es ungemütlich wird. Machen Sie es ungemütlich.'], [J, 'Hab ich alles gehört.']] }
  ] },

  /* ---------- Kapitel 3: Die Fahrerbande ---------- */
  { id: 'm31', no: '3.1', chapter: 3, title: 'Raskos Wette', giver: 'rasko', reward: { money: 220, trust: 2 }, offer: [['rasko', 'Du willst wissen, wo wir uns treffen? Fahr mit.'], ['rasko', 'Werd Erster oder Zweiter, dann verrate ich es dir.'], yes('Los geht’s.')], steps: [
    { type: 'race', race: 'rw', need: 2, text: 'Rennen gegen Rasko: werde mindestens Zweiter' },
    { type: 'talk', who: 'rasko', text: 'Sprich mit Rasko', lines: [['rasko', 'Alter Kühlschuppen, nach Mitternacht. Merk es dir.'], { choice: [{ text: 'Deine Leute fahren wie Anfänger.', trust: -8, flag: 'm31', value: 'spott', reply: [['rasko', 'Das merke ich mir auch.']] }, { text: 'Starke Fahrt. Respekt.', trust: 8, flag: 'm31', value: 'respekt', reply: [['rasko', 'Hm. Das sagt sonst keiner.']] }] }] }
  ] },
  { id: 'm32', no: '3.2', chapter: 3, title: 'Drei Wagen, eine Nacht', giver: 'malik', reward: { money: 300, trust: 5 }, offer: [['malik', 'Drei Kundenwagen weg. In einer Nacht! Ich werd verrückt.'], ['malik', 'Hol sie her, bevor sie zerlegt werden. Vier Minuten.'], yes('Schraubenschlüssel bereit halten.')], steps: [
    { type: 'recover', text: 'Hol die drei Wagen in die Werkstatt', time: 240, to: ['r', 47, 60], r: 9, cars: [{ at: ['r', -36, 130], carType: 'kompakt', color: 4 }, { at: ['r', 114, -40], carType: 'limo', color: 5 }, { at: ['r', 0, 19], carType: 'buggy', color: 2 }], after: [['malik', 'Alle drei! Du bist besser als jede Alarmanlage.']] }
  ] },
  { id: 'm33', no: '3.3', chapter: 3, title: 'Konvoi', giver: G, reward: { money: 320, trust: 6 }, offer: [[G, 'Der Transporter mit Hilfsgütern muss zum Hafen. Raskos Leute warten schon.'], [G, 'Bleib dran und dräng sie ab.'], yes('Niemand rührt die Ladung an.')], steps: [
    { type: 'escort', text: 'Begleite den Transporter zum Hafen und dränge Raskos Wagen ab', route: [[3, 1], [3, 4], [5, 4], [5, 6], [6, 6]], start: 8, carType: 'van', paint: '#2ee59d', speed: 8, blockers: [{ at: 0.18, carType: 'sport', color: 4 }, { at: 0.55, carType: 'sport', color: 3 }], after: [[G, 'Ladung vollzählig. Das Viertel hat heute zu essen.']] }
  ] },

  /* ---------- Kapitel 4: Verrat ---------- */
  { id: 'm41', no: '4.1', chapter: 4, title: 'Funkstille', giver: G, reward: { money: 220, trust: 3 }, offer: [[G, 'Hendrik meldet sich nicht. Unsere Beweismappe ist weg.'], [G, 'Finde seinen Wagen. Schnell, bei dem Regen.'], yes()], steps: [
    { type: 'find', text: 'Finde Hendriks Wagen im Regen', car: ['r', -201, 55], carType: 'limo', color: 0, center: ['p', -190, 40], radius: 85, time: 150 },
    { type: 'talk', who: 'hendrik', at: ['w', -192, 52], text: 'Steig aus und sprich mit Hendrik', lines: [['hendrik', 'Er hat die Schulden meiner Schwester gekauft. Was hätte ich tun sollen?'], [J, 'Mit uns reden.'], ['hendrik', 'Die Mappe hat Veil. Es tut mir leid.'], { choice: [{ text: 'Du hilfst uns, das zu reparieren.', trust: 0, flag: 'm41', value: 'hilft', reply: [['hendrik', 'Wirklich? Dann kenne ich seinen Steuerkasten besser als er.']] }, { text: 'Geh zu Yusuf und sag alles.', trust: 10, flag: 'm41', value: 'yusuf', reply: [['hendrik', 'Ja. Das bin ich dem Viertel schuldig.']] }] }] }
  ] },
  { id: 'm42', no: '4.2', chapter: 4, title: 'Die zweite Kopie', giver: 'nia', reward: { money: 260, trust: 4 }, offer: [['nia', 'Ich habe eine Kopie versteckt. Am Platz in der Altstadt.'], ['nia', 'Nur: Ich werde beobachtet. Du holst sie.'], yes()], steps: [
    { type: 'search', text: 'Hol den Datenträger am Platz in der Altstadt', spots: [['w', -250, 76]], center: ['p', -250, 76], radius: 18, finds: [[[J, 'Datenträger gefunden. Und drei Motoren starten.']]] },
    { type: 'shake', text: 'Häng die drei Verfolger ab: um Häuserecken außer Sicht', count: 3, carType: 'sport', color: 7, hidden: 5, caught: 7 },
    { type: 'talk', who: 'nia', at: ['w', -122, 106], text: 'Bring Nia den Datenträger', lines: [['nia', 'Alles drauf: Zahlungen, Namen, Pläne für das Fluttor.'], [J, 'Welches Fluttor?'], ['nia', 'Unseres. In drei Tagen kommt der Sturm.']] }
  ] },
  { id: 'm43', no: '4.3', chapter: 4, title: 'Das Viertel steht auf', giver: G, reward: { money: 200, trust: 5 }, offer: [[G, 'Allein schaffen wir das nicht. Frag die Leute. Fünf Türen, eine Nacht.'], yes('Ich klingle überall.')], steps: [
    { type: 'gather', text: 'Sprich mit fünf Unterstützern', time: 300, people: [
      { who: 'malik', need: 0, yes: [['malik', 'Fragst du ernsthaft? Ich bring den Abschleppwagen.']], no: [] },
      { who: 'rosi', need: 30, yes: [['rosi', 'Ich koche Tee für alle. Und bringe Taschenlampen.']], no: [['rosi', 'Nach dem Geschrei neulich? Ich bleibe daheim.']] },
      { who: 'hilde', need: 45, yes: [['hilde', 'Kindchen, ich habe drei Sturmfluten hinter mir. Natürlich.']], no: [['hilde', 'Ich kenne dich noch nicht gut genug.']] },
      { who: 'jens', need: 55, yes: [['jens', 'Du hast uns geholfen. Ich bin da.']], no: [['jens', 'Ich muss bei Pelle bleiben. Tut mir leid.']] },
      { who: 'yusuf', need: 62, yes: [['yusuf', 'Ich hatte Zweifel. Jetzt nicht mehr. Die Wache steht.']], no: [['yusuf', 'Ohne mehr Beweise bleibt die Wache neutral.']] }] }
  ] },

  /* ---------- Kapitel 5: Sturmnacht ---------- */
  { id: 'm51', no: '5.1', chapter: 5, title: 'Pegel steigt', giver: G, reward: { money: 300, trust: 6 }, offer: [[G, 'Das Wasser steigt. Auf Steg und Promenade sitzen noch Leute.'], [G, 'Sollen wir mit der Sirene das ganze Viertel wecken?'], { choice: [{ text: 'Ja, weck alle.', trust: 6, flag: 'm51', value: 'wecken', reply: [[G, 'Dann sind genug Hände da.']] }, { text: 'Nein, keine Panik.', trust: -4, flag: 'm51', value: 'ruhig', reply: [[G, 'Dann hängt es an uns.']] }] }, yes('Ich hole sie.')], steps: [
    { type: 'ferry', text: 'Bring vier Menschen von Steg und Promenade zum Kran', time: 240, to: ['p', 244, 214], r: 10, seats: 3, people: [{ who: 'bewohner', at: ['p', 215.5, 251] }, { who: 'helfer', at: ['p', 222.5, 262] }, { who: 'rosi', at: ['w', 62, 200] }, { who: 'fahrerin', at: ['w', 112, 201] }], after: [[G, 'Vier von vier. Trockene Decken sind unterwegs.']] }
  ] },
  { id: 'm52', no: '5.2', chapter: 5, title: 'Das Fluttor', giver: 'yusuf', reward: { money: 320, trust: 5 }, offer: [['yusuf', 'Veil fährt selbst zur Steuerung am Hafen. Er darf nicht ankommen.'], yes('Dann hole ich ihn ein.')], steps: [
    { type: 'chase', text: 'Hol Veils Wagen ein, bevor er die Steuerung erreicht', route: [[3, 1], [3, 4], [1, 4], [1, 6], [5, 6], [6, 6]], start: 70, carType: 'limo', paint: '#f4f1f8', speed: 11, need: 4, escape: 600, escapeTime: 30, goal: true, rasko: true, after: [['veil', 'Sie überschätzen sich.'], [J, 'Aussteigen können Sie schon mal üben.'], ['veil', 'Mein Wagen steht. Meine Leute nicht.']] }
  ] },
  { id: 'm53', no: '5.3', chapter: 5, title: 'Die Wacht an der Bucht', giver: G, reward: { money: 500, trust: 5 }, offer: [[G, 'Seine Leute haben das Tor verstellt. Steuerkasten am Hafen.'], [G, 'Reihenfolge: Gelb, dann Rot, dann Blau. Wie früher.'], yes('Gelb, Rot, Blau.')], steps: [
    { type: 'switches', text: 'Schalte am Steuerkasten: Gelb, Rot, Blau', spots: [['w', 238, 209], ['w', 244, 209], ['w', 250, 209]], names: ['Rot', 'Gelb', 'Blau'], order: [1, 0, 2], cast: [{ who: G, at: ['w', 244, 202] }], after: [[G, 'Tor schließt. Es hält!'], ['veil', 'Ihr seid ein paar Leute mit Taschenlampen.'], [J, 'Ein paar mehr, als du gerechnet hast.']] },
    { type: 'follow', text: 'Folge Veil bis zum Platz, wo Nia live sendet', route: [[6, 6], [3, 6], [3, 4], [1, 4], [0, 4]], start: 6, carType: 'limo', paint: '#f4f1f8', speed: 9, min: 6, max: 90, lose: 12 },
    { type: 'talk', who: 'nia', at: ['w', -250, 60], text: 'Zu Nia auf den Platz', cast: [{ who: 'veil', at: ['w', -242, 62] }], lines: [['nia', 'Wir sind live. Herr Veil, wer hat das Fluttor verstellt?'], ['veil', 'Ich sehe hier keine Beweise.'], [J, 'Dann sieh genauer hin.'], ['nia', 'Zahlungen, Pläne, Tonaufnahme. Alles auf Sendung.']] },
    { type: 'ending' }
  ] },
  /* ---------- Brücke: Die Fahrkarte (nach dem Abspann, führt nach Kronhafen) ---------- */
  { id: 'm60', no: '6.0', chapter: 5, theme: 'evening', title: 'Die Fahrkarte', giver: G, reward: { money: 100, trust: 0 }, carry: { byEnding: [null, 30, 40, 50], min: 30 }, depart: { to: 'kronhafen', quest: 'm61' },
    offer: [[G, 'Der Datenträger hat zwei Seiten. Die zweite kennt Neon Bay nicht.'], [G, 'Nia wartet am Fährsteg. Nordkontor Treuhand, Kronhafen.'], yes('Ich fahre.')], steps: [
    { type: 'talk', who: G, at: ['w', '@hafenbuero'], text: 'Sprich mit Greta am Hafenbüro', lines: [
      [G, 'Der Datenträger hat zwei Seiten. Die zweite kennt Neon Bay nicht.'], [J, 'Wer liest sie?'], [G, 'Nia kennt jemanden in Kronhafen, der Bücher lesen kann.'],
      [J, 'Wer passt auf die Wacht auf?'], [G, 'Ich. Und Opa Fiete. Und deine Taschenlampe.']] },
    { type: 'goto', text: 'Fahr zum Fährsteg, dort wartet Nia', at: ['w', '@ferry'], r: 9, mode: 'car', stop: true, cast: [{ who: 'nia', at: ['w', '@ferry', -4, -4] }] },
    { type: 'talk', who: 'nia', at: ['w', '@ferry', -4, -4], text: 'Sprich mit Nia', lines: [
      ['nia', 'Nordkontor Treuhand. Sitz in Kronhafen. Dort hängt alles zusammen.'], [J, 'Dann fahren wir den Geldspuren nach.'], ['nia', 'Das ist der erste vernünftige Satz seit Tagen.']] },
    { type: 'talk', who: 'fiete', at: ['w', '@fiete'], text: 'Verabschiede dich von Opa Fiete', cast: [{ who: 'nia', at: ['w', '@ferry', -4, -4] }], lines: [
      ['fiete', 'Das Meer ist überall dasselbe. Nur die Leute nicht.'], [J, 'Passt du auf die Wacht auf?'], ['fiete', 'Auf die Wacht und auf die Möwe Gerda.'],
      { choice: [{ text: 'Ich komme wieder.', reply: [['fiete', 'Weiß ich. Bring Geschichten mit.']] }, { text: 'Ich bringe es zu Ende.', reply: [['fiete', 'Dann los. Und fahr vorsichtig.']] }] }] }
  ] }
];

// Schlussszene: wer mithilft, hängt von Vertrauen und Wahlen ab
export function endingLines(story) {
  const t = story.trust, c = story.choices, helpers = story.helpers || [];
  const lines = [['yusuf', 'Konstantin Veil, Sie kommen mit. Ganz ruhig.']];
  if (c.m41 === 'hilft') lines.push(['hendrik', 'Ich sage aus. Alles. Diesmal auf der richtigen Seite.']); else if (c.m41 === 'yusuf') lines.push(['yusuf', 'Hendriks Aussage liegt vor. Das reicht.']);
  if (c.m31 === 'respekt') lines.push(['rasko', 'Du hast mich ernst genommen. Meine Jungs schleppen Sandsäcke.']);
  const say = { malik: 'Abschleppwagen steht quer. Hier kommt keiner mehr durch.', rosi: 'Tee für alle! Auch für die Wache.', hilde: 'So habe ich dieses Viertel in Erinnerung.', jens: 'Pelle sagt, du bist jetzt berühmt.', yusuf: 'Die Wache steht hinter euch.' };
  for (const h of helpers) if (say[h]) lines.push([h, say[h]]);
  const kind = endingOf(story);
  if (kind === 1) lines.push([G, 'Knapp. Verdammt knapp. Aber die Bucht steht noch.'], [J, 'Dann fangen wir morgen beim Vertrauen an.']);
  else if (kind === 2) lines.push([G, 'Das Viertel bleibt unseres. Weil du gefragt hast statt zu rufen.'], [J, 'Ich bleibe auch.']);
  else lines.push([G, 'Hör dir das an. Die ganze Bucht ist auf den Beinen.'], ['fiete', 'So gefeiert haben wir zuletzt, als ich noch Haare hatte.'], [J, 'Gut, wieder zu Hause zu sein.']);
  return lines;
}
export const endingOf = (story) => (story.trust >= 75 ? 3 : story.trust >= 45 ? 2 : 1);
export const ENDINGS = [null, 'Knapp gerettet', 'Viertel gerettet', 'Neon Bay feiert'];
export default MAIN;
