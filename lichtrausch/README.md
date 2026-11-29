# Lichtrausch

Neon-Rennabenteuer im Browser: Lichtrenner, Lichtspuren als Waffe, acht Strecken mit Loopings und Rampen, zwei Arenen und eine
Kampagne in sechs Kapiteln. Statisch, ohne Build, three.js 0.160.0 liegt lokal in `vendor/`.
Figuren, Namen, Strecken, Grafik und Töne sind erfunden bzw. werden im Code erzeugt.

## Starten
`node server.js` und http://localhost:5000 öffnen (oder den Ordner statisch ausliefern).

## Steuerung
| | Tastatur | Gamepad | Handy |
|---|---|---|---|
| Lenken | A/D, Pfeile | linker Stick, Steuerkreuz | Lenkfeld links |
| Gas / Bremse | W, S, Pfeile | RT / LT | Gas-Automatik (abschaltbar), BREMSE |
| Drift | Leertaste + lenken | A | DRIFT |
| Nitro | Umschalt, J | X, RB | NITRO |
| Lichtspur | E, F, K, Enter (halten) | B, LB | SPUR |
| Zurücksetzen | R | Y | Pause-Menü |
| Kamera | C | Ansicht-Taste | Optionen |
| Pause | P, Esc | Start | II |

## Modi
Rennen, Zeitfahren (mit Geisterfahrer), Ausscheidung, Duell, Verfolgung, Lichtspur-Arena.

## Tests
- Logik: `node tests/sim-test.mjs` und `node tests/campaign-test.mjs`
- Browser (headless, mit gemeinsamer Sperre): `bash tests/with-lock.sh node tests/browser-test.mjs`,
  Leistung: `bash tests/with-lock.sh node tests/perf-test.mjs`. Bildschirmfotos mit `SHOT_DIR=<Ordner>`.
- Nach Änderungen an ausgelieferten Dateien: `node tools/update-sw.mjs` (prüfen: `--check`).

Aufbau und Stand: STATUS.md. Review der alten Version: REVIEW.md.
