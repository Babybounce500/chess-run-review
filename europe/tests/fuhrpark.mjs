// Screenshots und Grundprüfung der Köln-Karte (headless). node tests/shots.mjs [Zielordner]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), puppeteer = require('puppeteer-core');
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'shots-fuhrpark'); fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
const server = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep) || q.url === '/') f = path.join(root, 'index.html'); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); } }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--ignore-gpu-blocklist'] });
let pass = 0, fail = 0; const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); } };
try {
  const p = await browser.newPage(), errors = []; p.on('pageerror', (e) => errors.push(String(e).slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/wikimedia|net::/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.setViewport({ width: 1280, height: 720 }); await p.goto(base + '?test&city=' + (process.env.CITY || 'duesseldorf'), { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.__eu && !document.getElementById('boot'), { timeout: 120000 });
  await p.keyboard.press('KeyG'); await new Promise((r) => setTimeout(r, 400));
  ok('Garage öffnet mit G', await p.evaluate(() => !document.getElementById('garage').hidden && document.querySelectorAll('.veh').length === 13));
  await p.screenshot({ path: path.join(out, 'f-0-garage.png') });
  const speeds = {};
  for (const [i, k] of ['kombi', 'sport', 'suv', 'taxi', 'bus'].entries()) {
    await p.evaluate((k) => { window.__eu.pickVehicle(k); window.__eu.spawn(); window.__eu.car.v = 0; }, k);
    await p.keyboard.down('KeyW'); await new Promise((r) => setTimeout(r, 2500)); speeds[k] = await p.evaluate(() => window.__eu.car.v); await p.keyboard.up('KeyW');
    await new Promise((r) => setTimeout(r, 300)); await p.screenshot({ path: path.join(out, 'f-' + (i + 1) + '-' + k + '.png') });
  }
  console.log('    Tempo nach 2,5 s:', JSON.stringify(Object.fromEntries(Object.entries(speeds).map(([k, v]) => [k, Math.round(v * 3.6)]))));
  ok('Sportwagen schneller als Kombi, Bus träger', speeds.sport > speeds.kombi && speeds.bus < speeds.kombi, speeds);
  await p.evaluate(() => { window.__eu.pickVehicle('heli'); window.__eu.car.v = 0; });
  await p.keyboard.down('Space'); await new Promise((r) => setTimeout(r, 3000)); await p.keyboard.up('Space');
  const y1 = await p.evaluate(() => window.__eu.car.y); ok('Hubschrauber steigt', y1 > 15, y1);
  const x0 = await p.evaluate(() => [window.__eu.car.x, window.__eu.car.z]); await p.keyboard.down('KeyW'); await new Promise((r) => setTimeout(r, 3000)); await p.keyboard.up('KeyW');
  ok('Hubschrauber fliegt vorwärts', await p.evaluate((a) => Math.hypot(window.__eu.car.x - a[0], window.__eu.car.z - a[1]) > 40, x0));
  await p.keyboard.down('Space'); await new Promise((r) => setTimeout(r, 6000)); await p.keyboard.up('Space');
  await new Promise((r) => setTimeout(r, 2500)); await p.screenshot({ path: path.join(out, 'f-6-heli.png') });
  await p.keyboard.down('ShiftLeft'); await new Promise((r) => setTimeout(r, 14000)); await p.keyboard.up('ShiftLeft');
  ok('Hubschrauber landet', await p.evaluate(() => window.__eu.car.y < 0.5), await p.evaluate(() => window.__eu.car.y));
  await p.evaluate(() => window.__eu.pickVehicle('kombi')); ok('zurück zum Auto', await p.evaluate(() => window.__eu.vehicle() === 'kombi'));
  ok('keine Konsolenfehler', errors.length === 0, errors.slice(0, 3));
} finally { await browser.close(); server.close(); }
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
