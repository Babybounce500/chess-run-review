// Die Spielwelt anlegen, speichern und prüfen. Alles reines JSON.
import { YEAR0, WARMUP, INFLATION, LEAGUES, TARGET, POS, IDENTITY } from './config.js';
import { rand, int, normal, clamp, shuffle } from './rng.js';
import { createPlayer } from './player.js';
import { clubName } from './names.js';
import { wageDemand } from './value.js';
import { buildSquads, wageBill } from './squad.js';
import { playSeason } from './season.js';
import { ensureStars } from './character/archetypes.js';
import { foundHall } from './character/legends.js';
import { assignStories } from './character/clubs.js';
import { validCharacter } from './character/validate.js';
import { validMarket } from './transfer/save.js';

const IDS = ['normal', 'normal', 'normal', 'ausbilder', 'ausbilder', 'verkaeufer', 'verkaeufer', 'investor', 'sparer', 'sparer'];
const COLORS = ['#e23b3b', '#2f6fe0', '#1f9e5a', '#f2b417', '#7a3fc4', '#f26a1b', '#11a8b8', '#d23c87', '#20242c', '#e9edf4', '#8a1f2d', '#0f3d7a'];

export function createWorld(seed = 1, { warmup = WARMUP } = {}) {
  const w = { v: 1, seed: seed >>> 0, rng: (seed >>> 0) || 1, year: YEAR0 - warmup, index: Math.pow(1 + INFLATION, -warmup), nextId: 1, leagues: {}, clubs: [], players: {}, history: [] };
  Object.defineProperty(w, 'names', { value: new Set(), writable: true, enumerable: false });
  const towns = new Set();
  for (const L of LEAGUES) {
    w.leagues[L.id] = { ...L, pool: 0 };
    const offsets = shuffle(w, Array.from({ length: L.size }, (_, i) => (i / (L.size - 1)) * 2 - 1));     // -1 schwach … 1 stark
    for (let i = 0; i < L.size; i++) {
      const level = L.level + offsets[i] * L.spread + normal(w, 0, 0.8), { town, name } = clubName(w, L.country, towns);
      const c = { id: w.clubs.length, name, town, color: [COLORS[int(w, 0, COLORS.length - 1)], COLORS[int(w, 0, COLORS.length - 1)]], league: L.id, identity: IDS[int(w, 0, IDS.length - 1)], youth: int(w, 2, 4), level: Math.round(level * 10) / 10, rep: 0, home: 0, cash: 0, revenue: 0, sales: 0, spent: 0, rival: null };
      c.home = c.rep = Math.round(clamp(L.level + offsets[i] * 12, 25, 95));
      w.clubs.push(c);
      for (const pos of POS) for (let k = 0; k < TARGET[pos]; k++) {
        const age = clamp(Math.round(normal(w, 25.5, 4.3)), 17, 35);
        const ab = clamp(level + (k === 0 ? 2.5 : k === 1 ? 0.5 : -3) + normal(w, 0, 3) - Math.max(0, 22 - age) * 1.5, 35, 93);
        const pot = ab + Math.max(0, 26 - age) * Math.abs(normal(w, 1.1, 0.8));
        const p = createPlayer(w, { country: L.country, pos, age, ab, pot: Math.min(95, pot) });
        p.club = c.id; p.wage = wageDemand(w, p); p.until = w.year + int(w, 1, 4); w.players[p.id] = p;
      }
    }
    const list = w.clubs.filter((c) => c.league === L.id);
    for (let i = 0; i < list.length; i += 2) if (list[i + 1]) { list[i].rival = list[i + 1].id; list[i + 1].rival = list[i].id; }
  }
  // Einnahmentopf je Liga aus den Anfangsgehältern, danach Startkasse
  const squads = buildSquads(w);
  for (const id in w.leagues) {
    const list = w.clubs.filter((c) => c.league === id), bill = list.reduce((a, c) => a + wageBill(w, squads[c.id]), 0);
    w.leagues[id].pool = bill / 0.57 / w.index;
    for (const c of list) { c.revenue = Math.round(wageBill(w, squads[c.id]) / IDENTITY[c.identity].wage); c.cash = Math.round(c.revenue * (0.15 + rand(w) * 0.2)); }
  }
  for (let i = 0; i < warmup; i++) playSeason(w);
  const past = w.history; w.history = [];
  for (const c of w.clubs) { c.insolvencies = 0; c.invested = 0; }
  // Charakter der Welt: Vereinsgeschichten, Gründungsgrößen der Ruhmeshalle, Ausnahmespieler
  assignStories(w, past);
  foundHall(w);
  ensureStars(w);
  return w;
}

export const serialize = (w) => JSON.stringify(w);
export function load(text) {
  let w; try { w = JSON.parse(text); } catch (e) { return null; }
  const num = Number.isFinite;
  if (!w || w.v !== 1 || !num(w.year) || !num(w.index) || !num(w.rng) || !num(w.nextId) || !w.leagues || !Array.isArray(w.clubs) || !w.players) return null;
  const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), color = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  if (!w.clubs.every((c, i) => c && c.id === i && own(w.leagues, c.league) && num(c.cash) && num(c.revenue) && own(IDENTITY, c.identity) && typeof c.name === 'string' && Array.isArray(c.color) && c.color.length === 2 && c.color.every(color))) return null;
  for (const id in w.players) { const p = w.players[id]; if (!p || String(p.id) !== id || !POS.includes(p.pos) || !num(p.ab) || !num(p.age) || !Array.isArray(p.a) || p.a.length !== 14 || !(p.club === null || w.clubs[p.club]) || typeof p.n !== 'string' || !p.a.every(num) || !['games', 'goals', 'assists', 'mins', 'wage', 'until'].every((k) => p[k] === undefined || num(p[k]))) return null; }
  if (!validCharacter(w) || !validMarket(w)) return null;
  Object.defineProperty(w, 'names', { value: new Set(Object.values(w.players).map((p) => p.n)), writable: true, enumerable: false });
  return w;
}
