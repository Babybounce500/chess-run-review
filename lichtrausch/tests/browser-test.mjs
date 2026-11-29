// Browser-Test (headless): bash tests/with-lock.sh node tests/browser-test.mjs   Bilder: SHOT_DIR=... setzen
import { harness } from './harness.mjs';
const T = await harness();
const { ok, open, shot, until, sleep, shell, sim } = T;

const click = async (p, sel) => { await p.waitForSelector(sel, { visible: true, timeout: 15000 }); await p.$eval(sel, (e) => e.scrollIntoView({ block: 'center' })); await p.click(sel); await sleep(120); };
const act = (name) => `#menus [data-do="${name}"]`;
const panel = async (p) => (await shell(p)).panel;
const hold = async (p, keys, ms) => { for (const k of keys) await p.keyboard.down(k); await sleep(ms); for (const k of keys) await p.keyboard.up(k); };
const racing = (p) => until(async () => (await sim(p)).state === 'racing', 15000, 'Start');
const start = async (p, mode, track, count = 3) => { await p.evaluate((m, t, c) => { window.__test.free(m, t, c); window.__test.skipCount(); }, mode, track, count); await racing(p); };
// sichtbare Bedienteile dürfen sich nicht überlappen und müssen im Bild liegen
const layout = (p) => p.evaluate(() => {
  const sel = ['#info .cell', '#mapBox', '#btnPause', '#target', '#gauge', '#steerPad', '#acts .act'];
  const list = [];
  for (const s of sel) for (const e of document.querySelectorAll(s)) { const r = e.getBoundingClientRect(); if (r.width && r.height && getComputedStyle(e).visibility !== 'hidden') list.push({ s: s + (e.dataset.act ? ':' + e.dataset.act : ''), l: r.left, t: r.top, r: r.right, b: r.bottom }); }
  const overlap = [], outside = [];
  for (let i = 0; i < list.length; i++) { const a = list[i]; if (a.l < -0.5 || a.t < -0.5 || a.r > innerWidth + 0.5 || a.b > innerHeight + 0.5) outside.push(a); for (let j = i + 1; j < list.length; j++) { const b = list[j]; if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1) overlap.push(a.s + ' x ' + b.s); } }
  const small = list.filter((a) => /act|steerPad|btnPause/.test(a.s) && (a.r - a.l < 40 || a.b - a.t < 38)).map((a) => a.s);
  return { n: list.length, overlap, outside: outside.map((o) => o.s), small };
});
const menuFits = (p) => p.evaluate(() => {
  const card = document.querySelector('#menus .card'); if (!card) return { none: true };
  const wide = [...card.querySelectorAll('button, table, textarea, .up, .slot')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < -0.5 || r.right > innerWidth + 0.5; }).map((e) => e.textContent.slice(0, 30));
  const s = document.querySelector('#menus .sheet');
  return { wide, hscroll: s.scrollWidth > s.clientWidth + 1 };
});

