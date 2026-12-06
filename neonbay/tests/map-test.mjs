// Wegmarker ohne Browser: node tests/map-test.mjs
// Setzen, Löschen, Ersetzen, Erreichen, strenge Prüfung, Speichern und Laden je Stadt, alte Stände.
import { createWorld } from '../src/world.js';
import { createState, serialize, restore } from '../src/sim.js';
import { createSaves } from '../src/save.js';
import { freshStory } from '../src/story/engine.js';
import { sanitizeStory } from '../src/story/validate.js';
import { CITIES, cityOf } from '../src/cities/index.js';
import { SEED } from '../src/config.js';
import { MAX_PINS, PIN_EDGE, PIN_REACH, addPin, removePin, clearPins, pinAt, activePin, reached, pinTargets, pinsOf, cleanList, sanitizePins } from '../src/pins.js';

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 500) : '')); } return !!cond; };
const section = (t) => console.log('\n' + t);
const memory = () => { const m = new Map(); return { get: (k) => (m.has(k) ? m.get(k) : null), set: (k, v) => { m.set(k, v); return true; }, del: (k) => m.delete(k) }; };

section('Setzen und Löschen');
{
  const s = freshStory();
  ok('frischer Stand: pins ist ein leeres Objekt', JSON.stringify(s.pins) === '{}');
  const a = addPin(s, 'neonbay', 12.34, -56.78);
  ok('Marker gesetzt, auf 0,1 m gerundet, Farbe 0', a && a.x === 12.3 && a.z === -56.8 && a.c === 0 && pinsOf(s, 'neonbay').length === 1, a);
  ok('andere Stadt unberührt', pinsOf(s, 'kronhafen').length === 0 && pinsOf(s, 'solseco').length === 0);
  addPin(s, 'neonbay', 100, 100); addPin(s, 'neonbay', -100, 100);
  ok('drei Marker mit drei verschiedenen Farben', pinsOf(s, 'neonbay').map((p) => p.c).sort().join() === '0,1,2');
  const fourth = addPin(s, 'neonbay', 5, 5);
  ok('vierter ersetzt den ältesten, es bleiben drei', pinsOf(s, 'neonbay').length === MAX_PINS && fourth.c === 0 && !pinsOf(s, 'neonbay').some((p) => p.x === 12.3), pinsOf(s, 'neonbay'));
  ok('pinAt findet Marker im Radius', pinAt(s, 'neonbay', 101, 100, 3) >= 0 && pinAt(s, 'neonbay', 150, 150, 3) === -1);
  ok('Marker entfernen', removePin(s, 'neonbay', pinAt(s, 'neonbay', 100, 100, 1)) && pinsOf(s, 'neonbay').length === 2);
  ok('ungültiger Index wird abgelehnt', !removePin(s, 'neonbay', 9) && !removePin(s, 'neonbay', -1) && !removePin(s, 'neonbay', 0.5));
  const free = addPin(s, 'neonbay', 20, 20);
  ok('freie Farbe wird neu vergeben', new Set(pinsOf(s, 'neonbay').map((p) => p.c)).size === 3 && free.c === 1, pinsOf(s, 'neonbay'));
  ok('alle löschen', clearPins(s, 'neonbay') && pinsOf(s, 'neonbay').length === 0 && !('neonbay' in s.pins) && !clearPins(s, 'neonbay'));
}

section('Grenzen der Stadt');
{
  const s = freshStory();
  for (const [x, z] of [[PIN_EDGE + 1, 0], [0, -PIN_EDGE - 0.5], [NaN, 0], [0, Infinity], ['5', 5], [null, 1], [undefined, undefined]]) ok('abgelehnt: ' + x + ', ' + z, addPin(s, 'neonbay', x, z) === null);
  ok('Rand selbst gilt', addPin(s, 'neonbay', PIN_EDGE, -PIN_EDGE) !== null);
  for (const id of Object.keys(CITIES)) { const edge = cityOf(id).map.edge; ok(id + ': Markergrenze liegt innerhalb der Randmauer (' + edge + ')', PIN_EDGE < edge); }
}

section('Aktiver Marker, Erreichen, Ziele');
{
  const s = freshStory(); addPin(s, 'neonbay', 100, 0); addPin(s, 'neonbay', 20, 0);
  const act = activePin(s, 'neonbay', { x: 0, z: 0 });
  ok('aktiv ist der nächste (20 m)', act && act.x === 20 && Math.round(act.d) === 20, act);
  ok('ohne Marker kein aktiver', activePin(freshStory(), 'neonbay', { x: 0, z: 0 }) === null);
  const free = pinTargets(s, 'neonbay', { x: 0, z: 0 }, false), busy = pinTargets(s, 'neonbay', { x: 0, z: 0 }, true);
  ok('frei: aktiver Marker ist Wegziel, der andere zurückgesetzt', free.filter((t) => !t.next).length === 1 && free.find((t) => !t.next).x === 20, free);
  ok('mit Aufgabe: alle Marker treten zurück (next)', busy.length === 2 && busy.every((t) => t.next && t.pin));
  ok('Zielform wie bei Aufgaben (x, z, beam, r)', free.every((t) => typeof t.x === 'number' && typeof t.z === 'number' && t.beam && t.r > 0));
  ok('7 m daneben: noch nicht erreicht', reached(s, 'neonbay', { x: 20 + PIN_REACH + 1, z: 0 }).length === 0);
  const hit = reached(s, 'neonbay', { x: 20 + PIN_REACH - 0.5, z: 0 });
  ok('knapp unter 8 m: erreicht und entfernt', hit.length === 1 && pinsOf(s, 'neonbay').length === 1 && pinsOf(s, 'neonbay')[0].x === 100, hit);
  reached(s, 'neonbay', { x: 100, z: 0 });
  ok('letzter erreicht: Eintrag der Stadt verschwindet', !('neonbay' in s.pins));
}

