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
    items: [{ type: 'card', id: 'nb-1', price: 15 }, { type: 'card', id: 'nb-2', price: 15 }, { type: 'card', id: 'nb-3', price: 15 }] },
  { id: 'nb-werkstatt', city: 'neonbay', name: 'Maliks Werkstatt', owner: 'malik', at: ['@werkstatt', 7, 3], hello: 'Wenn was klappert, bin ich dein Mann. Lack habe ich auch.',
    items: [{ type: 'repair', price: 30 }, { type: 'paint', id: 'lagune' }, { type: 'paint', id: 'nacht' }, { type: 'paint', id: 'koralle' }, { type: 'card', id: 'nb-4', price: 20 }] },
  { id: 'nb-kiosk', city: 'neonbay', name: 'Kiosk Möwenblick', owner: 'lotte', at: ['@kiosk1', 6, 3], hello: 'Postkarten für die Daheimgebliebenen. Alles Erlöse für die Wacht!',
    items: [{ type: 'card', id: 'nb-5', price: 15 }, { type: 'card', id: 'nb-6', price: 20 }, { type: 'donate' }] },
  { id: 'kh-taxihof', city: 'kronhafen', name: 'Werkstatt der Gelben Linie', owner: 'dora', at: ['@taxihof', 9, 0], hello: 'Beulen kosten Fahrgäste. Reparatur macht dein Wagen wieder gelb im Gesicht.',
    items: [{ type: 'repair', price: 40 }, { type: 'card', id: 'kh-1', price: 20 }, { type: 'card', id: 'kh-2', price: 20 }] },
  { id: 'kh-kurier', city: 'kronhafen', name: 'Zeitungsstand Kronen-Kurier', owner: 'voigt', at: ['@redaktion', -11, 2], hello: 'Frisch gedruckt. Und Karten mit den Ansichten der Stadt.',
    items: [{ type: 'card', id: 'kh-3', price: 20 }, { type: 'card', id: 'kh-4', price: 20 }, { type: 'card', id: 'kh-5', price: 20 }] },
  { id: 'kh-kantine', city: 'kronhafen', name: 'Hafenkantine', owner: 'brix', at: ['@docks', 9, 0], hello: 'Heiße Suppe, kalte Karten. Und ein Tropfen für die Wacht?',
    items: [{ type: 'card', id: 'kh-6', price: 20 }, { type: 'donate' }, { type: 'repair', price: 40 }] },
  { id: 'so-mercado', city: 'solseco', name: 'Stand der Brunnenwirtin', owner: 'pilar', at: ['@mercado', 6, 0], hello: 'Wasser ist gratis. Aber die Karten kosten, mein Kind.',
    items: [{ type: 'card', id: 'so-1', price: 15 }, { type: 'card', id: 'so-2', price: 15 }, { type: 'donate' }] },
  { id: 'so-taller', city: 'solseco', name: 'Wüstenwerkstatt', owner: 'chuy', at: ['@taller', -10, 2], hello: 'Sand frisst Lack. Ich flicke dich wieder zusammen.',
    items: [{ type: 'repair', price: 40 }, { type: 'card', id: 'so-3', price: 20 }, { type: 'card', id: 'so-4', price: 20 }] },
  { id: 'so-bus', city: 'solseco', name: 'Kiosk an der Haltestelle', owner: 'dario', at: ['@bus', 8, 4], hello: 'Karten für unterwegs! Der Bus kommt bestimmt. Vielleicht.',
    items: [{ type: 'card', id: 'so-5', price: 15 }, { type: 'card', id: 'so-6', price: 20 }] }
];
