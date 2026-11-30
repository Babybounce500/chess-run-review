// Spielertypen: eigenes Werteprofil bei gleichem Können. p.typ = Kennung, p.star = 1 für die seltenen Ausnahmespieler.
// Die Stärke bleibt gleich (Marktwert und Gehalt hängen am Können), nur die Verteilung der 14 Werte ändert sich.
import { WEIGHT, ATTR } from '../config.js';
import { rand, int, pick, clamp } from '../rng.js';

export const NORMAL_CHANCE = 0.09;         // Anteil neuer Spieler mit ausgeprägtem Typ
export const STAR_CHANCE = 0.004;          // Ausnahmetalent im Nachwuchs
export const STAR_MAX = 14;                // so viele Ausnahmespieler höchstens gleichzeitig
export const STAR_START = 6;               // so viele hat die Startwelt mindestens
const STRENGTH = { normal: 1, star: 1.35 };

// Abweichungen in der Reihenfolge von ATTR; nicht genannte Werte bleiben
const mod = (o) => ATTR.map((k) => o[k] || 0);
export const TYPES = {
  zauberer: { name: 'Dribbelzauberer', pos: ['FL', 'ZM'], text: 'Klein, wendig, mit dem Ball am Fuß kaum zu stellen. Im Zweikampf Körper gegen Körper unterlegen.', mod: mod({ pass: 4, dribbling: 16, tempo: 8, kraft: -18, ausdauer: -3, uebersicht: 6, stellung: -4, zweikampf: -12 }) },
  torjaeger: { name: 'Tormaschine', pos: ['ST'], text: 'Lebt im Strafraum und braucht nur eine Gelegenheit. Am Spielaufbau nimmt er kaum teil.', mod: mod({ pass: -9, dribbling: -6, schuss: 12, ausdauer: -5, uebersicht: -6, stellung: 9, nerven: 11 }) },
  titan: { name: 'Titan im Tor', pos: ['TW'], text: 'Beherrscht den Strafraum mit Wucht und Ruhe. Mit dem Ball am Fuß eher schlicht.', mod: mod({ kraft: 14, stellung: 4, nerven: 8, strafraum: 8, fussspiel: -18, reflexe: -2 }) },
  libero: { name: 'Mitspielender Torwart', pos: ['TW'], text: 'Elfter Feldspieler mit feinem Fuß, dafür im Getümmel weniger robust.', mod: mod({ fussspiel: 20, stellung: 6, kraft: -10, strafraum: -6 }) },
  chef: { name: 'Eleganter Abwehrchef', pos: ['IV'], text: 'Löst Angriffe mit Auge und Stellungsspiel und eröffnet sauber. Die Grätsche braucht er selten.', mod: mod({ pass: 15, uebersicht: 13, stellung: 7, nerven: 7, kraft: -8, zweikampf: -5, tempo: -3 }) },
  abraeumer: { name: 'Abräumer', pos: ['IV', 'ZM'], text: 'Gewinnt die harten Bälle und räumt vor sich alles weg. Glänzen sollen andere.', mod: mod({ zweikampf: 13, kraft: 10, ausdauer: 5, pass: -9, uebersicht: -7, dribbling: -9 }) },
  spielmacher: { name: 'Spielmacher alter Schule', pos: ['ZM'], text: 'Sieht Pässe, bevor sie möglich sind, und lässt den Ball laufen statt sich selbst.', mod: mod({ pass: 12, uebersicht: 13, nerven: 6, dribbling: 3, tempo: -16, ausdauer: -12, zweikampf: -9 }) },
  freistoss: { name: 'Freistoßkünstler', pos: ['ZM', 'FL', 'AV'], text: 'Ruhende Bälle sind seine Bühne: Schuss und Flanke wie mit dem Lineal.', mod: mod({ pass: 5, schuss: 15, flanke: 15, nerven: 11, tempo: -6, kraft: -7, zweikampf: -6 }) },
  dauerlaeufer: { name: 'Dauerläufer', pos: ['AV', 'ZM', 'FL'], text: 'Läuft noch, wenn alle anderen stehen. Technisch ohne Zauberei.', mod: mod({ ausdauer: 19, tempo: 4, zweikampf: 4, dribbling: -9, schuss: -7, uebersicht: -5, flanke: -2 }) },
  kopfball: { name: 'Kopfballturm', pos: ['ST', 'IV'], text: 'Groß, wuchtig, in der Luft fast unschlagbar. Am Boden braucht er Zeit.', mod: mod({ kraft: 16, stellung: 9, tempo: -12, dribbling: -13, pass: -6 }) },
  blitz: { name: 'Flügelblitz', pos: ['FL', 'AV'], text: 'Zieht an der Linie jedem davon. Den Kopf hebt er oft erst spät.', mod: mod({ tempo: 15, dribbling: 5, ausdauer: 2, uebersicht: -10, stellung: -6, nerven: -6, kraft: -4 }) },
  wunderkind: { name: 'Wunderkind', pos: ['FL', 'ZM', 'ST'], maxAge: 18, starOnly: true, text: 'Spielt mit siebzehn, als hätte er nie etwas anderes getan. Körperlich noch nicht fertig.', mod: mod({ dribbling: 10, tempo: 8, uebersicht: 7, nerven: 3, kraft: -12, ausdauer: -9, zweikampf: -6 }) }
};

