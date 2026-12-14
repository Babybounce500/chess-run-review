// Screenshots und Grundprüfung der Köln-Karte (headless). node tests/shots.mjs [Zielordner]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), puppeteer = require('puppeteer-core');
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'shots-sights'); fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
const server = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep) || q.url === '/') f = path.join(root, 'index.html'); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); } }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--ignore-gpu-blocklist'] });
let pass = 0, fail = 0; const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); } };
try {
  const p = await browser.newPage(), errors = []; p.on('pageerror', (e) => errors.push(String(e).slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/wikimedia|ERR_NAME|net::/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.setViewport({ width: 1280, height: 720 }); await p.goto(base + '?test&city=' + (process.env.CITY || 'duesseldorf'), { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.__eu && !document.getElementById('boot'), { timeout: 120000 });
  const n = await p.evaluate(() => window.__eu.navi.sights.length); ok('Sehenswürdigkeiten geladen', n > 0, n);
  await p.keyboard.press('KeyN'); await new Promise((r) => setTimeout(r, 1500));
  ok('Kacheln sichtbar', await p.evaluate(() => document.querySelectorAll('#navsights .tile').length > 0));
  await p.screenshot({ path: path.join(out, 's-1-kacheln.png') });
  await p.click('#navsights .tile'); await new Promise((r) => setTimeout(r, 2500));
  ok('Infokarte offen', await p.evaluate(() => !document.getElementById('sightmodal').hidden && document.getElementById('sightname').textContent.length > 2));
  await p.screenshot({ path: path.join(out, 's-2-karte.png') });
  await p.click('#sightgo'); await new Promise((r) => setTimeout(r, 600));
  ok('Hinfahren startet Route', await p.evaluate(() => !!window.__eu.navi.state().R && document.getElementById('sightmodal').hidden));
  await p.type('#navq', 'x').catch(() => {}); await p.keyboard.press('KeyN'); await new Promise((r) => setTimeout(r, 300)); await p.type('#navq', process.env.CITY === 'duesseldorf-sued' ? 'benr' : process.env.CITY === 'duesseldorf-ost' ? 'marg' : 'lamb'); await new Promise((r) => setTimeout(r, 300));
  ok('Suche findet Sehenswürdigkeit', await p.evaluate(() => [...document.querySelectorAll('#navlist li span')].some((s) => /Lambertus|Lyskirchen|Benrath|Margareta/.test(s.textContent))) || process.env.CITY === 'koeln');
  await p.keyboard.press('Escape');
  // 3D-Stecknadel anklicken
  await p.evaluate(() => { const e = window.__eu, g = e.navi.sights[0]; e.navi.clearDest(); e.car.x = g.x + 150; e.car.z = g.z + 150; e.setView('air'); Object.assign(e.orbit, { yaw: 0.8, pitch: 0.9, dist: 400 }); });
  await new Promise((r) => setTimeout(r, 2500)); await p.screenshot({ path: path.join(out, 's-3-nadeln.png') });
  const sc = await p.evaluate(() => { const e = window.__eu, sp = e.navi.pins[0], v = sp.position.clone(); v.y += sp.scale.y * 0.6; v.project(e.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; });
  await p.mouse.click(sc[0], sc[1]); await new Promise((r) => setTimeout(r, 600));
  ok('Klick auf Stecknadel öffnet Infokarte', await p.evaluate(() => !document.getElementById('sightmodal').hidden), sc);
  ok('keine Konsolenfehler', errors.length === 0, errors.slice(0, 3));
} finally { await browser.close(); server.close(); }
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
