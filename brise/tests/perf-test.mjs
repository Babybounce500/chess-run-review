// Leistung bei 1280x720: Bilder je Sekunde, Zeichenaufrufe, Dreiecke. Aufruf: node tests/perf-test.mjs
import { harness, sleep } from './harness.mjs';
import { teil2Stand, vorGefecht } from './altstand.mjs';
const T = await harness(), { ok, until } = T;
try {
  const p = await T.open({ width: 1280, height: 720 }, '?nosw&speed=12');
  const gpu = await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unbekannt'; });
  console.log('    Grafik: ' + gpu);
  const measure = async (name) => {
    await sleep(2000);
    const r = await p.evaluate(() => new Promise((done) => { const times = []; let last = performance.now(); const t0 = last; const f = (now) => { times.push(now - last); last = now; if (now - t0 < 5000) requestAnimationFrame(f); else { times.sort((a, b) => a - b); done({ fps: times.length / (now - t0) * 1000, p95: times[Math.floor(times.length * 0.95)], ...window.__game.renderStats() }); } }; requestAnimationFrame(f); }));
    ok(`${name}: ${r.fps.toFixed(1)} Bilder/s, 95 % der Bilder unter ${r.p95.toFixed(1)} ms, ${r.calls} Zeichenaufrufe, ${r.triangles} Dreiecke`, r.fps >= 45, r);
  };
  await p.click('[data-new="1"]'); await until(() => p.evaluate(() => window.__game.idle()), 30000);
  await measure('Hafenplatz');
  await p.click('#bMarks'); await measure('Hafenplatz mit Orte-Anzeige'); await p.click('#bMarks');
  const pt = await p.evaluate(() => window.__game.pointFor('taverne')); await p.mouse.click(pt.x, pt.y);
  await until(() => p.evaluate(() => window.__game.info().scene === 'taverne' && window.__game.idle()), 20000);
  await measure('Taverne');
  const load = async (save) => { await p.evaluate((t) => localStorage.setItem('tortuga_slot_2', t), save); await p.reload(); await p.waitForFunction(() => window.__game); await p.click('[data-load="2"]'); await until(() => p.evaluate(() => window.__game.idle()), 30000); };
  await load(teil2Stand('hafen')); await measure('Hafenplatz Teil 2');
  await load(teil2Stand('schmiede', ['kohle_drin', 'esse_brennt'])); await measure('Pfannenschmiede mit Feuer');
  await load(teil2Stand('kartenstube', ['siegel_frei'])); await measure('Kartenstube');
  await load(vorGefecht()); const g = await until(() => p.evaluate(() => window.__game.pointFor('graete')), 8000);
  await p.mouse.click(g.x, g.y); await p.waitForSelector('#wheel button', { visible: true }); await p.click('#wheel [data-verb="talk"]'); await p.waitForSelector('#choices [data-choice="fordern"]', { visible: true }); await p.click('#choices [data-choice="fordern"]');
  await p.waitForSelector('#choices.duel button', { visible: true, timeout: 30000 }); await measure('Wortgefecht am Hafen');
  const heap = await p.evaluate(() => (performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 0));
  console.log('    Speicher (JS): ' + heap.toFixed(0) + ' MB');
} catch (e) { T.abort(e); }
await T.done();
