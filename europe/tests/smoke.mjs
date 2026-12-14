// Smoke-Test: jede Karte laden, kurz fahren, Stadtleben, keine Fehler, Bildrate; Rheinfunk zusätzlich im Handyformat.
// node tests/smoke.mjs            -> lokal
// BASE=https://…/europe/ node tests/smoke.mjs   -> Live-Seite
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), puppeteer = require('puppeteer-core');
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'shots-smoke'); fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
const server = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep) || q.url === '/') f = path.join(root, 'index.html'); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = process.env.BASE || 'http://127.0.0.1:' + server.address().port + '/';
console.log('  Ziel: ' + (process.env.BASE ? 'LIVE ' + base : 'lokal'));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--ignore-gpu-blocklist'], protocolTimeout: 240000 });
let pass = 0, fail = 0; const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); } };
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const RUNS = [['koeln', ''], ['duesseldorf', ''], ['duesseldorf-sued', ''], ['duesseldorf-nord', ''], ['duesseldorf-ost', ''], ['duesseldorf', '&spiel']];
try {
  for (const [city, extra] of RUNS) {
    const tag = city + (extra ? '-spiel' : ''), p = await browser.newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(String(e).slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/wikimedia|net::|favicon/.test(m.text())) errors.push(m.text().slice(0, 200)); });
    await p.setViewport({ width: 1280, height: 720 });
    await p.goto(base + '?test&city=' + city + extra, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await p.waitForFunction(() => window.__eu && !document.getElementById('boot'), { timeout: 180000 });
    await p.waitForFunction(() => window.__eu.idle(), { timeout: 180000 }).catch(() => {});
    if (extra) await p.click('#rfm-play').catch(() => {});
    // 3 s Gas geben
    await p.keyboard.down('KeyW'); await w(3000); await p.keyboard.up('KeyW'); await w(1500);
    const st = await p.evaluate(() => ({ v: Math.round(window.__eu.car.v), fps: Math.round(window.__eu.fps()), life: window.__eu.life && window.__eu.life.stats() }));
    ok(tag + ': lädt und fährt', st.v > 3 || st.life, st);
    ok(tag + ': Verkehr und Passanten', st.life && st.life.cars >= 8 && st.life.peds >= 10, st.life);
    ok(tag + ': Bildrate ≥ 20', st.fps >= 20, st.fps);
    ok(tag + ': keine Fehler', errors.length === 0, errors.slice(0, 3));
    console.log('    ' + tag + ' fps ' + st.fps + ' · Autos ' + (st.life && st.life.cars) + ' · Leute ' + (st.life && st.life.peds));
    await p.screenshot({ path: path.join(out, tag + '.png') });
    await p.close();
  }
  // Handyformat mit Touch: Menü, Losfahren, Aussteige-Knopf, Pause-Knopf
  const p = await browser.newPage(), errors = []; p.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.goto(base + '?test&city=duesseldorf&spiel', { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => window.__eu && !document.getElementById('boot'), { timeout: 180000 });
  await p.screenshot({ path: path.join(out, 'handy-1-menue.png') });
  ok('Handy: Menü passt in die Breite', await p.evaluate(() => { const r = document.querySelector('#rfm .card').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }));
  await p.tap('#rfm-play'); await w(800);
  for (let i = 0; i < 8 && (await p.evaluate(() => !!window.__eu.game.card())); i++) { await p.evaluate(() => window.__eu.game.next()); await w(200); }
  ok('Handy: Pause-Knopf da', await p.evaluate(() => { const b = document.getElementById('rfm-pause'); return b && !b.hidden && b.getBoundingClientRect().right <= innerWidth; }));
  await p.tap('#rfm-pause'); await w(300);
  ok('Handy: Pause per Antippen', await p.evaluate(() => window.__eu.menu.screen() === 'pause'));
  await p.screenshot({ path: path.join(out, 'handy-2-pause.png') });
  await p.tap('#rfm-resume'); await w(300);
  await p.screenshot({ path: path.join(out, 'handy-3-spiel.png') });
  ok('Handy: keine Fehler', errors.length === 0, errors.slice(0, 3));
} finally { await browser.close(); server.close(); }
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
