// Die drei Erzählbögen: Neon Bay -> Kronhafen -> Sol Seco. Reine Daten und Regeln, ohne Inhalte der Missionen.
// Hauptmissionen werden am Buchstaben "m" erkannt; die Brückenmissionen (m60, m90) schließen einen Bogen ab.
export const ARCS = [
  { id: 'neonbay', city: 'neonbay', first: 1, last: 5,
    mains: ['m11', 'm12', 'm13', 'm21', 'm22', 'm23', 'm31', 'm32', 'm33', 'm41', 'm42', 'm43', 'm51', 'm52', 'm53'], bridge: 'm60' },
  { id: 'kronhafen', city: 'kronhafen', first: 6, last: 8, needs: 'm60',
    mains: ['m61', 'm62', 'm63', 'm71', 'm72', 'm73', 'm81', 'm82', 'm83'], bridge: 'm90' },
  { id: 'solseco', city: 'solseco', first: 9, last: 11, needs: 'm90',
    mains: ['m91', 'm92', 'm93', 'm101', 'm102', 'm103', 'm111', 'm112', 'm113'] }
];
export const CITY_IDS = ARCS.map((a) => a.city);
export const arcOf = (city) => ARCS.find((a) => a.city === (city || 'neonbay')) || ARCS[0];
export const arcIds = (arc) => [...arc.mains, ...(arc.bridge ? [arc.bridge] : [])];
// Ist der Bogen freigeschaltet? Neon Bay immer; die anderen, wenn die Brückenmission davor erledigt ist.
export const arcOpen = (story, arc) => !arc.needs || !!story.done[arc.needs];
// Der Bogen, in dem die Geschichte gerade weitergeht (null = alles erledigt)
export const currentArc = (story) => ARCS.find((a) => arcOpen(story, a) && arcIds(a).some((id) => !story.done[id])) || null;

// Bedingungen für Schritte und Varianten, nur aus dem Spielstand (nie aus neuem Zufall)
//   { ending: 1 } | { ending: [2, 3] } | { choice: ['m31', 'spott'] } | { choice: ['m41', ['hilft']] } | { nia: 5 } | { not: {...} } | { all: [...] }
export function passes(story, c) {
  if (!c) return true;
  if (c.all) return c.all.every((x) => passes(story, x));
  if (c.not) return !passes(story, c.not);
  if (c.ending !== undefined && !(Array.isArray(c.ending) ? c.ending : [c.ending]).includes(story.ending || 0)) return false;
  if (c.choice) { const [k, v] = c.choice, have = (story.choices || {})[k]; if (Array.isArray(v) ? !v.includes(have) : have !== v) return false; }
  if (c.nia !== undefined && !((story.nia || 0) >= c.nia)) return false;
  if (c.keep && !(story.keepsakes || []).includes(c.keep)) return false;
  if (c.trust !== undefined && !((story.trust || 0) >= c.trust)) return false;
  return true;
}
// Wirksame Schritte einer Aufgabe: Schritte mit nicht erfüllter Bedingung (if) entfallen, Varianten (v) überlagern den Schritt
export function stepsFor(q, story) {
  const out = [];
  for (const step of q.steps) {
    if (step.if && !passes(story, step.if)) continue;
    let s = step;
    if (step.v) for (const v of step.v) if (passes(story, v.if)) { s = { ...s, ...v.set }; }
    out.push(s);
  }
  return out;
}
