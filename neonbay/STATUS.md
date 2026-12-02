# Neon Bay: Stand der Arbeit

Vorlage: `PLAN-NEON-BAY-STORY.md` (verbindlich). Ausbauplan: `AUSBAUPLAN.md`.

## Haupt-App und Städteausbau (01.12.2026)
- `NeonBay-Replit/` ist die Haupt-App. Replit startet den Ordner lokal mit `node NeonBay-Replit/server.js`; statisches Hosting veröffentlicht genau diesen Ordner, ohne Build-Schritt oder API.
- Neon Bay bleibt unverändert und trägt weiterhin die einzige Geschichte. Kronhafen und Sol Seco sind eigenständige Profile mit Fährenwechsel, eigenen Stadtständen und gemeinsamem Fortschritt je Speicherplatz.
- Kronhafen: zusammenhängende Straßen über zwei Brücken, vier Parks mit Teichen und Taxi-Verkehr.
- Sol Seco: Wüstenrand, Kakteen, Palmen, Wassertürme, Buggys und ein Wüstenrennen mit vier Kontrollpunkten.
- Taxi- und Lieferaufträge funktionieren in beiden Zusatzstädten. Neue Städte starten ohne separate Story.
- Stadtbilder: Kronhafen hat Backsteinzeilen, Feuertreppen, Art-déco-Türme, Sägezahnhallen und klassische Ladenschilder. Sol Seco hat Lehmhäuser, Mercado-Arkaden, Werkstätten, Ramadas und handgemalte Schilder; beide starten in ihrem prägenden Viertel.

## Fertig
- Phase 1: Stadt, zu Fuß, Fahren, Kamera, Minikarte.
- Verkehr (Ampeln, Vorfahrt, Ausweichen), Passanten, Figuren.
- Gespräche mit Porträts und Wahlen.
- Geschichte: Kapitel 1 bis 5 mit eigener Tageszeit und Wetter, 15 Hauptmissionen, 8 Nebenaufgaben, 5 Rennen und Raskos Wette, Vertrauen, drei Enden, Aufgabenliste.
- Fahrzeuge leihen und zurückgeben, gestohlene Wagen holen, vier eigene Fahrzeuge, Lackfarben.
- Speichern: drei Plätze, Autospeichern, Export/Import, Prüfung fremder Daten, Phase-1-Stände.
- Prüfbefunde: Kamera schwenkt an Wänden, Karosserie an Hausecken, Gamepad in Menüs, echter Kameratest.

## Prüfstand (01.12.2026)
| Prüfung | Ergebnis |
|---|---|
| golden-test (Neon-Bay-Welt) | bestanden; Prüfsumme unverändert |
| city-test (alle drei Stadtprofile, Speicher und Verbindung) | bestanden |
| city-golden-test (Kronhafen/Sol Seco) | bestanden; Kronhafen `5869f830…`, Sol Seco `c92bcdc7…` |
| Stadtarchitektur (Kronhafen/Sol Seco) | Backstein, Feuertreppen, Sägezahnhallen, Mercado-Arkaden und Werkstätten geprüft |
| city-life-test (30 simulierte Verkehrsminuten je Zusatzstadt) | Kronhafen 18,3 km/h; Sol Seco 19,8 km/h; keine Wandtreffer oder dauerhaften Staus |
| job-test (Taxi/Lieferung) | 200 automatisierte Fahrten bestanden |
| Wüstenrennen | vier Kontrollpunkte, Stadtbegrenzung, Speichern/Laden und Auszahlung geprüft |
| sim-test (Stadt, Fahren, Kamera, Ecken) | 65 von 65 |
| life-test (Verkehr, Passanten, 30 simulierte Minuten) | 27 von 27 |
| save-test | 37 von 37 |
| story-test (alle 28 Aufträge, Neuladen, Abbruch, Neustart) | 104 von 104 |
| Schild-Browsertest (alle Städte, beide Seiten der Fahnenschilder) | 17 von 17; Canvas-Projektionen sichtbar, keine Laufzeit- oder Ladefehler |
| Voller `browser-test`-Lauf | nach 300 s abgebrochen; „W läuft in Blickrichtung“ (0,32 m/700 ms), Aussteigen bei Tempo und Aufprallschaden schlugen in SwiftShader fehl |
| `story-browser-test` | nach 300 s beim Speichern/Neuladen hängen geblieben; Speicherbestätigungs-Assertion schlug fehl |
| `perf-test` | Chromium verwendet SwiftShader statt GPU; nach 16/147 Kamerapunkten manuell beendet, daher kein FPS-Wert |

