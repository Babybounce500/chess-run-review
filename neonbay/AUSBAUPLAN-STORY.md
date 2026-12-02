# Plan: Geschichte über drei Städte (Logik, Daten, Phasen)

Zu `1-DREHBUCH-KRONHAFEN-SOL-SECO.md`. Ausgangsstand: der Stand aus `san-andreas.zip` (Neon Bay mit Stadtprofilen, Fähre, Speicherformat v4, Taxi/Lieferung).
Dateinamen für das Projekt: Drehbuch als `DREHBUCH-STAEDTE.md`, diesen Plan als `AUSBAUPLAN-STORY.md` in den Ordner `NeonBay-Replit/` legen.

---

## 0. Was die Prüfung gezeigt hat (muss zuerst behoben werden)
| Befund | Ursache | Maßnahme |
|---|---|---|
| Schilder in Kronhafen und Sol Seco schief, halb in der Wand, schwebend | `world.js` setzt Schilder ohne Prüfung der Straßenseite, misst die Breite in der falschen Richtung, Fahnenschilder sitzen auf der Wandlinie | Phase 0 |
| keine Missionen in den neuen Städten | Plan sah bisher nur Taxi, Lieferung, ein Rennen vor | Phasen 1 bis 6 |
| Taxi ohne Fahrgast | Aufträge sind nur Kartenpunkte | Phase 6 |
| Browser-Tests nicht ausgeführt | `puppeteer-core` fehlt im Replit | Phase 0 |

---

## 1. Daten- und Logikmodell

### 1.1 Bögen und Freischaltung
```js
// src/story/arcs.js
export const ARCS = [
  { id: 'neonbay',   city: 'neonbay',   mains: ['m11','m12','m13','m21','m22','m23','m31','m32','m33','m41','m42','m43','m51','m52','m53'], bridge: 'm60' },
  { id: 'kronhafen', city: 'kronhafen', mains: ['m61','m62','m63','m71','m72','m73','m81','m82','m83'], bridge: 'm90', needs: 'm60' },
  { id: 'solseco',   city: 'solseco',   mains: ['m91','m92','m93','m101','m102','m103','m111','m112','m113'], needs: 'm90' }
];
export const arcOpen = (story, arc) => !arc.needs || !!story.done[arc.needs];
export const currentArc = (story) => ARCS.find((a) => arcOpen(story, a) && [...a.mains, a.bridge].filter(Boolean).some((id) => !story.done[id])) || null;  // null = alles erledigt
```
- **Hauptmission offen**, wenn sie die nächste unerledigte Hauptmission ihres Bogens ist und der Bogen offen ist. Der Bogen von Neon Bay wird mit `m60` abgeschlossen, der von Kronhafen mit `m90`.
- Hauptmissionen werden weiter am Buchstaben `m` erkannt (`kindOf`), Nebenaufgaben `kn*`/`so*`, Rennen `kr*`/`sr*`.
- Jede Quest bekommt `city` (Standard `neonbay`). Offen für Nebenaufgaben und Rennen: `quest.chapter <= chapterOf(story, quest.city)` und der Bogen ist offen.
- `nextMain(story, city)` und `chapterOf(story, city)` rechnen je Stadt; Neon Bay darf sich dabei nicht verändern (alle 104 Story-Prüfungen bleiben gültig).

### 1.2 Spielstand (Fassung 5)
Neue Felder in `story` (alle optional, alte Stände füllen sie mit Standardwerten):
```json
{
  "arcTrust": { "neonbay": 0, "kronhafen": 0 },
  "endings":  { "neonbay": 0, "kronhafen": 0, "solseco": 0 },
  "choices":  { "m63": "sicher", "m72": "warten", "m102": "fair" },
  "keepsakes": ["Fietes Boje", "Messingschlüssel", "Sandglas"]
}
```
- `story.trust` bleibt der Vertrauenswert des laufenden Bogens. Beim Beginn von Kronhafen wird er auf **30 / 40 / 50** (Ende 1 / 2 / 3) gesetzt, beim Beginn von Sol Seco auf `max(35, trust von Kronhafen)`. Der alte Wert wird vorher in `arcTrust` abgelegt.
- `SAVE_VERSION = 5`. Fassungen 1 bis 4 laden unverändert (Test mit gespeicherten Beispielständen, Pflicht).
- `sanitizeStory` prüft alles streng: nur bekannte Fragen und Antworten, nur bekannte Erinnerungsstücke, Zahlen in Grenzen.
- Jede neue Wahl wird in `CHOICES` (`validate.js`) eingetragen, sonst geht sie beim Laden verloren.

