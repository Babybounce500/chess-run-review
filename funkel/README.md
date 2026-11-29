# Funkel und der Klangwald: Bewegungsprobe

Schritt 1: ein Testraum zum Ausprobieren der Bewegungen. 3D-Grafik mit Babylon.js, Spielfläche seitlich (2,5D).

## Starten

    node server.js          (dann http://localhost:5000)

## Steuerung

| Aktion | Tastatur | Gamepad | Finger |
|---|---|---|---|
| Laufen | Pfeile oder A / D | Stick, Steuerkreuz | Stick links |
| Springen (kurz/lang), Luftsprung | Leertaste oder K | A | SPRUNG |
| Gleiten | nach dem Luftsprung halten | A halten | SPRUNG halten |
| Arm: schlagen, Kiste ziehen, Ring greifen | J, X oder Shift | X oder B | ARM |
| Nach oben schlagen | Pfeil hoch / W + Arm | Stick hoch + X | Stick hoch + ARM |
| Durch Zweige fallen | Pfeil runter / S + Sprung | Stick runter + A | Stick runter + SPRUNG |
| Zum Lichtpunkt, Legende, Pause | R, H, Esc / P | Start (Pause) | Menü |

## Aufbau

- `src/sim/` Spiellogik ohne Browser (fester Takt 60/s, eigene 2D-Kollision), `room.js` ist der Raum als Daten
- `src/view/` Darstellung mit Babylon.js (liest nur den Zustand)
- `src/ui/` Steuerung, Töne, automatische Qualität
- Speicher im Browser: `funkel_settings`, `funkel_best`, `funkel_sound`

## Tests

    node tests/sim-test.mjs                                  (ohne Browser)
    set NODE_PATH=...\monolith-gridiron\node_modules          (puppeteer-core von dort)
    node tests/browser-test.mjs
    node tests/perf-test.mjs

Die Browser-Tests laufen ohne Fenster und nehmen selbst die gemeinsame Sperre `../.browser-test-lock`.
Bildschirmfotos landen in `shots/`. Nach Änderungen an Spieldateien: `node tools/update-sw.mjs`.

Fremde Dateien: siehe `LICENSES.md`.
