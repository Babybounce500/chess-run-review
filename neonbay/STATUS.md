# Neon Bay: Stand der Arbeit

Vorlagen: `PLAN-NEON-BAY-STORY.md` (Kapitel 1 bis 5), `DREHBUCH-STAEDTE.md` (Kapitel 6 bis 11), Logik in `AUSBAUPLAN-STORY.md`.

## Stand (02.12.2026): Geschichte über drei Städte
- **Neon Bay** (Kapitel 1 bis 5, unverändert) plus die Brücke **m60 „Die Fahrkarte“**: Greta, Nia und Fiete verabschieden Juno; die Reise nach Kronhafen beginnt von selbst.
- **Kronhafen** (Kapitel 6 bis 8): m61 bis m83 und die Brücke m90, 6 Nebenaufgaben (kn1 bis kn6), Rennen kr1 bis kr3 und das Brückenrennen der Gelben Linie. Figuren: Dora, Voigt, Emil, Brix, Tim, Kern, Brandt, Baumgart, zwei Fahrgäste.
- **Sol Seco** (Kapitel 9 bis 11): m91 bis m113, 6 Nebenaufgaben (so1 bis so6), Rennen sr1 bis sr3 und das Mercado-Rennen. Figuren: Pilar, Chuy, Vale, Dario, Dray, Marlow; Malik und Nia reisen mit.
- Bögen: Kronhafen beginnt, wenn alle 15 Missionen von Neon Bay und m60 erledigt sind; Sol Seco beginnt nach m90. Vorher sind die Städte frei befahrbar (Taxi, Lieferungen). Nebenaufgaben und Rennen sind nie Pflicht.
- **Verzweigungen** aus Neon Bay (nur aus dem Spielstand): Ende 1/2/3 (Startvertrauen 30/40/50, Veil auf der Flucht oder per Video), Rasko (Respekt: Hilfsfahrer, Spott: dritter Verfolger), Hendrik oder Yusuf prüfen die Bücher, Nias Loyalität (sendet live oder Voigt überzeugt), Fietes Boje (Zusatzszene bei Pilar), Wahlen in Kronhafen (m63, m72) und Sol Seco (m102).
- **Rennwagen:** Bei Rennen wählt man Brandung GT, Kontor 300 bzw. Strandfloh oder den eigenen Wagen; der Veranstalter stellt ihn, danach steht der eigene bereit. Gold im Brückenpokal schaltet das Taxi „Kontor 300“ frei, Gold im Wüstenpokal den Buggy; Lacke Kupfer, Dünengold 2, Wachtgold; Erinnerungsstücke Messingschlüssel und Sandglas.
- **Reise-Sequenz** (Fähre oder Bus, 6 s, überspringbar, bei reduzierter Bewegung nur eine Einblendung) und Einblendung in der Zielstadt. Brückenmissionen lösen die Reise selbst aus und das Spiel läuft in der Zielstadt ohne Menü weiter.
- **Fahrgäste:** Freie Taxiaufträge in Kronhafen zeigen einen wartenden Fahrgast; Dora und Chuy vermitteln Aufträge.
- Abspann nach m113 mit Rückblick (Hauptmissionen je Stadt, Nebenaufgaben, Medaillen) und **Freie Fahrt Plus**.
- **Läden (05.12.2026):** 9 Läden in den drei Städten (Eisdiele, Werkstätten, Kiosk, Zeitungsstand, Kantine, Mercado). Tür in der Nähe zeigt „betreten“, solange keine Aufgabe oder kein Auftrag läuft. Waren: Reparatur, Lack, Spende an die Wacht (Vertrauen), 18 Postkarten fürs Sammelalbum (vollständig: 300 Geld und Erinnerungsstück). Tests: shops-test (37), shops-browser-test (21). Grenze: Läden sind Panels, keine begehbaren Innenräume.
- **Junos Wohnung (06.12.2026):** Eine Tür je Stadt (Neon Bay bei -20/190, Kronhafen, Sol Seco), nur ohne Aufgabe/Auftrag. Erster Schlüssel 500 Geld, Zweitwohnung 300 (Hausrat reist per Fähre mit, gleiche Möbel). Innenszene in `src/home/` (eigene Three.js-Szene über dem Spiel, Außenwelt eingefroren und unverändert): 3 Wohnungsstufen (Einzimmer 6×5, Zwei Zimmer 7×5,5, Dachloft 8,5×6,5), 16 feste Plätze, 13 Möbelsorten mit je 3 Stufen (Katalog `catalog.js`), Kauf und Aufrüsten über Tafel oder Wohnungsmappe (Tischchen an der Tür). Nutzen: Schlafen (Spielstand sichern, Wagen 20/35/50 heiler je Bettstufe), Computer öffnet die Aufgabenliste, Trophäenwand (Medaillen, Pokale je Bogen und Album, Erinnerungsstücke, Aufgabenzähler), Pinnwand (echte Postkarten), Garagenbrett (Fuhrpark). Spielstand: `story.home { has, level, keys, items }`, streng geprüft, alte Stände laden. Tests: home-test (107), home-browser-test. Grenzen: kein Ton in der Wohnung außer Türgeräusch, Möbel stehen nur auf festen Plätzen, keine Besucher.
- **Schwierigkeit und Minispiele (06.12.2026):** Rennen werden von Stadt zu Stadt härter (Gegnertempo x1,04 / 1,12 / 1,22, Kurventempo, Beschleunigung, Gummiband, engere Zeitlimits, mehr Gegner, Gold in Kronhafen und Sol Seco nur mit Zeitvorgabe, Preisgeld x1,1 / 1,3 / 1,6; Tabelle `DIFFICULTY` in `src/story/race.js`). Fehler behoben: Tore und Ziel langer Rennen rutschten nach vorn (Suchfenster 340 m). Verfolgung, Abhängen, Geleit und Zeitlimits in Kronhafen und Sol Seco gestaffelt härter (Faktoren am Kopf von `kronhafen.js` und `solseco.js`), Neon Bay unverändert. Fairness: kein Suchgebiet über 120 m Durchmesser, alle Zeitlimits schaffbar (so6 war zu Fuß unmöglich; `tests/fairness-test.mjs`). **Fünf neue Ziel-Arten** in `steps.js`: slalom, timing, photo, collect, memory; zehn wiederholbare Nebenaufgaben kn7 bis kn11 und so7 bis so11 (`mini: true`, Bestzeit und Medaille wie bei Rennen). Tests: fairness-test, race-balance-test, minigames-test.
- Spielstand Fassung 5: `story.endings`, `arcTrust`, `unlocked`, `next`; Fassungen 1 bis 4 laden unverändert; neue Felder werden streng geprüft.

