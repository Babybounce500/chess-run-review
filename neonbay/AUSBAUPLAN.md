# Neon Bay: Ausbauplan für weitere Städte

Ziel: Neon Bay bekommt weitere Städte, die man mit der Fähre erreicht. Immer nur **eine** Stadt ist geladen.
Die vorhandene Geschichte und alte Spielstände bleiben unverändert.

## Umsetzungsstand

Die Phasen 0–6 sind implementiert: drei Stadtprofile, Fährenwechsel mit getrennten Stadtständen, gemeinsame Werte je Speicherplatz, Taxi-/Lieferaufträge und ein Wüstenrennen. Die bisherige Neon-Bay-Welt bleibt durch den Golden-Test geschützt. Eine eigene Geschichte für Kronhafen oder Sol Seco (Phase 7) bleibt ausdrücklich auf Wunsch.

Vorlage/Abfolge: erst `README.md`, `STATUS.md` und `replit.md` lesen.

---

## 0. Regeln für alle Phasen

1. **Neon Bay bleibt bitgleich.** `createWorld(SEED)` muss nach jedem Schritt exakt dieselbe Welt liefern. Spielstände speichern Positionen; verschiebt sich ein Haus, steht ein gespeicherter Wagen in der Wand.
2. Keine echten Marken-, Spiel-, Stadtteil- oder Personennamen. Eigene Namen: „Kronhafen“, „Sol Seco“.
3. Keine externen Dateien zur Laufzeit; Bilder entstehen im Code.
4. Gewalt comicartig, niemand wird überfahren. Kein Dauergeräusch.
5. Logik ohne DOM (`world.js`, `sim.js`, `traffic.js` …) bleibt von Grafik getrennt; Zufall nur aus dem Startwert.
6. Die Welt ist flach. **Keine Steigungen** in diesem Plan.
7. Nach neuen oder entfernten Dateien: `npm run update:sw`.
8. Eine Phase gilt erst als fertig, wenn ihre Abnahme erfüllt ist. Tests werden nicht abgeschwächt, damit sie grün werden.

---

## 1. Wo die eine Stadt heute fest verdrahtet ist

| Datei | Was fest ist |
|---|---|
| `src/config.js` | `SEED`, `MAP` (Rand, Meer, Hafen, Steg, Strand), `CITY` (8×7 Straßen, Breiten, Zusammenlegungen, geparkte Autos), `TRAFFIC.types` |
| `src/world.js` | `SIGN_NAMES`, `PALETTES`, Gebietsregeln in `buildBlocks` (Koordinatenschwellen), Gebäudehöhen in `makeBuilding`, Grundstücksgrößen in `fillLots`, Wasser/Rand, Promenade, Kioske, Container, Kran, Poller, Startpunkt, `GRID_FROM = -340`, `GRID_N = 34` |
| `src/citymesh.js` | `300`/`600` als Zahlen, `ground()` (Strand, Steg, Promenade), `backdrop()` (Kaimauern, Kulisse, Hügel), Kran, Container, Brunnen |
| `src/textures.js` | Bodenbild rechnet mit `+300` und `/600`; Fassaden-Atlas mit 8 Streifen (alle belegt, Streifen 6 ist die Flächenfarbe); Schilder-Atlas mit genau 16 Namen |
| `src/environment.js` | Zwei Wasserflächen aus `MAP`, Himmel-Themen |
| `src/minimap.js` | `HALF = 330`, Strand, Meer, Hafen, Steg |
| `src/sim.js` | `restore()` lehnt fremden Startwert ab; `pose()` prüft gegen `MAP.edge` |
| `src/story/validate.js` | Positionsprüfung gegen `MAP.edge` |
| `src/content/*` | Figuren (`home`), Missionsorte als feste Koordinaten, Rennen als Straßenknoten `[Spalte, Zeile]` |
| `src/interact.js`, `src/story/engine.js` | Figuren und Zielhinweise setzen voraus, dass Neon Bay geladen ist |
| `src/main.js` | `createWorld(SEED)`, Welt, Minikarte, Navi und Ansicht werden einmal beim Start gebaut |

---

## Phase 1: Stadtprofile (Umbau ohne sichtbare Änderung)

**Größe: mittel bis groß. Das ist die wichtigste Phase.**

### 1.1 Zuerst absichern
Vor jeder Änderung `tests/golden-test.mjs` anlegen: Prüfsumme von `JSON.stringify(createWorld(SEED))` fest eintragen. Dieser Test muss in allen Phasen grün bleiben.

