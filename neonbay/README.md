# Neon Bay

Clientseitiges Open-World-Spiel mit drei auswählbaren Städten. In Neon Bay spielt die Geschichte **„Die Wacht an der Bucht“**: Juno Falk kommt heim, meldet sich bei der ehrenamtlichen Hafenwacht und hält zusammen mit dem Viertel einen Bauherrn auf, der die Bewohner vertreiben will. Kronhafen und Sol Seco bieten freies Fahren, Aufträge und eigene Karten. Alle Namen sind erfunden.

## Starten
```
npm start          # http://localhost:5000
```
Kein Build-Schritt, keine fremden Dateien zur Laufzeit. Nach dem ersten Laden auch offline.
Für statisches Hosting ist dieser Ordner (`NeonBay-Replit/`) das Veröffentlichungsverzeichnis; die App braucht keine Server-API.

## Was drin ist
- Ein Viertel von rund 600 × 600 m: Straßennetz, Hochhäuser, Altstadt, Plätze, Parkplätze, Promenade mit Strand, Hafen mit Steg, Containern und Kran.
- Drei auswählbare Städte mit eigenem Stadtbild: Neon Bay bleibt die Neon-Küstenstadt; Kronhafen bekommt Backsteinzeilen, Feuertreppen, Art-déco-Türme und Sägezahnhallen; Sol Seco setzt auf Lehmhäuser, Marktarkaden, Werkstätten und schattige Ramadas.
- Kronhafen hat einen zentralen Start im historischen Viertel; Sol Seco startet am Mercado. Die neuen Ladenfronten und Schilder verwenden je Stadt eine eigene Gestaltung statt des Neon-Bay-Looks.
- Verkehr mit Ampeln und Vorfahrt, Passanten, die queren, zur Seite springen und fliehen. Niemand kann überfahren werden.
- Fünf Kapitel mit eigener Tageszeit (Abend, blaue Stunde, Neonnacht, Regen, Sturm), 15 Hauptmissionen, 8 Nebenaufgaben, 5 Benefizrennen und Raskos Wette.
- Gespräche mit Porträts und Wahlen, „Vertrauen im Viertel“ (0 bis 100), drei Enden.
- Vorbeifahrende Autos heranwinken und leihen (mit Rückgabe), gestohlene Wagen zurückholen.
- Vier eigene Fahrzeuge (Wacht-Auto, Transporter, Sportwagen, Kleinwagen) und Lackfarben.
- In Kronhafen und Sol Seco: Taxi- und Lieferaufträge; Sol Seco hat zusätzlich ein Wüstenrennen mit vier Kontrollpunkten.
- Drei Speicherplätze, automatisches Speichern, Export und Import als Text.

## Drei Städte, eine Geschichte
- **Neon Bay** (Kapitel 1–5): „Die Wacht an der Bucht“, 15 Hauptmissionen, dazu die Brücke **m60 „Die Fahrkarte“**.
- **Kronhafen** (Kapitel 6–8): Backstein, Hochhäuser, Docks, zwei Brücken. 9 Hauptmissionen (m61 bis m83, m90), 6 Nebenaufgaben, 3 Rennen plus das Brückenrennen. Beginnt, wenn Neon Bay erzählt ist.
- **Sol Seco** (Kapitel 9–11): Wüste, Mercado, Damm. 9 Hauptmissionen (m91 bis m113), 6 Nebenaufgaben, 3 Rennen plus das Mercado-Rennen. Beginnt, wenn Kronhafen erzählt ist.
- Der Städtewechsel läuft über das Menü „Stadt und Fähre“ mit einer kurzen Reise-Sequenz (Fähre oder Bus). Die Brückenmissionen m60 und m90 lösen die Reise selbst aus.
- Vertrauen, Wahlen, Enden, Geld, Wagen und Lacke gelten in allen Städten; Wahlen aus Neon Bay ändern Szenen in Kronhafen und Sol Seco (Rasko, Hendrik, Nia, Veil).
- Bei Rennen stellt der Veranstalter einen Rennwagen (Brandung GT, Kontor 300, Strandfloh) oder man fährt den eigenen. Gold in Brückenpokal und Wüstenpokal schaltet Taxi und Buggy für die Freie Fahrt frei.
- Taxi- und Lieferaufträge gibt es in beiden neuen Städten jederzeit (Dora und Chuy vermitteln, Fahrgäste stehen am Straßenrand).
- Drehbuch: `DREHBUCH-STAEDTE.md`, Logik: `AUSBAUPLAN-STORY.md`.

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

Pausenmenü: **Aufgaben** (nur Neon Bay), **Aufträge und Rennen**, **Mit der Fähre**, **Tageszeit**, **Spielstand speichern**, **Fahrzeug und Lack**, **Spielstände** (laden, neu, löschen, Export/Import).