### 1.3 Figuren je Stadt und Orte über Anker
```js
// content/characters.js
dora: { name: 'Dora Lenz', role: 'Taxigenossenschaft', city: 'kronhafen', home: '@taxihof', look: {...} }
```
- Neues Feld `city`. `RESIDENTS` und `npcList` filtern nach `world.city`; Figuren anderer Städte erscheinen nie.
- **Anker statt Koordinaten.** `home` und Missionsorte dürfen `'@name'` sein (optional mit Versatz in Metern). Die Welt erzeugt `world.anchors` aus dem Stadtprofil:
```js
// cities/kronhafen.js
anchors(world, { block, bridge }) { return {
  ferry: pierEast(world), taxihof: blockOf(world, 'brick', 0), redaktion: blockOf(world, 'towers', 0),
  keller: blockOf(world, 'brick', 3), docks: blockOf(world, 'docks', 0), park: blockOf(world, 'park', 0),
  turm: blockOf(world, 'towers', 2), plaza: plazaOf(world), bridgeE: bridge(world, 0), bridgeW: bridge(world, 1), parkhaus: blockOf(world, 'mixed', 1) }; }
```
- Sol Seco-Anker: `bus`, `brunnen`, `taller`, `station`, `buero`, `damm`, `mercado`.
- Die Anker nutzen einen **eigenen** Zufallsstrom (`seed ^ 0xA11C`), damit Straßen und Häuser (und Golden-Tests) unverändert bleiben.
- `resolve()` in `story/steps.js` versteht `['w', '@taxihof', dx, dz]`; alte Zahlenorte bleiben gültig.

### 1.4 Neue Schrittarten (klein halten)
| Schritt | Zweck | Neu oder vorhanden |
|---|---|---|
| `arrive` | Ankunft per Fähre oder Bus: Figur an den Anker, kurze Kamerafahrt, Gespräch | neu |
| `depart` | Abschied, speichert, wechselt die Stadt und startet dort die nächste Hauptmission | neu |
| `talk`, `goto`, `points`, `search`, `lead`, `ferry` (Fahrgäste), `follow`, `chase`, `shake`, `escort`, `switches`, `gather`, `race`, `drift`, `recover`, `dialog`, `ending` | alle übrigen | vorhanden |

`depart` im Detail: setzt `state.quest = null`, ruft `save()`, schreibt `story.next = { city, quest }`, dann `location.assign(?city=…)`. Beim Laden der neuen Stadt startet `beginStory` die in `story.next` genannte Mission (z. B. `m61`) und löscht `next`.

### 1.5 Verzweigungen aus Neon Bay
Eine Funktion je Mission, ohne neue Systeme:
```js
// content/branches.js
export const variants = {
  m71: (s) => ({ blocker: s.choices.m31 === 'spott' ? 'rasko' : 'helfer' }),
  m82: (s) => ({ veil: s.endings.neonbay === 1 ? 'flucht' : 'video', checker: s.choices.m41 === 'hilft' ? 'hendrik' : 'yusuf' }),
  m83: (s) => ({ nia: s.nia >= 5 ? 'live' : 'ueberzeugen' }),
  m111: (s) => ({ helpers: 3 + (s.choices.m51 === 'wecken' ? 1 : 0) + (s.trust >= 60 ? 1 : 0) })
};
```
- Missionsschritte lesen `variants[id](story)` beim Start der Mission; die Entscheidung wird in `quest.vars.variant` gespeichert (damit Neuladen dasselbe zeigt).

