// Rheinfunk – Inhalte: Figuren, Story-Missionen (JSON-artig), Fahrgäste für Funkfahrten, Sprüche der Figuren in der Stadt.
// Alle Figuren und Firmen sind erfunden. Echte Orte sind öffentliche Straßen, Plätze und Sehenswürdigkeiten.
export const CHARS = {
  daniel: { name: 'Daniel', icon: '😎', col: '#e0703a', look: { skin: '#d9a77f', hair: '#2a1c12', cut: 0, outfit: 'jacket', jacket: '#1c1c22', inner: '#f4ede4', pants: '#2a3550', shoes: '#f4ede4', beard: '#2a1c12', extras: ['swoop', 'earring'], size: 1.02 } },
  trude: { name: 'Zentrale (Trude)', icon: '👵', col: '#c9a227', look: { skin: '#e6c3a5', hair: '#d8d8d8', cut: 6, outfit: 'coat', jacket: '#6b4a8a', inner: '#f4ede4', pants: '#3a3340', shoes: '#211c2b', extras: ['glasses'], size: 0.94 } },
  kalle: { name: 'Kalle', icon: '🍺', col: '#8a5a32', look: { skin: '#e5b090', hair: '#2a2a2a', cut: 3, outfit: 'tee', jacket: '#1f2a44', pants: '#1a1a1a', shoes: '#211c2b', beard: '#4a3a2a', extras: ['apron'], accent: '#f4ede4', size: 1.04, width: 1.12 } },
  wanda: { name: 'Wanda', icon: '🚋', col: '#d6455c', look: { skin: '#f0c4a4', hair: '#5a3a20', cut: 4, outfit: 'jacket', jacket: '#d6455c', inner: '#f4ede4', pants: '#2b2b33', shoes: '#211c2b', size: 0.96 } },
  jojo: { name: 'Jojo', icon: '🤸', col: '#2e9c5a', look: { skin: '#8a5a40', hair: '#1a1a1a', cut: 5, outfit: 'hoodie', jacket: '#2e9c5a', pants: '#334466', shoes: '#f4ede4', extras: ['headband'], accent: '#ffd34d', size: 0.98 } },
  kirchhoff: { name: 'Prof. Kirchhoff', icon: '🎓', col: '#5a6a8a', look: { skin: '#e6c3a5', hair: '#eeeeee', cut: 0, outfit: 'coat', jacket: '#6a5a48', inner: '#f4ede4', pants: '#3a3a3a', shoes: '#4a3a2a', beard: '#dddddd', extras: ['glasses'], size: 1 } },
  ilse: { name: 'Ilse (Politesse)', icon: '👮‍♀️', col: '#3a6ab0', look: { skin: '#e5b090', hair: '#6a4a2a', cut: 4, outfit: 'jacket', jacket: '#2a4a8a', inner: '#e9e4ee', pants: '#22283a', shoes: '#211c2b', extras: ['stripes'], accent: '#f4ede4', size: 0.97 } },
  mila: { name: 'MILA', icon: '🤖', col: '#9aa4b0' },
  fahrgast: { name: 'Fahrgast', icon: '🧳', col: '#7a8a9a' }
};

