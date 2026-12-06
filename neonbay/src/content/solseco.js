// Sol Seco: Kapitel 9 bis 11 der Fortsetzung „Die Wacht auf Reisen“ (alle Namen erfunden).
// Orte: ['w', '@anker', dx, dz] zu Fuß, ['r', '@anker', dx, dz] auf der Fahrbahn. Wege: Knoten [Spalte, Zeile] (7 × 6).
// SCHWIERIGKEIT (Neon Bay = 1,0 ist der Maßstab und bleibt unverändert; Sol Seco ist am härtesten, Kronhafen liegt dazwischen):
//   Rennen   Gegnertempo x1,22, Kurventempo x1,36, Beschleunigung x1,4, Gummiband 0,95 bis 1,12 (Gegner bremsen kaum), Zeitlimit Länge/11 + 20 s,
//            Gold nur mit Zeitvorgabe (goldTime), 4 bis 6 Gegner (sr3: sechs), Preisgeld x1,6 (src/story/race.js DIFFICULTY, src/content/races.js)
//   Abhängen (shake)    zwei Wachwagen statt einem (m103), Verfolger x1,16 schneller (hunt), 6 s Fangzeit, 7 s außer Sicht
//   Folgen/Begleiten    Zieltempo 8,5 -> 9,5 m/s (x1,12), Konvoi (m112) mit drei Sperrwagen statt zwei und Tempo 9,5
//   Zeitlimits          rund 10 % enger (m93 225 s, m111 290 s, so3 205 s, so5 195 s; m92 bleibt bei 265 s, das ist die Fairnessgrenze); nie enger als Luftlinie x 1,4 / Gehtempo
//                       3,4 m/s (zu Fuß) bzw. 9 m/s (Auto) plus 40 % Reserve (tests/fairness-test.mjs). so6 zu Fuß über 1,5 km: 640 s (vorher 230 s, unfair)
//   Suchgebiete         höchstens 120 m Durchmesser (so1: Radius 55, Mitte auf die Fundstellen gelegt)
//   Nebenaufgaben so7 bis so11: Minispiele (collect, slalom, timing, memory, photo), wiederholbar, Bestzeit und Medaille (mini: true)
// Schaffbarkeit: der Test-Bot (tests/bot.mjs) spielt alles durch (tests/story-cities-test.mjs, tests/minigames-test.mjs, tests/race-balance-test.mjs).
const J = 'juno', NI = 'nia', P = 'pilar', C = 'chuy', VA = 'vale', DA = 'dario', DR = 'dray', M = 'marlow', ML = 'malik';
const yes = (text = 'Ich bin dabei.') => ({ choice: [{ text, accept: true }, { text: 'Später.', accept: false }] });
const main = [
  /* ---------- Kapitel 9: Der Bus kam an ---------- */
  { id: 'm91', no: '9.1', chapter: 9, title: 'Der Bus kommt diesmal', giver: P, reward: { money: 80, trust: 2 },
    offer: [[P, 'Du bist spät. Aber du bist da. Das reicht.'], [P, 'Komm zum Brunnen, ich zeige dir, was wir meinen.'], yes('Ich komme.')], steps: [
    { type: 'arrive', text: 'Du bist angekommen', at: ['w', '@bus'], h: 1.57, cast: [{ who: NI, at: ['w', '@bus', 3, -3] }], lines: [
      [J, 'Der Bus kam an. Diesmal.'], [NI, 'Statistisch gesehen ein Wunder.'], [J, 'Du hast die Fahrkarte bezahlt.'], [NI, 'Sagen wir: Der Kurier hat sie bezahlt.']] },
    { type: 'goto', text: 'Geh zum Brunnenplatz im Mercado', at: ['w', '@brunnen'], r: 9, mode: 'foot' },
    { type: 'talk', who: P, text: 'Sprich mit Abuela Pilar', lines: [
      [P, 'Du bist die von der Wacht. Nia hat geschrieben.'], [J, 'Der Bus kam damals nicht.'], [P, 'Der kommt hier selten. Du hast Glück.'], [P, 'Sieh dir den Brunnen an. Dann reden wir.']] },
    { if: { keep: 'Fietes Boje' }, type: 'dialog', text: 'Pilar sieht Fietes Boje', lines: [[J, 'Das hier ist von einem Fischer. Die Boje von Opa Fiete.'], [P, 'Wasser vergisst nichts, mein Kind.'], [P, 'Behalte sie. Sie findet ihren Weg.']] },
    { type: 'search', text: 'Sieh dir den Brunnen an', center: ['p', -102, 60], radius: 40, spots: [['w', '@brunnen', 14, 8]], finds: [[[J, 'Der Brunnen ist halb leer. Im Frühling war er randvoll.']]] },
    { type: 'talk', who: P, text: 'Erzähl Pilar, was du gesehen hast', lines: [
      [P, 'Seit dem Frühling fällt der Wasserstand. Obwohl es geregnet hat.'], [J, 'Jemand pumpt ab.'], [P, 'Das sagt Vale auch. Sprich mit der Rangerin am Stadtrand.']] }
  ] },
  { id: 'm92', no: '9.2', chapter: 9, title: 'Trockene Brunnen', giver: VA, reward: { money: 120, trust: 3 },
    offer: [[VA, 'Regen ist da. Wasser nicht. Das ist Rechnerei.'], [VA, 'Wir prüfen drei Brunnen draußen. Fährst du?'], yes('Ich fahre.')], steps: [
    { type: 'points', text: 'Prüfe drei Brunnen draußen an der Wüstenstraße', mode: 'car', stop: true, ordered: true, time: 265, r: 10,
      spots: [['r', '@brunnenA'], ['r', '@brunnenB'], ['r', '@brunnenC']],
      after: [[VA, 'Alle drei fallen gleichzeitig. Das ist kein Wetter.']] },
    { type: 'talk', who: P, text: 'Bring die Messwerte zu Pilar', lines: [
      [J, 'Drei Brunnen, drei Mal derselbe Verlauf.'], [P, 'Dann ist es eine Pumpe. Und eine Pumpe hat einen Besitzer.'], [J, 'Und der Besitzer pumpt nachts.']] }
  ] },
  { id: 'm93', no: '9.3', chapter: 9, title: 'Tankwagen', giver: C, reward: { money: 160, trust: 3 },
    offer: [[C, 'Drei Höfe haben kein Trinkwasser mehr. Mein Tankwagen schwappt, wie meine Laune.'], [C, 'Fährst du ihn? Sanft!'], yes('Ich fahre ihn.')], steps: [
    { type: 'points', text: 'Liefere Trinkwasser zu drei Höfen, ohne zu verschütten', mode: 'car', stop: true, ordered: true, time: 225, r: 10, load: { name: 'Wasser im Tank', min: 40 },
      spots: [['r', '@hof1'], ['r', '@hof2'], ['r', '@hof3']], after: [[C, 'Drei Höfe satt. Der Tank ist leer, aber meine Laune ist besser.']] }
  ] },

  /* ---------- Kapitel 10: Staub und Funken ---------- */
  { id: 'm101', no: '10.1', chapter: 10, title: 'Rosalind Dray', giver: VA, reward: { money: 150, trust: 3 },
    offer: [[VA, 'Ein weißer Geländewagen fährt jeden Abend zum Damm. Fahrerin: Rosalind Dray, Seco Aqua.'], [VA, 'Folg ihr mit Abstand und hör zu, was sie sagt.'], yes('Ich folge ihr.')], steps: [
    { type: 'follow', text: 'Folge dem weißen Geländewagen mit Abstand', route: [[1, 3], [3, 3], [5, 3], [5, 1], [6, 1]], start: 14, carType: 'van', paint: '#e9e4ee', speed: 9.5, min: 8, max: 55, lose: 9 },
    { type: 'goto', text: 'Belausche das Treffen am Damm (zu Fuß, nicht auffallen)', at: ['w', '@damm', -14, 6], r: 9, mode: 'foot', cast: [{ who: DR, at: ['w', '@damm', -4, 2] }, { who: M, at: ['w', '@damm', 0, 2] }],
      after: [[M, 'Menschen ziehen weg, wenn der Brunnen leer ist. Das ist keine Gewalt, das ist Wirtschaft.'], [DR, 'Und wenn jemand fragt?'], [M, 'Dann sind es die Wetterdaten. Frau Brandt hat es versprochen.'], [J, 'Brandt. Da ist der Faden.']] }
  ] },
  { id: 'm102', no: '10.2', chapter: 10, title: 'Mercado-Rennen', giver: C, reward: { money: 220, trust: 3 },
    offer: [[C, 'Marlows Fahrer fahren Sonntag den Pokal. Wer gewinnt, bekommt die Zugangskarte für den Damm.'], [C, 'Du fährst für uns. Platz zwei reicht.'], yes('Ich fahre.')], steps: [
    { if: { choice: ['m31', 'respekt'] }, type: 'dialog', text: 'Ein bekanntes Gesicht', lines: [['rasko', 'Ich bin extra hergefahren. Lass uns zeigen, wer die Wüste kennt.'], [C, 'Du fährst mit uns?'], ['rasko', 'Für die Wacht. Und weil Wüstenpisten besser sind als Brücken.']] },
    { type: 'dialog', text: 'Wähle deinen Wagen und deine Fahrweise', lines: [
      [C, 'Such dir einen Wagen aus. Der Verein stellt ihn.'],
      { choice: [{ text: 'Buggy „Strandfloh“ (leicht, driftet im Sand)', rental: 'buggy', reply: [[C, 'Sand ist sein Wohnzimmer.']] },
        { text: 'Sportwagen „Brandung GT“ (schnell)', rental: 'sport', reply: [[C, 'Auf Asphalt top. Im Sand bete.']] },
        { text: 'Mein eigener Wagen', rental: null, reply: [[C, 'Treu und tapfer.']] }] },
      [C, 'Und die Strecke? Es gibt eine Abkürzung durchs Gelände.'],
      { choice: [{ text: 'Ich fahre sauber.', flag: 'm102', value: 'fair', trust: 3, reply: [[C, 'So gewinnt man Respekt, nicht nur Pokale.']] },
        { text: 'Die Abkürzung nehme ich.', flag: 'm102', value: 'trick', trust: -3, money: 60, reply: [[C, 'Mutig. Aber merk dir: Staub fällt auf einen zurück.']] }] }] },
    { type: 'race', race: 'srw', text: 'Mercado-Rennen', need: 2, rental: ['buggy', 'sport', null],
      after: [[C, 'Hier: die Zugangskarte für den Damm. Du hast sie dir verdient.']] }
  ] },
  { id: 'm103', no: '10.3', chapter: 10, title: 'Der Damm', giver: VA, reward: { money: 200, trust: 4 },
    offer: [[VA, 'Mit der Karte kommen wir an die Pumpen. Abschalten, nicht zerstören.'], [VA, 'Wir sind die Wacht, nicht die Abrissbirne.'], yes('Wir schalten sie ab.')], steps: [
    { type: 'goto', text: 'Schleiche zu Fuß zum Damm', at: ['w', '@damm', -12, 8], r: 8, mode: 'foot', cast: [{ who: VA, at: ['w', '@damm', -16, 12] }] },
    { type: 'switches', text: 'Schalte die Pumpen ab: Rot, Blau, Gelb', spots: [['w', '@damm', -2, 2], ['w', '@damm', 4, 2], ['w', '@damm', 10, 2]], names: ['Rot', 'Gelb', 'Blau'], order: [0, 2, 1],
      cast: [{ who: VA, at: ['w', '@damm', -6, 6] }], after: [[VA, 'Still. Hör mal: Die Pumpen schweigen.']] },
    { type: 'shake', text: 'Häng die beiden Wachwagen ab', count: 2, hunt: 1.16, carType: 'van', color: 7, hidden: 7, caught: 6,
      after: [[VA, 'Wir sind raus. Morgen weiß es der ganze Ort.']] }
  ] },

  /* ---------- Kapitel 11: Das letzte Wasser ---------- */
  { id: 'm111', no: '11.1', chapter: 11, title: 'Die Genossenschaft', giver: P, reward: { money: 160, trust: 4 },
    offer: [[P, 'Allein gewinnst du nicht. Hol die Nachbarn an den Brunnen. Alle, die noch Durst haben.'], yes('Ich hole sie.')], steps: [
    { type: 'gather', text: 'Sprich mit vier Unterstützern', time: 290, people: [
      { who: DA, need: 20, yes: [[DA, 'Ich renne und sage allen Bescheid!']], no: [[DA, 'Meine Mama sagt, ich darf nicht. Vielleicht später.']] },
      { who: VA, need: 35, yes: [[VA, 'Die Wüstenwacht ist dabei. Mit Dienstwagen.']], no: [[VA, 'Ich darf mich nicht einmischen. Offiziell.']] },
      { who: C, need: 40, yes: [[C, 'Mein Tankwagen steht bereit. Und der Rest der Werkstatt auch.']], no: [[C, 'Ich helfe, aber leise. Meine Rechnungen kennen Marlow.']] },
      { who: NI, need: 30, yes: [[NI, 'Ich sende live. Der Kurier hat alles geliefert.']], no: [[NI, 'Ich brauche noch mehr Beweise. Gib mir Zeit.']] }] },
    { type: 'talk', who: ML, at: ['w', '@brunnen', 8, 4], text: 'Ein Besucher am Brunnen', lines: [
      [ML, 'Ich habe 600 Kilometer Wüste und einen Schraubenschlüssel mitgebracht.'], [J, 'Malik! Wie kommst du hierher?'], [ML, 'Greta hat gesagt: Eine Wacht lässt keinen allein. Wo steht der Tankwagen?']] }
  ] },
  { id: 'm112', no: '11.2', chapter: 11, title: 'Die Straße sperren', giver: C, reward: { money: 220, trust: 4 },
    offer: [[C, 'Wir haben fünfhundert Unterschriften. Marlow will sie auf dem Weg zum Gericht abfangen.'], [C, 'Du begleitest den Wagen und drängst seine Leute ab.'], yes('Ich begleite ihn.')], steps: [
    { type: 'escort', text: 'Begleite den Konvoi mit den Unterschriften und dränge Marlows Wagen ab', route: [[0, 1], [2, 1], [2, 3], [5, 3]], start: 8, carType: 'van', paint: '#c9632f', speed: 9.5, blockers: [{ at: 0.2, carType: 'sport', color: 2 }, { at: 0.5, carType: 'buggy', color: 4 }, { at: 0.78, carType: 'sport', color: 5 }],
      after: [[C, 'Angekommen! Das Gericht hat die Unterschriften.']] }
  ] },
  { id: 'm113', no: '11.3', chapter: 11, title: 'Das letzte Wasser', giver: P, reward: { money: 600, trust: 5, color: 'wachtgold' },
    offer: [[P, 'Heute Nacht öffnen wir die Schleuse. Und Marlow soll uns in die Augen sehen.'], yes('Wir öffnen sie.')], steps: [
    { type: 'switches', text: 'Öffne das Schleusentor am Damm: Rot, Blau, Gelb', spots: [['w', '@damm', -2, 2], ['w', '@damm', 4, 2], ['w', '@damm', 10, 2]], names: ['Rot', 'Gelb', 'Blau'], order: [0, 2, 1],
      cast: [{ who: VA, at: ['w', '@damm', -6, 6] }], after: [[VA, 'Das Tor geht auf. Hörst du das Wasser?'], [M, 'Das ist Sachbeschädigung! Das ist mein Wasser!']] },
    { type: 'follow', autoCar: true, text: 'Folge Cato Marlow bis zum Brunnenplatz, wo Nia live sendet', route: [[6, 1], [6, 3], [4, 3], [3, 3], [2, 3]], start: 6, carType: 'limo', paint: '#f4f1f8', speed: 9.5, min: 6, max: 80, lose: 10 },
    { type: 'talk', who: NI, at: ['w', '@brunnen', -6, 0], text: 'Zu Nia auf den Brunnenplatz', cast: [{ who: M, at: ['w', '@brunnen', 4, 2] }, { who: P, at: ['w', '@brunnen', -2, 6] }],
      lines: [[NI, 'Wir sind live. Herr Marlow, wem gehört das Wasser von Sol Seco?'], [M, 'Sie haben Wasser. Ich habe die Wasseruhr.'], [P, 'Und wir haben Durst. Der ist ausdauernder als Geld.'], [J, 'Ein paar Taschenlampen mehr, als du rechnest.']] },
    { type: 'ending', city: 'solseco' }
  ] }
];

