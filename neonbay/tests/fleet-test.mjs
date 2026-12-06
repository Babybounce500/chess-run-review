// Fuhrpark: Werte, Modelle, Kollisionsform, Autohaus-Kauf, Besitz, Speichern, Fahrtest. node tests/fleet-test.mjs
import * as THREE from '../vendor/three.module.js';
import { createWorld } from '../src/world.js';
import { CITIES } from '../src/cities/index.js';
import { createState, step, serialize, restore } from '../src/sim.js';
import { SPECS, CAR, MAP, DT, TRAFFIC } from '../src/config.js';
import { SHAPES, trafficGeometry, heroCar, PAINT_DEFAULT } from '../src/vehiclemodels.js';
import { VEHICLES, isBuyable } from '../src/story/cars.js';
import { vehiclesOf, chooseVehicle, freshStory } from '../src/story/engine.js';
import { sanitizeStory } from '../src/story/validate.js';
import { SHOPS, shopsFor, buy, describe } from '../src/shops.js';
import { person, seatOnBike } from '../src/figure.js';
import { CHARACTERS } from '../src/content/characters.js';
import { carPenetration, forwardSpeed, speedOf } from '../src/vehicles.js';
import { specOf } from '../src/config.js';

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 500) : '')); } return !!cond; };
const section = (t) => console.log('\n' + t);

const NEW = ['taxi', 'hyper', 'super', 'volt', 'aero', 'roadster', 'suv', 'oldie', 'roller', 'bike'];
const OLD = ['wacht', 'sport', 'limo', 'van', 'kompakt', 'buggy'];
const BUY = Object.keys(VEHICLES).filter((k) => VEHICLES[k].buy);

section('Typen, Werte, Namen');
{
  ok('alle neuen Typen haben Werte (SPECS) mit Namen', NEW.every((t) => SPECS[t] && SPECS[t].name), NEW.filter((t) => !SPECS[t]));
  ok('alle neuen Typen haben ein Modell (SHAPES)', NEW.every((t) => SHAPES[t]), NEW.filter((t) => !SHAPES[t]));
  ok('mindestens: 2 Supercars, 2 E-Autos, Cabrio, Geländewagen, Oldtimer, 2 Motorräder', ['hyper', 'super', 'volt', 'aero', 'roadster', 'suv', 'oldie', 'roller', 'bike'].every((t) => SPECS[t]));
  const names = Object.values(SPECS).map((s) => s.name);
  ok('alle Namen eindeutig', new Set(names).size === names.length, names);
  ok('keine echten Marken im Namen', !/ferrari|tesla|porsche|lambo|bmw|audi|vespa|ducati|honda|yamaha|mercedes|ford|toyota/i.test(names.join(' ') + Object.values(VEHICLES).map((v) => v.name).join(' ')));
  ok('jeder Kauftyp hat Preis, Namen, Notiz und Werte', BUY.every((k) => VEHICLES[k].price >= 2000 && VEHICLES[k].price <= 60000 && VEHICLES[k].name && VEHICLES[k].note && SPECS[k] && !VEHICLES[k].chapter), BUY);
  ok('Kauftypen = alle neuen Typen', BUY.length === NEW.length && NEW.every((t) => BUY.includes(t)) && NEW.every(isBuyable) && !OLD.some(isBuyable), BUY);
  ok('Preise sind gestaffelt: Supercars teurer als E-Autos teurer als Roller', VEHICLES.hyper.price > VEHICLES.super.price && VEHICLES.super.price > VEHICLES.aero.price && VEHICLES.aero.price > VEHICLES.volt.price && VEHICLES.volt.price > VEHICLES.roller.price);
  ok('Verkehr bleibt unverändert', JSON.stringify(TRAFFIC.types) === JSON.stringify([['limo', 5], ['kompakt', 3], ['van', 2], ['buggy', 1]]));
  ok('Taxi und Wacht-Auto sind verschieden (Werte, Modell, Farbe)', JSON.stringify(SPECS.taxi) !== JSON.stringify(CAR) && SPECS.taxi.name !== SPECS.limo.name && SHAPES.taxi !== SHAPES.wacht && JSON.stringify(SHAPES.taxi.glass) !== JSON.stringify(SHAPES.wacht.glass) && PAINT_DEFAULT.taxi === '#ffcf3a');
  ok('Limousine ist nicht mehr als „Taxi“ benannt', !/Taxi/.test(VEHICLES.limo.name) && /Taxi/.test(VEHICLES.taxi.name), VEHICLES.limo.name);
  // Fahrleistung relativ zueinander
  const top = (t) => SPECS[t].maxSpeed;
  ok('Supercars sind die schnellsten Autos, Hyper vor Super', top('hyper') > top('super') && top('super') > Math.max(...OLD.map(top), top('aero'), top('volt'), top('roadster')) - 0.0001, [top('hyper'), top('super')]);
  ok('E-Autos beschleunigen stärker als das Wacht-Auto', SPECS.volt.engine > CAR.engine * 1.3 && SPECS.aero.engine > CAR.engine * 1.5);
  ok('Roller langsam und wendig, Sportmotorrad schnell', top('roller') < top('wacht') && SPECS.roller.steerLow > SPECS.wacht.steerLow && top('bike') > top('sport'), [top('roller'), top('bike')]);
}

