// Säbelduell im Browser (headless): Fechtboden, Entern, Sieg, Niederlage, Layout.
//   node tests/duel-browser-test.cjs [https://.../]      Bildschirmfotos: SHOT_DIR=<ordner>
const http = require('http'), fs = require('fs'), path = require('path');
const puppeteer = require('puppeteer-core');
const ROOT = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 500) : '')); } };
(async () => {
  let server = null, base = process.argv[2] || '';
  if (!base) { server = http.createServer((q, r) => { const rel = decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html', f = path.join(ROOT, rel); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }); await new Promise((res) => server.listen(0, '127.0.0.1', res)); base = 'http://127.0.0.1:' + server.address().port + '/'; }
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 120000, args: ['--no-sandbox', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-unsafe-swiftshader'] });
  try {
    for (const [name, vp] of [['1280x720', { width: 1280, height: 720 }], ['390x844', { width: 390, height: 844, isMobile: true, hasTouch: true }], ['320x568', { width: 320, height: 568, isMobile: true, hasTouch: true }], ['844x390', { width: 844, height: 390, isMobile: true, hasTouch: true }]]) {
      console.log(name);
      const ctx = await browser.createBrowserContext(), p = await ctx.newPage(), errors = [];
      p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/favicon|404/.test(m.text()) && errors.push(m.text()));
      await p.setViewport(vp); await p.goto(base, { waitUntil: 'load', timeout: 90000 }); await p.waitForFunction(() => window.__sturm, { timeout: 60000 }); await sleep(1500);
      const shot = async (n) => { if (process.env.SHOT_DIR) { fs.mkdirSync(process.env.SHOT_DIR, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOT_DIR, n + '-' + name + '.png') }); } };
      const info = () => p.evaluate(() => window.__sturm.duel.info());
      const inside = (sel) => p.$$eval(sel, (els) => els.filter((e) => e.offsetParent || e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return { id: e.id || e.dataset.c || e.dataset.level, l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }));
      const fits = (list) => list.length > 0 && list.every((b) => b.l >= -1 && b.t >= -1 && b.r <= vp.width + 1 && b.b <= vp.height + 1);
      const clash = (list) => list.flatMap((a, i) => list.slice(i + 1).filter((b) => a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1).map((b) => a.id + '/' + b.id));
      const fence = await inside('#btn-fencing'); ok(name + ': Knopf Fechtboden sichtbar', fits(fence), fence);
      await p.$eval('#btn-fencing', (e) => e.click()); await sleep(900); await shot('1-wahl');
      let i = await info(); ok(name + ': Fechtboden öffnet mit drei Gegnern, Kampf wartet', i.active && i.waiting && (await p.$$('#duelLevels button')).length === 3, i);
      await p.$eval('#duelLevels [data-level=maat]', (e) => e.click()); await sleep(600);
      const pads = await inside('#duel .pad button'); ok(name + ': fünf Kampfknöpfe im Bild, mindestens 50 px, ohne Überlappung', pads.length === 5 && fits(pads) && pads.every((b) => b.w >= 50 && b.h >= 50) && !clash(pads).length, { pads, c: clash(pads) });
      const top = await inside('#duel .bars > *'); ok(name + ': Anzeigen im Bild, ohne Überlappung', fits(top) && !clash(top).length, { top, c: clash(top) });
      ok(name + ': See-Anzeigen sind ausgeblendet', await p.$eval('#compass-box', (e) => getComputedStyle(e).visibility === 'hidden'));
      const before = await p.evaluate(() => ({ t: window.__sturm.state.time, gold: window.__sturm.state.gold, hp: window.__sturm.state.player.hp }));
      // aufmerksam spielen über die echten Knöpfe
      let cue = false, shotTaken = false;
      for (let k = 0; k < 3500; k++) {
        i = await info(); if (i.ended) break;
        const s = i.state, a = s.foe.act; let c = null;
        if (a && !a.done) { cue = cue || (await p.$eval('#duelCue', (e) => !e.hidden)); if (a.wind - a.t <= 0.3 && a.t > 0.2 && (!s.you.act || s.you.act.done)) c = a.line === 'stich' ? 'weg' : a.line; if (!shotTaken && a.t > 0.25) { shotTaken = true; await shot('2-ansage'); } }
        else if (!s.you.act && (s.foe.stagger > 0.2 || (a && a.done))) c = 'hieb';
        if (c) await p.$eval('#duel [data-c="' + c + '"]', (e) => e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })));
        await sleep(40);
      }
      ok(name + ': Ansage wird angezeigt', cue);
      i = await info(); ok(name + ': Duell endet', i.ended && !!i.state.over, i.state && { over: i.state.over, you: i.state.you.hp, foe: i.state.foe.hp });
      await sleep(1900); await shot('3-ende');
      const end = await inside('#duelEnd button'); ok(name + ': Ergebnis mit Revanche und Weiter im Bild', end.length === 2 && fits(end), end);
      await p.$eval('#duelDone', (e) => e.click()); await sleep(500);
      const after = await p.evaluate(() => ({ active: window.__sturm.duel.active(), gold: window.__sturm.state.gold, hp: window.__sturm.state.player.hp, vis: getComputedStyle(document.getElementById('compass-box')).visibility }));
      ok(name + ': Übung ohne Folgen, zurück auf See', !after.active && after.vis === 'visible' && after.gold === before.gold && after.hp === before.hp, { before, after });
      if (name === '1280x720' || name === '390x844') {
        const near = () => p.evaluate(() => { const S = window.__sturm.state; S.paused = false; S.enemy.active = true; S.enemy.hp = 60; S.enemy.fireCooldown = 99; S.player.pos.set(150, 0, -20); S.player.speed = 0; S.player.sailLevel = 0; S.enemy.pos.set(168, 0, -20); });
        await near(); await sleep(600);
        const b = await inside('#btn-board'); ok(name + ': Entern-Knopf erscheint bei angeschlagenem Gegner in der Nähe', fits(b), b); await shot('4-entern');
        await near(); await sleep(250); await p.$eval('#btn-board', (e) => e.click()); await sleep(500);
        i = await info(); ok(name + ': Enterkampf mit einem Gegner, ohne Revanche', i.active && (await p.$$('#duelLevels button')).length === 1 && (await p.$eval('#duelAgain', (e) => e.hidden)));
        await p.$eval('#duelLevels button', (e) => e.click()); await sleep(300);
        // nichts tun: Niederlage
        for (let k = 0; k < 600 && !(await info()).ended; k++) await sleep(100);
        await sleep(1800); const g0 = await p.evaluate(() => ({ gold: window.__sturm.state.gold, hp: window.__sturm.state.player.hp }));
        await p.$eval('#duelDone', (e) => e.click()); await sleep(400);
        const g1 = await p.evaluate(() => ({ gold: window.__sturm.state.gold, hp: window.__sturm.state.player.hp, d: window.__sturm.state.enemy.pos.distanceTo(window.__sturm.state.player.pos), board: window.__sturm.boardEnemy() }));
        ok(name + ': Niederlage kostet Rumpf und Gold, Gegner dreht ab, kein sofortiges Neu-Entern', g1.hp < g0.hp && g1.gold < g0.gold && g1.d > 40 && g1.board === false, { g0, g1 });
        // Sieg beim Entern führt zur Gnadenentscheidung
        await sleep(100); await p.evaluate(() => new Promise((r) => setTimeout(r, 0)));
        await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__sturm, { timeout: 60000 }); await sleep(1200); await near(); await sleep(500);
        await p.keyboard.press('KeyB'); await sleep(400); ok(name + ': Taste B entert', (await info()).active);
        await p.$eval('#duelLevels button', (e) => e.click()); await sleep(200);
        for (let k = 0; k < 3500; k++) { i = await info(); if (i.ended) break; const s = i.state, a = s.foe.act; let c = null; if (a && !a.done) { if (a.wind - a.t <= 0.3 && a.t > 0.2) c = a.line === 'stich' ? 'weg' : a.line; } else if (!s.you.act) c = 'hieb'; if (c) await p.evaluate((c) => window.__sturm.duel.command(c), c); await sleep(40); }
        i = await info(); await sleep(1700); await p.$eval('#duelDone', (e) => e.click()); await sleep(400);
        const mercy = await p.$eval('#mercy-modal', (e) => !e.classList.contains('hidden'));
        ok(name + ': Kampf endet; Sieg führt zur Gnadenentscheidung', !!i.state.over && (i.state.over === 'gewonnen' ? mercy : !mercy), { over: i.state.over, mercy });
      }
      ok(name + ': keine Fehler', !errors.length, errors.slice(0, 3));
      await ctx.close();
    }
  } catch (e) { fail++; console.log('ABBRUCH', e.stack); }
  await browser.close(); if (server) server.close();
  console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
})();
