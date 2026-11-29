# Review der alten Version

## Was im Export steckt

- Das Rennspiel ist **allein `index.html`** (1027 Zeilen, „… Racer — Grid Circuit“, mit Markenname im Titel): eine ovale
  Strecke, 3 Gegner, 3 Runden, three.js.
- `script.js` ist leer, `style.css` und `replit.md` gehören zu einer anderen Seite (Steuer-Erklärseite),
  `index.html` bindet beides nicht ein.
- `1agames/` und `MINI-GAMES.html` sind eine Sammlung anderer Minispiele, kein Teil des Rennspiels.

Gemessen wurde mit einer **eigenen Nachbildung der Fahrformeln** in Node (60 Schritte/s); der alte Code
wurde nicht ausgeführt. Angaben zum Bildschirmaufbau und zu Zeichenobjekten sind aus dem Quelltext
berechnet, nicht im Browser gemessen.

## Fehler

| # | Schwere | Stelle (index.html) | Befund |
|---|---------|---------------------|--------|
| 1 | hoch | 185-190, 532-533 | Boost ist unbegrenzt (kein Vorrat) und passt durch jede Kurve. Nachgemessen: Dauer-Gas+Boost braucht 22,4 s für 3 Runden, der schnellste Gegner 36,6 s. |
| 2 | hoch | 479-481 | Auch **ohne** Boost gewinnt stumpfes Dauer-Gas: 32,7 s gegen 36,6 / 39,6 / 42,2 s, null Wandberührungen. Das Rennen ist nicht verlierbar. |
| 3 | hoch | 452-472 | Die Lichtspur ist reine Zierde: keine Kollision, kein Einfluss auf das Rennen. |
| 4 | mittel | 464-467 | Spurlänge zählt Bilder statt Sekunden: 5,3 s bei 30 fps, 1,1 s bei 144 fps. |
| 5 | mittel | 258-261, 321-322 | Kollision (Ellipsen 84/64 und 58/40) und sichtbare Wände (87/67, 55/37) passen nicht: man prallt rund 2,9 Einheiten **vor** der Wand ab. |
| 6 | mittel | 567/569 und 931 | Das Boost-Leuchten wird im selben Bild von `updateAmbient` überschrieben und ist nie zu sehen. |
| 7 | mittel | 553 | Boost loslassen mit gehaltenem Gas springt in einem Bild von 50 auf 33 (`Math.min`), rund 95 km/h weg. |
| 8 | mittel | 53-57, 157 | Handy: Minikarte (150×120, unten rechts) und Gas/Bremse/Boost (unten rechts, darüber) überlappen vollständig. |
| 9 | mittel | 148-168 | Touch-Knöpfe ohne `touchcancel`: ein abgebrochener Finger lässt Gas/Lenkung hängen. Kein Lösen bei Fensterwechsel (522-526). |
| 10 | mittel | 708, 811, 943 | Rundenzeit läuft über `Date.now()`, die Simulation über begrenztes `dt`: bei Tabwechsel oder unter 20 fps stimmen Zeit und Fahrt nicht überein. Keine Pause. |
| 11 | mittel | 173 | three.js kommt von unpkg.com; ohne Netz bleibt der Bildschirm schwarz. |
| 12 | mittel | 226-239, 300-318, 442 | Leistung: rund 730 einzelne Zeichenobjekte (534 allein für die Wände) plus Schattendurchlauf, 11 Punktlichter mit PBR-Material, 2048er Schatten. Für eine Intel HD 5500 viel zu teuer; Instancing fehlt. |
| 13 | niedrig | 792-794 | Platzierung nur in Achteln einer Runde; Gleichstand zählt immer für den Spieler. |
| 14 | niedrig | 970 | Ausrollen nach dem Ziel ist bildratenabhängig (`speed *= 0.985`). Gegner bleiben stehen. |
| 15 | niedrig | 549 | Lenken dreht den Wagen auch im Stand; rückwärts nicht umgekehrt. |
| 16 | niedrig | 524 | `e.key` wird gegen `'Space'` geprüft (der Wert wäre `' '`). |
| 17 | niedrig | 782-783 | Toter Code in der Kamera. |

Es fehlen außerdem: Menü, Pause, Ton, Speichern, Auswahl, mehr als eine Strecke, jedes Abenteuer-Element.

## Übernehmenswert

- Die Farbsprache: fast schwarzer Grund, Gitterboden, Cyan außen, Violett innen, Gegner in Magenta,
  Orange und Grün.
- Wände als dunkler Körper mit leuchtender Ober- und Unterkante (liest sich bei Tempo sehr gut).
- Der Aufbau der Anzeige (Runde, Zeit/Bestzeit, Position, Tempo) und der große Countdown.
- Die Gegnernamen als Idee, Rivalen mit Namen zu führen.

**Fazit:** Eine hübsche Grafikskizze, aber noch kein Spiel: ohne Herausforderung, die namensgebende Spur
ohne Funktion, auf dem Handy verdeckt. Die Neufassung wird deshalb von Grund auf neu gebaut und
übernimmt nur Stil und Anzeigenidee, weder Namen noch Marken.
