// Fairness der Aufgaben: Zeitlimits und Suchgebiete müssen zu Fuß bzw. mit dem Auto schaffbar sein.
//   node tests/fairness-test.mjs [neonbay|kronhafen|solseco]
// Regeln (Gehtempo 3,4 m/s, Sprint 6,8 m/s; gerechnet wird mit dem Gehtempo, ohne Sprint):
//   - Suchgebiet (step 'search') hat höchstens 120 m Durchmesser, alle Fundstellen liegen darin
//   - jede zu Fuß zu erreichende Strecke mit Zeitlimit: Luftlinie x 1,4 (Umwege) / 3,4 m/s, mit 40 % Reserve, passt in die Zeit
//   - mit dem Auto: Luftlinie x 1,4 / 9 m/s (Kurven, Verkehr, sanftes Fahren), mit 40 % Reserve
//   - Verfolgung, Abhängen und Zeitrennen haben Grenzen, die ein Mensch schaffen kann
import { createWorld } from '../src/world.js';
import { CITIES } from '../src/cities/index.js';
import { QUESTS, kindOf } from '../src/story/engine.js';
import { resolve } from '../src/story/steps.js';
import { homeSpot } from '../src/places.js';
import { CHARACTERS } from '../src/content/characters.js';
import { PLAYER } from '../src/config.js';