### 1.6 Wetter und Kapitel
- `CHAPTERS` bekommt Einträge 6 bis 11 mit `city`, `title`, `mood`, `theme`, `unlock`.
- Themen: Kronhafen 6 `overcast`, 7 `citynight`, 8 `rain` (Finale `storm`); Sol Seco 9 `noon`, 10 `desertnight`, 11 `desertnight`. Optional neues Thema `dust` für den Staubsturm.
- Freies Wetter-Umschalten bleibt nur in Städten ohne laufende Aufgabe.

### 1.7 Anzeige
- Aufgabenliste mit Reitern **Neon Bay / Kronhafen / Sol Seco**, je Stadt Kapitel, Hauptmission, Nebenaufgaben, Rennen, Wiederholen.
- Fährenblatt: Stadt, Fortschritt („Kapitel 7, Mission 2 von 3“), Hinweis bei gesperrter Geschichte („Beende zuerst Neon Bay“) und Hinweis „Geschichte hier offen“.
- `guide()` zeigt, wenn der Bogen in einer anderen Stadt weitergeht: „Nächste Station: Kronhafen“ mit Marke am Fähranleger bzw. Bus.

### 1.8 Fahrgäste und Lieferungen sichtbar machen (Phase 6)
- Freie Taxiaufträge in Kronhafen bekommen echte Figuren (zwei Passanten-Looks), die am Abholpunkt winken und im Wagen sitzen, mit „Laune“ als Ladung (wie Oma Hilde in `ferry`).
- Freie Lieferungen in Sol Seco: Kiste auf der Ladefläche sichtbar, Ladung sinkt bei Stößen.
- Aufträge werden als „Dora vermittelt“ (Kronhafen) bzw. „Chuy vermittelt“ (Sol Seco) beschriftet.

---

## 2. Phasen

| Phase | Inhalt | Aufwand |
|---|---|---|
| **0** | Schilder reparieren, Sign-Test, Stadt-Prüfsummen, Browser-Tests lauffähig machen | klein bis mittel |
| **1** | Anker, Bögen, Figuren je Stadt, Speicherformat 5, Aufgabenliste je Stadt (ohne neue Inhalte) | mittel bis groß |
| **2** | Schritte `arrive`/`depart`, Mission **m60**, Ankunft in Kronhafen (**m61**) | mittel |
| **3** | Kronhafen komplett: m62 bis m83, m90, 6 Nebenaufgaben, 3 Rennen | groß |
| **4** | Verzweigungen aus Neon Bay und deren Tests | mittel |
| **5** | Sol Seco komplett: m91 bis m113, 6 Nebenaufgaben, 3 Rennen | groß |
| **6** | Fahrgäste, Abspann, Wacht-Karte, Freie Fahrt Plus | mittel |
| **7** | Gesamtprüfung und Übergabe an mich zum Review | klein |

Jede Phase endet mit grünen Tests, einem Commit und einem Bericht. **Erst danach die nächste starten.**

### Abnahmekriterien

**Phase 0**
- Test `tests/sign-test.mjs` für alle drei Städte: kein Schild in einem Gebäude, keins breiter als seine Wand, jedes Schild an einer Straßenseite, Fahnenschilder 1,15 m vor der Wand, Höhe zwischen 2,5 und 9 m. 0 Verstöße.
- Sieht in Screenshots (Kronhafen, Sol Seco) gerade aus; ganze Texte lesbar.
- `golden-test` (Neon Bay) und je ein Prüfsummen-Test für Kronhafen und Sol Seco (vor der Änderung anlegen, nach der Schilderreparatur bewusst und begründet aktualisieren).
- `test:browser`, `test:browser2` und `test:perf` laufen im Replit (Chromium aus Nix nutzen) oder der Agent sagt ausdrücklich, dass es nicht geht und was dazu fehlt.