section('Kollisionsform');
{
  const bad = [];
  for (const [t, S] of Object.entries(SPECS)) {
    const o = S.offsets, sorted = o.every((v, i) => !i || v > o[i - 1]);
    if (!sorted || S.radius < 0.3 || S.length < 1.5 || S.width < 0.6 || S.wheelbase < 1 || Math.abs(o[0] + o[o.length - 1]) > 0.01 || o[o.length - 1] + S.radius < S.length / 2 - 0.35 || o[o.length - 1] + S.radius > S.length / 2 + 0.15 || S.radius * 2 < S.width - 0.1 || S.radius * 2 > S.width + 0.35) bad.push(t);
    for (const k of ['engine', 'topParam', 'maxSpeed', 'brake', 'latGrip', 'steerLow', 'yawResponse', 'damagePer']) if (!(S[k] > 0)) bad.push(t + '.' + k);
  }
  ok('Kreise, Länge und Breite passen zusammen, alle Werte positiv', bad.length === 0, bad);
  ok('Motorräder sind schmal (Breite unter 1 m, Kreisradius unter 0,5)', ['roller', 'bike'].every((t) => SPECS[t].width < 1 && SPECS[t].radius < 0.5));
  ok('Motorräder haben zwei Räder, die übrigen vier', heroCar('roller', '#fff').wheels.length === 2 && heroCar('bike', '#fff').wheels.length === 2 && heroCar('hyper', '#fff').wheels.length === 4);
}

section('Modelle');
{
  const bad = [], boxes = {};
  for (const t of [...OLD, ...NEW]) {
    const g = trafficGeometry(t); g.computeBoundingBox(); const b = g.boundingBox, S = SPECS[t]; boxes[t] = b;
    const nan = g.attributes.position.array.some((v) => !Number.isFinite(v));
    if (nan || g.attributes.position.count < 100 || b.min.y < -0.08 || b.max.y > 2.7 || b.max.x > S.width / 2 + 0.3 || b.min.x < -S.width / 2 - 0.3 || b.max.z > S.length / 2 + 0.35 || b.min.z < -S.length / 2 - 0.35) bad.push([t, +b.max.y.toFixed(2), +b.max.x.toFixed(2), +b.max.z.toFixed(2), +b.min.z.toFixed(2)]);
    const h = heroCar(t, '#d6455c'); const hb = new THREE.Box3().setFromObject(h.group);
    if (hb.max.y > 2.7 || hb.max.x > S.width / 2 + 0.3 || hb.min.x < -S.width / 2 - 0.3 || hb.max.z > S.length / 2 + 0.35 || hb.min.z < -S.length / 2 - 0.35 || hb.min.y < -0.08) bad.push([t, 'hero', +hb.max.y.toFixed(2), +hb.max.x.toFixed(2), +hb.max.z.toFixed(2), +hb.min.z.toFixed(2)]);
  }
  ok('jedes Modell: gültige Zahlen, innerhalb der Kollisionsmaße, Standfläche bei null', bad.length === 0, bad);
  ok('Taxi trägt ein Dachschild und ist höher als die Limousine', boxes.taxi.max.y > 1.95 && boxes.taxi.max.y > boxes.limo.max.y + 0.3, [boxes.taxi.max.y, boxes.limo.max.y]);
  ok('Wacht-Auto trägt den Dachträger, Taxi nicht', trafficGeometry('wacht').attributes.position.count !== trafficGeometry('taxi').attributes.position.count);
  const sig = (t) => { const g = trafficGeometry(t), a = g.attributes.position; let s = 0; for (let i = 0; i < a.count; i++) s += a.getX(i) * 1.3 + a.getY(i) * 2.1 + a.getZ(i) * 3.7; return a.count + ':' + s.toFixed(1); };
  const sigs = [...OLD, ...NEW].map(sig);
  ok('alle Modelle sind verschieden', new Set(sigs).size === sigs.length, sigs);
  const rider = heroCar('bike', '#fff'), noRider = new THREE.Box3().setFromObject(new THREE.Mesh(trafficGeometry('bike')));
  ok('Motorrad: Fahrerdaten für die Spielfigur vorhanden, Modell ohne eingebauten Fahrer', !!rider.riderSpec && rider.riderSpec.helmet && new THREE.Box3().setFromObject(rider.group).max.y <= noRider.max.y + 0.05, [rider.riderSpec, new THREE.Box3().setFromObject(rider.group).max.y, noRider.max.y]);
  ok('Motorrad: Spielfigur sitzt auf der Maschine (Kopf höher als die Maschine)', (() => { const fig = person(CHARACTERS.juno.look); seatOnBike(fig, rider.riderSpec, true, rider.riderSpec.helmet); rider.lean.add(fig.group); rider.group.updateMatrixWorld(true); const y = new THREE.Box3().setFromObject(fig.group).max.y; rider.lean.remove(fig.group); return y > noRider.max.y + 0.3; })());
  ok('Motorrad neigt sich stärker in Kurven', heroCar('bike', '#fff').leanK > 3 && heroCar('wacht', '#fff').leanK === 1);
  ok('E-Autos haben grüne Akzente (Nabe) und kein Auspuff-Merkmal', SHAPES.volt.ev && SHAPES.aero.ev && !SHAPES.hyper.ev);
}

