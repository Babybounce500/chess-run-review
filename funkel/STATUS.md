# Funkel und der Klangwald: Stand

**29.11.2026: Rückweg von der Insel und hellere Stufe Hoch veröffentlicht.** Browser-Test 98/98, Leistungstest 9/9.

Schritt 1 "Bewegungsprobe" (nur dieser Schritt ist beauftragt). Stufe 1 wurde nicht begonnen. Auf Wunsch des Nutzers veröffentlicht, zuletzt am 29.11.2026.

## Erledigt
- Spiellogik ohne Browser (src/sim), Raum als Daten
- Darstellung mit Babylon.js 9.5.0, Qualität Niedrig/Mittel/Hoch/Auto
- Oberfläche, Tastatur/Gamepad/Finger, Töne nur bei Ereignissen, Server, Offline-Speicher
- Logik-Tests: 43 von 43 bestanden
- Browser-Test: 93 von 93 bestanden (28.11., 21:40)
- LICENSES.md, README.md
- Leistungstest: 9 von 9 bestanden (28.11., 21:45)

## Leistung (Intel HD 5500, 1280x720, ganzer Durchlauf, Begrenzung 60 Bilder/s)
| Stufe | Mittel | schlechteste 5 s | Bilder über 33 ms | Auflösung | CPU ms | GPU ms |
|---|---|---|---|---|---|---|
| Niedrig | 60,0 | 60,0 | 0 | 844x475 | 3,0 | 1,4 |
| Mittel | 59,8 | 59,2 | 5 | 1280x720 | 5,9 | 6,4 |
| Hoch | 59,0 | 54,2 | 16 | 1280x720 | 10,0 | 9,2 |
| Auto (Mittel, dann Hoch) | 58,8 | 52,8 | 10 | 1280x720 | 9,2 | 8,5 |

Frühere Messung bei zu 100 % ausgelastetem Rechner (vor dem Feinschliff): Mittel 45,8, schlechteste
5 s 29,6 (Prüfung damals nicht bestanden). Die neuen Zahlen entstanden bei geringerer Last; welcher
Anteil auf den Feinschliff entfällt, ist nicht getrennt gemessen. Unter hoher Fremdlast kann es ruckeln.

## Nachbesserung 29.11.2026 (nach Rückmeldung: "komme nicht weiter")
- Gehaltener Arm greift Ringe in der Luft, auch den nächsten nach dem Absprung (nicht den eben losgelassenen)
- Hinweise für Rindenschacht und Ringe berichtigt
- Wegweiser am Bildrand zum nächsten fehlenden Samen (abschaltbar), Menüpunkt "Zum fehlenden Samen" (zählt dann nicht als Bestzeit)
- Geschafft mit 26 Klangsamen; die drei Verstecke sind Zugabe. Ergebnistafel erscheint nach der Landung
- Logik-Tests 54 von 54, Browser-Test 98 von 98, Leistungstest 9 von 9

## Offen
- Der Wegweiser zeigt Luftlinie, nicht den Weg
- Ob alle Abschnitte rückwärts begehbar sind, ist nicht vollständig geprüft (dafür gibt es die Reise zum Samen)
- Weiterhin nur ein Raum ohne Gegner
- Nicht geprüft: echtes Handy, echtes Gamepad, andere Browser als Chrome, Klang mit den Ohren
- Geschmackssache: Versteck 1 ist auch ohne Kistenziehen erreichbar (vom Zweig oder von der Kiste am Startplatz)
