// Läden in den drei Städten (alle Namen erfunden). at = ['@anker', dx, dz] vor der Ladentür, zu Fuß erreichbar.
// Waren: repair (Reparatur), card (Postkarte fürs Sammelalbum), paint (Lack), donate (Spende an die Wacht, Vertrauen).
export const CARDS = {
  'nb-1': 'Promenade im Abendlicht', 'nb-2': 'Der Kran am Hafen', 'nb-3': 'Möwe Gerda im Anflug', 'nb-4': 'Neonschilder der Altstadt', 'nb-5': 'Strandkiosk bei Nacht', 'nb-6': 'Sturmflut am Fluttor',
  'kh-1': 'Brücke im Regen', 'kh-2': 'Gelbe Taxis am Taxihof', 'kh-3': 'Der Turm der Treuhand', 'kh-4': 'Die Plaza bei Nacht', 'kh-5': 'Backsteinzeile mit Feuertreppe', 'kh-6': 'Docks im Morgennebel',
  'so-1': 'Der Brunnenplatz', 'so-2': 'Mercado am Mittag', 'so-3': 'Staubwolke auf der Wüstenstraße', 'so-4': 'Der Damm bei Sonnenuntergang', 'so-5': 'Der Bus nach Hause', 'so-6': 'Sandglas und Sternenhimmel'
};
export const ALBUM_REWARD = 300;                 // Geld für das vollständige Album (einmalig)
export const DONATE = { price: 100, trust: 3, max: 3 };

