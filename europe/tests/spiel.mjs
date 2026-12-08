// Rheinfunk (Spielbereich Düsseldorf Mitte) und Stadtleben: Intro, M1 bis Trude, zu Fuß, Funkauftrag, Verkehr, Passanten, Garage. node tests/spiel.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), puppeteer = require('puppeteer-core');
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'shots-spiel'); fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
const server = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep) || q.url === '/') f = path.join(root, 'index.html'); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = process.env.BASE || 'http://127.0.0.1:' + server.address().port + '/';   // BASE=https://… prüft die Live-Seite
if (process.env.BASE) console.log('  Live-Test gegen ' + base);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--ignore-gpu-blocklist'] });
let pass = 0, fail = 0; const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); } };
try {
  const p = await browser.newPage(), errors = []; p.on('pageerror', (e) => errors.push(process.env.DBG ? String(e.stack).slice(0, 600) : String(e).slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/wikimedia|net::/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.setViewport({ width: 1280, height: 720 }); await p.goto(base + '?test&city=duesseldorf&spiel', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.evaluate(() => localStorage.clear());
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__eu && !document.getElementById('boot'), { timeout: 120000 });
  const w = (ms) => new Promise((r) => setTimeout(r, ms)), ev = (f, a) => p.evaluate(f, a), G = () => ev(() => window.__eu.game.state());
  ok('Spiel geladen', await ev(() => !!window.__eu.game));
  ok('Menü-Link Rheinfunk markiert', await ev(() => document.querySelector('#cities a[data-game]').classList.contains('on') && !document.querySelector('#cities a[data-city=duesseldorf]:not([data-game])').classList.contains('on')));
  await p.waitForFunction(() => window.__eu.idle(), { timeout: 90000 }); await w(1500);
  // Stadtleben
  const life = await ev(() => window.__eu.life.stats());
  ok('Verkehr fährt', life.cars >= 10, life); ok('Passanten unterwegs', life.peds >= 20 && life.drawn > 5, life);
  const moved = await ev(async () => { const T = window.__eu.life.traffic, a = T.map((o) => [o.x, o.z]); await new Promise((r) => setTimeout(r, 1500)); return T.slice(0, a.length).filter((o, i) => Math.hypot(o.x - a[i][0], o.z - a[i][1]) > 1).length; });
  ok('Autos bewegen sich', moved >= 4, moved);
  await p.screenshot({ path: path.join(out, '1-verkehr.png') });
  // Startmenü (Aufbau aus Neon Bay): Titel, Losfahren
  ok('Startmenü sichtbar', await ev(() => !!document.getElementById('rfm-play') && window.__eu.menu.paused()));
  await p.screenshot({ path: path.join(out, '0-menue.png') });
  await p.click('#rfm-play'); await w(900);
  ok('Spiel startet nach Losfahren', await ev(() => !window.__eu.menu.paused() && !!window.__eu.game.card()));
  // Intro und M1-Karte wegklicken
  for (let i = 0; i < 12 && (await ev(() => !!window.__eu.game.card())); i++) { await ev(() => window.__eu.game.next()); await w(150); }
  let st = await G(); ok('M1 läuft (Fahrt zur Zentrale)', st.mission === 'm1-zentrale', st);
  ok('HUD sichtbar', await ev(() => !!document.getElementById('rf-hud')));
  // zur Zentrale teleportieren und anhalten
  const zc = await ev(() => { const r = window.__eu.game.resolve({ corner: ['Bilker Allee', 'Friedrichstraße'] }); return r && [r.x, r.z]; });
  ok('Ecke Bilker Allee/Friedrichstraße gefunden', !!zc, zc);
  await ev(([x, z]) => { const c = window.__eu.car; c.x = x; c.z = z; c.v = 0; }, zc); await w(2500);
  st = await G(); ok('Ziel erreicht -> Aussteigen gefordert', st.step >= 2, st);
  await p.keyboard.press('KeyE'); await w(600);
  st = await G(); ok('zu Fuß', st.onFoot, st);
  await p.keyboard.down('KeyW'); await w(1200); await p.keyboard.up('KeyW');
  const wk = (await G()).walker; ok('Daniel läuft', Math.hypot(wk.x - zc[0], wk.z - zc[1]) > 0.8 || wk.v > 0, wk);
  await p.screenshot({ path: path.join(out, '2-zu-fuss.png') });
  // Trude steht an der Zentrale: hinlaufen per Teleport, ansprechen
  await p.waitForFunction(() => window.__eu.game.state().people.includes('trude'), { timeout: 20000 }).catch(() => {});
  st = await G(); ok('Trude steht in der Stadt', st.people.includes('trude'), st.people);
  await ev(() => { const g = window.__eu.game, t = g.npcPos('trude'); if (t) { const P = g.walkerP(); P.x = t[0] + 1.2; P.z = t[1]; } });
  await w(300); await p.keyboard.press('KeyE'); await w(500);
  ok('Gespräch mit Trude öffnet Karte', await ev(() => !!window.__eu.game.card()));
  await w(300); ok('Porträt aus Neon Bay in der Karte', await ev(() => !!document.querySelector('#rf-card canvas.pt')));
  await p.screenshot({ path: path.join(out, '3-trude.png') });
  for (let i = 0; i < 15 && (await ev(() => !!window.__eu.game.card())); i++) { await ev(() => window.__eu.game.next()); await w(150); }
  st = await G(); ok('M1 abgeschlossen, Geld bekommen', st.euro >= 40 && !st.mission, st);
  // Pause mit Esc, Aufträge-Tafel
  await p.keyboard.press('Escape'); await w(300);
  ok('Pause mit Esc', await ev(() => window.__eu.menu.screen() === 'pause'));
  await p.click('#rfm-tasks'); await w(300);
  ok('Aufträge-Tafel zeigt erledigte Mission', await ev(() => /erledigt/.test(document.getElementById('rfm').textContent)));
  await p.screenshot({ path: path.join(out, '3-pause-auftraege.png') });
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await w(300);
  ok('weiter nach Esc', await ev(() => window.__eu.menu.screen() === 'play'));
  // Funkfahrt komplett: Angebot, Navi-Wahl, Fahrgast wartet, einsteigen, Ziel, bezahlen, Fahrgast geht
  await ev(() => window.__eu.game.toCar()); await w(300);
  const euro0 = (await G()).euro;
  await ev(() => window.__eu.game.forceKind('taxi'));
  const of = await ev(() => { const o = window.__eu.game.forceOffer(); return o && { from: o.from.label, to: o.to.label }; });
  ok('Funkauftrag mit echten Straßen', of && / Ecke /.test(of.from), of);
  await ev(() => { window.__eu.game.acceptOffer(); }); await w(400); await ev(() => window.__eu.game.quizPick(0)); await w(800);
  const tp = async () => { const g = await ev(() => window.__eu.game.goalAt()); if (g) await ev(([x, z]) => { const c = window.__eu.car; c.x = x; c.z = z; c.v = 0; }, g); return g; };
  ok('Fahrgast wartet an der Ecke', !!(await ev(() => window.__eu.game.pax())));
  await tp(); await w(1500);
  ok('Fahrgast steigt ein', !(await ev(() => window.__eu.game.pax())) && !!(await ev(() => window.__eu.game.goalAt())));
  await tp(); await w(1500);
  const after = await G();
  ok('Fahrt bezahlt', after.euro > euro0 && !after.job, [euro0, after.euro]);
  ok('Fahrgast steigt am Ziel aus', !!(await ev(() => window.__eu.game.pax())));
  await p.screenshot({ path: path.join(out, '4-fahrgast-aus.png') });
  // Abbrechen über das Pausemenü
  await ev(() => { window.__eu.game.forceOffer(); window.__eu.game.acceptOffer(); }); await w(400); await ev(() => window.__eu.game.quizPick(1)); await w(600);
  await ev(() => window.__eu.game.forceKind(null));
  await p.keyboard.press('Escape'); await w(300);
  ok('Pausemenü bietet Abbrechen', await ev(() => !!document.getElementById('rfm-cancel')));
  await p.click('#rfm-cancel'); await w(1200);
  ok('Fahrt abgebrochen', await ev(() => !window.__eu.game.job() && !window.__eu.game.pax() && !document.documentElement.classList.contains('rf-nonavi')));
  // Mission 2 „Ortskunde, Jung!“: an der Zentrale mit E starten, Ziele anfahren, Quiz beantworten
  await ev(([x, z]) => { const c = window.__eu.car; c.x = x; c.z = z; c.v = 0; }, zc); await w(1200);
  await p.keyboard.press('KeyE'); await w(600);
  ok('Mission 2 startet an der Zentrale', (await G()).mission === 'm2-ortskunde', await G());
  let quizzes = 0, gotos = 0;
  for (let i = 0; i < 80; i++) {
    const s2 = await G(); if (!s2.mission) break; if (process.env.DBG) console.log('    m2', s2.step, JSON.stringify(s2.vars));
    const c2 = await ev(() => { const c = window.__eu.game.card(); return c ? (c.pick ? 'quiz' : 'card') : null; });
    if (c2 === 'quiz') { quizzes++; await ev(() => window.__eu.game.quizPick(0)); }
    else if (c2 === 'card') await ev(() => window.__eu.game.next());
    else { const g = await ev(() => window.__eu.game.goalAt()); if (g) { gotos++; await ev(async ([gx, gz]) => { const c = window.__eu.car, x0 = c.x, z0 = c.z; for (let k = 1; k <= 8; k++) { const t = k / 9; c.x = x0 + (gx - x0) * t; c.z = z0 + (gz - z0) * t; c.v = 4; c.h = Math.atan2(gx - x0, gz - z0); await new Promise((r) => setTimeout(r, 450)); } c.x = gx; c.z = gz; c.v = 0; }, g); } }
    await w(c2 ? 250 : 1200);
  }
  const m2 = await G();
  ok('Mission 2 läuft durch (Ziele und Quizfragen)', !m2.mission && gotos >= 4 && quizzes >= 2, { gotos, quizzes, m2: m2.mission });
  console.log((await ev(() => window.__eu.game.S.done.includes('m2-ortskunde'))) ? '    Mission 2 bestanden' : '    Mission 2 durchgefallen (Zufallsantworten)');
  // Mission 3 „Radschläger-Rallye“: Auto-Etappen, dann zu Fuß (Mission 2 ggf. als bestanden setzen, falls Zufallsantworten durchgefallen sind)
  await ev(() => { const S = window.__eu.game.S; if (!S.done.includes('m2-ortskunde')) S.done.push('m2-ortskunde'); });
  await ev(([x, z]) => { const c = window.__eu.car; c.x = x; c.z = z; c.v = 0; }, zc); await w(1200);
  ok('Zentrale bietet Mission 3 an', await ev(() => /Radschläger/.test(document.getElementById('rf-hint').textContent)));
  await p.keyboard.press('KeyE'); await w(600);
  ok('Mission 3 startet', (await G()).mission === 'm3-rallye');
  let footLegs = 0;
  for (let i = 0; i < 80; i++) {
    const s3 = await G(); if (!s3.mission) break;
    const c3 = await ev(() => !!window.__eu.game.card());
    if (c3) { await ev(() => window.__eu.game.next()); await w(250); continue; }
    const g = await ev(() => window.__eu.game.goalAt());
    if (!g && !s3.onFoot) { await ev(() => { window.__eu.car.v = 0; }); await p.keyboard.press('KeyE'); await w(500); continue; }
    if (g) { if (s3.onFoot) footLegs++; await ev(async ([gx, gz]) => { const G = window.__eu.game, foot = G.onFoot(), o = foot ? G.walkerP() : window.__eu.car, x0 = o.x, z0 = o.z; for (let k = 1; k <= 6; k++) { const t = k / 7; o.x = x0 + (gx - x0) * t; o.z = z0 + (gz - z0) * t; if (!foot) window.__eu.car.v = 4; await new Promise((r) => setTimeout(r, 400)); } o.x = gx; o.z = gz; if (!foot) window.__eu.car.v = 0; }, g); }
    await w(900);
  }
  const m3 = await ev(() => window.__eu.game.S.done.includes('m3-rallye'));
  ok('Mission 3 geschafft, zwei Etappen zu Fuß', m3 && footLegs >= 2, { m3, footLegs });
  await p.screenshot({ path: path.join(out, '6-rallye.png') });

  // Antworten im Dialog lesbar (dunkle Schrift auf hellem Grund)
  await ev(() => window.__eu.game.toCar()); await w(300);
  await ev(() => { window.__eu.game.forceKind('kurier'); window.__eu.game.forceOffer(); window.__eu.game.acceptOffer(); }); await w(400);
  const col = await ev(() => { const b = document.querySelector('#rf-card .opts button'); return b && getComputedStyle(b).color; });
  ok('Antworten im Dialog lesbar', col === 'rgb(34, 28, 20)', col);
  await p.screenshot({ path: path.join(out, '7-antworten.png') });
  await ev(() => window.__eu.game.quizPick(0)); await w(600);
  // Funkjob-Arten: Kurier (Paket statt Fahrgast), Eilfahrt, Stadtrundfahrt (Fotostopp)
  const tpCar = async () => { const g = await ev(() => window.__eu.game.goalAt()); if (g) await ev(([x, z]) => { const c = window.__eu.car; c.x = x; c.z = z; c.v = 0; }, g); return g; };
  ok('Kurier: Paket statt Fahrgast', !(await ev(() => window.__eu.game.pax())) && (await G()).job);
  for (let i = 0; i < 6 && (await G()).job; i++) { await tpCar(); await w(1400); }
  for (const k of ['eil', 'rund']) {
    await ev((k) => { window.__eu.game.forceKind(k); window.__eu.game.forceOffer(); window.__eu.game.acceptOffer(); }, k); await w(400); await ev(() => window.__eu.game.quizPick(0)); await w(600);
    for (let i = 0; i < 8 && (await G()).job; i++) { await tpCar(); await w(1400); }
  }
  await ev(() => window.__eu.game.forceKind(null));
  const bk = await ev(() => window.__eu.game.S.byKind || {});
  ok('Kurier, Eilfahrt und Stadtrundfahrt abgeschlossen', bk.kurier >= 1 && bk.eil >= 1 && bk.rund >= 1, bk);

  // Nebenaufträge
  const sd = await ev(() => window.__eu.game.sides().map((q) => q.id + ':' + (q.open ? 'offen' : 'zu')));
  ok('Nebenaufträge freigeschaltet', sd.length === 4 && sd.every((x) => x.endsWith('offen')), sd);
  const stepType = () => ev(() => { const g = window.__eu.game, st = g.state(); return st.mission && g.MISSIONS[st.mission] ? g.MISSIONS[st.mission].steps[st.step] : null; });
  async function play(id, answers = []) {
    const n = { gotos: 0, quiz: 0, follow: 0 };
    for (let i = 0; i < 320; i++) {
      const st = await G(); if (st.mission !== id) break;
      const c = await ev(() => { const c = window.__eu.game.card(); return c ? (c.pick ? 'quiz' : 'card') : null; });
      if (c === 'quiz') { n.quiz++; await ev((a) => { const b = [...document.querySelectorAll('#rf-card .opts button')], i = b.findIndex((x) => a && x.textContent.includes(a)); window.__eu.game.quizPick(Math.max(0, i)); }, answers.shift() || ''); await w(300); continue; }
      if (c === 'card') { await ev(() => window.__eu.game.next()); await w(250); continue; }
      const tl = await ev(() => window.__eu.game.tail());
      if (tl) { n.follow++; await ev(([x, z]) => { const c = window.__eu.car; c.x = x + 18; c.z = z; c.v = 0; }, tl); await w(800); continue; }
      const sp = await stepType(); if (!sp) { await w(400); continue; }
      if (sp.type === 'mode') { if ((sp.want === 'foot') !== st.onFoot) { await ev(() => { window.__eu.car.v = 0; }); await p.keyboard.press('KeyE'); } await w(600); continue; }
      if (sp.type === 'goto') {
        if (!sp.foot && st.onFoot) { await ev(() => window.__eu.game.toCar()); await w(400); continue; }
        const g = await ev(() => window.__eu.game.goalAt());
        if (g) { n.gotos++; await ev(async ([gx, gz]) => { const G = window.__eu.game, foot = G.onFoot(), o = foot ? G.walkerP() : window.__eu.car, x0 = o.x, z0 = o.z; for (let k = 1; k <= 5; k++) { const t = k / 6; o.x = x0 + (gx - x0) * t; o.z = z0 + (gz - z0) * t; if (!foot) window.__eu.car.v = 4; await new Promise((r) => setTimeout(r, 350)); } o.x = gx; o.z = gz; if (!foot) window.__eu.car.v = 0; }, g); }
      }
      await w(900);
    }
    return { ...n, done: await ev((id) => window.__eu.game.S.done.includes(id), id) };
  }
  // Kalle: zu Fuß ansprechen, Auftrag annehmen, Fass mit Tempolimit
  const ka = (await ev(() => window.__eu.game.sides().find((q) => q.id === 'n-kalle').at));
  await ev(([x, z]) => { const c = window.__eu.car; c.x = x; c.z = z; c.v = 0; }, ka); await w(2500);
  await ev(() => { window.__eu.game.context(); }); await w(500);
  const kp = await ev(() => window.__eu.game.npcPos('kalle'));
  if (kp) await ev(([x, z]) => { const P = window.__eu.game.walkerP(); P.x = x + 1.2; P.z = z; }, kp); await w(1200);
  ok('Kalle zeigt ❗ Auftrag', await ev(() => /Auftrag/.test(document.getElementById('rf-hint').textContent)), await ev(() => document.getElementById('rf-hint').textContent));
  await ev(() => { window.__eu.game.context(); }); await w(500);
  ok('Nebenauftrag wird angeboten', await ev(() => /Nebenauftrag/.test((document.getElementById('rf-card') || {}).textContent || '')));
  await p.keyboard.press('Digit1'); await w(600);
  ok('Fass mit Gefühl startet', (await G()).mission === 'n-kalle');
  const r1 = await play('n-kalle'); ok('Fass mit Gefühl geschafft', r1.done, r1);
  // Kirchhoff: zu Fuß drei Stationen, zwei Fragen mit festen Antworten
  await ev(() => { window.__eu.game.runMission(window.__eu.game.MISSIONS['n-kirchhoff']); }); await w(500);
  const r2 = await play('n-kirchhoff', ['St. Andreas', 'Jan Wellem']); ok('Fußnoten zu Fuß geschafft', r2.done && r2.quiz === 2, r2);
  // Wanda: ohne Navi
  await ev(() => window.__eu.game.toCar()); await w(300);
  await ev(() => { window.__eu.game.runMission(window.__eu.game.MISSIONS['n-wanda']); }); await w(500);
  const r3 = await play('n-wanda'); ok('Vergessene Tasche geschafft', r3.done, r3);
  // Jojo: abends, Verfolgung des dunklen Wagens
  await ev(() => window.__eu.dn.set(21, false));
  await ev(() => { window.__eu.game.runMission(window.__eu.game.MISSIONS['n-jojo']); }); await w(500);
  const r4 = await play('n-jojo'); ok('Verfolgung geschafft', r4.done && r4.follow > 3, r4);
  await p.screenshot({ path: path.join(out, '8-verfolgung.png') });
  // Aufgaben-Panel zeigt Nebenaufträge
  await p.keyboard.press('Escape'); await w(300); await ev(() => [...document.querySelectorAll('#rfm button')].find((b) => /Aufträge/.test(b.textContent)).click()); await w(300);
  ok('Panel listet Nebenaufträge', await ev(() => /Nebenaufträge/.test(document.getElementById('rfm').textContent) && /Die Zwillinge/.test(document.getElementById('rfm').textContent)));
  await p.screenshot({ path: path.join(out, '9-auftraege.png') });
  await p.keyboard.press('Escape'); await w(200); await p.keyboard.press('Escape'); await w(300);
  await ev(() => window.__eu.dn.set(12, false));
  // Nacht: Verkehr fährt mit Licht
  await ev(() => window.__eu.dn.set(22.5, false)); await w(1500);
  const ls = await ev(() => window.__eu.life.stats());
  ok('Verkehr nachts mit Licht', ls.night && ls.lights > 10, ls);
  await p.screenshot({ path: path.join(out, '5-nacht-verkehr.png') });
  await ev(() => window.__eu.dn.set(12, false));
  // Stadtplan: Radar anklicken öffnet die ganze Karte, Esc schließt (ohne Pausemenü)
  const mmr = await ev(() => { const r = document.getElementById('minimap').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await p.mouse.click(mmr[0], mmr[1]); await w(500);
  ok('Radar öffnet den Stadtplan', await ev(() => window.__eu.navi ? window.__eu.navi.cityMap.isOpen() : !document.getElementById('citymap').hidden));
  await p.mouse.move(640, 400); await p.mouse.wheel({ deltaY: 400 }); await w(300);
  await p.screenshot({ path: path.join(out, '10-stadtplan.png') });
  await p.keyboard.press('Escape'); await w(300);
  ok('Esc schließt den Stadtplan, kein Pausemenü', await ev(() => document.getElementById('citymap').hidden && window.__eu.menu.screen() === 'play'));
  await p.keyboard.press('KeyM'); await w(300); const mo = await ev(() => !document.getElementById('citymap').hidden); await p.keyboard.press('KeyM'); await w(300);
  ok('M öffnet und schließt den Stadtplan', mo && (await ev(() => document.getElementById('citymap').hidden)));
  // Kladde
  ok('Kladde füllt sich', (await G()).kladde >= 1);
  // Garage mit Neon-Bay-Autos
  const g = await ev(() => { const e = window.__eu, r = []; for (const k of ['kompakt', 'limo', 'hyper', 'kombi']) { e.pickVehicle(k); r.push(e.vehicle()); } return r; });
  ok('Neon-Bay-Autos in der Garage', g.join() === 'kompakt,limo,hyper,kombi', g);
  console.log('    fps', await ev(() => window.__eu.fps()));
  ok('keine Konsolenfehler', errors.length === 0, errors.slice(0, 3));
} finally { await browser.close(); server.close(); }
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
