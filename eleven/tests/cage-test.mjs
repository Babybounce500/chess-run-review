// Elfmeterschießen im Käfig: eigener Modus und Entscheidung nach einem Unentschieden (headless).
//   node tests/cage-test.mjs [https://.../]      Bildschirmfotos: SHOT_DIR=<ordner>
import { harness } from './harness.mjs';

const T = await harness();
const { ok, sleep, until, shot, shell } = T;
const cageFrame = (p) => p.frames().find((f) => f.url().includes('/cage/'));
const state = async (p) => { const f = cageFrame(p); if (!f) return null; try { return await f.evaluate(() => window.__penalty && window.__penalty.state()); } catch (e) { return null; } };
const active = (p) => p.evaluate(() => window.__game.cage());
// Spielt das Duell zu Ende: jeder eigene Schuss in die Ecke, als Torwart ein Sprung
async function playOut(p) {
  return until(async () => {
    const s = await state(p); if (!s) return false; if (s.screen === 'end') return s;
    if (s.phase === 'choose') {
      const f = cageFrame(p);
      if (s.input === 'shoot') await f.evaluate(() => window.__penalty.shoot({ aimX: 0.7, aimY: 0.35, power: 0.7, curve: 0 }));
      else if (s.input === 'dive') await f.evaluate(() => window.__penalty.dive({ x: -0.6, y: 0.3 }));
    }
    await sleep(150); return false;
  }, 120000, 'Ende des Duells');
}
try {
  for (const [name, vp] of [['1280x720', { width: 1280, height: 720 }], ['390x844', { width: 390, height: 844, isMobile: true, hasTouch: true }], ['320x568', { width: 320, height: 568, isMobile: true, hasTouch: true }], ['844x390', { width: 844, height: 390, isMobile: true, hasTouch: true }]]) {
    console.log(name);
    const p = await T.open(vp, '?speed=6&nosw&test'); await sleep(600); await shot(p, 'menue-' + name);
    await p.$eval('#btnPens', (e) => e.scrollIntoView({ block: 'nearest' }));
    const fits = await p.$eval('#btnPens', (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, h: r.height, w: innerWidth }; });
    ok(name + ': Menüknopf Elfmeterschießen passt', fits.l >= 0 && fits.r <= fits.w + 1 && fits.h >= 40, fits);
    await p.click('#btnPens');
    const first = await until(async () => { const s = await state(p); return s && s.screen === 'play' && s; }, 20000, 'Käfig lädt');
    ok(name + ': Käfig startet ohne eigenes Menü', !!first && (await active(p)), first);
    await sleep(500); await shot(p, 'kaefig-' + name);
    const box = await p.$eval('#cage iframe', (e) => { const r = e.getBoundingClientRect(); return [r.width, r.height]; });
    ok(name + ': Käfig füllt den Bildschirm', Math.abs(box[0] - vp.width) < 2 && Math.abs(box[1] - vp.height) < 2, box);
    if (name === '1280x720') {
      const end = await playOut(p); ok('Duell bis zum Ende gespielt', !!end && end.winner !== null, end);
      await sleep(300); await shot(p, 'kaefig-ende');
      const f = cageFrame(p);
      ok('Ende: nur „Weiter“', await f.evaluate(() => document.getElementById('btnAgain').textContent === 'Weiter' && document.getElementById('btnMenu').hidden));
      await f.click('#btnAgain'); await sleep(500);
      ok('zurück im Menü von Eleven Nights', !(await active(p)) && (await shell(p)).screen === 'menu' && !(await p.$('#cage')));
      ok('eigene Speicherschlüssel, Cage Penalty bleibt unberührt', await p.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('elevennights_cage_')) && !Object.keys(localStorage).some((k) => k.startsWith('penalty_'))));
    } else {
      const f = cageFrame(p); await f.click('#btnPause'); await sleep(200); await f.click('#btnQuit'); await sleep(400);
      ok(name + ': Abbrechen führt ins Menü', !(await active(p)) && (await shell(p)).screen === 'menu');
    }
    // Einzelspiel mit Unentschieden
    await p.click('#btnSolo'); await until(async () => (await shell(p)).screen === 'play', 15000, 'Spiel');
    await sleep(800);
    await p.evaluate(() => window.__game.set("s.half = 2; s.sc = [1, 1]; s.clock = 999; s.ph = 'play'; s.rs = null; s.shot = null;"));
    await until(async () => (await shell(p)).screen === 'end', 20000, 'Abpfiff'); await sleep(400); await shot(p, 'unentschieden-' + name);
    const btn = await p.$eval('#btnDecide', (e) => { e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return { hidden: e.hidden, l: r.left, r: r.right, t: r.top, b: r.bottom, w: innerWidth, h: innerHeight }; });
    ok(name + ': nach Unentschieden Knopf zum Elfmeterschießen', !btn.hidden && btn.l >= 0 && btn.r <= btn.w + 1 && btn.t >= 0 && btn.b <= btn.h + 1, btn);
    if (name === '1280x720') {
      await p.click('#btnDecide'); await until(async () => { const s = await state(p); return s && s.screen === 'play'; }, 20000, 'Käfig');
      const end = await playOut(p); await sleep(300); await cageFrame(p).click('#btnAgain'); await sleep(500);
      const txt = await p.evaluate(() => ({ t: document.getElementById('endTitle').textContent, s: document.getElementById('endScore').textContent, again: document.getElementById('btnDecide').hidden }));
      const g = end.kicks.map((k) => k.filter(Boolean).length);
      ok('Ergebnis steht im Abpfiffbild', /Elfmeterschießen/.test(txt.t) && /1 : 1/.test(txt.s) && txt.s.includes('(' + g[0] + ' : ' + g[1] + ' i. E.)') && txt.t.startsWith(g[0] > g[1] ? 'Gewonnen' : 'Verloren') && txt.again, { txt, g });
      await shot(p, 'entschieden');
      await p.click('#btnAgain'); await until(async () => (await shell(p)).screen === 'play', 15000, 'neu');
      await sleep(600); await p.evaluate(() => window.__game.set("s.half = 2; s.sc = [2, 0]; s.clock = 999; s.ph = 'play'; s.rs = null; s.shot = null;"));
      await until(async () => (await shell(p)).screen === 'end', 20000, 'Abpfiff 2');
      ok('bei einem Sieg kein Elfmeterknopf', await p.$eval('#btnDecide', (e) => e.hidden));
    }
    ok(name + ': keine Fehler, keine fehlenden Dateien, nichts von fremden Adressen', !p.errors.length && !p.bad.length && !p.external.length, { e: p.errors.slice(0, 3), b: p.bad.slice(0, 3), x: p.external.slice(0, 3) });
    await p.browserContext().close();
  }
  // ohne Netz muss der Käfig aus dem Speicher kommen
  console.log('offline');
  const o = await T.open({ width: 900, height: 600 }, '?speed=1');
  await o.evaluate(() => navigator.serviceWorker.ready); await sleep(1500);
  await T.offline(o); await o.click('#btnPens');
  ok('Elfmeterschießen startet ohne Netz', !!(await until(async () => { const s = await state(o); return s && s.screen === 'play'; }, 30000, 'offline')));
} catch (e) { T.abort(e); }
await T.done();
