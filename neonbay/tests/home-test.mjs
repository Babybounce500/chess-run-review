// Wohnung ohne Browser: Katalog, Türen, Kaufen, Aufrüsten, Ausbau, Schlafen, Speichern, Prüfung, alte Stände. node tests/home-test.mjs
import { createWorld, isFree } from '../src/world.js';
import { CITIES } from '../src/cities/index.js';
import { createState, serialize, restore } from '../src/sim.js';
import { actions, press, freshStory } from '../src/story/engine.js';
import { sanitizeStory } from '../src/story/validate.js';
import { homeDoorFor, nearestHomeDoor } from '../src/home/door.js';
import { shopsFor } from '../src/shops.js';
import { npcList } from '../src/interact.js';
import { CATALOG, SLOTS, LEVELS, DOORS, layout, KEY_PRICE_FIRST, KEY_PRICE_EXTRA, slotById } from '../src/home/catalog.js';
import { freshHome, sanitizeHome, homeOf, hasKey, buyKey, buyItem, buyLevel, slotInfo, slotsOpen, sleep, HEAL, keyPrice } from '../src/home/state.js';
import { homeData } from '../src/home/data.js';
import { findPath } from './bot.mjs';

const canon = (o) => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 400) : '')); } return !!cond; };

// ---------- Türen ----------
for (const city of ['neonbay', 'kronhafen', 'solseco']) {
  console.log('\nTür in ' + city);
  const world = createWorld(CITIES[city]), door = homeDoorFor(world), spawn = world.spawn.player;
  ok('Tür gefunden', !!door && door.city === city, door);
  ok('Tür liegt frei', isFree(world, door.x, door.z, 0.45));
  ok('Tür ist zu Fuß erreichbar', !!findPath(world, spawn, door, false));
  const st0 = createState(world);
  ok('keine Figur steht auf der Tür', npcList(world, st0).every((n) => Math.hypot(n.x - door.x, n.z - door.z) > 3.2));
  ok('Abstand zu Ladentüren (mindestens 8 m)', shopsFor(world).every((s) => Math.hypot(s.x - door.x, s.z - door.z) > 8));
  const st = createState(world); st.player.x = door.x; st.player.z = door.z; st.mode = 'foot';
  const a = actions(world, st).primary;
  ok('an der Tür bietet das Spiel die Wohnung an', a && a.kind === 'home' && a.id === door.id && /Wohnung/.test(a.label), a);
  ok('ohne Schlüssel steht der Preis dabei', /500/.test(a.label), a.label);
  const ev = []; press(world, st, 'primary', ev);
  ok('Druck meldet home-Ereignis', ev.some((e) => e.type === 'home' && e.id === door.id), ev);
  st.story.home = { has: true, level: 1, keys: [city], items: {} };
  ok('mit Schlüssel „betreten“ ohne Preis', /betreten/.test(actions(world, st).primary.label) && !/Geld/.test(actions(world, st).primary.label));
  st.quest = { id: 'm11', step: 0, vars: {}, failed: null, cp: null, cp0: null };
  ok('mit laufender Aufgabe keine Wohnungstür', !(actions(world, st).primary && actions(world, st).primary.kind === 'home')); st.quest = null;
  st.job = { kind: 'taxi' }; ok('mit laufendem Auftrag keine Wohnungstür', !(actions(world, st).primary && actions(world, st).primary.kind === 'home')); st.job = null;
  st.player.x += 30; ok('weit weg keine Tür', !nearestHomeDoor(world, st));
  st.mode = 'car'; st.player.x = door.x; ok('im Auto keine Tür', !(actions(world, st).primary && actions(world, st).primary.kind === 'home'));
}

