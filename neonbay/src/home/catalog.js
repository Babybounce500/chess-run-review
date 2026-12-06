// Junos Wohnung: Stufen, Möbelkatalog und feste Plätze. Reine Daten, alle Namen erfunden.
// Eine Wohnung hat 3 Ausbaustufen (Einzimmer, Zwei Zimmer, Dachloft). Jedes Möbel hat 3 Stufen (Preis = Kauf bzw. Aufrüstung auf diese Stufe).

export const KEY_PRICE_FIRST = 500;   // erster Schlüssel (irgendeine Stadt)
export const KEY_PRICE_EXTRA = 300;   // Zweitwohnung in einer weiteren Stadt (Hausrat reist per Fähre mit)

export const LEVELS = [
  null,
  { level: 1, name: 'Einzimmerwohnung', w: 6, d: 5, price: 0 },
  { level: 2, name: 'Zwei-Zimmer-Wohnung', w: 7, d: 5.5, price: 900 },
  { level: 3, name: 'Dachloft', w: 8.5, d: 6.5, price: 2200 }
];

// Möbel: je 3 Stufen mit Name und Preis
export const CATALOG = {
  bed: { name: 'Bett', verb: 'Schlafen', tiers: [{ name: 'Feldbett', price: 40 }, { name: 'Doppelbett', price: 140 }, { name: 'Komfortbett', price: 320 }] },
  sofa: { name: 'Sofa', verb: 'Hinsetzen', tiers: [{ name: 'Klappsofa', price: 50 }, { name: 'Stoffsofa', price: 150 }, { name: 'Ledersofa', price: 340 }] },
  tv: { name: 'Fernseher', verb: 'Fernsehen', tiers: [{ name: 'Röhrenfernseher', price: 60 }, { name: 'Flachbildschirm', price: 180 }, { name: 'Wandkino', price: 420 }] },
  kitchen: { name: 'Küche', verb: 'Kaffee kochen', tiers: [{ name: 'Kochnische', price: 70 }, { name: 'Küchenzeile', price: 200 }, { name: 'Designerküche', price: 450 }] },
  rug: { name: 'Teppich', verb: null, tiers: [{ name: 'Fußmatte', price: 20 }, { name: 'Webteppich', price: 70 }, { name: 'Flauschteppich', price: 160 }] },
  lamp: { name: 'Lampe', verb: 'Licht schalten', tiers: [{ name: 'Schirmlampe', price: 25 }, { name: 'Stehlampe', price: 80 }, { name: 'Neonbogenlampe', price: 180 }] },
  plant: { name: 'Pflanze', verb: 'Gießen', tiers: [{ name: 'Kaktus', price: 15 }, { name: 'Zimmerpalme', price: 45 }, { name: 'Dschungelpalme', price: 100 }] },
  desk: { name: 'Schreibtisch mit Computer', verb: 'Computer benutzen', tiers: [{ name: 'Klapptisch mit Laptop', price: 70 }, { name: 'Schreibtisch mit Computer', price: 190 }, { name: 'Arbeitsplatz mit zwei Bildschirmen', price: 400 }] },
  shelf: { name: 'Regal', verb: 'Bücher ansehen', tiers: [{ name: 'Bretterregal', price: 40 }, { name: 'Bücherregal', price: 120 }, { name: 'Vitrinenregal', price: 260 }] },
  wardrobe: { name: 'Garderobe', verb: 'Umziehen', tiers: [{ name: 'Kleiderhaken', price: 30 }, { name: 'Kleiderschrank', price: 110 }, { name: 'Ankleidezimmer', price: 260 }] },
  board: { name: 'Postkarten-Pinnwand', verb: 'Postkarten ansehen', tiers: [{ name: 'Korkbrett', price: 25 }, { name: 'Pinnwand', price: 70 }, { name: 'Galeriewand', price: 150 }] },
  trophy: { name: 'Trophäenwand', verb: 'Trophäen ansehen', tiers: [{ name: 'Wandbrett', price: 80 }, { name: 'Trophäenregal', price: 220 }, { name: 'Ehrenwand', price: 500 }] },
  garage: { name: 'Garagenbrett', verb: 'Schlüssel ansehen', tiers: [{ name: 'Schlüsselhaken', price: 40 }, { name: 'Schlüsselbrett', price: 100 }, { name: 'Garagenplan', price: 240 }] }
};

