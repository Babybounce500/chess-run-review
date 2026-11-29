# Kantenflug – Stand

Plan: `../PLAN-KANTENFLUG.md`. **Etappe 1 (Skate, ein Park) gebaut am 29.11.2026, wartet auf die Probefahrt des Nutzers.**
Am 29.11.2026 auf Wunsch des Nutzers zum Testen veröffentlicht. Etappen 2 bis 4 nicht begonnen.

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
- Nur ein Park, keine Gegner, keine Karriere; Figur und Kulissen sind einfach, Publikum bewegt sich nicht
- Echte Handys, echtes Gamepad und die Töne sind ungetestet; kein Pausieren per Handy-Geste
- Beim Drehen um 180 Grad gibt es keine eigene Rückwärts-Fahrhaltung (die Figur dreht sich zur Fahrtrichtung)