// ---------- Katalog und Räume ----------
console.log('\nKatalog');
ok('16 Plätze, alle Möbel im Katalog', SLOTS.length === 16 && SLOTS.every((s) => CATALOG[s.item]), SLOTS.length);
ok('jedes Möbel hat 3 Stufen mit Name und steigendem Preis', Object.values(CATALOG).every((c) => c.tiers.length === 3 && c.tiers.every((t, i) => t.name && t.price > 0 && (!i || t.price > c.tiers[i - 1].price))));
ok('Plätze nach Stufe: 7 / 12 / 16', [1, 2, 3].map((l) => SLOTS.filter((s) => s.level <= l).length).join() === '7,12,16', [1, 2, 3].map((l) => SLOTS.filter((s) => s.level <= l).length));
ok('Wohnungsstufen wachsen', LEVELS[2].w > LEVELS[1].w && LEVELS[3].w > LEVELS[2].w && LEVELS[3].d > LEVELS[2].d);
ok('Türen für alle drei Städte', DOORS.length === 3 && new Set(DOORS.map((d) => d.city)).size === 3);
const R = 0.28;
for (const level of [1, 2, 3]) {
  const L = layout(level), open = SLOTS.filter((s) => s.level <= level);
  const rect = (p) => { const sw = Math.abs(Math.sin(p.rot)) > 0.5, hx = (sw ? p.size[1] : p.size[0]) / 2, hz = (sw ? p.size[0] : p.size[1]) / 2; return { x0: p.x - hx, x1: p.x + hx, z0: p.z - hz, z1: p.z + hz }; };
  const solids = open.filter((s) => !L.slots[s.id].flat && !L.slots[s.id].wall).map((s) => ({ id: s.id, ...rect(L.slots[s.id]) }));
  solids.push({ id: 'plan', x0: L.plan.x - 0.32, x1: L.plan.x + 0.32, z0: L.plan.z - 0.32, z1: L.plan.z + 0.32 });
  const inside = solids.filter((r) => r.x0 < L.xl - 1e-6 || r.x1 > L.xr + 1e-6 || r.z0 < L.z0 - 1e-6 || r.z1 > L.zf + 1e-6).map((r) => r.id);
  ok(`Stufe ${level}: alle Möbel stehen im Raum`, inside.length === 0, inside);
  const clash = []; for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) { const a = solids[i], b = solids[j]; if (a.x0 < b.x1 - 0.01 && b.x0 < a.x1 - 0.01 && a.z0 < b.z1 - 0.01 && b.z0 < a.z1 - 0.01) clash.push(a.id + '/' + b.id); }
  ok(`Stufe ${level}: keine Möbel überlappen`, clash.length === 0, clash);
  // Begehbarkeit: Raster, Hindernisse um den Körperradius vergrößert, Start an der Tür
  const step = 0.1, nx = Math.round(L.w / step), nz = Math.round(L.d / step), free = (x, z) => x > L.xl + R && x < L.xr - R && z > L.z0 + R && z < L.zf - R && solids.every((r) => !(x > r.x0 - R && x < r.x1 + R && z > r.z0 - R && z < r.z1 + R));
  const seen = new Set(), key = (i, j) => i + ',' + j, start = [Math.round((L.door.x - L.xl) / step), Math.round((L.z0 + 0.95 - L.z0) / step) + Math.round(0 / step)];
  const q = [[Math.round((L.door.x - L.xl) / step), Math.round(0.95 / step)]]; seen.add(key(...q[0]));
  const at = (i, j) => [L.xl + i * step, L.z0 + j * step];
  ok(`Stufe ${level}: Startpunkt an der Tür ist frei`, free(...at(...q[0])), at(...q[0]));
  while (q.length) { const [i, j] = q.pop(); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a > nx || b > nz || seen.has(key(a, b))) continue; if (free(...at(a, b))) { seen.add(key(a, b)); q.push([a, b]); } } }
  const distOf = (s, x, z) => { const p = L.slots[s.id], r = rect(p.wall ? { ...p, size: [p.size[0], 0.6] } : p); return Math.hypot(x - Math.max(r.x0, Math.min(x, r.x1)), z - Math.max(r.z0, Math.min(z, r.z1))); };
  const frontOf = (s) => { const p = L.slots[s.id], f = [Math.sin(p.rot), Math.cos(p.rot)], d = (p.wall ? 0.7 : Math.max(p.size[0], p.size[1]) / 2 + 0.45); return [p.x + f[0] * d, p.z + f[1] * d]; };
  const blocked = open.filter((s) => !L.slots[s.id].flat).filter((s) => { for (const k of seen) { const [i, j] = k.split(',').map(Number), [x, z] = at(i, j); if (distOf(s, x, z) < 0.75) return false; } return true; }).map((s) => s.id);
  ok(`Stufe ${level}: jeder Platz ist von der Tür aus erreichbar`, blocked.length === 0, blocked);
  const dd = [Math.round((L.door.x - L.xl) / step), Math.round(0.35 / step)];
  ok(`Stufe ${level}: vor der Tür bleibt Platz`, free(...at(...dd)) || seen.has(key(...dd)) || seen.has(key(dd[0], dd[1] + 3)), dd);
  ok(`Stufe ${level}: Fläche begehbar (mehr als 28 %, voll möbliert)`, seen.size / ((nx + 1) * (nz + 1)) > 0.28, seen.size / ((nx + 1) * (nz + 1)));
}

