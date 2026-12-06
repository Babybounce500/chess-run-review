// Strenge Prüfung gespeicherter Daten: Nur bekannte Werte werden übernommen, alles andere fällt weg.
import { MAP, SPECS, specOf } from '../config.js';
import { freshStory, QUESTS, RACES, PAINTS, VEHICLES, vehiclesOf } from './engine.js';
import { CITY_IDS } from './arcs.js';
import { CARDS } from '../content/shops.js';
import { OUTFITS } from '../content/outfits.js';
import { TARGET_IDS } from '../content/donations.js';
import { CHARACTERS } from '../content/characters.js';
import { carPenetration } from '../vehicles.js';
import { sanitizePins } from '../pins.js';
import { sanitizeHome } from '../home/state.js';

const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const int = (v, lo, hi, d) => Math.round(num(v, lo, hi, d));
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const list = (v) => (Array.isArray(v) ? v.slice(0, 60) : []);
export const CHOICES = {
  m13: ['ehrlich', 'absicht'], m22: ['umsonst', 'bezahlt'], m31: ['spott', 'respekt'], m41: ['hilft', 'yusuf'], m51: ['wecken', 'ruhig'],
  m63: ['buecher', 'sicher'], m72: ['veroeffentlichen', 'warten'], m73: ['laut', 'leise'], m102: ['fair', 'trick'], m111: ['alle', 'wenige']
};
export const KEEPSAKES = ['Fietes Boje', 'Messingschlüssel', 'Sandglas', 'Postkartenalbum', 'Wohltäter-Medaille'];

export function sanitizeStory(raw) {
  const r = obj(raw), s = freshStory();
  for (const q of QUESTS) if (own(obj(r.done), q.id) && r.done[q.id] === true) s.done[q.id] = true;
  s.trust = num(r.trust, 0, 100, s.trust); s.money = int(r.money, 0, 999999, 0);
  for (const k of Object.keys(CHOICES)) if (own(obj(r.choices), k) && CHOICES[k].includes(r.choices[k])) s.choices[k] = r.choices[k];
  s.helpers = [...new Set(list(r.helpers).filter((h) => typeof h === 'string' && own(CHARACTERS, h)))];
  for (const race of [...RACES, ...QUESTS.filter((q) => q.mini)]) {   // Rennen und wiederholbare Minispiele: Bestzeit und Medaille
    const b = obj(r.best)[race.id];
    if (own(obj(r.best), race.id) && b && typeof b.time === 'number' && b.time > 1 && b.time < 7200) s.best[race.id] = { time: b.time, place: int(b.place, 1, 9, 9), medal: int(b.medal, 0, 3, 0) };
  }
  s.paints = ['standard', ...Object.keys(PAINTS).filter((p) => p !== 'standard' && list(r.paints).includes(p))];
  if (s.paints.includes(r.paint)) s.paint = r.paint;
  s.unlocked = list(r.unlocked).filter((v) => typeof v === 'string' && own(VEHICLES, v));
  s.owned = [...new Set(list(r.owned).filter((v) => typeof v === 'string' && own(VEHICLES, v) && VEHICLES[v].buy))];   // gekaufte Fahrzeuge (Autohaus)
  if (vehiclesOf(s).includes(r.vehicle)) s.vehicle = r.vehicle;
  s.keepsakes = KEEPSAKES.filter((k) => list(r.keepsakes).includes(k));
  s.map = r.map === true; s.ending = int(r.ending, 0, 3, 0); s.nia = int(r.nia, 0, 9, 0); s.thanks = int(r.thanks, 0, 5, 0);
  s.track = QUESTS.some((q) => q.id === r.track) ? r.track : null; s.pins = sanitizePins(r.pins, CITY_IDS); s.home = sanitizeHome(r.home);
  // Fortsetzung in Kronhafen und Sol Seco
  for (const c of CITY_IDS) { const e = obj(r.endings)[c]; if (Number.isInteger(e) && e >= 1 && e <= 3) s.endings[c] = e; const t = obj(r.arcTrust)[c]; if (typeof t === 'number' && Number.isFinite(t)) s.arcTrust[c] = Math.max(0, Math.min(100, t)); }
  s.cards = [...new Set(list(r.cards).filter((c) => typeof c === 'string' && own(CARDS, c)))];
  s.donated = int(r.donated, 0, 9999, 0);
  // Kleidung und Spenden (Stände vor Fassung 6 haben nur "donated": je Spende 100 Geld an die Wacht)
  s.outfits = [...new Set(list(r.outfits).filter((o) => typeof o === 'string' && o !== 'standard' && own(OUTFITS, o)))];
  s.outfit = typeof r.outfit === 'string' && (r.outfit === 'standard' || s.outfits.includes(r.outfit)) ? r.outfit : 'standard';
  const dn = obj(r.donations);
  for (const t of TARGET_IDS) if (own(dn, t) && Number.isFinite(dn[t])) s.donations[t] = int(dn[t], 0, 10000000, 0);
  if (!Object.keys(s.donations).length && s.donated > 0) s.donations.wacht = s.donated * 100;
  s.donatedTotal = Object.values(s.donations).reduce((a, b) => a + b, 0);
  s.album = r.album === true && Object.keys(CARDS).every((c) => s.cards.includes(c));
  const nx = obj(r.next); s.next = typeof nx.city === 'string' && CITY_IDS.includes(nx.city) && QUESTS.some((q) => q.id === nx.quest && q.id[0] === 'm') ? { city: nx.city, quest: nx.quest } : null;
  return s;
}
export function sanitizeCarData(raw, map = MAP) {
  if (!raw || typeof raw !== 'object') return null;
  const ok = (v) => typeof v === 'number' && Number.isFinite(v);
  if (!ok(raw.x) || !ok(raw.z) || !ok(raw.h) || Math.abs(raw.x) >= (map?.edge || MAP.edge) || Math.abs(raw.z) >= (map?.edge || MAP.edge)) return null;
  const b = raw.borrowed && typeof raw.borrowed === 'object' ? raw.borrowed : null;
  return {
    x: raw.x, z: raw.z, h: num(raw.h, -10, 10, 0), damage: num(raw.damage, 0, 100, 0),
    type: typeof raw.type === 'string' && own(SPECS, raw.type) ? raw.type : null, color: int(raw.color, 0, 7, 0),
    paint: typeof raw.paint === 'string' && /^#[0-9a-f]{6}$/i.test(raw.paint) ? raw.paint : null, own: raw.own === true,
    borrowed: b ? { owner: typeof b.owner === 'string' && own(CHARACTERS, b.owner) ? b.owner : 'fahrerin', quest: b.quest === true, i: int(b.i, 0, 8, 0) } : null
  };
}
export function sanitizeSnapshot(world, raw) {
  if (!raw || typeof raw !== 'object') return null;
  const edge = world.map?.edge || MAP.edge, car = sanitizeCarData(raw.car, world.map), p = raw.p;
  if (!car || !Array.isArray(p) || p.length < 3 || !p.every((v) => typeof v === 'number' && Number.isFinite(v)) || Math.abs(p[0]) >= edge || Math.abs(p[1]) >= edge) return null;
  if (carPenetration(world, car.x, car.z, car.h, null, specOf(car)) > 0.05) return null;
  return { mode: raw.mode === 'car' ? 'car' : 'foot', p: p.slice(0, 3), car, stash: sanitizeCarData(raw.stash, world.map) };
}
