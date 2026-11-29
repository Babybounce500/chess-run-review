// Spielstand: je Level Samen, Verstecke, Bestzeit; freigeschaltet wird der Reihe nach.
// Alles, was aus dem Speicher kommt, wird geprüft. Läuft auch ohne Browser (für die Tests).
export const PROGRESS = 'progress';   // gespeichert als funkel_progress
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const time = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 && v < 360000 ? v : 0);

const blank = (level) => ({ done: false, best: 0, got: level.seeds.map(() => false) });

// raw: gelesener Wert (beliebig), oldBest: alte Bestzeit funkel_best aus der Bewegungsprobe
export function readProgress(raw, levels, oldBest = 0) {
  const src = isObj(raw) && raw.v === 1 && isObj(raw.levels) ? raw.levels : {};
  const out = { v: 1, levels: {} };
  for (const level of levels) {
    const q = Object.prototype.hasOwnProperty.call(src, level.id) && isObj(src[level.id]) ? src[level.id] : {};
    const e = blank(level);
    if (Array.isArray(q.got) && q.got.length === level.seeds.length) e.got = q.got.map((v) => v === true);
    e.done = q.done === true; e.best = e.done ? time(q.best) : 0;
    out.levels[level.id] = e;
  }
  // Übernahme: wer die Bewegungsprobe geschafft hat, hat die Lichtung geschafft
  const first = levels[0], old = time(Number(oldBest));
  if (first && old) {
    const e = out.levels[first.id];
    if (!e.done) { e.done = true; e.got = e.got.map((v, i) => v || !first.seeds[i].gold); }
    if (!e.best || old < e.best) e.best = old;
  }
  return out;
}
// Level i ist offen, wenn alle davor geschafft sind
export const unlocked = (progress, levels, i) => levels.slice(0, i).every((l) => progress.levels[l.id].done);
export function summary(progress, level) {
  const e = progress.levels[level.id];
  const count = (gold) => level.seeds.filter((q, i) => !!q.gold === gold && e.got[i]).length, total = (gold) => level.seeds.filter((q) => !!q.gold === gold).length;
  return { done: e.done, best: e.best, seeds: count(false), seedTotal: total(false), gold: count(true), goldTotal: total(true) };
}
// Merkt, was in einem Lauf gesammelt wurde. ranked: zählt als Bestzeit. Liefert true bei neuer Bestzeit
export function record(progress, level, state, ranked) {
  const e = progress.levels[level.id];
  e.got = e.got.map((v, i) => v || state.got[i] === true);
  if (!state.finished) return false;
  e.done = true;
  if (!ranked || !(state.finishTime > 0) || (e.best && state.finishTime >= e.best)) return false;
  e.best = state.finishTime;
  return true;
}

// ---------- Angefangene Läufe (zum Weiterspielen, gespeichert als funkel_runs) ----------
export function packRun(state) {
  return { cp: state.cp, time: state.time, assisted: state.assisted, got: state.got.slice(), foes: state.foes.map((v) => !!v), stations: state.stations.map((q) => q.done) };
}
// Liefert einen geprüften Lauf oder null (kaputt, leer, schon fertig)
export function readRun(raw, level) {
  if (!isObj(raw) || !Array.isArray(raw.got) || raw.got.length !== level.seeds.length) return null;
  const got = raw.got.map((v) => v === true);
  if (!got.some(Boolean) || level.seeds.every((q, i) => q.gold || got[i])) return null;
  const flags = (v, n) => Array.from({ length: n }, (_, i) => Array.isArray(v) && v[i] === true);
  return {
    cp: Number.isInteger(raw.cp) && raw.cp >= 0 && raw.cp < level.checkpoints.length ? raw.cp : 0,
    time: time(raw.time), assisted: raw.assisted === true, got, foes: flags(raw.foes, (level.foes || []).length), stations: flags(raw.stations, (level.stations || []).length)
  };
}
// Setzt einen frischen Spielstand auf den gespeicherten Lauf (danach respawn am Lichtpunkt)
export function applyRun(state, level, run) {
  state.cp = run.cp; state.time = run.time; state.assisted = run.assisted; state.started = false;
  state.got = run.got.slice(); state.count = state.got.filter(Boolean).length; state.gold = level.seeds.filter((q, i) => q.gold && state.got[i]).length;
  state.foes = run.foes.map((v) => (v ? 1 : 0)); state.tick = state.foes.some(Boolean) ? 120 : 0;
  run.stations.forEach((v, i) => { if (v) state.stations[i] = { n: level.stations[i].need.map((q) => q.n), done: true }; });
  return state;
}
