// Rheinfunk (Spielbereich Düsseldorf Mitte) und Stadtleben: Intro, M1 bis Trude, zu Fuß, Funkauftrag, Verkehr, Passanten, Garage. node tests/spiel.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), puppeteer = require('puppeteer-core');
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'shots-spiel'); fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
const server = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep) || q.url === '/') f = path.join(root, 'index.html'); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--ignore-gpu-blocklist'] });
let pass = 0, fail = 0; const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); } };
try {
  const p = await browser.newPage(), errors = []; p.on('pageerror', (e) => errors.push(String(e).slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/wikimedia|net::/.test(m.text())) errors.push(m.text().slice(0, 200)); });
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
  // Funkauftrag
  const of = await ev(() => { const o = window.__eu.game.forceOffer(); return o && { from: o.from.label, p: o.p }; });
  ok('Funkauftrag mit echten Straßen', of && / Ecke /.test(of.from), of);
  // Kladde
  ok('Kladde füllt sich', (await G()).kladde >= 1);
  // Garage mit Neon-Bay-Autos
  const g = await ev(() => { const e = window.__eu, r = []; for (const k of ['kompakt', 'limo', 'hyper', 'kombi']) { e.pickVehicle(k); r.push(e.vehicle()); } return r; });
  ok('Neon-Bay-Autos in der Garage', g.join() === 'kompakt,limo,hyper,kombi', g);
  console.log('    fps', await ev(() => window.__eu.fps()));
  ok('keine Konsolenfehler', errors.length === 0, errors.slice(0, 3));
} finally { await browser.close(); server.close(); }
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
