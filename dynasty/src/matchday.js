// Ein Spiel im Schnellmodell mit allem, was Spieler betrifft: Aufstellung, Tore, Karten, Verletzungen, Wechsel, Fitness.
import { rand, int, poisson, clamp } from './rng.js';
import { pickEleven, engineTeam, SLOTS, HOME } from './matchteam.js';
import { profile, goalMean } from './matchmodel.js';
import { effect, cleanTactic } from './tactics.js';

export const freshness = (p, day) => clamp((p.fit ?? 100) + (day - (p.last ?? -99)) * 6.5, 0, 100);
export const available = (p, day) => !(p.inj > day) && !p.ban;

// Eigene Aufstellung des Spielers (w.my); fehlende oder ausgefallene Plätze füllt die beste Wahl
export function chosen(w, club, fit) {
  const my = w.my; if (!my || my.club !== club || !Array.isArray(my.lineup)) return null;
  const free = new Set(fit), eleven = my.lineup.slice(0, 11).map((id) => { const p = w.players[id]; if (!p || !free.has(p)) return null; free.delete(p); return p; });
  while (eleven.length < 11) eleven.push(null);
  const rest = pickEleven([...free]), spare = [...rest.eleven, ...rest.bench].filter(Boolean);
  eleven.forEach((p, i) => { if (p) return; let k = spare.findIndex((q) => q === rest.eleven[i]); if (k < 0) k = 0; eleven[i] = spare.splice(k, 1)[0] || null; });
  return { eleven, bench: spare.sort((a, b) => b.ab - a.ab) };
}
function side(w, squads, club, day) {
  const squad = squads[club].map((id) => w.players[id]);
  for (const p of squad) { p.fit = freshness(p, day); p.last = day; }
  const fit = squad.filter((p) => available(p, day));
  const { eleven, bench } = chosen(w, club, fit) || pickEleven(fit);
  // Gesperrte sitzen dieses Spiel ab
  for (const p of squad) if (p.ban) p.ban--;
  return { club, eleven, bench };
}
const weighted = (w, list, weight, skip) => {
  const items = list.map((p, i) => (p && p !== skip ? weight(p, i) : 0)), sum = items.reduce((a, b) => a + b, 0);
  let r = rand(w) * sum; for (let i = 0; i < list.length; i++) { r -= items[i]; if (items[i] && r <= 0) return list[i]; }
  return list.find((p) => p && p !== skip) || null;
};
const SCORE = { TW: 0.02, AV: 0.6, IV: 0.5, FL: 2.4, ZM: 1.4, ST: 4.2 };
const SERVE = { TW: 0.1, AV: 1.8, IV: 0.5, FL: 3.2, ZM: 2.8, ST: 1.4 };
const FOUL = { TW: 0.1, AV: 1.6, IV: 2, FL: 0.8, ZM: 1.5, ST: 0.7 };

