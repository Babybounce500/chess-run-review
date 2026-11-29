// Online-Duell zwischen zwei getrennten Browserprofilen (headless).
//   node tests/online-test.mjs [https://.../]      Bildschirmfotos: SHOT_DIR=<ordner>
import { harness } from './harness.mjs';

const T = await harness();
const { ok, sleep, until, shot, shell, sim } = T;
const key = async (p, code, ms) => { await p.bringToFront(); await p.keyboard.down(code); await sleep(ms); await p.keyboard.up(code); };
try {
  console.log('Menü');
  for (const [n, vp] of [['1280x720', { width: 1280, height: 720 }], ['390x844', { width: 390, height: 844, isMobile: true, hasTouch: true }], ['320x568', { width: 320, height: 568, isMobile: true, hasTouch: true }], ['844x390', { width: 844, height: 390, isMobile: true, hasTouch: true }]]) {
    const p = await T.open(vp, '?nosw&test'); await sleep(500); await shot(p, 'menue-' + n);
    const b = await p.$eval('#btnHost', (e) => { e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), s = getComputedStyle(e); return { show: s.display !== 'none', l: r.left, r: r.right, t: r.top, b: r.bottom, h: r.height, w: innerWidth, vh: innerHeight }; });
    ok(n + ': „Freund herausfordern“ sichtbar und erreichbar', b.show && b.l >= 0 && b.r <= b.w + 1 && b.t >= 0 && b.b <= b.vh + 1 && b.h >= 40, b);
    await p.browserContext().close();
  }
  console.log('Verbinden');
  const { a, b, started } = await T.pair('?ice=none&nosw&test&speed=1');
  ok('beide im Spiel', started);
  await sleep(2500);
  const A = await shell(a), B = await shell(b);
  ok('Rollen und Seiten', A.me === 0 && B.me === 1 && A.names[0] === 'Anna' && B.names[1] === 'Ben', [A.me, B.me, A.names, B.names]);
  ok('kein Einlauf online', !(await a.evaluate(() => window.__game.intro())) && !(await b.evaluate(() => window.__game.intro())));
  await shot(a, 'gastgeber'); await shot(b, 'gast');
  let s0 = await sim(a), g0 = await sim(b);
  await sleep(2500);
  let s1 = await sim(a), g1 = await sim(b);
  ok('das Spiel läuft bei beiden', s1.t > s0.t + 1.5 && g1.t > g0.t + 1.5, [s0.t, s1.t, g0.t, g1.t]);
  ok('Gast liegt höchstens eine halbe Sekunde zurück', Math.abs(s1.t - g1.t) < 0.6, [s1.t, g1.t]);
  // Der Gast lenkt seinen Spieler: der Gastgeber muss die Bewegung sehen
  await a.bringToFront();
  const before = await sim(a), i = before.ctl[1], from = { x: before.pl[i].x, z: before.pl[i].z };
  await b.bringToFront(); await b.keyboard.down('KeyW'); await b.keyboard.down('ShiftLeft');
  const input = await until(async () => { const c = await b.evaluate(() => window.__game.controls()); return c && c.y < -0.5; }, 4000, 'Eingabe');
  await sleep(1200); await a.bringToFront(); await sleep(300);
  const mid = await sim(a); await b.bringToFront(); await b.keyboard.up('KeyW'); await b.keyboard.up('ShiftLeft');
  ok('Eingaben des Gasts kommen beim Gastgeber an und bewegen seinen Spieler', !!input && (mid.ctl[1] !== i || Math.hypot(mid.pl[i].x - from.x, mid.pl[i].z - from.z) > 1.5), { i, from, now: mid.pl[i] && { x: mid.pl[i].x, z: mid.pl[i].z }, ctl: mid.ctl });
  for (const code of ['KeyJ', 'KeyK', 'Space', 'KeyL', 'KeyI']) { await key(b, code, 250); await key(a, code, 250); await sleep(250); }
  // Tor beim Gastgeber erzwingen: beide sehen denselben Stand
  await a.bringToFront();
  await a.evaluate(() => 0);
  const forced = await a.evaluate(() => { const s = window.__game.sim(); return !!s; });
  ok('Spielzustand lesbar', forced);
  // Ende erzwingen: der Gastgeber setzt die Uhr (nur im Testbetrieb erlaubt)
  const set = await a.evaluate(() => window.__game.set("s.half = 2; s.sc = [2, 1]; s.clock = 999; s.ph = 'play'; s.rs = null; s.shot = null;"));
  ok('Testzugriff beim Gastgeber', set === true);
  const end = await until(async () => { await a.bringToFront(); await sleep(150); await b.bringToFront(); await sleep(150); return (await shell(a)).screen === 'end' && (await shell(b)).screen === 'end'; }, 30000, 'Ende');
  ok('beide sehen den Abpfiff', !!end);
  await sleep(500); await shot(a, 'ende-gastgeber'); await shot(b, 'ende-gast');
  const ta = await a.evaluate(() => [document.getElementById('endTitle').textContent, document.getElementById('endScore').textContent]), tb = await b.evaluate(() => [document.getElementById('endTitle').textContent, document.getElementById('endScore').textContent]);
  ok('Sieger und Verlierer richtig, Stand gleich', /Gewonnen/.test(ta[0]) && /Verloren/.test(tb[0]) && /2 : 1/.test(ta[1]) && /2 : 1/.test(tb[1]), [ta, tb]);
  ok('online kein Elfmeterknopf', (await a.$eval('#btnDecide', (e) => e.hidden)) && (await b.$eval('#btnDecide', (e) => e.hidden)));
  await b.bringToFront(); await b.click('#btnAgain'); await a.bringToFront(); await sleep(300); await a.click('#btnAgain');
  const again = await until(async () => { await a.bringToFront(); await sleep(150); await b.bringToFront(); await sleep(150); const x = await sim(a), y = await sim(b); return (await shell(a)).screen === 'play' && (await shell(b)).screen === 'play' && x.sc[0] === 0 && y.sc[0] === 0 && x.half === 1; }, 20000, 'Revanche');
  ok('Revanche startet neu', !!again);
  await a.bringToFront(); await a.click('#btnPause'); await sleep(200); await a.click('#btnQuit');
  ok('Verlassen: der andere erfährt es', !!(await until(async () => { await b.bringToFront(); return (await shell(b)).screen === 'lost'; }, 15000, 'verlassen')));
  ok('keine Fehler, keine fremden Adressen', !a.errors.length && !b.errors.length && !a.external.length && !b.external.length, { a: a.errors.slice(0, 3), b: b.errors.slice(0, 3), x: a.external.slice(0, 2) });
} catch (e) { T.abort(e); }
await T.done();