// Figuren in der Stadt: Ort (Anker) und beiläufige Sätze, wenn man sie zu Fuß anspricht
export const NPCS = [
  { id: 'trude', at: { corner: ['Bilker Allee', 'Friedrichstraße'] }, lines: ['Zentrale is immer besetzt. Ich schlaf nur mit einem Ohr.', 'Kladde voll machen, Jung. Jede Straße zählt.', 'Navi? Ich war schon auf der Kö, da war dat Navi noch \'n Kompass.', 'Da links rein steht \'n Poller seit 1983. Den kenn ich persönlich.'] },
  { id: 'kalle', at: { sight: 'Ratinger Straße – Brauhausmeile' }, lines: ['Kölsch? Schmeckt wie Alt, dat sich nicht entscheiden konnte.', 'Für dich \'n Wasser aufs Haus. Du musst ja noch fahren!', 'Die Ratinger is die schönste Straße der Welt. Nach Feierabend.'] },
  { id: 'jojo', at: { sight: 'Radschläger-Brunnen' }, lines: ['Info kostet. Fünf Euro oder \'ne Fahrt im Taxi mit Blaulicht.', 'Taxis haben kein Blaulicht? Dann zehn.', 'Radschlagen kann jeder. Gut radschlagen nur wir.'] },
  { id: 'wanda', at: { street: 'Heinrich-Heine-Allee' }, lines: ['Ich bin pünktlich. Die Stadt ist zu spät.', 'Du stehst auf meinem Gleis. Bimmel. Immer noch. Bimmel.', 'Hebel nach vorn ist schnell. Hebel nach hinten ist Leben.'] },
  { id: 'kirchhoff', at: { sight: 'Kunstakademie Düsseldorf' }, lines: ['Wussten Sie, dass der Helm von St. Lambertus sich verdreht hat? Fußnote: das Holz.', 'Jede Tafel in dieser Stadt ist ein Kapitel. Lesen Sie, junger Mann!', 'Der Rheinturm ist eine Uhr. Die größte, die niemand lesen kann.'] }
];