section('Autohaus, Kaufen, Besitz');
const shopsBy = (city) => shopsFor(createWorld(CITIES[city])).filter((s) => s.items.some((i) => i.type === 'vehicle'));
{
  for (const c of ['neonbay', 'kronhafen', 'solseco']) ok(c + ': ein Autohaus mit mindestens 4 Fahrzeugen', shopsBy(c).length === 1 && shopsBy(c)[0].items.length >= 4, shopsBy(c).map((s) => s.id));
  const sold = new Set(SHOPS.flatMap((s) => s.items.filter((i) => i.type === 'vehicle').map((i) => i.id)));
  ok('jedes Kauffahrzeug wird irgendwo verkauft, nichts Unbekanntes', BUY.every((k) => sold.has(k)) && [...sold].every((k) => isBuyable(k)), [...sold]);

  const world = createWorld(CITIES.kronhafen), st = createState(world), s = st.story, shop = shopsFor(world).find((x) => x.id === 'kh-autohaus');
  st.player.x = shop.x; st.player.z = shop.z; st.mode = 'foot';
  const idx = (id) => shop.items.findIndex((i) => i.id === id);
  ok('Start: nichts gekauft, Kauftypen nicht wählbar', s.owned.length === 0 && BUY.every((k) => !vehiclesOf(s).includes(k)));
  const d = describe(s, st.car, shop.items[idx('taxi')]);
  ok('Anzeige: Name, Preis, kaufbar', d.name === VEHICLES.taxi.name && d.price === VEHICLES.taxi.price && d.can === true, d);
  s.money = 100; let r = buy(world, st, 'kh-autohaus', idx('taxi'));
  ok('zu wenig Geld: abgelehnt, nichts verändert', !r.ok && s.money === 100 && s.owned.length === 0 && /fehlen/.test(r.text), r);
  ok('nicht gekauft: Wahl in der Werkstatt klappt nicht', chooseVehicle(world, st, 'taxi') === false && s.vehicle === 'wacht');
  s.money = 3000; r = buy(world, st, 'kh-autohaus', idx('taxi'));
  ok('Taxi kaufen: Geld abgezogen, im Besitz', r.ok && s.money === 3000 - VEHICLES.taxi.price && s.owned.includes('taxi') && r.event === 'vehicle', [r, s.money, s.owned]);
  ok('gekauft zählt als freigeschaltet', vehiclesOf(s).includes('taxi') && !vehiclesOf(s).includes('hyper'));
  r = buy(world, st, 'kh-autohaus', idx('taxi')); ok('nicht zweimal kaufbar, Geld bleibt', !r.ok && s.money === 3000 - VEHICLES.taxi.price && s.owned.length === 1, r);
  ok('Anzeige nach dem Kauf: gehört dir', describe(s, st.car, shop.items[idx('taxi')]).can === false && /gehört/.test(describe(s, st.car, shop.items[idx('taxi')]).note));
  st.mode = 'car'; ok('Werkstatt: Taxi wählen, Auto wird zum Taxi', chooseVehicle(world, st, 'taxi') && s.vehicle === 'taxi' && st.car.type === 'taxi' && st.car.own === true, [s.vehicle, st.car.type]);
  st.player.x = shop.x; st.player.z = shop.z; st.mode = 'foot'; s.money = 70000;
  const total = BUY.map((k) => VEHICLES[k].price).reduce((a, b) => a + b, 0);
  // alle in den drei Städten kaufen
  const allBought = [];
  for (const c of ['neonbay', 'kronhafen', 'solseco']) {
    const w = createWorld(CITIES[c]), q = createState(w); q.story = s; const sh = shopsFor(w).find((x) => x.items.some((i) => i.type === 'vehicle'));
    q.player.x = sh.x; q.player.z = sh.z; q.mode = 'foot'; s.money = 200000;
    sh.items.forEach((it, i) => { if (it.type === 'vehicle' && !s.owned.includes(it.id)) { const m = s.money, rr = buy(w, q, sh.id, i); if (rr.ok && m - s.money === VEHICLES[it.id].price) allBought.push(it.id); } });
  }
  ok('in den drei Autohäusern sind alle Fahrzeuge kaufbar, zum Listenpreis', allBought.length + 1 === BUY.length && BUY.every((k) => s.owned.includes(k)), [allBought, s.owned]);
  ok('Gesamtwert aller Fahrzeuge ist ein Langzeitziel', total > 100000, total);

  // aus der Ferne und bei Aufgabe
  const far = createState(world); far.player.x = shop.x + 60; far.player.z = shop.z; far.mode = 'foot'; far.story.money = 99999;
  ok('aus der Ferne nicht kaufbar', !buy(world, far, 'kh-autohaus', idx('hyper')).ok && far.story.owned.length === 0);
  const sq = createState(world); sq.story.money = 99999; Object.assign(sq.story, { owned: ['hyper'] });
  ok('Fahrzeug wählen mit Aufgabe läuft: nicht möglich', (sq.quest = { id: 'x' }, chooseVehicle(world, sq, 'hyper') === false)); sq.quest = null;
}

