# Lichtrausch – Stand

## Aufbau
- `src/` Logik ohne Browser: `track.js`, `tracks.js`, `physics.js`, `trails.js`, `ai.js`, `race.js`, `campaign.js`, `save.js`
- `src/render/` three.js-Darstellung, `src/ui/` Menüs und Anzeige, `src/main.js` verbindet alles
- `tests/` Logik: `sim-test.mjs`, `campaign-test.mjs`; Browser: nur über `bash tests/with-lock.sh node tests/...`
- Nach Änderungen an ausgelieferten Dateien: `node tools/update-sw.mjs`

## Erledigt
- Review der alten Version (REVIEW.md)
- 7 Strecken, 2 Arenen, 6 Modi, Kampagne (6 Kapitel, 19 Ereignisse), Tuning, Farben, Medaillen, 3 Schwierigkeiten
- 3D-Darstellung, Anzeige, Minikarte, Menüs, Tastatur/Touch/Gamepad, Speichern (3 Plätze, Export/Import), PWA
- Logiktests 82 + 30, Browser-Test (100 Prüfungen), Leistungstest 8 Prüfungen (HD 5500: 59-60 Bilder/s bei 1280x720)

## Offen / Ideen
- Von Menschen noch nicht gespielt: Schwierigkeit und Fahrgefühl sind nur an Testfahrern abgestimmt
- Echte Handys, echtes Gamepad und Hören der Töne ungeprüft
- Arena-Gegner sind einfach gestrickt (Rennen oft nach wenigen Sekunden entschieden); kein Online-Mehrspieler
- Strecken ohne Überkreuzungen/Loopings; Abkürzungen nur auf Nadelöhr und Himmelsleiter
- Am 29.11.2026 auf Wunsch des Nutzers veröffentlicht
