// Wirtschaft im echten Browser: Boutique, Outfit kaufen und anziehen (Figur sichtbar anders), Auto herholen kostet,
// Spende, Album aus dem Pausenmenü, Garderobe. node tests/economy-browser-test.mjs  (SHOT_DIR=... für Bilder)
import { harness } from './harness.mjs';
const T = await harness();
const { ok, sleep, until, shot } = T;

const panelText = (p) => p.evaluate(() => document.querySelector('#panelBody').textContent);
const panelOpen = (p) => p.evaluate(() => { const e = document.querySelector('#panel'); return !!e && getComputedStyle(e).display !== 'none'; });
const clickBtn = (p, re, within = '#panelBody') => p.evaluate((src, sel) => { const b = [...document.querySelectorAll(sel + ' button')].find((x) => new RegExp(src).test(x.textContent) && !x.disabled); if (b) b.click(); return !!b; }, re.source, within);
const story = (p) => p.evaluate(() => { const s = window.__test.state().story; return { money: s.money, outfits: s.outfits, outfit: s.outfit, donatedTotal: s.donatedTotal, donations: s.donations, cards: s.cards, trust: s.trust, keepsakes: s.keepsakes }; });
// Mittlere Farbe in einem Ausschnitt um Junos Rumpf (Bild zurück in eine Zeichenfläche lesen)
async function torsoColor(p) {
  const pos = await p.evaluate(() => { const t = window.__test, s = t.state().player, a = t.screen(s.x, 1.1, s.z); return { x: a.x !== undefined ? a.x : a[0], y: a.y !== undefined ? a.y : a[1] }; });
  const clip = { x: Math.max(0, pos.x - 26), y: Math.max(0, pos.y - 30), width: 52, height: 60 };
  const buf = await p.screenshot({ clip, encoding: 'base64' });
  const rgb = await p.evaluate(async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; } return [r / n, gg / n, b / n]; }, buf);
  return { rgb, pos };
}

