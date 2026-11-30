// Brücke zwischen Manager und Spiel: Aufstellung in der Reihenfolge der Engine (4-4-2) und Kennzahl der Elf.
// Engine-Reihenfolge: TW, LV, IV, IV, RV, LM, ZM, ZM, RM, ST, ST
export const SLOTS = ['TW', 'AV', 'IV', 'IV', 'AV', 'FL', 'ZM', 'ZM', 'ZM', 'ST', 'ST'];
export const HOME = 1.6;                     // Heimvorteil in Könnenspunkten, in Rechenmodell und Engine gleich
// Wie gut passt ein Spieler auf eine Position? Abzug in Könnenspunkten.
export const misfit = (p, pos) => (p.pos === pos ? 0 : p.alt.includes(pos) ? 2.5 : p.pos === 'TW' || pos === 'TW' ? 40 : 7);
// Leistung heute: Können, Passung, Form, Frische
export const today = (p, pos) => p.ab - misfit(p, pos) + p.form * 0.4 - Math.max(0, 85 - (p.fit ?? 100)) * 0.12;

// Beste Elf aus den verfügbaren Spielern (erst die Spezialisten, dann der Rest)
export function pickEleven(players) {
  const free = new Set(players), eleven = Array(11).fill(null);
  for (const strict of [true, false]) SLOTS.forEach((pos, i) => {
    if (eleven[i]) return;
    let best = null, value = -1e9;
    for (const p of free) { if (strict && p.pos !== pos) continue; const v = today(p, pos); if (v > value) { value = v; best = p; } }
    if (best && (!strict || value > -1e8)) { eleven[i] = best; free.delete(best); }
  });
  return { eleven, bench: [...free].sort((a, b) => b.ab - a.ab) };
}
export function teamRating(eleven) {
  let sum = 0, n = 0;
  eleven.forEach((p, i) => { if (p) { sum += today(p, SLOTS[i]); n++; } });
  return n ? sum / n - (11 - n) * 6 : 20;
}
// Werte für die Engine; shift hebt oder senkt alle Werte (Heimvorteil, Passung, Frische)
export function engineTeam(eleven, bonus = 0) {
  return eleven.map((p, i) => { const shift = bonus + (p ? today(p, SLOTS[i]) - p.ab : -20); return (p ? p.a : Array(14).fill(30)).map((v) => Math.max(1, Math.min(99, v + shift))); });
}
