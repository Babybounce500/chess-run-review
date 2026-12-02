# Neon Bay (Projektkontext für Replit Agent und Claude Code)
Browser-Spiel ohne Build-Schritt; `node server.js`. Zuerst README.md und STATUS.md lesen. Verbindliches Drehbuch: PLAN-NEON-BAY-STORY.md. Ausbau um weitere Städte: AUSBAUPLAN.md und AUSBAUPLAN-STORY.md.
- Logik ohne Grafik und DOM: `src/world.js`, `src/roadnet.js`, `src/vehicles.js`, `src/player.js`, `src/sim.js`, `src/camera.js`, `src/traffic.js`, `src/peds.js`, `src/story/`, `src/content/`, `src/dialog.js`, `src/save.js`. Fester Takt 60 Hz, Zufall nur aus dem Startwert. Stellwerte in `src/config.js`.
- Inhalte (Missionen, Gespräche, Rennen) stehen nur in `src/content/`; Zielarten in `src/story/steps.js`.
- Neue gespeicherte Felder immer in `src/story/validate.js` prüfen; alte Stände müssen laden. Alle Speicherschlüssel beginnen mit `neonbay_`.
- `src/kit/` ist eine für das Einzelspiel angepasste Kopie des Monolith-Baukastens (Hülle, Steuerung, Ton).
- Keine externen Dateien, keine Marken- oder Personennamen. Gewalt comicartig und ohne Verletzte. Kein Dauergeräusch; Motor standardmäßig aus.
- Nach Änderungen `npm run update:sw`; neue Funktion = neuer Test.
- Geschichte über drei Städte: Drehbuch `DREHBUCH-STAEDTE.md`, Logik `AUSBAUPLAN-STORY.md`. Bögen und Bedingungen in `src/story/arcs.js` (Schritte mit `if` und Varianten `v` hängen nur vom Spielstand ab, nie von neuem Zufall). Inhalte: `src/content/kronhafen.js`, `src/content/solseco.js`; Orte als `@anker` aus den Stadtprofilen. Neue Mission: Eintrag in `src/story/arcs.js` (ARCS), Inhalt, Test `tests/story-cities-test.mjs`.
- Vor jeder Änderung: `node tests/golden-test.mjs && node tests/city-golden-test.mjs && node tests/anchor-test.mjs && node tests/branch-test.mjs && node tests/dialog-test.mjs`. Die Neon-Bay-Welt muss bitgleich bleiben (Spielstände speichern Positionen).
