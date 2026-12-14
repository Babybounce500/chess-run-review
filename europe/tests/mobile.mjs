// Mobil-Test: mehrere Geräte (Touch), alle Karten, Fahren per Stick, Rheinfunk komplett per Antippen.
// Prüft: nichts ragt aus dem Bild, wichtige Bedienelemente überlappen nicht, Dialoge/Menüs passen, Knöpfe groß genug.
// node tests/mobile.mjs   ·   BASE=https://…/europe/ node tests/mobile.mjs (live)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), puppeteer = require('puppeteer-core');
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'shots-mobile'); fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
const server = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep) || q.url === '/') f = path.join(root, 'index.html'); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = process.env.BASE || 'http://127.0.0.1:' + server.address().port + '/';
console.log('  Ziel: ' + (process.env.BASE ? 'LIVE ' + base : 'lokal'));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--ignore-gpu-blocklist'], protocolTimeout: 240000 });
let pass = 0, fail = 0; const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); } };
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const DEV = {
  'android-klein': { width: 360, height: 740, deviceScaleFactor: 2 },
  iphone: { width: 390, height: 844, deviceScaleFactor: 3 },
  quer: { width: 844, height: 390, deviceScaleFactor: 3, isLandscape: true },
  tablet: { width: 820, height: 1180, deviceScaleFactor: 2 }
};
// Bedienelemente, die sich nicht gegenseitig verdecken dürfen
const UI = ['cities', 'street', 'speed', 'navbtn', 'garbtn', 'timebtn', 'minimap', 'stick', 'gas', 'brake', 'hand', 'cam', 'full', 'rfm-pause', 'rf-hud', 'rf-act', 'navcard'];
async function layout(p) {
  return p.evaluate((UI) => {
    const vis = (e) => { if (!e) return null; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || e.closest('[hidden]')) return null; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 ? r : null; };
    const R = {}; for (const id of UI) { const r = vis(document.getElementById(id)); if (r) R[id] = r; }
    const outside = Object.entries(R).filter(([, r]) => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1).map(([k]) => k);
    const over = []; const ks = Object.keys(R);
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) { const a = R[ks[i]], b = R[ks[j]], ix = Math.min(a.right, b.right) - Math.max(a.left, b.left), iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (ix > 4 && iy > 4) over.push(ks[i] + '/' + ks[j]); }
    return { outside, over, scrollX: document.documentElement.scrollWidth - innerWidth, shown: ks };
  }, UI);
}
async function open(dev, q) {
  const p = await browser.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(String(e).slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/wikimedia|net::|favicon/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.setViewport({ ...DEV[dev], isMobile: true, hasTouch: true });
  await p.goto(base + '?test&' + q, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await p.waitForFunction(() => window.__eu && !document.getElementById('boot'), { timeout: 180000 });
  await p.waitForFunction(() => window.__eu.idle(), { timeout: 120000 }).catch(() => {});
  return { p, errors };
}
const center = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
async function tap(p, sel) { const c = await center(p, sel); if (!c) return false; await p.touchscreen.tap(c[0], c[1]); return true; }
// Stick ziehen (Touch): dx/dy in Bildpunkten vom Mittelpunkt, Dauer ms
async function stick(p, dx, dy, ms) { const c = await center(p, '#stick'); await p.touchscreen.touchStart(c[0], c[1]); await p.touchscreen.touchMove(c[0] + dx, c[1] + dy); await w(ms); await p.touchscreen.touchEnd(); }
// Pedal halten (Touch)
async function hold(p, sel, ms) { const c = await center(p, sel); await p.touchscreen.touchStart(c[0], c[1]); await w(ms); await p.touchscreen.touchEnd(); }
const fits = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return 'fehlt'; const r = e.getBoundingClientRect(); return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 ? true : [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom), innerWidth, innerHeight]; }, sel);

