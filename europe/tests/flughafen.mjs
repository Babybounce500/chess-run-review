// Flughafen Düsseldorf Nord: Bahnen, Parkpositionen, Befeuerung, Landung und Start im Zeitraffer, Bilder. node tests/flughafen.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), puppeteer = require('puppeteer-core');
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'shots-flughafen'); fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
const server = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep) || q.url === '/') f = path.join(root, 'index.html'); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--ignore-gpu-blocklist'] });
let pass = 0, fail = 0; const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); } };
try {
  const p = await browser.newPage(), errors = []; p.on('pageerror', (e) => errors.push(String(e).slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/wikimedia|net::/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.setViewport({ width: 1280, height: 720 }); await p.goto(base + '?test&city=duesseldorf-nord', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.__eu && !document.getElementById('boot'), { timeout: 120000 });
  const w = (ms) => new Promise((r) => setTimeout(r, ms)), ev = (f, a) => p.evaluate(f, a);
  const st = await ev(() => window.__eu.airport.stats());
  ok('zwei Bahnen mit Kennung', st && st.runways.length === 2, st && st.runways);
  ok('Parkpositionen mit Flugzeugen', st.stands > 100 && st.parked > 60, [st.stands, st.parked]);
  ok('Befeuerung (Rand, Rollwege, Schwellen)', st.lights.w > 200 && st.lights.g > 300 && st.lights.r > 10, st.lights);
  ok('Rollwegnetz', st.nodes > 500, st.nodes);
  ok('Anflug läuft gleich zu Beginn', st.moving.some((m) => m.startsWith('app')), st.moving);
  // Bilder: geparkte Flugzeuge am Terminal, Flugzeug im Endanflug
  const shot = async (name, x, z, yaw, pitch, dist, hours = 12) => {
    await ev(([x, z, yaw, pitch, dist, hours]) => { const e = window.__eu; e.dn.set(hours, false); e.car.x = x; e.car.z = z; e.car.v = 0; e.setView('air'); Object.assign(e.orbit, { yaw, pitch, dist }); }, [x, z, yaw, pitch, dist, hours]);
    await w(800); await p.waitForFunction(() => window.__eu.idle(), { timeout: 90000 }); await w(1200); await p.screenshot({ path: path.join(out, name + '.png') });
  };
  const term = await ev(() => { const s = window.__eu.airport.stats(); return s; });
  const park = await ev(() => { const A = window.__eu.airport; return A.land.thr; });
  // Zeitraffer: 600 s Verkehr in 0,1-s-Schritten, Phasen mitschreiben
  const seen = await ev(() => { const A = window.__eu.airport, ph = new Set(); let maxY = 0, t = 0; for (let i = 0; i < 6000; i++) { t += 0.1; A.update(0.1, 0, t); for (const P of A.planes) { ph.add(P.phase); if (/tko/.test(P.phase)) maxY = Math.max(maxY, P.y); } } return { ph: [...ph], maxY: Math.round(maxY), parked: A.stats().parked }; });
  ok('Landung: Anflug, Ausrollen, Rollen zur Parkposition', ['app', 'roll', 'taxi-in'].every((k) => seen.ph.includes(k)), seen.ph);
  ok('Start: Zurückschieben, Rollen, Aufstellen, Startlauf', ['push', 'taxi-out', 'lineup', 'tko'].every((k) => seen.ph.includes(k)), seen.ph);
  ok('Flugzeug hebt ab und steigt', seen.maxY > 100, seen.maxY);
  // frisches Flugzeug im Endanflug zeigen
  const P = await ev(() => { const A = window.__eu.airport, P = A.spawnArrival(-700); return P ? [Math.round(P.x), Math.round(P.z)] : null; });
  await ev(() => { const A = window.__eu.airport; for (let i = 0; i < 3; i++) A.update(0.1, 0, i); });
  const pp = await ev(() => { const A = window.__eu.airport, P = A.planes[A.planes.length - 1]; return [P.x, P.z, P.y]; });
  ok('Flugzeug im Anflug in der Luft', pp[2] > 10, pp);
  await shot('1-anflug', pp[0], pp[1], 2.6, 0.12, 120);
  const sp = await ev(() => { const s = window.__eu.airport; return null; });
  await shot('2-vorfeld', -560, 160, 0.9, 0.45, 420);
  await shot('3-bahn', park[0], park[1], 0.4, 0.35, 380);
  const wd = await ev(() => { const s = window.__eu.airport.stands.find((s) => s.occ && s.type === 'wide') || window.__eu.airport.stands.find((s) => s.occ); return [s.x, s.z, s.h]; });
  await shot('5-nah', wd[0], wd[1], wd[2] + 2.3, 0.22, 75);
  await shot('4-nacht', -560, 160, 0.9, 0.3, 700, 22.5);
  console.log('    fps', await ev(() => window.__eu.fps()));
  ok('keine Konsolenfehler', errors.length === 0, errors.slice(0, 3));
} finally { await browser.close(); server.close(); }
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
