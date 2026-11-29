# Die flüsternde Brise – Stand

Plan: `../PLAN-TORTUGA.md`. Freigegeben ist nur **Etappe 1**; danach anhalten und den Nutzer ansehen lassen.
Etappe 1 am 29.11.2026 auf Wunsch des Nutzers veröffentlicht. Etappe 2 ist freigegeben. Der Agent veröffentlicht nicht selbst.

## Stand

**Etappe 1 fertig (29.11.2026), wartet auf die Ansicht durch den Nutzer. Etappen 2 bis 4 nicht begonnen.**

Letzte Läufe: Löser/Inhalt/Speichern 36/36, Browser 88/88 (fünf Größen), Leistung auf Intel HD 5500 bei 1280x720:
Hafen 60, Hafen mit Orte-Anzeige 56, Taverne 60 Bilder/s.

Offene Schwächen: Hochformat mit kleinen Figuren und viel Boden (Ideen: eigene Hochformat-Anordnung über das Feld
`portrait` je Ding); Gamepad nur nachgebildet getestet; echte Geräte und Hörprobe der Töne fehlen; die Texte für
„Nehmen“/„Reden“ an Türen sind im Spiel nicht erreichbar, weil ein Antippen direkt hindurchführt.
Für Etappe 2: Wortgefecht und Säbelbewegungen gibt es noch nicht (Engine-Erweiterung oder reine Gesprächsdaten).

## Aufbau

- `content/` – das Spiel als reine Daten (keine Funktionen)
- `src/sim/` – Regeln (`engine.js`) und Spielstände (`save.js`), ohne Browser lauffähig
- `src/view/` – Bühne (`stage.js`), Figurenbaukasten (`figure.js`), Requisiten (`props.js`)
- `src/ui/`, `src/main.js`, `src/sound.js` – Oberfläche, Eingaben, Ablauf, Töne
- `tests/` – `sim-test.mjs` (Löser, Inhalt, Speichern), `browser-test.mjs`, `perf-test.mjs`, `shots.mjs`

## Befehle

    node server.js                      (Port 5000)
    node tools/update-sw.mjs            nach jeder Änderung an ausgelieferten Dateien
    node tests/sim-test.mjs
    NODE_PATH="E:/0-GAmes/MONOLITH-GAMES/monolith-gridiron/node_modules" node tests/browser-test.mjs [play|input|save]
    NODE_PATH=... node tests/perf-test.mjs

Die Browser-Tests holen selbst die Sperre `../.browser-test-lock` und warten, wenn sie belegt ist.

## Neue Inhalte (Etappen 2 bis 4)

1. Szene: Datei in `content/scenes/`, in `content/index.js` unter `scenes` eintragen.
   `name, sky (abend|nacht), camera {frame, portrait, shots}, walk, spawns, lights, deco, objects`.
2. Ding: `name, prop | actor, at, ry, stand, visible, look, take, talk, use, items { '*', kompass, ... }, exit`.
   Weitere Felder: `open`, `gone`, `glow` (Bedingungen für Requisiten), `idle`, `speaker`, `float`, `portrait {at, scale}`.
3. Antwort (`spec`): Text; Liste aus Texten/Listen = Varianten reihum; Liste aus `{if, do}` = erste passende Regel;
   Liste aus Wirkungen = Folge. Wirkungen: `say, set, unset, give, lose, dialog, go, end, when/then/else, cycle,
   anim, mood, sound, cam, needle, wait, toast`.
4. Bedingung: `'merker'`, `'!merker'`, `'has:ding'`, Liste = alle, `{any:[...]}`, `{not:...}`.
5. Gegenstand und Kombination: `content/items.js` (Symbol = Modell in `itemModels`).
6. Gespräch: `content/dialogs.js`; jeder Knoten braucht eine Antwort ohne `if`/`once` mit `to: null`.
   Einmalige Fragen, deren Merker niemand abfragt, dürfen nichts am Fortschritt ändern.
7. Aufgabe mit genau drei Tippstufen: `content/index.js`.
8. Figur: nur Daten in `content/figures.js`. Neue Kulissen brauchen einen Baustein in `src/view/props.js`.
9. `tests/walkthrough.mjs` verlängern, `sim-test.mjs` muss grün bleiben. Der Löser durchsucht alle Zustände;
   wird das bei vielen Inseln zu groß, je Insel getrennt prüfen (Startzustand übergeben).

## Lösungsweg Etappe 1

Siehe `tests/walkthrough.mjs`: Leine vom Netz; Brodel befragen; Kompass auf Brodel; ihn zur Rede stellen; Holzbein aus der
Taverne; damit Kokosnuss von der Palme; Nuss an Marenna gegen Haargabel; Leine + Gabel = Angel; Schlüssel aus dem Becken;
Holzbein an Fipsi gegen Zitronensaft; Saft + Schlüssel; Schuppen öffnen; Zettel aus der Kiste; Zettel an die Kerze;
lesbare Notiz an Kiekser – Schlussbild.