export const MISSIONS = {
  'm1-zentrale': {
    id: 'm1-zentrale', title: 'Zentrale Bilk', giver: 'trude', rules: { navi: 'on' },
    steps: [
      { type: 'say', mode: 'karte', lines: [
        { who: 'trude', t: 'Zentrale an … wer is da dran? Daniel? Jung, endlich!' },
        { who: 'daniel', t: 'Tante Trude. Ich bin nur ein paar Tage hier. Wegen deiner Hüfte. Dann bin ich wieder weg.' },
        { who: 'trude', t: 'Jaja, die Hüfte. Komm zur Zentrale. Bilker Allee Ecke Friedrichstraße.' },
        { who: 'trude', t: 'Heute darfste noch Navi. Ab morgen nicht mehr.' }
      ] },
      { type: 'goto', target: { corner: ['Bilker Allee', 'Friedrichstraße'] }, r: 30, stop: true, obj: 'Fahr zur Zentrale: Bilker Allee Ecke Friedrichstraße',
        say: [{ who: 'daniel', t: 'Düsseldorf. Ich durchfahr dich nur. Aber mit Stil.', at: 4 }, { who: 'trude', t: 'Und nicht über die Kö, da stehste nur rum und guckst Handtaschen.', at: 25 }, { who: 'trude', t: 'Bisse bald da? Der Kaffee wird kalt. Der is aber auch schon kalt.', at: 70 }] },
      { type: 'mode', want: 'foot', obj: 'Steig aus (E)' },
      { type: 'talk', who: 'trude', obj: 'Sprich mit Trude (E)' },
      { type: 'say', mode: 'karte', lines: [
        { who: 'trude', t: 'Lass dich ankucken. Lederjacke, Vossen-Kinn, Flausen im Kopp. Passt.' },
        { who: 'trude', t: 'Rheinfunk Vossen. Seit 1971. Sieben Wagen, ein Funkgerät und meine Kladde.' },
        { who: 'daniel', t: 'Kladde?' },
        { who: 'trude', t: 'Jede Straße, die du fährst, schreibste rein. Wer die Stadt kennt, braucht kein Navi. Taste J.' },
        { who: 'trude', t: 'Wenn der Funk knackt, nimmste die Fuhre mit F. Ohne Navi gibt\'s anderthalbfach.' },
        { who: 'trude', t: 'Und wenn du silberne Autos siehst mit so \'ner Stimme drin: GLANZ. Die wollen meine Kladde.' },
        { who: 'daniel', t: 'Wer will denn \'ne Kladde?' },
        { who: 'trude', t: 'Leute, die nix wissen und alles berechnen. Morgen frag ich dich ab. Ohne Navi.' }
      ] }
    ],
    reward: { euro: 40, unlock: ['m2-ortskunde', 'funk'] }
  },
  'm2-ortskunde': {
    id: 'm2-ortskunde', title: 'Ortskunde, Jung!', giver: 'trude', start: { corner: ['Bilker Allee', 'Friedrichstraße'] }, rules: { navi: 'off' }, vars: { fehler: 0 },
    steps: [
      { id: 'intro', type: 'say', mode: 'karte', lines: [
        { who: 'trude', t: 'So, Jung. Keiner fährt für Rheinfunk, der nicht weiß, wo er ist.' },
        { who: 'trude', t: 'Navi bleibt aus. Ich sag dir \'ne Straße, du fährst hin. Fünf Stück.' },
        { who: 'daniel', t: 'Ich verfahr mich nicht. Ich nehm nur Umwege mit Absicht.' },
        { who: 'trude', t: 'Dat sagen se alle. Und dann stehn se in Benrath und wissen nicht wieso.' }
      ] },
      { id: 'z1', type: 'goto', target: { street: 'Königsallee', near: { sight: 'Tritonenbrunnen' } }, r: 45, limit: 240, obj: 'Ohne Navi: Königsallee, am Wassergraben',
        say: [{ who: 'trude', t: 'Erste: die Kö. Am Wassergraben. Wenn du die nicht findest, fahr zurück nach Köln.' }] },
      { id: 'q1', type: 'quiz', q: 'Trude: „Über welche Straße biste eben reingekommen?“', answer: '@lastStreet', options: '@nearbyStreets:4', onWrong: { fehler: 1 },
        right: [{ who: 'trude', t: 'Jung, jung. Nicht schlecht für so \'nen Hallodri.' }], wrong: [{ who: 'trude', t: 'Nä. Dat war {lastStreet}. Schreib\'s dir hinter die Ohren.' }] },
      { id: 'z2', type: 'goto', target: { street: 'Ratinger Straße' }, r: 25, limit: 240, obj: 'Ohne Navi: Ratinger Straße',
        say: [{ who: 'trude', t: 'Zweite: Ratinger Straße. Da wo die Leute Alt trinken und du gleich neidisch wirst.' }] },
      { id: 'kalle', type: 'say', mode: 'funk', lines: [
        { who: 'kalle', t: 'Trude! Is dat der Neue? Der fährt ja wie \'n Kölner!' },
        { who: 'daniel', t: 'Ich fahr wie einer, der gewinnt.' },
        { who: 'kalle', t: 'Ach so. Na dann. Für \'n Kölner Stil isset ja okay.' }
      ] },
      { id: 'z3', type: 'goto', target: { street: 'Kiefernstraße' }, r: 30, limit: 300, obj: 'Ohne Navi: Kiefernstraße', track: 'major',
        say: [{ who: 'trude', t: 'Dritte: Kiefernstraße. Die bunten Häuser. Ostwärts, Jung, ostwärts.' }] },
      { id: 'q2', type: 'quiz', q: 'Trude: „Welche große Straße haste unterwegs gekreuzt?“', answer: '@crossedMajor', options: '@majorOptions:4', onWrong: { fehler: 1 },
        right: [{ who: 'trude', t: 'Richtig. Die Kladde wird dich mögen.' }], wrong: [{ who: 'trude', t: 'Falsch, dat war {answer}. Augen auf die Schilder.' }] },
      { id: 'check', type: 'branch', if: { gte: ['$fehler', 3] }, next: 'durchgefallen' },
      { id: 'z4', type: 'goto', target: { sight: 'Carlsplatz' }, r: 45, limit: 300, obj: 'Ohne Navi: Carlsplatz',
        say: [{ who: 'trude', t: 'Vierte: Carlsplatz. Der Markt. Die besten Blumen und der schlechteste Parkplatz.' }] },
      { id: 'ilse', type: 'say', mode: 'funk', if: { lt: ['@speed', 1.5] }, lines: [
        { who: 'ilse', t: 'Zweite Reihe, Warnblinker, kein Notfall. Das macht fünfundzwanzig. Schönen Tag.' },
        { who: 'daniel', t: 'Ich mach \'ne Prüfung!' },
        { who: 'ilse', t: 'Ich auch. Sie sind durchgefallen. Charmant lächeln zählt nicht.' }
      ] },
      { id: 'z5', type: 'goto', target: { street: 'Hofgartenstraße' }, r: 30, limit: 300, obj: 'Ohne Navi: Hofgartenstraße',
        say: [{ who: 'trude', t: 'Letzte: Hofgartenstraße. Und dann heim. Ohne Navi. Ich hör dat, wenn du\'s anmachst.' }] },
      { id: 'heim', type: 'goto', target: { corner: ['Bilker Allee', 'Friedrichstraße'] }, r: 30, stop: true, limit: 420, obj: 'Ohne Navi zurück zur Zentrale' },
      { id: 'ende', type: 'say', mode: 'karte', lines: [
        { who: 'trude', t: '{fehler} Fehler. Dat is … nicht schlecht. Ich war in deinem Alter schlechter. Aber nicht so frech.' },
        { who: 'trude', t: 'Hier. Dein P-Schein. Und wehe, ich seh dich mit Navi auf der Kö.' },
        { who: 'daniel', t: 'Merci, Tante Trude. Hab ich doch gesagt.' },
        { who: 'trude', t: 'Zentrale. Im Funk heiß ich Zentrale.' }
      ], next: '@success' },
      { id: 'durchgefallen', type: 'say', mode: 'karte', lines: [{ who: 'trude', t: '{fehler} Fehler. Dat war nix, Jung. Kaffee, dann nochmal.' }], next: '@fail' }
    ],
    reward: { euro: 120, unlock: ['p-schein'] }
  }
};

