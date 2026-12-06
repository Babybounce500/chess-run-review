// Läden: Türen liegen frei und sind erreichbar, Kaufen, Grenzen, Speichern. node tests/shops-test.mjs
import { createWorld, isFree } from '../src/world.js';
import { CITIES } from '../src/cities/index.js';
import { createState, serialize, restore } from '../src/sim.js';
import { SHOPS, CARDS, shopsFor, buy, describe, nearestShop, DONATE, ALBUM_REWARD } from '../src/shops.js';
import { actions, press } from '../src/story/engine.js';
import { sanitizeStory } from '../src/story/validate.js';
import { findPath } from './bot.mjs';
import { npcList } from '../src/interact.js';

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 400) : '')); } return !!cond; };

for (const city of ['neonbay', 'kronhafen', 'solseco']) {
  const world = createWorld(CITIES[city]), shops = shopsFor(world), spawn = world.spawn.player;
  console.log('\n' + city);
  ok(`${shops.length} Läden`, shops.length >= 2, shops.length);
  const bad = shops.filter((s) => !isFree(world, s.x, s.z, 0.45) || !findPath(world, spawn, s, false)).map((s) => s.id);
  ok('jede Ladentür liegt frei und ist zu Fuß erreichbar', bad.length === 0, bad);
  const st0 = createState(world), near = shops.filter((s) => npcList(world, st0).some((n) => Math.hypot(n.x - s.x, n.z - s.z) < 3.2)).map((s) => s.id);
  ok('keine Ladentür steht auf dem Platz einer Figur (sonst gewinnt das Gespräch)', near.length === 0, near);
  const st = createState(world), s0 = shops[0];
  st.player.x = s0.x; st.player.z = s0.z; st.mode = 'foot';
  ok('an der Tür bietet das Spiel „betreten“ an', actions(world, st).primary && actions(world, st).primary.kind === 'shop' && actions(world, st).primary.id === s0.id, actions(world, st).primary);
  const ev = []; press(world, st, 'primary', ev);
  ok('Druck auf die Taste meldet den Laden', ev.some((e) => e.type === 'shop' && e.id === s0.id), ev);
  st.quest = { id: 'm11', step: 0, vars: {}, failed: null, cp: null, cp0: null }; ok('mit laufender Aufgabe keine Ladentür', !(actions(world, st).primary && actions(world, st).primary.kind === 'shop')); st.quest = null;
  st.player.x += 30; ok('weit weg keine Ladentür', !nearestShop(world, st));
}

// Kaufen
const world = createWorld(CITIES.neonbay), shops = shopsFor(world), st = createState(world), s = st.story;
const at = (shop) => { st.player.x = shop.x; st.player.z = shop.z; st.mode = 'foot'; };
const eis = shops.find((x) => x.id === 'nb-eis'), werk = shops.find((x) => x.id === 'nb-werkstatt'), kiosk = shops.find((x) => x.id === 'nb-kiosk');
at(eis); s.money = 20;
let r = buy(world, st, 'nb-eis', 0);
ok('Postkarte kaufen: Geld sinkt, Karte im Album', r.ok && s.money === 5 && s.cards.includes('nb-1'), [r, s.money, s.cards]);
r = buy(world, st, 'nb-eis', 0); ok('dieselbe Karte nicht zweimal', !r.ok && s.money === 5 && s.cards.length === 1, r);
r = buy(world, st, 'nb-eis', 1); ok('zu wenig Geld: nichts passiert, nie ins Minus', !r.ok && s.money === 5 && s.cards.length === 1, [r, s.money]);
at(werk); s.money = 1000; st.car.damage = 40;
r = buy(world, st, 'nb-werkstatt', 0); ok('Reparatur: Schaden weg, 30 Geld', r.ok && st.car.damage === 0 && s.money === 970, [r, st.car.damage, s.money]);
r = buy(world, st, 'nb-werkstatt', 0); ok('heiler Wagen braucht keine Reparatur', !r.ok && s.money === 970);
r = buy(world, st, 'nb-werkstatt', 1); ok('Lack kaufen und gleich auftragen', r.ok && s.paints.includes('lagune') && s.paint === 'lagune' && s.money === 720, [r, s.paints, s.money]);
r = buy(world, st, 'nb-werkstatt', 1); ok('Lack nicht doppelt', !r.ok && s.money === 720);
at(kiosk); s.trust = 50; s.money = 1000;
for (let i = 0; i < 5; i++) buy(world, st, 'nb-kiosk', 2);
ok('Spende gibt Vertrauen und ist mehrfach möglich (seit Fassung 6 ohne Grenze)', s.donated === 5 && s.trust === 50 + 5 * DONATE.trust && s.money === 1000 - 5 * DONATE.price && s.donatedTotal === 500, [s.donated, s.trust, s.money]);
at(eis); const far = { ...st.player }; st.player.x += 50; r = buy(world, st, 'nb-eis', 1); ok('aus der Ferne kaufen geht nicht', !r.ok, r); Object.assign(st.player, far);
ok('unbekannter Laden und unbekannte Ware werden abgewiesen', !buy(world, st, 'gibtsnicht', 0).ok && !buy(world, st, 'nb-eis', 99).ok);
// Album komplett
const ids = Object.keys(CARDS); s.cards = ids.slice(0, ids.length - 1); s.album = false; s.money = 500;
const last = SHOPS.find((x) => x.items.some((i) => i.type === 'card' && i.id === ids[ids.length - 1])), lw = createWorld(CITIES[last.city]), ls = createState(lw); ls.story = s;
const ls0 = shopsFor(lw).find((x) => x.id === last.id); ls.player.x = ls0.x; ls.player.z = ls0.z; ls.mode = 'foot';
const li = last.items.findIndex((i) => i.type === 'card' && i.id === ids[ids.length - 1]), before = s.money;
r = buy(lw, ls, last.id, li);
ok('letzte Karte: Album komplett, Belohnung einmalig', r.ok && r.event === 'album' && s.album && s.money === before - last.items[li].price + ALBUM_REWARD && s.keepsakes.includes('Postkartenalbum'), [r, s.money]);
ok('alle 18 Karten sind in Läden zu haben', ids.every((c) => SHOPS.some((x) => x.items.some((i) => i.id === c))));
ok('jede Ware hat Preis, Name und eine bekannte Figur als Verkäufer', SHOPS.every((x) => x.owner && x.items.every((i) => describe(s, st.car, i).price > 0)));
// Speichern
const back = restore(world, JSON.parse(JSON.stringify(serialize(st))));
ok('Postkarten, Spenden und Album überleben Speichern und Laden', back && JSON.stringify(back.story.cards) === JSON.stringify(st.story.cards) && back.story.donated === 5, back && back.story.cards);
const dirty = sanitizeStory({ cards: ['nb-1', 'evil', 'nb-1'], donated: 99, album: true });
ok('Speicher: nur bekannte Karten, alte Spenden werden zur Wacht-Summe, Album nur bei vollständigen Karten', dirty.cards.length === 1 && dirty.donated === 99 && dirty.donations.wacht === 9900 && dirty.album === false, dirty);
ok('alte Stände ohne Karten laden', (() => { const x = sanitizeStory({ done: { m11: true } }); return Array.isArray(x.cards) && x.donated === 0 && x.album === false; })());
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