try {
  // 1) Freie Fahrt: alle Karten auf dem iPhone, Düsseldorf zusätzlich auf allen Geräten
  const RUNS = [['iphone', 'koeln'], ['iphone', 'duesseldorf'], ['iphone', 'duesseldorf-sued'], ['iphone', 'duesseldorf-nord'], ['iphone', 'duesseldorf-ost'], ['android-klein', 'duesseldorf'], ['quer', 'duesseldorf'], ['tablet', 'koeln']];
  for (const [dev, city] of RUNS) {
    const tag = dev + ' ' + city, { p, errors } = await open(dev, 'city=' + city);
    const L = await layout(p);
    ok(tag + ': nichts ragt heraus', !L.outside.length && L.scrollX <= 1, L);
    ok(tag + ': Bedienelemente überlappen nicht', !L.over.length, L.over);
    ok(tag + ': Schieber und Pedale da', ['stick', 'gas', 'brake', 'hand'].every((k) => L.shown.includes(k)), L.shown);
    await hold(p, '#gas', 2500);
    const v = await p.evaluate(() => Math.abs(window.__eu.car.v));
    ok(tag + ': fährt per Gaspedal', v > 2, v);
    // Lenken mit dem Schieber: halb = sanfter Einschlag, ganz = stärker, loslassen = gerade
    const lenk = async (dx) => { const c = await center(p, '#stick'); await p.evaluate(() => { window.__eu.car.v = 0; window.__eu.car.steer = 0; }); await p.touchscreen.touchStart(c[0], c[1]); await p.touchscreen.touchMove(c[0] + dx, c[1]); await w(900); const s = await p.evaluate(() => window.__eu.car.steer); await p.touchscreen.touchEnd(); await w(900); return [s, await p.evaluate(() => window.__eu.car.steer)]; };
    const halb = await lenk(34), ganz = await lenk(90);
    ok(tag + ': Schieber lenkt analog nach rechts', halb[0] < -0.02 && ganz[0] < halb[0] - 0.08 && Math.abs(ganz[1]) < 0.05, { halb, ganz });
    await p.screenshot({ path: path.join(out, dev + '-' + city + '.png') });
    // Navi-Panel und Garage passen ins Bild
    if (await tap(p, '#navbtn')) { await w(400); ok(tag + ': Navi-Panel passt', (await fits(p, '#navbox')) === true, await fits(p, '#navbox')); await p.screenshot({ path: path.join(out, dev + '-' + city + '-navi.png') }); await tap(p, '#navclose'); await w(300); }
    if (await tap(p, '#garbtn')) { await w(400); ok(tag + ': Garage passt', (await fits(p, '#garbox')) === true, await fits(p, '#garbox')); await tap(p, '#garclose'); await w(300); }
    // Stadtplan über das Radar
    await tap(p, '#minimap'); await w(500);
    ok(tag + ': Radar antippen öffnet Stadtplan', await p.evaluate(() => !document.getElementById('citymap').hidden));
    await p.screenshot({ path: path.join(out, dev + '-' + city + '-stadtplan.png') });
    await tap(p, '#citymap .cm-x'); await w(300);
    ok(tag + ': keine Fehler', !errors.length, errors.slice(0, 3));
    await p.close();
  }

  // 2) Rheinfunk komplett per Touch auf jedem Gerät
  for (const dev of Object.keys(DEV)) {
    const tag = dev + ' Rheinfunk', { p, errors } = await open(dev, 'city=duesseldorf&spiel');
    ok(tag + ': Startmenü passt', (await fits(p, '#rfm .card')) === true, await fits(p, '#rfm .card'));
    await p.screenshot({ path: path.join(out, dev + '-spiel-0-menue.png') });
    await tap(p, '#rfm-play'); await w(900);
    // Dialogkarten per Antippen weiter
    let cards = 0; for (let i = 0; i < 10 && (await p.evaluate(() => !!window.__eu.game.card())); i++) { if (i === 0) { ok(tag + ': Dialogkarte passt', (await fits(p, '#rf-card > div')) === true, await fits(p, '#rf-card > div')); await p.screenshot({ path: path.join(out, dev + '-spiel-1-karte.png') }); } await tap(p, '#rf-card > div'); cards++; await w(250); }
    ok(tag + ': Karten per Antippen weiter', cards >= 1 && !(await p.evaluate(() => !!window.__eu.game.card())), cards);
    const L = await layout(p);
    ok(tag + ': nichts ragt heraus', !L.outside.length && L.scrollX <= 1, L);
    ok(tag + ': Bedienelemente überlappen nicht', !L.over.length, L.over);
    ok(tag + ': E-Knopf sichtbar', L.shown.includes('rf-act'), L.shown);
    await p.screenshot({ path: path.join(out, dev + '-spiel-2-fahrt.png') });
    // Aussteigen per E-Knopf, laufen per Stick, wieder einsteigen
    await p.evaluate(() => { window.__eu.car.v = 0; }); await w(200);
    await tap(p, '#rf-act'); await w(500);
    ok(tag + ': aussteigen per Knopf', await p.evaluate(() => window.__eu.game.onFoot()));
    const p0 = await p.evaluate(() => { const P = window.__eu.game.walkerP(); return [P.x, P.z]; });
    await stick(p, 0, -60, 1500);
    const p1 = await p.evaluate(() => { const P = window.__eu.game.walkerP(); return [P.x, P.z]; });
    ok(tag + ': laufen per Stick', Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 1, [p0, p1]);
    await p.screenshot({ path: path.join(out, dev + '-spiel-3-zufuss.png') });
    await p.evaluate(() => { const g = window.__eu.game, P = g.walkerP(), c = g.parked(); P.x = c.x + 1.5; P.z = c.z; }); await w(400);
    await tap(p, '#rf-act'); await w(500);
    ok(tag + ': einsteigen per Knopf', !(await p.evaluate(() => window.__eu.game.onFoot())));
    // Quiz/Auswahl: Knöpfe groß genug und lesbar
    await p.evaluate(() => { window.__eu.game.choice('Wie fährst du?', ['Mit Navi (×1,0)', 'Ohne Navi – Ortskunde (×1,5)']); }); await w(500);
    const qb = await p.evaluate(() => [...document.querySelectorAll('#rf-card .opts button')].map((b) => { const r = b.getBoundingClientRect(); return { h: Math.round(r.height), in: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, c: getComputedStyle(b).color }; }));
    ok(tag + ': Antwortknöpfe passen, ≥ 40 px, dunkle Schrift', qb.length >= 2 && qb.every((b) => b.in && b.h >= 40 && b.c === 'rgb(34, 28, 20)'), qb);
    await p.screenshot({ path: path.join(out, dev + '-spiel-4-auswahl.png') });
    await tap(p, '#rf-card .opts button'); await w(500);
    // Pause, Aufträge, Kladde
    await tap(p, '#rfm-pause'); await w(400);
    ok(tag + ': Pausemenü passt', (await fits(p, '#rfm .card')) === true, await fits(p, '#rfm .card'));
    await p.screenshot({ path: path.join(out, dev + '-spiel-5-pause.png') });
    const tb = await p.evaluate(() => { const b = [...document.querySelectorAll('#rfm button')].find((x) => /Aufträge/.test(x.textContent)); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    if (tb) { await p.touchscreen.tap(tb[0], tb[1]); await w(400); ok(tag + ': Aufträge passen', (await fits(p, '#rfm .card')) === true, await fits(p, '#rfm .card')); await p.screenshot({ path: path.join(out, dev + '-spiel-6-auftraege.png') }); }
    await p.evaluate(() => window.__eu.menu.resume()); await w(300);
    await p.evaluate(() => window.__eu.game.kladde()); await w(400);
    ok(tag + ': Kladde passt', (await fits(p, '#rf-kl canvas')) === true && (await fits(p, '#rf-kl aside')) === true, [await fits(p, '#rf-kl canvas'), await fits(p, '#rf-kl aside')]);
    await p.screenshot({ path: path.join(out, dev + '-spiel-7-kladde.png') }); await tap(p, '#rf-kl'); await w(300);
    // Stadtplan per Radar, auch im Spiel
    await tap(p, '#minimap'); await w(500);
    ok(tag + ': Stadtplan im Spiel', await p.evaluate(() => !document.getElementById('citymap').hidden));
    await tap(p, '#citymap .cm-x'); await w(300);
    ok(tag + ': keine Fehler', !errors.length, errors.slice(0, 3));
    await p.close();
  }
} finally { await browser.close(); server.close(); }
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
