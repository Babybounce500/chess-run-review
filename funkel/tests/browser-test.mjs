// Browser-Test (ohne Fenster): echte Tasten, Fingergesten, Gamepad, fünf Bildschirmgrößen, ganzer Durchlauf, offline.
import { harness } from './harness.mjs';
import { createBot, playAll } from './bot.mjs';
import { createGame, step } from '../src/sim/sim.js';
import { ROOM } from '../src/sim/room.js';

const T = await harness();
const { ok, until, sleep, shot } = T;
const sim = (p) => p.evaluate(() => window.__game.sim());
const shell = (p) => p.evaluate(() => window.__game.shell());
const view = (p) => p.evaluate(() => window.__game.view());
const place = (p, x, y, extra = {}) => p.evaluate((x, y, e) => window.__game.place(x, y, e), x, y, extra);
const ground = (p) => until(async () => { const s = await sim(p); return s.p.ground && !s.p.arm && Math.abs(s.p.vx) < 0.1; }, 8000, 'stehen');
const clean = (p, name) => ok(name + ': keine Fehler, keine fehlenden Dateien, nichts von fremden Adressen', !p.errors.length && !p.bad.length && !p.external.length, [p.errors, p.bad, p.external]);

try {
  console.log('Desktop und Tastatur');
  const p = await T.open({ width: 1280, height: 720 });
  let sh = await shell(p), v = await view(p);
  ok('Startbild, Qualität Auto beginnt auf Mittel', sh.screen === 'start' && sh.quality === 'auto' && sh.level === 'mittel', sh);
  ok('Babylon 9.5.0 mit WebGL 2', v.babylon === '9.5.0' && v.webgl === 2, v);
  console.log('    Grafik: ' + v.renderer);
  ok('Alles in Deutsch: Startknopf', (await p.$eval('#btnStart', (e) => e.textContent)) === "Los geht's");
  await shot(p, '01-start-1280');
  await p.click('#btnStart'); await sleep(1200);
  ok('Spiel läuft, Tastenlegende sichtbar, keine Fingerknöpfe', (await shell(p)).screen === 'play' && (await shell(p)).legend && !(await shell(p)).touch);
  ok('Ohne Eingabe keine Töne außer dem Startklick (kein Dauerklang)', (await shell(p)).sounds.join() === 'ui', (await shell(p)).sounds);
  ok('Zeit läuft erst mit der ersten Eingabe', (await sim(p)).time === 0 && !(await sim(p)).started);
  await shot(p, '02-wiese-1280');
  const x0 = (await sim(p)).p.x; await p.keyboard.down('ArrowRight'); await sleep(250); await p.keyboard.up('ArrowRight'); await ground(p);
  ok('Pfeil rechts läuft', (await sim(p)).p.x > x0 + 0.8, [(await sim(p)).p.x, x0]);
  await p.keyboard.down('KeyA'); await sleep(200); await p.keyboard.up('KeyA'); await ground(p); ok('Taste A läuft nach links', (await sim(p)).p.face === -1);
  const peak = async (hold) => { await ground(p); let top = 0; let up = hold === 0; if (up) await Promise.all([p.keyboard.down('Space'), p.keyboard.up('Space')]); else await p.keyboard.down('Space'); const t0 = Date.now(); while (Date.now() - t0 < 1100) { if (!up && Date.now() - t0 >= hold) { up = true; await p.keyboard.up('Space'); } top = Math.max(top, (await sim(p)).p.y); await sleep(15); } if (!up) await p.keyboard.up('Space'); await ground(p); return top; };
  const short = await peak(0), long = await peak(900);
  ok('Leertaste: kurz niedrig, lang hoch', short > 0.4 && short < 1.8 && long > 2.6, [short, long]);
  await ground(p); await p.keyboard.down('Space'); await until(async () => (await sim(p)).p.y > 1.6, 2000, 'in der Luft'); await p.keyboard.up('Space'); await sleep(40); await p.keyboard.down('Space');
  const glided = await until(async () => (await sim(p)).p.gliding, 3000, 'gleiten'); if (glided) { await sleep(200); await shot(p, '03-gleiten-1280'); } await p.keyboard.up('Space');
  ok('Zweiter Druck und halten: Luftsprung, dann Gleiten', !!glided && (await shell(p)).sounds.includes('airjump'), (await shell(p)).sounds);
  await ground(p); await place(p, 4.4, 0, { face: 1 }); await ground(p);
  await p.keyboard.press('KeyJ'); ok('J: Armschlag trifft das Übungsziel', !!(await until(async () => (await sim(p)).target.hits === 1, 3000, 'ziel')));
  await ground(p); await p.keyboard.down('ArrowUp'); await p.keyboard.down('KeyX'); const upArm = await until(async () => { const a = (await sim(p)).p.arm; return a && a.dy === 1; }, 2000, 'hoch'); await p.keyboard.up('KeyX'); await p.keyboard.up('ArrowUp'); ok('Hoch + X: Schlag nach oben', !!upArm);
  await place(p, 7.5, 0, { face: 1, ground: true }); await ground(p); await p.keyboard.down('ArrowRight'); await sleep(30); await p.keyboard.up('ArrowRight'); await ground(p);
  const cx = (await sim(p)).crate.x; await p.keyboard.down('ShiftLeft'); await sleep(250); await p.keyboard.down('ArrowLeft'); await sleep(350); await shot(p, '04-kiste-1280'); await sleep(350); await p.keyboard.up('ArrowLeft'); await p.keyboard.up('ShiftLeft');
  ok('Shift halten und zurücklaufen zieht die Kiste', (await sim(p)).crate.x < cx - 1.5, [cx, (await sim(p)).crate.x]);
  await p.keyboard.press('KeyR'); await sleep(200); ok('R: zum Lichtpunkt, Kiste zurück', (await sim(p)).crate.x === ROOM.crate.x && Math.abs((await sim(p)).p.x - 3.4) < 0.1);
  await place(p, 41, 10.2, { ground: false, vx: 3 }); await p.keyboard.down('KeyJ'); const ring = await until(async () => { const a = (await sim(p)).p.arm; return a && a.mode === 'ring'; }, 2000, 'ring'); await sleep(300); await shot(p, '05-ring-1280');
  await p.keyboard.press('Space'); await sleep(100); await p.keyboard.up('KeyJ'); ok('J halten greift den Ring, Sprung stößt ab', !!ring && (await shell(p)).sounds.includes('leap'));

  console.log('Pause, Einstellungen, Speicher');
  await p.keyboard.press('Escape'); await sleep(200); const t1 = (await sim(p)).tick; await sleep(500);
  ok('Esc: Pause, die Welt steht', (await shell(p)).screen === 'menu' && (await sim(p)).tick === t1);
  await shot(p, '06-pause-1280');
  const sizes = {};
  for (const q of ['niedrig', 'mittel', 'hoch']) { await p.click(`[data-quality="${q}"]`); await sleep(700); const i = await view(p); sizes[q] = i; ok('Stufe ' + q + ' schaltet um', i.quality === q && i.glow === (q !== 'niedrig') && i.post === (q === 'hoch'), i); }
  ok('Niedrig rechnet weniger Bildpunkte', sizes.niedrig.width < sizes.mittel.width, [sizes.niedrig.width, sizes.mittel.width]);
  await p.click('[data-quality="auto"]'); await p.click('#optStats'); await p.click('#btnResume'); await sleep(900);
  const statText = await p.$eval('#stats', (e) => e.textContent);
  ok('Anzeige: Bilder pro Sekunde und Ladegröße', /\d+ Bilder\/s/.test(statText) && /geladen \d+,\d\d MB · übertragen \d+,\d\d MB/.test(statText), statText);
  const load = (await shell(p)).load; console.log('    Ladegröße: ' + (load.raw / 1048576).toFixed(2) + ' MB unverpackt, ' + (load.wire / 1048576).toFixed(2) + ' MB übertragen, ' + load.files + ' Dateien');
  ok('Übertragung unter 2,5 MB', load.wire > 0 && load.wire < 2.5 * 1048576, load);
  await p.keyboard.press('KeyH'); await sleep(100); ok('H blendet die Legende aus', !(await shell(p)).legend);
  await p.keyboard.press('Escape'); await p.click('#optSound'); await p.keyboard.press('Escape'); await sleep(100);
  const n = (await shell(p)).sounds.length; await p.keyboard.press('Space'); await sleep(200); ok('Töne aus: Springen bleibt stumm', (await shell(p)).sounds.length === n && !(await shell(p)).soundOn);
  await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__game && document.body.classList.contains('ready'));
  await p.click('#btnStart'); await sleep(300); sh = await shell(p);
  ok('Nach Neuladen gemerkt: Anzeige an, Legende aus, Ton aus', sh.stats && !sh.legend && !sh.soundOn && sh.quality === 'auto', sh);
  await p.keyboard.press('KeyH'); await sleep(100); ok('H holt die Legende zurück', (await shell(p)).legend);

  console.log('Ziel und Bestzeit');
  await p.evaluate(() => window.__game.grant(0)); await place(p, 3.4, 0, { ground: true }); await p.keyboard.down('ArrowRight');
  const fin = await until(async () => (await shell(p)).finish, 5000, 'ende'); await p.keyboard.up('ArrowRight'); sh = await shell(p);
  ok('Letzter Samen: Ende mit Zeit, Bestzeit gespeichert', !!fin && sh.best > 0 && (await p.evaluate(() => Number(localStorage.getItem('funkel_best')))) === sh.best, sh);
  await shot(p, '07-geschafft-1280');
  const keys = await p.evaluate(() => Object.keys(localStorage)); ok('Alle Speichereinträge beginnen mit funkel_', keys.length >= 3 && keys.every((k) => k.startsWith('funkel_')), keys);
  await p.click('#btnAgain'); await sleep(200); ok('Nochmal: alles zurück, Bestzeit bleibt', (await sim(p)).count === 0 && !(await shell(p)).finish && (await shell(p)).best === sh.best);

  console.log('Wegweiser, Reise zum Samen, Ziel ohne Verstecke');
  const pointer = () => p.$eval('#pointer', (e) => { const r = e.querySelector('i').getBoundingClientRect(); return { on: !e.hidden, text: e.querySelector('b').textContent, x: r.left, y: r.top, r: r.right, b: r.bottom }; });
  // nur Samen 12 (Rindenschacht) fehlt, Figur steht weit rechts davon
  await p.evaluate(() => window.__game.grant(12)); await place(p, 66, 11, { ground: true }); await p.keyboard.down('ArrowRight'); await sleep(60); await p.keyboard.up('ArrowRight'); await sleep(600);
  let at = await pointer(); ok('Wegweiser am Bildrand mit Entfernung', at.on && /^\d+ m$/.test(at.text) && at.x >= 0 && at.r <= 1280 && at.y >= 60 && at.b <= 720, at);
  await shot(p, '09-wegweiser-1280');
  await p.keyboard.press('Escape'); await sleep(100); await p.click('#optPointer'); await p.click('#btnResume'); await sleep(300); ok('Wegweiser abschaltbar', !(await pointer()).on);
  await p.keyboard.press('Escape'); await sleep(100); await p.click('#optPointer'); await p.click('#btnTravel'); await sleep(600);
  let st = await sim(p); ok('Zum fehlenden Samen: am Lichtpunkt davor', st.cp === 1 && st.assisted && Math.abs(st.p.x - ROOM.checkpoints[1].x) < 0.2, [st.cp, st.p.x]);
  const bestBefore = (await shell(p)).best; await place(p, 34.5, 5.4, { ground: false });
  const done = await until(async () => (await shell(p)).finish, 6000, 'ende mit Hilfe');
  ok('Letzter Samen nach Reise: Ende, keine neue Bestzeit', !!done && (await shell(p)).best === bestBefore && /Reisehilfe/.test(await p.$eval('#finishTime', (e) => e.textContent)), await p.$eval('#finishTime', (e) => e.textContent));
  await p.click('#btnAgain'); await sleep(200);
  await p.evaluate(() => window.__game.grant(0, 26, 27, 28)); await place(p, 3.4, 0, { ground: true }); await p.keyboard.down('ArrowRight');
  const noGold = await until(async () => (await shell(p)).finish, 5000, 'ende ohne verstecke'); await p.keyboard.up('ArrowRight');
  ok('Geschafft auch ohne Verstecke, mit Hinweis darauf', !!noGold && /0 von 3/.test(await p.$eval('#finishGold', (e) => e.textContent)) && (await p.$eval('#seedCount', (e) => e.textContent)) === '26 / 26', await p.$eval('#seedCount', (e) => e.textContent));
  await shot(p, '07b-ohne-verstecke');

  clean(p, 'Desktop');
  await p.ctx.close();

  console.log('Gamepad');
  const g = await T.open({ width: 1280, height: 720 }, '?nosw', { before: () => { window.__pad = { id: 'Testpad', index: 0, mapping: 'standard', timestamp: 0, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }; navigator.getGamepads = () => [window.__pad]; } });
  const padSet = (axes, buttons = []) => g.evaluate((a, b) => { window.__pad.axes = [a[0], a[1], 0, 0]; window.__pad.buttons.forEach((q, i) => { q.pressed = b.includes(i); }); }, axes, buttons);
  await padSet([0, 0], [9]); ok('Gamepad Start beginnt', !!(await until(async () => (await shell(g)).screen === 'play', 3000, 'start'))); await padSet([0, 0]); await sleep(300);
  const gx = (await sim(g)).p.x; await padSet([1, 0]); await sleep(300); await padSet([0, 0]); await ground(g); ok('Gamepad-Stick läuft', (await sim(g)).p.x > gx + 1);
  await padSet([0, 0], [0]); ok('Gamepad A springt', !!(await until(async () => (await sim(g)).p.y > 1, 2000, 'sprung'))); await padSet([0, 0]); await ground(g);
  await padSet([0, 0], [2]); ok('Gamepad X schlägt', !!(await until(async () => (await sim(g)).p.arm, 2000, 'arm'))); await padSet([0, 0]); await ground(g);
  const gx2 = (await sim(g)).p.x; await padSet([0, 0], [14]); await sleep(250); await padSet([0, 0]); await ground(g); ok('Steuerkreuz läuft', (await sim(g)).p.x < gx2 - 0.8);
  await padSet([0, 0], [9]); ok('Gamepad Start pausiert', !!(await until(async () => (await shell(g)).screen === 'menu', 3000, 'pause'))); await padSet([0, 0]);
  clean(g, 'Gamepad'); await g.ctx.close();

  console.log('Bildschirmgrößen');
  for (const [w, h, touch] of [[320, 568, true], [390, 844, true], [844, 390, true], [768, 1024, true], [1280, 720, false]]) {
    const name = w + 'x' + h, q = await T.open({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
    const layout = () => q.evaluate(() => {
      const box = (s) => { const e = document.querySelector(s); if (!e || !e.offsetParent && getComputedStyle(e).position !== 'fixed') return null; const r = e.getBoundingClientRect(); return r.width ? { s, x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height } : null; };
      return { sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, items: ['#hud .chip:nth-child(1)', '#hud .chip:nth-child(2)', '#hud .chip:nth-child(3)', '#btnMenu', '#hint', '#stats', '#stickBase', '#act-arm', '#act-jump', '#legend'].map(box).filter(Boolean) };
    });
    const inside = (r) => r.x >= -0.5 && r.y >= -0.5 && r.r <= w + 0.5 && r.b <= h + 0.5;
    const start = await q.$eval('#btnStart', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom }; });
    ok(name + ': Startknopf ganz sichtbar', inside(start), start);
    await shot(q, '10-start-' + name);
    if (touch) await q.tap('#btnStart'); else await q.click('#btnStart'); await sleep(900);
    // mit eingeschalteter Anzeige prüfen
    await q.evaluate(() => { document.getElementById('btnMenu').click(); document.getElementById('optStats').click(); document.getElementById('btnResume').click(); }); await sleep(900);
    const l = await layout(), over = [];
    for (let i = 0; i < l.items.length; i++) for (let j = i + 1; j < l.items.length; j++) { const a = l.items[i], b = l.items[j]; if (a.x < b.r - 1 && a.r > b.x + 1 && a.y < b.b - 1 && a.b > b.y + 1) over.push(a.s + ' / ' + b.s); }
    ok(name + ': nichts ragt hinaus, keine Seite zum Scrollen', l.items.every(inside) && l.sw <= w && l.sh <= h, [l.sw, l.sh, l.items.filter((r) => !inside(r))]);
    ok(name + ': Anzeigen und Knöpfe überlappen nicht', over.length === 0, over);
    ok(name + ': ' + (touch ? 'Fingersteuerung da, keine Legende' : 'Legende da, keine Fingerknöpfe'), touch ? (await shell(q)).touch && !(await shell(q)).legend : (await shell(q)).legend && !(await shell(q)).touch);
    if (touch) { const small = l.items.filter((r) => /act-|btnMenu/.test(r.s) && Math.min(r.w, r.h) < 37); ok(name + ': Knöpfe groß genug', small.length === 0, small); }
    // Funkel muss frei sichtbar sein, an mehreren Stellen des Raums
    const hidden = [];
    for (const [x, y] of [[3.4, 0], [24.8, 0], [37.6, 9.5], [53, 8], [66, 11], [87, 5], [1.2, 6.4]]) {
      await place(q, x, y, { ground: true }); await sleep(350);
      const at = await q.evaluate((x, y) => window.__game.project(x, y + 0.7), x, y), items = (await layout()).items;
      const covered = items.filter((r) => at.x > r.x && at.x < r.r && at.y > r.y && at.y < r.b);
      if (at.x < 8 || at.x > w - 8 || at.y < 30 || at.y > h - 20 || covered.length) hidden.push({ x, y, at, covered: covered.map((r) => r.s) });
    }
    ok(name + ': Funkel überall im Bild und unverdeckt', hidden.length === 0, hidden);
    await place(q, 10.8, 0, { ground: true }); await sleep(500); await shot(q, '11-spiel-' + name);
    await q.evaluate(() => document.getElementById('btnMenu').click()); await sleep(300);
    const menu = await q.evaluate(() => { const m = document.getElementById('menu'), c = m.querySelector('.card').getBoundingClientRect(); const b = document.getElementById('btnRestart'); b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return { cw: c.width, left: c.left, right: c.right, btnTop: r.top, btnBottom: r.bottom }; });
    ok(name + ': Pausenmenü passt, alle Knöpfe erreichbar', menu.left >= 0 && menu.right <= w && menu.btnTop >= 0 && menu.btnBottom <= h, menu);
    await shot(q, '12-pause-' + name);
    clean(q, name); await q.ctx.close();
  }

  console.log('Fingersteuerung (390x844)');
  {
    const q = await T.open({ width: 390, height: 844, isMobile: true, hasTouch: true }), cdp = await q.createCDPSession();
    await q.tap('#btnStart'); await sleep(500);
    const mid = (s) => q.$eval(s, (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    const stick = await mid('#stickBase'), jump = await mid('#act-jump'), arm = await mid('#act-arm');
    const touches = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) });
    const tx = (await sim(q)).p.x;
    await touches('touchStart', [[stick.x, stick.y, 1]]); await touches('touchMove', [[stick.x + 60, stick.y, 1]]); await sleep(250);
    const speed = (await sim(q)).p.vx;
    await touches('touchStart', [[stick.x + 60, stick.y, 1], [jump.x, jump.y, 2]]); const both = await until(async () => { const s = await sim(q); return s.p.y > 0.8 && s.p.vx > 3; }, 2000, 'zwei Finger');
    await touches('touchEnd', [[stick.x + 60, stick.y, 1]]); await touches('touchEnd', []); await ground(q);
    ok('Stick: volles Tempo nach rechts', speed > 7.5 && (await sim(q)).p.x > tx + 1, speed);
    ok('Zwei Finger: laufen und springen zugleich', !!both);
    await sleep(300); ok('Loslassen: Funkel bleibt stehen', Math.abs((await sim(q)).p.vx) < 0.1);
    const hits = (await shell(q)).sounds.filter((s) => s === 'punch').length;
    await touches('touchStart', [[arm.x, arm.y, 3]]); await sleep(60); await touches('touchEnd', []);
    ok('Knopf ARM schlägt', !!(await until(async () => (await shell(q)).sounds.filter((s) => s === 'punch').length > hits, 2000, 'arm')));
    await ground(q); await touches('touchStart', [[jump.x, jump.y, 4]]); await until(async () => (await sim(q)).p.y > 1.6, 2000, 'in der Luft'); await touches('touchEnd', []); await sleep(40); await touches('touchStart', [[jump.x, jump.y, 5]]);
    ok('Knopf SPRUNG zweimal und halten: Gleiten', !!(await until(async () => (await sim(q)).p.gliding, 3000, 'gleiten'))); await shot(q, '13-gleiten-finger'); await touches('touchEnd', []);
    await place(q, 12.5, 2.7, { ground: true, on: 'zweig' }); await ground(q);
    await touches('touchStart', [[stick.x, stick.y, 6]]); await touches('touchMove', [[stick.x, stick.y + 60, 6]]); await sleep(80); await touches('touchStart', [[stick.x, stick.y + 60, 6], [jump.x, jump.y, 7]]); await sleep(80); await touches('touchEnd', [[stick.x, stick.y + 60, 6]]); await touches('touchEnd', []);
    ok('Stick runter + Sprung: durch den Zweig', !!(await until(async () => { const s = await sim(q); return s.p.ground && s.p.y === 0; }, 3000, 'durch')));
    clean(q, 'Finger'); await q.ctx.close();
  }

  console.log('Ganzer Durchlauf im Browser (mitgeschriebene Eingaben, etwa 50 Sekunden)');
  {
    const log = playAll(createBot()).log, expect = createGame(ROOM);
    for (const l of log) step(expect, { x: l[0], y: l[1], jump: !!l[2], arm: !!l[3] }, ROOM);
    const q = await T.open({ width: 1280, height: 720 }, '?nosw&q=mittel');
    await q.evaluate((log) => window.__game.replay(log), log);
    const marks = [[430, '20-versteck1'], [1050, '21-floss'], [1160, '22-feder'], [1460, '23-schacht'], [1680, '24-nest'], [1990, '25-ringe'], [2400, '26-aufzug'], [2880, '27-gleitflug']];
    for (const [t, name] of marks) { await until(async () => (await shell(q)).replayed >= t, 60000, name); await shot(q, name); }
    await until(async () => (await shell(q)).frozen, 60000, 'ende des Laufs'); await sleep(300);
    const s = await sim(q), strip = (o) => JSON.stringify({ ...o, events: [] });
    ok('Alle 29 Klangsamen im echten Spiel gesammelt', s.count === 29 && s.gold === 3 && s.finished, [s.count, s.gold]);
    ok('Browser und Logiktest kommen zum selben Zustand', strip(s) === strip(expect), [s.p, expect.p, s.tick, expect.tick]);
    ok('Wiedergabe zählt nicht als Bestzeit', (await shell(q)).best === 0);
    await shot(q, '28-insel-geschafft');
    clean(q, 'Durchlauf'); await q.ctx.close();
  }

  console.log('Offline');
  {
    const q = await T.open({ width: 1280, height: 720 }, '');
    await q.evaluate(() => navigator.serviceWorker.ready); await until(() => q.evaluate(() => !!navigator.serviceWorker.controller), 30000, 'sw');
    const cached = await q.evaluate(async () => { const k = (await caches.keys()).filter((n) => n.startsWith('funkel-')); const c = await caches.open(k[0]); return { k, n: (await c.keys()).map((r) => new URL(r.url).pathname) }; });
    ok('Speicher enthält Spiel und Babylon', cached.k.length === 1 && ['/vendor/babylon.js', '/src/main.js', '/src/view/view.js', '/style.css'].every((f) => cached.n.includes(f)), cached);
    const manifest = await q.evaluate(async () => { const m = await (await fetch('manifest.webmanifest')).json(); const icons = await Promise.all(m.icons.map(async (i) => (await fetch(i.src)).ok)); return { name: m.name, display: m.display, icons }; });
    ok('Installierbar: Manifest mit Symbolen', manifest.name === 'Funkel und der Klangwald' && manifest.display === 'standalone' && manifest.icons.every(Boolean), manifest);
    await T.offline(q); q.errors.length = 0; q.bad.length = 0;
    await q.reload({ waitUntil: 'load' }); await q.waitForFunction(() => window.__game && document.body.classList.contains('ready'), { timeout: 60000 });
    await q.click('#btnStart'); const ox = (await sim(q)).p.x; await q.keyboard.down('ArrowRight'); await sleep(400); await q.keyboard.up('ArrowRight');
    ok('Ohne Netz: lädt und spielt', (await sim(q)).p.x > ox + 1 && (await view(q)).drawCalls > 20);
    await shot(q, '30-offline');
    clean(q, 'Offline'); await q.ctx.close();
  }

  // Zuletzt, weil Chrome nach einem Grafikverlust neuen Seiten die Grafik verweigern kann
  console.log('Grafikverlust');
  {
    await T.reserve();
    const q = await T.open({ width: 1280, height: 720 }, '?nosw');
    await q.click('#btnStart'); await sleep(400);
    await q.evaluate(() => { const gl = document.getElementById('scene').getContext('webgl2'); window.__lose = gl.getExtension('WEBGL_lose_context'); window.__lose.loseContext(); });
    const sheetUp = await until(() => q.$('#gpuTrouble'), 4000, 'hinweis'); await sleep(300); const paused = (await shell(q)).screen === 'menu'; await q.evaluate(() => window.__lose.restoreContext());
    const gone = await until(async () => !(await q.$('#gpuTrouble')), 8000, 'zurück'); await sleep(1500);
    ok('Verlorene Grafik: Pause und Hinweis, danach geht es weiter', !!sheetUp && paused && !!gone && (await view(q)).drawCalls > 20, [!!sheetUp, paused, !!gone]);
    await shot(q, '08-nach-grafikverlust');
    // Die beim Verlust gewollt entstehenden Meldungen zählen nicht
    q.errors = q.errors.filter((e) => !/context|WebGL/i.test(e));
    clean(q, 'Grafikverlust'); await q.ctx.close();
  }
} catch (e) { T.abort(e); }
await T.done();
