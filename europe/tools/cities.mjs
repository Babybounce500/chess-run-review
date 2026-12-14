// Stadtkerne: Mittelpunkt (Breite, Länge), halbe Kantenlänge in Metern, Startpunkt des Autos und Wahrzeichen (aus den Orten der Reiseführer).
export const CITIES = {
  koeln: { name: 'Köln', lat: 50.9400, lon: 6.9590, half: 800, spawn: [50.9395, 6.9585], landmark: [50.9413, 6.9583], nrw: true },
  duesseldorf: { name: 'Düsseldorf', lat: 51.2250, lon: 6.7790, half: 3000, chunk: 500, spawn: [51.2252, 6.7740], landmark: [51.2257, 6.7716], nrw: true },
  'duesseldorf-sued': { name: 'Düsseldorf Süd', lat: 51.1600, lon: 6.8550, half: 4000, chunk: 500, part: 1000, spawn: [51.1633, 6.8775], landmark: [51.1617, 6.8695], nrw: true },   // Wersten, Holthausen, Benrath, Urdenbach, Garath
  'duesseldorf-nord': { name: 'Düsseldorf Nord', lat: 51.2850, lon: 6.7700, half: 3500, chunk: 500, part: 1000, spawn: [51.3003, 6.7365], landmark: [51.2996, 6.7314], nrw: true },   // Golzheim-Nord, Stockum (Messe), Lohausen (Flughafen), Unterrath, Rath, Kalkum, Kaiserswerth
  'duesseldorf-ost': { name: 'Düsseldorf Ost', lat: 51.2346, lon: 6.8753, half: 3500, chunk: 500, part: 1000, spawn: [51.2375, 6.8622], landmark: [51.2375, 6.8622], nrw: true },   // Gerresheim, Grafenberg, Ludenberg, Hubbelrath, Knittkuhl
  // Naht zwischen Mitte und Süd (nur Rohdaten, Fenster über BOX), und ganz Düsseldorf mit gemeinsamem Nullpunkt aus Mitte + Naht + Süd
  'duesseldorf-naht': { name: 'Düsseldorf Naht', lat: 51.1970, lon: 6.8100, half: 1300, nrw: true },
  'duesseldorf-rand': { name: 'Düsseldorf Ränder', lat: 51.1880, lon: 6.8240, half: 7150, nrw: true },   // nur Rohdaten: OSM für LoD2-Ränder der Gesamtkarte (BOX=…)
  'duesseldorf-gesamt': { name: 'Düsseldorf (ganz)', lat: 51.1880, lon: 6.8240, half: 7150, chunk: 500, part: 1500, spawn: [51.2252, 6.7740], landmark: [51.2257, 6.7716], nrw: true },
  paris: { name: 'Paris', lat: 48.8555, lon: 2.3490, half: 800, spawn: [48.8550, 2.3480], landmark: [48.8530, 2.3499] },
  rom: { name: 'Rom', lat: 41.8925, lon: 12.4853, half: 800, spawn: [41.8920, 12.4850], landmark: [41.8902, 12.4922] }
};
