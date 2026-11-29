// Säbelduell: reine Kampflogik ohne Grafik. Fester Zeitschritt, Zufall nur aus dem Startwert.
//
// Angriffe des Gegners werden angekündigt: 'hoch' (Kopfhieb), 'mitte' (Seitenhieb), 'stich' (nur Ausweichen hilft).
// Spieleraktionen: 'hieb', 'wucht', 'hoch' (Parade oben), 'mitte' (Parade Mitte), 'weg' (Ausweichen).

export const LEVELS = {
  matrose: { name: 'Matrose', hp: 130, wind: 1.0, pause: [0.85, 1.4], guard: 0.55, feint: 0, dmg: 0.85, combo: 0.2 },
  maat: { name: 'Erster Maat', hp: 170, wind: 0.82, pause: [0.6, 1.15], guard: 0.7, feint: 0.15, dmg: 1, combo: 0.35 },
  kapitaen: { name: 'Korsarenkapitän Vane', hp: 210, wind: 0.66, pause: [0.4, 0.9], guard: 0.8, feint: 0.32, dmg: 1.15, combo: 0.55 }
};
export const MOVES = {
  hieb: { wind: 0.2, back: 0.32, dmg: 8, cost: 18 },
  wucht: { wind: 0.55, back: 0.55, dmg: 16, cost: 40 },
  parry: { hold: 0.42, back: 0.22, perfect: 0.2, cost: 8 },
  weg: { hold: 0.34, back: 0.38, cost: 22 }
};
export const ENEMY_ATTACKS = { hoch: { dmg: 18 }, mitte: { dmg: 15 }, stich: { dmg: 22 } };
const REGEN = 24, STRIKE_BACK = 0.55;

function rnd(s) { s.rng = (Math.imul(s.rng, 48271) >>> 0) % 2147483647 || 1; return s.rng / 2147483647; }

export function createDuel(seed = 1, level = 'maat') {
  const L = LEVELS[level] || LEVELS.maat;
  const s = {
    rng: (seed % 2147483646) + 1, level: LEVELS[level] ? level : 'maat', t: 0, over: null, events: [],
    you: { hp: 100, max: 100, st: 100, act: null, combo: 0, comboT: 0 },
    foe: { hp: L.hp, max: L.hp, act: null, wait: 1.4, stagger: 0, blockT: 0, pressure: 0 }
  };
  return s;
}
const emit = (s, type, extra) => s.events.push({ type, t: s.t, ...extra });
function end(s, win) { s.over = win ? 'gewonnen' : 'verloren'; emit(s, 'ende', { win }); }
function hurtFoe(s, dmg, how) {
  s.foe.hp = Math.max(0, s.foe.hp - dmg); emit(s, 'treffer', { who: 'foe', dmg, how });
  if (s.foe.hp <= 0) end(s, true);
}
function hurtYou(s, dmg, how) {
  s.you.hp = Math.max(0, s.you.hp - dmg); s.you.combo = 0; emit(s, 'treffer', { who: 'you', dmg, how });
  if (s.you.hp <= 0) end(s, false);
}
function startEnemyAttack(s, quick = 1) {
  const L = LEVELS[s.level], r = rnd(s), line = r < 0.4 ? 'hoch' : r < 0.78 ? 'mitte' : 'stich';
  const wind = L.wind * quick * (line === 'stich' ? 1.08 : 1);
  // Finte: die Linie wechselt in der ersten Hälfte, bleibt aber lange genug sichtbar zum Reagieren
  const feint = line !== 'stich' && rnd(s) < L.feint ? { at: wind * 0.42, to: line === 'hoch' ? 'mitte' : 'hoch' } : null;
  s.foe.act = { k: 'angriff', line, t: 0, wind, done: false, feint };
  emit(s, 'ansage', { line });
}

// Eingabe eines Spielers: gilt nur, wenn die Figur frei ist und die Ausdauer reicht
export function command(s, cmd) {
  if (s.over) return false;
  const y = s.you, parry = cmd === 'hoch' || cmd === 'mitte', M = parry ? MOVES.parry : MOVES[cmd];
  if (!M) return false;
  // Abwehr darf einen ausschwingenden Hieb abbrechen, sonst muss die Bewegung zu Ende gehen
  const recovering = y.act && (y.act.k === 'hieb' || y.act.k === 'wucht') && y.act.done && y.act.t >= y.act.wind + 0.12;
  const chain = recovering && cmd === 'hieb' && y.combo > 0 && y.combo < 3;
  if (y.act && !(recovering && (parry || cmd === 'weg')) && !chain) return false;
  if (y.st < M.cost) { emit(s, 'puste', {}); return false; }
  y.st -= M.cost;
  if (parry) y.act = { k: 'parade', line: cmd, t: 0, wind: 0, done: false };
  else if (cmd === 'weg') y.act = { k: 'weg', t: 0, wind: 0, done: false };
  else y.act = { k: cmd, t: 0, wind: M.wind * (chain ? 0.8 : 1), done: false };
  emit(s, 'zug', { k: cmd });
  return true;
}