export const SHOPS = [
  { id: 'nb-eis', city: 'neonbay', name: 'Eisdiele Rosi', owner: 'rosi', at: ['@eisdiele', 6, 3], hello: 'Zitrone, Erdbeere oder beides? Und Postkarten gibt es auch!',
    items: [{ type: 'card', id: 'nb-1', price: 15 }, { type: 'card', id: 'nb-2', price: 15 }, { type: 'card', id: 'nb-3', price: 15 }, { type: 'donate', to: 'tierheim' }] },
  { id: 'nb-werkstatt', city: 'neonbay', name: 'Maliks Werkstatt', owner: 'malik', at: ['@werkstatt', 7, 3], hello: 'Wenn was klappert, bin ich dein Mann. Lack habe ich auch.',
    items: [{ type: 'repair', price: 30 }, { type: 'paint', id: 'lagune' }, { type: 'paint', id: 'nacht' }, { type: 'paint', id: 'koralle' }, { type: 'card', id: 'nb-4', price: 20 }] },
  { id: 'nb-kiosk', city: 'neonbay', name: 'Kiosk Möwenblick', owner: 'lotte', at: ['@kiosk1', 6, 3], hello: 'Postkarten für die Daheimgebliebenen. Alles Erlöse für die Wacht!',
    items: [{ type: 'card', id: 'nb-5', price: 15 }, { type: 'card', id: 'nb-6', price: 20 }, { type: 'donate' }] },
  { id: 'kh-taxihof', city: 'kronhafen', name: 'Werkstatt der Gelben Linie', owner: 'dora', at: ['@taxihof', 9, 0], hello: 'Beulen kosten Fahrgäste. Reparatur macht dein Wagen wieder gelb im Gesicht.',
    items: [{ type: 'repair', price: 40 }, { type: 'card', id: 'kh-1', price: 20 }, { type: 'card', id: 'kh-2', price: 20 }] },
  { id: 'kh-kurier', city: 'kronhafen', name: 'Zeitungsstand Kronen-Kurier', owner: 'voigt', at: ['@redaktion', -11, 2], hello: 'Frisch gedruckt. Und Karten mit den Ansichten der Stadt.',
    items: [{ type: 'card', id: 'kh-3', price: 20 }, { type: 'card', id: 'kh-4', price: 20 }, { type: 'card', id: 'kh-5', price: 20 }] },
  { id: 'kh-kantine', city: 'kronhafen', name: 'Hafenkantine', owner: 'brix', at: ['@docks', 9, 0], hello: 'Heiße Suppe, kalte Karten. Und ein Tropfen für die Wacht?',
    items: [{ type: 'card', id: 'kh-6', price: 20 }, { type: 'donate' }, { type: 'repair', price: 40 }, { type: 'donate', to: 'kueche' }] },
  { id: 'so-mercado', city: 'solseco', name: 'Stand der Brunnenwirtin', owner: 'pilar', at: ['@mercado', 6, 0], hello: 'Wasser ist gratis. Aber die Karten kosten, mein Kind.',
    items: [{ type: 'card', id: 'so-1', price: 15 }, { type: 'card', id: 'so-2', price: 15 }, { type: 'donate' }, { type: 'donate', to: 'brunnen' }] },
  { id: 'so-taller', city: 'solseco', name: 'Wüstenwerkstatt', owner: 'chuy', at: ['@taller', -10, 2], hello: 'Sand frisst Lack. Ich flicke dich wieder zusammen.',
    items: [{ type: 'repair', price: 40 }, { type: 'card', id: 'so-3', price: 20 }, { type: 'card', id: 'so-4', price: 20 }] },
  // Autohäuser: Ware-Typ 'vehicle' (Preis und Name stehen in story/cars.js VEHICLES, Besitz in story.owned)
  { id: 'nb-autohaus', city: 'neonbay', name: 'Autohaus Brandungsblick', owner: 'jens', at: ['@werkstatt', -9, 3], hello: 'Zwei Räder, vier Räder, Cabrio mit Meerblick. Probefahrt gibt es nach dem Kauf!',
    items: [{ type: 'vehicle', id: 'roller' }, { type: 'vehicle', id: 'oldie' }, { type: 'vehicle', id: 'roadster' }, { type: 'vehicle', id: 'volt' }, { type: 'vehicle', id: 'bike' }] },
  { id: 'kh-autohaus', city: 'kronhafen', name: 'Kronen Motorwelt', owner: 'emil', at: ['@parkhaus', 7, 3], hello: 'Taxi für den Start, Supersportwagen für den Applaus. Barzahlung bitte.',
    items: [{ type: 'vehicle', id: 'taxi' }, { type: 'vehicle', id: 'volt' }, { type: 'vehicle', id: 'aero' }, { type: 'vehicle', id: 'super' }, { type: 'vehicle', id: 'hyper' }] },
  { id: 'so-autohaus', city: 'solseco', name: 'Wüstenhändler Sandkorn', owner: 'chuy', at: ['@hof2', 6, 3], hello: 'Sand frisst alles Billige. Hier stehen Wagen, die durchhalten.',
    items: [{ type: 'vehicle', id: 'suv' }, { type: 'vehicle', id: 'roller' }, { type: 'vehicle', id: 'oldie' }, { type: 'vehicle', id: 'roadster' }, { type: 'vehicle', id: 'super' }] },
  // Kleidung: Ware-Typ 'outfit' (siehe content/outfits.js)
  { id: 'nb-boutique', city: 'neonbay', name: 'Boutique Salz & Seide', owner: 'hilde', at: ['@hafenbuero', 6, 3], hello: 'Ein Hemd, ein Mantel, ein Auftritt. Probier ruhig an!',
    items: [{ type: 'outfit', id: 'strand', price: 50 }, { type: 'outfit', id: 'hoodie', price: 120 }, { type: 'outfit', id: 'matrose', price: 180 }, { type: 'outfit', id: 'abend', price: 600 }, { type: 'outfit', id: 'gala', price: 1500 }] },
  { id: 'kh-streetwear', city: 'kronhafen', name: 'Streetwear Hinterhof 23', owner: 'tim', at: ['@plaza', 6, 3], hello: 'Frisch aus dem Hinterhof. Nichts für die Wache, alles für die Straße.',
    items: [{ type: 'outfit', id: 'street', price: 250 }, { type: 'outfit', id: 'kapitaen', price: 400 }, { type: 'outfit', id: 'neon', price: 900 }, { type: 'outfit', id: 'hoodie', price: 120 }] },
  { id: 'so-schneiderei', city: 'solseco', name: 'Wüstenschneiderei Hilo y Aguja', owner: 'vale', at: ['@station', 6, 3], hello: 'Stoff für Sonne, Sand und Wind. Maßgeschneidert, fast.',
    items: [{ type: 'outfit', id: 'poncho', price: 300 }, { type: 'outfit', id: 'strand', price: 50 }, { type: 'outfit', id: 'matrose', price: 180 }, { type: 'outfit', id: 'neon', price: 900 }] },
  { id: 'so-bus', city: 'solseco', name: 'Kiosk an der Haltestelle', owner: 'dario', at: ['@bus', 8, 4], hello: 'Karten für unterwegs! Der Bus kommt bestimmt. Vielleicht.',
    items: [{ type: 'card', id: 'so-5', price: 15 }, { type: 'card', id: 'so-6', price: 20 }] }
];