## Schilderkorrektur (02.12.2026)
- Kronhafen und Sol Seco platzieren Fassadenschilder nur noch auf Gebäudeseiten mit aktiver angrenzender Straße.
- Die Schildbreite folgt der Wandlänge; Fahnenschilder sind wie in Neon Bay 1,15 m vor der Fassade befestigt.
- Fahnenschrift läuft lesbar entlang der hohen Schildseite; niedrige Gebäude begrenzen die Schildhöhe an der Dachkante.
- Die Schilder verwenden einen eigenen Zufallsstrom; Straßen, Gebäude, Inventar und Kollisionen bleiben gegenüber dem Stand vor der Korrektur bitgleich.
- Historische → korrigierte Prüfsumme (vorheriger Git-Stand 26ad0cb): Kronhafen `de8db415db55acf741ac97dcec2bbf5393c3e8ca23b1fe8f107ddfab780426dd` → `5869f8300409eecebe9479ae5fca1262d637047d9cb2a190a99f6a1d5c803a9c`; Sol Seco `5db2c283cdd7007236ed6e01f703798e380fdf493006fda94c9bc628c290698d` → `c92bcdc76abd57b3ab44bc172af472fe388e9013be10e7c1ec3e74bbcfd1e403`. Geändert wurden nur Schilder.
- `tests/sign-test.mjs` prüft Straßenlage, Wandbreite, Gebäudekollisionen, Dachhöhe und die Höhe der Fahnenschilder.
- `tests/sign-browser-test.mjs` prüft die gerenderte Leinwand in allen Städten und beide sichtbaren Seiten der Fahnenschilder.
- Vierzehn Screenshots liegen als QA-Ausgabe unter `generated-artifacts/sign-qa/` und werden nicht mit veröffentlicht.
- Der Leistungstest nutzt den Nix-Chromium-Pfad und prüft Kamerapunkte in kleinen Batches; echte FPS-Messung benötigt Hardwarebeschleunigung.

## Static Deployment
- `.replit` ist auf `deploymentTarget = "static"` und `publicDir = "NeonBay-Replit"` eingestellt.
- `sw.js` wurde nach den App-Änderungen aktualisiert. Der Server dient weiterhin nur der lokalen Vorschau; die veröffentlichte App benötigt keinen Backend-Prozess.

## Handy: Auftragstext (30.11.)
- Am Touchgerät verschwindet der Auftragstext nach 6 s; Karte, Weg und Zielmarke bleiben. Zeit, Balken und Renn-Platz bleiben klein sichtbar.
- Er erscheint wieder bei neuem Ziel oder Fortschritt und beim Antippen der Karte. Am Rechner unverändert.
- story-browser-test 133/133, browser-test 88/88

## Abweichungen vom Drehbuch
- Kein Motorrad; Kapitel 4 schaltet den Kleinwagen „Pfiffikus“ frei (im Drehbuch als Ersatz vorgesehen).
- 1.1: Greta wartet beim ersten Treffen an der Promenade neben dem Start, danach steht sie am Hafenbüro.
- Kapitel 1 bis 5 wurden in einem gemeinsamen Commit eingecheckt, nicht je Kapitel.

## Bekannte Grenzen
- Ziele mit fahrenden Beteiligten beginnen nach dem Neuladen am Anfang des Ziels.
- An Hausecken taucht die Karosserie im ungünstigsten Fall noch rund 13 cm ein (vorher bis rund 40 cm). Eine strenge Sperre ließ Wagen hängen bleiben.
- Verkehrsautos folgen Spuren; ein weit abseits gestoßener Wagen wird nach etwa 20 s aus dem Spiel genommen, wenn er mehr als 22 m entfernt ist.
- Aufgaben-Fahrzeuge schieben im Weg stehenden Verkehr beiseite.
- Kein Mensch hat die Geschichte bisher im Browser durchgespielt (nur der automatische Spieler in der Logik).

## Entscheidungen
- Die Figuren und Orte folgen dem Drehbuch; alle Namen sind erfunden.
- Nebendialoge, die das Drehbuch nicht vorgibt, sind im gleichen Ton ergänzt.
- Rennen sperren die Straßen (kein Verkehr).
