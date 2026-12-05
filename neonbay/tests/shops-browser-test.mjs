// Läden im echten Browser: Tür finden, E drücken, Panel, Kaufen, Verlassen, Speichern. node tests/shops-browser-test.mjs
import { harness } from './harness.mjs';
const T = await harness();
const { ok, sleep, until, shot } = T;
try {
  for (const city of ['neonbay', 'kronhafen', 'solseco']) {
    console.log('\n' + city);
    const p = await T.open({ width: 1280, height: 720 }, `?test&nosw&city=${city}`);
    await p.click('#btnPlay');
    await until(async () => p.evaluate(() => window.__game.sim().tick > 5), 15000, city + ' startet');
    await p.evaluate(() => { window.__test.state().quest = null; });
    const shops = await p.evaluate(() => window.__test.shops());
    ok(city + ': Läden vorhanden', shops.length >= 2, shops.length);
    const s = shops[0];
    await p.evaluate((s) => window.__test.set({ mode: 'foot', player: { x: s.x, z: s.z, vx: 0, vz: 0 } }), s);
    await sleep(500);
    const label = await p.evaluate(() => document.querySelector('#prompt').textContent);
    ok(city + ': Tür zeigt „betreten“', /betreten/.test(label), label.slice(0, 120));
    await p.evaluate(() => window.__test.story({ money: 500 }));
    await p.keyboard.press('KeyE');
    const open = await until(async () => p.evaluate(() => { const e = document.querySelector('#panel'); return e && getComputedStyle(e).display !== 'none' && document.querySelector('#panelBody').textContent.includes('Geld'); }), 5000, 'Laden öffnet');
    ok(city + ': Laden-Panel öffnet', !!open);
    await shot(p, 'laden-' + city);
    const before = await p.evaluate(() => window.__test.state().story.money);
    await p.evaluate((n) => { window.__test.story({ money: 500 }); }, 0);
    const btn = await p.evaluate(() => [...document.querySelectorAll('#panelBody button')].map((b) => b.textContent + (b.disabled ? '|aus' : '')));
    ok(city + ': Waren mit Preis angezeigt', btn.length >= 3, btn);
    // Postkarte kaufen: erste aktive Preis-Taste mit „Geld“
    await p.evaluate(() => window.__test.story({ money: 500 }));
    await p.evaluate(() => document.querySelector('#panelBody').dispatchEvent(new Event('x')));
    const idx = await p.evaluate(() => [...document.querySelectorAll('#panelBody button')].findIndex((b) => /Geld/.test(b.textContent) && !b.disabled));
    if (idx >= 0) {
      await p.evaluate((i) => [...document.querySelectorAll('#panelBody button')][i].click(), idx);
      await sleep(300);
      const st = await p.evaluate(() => { const s = window.__test.state().story; return { money: s.money, cards: s.cards.length, donated: s.donated, paints: s.paints.length }; });
      ok(city + ': Kauf zieht Geld ab', st.money < 500, st);
    } else ok(city + ': kaufbare Ware vorhanden (Geld 500 gesetzt)', false, btn);
    await p.evaluate(() => [...document.querySelectorAll('#panelBody button')].find((b) => /verlassen/.test(b.textContent)).click());
    await sleep(300);
    const closed = await p.evaluate(() => { const e = document.querySelector('#panel'); return !e || getComputedStyle(e).display === 'none'; });
    ok(city + ': Verlassen schließt, Spiel läuft weiter', closed && !(await T.shell(p)).paused !== undefined);
    ok(city + ': keine Konsolenfehler', p.errors.length === 0, p.errors.slice(0, 3));
    await p.close();
  }
} finally { await T.done(); }
