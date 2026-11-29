# Die flüsternde Brise – Stand

**29.11.2026: Etappe 2 auf Wunsch des Nutzers veröffentlicht.** Nachgeholte Abnahme: Browser-Test 147 von 147. Leistungstest auf
Intel HD 5500 schwankt (Hafen teils unter 45 Bilder/s; die Fassung aus Etappe 1 fiel im direkten Vergleich ebenfalls ab,
daher vermutlich Rechnerauslastung). Bei ruhigem Rechner nachmessen.

Plan: `../PLAN-TORTUGA.md`. Freigegeben ist nur **Etappe 1**; danach anhalten und den Nutzer ansehen lassen.
Etappe 1 am 29.11.2026 auf Wunsch des Nutzers veröffentlicht. Etappe 2 ist freigegeben. Der Agent veröffentlicht nicht selbst.

## Stand

**Etappe 2 gebaut (29.11.2026), aber noch NICHT abgenommen: Browser- und Leistungstests für Etappe 2 stehen aus.**
Etappen 3 und 4 nicht begonnen.

Bestanden: Löser/Inhalt/Gefecht/alte Stände/Speichern 58/58, Darstellung ohne Browser 6/6.
Offen: `browser-test.mjs` (neu erweitert, noch nie vollständig gelaufen), `perf-test.mjs` (vier neue Messpunkte),
Bildschirmfotos der neuen Szenen ansehen und nachbessern. Die letzten Messwerte (60 Bilder/s) gelten nur für Etappe 1.

Grund: Ein eigener Lauf mit zu kurzem Zeitlimit (19:12 bis 19:15 Uhr) wurde hart beendet und ließ die gemeinsame Sperre
`../.browser-test-lock` (angelegt 19:15:15) liegen. Das Entfernen wurde vom Berechtigungsschutz abgelehnt; es muss der
Nutzer bzw. Auftraggeber freigeben oder selbst erledigen. Danach in dieser Reihenfolge:

    NODE_PATH=... node tests/browser-test.mjs
    NODE_PATH=... node tests/perf-test.mjs

Browser-Läufe nie mit kurzem Zeitlimit starten (im Hintergrund, mindestens 30 Minuten), sonst bleibt die Sperre liegen.

## Etappe 2: Inhalt

Drei offene Stränge: Säbel (Pfannenschmiede), gesiegelte Seekarte (Kartenstube), Konter (überall). Dann Käpt’n Gräte
im Wortgefecht schlagen (mindestens 4 von 6 Kontern, best of 5) und mit der Karte ablegen. Das alte Schlussbild von
Etappe 1 beendet nur noch Teil 1 (`ende_etappe1`), der Auslöser `kapitel2` startet Teil 2; Spielende ist `ende_insel1`.
Alte Spielstände: `tests/fixtures/etappe1-saves.json` (echte Stände, nicht neu erzeugen).

## Lösungsweg Teil 2

1. Wegweiser, Schmiede: Pfanne aus dem Regal; Dengel um einen Säbel bitten; Kompass auf Dengel; ihn zur Rede stellen.
2. Taverne: Pfanne an Marenna ergibt Kohle (und einen Konter).
3. Schmiede: Kohle in die Esse; Blasebalg „Nehmen“ (ziehen); Dengel: „Das Feuer brennt“ ergibt den Pfannensäbel.
4. Hafen: losen Wimpel nehmen. Kartenstube: Wimpel auf den Großen Käse; Kompass auf die grüne Karte; nehmen;
   der Lady geben (Siegel).
5. Konter: Fipsi (beibringen lassen, dann Übungsgefecht gewinnen), Brodel, Barnaby, Marenna, Dengel.
6. Gräte fordern, gewinnen, „Leinen los“ bzw. ihm die Karte geben.

Konter nach Stichwort: Klinge, Aussehen, Tempo, Plan, Geschwätz, Harmlosigkeit (Texte in `content/duels.js`).

## Bekannte Schwächen

- Von den Strängen hängt Säbel teilweise an Marennas Tausch; innerhalb eines Strangs ist die Reihenfolge fest.
- Kompass-Rätsel kommen dreimal vor (Brodel, Dengel, Seekarte).
- Im Wortgefecht passt der Konter über den Sinn zum Spruch; mit nur vier Antworten und Merkliste unter „Aufgaben“ ist es leicht.
- Gamepad nur nachgebildet; echte Geräte und Hörprobe der Töne fehlen.
- „Nehmen“/„Reden“ an Türen sind nicht erreichbar, weil ein Antippen direkt hindurchführt.

## Aufbau

- `content/` – das Spiel als reine Daten (keine Funktionen)
- `src/sim/` – Regeln (`engine.js`) und Spielstände (`save.js`), ohne Browser lauffähig
- `src/view/` – Bühne (`stage.js`), Figurenbaukasten (`figure.js`), Requisiten (`props.js`)
- `src/ui/`, `src/main.js`, `src/sound.js` – Oberfläche, Eingaben, Ablauf, Töne
- `tests/` – `sim-test.mjs` (Löser, Inhalt, Gefecht, Speichern), `view-test.mjs` (Darstellung ohne Browser),
  `browser-test.mjs`, `perf-test.mjs`, `shots.mjs`

## Befehle

    node server.js                      (Port 5000)
    node tools/update-sw.mjs            nach jeder Änderung an ausgelieferten Dateien
    node tests/sim-test.mjs             (rund 1 Minute)
    node tests/view-test.mjs
    NODE_PATH="E:/0-GAmes/MONOLITH-GAMES/monolith-gridiron/node_modules" node tests/browser-test.mjs [play old duel input save]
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
8. Figur: nur Daten in `content/figures.js`. Hochformat je Szene: `portrait { frame, walk (mit blocks), spawns, duel,
   shots, objects {id: {at, stand, scale}}, deco {id: [x,y,z]} }`. Wortgefechte: `content/duels.js`; Auslöser: `triggers`. Neue Kulissen brauchen einen Baustein in `src/view/props.js`.
9. `tests/walkthrough.mjs` verlängern, `sim-test.mjs` muss grün bleiben. Der Löser durchsucht alle Zustände;
   wird das bei vielen Inseln zu groß, je Insel getrennt prüfen (Startzustand übergeben).

## Lösungsweg Teil 1

Siehe `tests/walkthrough.mjs`: Leine vom Netz; Brodel befragen; Kompass auf Brodel; ihn zur Rede stellen; Holzbein aus der
Taverne; damit Kokosnuss von der Palme; Nuss an Marenna gegen Haargabel; Leine + Gabel = Angel; Schlüssel aus dem Becken;
Holzbein an Fipsi gegen Zitronensaft; Saft + Schlüssel; Schuppen öffnen; Zettel aus der Kiste; Zettel an die Kerze;
lesbare Notiz an Kiekser – Schlussbild.