**Phase 1**
- Alle bisherigen Tests unverändert grün (65, 27, 37, 104, Golden, City, Job).
- Neuer Test: alte Spielstände (Fassung 1 bis 4, als Dateien im Repo) laden; Fassung 5 hin und zurück ohne Verlust.
- Neuer Test: `currentArc`, `arcOpen`, `nextMain(story, city)` für alle Zustände (nichts erledigt, alles in Neon Bay erledigt, m60 erledigt, m90 erledigt …).
- Anker: jeder Anker liegt frei (nicht in einem Gebäude, nicht auf der Fahrbahn), von jedem Anker aus ist jeder andere erreichbar (Navi).
- Figuren anderer Städte tauchen nie auf.

**Phase 2**
- Test: Wenn alle 15 Hauptmissionen von Neon Bay erledigt sind, bietet Greta m60 an; vorher nicht.
- Test: m60 endet mit Städtewechsel, in Kronhafen startet m61 automatisch, Spielstand enthält `story.next` nur dazwischen.
- Abbruch, Neuladen und Wiederholen von m60 funktionieren.

**Phase 3 und 5 (je Stadt)**
- Alle Missionen laufen im Bot-Test von Start bis Ende; Scheitern und Neustart je Mission getestet; Mitten-in-der-Mission-Speichern und Laden.
- Dialoge: keine Zeile über zwei Handyzeilen, 3 bis 8 Zeilen je Gespräch, jede Wahl verändert Vertrauen oder eine Variante.
- Jede Hauptmission hat ein sichtbares, einzelnes Ziel mit Pfeil und Entfernung.
- Fahrzeuge, Lacke, Erinnerungsstücke werden vergeben wie im Drehbuch.

**Phase 4**
- Matrix-Test: Ende 1, 2, 3 × m31 (Respekt/Spott) × m41 (hilft/Yusuf) × m13 (ehrlich/Absicht) ergibt jeweils die im Drehbuch beschriebenen Varianten.
- Neuladen mitten in einer Mission zeigt dieselbe Variante.

**Phase 6**
- 100 automatisch gefahrene Taxi- und Lieferaufträge je Stadt ohne Fehler, Fahrgast und Ladung sichtbar.
- Nach m113: Abspann, Wacht-Karte, Freie Fahrt Plus, Lack „Wachtgold“.

**Phase 7**
- Alle Node-Tests und alle Browser-Tests grün, Leistungstest (Stufe Niedrig) ohne Rückschritt gegenüber Neon Bay.
- `STATUS.md` aktualisiert, `npm run update:sw` gelaufen, kein Test abgeschwächt.

---

## 3. Risiken und Gegenmittel
| Risiko | Gegenmittel |
|---|---|
| Änderungen am Stadtgenerator verschieben Häuser und zerstören Stände | Prüfsummen je Stadt, Anker mit eigenem Zufallsstrom |
| Neuer Zufall verändert bestehende Missionen | Varianten nur aus dem Spielstand, nie aus neuem Zufall |
| Städtewechsel mitten in einer Aufgabe | gesperrt, wie bisher; `depart` nur am Missionsende |
| Alte Speicherstände | Fassungen 1 bis 4 als Testdateien, strenge Prüfung neuer Felder |
| Umfang | strikt phasenweise, nach jeder Phase Review |
| Dialoge zu lang für das Handy | Test für Zeilenlänge, höchstens 2 Zeilen je Sprechblase |
| Leistung (viele Figuren) | Figuren nur der aktiven Aufgabe, `test:perf` pro Phase |

## 4. Wie ich jede Phase prüfe (Review-Liste)
1. Tests selbst neu ausführen (nicht dem Bericht glauben).
2. Bild-Stichproben in jeder Stadt (Schilder, Figuren, Ziele).
3. Spielstände aus der Vorversion laden.
4. Mission für Mission im Bot-Test und per Hand angeschaut (Ziel sichtbar? Scheitern fair?).
5. Texte auf Namen von echten Marken/Personen und auf Zeilenlänge prüfen.
6. Leistung gegen Neon Bay vergleichen.
