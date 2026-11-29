# Funkel und der Klangwald: Stand

Schritt 1 "Bewegungsprobe" (nur dieser Schritt ist beauftragt). Stufe 1 wurde nicht begonnen. Nichts veröffentlicht.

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

## Offen
- Nicht geprüft: echtes Handy, echtes Gamepad, andere Browser als Chrome, Klang mit den Ohren
- Geschmackssache: Versteck 1 ist auch ohne Kistenziehen erreichbar (vom Zweig oder von der Kiste am Startplatz)