section('Strenge Prüfung');
{
  const ids = Object.keys(CITIES);
  ok('Stadtliste kennt drei Städte', ids.length === 3, ids);
  ok('Müll als pins: leer', ['x', 5, null, [], true].every((v) => JSON.stringify(sanitizePins(v, ids)) === '{}'));
  const dirty = sanitizePins({
    neonbay: [{ x: 1.26, z: 2 }, { x: 'a', z: 1 }, null, 7, { x: 9999, z: 0 }, { x: 5, z: NaN }, { x: 3, z: 3, c: 0 }, { x: 4, z: 4, c: 0 }, { x: 5, z: 5, c: 7 }, { x: 6, z: 6 }],
    kronhafen: 'weg', solseco: [{ x: -50, z: 50, c: 2 }], fremd: [{ x: 1, z: 1 }], __proto__: [{ x: 1, z: 1 }]
  }, ids);
  ok('Neon Bay: höchstens drei gültige', dirty.neonbay.length === 3 && dirty.neonbay.every((p) => Math.abs(p.x) <= PIN_EDGE), dirty.neonbay);
  ok('Farben eindeutig, 0 bis 2', new Set(dirty.neonbay.map((p) => p.c)).size === 3 && dirty.neonbay.every((p) => [0, 1, 2].includes(p.c)), dirty.neonbay);
  ok('gerundet auf 0,1', dirty.neonbay[0].x === 1.3);
  ok('Kronhafen (Text) fällt weg, Sol Seco bleibt, Fremdstadt fällt weg', !dirty.kronhafen && dirty.solseco.length === 1 && dirty.solseco[0].c === 2 && !dirty.fremd, dirty);
  ok('nur bekannte Felder', Object.keys(dirty.neonbay[0]).sort().join() === 'c,x,z');
  ok('cleanList von Nicht-Liste', cleanList('x').length === 0 && cleanList(null).length === 0);
  const s = sanitizeStory({ pins: { neonbay: [{ x: 10, z: 10 }] } });
  ok('sanitizeStory übernimmt gültige Marker', s.pins.neonbay.length === 1 && s.pins.neonbay[0].x === 10);
  ok('sanitizeStory ohne pins (alter Stand): leeres Objekt', JSON.stringify(sanitizeStory({ trust: 60 }).pins) === '{}' && sanitizeStory({ trust: 60 }).trust === 60);
  ok('sanitizeStory mit Müll: kein Absturz', JSON.stringify(sanitizeStory({ pins: [1, 2] }).pins) === '{}' && JSON.stringify(sanitizeStory({ pins: { neonbay: { x: 1 } } }).pins) === '{}');
}

section('Speichern und Laden in jeder Stadt');
{
  for (const id of Object.keys(CITIES)) {
    const world = createWorld(cityOf(id)), store = memory(), saves = createSaves(world, store), st = createState(world);
    const edge = world.map.edge;
    addPin(st.story, id, 50, -40); addPin(st.story, id, -edge + 10, edge - 10);
    ok(id + ': Speichern gelingt', saves.save(st));
    const back = saves.load().state;
    ok(id + ': Marker nach dem Laden gleich', back && JSON.stringify(pinsOf(back.story, id)) === JSON.stringify(pinsOf(st.story, id)) && pinsOf(back.story, id).length === 2, back && back.story.pins);
    ok(id + ': Marker liegen in den Stadtgrenzen', pinsOf(back.story, id).every((p) => Math.abs(p.x) < edge && Math.abs(p.z) < edge));
    const copy = restore(world, JSON.parse(JSON.stringify(serialize(st))));
    ok(id + ': serialize/restore erhält Marker', copy && pinsOf(copy.story, id).length === 2);
    // Ein verfälschter Stand mit Marker außerhalb wird bereinigt
    const data = JSON.parse(JSON.stringify(serialize(st))); data.story.pins[id].push({ x: 99999, z: 0 }); data.story.pins.fremd = [{ x: 1, z: 1 }];
    const clean = restore(world, data);
    ok(id + ': verfälschter Stand wird bereinigt', clean && pinsOf(clean.story, id).length === 2 && !clean.story.pins.fremd);
    // Alter Stand ohne Marker
    const old = JSON.parse(JSON.stringify(serialize(createState(world)))); delete old.story.pins;
    const loaded = restore(world, old);
    ok(id + ': alter Stand ohne pins lädt', loaded && JSON.stringify(loaded.story.pins) === '{}');
  }
  // Fortschritt ist über Städte geteilt: Marker jeder Stadt bleiben beieinander
  const wn = createWorld(cityOf('neonbay')), st = createState(wn); addPin(st.story, 'neonbay', 1, 1); addPin(st.story, 'solseco', 2, 2);
  const back = restore(wn, JSON.parse(JSON.stringify(serialize(st))));
  ok('Marker beider Städte im gemeinsamen Stand', pinsOf(back.story, 'neonbay').length === 1 && pinsOf(back.story, 'solseco').length === 1);
}

console.log('\n' + pass + ' bestanden, ' + fail + ' fehlgeschlagen');
process.exit(fail ? 1 : 0);