## Prüfstand (02.12.2026, alles auf dem Entwicklungsrechner mit echter Grafikkarte)
| Prüfung | Ergebnis |
|---|---|
| golden-test (Neon-Bay-Welt), city-golden-test | bestanden, Prüfsummen unverändert (`5e1d72dd…`, `5869f830…`, `c92bcdc7…`) |
| anchor-test (Orte, Erreichbarkeit, Abstand mehrerer Orte eines Schritts) | 18 von 18 |
| branch-test (24 Kombinationen, Bögen, Speicherprüfung) | 134 von 134 |
| dialog-test (Zeilen höchstens 96 Zeichen, Sprecher, Namen, Wahlen im Speicher) | 9 von 9 |
| story-test (Neon Bay mit m60: alle 29 Aufgaben, Neuladen, Abbruch, Neustart) | alle bestanden |
| story-cities-test Sol Seco (beide Durchgänge, Neuladen, Abbruch) | 126 von 126 |
| story-cities-test Kronhafen (beide Durchgänge, Neuladen, Abbruch) | siehe unten |
| sim 65, life 27, save 37, job 200 Fahrten, city, city-life, sign | bestanden |
| Browser: browser-test, story-browser-test, sign-browser, travel-browser, story-travel-browser | siehe unten |

## Abweichungen vom Drehbuch
- m71 ist das **Brückenrennen** (Rennen mit Wagenwahl, dann Emil im Trubel fahren, dann Kerns Wagen abhängen) statt einer reinen Verfolgung.
- m82 vergibt Dora (Emil ist keine stehende Figur); Veils Videoanruf ist ein Gespräch.
- Lieferungen in Sol Seco zeigen keine sichtbare Kiste; Fahrgäste gibt es nur im freien Taxi.
- Die Drift-Nebenaufgabe in Sol Seco ist eine Staubfahrt über vier Ecken (der automatische Spieler kennt nur ein Driftgebiet in Neon Bay).
- m111 sammelt vier Unterstützer (Dario, Vale, Chuy, Nia) statt fünf; Maliks Besuch folgt immer.
- Die Reise hat keinen Ton.
- Kapitel 4: kein Motorrad, Kleinwagen „Pfiffikus“ (wie bisher).

## Bekannte Grenzen
- Ziele mit fahrenden Beteiligten beginnen nach dem Neuladen am Anfang des Ziels.
- Fahrgäste im freien Taxi stehen nach dem Neuladen eines laufenden Auftrags nicht mehr am Straßenrand (der Auftrag läuft weiter).
- An Hausecken taucht die Karosserie im ungünstigsten Fall noch rund 13 cm ein.
- Kein Mensch hat die gesamte Geschichte im Browser durchgespielt; getestet ist sie mit dem automatischen Spieler (Eingaben wie ein Mensch), einzelnen Browserabläufen und Bildern.
- Das Replit hat keine Grafikkarte: Die Browser- und Leistungstests laufen dort nicht belastbar, auf einem Rechner mit Grafikkarte schon.

## Entscheidungen
- Alle Namen sind erfunden. Gewalt bleibt comicartig, niemand wird verletzt oder überfahren.
- Orte der Geschichte stehen als „@Anker“ in den Stadtprofilen (`src/cities/*.js`), nicht als Koordinaten im Inhalt.
- Hauptmissionen heißen `m..` (die Engine erkennt sie am Buchstaben), Nebenaufgaben `kn..` und `so..`, Rennen `kr..` und `sr..`.
- Nach Änderungen an Dateien: `npm run update:sw`.
