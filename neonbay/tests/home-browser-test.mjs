// Wohnung im echten Browser: Tür, Schlüssel kaufen, Innenszene, Möbel kaufen, Laufen, Verlassen. node tests/home-browser-test.mjs
// Bildschirmfotos: SHOT_DIR=<ordner>
import { harness } from './harness.mjs';
const T = await harness();
const { ok, sleep, until, shot } = T;
const test = (p, fn, arg) => p.evaluate(fn, arg);
const panelText = (p) => p.evaluate(() => { const e = document.querySelector('#panel'); return e && getComputedStyle(e).display !== 'none' ? document.querySelector('#panelBody').textContent : ''; });
const clickBtn = (p, re) => p.evaluate((src) => { const b = [...document.querySelectorAll('#panelBody button')].find((x) => new RegExp(src).test(x.textContent) && !x.disabled); if (b) b.click(); return !!b; }, re);
try {
  for (const [viewport, tag] of [[{ width: 1280, height: 720 }, 'wide'], [{ width: 390, height: 780, isMobile: true, hasTouch: true }, 'phone']]) {
    console.log('\nWohnung (' + tag + ')');
    const p = await T.open(viewport, '?test&nosw');
    await p.click('#btnPlay');
    await until(async () => p.evaluate(() => window.__game.sim().tick > 5), 15000, 'Spiel startet');
    await p.evaluate(() => { window.__test.state().quest = null; window.__test.story({ money: 100 }); });
    const door = await p.evaluate(() => window.__test.homeDoor());
    ok('Wohnungstür vorhanden', !!door && Number.isFinite(door.x), door);
    await p.evaluate((d) => window.__test.set({ mode: 'foot', player: { x: d.x, z: d.z, vx: 0, vz: 0 } }), door);
    await sleep(500);
    const label = await p.evaluate(() => document.querySelector('#prompt').textContent);
    if (tag === 'wide') ok('Tür zeigt „Wohnung“ und den Preis', /Wohnung/.test(label) && /500/.test(label), label);
    await p.keyboard.press('KeyE');
    await until(async () => (await panelText(p)).includes('Schlüssel'), 5000, 'Schlüssel-Tafel');
    ok('Schlüssel-Tafel öffnet', (await panelText(p)).includes('Schlüssel'));
    await shot(p, 'home-' + tag + '-0-schluessel');
    const disabled = await p.evaluate(() => { const b = [...document.querySelectorAll('#panelBody button')].find((x) => /Schlüssel kaufen/.test(x.textContent)); return b && b.disabled; });
    ok('mit 100 Geld ist der Kauf gesperrt', disabled === true);
    await p.evaluate(() => window.__test.story({ money: 1000 })); await p.evaluate(() => document.querySelector('#panelBody').dispatchEvent(new Event('x')));
    await clickBtn(p, 'Später'); await sleep(300);
    ok('„Später“ schließt, nichts bezahlt', (await p.evaluate(() => window.__test.state().story.money)) === 1000 && !(await test(p, () => window.__test.home())));
    await p.keyboard.press('KeyE');
    await until(async () => (await panelText(p)).includes('Schlüssel'), 5000, 'Schlüssel-Tafel 2');
    await p.evaluate(() => window.__test.story({ money: 1000 }));
    await p.evaluate(() => { const b = [...document.querySelectorAll('#panelBody button')].find((x) => /Später/.test(x.textContent)); b && b.click(); });
    await sleep(200); await p.keyboard.press('KeyE');
    await until(async () => (await panelText(p)).includes('Schlüssel'), 5000, 'Schlüssel-Tafel 3');
    // Geld ist gesetzt, die Tafel muss neu gezeichnet werden: schließen und neu öffnen genügt
    await p.evaluate(() => { const b = [...document.querySelectorAll('#panelBody button')].find((x) => /Später/.test(x.textContent)); b && b.click(); }); await sleep(200); await p.keyboard.press('KeyE');
    await until(async () => (await panelText(p)).includes('Schlüssel kaufen'), 5000, 'Tafel');
    ok('Schlüssel kaufen klappt mit genug Geld', await clickBtn(p, 'Schlüssel kaufen'));
    const inside = await until(async () => p.evaluate(() => window.__test.home()), 8000, 'Wohnung lädt');
    ok('Innenszene geladen', !!inside, inside);
    ok('500 Geld bezahlt, Schlüssel gespeichert', await p.evaluate(() => { const s = window.__test.state().story; return s.money === 500 && s.home.has && s.home.level === 1 && s.home.keys.includes('neonbay'); }));
    await sleep(900);
    await shot(p, 'home-' + tag + '-1-leer');
    ok('keine Konsolenfehler beim Betreten', p.errors.length === 0, p.errors.slice(0, 3));
    ok('Stadt steht still (Takt eingefroren)', await (async () => { const a = await p.evaluate(() => window.__game.sim().tick); await sleep(500); const b = await p.evaluate(() => window.__game.sim().tick); return a === b; })());

    // Laufen (nur am großen Bildschirm per Tastatur)
    if (tag === 'wide') {
      const a = await p.evaluate(() => window.__test.home());
      await p.keyboard.down('KeyD'); await sleep(600); await p.keyboard.up('KeyD');
      const b = await p.evaluate(() => window.__test.home());
      ok('D läuft nach rechts', b.x - a.x > 0.5, [a.x, b.x]);
      await p.keyboard.down('KeyS'); await sleep(2500); await p.keyboard.up('KeyS');
      const c = await p.evaluate(() => ({ d: window.__test.home(), L: window.__test.homeScene().layout() }));
      ok('vorn bleibt Juno im Raum (Wand hält)', c.d.z <= c.L.zf - 0.27 + 1e-3, [c.d.z, c.L.zf]);
    }
    // Bett kaufen über den Platz
    const lay = await p.evaluate(() => window.__test.homeScene().layout());
    await p.evaluate((l) => window.__test.homeScene().teleport(l.slots.bed.x - 1.2, l.slots.bed.z), lay);
    await sleep(500);
    const prompt1 = await p.evaluate(() => document.querySelector('#prompt').textContent);
    if (tag === 'wide') ok('am freien Platz steht „Bett aufstellen“', /Bett aufstellen/.test(prompt1), prompt1);
    await p.evaluate(() => window.__test.homeScene().update({ x: 0, y: 0, use: true }, 0.016));
    await until(async () => (await panelText(p)).includes('Feldbett'), 5000, 'Möbel-Tafel');
    ok('Möbel-Tafel zeigt Stufen', (await panelText(p)).includes('Komfortbett'), (await panelText(p)).slice(0, 120));
    await shot(p, 'home-' + tag + '-2-tafel');
    ok('Feldbett kaufen', await clickBtn(p, '40 Geld'));
    await sleep(300);
    const afterBed = await p.evaluate(() => ({ s: window.__test.state().story, h: window.__test.home() }));
    ok('Geld sinkt auf 460, Bett steht (Stufe 1)', afterBed.s.money === 460 && afterBed.s.home.items.bed.tier === 1 && afterBed.h.placed.some((x) => x.slot === 'bed' && !x.empty && x.tier === 1), [afterBed.s.money, afterBed.s.home.items]);
    await clickBtn(p, 'Zur Mappe'); await sleep(200);
    ok('Wohnungsmappe zeigt Ausbau', (await panelText(p)).includes('Ausbau'), (await panelText(p)).slice(0, 100));
    await clickBtn(p, 'Zurück in die Wohnung'); await sleep(300);

    // Voll eingerichtet in drei Stufen fotografieren
    for (const [lv, tier] of [[1, 1], [2, 2], [3, 3]]) {
      await p.evaluate(({ lv, tier }) => {
        const s = window.__test.state().story; s.money = 99999; s.home.level = lv;
        const slots = { bed: 1, sofa: 1, tv: 1, kitchen: 1, rug: 1, lamp1: 1, plant1: 1, desk: 2, shelf: 2, wardrobe: 2, board: 2, plant2: 2, trophy: 3, garage: 3, lamp2: 3, plant3: 3 };
        const item = { lamp1: 'lamp', lamp2: 'lamp', plant1: 'plant', plant2: 'plant', plant3: 'plant' };
        s.home.items = {}; for (const [k, min] of Object.entries(slots)) if (min <= lv) s.home.items[k] = { id: item[k] || k, tier };
        s.cards = ['nb-1', 'nb-2', 'nb-3', 'kh-1', 'kh-2', 'so-1', 'so-2']; s.best = { r1: { time: 50, place: 1, medal: 1 } }; s.keepsakes = ['Fietes Boje', 'Sandglas'];
        window.__test.homeScene().refresh();
      }, { lv, tier });
      await sleep(900);
      await shot(p, 'home-' + tag + '-3-stufe' + lv);
    }
    const full = await p.evaluate(() => window.__test.home());
    ok('Dachloft: alle 16 Plätze belegt', full.placed.length === 16 && full.placed.every((x) => !x.empty && x.tier === 3), full.placed.map((x) => x.slot + x.tier).join());
    // Nutzen: Schlafen (Spielstand sichern, Wagen heilen) und Computer (Aufgabenliste)
    await p.evaluate(() => { window.__test.state().car.damage = 60; const L = window.__test.homeScene().layout(); window.__test.homeScene().teleport(L.slots.bed.x - 1.7, L.slots.bed.z); });
    await sleep(300);
    const bedPrompt = await p.evaluate(() => document.querySelector('#prompt').textContent);
    if (tag === 'wide') ok('am Bett steht „Schlafen“', /Schlafen/.test(bedPrompt), bedPrompt);
    await p.evaluate(() => window.__test.homeScene().update({ x: 0, y: 0, use: true }, 0.016));
    await sleep(300); await shot(p, 'home-' + tag + '-4-schlafen');
    const slept = await until(async () => p.evaluate(() => window.__test.state().car.damage <= 10), 6000, 'Schlaf heilt');
    ok('Schlafen heilt den Wagen um 50 und sichert', !!slept && (await p.evaluate(() => window.__test.state().car.damage)) === 10, await p.evaluate(() => window.__test.state().car.damage));
    ok('nach dem Schlafen kann man wieder laufen', await until(async () => !(await p.evaluate(() => window.__test.home().busy)), 4000, 'wach'));
    await p.evaluate(() => { const L = window.__test.homeScene().layout(); window.__test.homeScene().teleport(L.slots.desk.x, L.slots.desk.z + 0.95); });
    await sleep(300);
    await p.evaluate(() => window.__test.homeScene().update({ x: 0, y: 0, use: true }, 0.016));
    ok('Computer öffnet die Aufgabenliste', !!(await until(async () => p.evaluate(() => { const e = document.querySelector('#panel'); return e && getComputedStyle(e).display !== 'none' && /Aufgaben/.test(document.querySelector('#panelTitle').textContent); }), 4000, 'Computer')));
    await p.evaluate(() => document.querySelector('#panelClose').click()); await sleep(300);
    ok('Tafel zu, weiter in der Wohnung', !!(await p.evaluate(() => window.__test.home())));
    // Verlassen
    await p.evaluate(() => { const L = window.__test.homeScene().layout(); window.__test.homeScene().teleport(L.door.x, L.z0 + 0.5); });
    await sleep(400);
    const bye = await p.evaluate(() => document.querySelector('#prompt').textContent);
    if (tag === 'wide') ok('an der Tür steht „verlassen“', /verlassen/.test(bye), bye);
    await p.evaluate(() => window.__test.homeScene().update({ x: 0, y: 0, use: true }, 0.016));
    await until(async () => !(await test(p, () => window.__test.home())), 5000, 'Wohnung schließt');
    ok('Verlassen: Innenszene weg, Spiel läuft weiter', !(await test(p, () => window.__test.home())) && (await until(async () => p.evaluate(() => window.__game.sim().tick), 3000)) && !(await test(p, () => document.getElementById('homeLayer'))));
    const t0 = await p.evaluate(() => window.__game.sim().tick); await sleep(600); const t1 = await p.evaluate(() => window.__game.sim().tick);
    ok('Takt läuft wieder', t1 > t0, [t0, t1]);
    const pos = await p.evaluate((d) => { const q = window.__game.sim().player; return Math.hypot(q.x - d.x, q.z - d.z); }, door);
    ok('Juno steht wieder an der Tür', pos < 0.5, pos);
    await p.evaluate(() => window.__test.state().story.home.level = 3);
    ok('Zweiter Besuch ohne Gebühr', await (async () => { await p.keyboard.press('KeyE'); return !!(await until(async () => p.evaluate(() => window.__test.home()), 5000, 'zweiter Besuch')); })());
    ok('Geld unverändert beim zweiten Besuch', (await p.evaluate(() => window.__test.state().story.money)) === 99999);
    ok(tag + ': keine Konsolenfehler', p.errors.length === 0, p.errors.slice(0, 4));
    await p.close();
  }
  // Zweitwohnung in den anderen Städten: 300 Geld, Hausrat reist mit
  for (const city of ['kronhafen', 'solseco']) {
    console.log('\nZweitwohnung (' + city + ')');
    const p = await T.open({ width: 1280, height: 720 }, `?test&nosw&city=${city}`);
    await p.click('#btnPlay');
    await until(async () => p.evaluate(() => window.__game.sim().tick > 5), 15000, city + ' startet');
    await p.evaluate(() => { const s = window.__test.state().story; window.__test.state().quest = null; s.money = 1000; s.home = { has: true, level: 2, keys: ['neonbay'], items: { bed: { id: 'bed', tier: 2 }, sofa: { id: 'sofa', tier: 2 }, tv: { id: 'tv', tier: 2 }, kitchen: { id: 'kitchen', tier: 2 }, desk: { id: 'desk', tier: 1 } } }; });
    const door = await p.evaluate(() => window.__test.homeDoor());
    ok(city + ': Tür vorhanden', !!door && door.city === city, door);
    await p.evaluate((d) => window.__test.set({ mode: 'foot', player: { x: d.x, z: d.z, vx: 0, vz: 0 } }), door);
    await sleep(500);
    const label = await p.evaluate(() => document.querySelector('#prompt').textContent);
    ok(city + ': Zweitwohnung kostet 300', /300/.test(label), label);
    await p.keyboard.press('KeyE');
    await until(async () => (await panelText(p)).includes('Zweitwohnung'), 5000, 'Tafel');
    ok(city + ': Tafel nennt Zweitwohnung', (await panelText(p)).includes('Fähre'), (await panelText(p)).slice(0, 100));
    ok(city + ': kaufen', await clickBtn(p, 'Schlüssel kaufen · 300'));
    ok(city + ': Wohnung lädt mit dem Hausrat', !!(await until(async () => p.evaluate(() => { const h = window.__test.home(); return h && h.level === 2 && h.placed.some((x) => x.slot === 'bed' && x.tier === 2); }), 8000, 'Wohnung')));
    ok(city + ': 300 Geld bezahlt, beide Schlüssel', await p.evaluate(() => { const s = window.__test.state().story; return s.money === 700 && s.home.keys.length === 2; }));
    await sleep(800); await shot(p, 'home-' + city);
    ok(city + ': keine Konsolenfehler', p.errors.length === 0, p.errors.slice(0, 3));
    await p.close();
  }
} catch (e) { T.abort(e); } finally { await T.done(); }