### 1.2 Profile anlegen
```
src/cities/index.js        // CITIES = { neonbay, ... }, cityOf(id)
src/cities/neonbay.js      // alles, was heute in MAP/CITY/world.js fest steht
```
Form eines Profils:
```js
export default {
  id: 'neonbay', name: 'Neon Bay', seed: 20261127,
  map: { /* heutiges MAP */ },
  roads: { /* heutiges CITY */ },
  signs: [ /* 16 Namen */ ], palettes: { /* heutige PALETTES */ },
  districts(block) { /* liefert 'towers' | 'old' | 'shore' | 'warehouse' | 'mixed' */ },
  building(type) { /* Stockwerke, Stile, Lagenhöhe */ },
  lotMax: { towers: 34, old: 22, warehouse: 40, mixed: 28 },
  coast(world, tools) { /* Wasser, Promenade, Kioske, Hafen, Kran */ },
  spawn(roads) { /* Auto und Figur */ },
  traffic: { types: [['limo', 5], ['kompakt', 3], ['van', 2], ['buggy', 1]] },
  themes: { default: 'evening' },
  look: { ground: {/* Bodenfarben */}, backdrop(B, G) {}, minimap(rect) {} }
};
```

### 1.3 Umbauen
- `createWorld(city)` statt `createWorld(seed)`; `world.city = city.id`, `world.map = city.map`. Für Tests weiterhin `createWorld(SEED)` erlauben.
- In allen Dateien aus Abschnitt 1 `MAP.x` durch `world.map.x` ersetzen, Zahlen `300`/`600` durch `map.half`.
- Kollisionsgitter aus der Kartengröße berechnen (Zellgröße 20 bleibt).
- **Wichtig:** Reihenfolge der Zufallsaufrufe in `createWorld` nicht ändern, sonst bricht der Golden-Test.

**Abnahme:** Golden-Test, `test:sim` (65), `test:life` (27), `test:save` (37), `test:story` (104) grün. Spiel sieht aus wie vorher.

---

## Phase 2: Fähre, Städtewechsel, Speichern

**Größe: mittel.**

- Fähranleger am Steg: Knopf „Mit der Fähre fahren“, Auswahlblatt mit den Städten. Nur ohne laufende Aufgabe und mit eigenem Wagen (nicht geliehen).
- Wechsel = Ladebildschirm, alte Szene vollständig entsorgen (`dispose()` für Geometrien, Materialien, Texturen), neue Welt bauen. Am einfachsten und sichersten: speichern, dann `location.reload()` und die Stadt aus dem Spielstand laden.
- Spielstand Fassung 3:
```json
{ "v": 3, "city": "neonbay", "story": {...}, "places": { "neonbay": {"p":[], "car":[], "parked":[]}, "kronhafen": {...} }, "quest": null }
```
- Fassungen 1 und 2 werden als `city: 'neonbay'` übernommen. Geschichte, Geld, Lack und Fahrzeuge gelten überall.
- `restore()` prüft Startwert und Grenzen gegen das Profil der gespeicherten Stadt; unbekannte Stadt → Start in Neon Bay, Fortschritt bleibt.
- Außerhalb von Neon Bay: keine Story-Figuren, keine Story-Ziele (`npcList`, `givers`, `guide` je Stadt filtern).
- `neonbay_` bleibt als Schlüssel-Vorsilbe.

**Abnahme:** neue Tests: alte Stände laden unverändert; Hin- und Rückfahrt behält beide Wagenpositionen; unbekannte oder kaputte Stadt wirft nicht. Speichergröße unter der Grenze `MAX` in `save.js` (60.000 Zeichen).

---

## Phase 3: Kronhafen (Großstadt im Nordstil)

**Größe: mittel.** Neues Profil `src/cities/kronhafen.js`.

### 3.1 Grundriss
| Stellwert | Neon Bay | Kronhafen |
|---|---|---|
| Straßen längs × quer | 8 × 7 | 9 × 9 |
| Straße / Allee | 12 / 18 | 11 / 22 |
| Gassen | 9 | 7 |
| Zusammengelegte Blöcke | 6 | 3 (strenges Raster) |
| Turmhöhe (Stockwerke) | 9–22 | 14–34 |
| Geparkte Autos | 26 | 40 |

Gebiete: `towers` Mitte (großes Gebiet), `brick` Westen (Backstein, 4–7 Stockwerke), `docks` Osten (Lagerhallen am Fluss), `park` (4 zusammengelegte Blöcke, Phase 5).

### 3.2 Aussehen
- Fassaden-Atlas je Stadt erzeugen: `facadeTextures(city)`. Kronhafen nutzt Backsteinzeilen, sichtbare Feuertreppen, Art-déco-Kronen, Sägezahnhallen und klassische Ladenschilder statt Neon-Bay-Neon.
- Paletten: Backsteinrot, Schiefergrau, Sandstein, dunkles Glas.
- Neue Himmel-Themen in `environment.js`: `overcast` (grau, hell), `citynight` (orange Straßenlicht). Regen gibt es schon.
- Schilder: 16 eigene Namen, z. B. „KRONENKINO“, „NORDLICHT DELI“, „GLEIS 9“, „ASPHALT RADIO“.
- Mittelplatz mit vielen großen Leuchtschildern (Schildwahrscheinlichkeit im Zentrum 0,9).
- Neuer Fahrzeugtyp `taxi` (Limousine in Gelb mit Dachschild), `traffic.types: [['taxi', 5], ['limo', 3], ['van', 2], ['kompakt', 2]]`.