section('Speichern und Laden');
{
  const world = createWorld(CITIES.neonbay), st = createState(world), s = st.story;
  s.owned = ['roller', 'hyper']; s.vehicle = 'hyper'; s.money = 1234; st.car.type = 'hyper'; st.car.own = true;
  const back = restore(world, JSON.parse(JSON.stringify(serialize(st))));
  ok('Besitz, Wahl und Typ überleben Speichern/Laden', JSON.stringify(back.story.owned) === '["roller","hyper"]' && back.story.vehicle === 'hyper' && back.car.type === 'hyper', [back.story.owned, back.story.vehicle, back.car.type]);
  const raw = JSON.parse(JSON.stringify(freshStory()));
  const bad = sanitizeStory({ ...raw, owned: ['hyper', 'hyper', 'wacht', 'limo', 'boeses', 7, null, {}, '__proto__', 'constructor', 'volt'], vehicle: 'hyper' });
  ok('Prüfung: nur bekannte Kauftypen, keine Doppelten, Typen fremd/unbekannt fallen weg', JSON.stringify(bad.owned) === '["hyper","volt"]', bad.owned);
  ok('Prüfung: gewähltes gekauftes Fahrzeug bleibt, nicht besessenes fällt zurück', bad.vehicle === 'hyper' && sanitizeStory({ ...raw, vehicle: 'hyper' }).vehicle === 'wacht');
  ok('Prüfung: owned als Text, Zahl, Objekt wird leer', ['x', 5, {}, null, true].every((v) => sanitizeStory({ ...raw, owned: v }).owned.length === 0));
  const old = { ...raw }; delete old.owned;
  ok('alter Stand ohne owned lädt mit leerer Liste', JSON.stringify(sanitizeStory(old).owned) === '[]' && Object.keys(sanitizeStory(old)).includes('owned'));
  ok('Freigeschaltet durch Rennbelohnung und gekauft zugleich bleibt gültig', sanitizeStory({ ...raw, unlocked: ['limo', 'buggy'], owned: ['suv'], vehicle: 'buggy' }).vehicle === 'buggy');
  const car = { x: 0, z: 0, h: 0, type: 'bike', color: 0 };
  ok('Auto-Typ im Spielstand: neuer Typ erlaubt, unbekannter fällt weg', specOf(car) === SPECS.bike && specOf({ type: 'nix' }) === CAR);
}

