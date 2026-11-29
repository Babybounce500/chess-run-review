// Gemeinsames Testgerüst (headless Chrome, puppeteer-core über NODE_PATH).
// WICHTIG: Der Aufrufer hält die gemeinsame Browser-Sperre (siehe tests/with-lock.sh).
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');

export async function harness() {
  let pass = 0, fail = 0;
  const { server } = await import('../server.js'), sockets = new Set();
  server.on('connection', (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 180000,
    args: ['--no-sandbox', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 700) : '')); } return !!c; };
  const shell = (p) => p.evaluate(() => window.__game.shell());
  const sim = (p) => p.evaluate(() => window.__game.sim());
  async function until(fn, ms = 20000, what = '') { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { try { v = await fn(); if (v) return v; } catch (e) { /* lädt */ } await sleep(80); } console.log('    (Zeitüberschreitung: ' + what + ')'); return null; }
  async function open(viewport, query = '?test&nosw') {
    const c = await browser.createBrowserContext(), p = await c.newPage(); p.errors = []; p.bad = []; p.external = [];
    p.on('pageerror', (e) => p.errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') p.errors.push(m.text()); });
    p.on('response', (r) => { if (r.status() >= 400) p.bad.push(r.status() + ' ' + r.url()); });
    p.on('request', (r) => { if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== new URL(base).origin) p.external.push(r.url()); });
    await p.setViewport(viewport); await p.goto(base + query, { waitUntil: 'load' }); await p.waitForFunction(() => window.__game, { timeout: 60000 }); return p;
  }
  async function shot(p, name) { const d = process.env.SHOT_DIR; if (d) { fs.mkdirSync(d, { recursive: true }); await p.screenshot({ path: path.join(d, name + '.png') }); } }
  const offline = async () => { server.close(); sockets.forEach((s) => s.destroy()); await sleep(300); };
  async function done() { await browser.close(); if (server.listening) { server.close(); sockets.forEach((s) => s.destroy()); } console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0); }
  return { ok, open, shot, until, sleep, shell, sim, offline, done, base, browser, abort: (e) => { fail++; console.log('ABBRUCH', e.stack); } };
}
