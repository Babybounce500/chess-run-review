# Funkel und der Klangwald: Stand
n**29.11.2026: Level 2 und 3 auf Wunsch des Nutzers veröffentlicht.** Die Automatik geht seither höchstens bis Mittel.

**29.11.2026: Drei Level gebaut, NICHT veröffentlicht.** Veröffentlicht ist weiterhin die Bewegungsprobe (ein Raum).

Auftrag: erst fünf Level mit Bosskampf, dann vom Nutzer auf Level 2 und 3 begrenzt (dazu Levelauswahl,
Spielstand, Lichtung als Level 1). Level 4, 5 und Boss sind nicht angelegt.

## Erledigt
- Level als Daten (`src/sim/levels/`), Logik ohne Browser, deterministisch
- Level 1 Lichtung: Raum, Rätsel und Wege unverändert; sieben Übungsstationen mit Schild und Haken
- Level 2 Pilzgrotte: Federpilze, Rindenschacht, drei Gegnerarten (Murkel, Stachling, Hüpfling), Laternenlicht (3 Treffer)
- Level 3 Windwipfel: Aufwinde, Gleiten, Ringe, schaukelnde Äste, Moosbank als Auffangnetz
- Levelauswahl mit Samen, Verstecken, Bestzeit; Freischalten der Reihe nach; angefangenes Level weiterspielen
- Speicher `funkel_progress` und `funkel_runs` (beim Laden geprüft); alte `funkel_best` wird übernommen
- Nach einem Schlag ins Leere kurze Armpause, ein knapp zu früher Druck wird gemerkt

## Lösungsweg je Level

**1 Lichtung** (26 Samen, 3 Verstecke): Klangglocke treffen. Kiste ganz nach links ziehen, hinauf, mit Luftsprung
auf den Ast (Versteck 1). Zweig, Floß, Federpflanze zur Krone, Rindenschacht mit Wandsprüngen, oben ins Nest
(Versteck 2). Über die linke Rinde zur Aussicht, zwei Ringe zur Klippe, hinunter, Aufzug zum Turm, Gleitflug
zur Insel (Versteck 3). Zurück mit der Schwebeplattform.

**2 Pilzgrotte** (24 Samen, 3 Verstecke): Übungspilz mit gehaltenem Sprung auf den großen Hut. Über den
Grabenpilz. Zwei Murkel. Rindenschacht hinauf; Versteck "Nische": oben über die linke Rinde nach links. Galerie
mit Stachling und Sims darüber. Von Pilz zu Pilz über den Abgrund; Versteck "Sporenbalkon": von einem Pilz hoch
federn, am höchsten Punkt Luftsprung. Terrasse (Hüpfling), hinunter, Murkel und Stachling, letzter Pilz aufs
Dach, von dort mit Luftsprung auf den Giebel (Versteck 3). Zurück nach oben über den Steigpilz.

**3 Windwipfel** (22 Samen, 3 Verstecke): Im ersten Aufwind steigen (Versteck ganz oben), zum Hochsitz, hinab zur
Astgabel. Drei Schaukeläste zum Stamm. Versteck "Nestchen" rechts unter dem Stamm, zurück über den kleinen
Aufwind. Übungsring, zwei Ringe zur Buche. Große Windsäule zum Wipfel. Westwind hinauf und nach links auf den
Ausguck (Versteck 3). Langer Gleitflug über Schaukelast und Ostwind zum Gipfel. Zurück über Ostwind und Westwind.

## Tests
- `sim-test.mjs` (Bewegungen, Lichtung, ohne Browser): 63 von 63
- `levels-test.mjs` (alle Level, ohne Browser): 101 von 101. Je Level Durchlauf nur über Eingaben, Rückweg vom
  Ende zum Anfang, von jeder Fläche ein Weg weiter, jeder Samen vom Reiseziel aus, 700 Zufallsläufe je neuem
  Level (Lichtung: 1000 in sim-test), jede Übungsstation mit genau der beschriebenen Handlung, Zeitfenster, Gegner,
  Spielstand