// Beschreibung eines Spielers für die Anzeige (null = kein besonderer Typ)
export function archetypeOf(p) {
  const t = p.typ && TYPES[p.typ];
  if (!t) return null;
  const grown = p.typ === 'wunderkind' && p.age > 21;
  return { id: p.typ, name: grown ? 'Früheres Wunderkind' : t.name, text: t.text, ausnahme: !!p.star };
}
export const eligible = (pos, age, star) => Object.keys(TYPES).filter((id) => { const t = TYPES[id]; return t.pos.includes(pos) && !(t.maxAge && age > t.maxAge) && (star || !t.starOnly); });
// Wert, der auf dieser Position nicht zum Können zählt, aber zum Typ gehört (entwickelt sich mit)
export const signature = (p, i) => !!(p.typ && TYPES[p.typ] && TYPES[p.typ].mod[i] >= 8);

const abilityRaw = (g, a) => { let s = 0, n = 0; for (let i = 0; i < g.length; i++) { s += a[i] * g[i]; n += g[i]; } return s / n; };

// Typ aufprägen: gewichtete Abweichungen heben sich auf, das Können bleibt
export function shape(p, id, star = false) {
  const t = TYPES[id], g = WEIGHT[p.pos], f = STRENGTH[star ? 'star' : 'normal'], keeper = p.pos === 'TW';
  const target = abilityRaw(g, p.a), delta = t.mod.map((v) => v * f);
  const n = g.reduce((a, b) => a + b, 0), mean = delta.reduce((a, v, i) => a + v * g[i], 0) / n;
  const a = p.a.map((v, i) => {
    if (g[i]) return clamp(v + delta[i] - mean, 1, 99);
    if (keeper || !delta[i]) return v;
    return clamp(delta[i] > 0 ? Math.max(v, target - 8 + delta[i]) : v + delta[i], 1, 99);
  });
  // An den Grenzen 1 und 99 geht etwas verloren: auf die übrigen Werte verteilen
  for (let k = 0; k < 6; k++) {
    const diff = target - abilityRaw(g, a); if (Math.abs(diff) < 0.05) break;
    for (let i = 0; i < a.length; i++) if (g[i]) a[i] = clamp(a[i] + diff, 1, 99);
  }
  p.a = a.map(Math.round);
  p.typ = id; if (star) p.star = 1;
  p.ab = Math.round(abilityRaw(g, p.a) * 10) / 10; p.pot = Math.max(p.pot, p.ab);
  return p;
}
export const livingStars = (w) => { let n = 0; for (const id in w.players) if (w.players[id].star) n++; return n; };

// Beim Entstehen: gelegentlich ein ausgeprägter Typ
export function maybeType(w, p) {
  if (rand(w) >= NORMAL_CHANCE) return p;
  const list = eligible(p.pos, p.age, false);
  return list.length ? shape(p, pick(w, list)) : p;
}

// Startwelt: zu den gewachsenen Ausnahmespielern kommen ein Wunderkind und so viele Größen, bis STAR_START erreicht ist
export function ensureStars(w) {
  const all = Object.values(w.players).filter((p) => p.club !== null);
  if (!all.some((p) => p.star && p.typ === 'wunderkind' && p.age <= 18)) {
    const kid = all.filter((p) => !p.star && p.age <= 18 && TYPES.wunderkind.pos.includes(p.pos)).sort((a, b) => b.pot - a.pot || a.id - b.id)[0];
    if (kid) { kid.pot = Math.max(kid.pot, 90 + int(w, 0, 4)); shape(kid, 'wunderkind', true); }
  }
  const pool = all.filter((p) => !p.star && p.age >= 20 && p.age <= 30).sort((a, b) => b.ab - a.ab || a.id - b.id).slice(0, 40);
  const used = new Set(all.filter((p) => p.star).map((p) => p.typ)), clubs = new Set(all.filter((p) => p.star).map((p) => p.club));
  while (livingStars(w) < STAR_START && pool.length) {
    const p = pool.splice(int(w, 0, pool.length - 1), 1)[0];
    // möglichst jeder Typ und Verein nur einmal
    const list = eligible(p.pos, p.age, true).filter((id) => !used.has(id));
    if (!list.length || clubs.has(p.club)) continue;
    const id = p.typ && list.includes(p.typ) ? p.typ : pick(w, list);
    shape(p, id, true); used.add(id); clubs.add(p.club);
  }
}
