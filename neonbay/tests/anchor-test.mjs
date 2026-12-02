// Orte der Geschichte: Jeder Anker und jeder Ort einer Aufgabe liegt frei und ist zu Fuß und mit dem Auto erreichbar.
//   node tests/anchor-test.mjs
import { createWorld, isFree } from '../src/world.js';
import { CITIES } from '../src/cities/index.js';
import { QUESTS } from '../src/story/engine.js';
import { resolve, resolveGroup } from '../src/story/steps.js';
import { homeSpot, anchorPoint } from '../src/places.js';
import { CHARACTERS, homeOf, RESIDENTS } from '../src/content/characters.js';
import { findPath } from './bot.mjs';

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 500) : '')); } return !!cond; };

for (const id of ['neonbay', 'kronhafen', 'solseco']) {
  console.log('\n' + id);
  const world = createWorld(CITIES[id]), anchors = Object.keys(world.anchors);
  const spawn = world.spawn.player, bad = [];
  for (const name of anchors) {
    const a = anchorPoint(world, name), p = resolve(world, ['w', '@' + name]);
    if (!isFree(world, p.x, p.z, 0.45) || Math.hypot(p.x - a.x, p.z - a.z) > 40) bad.push([name, 'Platz', Math.round(Math.hypot(p.x - a.x, p.z - a.z))]);
    else if (!findPath(world, spawn, p, false)) bad.push([name, 'zu Fuß unerreichbar']);
    else if (id !== 'neonbay') { const r = resolve(world, ['r', '@' + name]); if (!findPath(world, { x: world.spawn.car.x, z: world.spawn.car.z }, r, true)) bad.push([name, 'mit dem Auto unerreichbar']); }
  }
  ok(`${anchors.length} Anker liegen frei, sind erreichbar und weichen höchstens 40 m ab`, bad.length === 0, bad);
  // Alle Orte aller Aufgaben dieser Stadt
  const refs = [], used = new Set();
  const take = (q, spec) => { if (Array.isArray(spec) && typeof spec[1] === 'string' && spec[1][0] === '@') used.add(spec[1].slice(1)); if (Array.isArray(spec) && spec.length >= 3) refs.push([q.id, spec]); };
  for (const q of QUESTS.filter((q) => (q.city || 'neonbay') === id)) for (const s of q.steps) {
    for (const k of ['at', 'to', 'from', 'car']) if (s[k]) take(q, s[k]);
    for (const k of ['spots']) if (s[k]) s[k].forEach((x) => take(q, x));
    for (const c of s.cast || []) take(q, c.at); for (const p of s.people || []) if (p.at) take(q, p.at);
    for (const sw of (s.v || [])) { if (sw.set && sw.set.at) take(q, sw.set.at); }
  }
  // Mehrere Orte in einem Schritt (Schalter, Fundstellen, Halte) und Figuren, die zusammen auftreten, dürfen nicht auf demselben Fleck landen
  const clash = [];
  for (const q of QUESTS.filter((q) => (q.city || 'neonbay') === id)) for (const s of q.steps) {
    const groups = [];
    if (s.spots && s.spots.length > 1) groups.push(s.spots.map((x) => ['spot', x]));
    if (s.cast && s.cast.length > 1) groups.push(s.cast.map((c) => ['cast:' + c.who, c.at]));
    for (const g of groups) { const rs = resolveGroup(world, g.map(([, spec]) => spec), [], 'wacht'), pts = g.map(([n], i) => ({ n, p: rs[i] })); for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) if (Math.hypot(pts[i].p.x - pts[j].p.x, pts[i].p.z - pts[j].p.z) < 2.4 && !(s.type === 'ferry')) clash.push([q.id, s.type, pts[i].n, pts[j].n, Math.round(pts[i].p.x), Math.round(pts[i].p.z)]); }
  }
  ok('Orte und Figuren eines Schritts liegen mindestens 2,4 m auseinander', clash.length === 0, clash.slice(0, 10));
  const unknown = [...used].filter((n) => !world.anchors[n]);
  ok(`Aufgaben benutzen nur bekannte Anker (${used.size} verschiedene)`, unknown.length === 0, unknown);
  let unreachable = [];
  for (const [qid, spec] of refs) {
    let p; try { p = resolve(world, spec); } catch (e) { unreachable.push([qid, e.message]); continue; }
    if (!Number.isFinite(p.x) || Math.abs(p.x) > 296 || Math.abs(p.z) > 296) { unreachable.push([qid, 'außerhalb']); continue; }
    if (spec[0] === 'p') continue;
    const route = findPath(world, spec[0] === 'r' ? { x: world.spawn.car.x, z: world.spawn.car.z } : spawn, p, spec[0] === 'r');
    if (!route) unreachable.push([qid, spec]);
  }
  ok(`${refs.length} Orte der Aufgaben lösen sich auf und sind erreichbar`, unreachable.length === 0, unreachable.slice(0, 8));
  // Figuren dieser Stadt
  const here = RESIDENTS.filter((w) => homeOf(w, id));
  const stuck = here.filter((w) => { const q = homeSpot(world, w); return !isFree(world, q.x, q.z, 0.45); });
  ok(`${here.length} Bewohner stehen frei: ${here.join(', ')}`, stuck.length === 0, stuck);
  ok('jede Figur mit eigenem Ort kennt ihn nur in ihrer Stadt (oder per homes)', here.every((w) => CHARACTERS[w]));
}
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
