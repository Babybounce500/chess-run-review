// Leistung in headless Chrome mit echter Grafikkarte: bash tests/with-lock.sh node tests/perf-test.mjs
// Ziel: mindestens 45 Bilder/s bei 1280x720 in den Stufen Auto und Hoch.
import { harness } from './harness.mjs';
const T = await harness();
const { ok, open, sleep, shot } = T;

const stats = (f) => { const s = f.slice().sort((a, b) => a - b), sum = f.reduce((a, b) => a + b, 0); return { fps: +(1000 * f.length / sum).toFixed(1), p95: +s[Math.floor(s.length * 0.95)].toFixed(1), p99: +s[Math.floor(s.length * 0.99)].toFixed(1), slow: +(100 * f.filter((x) => x > 22.7).length / f.length).toFixed(1) }; };

try {
  for (const quality of (process.env.QUALITY || 'high,auto').split(',')) {
    const p = await open({ width: 1280, height: 720 });
    await p.evaluate((q) => localStorage.setItem('lightgrid_settings', JSON.stringify({ quality: q })), quality);
    await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__game); await sleep(800);
    console.log(`\nStufe ${quality}, Grafik: ${(await p.evaluate(() => window.__game.view())).gpu}`);
    const rows = [];
    for (const [mode, track] of [['race', 'hafen'], ['race', 'schlucht'], ['race', 'glasfaser'], ['race', 'sprungwerk'], ['race', 'nadel'], ['race', 'himmel'], ['race', 'kern'], ['race', 'wirbel'], ['arena', 'ring'], ['arena', 'quader']]) {
      await p.evaluate((m, t) => { window.__test.free(m, t, 5); window.__test.skipCount(); window.__test.auto('daredevil'); }, mode, track);
      await sleep(1500);
      // auf Looping-Strecken kurz vor dem ersten Looping messen, damit er im Bild ist
      await p.evaluate(() => { const r = window.__test.race(), t = r.track; if (!t.loops.length) return; const P = t.main, c = r.player, i = t.loops[0].first - 60; Object.assign(c, { x: P.x[i], z: P.z[i], y: P.y[i], h: P.h[i], idx: i, s: i * P.ds, path: -1, v: 45, lap: 0, loop: -1, frame: null }); });
      await p.evaluate(() => window.__test.frames());
      let calls = 0, tris = 0;
      for (let i = 0; i < (mode === 'arena' ? 5 : 14); i++) { await sleep(700); const v = await p.evaluate(() => window.__game.view()); calls = Math.max(calls, v.calls); tris = Math.max(tris, v.triangles); }
      const m = stats(await p.evaluate(() => window.__test.frames())), v = await p.evaluate(() => window.__game.view());
      rows.push({ track, ...m, calls, tris, size: v.size.join('x') });
      console.log(`    ${track.padEnd(11)} ${m.fps} Bilder/s, p95 ${m.p95} ms, p99 ${m.p99} ms, ${m.slow} % über 22,7 ms, bis ${calls} Aufrufe / ${tris} Dreiecke, ${v.size.join('x')}`);
      await shot(p, `P-${quality}-${track}`);
    }
    ok(`${quality}: überall mindestens 45 Bilder/s bei 1280x720`, rows.every((r) => r.fps >= 45), rows.filter((r) => r.fps < 45));
    ok(`${quality}: höchstens 90 Zeichenaufrufe`, rows.every((r) => r.calls <= 90), rows.map((r) => r.calls));
    ok(`${quality}: volle Auflösung`, rows.every((r) => r.size === '1280x720') || quality === 'auto', rows.map((r) => r.size));
    ok(`${quality}: fehlerfrei`, !p.errors.length, p.errors);
    await p.browserContext().close();
  }
} catch (e) { T.abort(e); }
await T.done();
