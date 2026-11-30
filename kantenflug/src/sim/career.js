// Karriere als reine Daten und Regeln: neun Auftritte, Rivalen mit Richterwertung, Werkstatt. Ohne Browser testbar.
import { goalsFor } from './sim.js';

export const RIVALS = { juno: 'Juno Falk', mika: 'Mika Stahl', nyra: 'Nyra Voss' };
const score = (id, park, title, text, targets) => ({ id, park, type: 'score', title, text, targets });
const goals = (id, park, title, text, targets) => ({ id, park, type: 'goals', title, text, targets });
const final = (id, park, title, text, rival, marks, ref) => ({ id, park, type: 'final', title, text, rival, marks, ref });
// targets: Schwellen für 1, 2 und 3 Sterne
export const EVENTS = [
  score('d1', 'dachviertel', 'Erste Runde', 'Zeig dem Viertel, dass du fahren kannst.', [3000, 7000, 14000]),
  goals('d2', 'dachviertel', 'Auftragsfahrt', 'Erfülle Park-Ziele in einem Lauf.', [2, 3, 4]),
  final('d3', 'dachviertel', 'Dachfinale', 'Juno gibt das Dach nicht kampflos her.', 'juno', [6, 5, 5, 6], { points: 14000, combo: 6000 }),
  score('h1', 'hafen', 'Frachtprobe', 'Am Kai zählt Anlauf.', [8000, 16000, 28000]),
  goals('h2', 'hafen', 'Hafenaufträge', 'Becken, Spine und Geländer warten.', [3, 4, 5]),
  final('h3', 'hafen', 'Kaimeisterschaft', 'Mika fährt jede Stange sauber.', 'mika', [7, 7, 6, 7], { points: 24000, combo: 10000 }),
  score('g1', 'gipfel', 'Neuschnee', 'Das Brett ist neu, der Berg nicht gnädig.', [10000, 22000, 38000]),
  goals('g2', 'gipfel', 'Gipfelaufträge', 'Spalte, Grat und Box.', [3, 4, 5]),
  final('g3', 'gipfel', 'Große Finalshow', 'Nyra hat hier noch nie verloren.', 'nyra', [8, 8, 8, 8], { points: 34000, combo: 15000 })
];
export const JUDGES = ['Punkte', 'Vielfalt', 'Größte Kombo', 'Sauberkeit'];

export const UPGRADES = [
  { id: 'push', name: 'Kugellager', text: 'mehr Anschub und Tempo' },
  { id: 'pop', name: 'Sprungkraft', text: 'höhere Sprünge' },
  { id: 'balance', name: 'Gleichgewicht', text: 'ruhigeres Grinden und Manual' },
  { id: 'spin', name: 'Drehfreude', text: 'schnellere Drehungen' }
];
export const UPGRADE_COST = [150, 300, 500];
export const LOOKS = {
  outfit: [{ id: 'lagune', name: 'Lagune', color: null, cost: 0 }, { id: 'glut', name: 'Glut', color: 0xff4d3a, cost: 200 }, { id: 'veilchen', name: 'Veilchen', color: 0x8f5bff, cost: 200 }, { id: 'sonne', name: 'Sonne', color: 0xffc21f, cost: 250 }, { id: 'nacht', name: 'Nacht', color: 0x2b3566, cost: 300 }],
  deck: [{ id: 'standard', name: 'Standard', color: null, cost: 0 }, { id: 'neon', name: 'Neon', color: 0x39ff9a, cost: 200 }, { id: 'rose', name: 'Rose', color: 0xff5fa8, cost: 200 }, { id: 'eis', name: 'Eis', color: 0x8fe8ff, cost: 250 }, { id: 'gold', name: 'Gold', color: 0xffcf4d, cost: 600 }]
};