### 3.3 Leistung
Höhere Türme kosten wenig Dreiecke je Stockwerk, verdecken aber die Sicht und werfen lange Schatten. Messen mit `test:perf`; Ziel: Stufe Niedrig mindestens so flüssig wie Neon Bay. Sonst Sichtweite je Profil senken.

**Abnahme:** `tests/city-test.mjs` läuft für **jedes** Profil: Straßennetz zusammenhängend, keine überlappenden Gebäude, Startpunkt frei, 30 simulierte Minuten Verkehr ohne Stau und ohne Autos in Wänden, Navi findet Wege zwischen zufälligen Punkten, Speichern/Laden stabil.

---

## Phase 4: Taxi und Lieferungen (Spielinhalt ohne Story)

**Größe: mittel.** `src/jobs.js` (Logik), Anzeige über das vorhandene Ziel-HUD und `nav.js`.

- Taxi: Fahrgast an zufälligem Gehwegpunkt (`walkSpot`), Ziel mindestens 150 m entfernt, Zeitlimit aus Weglänge, Trinkgeld sinkt bei Stößen (wie Ladung `load` in der Story).
- Lieferung: 2 bis 4 Stationen in beliebiger Reihenfolge.
- Serien-Bonus ab drei Fahrten ohne Beule.
- Verdientes Geld ist dasselbe wie in der Geschichte; Lacke in Kronhafen als Ausgabeziel.
- Zufall aus Stadt-Startwert plus Auftragsnummer (nachvollziehbar und testbar).

**Abnahme:** automatischer Fahrer (Vorbild `tests/bot.mjs`) erledigt 100 Aufträge je Stadt; keiner ist unerreichbar, keiner unmöglich knapp.

---

## Phase 5: Park und Brücken

**Größe: mittel (Park), groß (Brücken).**

- **Park:** Blocktyp `park`: Rasen, Wege, Bäume (neues Inventar `tree`), See als Wasserfläche mit Ufermauer. Verkehr fährt außen herum.
- **Fluss mit zwei Brücken:** Fluss als Wasserstreifen; Straßensegmente, die ihn kreuzen, werden entfernt, nur zwei Querungen bleiben. Brücken sind eben (keine Rampen), mit Geländern als Kollision und Pylonen als Kulisse. Danach prüfen, dass das Netz zusammenhängt und `traffic.js`/`nav.js` damit zurechtkommen.
- Hochbahn: zurückstellen. Stützen auf der Fahrbahn stören Verkehr, Kamera und Kollision.

---

## Phase 6: Sol Seco (Wüstenstadt)

**Größe: klein bis mittel, wenn Phase 1–3 stehen.**

| Stellwert | Wert |
|---|---|
| Straßen | 7 × 6, breit (16 / 24), 6-m-Gassen und zwei zusammengelegte Blöcke |
| Gebäude | 1–3 Stockwerke, große Abstände, viele Parkplätze |
| Boden | Sand, rötlicher Asphalt |
| Inventar | Kakteen, Palmen, Wassertürme, Leuchtreklamen auf Masten |
| Himmel | `noon` (hart, heiß), `desertnight` |
| Wasser | keines; Rand als Felsen und Dünen |
| Verkehr | `buggy`, `van`, `kompakt` |

Eigener Inhalt: Wüstenrennen über offene Flächen mit Toren (Rennart mit `points` gibt es schon).

Umgesetzt als rundenbasiertes Wüstenrennen mit vier Kontrollpunkten, Zeitlimit und Belohnung. Das Rennen ist nur in Sol Seco verfügbar und wird in Speicherständen auf diese Stadt begrenzt.

Die Architektur hat ebenfalls ein eigenes Profil: Lehmhäuser mit Dachbrüstungen, Ramadas, Marktarkaden mit Bögen und Werkstatt-/Servicehöfe. Schilder sind handgemalt statt neonbeleuchtet; der Start liegt am Mercado.

---

## Phase 7: Eigene Geschichte je Stadt (erst auf Wunsch)

Größter Brocken. Voraussetzung: `src/content/<stadt>/` mit Figuren, Missionen, Rennen; Story-Engine lädt den Inhalt der aktiven Stadt; eigenes Fortschrittsfeld je Stadt in `story`, geprüft in `validate.js`. Vorher ein Drehbuch schreiben.

---

---

## Starten und Prüfen

```
node server.js          # Port aus $PORT, sonst 5000
npm run test:golden && npm run test:city && npm run test:citylife && npm run test:jobs
npm run test:sim && npm run test:life && npm run test:save && npm run test:story
```
`test:browser`, `test:browser2` und `test:perf` brauchen `puppeteer-core` und einen installierten Chrome. Auf Replit laufen sie ohne diese Einrichtung nicht.

## Gut zu wissen
- Die Hintergrundmusik der veröffentlichten Fassung ist **nicht** in diesem Ordner; sie wird erst beim Veröffentlichen eingehängt.
- Die veröffentlichte Version auf GitHub Pages ändert sich durch Arbeit in Replit nicht automatisch.
