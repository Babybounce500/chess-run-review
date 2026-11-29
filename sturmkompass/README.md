# Sturmkompass (Prototyp)

Segeln, handeln und Seegefechte im Browser. Kapitän Joris Windt, Brigg „Morgenstern“.

## Steuerung
| Aktion | Handy | Tastatur | Gamepad |
|---|---|---|---|
| Ruder | ◀ ▶ halten | A / D | linker Stick |
| Segel setzen, reffen | Segel + / − | W / S | Steuerkreuz hoch / runter |
| Breitseite Backbord / Steuerbord | Knöpfe | Q / Leertaste | X / A |
| Hafen anlaufen | Knopf | E | Y |
| Kamera | Kamera-Knopf | C, Maus ziehen | |

## Regeln
- Am schnellsten bei halbem Wind, gegen den Wind fast kein Vortrieb. Wer in Luv steht, lädt schneller.
- Zwei Häfen mit eigenen Preisen: Gewürze günstig in Sonnenbucht, Eisenholz günstig in Schattenriff. Im Hafenbereich wird nicht geschossen.
- Ein geschlagener Gegner bittet um Gnade: verschonen (Ruf, Verbündeter) oder versenken (Beute).
- Sinkt dein Schiff, startest du in Sonnenbucht mit halbem Gold und ohne Fracht.
- Gespeichert wird im Browser.

## Stand
Prototyp: eine Gegnerart, drei Waren, keine Munitionsarten, kein Entern, keine Geschichte, kein Ton.

## Starten und testen
Über einen Webserver öffnen (Doppelklick auf die Datei lädt die 3D-Bibliothek nicht).
Test: `node tests/smoke-test.cjs` (puppeteer-core im NODE_PATH, Chrome).

## Fremde Bestandteile
- three.js 0.160.0 (MIT), `vendor/`
- `tailwind.css`: einmal mit Tailwind CSS (MIT) erzeugte Regeln
- Erster Entwurf mit einem KI-Assistenten erstellt, danach überarbeitet.

## Säbelduell

Enterkampf gegen angeschlagene Gegner (Knopf oder B) und Fechtboden zum Üben. Parade HOCH (W), Parade MITTE (S), Ausweichen (Leertaste), Hieb (J), Wuchthieb (U); am Handy Knöpfe, am Gamepad Tasten.
Tests: `node tests/duel-test.mjs` (Logik) und `node tests/duel-browser-test.cjs` (Browser).
