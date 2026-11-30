# Neon Bay: Stand der Arbeit

Vorlage: `../PLAN-NEON-BAY-STORY.md` (verbindlich).

## Fertig
- Phase 1: Stadt, zu Fuß, Fahren, Kamera, Minikarte.
- Verkehr (Ampeln, Vorfahrt, Ausweichen), Passanten, Figuren.
- Gespräche mit Porträts und Wahlen.
- Geschichte: Kapitel 1 bis 5 mit eigener Tageszeit und Wetter, 15 Hauptmissionen, 8 Nebenaufgaben, 5 Rennen und Raskos Wette, Vertrauen, drei Enden, Aufgabenliste.
- Fahrzeuge leihen und zurückgeben, gestohlene Wagen holen, vier eigene Fahrzeuge, Lackfarben.
- Speichern: drei Plätze, Autospeichern, Export/Import, Prüfung fremder Daten, Phase-1-Stände.
- Prüfbefunde: Kamera schwenkt an Wänden, Karosserie an Hausecken, Gamepad in Menüs, echter Kameratest.

## Prüfstand (29.11.2026)
| Prüfung | Ergebnis |
|---|---|
| sim-test (Stadt, Fahren, Kamera, Ecken) | 65 von 65 |
| life-test (Verkehr, Passanten, 30 simulierte Minuten) | 27 von 27 |
| save-test | 37 von 37 |
| story-test (alle 28 Aufträge, Neuladen, Abbruch, Neustart) | 104 von 104 |
| browser-test | 88 von 88 |
| story-browser-test | 117 von 117 |
| perf-test (Intel HD 5500) | 32 von 32 |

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
