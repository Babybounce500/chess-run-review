// Spielstände: drei Plätze, strenge Prüfung. Nichts Geladenes wird ungeprüft übernommen.
export const PREFIX = 'tortuga_';
export const SLOTS = 3;
const MAX_TEXT = 200000;

// Alle Merker und Gesprächsfragen, die im Inhalt vorkommen
export function knownFlags(game) {
  const flags = new Set([game.endFlag, 'intro']);
  const walk = (x) => { if (!x || typeof x !== 'object') return; if (typeof x.set === 'string') flags.add(x.set); if (typeof x.learn === 'string') flags.add('k.' + x.learn); Object.values(x).forEach(walk); };
  for (const t of game.triggers || []) flags.add(t.flag);
  // Merker aus früheren Fassungen bleiben gültig
  for (const f of game.legacyFlags || []) flags.add(f);
  walk(game);
  for (const [d, dlg] of Object.entries(game.dialogs)) for (const node of Object.values(dlg.nodes)) for (const c of node.choices) if (c.once) flags.add('asked.' + d + '.' + c.id);
  return flags;
}

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const int = (x, max) => Number.isInteger(x) && x >= 0 && x <= max;
const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const fail = (why) => { throw new Error(why); };

// Liefert eine saubere Kopie oder wirft einen Fehler
export function validate(game, s) {
  if (!isObj(s) || s.v !== 1) fail('Unbekanntes Format');
  const keys = ['v', 'scene', 'spawn', 'inv', 'flags', 'dialog', 'duel', 'said', 'tips', 'log', 'moves', 'seed', 'tries'];
  if (Object.keys(s).some((k) => !keys.includes(k))) fail('Unbekanntes Feld');
  if (!own(game.scenes, s.scene)) fail('Unbekannte Szene');
  if (!own(game.scenes[s.scene].spawns, s.spawn)) fail('Unbekannter Startpunkt');
  if (!Array.isArray(s.inv) || new Set(s.inv).size !== s.inv.length || !s.inv.every((i) => own(game.items, i))) fail('Ungültiges Inventar');
  if (!s.inv.includes(game.compass)) fail('Der Kompass fehlt');
  const flags = knownFlags(game);
  if (!isObj(s.flags) || !Object.entries(s.flags).every(([k, v]) => flags.has(k) && v === true)) fail('Unbekannter Merker');
  if (s.dialog !== null) fail('Gespräch im Spielstand');
  // Stände aus Etappe 1 kennen duel, seed und tries noch nicht
  if (s.duel !== undefined && s.duel !== null) fail('Gefecht im Spielstand');
  if (s.seed !== undefined && !int(s.seed, 4294967295)) fail('Ungültiger Zufallswert');
  if (s.tries !== undefined && !int(s.tries, 1000000)) fail('Ungültige Gefechtszahl');
  if (!isObj(s.said) || Object.keys(s.said).length > 3000 || !Object.entries(s.said).every(([k, v]) => k.length < 120 && int(v, 1000000))) fail('Ungültige Zähler');
  if (!isObj(s.tips) || !Object.entries(s.tips).every(([k, v]) => game.tasks.some((t) => t.id === k) && int(v, 3))) fail('Ungültige Tipps');
  if (!Array.isArray(s.log) || s.log.length > 200 || !s.log.every((l) => Array.isArray(l) && l.length === 2 && own(game.speakers, l[0]) && typeof l[1] === 'string' && l[1].length < 600)) fail('Ungültiges Protokoll');
  if (!int(s.moves, 10000000)) fail('Ungültige Zugzahl');
  return {
    v: 1, scene: s.scene, spawn: s.spawn, inv: [...s.inv], flags: Object.fromEntries(Object.keys(s.flags).map((k) => [k, true])), dialog: null, duel: null, seed: s.seed === undefined ? 1 + (s.moves % 97) : s.seed, tries: s.tries || 0,
    said: Object.fromEntries(Object.entries(s.said).filter(([k]) => k !== '__proto__')), tips: { ...s.tips }, log: s.log.map((l) => [l[0], l[1]]), moves: s.moves
  };
}

export const serialize = (state) => JSON.stringify({ game: 'brise', state: { ...state, dialog: null, duel: null } });
export function parse(game, text) {
  if (typeof text !== 'string' || text.length > MAX_TEXT) fail('Zu groß oder leer');
  let o; try { o = JSON.parse(text.trim()); } catch (e) { fail('Kein gültiger Spielstand'); }
  if (!isObj(o) || o.game !== 'brise') fail('Das ist kein Spielstand dieses Spiels');
  return validate(game, o.state);
}

// storage: localStorage oder ein Ersatz mit getItem/setItem/removeItem
export function createStore(game, storage) {
  const key = (n) => PREFIX + 'slot_' + n;
  const read = (k) => { try { return storage.getItem(k); } catch (e) { return null; } };
  const write = (k, v) => { try { storage.setItem(k, v); return true; } catch (e) { return false; } };
  return {
    save: (n, state) => write(key(n), serialize(state)),
    load(n) { const raw = read(key(n)); if (raw === null) return { empty: true }; try { return { state: parse(game, raw) }; } catch (e) { return { broken: e.message }; } },
    remove(n) { try { storage.removeItem(key(n)); } catch (e) { /* gesperrt */ } },
    settings() {
      const def = { slot: 1, blub: true, sound: true };
      try { const o = JSON.parse(read(PREFIX + 'settings')); return { slot: [1, 2, 3].includes(o.slot) ? o.slot : 1, blub: o.blub !== false, sound: o.sound !== false }; } catch (e) { return def; }
    },
    saveSettings: (o) => write(PREFIX + 'settings', JSON.stringify(o))
  };
}
