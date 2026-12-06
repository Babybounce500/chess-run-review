// Wirtschaft: Kosten für Heranholen/Reparatur, Kleidung, Spenden, Speichern, alte Stände. node tests/economy-test.mjs
import { createWorld } from '../src/world.js';
import { CITIES } from '../src/cities/index.js';
import { createState, serialize, restore } from '../src/sim.js';
import { SHOPS, shopsFor, buy, describe } from '../src/shops.js';
import { recoverQuote, recoverPaid, FETCH, REPAIR } from '../src/economy.js';
import { OUTFITS, OUTFIT_IDS, lookFor, applyOutfit, wornOutfit, wear } from '../src/content/outfits.js';
import { AMOUNTS, TARGETS, TARGET_IDS, RANKS, rankOf } from '../src/content/donations.js';
import { CHARACTERS } from '../src/content/characters.js';
import { sanitizeStory } from '../src/story/validate.js';
import { freshStory } from '../src/story/engine.js';

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 400) : '')); } return !!cond; };

const world = createWorld(CITIES.neonbay);
const fresh = () => { const st = createState(world); st.mode = 'foot'; st.quest = null; st.job = null; return st; };

console.log('\nHeranholen und Reparatur');
{
  const st = fresh(); st.car.x = st.player.x + 100; st.car.z = st.player.z; st.car.damage = 0;
  let q = recoverQuote(st);
  ok('100 m entfernt: 10 + 0,15 pro Meter = 25', q.fetch === 25 && q.repair === 0 && q.total === 25 && !q.free, q);
  st.car.x = st.player.x + 1000; q = recoverQuote(st); ok('Gebühr höchstens 60', q.fetch === FETCH.max, q);
  st.car.x = st.player.x + 1; q = recoverQuote(st); ok('Wagen direkt daneben: kein Heranholen', q.fetch === 0, q);
  st.car.damage = 30; q = recoverQuote(st); ok('Reparatur: 2 pro Schadenspunkt', q.repair === 60 && q.total === 60, q);
  st.car.damage = 100; q = recoverQuote(st); ok('Reparatur höchstens 200', q.repair === REPAIR.max, q);
  st.car.x = st.player.x + 100; st.car.damage = 10; q = recoverQuote(st); ok('Summe aus beidem', q.total === 25 + 20, q);
  st.mode = 'car'; st.player.x = st.car.x; st.player.z = st.car.z; q = recoverQuote(st); ok('im Wagen sitzend: nur Reparatur', q.fetch === 0 && q.repair === 20, q);
  st.mode = 'foot'; st.player.x = st.car.x - 100;
  st.quest = { id: 'm11', step: 0 }; q = recoverQuote(st); ok('laufende Aufgabe: kostenlos', q.free && q.total === 0, q); st.quest = null;
  st.job = { kind: 'taxi' }; q = recoverQuote(st); ok('laufender Auftrag: kostenlos', q.free && q.total === 0, q); st.job = null;
  st.car.borrowed = { owner: 'fahrerin' }; q = recoverQuote(st); ok('geliehener Wagen: kostenlos', q.free && q.total === 0, q); delete st.car.borrowed;
}
{
  const st = fresh(), s = st.story; st.car.x = st.player.x + 100; st.car.z = st.player.z; st.car.damage = 30; s.money = 50;
  const before = { x: st.car.x, z: st.car.z, damage: st.car.damage };
  let r = recoverPaid(world, st);
  ok('zu wenig Geld: nichts passiert (kein Abzug, Wagen bleibt)', !r.ok && s.money === 50 && st.car.x === before.x && st.car.damage === 30 && /fehlen/.test(r.text), [r, s.money]);
  s.money = 85; r = recoverPaid(world, st);
  ok('genug Geld: bezahlt, Wagen repariert und herbeigeholt', r.ok && s.money === 0 && st.car.damage === 0 && Math.hypot(st.car.x - st.player.x, st.car.z - st.player.z) < 60 && r.cost === 85, [r, s.money, st.car.damage]);
  s.money = 0; st.car.x = st.player.x + 200; st.car.damage = 50; st.quest = { id: 'm11', step: 0 };
  r = recoverPaid(world, st); ok('in der Aufgabe auch ohne Geld möglich (nie festhängen)', r.ok && s.money === 0 && st.car.damage === 0, r); st.quest = null;
  ok('Geld wird nie negativ', s.money >= 0);
}

