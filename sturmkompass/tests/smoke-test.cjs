// Rauchtest ohne sichtbares Fenster:  node tests/smoke-test.cjs [https://.../]
// Braucht puppeteer-core im NODE_PATH und Chrome.
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');
const ROOT = path.join(__dirname, '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 500) : '')); } };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain' };

(async () => {
  let server = null, base = process.argv[2] || '';
  if (!base) {
    server = http.createServer((q, r) => { const rel = decodeURIComponent(q.url.split('?')[0].split('#')[0]).replace(/^\/+/, '') || 'index.html', f = path.join(ROOT, rel); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
    await new Promise((res) => server.listen(0, '127.0.0.1', res)); base = 'http://127.0.0.1:' + server.address().port + '/';
  }
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 180000, args: ['--no-sandbox', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-unsafe-swiftshader'] });
  const open = async (vp) => {
    const ctx = await browser.createBrowserContext(), p = await ctx.newPage(); p.errors = []; p.foreign = []; p.bad = [];
    p.on('pageerror', (e) => p.errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') p.errors.push(m.text()); });
    p.on('request', (r) => { if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== new URL(base).origin) p.foreign.push(r.url()); });
    p.on('response', (r) => { if (r.status() >= 400) p.bad.push(r.status() + ' ' + r.url()); });
    await p.setViewport(vp); await p.goto(base, { waitUntil: 'load', timeout: 90000 }); await p.waitForFunction(() => window.__sturm, { timeout: 60000 }); await sleep(1200); return p;
  };
  const shot = async (p, n) => { if (process.env.SHOT_DIR) { fs.mkdirSync(process.env.SHOT_DIR, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOT_DIR, n + '.png') }); } };
  try {
    for (const [n, vp] of [['320x568', { width: 320, height: 568, isMobile: true, hasTouch: true }], ['390x844', { width: 390, height: 844, isMobile: true, hasTouch: true }], ['844x390', { width: 844, height: 390, isMobile: true, hasTouch: true }], ['768x1024', { width: 768, height: 1024, isMobile: true, hasTouch: true }], ['1280x720', { width: 1280, height: 720 }]]) {
      console.log('Ansicht ' + n);
      const p = await open(vp);
      // Gegner in die Nähe holen, damit auch seine Anzeige und der Hafenhinweis sichtbar sind
      await p.evaluate(() => { const s = window.__sturm.state; s.enemy.pos.set(s.player.pos.x + 90, 0, s.player.pos.z - 60); }); await sleep(700);
      const g = await p.evaluate(() => {
        const vis = (id) => { const e = document.getElementById(id); if (!e) return null; const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.display === 'none' || b.width === 0 ? null : { id, l: b.left, t: b.top, r: b.right, b: b.bottom }; };
        const panels = [...document.querySelectorAll('body > .fixed.top-3 > .maritime-panel')].map((e, i) => { const b = e.getBoundingClientRect(); return b.width && getComputedStyle(e).display !== 'none' ? { id: 'tafel' + i, l: b.left, t: b.top, r: b.right, b: b.bottom } : null; }).filter(Boolean);
        const buttons = [...document.querySelectorAll('#controls-bar button')].map((e) => { const b = e.getBoundingClientRect(); return { id: e.id, l: b.left, t: b.top, r: b.right, b: b.bottom }; });
        return { w: innerWidth, h: innerHeight, boxes: [...panels, vis('enemy-hud'), vis('dock-prompt')].filter(Boolean), buttons };
      });
      const hit = (a, b) => a.l < b.r - 2 && a.r > b.l + 2 && a.t < b.b - 2 && a.b > b.t + 2, all = [...g.boxes, ...g.buttons], clash = [];
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (hit(all[i], all[j])) clash.push(all[i].id + '/' + all[j].id);
      ok(n + ': nichts überlappt (Tafeln, Gegneranzeige, Hafenhinweis, Knöpfe)', clash.length === 0, clash);
      ok(n + ': alles im Bild', all.every((a) => a.l >= -1 && a.t >= -1 && a.r <= g.w + 1 && a.b <= g.h + 1), all.filter((a) => a.l < -1 || a.t < -1 || a.r > g.w + 1 || a.b > g.h + 1));
      ok(n + ': sieben Knöpfe', g.buttons.length === 7, g.buttons.length);
      await shot(p, n);
      const look = () => p.evaluate(() => { const seen = (e) => !!e && e.getClientRects().length > 0, r = (s) => document.querySelector(s).getBoundingClientRect(); return { btn: seen(document.getElementById('btn-panel')), gold: seen(document.getElementById('gold-text')), hull: seen(document.getElementById('hp-bar')), panel: [r('#captain-panel').width, r('#captain-panel').height], radar: r('#compass-box').width, fits: [r('#captain-wrap'), r('#compass-box')].every((b) => b.left >= -1 && b.right <= innerWidth + 1 && b.top >= -1 && b.bottom <= innerHeight + 1), apart: r('#captain-wrap').right <= r('#compass-box').left }; });
      const compact = vp.width <= 640 || vp.height <= 520, c = await look();
      if (compact) {
        ok(n + ': Werte eingeklappt, Rumpf sichtbar, Tafel klein, Radar klein', c.btn && !c.gold && c.hull && c.panel[0] <= 156 && c.panel[1] <= 96 && c.radar <= 78, c);
        await p.tap('#btn-panel'); await sleep(250); const o = await look(); await shot(p, n + '-offen');
        ok(n + ': aufgeklappt sind alle Werte lesbar und im Bild', o.gold && o.fits && o.apart, o);
        await p.tap('#btn-panel'); await sleep(250); ok(n + ': wieder eingeklappt', !(await look()).gold);
        await p.tap('#compass-box'); await sleep(250); const big = await look(); await shot(p, n + '-radar'); ok(n + ': Radar antippen vergrößert, bleibt im Bild', big.radar >= 140 && big.fits, big);
        await p.tap('#compass-box'); await sleep(250); ok(n + ': Radar wieder klein', (await look()).radar <= 78);
      } else ok(n + ': große Ansicht unverändert (alle Werte, kein Klappknopf)', !c.btn && c.gold && c.radar >= 140, c);
      await p.evaluate(() => document.getElementById('btn-open-port').click()); await sleep(300);
      const modal = await p.evaluate(() => { const c = document.querySelector('#port-modal > div'), b = c.getBoundingClientRect(), x = document.getElementById('btn-close-port'); x.scrollIntoView({ block: 'nearest' }); const r = x.getBoundingClientRect(); return b.left >= -1 && b.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1 && c.scrollWidth <= c.clientWidth + 1; });
      ok(n + ': Hafenfenster passt und ist schließbar', modal); await shot(p, n + '-hafen');
      ok(n + ': keine Fehler, keine fremden Server, keine fehlenden Dateien', !p.errors.length && !p.foreign.length && !p.bad.length, [p.errors, p.foreign, p.bad]);
      await p.browserContext().close();
    }

    console.log('Spielregeln');
    const p = await open({ width: 1280, height: 720 });
    const st = () => p.evaluate(() => { const s = window.__sturm.state; return { x: s.player.pos.x, z: s.player.pos.z, h: s.player.heading, hp: s.player.hp, gold: s.gold, rep: s.reputation, allies: s.allies, paused: s.paused, port: s.port, zone: s.inPortZone, enemy: s.enemy.hp, active: s.enemy.active, balls: window.__sturm.cannonballs.length, cargo: Object.assign({}, s.cargo) }; });
    const fps = await p.evaluate(() => new Promise((res) => { let n = 0; const t = performance.now(); (function f() { n++; if (performance.now() - t < 3000) requestAnimationFrame(f); else res(+(n / ((performance.now() - t) / 1000)).toFixed(1)); })(); }));
    console.log('    Bilder je Sekunde (headless): ' + fps);
    ok('mindestens 30 Bilder/s', fps >= 30, fps);
    const a = await st(); await p.keyboard.down('KeyA'); await sleep(900); await p.keyboard.up('KeyA'); const b = await st();
    ok('A dreht nach links, Schiff fährt', b.h > a.h + 0.2 && Math.hypot(b.x - a.x, b.z - a.z) > 1, [a.h, b.h]);
    // Breitseite: die Kugeln von Q fliegen nach Backbord (beim Blick nach vorn links, also Richtung +X im Schiffssystem)
    await p.keyboard.press('KeyQ'); await sleep(200);
    const side = await p.evaluate(() => { const s = window.__sturm.state, c = window.__sturm.cannonballs[0]; if (!c) return null; const lx = Math.cos(s.player.heading), lz = -Math.sin(s.player.heading); return c.vel.x * lx + c.vel.z * lz; });
    ok('Q feuert nach Backbord', side !== null && side > 20, side);
    const trade = await p.evaluate(() => { const S = window.__sturm; let worst = -1e9; const keep = JSON.stringify([S.state.gold, S.state.cargo, S.state.reputation, S.state.portLevel]); S.state.gold = 1e5; S.state.reputation = 100; S.state.portLevel = 3; for (const k in S.state.cargo) S.state.cargo[k] = 0; for (const port of ['sonnenbucht', 'schattenriff']) for (const id of ['gewuerze', 'seide', 'holz']) for (let m = -14; m <= 14; m++) { S.state.market[port][id] = m; const g = S.state.gold; if (S.trade(port, id, 1)) { S.trade(port, id, -1); worst = Math.max(worst, S.state.gold - g); } } const [gold, cargo, rep, lvl] = JSON.parse(keep); Object.assign(S.state, { gold, reputation: rep, portLevel: lvl }); Object.assign(S.state.cargo, cargo); S.state.market = { sonnenbucht: {}, schattenriff: {} }; return { worst, route: S.sellPrice('schattenriff', 'gewuerze') - S.buyPrice('sonnenbucht', 'gewuerze') }; });
    ok('Kaufen und Verkaufen am selben Ort bringt nie Gewinn', trade.worst < 0, trade);
    ok('Fahrt von Sonnenbucht nach Schattenriff lohnt sich', trade.route > 5, trade);
    // zweiter Hafen erreichbar
    await p.evaluate(() => { const s = window.__sturm.state; s.enemy.pos.set(300, 0, 300); s.player.pos.set(91, 0, -91); s.player.sailLevel = 0; s.player.speed = 0; }); await sleep(400);
    ok('Hafen Schattenriff wird erkannt', (await st()).zone && (await st()).port === 'schattenriff', await st());
    await p.keyboard.press('KeyE'); await sleep(300);
    ok('E öffnet ihn, Titel stimmt', /Schattenriff/.test(await p.$eval('#port-title', (e) => e.textContent)) && (await st()).paused);
    ok('Ausbau gibt es nur in Sonnenbucht', await p.$eval('#upgrade-card', (e) => e.style.display === 'none'));
    await p.keyboard.press('Escape'); await sleep(200); ok('Escape schließt den Hafen', !(await st()).paused);
    // Gefecht: Gegner querab halten und feuern, bis er aufgibt
    const fight = async () => {
      await p.evaluate(() => { const s = window.__sturm.state; s.player.pos.set(-120, 0, -80); s.player.sailLevel = 0; s.player.speed = 0; s.player.hp = 100; s.enemy.hp = 100; s.enemy.active = true; });
      for (let i = 0; i < 160; i++) {
        const done = await p.evaluate(() => { const s = window.__sturm.state; if (!document.getElementById('mercy-modal').classList.contains('hidden')) return true; const h = s.player.heading; s.enemy.pos.set(s.player.pos.x + Math.cos(h) * 30, 0, s.player.pos.z - Math.sin(h) * 30); s.enemy.fireCooldown = 5; return false; });
        if (done) return true; await p.keyboard.press('KeyQ'); await sleep(250);
      }
      return false;
    };
    ok('Treffer führen zur Gnadenfrage', await fight(), await st());
    const m = await st(); ok('Dabei steht das Spiel und es fliegen keine Kugeln mehr', m.paused && m.balls === 0, m);
    await p.keyboard.press('Escape'); await sleep(200); ok('Escape hebt die Gnadenfrage nicht auf', (await st()).paused);
    await p.click('#btn-sparing'); await sleep(300); const s1 = await st();
    ok('Verschonen: Ruf und ein Verbündeter', s1.rep === m.rep + 15 && s1.allies === 1 && !s1.paused && !s1.active, s1);
    ok('Zweites Gefecht, diesmal versenken', await fight()); const before = await st(); await p.click('#btn-sinking'); await sleep(300); const s2 = await st();
    ok('Versenken: Gold dazu, Ruf weg, Auftragstext neu', s2.gold === before.gold + 180 && s2.rep < before.rep && /Beute/.test(await p.$eval('#quest-text', (e) => e.textContent)), [before, s2]);
    await p.evaluate(() => { const s = window.__sturm.state; s.enemy.active = true; s.enemy.pos.set(s.player.pos.x + 30, 0, s.player.pos.z); s.player.pos.set(-52, 0, 60); });
    await sleep(500); await p.evaluate(() => { const s = window.__sturm.state; s.enemy.pos.set(s.player.pos.x + 30, 0, s.player.pos.z); s.enemy.fireCooldown = 0; }); await sleep(900);
    ok('Im Hafenbereich schießt der Gegner nicht', (await st()).hp === 100 && (await st()).balls === 0, await st());
    await p.evaluate(() => { const s = window.__sturm.state; s.enemy.pos.set(300, 0, 300); s.gold = 400; s.player.hp = 0; }); await sleep(600); const w = await st();
    ok('Schiffbruch: zurück in Sonnenbucht, halbes Gold, keine Fracht', w.hp === 100 && w.gold === 200 && Object.values(w.cargo).every((v) => v === 0), w);
    await p.evaluate(() => { window.__sturm.state.gold = 1234; window.__sturm.save(); }); await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__sturm); await sleep(800);
    ok('Spielstand übersteht Neuladen', (await st()).gold === 1234, await st());
    await p.evaluate(() => { localStorage.setItem('sturmkompass_v2', '{kaputt'); window.removeEventListener('pagehide', window.__sturm.save); }); await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__sturm); await sleep(600);
    ok('Kaputter Spielstand stört nicht', !p.errors.length && (await st()).hp > 0, p.errors);
    ok('keine Fehler und keine fremden Server', !p.errors.length && !p.foreign.length && !p.bad.length, [p.errors, p.foreign, p.bad]);
    await p.browserContext().close();
    console.log('Lenken am Handy');
    const q = await open({ width: 390, height: 844, isMobile: true, hasTouch: true });
    const h0 = await q.evaluate(() => window.__sturm.state.player.heading); const box = await (await q.$('#btn-right')).boundingBox();
    const touch = await q.touchscreen.touchStart(box.x + box.width / 2, box.y + box.height / 2); await sleep(900); await touch.end(); await sleep(150);
    const h1 = await q.evaluate(() => window.__sturm.state.player.heading); await sleep(500); const h2 = await q.evaluate(() => window.__sturm.state.player.heading);
    ok('Ruderknopf dreht, solange man hält', h1 < h0 - 0.2 && Math.abs(h2 - h1) < 0.02, [h0, h1, h2]);
  } catch (e) { fail++; console.log('ABBRUCH', e.stack); }
  await browser.close(); if (server) server.close();
  console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
})();