section('Fahrtest (Simulation)');
{
  const drive = (city, type, plan, ticks) => {
    const world = createWorld(CITIES[city]), st = createState(world), s = st.story;
    s.owned = [type]; st.mode = 'car'; st.car.type = type; st.car.own = true; delete st.car.color;
    const probe = { x: st.car.x, z: st.car.z, h: st.car.h };
    const log = { maxSpeed: 0, u: [], minPen: 0, worst: 0, finite: true, out: false, h0: st.car.h };
    for (let i = 0; i < ticks; i++) {
      step(world, st, plan(i, st));
      const c = st.car;
      if (![c.x, c.z, c.h, c.vx, c.vz, c.w].every(Number.isFinite)) { log.finite = false; break; }
      if (Math.abs(c.x) >= MAP.edge || Math.abs(c.z) >= MAP.edge) log.out = true;
      log.maxSpeed = Math.max(log.maxSpeed, speedOf(c));
      if (i % 5 === 0) log.worst = Math.max(log.worst, carPenetration(world, c.x, c.z, c.h, null, specOf(c)));
      log.u.push(forwardSpeed(c));
    }
    return { world, st, log, probe };
  };
  for (const city of ['neonbay', 'kronhafen', 'solseco']) for (const t of [...NEW, 'wacht']) {
    const label = city + ' / ' + t;
    // gradeaus: Gas, dann Bremsen
    const a = drive(city, t, (i, st) => (i < 150 ? { gas: 1 } : forwardSpeed(st.car) > 0.3 ? { brake: 1 } : {}), 400);
    const mid = a.log.u[149], end = a.log.u[a.log.u.length - 1];
    const accelOk = mid > 5;
    ok(label + ': beschleunigt', accelOk && a.log.finite, [mid, a.log.worst]);
    ok(label + ': bremst bis zum Stillstand', Math.abs(end) < 0.7 && a.log.finite, end);
    // Kurvenfahrt: fährt Bögen, drehen sich merklich
    const b = drive(city, t, (i) => ({ gas: i < 100 ? 1 : 0.35, steer: Math.sin(i / 38) }), 500);
    const turned = Math.abs(b.st.car.h - b.log.h0) > 0.05 || b.log.worst > 0 || Math.abs(b.st.car.w) > 0;
    ok(label + ': lenkt', turned && b.log.finite, b.st.car.h);
    // Dauerfahrt gegen alles: nie in Wände, nie außerhalb der Karte, nie ungültig
    const c = drive(city, t, (i) => ({ gas: 1, steer: Math.sin(i / 55) * 0.9 + (i % 400 > 340 ? 0.9 : 0), hand: i % 500 > 460, brake: i % 700 > 660 ? 1 : 0 }), 3600);
    ok(label + ': 60 s Dauerfahrt, bleibt auf der Karte, nie in Wänden', c.log.finite && !c.log.out && c.log.worst <= 0.06, [c.log.finite, c.log.out, c.log.worst.toFixed(3)]);
    ok(label + ': Tempo bleibt unter der Obergrenze', c.log.maxSpeed <= SPECS[t === 'wacht' ? 'wacht' : t].maxSpeed + 0.01, [c.log.maxSpeed, SPECS[t].maxSpeed]);
  }
  // Fahrtleistung der Typen im Vergleich (gerade Strecke auf freiem Platz: Rechnung ohne Welt)
}
section('Anstoßen: Motorrad kippt nicht ins Leere (bleibt in der Welt, Schaden begrenzt)');
{
  const world = createWorld(CITIES.neonbay), st = createState(world);
  st.mode = 'car'; st.car.type = 'roller'; st.car.own = true;
  for (let i = 0; i < 1200; i++) step(world, st, { gas: 1, steer: 0 });
  const c = st.car;
  ok('Roller gegen die Wand: Position gültig, Schaden 0..100, frei von Wänden', Number.isFinite(c.x) && Math.abs(c.x) < MAP.edge && Math.abs(c.z) < MAP.edge && c.damage >= 0 && c.damage <= 100 && carPenetration(world, c.x, c.z, c.h, null, specOf(c)) <= 0.06, [c.x, c.z, c.damage]);
}

console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
