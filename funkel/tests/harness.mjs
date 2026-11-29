// Testgerüst für den Browser (nur ohne sichtbares Fenster).
// Vor jedem Lauf wird die gemeinsame Sperre genommen, damit nie zwei 3D-Tests gleichzeitig laufen.
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');
const LOCK = process.env.TEST_LOCK || path.resolve(import.meta.dirname, '..', '..', '.browser-test-lock');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function lock() {
  for (let i = 0; i < 360; i++) {
    try { fs.mkdirSync(LOCK); return () => { try { fs.rmdirSync(LOCK); } catch (e) { /* schon weg */ } }; }
    catch (e) { if (e.code !== 'EEXIST') throw e; if (i % 12 === 0) console.log('  (warte auf die Testsperre)'); await sleep(5000); }
  }
  throw new Error('Testsperre nach 30 Minuten noch belegt: ' + LOCK);
}

// minutes: Zeitlimit des ganzen Laufs (Sicherheitsnetz)
export async function harness(url = process.argv[2] || '', { minutes = 20 } = {}) {
  const unlock = await lock();
  let pass = 0, fail = 0, server = null, base = url, browser = null, closed = false;
  const sockets = new Set();
  const release = () => { if (!closed) { closed = true; unlock(); } };
  process.on('exit', release);
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { release(); process.exit(1); });
  // Sicherheitsnetz: ein hängender Lauf gibt die Sperre wieder frei
  const guard = setTimeout(async () => { console.log('ABBRUCH: Zeitlimit'); if (browser) await browser.close().catch(() => {}); release(); process.exit(1); }, minutes * 60000);
  try {
    if (!base) { ({ server } = await import('../server.js')); server.on('connection', (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); }); await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + server.address().port + '/'; }
    browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 120000,
      args: ['--no-sandbox', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
  } catch (e) { release(); throw e; }
  const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 600) : '')); } return !!c; };
  async function until(fn, ms = 20000, what = '') { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { try { v = await fn(); if (v) return v; } catch (e) { /* lädt */ } await sleep(60); } console.log('    (Zeitüberschreitung: ' + what + ')'); return null; }
  async function open(viewport, query = '?nosw', { context, before } = {}) {
    const c = context || await browser.createBrowserContext(), p = await c.newPage(); p.ctx = c; p.errors = []; p.bad = []; p.external = [];
    p.on('pageerror', (e) => p.errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warn') p.errors.push(m.type() + ': ' + m.text()); });
    p.on('response', (r) => { if (r.status() >= 400) p.bad.push(r.status() + ' ' + r.url()); });
    p.on('request', (r) => { if (/^(https?|wss?):/.test(r.url()) && new URL(r.url()).origin !== new URL(base).origin) p.external.push(r.url()); });
    await p.setViewport(viewport); if (before) await p.evaluateOnNewDocument(before);
    await p.goto(base + query, { waitUntil: 'load' });
    try { await p.waitForFunction(() => window.__game && document.body.classList.contains('ready'), { timeout: 60000 }); }
    catch (e) { console.log('    Seite wurde nicht fertig:', JSON.stringify(await p.evaluate(() => ({ game: !!window.__game, ready: document.body.className, text: document.body.innerText.slice(0, 300), vis: document.visibilityState }))), p.errors, p.bad); throw e; }
    return p;
  }
  async function shot(p, name) { const d = process.env.SHOT_DIR || path.resolve(import.meta.dirname, '..', 'shots'); fs.mkdirSync(d, { recursive: true }); await p.screenshot({ path: path.join(d, name + '.png') }); }
  const offline = async (p) => { if (server) { server.close(); sockets.forEach((s) => s.destroy()); } else await p.setOfflineMode(true); await sleep(300); };
  async function reserve() { if (!server) return base; if (!server.listening) await new Promise((r) => server.listen(Number(new URL(base).port), '127.0.0.1', r)); return base; }
  async function done() { clearTimeout(guard); await browser.close().catch(() => {}); if (server && server.listening) server.close(); release(); console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0); }
  return { ok, open, shot, until, sleep, offline, reserve, done, base, browser, abort: (e) => { fail++; console.log('ABBRUCH', e.stack); } };
}
