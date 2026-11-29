// Playoffs: Turnierlogik, Finale mit drei Serien und Ablauf im Browser (headless).
//   node tests/playoffs-test.mjs [https://.../]      Bildschirmfotos: SHOT_DIR=<ordner>
import { harness } from './harness.mjs';
import { TEAMS, createCup, nextMatch, report, serialize, load } from '../src/playoffs.js';
import { sim } from '../src/sim.js';

const T = await harness();
const { ok, sleep, until, shot, shell } = T;
try {
  console.log('Logik');
  let champs = 0, outs = 0, bad = 0;
  for (let i = 0; i < 400; i++) {
    const c = createCup(TEAMS[i % 8].id, ['easy', 'normal', 'hard'][i % 3], i * 977 + 3);
    for (let r = 0; r < 3 && nextMatch(c); r++) { const win = (i >> r) % 3 !== 0; report(c, win ? 14 : 3, win ? 3 : 14, win); if (!load(serialize(c))) bad++; }
    if (c.champion === c.you) champs++; else if (c.out && c.champion && c.champion !== c.you) outs++; else bad++;
  }
  ok('400 Turniere enden immer mit einem Sieger und bleiben ladbar', bad === 0 && champs > 0 && outs > 0, { champs, outs, bad });
  const c = createCup('haie', 'normal', 5), m1 = nextMatch(c); report(c, 20, 6, true); const m2 = nextMatch(c); report(c, 7, 6, true); const m3 = nextMatch(c);
  ok('Stärke steigt, Finale mit drei Serien', m1.level === 'easy' && m2.level === 'normal' && m3.level === 'hard' && m1.drives === 2 && m3.drives === 3 && m3.final && m1.foe !== m2.foe, [m1, m2, m3]);
  ok('Kaputte Spielstände werden verworfen', ['', 'x', '{}', '{"v":1}', serialize(c).replace('"haie"', '"niemand"'), serialize(c).replace('"round":2', '"round":9')].every((t) => load(t) === null));
  const a = sim.create(3), b = sim.create(3, { drives: 3 });
  ok('Finale: Spielzustand hat drei Serien und übersteht Netzverpackung', a.q === 2 && b.q === 3 && sim.unpack(JSON.parse(JSON.stringify(sim.pack(b)))).q === 3);
  // ganze Finalspiele nur mit dem Computer
  let hang = 0, drives = 0;
  for (let i = 0; i < 60; i++) { const s = sim.create(i * 31 + 1, { drives: 3 }); for (let k = 0; k < 60 * 600 && sim.winner(s) === null; k++) sim.step(s, [sim.cleanInput(sim.cpu(s, 0, 'normal', 1 / 60)), sim.cleanInput(sim.cpu(s, 1, 'normal', 1 / 60))], 1 / 60); if (sim.winner(s) === null) hang++; drives += s.drv[0] + s.drv[1]; }
  ok('60 Finalspiele enden alle, im Schnitt mehr als vier Serien', hang === 0 && drives / 60 > 4.5, { hang, serien: drives / 60 });

  console.log('Browser');
  for (const [n, vp] of [['1280x720', { width: 1280, height: 720 }], ['390x844', { width: 390, height: 844, isMobile: true, hasTouch: true }], ['320x568', { width: 320, height: 568, isMobile: true, hasTouch: true }], ['844x390', { width: 844, height: 390, isMobile: true, hasTouch: true }]]) {
    const p = await T.open(vp, '?nosw&speed=1'); await sleep(600); await shot(p, 'menue-' + n);
    const tap = async (id) => { await p.$eval('#' + id, (e) => { e.scrollIntoView({ block: 'center' }); e.click(); }); await sleep(300); };
    await tap('btnPlayoffs');
    ok(n + ': Teamwahl mit acht Teams', (await p.$$('#playoffs [data-team]')).length === 8);
    const wide = () => p.$eval('#playoffs .card', (e) => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && e.scrollWidth <= e.clientWidth + 1; });
    ok(n + ': Teamwahl passt in die Breite', await wide()); await shot(p, 'teams-' + n);
    await p.$eval('#playoffs [data-team=falken]', (e) => e.click()); await sleep(150); await tap('poStart');
    ok(n + ': Turnierbaum passt in die Breite', await wide()); await shot(p, 'baum-' + n);
    const rounds = n === '1280x720' ? 3 : 1;
    for (let r = 0; r < rounds; r++) {
      await tap('poPlay');
      await until(async () => (await shell(p)).screen === 'play', 15000, 'Spiel'); await sleep(900);
      const info = await p.evaluate(() => ({ m: window.__game.match(), names: window.__game.shell().names, q: window.__game.sim().q, level: window.__game.shell().level }));
      ok(n + ' Runde ' + (r + 1) + ': Teamnamen, Serienzahl', info.names[0] === 'Skyline Falken' && info.q === (r === 2 ? 3 : 2) && info.m.drives === info.q, info);
      await shot(p, 'spiel' + (r + 1) + '-' + n);
      // Spielstand setzen und die Partie beenden lassen
      await p.evaluate(() => { const s = window.__game.state(); s.sc = [30, 0]; s.drv = [s.q, s.q]; s.ph = 'dead'; s.pt = 99; s.pat = 0; s.res = { type: 'tackle', over: true, spot: 20, gain: 0 }; s.pending = 0; });
      const ended = await until(async () => (await shell(p)).screen === 'end', 20000, 'Ende');
      ok(n + ' Runde ' + (r + 1) + ': Spiel endet', !!ended, ended ? undefined : await p.evaluate(() => { const s = window.__game.sim(); return { ph: s.ph, pt: s.pt, drv: s.drv }; }));
      ok(n + ' Runde ' + (r + 1) + ': nur „Weiter zu den Playoffs“', await p.evaluate(() => document.getElementById('btnAgain').hidden && /Playoffs/.test(document.getElementById('btnMenu').textContent)));
      await sleep(300); await shot(p, 'ende' + (r + 1) + '-' + n);
      await tap('btnMenu');
    }
    if (rounds === 3) {
      ok('Champion mit Pokalfeier', !!(await p.$('#poChamp')) && (await p.evaluate(() => window.__game.playoffs().champion === 'falken' && localStorage.getItem('gridiron_titles') === '1'))); await shot(p, 'champion-' + n);
      await tap('poBack'); await tap('btnSolo'); await until(async () => (await shell(p)).screen === 'play', 15000, 'frei'); await sleep(500);
      ok('Freies Spiel danach wie gewohnt', await p.evaluate(() => window.__game.sim().q === 2 && window.__game.match() === null && window.__game.shell().names[1] === 'Computer'));
    } else {
      await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__game); await sleep(500); await tap('btnPlayoffs');
      ok(n + ': Playoffs bleiben nach Neuladen erhalten', await p.evaluate(() => window.__game.playoffs() && window.__game.playoffs().round === 1));
    }
    ok(n + ': keine Fehler', !p.errors.length && !p.external.length, p.errors.slice(0, 3));
    await p.browserContext().close();
  }
} catch (e) { T.abort(e); }
await T.done();
