// Bestellen im Menü im echten Browser: Pause, Werkstatt/Garderobe/Album, kaufen, zurück. node tests/online-browser-test.mjs
import { harness } from './harness.mjs';
const T = await harness();
const { ok, sleep, until } = T;
const panelText = (p) => p.evaluate(() => document.querySelector('#panelBody') ? document.querySelector('#panelBody').textContent : '');
try {
  const p = await T.open({ width: 1280, height: 720 }, '?test&nosw&city=neonbay');
  await p.click('#btnPlay');
  await until(async () => p.evaluate(() => window.__game.sim().tick > 5), 15000, 'Spiel startet');
  await p.evaluate(() => { window.__test.state().quest = null; window.__test.story({ money: 100000 }); });
  await p.keyboard.press('Escape'); await sleep(400);
  const cases = [['btnGarage', 'orderVehicle', 'Fahrzeuge', (s) => s.owned.length], ['btnWardrobe', 'orderOutfit', 'Outfits', (s) => s.outfits.length], ['btnAlbum', 'orderCard', 'Postkarten', (s) => s.cards.length]];
  for (const [menuBtn, orderBtn, label, count] of cases) {
    await p.evaluate((id) => document.getElementById(id).click(), menuBtn); await sleep(400);
    const has = await p.evaluate((id) => !!document.getElementById(id), orderBtn);
    ok(label + ': Knopf „bestellen“ im Menü', has);
    const before = await p.evaluate((f) => (new Function('s', 'return (' + f + ')(s)'))(window.__test.state().story), count.toString());
    await p.evaluate((id) => document.getElementById(id).click(), orderBtn); await sleep(400);
    ok(label + ': Bestell-Ansicht', /Bestellen/.test(await panelText(p)), (await panelText(p)).slice(0, 80));
    const idx = await p.evaluate(() => [...document.querySelectorAll('#panelBody button')].findIndex((b) => /Geld/.test(b.textContent) && !b.disabled));
    ok(label + ': kaufbare Ware', idx >= 0, idx);
    const m0 = await p.evaluate(() => window.__test.state().story.money);
    await p.evaluate((i) => [...document.querySelectorAll('#panelBody button')][i].click(), idx); await sleep(400);
    const after = await p.evaluate((f) => ({ n: (new Function('s', 'return (' + f + ')(s)'))(window.__test.state().story), m: window.__test.state().story.money }), count.toString());
    ok(label + ': Kauf zählt und kostet', after.n === before + 1 && after.m < m0, { before, after, m0 });
    await p.evaluate(() => [...document.querySelectorAll('#panelBody button')].find((b) => b.textContent === 'Zurück').click()); await sleep(400);
    ok(label + ': Zurück zum Menü', await p.evaluate((id) => !!document.getElementById(id), orderBtn));
    await p.evaluate(() => { const c = document.getElementById('panelClose'); if (c) c.click(); }); await sleep(300);
  }
  ok('keine Konsolenfehler', p.errors.length === 0, p.errors.slice(0, 3));
} finally { await T.done(); }
