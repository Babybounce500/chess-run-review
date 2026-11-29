# Lichtrausch – Stand

**29.11.2026: Loopings und Rampen auf Wunsch des Nutzers veröffentlicht.** Browser-Test 111/111, Leistungstest 8/8 auf Intel HD 5500.

## Aufbau
- `src/` Logik ohne Browser: `track.js`, `tracks.js`, `physics.js`, `trails.js`, `ai.js`, `race.js`, `campaign.js`, `save.js`
- `src/render/` three.js-Darstellung, `src/ui/` Menüs und Anzeige, `src/main.js` verbindet alles
- `tests/` Logik: `sim-test.mjs`, `campaign-test.mjs`; Browser: nur über `bash tests/with-lock.sh node tests/...`
- Nach Änderungen an ausgelieferten Dateien: `node tools/update-sw.mjs`

## Erledigt
- Review der alten Version (REVIEW.md)
- 8 Strecken, 2 Arenen, 6 Modi, Kampagne (6 Kapitel, 19 Ereignisse), Tuning, Farben, Medaillen, 3 Schwierigkeiten
- 3D-Darstellung, Anzeige, Minikarte, Menüs, Tastatur/Touch/Gamepad, Speichern (3 Plätze, Export/Import), PWA
- Erste Fassung am 29.11.2026 auf Wunsch des Nutzers veröffentlicht

## Loopings und Rampen (nach der Veröffentlichung, NICHT veröffentlicht)
- 7 Loopings (Glasfaser, Sprungwerk, Himmelsleiter, Kern je 1, Wirbelwerk 3), Rampen auf allen Strecken ab der zweiten; Hafenring unverändert
- Neue Strecke Wirbelwerk, sofort im freien Rennen wählbar (nicht Teil der Kampagne)
- Looping = Schienenfahrt: `track.js` (Raumlinie), `rideLoop` in `physics.js`, Kamera in `loopcam.js`
- Richtzeiten (tools/par-times.mjs) und Medaillenzeit k5b neu; Bestzeiten/Geister umgebauter Strecken beginnen neu (Schlüssel `id@2`), Medaillen bleiben
- Logiktests 139 + 30 bestanden
- Browser-Test und Leistungsmessung dieser Fassung: OFFEN (verwaiste Sperre ../.browser-test-lock, nur der Nutzer entfernt sie)

## Offen / Schwächen
- Looping und Rampen im Browser noch nie angesehen; Bild, Kamera und Bildrate ungeprüft
- Im Looping fährt man wie auf einer Schiene: nur seitlich lenken, kein Drift, kein Absturz; Bremsen wirkt nur bis zum Mindesttempo
- Nach einer Rampe kein eigenes Lenken in der Luft (nur stark gedämpft)
- Fahrgefühl und Schwierigkeit nur an Testfahrern abgestimmt; echte Handys, Gamepad und Töne ungeprüft
- Arena-Gegner einfach; kein Online-Mehrspieler; Abkürzungen nur auf Nadelöhr und Himmelsleiter