try {
  const p = await T.open({ width: 1280, height: 720 }, '?test&nosw&city=neonbay');
  await p.click('#btnPlay');
  await until(async () => p.evaluate(() => window.__game.sim().tick > 5), 15000, 'Spiel startet');
  await p.evaluate(() => { window.__test.state().quest = null; });
  const shops = await p.evaluate(() => window.__test.shops());
  const boutique = shops.find((s) => s.id === 'nb-boutique');
  ok('Boutique ist in Neon Bay vorhanden', !!boutique, shops.map((s) => s.id));

  // Boutique betreten
  await p.evaluate((s) => window.__test.set({ mode: 'foot', player: { x: s.x, z: s.z, vx: 0, vz: 0 } }), boutique);
  await sleep(500);
  const label = await p.evaluate(() => document.querySelector('#prompt').textContent);
  ok('Boutique: Tür zeigt „betreten“', /betreten/.test(label), label);
  await p.evaluate(() => window.__test.story({ money: 2000 }));
  const before = await story(p);
  // Vorher: Farbe an der Figur (Standardjacke orange); danach schließen wir die Tafel wieder
  await p.keyboard.press('KeyE');
  await until(async () => (await panelOpen(p)) && /Outfit/.test(await panelText(p)), 5000, 'Boutique öffnet');
  const text = await panelText(p);
  ok('Boutique bietet Outfits mit Preis an', /Outfit: Strandhemd/.test(text) && /Outfit: Galamantel/.test(text) && /1500 Geld/.test(text), text.slice(0, 300));
  ok('Boutique-Panel hat einen Album-Knopf', /Album ansehen/.test(text));
  await shot(p, 'eco-boutique');
  ok('Outfit „Hafenmatrose“ (180) kaufen', await clickBtn(p, /^180 Geld/));
  await sleep(300);
  const bought = await story(p);
  ok('Kauf: Geld −180, besessen und getragen', bought.money === before.money - 180 && bought.outfits.includes('matrose') && bought.outfit === 'matrose', bought);
  const said = await panelText(p);
  ok('Kurzhinweis auf das Album nach dem ersten Kauf', /Album/.test(said) && /Gekauft und angezogen/.test(said), said.slice(0, 200));
  // Figur sichtbar anders: Spielfigur steht vor der Kamera; Bild vor und nach dem Umziehen vergleichen
  await clickBtn(p, /verlassen/);
  await sleep(900);
  const c1 = await torsoColor(p); await shot(p, 'eco-figur-matrose');
  ok('Figur trägt jetzt blau (nicht mehr orange)', c1.rgb[2] > c1.rgb[0] - 6 || c1.rgb[0] < 120, c1);
  // Garderobe aus dem Pausenmenü
  await p.click('#btnPause'); await sleep(300);
  await p.click('#btnWardrobe');
  await until(async () => panelOpen(p), 3000, 'Garderobe');
  const wt = await panelText(p);
  ok('Garderobe zeigt Outfits, getragenes markiert', /Garderobe/.test(await p.evaluate(() => document.querySelector('#panelTitle').textContent)) && /getragen/.test(wt) && /Hafenmatrose/.test(wt), wt.slice(0, 200));
  const tiles = await p.evaluate(() => document.querySelectorAll('#panelBody .tile canvas').length);
  ok('Garderobe: Vorschau je Outfit (10 Kacheln)', tiles === 10, tiles);
  const blank = await p.evaluate(() => [...document.querySelectorAll('#panelBody .tile canvas')].slice(0, 2).map((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const s = new Set(); for (let i = 0; i < d.length; i += 40) s.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return s.size; }));
  ok('Vorschaubilder sind gemalt (viele Farben)', blank.every((n) => n > 4), blank);
  await shot(p, 'eco-garderobe');
  await clickBtn(p, /Anziehen/);   // einziges anziehbares: Standard
  await sleep(200);
  ok('Umziehen in der Garderobe wirkt (Wachtjacke)', (await story(p)).outfit === 'standard');
  await p.click('#panelClose'); await p.click('#btnResume'); await sleep(900);
  const c2 = await torsoColor(p); await shot(p, 'eco-figur-standard');
  ok('Figur sieht nach dem Umziehen anders aus', Math.hypot(c1.rgb[0] - c2.rgb[0], c1.rgb[1] - c2.rgb[1], c1.rgb[2] - c2.rgb[2]) > 6, [c1.rgb, c2.rgb]);
  // Neon-Jacke kaufen und im Bild prüfen
  await p.evaluate(() => { window.__test.state().story.outfits.push('neon'); });
  await p.click('#btnPause'); await sleep(300); await p.click('#btnWardrobe'); await sleep(300);
  await p.evaluate(() => [...document.querySelectorAll('#panelBody .tile')].find((t) => t.dataset.outfit === 'neon').querySelector('button').click()); await sleep(200);
  await p.click('#panelClose'); await p.click('#btnResume');
  await sleep(900);
  const c3 = await torsoColor(p); await shot(p, 'eco-figur-neon');
  ok('Figur mit Neon-Jacke unterscheidet sich vom Standard', Math.hypot(c3.rgb[0] - c2.rgb[0], c3.rgb[1] - c2.rgb[1], c3.rgb[2] - c2.rgb[2]) > 6, [c2.rgb, c3.rgb]);
  await p.click('#btnPause'); await sleep(300); await p.click('#btnWardrobe'); await sleep(300);
  await p.evaluate(() => [...document.querySelectorAll('#panelBody .tile')].find((t) => t.dataset.outfit === 'standard').querySelector('button').click());
  await p.click('#panelClose'); await p.click('#btnResume'); await sleep(300);

  // Auto herholen kostet Geld
  await p.evaluate(() => { const t = window.__test, s = t.state().player; t.set({ mode: 'foot', car: { x: s.x + 120, z: s.z, damage: 30 } }); t.story({ money: 40 }); });
  await p.click('#btnPause'); await sleep(300);
  const recLabel = await p.evaluate(() => document.querySelector('#btnRecover').textContent);
  ok('Knopf zeigt die Kosten vorher (hier 10 + 18 + 60 = 88)', /88 Geld/.test(recLabel), recLabel);
  const carBefore = await p.evaluate(() => ({ x: window.__test.state().car.x, d: window.__test.state().car.damage }));
  await p.click('#btnRecover'); await sleep(400);
  const poor = await p.evaluate(() => ({ money: window.__test.state().story.money, car: window.__test.state().car.x, d: window.__test.state().car.damage, toast: document.querySelector('#toast').textContent }));
  ok('zu wenig Geld: nichts passiert, Meldung nennt die Kosten', poor.money === 40 && poor.car === carBefore.x && poor.d === 30 && /kostet 88/.test(poor.toast), poor);
  await p.evaluate(() => window.__test.story({ money: 100 }));
  await p.click('#btnPause'); await sleep(300);
  await p.click('#btnRecover'); await sleep(400);
  const paid = await p.evaluate(() => { const t = window.__test.state(); return { money: t.story.money, d: t.car.damage, dist: Math.hypot(t.car.x - t.player.x, t.car.z - t.player.z), toast: document.querySelector('#toast').textContent }; });
  ok('genug Geld: 88 bezahlt, Wagen heil und in der Nähe', paid.money === 12 && paid.d === 0 && paid.dist < 80 && /Kosten/.test(paid.toast), paid);
  // Aufgabe: kostenlos
  await p.evaluate(() => { const t = window.__test, s = t.state().player; t.set({ car: { x: s.x + 120, z: s.z, damage: 50 } }); t.story({ money: 0 }); t.start('m11', true); });
  await sleep(300);
  await p.click('#btnPause'); await sleep(300);
  const free = await p.evaluate(() => document.querySelector('#btnRecover').textContent);
  ok('in der Aufgabe: kostenlos angezeigt', /kostenlos/.test(free), free);
  await p.click('#btnResume'); await sleep(200);
  await p.evaluate(() => { window.__test.state().quest = null; });

  // Spende am Kiosk
  const kiosk = shops.find((s) => s.id === 'nb-kiosk');
  await p.evaluate((s) => { window.__test.set({ mode: 'foot', player: { x: s.x, z: s.z, vx: 0, vz: 0 } }); window.__test.story({ money: 6000 }); }, kiosk);
  await sleep(500); await p.keyboard.press('KeyE');
  await until(async () => (await panelOpen(p)) && /Spende/.test(await panelText(p)), 5000, 'Kiosk');
  const btns = await p.evaluate(() => [...document.querySelectorAll('#panelBody .donate button')].map((b) => b.textContent));
  ok('Spende bietet 100 / 500 / 2000 zur Wahl', btns.join('|') === '100 Geld|500 Geld|2000 Geld', btns);
  await shot(p, 'eco-spende');
  const t0 = (await story(p)).trust;
  await p.evaluate(() => [...document.querySelectorAll('#panelBody .donate button')].find((b) => /^500/.test(b.textContent)).click()); await sleep(300);
  const d1 = await story(p);
  ok('Spende 500: Geld −500, Gesamtsumme 500, Vertrauen steigt', d1.money === 5500 && d1.donatedTotal === 500 && d1.trust > t0, d1);
  ok('Dankende Meldung im Panel', /Gönner/.test(await panelText(p)), (await panelText(p)).slice(0, 200));
  await p.evaluate(() => [...document.querySelectorAll('#panelBody .donate button')].find((b) => /^2000/.test(b.textContent)).click()); await sleep(300);
  await p.evaluate(() => [...document.querySelectorAll('#panelBody .donate button')].find((b) => /^2000/.test(b.textContent)).click()); await sleep(300);
  ok('mehrfach spenden möglich, Summe wächst', (await story(p)).donatedTotal === 4500 && (await story(p)).keepsakes.includes('Wohltäter-Medaille'), await story(p));
  // Album aus dem Laden
  ok('Album-Zugang im Laden', await clickBtn(p, /Album ansehen/));
  await sleep(300);
  ok('Album öffnet aus dem Laden', /Postkarten/.test(await p.evaluate(() => document.querySelector('#panelBody .tabs').textContent)));
  await p.click('#panelClose'); await sleep(200);
  await p.click('#btnResume'); await sleep(200);

  // Album aus dem Pausenmenü
  await p.evaluate(() => { window.__test.story({ cards: ['nb-1', 'nb-2', 'nb-3', 'nb-4', 'nb-5', 'nb-6', 'kh-2', 'so-3'] }); });
  await p.click('#btnPause'); await sleep(300);
  await p.click('#btnAlbum'); await until(async () => panelOpen(p), 3000, 'Album');
  ok('Album-Knopf im Pausenmenü öffnet das Album', /Album/.test(await p.evaluate(() => document.querySelector('#panelTitle').textContent)));
  const tab = await p.evaluate(() => [...document.querySelectorAll('#panelBody .tabs button')].map((b) => b.textContent));
  ok('Reiter Postkarten, Outfits, Fahrzeuge, Spenden', tab.join('|') === 'Postkarten|Outfits|Fahrzeuge|Spenden', tab);
  const grid = await p.evaluate(() => ({ tiles: document.querySelectorAll('#panelBody .tile canvas').length, lock: document.querySelectorAll('#panelBody .tile.lock').length }));
  ok('18 Kacheln mit Bild, 10 davon noch gesperrt', grid.tiles === 18 && grid.lock === 10, grid);
  const art = await p.evaluate(() => { const cs = [...document.querySelectorAll('#panelBody .tile:not(.lock) canvas')]; return cs.map((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const s = new Set(); for (let i = 0; i < d.length; i += 16) s.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); return s.size; }); });
  ok('Postkartenbilder sind gemalt, nicht leer (je >15 Farbtöne)', art.length === 8 && art.every((n) => n > 15), art);
  await shot(p, 'eco-album-karten');
  await p.evaluate(() => document.querySelector('#panelBody .tile[data-card="nb-2"]').click()); await sleep(200);
  const big = await p.evaluate(() => { const c = document.querySelector('#panelBody .artbig'); return c ? { w: c.width, t: document.querySelector('#panelBody .lead').textContent } : null; });
  ok('Klick auf Karte: Großansicht mit Titel', big && big.w > 300 && /Kran/.test(big.t), big);
  await shot(p, 'eco-album-gross');
  await clickBtn(p, /Zurück zum Album/); await sleep(150);
  await p.evaluate(() => document.querySelector('#panelBody .tabs [data-tab="outfits"]').click()); await sleep(200);
  const ot = await panelText(p);
  ok('Reiter Outfits zeigt Besitz', /Outfits \d+ von 10/.test(ot) && /Hafenmatrose/.test(ot) && /Neon-Jacke/.test(ot), ot.slice(0, 200));
  await shot(p, 'eco-album-outfits');
  await p.evaluate(() => document.querySelector('#panelBody .tabs [data-tab="vehicles"]').click()); await sleep(200);
  ok('Reiter Fahrzeuge lädt', /Fahrzeug/.test(await panelText(p)));
  await p.evaluate(() => document.querySelector('#panelBody .tabs [data-tab="donations"]').click()); await sleep(200);
  const dt = await panelText(p);
  ok('Reiter Spenden: Wohltäter-Fortschritt, Ziele, Medaille', /Wohltäter/.test(dt) && /4500 Geld/.test(dt) && /Tierheim/.test(dt) && /Wasserstelle/.test(dt) && /Kinderküche/.test(dt) && /Wohltäter-Medaille \(erhalten\)/.test(dt), dt.slice(0, 300));
  await shot(p, 'eco-album-spenden');

  // Speichern und Neuladen behält Kleidung und Spenden
  await p.evaluate(() => { window.__test.state().story.outfits.push('gala'); });
  await p.click('#panelClose'); await p.click('#btnWardrobe'); await sleep(300);
  await p.evaluate(() => [...document.querySelectorAll('#panelBody .tile')].find((t) => t.dataset.outfit === 'gala').querySelector('button').click());
  await p.click('#panelClose'); await p.click('#btnSave'); await sleep(300);
  await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__game, { timeout: 30000 });
  await p.click('#btnPlay'); await until(async () => p.evaluate(() => window.__game.sim().tick > 5), 15000, 'neu geladen');
  const re = await story(p);
  ok('nach dem Neuladen: Gala-Outfit, Spenden, Medaille da', re.outfit === 'gala' && re.outfits.includes('gala') && re.donatedTotal === 4500, re);
  await sleep(700); await shot(p, 'eco-figur-gala');
  ok('keine Konsolenfehler', p.errors.length === 0, p.errors.slice(0, 3));
  ok('keine externen Anfragen', p.external.length === 0, p.external);
  await p.close();
} finally { await T.done(); }