export function judge(event, s) {
  const trick = Math.min(1, s.score / (event.ref.points * 0.25));   // wer kaum fährt, bekommt auch keine Sauberkeitsnote
  const marks = [10 * s.score / event.ref.points, Object.keys(s.used).length * 0.8, 10 * s.stats.bestCombo / event.ref.combo, (10 - s.stats.bails * 1.5) * trick];
  return marks.map((m) => Math.round(Math.max(0, Math.min(10, m)) * 10) / 10);
}
const total = (list) => Math.round(list.reduce((a, b) => a + b, 0) * 10) / 10;
export function evaluate(event, s) {
  if (event.type === 'score') { const stars = event.targets.filter((t) => s.score >= t).length; return { stars, value: s.score }; }
  if (event.type === 'goals') { const done = goalsFor(event.park).filter((g) => s.goals[g.id]).length; return { stars: event.targets.filter((t) => done >= t).length, value: done }; }
  const mine = judge(event, s), me = total(mine), rival = total(event.marks);
  return { stars: me > rival ? 1 + (me >= rival + 3 ? 1 : 0) + (me >= rival + 6 ? 1 : 0) : 0, value: me, rival, marks: mine };
}
export function targetText(event) {
  const n = (v) => v.toLocaleString('de-DE');
  if (event.type === 'score') return 'Ziel: ' + n(event.targets[0]) + ' Punkte (Sterne bei ' + event.targets.map(n).join(' / ') + ')';
  if (event.type === 'goals') return 'Ziel: ' + event.targets[0] + ' Park-Ziele (Sterne bei ' + event.targets.join(' / ') + ')';
  return 'Ziel: mehr als ' + String(total(event.marks)).replace('.', ',') + ' Richterpunkte gegen ' + RIVALS[event.rival];
}
// Anzeige während des Laufs
export function progressText(event, s) {
  if (event.type === 'final') { const r = evaluate(event, s); return 'Richter: ' + String(r.value).replace('.', ',') + ' · ' + RIVALS[event.rival] + ': ' + String(r.rival).replace('.', ','); }
  if (event.type === 'goals') return 'Ziele: ' + goalsFor(event.park).filter((g) => s.goals[g.id]).length + ' / ' + event.targets[0];
  const next = event.targets.find((t) => s.score < t);
  return next ? 'Nächster Stern: ' + next.toLocaleString('de-DE') : 'Drei Sterne erreicht';
}

export function freshProfile() { return { credits: 0, stars: {}, upgrades: { push: 0, pop: 0, balance: 0, spin: 0 }, owned: { lagune: true, standard: true }, outfit: 'lagune', deck: 'standard' }; }
// Gespeichertes streng prüfen; Unbekanntes fällt weg
export function checkProfile(raw) {
  const p = freshProfile(); if (!raw || typeof raw !== 'object') return p;
  const int = (v, max) => (Number.isInteger(v) && v >= 0 ? Math.min(v, max) : 0);
  p.credits = int(raw.credits, 1e6);
  for (const e of EVENTS) { const n = int(raw.stars && raw.stars[e.id], 3); if (n) p.stars[e.id] = n; }
  for (const u of UPGRADES) p.upgrades[u.id] = int(raw.upgrades && raw.upgrades[u.id], 3);
  for (const kind of ['outfit', 'deck']) { for (const item of LOOKS[kind]) if (raw.owned && raw.owned[item.id] === true) p.owned[item.id] = true; if (LOOKS[kind].some((i) => i.id === raw[kind]) && p.owned[raw[kind]]) p[kind] = raw[kind]; }
  return p;
}
export const unlocked = (profile, id) => { const i = EVENTS.findIndex((e) => e.id === id); return i === 0 || (i > 0 && (profile.stars[EVENTS[i - 1].id] || 0) > 0); };
export const starCount = (profile) => Object.values(profile.stars).reduce((a, b) => a + b, 0);
// Ergebnis verbuchen: Sterne behalten das Beste, Funken gibt es für jede Fahrt, neue Sterne bringen den Löwenanteil
export function settle(profile, event, s) {
  const r = evaluate(event, s), before = profile.stars[event.id] || 0;
  const earned = Math.min(200, Math.floor(s.score / 200)) + Math.max(0, r.stars - before) * 150;
  if (r.stars > before) profile.stars[event.id] = r.stars;
  profile.credits += earned;
  return { ...r, earned, newStars: Math.max(0, r.stars - before) };
}
export function buyUpgrade(profile, id) {
  const level = profile.upgrades[id]; if (level === undefined || level >= 3 || profile.credits < UPGRADE_COST[level]) return false;
  profile.credits -= UPGRADE_COST[level]; profile.upgrades[id] = level + 1; return true;
}
export function buyLook(profile, kind, id) {
  const item = LOOKS[kind] && LOOKS[kind].find((i) => i.id === id); if (!item) return false;
  if (!profile.owned[id]) { if (profile.credits < item.cost) return false; profile.credits -= item.cost; profile.owned[id] = true; }
  profile[kind] = id; return true;
}
