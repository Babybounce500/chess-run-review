// Alle Level in der Reihenfolge, in der sie freigeschaltet werden
import { ROOM } from './l1-lichtung.js';
import { PILZGROTTE } from './l2-pilzgrotte.js';
import { WINDWIPFEL } from './l3-windwipfel.js';

export const LEVELS = [ROOM, PILZGROTTE, WINDWIPFEL];
export const levelById = (id) => LEVELS.find((l) => l.id === id) || null;
