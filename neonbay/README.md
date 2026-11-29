# Neon Bay

Stilisierte Küstenstadt im Browser mit der Geschichte **„Die Wacht an der Bucht“**: Juno Falk kommt heim, meldet sich bei der ehrenamtlichen Hafenwacht und hält zusammen mit dem Viertel einen Bauherrn auf, der die Bewohner vertreiben will. Alle Namen sind erfunden.

## Starten
```
npm start          # http://localhost:5000
```
Kein Build-Schritt, keine fremden Dateien zur Laufzeit. Nach dem ersten Laden auch offline.

## Was drin ist
- Ein Viertel von rund 600 × 600 m: Straßennetz, Hochhäuser, Altstadt, Plätze, Parkplätze, Promenade mit Strand, Hafen mit Steg, Containern und Kran.
- Verkehr mit Ampeln und Vorfahrt, Passanten, die queren, zur Seite springen und fliehen. Niemand kann überfahren werden.
- Fünf Kapitel mit eigener Tageszeit (Abend, blaue Stunde, Neonnacht, Regen, Sturm), 15 Hauptmissionen, 8 Nebenaufgaben, 5 Benefizrennen und Raskos Wette.
- Gespräche mit Porträts und Wahlen, „Vertrauen im Viertel“ (0 bis 100), drei Enden.
- Vorbeifahrende Autos heranwinken und leihen (mit Rückgabe), gestohlene Wagen zurückholen.
- Vier eigene Fahrzeuge (Wacht-Auto, Transporter, Sportwagen, Kleinwagen) und Lackfarben.
- Drei Speicherplätze, automatisches Speichern, Export und Import als Text.

## Steuerung
| Aktion | Handy | Tastatur | Gamepad |
|---|---|---|---|
| Laufen / Lenken | Stick links | WASD, Pfeile | linker Stick |
| Sprinten | SPRINT halten | Umschalt | B oder RT |
| Springen | SPRUNG | Leertaste | A |
| Reden, ein- und aussteigen, schalten, übernehmen | Knopf (nur wenn möglich) | E, F, Enter | Y |
| Auto heranwinken / zurückgeben | WINKEN, ZURÜCKGEBEN | Q | X (im Auto: B) |
| Gas / Bremse und rückwärts | GAS / BREMSE | W / S | RT / LT |
| Handbremse (Drift) | DRIFT | Leertaste | A oder RB |
| Hupe | | H | X |
| Gespräch weiter / Antwort | Weiter, Antwort antippen | E, Enter / 1 bis 5 | A, Steuerkreuz |
| Gespräch überspringen | Überspringen | Q | B |
| Umschauen | über das Bild ziehen | Maus ziehen, J / L | rechter Stick |
| Pause | ⏸ | Esc, P | Start |
| Menüs | tippen | Maus, Tab | Steuerkreuz, A, B, Start |

Pausenmenü: **Aufgaben** (Ziel wählen, abbrechen, neu starten, Erledigtes wiederholen), **Spielstand speichern**, **Fahrzeug und Lack**, **Spielstände** (laden, neu, löschen, Export/Import).

## Speichern
Gespeichert wird nach jedem Ziel, jeder Mission, jedem Rennen und jeder Wahl, alle zwei Sekunden und beim Verlassen der Seite. Alle Schlüssel beginnen mit `neonbay_`. Platz 1 liest auch den Stand aus Phase 1. Ziele mit fahrenden Beteiligten (Verfolgen, Folgen, Eskorte, Abschütteln, Rennen, Wagen holen) beginnen nach dem Neuladen am Anfang dieses Ziels; alle anderen laufen mit Teilfortschritt weiter. Beschädigte Stände werden beiseitegelegt (`neonbay_defekt_1`).

## Einstellungen
- **Ton:** nur bei Ereignissen (auch Donner im Sturm; kein Regen- oder Hintergrundgeräusch).
- **Motor:** Motorgeräusch beim Fahren, standardmäßig aus.
- **Grafik:** Auto, Niedrig, Mittel, Hoch. Die Stufe bestimmt auch die Zahl der Autos (12/18/26) und Passanten (20/34/52).

## Aufbau
| Datei | Inhalt |
|---|---|
| `src/config.js` | Stellwerte (Fahrzeugtypen, Verkehr, Qualität) |
| `src/world.js`, `src/roadnet.js`, `src/places.js` | Stadt, Spurgraph und Ampeln, benannte Orte |
| `src/vehicles.js`, `src/player.js`, `src/sim.js` | Fahrphysik, Figur, Regeln, Spielzustand (ohne DOM/Grafik, 60 Hz) |
| `src/traffic.js`, `src/peds.js`, `src/life.js` | Verkehr und Passanten |
| `src/story/` | Ablauf der Geschichte, Zielarten, Rennen, Fahrzeugwechsel, Prüfen gespeicherter Daten |
| `src/content/` | Figuren, Missionen, Nebenaufgaben, Rennen, Sätze |
| `src/dialog.js`, `src/save.js` | Gespräche, Spielstände |
| `src/ui/` | Porträts, Zielanzeige und Gespräche, Listen |
| `src/camera.js` | Kamerarechnung (ohne Grafik) |
| `src/view.js`, `citymesh.js`, `models.js`, `vehiclemodels.js`, `crowd.js`, `marks.js`, `environment.js`, `effects.js` | 3D-Szene |

## Prüfen
Braucht `puppeteer-core` (vorhandenes `node_modules` per `NODE_PATH` nutzen) und Chrome (Variable `CHROME`).
```
node tests/sim-test.mjs             # Stadt, Fahrphysik, Aussteigen, Kamera, Speicherstand
node tests/life-test.mjs            # Verkehr und Passanten, Dauerlauf 30 simulierte Minuten
node tests/save-test.mjs            # Spielstände, Export/Import, kaputte Daten, voller Speicher
node tests/story-test.mjs           # jeder Auftrag automatisch durchgespielt, Neuladen, Abbruch, Neustart (lange Laufzeit)
node tests/story-test.mjs m31 r2    # nur einzelne Aufträge
node tests/browser-test.mjs         # Bedienung, Layouts, offline (Fotos mit SHOT_DIR=<ordner>)
node tests/story-browser-test.mjs   # Gespräche, Listen, Speichern, Gamepad
node tests/perf-test.mjs            # Zeichenaufrufe und Bildrate an der dichtesten Stelle
npm run update:sw                   # nach Änderungen
```
Für Tests gibt es den Zusatz `?test` in der Adresse (Lagen setzen, Aufträge starten, Messwerte).

three.js 0.160.0 (MIT) unter `vendor/`.