function resolveYourStrike(s) {
  const y = s.you, f = s.foe, a = y.act, L = LEVELS[s.level], heavy = a.k === 'wucht';
  const bonus = 1 + Math.min(2, y.combo) * 0.15;
  if (f.stagger > 0) { hurtFoe(s, Math.round(MOVES[a.k].dmg * 1.6 * bonus), 'konter'); y.combo++; y.comboT = 0.9; return; }
  if (f.act && f.act.k === 'angriff') {
    if (!f.act.done) {                                   // in die Ausholbewegung hinein: nur ein Streifer, sein Hieb kommt trotzdem
      hurtFoe(s, Math.round(MOVES[a.k].dmg * 0.3), 'gestreift');
    } else { hurtFoe(s, Math.round(MOVES[a.k].dmg * bonus), 'offen'); y.combo++; y.comboT = 0.9; }
    return;
  }
  // Gegner steht bereit: er deckt sich, je häufiger man hintereinander schlägt, desto sicherer
  f.pressure = Math.min(1, f.pressure + 0.34);
  if (heavy) {
    if (rnd(s) < L.guard) {
      f.blockT = 0.25;
      if (f.pressure < 0.6) { f.stagger = 0.4; emit(s, 'deckungbruch', {}); } else { emit(s, 'geblockt', {}); startEnemyAttack(s, 0.75); }   // immer dasselbe durchschaut er
    }
    else { hurtFoe(s, MOVES.wucht.dmg, 'frei'); y.combo++; y.comboT = 0.9; }
    return;
  }
  if (rnd(s) < L.guard + f.pressure * 0.5) {
    f.blockT = 0.3; y.combo = 0; emit(s, 'geblockt', {});
    if (f.pressure > 0.55 || rnd(s) < 0.55) { startEnemyAttack(s, 0.72); f.pressure = 0; }      // Gegenschlag
  } else { hurtFoe(s, Math.round(MOVES.hieb.dmg * bonus), 'frei'); y.combo++; y.comboT = 0.9; }
}
function resolveEnemyStrike(s) {
  const y = s.you, f = s.foe, a = f.act, L = LEVELS[s.level], me = y.act, dmg = Math.round(ENEMY_ATTACKS[a.line].dmg * L.dmg);
  if (me && me.k === 'weg' && me.t <= MOVES.weg.hold) {
    emit(s, 'ausgewichen', {});
    if (a.line === 'stich') { f.act = null; f.stagger = 0.75; emit(s, 'wanken', {}); }          // ins Leere gestochen
    return;
  }
  if (me && me.k === 'parade' && me.t <= MOVES.parry.hold && me.line === a.line) {
    if (me.t <= MOVES.parry.perfect) { f.act = null; f.stagger = 1.15; y.st = Math.min(100, y.st + 30); y.act = null; emit(s, 'meisterparade', { line: a.line }); }
    else { y.st = Math.max(0, y.st - 6); emit(s, 'parade', { line: a.line }); }
    return;
  }
  hurtYou(s, dmg, a.line);
  if (!s.over && me) y.act = null;                        // getroffen: die eigene Bewegung bricht ab
}

export function step(s, dt) {
  if (s.over) return;
  s.t += dt;
  const y = s.you, f = s.foe, L = LEVELS[s.level];
  y.comboT -= dt; if (y.comboT <= 0) y.combo = 0;
  f.pressure = Math.max(0, f.pressure - dt * 0.4); f.blockT = Math.max(0, f.blockT - dt);
  // Spieler
  const a = y.act;
  if (a) {
    a.t += dt;
    if (a.k === 'hieb' || a.k === 'wucht') {
      if (!a.done && a.t >= a.wind) { a.done = true; resolveYourStrike(s); }
      if (y.act === a && a.t >= a.wind + MOVES[a.k].back) y.act = null;
    } else { const M = a.k === 'weg' ? MOVES.weg : MOVES.parry; if (a.t >= M.hold + M.back) y.act = null; }
  } else y.st = Math.min(100, y.st + REGEN * dt);
  if (s.over) return;
  // Gegner
  if (f.stagger > 0) { f.stagger = Math.max(0, f.stagger - dt); if (f.stagger === 0) f.wait = 0.25 + rnd(s) * 0.3; return; }
  const g = f.act;
  if (g) {
    g.t += dt;
    if (g.feint && g.t >= g.feint.at) { g.line = g.feint.to; g.feint = null; emit(s, 'finte', { line: g.line }); }
    if (!g.done && g.t >= g.wind) { g.done = true; resolveEnemyStrike(s); }
    if (f.act === g && g.t >= g.wind + STRIKE_BACK) {
      f.act = null;
      if (!s.over && rnd(s) < L.combo * (f.hp < f.max * 0.4 ? 1.3 : 1)) startEnemyAttack(s, 0.85);
      else f.wait = L.pause[0] + rnd(s) * (L.pause[1] - L.pause[0]);
    }
  } else { f.wait -= dt; if (f.wait <= 0) startEnemyAttack(s); }
}