- `browser-test.mjs` (Chrome ohne Fenster): 182 von 182 (fünf Bildschirmgrößen, Finger, Gamepad-Attrappe,
  Levelauswahl, Durchläufe, Helligkeit, offline, Grafikverlust)
- `perf-test.mjs`: siehe unten
- Mittlere Helligkeit (0 bis 255) Niedrig / Mittel / Hoch: Lichtung 60 / 61 / 63, Pilzgrotte 62 / 66 / 68,
  Windwipfel 174 / 175 / 175

## Leistung (Intel HD 5500, 1280x720, Begrenzung 60 Bilder/s)
Der Rechner wurde während der Messungen auch anderweitig genutzt (CPU zeitweise 100 %). Gezeigt ist je Stufe
Bilder/s im Mittel / in den schlechtesten 5 Sekunden.

| Stufe | Lichtung | Pilzgrotte | Windwipfel | Anmerkung |
|---|---|---|---|---|
| Mittel | 56,2 / 50,8 | 58,6 / 57,2 | 55,5 / 48,4 | letzter Lauf, 11 von 11 bestanden |
| Niedrig | 60,0 / 59,8 | 59,1 / 56,4 | 58,7 / 53,6 | 844x475 |
| Hoch | 35,3 / 27,6 | 41,2 / 38,4 | 41,0 / 39,3 | unter Last; hier keine 45er-Prüfung |

Erster Gesamtlauf unter starker Fremdlast: Mittel nur 39 / 27 / 18 Bilder/s (6 Prüfungen nicht bestanden).
Ein zweiter Lauf: Mittel 55 / 59 / 56, schlechteste 5 s der Lichtung 43,4 (eine Prüfung nicht bestanden).
Auf diesem Rechner reicht Mittel also nur, wenn nicht viel anderes läuft. "Auto" schaltet dann herunter.
Die Stufe Hoch war vor einigen Stunden in der Bewegungsprobe bei geringer Last 59 Bilder/s schnell; ein
Vergleich bei gleicher Last fehlt. Nach der letzten Messung wurde nur noch die Farbe und Höhe der fernen
Leuchtpilze in der Grotte geändert.

Erststart 7,83 MB (gepackt 1,66 MB), eigener Code 152 KB.

## Ehrliche Schwächen
- Die Level sind kurz: Der Autopilot braucht 26 s (Pilzgrotte) und 25 s (Windwipfel). Wie lange ein Mensch braucht,
  ist nicht gemessen (geschätzt wenige Minuten)
- Kein Mensch hat die neuen Level gespielt. "Für Menschen machbar" ist nur mit einfachen Skript-Spielern gemessen
  (Äste, Floß, Aufzug, ein Ring, Sporenbalkon, Hüpfling, Stachling), nicht für jede Stelle
- Windwipfel ist sehr nachsichtig und hat keine Gegner; die Schaukeläste sind fast zu jedem Zeitpunkt erreichbar
- Armtaste hämmern besiegt den Stachling noch in etwa drei von vier Versuchen ohne Treffer (aufmerksam: alle);
  Murkel darf man mit Hämmern besiegen
- Wegweiser zeigt Luftlinie, nicht den Weg
- Beim hohen Federn über dem Abgrund der Pilzgrotte liegt die Landestelle zeitweise am unteren Bildrand
- Hintergrundformen (Pilzhüte, ferne Kronen) sind gedämpft, könnten aber vereinzelt wie Flächen wirken;
  begehbar ist, was eine helle Vorderkante hat (Level 2 und 3)
- Kein eigenes Ende mit Szene: nach dem Windwipfel erscheint nur eine Schlusstafel
- Nicht geprüft: echtes Handy, echtes Gamepad, andere Browser als Chrome, Klang mit den Ohren, die von außen
  eingehängte Hintergrundmusik und ihr Knopf am rechten Rand
- Die Verstecke der Lichtung wie bisher: Versteck 1 geht auch ohne Kistenziehen
