// Stadtkarte und Wegmarker im echten Browser: node tests/map-browser-test.mjs
// Klick auf die Minikarte, Marker setzen und löschen, Entfernung im HUD, Esc/M, Speichern und Laden,
// Erreichen, Aufgabe hat Vorrang, alle drei Städte, Handy mit Touch (390x780).
import { harness } from './harness.mjs';
const T = await harness();
const { ok, sleep, until, shot } = T;
const mapUp = (p) => p.evaluate(() => !!document.querySelector('#fullmapCanvas') && !document.querySelector('#panel').hidden);
const scr = (p) => p.evaluate(() => window.__game.shell().screen);
const pins = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.__test.pins())));
const here = (p) => p.evaluate(() => { const s = window.__test.state(); return s.mode === 'car' ? { x: s.car.x, z: s.car.z } : { x: s.player.x, z: s.player.z }; });
const badge = (p) => p.evaluate(() => { const e = document.querySelector('#pinBadge'); return e && !e.hidden && e.getClientRects().length ? e.textContent : null; });
// Freier Punkt in der Nähe der Figur (in Karte und Stadt), von der Welt gelesen
const spot = (p, dx, dz) => p.evaluate((dx, dz) => { const s = window.__test.state(); const o = s.mode === 'car' ? s.car : s.player; return { x: Math.round(o.x + dx), z: Math.round(o.z + dz) }; }, dx, dz);
async function start(p, city) {
  await p.click('#btnPlay');
  await until(() => p.evaluate(() => window.__game.sim().tick > 5), 15000, city + ' startet');
  await p.evaluate(() => { window.__test.state().quest = null; });
}
async function openByMinimap(p, touch) {
  if (touch) await p.touchscreen.tap(...(await p.$eval('#mapBox', (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })));
  else await p.click('#mapBox');
  return until(() => mapUp(p), 5000, 'Karte offen');
}
async function clickWorld(p, x, z, touch) {
  const [cx, cy] = await p.evaluate((x, z) => window.__test.map.project(x, z), x, z);
  if (touch) await p.touchscreen.tap(cx, cy); else await p.mouse.click(cx, cy);
  await sleep(150);
}
try {
  for (const city of ['neonbay', 'kronhafen', 'solseco']) {
    console.log('\n' + city + ' (Desktop)');
    const p = await T.open({ width: 1280, height: 720 }, `?test&nosw&city=${city}`);
    await start(p, city);
    ok(city + ': Spiel läuft, noch keine Marker', (await scr(p)) === 'play' && Object.keys(await pins(p)).length === 0);
    ok(city + ': Klick auf die Minikarte öffnet die Stadtkarte', !!(await openByMinimap(p, false)));
    ok(city + ': Spiel pausiert, Schließen-Knopf mindestens 44 px', (await scr(p)) === 'pause' && (await p.$eval('#panelClose', (e) => { const r = e.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; })));
    await sleep(500); await shot(p, 'karte-' + city + '-leer');
    const fits = await p.evaluate(() => { const c = document.querySelector('#fullmapCanvas').getBoundingClientRect(); return c.width > 300 && c.height > 300 && c.right <= innerWidth && c.bottom <= innerHeight; });
    ok(city + ': Karte passt in das Fenster', fits);
    // Canvas zeigt Inhalt (nicht leer)
    const painted = await p.$eval('#fullmapCanvas', (c) => { const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data; const seen = new Set(); for (let i = 0; i < d.length; i += 4 * 997) seen.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return seen.size; });
    ok(city + ': Karte gezeichnet (mehrere Farben)', painted >= 5, painted);
    const a = await spot(p, 60, 0);
    await clickWorld(p, a.x, a.z);
    let list = (await pins(p))[city] || [];
    ok(city + ': Klick setzt einen Marker an der angeklickten Stelle', list.length === 1 && Math.hypot(list[0].x - a.x, list[0].z - a.z) < 3, list);
    ok(city + ': Marker liegt in der Stadt', list.length === 1 && Math.abs(list[0].x) < 296 && Math.abs(list[0].z) < 296);
    ok(city + ': Anzeige meldet den Marker', /Marker gesetzt/.test(await p.$eval('.fmStatus', (e) => e.textContent)));
    // zweiter Marker, dann einen durch Antippen löschen
    const b = await spot(p, -50, 40); await clickWorld(p, b.x, b.z);
    ok(city + ': zweiter Marker', ((await pins(p))[city] || []).length === 2);
    await clickWorld(p, b.x, b.z);
    list = (await pins(p))[city] || [];
    ok(city + ': Antippen eines Markers löscht ihn', list.length === 1 && Math.hypot(list[0].x - a.x, list[0].z - a.z) < 3, list);
    await shot(p, 'karte-' + city + '-marker');
    await p.keyboard.press('Escape');
    ok(city + ': Esc schließt die Karte und das Spiel läuft', !!(await until(async () => (await scr(p)) === 'play' && !(await mapUp(p)), 4000, 'Esc')));
    await sleep(600);
    const bt = await badge(p), me = await here(p), d = Math.hypot(list[0].x - me.x, list[0].z - me.z), shown = bt && +/(\d+) m/.exec(bt)[1];
    ok(city + ': HUD zeigt die Entfernung in Metern', bt && Math.abs(shown - d) <= 3, [bt, d]);
    const nav = await p.evaluate(() => window.__game.nav());
    ok(city + ': Wegführung zeigt auf den Marker (Leitstrahl-Ziel)', nav && Math.hypot(nav.x - list[0].x, nav.z - list[0].z) < 1, nav && [nav.x, nav.z]);
    // M öffnet und schließt
    await p.keyboard.press('KeyM');
    ok(city + ': Taste M öffnet', !!(await until(() => mapUp(p), 3000, 'M auf')) && (await scr(p)) === 'pause');
    await p.keyboard.press('KeyM');
    ok(city + ': Taste M schließt', !!(await until(async () => (await scr(p)) === 'play' && !(await mapUp(p)), 3000, 'M zu')));
    // Marker bleibt nach Speichern und Laden
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await sleep(2500);
    await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__game, { timeout: 30000 });
    await p.click('#btnPlay'); await until(() => p.evaluate(() => window.__game.sim().tick > 5), 15000, 'nach Neuladen');
    const after = (await pins(p))[city] || [];
    ok(city + ': Marker nach Speichern und Laden noch da', after.length === 1 && after[0].x === list[0].x && after[0].z === list[0].z, after);
    // Löschen-Knopf
    await p.keyboard.press('KeyM'); await until(() => mapUp(p), 3000, 'M auf');
    await sleep(400); await p.click('#fmClear'); await sleep(200);
    ok(city + ': „Marker löschen“ entfernt alle', Object.keys(await pins(p)).length === 0 && (await p.$eval('#fmClear', (e) => e.disabled)));
    // Erreichen: Marker 40 m entfernt setzen, hinlaufen (hineinversetzen)
    const c = await spot(p, 40, 0); await clickWorld(p, c.x, c.z);
    await p.keyboard.press('Escape'); await until(async () => (await scr(p)) === 'play', 3000, 'zu');
    await p.evaluate((c) => window.__test.set({ mode: 'foot', player: { x: c.x - 5, z: c.z, vx: 0, vz: 0 } }), c);
    ok(city + ': Marker verschwindet beim Erreichen', !!(await until(async () => Object.keys(await pins(p)).length === 0, 4000, 'erreicht')));
    ok(city + ': Meldung beim Erreichen', /Marker erreicht/.test(await p.$eval('#toast', (e) => e.textContent)));
    await sleep(400); ok(city + ': Entfernungsanzeige weg', (await badge(p)) === null);
    ok(city + ': keine Konsolenfehler', p.errors.length === 0, p.errors.slice(0, 3));
    if (city === 'neonbay') {
      // Aufgabe hat Vorrang: Wegführung zeigt auf das Aufgabenziel, der Marker bleibt sichtbar
      await p.keyboard.press('KeyM'); await until(() => mapUp(p), 3000, 'M auf'); await sleep(400);
      const e = await spot(p, 70, 20); await clickWorld(p, e.x, e.z); await p.keyboard.press('Escape'); await until(async () => (await scr(p)) === 'play', 3000, 'zu');
      await p.evaluate(() => { window.__test.start('m13', true); }); await sleep(900);
      const g = await p.evaluate(() => window.__game.guide()), nv = await p.evaluate(() => window.__game.nav());
      const t = g && g.targets && g.targets.find((q) => !q.noArrow);
      ok('Neon Bay: mit Aufgabe zeigt die Wegführung auf das Aufgabenziel', t && nv && Math.hypot(nv.x - t.x, nv.z - t.z) < 1, [t, nv && [nv.x, nv.z]]);
      ok('Neon Bay: Marker bleibt gespeichert und sichtbar (Entfernung im HUD)', (await pins(p)).neonbay.length === 1 && (await badge(p)) !== null);
      await shot(p, 'karte-neonbay-aufgabe');
      await p.keyboard.press('KeyM'); await until(() => mapUp(p), 3000, 'M auf'); await sleep(500); await shot(p, 'karte-neonbay-aufgabe-offen');
      await p.keyboard.press('Escape'); await sleep(300);
    }
    await p.close();
  }

  // Handy
  for (const city of ['neonbay', 'solseco']) {
    console.log('\n' + city + ' (Handy 390x780, Touch)');
    const m = await T.open({ width: 390, height: 780, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, `?test&nosw&city=${city}`);
    await start(m, city);
    ok(city + ' Handy: Tipp auf die Minikarte öffnet die Stadtkarte', !!(await openByMinimap(m, true)));
    await sleep(600);
    const lay = await m.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; }; return { close: r('#panelClose'), cv: r('#fullmapCanvas'), bar: r('.fmBar'), clear: r('#fmClear'), zin: r('#fmZoomIn'), vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth }; });
    ok(city + ' Handy: Schließen-Knopf mindestens 44 px', lay.close && lay.close.w >= 44 && lay.close.h >= 44, lay.close);
    ok(city + ' Handy: Karte und Knöpfe passen in 390 x 780, kein Seitenrutsch', lay.cv.l >= 0 && lay.cv.r <= lay.vw && lay.bar.b <= lay.vh && lay.cv.w > 330 && lay.cv.h > 330 && lay.sw <= lay.vw, lay);
    ok(city + ' Handy: Bedienknöpfe mindestens 44 px', [lay.clear, lay.zin].every((b) => b && b.h >= 44 && b.w >= 44), [lay.clear, lay.zin]);
    await shot(m, 'karte-' + city + '-handy-leer');
    const a = await spot(m, 50, -30);
    await clickWorld(m, a.x, a.z, true);
    let list = (await pins(m))[city] || [];
    ok(city + ' Handy: Tippen setzt einen Marker', list.length === 1 && Math.hypot(list[0].x - a.x, list[0].z - a.z) < 4, list);
    // Zoom per Knopf und Marker bleibt treffbar
    await m.touchscreen.tap(lay.zin.l + lay.zin.w / 2, lay.zin.t + lay.zin.h / 2); await sleep(200);
    const z = await m.evaluate(() => window.__test.map.view().zoom);
    ok(city + ' Handy: Plus vergrößert', z > 1.3, z);
    await shot(m, 'karte-' + city + '-handy-marker');
    await m.touchscreen.tap(lay.close.l + lay.close.w / 2, lay.close.t + lay.close.h / 2);
    ok(city + ' Handy: Schließen-Knopf schließt, Spiel läuft', !!(await until(async () => (await scr(m)) === 'play' && !(await mapUp(m)), 4000, 'zu')));
    await sleep(500);
    const bt = await badge(m);
    ok(city + ' Handy: Entfernung im HUD', !!bt && /Marker \d+ m/.test(bt), bt);
    const pos = await m.evaluate(() => { const r = (s) => { const e = document.querySelector(s); const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }; return { badge: r('#pinBadge'), map: r('#mapBox') }; });
    ok(city + ' Handy: Anzeige sitzt unten an der Minikarte und im Bild', pos.badge[0] >= 0 && pos.badge[2] <= 390 && Math.abs((pos.badge[0] + pos.badge[2]) / 2 - (pos.map[0] + pos.map[2]) / 2) < 6, pos);
    await shot(m, 'karte-' + city + '-handy-spiel');
    ok(city + ' Handy: keine Konsolenfehler', m.errors.length === 0, m.errors.slice(0, 3));
    await m.close();
  }
} catch (e) { T.abort(e); } finally { await T.done(); }