## Speichern
Gespeichert wird nach jedem Ziel, jeder Mission, jedem Rennen und jeder Wahl, alle zwei Sekunden und beim Verlassen der Seite. Jede Stadt behält ihre eigene Position und Fahrzeuge; Geld, Story-Fortschritt, Lacke und Auftragsserie werden je Speicherplatz geteilt. Alte Neon-Bay-Spielstände bleiben lesbar. Ziele mit fahrenden Beteiligten (Verfolgen, Folgen, Eskorte, Abschütteln, Rennen, Wagen holen) beginnen nach dem Neuladen am Anfang dieses Ziels; alle anderen laufen mit Teilfortschritt weiter. Beschädigte Stände werden beiseitegelegt (`neonbay_defekt_1`).

## Einstellungen
- **Ton:** nur bei Ereignissen (auch Donner im Sturm; kein Regen- oder Hintergrundgeräusch).
- **Motor:** Motorgeräusch beim Fahren, standardmäßig aus.
- **Grafik:** Auto, Niedrig, Mittel, Hoch. Die Stufe bestimmt auch die Zahl der Autos (12/18/26) und Passanten (20/34/52).

## Aufbau
| Datei | Inhalt |
|---|---|
| `src/config.js` | Stellwerte (Fahrzeugtypen, Verkehr, Qualität) |
| `src/cities/` | Profile und Startwerte für Neon Bay, Kronhafen und Sol Seco |
| `src/world.js`, `src/roadnet.js`, `src/places.js` | Stadt, Spurgraph und Ampeln, benannte Orte |
| `src/vehicles.js`, `src/player.js`, `src/sim.js` | Fahrphysik, Figur, Regeln, Spielzustand (ohne DOM/Grafik, 60 Hz) |
| `src/traffic.js`, `src/peds.js`, `src/life.js` | Verkehr und Passanten |
| `src/story/` | Ablauf der Geschichte, Zielarten, Rennen, Fahrzeugwechsel, Prüfen gespeicherter Daten |
| `src/content/` | Figuren, Missionen, Nebenaufgaben, Rennen, Sätze |
| `src/dialog.js`, `src/save.js` | Gespräche, Spielstände |
| `src/jobs.js` | Taxi-, Liefer- und Wüstenrenn-Aufträge |
| `src/ui/` | Porträts, Zielanzeige und Gespräche, Listen |
| `src/camera.js` | Kamerarechnung (ohne Grafik) |
| `src/view.js`, `citymesh.js`, `models.js`, `vehiclemodels.js`, `crowd.js`, `marks.js`, `environment.js`, `effects.js` | 3D-Szene |

## Prüfen
Die Logiktests laufen direkt mit Node.js. Die Browser- und Leistungstests benötigen zusätzlich `puppeteer-core` und Chrome (Variable `CHROME`).
```
npm run test:golden
npm run test:city
npm run test:city-golden            # feste Prüfsummen für Kronhafen und Sol Seco
npm run test:sign                 # Fassadenschilder in allen drei Städten
npm run test:citylife              # 30 Verkehrsminuten je zusätzliche Stadt
npm run test:jobs                  # 200 Fahrten plus Wüstenrennen
node tests/sim-test.mjs             # Stadt, Fahrphysik, Aussteigen, Kamera, Speicherstand
node tests/life-test.mjs            # Verkehr und Passanten, Dauerlauf 30 simulierte Minuten
node tests/save-test.mjs            # Spielstände, Export/Import, kaputte Daten, voller Speicher
node tests/story-test.mjs           # jeder Auftrag automatisch durchgespielt, Neuladen, Abbruch, Neustart (lange Laufzeit)
node tests/story-test.mjs m31 r2    # nur einzelne Aufträge
node tests/browser-test.mjs         # Bedienung, Layouts, offline (Fotos mit SHOT_DIR=<ordner>)
node tests/story-browser-test.mjs   # Gespräche, Listen, Speichern, Gamepad
node tests/sign-browser-test.mjs    # gerenderte Schilder, beide Seiten der Fahnenschilder
node tests/perf-test.mjs            # Zeichenaufrufe und Bildrate an der dichtesten Stelle
npm run update:sw                   # nach Änderungen
```
Die Browsertests verwenden `CHROME`, falls gesetzt; auf Replit wird sonst Chromium automatisch verwendet.
Für Tests gibt es den Zusatz `?test` in der Adresse (Lagen setzen, Aufträge starten, Messwerte).
Die Sign-Browserbilder lassen sich mit `SHOT_DIR=<ordner> npm run test:sign-browser` speichern.

three.js 0.160.0 (MIT) unter `vendor/`.