console.log('\nKleidung');
{
  const prices = OUTFIT_IDS.map((id) => OUTFITS[id].price);
  ok('mindestens 8 Outfits mit Namen', OUTFIT_IDS.length >= 8 && OUTFIT_IDS.every((id) => OUTFITS[id].name && OUTFITS[id].note), OUTFIT_IDS.length);
  ok('Preise gestaffelt von 50 bis 1.500', Math.min(...prices) === 50 && Math.max(...prices) === 1500 && new Set(prices).size === prices.length, prices);
  ok('alle Outfits haben gültige Farben', OUTFIT_IDS.every((id) => ['jacket', 'pants', 'shoes'].every((k) => /^#[0-9a-f]{6}$/i.test(OUTFITS[id].look[k]))));
  ok('jedes Outfit sieht anders aus als Juno im Standard', OUTFIT_IDS.every((id) => lookFor(id).jacket !== lookFor('standard').jacket || lookFor(id).pants !== lookFor('standard').pants));
  ok('Haut, Haar und Größe bleiben Junos', OUTFIT_IDS.every((id) => lookFor(id).skin === lookFor('standard').skin && lookFor(id).hair === lookFor('standard').hair && lookFor(id).size === lookFor('standard').size));
  const jBase = CHARACTERS.juno.look;
  applyOutfit('neon'); ok('applyOutfit setzt Junos Aussehen (Ansicht, Gespräche, Porträt)', CHARACTERS.juno.look.jacket === OUTFITS.neon.look.jacket, CHARACTERS.juno.look.jacket);
  applyOutfit('gibtsnicht'); ok('unbekanntes Outfit fällt auf Standard zurück', CHARACTERS.juno.look === jBase);
  for (const city of ['neonbay', 'kronhafen', 'solseco']) {
    const w = createWorld(CITIES[city]);
    ok(city + ': mindestens ein Kleiderladen, Ladentür vorhanden', shopsFor(w).some((s) => s.items.some((i) => i.type === 'outfit')), shopsFor(w).map((s) => s.id));
  }
  ok('alle Outfits sind in irgendeinem Laden zu haben, Preis stimmt mit dem Katalog', OUTFIT_IDS.every((id) => SHOPS.some((x) => x.items.some((i) => i.type === 'outfit' && i.id === id))) && SHOPS.every((x) => x.items.filter((i) => i.type === 'outfit').every((i) => i.price === OUTFITS[i.id].price)));
  const st = fresh(), s = st.story, shop = shopsFor(world).find((x) => x.id === 'nb-boutique');
  st.player.x = shop.x; st.player.z = shop.z; s.money = 130;
  const idx = (id) => shop.items.findIndex((i) => i.id === id);
  let r = buy(world, st, 'nb-boutique', idx('hoodie'));
  ok('Outfit kaufen: Geld sinkt, besessen und gleich getragen', r.ok && s.money === 10 && s.outfits.includes('hoodie') && s.outfit === 'hoodie' && r.event === 'outfit', [r, s.money, s.outfits]);
  r = buy(world, st, 'nb-boutique', idx('hoodie')); ok('nicht zweimal kaufen', !r.ok && s.money === 10 && s.outfits.length === 1, r);
  r = buy(world, st, 'nb-boutique', idx('gala')); ok('zu wenig Geld: nichts passiert', !r.ok && s.money === 10 && !s.outfits.includes('gala'), r);
  ok('Standardkleidung wieder anziehen', wear(s, 'standard') && s.outfit === 'standard' && wornOutfit(s) === 'standard');
  ok('besessenes Outfit anziehen', wear(s, 'hoodie') && s.outfit === 'hoodie');
  ok('fremdes Outfit anziehen geht nicht', !wear(s, 'gala') && s.outfit === 'hoodie' && !wear(s, 'unbekannt'));
  const d = describe(s, st.car, shop.items[idx('hoodie')]);
  ok('Beschreibung: getragen, kein Kauf mehr', d.can === false && /trägst/.test(d.note), d);
  wear(s, 'standard'); ok('besessen, nicht getragen: Anziehen angeboten', describe(s, st.car, shop.items[idx('hoodie')]).wear === true);
  const back = restore(world, JSON.parse(JSON.stringify(serialize(st))));
  ok('Outfits überleben Speichern und Laden', back && back.story.outfits.join() === 'hoodie' && back.story.outfit === 'standard', back && back.story.outfits);
  applyOutfit('standard');
}

console.log('\nSpenden');
{
  const st = fresh(), s = st.story, shops = shopsFor(world), kiosk = shops.find((x) => x.id === 'nb-kiosk'), eis = shops.find((x) => x.id === 'nb-eis');
  const don = (shop, to, amount) => { st.player.x = shop.x; st.player.z = shop.z; const i = shop.items.findIndex((x) => x.type === 'donate' && (x.to || 'wacht') === to); return buy(world, st, shop.id, i, amount); };
  ok('drei Beträge 100 / 500 / 2.000', AMOUNTS.join() === '100,500,2000');
  s.money = 100000; s.trust = 20;
  let r = don(kiosk, 'wacht', 500);
  ok('Wacht-Kasse 500: Vertrauen +7, Summe gebucht', r.ok && s.trust === 27 && s.money === 99500 && s.donatedTotal === 500 && s.donations.wacht === 500, [r, s.trust, s.donatedTotal]);
  ok('Dankesmeldung vorhanden', r.text.length > 10 && /Titel: Gönner/.test(r.text), r.text);
  r = don(kiosk, 'wacht', 7); ok('ungültiger Betrag wird zu 100', r.ok && s.donatedTotal === 600 && s.money === 99400, [s.donatedTotal, s.money]);
  for (let i = 0; i < 12; i++) don(kiosk, 'wacht', 100); ok('mehr als dreimal möglich', s.donations.wacht === 1800 && s.donated >= 14, [s.donations, s.donated]);
  s.trust = 95; don(kiosk, 'wacht', 2000); ok('Vertrauen bleibt höchstens 100', s.trust === 100, s.trust);
  r = don(eis, 'tierheim', 500); ok('Tierheim: kein Vertrauen, eigene Summe', r.ok && s.donations.tierheim === 500 && s.trust === 100, [r, s.donations]);
  r = don(eis, 'tierheim', 2000); ok('Tierheim-Ziel erreicht: Meldung', /Anbau/.test(r.text) && s.donations.tierheim === 2500, r.text);
  const total = s.donatedTotal;
  ok('Gesamtsumme = Summe der Ziele', total === Object.values(s.donations).reduce((a, b) => a + b, 0), [total, s.donations]);
  ok('Titel „Wohltäter“ ab 4.000 mit Erinnerungsstück', rankOf(total).title === 'Wohltäter' || rankOf(total).at >= 4000, rankOf(total));
  ok('Erinnerungsstück „Wohltäter-Medaille“ erhalten', s.keepsakes.includes('Wohltäter-Medaille'), s.keepsakes);
  s.money = 50; const t0 = s.donatedTotal; r = don(kiosk, 'wacht', 100); ok('zu wenig Geld: nichts passiert', !r.ok && s.donatedTotal === t0 && s.money === 50, r);
  ok('Brunnen nur in Sol Seco, Kinderküche nur in Kronhafen', SHOPS.filter((x) => x.items.some((i) => i.to === 'brunnen')).every((x) => x.city === 'solseco') && SHOPS.filter((x) => x.items.some((i) => i.to === 'kueche')).every((x) => x.city === 'kronhafen') && SHOPS.some((x) => x.items.some((i) => i.to === 'brunnen')) && SHOPS.some((x) => x.items.some((i) => i.to === 'kueche')));
  ok('jedes Spendenziel hat Name, Beschreibung, drei Dankestexte', TARGET_IDS.every((t) => TARGETS[t].name && TARGETS[t].desc && TARGETS[t].thanks.length === 3));
  ok('Stufen sind aufsteigend', RANKS.every((k, i) => !i || k.at > RANKS[i - 1].at));
  const back = restore(world, JSON.parse(JSON.stringify(serialize(st))));
  ok('Spenden überleben Speichern und Laden', back && back.story.donatedTotal === total && back.story.donations.tierheim === 2500 && back.story.keepsakes.includes('Wohltäter-Medaille'), back && back.story.donations);
}
{
  const st = fresh(), s = st.story, w = createWorld(CITIES.solseco), sst = createState(w); sst.story = s; s.money = 5000;
  const m = shopsFor(w).find((x) => x.id === 'so-mercado'); sst.player.x = m.x; sst.player.z = m.z; sst.mode = 'foot';
  const i = m.items.findIndex((x) => x.to === 'brunnen');
  let r = buy(w, sst, 'so-mercado', i, 2000); r = buy(w, sst, 'so-mercado', i, 100);
  ok('Brunnen in Sol Seco: Ziel erreicht', s.donations.brunnen === 2100 && s.donatedTotal === 2100, s.donations);
}

console.log('\nSpeicher und alte Stände');
{
  const f = freshStory();
  ok('neuer Stand hat die neuen Felder', Array.isArray(f.outfits) && f.outfit === 'standard' && f.donatedTotal === 0 && typeof f.donations === 'object');
  const old = sanitizeStory({ done: { m11: true }, money: 80, donated: 2, cards: ['nb-1'] });
  ok('alter Stand mit donated:2 lädt, Summe 200 an die Wacht, Standardkleidung', old.donated === 2 && old.donatedTotal === 200 && old.donations.wacht === 200 && old.outfit === 'standard' && old.outfits.length === 0, old);
  const none = sanitizeStory({ done: { m11: true } }); ok('uralter Stand ohne alles lädt', none.donatedTotal === 0 && none.outfit === 'standard' && Object.keys(none.donations).length === 0);
  const dirty = sanitizeStory({ outfits: ['neon', 'neon', 'evil', 5, 'standard'], outfit: 'gala', donations: { wacht: 300, evil: 5, tierheim: -9, brunnen: 'x' }, donatedTotal: 99999 });
  ok('Müll: nur bekannte, besessene Outfits; getragenes muss besessen sein', dirty.outfits.join() === 'neon' && dirty.outfit === 'standard', dirty.outfits);
  ok('Müll: nur bekannte Spendenziele, Summe wird neu berechnet', dirty.donations.wacht === 300 && dirty.donations.tierheim === 0 && !('evil' in dirty.donations) && !('brunnen' in dirty.donations) && dirty.donatedTotal === 300, dirty.donations);
  const worn = sanitizeStory({ outfits: ['street', 'neon'], outfit: 'street' }); ok('getragenes besessenes Outfit bleibt', worn.outfit === 'street');
  const crazy = sanitizeStory({ donations: { wacht: 1e12 } }); ok('absurde Summe wird begrenzt', crazy.donations.wacht <= 10000000, crazy.donations);
}
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