function goals(w, team, n, from, to, out) {
  for (let i = 0; i < n; i++) {
    const scorer = weighted(w, team.eleven, (p, k) => SCORE[SLOTS[k]] * Math.pow(Math.max(20, p.a[2]) / 60, 3)); if (!scorer) continue;
    const assist = rand(w) < 0.72 ? weighted(w, team.eleven, (p, k) => SERVE[SLOTS[k]] * Math.pow(Math.max(20, p.a[0]) / 60, 2), scorer) : null;
    scorer.goals = (scorer.goals || 0) + 1; if (assist) assist.assists = (assist.assists || 0) + 1;
    out.push({ club: team.club, minute: int(w, from, to), player: scorer.id, assist: assist ? assist.id : null });
  }
}
// manual = eigene Wechsel zur Halbzeit [[raus, rein]], effort = Kraftverbrauch durch die Taktik
function aftermath(w, team, day, minutes, events, manual = [], effort = 1) {
  // Wechsel: die Müdesten gehen, bis zu fünf
  const swapped = new Set(manual.flat()), tired = team.eleven.map((p, i) => ({ p, i })).filter((x) => x.p && x.i > 0 && !swapped.has(x.p)).sort((a, b) => a.p.fit - b.p.fit);
  const count = Math.max(0, int(w, 3, 5) - manual.length);
  const subs = team.bench.filter((p) => p.pos !== 'TW' && !swapped.has(p)).slice(0, count), played = new Map(team.eleven.filter(Boolean).map((p) => [p, minutes]));
  for (const [out, in_] of manual) { played.set(out, 45); played.set(in_, minutes - 45); }
  subs.forEach((p, k) => { if (!tired[k]) return; const at = int(w, 55, 80); played.set(tired[k].p, at); played.set(p, minutes - at); });
  for (const [p, min] of played) {
    p.mins = (p.mins || 0) + min; p.games = (p.games || 0) + 1;
    p.fit = clamp(p.fit - (min / 90) * 26 * effort * (1 - (p.a[6] - 60) / 140), 20, 100);
    if (rand(w) < 0.0085 * (min / 90) * (1 + Math.max(0, 85 - p.fit) / 35)) { const days = rand(w) < 0.75 ? int(w, 6, 24) : int(w, 25, 120); p.inj = day + days; events.injuries.push({ player: p.id, club: team.club, days }); }
  }
  for (let i = poisson(w, 1.7); i > 0; i--) {
    const p = weighted(w, team.eleven, (q, k) => FOUL[SLOTS[k]]); if (!p) break;
    p.yellow = (p.yellow || 0) + 1; events.cards.push({ player: p.id, club: team.club, red: false });
    if (p.yellow % 5 === 0) p.ban = (p.ban || 0) + 1;
  }
  if (rand(w) < 0.05) { const p = weighted(w, team.eleven, (q, k) => FOUL[SLOTS[k]]); if (p) { p.ban = (p.ban || 0) + int(w, 1, 2); events.cards.push({ player: p.id, club: team.club, red: true }); } }
}
export function shootout(w, a, b) {
  const rate = (s, k) => clamp(0.75 + (s - (k ?? 65)) / 260, 0.55, 0.92);
  const shooters = (t) => t.eleven.slice(1).filter(Boolean).sort((x, y) => y.a[2] + y.a[10] - x.a[2] - x.a[10]);
  const list = [shooters(a), shooters(b)], keeper = [a.eleven[0], b.eleven[0]], score = [0, 0], taken = [0, 0];
  for (let n = 0; n < 80; n++) {
    const t = n % 2, p = list[t][taken[t] % Math.max(1, list[t].length)]; taken[t]++;
    if (rand(w) < rate(p ? (p.a[2] + p.a[10]) / 2 : 50, keeper[1 - t] && keeper[1 - t].a[11])) score[t]++;
    const left = (k) => Math.max(0, 5 - taken[k]);
    if (score[0] > score[1] + left(1) || score[1] > score[0] + left(0)) return score;
    if (taken[0] >= 5 && taken[0] === taken[1] && score[0] !== score[1]) return score;
  }
  return rand(w) < 0.5 ? [score[0] + 1, score[1]] : [score[0], score[1] + 1];
}
// Wechsel zur Halbzeit: höchstens drei, nur fitte Spieler von der Bank; Unsinniges wird übergangen
export function substitute(w, team, swaps) {
  const done = [];
  for (const pair of Array.isArray(swaps) ? swaps.slice(0, 6) : []) {
    if (done.length >= 3 || !Array.isArray(pair)) continue;
    const [outId, inId] = pair, slot = team.eleven.findIndex((p) => p && p.id === outId), k = team.bench.findIndex((p) => p.id === inId);
    if (slot < 0 || k < 0 || done.some(([a, b]) => a.id === outId || b.id === outId)) continue;
    const out = team.eleven[slot], in_ = team.bench[k];
    team.eleven[slot] = in_; team.bench.splice(k, 1); done.push([out, in_]);
  }
  return done;
}
// opts: neutral, decide (Entscheidung nötig), lead = Stand aus dem Hinspiel [heim, gast], pause = zur Halbzeit anhalten
// Als Generator, damit die Oberfläche beim eigenen Spiel in der Halbzeit eingreifen kann.
export function* playMatch(w, squads, home, away, day, opts = {}) {
  const A = side(w, squads, home, day), B = side(w, squads, away, day), events = { goals: [], cards: [], injuries: [] };
  const rates = () => { const ta = engineTeam(A.eleven, opts.neutral ? 0 : HOME), tb = engineTeam(B.eleven), pa = profile(ta), pb = profile(tb); return [goalMean(pa, pb), goalMean(pb, pa)]; };
  // Eigener Verein: 0 = Heim, 1 = Gast, -1 = nicht beteiligt
  const own = !w.my ? -1 : w.my.club === home ? 0 : w.my.club === away ? 1 : -1, mine = own === 0 ? A : B;
  let tactic = own < 0 ? null : cleanTactic(w.my.tactic), manual = [], effort = 1;
  const adjusted = () => { const r = rates(); if (own < 0) return r; const e = effect(tactic, mine.eleven); effort = e.tired; r[own] *= e.own; r[1 - own] *= e.opp; return r; };
  let [la, lb] = adjusted(), hg, ag, et = false, pens = null;
  if (own < 0) {
    hg = poisson(w, la); ag = poisson(w, lb);
    goals(w, A, hg, 1, 90, events.goals); goals(w, B, ag, 1, 90, events.goals);
  } else {
    hg = poisson(w, la / 2); ag = poisson(w, lb / 2);
    goals(w, A, hg, 1, 45, events.goals); goals(w, B, ag, 1, 45, events.goals);
    if (opts.pause) {
      events.goals.sort((x, y) => x.minute - y.minute);
      const choice = yield { type: 'halbzeit', home, away, day, comp: opts.comp, label: opts.label, hg, ag, lead: opts.lead || null, goals: events.goals.map((g) => ({ ...g })), tactic: { ...tactic },
        eleven: mine.eleven.map((p) => (p ? p.id : 0)), bench: mine.bench.map((p) => p.id) };
      tactic = cleanTactic(choice, tactic); manual = substitute(w, mine, choice && choice.swaps);
    }
    [la, lb] = adjusted();
    const x = poisson(w, la / 2), y = poisson(w, lb / 2); hg += x; ag += y;
    goals(w, A, x, 46, 90, events.goals); goals(w, B, y, 46, 90, events.goals);
  }
  const lead = opts.lead || [0, 0];
  if (opts.decide && hg + lead[0] === ag + lead[1]) {
    et = true; const x = poisson(w, la / 3), y = poisson(w, lb / 3); hg += x; ag += y; goals(w, A, x, 91, 120, events.goals); goals(w, B, y, 91, 120, events.goals);
    if (hg + lead[0] === ag + lead[1]) pens = shootout(w, A, B);
  }
  const minutes = et ? 120 : 90;
  aftermath(w, A, day, minutes, events, own === 0 ? manual : [], own === 0 ? effort : 1); aftermath(w, B, day, minutes, events, own === 1 ? manual : [], own === 1 ? effort : 1);
  events.goals.sort((x, y) => x.minute - y.minute);
  const winner = !opts.decide ? null : hg + lead[0] > ag + lead[1] ? home : ag + lead[1] > hg + lead[0] ? away : pens[0] > pens[1] ? home : away;
  const result = { day, home, away, hg, ag, et, pens, winner, events };
  if (own >= 0) { result.split = true; result.subs = manual.map(([a, b]) => [a.id, b.id]); }
  return result;
}
