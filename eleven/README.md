# Eleven Nights

Fußball elf gegen elf im Browser. **Stand: Phase 1 „Platz und Ball“.** Alle Namen sind erfunden.

## Was drin ist
- 11 gegen 11 in 4-4-2 mit Rollen, die mit dem Ball wandern; höchstens ein Spieler presst, höchstens einer sichert, zwei bis drei bieten sich an.
- Ballphysik mit Rollen, Aufspringen, Pfosten und Latte.
- Kurzpass, Steilpass, Schuss mit Ladebalken, Sprint mit Ausdauer, automatischer und manueller Spielerwechsel.
- Passhilfe voll / halb / aus (Menü und Pause, Standard voll): verzeihender Zielkegel, freie Räume und Abfanggefahr zählen, Pass in den Lauf, bessere Annahme, grüner Ring auf dem gewählten Empfänger.
- Pressen wie mit gehaltener Taste (Spieler läuft selbst an, bleibt zwischen Ball und Tor, stochert), zweiter Mann, Stochern per Antippen, Grätsche mit Risiko, Kopfbälle, Torwart (Stellungsspiel, Paraden, Fangen, Herauslaufen, Abwurf).
- Anstoß, Einwurf, Ecke, Abstoß (vereinfacht). Zwei Halbzeiten zu je drei Minuten mit Seitenwechsel.
- Computergegner in drei Stufen. Sie unterscheiden sich in Reaktionszeit und Entscheidungsgüte, nicht im Tempo.
- Fernsehkamera (quer von der Seite, hochkant längs), Radar, Spielstand, Uhr, Halbzeit- und Endstatistik.

- Torwiederholung nach jedem Tor in Zeitlupe aus zwei Winkeln (Seite, hinter dem Tor), überspringbar mit Knopf, Enter, Tippen oder Gamepad A, mit Einblendung von Schütze und Minute; in der Halbzeit und nach dem Abpfiff „Tore ansehen“.

Noch nicht drin: Online-Duell (Knöpfe ausgeblendet), Abseits, Fouls, Karten, Freistoß, Foulelfmeter, Nachspielzeit, Flanke, Finte, Effet, Auswechslungen, Publikumskommentar, Karriere.

- **Weltturnier:** 32 Länder (Flaggen im Code gezeichnet, Trikots mit Ausweichfarben, erfundene Spielernamen, Stärkewerte für Angriff, Mittelfeld, Abwehr, Tor), acht Gruppen mit Tabellen (Punkte, Tordifferenz, Tore, direkter Vergleich, Los), K.-o. bis zum Finale mit Verlängerung und gespieltem Elfmeterschießen, Siegerehrung. Spiellänge 2 × 2, 3 oder 5 Minuten; andere Spiele werden berechnet; Stand wird im Browser gespeichert (`elevennights_cup`).
- **Kader-Editor:** Namen und Rückennummern je Land ändern, als Text (`KÜRZEL;Nummer;Name`) ausgeben und einlesen; gespeichert nur im Browser (`elevennights_squads`).
- **Übertragung:** gestaltetes Hauptmenü, abschaltbarer Einlauf mit Aufstellungen, Torjubel mit Banner und Bauchbinde, Anzeige mit Flaggen, Halbzeit- und Endstatistik (bleiben bis „Weiter“), Spieler des Spiels, Rückennummern, Flutlichtschein, Fanblöcke in Trikotfarben, Netzwellen, Ballspur, Rasenfetzen.

Elfmeterschießen: Stick wählt die Ecke, SCHUSS halten bestimmt die Höhe (K / Gamepad B, auch J / A); als Torwart beim Schuss den Stick nach links oder rechts halten.

## Steuerung
| Aktion | Handy | Tastatur | Gamepad |
|---|---|---|---|
| Laufen / Zielen | Stick links | WASD oder Pfeile | linker Stick |
| Pass (halten = weiter) / ohne Ball: DRUCK halten = anlaufen, antippen = stochern | PASS / DRUCK | J | A |
| Zweiter Mann presst mit (halten, nur ohne Ball) | 2. MANN | L | X |
| Steilpass | PASS nach oben wischen | I | Y |
| Schuss (halten = stärker) / ohne Ball: Grätsche | SCHUSS / GRÄTSCHE | K | B |
| Sprint | SPRINT | Shift | RT |
| Spielerwechsel | WECHSEL | Leertaste | LB |
| Pause | ⏸ | Esc | |

Ohne Eingabe läuft der geführte Spieler mit der Mannschaft mit. Standards führt nach 6 s der Computer aus.

## Messwerte (29.11.2026)
500 Spiele Computer gegen Computer: keine Hänger, 2,90 Tore je Spiel, Passquote 72,7 %, größtes Netzpaket 972 Byte, im Mittel höchstens 3,3 Feldspieler in 10 m um den Ball.
Stufen (je 100 Spiele, Siege : Niederlagen): schwer gegen leicht 92 : 1, schwer gegen normal 63 : 10, normal gegen leicht 78 : 6.
Headless-Chrome auf Intel HD 5500: 60 Bilder/s, 27 bis 28 Zeichenaufrufe.

## Entwickeln
```
npm start                          # http://localhost:5000
node tests/sim-test.mjs            # Regeltests
node tests/cup-test.mjs            # Weltturnier, Kader, Flaggen
node tests/human-test.mjs          # Abwehr, Pässe, Angriff mit gespielten Eingaben (etwa 10 Minuten)
node tests/match-test.mjs          # 500 Spiele Computer gegen Computer (etwa 3 Minuten)
node tests/browser-test.mjs        # headless, braucht puppeteer-core (NODE_PATH) und Chrome (Variable CHROME)
node tools/measure.mjs 20 hard easy
npm run update:sw                  # nach Änderungen
```
Bildschirmfotos: Variable `SHOT_DIR` setzen.

Stellwerte in `src/config.js`, Logik in `src/sim.js` (ohne Grafik und DOM, 60 Hz, Zufall nur aus dem Startwert), Mannschaften in `src/teams.js`, Turnier in `src/tournament.js` und `src/cup.js`, Kader in `src/squads.js`, Wiederholung in `src/replay.js` und `src/show.js`, Einlauf und Einblendungen in `src/present.js`, Szene in `src/view.js`, Anzeige in `src/hud.js`, Verdrahtung in `src/main.js`, Baukasten unverändert in `src/kit/`.

three.js 0.160.0 (MIT) unter `vendor/`.
