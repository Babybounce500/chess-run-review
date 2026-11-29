// Leistungsmessung bei 1280x720: der ganze Durchlauf wird je Qualitätsstufe abgespielt, jedes Bild gemessen.
//   node tests/perf-test.mjs          (alle Stufen, etwa 4 Minuten)
import fs from 'node:fs';
import zlib from 'node:zlib';
import { harness } from './harness.mjs';
import { createBot, playAll } from './bot.mjs';

const T = await harness();
const { ok, until, sleep } = T;
const r1 = (v) => Math.round(v * 10) / 10;
try {
  const log = playAll(createBot()).log, table = [];
  for (const q of ['niedrig', 'mittel', 'hoch', 'auto']) {
    const t0 = Date.now(), p = await T.open({ width: 1280, height: 720, deviceScaleFactor: 1 }, '?nosw&q=' + q), boot = Date.now() - t0;
    await p.click('#btnStart'); await sleep(2500);
    await p.evaluate((log) => {
      window.__frames = []; let last = 0;
      const f = (now) => { if (last) window.__frames.push([now - last, window.__game.shell().replayed]); last = now; if (!window.__done) requestAnimationFrame(f); };
      window.__game.timing(); window.__game.replay(log); requestAnimationFrame(f);
    }, log);
    let calls = 0, n = 0, cpu = 0, gpu = 0; const levels = new Set(); let info;
    await until(async () => { await sleep(1500); info = await p.evaluate(() => ({ v: window.__game.view(), frozen: window.__game.shell().frozen })); calls += info.v.drawCalls; cpu += info.v.cpuMs; gpu += info.v.gpuMs; n++; levels.add(info.v.quality); return info.frozen; }, 150000, 'Durchlauf ' + q);
    const frames = await p.evaluate(() => { window.__done = true; return window.__frames; });
    const ms = frames.map((f) => f[0]), total = ms.reduce((a, b) => a + b, 0), sorted = [...ms].sort((a, b) => a - b);
    // schlechtestes Fenster von fünf Sekunden
    let worst = Infinity, a = 0, sum = 0;
    for (let b = 0; b < ms.length; b++) { sum += ms[b]; while (sum - ms[a] >= 5000) sum -= ms[a++]; if (sum >= 5000) worst = Math.min(worst, ((b - a + 1) * 1000) / sum); }
    const row = { stufe: q, 'Bilder/s Mittel': r1((ms.length * 1000) / total), 'schlechteste 5 s': r1(worst), '95 % unter ms': r1(sorted[Math.floor(sorted.length * 0.95)]), 'Bilder über 33 ms': ms.filter((v) => v > 33.4).length, Bilder: ms.length, Pixel: info.v.width + 'x' + info.v.height, Zeichenbefehle: Math.round(calls / n), 'CPU ms': r1(cpu / n), 'GPU ms': r1(gpu / n), 'Start ms': boot, benutzt: [...levels].join('+') };
    table.push(row); console.log('    ' + JSON.stringify(row));
    ok(q + ': Durchlauf vollständig, keine Fehler', (await p.evaluate(() => window.__game.sim().count)) === 29 && !p.errors.length && !p.external.length, p.errors);
    if (q === 'mittel') { ok('Mittel: im Schnitt mindestens 45 Bilder/s bei 1280x720', row['Bilder/s Mittel'] >= 45, row); ok('Mittel: auch die schlechtesten 5 Sekunden mindestens 45 Bilder/s', worst >= 45, row); console.log('    Grafik: ' + info.v.renderer); }
    if (q === 'niedrig') ok('Niedrig: mindestens 45 Bilder/s', row['Bilder/s Mittel'] >= 45, row);
    if (q === 'auto') ok('Auto: mindestens 45 Bilder/s', row['Bilder/s Mittel'] >= 45, row);
    await p.ctx.close();
  }
  console.table(table);
  // Größen auf der Platte
  const root = new URL('../', import.meta.url), files = ['index.html', 'style.css', 'vendor/babylon.js', ...['main.js', 'sim/sim.js', 'sim/room.js', 'ui/audio.js', 'ui/auto.js', 'ui/controls.js', 'ui/gpu.js', 'view/view.js', 'view/world.js', 'view/hero.js'].map((f) => 'src/' + f)];
  let raw = 0, gz = 0, own = 0, ownGz = 0;
  for (const f of files) { const d = fs.readFileSync(new URL(f, root)), z = zlib.gzipSync(d).length; raw += d.length; gz += z; if (!f.startsWith('vendor')) { own += d.length; ownGz += z; } }
  console.log(`    Erststart ohne Symbole: ${(raw / 1048576).toFixed(2)} MB, gepackt ${(gz / 1048576).toFixed(2)} MB; davon eigener Code ${Math.round(own / 1024)} KB (gepackt ${Math.round(ownGz / 1024)} KB)`);
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name === '.git' || e.name === 'shots' ? [] : e.isDirectory() ? walk(new URL(e.name + '/', d)) : [fs.statSync(new URL(e.name, d)).size]));
  const project = walk(root).reduce((a, b) => a + b, 0); console.log('    Projektordner ohne .git und Bildschirmfotos: ' + (project / 1048576).toFixed(2) + ' MB');
  ok('Projekt höchstens 25 MB', project < 25 * 1048576, project);
} catch (e) { T.abort(e); }
await T.done();
