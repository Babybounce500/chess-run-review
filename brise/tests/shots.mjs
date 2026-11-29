// Schnelle Bildschirmfotos zum Ansehen: node tests/shots.mjs [1280x720 390x844 ...]
import { harness, sleep } from './harness.mjs';
const T = await harness();
try {
  for (const arg of (process.argv.slice(2).length ? process.argv.slice(2) : ['1280x720'])) {
    const [width, height] = arg.split('x').map(Number), touch = width < 900;
    const p = await T.open({ width, height, hasTouch: touch, isMobile: touch });
    await sleep(500); await T.shot(p, arg + '-titel');
    await p.click('[data-new="1"]');
    await T.until(() => p.evaluate(() => window.__game.idle()), 30000, 'Vorspann'); await sleep(1200);
    await T.shot(p, arg + '-hafen');
    await p.click('#bMarks'); await sleep(200); await T.shot(p, arg + '-hafen-orte'); await p.click('#bMarks');
    console.log(arg, await p.evaluate(() => ({ stats: window.__game.renderStats(), objekte: window.__game.objects().map((o) => [o, !!window.__game.pointFor(o)]) })));
    await p.evaluate(() => { const s = window.__game.state(); s.scene = 'taverne'; s.spawn = 'tuer'; localStorage.setItem('tortuga_slot_2', JSON.stringify({ game: 'brise', state: s })); });
    await p.reload(); await p.waitForFunction(() => window.__game); await p.click('[data-load="2"]'); await sleep(1500);
    await T.shot(p, arg + '-taverne');
    await p.click('#bMarks'); await sleep(200); await T.shot(p, arg + '-taverne-orte'); await p.click('#bMarks');
    console.log(arg, await p.evaluate(() => ({ stats: window.__game.renderStats(), objekte: window.__game.objects().map((o) => [o, !!window.__game.pointFor(o)]) })));
    console.log('Fehler:', p.errors, p.bad, p.external);
    await p.close();
  }
} catch (e) { T.abort(e); }
await T.done();
