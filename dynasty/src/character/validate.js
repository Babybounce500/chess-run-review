// Prüfung von Namen und der Felder dieses Bereichs in Spielständen.
import { POS } from '../config.js';
import { TYPES } from './archetypes.js';
import { STORIES } from './clubs.js';
import { FOUNDERS, HALL_NEW } from './legends.js';

export const PLAYER_MAX = 40, CLUB_MAX = 40, NICK_MAX = 40;
// Buchstaben, Ziffern, Leerzeichen, Punkt, Apostroph, Bindestrich. Nichts Unsichtbares, nichts, was als HTML wirken kann.
const SHAPE = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'’-]*$/u, HIDDEN = /\p{Default_Ignorable_Code_Point}|\p{M}{3}/u;
export function nameOk(s, max = PLAYER_MAX, { digits = true } = {}) {
  return typeof s === 'string' && s.length >= 2 && s.length <= max && s === s.trim() && !s.includes('  ') && SHAPE.test(s) && !HIDDEN.test(s) && /\p{L}/u.test(s) && s === s.normalize('NFC') && (digits || !/\p{N}/u.test(s));
}
const whole = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;

// Felder aus Namen, Typen, Laufbahnen, Ruhmeshalle und Vereinsgeschichten; ältere Stände ohne sie sind erlaubt
export function validCharacter(w) {
  const club = (v) => v === null || (whole(v, 0, w.clubs.length - 1));
  if (!w.clubs.every((c) => nameOk(c.name, CLUB_MAX) && nameOk(c.town, CLUB_MAX) && (c.rival === null || whole(c.rival, 0, w.clubs.length - 1)))) return false;
  for (const c of w.clubs) {
    const s = c.story; if (s === undefined) continue;
    if (!s || !Object.hasOwn(STORIES, s.typ) || !nameOk(s.nick, NICK_MAX) || !whole(s.since, 1800, 3000) || !whole(s.m, 0, 200) || !whole(s.p, 0, 200) || !whole(s.last, 0, 3000) || !(s.derby === '' || nameOk(s.derby, NICK_MAX))) return false;
  }
  for (const id in w.players) {
    const p = w.players[id];
    if (!nameOk(p.n)) return false;
    if (p.typ !== undefined && !(Object.hasOwn(TYPES, p.typ) && TYPES[p.typ].pos.includes(p.pos))) return false;
    if (p.star !== undefined && !(p.star === 1 && p.typ)) return false;
    if (p.car !== undefined && !(Array.isArray(p.car) && p.car.length === 6 && p.car.every((v) => Number.isFinite(v) && v >= 0 && v < 100000))) return false;
  }
  if (w.hall !== undefined) {
    if (!Array.isArray(w.hall) || w.hall.length > FOUNDERS + HALL_NEW) return false;
    if (!w.hall.every((e) => e && nameOk(e.n) && nameOk(e.nat) && POS.includes(e.pos) && (e.typ === null || Object.hasOwn(TYPES, e.typ)) && whole(e.von, 1800, 3000) && whole(e.bis, e.von, 3000)
      && Number.isFinite(e.best) && e.best >= 1 && e.best <= 99 && whole(e.sp, 0, 99999) && whole(e.tore, 0, 99999) && whole(e.titel, 0, 999) && club(e.verein) && (e.g === undefined || e.g === 1))) return false;
    if (w.hall.filter((e) => !e.g).length > HALL_NEW) return false;
  }
  return true;
}