const side = [
  { id: 'so1', no: 'so1', chapter: 9, title: 'Dario und das Fahrrad', giver: DA, reward: { trust: 8, money: 30 },
    offer: [[DA, 'Mein Fahrrad ist weg! Rot, mit Klingel. Ich glaube, die Jungs vom Mercado haben es versteckt.'], yes('Ich helfe dir suchen.')], steps: [
    { type: 'search', text: 'Suche Darios Fahrrad im Mercado (zu Fuß)', center: ['p', -58, 56], radius: 55,
      spots: [['w', '@mercado', -16, 12], ['w', '@mercado', 18, -8], ['w', '@brunnen', 18, 14]],
      finds: [[[J, 'Hier: ein Klingelton. Nein, nur ein Esel.']], [[J, 'Ein roter Lenker unter einer Plane.']], [[J, 'Das Rad! Es lehnt hinter dem Brunnen.']]] },
    { type: 'talk', who: DA, text: 'Bring Dario sein Fahrrad', lines: [[DA, 'Mein Rad! Mit Klingel und allem!'], [J, 'Fahr nicht wieder ohne Schloss.'], [DA, 'Du bist die beste Wacht der Welt!']] }
  ] },
  { id: 'so2', no: 'so2', chapter: 9, title: 'Staubfahrt', giver: C, reward: { color: 'duene2', money: 70 },
    offer: [[C, 'Vier Ecken um den Mercado, schnell und mit Staub. Der Lack „Dünengold 2“ wartet.'], yes('Ich fahre.')], steps: [
    { type: 'points', text: 'Fahre schnell vier Ecken rund um den Ort an', mode: 'car', time: 170, r: 14, spots: [['r', -158, -141], ['r', 156, -141], ['r', 156, 46], ['r', -158, 46]],
      after: [[C, 'Eine Staubwolke bis zum Horizont. Lack gehört dir.']] }
  ] },
  { id: 'so3', no: 'so3', chapter: 10, title: 'Kühlbox', giver: P, reward: { money: 140 },
    offer: [[P, 'Eis und Wasser für vier Stände. In der Mittagshitze zählt jede Minute.'], yes('Ich liefere.')], steps: [
    { type: 'points', text: 'Liefere Eis und Wasser zu vier Ständen, bevor es schmilzt', mode: 'car', stop: true, ordered: true, time: 205, r: 9, load: { name: 'Eis', min: 50 },
      spots: [['r', '@mercado', 0, 4], ['r', '@taller', 0, 4], ['r', '@buero', 0, 4], ['r', '@station', 0, 4]], after: [[P, 'Das Eis hat überlebt. Das ist in Sol Seco eine Heldentat.']] }
  ] },
  { id: 'so4', no: 'so4', chapter: 10, title: 'Echos', giver: VA, reward: { money: 200, map: true },
    offer: [[VA, 'Fünf Aussichtspunkte am Rand für die Wasserkarte. Zu Fuß, ohne Wagen.'], yes('Ich laufe.')], steps: [
    { type: 'points', text: 'Besuche fünf Aussichtspunkte am Ortsrand (zu Fuß)', mode: 'foot', r: 5, spots: [['w', -238, -196], ['w', 238, -196], ['w', 238, 196], ['w', -238, 196], ['w', 0, -208]],
      after: [[VA, 'Fünf Punkte, eine Karte. Du hast die Wüste gelesen.']] }
  ] },
  { id: 'so5', no: 'so5', chapter: 11, title: 'Der Bus nach Hause', giver: P, reward: { trust: 8, money: 60 },
    offer: [[P, 'Drei Gäste müssen heute noch zum Bus. Nimm sie alle in einem Rutsch mit.'], yes('Ich bringe sie hin.')], steps: [
    { type: 'ferry', text: 'Bring drei Gäste zusammen zur Bushaltestelle', time: 195, to: ['r', '@bus', 0, 4], r: 10, seats: 3, load: { name: 'Laune der Gäste', min: 50 },
      people: [{ who: 'fahrgast1', at: ['w', '@mercado', 8, 8] }, { who: 'fahrgast2', at: ['w', '@brunnen', -8, 8] }, { who: 'bewohner', at: ['w', '@taller', -8, 8] }], after: [[P, 'Alle drei im Bus. Pünktlich. Das glaubt mir keiner.']] }
  ] },
  { id: 'so6', no: 'so6', chapter: 11, title: 'Nachtwache', giver: VA, reward: { keepsake: 'Sandglas', money: 60 },
    offer: [[VA, 'Drei Pumpstationen müssen nachts kontrolliert werden. Allein und leise.'], yes('Ich mache die Runde.')], steps: [
    { type: 'points', text: 'Kontrolliere drei Pumpstationen (zu Fuß)', mode: 'foot', time: 640, r: 5, spots: [['w', '@damm', -20, 12], ['w', '@brunnenB', -10, 6], ['w', '@brunnenA', 10, 6]],
      after: [[VA, 'Alles ruhig. Hier, ein Sandglas. Es erinnert dich daran, wie wenig Zeit man hat.']] }
  ] },

  /* ---------- Minispiele als Nebenaufgaben (wiederholbar, mit Bestzeit und Medaille; mini: true) ---------- */
  { id: 'so7', no: 'so7', chapter: 9, title: 'Flaschenjagd', giver: C, mini: true, reward: { money: 80, trust: 2 },
    offer: [[C, 'Der Tankwagen hat unterwegs Wasserkanister verloren. Acht Stück, über den ganzen Ort verteilt.'], [C, 'Immer die nächsten drei liegen offen. Mit dem Wagen einsammeln, jeder Kanister gibt Zeit.'], yes('Ich sammle sie ein.')], steps: [
    { type: 'collect', text: 'Sammle acht Wasserkanister im Ort ein (mit dem Wagen)', mode: 'car', window: 3, time: 130, bonus: 8, r: 5, medals: [75, 105],
      spots: [['r', -158, -141], ['r', -75, -141], ['r', -4, -141], ['r', -4, -32], ['r', -75, -32], ['r', -158, -32], ['r', -158, 46], ['r', -75, 46]],
      after: [[C, 'Alle acht, kein einziger platt. Der Tankwagen dankt dir.']] }
  ] },
  { id: 'so8', no: 'so8', chapter: 10, title: 'Dünenslalom', giver: C, mini: true, reward: { money: 90, trust: 2 },
    offer: [[C, 'Zwölf Tore im Sand, links, rechts, links. Wer hier nicht schlingert, hat geschummelt.'], [C, 'Ein ausgelassenes Tor kostet drei Sekunden.'], yes('Ich fahre den Slalom.')], steps: [
    { type: 'slalom', text: 'Fahre den Dünenslalom: zwölf Tore im Wechsel, auf Zeit', route: [[0, 1], [3, 1]], gates: 12, gap: 18, lateral: 4.2, r: 3.4, penalty: 3, start: 26, time: 75, medals: [24, 30],
      after: [[C, 'Staubig und schnell. So fährt man in Sol Seco.']] }
  ] },
  { id: 'so9', no: 'so9', chapter: 10, title: 'Ruhige Fracht', giver: P, mini: true, reward: { money: 100 },
    offer: [[P, 'Die Medizin für die Höfe darf nicht rütteln und nicht hetzen. Fahr gleichmäßig.'], [P, 'Zwischen Startlinie und Ziel vierzig bis fünfzig, dreiviertel der Zeit im Band.'], yes('Ich fahre gleichmäßig.')], steps: [
    { type: 'timing', text: 'Fahre gleichmäßig zwischen Startlinie und Ziel (40 bis 52 km/h)', mode: 'car', from: ['r', -240, -141], to: ['r', -30, -141], band: [11, 14.5], need: 0.75, r: 10, time: 100,
      after: [[P, 'Gleichmäßig wie ein Uhrwerk. Die Medizin kommt unbeschadet an.']] }
  ] },
  { id: 'so10', no: 'so10', chapter: 10, title: 'Pumpenkode', giver: VA, mini: true, reward: { money: 100, trust: 3 },
    offer: [[VA, 'Die Steuerung am Damm schaltet nur mit der richtigen Farbfolge. Wir kennen sie seit gestern.'], [VA, 'Merk dir die Folge und tipp sie nach. Vier Runden, drei Fehlversuche, dann sperrt sie.'], yes('Ich knacke sie.')], steps: [
    { type: 'memory', text: 'Gib den Farbcode an der Dammsteuerung ein', at: ['w', '@damm', -6, 6], label: 'Dammsteuerung bedienen', names: ['Rot', 'Gelb', 'Blau', 'Grün'], lives: 3,
      codes: [[1, 3, 0], [2, 0, 3, 1], [0, 0, 2, 3, 1], [3, 1, 2, 0, 0, 2]], win: 'Die Steuerung quittiert. Das Wasserlog ist offen.',
      after: [[VA, 'Vier von vier. Der Damm sagt dir sein Geheimnis.']] }
  ] },
  { id: 'so11', no: 'so11', chapter: 9, title: 'Bilder für Dario', giver: DA, mini: true, reward: { money: 60, trust: 4 },
    offer: [[DA, 'Ich will ein Fotobuch vom Mercado machen! Drei Leute, aus der Ferne, sonst machen sie Faxen.'], [DA, 'Du musst zu Fuß hin. Ins Bild nehmen, auslösen.'], yes('Ich mache die Fotos.')], steps: [
    { type: 'photo', text: 'Fotografiere drei Leute im Mercado aus sechs bis 22 Metern (zu Fuß)', range: [6, 22], cone: 0.4, time: 200, medals: [50, 80],
      subjects: [{ who: 'fahrgast1', at: ['w', '@mercado', 16, 10] }, { who: 'fahrgast2', at: ['w', '@brunnen', -12, 12] }, { who: 'bewohner', at: ['w', '@taller', 12, -12] }],
      after: [[DA, 'Die sehen ja richtig echt aus! Das Buch wird toll.']] }
  ] }
];

