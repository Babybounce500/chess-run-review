// Wegmarker auf der Stadtkarte: reine Logik ohne Oberfläche.
// Gespeichert in story.pins: { neonbay: [{ x, z, c }], kronhafen: [...], solseco: [...] }, höchstens 3 je Stadt.
export const MAX_PINS = 3;
export const PIN_EDGE = 290;          // innerhalb der Randmauer (edge 296)
export const PIN_REACH = 8;           // Meter bis zum automatischen Entfernen
export const PIN_COLORS = ['#ff2f7e', '#37e6e0', '#9dff5e'];
export const PIN_NAMES = ['Rosa', 'Türkis', 'Grün'];

const r1 = (v) => Math.round(v * 10) / 10;
const ok = (v) => typeof v === 'number' && Number.isFinite(v);

export const pinsOf = (story, city) => ((story && story.pins && Array.isArray(story.pins[city])) ? story.pins[city] : []);
export const inCity = (x, z) => ok(x) && ok(z) && Math.abs(x) <= PIN_EDGE && Math.abs(z) <= PIN_EDGE;

// Prüft eine Liste aus dem Spielstand: nur gültige Punkte in der Stadt, eindeutige Farben, höchstens MAX_PINS
export function cleanList(raw) {
  const out = [], used = new Set();
  if (!Array.isArray(raw)) return out;
  for (const p of raw) {
    if (out.length >= MAX_PINS) break;
    if (!p || typeof p !== 'object' || !inCity(p.x, p.z)) continue;
    let c = Number.isInteger(p.c) && p.c >= 0 && p.c < MAX_PINS && !used.has(p.c) ? p.c : -1;
    if (c < 0) c = [0, 1, 2].find((k) => !used.has(k));
    used.add(c); out.push({ x: r1(p.x), z: r1(p.z), c });
  }
  return out;
}
export function sanitizePins(raw, cityIds) {
  const out = {}, src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  for (const id of cityIds) { const own = Object.prototype.hasOwnProperty.call(src, id); const l = own ? cleanList(src[id]) : []; if (l.length) out[id] = l; }
  return out;
}

// Neuen Marker setzen. Bei vollem Satz wird der älteste ersetzt. Gibt den Marker oder null (ungültig) zurück.
export function addPin(story, city, x, z) {
  if (!story || !inCity(x, z)) return null;
  if (!story.pins || typeof story.pins !== 'object') story.pins = {};
  const list = Array.isArray(story.pins[city]) ? story.pins[city] : (story.pins[city] = []);
  if (list.length >= MAX_PINS) list.shift();
  const c = [0, 1, 2].find((k) => !list.some((p) => p.c === k));
  const pin = { x: r1(x), z: r1(z), c }; list.push(pin);
  return pin;
}
export function removePin(story, city, index) {
  const list = pinsOf(story, city);
  if (!Number.isInteger(index) || index < 0 || index >= list.length) return false;
  list.splice(index, 1); if (!list.length) delete story.pins[city];
  return true;
}
export function clearPins(story, city) { if (story && story.pins && story.pins[city]) { delete story.pins[city]; return true; } return false; }
// Marker unter einem Punkt (Radius in Metern), sonst -1
export function pinAt(story, city, x, z, radius) {
  let best = -1, bd = radius;
  pinsOf(story, city).forEach((p, i) => { const d = Math.hypot(p.x - x, p.z - z); if (d <= bd) { bd = d; best = i; } });
  return best;
}
// Aktiver Marker: der nächste zur Figur
export function activePin(story, city, me) {
  let best = null, bd = Infinity;
  pinsOf(story, city).forEach((p, i) => { const d = Math.hypot(p.x - me.x, p.z - me.z); if (d < bd) { bd = d; best = { ...p, i, d }; } });
  return best;
}
// Erreichte Marker entfernen; liefert die entfernten
export function reached(story, city, me, radius = PIN_REACH) {
  const hit = pinsOf(story, city).filter((p) => Math.hypot(p.x - me.x, p.z - me.z) <= radius);
  if (hit.length) { story.pins[city] = story.pins[city].filter((p) => !hit.includes(p)); if (!story.pins[city].length) delete story.pins[city]; }
  return hit;
}
// Ziele für Leitstrahl, Wegführung und Minikarte. Mit laufender Aufgabe tritt der Marker zurück (next).
export function pinTargets(story, city, me, mission) {
  const act = activePin(story, city, me);
  return pinsOf(story, city).map((p, i) => ({ x: p.x, z: p.z, tag: 'pin', pin: true, pinColor: p.c, active: !!act && act.i === i, beam: true, r: 3, next: !!mission || !(act && act.i === i), noArrow: false }));
}
