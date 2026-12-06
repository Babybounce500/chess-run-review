// Kleidung für Juno (alle Namen erfunden). Ein Outfit überschreibt Felder von CHARACTERS.juno.look
// (jacket, pants, inner, accent, shoes, sole, laces, outfit, cut, cap, extras …). Alles andere bleibt Juno.
import { CHARACTERS } from './characters.js';

const BASE = CHARACTERS.juno.look;                   // Originalfigur (Wachtjacke)
export const OUTFITS = {
  standard: { name: 'Wachtjacke', price: 0, note: 'Orange Jacke der Hafenwacht', look: {} },
  strand: { name: 'Strandhemd', price: 50, note: 'Luftig, sonnengelb', look: { outfit: 'tee', jacket: '#ffd34d', pants: '#e8dcc0', accent: '#37c9a8', shoes: '#f4ede4', sole: '#37c9a8', laces: '#ffffff', extras: ['headband'] } },
  hoodie: { name: 'Lila Kapuzenpulli', price: 120, note: 'Bequem für lange Fahrten', look: { outfit: 'hoodie', jacket: '#7a4cd6', pants: '#2a2a3a', accent: '#ffd34d', shoes: '#f4ede4', sole: '#7a4cd6', laces: '#ffd34d', extras: ['cargo'] } },
  matrose: { name: 'Hafenmatrose', price: 180, note: 'Marineblau mit Schal', look: { outfit: 'jacket', jacket: '#1d3d63', inner: '#f4ede4', pants: '#f4ede4', accent: '#ff5a2d', shoes: '#241a20', sole: '#120e16', cut: 2, cap: '#1d3d63', laces: '#f4ede4', extras: ['scarf', 'badge'] } },
  street: { name: 'Nachtstraße', price: 250, note: 'Schwarz mit pinken Kanten und Rucksack', look: { outfit: 'hoodie', jacket: '#1b1b24', pants: '#3a3f55', accent: '#ff2f7e', shoes: '#ff2f7e', sole: '#f4ede4', laces: '#ffffff', extras: ['backpack', 'headband', 'earring'] } },
  poncho: { name: 'Wüstenmantel', price: 300, note: 'Sandfarben, schützt vor Staub', look: { outfit: 'coat', jacket: '#c98a4b', inner: '#f1dfb0', pants: '#6b4f33', accent: '#b0402f', shoes: '#5a3a22', sole: '#2a2030', cut: 2, cap: '#e9d8a0', laces: '#f1dfb0', extras: ['scarf'] } },
  kapitaen: { name: 'Kapitänsmantel', price: 400, note: 'Für die Ehrenrunde im Hafen', look: { outfit: 'coat', jacket: '#27406e', inner: '#f4ede4', pants: '#1d2238', accent: '#ffd34d', shoes: '#15131c', sole: '#0c0a12', cut: 2, cap: '#1d2b55', laces: '#ffd34d', extras: ['badge', 'tie'] } },
  abend: { name: 'Abendanzug', price: 600, note: 'Dunkel, schmal, mit Krawatte', look: { outfit: 'jacket', jacket: '#1b1930', inner: '#f4ede4', pants: '#1b1930', accent: '#c43d7a', shoes: '#15131c', sole: '#0c0a12', laces: '#15131c', extras: ['tie'] } },
  neon: { name: 'Neon-Jacke', price: 900, note: 'Leuchtet auch im Regen', look: { outfit: 'jacket', jacket: '#37e6e0', inner: '#14122a', pants: '#14122a', accent: '#ff2f7e', shoes: '#ff2f7e', sole: '#37e6e0', laces: '#ffffff', extras: ['stripes', 'headband', 'gloves'] } },
  gala: { name: 'Galamantel', price: 1500, note: 'Purpur und Gold, nur für große Abende', look: { outfit: 'coat', jacket: '#7a1f4a', inner: '#ffd34d', pants: '#1d1a2e', accent: '#ffd34d', shoes: '#ffd34d', sole: '#2a2030', laces: '#7a1f4a', extras: ['scarf', 'badge', 'earring'] } }
};
export const OUTFIT_IDS = Object.keys(OUTFITS).filter((k) => k !== 'standard');

// Das fertige Aussehen für ein Outfit (Haut, Haar, Größe bleiben von Juno)
export function lookFor(id) {
  const o = OUTFITS[id] || OUTFITS.standard;
  return { ...BASE, ...o.look };
}
// Zieht Juno an (setzt die Figur für Ansicht, Gespräche und Porträt). Gibt die gewählte Kennung zurück.
export function applyOutfit(id) {
  const key = OUTFITS[id] ? id : 'standard';
  CHARACTERS.juno.look = key === 'standard' ? BASE : lookFor(key);
  return key;
}
export const wornOutfit = (story) => (story && OUTFITS[story.outfit] && (story.outfit === 'standard' || (story.outfits || []).includes(story.outfit)) ? story.outfit : 'standard');
// Umziehen: nur besessene Outfits; gibt true bei Erfolg
export function wear(story, id) {
  if (!OUTFITS[id] || (id !== 'standard' && !(story.outfits || []).includes(id))) return false;
  story.outfit = id; return true;
}
