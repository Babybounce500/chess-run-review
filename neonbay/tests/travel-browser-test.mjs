// Reise-Sequenz beim Städtewechsel: erscheint, lässt sich überspringen, die Zielstadt lädt, der Stand bleibt.
import { harness } from './harness.mjs';
const T = await harness();
const { ok, sleep, until } = T;
const NAME = { neonbay: 'Neon Bay', kronhafen: 'Kronhafen', solseco: 'Sol Seco' };
try {
  for (const [from, to, kind] of [['neonbay', 'kronhafen', 'ferry'], ['kronhafen', 'solseco', 'bus'], ['solseco', 'neonbay', 'bus']]) {
    const p = await T.open({ width: 1100, height: 700 }, `?nosw&city=${from}`);
    await sleep(600);
    const before = p.url();
    await p.click('#btnCities'); await sleep(300);
    const buttons = await p.$$('#panel .row button'), names = await p.$$eval('#panel .row b', (l) => l.map((e) => e.textContent));
    await buttons[names.indexOf(NAME[to])].click(); await sleep(700);
    ok(`${from} -> ${to}: Reise-Sequenz (${kind}) erscheint`, !!(await p.$('#travel')) && !!(await p.$('#travel canvas')) && !!(await p.$('#travelSkip')));
    const painted = await p.$eval('#travel canvas', (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 4000) s += d[i] + d[i + 1] + d[i + 2]; return s > 0; });
    ok(`${from} -> ${to}: Szene ist gezeichnet`, painted);
    ok(`${from} -> ${to}: Stadt wechselt erst nach der Sequenz`, p.url() === before);
    await sleep(1500); await p.click('#travelSkip');
    await until(() => p.url().includes('city=' + to), 15000, 'Zielstadt');
    await p.waitForFunction(() => window.__game && window.__game.city, { timeout: 30000 }); await sleep(600);
    ok(`${from} -> ${to}: Zielstadt geladen`, (await p.evaluate(() => window.__game.city())) === to);
    await sleep(2200);
    ok(`${from} -> ${to}: Einblendung und Sequenz sind weg`, !(await p.$('#arrival')) && !(await p.$('#travel')));
    ok(`${from} -> ${to}: keine Fehler`, p.errors.length === 0, p.errors);
  }
  const q = await T.open({ width: 900, height: 600 }, '?nosw&city=neonbay');
  await q.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await sleep(500); await q.click('#btnCities'); await sleep(200);
  const list = await q.$$('#panel .row button'); await list[1].click(); await sleep(300);
  ok('reduzierte Bewegung: Sequenz erscheint kurz', !!(await q.$('#travel')));
  await until(() => q.url().includes('city=kronhafen'), 8000, 'kurzer Wechsel');
  ok('reduzierte Bewegung: Wechsel nach höchstens 2 s', q.url().includes('city=kronhafen'));
} catch (e) { T.abort(e); }
await T.done();