// Fahrgäste für Funkfahrten (Uhrzeit gewichtet); {ziel} wird ersetzt
export const PERSONAS = [
  { name: 'Kunststudentin', hours: [8, 22], hi: 'Zur {ziel}, bitte. Ich hab \'ne Mappe dabei, also keine Kurven.', bye: 'Danke! Wenn ich berühmt bin, kriegste ein Bild.' },
  { name: 'Landtagsmitarbeiter', hours: [7, 19], hi: '{ziel}. Schnell. Ich telefonier nebenbei, nicht hinhören.', bye: 'Ja, nein, ja. Danke. Stimmt so.' },
  { name: 'Rentnerpaar', hours: [9, 18], hi: 'Junger Mann, zur {ziel}. Wir haben Zeit, Sie nicht so rasen.', bye: 'Dat war schön. Wie früher mit dem Heinz.' },
  { name: 'Kölner im Exil', hours: [10, 24], hi: '{ziel}. Und sach nix Gutes über Düsseldorf, ich halt dat nicht aus.', bye: 'Endlich einer mit Benehmen. Alaaf!' },
  { name: 'Medienhafen-Kreativer', hours: [9, 21], hi: 'Kannst du mich zur {ziel} bringen? Ich brauch Content von da.', bye: 'Krass authentisch, dieses Taxi. Darf ich dich filmen? Nein? Verstehe, zu cool für Content.' },
  { name: 'Brauhausgruppe', hours: [19, 27], hi: 'Fahr uns zur {ziel}! Und mach dat Radio lauter! Ach, ham wer gar keins.', bye: 'Du bis die Beste! Wo sind wir? Egal! Danke!' },
  { name: 'Pflegekraft nach der Nachtschicht', hours: [5, 9], hi: '{ziel}, bitte. Ganz sanft, ich bin seit zwölf Stunden auf den Beinen.', bye: 'Danke. Dat war die ruhigste Fahrt seit Wochen.' },
  { name: 'Tourist aus Hamburg', hours: [9, 22], hi: 'Moin! Zur {ziel}, wenn\'s geht. Ist das hier schon Köln?', bye: 'Na denn. Hier ist es ja fast so schön wie bei uns.' }
];
export const FUNK_CALLS = ['Fuhre {start} nach {ziel}, wer is frei?', 'Zentrale an alle: {start}, Fahrgast will zur {ziel}. Wer kann?', 'Wer is in der Nähe {start}? Geht zur {ziel}.'];
