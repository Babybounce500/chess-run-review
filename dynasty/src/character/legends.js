// Ruhmeshalle: erfundene Größen früherer Epochen (g = 1, bleiben immer) und große Karrieren der laufenden Welt.
// w.hall: [{ n, nat, pos, typ, von, bis, best, sp, tore, titel, verein, g? }]   p.car: [Spiele, Tore, Vorlagen, Bestwert, Titel, erstes Jahr]
import { ATTR, WEIGHT, LEAGUES } from '../config.js';
import { rand, int, pick } from '../rng.js';
import { playerName } from '../names.js';
import { TYPES, archetypeOf } from './archetypes.js';

export const FOUNDERS = 18;
export const HALL_NEW = 30;                // Plätze für Größen der laufenden Welt
export const HALL_BAR = 80;                // Mindestpunktzahl zur Aufnahme
// Abwehr und Tor schießen weniger Tore und bekommen dafür einen Ausgleich
const DEFENCE = { TW: 12, IV: 9, AV: 7 };
export const legendScore = (e) => (e.best - 76) * 5 + e.titel * 4 + e.sp / 30 + e.tore / 20 + (DEFENCE[e.pos] || 0);

const GOALS = { TW: [0, 0], IV: [0.02, 0.07], AV: [0.02, 0.06], ZM: [0.08, 0.2], FL: [0.15, 0.32], ST: [0.38, 0.65] };

// Gründungsgrößen: jeder Typ kommt mindestens einmal vor, verteilt über rund sechs Jahrzehnte
export function foundHall(w) {
  w.hall = [];
  const kinds = Object.keys(TYPES), countries = [...new Set(LEAGUES.map((l) => l.country))];
  for (let i = 0; i < FOUNDERS; i++) {
    const typ = i < kinds.length ? kinds[i] : pick(w, kinds), pos = pick(w, TYPES[typ].pos), nat = countries[i % countries.length];
    const von = 1952 + Math.floor((w.year - 1970) * (i * 7 % FOUNDERS) / FOUNDERS) + int(w, 0, 3), bis = Math.min(w.year - 2, von + int(w, 10, 17));
    const sp = (bis - von) * int(w, 24, 38), [lo, hi] = GOALS[pos];
    const clubs = w.clubs.filter((c) => w.leagues[c.league].country === nat).sort((a, b) => b.home - a.home || a.id - b.id);
    // große Namen spielten meist bei großen Vereinen
    const club = clubs[Math.floor(rand(w) * rand(w) * clubs.length)];
    w.hall.push({ n: playerName(w, nat, w.names), nat, pos, typ, von, bis, best: int(w, 85, 94), sp, tore: Math.round(sp * (lo + rand(w) * (hi - lo))), titel: int(w, 1, 9), verein: club ? club.id : null, g: 1 });
  }
  w.hall.sort((a, b) => a.von - b.von);
}

// Laufbahn fortschreiben (vor dem Jahreswechsel der Werte, solange die Saisonzahlen noch da sind)
export function trackCareer(w, p) {
  if (!p.games && !p.car) return;
  const car = p.car || (p.car = [0, 0, 0, 0, 0, w.year - 1]);
  if (!p.games) return;
  car[0] += p.games; car[1] += p.goals || 0; car[2] += p.assists || 0; car[3] = Math.max(car[3], p.ab);
  const last = w.history[w.history.length - 1];
  if (last && last.year === w.year - 1 && p.club !== null && p.apps >= 0.25)
    car[4] += Object.values(last.champions).filter((c) => c === p.club).length + (last.cup === p.club) + (last.continental === p.club);
}

// Beim Karriereende: wer groß genug war, kommt in die Halle; ist sie voll, weicht die schwächste Laufbahn
export function induct(w, p) {
  if (!w.hall || !p.car) return null;
  const [sp, tore, , best, titel, von] = p.car;
  const e = { n: p.n, nat: p.nat, pos: p.pos, typ: p.typ || null, von, bis: Math.max(von, w.year - 1), best, sp, tore, titel, verein: p.club };
  if (best < 82 || sp < 200 || legendScore(e) < HALL_BAR) return null;
  w.hall.push(e);
  const fresh = w.hall.filter((x) => !x.g);
  if (fresh.length > HALL_NEW) {
    const out = fresh.reduce((a, b) => (legendScore(b) < legendScore(a) || (legendScore(b) === legendScore(a) && b.bis < a.bis) ? b : a));
    w.hall.splice(w.hall.indexOf(out), 1);
    if (out === e) return null;
  }
  return e;
}

// Wie ähnlich ist das Profil eines Spielers dem eines Typs? (-1 bis 1, nur Werte der Position)
function likeness(p, typ) {
  const g = WEIGHT[p.pos], mod = TYPES[typ].mod, idx = ATTR.map((_, i) => i).filter((i) => g[i]);
  const mean = (f) => idx.reduce((a, i) => a + f(i), 0) / idx.length, ma = mean((i) => p.a[i]), mb = mean((i) => mod[i]);
  let ab = 0, aa = 0, bb = 0; for (const i of idx) { const x = p.a[i] - ma, y = mod[i] - mb; ab += x * y; aa += x * x; bb += y * y; }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
}

// "erinnert an ...": nur für große Talente, immer eine Größe aus der eigenen Ruhmeshalle
export function remindsOf(w, p) {
  if (!w.hall || p.age > 21 || !(p.star || p.pot >= 82)) return null;
  let list = p.typ ? w.hall.filter((e) => e.typ === p.typ) : [];
  const same = list.filter((e) => e.pos === p.pos); if (same.length) list = same;
  if (!list.length) {
    let best = 0.4;
    for (const e of w.hall) {
      if (e.pos !== p.pos || !e.typ) continue;
      const v = likeness(p, e.typ);
      if (v > best) { best = v; list = [e]; } else if (list.length && v === best) list.push(e);
    }
  }
  return list.length ? list[p.id % list.length] : null;
}

// Eintrag als Text für die Anzeige
export function legendText(w, e) {
  const club = e.verein !== null && w.clubs[e.verein] ? w.clubs[e.verein].name : null, t = e.typ ? TYPES[e.typ].name : 'Publikumsliebling';
  return `${e.n} (${e.von}–${e.bis}), ${t} aus ${e.nat}${club ? ', ' + (e.g ? 'eine Größe bei ' : 'zuletzt bei ') + club : ''}: ${e.sp} Spiele, ${e.tore} Tore, ${e.titel} Titel.`;
}
export const comparisonText = (w, p) => { const e = remindsOf(w, p); return e ? `${archetypeOf(p) ? archetypeOf(p).name + ', der' : 'Ein Talent, das'} an ${e.n} (${e.von}–${e.bis}) erinnert` : null; };
