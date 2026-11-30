// Browser-Test ohne Fenster: echte Tasten und Finger, Bildschirmgrößen, ganzer Lauf, Leistung, offline.
//   NODE_PATH=.../node_modules node tests/browser-test.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { server } from '../server.js';
const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');
const ROOT = path.resolve(import.meta.dirname, '..'), SHOTS = path.join(ROOT, 'tests', 'shots'), LOCK = path.resolve(ROOT, '..', '.browser-test-lock');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0, locked = false;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x === undefined ? '' : '  -> ' + JSON.stringify(x).slice(0, 500))); } };
for (let i = 0; ; i++) { try { fs.mkdirSync(LOCK); locked = true; break; } catch (e) { if (i > 180) throw new Error('Testsperre belegt: ' + LOCK); await sleep(5000); } }
process.on('exit', () => { if (locked) { try { fs.rmdirSync(LOCK); } catch (e) { /* weg */ } } });
fs.mkdirSync(SHOTS, { recursive: true });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const sockets = new Set(); server.on('connection', (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); });
const base = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 120000, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
async function open(vp, query = '?test') {
  const ctx = await browser.createBrowserContext(), p = await ctx.newPage(); p.ctx = ctx; p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warn') p.errors.push(m.text()); });
  p.on('response', (r) => { if (r.status() >= 400) p.errors.push(r.status() + ' ' + r.url()); });
  p.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(base)) p.errors.push('fremd: ' + r.url()); });
  await p.setViewport(vp); await p.goto(base + query, { waitUntil: 'load' }); await p.waitForFunction(() => document.body.classList.contains('ready'), { timeout: 60000 });
  return p;
}
const st = (p) => p.evaluate(() => window.__game.state());
const shot = (p, n) => p.screenshot({ path: path.join(SHOTS, n + '.png') });
const until = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await sleep(50); } return false; };
const clean = (p, n) => ok(n + ': keine Fehler, keine fehlenden oder fremden Dateien', !p.errors.length, p.errors.slice(0, 5));
const place = (p, extra) => p.evaluate((e) => window.__game.place(e), extra);
try {
  console.log('Desktop und Tastatur');
  const p = await open({ width: 1280, height: 720 });
  await sleep(600); await shot(p, '01-start');
  await p.click('#btnTraining'); await sleep(700); await shot(p, '02-training');
  ok('Training startet mit Hinweis', (await p.evaluate(() => window.__game.screen())) === 'play' && /1\/9/.test(await p.$eval('#lesson', (e) => e.textContent)));
  const x0 = (await st(p)).p.x; await p.keyboard.down('ArrowRight'); await sleep(900); await p.keyboard.up('ArrowRight'); ok('Pfeil rechts schiebt an', (await st(p)).p.x > x0 + 2, [(await st(p)).p.x, x0]);
  await place(p, { x: 8, y: 0, v: 4, state: 'ground' }); await p.keyboard.down('Space'); await sleep(350); await p.keyboard.up('Space');
  ok('Leertaste halten und loslassen: Sprung', await until(async () => (await st(p)).p.state === 'air', 2000));
  await p.evaluate(() => window.__game.freeze(true)); await p.keyboard.press('KeyJ'); await p.evaluate(() => window.__game.step(12)); await sleep(120); await shot(p, '03-flip'); await p.evaluate(() => window.__game.step(20)); ok('J: Flip in der Luft', (await st(p)).stats.flips === 1, (await st(p)).stats); await p.evaluate(() => window.__game.freeze(false));
  await until(async () => (await st(p)).p.state !== 'air');
  await place(p, { x: 15, y: 0, v: -10.5, state: 'ground' }); await p.evaluate(() => window.__game.set({ combo: { items: [], grace: 0 } }));
  ok('Hohe Rampe: abheben', await until(async () => (await st(p)).p.state === 'air', 4000));
  await p.keyboard.down('KeyK'); await sleep(330); await p.evaluate(() => window.__game.freeze(true)); await shot(p, '04-rampe-grab'); await p.keyboard.up('KeyK'); await p.evaluate(() => window.__game.freeze(false)); await until(async () => (await st(p)).p.state !== 'air');
  ok('K: Grab gestanden', (await st(p)).stats.grabs >= 1 && (await st(p)).p.state === 'ground', (await st(p)).p);
  await place(p, { x: 43, y: 1.7, v: 7, vx: 7, vy: 0, state: 'air', air: 0.3, flip: null, grab: null, rot: 0 }); await p.keyboard.down('KeyL');
  ok('L halten: Grind auf der langen Stange', await until(async () => (await st(p)).p.state === 'grind', 2000), (await st(p)).p); await p.evaluate(() => window.__game.freeze(true)); await sleep(150); await shot(p, '05-grind'); ok('Balanceanzeige sichtbar', await p.$eval('#balance', (e) => !e.hidden), (await st(p)).p.state); await p.evaluate(() => window.__game.freeze(false)); await p.keyboard.up('KeyL'); await sleep(200);
  await place(p, { x: 8, y: 0, v: 7, state: 'ground', rail: -1, bal: 0, balV: 0 }); await p.keyboard.press('KeyL'); ok('L am Boden: Manual', await until(async () => (await st(p)).p.state === 'manual', 1500), (await st(p)).p.state); await sleep(150); await shot(p, '06-manual');
  await place(p, { x: 33.5, y: 0.7, v: 9, state: 'ground' }); await sleep(300); await shot(p, '07-dachsprung');
  await place(p, { x: 23, y: 1.1, v: 5, state: 'ground' }); await sleep(400); await shot(p, '08-funbox');
  await p.keyboard.press('Escape'); await sleep(200); const t1 = (await st(p)).tick; await sleep(400); ok('Esc pausiert', (await p.evaluate(() => window.__game.screen())) === 'menu' && (await st(p)).tick === t1); await shot(p, '09-pause');
  await p.click('#btnHome'); await sleep(200);
  console.log('Anleitung und Menü per Tastatur');
  await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => document.body.classList.contains('ready'));
  for (let k = 0; k < 14 && !(await p.evaluate(() => document.activeElement.tagName === "SUMMARY" && document.activeElement.textContent.startsWith("Steuerung"))); k++) await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await sleep(300);
  ok('Pfeiltasten und Enter öffnen die Anleitung', await p.$eval('#helpStartBox', (e) => e.open), await p.evaluate(() => document.activeElement.textContent));
  const help = await p.$eval('#helpStart', (e) => e.textContent); ok('Anleitung nennt Grinden, alle Tricks und Kombos', ['So grindest du', 'Nosegrind', 'Manual', 'Boden-Dreier', 'Stangenkette'].every((w) => help.includes(w)), help.slice(0, 200)); await shot(p, '11-anleitung');
  await p.click('#btnTraining'); await sleep(300); await p.evaluate(() => window.__game.freeze(true)); await place(p, { x: 41, y: 0, v: 5, state: 'ground' }); ok('Hinweis vor der Stange', await until(() => p.$eval('#cue', (e) => !e.hidden && /Stange voraus/.test(e.textContent)), 2000)); await shot(p, '12-hinweis'); await p.evaluate(() => window.__game.freeze(false));
  await p.keyboard.press('Escape'); await sleep(200); await p.click('#btnHome'); await sleep(200);
  console.log('Ganzer Wertungslauf');
  await p.click('#btnRun'); await sleep(300);
  await p.evaluate(() => { window.__game.freeze(true); window.__game.input({ x: 1 }); window.__game.step(90); window.__game.input({ jump: true }); window.__game.step(20); window.__game.input({}); window.__game.step(2); window.__game.input({ flip: true }); window.__game.step(1); window.__game.input({}); window.__game.step(7000); window.__game.freeze(false); });
  ok('Lauf endet mit Ergebnis', await until(async () => (await p.evaluate(() => window.__game.screen())) === 'result', 8000), (await st(p)).time);
  await sleep(300); await shot(p, '10-ergebnis');
  const score = (await st(p)).score; ok('Bestwert gespeichert', score > 0 && (await p.evaluate(() => Number(localStorage.getItem('kf_best_dachviertel')))) === score, score);
  await p.click('#btnAgain'); await sleep(300); ok('Noch einmal: frischer Lauf', (await st(p)).score === 0 && (await st(p)).time > 88);
  await p.evaluate(() => window.__game.input(null));
  console.log('Leistung');
  await place(p, { x: 30, y: 0, v: 8 }); await p.keyboard.down('ArrowRight');
  const fps = await p.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); (function f() { n++; if (performance.now() - t0 < 5000) requestAnimationFrame(f); else res(n / ((performance.now() - t0) / 1000)); })(); }));
  await p.keyboard.up('ArrowRight'); const info = await p.evaluate(() => window.__game.view()); console.log('    ' + fps.toFixed(1) + ' Bilder/s, ' + info.calls + ' Zeichenaufrufe, ' + info.triangles + ' Dreiecke, ' + info.width + 'x' + info.height);
  ok('Mindestens 45 Bilder/s bei 1280x720', fps >= 45, fps);
  clean(p, 'Desktop'); await p.ctx.close();

  console.log('Bildschirmgrößen und Finger');
  for (const [w, h, touch] of [[320, 568, true], [390, 844, true], [844, 390, true], [768, 1024, true], [1920, 1080, false]]) {
    const name = w + 'x' + h, q = await open({ width: w, height: h, hasTouch: touch, isMobile: touch });
    const inside = (sel) => q.$eval(sel, (e) => { e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return r.left >= -0.5 && r.top >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && r.height >= 43; });
    ok(name + ': Startknöpfe erreichbar', (await inside('#btnRun')) && (await inside('#btnTraining'))); await shot(q, '20-start-' + name);
    await q.$eval('#btnTraining', (e) => e.scrollIntoView({ block: 'nearest' })); if (touch) await q.tap('#btnTraining'); else await q.click('#btnTraining'); await sleep(700);
    await q.evaluate(() => { window.__game.freeze(true); window.__game.input({ x: 1 }); window.__game.step(70); window.__game.input({ grind: true }); window.__game.step(2); window.__game.input({}); window.__game.step(10); window.__game.input(null); window.__game.freeze(false); }); await sleep(120);
    const boxes = await q.evaluate(() => ['#hud header .chip:nth-child(1)', '#hud header .chip:nth-child(2)', '#letters', '#btnMenu', '#lesson', '#combo', '#balance', '#stickBase', '#buttons'].map((s) => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { s, x: r.left, y: r.top, r: r.right, b: r.bottom }; }).filter(Boolean));
    const out = boxes.filter((b) => b.x < -0.5 || b.y < -0.5 || b.r > w + 0.5 || b.b > h + 0.5), over = [];
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => { if (a.x < b.r - 1 && a.r > b.x + 1 && a.y < b.b - 1 && a.b > b.y + 1) over.push(a.s + ' / ' + b.s); }));
    ok(name + ': nichts ragt hinaus oder überlappt', !out.length && !over.length, { out, over });
    const hidden = [];
    for (const [x, y, v] of [[1, 2.4, -3], [8, 0, 9], [23, 1.1, 6], [48, 0, -8], [58.5, 2.2, 3], [30, 4.5, 8]]) {
      await q.evaluate(() => window.__game.freeze(true)); await place(q, { x, y, v, vx: v, vy: 0, state: y > 3 ? 'air' : 'ground' }); await sleep(250);
      const at = await q.evaluate((x, y) => window.__game.project(x, y + 0.9), x, y);
      if (at.x < 16 || at.x > w - 16 || at.y < 50 || at.y > h - 20) hidden.push({ x, y, at });
    }
    ok(name + ': Fahrer überall im Bild', !hidden.length, hidden); await place(q, { x: 12, y: 0, v: 6, state: 'ground' }); await sleep(500); await shot(q, '21-spiel-' + name);
    ok(name + ': Fingerknöpfe ' + (touch ? 'da' : 'ausgeblendet'), (await q.$eval('#touch', (e) => getComputedStyle(e).display !== 'none')) === touch);
    if (touch) {
      await q.evaluate(() => { window.__game.freeze(false); }); await place(q, { x: 8, y: 0, v: 0, state: 'ground', charge: 0 });
      const mid = (s) => q.$eval(s, (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      const cdp = await q.createCDPSession(), t = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
      const s0 = await mid('#stickBase'), j = await mid('[data-key="jump"]');
      await t('touchStart', [[s0.x, s0.y, 1]]); await t('touchMove', [[s0.x + 55, s0.y, 1]]); await sleep(500);
      const moved = (await st(q)).p.v > 2;
      await t('touchStart', [[s0.x + 55, s0.y, 1], [j.x, j.y, 2]]); await sleep(300); await t('touchEnd', [[j.x, j.y, 2]]);
      const jumped = await until(async () => (await st(q)).p.state === 'air', 2000); await t('touchEnd', []);
      ok(name + ': Stick und Sprung mit zwei Fingern', moved && jumped, [moved, jumped, (await st(q)).p]);
    }
    await q.evaluate(() => document.getElementById('btnMenu').click()); await sleep(250); ok(name + ': Pausenmenü bedienbar', await inside('#btnRestart'));
    clean(q, name); await q.ctx.close();
  }
  console.log('Alle Parks');
  {
    const q = await open({ width: 1280, height: 720 });
    for (const id of ['hafen', 'gipfel', 'dachviertel', 'gipfel']) {
      await q.click(`[data-park="${id}"]`); ok(id + ': Park wird geladen', await until(async () => (await q.evaluate(() => !window.__game.loading() && window.__game.park())) === id && (await st(q)).park === id, 15000), await st(q).then((x) => x.park)); await sleep(500); await shot(q, '30-start-' + id);
    }
    for (const [id, spots] of [['hafen', [['kicker', 24.5, 3, 7, 'air'], ['spine', 36.4, 1, 7, 'ground'], ['treppe', 52.5, 2.1, 5, 'grind'], ['rampe', 6, 5, 0, 'air'], ['kran', 63, 0, 6, 'ground']]], ['gipfel', [['schanze', 19.5, 3.4, 8, 'air'], ['grat', 35, 4, 3, 'air'], ['box', 47, 2.2, 5, 'grind'], ['rampe', 82, 5.2, 0, 'air'], ['boden', 70, 0, 8, 'ground']]]]) {
      await q.evaluate(() => document.getElementById('btnHome').click()); await sleep(100); await q.click(`[data-park="${id}"]`); await until(async () => (await q.evaluate(() => !window.__game.loading())) && (await st(q)).park === id, 15000);
      await q.click('#btnRun'); await sleep(400);
      for (const [name, x, y, v, state] of spots) { await q.evaluate(() => window.__game.freeze(true)); const rails = state === 'grind'; await place(q, { x, y, v, vx: v, vy: 0, state, rail: rails ? 1 : -1, flip: null, grab: null, rot: 0, air: 0.4 }); if (rails) await q.evaluate((x) => { const s = window.__game.state(); }, x); if (rails) { await place(q, { state: 'air', y: y + 0.2 }); await q.evaluate(() => { window.__game.input({ grind: true }); window.__game.step(14); window.__game.input(null); }); } await sleep(500); await shot(q, '31-' + id + '-' + name); }
      await place(q, { x: 20, y: 0, v: 8, state: 'ground', rail: -1 }); await q.evaluate(() => window.__game.freeze(false)); await q.keyboard.down('ArrowRight');
      const f = await q.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); (function g() { n++; if (performance.now() - t0 < 4000) requestAnimationFrame(g); else res(n / ((performance.now() - t0) / 1000)); })(); })); await q.keyboard.up('ArrowRight');
      const i = await q.evaluate(() => window.__game.view()); console.log('    ' + id + ': ' + f.toFixed(1) + ' Bilder/s, ' + i.calls + ' Aufrufe, ' + i.triangles + ' Dreiecke'); ok(id + ': mindestens 45 Bilder/s', f >= 45, f);
    }
    clean(q, 'Parks'); await q.ctx.close();
    const m = await open({ width: 390, height: 844, hasTouch: true, isMobile: true }, '?test&park=gipfel'); ok('Handy: Parkwahl sichtbar und Snowboard-Anleitung', (await m.$eval('#helpStart', (e) => e.textContent)).includes('Backflip') && (await m.$$('[data-park]')).length === 3); await shot(m, '32-handy-gipfel'); await m.$eval('#btnTraining', (e) => e.scrollIntoView({ block: 'nearest' })); await m.tap('#btnTraining'); await sleep(800); await shot(m, '33-handy-gipfel-spiel'); clean(m, 'Handy Gipfel'); await m.ctx.close();
  }
  console.log('Karriere, Geist, Zeitlupe');
  {
    const q = await open({ width: 1280, height: 720 });
    const screen = () => q.evaluate(() => window.__game.screen()), car = () => q.evaluate(() => window.__game.career());
    const drive = (frames) => q.evaluate((frames) => { const g = window.__game; g.freeze(true); g.input({ x: 1 }); g.step(90); for (let k = 0; k < frames; k += 100) { g.input({ jump: true }); g.step(20); g.input({}); g.step(2); g.input({ flip: true }); g.step(1); g.input({}); g.step(70); g.input({ x: k % 800 < 400 ? 1 : -1 }); g.step(7); } g.input({}); g.step(900); g.input(null); g.freeze(false); }, frames);
    await q.click('#btnCareerOpen'); await sleep(300); await shot(q, '40-karriere');
    ok('Karriere: nur der erste Auftritt ist offen', (await q.$$eval('[data-event]', (l) => l.map((b) => b.disabled))).join() === 'false,true,true,true,true,true,true,true,true');
    await q.click('[data-event="d1"]'); await sleep(500); ok('Auftritt startet mit Zielanzeige', (await screen()) === 'play' && /Stern/.test(await q.$eval('#goalChip', (e) => e.textContent)), await q.$eval('#goalChip', (e) => e.textContent)); await shot(q, '41-auftritt');
    await drive(5400); ok('Auftritt endet mit Sternen und Funken', await until(async () => (await screen()) === 'result', 8000) && (await car()).credits > 0 && /Funken/.test(await q.$eval('#resCareer', (e) => e.textContent)), [await car(), await q.$eval('#resCareer', (e) => e.textContent)]); await shot(q, '42-auftritt-ergebnis');
    ok('Karriere zeichnet keinen Geist auf', (await q.evaluate(() => localStorage.getItem('kf_geist_dachviertel'))) === null);
    await q.click('#btnCareer'); await sleep(200); await q.evaluate(() => window.__game.grant(2000)); await q.click('[data-tab="shop"]'); await q.click('[data-upgrade="pop"]'); await q.click('[data-look="glut"]'); await q.click('[data-look="neon"]'); await sleep(200); await shot(q, '43-werkstatt');
    const c = await car(); ok('Werkstatt: kaufen und anlegen, gespeichert', c.upgrades.pop === 1 && c.outfit === 'glut' && c.deck === 'neon' && (await q.evaluate(() => JSON.parse(localStorage.getItem('kf_karriere')).outfit)) === 'glut', c);
    await q.click('[data-tab="events"]'); await q.evaluate(() => { const p = JSON.parse(localStorage.getItem('kf_karriere')); for (const id of ['d1','d2','d3','h1','h2','h3','g1','g2']) p.stars[id] = 1; localStorage.setItem('kf_karriere', JSON.stringify(p)); }); await q.reload({ waitUntil: 'load' }); await q.waitForFunction(() => document.body.classList.contains('ready'));
    await q.click('#btnCareerOpen'); await sleep(200); await q.$eval('[data-event="g3"]', (e) => e.scrollIntoView({ block: 'center' })); await q.click('[data-event="g3"]');
    ok('Finale lädt den Snowpark mit Richteranzeige', await until(async () => (await st(q)).park === 'gipfel' && (await screen()) === 'play' && /Nyra/.test(await q.$eval('#goalChip', (e) => e.textContent)), 15000) && (await st(q)).mods.pop === 1, await st(q).then((x) => [x.park, x.mods])); await sleep(500); await shot(q, '44-finale');
    await drive(5400); await until(async () => (await screen()) === 'result', 8000); ok('Finale zeigt die vier Richternoten', /Vielfalt/.test(await q.$eval('#resCareer', (e) => e.textContent)) && /Nyra/.test(await q.$eval('#resCareer', (e) => e.textContent))); await shot(q, '45-finale-ergebnis');
    await q.click('#btnResultHome'); await sleep(200); await q.click('[data-park="dachviertel"]'); await until(async () => !(await q.evaluate(() => window.__game.loading())) && (await st(q)).park === 'dachviertel', 15000);
    await q.click('#btnRun'); await sleep(200); ok('Erster Wertungslauf ohne Geist, ohne Werkstattwerte', (await q.evaluate(() => window.__game.ghost())) === null && (await st(q)).mods.pop === 0);
    await drive(5400); await until(async () => (await screen()) === 'result', 8000); const first = (await st(q)).score;
    ok('Bester Lauf wird als Geist gespeichert', first > 0 && (await q.evaluate(() => JSON.parse(localStorage.getItem('kf_geist_dachviertel')).score)) === first, first);
    await q.click('#btnAgain'); await sleep(1500); const g = await q.evaluate(() => window.__game.ghost()); ok('Zweiter Lauf: Geist fährt mit', !!g && g.score >= 0 && g.tick > 30 && /Geist/.test(await q.$eval('#goalChip', (e) => e.textContent)), g); await shot(q, '46-geist');
    await drive(5400); await until(async () => (await screen()) === 'result', 8000); ok('Der Geist erreicht genau die gespeicherte Punktzahl', (await q.evaluate(() => window.__game.ghost().score)) === first, [await q.evaluate(() => window.__game.ghost()), first]);
    await q.click('#btnAgain'); await sleep(300); await place(q, { x: 15, y: 0, v: -11, state: 'ground' }); await until(async () => (await st(q)).p.state === 'air', 4000);
    await q.keyboard.press('KeyJ'); ok('Großer Trick in der Höhe löst Zeitlupe aus', await until(async () => (await q.evaluate(() => window.__game.slow())) > 0, 3000)); await shot(q, '47-zeitlupe');
    await q.keyboard.press('Escape'); await q.click('#optSlow'); await q.click('#optGhost'); await q.click('#btnRestart'); await sleep(400); ok('Zeitlupe und Geist abschaltbar', (await q.evaluate(() => window.__game.ghost())) === null && (await q.evaluate(() => localStorage.getItem('kf_opt_zeitlupe'))) === 'false');
    clean(q, 'Karriere'); await q.ctx.close();
    const m = await open({ width: 390, height: 844, hasTouch: true, isMobile: true }); await m.$eval('#btnCareerOpen', (e) => e.scrollIntoView({ block: 'nearest' })); await m.tap('#btnCareerOpen'); await sleep(300); await shot(m, '48-karriere-handy');
    ok('Handy: Karriere passt in die Breite, Zurück erreichbar', await m.evaluate(() => document.querySelector('#career .card').getBoundingClientRect().right <= innerWidth + 0.5 && document.documentElement.scrollWidth <= innerWidth) && await m.$eval('#btnCareerBack', (e) => { e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return r.bottom <= innerHeight + 0.5 && r.top >= 0; })); clean(m, 'Karriere Handy'); await m.ctx.close();
  }
  console.log('Duell mit Freunden');
  {
    const drive = (q) => q.evaluate(() => { const g = window.__game; g.freeze(true); for (let k = 0; k < 5400; k += 200) { g.input({ x: Math.floor(k / 400) % 2 ? -1 : 1 }); g.step(60); g.input({ x: 1, jump: true }); g.step(20); g.input({}); g.step(3); g.input({ flip: true }); g.step(1); g.input({}); g.step(116); } g.input({}); g.step(900); g.input(null); g.freeze(false); });
    const result = (q) => until(async () => (await q.evaluate(() => window.__game.screen())) === 'result', 8000);
    const a = await open({ width: 1280, height: 720 }); await a.click('#btnRun'); await sleep(200); await drive(a); await result(a);
    const score = (await st(a)).score;
    await a.click('#duelName'); await a.keyboard.type('Paul P'); ok('Namensfeld: Tippen von P pausiert nichts', (await a.evaluate(() => window.__game.screen())) === 'result' && (await a.$eval('#duelName', (e) => e.value)) === 'Paul P');
    await a.click('#btnChallenge'); await until(() => a.$eval('#duelLink', (e) => !e.hidden && e.value.includes('#duell=KF')), 5000); const link = await a.$eval('#duelLink', (e) => e.value); await shot(a, '50-herausfordern');
    ok('Herausforderung erzeugt einen Link', score > 0 && link.startsWith(base) && link.length < 8000, [score, link.length]);
    const b = await open({ width: 390, height: 844, hasTouch: true, isMobile: true }, '?test' + link.slice(link.indexOf('#')));
    ok('Link öffnet die Einladung mit Name und Punkten', await until(() => b.$eval('#duelInvite', (e) => !e.hidden && /Paul P fordert dich heraus/.test(e.textContent)), 8000), await b.$eval('#duelError', (e) => e.textContent)); await shot(b, '51-einladung-handy');
    await b.$eval('#btnAccept', (e) => e.scrollIntoView({ block: 'nearest' })); await b.tap('#btnAccept'); await sleep(1500);
    const d = await b.evaluate(() => ({ d: window.__game.duel(), g: window.__game.ghost() })); ok('Duell läuft: gleicher Startwert, Geist des Freundes fährt', d.d && d.d.score === score && (await st(b)).seed === d.d.seed && d.g && d.g.tick > 20 && /Paul P/.test(await b.$eval('#goalChip', (e) => e.textContent)), d); await shot(b, '52-duell-handy');
    await b.evaluate(() => { window.__game.freeze(true); }); await b.$eval('#btnMenu', (e) => e.click()); await b.$eval('#btnRestart', (e) => e.click()); await sleep(100);
    await drive(b); await result(b); const mine = (await st(b)).score;
    ok('Gleiche Fahrweise ergibt Unentschieden, Geist trifft die Punktzahl', mine === score && /Unentschieden/.test(await b.$eval('#resDuel', (e) => e.textContent)) && (await b.evaluate(() => window.__game.ghost().score)) === score, [mine, score]); await shot(b, '53-duell-ergebnis');
    await b.$eval('#btnChallenge', (e) => e.scrollIntoView({ block: 'nearest' })); await b.tap('#btnChallenge'); ok('Antwort-Link lässt sich erzeugen', await until(() => b.$eval('#duelLink', (e) => !e.hidden && e.value.includes('#duell=KF')), 5000));
    const answer = await b.$eval('#duelLink', (e) => e.value);
    await a.click('#btnResultHome'); await a.click('#duelDetails summary'); await a.evaluate((t) => { document.getElementById('duelPaste').value = t; }, 'hier: ' + answer); await a.click('#btnPaste'); ok('Einfügen eines Codes zeigt die Einladung', await until(() => a.$eval('#duelInvite', (e) => !e.hidden), 8000), await a.$eval('#duelError', (e) => e.textContent));
    await a.evaluate(() => { document.getElementById('duelPaste').value = 'KFz.kaputt'; }); await a.click('#btnPaste'); ok('Kaputter Code: verständliche Meldung, kein Absturz', await until(() => a.$eval('#duelError', (e) => !e.hidden && /beschädigt|unvollständig/.test(e.textContent)), 5000));
    clean(a, 'Duell A'); clean(b, 'Duell B'); await a.ctx.close(); await b.ctx.close();
  }
  console.log('Offline');
  const o = await open({ width: 1280, height: 720 }, '');
  await o.evaluate(() => navigator.serviceWorker.ready); await until(() => o.evaluate(() => !!navigator.serviceWorker.controller), 30000);
  server.close(); sockets.forEach((s) => s.destroy()); await sleep(300); o.errors.length = 0;
  await o.reload({ waitUntil: 'load' }); ok('Ohne Netz lädt das Spiel', await until(() => o.evaluate(() => document.body.classList.contains('ready')), 60000), o.errors);
  await o.ctx.close();
} catch (e) { fail++; console.log('ABBRUCH', e.stack); }
await browser.close(); if (server.listening) server.close();
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
