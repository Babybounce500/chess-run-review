# Neon Gridiron

Straßen-Football im Browser: vier gegen vier, gegen den Computer oder gegen einen Freund.

## Regeln
- Jede Seite hat zwei Angriffsserien. Vier Versuche für 11 m.
- Punkte: Touchdown 6, danach Zusatzversuch: Extrapunkt-Tritt (1) oder ein Spielzug von 4 m vor der Endzone (2). Feldtor 3 (in jedem Versuch wählbar, bis 31 m zu den Stangen). Safety 2 für die Abwehr, die danach von weiter vorn angreift.
- Nach Fehlschuss, Abfangen oder viertem Versuch greift die andere Seite vom Startpunkt an. Rückläufe der Abwehr nach einem Abfangen (auch beim Zusatzversuch) gibt es nicht; Punts, Anstöße, Strafen und geblockte Tritte ebenfalls nicht.
- Spielende: vorzeitig erst, wenn der Rückstand mit höchstens 8 Punkten je eigener Serie (plus Safety-Chancen) nicht mehr aufzuholen ist. Gleichstand: bis zu drei Verlängerungen, danach zählt der Raumgewinn. Nach 270 Spielsekunden endet die Partie mit der laufenden Serie.
- Vor jedem Versuch verdeckte Wahl: sieben Spielzüge oder Tritt im Angriff, drei Aufstellungen in der Abwehr. Die Karte einmal antippen zeigt die Vorschau, „Festlegen“ oder ein zweites Antippen übernimmt.
- Pässe: ein Vorwärtspass je Spielzug, nur von hinter der Linie. Rückwürfe gehen nur nach hinten; wird einer nicht gefangen, ist der Ball dort tot, wo er herunterkommt. Wer im Weg steht, lenkt den Ball ab oder fängt ihn.

## Trickspielzüge
- **Flohtrick:** Übergabe an den Läufer, Rückwurf zum Quarterback, dann ein tiefer Pass.
- **Doppelwurf:** Rückwurf auf den linken Empfänger, dieser wirft nach vorn, auch auf den Quarterback.
- **Haken-Leiter:** Kurzer Haken; nach dem Fang läuft ein Mitspieler schräg hinterher, ABSPIEL legt auf ihn zurück.

## Kicken
Zweimal drücken: erst die Richtung stoppen, dann die Kraft. Das grüne Feld zeigt, was ohne Wind reicht; der Wind versetzt den Ball seitlich, zu viel Kraft verzieht. Ohne Druck wird nach 5 s getreten. Die Abwehr schaut zu.

## Steuerung
| | Angriff | Abwehr |
|---|---|---|
| Handy | Stick links, Knöpfe rechts (SNAP, PASS 1 bis 3, SPRINT; beim Laufen HAKEN, STOSS, ABSPIEL; beim Kick TRITT), Empfänger antippen | Stick, HECHT, WECHSEL, BALL!, SPRINT |
| Tastatur | WASD oder Pfeile, Leertaste/J/1, K/E/2, L/Q/3 (beim Laufen L = Abspiel), Shift Sprint, Zifferntasten 1 bis 8 wählen die Karte | wie Angriff |
| Gamepad | Stick, A, B, X (beim Laufen X = Abspiel), rechter Trigger | wie Angriff |

Passen: kurz drücken wirft flach, halten wirft hoch.

## Online
„Freund herausfordern“, Link verschicken, Antwort-Code einfügen. Die Verbindung läuft direkt zwischen den Browsern, der Gastgeber rechnet das Spiel.
Ohne Ersatzserver kann sie in strengen Netzen scheitern. Kein Betrugsschutz; ein veränderter Gastgeber könnte die Wahl des Gasts sehen.

## Entwickeln
```
npm start            # http://localhost:5000
npm run test:sim
npm install && npm run test:browser && npm run test:online     # braucht Chrome (Variable CHROME)
npm run update:sw    # nach Änderungen an Spieldateien
```
Stellwerte in `src/config.js`, Logik in `src/sim.js` (ohne Grafik), Szene in `src/view.js`, gemeinsamer Baukasten in `src/kit/`.

## Lizenzen
three.js 0.160.0 (MIT) unter `vendor/`. Figuren, Texturen und Töne werden im Code erzeugt.

## Playoffs

Menü „Playoffs & Finale“: acht erfundene Teams, Viertelfinale, Halbfinale, Gitterpokal-Finale (drei Angriffsserien je Seite). Test: `node tests/playoffs-test.mjs`.
