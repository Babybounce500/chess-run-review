// Browser-Test (ohne Fenster): Levelauswahl, Spielstand, echte Tasten, Fingergesten, Gamepad,
// fünf Bildschirmgrößen, jeder Level-Durchlauf, Helligkeit der Grafikstufen, offline.
import { harness } from './harness.mjs';
import { playLevel, LEVELS } from './pilot.mjs';
import { createGame, step, foeAt } from '../src/sim/sim.js';

// Wege erst berechnen, dann die Testsperre nehmen
const logs = Object.fromEntries(LEVELS.map((l) => [l.id, playLevel(l).log]));
const [L1, L2, L3] = LEVELS;
const T = await harness(process.argv[2] || '', { minutes: 20 });
const { ok, until, sleep, shot } = T;
const sim = (p) => p.evaluate(() => window.__game.sim());
const shell = (p) => p.evaluate(() => window.__game.shell());
const view = (p) => p.evaluate(() => window.__game.view());
const place = (p, x, y, extra = {}) => p.evaluate((x, y, e) => window.__game.place(x, y, e), x, y, extra);
const enter = async (p, id) => { await p.evaluate((id) => window.__game.enter(id), id); await p.evaluate(() => window.__game.ready()); await sleep(500); };
const ground = (p) => until(async () => { const s = await sim(p); return s.p.ground && !s.p.arm && Math.abs(s.p.vx) < 0.1; }, 8000, 'stehen');
const clean = (p, name) => ok(name + ': keine Fehler, keine fehlenden Dateien, nichts von fremden Adressen', !p.errors.length && !p.bad.length && !p.external.length, [p.errors, p.bad, p.external]);
const cards = (p) => p.$$eval('#levelList .level', (list) => list.map((c) => ({ id: c.dataset.level, name: c.querySelector('h3').textContent, locked: c.classList.contains('locked'), text: c.textContent, buttons: [...c.querySelectorAll('button')].map((b) => ({ label: b.textContent, off: b.disabled })) })));
const textOf = (p, s) => p.$eval(s, (e) => (e.hidden ? '' : e.textContent));
const card = (p, id, act = 'new') => p.click(`#levelList [data-level="${id}"] button[data-act="${act}"]`);
const reload = async (p) => { await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__game && document.body.classList.contains('ready'), { timeout: 60000 }); };

