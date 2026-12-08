// Screenshots und Grundprüfung der Köln-Karte (headless). node tests/shots.mjs [Zielordner]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), puppeteer = require('puppeteer-core');
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'shots-touren'); fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
const server = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep) || q.url === '/') f = path.join(root, 'index.html'); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); } }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--ignore-gpu-blocklist'] });
let pass = 0, fail = 0; const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); } };
try {
  const p = await browser.newPage(), errors = []; p.on('pageerror', (e) => errors.push(String(e).slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/wikimedia|net::/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.setViewport({ width: 1280, height: 720 }); await p.goto(base + '?test&time=22.5&city=' + (process.env.CITY || 'duesseldorf'), { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.__eu && !document.getElementById('boot'), { timeout: 120000 });
  const w = (ms) => new Promise((r) => setTimeout(r, ms)), ev = (f, a) => p.evaluate(f, a);
  if ((process.env.CITY || 'duesseldorf') === 'duesseldorf') ok('5 Detailmodelle (Jan Wellem, Radschläger, Schlossturm, Rathausturm, Triton)', await ev(() => window.__eu.landmarks().length === 5), await ev(() => window.__eu.landmarks()));
  ok('Nacht aktiv (time=22.5)', await ev(() => window.__eu.dn.st.night > 0.8));
  await p.screenshot({ path: path.join(out, 't-0-nacht.png') });
  await ev(() => window.__eu.tours.startHeli()); await w(1500);
  ok('Rundflug läuft, Hubschrauber', await ev(() => window.__eu.tours.T.active && window.__eu.vehicle() === 'heli'));
  let orb = false; for (let i = 0; i < 60 && !orb; i++) { await w(1000); orb = await ev(() => window.__eu.tours.T.phase === 'orbit'); }
  ok('Rundflug erreicht erste Sehenswürdigkeit', orb); await w(2500);
  ok('Infokarte sichtbar', await ev(() => { const c = document.getElementById('tourcard'); return c && !c.hidden && getComputedStyle(c).display !== 'none' && c.textContent.length > 20; }));
  await p.screenshot({ path: path.join(out, 't-1-rundflug.png') });
  await p.keyboard.down('KeyW'); await w(300); await p.keyboard.up('KeyW');
  ok('WASD beendet Tour', await ev(() => !window.__eu.tours.T.active));
  if ((process.env.CITY || 'duesseldorf') !== 'duesseldorf-innenstadt') {
    await ev(() => window.__eu.tours.startShip()); await w(1500);
    ok('Schiffstour läuft, Boot', await ev(() => window.__eu.tours.T.active && window.__eu.vehicle() === 'boat'), await ev(() => window.__eu.vehicle()));
    const a = await ev(() => [window.__eu.car.x, window.__eu.car.z]); await w(6000);
    ok('Boot fährt', await ev((a) => Math.hypot(window.__eu.car.x - a[0], window.__eu.car.z - a[1]) > 20, a));
    ok('Rheinpfad lang genug', await ev(() => window.__eu.tours.T.rhine && window.__eu.tours.T.rhine.len > 1500), await ev(() => window.__eu.tours.T.rhine && window.__eu.tours.T.rhine.len));
    await w(3000); await p.screenshot({ path: path.join(out, 't-2-schiff.png') });
    const c0 = await ev(() => { const c = window.__eu.tours.cam(); return [c.want.x - window.__eu.car.x, c.want.z - window.__eu.car.z]; });
    await p.mouse.move(640, 400); await p.mouse.down(); await p.mouse.move(900, 380, { steps: 8 }); await p.mouse.up(); await w(1500);
    const c1 = await ev(() => { const c = window.__eu.tours.cam(); return [c.want.x - window.__eu.car.x, c.want.z - window.__eu.car.z]; });
    ok('Umsehen mit der Maus auf dem Schiff', Math.abs(Math.atan2(c1[0], c1[1]) - Math.atan2(c0[0], c0[1])) > 0.5, [c0, c1]);
    ok('Tour läuft beim Umsehen weiter', await ev(() => window.__eu.tours.T.active === 'ship'));
    await p.screenshot({ path: path.join(out, 't-3-schiff-umsehen.png') });
    await ev(() => window.__eu.tours.stop()); await w(400); ok('nach Tour wieder Auto', await ev(() => window.__eu.vehicle() !== 'boat'), await ev(() => window.__eu.vehicle()));
  }
  if (/^duesseldorf/.test(process.env.CITY || 'duesseldorf') && await ev(() => !!window.__eu.tours.duesselPath())) {
    await ev(() => window.__eu.tours.startShip('duessel')); await w(1500);
    ok('Düsselfahrt läuft im Ruderboot', await ev(() => window.__eu.tours.T.active === 'ship' && window.__eu.tours.T.mode === 'duessel' && window.__eu.vehicle() === 'kanu'), await ev(() => window.__eu.vehicle()));
    const d0 = await ev(() => [window.__eu.car.x, window.__eu.car.z]); await w(5000);
    ok('Boot fährt auf der Düssel', await ev((a) => Math.hypot(window.__eu.car.x - a[0], window.__eu.car.z - a[1]) > 6, d0));
    await ev(() => window.__eu.dn.set(14, false)); await w(800); await p.screenshot({ path: path.join(out, 't-4-duessel.png') });
    await ev(() => window.__eu.tours.stop()); await w(400);
  }
  ok('keine Konsolenfehler', errors.length === 0, errors.slice(0, 3));
} finally { await browser.close(); server.close(); }
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
