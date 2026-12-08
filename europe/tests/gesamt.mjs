// Zusammengeführte Karte Düsseldorf (Mitte + Naht + Süd): Laden, Wahrzeichen, Route über die Naht, Rhein, Bilder. node tests/gesamt.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), puppeteer = require('puppeteer-core');
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'shots-gesamt'); fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
const server = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep) || q.url === '/') f = path.join(root, 'index.html'); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); } }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--ignore-gpu-blocklist'] });
let pass = 0, fail = 0; const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); } };
try {
  const p = await browser.newPage(), errors = []; p.on('pageerror', (e) => errors.push(String(e).slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/wikimedia|net::/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.setViewport({ width: 1280, height: 720 }); await p.goto(base + '?test&city=duesseldorf-gesamt', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => window.__eu && !document.getElementById('boot'), { timeout: 120000 });
  const w = (ms) => new Promise((r) => setTimeout(r, ms)), ev = (f, a) => p.evaluate(f, a);
  ok('Karte geladen, 56 Sehenswürdigkeiten', await ev(() => window.__eu.navi.sights.length) >= 50, await ev(() => window.__eu.navi.sights.length));
  ok('5 Detailmodelle', await ev(() => window.__eu.landmarks().length === 5), await ev(() => window.__eu.landmarks()));
  const r = await ev(() => { const S = window.__eu.navi.sights, a = S.find((g) => /Marktplatz & Rathaus/.test(g.name)), b = S.find((g) => g.name === 'Schloss Benrath'); const R = window.__eu.navi.route(a.x, a.z, b.x, b.z); return R ? { len: Math.round(R.len), luft: Math.round(Math.hypot(a.x - b.x, a.z - b.z)), names: [...new Set(R.names)].filter(Boolean).slice(0, 40) } : null; });
  console.log('    Route Altstadt -> Schloss Benrath:', r && r.len + ' m (Luftlinie ' + r.luft + ' m)');
  ok('Route von der Altstadt nach Schloss Benrath über die Naht', r && r.len > r.luft && r.len < r.luft * 1.8, r);
  ok('Rhein-Fahrrinne über ganze Karte', await ev(() => { const P = window.__eu.tours.rhinePath(); return P && P.len; }) > 15000, await ev(() => { const P = window.__eu.tours.rhinePath(); return P && Math.round(P.len); }));
  const out2 = path.join(out); const spots = [['naht-west', -1647, -1051], ['naht-mitte', -599, -1019], ['benrath', 3143, 3093], ['altstadt', -3505, -4343]];
  for (const [n, x, z] of spots) { await ev(([x, z]) => { const e = window.__eu; e.car.x = x; e.car.z = z; e.car.v = 0; e.setView('air'); Object.assign(e.orbit, { yaw: 0.4, pitch: 0.75, dist: 600 }); }, [x, z]); for (let i = 0; i < 40 && !(await ev(() => window.__eu.idle())); i++) await w(1000); await w(1500); await p.screenshot({ path: path.join(out2, n + '.png') }); }
  const fps = await ev(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res(n / 3); }; requestAnimationFrame(f); }));
  console.log('    fps', fps.toFixed(1), 'Kacheln geladen', await ev(() => window.__eu.loaded()));
  ok('keine Konsolenfehler', errors.length === 0, errors.slice(0, 3));
} finally { await browser.close(); server.close(); }
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
