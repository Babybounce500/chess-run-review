# Funkel und der Klangwald

Ein Jump-and-Run in drei Leveln (Lichtung, Pilzgrotte, Windwipfel). 3D-Grafik mit Babylon.js, Spielfläche seitlich (2,5D).

## Starten

    node server.js          (dann http://localhost:5000)

## Ziel

Ein Level ist geschafft, wenn alle Klangsamen gesammelt sind. Die drei Verstecke je Level sind Zugabe.
Die Level schalten sich der Reihe nach frei. Gemerkt werden Samen, Verstecke und Bestzeit je Level; ein
angefangenes Level lässt sich weiterspielen. Läufe mit "Zum fehlenden Samen" zählen nicht als Bestzeit.

## Steuerung

| Aktion | Tastatur | Gamepad | Finger |
|---|---|---|---|
| Laufen | Pfeile oder A / D | Stick, Steuerkreuz | Stick links |
| Springen (kurz/lang), Luftsprung | Leertaste oder K | A | SPRUNG |
| Gleiten, im Aufwind steigen | nach dem Luftsprung halten | A halten | SPRUNG halten |
| Arm: schlagen, Kiste ziehen, Ring greifen | J, X oder Shift | X oder B | ARM |
| Nach oben schlagen | Pfeil hoch / W + Arm | Stick hoch + X | Stick hoch + ARM |
| Durch Zweige und Simse fallen | Pfeil runter / S + Sprung | Stick runter + A | Stick runter + SPRUNG |
| Zum Lichtpunkt, Legende, Pause | R, H, Esc / P | Start (Pause), Menüs mit Steuerkreuz und A | Menü |

## Aufbau

- `src/sim/` Spiellogik ohne Browser (fester Takt 60/s, eigene 2D-Kollision, deterministisch)
  - `levels/` je Level eine Datei mit reinen Daten, `levels/index.js` legt die Reihenfolge fest
  - `foes.js` Gegner (ihre Lage hängt nur vom Takt ab)
- `src/view/` Darstellung mit Babylon.js (liest nur den Zustand); `themes.js` Aussehen je Level
- `src/ui/` Steuerung, Töne, Spielstand (`save.js`), automatische Qualität
- Speicher im Browser: `funkel_settings`, `funkel_sound`, `funkel_progress`, `funkel_runs`;
  `funkel_best` aus der Bewegungsprobe wird übernommen (Lichtung geschafft, mit dieser Bestzeit)

## Neues Level anlegen

Datei in `src/sim/levels/` nach dem Muster der vorhandenen anlegen und in `index.js` eintragen, Aussehen in
`view/themes.js` und `STYLE` in `view/world.js` ergänzen. In `tests/pilot.mjs` Wegpunkte für Hinweg
(`ROUTES`) und Rückweg (`BACK`) angeben.

## Tests

    node tests/sim-test.mjs                                  (Lichtung und Bewegungen, ohne Browser)
    node tests/levels-test.mjs                               (alle Level, ohne Browser, etwa 5 Minuten)
    set NODE_PATH=...\monolith-gridiron\node_modules          (puppeteer-core von dort)
    node tests/browser-test.mjs
    node tests/perf-test.mjs                                 (etwa 8 Minuten)

Die Browser-Tests laufen ohne Fenster und nehmen selbst die gemeinsame Sperre `../.browser-test-lock`.
Bildschirmfotos landen in `shots/`. Nach Änderungen an Spieldateien: `node tools/update-sw.mjs`.

Fremde Dateien: siehe `LICENSES.md`.
