// Kader-Editor: eigene Namen und Rückennummern je Mannschaft, als Text aus- und einlesbar. Ohne DOM.
// Die mitgelieferten Daten bleiben unverändert; gespeichert wird nur, was der Nutzer selbst einträgt.
import { NATIONS, CLUBS, byCode } from './teams.js';

export const MAX_NAME = 18, SIZE = 11;
const NAME = /^[\p{L}][\p{L} .'’-]*$/u;
export const cleanName = (v) => (typeof v === 'string' ? v.normalize('NFC').replace(/\s+/g, ' ').trim() : '');

// Prüft elf Einträge; Rückgabe: Fehlertext oder null
export function checkSquad(list) {
  if (!Array.isArray(list) || list.length !== SIZE) return 'Ein Kader braucht genau ' + SIZE + ' Spieler.';
  const names = new Set(), nums = new Set();
  for (let i = 0; i < SIZE; i++) {
    const p = list[i] || {}, n = cleanName(p.n);
    if (!n || n.length > MAX_NAME || !NAME.test(n)) return 'Spieler ' + (i + 1) + ': Name fehlt, ist zu lang (höchstens ' + MAX_NAME + ') oder hat unerlaubte Zeichen.';
    if (!Number.isInteger(p.num) || p.num < 1 || p.num > 99) return 'Spieler ' + (i + 1) + ': Rückennummer muss 1 bis 99 sein.';
    if (names.has(n.toLocaleLowerCase('de'))) return 'Der Name „' + n + '“ kommt doppelt vor.';
    if (nums.has(p.num)) return 'Die Nummer ' + p.num + ' ist doppelt vergeben.';
    names.add(n.toLocaleLowerCase('de')); nums.add(p.num);
  }
  return null;
}
const tidy = (list) => list.map((p) => ({ n: cleanName(p.n), num: p.num }));

// Gespeicherte Änderungen lesen; Unsinn wird stillschweigend verworfen
export function loadSquads(text) {
  const out = {};
  try { const d = JSON.parse(text); if (d && typeof d === 'object') for (const t of [...CLUBS, ...NATIONS]) if (Object.prototype.hasOwnProperty.call(d, t.code) && !checkSquad(d[t.code])) out[t.code] = tidy(d[t.code]); } catch (e) { /* neu anfangen */ }
  return out;
}
export const squadOf = (custom, code) => (custom && custom[code]) || byCode(code).players;

export function exportText(custom, codes = NATIONS.map((t) => t.code)) {
  return codes.map((code) => '# ' + code + ' ' + byCode(code).name + '\n' + squadOf(custom, code).map((p) => code + ';' + p.num + ';' + p.n).join('\n')).join('\n') + '\n';
}
// Einlesen: Zeilen "KÜRZEL;Nummer;Name". Alles oder nichts: bei einem Fehler wird nichts übernommen.
export function importText(text) {
  if (typeof text !== 'string' || !text.trim()) return { error: 'Der Text ist leer.' };
  if (text.length > 60000) return { error: 'Der Text ist zu lang.' };
  const found = new Map();
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim(); if (!line || line.startsWith('#')) continue;
    const parts = line.split(';');
    if (parts.length !== 3) return { error: 'Zeile ' + (i + 1) + ': erwartet wird KÜRZEL;Nummer;Name.' };
    const code = parts[0].trim().toUpperCase(), num = /^\d{1,2}$/.test(parts[1].trim()) ? Number(parts[1]) : NaN;
    if (!byCode(code)) return { error: 'Zeile ' + (i + 1) + ': unbekanntes Kürzel.' };
    if (!found.has(code)) found.set(code, []);
    found.get(code).push({ n: parts[2], num });
  }
  if (!found.size) return { error: 'Keine Spielerzeilen gefunden.' };
  const squads = {};
  for (const [code, list] of found) { const e = checkSquad(list); if (e) return { error: code + ': ' + e }; squads[code] = tidy(list); }
  return { squads };
}