// ---------- Kaufen und Aufrüsten ----------
console.log('\nSchlüssel, Möbel, Ausbau');
let s = freshStory();
ok('neuer Stand: keine Wohnung', s.home && s.home.has === false && s.home.level === 0 && s.home.keys.length === 0 && Object.keys(s.home.items).length === 0, s.home);
ok('ohne Schlüssel kein Möbelkauf', !buyItem(s, 'bed').ok && !buyLevel(s).ok);
s.money = 499; let r = buyKey(s, 'neonbay'); ok('499 Geld reichen nicht, nichts passiert', !r.ok && s.money === 499 && !s.home.has, r);
s.money = 700; r = buyKey(s, 'neonbay'); ok('Schlüssel: 500 Geld, Stufe 1', r.ok && s.money === 200 && s.home.has && s.home.level === 1 && hasKey(s, 'neonbay') && !hasKey(s, 'kronhafen'), [r, s.home]);
r = buyKey(s, 'neonbay'); ok('Schlüssel nicht doppelt', !r.ok && s.money === 200);
ok('unbekannte Stadt abgewiesen', !buyKey(s, 'atlantis').ok);
ok('Zweitwohnung kostet 300', keyPrice(s) === KEY_PRICE_EXTRA && KEY_PRICE_EXTRA < KEY_PRICE_FIRST);
s.money = 299; ok('Zweitwohnung: 299 reichen nicht', !buyKey(s, 'kronhafen').ok && s.money === 299);
s.money = 1000; r = buyKey(s, 'kronhafen'); ok('Zweitwohnung gekauft, 300 Geld', r.ok && s.money === 700 && hasKey(s, 'kronhafen'), [r, s.money]);
s.money = 100; r = buyItem(s, 'bed'); ok('Bett Stufe 1: 40 Geld', r.ok && s.money === 60 && s.home.items.bed.tier === 1 && s.home.items.bed.id === 'bed', [r, s.home.items]);
r = buyItem(s, 'bed'); ok('Aufrüsten zu Stufe 2 braucht 140 – zu wenig Geld, nichts passiert', !r.ok && s.money === 60 && s.home.items.bed.tier === 1, r);
s.money = 1000; buyItem(s, 'bed'); r = buyItem(s, 'bed');
ok('Bett: Stufe 2 (140) und Stufe 3 (320) nacheinander', r.ok && s.home.items.bed.tier === 3 && s.money === 1000 - 140 - 320, [s.money, s.home.items.bed]);
r = buyItem(s, 'bed'); ok('über Stufe 3 geht nichts', !r.ok && s.home.items.bed.tier === 3 && s.money === 540);
r = buyItem(s, 'desk'); ok('Schreibtisch braucht Wohnungsstufe 2', !r.ok && !s.home.items.desk && s.money === 540, r);
r = buyLevel(s); ok('Ausbau auf Zwei-Zimmer: 900 – bei 540 zu wenig', !r.ok && s.home.level === 1 && s.money === 540);
s.money = 5000; r = buyLevel(s); ok('Ausbau auf Stufe 2: 900 Geld', r.ok && s.home.level === 2 && s.money === 4100, r);
r = buyItem(s, 'desk'); ok('danach Schreibtisch kaufbar', r.ok && s.home.items.desk.tier === 1);
r = buyItem(s, 'trophy'); ok('Trophäenwand erst im Loft', !r.ok);
r = buyLevel(s); ok('Loft: 2200 Geld', r.ok && s.home.level === 3 && s.money === 4100 - 70 - 2200, [r, s.money]);
ok('Loft ist die letzte Stufe', !buyLevel(s).ok);
ok('16 Plätze offen im Loft, alle kaufbar', slotsOpen(s).length === 16);
s.money = 100000; for (const sl of SLOTS) for (let i = 0; i < 3; i++) buyItem(s, sl.id);
ok('alles Stufe 3 gekauft', SLOTS.every((sl) => s.home.items[sl.id] && s.home.items[sl.id].tier === 3 && s.home.items[sl.id].id === sl.item));
const total = SLOTS.reduce((n, sl) => n + CATALOG[sl.item].tiers.reduce((a, t) => a + t.price, 0), 0);
ok('Möbel kosten zusammen ' + total + ' Geld (Spiel bleibt ein Ziel, nicht Pflicht)', total > 2500 && total < 9000, total);
ok('Geld wird nie negativ', s.money >= 0);
ok('slotInfo meldet Stufe und Name', slotInfo(s, 'bed').name === 'Komfortbett' && slotInfo(s, 'bed').next === null);