try {
  console.log('Start und Menüs (1280x720)');
  const p = await open({ width: 1280, height: 720 });
  await sleep(1200);
  ok('Menü sichtbar, im Hintergrund läuft eine Vorführung', await panel(p) === 'menu' && (await sim(p)).demo && (await sim(p)).t > 0.3);
  await shot(p, '01-menue');
  const text = await p.evaluate(() => document.body.innerText + document.title);
  ok('keine fremden Marken im sichtbaren Text', !/\btron\b|disney/i.test(text));
  await click(p, act('help')); ok('Steuerungs-Legende', await p.$eval('#menus', (e) => ['Tastatur', 'Gamepad', 'Handy', 'Drift', 'Lichtspur'].every((w) => e.textContent.includes(w)))); await shot(p, '02-steuerung');
  await click(p, act('back')); ok('Zurück ins Menü', await panel(p) === 'menu');
  await click(p, act('options'));
  ok('ab Werk: Ton an (nur Ereignisse), Motorton aus', await p.$eval(act('opt:sound'), (e) => e.textContent === 'an') && await p.$eval(act('opt:engine'), (e) => e.textContent === 'aus'));
  for (let i = 0; i < 3; i++) await click(p, act('opt:quality'));
  ok('Grafikstufe wird gespeichert', await p.evaluate(() => JSON.parse(localStorage.getItem('lightgrid_settings')).quality === 'high'));
  await click(p, act('opt:quality')); await click(p, act('back'));

  console.log('\nKampagne');
  await click(p, act('campaign')); await shot(p, '03-kampagne');
  ok('nur das erste Ereignis ist offen', await p.$$eval('#menus .event:not([disabled])', (l) => l.length === 1));
  await click(p, act('brief:k1a')); await shot(p, '04-einweisung');
  await click(p, act('start:k1a'));
  ok('Gespräch vor dem Rennen', await panel(p) === 'talk'); await shot(p, '05-gespraech');
  await click(p, act('next')); await click(p, act('next')); await click(p, act('next'));
  ok('danach beginnt das Rennen mit Countdown', (await shell(p)).screen === 'play' && (await sim(p)).event === 'k1a' && (await sim(p)).state === 'countdown');
  await sleep(1500); await shot(p, '06-countdown');
  ok('vor dem Start steht der Renner', (await sim(p)).player.v === 0);
  await racing(p);
  await p.evaluate(() => { window.__test.auto('ace'); window.__test.speed(6); });
  const done = await until(async () => (await panel(p)) === 'talk' || (await panel(p)) === 'result', 60000, 'Rennende');
  ok('Rennen wird zu Ende gefahren', !!done);
  await p.evaluate(() => window.__test.speed(1));
  if (await panel(p) === 'talk') await click(p, act('skip'));
  ok('Ergebnis mit Medaille und Funken', await panel(p) === 'result' && await p.$eval('#menus', (e) => !!e.querySelector('.medal.m3, .medal.m2, .medal.m1') && e.textContent.includes('Funken'))); await shot(p, '07-ergebnis');
  const pr = await p.evaluate(() => window.__game.progress());
  ok('Fortschritt gespeichert', pr.medals.k1a >= 1 && pr.credits > 0 && await p.evaluate(() => JSON.parse(localStorage.getItem('lightgrid_slot_1')).medals.k1a >= 1), pr);
  await click(p, act('garage')); await click(p, act('back'));
  ok('Ergebnis, Garage, Zurück: Ergebnis steht wieder da', await panel(p) === 'result' && !p.errors.length, p.errors);
  await click(p, act('brief:k1b')); ok('Weiter zum nächsten Ereignis', await panel(p) === 'brief' && await p.$eval('#menus', (e) => e.textContent.includes('Uhrenprobe')));
  await click(p, act('garage')); await shot(p, '08-garage');
  const c0 = (await p.evaluate(() => window.__game.progress())).credits;
  await click(p, act('buy:antrieb'));
  const pr2 = await p.evaluate(() => window.__game.progress());
  ok('Aufrüstung kaufen', pr2.upgrades.antrieb === 1 && pr2.credits === c0 - 260, [c0, pr2]);
  await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__game); await sleep(500);
  ok('Neu laden: Stand ist noch da', (await p.evaluate(() => window.__game.progress())).upgrades.antrieb === 1 && await p.$eval(act('campaign'), (e) => e.textContent.includes('fortsetzen')));

  console.log('\nSpielstände');
  await click(p, act('slots')); await click(p, act('export'));
  const dump = await p.$eval('#transfer', (e) => e.value);
  ok('Export als Text', dump.includes('"spiel":"lichtrausch"') && dump.includes('"antrieb":1'));
  await click(p, act('use:2')); ok('anderer Platz ist leer', (await p.evaluate(() => window.__game.progress())).credits === 0);
  await p.$eval('#transfer', (e, v) => { e.value = v; }, '{"unsinn":1}'); await click(p, act('import'));
  ok('falscher Import wird abgelehnt', await p.$eval('#slotNote', (e) => e.textContent.includes('kein gültiger')));
  await p.$eval('#transfer', (e, v) => { e.value = v; }, dump); await click(p, act('import'));
  ok('Import in Platz 2', (await p.evaluate(() => window.__game.progress())).upgrades.antrieb === 1);
  await click(p, act('erase:2')); ok('Löschen fragt nach', await p.$eval(act('erase:2'), (e) => e.textContent === 'Wirklich?'));
  await click(p, act('erase:2')); ok('dann gelöscht', await p.evaluate(() => localStorage.getItem('lightgrid_slot_2') === null));
  await shot(p, '09-spielstaende'); await click(p, act('use:1')); await click(p, act('back'));

  console.log('\nFahren mit der Tastatur');
  await click(p, act('free')); await shot(p, '10-freies-rennen');
  ok('Wirbelwerk ist ohne Kampagne wählbar', await p.$eval(act('ftrack:wirbel'), (e) => !e.disabled)); await click(p, act('fmode:time')); await click(p, act('ftrack:hafen')); await click(p, act('fstart')); await p.evaluate(() => window.__test.skipCount()); await racing(p);
  await hold(p, ['KeyW'], 2500); let s = (await sim(p)).player;
  ok('W gibt Gas', s.v > 30, s.v);
  const h0 = s.h; await hold(p, ['KeyW', 'KeyD'], 350); s = (await sim(p)).player;
  const turned = Math.atan2(Math.sin(s.h - h0), Math.cos(s.h - h0));
  ok('D lenkt nach rechts', turned < -0.05, turned);
  // rechts heißt auch auf dem Bildschirm rechts
  const side = await p.evaluate(() => { const c = window.__test.race().player; const a = window.__game.view().camera; const fx = Math.sin(c.h), fz = Math.cos(c.h); const q = window.__test.screen ? 1 : 0; return { fx, fz, a, q }; });
  ok('Kamera folgt hinter dem Fahrer', (side.a[0] - s.x) * side.fx + (side.a[2] - s.z) * side.fz < -3, side);
  await p.evaluate(() => { const r = window.__test.race(), c = r.player; window.__test.auto(null); c.resets = 0; });
  await p.keyboard.press('KeyR'); await sleep(200); ok('R setzt zurück', (await sim(p)).player.resets === 1);
  await p.evaluate(() => { window.__test.set({ energy: 90, v: 40 }); }); await hold(p, ['KeyW', 'ShiftLeft'], 700); s = (await sim(p)).player;
  ok('Umschalt zündet Nitro', s.energy < 82, s.energy);
  await p.evaluate(() => window.__test.set({ energy: 90 })); await p.keyboard.down('KeyW'); await p.keyboard.down('KeyE'); await sleep(600); const tr = (await sim(p)).player.trail; await shot(p, '11-lichtspur'); await p.keyboard.up('KeyE'); await p.keyboard.up('KeyW');
  ok('E zieht die Lichtspur', tr === true);
  await p.keyboard.press('KeyR'); await sleep(2300);
  await p.evaluate(() => window.__test.set({ v: 40 })); await p.keyboard.down('KeyW'); await p.keyboard.down('KeyA'); await p.keyboard.down('Space'); await sleep(450); const dr = (await sim(p)).player.drift; await shot(p, '12-drift'); for (const k of ['Space', 'KeyA', 'KeyW']) await p.keyboard.up(k);
  ok('Leertaste und Lenken driften', dr !== 0, dr);
  const sounds = await p.evaluate(() => window.__game.sounds());
  ok('Töne bei Ereignissen', ['boost', 'drift', 'trail'].every((n) => sounds.includes(n)), sounds);
  ok('Motorton läuft nicht, solange aus', !(await p.evaluate(() => window.__game.engine())).running);

  console.log('\nPause');
  await p.keyboard.press('Escape'); await sleep(150); const t0 = (await sim(p)).t; await sleep(700);
  ok('Esc pausiert, Zeit steht', (await shell(p)).screen === 'pause' && (await sim(p)).t === t0); await shot(p, '13-pause');
  await p.keyboard.press('KeyP'); await sleep(300); ok('P setzt fort', (await shell(p)).screen === 'play' && (await sim(p)).t > t0);
  await click(p, '#btnPause'); ok('Knopf pausiert', (await shell(p)).screen === 'pause');
  await click(p, act('options')); await click(p, act('opt:engine')); await click(p, act('back')); ok('aus den Optionen zurück in die Pause', await panel(p) === 'pause');
  await click(p, act('resume')); await p.keyboard.down('KeyW'); await sleep(300); ok('Motorton nur nach Einschalten', (await p.evaluate(() => window.__game.engine())).running); await p.keyboard.up('KeyW');
  await p.keyboard.press('Escape'); await sleep(200); ok('in der Pause still', !(await p.evaluate(() => window.__game.engine())).running);
  await p.evaluate(() => localStorage.setItem('lightgrid_engine', '0'));
  await click(p, act('quit')); ok('Abbrechen führt ins Menü', await panel(p) === 'menu' && (await sim(p)).demo);

  console.log('\nAlle Modi und Strecken');
  for (const [mode, track] of [['race', 'hafen'], ['time', 'glasfaser'], ['elim', 'sprungwerk'], ['duel', 'nadel'], ['chase', 'himmel'], ['race', 'kern'], ['arena', 'ring'], ['arena', 'quader']]) {
    await start(p, mode, track); await p.evaluate(() => window.__test.auto('ace')); await sleep(3200);
    const a = await sim(p), v = await p.evaluate(() => window.__game.view());
    ok(`${mode} ${track}: läuft, unter 90 Zeichenaufrufe`, a.mode === mode && a.track === track && a.t > 2 && v.calls < 90 && v.calls > 8, { a: a.t, calls: v.calls });
    await shot(p, `20-${mode}-${track}`);
  }
  await start(p, 'time', 'hafen'); await p.evaluate(() => { window.__test.auto('ace'); window.__test.speed(8); });
  await until(async () => (await panel(p)) === 'result', 60000, 'Zeitfahren');
  ok('Zeitfahren: Bestzeit und Geist gespeichert', await p.evaluate(() => window.__game.progress().times.hafen > 20 && !!localStorage.getItem('lightgrid_ghost_hafen')));
  await p.evaluate(() => window.__test.speed(1)); await click(p, act('restart')); await p.evaluate(() => { window.__test.skipCount(); window.__test.auto('clean'); }); await sleep(2500); await shot(p, '21-geist');
  // Sprung und Tunnel aus der Nähe
  for (const [track, what] of [['sprungwerk', 'sprung'], ['glasfaser', 'tunnel']]) {
    await start(p, 'time', track);
    await p.evaluate((what) => { const r = window.__test.race(), tr = r.track, c = r.player, P = tr.main; const s = what === 'sprung' ? tr.jumps[0].s0 - 45 : P.length * 0.12; const i = Math.round(s / P.ds); Object.assign(c, { x: P.x[i], z: P.z[i], y: P.y[i], h: P.h[i], idx: i, s, path: -1, v: 52, lap: 0 }); window.__test.auto('ace'); }, what);
    await sleep(what === 'sprung' ? 700 : 600); await shot(p, '22-' + what + '-a'); await sleep(450); await shot(p, '22-' + what + '-b');
  }
  console.log('\nLoopings und Rampen');
  await p.evaluate(() => window.__test.speed(1));
  const put = (what, k, back, v) => p.evaluate((what, k, back, v) => { const r = window.__test.race(), t = r.track, P = t.main, c = r.player; const i = (what === 'loop' ? t.loops[k].first : t.jumps.filter((j) => j.kicker)[k].i0) - back; Object.assign(c, { x: P.x[i], z: P.z[i], y: P.y[i], h: P.h[i], idx: i, s: i * P.ds, path: -1, v, lap: 0, loop: -1, frame: null, grounded: true, vy: 0 }); window.__test.auto('ace'); }, what, k, back, v);
  for (const [track, k] of [['wirbel', 0], ['wirbel', 1], ['sprungwerk', 0], ['glasfaser', 0], ['kern', 0], ['himmel', 0]]) {
    await start(p, 'time', track); await sleep(300); await put('loop', k, 26, 42);
    await sleep(80); await shot(p, `40-${track}${k}-a-anfahrt`);
    const seen = []; let top = false, errorsCam = 0;
    for (let n = 0; n < 40; n++) {
      const a = await p.evaluate(() => { const c = window.__test.race().player; return { loop: c.loop, uy: c.frame ? c.frame.u[1] : 1, y: c.y, s: c.s }; });
      const v = await p.evaluate(() => window.__game.view());
      if (a.loop >= 0) { seen.push(a.uy); const q = await p.evaluate(() => { const c = window.__test.race().player, s = window.__test.screen(c.x, c.y, c.z); return s.front && s.x > 0 && s.x < innerWidth && s.y > 0 && s.y < innerHeight; }); if (!q) errorsCam++; }
      if (a.loop >= 0 && seen.length === 4) await shot(p, `40-${track}${k}-b-aufstieg`);
      if (a.loop >= 0 && a.uy < -0.6 && !top) { top = true; await shot(p, `40-${track}${k}-c-kopfueber`); }
      if (a.loop < 0 && seen.length) break;
      void v; await sleep(60);
    }
    await sleep(150); await shot(p, `40-${track}${k}-d-ausfahrt`);
    ok(`${track} Looping ${k + 1}: durchfahren, über Kopf, Renner bleibt im Bild`, seen.length > 4 && Math.min(...seen) < -0.5 && errorsCam === 0, { n: seen.length, min: Math.min(...seen), errorsCam });
  }
  for (const [track, k] of [['schlucht', 1], ['wirbel', 1], ['kern', 1]]) {
    await start(p, 'time', track); await sleep(300); await put('rampe', k, 26, 52);
    await sleep(120); await shot(p, `41-${track}-rampe-a`);
    const air = await until(async () => !(await sim(p)).player.grounded, 4000, 'Flug');
    await sleep(250); await shot(p, `41-${track}-rampe-b-flug`);
    ok(track + ': Rampe hebt ab und landet', !!air && !!(await until(async () => (await sim(p)).player.grounded, 4000, 'Landung')) && (await sim(p)).player.resets === 0);
  }
  await start(p, 'time', 'wirbel'); await sleep(300); await put('loop', 0, 14, 5);
  await p.evaluate(() => window.__test.auto(null)); await p.keyboard.down('KeyW');
  ok('zu langsam in den Looping: Haftfeld bringt durch', !!(await until(async () => await p.evaluate(() => window.__test.race().player.loopsDone === 1), 15000, 'Haftfeld')));
  await p.keyboard.up('KeyW');
  await p.evaluate(() => { window.__test.free('race', 'wirbel', 5); window.__test.skipCount(); window.__test.auto('weaver'); }); await sleep(4200); await shot(p, '42-wirbel-feld');

  await start(p, 'race', 'nadel'); await p.evaluate(() => { const r = window.__test.race(), tr = r.track, c = r.player, P = tr.main; const s = tr.branches[0].s0 - 30; const i = Math.round(s / P.ds); Object.assign(c, { x: P.x[i], z: P.z[i], y: P.y[i], h: P.h[i], idx: i, s, path: -1, v: 30, lap: 0 }); }); await sleep(500); await shot(p, '23-abkuerzung');
  ok('keine Fehler, keine fehlenden Dateien, keine fremden Adressen', !p.errors.length && !p.bad.length && !p.external.length, [p.errors, p.bad, p.external]);

  console.log('\nGamepad');
  const g = await open({ width: 1024, height: 700 });
  await g.evaluate(() => { const pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), connected: true }; window.__pad = pad; navigator.getGamepads = () => [pad]; });
  const press = async (i, ms = 140) => { await g.evaluate((i) => { window.__pad.buttons[i] = { pressed: true, value: 1 }; }, i); await sleep(ms); await g.evaluate((i) => { window.__pad.buttons[i] = { pressed: false, value: 0 }; }, i); await sleep(140); };
  await press(13); await press(0); ok('Gamepad wählt im Menü', await panel(g) !== 'menu', await panel(g));
  await press(1); ok('B geht zurück', await panel(g) === 'menu');
  await start(g, 'race', 'hafen');
  await g.evaluate(() => { window.__pad.buttons[7] = { pressed: true, value: 1 }; }); await sleep(1800); ok('RT gibt Gas', (await sim(g)).player.v > 20);
  const gh = (await sim(g)).player.h; await g.evaluate(() => { window.__pad.axes[0] = 0.9; }); await sleep(350); await g.evaluate(() => { window.__pad.axes[0] = 0; }); const gs = (await sim(g)).player;
  ok('Stick nach rechts lenkt rechts', Math.atan2(Math.sin(gs.h - gh), Math.cos(gs.h - gh)) < -0.05);
  await press(9); ok('Start pausiert', (await shell(g)).screen === 'pause'); await press(9); ok('Start setzt fort', (await shell(g)).screen === 'play');
  ok('Gamepad ohne Fehler', !g.errors.length, g.errors);
  // fertige Seiten schließen, damit nur eine 3D-Szene rechnet
  await p.browserContext().close(); await g.browserContext().close();

  console.log('\nHandy und verschiedene Bildschirme');
  for (const [name, vp] of [['hoch-390', { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['hoch-360', { width: 360, height: 640, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['quer-844', { width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['quer-640', { width: 640, height: 360, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['tablet', { width: 820, height: 1180, isMobile: true, hasTouch: true }], ['desktop-1920', { width: 1920, height: 1080 }]]) {
    const m = await open(vp);
    await sleep(500);
    const bad = [];
    for (const screen of ['menu', 'campaign', 'garage', 'slots', 'options', 'help', 'free', 'brief']) {
      if (screen === 'brief') { await click(m, act('campaign')); await click(m, act('brief:k1a')); }
      else if (screen !== 'menu') await click(m, act(screen));
      const f = await menuFits(m); if (f.none || f.wide.length || f.hscroll) bad.push({ screen, f });
      await shot(m, `30-${name}-${screen}`);
      if (screen === 'brief') { await click(m, act('back')); await click(m, act('back')); } else if (screen !== 'menu') await click(m, act('back'));
    }
    ok(name + ': Menüs ohne seitliches Überlaufen', !bad.length, bad);
    for (const [mode, track] of [['race', 'hafen'], ['chase', 'schlucht']]) {
      await start(m, mode, track, 5); await sleep(600);
      const l = await layout(m);
      ok(`${name} ${mode}: Anzeige ohne Überlappung, alles im Bild, Knöpfe groß genug`, l.n >= 5 && !l.overlap.length && !l.outside.length && !l.small.length, l);
      await shot(m, `31-${name}-${mode}`);
    }
    await click(m, '#btnPause'); const pf = await menuFits(m); ok(name + ': Pause passt', !pf.wide.length && !pf.hscroll, pf); await shot(m, `32-${name}-pause`);
    await click(m, act('quit'));
    ok(name + ': fehlerfrei', !m.errors.length, m.errors);
    await m.browserContext().close();
  }

  console.log('\nFinger');
  const m = await open({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await start(m, 'race', 'hafen');
  // auf langsamen Rechnern läuft die Simulationszeit nach: auf das Ergebnis warten
  ok('Gas-Automatik fährt von selbst', !!(await until(async () => (await sim(m)).player.v > 20, 8000, 'Gas-Automatik')), (await sim(m)).player);
  ok('Touch-Bedienung sichtbar', await m.$eval('#touch', (e) => !e.hidden) && await m.$eval('#acts .gas', (e) => e.hidden));
  const cdp = await m.createCDPSession();
  const center = (sel, fx = 0.5) => m.$eval(sel, (e, fx) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width * fx, y: r.top + r.height / 2 }; }, fx);
  const right = await center('#steerPad', 0.92), drift = await center('#acts .drift'), nitro = await center('#acts .boost');
  await m.evaluate(() => window.__test.set({ v: 40, energy: 90 }));
  const th = (await sim(m)).player.h;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...right, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...right, id: 1 }, { ...drift, id: 2 }] });
  await sleep(450); const ts = (await sim(m)).player; await shot(m, '33-finger-drift');
  ok('zwei Finger: rechts lenken und driften zugleich', Math.atan2(Math.sin(ts.h - th), Math.cos(ts.h - th)) < -0.1 && ts.drift === 1, ts);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); await sleep(500);
  const after = (await sim(m)).player;
  ok('abgebrochene Berührung lässt nichts hängen', Math.abs(after.steer) < 0.05 && after.drift === 0 && await m.$$eval('.act.on, #steerPad.on', (l) => l.length === 0), after);
  await m.evaluate(() => window.__test.set({ energy: 90 }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...nitro, id: 3 }] }); await sleep(500); const nb = (await sim(m)).player; await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  ok('NITRO-Knopf', nb.energy < 85, nb.energy);
  await m.evaluate(() => { const s = JSON.parse(localStorage.getItem('lightgrid_settings') || '{}'); s.autogas = false; localStorage.setItem('lightgrid_settings', JSON.stringify(s)); });
  for (const vp of [{ width: 844, height: 390 }, { width: 390, height: 844 }, { width: 360, height: 640 }]) {
    await m.setViewport({ ...vp, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await m.reload({ waitUntil: 'load' }); await m.waitForFunction(() => window.__game);
    await start(m, 'chase', 'hafen'); await sleep(500);
    const l = await layout(m);
    ok(`ohne Gas-Automatik ${vp.width}x${vp.height}: GAS-Knopf, keine Überlappung`, await m.$eval('#acts .gas', (e) => !e.hidden) && !l.overlap.length && !l.outside.length, l);
    await shot(m, `34-gas-${vp.width}`);
  }
  await m.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await sleep(700);
  ok('Drehen im Rennen: Bild passt sich an', await m.evaluate(() => { const c = document.querySelector('#stage canvas'); return c.width > c.height; }));
  await m.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(200); ok('App im Hintergrund pausiert', (await shell(m)).screen === 'pause');
  ok('Handy fehlerfrei', !m.errors.length, m.errors);

  console.log('\nOhne Netz (PWA)');
  const o = await open({ width: 900, height: 600 }, '');
  await o.waitForFunction(() => navigator.serviceWorker.controller, { timeout: 30000 }); await sleep(800);
  ok('Speichername mit Präfix lightgrid-', await o.evaluate(async () => (await caches.keys()).every((k) => k.startsWith('lightgrid-')) && (await caches.keys()).length === 1));
  await T.offline(); await o.reload({ waitUntil: 'load' }); await o.waitForFunction(() => window.__game, { timeout: 30000 }); await sleep(600);
  ok('lädt ohne Netz und fährt', await panel(o) === 'menu' && (await sim(o)).t > 0.1);
  ok('ohne ?test kein Testzugang', await o.evaluate(() => window.__test === undefined));
} catch (e) { T.abort(e); }
await T.done();