try {
  console.log('Desktop: Start und Levelauswahl');
  const p = await T.open({ width: 1280, height: 720 });
  let sh = await shell(p), v = await view(p);
  ok('Startbild, Qualität Auto beginnt auf Mittel', sh.screen === 'start' && sh.quality === 'auto' && sh.shownQuality === 'mittel', sh);
  ok('Babylon 9.5.0 mit WebGL 2', v.babylon === '9.5.0' && v.webgl === 2, v);
  console.log('    Grafik: ' + v.renderer);
  await shot(p, '01-start-1280');
  await p.keyboard.press('Enter'); await sleep(300);
  let c = await cards(p);
  ok('Enter führt zur Levelauswahl mit genau drei Leveln, keine leeren Plätze', (await shell(p)).screen === 'levels' && c.map((q) => q.name).join() === 'Lichtung,Pilzgrotte,Windwipfel', c);
  ok('Nur Level 1 ist offen', !c[0].locked && c[1].locked && c[2].locked && !c[0].buttons[0].off && c[1].buttons[0].off && c[2].buttons[0].off, c);
  ok('Jede Karte nennt Samen, Verstecke und Bestzeit', c.every((q) => /Samen0 \/ \d\d/.test(q.text) && /Verstecke0 \/ 3/.test(q.text) && /Bestzeitnoch keine/.test(q.text)), c.map((q) => q.text));
  await shot(p, '02-auswahl-1280');
  await p.keyboard.press('Escape'); await sleep(100); ok('Esc führt zurück zum Start', (await shell(p)).screen === 'start');
  await p.click('#btnStart'); await sleep(200); await card(p, 'lichtung'); await sleep(1000);

  console.log('Tastatur in der Lichtung');
  ok('Spiel läuft, Tastenlegende sichtbar, keine Fingerknöpfe', (await shell(p)).screen === 'play' && (await shell(p)).legend && !(await shell(p)).touch);
  ok('Ohne Eingabe keine Töne außer den Menüklicks (kein Dauerklang)', (await shell(p)).sounds.every((s) => s === 'ui'), (await shell(p)).sounds);
  ok('Zeit läuft erst mit der ersten Eingabe', (await sim(p)).time === 0 && !(await sim(p)).started);
  ok('Übungsstation erklärt, was zu tun ist', /Springen und Schlagen \(0 von 4\)/.test(await textOf(p, '#hint')), await textOf(p, '#hint'));
  ok('Ohne Gegner keine Lichtanzeige', await p.$eval('#lightChip', (e) => e.hidden));
  await shot(p, '03-lichtung-1280');
  const x0 = (await sim(p)).p.x; await p.keyboard.down('ArrowRight'); await sleep(250); await p.keyboard.up('ArrowRight'); await ground(p);
  ok('Pfeil rechts läuft', (await sim(p)).p.x > x0 + 0.8);
  await p.keyboard.down('KeyA'); await sleep(200); await p.keyboard.up('KeyA'); await ground(p); ok('Taste A läuft nach links', (await sim(p)).p.face === -1);
  const peak = async (hold) => { await ground(p); let top = 0; let up = hold === 0; if (up) await Promise.all([p.keyboard.down('Space'), p.keyboard.up('Space')]); else await p.keyboard.down('Space'); const t0 = Date.now(); while (Date.now() - t0 < 1100) { if (!up && Date.now() - t0 >= hold) { up = true; await p.keyboard.up('Space'); } top = Math.max(top, (await sim(p)).p.y); await sleep(15); } if (!up) await p.keyboard.up('Space'); await ground(p); return top; };
  const short = await peak(0), long = await peak(900), third = await peak(500);
  ok('Leertaste: kurz niedrig, lang hoch', short > 0.4 && short < 1.8 && long > 2.6 && third > 2, [short, long]);
  await place(p, 4.4, 0, { face: 1, ground: true }); await ground(p);
  await p.keyboard.press('KeyJ'); ok('J: Armschlag trifft die Klangglocke', !!(await until(async () => (await sim(p)).target.hits === 1, 3000, 'ziel')));
  await sleep(300);
  ok('Station geschafft: Haken im Hinweis und Ton', /✓ geschafft/.test(await textOf(p, '#hint')) && (await shell(p)).sounds.includes('station'), await textOf(p, '#hint'));
  await shot(p, '04-station-geschafft-1280');
  await ground(p); await p.keyboard.down('ArrowUp'); await p.keyboard.down('KeyX'); const upArm = await until(async () => { const a = (await sim(p)).p.arm; return a && a.dy === 1; }, 2000, 'hoch'); await p.keyboard.up('KeyX'); await p.keyboard.up('ArrowUp'); ok('Hoch + X: Schlag nach oben', !!upArm);
  await ground(p); await p.keyboard.down('Space'); await until(async () => (await sim(p)).p.y > 1.6, 2000, 'in der Luft'); await p.keyboard.up('Space'); await sleep(40); await p.keyboard.down('Space');
  const glided = await until(async () => (await sim(p)).p.gliding, 3000, 'gleiten'); if (glided) { await sleep(200); await shot(p, '05-gleiten-1280'); } await p.keyboard.up('Space');
  ok('Zweiter Druck und halten: Luftsprung, dann Gleiten', !!glided && (await shell(p)).sounds.includes('airjump'));
  await place(p, 7.5, 0, { face: 1, ground: true }); await ground(p); await p.keyboard.down('ArrowRight'); await sleep(30); await p.keyboard.up('ArrowRight'); await ground(p);
  const cx = (await sim(p)).crate.x; await p.keyboard.down('ShiftLeft'); await sleep(250); await p.keyboard.down('ArrowLeft'); await sleep(450); await shot(p, '06-kiste-1280'); await sleep(450); await p.keyboard.up('ArrowLeft'); await p.keyboard.up('ShiftLeft');
  ok('Shift halten und zurücklaufen zieht die Kiste', (await sim(p)).crate.x < cx - 2, [cx, (await sim(p)).crate.x]);
  await p.keyboard.press('KeyR'); await sleep(200); ok('R: zum Lichtpunkt, Kiste zurück', (await sim(p)).crate.x === L1.crate.x && Math.abs((await sim(p)).p.x - 3.4) < 0.1);
  await place(p, 41, 10.2, { ground: false, vx: 3 }); await p.keyboard.down('KeyJ'); const ring = await until(async () => { const a = (await sim(p)).p.arm; return a && a.mode === 'ring'; }, 2000, 'ring'); await sleep(300); await shot(p, '07-ring-1280');
  await p.keyboard.press('Space'); await sleep(100); await p.keyboard.up('KeyJ'); ok('J halten greift den Ring, Sprung stößt ab', !!ring && (await shell(p)).sounds.includes('leap'));

  console.log('Pause, Einstellungen, Speicher');
  await p.keyboard.press('Escape'); await sleep(200); const t1 = (await sim(p)).tick; await sleep(500);
  ok('Esc: Pause, die Welt steht', (await shell(p)).screen === 'menu' && (await sim(p)).tick === t1);
  ok('Pausenmenü nennt das Level', (await textOf(p, '#menuLevel')) === 'Level 1: Lichtung');
  await shot(p, '08-pause-1280');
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
  await reload(p); await p.click('#btnStart'); await sleep(200);
  // Der angefangene Lauf kann schon Samen haben; für die Einstellungen ist das gleich
  await p.click('#levelList [data-level="lichtung"] button'); await sleep(300); sh = await shell(p);
  ok('Nach Neuladen gemerkt: Anzeige an, Legende aus, Ton aus', sh.stats && !sh.legend && !sh.soundOn && sh.quality === 'auto', sh);
  await p.keyboard.press('KeyH'); await sleep(100); await p.keyboard.press('Escape'); await p.click('#optStats'); await p.click('#optSound'); await p.keyboard.press('Escape');

  console.log('Angefangenes Level weiterspielen');
  await enter(p, 'lichtung'); await place(p, 4.6, 0.2, { ground: false }); await until(async () => (await sim(p)).count >= 1, 3000, 'samen');
  await sleep(300); const have = (await sim(p)).count; await p.keyboard.press('Escape'); await sleep(100); await p.click('#btnLevels'); await sleep(300); c = await cards(p);
  ok('Auswahl zeigt den Fund und bietet Weiterspielen an', have > 0 && c[0].buttons.some((b) => b.label.startsWith('Weiterspielen')) && c[0].buttons.some((b) => b.label === 'Neu beginnen') && !c[0].text.includes('Samen0 /'), c[0]);
  await shot(p, '09-weiterspielen-1280');
  await reload(p); await p.click('#btnStart'); await sleep(200); await card(p, 'lichtung', 'resume'); await sleep(400);
  ok('Auch nach Neuladen: derselbe Stand', (await sim(p)).count === have, (await sim(p)).count);
  await p.keyboard.press('Escape'); await sleep(100); await p.click('#btnLevels'); await sleep(200); await card(p, 'lichtung', 'new'); await sleep(300);
  ok('Neu beginnen startet bei null', (await sim(p)).count === 0);

  console.log('Ziel, Bestzeit, Freischalten');
  await p.evaluate(() => window.__game.grant(0, 26, 27, 28)); await place(p, 3.4, 0, { ground: true }); await p.keyboard.down('ArrowRight');
  const fin = await until(async () => (await shell(p)).finish, 5000, 'ende'); await p.keyboard.up('ArrowRight'); sh = await shell(p);
  ok('Letzter Samen: Ende mit Zeit, Bestzeit gespeichert', !!fin && sh.best > 0 && (await p.evaluate(() => JSON.parse(localStorage.getItem('funkel_progress')).levels.lichtung.best)) === sh.best, sh);
  ok('Tafel bietet das nächste Level an', !(await p.$eval('#btnNext', (e) => e.hidden)) && /Lichtung geschafft/.test(await textOf(p, '#finishTitle')) && /0 von 3/.test(await textOf(p, '#finishGold')));
  await shot(p, '10-geschafft-1280');
  const keys = await p.evaluate(() => Object.keys(localStorage)); ok('Alle Speichereinträge beginnen mit funkel_', keys.length >= 3 && keys.every((k) => k.startsWith('funkel_')), keys);
  await p.click('#btnAgain'); await sleep(200); ok('Nochmal: alles zurück, Bestzeit bleibt', (await sim(p)).count === 0 && !(await shell(p)).finish && (await shell(p)).best === sh.best);
  await p.keyboard.press('Escape'); await sleep(100); await p.click('#btnLevels'); await sleep(200); c = await cards(p);
  ok('Pilzgrotte ist jetzt offen, Windwipfel noch nicht', !c[1].locked && !c[1].buttons[0].off && c[2].locked && c[0].text.includes('geschafft'), c);
  await card(p, 'pilzgrotte'); await sleep(900);
  ok('Pilzgrotte lädt mit eigener Szene und Lichtanzeige', (await view(p)).level === 'pilzgrotte' && (await textOf(p, '#lights')) === '●●●' && !(await p.$eval('#lightChip', (e) => e.hidden)));

  console.log('Pilzgrotte mit Tastatur');
  // Murkel von vorn mit dem Arm
  await place(p, 33.5, 0, { ground: true, face: 1 });
  let beaten = false;
  for (let i = 0; i < 200 && !beaten; i++) { const s = await sim(p); const f = foeAt(L2.foes[0], s.tick), d = f.x - (s.p.x + 0.35); if (d < 3.2 && d > 0.5) { await p.keyboard.press('KeyJ'); await sleep(120); } else await sleep(30); beaten = !!(await sim(p)).foes[0]; }
  ok('J vertreibt den Murkel', beaten && (await shell(p)).sounds.includes('defeat'));
  await sleep(100); await shot(p, '11-murkel-1280');
  await place(p, 45, 0, { ground: true, inv: 0 });
  const hurt = await until(async () => (await sim(p)).hits >= 1, 8000, 'treffer'); await sleep(60);
  ok('Berührung kostet ein Licht, Anzeige und Ton', !!hurt && (await textOf(p, '#lights')) === '●●○' && (await shell(p)).sounds.includes('hurt'), await textOf(p, '#lights'));
  await shot(p, '12-treffer-1280');
  await p.keyboard.press('KeyR'); await sleep(200); ok('Lichtpunkt füllt das Licht', (await textOf(p, '#lights')) === '●●●');

  console.log('Wegweiser und Reise zum Samen in allen Leveln');
  const pointer = () => p.$eval('#pointer', (e) => { const r = e.querySelector('i').getBoundingClientRect(); return { on: !e.hidden, text: e.querySelector('b').textContent, x: r.left, y: r.top, r: r.right, b: r.bottom }; });
  for (const [L, missing, from] of [[L1, 12, [66, 11]], [L2, 3, [88, 9.5]], [L3, 6, [128, 8]]]) {
    await enter(p, L.id); await p.evaluate((i) => window.__game.grant(i), missing); await place(p, from[0], from[1], { ground: true });
    await p.keyboard.down('ArrowRight'); await sleep(60); await p.keyboard.up('ArrowRight'); await sleep(700);
    const at = await pointer(); ok(L.id + ': Wegweiser am Bildrand mit Entfernung, zeigt nach links', at.on && /^\d+ m$/.test(at.text) && at.x >= 0 && at.r <= 1280 && at.y >= 60 && at.b <= 720 && at.x < 400, at);
    if (L === L2) await shot(p, '13-wegweiser-1280');
    await p.keyboard.press('Escape'); await sleep(100); await p.click('#optPointer'); await p.click('#btnResume'); await sleep(250); ok(L.id + ': Wegweiser abschaltbar', !(await pointer()).on);
    await p.keyboard.press('Escape'); await sleep(100); await p.click('#optPointer'); await p.click('#btnTravel'); await sleep(600);
    const st = await sim(p), cp = L.checkpoints[L.seeds[missing].cp];
    ok(L.id + ': Zum fehlenden Samen führt an den Lichtpunkt davor', st.cp === L.seeds[missing].cp && st.assisted && Math.abs(st.p.x - cp.x) < 0.3, [st.cp, st.p.x]);
  }

  console.log('Windwipfel mit Tastatur, letztes Level');
  await enter(p, 'windwipfel'); await place(p, 10.6, 0, { ground: true });
  await p.keyboard.down('Space'); await until(async () => (await sim(p)).p.y > 2.2, 2000, 'in der Luft'); await p.keyboard.up('Space'); await sleep(40); await p.keyboard.down('Space');
  const rose = await until(async () => (await sim(p)).p.y > 9.5, 5000, 'aufwind'); await shot(p, '14-aufwind-1280'); await p.keyboard.up('Space');
  ok('Aufwind trägt Funkel mit offenem Schirm hinauf', !!rose && (await shell(p)).sounds.includes('updraft'), (await sim(p)).p);
  await p.evaluate(() => window.__game.grant(0)); await place(p, 4.6, 0, { ground: true }); await p.keyboard.down('ArrowRight');
  const last = await until(async () => (await shell(p)).finish, 5000, 'ende 3'); await p.keyboard.up('ArrowRight');
  ok('Letztes Level: eigene Schlusstafel ohne "Nächstes Level"', !!last && (await p.$eval('#btnNext', (e) => e.hidden)) && /Klang ist zurück/.test(await textOf(p, '#finishTitle')) && /klingen wieder/.test(await textOf(p, '#finishEnd')), await textOf(p, '#finishTitle'));
  await shot(p, '15-schluss-1280');
  await p.click('#btnFinishLevels'); await sleep(200); ok('Von der Tafel zurück zur Levelauswahl', (await shell(p)).screen === 'levels' && !(await shell(p)).finish);
  clean(p, 'Desktop');
  await p.ctx.close();

  console.log('Alte Bestzeit übernehmen, kaputten Speicher überstehen');
  {
    const q = await T.open({ width: 1280, height: 720 }, '?nosw', { before: () => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('funkel_best', '75.4'); localStorage.setItem('funkel_progress', '{kaputt'); localStorage.setItem('funkel_runs', '"quatsch"'); localStorage.setItem('funkel_settings', 'null'); } } });
    await q.click('#btnStart'); await sleep(300); const c2 = await cards(q);
    ok('Bestzeit der Bewegungsprobe: Lichtung geschafft mit 1:15.4, Level 2 offen', /Bestzeit1:15\.4/.test(c2[0].text) && !c2[1].locked && c2[2].locked, c2.map((x) => x.text));
    clean(q, 'Übernahme'); await q.ctx.close();
  }

  console.log('Gamepad');
  {
    const g = await T.open({ width: 1280, height: 720 }, '?nosw', { before: () => { window.__pad = { id: 'Testpad', index: 0, mapping: 'standard', timestamp: 0, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }; navigator.getGamepads = () => [window.__pad]; } });
    const padSet = (axes, buttons = []) => g.evaluate((a, b) => { window.__pad.axes = [a[0], a[1], 0, 0]; window.__pad.buttons.forEach((q, i) => { q.pressed = b.includes(i); }); }, axes, buttons);
    const tapPad = async (i) => { await padSet([0, 0], [i]); await sleep(150); await padSet([0, 0]); await sleep(200); };
    await sleep(300); await tapPad(9); ok('Gamepad Start öffnet die Levelauswahl', (await shell(g)).screen === 'levels', (await shell(g)).screen);
    await tapPad(0); ok('Gamepad A startet das gewählte Level', (await shell(g)).screen === 'play' && (await shell(g)).level === 'lichtung', await shell(g)); await sleep(500);
    const gx = (await sim(g)).p.x; await padSet([1, 0]); await sleep(300); await padSet([0, 0]); await ground(g); ok('Gamepad-Stick läuft', (await sim(g)).p.x > gx + 1);
    await padSet([0, 0], [0]); ok('Gamepad A springt', !!(await until(async () => (await sim(g)).p.y > 1, 2000, 'sprung'))); await padSet([0, 0]); await ground(g);
    await padSet([0, 0], [2]); ok('Gamepad X schlägt', !!(await until(async () => (await sim(g)).p.arm, 2000, 'arm'))); await padSet([0, 0]); await ground(g);
    const gx2 = (await sim(g)).p.x; await padSet([0, 0], [14]); await sleep(250); await padSet([0, 0]); await ground(g); ok('Steuerkreuz läuft', (await sim(g)).p.x < gx2 - 0.8);
    await tapPad(9); ok('Gamepad Start pausiert', (await shell(g)).screen === 'menu');
    // im Menü mit dem Steuerkreuz bis "Levelauswahl" und drücken
    let found = false; for (let i = 0; i < 16 && !found; i++) { await tapPad(13); found = await g.evaluate(() => !!document.activeElement && document.activeElement.id === 'btnLevels'); }
    await tapPad(0); ok('Menü mit Steuerkreuz bedienbar bis zur Levelauswahl', found && (await shell(g)).screen === 'levels', [found, (await shell(g)).screen]);
    clean(g, 'Gamepad'); await g.ctx.close();
  }

  console.log('Bildschirmgrößen');
  const SPOTS = { lichtung: [[3.4, 0], [24.8, 0], [37.6, 9.5], [53, 8], [66, 11], [87, 5], [1.2, 6.4]], pilzgrotte: [[3, 0], [14.5, 5.6], [53.5, 0], [62, 12.3], [87.4, 9.5], [119, 7.8], [47.5, 12.2]], windwipfel: [[3, 0], [16.5, 8], [57, 5], [70, -2.2], [99.4, 16], [100, 22.1], [132, 8]] };
  for (const [w, h, touch] of [[320, 568, true], [390, 844, true], [844, 390, true], [768, 1024, true], [1280, 720, false]]) {
    const name = w + 'x' + h, q = await T.open({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 }, '?nosw', { before: () => { localStorage.setItem('funkel_best', '80'); } });
    const layout = () => q.evaluate(() => {
      const box = (s) => { const e = document.querySelector(s); if (!e || e.hidden || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return r.width ? { s, x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height } : null; };
      return { sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, items: ['#hud .chip:nth-child(1)', '#hud .chip:nth-child(2)', '#hud .chip:nth-child(3)', '#lightChip', '#btnMenu', '#hint', '#stats', '#stickBase', '#act-arm', '#act-jump', '#legend'].map(box).filter(Boolean) };
    });
    const inside = (r) => r.x >= -0.5 && r.y >= -0.5 && r.r <= w + 0.5 && r.b <= h + 0.5;
    const tap = (sel) => (touch ? q.tap(sel) : q.click(sel));
    const start = await q.$eval('#btnStart', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom }; });
    ok(name + ': Startknopf ganz sichtbar', inside(start), start);
    await shot(q, '20-start-' + name);
    await tap('#btnStart'); await sleep(400);
    await shot(q, '21-auswahl-' + name);
    const pick = await q.evaluate(() => [...document.querySelectorAll('#levels button')].map((b) => { b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return { t: b.textContent, x: r.left, y: r.top, r: r.right, b: r.bottom, h: r.height }; }));
    const wide = await q.evaluate(() => document.getElementById('levels').scrollWidth);
    ok(name + ': Levelauswahl passt in die Breite, alle Knöpfe erreichbar und groß genug', pick.length === 4 && pick.every((r) => inside(r) && r.h >= 37) && wide <= w, [wide, pick]);
    await q.$eval('#levelList [data-level="lichtung"] button', (e) => e.scrollIntoView({ block: 'center' }));
    await tap('#levelList [data-level="lichtung"] button[data-act="new"]'); await sleep(700);
    ok(name + ': Level aus der Auswahl gestartet', (await shell(q)).screen === 'play');
    await q.evaluate(() => { document.getElementById('btnMenu').click(); document.getElementById('optStats').click(); document.getElementById('btnResume').click(); });
    for (const L of LEVELS) {
      await enter(q, L.id); await sleep(500);
      const l = await layout(), over = [];
      for (let i = 0; i < l.items.length; i++) for (let j = i + 1; j < l.items.length; j++) { const a = l.items[i], b = l.items[j]; if (a.x < b.r - 1 && a.r > b.x + 1 && a.y < b.b - 1 && a.b > b.y + 1) over.push(a.s + ' / ' + b.s); }
      ok(name + ' ' + L.id + ': nichts ragt hinaus, nichts überlappt', l.items.every(inside) && l.sw <= w && l.sh <= h && !over.length, [over, l.items.filter((r) => !inside(r))]);
      // Funkel muss frei sichtbar sein, an mehreren Stellen jedes Levels
      const hidden = [];
      for (const [x, y] of SPOTS[L.id]) {
        await place(q, x, y, { ground: true }); await sleep(300);
        const at = await q.evaluate((x, y) => window.__game.project(x, y + 0.7), x, y), items = (await layout()).items;
        const covered = items.filter((r) => at.x > r.x && at.x < r.r && at.y > r.y && at.y < r.b);
        if (at.x < 8 || at.x > w - 8 || at.y < 30 || at.y > h - 20 || covered.length) hidden.push({ x, y, at, covered: covered.map((r) => r.s) });
      }
      ok(name + ' ' + L.id + ': Funkel überall im Bild und unverdeckt', hidden.length === 0, hidden);
      const spot = L === L1 ? [10.8, 0] : L === L2 ? [36.5, 0] : [9, 0];
      await place(q, spot[0], spot[1], { ground: true }); await sleep(500);
      // auch mit dem längsten Hinweis darf sich nichts überlappen
      const now = (await layout()).items, hit_ = [];
      for (let i = 0; i < now.length; i++) for (let j = i + 1; j < now.length; j++) { const a = now[i], b = now[j]; if (a.x < b.r - 1 && a.r > b.x + 1 && a.y < b.b - 1 && a.b > b.y + 1) hit_.push(a.s + ' / ' + b.s); }
      ok(name + ' ' + L.id + ': auch mit Stationstext nichts überlappt', !hit_.length, hit_); await shot(q, '22-' + L.id + '-' + name);
    }
    const flags = await shell(q);
    ok(name + ': ' + (touch ? 'Fingersteuerung da, keine Legende' : 'Legende da, keine Fingerknöpfe'), touch ? flags.touch && !flags.legend : flags.legend && !flags.touch, flags);
    if (touch) { const small = (await layout()).items.filter((r) => /act-|btnMenu/.test(r.s) && Math.min(r.w, r.h) < 37); ok(name + ': Spielknöpfe groß genug', small.length === 0, small); }
    await q.evaluate(() => document.getElementById('btnMenu').click()); await sleep(300);
    await shot(q, '23-pause-' + name);
    const menu = await q.evaluate(() => { const m = document.getElementById('menu'), c = m.querySelector('.card').getBoundingClientRect(); const out = [...m.querySelectorAll('button')].map((b) => { b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return r.top >= -0.5 && r.bottom <= innerHeight + 0.5 && r.left >= 0 && r.right <= innerWidth; }); return { left: c.left, right: c.right, all: out.every(Boolean) }; });
    ok(name + ': Pausenmenü passt, alle Knöpfe erreichbar', menu.left >= 0 && menu.right <= w && menu.all, menu);
    // Schlusstafel: passt auch auf kleine Bildschirme
    await q.evaluate(() => document.getElementById('btnResume').click()); await enter(q, 'lichtung'); await q.evaluate(() => window.__game.grant(0)); await place(q, 4.6, 0.2, { ground: false });
    await until(async () => (await shell(q)).finish, 5000, 'tafel'); await sleep(200); await shot(q, '25-geschafft-' + name);
    const board = await q.$eval('#finish', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom }; });
    ok(name + ': Ergebnistafel ganz sichtbar', inside(board), board);
    clean(q, name); await q.ctx.close();
  }

  console.log('Fingersteuerung (390x844)');
  {
    const q = await T.open({ width: 390, height: 844, isMobile: true, hasTouch: true }), cdp = await q.createCDPSession();
    await q.tap('#btnStart'); await sleep(300); await q.tap('#levelList [data-level="lichtung"] button[data-act="new"]'); await sleep(700);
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
    await ground(q); await place(q, 12.5, 2.7, { ground: true, on: 'zweig' }); await ground(q);
    await touches('touchStart', [[stick.x, stick.y, 6]]); await touches('touchMove', [[stick.x, stick.y + 60, 6]]); await sleep(80); await touches('touchStart', [[stick.x, stick.y + 60, 6], [jump.x, jump.y, 7]]); await sleep(80); await touches('touchEnd', [[stick.x, stick.y + 60, 6]]); await touches('touchEnd', []);
    ok('Stick runter + Sprung: durch den Zweig', !!(await until(async () => { const s = await sim(q); return s.p.ground && s.p.y === 0; }, 3000, 'durch')));
    await enter(q, 'windwipfel'); await place(q, 10.6, 0, { ground: true }); await sleep(200);
    await touches('touchStart', [[jump.x, jump.y, 4]]); await until(async () => (await sim(q)).p.y > 2.2, 2000, 'in der Luft'); await touches('touchEnd', []); await sleep(40); await touches('touchStart', [[jump.x, jump.y, 5]]);
    ok('Knopf SPRUNG zweimal und halten: im Aufwind nach oben', !!(await until(async () => (await sim(q)).p.y > 8, 4000, 'aufwind'))); await shot(q, '24-aufwind-finger'); await touches('touchEnd', []);
    await q.evaluate(() => document.getElementById('btnMenu').click()); await sleep(200); await q.$eval('#btnLevels', (e) => e.scrollIntoView({ block: 'nearest' })); await q.tap('#btnLevels'); await sleep(300);
    ok('Mit dem Finger zurück zur Auswahl', (await shell(q)).screen === 'levels');
    clean(q, 'Finger'); await q.ctx.close();
  }

  console.log('Ganze Durchläufe im Browser (mitgeschriebene Eingaben)');
  {
    const q = await T.open({ width: 1280, height: 720 }, '?nosw&q=mittel');
    await q.click('#btnStart'); await sleep(200);
    for (const L of LEVELS) {
      const log = logs[L.id], expect = createGame(L);
      for (const l of log) step(expect, { x: l[0], y: l[1], jump: !!l[2], arm: !!l[3] }, L);
      await enter(q, L.id);
      await q.evaluate((id, log) => window.__game.replay(id, log, 1), L.id, log);
      for (let k = 1; k <= 6; k++) { await until(async () => (await shell(q)).replayed >= (log.length * k) / 7, 90000, 'marke'); await q.evaluate(() => window.__game.freeze(true)); await shot(q, '30-' + L.id + '-' + k); await q.evaluate(() => window.__game.freeze(false)); }
      await until(async () => (await shell(q)).frozen && (await shell(q)).replayed >= log.length, 90000, 'ende des Laufs'); await sleep(400);
      const s = await sim(q), strip = (o) => JSON.stringify({ ...o, events: [] });
      ok(L.id + ': alle ' + L.seeds.length + ' Klangsamen im echten Spiel gesammelt', s.count === L.seeds.length && s.gold === 3 && s.finished, [s.count, s.gold]);
      ok(L.id + ': Browser und Logiktest kommen zum selben Zustand', strip(s) === strip(expect), [s.p, expect.p, s.tick, expect.tick]);
      await shot(q, '31-' + L.id + '-ende');
    }
    ok('Wiedergaben zählen weder als Bestzeit noch als geschafft', Object.values(await q.evaluate(() => window.__game.progress().levels)).every((e) => !e.done && !e.best));
    clean(q, 'Durchläufe'); await q.ctx.close();
  }

  console.log('Helligkeit der Grafikstufen je Level');
  {
    const q = await T.open({ width: 960, height: 540 }, '?nosw&q=mittel');
    await q.click('#btnStart'); await sleep(200);
    // Mittlere Helligkeit des Spielbilds ohne Anzeigen
    const light = async () => {
      const png = await q.screenshot({ encoding: 'base64' });
      return q.evaluate(async (png) => { const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode(); const c = document.createElement('canvas'); c.width = 240; c.height = 135; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 240, 135); const d = g.getImageData(0, 0, 240, 135).data; let sum = 0; for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; return sum / (d.length / 4); }, png);
    };
    const table = [];
    await q.addStyleTag({ content: '#hud, #hint, #legend, #pointer, #stats { visibility: hidden !important; }' });
    for (const L of LEVELS) {
      await enter(q, L.id);
      const spots = L === L1 ? [[10.8, 0], [37.6, 9.5]] : L === L2 ? [[8, 0], [62, 9.5]] : [[8, 0], [63, 5]];
      const row = { level: L.id };
      for (const name of ['niedrig', 'mittel', 'hoch']) {
        await q.evaluate(() => document.getElementById('btnMenu').click()); await q.evaluate((n) => document.querySelector(`[data-quality="${n}"]`).click(), name); await q.evaluate(() => document.getElementById('btnResume').click());
        let sum = 0;
        for (const [x, y] of spots) { await place(q, x, y, { ground: true }); await q.evaluate(() => window.__game.freeze(true)); await sleep(900); sum += await light(); await shot(q, '40-' + L.id + '-' + name + '-' + x); await q.evaluate(() => window.__game.freeze(false)); }
        row[name] = Math.round((sum / spots.length) * 10) / 10;
      }
      table.push(row); console.log('    ' + JSON.stringify(row));
      ok(L.id + ': Hoch und Niedrig höchstens 12 % anders hell als Mittel', Math.abs(row.hoch / row.mittel - 1) <= 0.12 && Math.abs(row.niedrig / row.mittel - 1) <= 0.12, row);
      ok(L.id + ': nicht zu dunkel (mittlere Helligkeit über 50 von 255)', Math.min(row.niedrig, row.mittel, row.hoch) > 50, row);
    }
    clean(q, 'Helligkeit'); await q.ctx.close();
  }

  console.log('Offline');
  {
    const q = await T.open({ width: 1280, height: 720 }, '');
    await q.evaluate(() => navigator.serviceWorker.ready); await until(() => q.evaluate(() => !!navigator.serviceWorker.controller), 30000, 'sw');
    const cached = await q.evaluate(async () => { const k = (await caches.keys()).filter((n) => n.startsWith('funkel-')); const c = await caches.open(k[0]); return { k, n: (await c.keys()).map((r) => new URL(r.url).pathname) }; });
    ok('Speicher enthält Spiel, alle Level und Babylon', cached.k.length === 1 && ['/vendor/babylon.js', '/src/main.js', '/src/view/view.js', '/src/view/themes.js', '/src/sim/levels/l2-pilzgrotte.js', '/src/sim/levels/l3-windwipfel.js', '/src/ui/save.js', '/style.css'].every((f) => cached.n.includes(f)), cached);
    const manifest = await q.evaluate(async () => { const m = await (await fetch('manifest.webmanifest')).json(); const icons = await Promise.all(m.icons.map(async (i) => (await fetch(i.src)).ok)); return { name: m.name, display: m.display, icons }; });
    ok('Installierbar: Manifest mit Symbolen', manifest.name === 'Funkel und der Klangwald' && manifest.display === 'standalone' && manifest.icons.every(Boolean), manifest);
    await T.offline(q); q.errors.length = 0; q.bad.length = 0;
    await reload(q);
    await q.click('#btnStart'); await sleep(200); await card(q, 'lichtung'); await sleep(300); const ox = (await sim(q)).p.x; await q.keyboard.down('ArrowRight'); await sleep(400); await q.keyboard.up('ArrowRight');
    await sleep(300);
    ok('Ohne Netz: lädt und spielt', (await sim(q)).p.x > ox + 1 && (await view(q)).drawCalls > 20);
    await enter(q, 'windwipfel'); ok('Ohne Netz: Level wechseln', (await view(q)).level === 'windwipfel' && (await view(q)).drawCalls > 20);
    clean(q, 'Offline'); await q.ctx.close();
  }

  // Zuletzt, weil Chrome nach einem Grafikverlust neuen Seiten die Grafik verweigern kann
  console.log('Grafikverlust');
  {
    await T.reserve();
    const q = await T.open({ width: 1280, height: 720 }, '?nosw');
    await q.click('#btnStart'); await sleep(200); await card(q, 'lichtung'); await sleep(400);
    await q.evaluate(() => { const gl = document.getElementById('scene').getContext('webgl2'); window.__lose = gl.getExtension('WEBGL_lose_context'); window.__lose.loseContext(); });
    const sheetUp = await until(() => q.$('#gpuTrouble'), 4000, 'hinweis'); await sleep(300); const paused = (await shell(q)).screen === 'menu'; await q.evaluate(() => window.__lose.restoreContext());
    const gone = await until(async () => !(await q.$('#gpuTrouble')), 8000, 'zurück'); await sleep(1500);
    ok('Verlorene Grafik: Pause und Hinweis, danach geht es weiter', !!sheetUp && paused && !!gone && (await view(q)).drawCalls > 20, [!!sheetUp, paused, !!gone]);
    await shot(q, '50-nach-grafikverlust');
    // Die beim Verlust gewollt entstehenden Meldungen zählen nicht
    q.errors = q.errors.filter((e) => !/context|WebGL/i.test(e));
    clean(q, 'Grafikverlust'); await q.ctx.close();
  }
} catch (e) { T.abort(e); }
await T.done();
