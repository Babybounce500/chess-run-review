// Altstadt-Tour zu Fuß: Direktlink, Stationen mit Text (DE/EN), Fakt, Originalbild, Bildnachweis, Weg als Linie, Handyformat.
// node tests/altstadt.mjs   ·   BASE=https://…/europe/ node tests/altstadt.mjs (live)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), puppeteer = require('puppeteer-core');
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'shots-altstadt'); fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
const server = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep) || q.url === '/') f = path.join(root, 'index.html'); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = process.env.BASE || 'http://127.0.0.1:' + server.address().port + '/';
console.log('  Ziel: ' + (process.env.BASE ? 'LIVE ' + base : 'lokal'));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--ignore-gpu-blocklist'], protocolTimeout: 240000 });
let pass = 0, fail = 0; const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); } };
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const T = JSON.parse(fs.readFileSync(path.join(root, 'data/duesseldorf/altstadt-tour.json'), 'utf8'));
try {
  // Daten: Stationen, beide Sprachen, Bilder mit Nachweis
  ok('Tourdaten: ' + T.stations.length + ' Stationen mit DE/EN, Bild und Nachweis', T.stations.length >= 14 && T.stations.filter((s) => s.img && s.credit).length >= 8 && T.stations.every((s) => s.title.de && s.title.en && s.text.de && s.text.en && (!s.img || (/^https:\/\/upload\.wikimedia\.org\//.test(s.img) && s.credit)) && Number.isFinite(s.x)), T.stations.filter((s) => !(s.img && s.credit)).map((s) => s.id));
  { const ids = T.stations.map((s) => s.id), ix = (id) => ids.indexOf(id), S = (id) => T.stations[ix(id)];
    ok('Reihenfolge Ende: Mutter Ey -> Neanderkirche -> Brauhaus (kein Umweg zu St. Andreas)', ix('mutter-ey-kunsthalle') > 0 && ix('neanderkirche') === ix('mutter-ey-kunsthalle') + 1 && ix('brauhaus-biergarten') === ids.length - 1 && ix('st-andreas') < 0, ids);
    ok('Carsch-Haus: Standpunkt auf der geraden Straße Richtung Flinger Straße (nicht links)', S('carsch-haus').x < -220 && Math.abs(S('carsch-haus').z - -62) < 6, [S('carsch-haus').x, S('carsch-haus').z]);
    ok('Haus des Karnevals: Standpunkt in der Gasse östlich des Hauses', Math.abs(S('haus-des-karnevals').x - -533) < 4 && Math.abs(S('haus-des-karnevals').z - -64) < 6);
    ok('Station Burgplatz und Gespräche je Weg vorhanden', ix('burgplatz-schlossturm') > 0 && T.stations.every((s, i) => i === 0 || (s.talk && s.talk.length)), T.stations.filter((s, i) => i && !(s.talk && s.talk.length)).map((s) => s.id));
    { const lines = T.stations.flatMap((s) => s.talk || []), need = ['de', 'en'].flatMap((l) => lines.map((q) => path.join(root, 'audio/vo', l, q.vo + '.mp3'))), miss = need.filter((f) => !fs.existsSync(f) || fs.statSync(f).size < 2000);
      ok('Gespräche: ' + lines.length + ' Zeilen, jede mit Sprecher-Audio in DE und EN', lines.length >= 70 && lines.every((q) => q.vo) && !miss.length, miss.slice(0, 5)); }
    ok('lange Wege haben Gespräch (mindestens eine Zeile je 60 m)', T.stations.every((s, i) => i === 0 || (s.talk || []).length >= Math.min(2, Math.floor((T.stS[i] - T.stS[i - 1]) / 60))), T.stations.filter((s, i) => i && (s.talk || []).length < Math.floor((T.stS[i] - T.stS[i - 1]) / 60)).map((s) => s.id));
    ok('Fußweg ohne Hausdurchquerung', !T.cuts || T.cuts.length === 0, T.cuts); }
  for (const [mode, vp] of [['desktop', { width: 1280, height: 720 }], ['handy', { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
    const p = await browser.newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(String(e).slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/wikimedia|net::|favicon/.test(m.text())) errors.push(m.text().slice(0, 200)); });
    await p.setViewport(vp);
    await p.goto(base + '?test&city=duesseldorf&tour=altstadt', { waitUntil: 'domcontentloaded', timeout: 180000 });
    await p.waitForFunction(() => window.__eu && window.__eu.tours && window.__eu.tours.T.active === 'walk', { timeout: 180000 });
    await w(1500);
    const s0 = await p.evaluate(() => ({ step: document.getElementById('tourstep').textContent, name: document.getElementById('tourname').textContent, desc: document.getElementById('tourdesc').textContent, img: (document.querySelector('#tourimg img') || {}).src, credit: document.getElementById('tourcredit').textContent, line: !!window.__eu.tours.W.line, car: document.querySelector('#gl') && true }));
    ok(mode + ': Direktlink startet die Tour, Station 1 mit Text und Bild', /Station 1/.test(s0.step) && s0.desc.length > 100 && /wikimedia/.test(s0.img || '') && /📷/.test(s0.credit), s0);
    ok(mode + ': Weg als Linie am Boden', s0.line);
    { const names = await p.evaluate(() => window.__eu.altstadt().map((b) => b[0])); for (const n of ['Torbauten', 'Radschlägerbrunnen', 'Stadterhebungsmonument', 'Schwanenbrunnen', 'Gießerjunge', 'Carsch-Haus', 'Pegeluhr', 'Haus des Karnevals', 'Biergarten']) ok(mode + ': Modell ' + n, names.includes(n), names); }
    await p.screenshot({ path: path.join(out, mode + '-1-start.png') });
    // Sprache umschalten
    await p.click('#tourlang'); await w(300);
    const en = await p.evaluate(() => [document.getElementById('tourstep').textContent, document.getElementById('tourdesc').textContent.slice(0, 60)]);
    ok(mode + ': Englisch umschaltbar', /Stop 1/.test(en[0]) && en[1] !== s0.desc.slice(0, 60), en);
    await p.click('#tourlang'); await w(200);
    // Losgehen: Figur läuft, Auto ist versteckt
    const a0 = await p.evaluate(() => [window.__eu.car.x, window.__eu.car.z]);
    await p.evaluate(() => window.__eu.tours.next()); await w(3000);
    const a1 = await p.evaluate(() => ({ p: [window.__eu.car.x, window.__eu.car.z], v: window.__eu.car.v, fig: window.__eu.tours.W.fig.group.visible }));
    ok(mode + ': Daniel läuft los', Math.hypot(a1.p[0] - a0[0], a1.p[1] - a0[1]) > 2 && a1.fig, { a0, a1 });
    await p.screenshot({ path: path.join(out, mode + '-2-laufen.png') });
    { await w(2500); const sw = await p.evaluate(async () => { const G = window.__eu.tours.G, out = G.figs.map(() => []); for (let i = 0; i < 14; i++) { G.figs.forEach((g, j) => out[j].push(g.fig.rig.legs[0].a.rotation.x)); await new Promise((r) => setTimeout(r, 120)); } return out.map((a) => Math.max(...a) - Math.min(...a)); });
      ok(mode + ': Reisegruppe macht Schritte (Beinschwung)', sw.length >= 4 && sw.every((d) => d > 0.25), sw); }
    // Alle Stationen durchgehen
    const seen = [0];
    for (let i = 0; i < T.stations.length * 2 + 4; i++) {
      const st = await p.evaluate(() => ({ cur: window.__eu.tours.W.cur, active: window.__eu.tours.T.active, end: window.__eu.tours.W.atEnd }));
      if (!st.active) break; if (st.cur >= 0 && !seen.includes(st.cur)) { seen.push(st.cur); if (st.cur === 6) await p.screenshot({ path: path.join(out, mode + '-3-station7.png') }); }
      if (st.end) { ok(mode + ': Abschluss-Text', (await p.evaluate(() => document.getElementById('tourdesc').textContent.length)) > 40); break; }
      await p.evaluate(() => window.__eu.tours.next()); await w(400);
    }
    ok(mode + ': alle Stationen besucht', seen.length === T.stations.length, seen);
    // Bild einer Station wirklich geladen
    const loaded = await p.evaluate(() => new Promise((res) => { const i = document.querySelector('#tourimg img'); if (!i) return res(null); if (i.complete) return res(i.naturalWidth); i.onload = () => res(i.naturalWidth); i.onerror = () => res(0); setTimeout(() => res(i.naturalWidth), 8000); }));
    if (loaded !== null) ok(mode + ': Originalbild lädt', loaded > 100, loaded);
    if (mode === 'handy') ok('handy: Tourkarte passt ins Bild', await p.evaluate(() => { const r = document.getElementById('tourcard').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }));
    await p.evaluate(() => window.__eu.tours.next()); await w(500);
    ok(mode + ': Tour endet, Auto wieder da', await p.evaluate(() => !window.__eu.tours.T.active && !window.__eu.tours.W.line));
    ok(mode + ': keine Fehler', !errors.length, errors.slice(0, 3));
    await p.close();
  }
} finally { await browser.close(); server.close(); }
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