// ---------- Schlafen ----------
console.log('\nSchlafen');
{
  const world = createWorld(CITIES.neonbay), st = createState(world);
  st.story.home = { has: true, level: 1, keys: ['neonbay'], items: { bed: { id: 'bed', tier: 2 } } };
  st.car.damage = 80; st.stash = { damage: 50 };
  const r1 = sleep(st); ok('Bett Stufe 2 heilt 35 Punkte am Wagen', st.car.damage === 45 && r1.healed === 35 && st.stash.damage === 15, [st.car.damage, r1]);
  sleep(st); sleep(st); ok('Schaden fällt nie unter 0', st.car.damage === 0 && st.stash.damage === 0, st.car.damage);
  ok('Heilwerte steigen mit der Stufe', HEAL[1] < HEAL[2] && HEAL[2] < HEAL[3]);
  st.story.home.items = {}; st.car.damage = 30; ok('ohne Bett keine Heilung', sleep(st).healed === 0 && st.car.damage === 30);
}

// ---------- Prüfung und Speichern ----------
console.log('\nSpeichern und Prüfung');
{
  const world = createWorld(CITIES.neonbay), st = createState(world);
  st.story.home = { has: true, level: 2, keys: ['neonbay', 'solseco'], items: { bed: { id: 'bed', tier: 3 }, desk: { id: 'desk', tier: 2 }, sofa: { id: 'sofa', tier: 1 } } };
  const back = restore(world, JSON.parse(JSON.stringify(serialize(st))));
  ok('Wohnung übersteht Speichern und Laden', back && canon(back.story.home) === canon(st.story.home), back && back.story.home);
  const v = (x) => sanitizeStory({ home: x }).home;
  ok('alte Stände (Fassung 1–5) ohne Wohnung laden', (() => { const x = sanitizeStory({ done: { m11: true }, money: 12 }); return x.home && x.home.has === false && x.home.level === 0 && x.money === 12; })());
  ok('Stand ganz ohne Felder lädt', JSON.stringify(sanitizeStory({}).home) === JSON.stringify(freshHome()) && JSON.stringify(sanitizeStory(null).home) === JSON.stringify(freshHome()));
  ok('Müll als Wohnung wird zur leeren Wohnung', ['x', 5, [], null, true, { has: 'ja' }].every((x) => JSON.stringify(v(x)) === JSON.stringify(freshHome())));
  ok('Stufe ohne Schlüssel gilt nicht', !v({ has: true, level: 2, keys: [], items: {} }).has);
  ok('Stufe wird auf 1..3 begrenzt', v({ has: true, level: 99, keys: ['neonbay'] }).level === 3 && !v({ has: true, level: 0, keys: ['neonbay'] }).has && v({ has: true, level: 2.6, keys: ['neonbay'] }).level === 3);
  ok('nur bekannte Städte als Schlüssel, ohne Doppelte', JSON.stringify(v({ has: true, level: 1, keys: ['neonbay', 'neonbay', 'mars', 7, 'kronhafen'] }).keys) === '["neonbay","kronhafen"]');
  const x = v({ has: true, level: 1, keys: ['neonbay'], items: { bed: { id: 'bed', tier: 9 }, sofa: { id: 'tv', tier: 1 }, desk: { id: 'desk', tier: 2 }, evil: { id: 'bed', tier: 1 }, tv: { id: 'tv', tier: 'x' }, kitchen: 'k', rug: { id: 'rug', tier: -4 }, '__proto__': { id: 'bed', tier: 1 } } });
  ok('Möbel: Stufe geklemmt, falsche Sorte, unbekannter Platz, zu hohe Platzstufe und Unsinn fallen weg', x.items.bed.tier === 3 && !x.items.sofa && !x.items.desk && !x.items.evil && !x.items.tv && !x.items.kitchen && x.items.rug.tier === 1 && Object.keys(x.items).length === 2, x.items);
  ok('Prüfung verändert den Eingang nicht und teilt keine Verweise', (() => { const inp = { has: true, level: 1, keys: ['neonbay'], items: { bed: { id: 'bed', tier: 2 } } }, out = sanitizeHome(inp); out.items.bed.tier = 1; out.keys.push('x'); return inp.items.bed.tier === 2 && inp.keys.length === 1; })());
  ok('freshStory enthält eine neue Wohnung je Aufruf', freshStory().home !== freshStory().home && homeOf({}).has === false);
}

