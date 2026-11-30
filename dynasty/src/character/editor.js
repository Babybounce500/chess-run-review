// Namens-Editor als Datenschicht: Spieler und Vereine umbenennen, Namenspakete als JSON aus- und einlesen.
// Ein Import wird ganz übernommen oder gar nicht; die Welt bleibt bei jedem Fehler unverändert.
import { nameOk, PLAYER_MAX, CLUB_MAX, NICK_MAX } from './validate.js';

export const PACK = 'eleven-dynasty-namen';
export const PACK_LIMIT = 400000;          // Zeichen
const NUMBER = /^(0|[1-9][0-9]{0,8})$/;
const plain = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const only = (o, keys) => Object.keys(o).every((k) => keys.includes(k));
const clean = (s) => (typeof s === 'string' ? s.normalize('NFC').trim() : s);
const key = (s) => s.toLocaleLowerCase('de');
const playerNameOk = (s) => nameOk(s, PLAYER_MAX, { digits: false });

export function exportNames(w, { players, clubs } = {}) {
  const spieler = {}, vereine = {};
  for (const id of players || Object.keys(w.players)) if (Object.hasOwn(w.players, id)) spieler[id] = w.players[id].n;
  for (const id of clubs || w.clubs.map((c) => c.id)) { const c = w.clubs[id]; if (c) vereine[id] = { name: c.name, ort: c.town, ...(c.story ? { spitzname: c.story.nick } : {}) }; }
  return JSON.stringify({ art: PACK, v: 1, seed: w.seed, spieler, vereine });
}

// Prüft das Paket vollständig. anySeed: auch Pakete aus einer anderen Welt annehmen (Nummern meinen dann andere Spieler)
export function importNames(w, text, { anySeed = false } = {}) {
  const errors = [], fail = (m) => ({ ok: false, errors: m ? [m] : errors.slice(0, 20), players: 0, clubs: 0, skipped: 0 });
  if (typeof text !== 'string' || text.length > PACK_LIMIT) return fail('Datei fehlt oder ist zu groß');
  let d; try { d = JSON.parse(text); } catch (e) { return fail('Keine gültige JSON-Datei'); }
  if (!plain(d) || d.art !== PACK || d.v !== 1 || !only(d, ['art', 'v', 'seed', 'spieler', 'vereine'])) return fail('Kein Namenspaket dieser Version');
  if (!anySeed && d.seed !== w.seed) return fail('Das Paket gehört zu einer anderen Spielwelt');
  const spieler = d.spieler === undefined ? {} : d.spieler, vereine = d.vereine === undefined ? {} : d.vereine;
  if (!plain(spieler) || !plain(vereine)) return fail('Spieler oder Vereine haben die falsche Form');

  const players = new Map(), clubs = new Map(); let skipped = 0;
  for (const id of Object.keys(spieler)) {
    if (!NUMBER.test(id)) { errors.push('Ungültige Spielernummer'); continue; }
    const n = clean(spieler[id]);
    if (!playerNameOk(n)) { errors.push('Spieler ' + id + ': Name unzulässig'); continue; }
    if (Object.hasOwn(w.players, id)) players.set(id, n); else skipped++;     // inzwischen aus der Welt verschwunden
  }
  for (const id of Object.keys(vereine)) {
    const c = NUMBER.test(id) ? w.clubs[Number(id)] : null, v = vereine[id];
    if (!c || !plain(v) || !only(v, ['name', 'ort', 'spitzname'])) { errors.push('Verein ' + (NUMBER.test(id) ? id : '?') + ': unbekannt oder falsche Form'); continue; }
    const next = { name: v.name === undefined ? c.name : clean(v.name), town: v.ort === undefined ? c.town : clean(v.ort), nick: v.spitzname === undefined ? null : clean(v.spitzname) };
    if (!nameOk(next.name, CLUB_MAX) || !nameOk(next.town, CLUB_MAX) || (next.nick !== null && (!nameOk(next.nick, NICK_MAX) || !c.story))) { errors.push('Verein ' + id + ': Name unzulässig'); continue; }
    clubs.set(Number(id), next);
  }
  if (errors.length) return fail();

  // Nach dem Import muss alles eindeutig bleiben; geprüft wird nur, was sich ändert
  const unique = (entries, label) => {
    const count = new Map(); for (const [v] of entries) count.set(key(v), (count.get(key(v)) || 0) + 1);
    for (const [v, changed] of entries) if (changed && count.get(key(v)) > 1) errors.push(label + ' doppelt: ' + v);
  };
  unique([...Object.keys(w.players).map((id) => { const n = players.get(id) ?? w.players[id].n; return [n, n !== w.players[id].n]; }), ...(w.hall || []).map((e) => [e.n, false])], 'Spielername');
  unique(w.clubs.map((c) => { const n = clubs.get(c.id)?.name ?? c.name; return [n, n !== c.name]; }), 'Vereinsname');
  unique(w.clubs.map((c) => { const n = clubs.get(c.id)?.town ?? c.town; return [n, n !== c.town]; }), 'Ort');
  if (errors.length) return fail();

  let changedPlayers = 0, changedClubs = 0;
  for (const [id, n] of players) { const p = w.players[id]; if (p.n !== n) { p.n = n; changedPlayers++; } }
  for (const [id, v] of clubs) {
    const c = w.clubs[id]; if (c.name === v.name && c.town === v.town && (v.nick === null || v.nick === c.story.nick)) continue;
    c.name = v.name; c.town = v.town; if (v.nick !== null) c.story.nick = v.nick; changedClubs++;
  }
  if (w.names) w.names = new Set(Object.values(w.players).map((p) => p.n));
  return { ok: true, errors: [], players: changedPlayers, clubs: changedClubs, skipped };
}

const pack = (w, spieler, vereine) => JSON.stringify({ art: PACK, v: 1, seed: w.seed, spieler, vereine });
export function renamePlayer(w, id, name) {
  if (!Object.hasOwn(w.players, String(id))) return { ok: false, errors: ['Spieler unbekannt'] };
  return importNames(w, pack(w, { [id]: name }, {}));
}
// changes: { name?, ort?, spitzname? }
export function renameClub(w, id, changes) {
  if (!plain(changes)) return { ok: false, errors: ['Nichts zu ändern'] };
  return importNames(w, pack(w, {}, { [id]: changes }));
}
