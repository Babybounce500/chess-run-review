# Stand Ausbau (nach Rückmeldung vom 28.11.2026)

## Erledigt
- 1 Abwehr: DRUCK halten (selbsttätig anlaufen, torseitig bleiben, stochern), Antippen = Stochern, 2. MANN (L / Gamepad X), Grätsche getrennt.
- 2 Passhilfe voll / halb / aus mit Markierung des Empfängers.
- 3 Torwiederholungen (zwei Winkel, überspringbar, „Tore ansehen“; Halbzeit bleibt stehen bis „Weiter“).
- 4 Prüfbefunde: eigener Standard immer frei sichtbar, Torwart und Fernschüsse nachgestellt, gespielter Angreifer mit Zielwerten je Stufe, Zweikampftest von hinten führt wirklich aus, Endstatistik sofort gefüllt.
- Weltturnier mit 32 Ländern, Verlängerung, Elfmeterschießen, Speichern, Kader-Editor.
- Aufhübschen: Hauptmenü, Einlauf mit Aufstellungen, Torjubel, Anzeige mit Flaggen, Spieler des Spiels, Rückennummern, Flutlichtschein, Fanblöcke, Netzwellen, Ballspur, Rasenfetzen, weiche Schatten, Rückmeldungen mit Vibration.

## Prüfstand 29.11.2026 (alles bestanden)
- `sim-test` 133, `cup-test` 39, `human-test` 31, `match-test` 39 (500 Spiele: keine Hänger, 2,90 Tore je Spiel, Passquote 72,7 %, größtes Paket 972 Byte), `browser-test` 204 (headless, Intel HD 5500: 60 Bilder/s, 27 bis 28 Zeichenaufrufe).

## Offen
- Nichts aus dem Auftrag.

## Nicht geprüft
- Echte Handys, echtes Gamepad, Ton hörbar.
- 2. MANN per Taste L, Gamepad X und Fingerknopf nur in der Logik getestet, im Browser nicht gedrückt.
- Elfmeter als Torwart im Browser (nur Logiktest); ein ganzes Turnier mit selbst gespielten Spielen in voller Länge.

## Bekannte Schwächen
- Hochkant (320 breit) liegt der Knopf 2. MANN über dem rechten Spielfeldrand; bei Abwehraktionen dort kann er den Ball verdecken.
- Nah vor dem Tor ohne Gegenspieler trifft man auch auf schwer noch in etwa 4 von 10 Versuchen (bis 12 m etwa 6 von 10).
- Pässe: beim gewollten Mann kommt auch mit voller Hilfe nur knapp jeder zweite an (30 Grad Streuung); viele Wege sind zugestellt.
- Starke Länder gewinnen berechnete Turniere sehr oft (beste 8 etwa 88 %).
- Spielernamen sind frei erfunden und von Hand auf Ähnlichkeit durchgesehen, aber nicht gegen eine Spielerdatenbank geprüft.

## Bewusst weggelassen
- Spielertunnel beim Einlauf (die Reihen laufen nur über das Feld).
- Auswechslungen: Kader haben genau elf Spieler.
- Neue Figurenmodelle: Körperform unverändert; neu sind Rückennummern, Ärmel in Zweitfarbe und die Stocherbewegung.

## Entscheidungen
- Taste für den zweiten Mann: L (der Baukasten kennt L; 2. MANN gilt nur ohne Ball).
- Eine seit der Abwehr gehaltene DRUCK-Taste lädt keinen Pass, bis sie losgelassen wurde.
- Der Computer verteidigt wie bisher; nur geführte Spieler (und deren zweiter Mann) stochern.
- Torjubel 4 s, dann Wiederholung, dann Anstoß (Torpause 5,2 statt 3,2 s).
- Spielminute in Einblendungen wie auf der Uhr (1 bis 6 bei zweimal drei Minuten).
- Halbzeittafel wartet auf „Weiter“ (nur gegen den Computer).
- Turnier: Verlängerung je ein Drittel der Halbzeitlänge; Abbruch eines laufenden Spiels zählt nicht.
- Flaggen vereinfacht (Wappen und Schriftzüge nur angedeutet oder weggelassen).

## Messwerte
Skript: `node tools/measure-human.mjs` (gespielte Eingaben, 0,2 s Reaktionszeit). Vorher = Stand c5f4a92. Zielwerte in `tests/human-test.mjs`.

| Messung | vorher | nachher |
|---|---|---|
| Ballgewinn im Spiel in 10 s, DRUCK halten (normal) | 58,5 %, Median 4,7 s | 89,3 %, 3,5 s |
| 1 gegen 1: Gegner läuft geradeaus / weicht aus | 45 % / 25 % | 75 % / 59 % |
| Pass (Stickstreuung 30 Grad): kommt an | 76,1 % | 81,3 % |
| beim gewollten Mann | 38,1 % | 46,7 bis 48,8 % |
| Allein vor Torwart, schwer, 8-12 m / 12-17 m | 67 % / 51 % | etwa 61 % / 37 % |
| Fernschuss 25-32 m, allein, alle Stufen | 27 % | 1 bis 8 % |