// ---------- Fortschrittsdaten ----------
console.log('\nTrophäen und Pinnwand aus dem Spielstand');
{
  const st = freshStory(), d0 = homeData(st);
  ok('leerer Stand: nichts an der Wand', d0.medals.length === 0 && d0.cards.length === 0 && d0.done === 0 && d0.total > 20 && d0.cups.every((c) => !c.got), d0);
  ok('Fuhrpark: mindestens das Wachtauto', d0.fleet.some((v) => v.id === 'wacht') && d0.fleet.every((v) => v.name));
  st.done = { m11: true, s1: true }; st.best = { r1: { time: 40, place: 1, medal: 1 }, r2: { time: 50, place: 2, medal: 3 } }; st.cards = ['nb-1', 'kh-2', 'zzz']; st.album = true;
  const d = homeData(st);
  ok('erledigte Aufgaben werden gezählt', d.done === 2, d.done);
  ok('Medaillen aus echten Rennen, Gold zuerst', d.medals.length >= 1 && d.medals[0].medal <= (d.medals[1] || { medal: 9 }).medal, d.medals);
  ok('nur echte Postkarten', d.cards.length === 2 && !d.cards.includes('zzz'), d.cards);
  ok('Albumpokal nur mit Album', d.cups.find((c) => c.id === 'album').got === true && homeData(freshStory()).cups.find((c) => c.id === 'album').got === false);
}
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