// Feste Plätze. level: ab welcher Wohnungsstufe der Platz zur Verfügung steht.
export const SLOTS = [
  { id: 'bed', item: 'bed', level: 1 },
  { id: 'sofa', item: 'sofa', level: 1 },
  { id: 'tv', item: 'tv', level: 1 },
  { id: 'kitchen', item: 'kitchen', level: 1 },
  { id: 'rug', item: 'rug', level: 1 },
  { id: 'lamp1', item: 'lamp', level: 1 },
  { id: 'plant1', item: 'plant', level: 1 },
  { id: 'desk', item: 'desk', level: 2 },
  { id: 'shelf', item: 'shelf', level: 2 },
  { id: 'wardrobe', item: 'wardrobe', level: 2 },
  { id: 'board', item: 'board', level: 2 },
  { id: 'plant2', item: 'plant', level: 2 },
  { id: 'trophy', item: 'trophy', level: 3 },
  { id: 'garage', item: 'garage', level: 3 },
  { id: 'lamp2', item: 'lamp', level: 3 },
  { id: 'plant3', item: 'plant', level: 3 }
];
export const slotById = (id) => SLOTS.find((s) => s.id === id) || null;

// Lage der Plätze je Stufe. Raum zentriert um (0,0): Rückwand bei z = -d/2 (Tür, Fenster), linke Wand x = -w/2 (Küche), rechte Wand x = +w/2 (Bett).
// rot: Blickrichtung des Möbels (0 = nach +z, Pi/2 = nach +x, -Pi/2 = nach -x, Pi = nach -z); size = [Breite, Tiefe] in Möbelrichtung; wall: Wandmontage
export function layout(level) {
  const L = LEVELS[Math.max(1, Math.min(3, level || 1))], w = L.w, d = L.d, xl = -w / 2, xr = w / 2, z0 = -d / 2, zf = d / 2;
  const winX = xr - 1.8, sofaX = -0.7;
  const P = {
    bed: { x: xr - 1.05, z: 0.3, rot: -Math.PI / 2, size: [1.5, 2.1] },
    sofa: { x: sofaX, z: zf - 1.0, rot: Math.PI, size: [2.0, 0.9] },
    tv: { x: xl + 2.3, z: z0 + 0.35, rot: 0, size: [1.4, 0.5] },
    kitchen: { x: xl + 0.38, z: z0 + 2.9, rot: Math.PI / 2, size: [1.9, 0.7] },
    rug: { x: 0, z: 0.5, rot: 0, size: [2.8, 1.9], flat: true },
    lamp1: { x: sofaX + 1.75, z: zf - 0.85, rot: 0, size: [0.4, 0.4] },
    plant1: { x: xr - 0.45, z: z0 + 0.45, rot: 0, size: [0.5, 0.5] },
    desk: { x: winX, z: z0 + 0.4, rot: 0, size: [1.5, 0.75] },
    shelf: { x: xr - 0.25, z: z0 + 1.4, rot: -Math.PI / 2, size: [1.3, 0.4] },
    wardrobe: { x: xl + 0.35, z: zf - 0.85, rot: Math.PI / 2, size: [1.1, 0.7] },
    board: { x: xr - 0.04, z: 0.3, rot: -Math.PI / 2, size: [1.7, 0.1], wall: true },
    plant2: { x: sofaX - 1.65, z: zf - 0.45, rot: 0, size: [0.5, 0.5] },
    trophy: { x: -0.3, z: z0 + 0.04, rot: 0, size: [2.0, 0.1], wall: true },
    garage: { x: xr - 0.04, z: zf - 1.25, rot: -Math.PI / 2, size: [1.0, 0.1], wall: true },
    lamp2: { x: sofaX + 2.6, z: zf - 0.85, rot: 0, size: [0.4, 0.4] },
    plant3: { x: xr - 0.45, z: zf - 0.45, rot: 0, size: [0.5, 0.5] }
  };
  // Dachloft: großes Fenster, Küche etwas weiter vor
  return { w, d, xl, xr, z0, zf, door: { x: xl + 0.95, z: z0 }, winX, plan: { x: xl + 1.5, z: z0 + 1.6 }, slots: P };
}

// Wohnungstüren je Stadt: freie Stelle auf dem Gehweg (walkSpot sucht ab diesem Wunschpunkt)
export const DOORS = [
  { id: 'home-nb', city: 'neonbay', name: 'Junos Wohnung', at: [-20, 190], house: 'Haus Möwenzeile 4' },
  { id: 'home-kh', city: 'kronhafen', name: 'Junos Zweitwohnung', at: [-140, 40], house: 'Backsteinhof 12' },
  { id: 'home-so', city: 'solseco', name: 'Junos Zweitwohnung', at: [10, 66], house: 'Casa Brunnenblick' }
];