// Schlussszene von Sol Seco: wer mithilft, hängt von Vertrauen und Wahlen ab (auch aus Neon Bay und Kronhafen)
export function endingLines(story) {
  const t = story.trust, c = story.choices, lines = [[M, 'Sie haben Wasser. Ich habe die Wasseruhr.']];
  lines.push([P, 'Und wir haben Durst. Der ist ausdauernder als Geld.'], [J, 'Ein paar Taschenlampen mehr, als du rechnest.']);
  lines.push([VA, 'Cato Marlow, Sie kommen mit. Die Wüstenwacht nimmt Sie in Gewahrsam.']);
  if (c.m31 === 'respekt') lines.push(['rasko', 'Meine Jungs sperren die Straße. Heute fahren wir für niemanden außer euch.']);
  if (c.m102 === 'fair') lines.push([C, 'Sauber gefahren, sauber gewonnen. So gewinnt man Dörfer.']);
  lines.push([ML, 'Der Tankwagen läuft, der Schraubenschlüssel auch.'], [NI, 'Ich sende das live. Ottilie Brandt sieht gerade zu.'], ['dora', 'Meine Funkgeräte sind in Sol Seco angekommen. Die Wüste ist laut.']);
  const kind = t >= 75 ? 3 : t >= 45 ? 2 : 1;
  if (kind === 1) lines.push([P, 'Knapp. Aber das Wasser läuft. Das reicht für den Anfang.']);
  else if (kind === 2) lines.push([P, 'Sol Seco ist gerettet. Mit Durst und Geduld.']);
  else lines.push([P, 'Hört ihr das? Sol Seco feiert. Mit Wasser in jeder Hand.']);
  lines.push(['greta', 'Die Wacht an der Bucht ist jetzt eine Wacht an vielen Küsten.'], ['greta', 'Nur der Kaffee ist überall derselbe.'], [J, 'Dann fahren wir weiter. Immer den Taschenlampen nach.']);
  return lines;
}
export default { main, side, endingLines };
