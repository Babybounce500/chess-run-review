// Beiläufige Sätze je Kapitel (1 bis 5) und Reaktionen beim Leihen eines Wagens.
export const IDLE = {
  greta: ['Kaffee ist alle. Das ist der eigentliche Notfall.', 'Die Unfälle häufen sich. Halt die Augen offen.', 'Rasko und seine Jungs. Früher hätten wir die versenkt.', 'Hendrik war meine rechte Hand. War.', 'Wenn das Wasser kommt, zählt jede Hand.'],
  malik: ['Wenn was klappert, bring es her. Fahrzeug wechseln kannst du im Pausenmenü.', 'Der Transporter steht bereit. Schluckt Beulen wie nichts.', 'Die Brandung GT ist fertig. Bitte nicht in den Hafen damit.', 'Bei Regen: früher bremsen. Sagt dein Mechaniker.', 'Ich hab Sandsäcke gebunkert. Frag nicht, woher.'],
  nia: ['Der Bucht-Kurier erscheint, wenn der Drucker will.', 'Folge dem Geld, sagt man. Ich folge den Lieferwagen.', 'Nachts reden die Leute mehr. Gut für mich.', 'Regen wäscht keine Kontoauszüge ab.', 'Kamera lädt. Mut auch.'],
  yusuf: ['Ehrenamtliche. Schön. Bitte nichts kaputt machen.', 'Meldet alles der Wache. Wirklich alles.', 'Ich sehe nicht alles. Du offenbar schon.', 'Ich habe nachgefragt. Man hat mich gewarnt. Interessant.', 'Heute Nacht trage ich Gummistiefel zur Uniform.'],
  fiete: ['Damals, beim großen Hering, war ich der Einzige mit Netz.', 'Das Wasser hat schlechte Laune. Ich kenne es.', 'Junge Leute mit schnellen Autos. Die Fische staunen.', 'Bei so einem Regen erzähle ich nur lange Geschichten.', 'Mein Rheuma sagt: Sturm. Es hat nie gelogen.'],
  lotte: ['Alle Startgelder gehen an die Wacht!', 'Der Containerkurs ist abgesperrt. Trau dich.', 'Nachtrennen! Ich habe Leuchtwesten für alle.', 'Regenrunde: nasser Asphalt, trockener Humor.', 'Der Küstenpokal. Darauf trainierst du doch.'],
  hendrik: ['Formulare. Immer Formulare.', 'Greta sieht Gespenster. Alte Taue reißen eben.', 'Ich … habe zu tun. Entschuldige.', 'Bitte frag mich jetzt nichts.', 'Ich mache wieder gut, was ich kann.'],
  rosi: ['Eine Kugel Zitrone für die Wacht, aufs Haus.', 'Mein Kühlwagen streikt. Wie immer.', 'Abends läuft Erdbeere am besten.', 'Bei Regen verkaufe ich Tee.', 'Heute nur Suppe.'],
  hilde: ['Kindchen, zieh dir was Warmes an.', 'Früher kannte hier jeder jeden.', 'Nachts höre ich die Motoren.', 'Mein Knie meldet Wetter.', 'Ich habe Kerzen für das ganze Haus.'],
  jens: ['Pelle will jetzt auch zur Wacht.', 'Krümel schläft endlich.', 'Wir lassen den Hund nachts drin.', 'Bei dem Wetter bleiben wir zusammen.', 'Die Fenster sind verklebt. Wir sind bereit.'],
  pelle: ['Hast du ein Blaulicht?', 'Krümel kann fast Sitz.', 'Ich zähle die gelben Autos.', 'Pfützen!', 'Ich halte Krümel ganz fest.'],
  rasko: ['Was guckst du?', 'Schickes Blinklicht.', 'Komm wieder, wenn du schneller bist.', 'Mein Boss zahlt pünktlich. Meistens.', 'Heute fahre ich für niemanden.']
};
Object.assign(IDLE, {
  dora: ['Wer nicht fährt, sieht nichts.', 'Mein Funk spricht wieder mit mir. Fast.', 'Die Brücken sind frei. Heute.'],
  voigt: ['Die Druckerei summt. Das ist das schönste Geräusch.', 'Ein Foto ist keine Geschichte. Noch nicht.', 'Die letzte Seite wartet.'],
  brix: ['Container tragen sich nicht von allein.', 'Die Jungs essen warm, wenn du fährst.', 'Wir halten die Docks. Wie immer.'],
  tim: ['Ich bin schneller als jedes Taxi!', 'Der Park hat Geheimnisse.', 'Ich habe den Funk gehört. Alle haben ihn gehört.'],
  pilar: ['Der Brunnen erinnert sich an jeden.', 'Wasser ist keine Ware.', 'Heute trinkt jeder, der Durst hat.'],
  chuy: ['Der Wagen läuft, wenn du ihn gut behandelst.', 'Sand ist überall. Auch im Kaffee.', 'Gas und Gottvertrauen.'],
  vale: ['Ich messe, bis es stimmt.', 'Die Wüste vergisst nichts.', 'Alles ruhig am Damm. Zu ruhig.'],
  'nia@kronhafen': ['In dieser Stadt grüßt niemand. Dafür schreibt jeder.', 'Backstein hört zu. Man muss nur leise sein.', 'Die Presse läuft. Das fühlt sich gut an.'],
  'nia@solseco': ['Die Hitze schreibt mit. Mein Notizblock klebt.', 'Jeder Brunnen hat eine Geschichte. Meistens traurig.', 'Ich sende. Und die ganze Wüste hört zu.'],
  dario: ['Hast du mein Fahrrad gesehen?', 'Ich sammle Bonbonpapier. Silbernes ist das beste.', 'Ich sage allen Bescheid!']
});
export const FREE_OWNER = [
  [['fahrerin', 'Für die Hafenwacht? Nimm ihn. Bring ihn heil zurück!'], ['juno', 'Mit Dank und voll im Lack.']],
  [['fahrerin', 'Ein Notfall? Schlüssel steckt. Los!']],
  [['fahrerin', 'Na gut. Aber das Radio bleibt auf meinem Sender.'], ['juno', 'Ich fasse nichts an.']]
];
