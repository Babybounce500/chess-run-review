// Gemeinsames Gerüst für die Browser-Tests (headless). Hält die gemeinsame Browser-Testsperre.
//   NODE_PATH=".../node_modules" node tests/browser-test.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SHOTS = process.env.SHOT_DIR || path.join(ROOT, 'tests', 'shots');
const LOCK = process.env.BROWSER_LOCK || path.resolve(ROOT, '..', '.browser-test-lock');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function lock() {
  const t0 = Date.now();
  for (;;) {
    try { fs.mkdirSync(LOCK); return; } catch (e) { if (e.code !== 'EEXIST') throw e; }
    if (Date.now() - t0 > 1500000) throw new Error('Browser-Testsperre seit 25 Minuten belegt: ' + LOCK);
    await sleep(3000);
  }
}

export async function harness() {
  let pass = 0, fail = 0, locked = false;
  const sockets = new Set();
  const { server } = await import('../server.js');
  server.on('connection', (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  await lock(); locked = true;
  const unlock = () => { if (locked) { locked = false; try { fs.rmdirSync(LOCK); } catch (e) { /* schon weg */ } } };
  process.on('exit', unlock);
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 120000,
    args: ['--no-sandbox', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--mute-audio'] });
  const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 700) : '')); } return !!c; };
  async function until(fn, ms = 20000, what = '') { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { try { v = await fn(); if (v) return v; } catch (e) { /* lädt */ } await sleep(40); } console.log('    (Zeitüberschreitung: ' + what + ')'); return null; }
  async function open(viewport, query = '?nosw&speed=12', context) {
    const c = context || await browser.createBrowserContext(), p = await c.newPage(); p.errors = []; p.bad = []; p.external = [];
    p.on('pageerror', (e) => p.errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') p.errors.push(m.text()); });
    p.on('response', (r) => { if (r.status() >= 400) p.bad.push(r.status() + ' ' + r.url()); });
    p.on('request', (r) => { if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== new URL(base).origin) p.external.push(r.url()); });
    await p.setViewport(viewport); await p.goto(base + query, { waitUntil: 'load' });
    await p.waitForFunction(() => window.__game, { timeout: 40000 }).catch((e) => { throw new Error('Spiel startet nicht: ' + JSON.stringify([p.errors, p.bad])); }); return p;
  }
  async function shot(p, name) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); }
  const offline = async () => { server.close(); sockets.forEach((s) => s.destroy()); await sleep(300); };
  async function done() { await browser.close(); unlock(); if (server.listening) { server.close(); sockets.forEach((s) => s.destroy()); } console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0); }
  return { ok, open, shot, until, offline, done, browser, base, abort: (e) => { fail++; console.log('ABBRUCH', e.stack); } };
}