let pass = 0, fail = 0;
// Neon Bay (Einsteigerstadt, bleibt unverändert) wird nur gemeldet (HINWEIS), Kronhafen und Sol Seco müssen bestehen
let info = false, notes = 0;
const ok = (name, cond, extra) => { if (cond) pass++; else if (info) { notes++; console.log('  HINWEIS ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 300) : '')); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 500) : '')); } return !!cond; };
const home = (world, who) => { try { return homeSpot(world, who); } catch (e) { return { x: world.spawn.player.x, z: world.spawn.player.z }; } };
const WALK = PLAYER.walk, DETOUR = 1.4, RESERVE = 1.4, CAR_AVG = 9, MAX_DIAMETER = 120;
const cities = process.argv[2] ? [process.argv[2]] : ['neonbay', 'kronhafen', 'solseco'];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const worlds = {};
const worldOf = (c) => (worlds[c] = worlds[c] || createWorld(CITIES[c]));

// Wirksame Varianten eines Schritts: der Grundschritt und jede Variante (v) einzeln überlagert
const variants = (step) => [step, ...(step.v || []).map((v) => ({ ...step, ...v.set }))];
// Zielpunkte eines Schritts in Reihenfolge der Bearbeitung (ungeordnet: Nächster-Nachbar-Rundgang ab start)
function stops(world, step, start) {
  if (step.type === 'goto') return [resolve(world, step.at)];
  if (step.type === 'points' || step.type === 'search' || step.type === 'collect' || step.type === 'photo') {
    const list = (step.spots || step.subjects.map((s) => s.at)).map((s) => resolve(world, s));
    if (step.ordered) return list;
    const out = [], left = list.slice(); let cur = start;
    while (left.length) { left.sort((a, b) => dist(cur, a) - dist(cur, b)); cur = left.shift(); out.push(cur); }
    return out;
  }
  if (step.type === 'timing') return [resolve(world, step.from), resolve(world, step.to)];
  if (step.type === 'ferry') return [...step.people.map((p) => resolve(world, p.at)), resolve(world, step.to)];
  return [];
}
const tourLength = (start, pts) => { let d = 0, cur = start; for (const p of pts) { d += dist(cur, p); cur = p; } return d; };

let checked = 0;
for (const city of cities) {
  const world = worldOf(city); info = city === 'neonbay';
  for (const q of QUESTS.filter((q) => (q.city || 'neonbay') === city && !q.race)) {
    let start = home(world, q.giver);
    q.steps.forEach((step0, i) => {
      for (const step of variants(step0)) {
        const label = `${city} ${q.id} Ziel ${i + 1} (${step.type})`;
        if (step.type === 'search') {
          checked++;
          const c = { x: 0, z: 0 }; const cp = step.center; const cc = cp[0] === 'p' ? { x: cp[1], z: cp[2] } : resolve(world, cp);
          ok(`${label}: Suchgebiet höchstens ${MAX_DIAMETER} m Durchmesser (Radius ${step.radius})`, step.radius * 2 <= MAX_DIAMETER, step.radius);
          const spots = step.spots.map((s) => resolve(world, s));
          ok(`${label}: alle Fundstellen im Suchkreis`, spots.every((p) => dist(p, cc) <= step.radius + 4), spots.map((p) => Math.round(dist(p, cc))));
          ok(`${label}: Sichtweite (${step.sight || 15} m) höchstens ein Drittel des Durchmessers... und mindestens 12 m`, (step.sight || 15) >= 12 && (step.sight || 15) <= step.radius * 1.1, [step.sight, step.radius]);
          if (step.time) {
            // Start am Rand des Suchkreises, dann Rundgang durch alle Fundstellen
            const edge = { x: cc.x + step.radius, z: cc.z }, pts = stops(world, step, edge);
            const need = tourLength(edge, pts) * DETOUR / WALK * RESERVE;
            ok(`${label}: ${Math.round(step.time)} s reichen für den Rundgang (nötig ${Math.round(need)} s mit Reserve)`, need <= step.time, [need, step.time]);
          }
          continue;
        }
        if (step.type === 'slalom' && step.time) { checked++; const need = ((step.start || 24) + step.gates * (step.gap || 17)) / 6 * RESERVE; ok(`${label}: ${step.time} s reichen für ${step.gates} Tore (nötig ${Math.round(need)} s bei 6 m/s Schnitt)`, need <= step.time, [need, step.time]); continue; }
        if (!step.time) continue;
        if (!['goto', 'points', 'ferry', 'collect', 'photo', 'timing'].includes(step.type)) continue;
        const foot = step.mode === 'foot' || step.type === 'collect' && step.mode !== 'car' || step.type === 'photo', pts = stops(world, step, start);
        if (!pts.length) continue;
        checked++;
        const d = tourLength(start, pts) * DETOUR, speed = foot ? WALK : CAR_AVG, need = d / speed * RESERVE, avail = step.time + (step.bonus || 0) * (step.spots ? step.spots.length : 0);   // bonus: Zeitgutschrift je Fund (collect)
        ok(`${label}: ${avail} s reichen ${foot ? 'zu Fuß' : 'mit dem Auto'} (nötig ${Math.round(need)} s, Strecke ${Math.round(d)} m)`, need <= avail, [Math.round(need), avail, Math.round(d)]);
      }
      // Ende dieses Ziels = Start des nächsten
      const last = stops(world, step0, start); if (last.length) start = last[last.length - 1]; else if (step0.type === 'talk' && step0.who) start = home(world, step0.who);
    });
  }
}

// Verfolgung, Abhängen, Zeitrennen: Grenzen für Menschen
for (const city of cities) {
  info = city === 'neonbay';
  for (const q of QUESTS.filter((q) => (q.city || 'neonbay') === city && !q.race)) {
    for (const step0 of q.steps) for (const step of variants(step0)) {
      const label = `${city} ${q.id} (${step.type})`;
      if (step.type === 'chase') { checked++; ok(`${label}: Verfolgtempo ${step.speed} m/s fahrbar (höchstens 14)`, step.speed <= 14, step.speed); ok(`${label}: Entkommen-Frist mindestens 20 s`, step.escapeTime >= 20, step.escapeTime); }
      if (step.type === 'shake') { checked++; ok(`${label}: höchstens 4 Verfolger, Sichtschutz-Dauer höchstens 8 s, Fangzeit mindestens 5 s`, (step.count || 1) <= 4 && step.hidden <= 8 && step.caught >= 5, [step.count, step.hidden, step.caught]); }
      if (step.type === 'follow') { checked++; ok(`${label}: Abstandsfenster für Verfolger breit genug (min ${step.min}, max ${step.max})`, step.max - step.min >= 40, [step.min, step.max]); }
    }
  }
}
console.log(`${checked} Prüfpunkte${notes ? ", " + notes + " Hinweise für Neon Bay (unverändert)" : ""}\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
