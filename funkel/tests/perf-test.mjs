// Leistungsmessung bei 1280x720: jeder Level-Durchlauf wird je Qualitätsstufe in Echtzeit abgespielt, jedes Bild gemessen.
//   node tests/perf-test.mjs                 (alle Stufen, etwa 8 Minuten)
//   node tests/perf-test.mjs "" mittel       (nur eine Stufe)
import fs from 'node:fs';
import zlib from 'node:zlib';
import { harness } from './harness.mjs';
import { playLevel, LEVELS } from './pilot.mjs';

// Wege erst berechnen, dann die Testsperre nehmen
const logs = LEVELS.map((l) => ({ level: l, run: playLevel(l) }));
const wanted = process.argv[3] ? process.argv[3].split(',') : ['niedrig', 'mittel', 'hoch', 'auto'];
const T = await harness(process.argv[2] || '', { minutes: 25 });
const { ok, until, sleep } = T;
const r1 = (v) => Math.round(v * 10) / 10;
try {
  const table = [];
  for (const q of wanted) {
    const t0 = Date.now(), p = await T.open({ width: 1280, height: 720, deviceScaleFactor: 1 }, '?nosw&q=' + q), boot = Date.now() - t0;
    await p.click('#btnStart'); await sleep(800);
    for (const { level, run } of logs) {
      const l0 = Date.now();
      await p.evaluate((id) => window.__game.enter(id), level.id); await p.evaluate(() => window.__game.ready()); const load = Date.now() - l0;
      await sleep(2000);
      await p.evaluate((id, log) => {
        window.__frames = []; window.__done = false; let last = 0;
        const f = (now) => { if (window.__done) return; if (last) window.__frames.push(now - last); last = now; requestAnimationFrame(f); };
        window.__game.timing(); window.__game.replay(id, log); requestAnimationFrame(f);
      }, level.id, run.log);
      let calls = 0, n = 0, cpu = 0, gpu = 0; const levels = new Set(); let info;
      await until(async () => { await sleep(1500); info = await p.evaluate(() => ({ v: window.__game.view(), frozen: window.__game.shell().frozen })); calls += info.v.drawCalls; cpu += info.v.cpuMs; gpu += info.v.gpuMs; n++; levels.add(info.v.quality); return info.frozen; }, 150000, 'Durchlauf ' + q);
      const ms = await p.evaluate(() => { window.__done = true; return window.__frames; });
      const total = ms.reduce((a, b) => a + b, 0), sorted = [...ms].sort((a, b) => a - b);
      // schlechtestes Fenster von fünf Sekunden
      let worst = Infinity, a = 0, sum = 0;
      for (let b = 0; b < ms.length; b++) { sum += ms[b]; while (sum - ms[a] >= 5000) sum -= ms[a++]; if (sum >= 5000) worst = Math.min(worst, ((b - a + 1) * 1000) / sum); }
      const row = { stufe: q, level: level.id, 'Bilder/s Mittel': r1((ms.length * 1000) / total), 'schlechteste 5 s': r1(worst), '95 % unter ms': r1(sorted[Math.floor(sorted.length * 0.95)]), 'Bilder über 33 ms': ms.filter((v) => v > 33.4).length, Bilder: ms.length, Pixel: info.v.width + 'x' + info.v.height, Zeichenbefehle: Math.round(calls / n), 'CPU ms': r1(cpu / n), 'GPU ms': r1(gpu / n), 'Level laden ms': load, benutzt: [...levels].join('+') };
      table.push(row); console.log('    ' + JSON.stringify(row));
      const count = await p.evaluate(() => window.__game.sim().count);
      ok(q + ' / ' + level.id + ': Durchlauf vollständig', count === level.seeds.length, count);
      if (q !== 'hoch') ok(q + ' / ' + level.id + ': im Schnitt mindestens 45 Bilder/s bei 1280x720', row['Bilder/s Mittel'] >= 45, row);
      if (q === 'mittel') { ok(q + ' / ' + level.id + ': auch die schlechtesten 5 Sekunden mindestens 45 Bilder/s', worst >= 45, row); console.log('    Grafik: ' + info.v.renderer); }
    }
    ok(q + ': keine Fehler, nichts von fremden Adressen (Start ' + boot + ' ms)', !p.errors.length && !p.external.length, p.errors);
    await p.ctx.close();
  }
  console.table(table);
  // Größen auf der Platte
  const root = new URL('../', import.meta.url);
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name === '.git' || e.name === 'shots' ? [] : e.isDirectory() ? walk(new URL(e.name + '/', d)) : [new URL(e.name, d)]));
  const shipped = walk(root).filter((u) => /\/(index\.html|style\.css|vendor\/babylon\.js|src\/.*\.js)$/.test(u.pathname));
  let raw = 0, gz = 0, own = 0, ownGz = 0;
  for (const u of shipped) { const d = fs.readFileSync(u), z = zlib.gzipSync(d).length; raw += d.length; gz += z; if (!u.pathname.includes('/vendor/')) { own += d.length; ownGz += z; } }
  console.log(`    Erststart ohne Symbole: ${(raw / 1048576).toFixed(2)} MB, gepackt ${(gz / 1048576).toFixed(2)} MB; davon eigener Code ${Math.round(own / 1024)} KB (gepackt ${Math.round(ownGz / 1024)} KB)`);
  const project = walk(root).reduce((a, u) => a + fs.statSync(u).size, 0); console.log('    Projektordner ohne .git und Bildschirmfotos: ' + (project / 1048576).toFixed(2) + ' MB');
  ok('Projekt höchstens 25 MB', project < 25 * 1048576, project);
} catch (e) { T.abort(e); }
await T.done();
