# Fremde Dateien und Lizenzen

Abgerufen am 28.11.2026 mit curl (allgemeiner Client-Name, ohne persönliche Angaben), erst in einen leeren
Zwischenordner, nach Prüfung von Größe und Inhalt hierher kopiert.

| Datei | Quelle | Version | Lizenz | Größe |
|---|---|---|---|---|
| vendor/babylon.js | https://cdn.jsdelivr.net/npm/babylonjs@9.5.0/babylon.js | 9.5.0 | Apache-2.0 | 8.050.360 Bytes (gepackt etwa 1,6 MB) |
| vendor/BABYLON-LICENSE.txt | https://cdn.jsdelivr.net/npm/babylonjs@9.5.0/license.md | 9.5.0 | Lizenztext (Apache-2.0) | 9.226 Bytes |

SHA-256 von vendor/babylon.js: `73dc23bbce94a34f2a76220f4bb41f5a982fef14a89c12953d3e4efa6ca45055`

Die Lizenzangabe "Apache-2.0" steht in der package.json desselben npm-Pakets. Zum Zeitpunkt des Abrufs war
9.38.0 die neueste Version; 9.5.0 liegt viele Ausgaben davor und damit deutlich länger als zwei Wochen zurück
(das genaue Veröffentlichungsdatum wurde nicht abgefragt).

## Heruntergeladen, aber nicht verwendet (nicht im Projekt)

- `babylonjs.loaders.min.js` 9.5.0 (379.307 Bytes, gleiche Quelle): nur für Modelldateien nötig.
- `license.md` und die Seite https://kenney.nl/assets/nature-kit (zeigt "Creative Commons CC0").

## Keine Modelle, Bilder oder Klänge von außen

Der Abruf des Nature Kit von Kenney wurde vom Download-Dienst abgelehnt (HTTP 403 auf den Download-Link).
Das wurde nicht umgangen. Alle Modelle, Farben, der Himmel, die Symbole und alle Töne entstehen im eigenen
Code. Figur, Name, Raum und Töne sind eigene Entwürfe.
