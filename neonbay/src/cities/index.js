import neonbay from './neonbay.js';
import kronhafen from './kronhafen.js';
import solSeco from './sol-seco.js';

export const CITIES = Object.freeze({ neonbay, kronhafen, solseco: solSeco });
export const cityOf = (id) => CITIES[id] || neonbay;
