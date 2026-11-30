# Kantenflug – Stand

Plan: `../PLAN-KANTENFLUG.md`. **Etappe 1 (Skate, ein Park) gebaut am 29.11.2026, wartet auf die Probefahrt des Nutzers.**
Am 29.11.2026 auf Wunsch des Nutzers zum Testen veröffentlicht. Etappen 2 bis 4 nicht begonnen.

## Drei Parks (29.11. abends)
- **Dachviertel** (Skate, Einstieg), **Hafendocks** (Skate, Fortgeschritten: Hafenbecken-Sprung, Spine, Treppengeländer),
  **Gipfelrinne** (Snowboard, Profi: Gletscherspalte, zwei Grate, Boxen; Tricks Backflip/Frontflip/Cork, Boardslide, Butter)
- Neu in der Engine: Spine mit Hinüber oder Zurück, schräge Stangen, Sportart als Daten, Ziele und Bestwert je Park
- Alle Parks sofort wählbar. Tests: Logik 84/84, Browser 62/62, 60 Bilder/s in allen Parks
- Schwächen: Punkteziele der neuen Parks sind ungespielt und geschätzt (18.000/45.000, 25.000/65.000); die neuen Orte haben
  einfache gemalte Hintergründe; Backflip muss spätestens 0,22 s nach dem Absprung kommen (bei kleinen Sprüngen knapp)

## Karriere (30.11.)
- 9 Auftritte in Reihenfolge (je Park Punktelauf, Auftragsfahrt, Finale gegen erfundene Rivalen mit vier Richternoten), 27 Sterne
- Werkstatt: vier Werte in drei Stufen (wirken nur in der Karriere), Kleidung und Brett in Farben
- Geisterfahrer: bester Wertungslauf je Park wird aus den Eingaben nachgefahren; Zeitlupe bei großen Tricks; Publikum jubelt
- Tests: sim-test 84/84, career-test 32/32, Browser 78/78
- Ungeprüft: Stern-Schwellen und Richternoten sind geschätzt (ein einfacher Testfahrer erreicht im Dachviertel rund 6.000 Punkte);
  Die Zeitlupe verlangsamt auch die Laufuhr sichtbar (die gefahrene Zeit bleibt gleich)

## Duell mit Freunden (30.11.)
- Nach einem Wertungslauf „Freund herausfordern“: Link mit dem ganzen Lauf (Park, Startwert, Eingaben, freiwilliger Spielname).
  Kein Server, keine Anmeldung. Wer öffnet, fährt mit demselben Startwert gegen den Geist; Antwort-Link für die Revanche.
- Der Empfänger rechnet den Lauf nach; geschönte, kaputte, übergroße oder versionsfremde Codes werden abgelehnt.
  Selbst zusammengebaute Eingabefolgen lassen sich so nicht erkennen.
- Bei Änderungen am Fahrverhalten PHYSICS in src/sim/duel.js erhöhen (alte Links werden dann sauber abgelehnt)
- Tests: sim-test 84/84, career-test 42/42, Browser 88/88. Kein gleichzeitiges Fahren (das wäre ein eigener Ausbauschritt)

## Starten
`node server.js`, dann http://localhost:5000

## Drin
- Park „Dachviertel“: zwei hohe Rampen, Funbox, Kicker mit Dachsprung, Landehügel, drei Stangen
- Ollie, 3 Flips, 3 Grabs, Drehungen bis 720, 3 Grinds, Manual, Kombo mit Faktor, Abschlag bei Wiederholungen
- Wertungslauf 90 s mit 7 Zielen, Training mit 9 Übungen, Bestwert und Ziele gespeichert
- Tastatur, Gamepad, Finger; Töne nur bei Ereignissen; offline nutzbar; Platz für eigene Bilder (`assets/kantenflug/`)

## Nachtrag 29.11.
Anleitung mit Grind-Erklärung, Trickliste und Kombos im Start- und Pausenmenü, Hinweis vor Stangen, Menü per Pfeiltasten, Grinden verzeihender.

## Prüfstand
- `node tests/sim-test.mjs` 46/46 (darunter alle Kombo-Rezepte der Anleitung)
- `NODE_PATH=…/monolith-gridiron/node_modules node tests/browser-test.mjs` 52 von 53; Bildrate 40 bis 60 je nach Rechnerlast (Intel HD 5500, 1280x720)
- Gemessene Zeitfenster: Flip bis 0,53 s nach dem Absprung; 360er-Loslassfenster 0,25 s; Balance mit 0,2 s Reaktion haltbar

## Ehrliche Schwächen
- Noch kein Mensch hat es gefahren: Tempo, Balance, Punkteziele (10.000 / 30.000) und Kombo-Gefühl sind nur geschätzt
- Keine Gegner, keine Karriere; Figur und Kulissen sind einfach, Publikum bewegt sich nicht
- Echte Handys, echtes Gamepad und die Töne sind ungetestet; kein Pausieren per Handy-Geste
- Beim Drehen um 180 Grad gibt es keine eigene Rückwärts-Fahrhaltung (die Figur dreht sich zur Fahrtrichtung)
