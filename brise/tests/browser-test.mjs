// Browser-Test (headless): komplettes Durchspielen mit echten Klicks/Berührungen in fünf Bildschirmgrößen,
// alte Spielstände, Wortgefecht, Bedienung, Speichern und Offline-Betrieb.
// Aufruf: node tests/browser-test.mjs [teile]   teile: play old duel input save
import game from '../content/index.js';
import { createState, act, stateKey, test as holds } from '../src/sim/engine.js';
import { parse } from '../src/sim/save.js';
import walk, { teil2 } from './walkthrough.mjs';
import { nachSchlussbild, vorGefecht, teil2Stand } from './altstand.mjs';
import { harness, sleep } from './harness.mjs';

const parts = process.argv.slice(2).length ? process.argv.slice(2) : ['play', 'old', 'duel', 'input', 'save'];
const T = await harness(), { ok, until } = T;
const SIZES = [
  { name: 'rechner-1280x720', width: 1280, height: 720 },
  { name: 'rechner-1920x1080', width: 1920, height: 1080 },
  { name: 'handy-hoch-390x844', width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'handy-quer-844x390', width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'tablet-768x1024', width: 768, height: 1024, isMobile: true, hasTouch: true }
];
const G = (p, f, ...a) => p.evaluate(f, ...a);
const info = (p) => G(p, () => window.__game.info());
const state = (p) => G(p, () => window.__game.state());
// Wartet, bis wieder gespielt werden kann; Kapitelkarten werden weggetippt
const idle = (p, what) => until(() => G(p, () => { const c = document.querySelector('#cardOk'); if (c && c.getClientRects().length) { window.__cards = (window.__cards || 0) + 1; c.click(); return false; } return window.__game.idle(); }), 40000, what);
// Welcher Konter passt zum laufenden Spruch? wrong: absichtlich daneben
const konter = (p, wrong) => G(p, (wrong) => { const d = window.__game.state().duel; if (!d) return null; const cur = d.seq[d.i]; return wrong ? d.opts.find((k) => k !== cur) : d.opts.includes(cur) ? cur : d.opts[0]; }, wrong);
const duelReady = (p) => until(async () => (await visible(p, '#choices.duel button')) && !(await info(p)).busy, 30000, 'Antworten im Gefecht');
const visible = (p, sel) => G(p, (sel) => { const e = document.querySelector(sel); return !!e && e.getClientRects().length > 0; }, sel);
// Liegt das Element frei (nichts darüber) und ganz im Bild?
const free = (p, sel) => G(p, (sel) => [...document.querySelectorAll(sel)].filter((e) => {
  const r = e.getBoundingClientRect(), at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  return !(r.width >= 30 && r.height >= 28 && r.left >= -0.5 && r.top >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && (at === e || e.contains(at)));
}).map((e) => e.outerHTML.slice(0, 80)), sel);

function controls(p, touch) {
  const tapXY = async (x, y) => (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
  const tap = async (sel) => {
    await p.waitForSelector(sel, { visible: true, timeout: 15000 });
    await G(p, (sel) => document.querySelector(sel).scrollIntoView({ block: 'nearest', inline: 'nearest' }), sel);
    const r = await G(p, (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
    await tapXY(r.x, r.y);
  };
  const point = async (id) => { const pt = await until(() => G(p, (id) => window.__game.pointFor(id), id), 6000, 'Klickfläche ' + id); if (!pt) throw new Error('Keine freie Klickfläche für ' + id); return pt; };
  return { tapXY, tap, point, thing: async (id) => { const pt = await point(id); await tapXY(pt.x, pt.y); } };
}
async function longPress(p, x, y) { const t = await p.touchscreen.touchStart(x, y); await sleep(800); await t.end(); }

async function playThrough(size, old) {
  const { name: base, ...vp } = size, name = old ? 'altstand-' + base : base;
  console.log(name);
  const p = await T.open(vp), C = controls(p, vp.hasTouch);
  ok('Titel: alle Knöpfe frei', (await free(p, '#title button')).length === 0, await free(p, '#title button'));
  let start, route = walk;
  if (old) {
    // Echter Stand aus Etappe 1, direkt nach dem damaligen Schlussbild
    await G(p, (t) => localStorage.setItem('tortuga_slot_1', t), old); await p.reload(); await p.waitForFunction(() => window.__game);
    ok('Alter Stand wird im Titel angeboten', await G(p, () => document.querySelector('#saves').textContent.includes('Teil 2 wartet')));
    await C.tap('[data-load="1"]'); await p.waitForSelector('#cardOk', { visible: true, timeout: 20000 }); await sleep(300); await T.shot(p, name + '-kapitelkarte');
    ok('Kapitelkarte beim alten Stand, Knopf frei', (await free(p, '#cardOk')).length === 0);
    start = act(game, parse(game, old), { t: 'auto' }).state; route = teil2;
  } else { await C.tap('[data-new="1"]'); start = act(game, createState(game), { t: 'intro' }).state; }
  await idle(p, 'Vorspann');
  let expect = start, sizes = {}, seen = new Set(), unreachable = [], covered = [], wheelBad = [], mismatch = null, step = 0, shots = new Set();
  const heroHeight = async () => G(p, () => { const r = window.__game.anchor('joris'); return r && Math.round(r.h); });
  const checkScene = async () => {
    const objs = await G(p, () => window.__game.objects()), key = (await info(p)).scene + ':' + objs.join();
    if (seen.has(key)) return; seen.add(key);
    await sleep(350); // Kamera zur Ruhe kommen lassen
    for (const id of objs) if (!(await until(() => G(p, (id) => window.__game.pointFor(id), id), 2500, 'frei: ' + id))) unreachable.push(key.split(':')[0] + ':' + id);
    covered.push(...await free(p, '#top button'));
    const sc = key.split(':')[0];
    const shotName = sc + (key.includes('wegweiser') && (await state(p)).flags.kapitel2 ? '-teil2' : '');
    if (!shots.has(shotName)) { shots.add(shotName); await T.shot(p, name + '-' + shotName); sizes[sc] = await heroHeight(); }
  };
  let duels = 0;
  for (const a of route) {
    step++;
    if (a.t !== 'choose' && a.t !== 'fight') { await idle(p, 'vor Schritt ' + step); await checkScene(); }
    try {
      if (a.t === 'fight') {
        duels++;
        for (let round = 0; expect.duel && round < 8; round++) {
          if (!(await duelReady(p))) throw new Error('keine Antworten');
          covered.push(...await free(p, '#choices.duel button'));
          if (round === 0) { await sleep(900); await T.shot(p, name + '-gefecht' + duels);
            const hidden = await G(p, () => { const top = document.querySelector('#choices').getBoundingClientRect().top; return [window.__game.anchor('joris')].map((r) => ({ h: Math.round(r.h), sichtbar: (Math.min(r.y1, top) - r.y0) / r.h })); });
            if (hidden[0].sichtbar < 0.6) covered.push('Fechter verdeckt ' + JSON.stringify(hidden)); }
          const k = await konter(p), before = JSON.stringify((await state(p)).duel);
          await C.tap(`#choices [data-choice="${k}"]`);
          if (round === 1) { await sleep(60); await T.shot(p, name + '-schlag' + duels); }
          await until(async () => JSON.stringify((await state(p)).duel) !== before, 20000, 'Runde');
          expect = act(game, expect, { t: 'konter', k: expect.duel.opts.includes(expect.duel.seq[expect.duel.i]) ? expect.duel.seq[expect.duel.i] : expect.duel.opts[0] }).state;
        }
      } else if (a.t === 'choose') { await p.waitForSelector(`#choices [data-choice="${a.c}"]`, { visible: true, timeout: 20000 }); covered.push(...await free(p, `#choices [data-choice="${a.c}"]`)); if (step === 3) await T.shot(p, name + '-gespraech'); await C.tap(`#choices [data-choice="${a.c}"]`); }
      else if (a.t === 'combine') { await C.tap(`#slots [data-item="${a.a}"]`); await C.tap(`#slots [data-item="${a.b}"]`); }
      else if (a.t === 'item') { await C.tap(`#slots [data-item="${a.i}"]`); await C.thing(a.o); }
      else if (a.t === 'use' && (game.scenes[expect.scene].objects[a.o].exit || (game.scenes[expect.scene].objects[a.o].direct && holds(expect, game.scenes[expect.scene].objects[a.o].direct)))) await C.thing(a.o);
      else {
        await C.thing(a.o);
        await p.waitForSelector('#wheel button', { visible: true, timeout: 20000 }); await sleep(220);
        wheelBad.push(...(await free(p, '#wheel button')).map((x) => a.o + ' ' + x));
        if (step === 2) await T.shot(p, name + '-aktionsrad');
        await C.tap(`#wheel [data-verb="${a.t}"]`);
      }
    } catch (e) { mismatch = { step, a, error: e.message }; break; }
    if (a.t !== 'fight') expect = act(game, expect, a).state;
    const same = await until(async () => stateKey(await state(p)) === stateKey(expect), 20000, 'Schritt ' + step);
    if (!same) { mismatch = { step, a, ist: stateKey(await state(p)), soll: stateKey(expect) }; break; }
    if (a.c === 'los') { await sleep(600); await T.shot(p, name + '-abfahrt'); }
    if (a.i === 'kompass') { if (await until(() => visible(p, '#dial'), 8000, 'Nadel')) await T.shot(p, name + '-nadel'); }
    if (a.i === 'notiz_lesbar') { if (await until(() => G(p, () => window.__game.objects().includes('geist')), 15000, 'Geist')) { await sleep(450); await T.shot(p, name + '-finale'); } }
  }
  ok(`Durchspielen mit ${vp.hasTouch ? 'Berührung' : 'Maus'} (${route.length} Schritte, ${duels} Gefechte)`, !mismatch && duels === 2, mismatch || duels);
  console.log('    Höhe von Joris in Pixeln je Szene: ' + JSON.stringify(sizes));
  if (vp.width < vp.height && vp.width < 500) ok('Hochformat: Joris mindestens 95 Pixel hoch', Object.values(sizes).every((h) => h >= 95), sizes);
  if (mismatch) await T.shot(p, name + '-fehler');
  ok('Schlussbild „Fortsetzung folgt“ nach Insel 1', !!(await until(async () => (await visible(p, '#modal')) && (await G(p, () => document.querySelector('#modal h2').textContent)).includes('Fortsetzung'), 30000, 'Schlussbild')));
  await sleep(500); await T.shot(p, name + '-ende');
  await p.keyboard.press('Escape'); await C.tap('#eLog'); await p.keyboard.press('Escape'); await C.tap('#logBack');
  ok('Schlussbild bleibt auch nach Esc und Protokoll stehen', await visible(p, '#eTitle'));
  ok('Schlussbild: Knöpfe frei', (await free(p, '#modal button')).length === 0, await free(p, '#modal button'));
  ok(`Jede Klickfläche erreichbar und unverdeckt (${seen.size} Szenenstände)`, unreachable.length === 0, unreachable);
  ok('Leiste und Antworten unverdeckt', covered.length === 0, covered);
  ok('Aktionsrad stets ganz im Bild', wheelBad.length === 0, wheelBad);
  ok('Kein seitliches Überlaufen', await G(p, () => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight));
  ok('Keine Fehler, Warnungen, 404 oder fremden Adressen', !p.errors.length && !p.bad.length && !p.external.length, [p.errors, p.bad, p.external]);
  await p.browserContext().close();
}

async function inputTests() {
  console.log('Bedienung');
  let p = await T.open({ width: 1280, height: 720 }), C = controls(p, false);
  await C.tap('[data-new="1"]'); await idle(p);
  const logLen = async () => (await state(p)).log.length;
  let n = await logLen(), pt = await C.point('brodel');
  await p.mouse.click(pt.x, pt.y, { button: 'right' }); await idle(p);
  ok('Rechtsklick = Ansehen', (await logLen()) === n + 1 && !(await visible(p, '#wheel button')) && (await state(p)).log.at(-1)[1].includes('Brodel'), (await state(p)).log.at(-1));
  n = await logLen(); await C.tap('#slots [data-item="kompass"]'); await C.tap('#slots [data-item="kompass"]');
  ok('Gegenstand zweimal antippen legt ihn weg', !(await info(p)).held && (await logLen()) === n);
  const b = await G(p, () => { const r = document.querySelector('#slots [data-item="kompass"]').getBoundingClientRect(); return { x: r.x + 20, y: r.y + 20 }; });
  await p.mouse.click(b.x, b.y, { button: 'right' }); await idle(p);
  ok('Rechtsklick im Gepäck = Ansehen', (await logLen()) === n + 1);
  await p.mouse.move(pt.x, pt.y); await sleep(100);
  ok('Name beim Überfahren', (await visible(p, '#label')) && (await G(p, () => document.querySelector('#label').textContent)).includes('Brodel'));
  await p.keyboard.press('h'); await sleep(200);
  const marks = await G(p, () => [document.querySelectorAll('#marks span').length, window.__game.objects().length]);
  ok('H hebt alle Orte hervor', marks[0] === marks[1] && marks[0] > 8, marks); await T.shot(p, 'orte-1280'); await p.keyboard.press('h');
  await p.keyboard.press('t'); await sleep(150);
  const levels = async () => G(p, () => document.querySelectorAll('#modal [data-level]').length);
  const l1 = await levels(); await C.tap('#moreTip'); await C.tap('#moreTip'); const l3 = await levels();
  ok('Tipps in drei Stufen', l1 === 1 && l3 === 3 && !(await visible(p, '#moreTip')), [l1, l3]); await T.shot(p, 'tipp-1280'); await p.keyboard.press('Escape');
  await p.keyboard.press('j'); await sleep(100); ok('Aufgabenliste', (await G(p, () => document.querySelectorAll('#modal li').length)) === 1); await p.keyboard.press('Escape');
  await p.keyboard.press('l'); await sleep(100); ok('Gesprächsprotokoll', (await G(p, () => document.querySelectorAll('#modal li').length)) > 3); await p.keyboard.press('Escape');
  // Nur Tastatur: Netz anwählen, Rad öffnen, nehmen
  await G(p, () => document.activeElement && document.activeElement.blur());
  let found = false;
  for (let i = 0; i < 20 && !found; i++) { await p.keyboard.press('ArrowRight'); found = await G(p, () => document.querySelector('#label').textContent === 'Fischernetz'); }
  await p.keyboard.press('Enter'); await p.waitForSelector('#wheel button', { visible: true, timeout: 8000 });
  await p.keyboard.press('ArrowLeft'); await p.keyboard.press('Enter');
  ok('Nur Tastatur: Netz anwählen und Leine nehmen', found && !!(await until(async () => (await state(p)).inv.includes('leine'), 8000, 'Leine')));
  await idle(p);
  // Gespräch per Ziffern
  await C.thing('fipsi'); await p.waitForSelector('#wheel button', { visible: true }); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter');
  await p.waitForSelector('#choices', { visible: true, timeout: 15000 });
  const before = stateKey(await state(p)); await p.mouse.click(300, 250); await p.mouse.click(pt.x, pt.y, { button: 'right' }); await p.keyboard.press('x');
  ok('Offene Antwortauswahl sperrt die Szene', stateKey(await state(p)) === before && (await visible(p, '#choices')) && !(await visible(p, '#wheel button')) && !(await info(p)).walking);
  await p.keyboard.press('1'); ok('Antwort per Ziffer', !!(await until(async () => (await state(p)).flags.fipsi_saft_gefragt, 8000, 'Antwort')));
  await p.waitForSelector('#choices [data-choice="tschuess"]', { visible: true }); await C.tap('#choices [data-choice="tschuess"]'); await idle(p);
  // Gamepad (nachgebildet)
  await G(p, () => { window.__pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }; navigator.getGamepads = () => [window.__pad]; });
  const press = async (i) => { await G(p, (i) => { window.__pad.buttons[i].pressed = true; }, i); await sleep(90); await G(p, (i) => { window.__pad.buttons[i].pressed = false; }, i); await sleep(90); };
  await G(p, () => { window.__pad.axes[0] = 1; }); await sleep(250); await G(p, () => { window.__pad.axes[0] = 0; });
  const cur = await G(p, () => { const r = document.querySelector('#cursor').getBoundingClientRect(); return [document.querySelector('#cursor').hidden, r.x]; });
  ok('Gamepad: Stick bewegt den Zeiger', !cur[0] && cur[1] > 650, cur);
  await press(3); ok('Gamepad: Y zeigt Orte', (await G(p, () => document.querySelectorAll('#marks span').length)) > 8); await press(3);
  let hit = false;
  for (let i = 0; i < 20 && !hit; i++) { await press(15); hit = await G(p, () => document.querySelector('#label').textContent.startsWith('Hafenmeister')); }
  await press(0); const wheel = !!(await p.waitForSelector('#wheel button', { visible: true, timeout: 8000 }).catch(() => null));
  await press(1); ok('Gamepad: springen, A öffnet Rad, B schließt', hit && wheel && !(await visible(p, '#wheel button')), [hit, wheel]);
  await press(2); const held = (await info(p)).held; await press(1); ok('Gamepad: X wählt Gegenstand, B legt weg', held === 'kompass' && !(await info(p)).held, held);
  await press(9); const menu = await visible(p, '#modal'); await press(1); ok('Gamepad: Start öffnet Menü', menu && !(await visible(p, '#modal')));
  // Klick auf den Boden und Umentscheiden unterwegs
  ok('Keine Fehler (Bedienung)', !p.errors.length, p.errors);
  await p.browserContext().close();

  // Leerlauf bei normaler Geschwindigkeit
  p = await T.open({ width: 1280, height: 720 }, '?nosw'); C = controls(p, false);
  await C.tap('[data-new="1"]');
  await until(async () => { if (await G(p, () => window.__game.idle())) return true; await p.keyboard.press(' '); await sleep(250); return false; }, 30000, 'Vorspann überspringen');
  ok('Antippen/Leertaste überspringt Texte', await G(p, () => window.__game.idle()));
  const t0 = Date.now(); await sleep(3500); const early = (await info(p)).gesture;
  const j = await until(async () => (await info(p)).gesture === 'jonglieren', 6000, 'Jonglieren');
  ok('Nach 5 s Nichtstun jongliert Joris mit dem Kompass', early !== 'jonglieren' && !!j, [early, (Date.now() - t0) / 1000]);
  await sleep(900); await T.shot(p, 'jonglieren-1280');
  await C.thing('barnaby'); await p.waitForSelector('#wheel button', { visible: true, timeout: 15000 });
  ok('Joris läuft zum Ziel und stoppt zu jonglieren', (await info(p)).gesture !== 'jonglieren');
  await C.tap('#wheel [data-verb="talk"]'); await sleep(500); await T.shot(p, 'sprechen-1280');
  await p.browserContext().close();

  // Handy: langes Drücken
  p = await T.open({ width: 390, height: 844, isMobile: true, hasTouch: true }); C = controls(p, true);
  await C.tap('[data-new="1"]'); await idle(p);
  n = (await state(p)).log.length; pt = await C.point('palme');
  await longPress(p, pt.x, pt.y); await idle(p); await sleep(200);
  ok('Langes Drücken = Ansehen (ohne Aktionsrad)', (await state(p)).log.length === n + 1 && !(await visible(p, '#wheel button')), (await state(p)).log.slice(-2));
  const s = await G(p, () => { const r = document.querySelector('#slots [data-item="kompass"]').getBoundingClientRect(); return { x: r.x + 20, y: r.y + 20 }; });
  n = (await state(p)).log.length; await longPress(p, s.x, s.y); await idle(p); await sleep(200);
  ok('Langes Drücken im Gepäck = Ansehen', (await state(p)).log.length === n + 1 && !(await info(p)).held, (await info(p)).held);
  await C.tap('#slots [data-item="kompass"]'); ok('„Weglegen“ und „Ansehen“ beim gewählten Gegenstand', (await free(p, '#held button')).length === 0 && (await visible(p, '#held'))); await T.shot(p, 'gegenstand-gewaehlt-390');
  await C.tap('#bDrop');
  await C.tap('#bMarks'); await sleep(200); await T.shot(p, 'orte-390'); await C.tap('#bMarks');
  await C.tap('#bMenu'); ok('Menü am Handy vollständig bedienbar', (await free(p, '#modal button')).length === 0, await free(p, '#modal button')); await T.shot(p, 'menue-390');
  // Querformat nach Drehen
  await p.keyboard.press('Escape'); await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true }); await sleep(900);
  const objs = await G(p, () => window.__game.objects()), miss = [];
  for (const id of objs) if (!(await G(p, (id) => window.__game.pointFor(id), id))) miss.push(id);
  ok('Drehen des Handys: alle Klickflächen weiter erreichbar', miss.length === 0, miss);
  ok('Keine Fehler (Handy)', !p.errors.length, p.errors);
  await p.browserContext().close();
  // Kleines Handy
  p = await T.open({ width: 360, height: 640, isMobile: true, hasTouch: true }); C = controls(p, true);
  await C.tap('[data-new="1"]'); await idle(p); await sleep(400);
  const small = [];
  for (const id of await G(p, () => window.__game.objects())) if (!(await G(p, (id) => window.__game.pointFor(id), id))) small.push(id);
  ok('Kleines Handy 360x640: alle Klickflächen erreichbar', small.length === 0, small); await T.shot(p, 'klein-360x640');
  await p.browserContext().close();
}

async function duelTests() {
  console.log('Wortgefecht und Teil 2');
  for (const vp of [{ width: 1280, height: 720 }, { width: 844, height: 390, isMobile: true, hasTouch: true }, { width: 360, height: 640, isMobile: true, hasTouch: true }]) {
    const tag = vp.width + 'x' + vp.height, p = await T.open(vp), C = controls(p, vp.hasTouch);
    await G(p, (t) => localStorage.setItem('tortuga_slot_1', t), vorGefecht()); await p.reload(); await p.waitForFunction(() => window.__game);
    await C.tap('[data-load="1"]'); await idle(p);
    const challenge = async () => { await C.thing('graete'); await p.waitForSelector('#wheel button', { visible: true, timeout: 15000 }); await C.tap('#wheel [data-verb="talk"]'); await C.tap('#choices [data-choice="fordern"]'); return duelReady(p); };
    await challenge(); await sleep(900);
    ok(tag + ': Antworten und Aufgeben vollständig bedienbar', (await free(p, '#choices.duel button')).length === 0, await free(p, '#choices.duel button'));
    await T.shot(p, 'duell-' + tag);
    const before = JSON.stringify((await state(p)).duel);
    await p.mouse.click(40, 200); await p.keyboard.press('h'); await p.keyboard.press('x');
    ok(tag + ': Im Gefecht ist die Szene gesperrt', JSON.stringify((await state(p)).duel) === before && !(await visible(p, '#wheel button')));
    // absichtlich verlieren
    for (let i = 0; i < 6; i++) { if (!(await state(p)).duel) break; await duelReady(p); const k = await konter(p, true), b = JSON.stringify((await state(p)).duel); await C.tap(`#choices [data-choice="${k}"]`); await until(async () => JSON.stringify((await state(p)).duel) !== b, 20000); }
    await idle(p);
    ok(tag + ': Niederlage ohne Folgen', !(await state(p)).flags.graete_besiegt && !(await state(p)).duel && (await state(p)).inv.length === 3);
    await challenge(); await C.tap('#bFlee'); await idle(p);
    ok(tag + ': Aufgeben und erneut fordern', !(await state(p)).duel && !(await info(p)).fencing);
    await challenge();
    // Neu laden mitten im Gefecht
    await p.reload(); await p.waitForFunction(() => window.__game); await C.tap('[data-load="1"]'); await idle(p);
    ok(tag + ': Neu laden mitten im Gefecht führt sauber zurück', !(await state(p)).duel && !(await info(p)).fencing);
    await challenge();
    if (!vp.hasTouch) {
      // Tastatur: Ziffern; Gamepad: Steuerkreuz und A
      let k = await konter(p), n = await G(p, (k) => [...document.querySelectorAll('#choices [data-choice]')].findIndex((b) => b.dataset.choice === k) + 1, k), b = JSON.stringify((await state(p)).duel);
      await p.keyboard.press(String(n)); ok('Gefecht per Ziffer', !!(await until(async () => JSON.stringify((await state(p)).duel) !== b, 15000))); await duelReady(p);
      await G(p, () => { window.__pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }; navigator.getGamepads = () => [window.__pad]; });
      const press = async (i) => { await G(p, (i) => { window.__pad.buttons[i].pressed = true; }, i); await sleep(90); await G(p, (i) => { window.__pad.buttons[i].pressed = false; }, i); await sleep(90); };
      k = await konter(p); b = JSON.stringify((await state(p)).duel);
      for (let i = 0; i < 8 && (await G(p, () => document.activeElement.dataset.choice)) !== k; i++) await press(13);
      await press(0); ok('Gefecht per Gamepad', !!(await until(async () => JSON.stringify((await state(p)).duel) !== b, 15000)));
    }
    for (let i = 0; i < 8 && (await state(p)).duel; i++) { await duelReady(p); const k = await konter(p), b = JSON.stringify((await state(p)).duel); await C.tap(`#choices [data-choice="${k}"]`); await until(async () => JSON.stringify((await state(p)).duel) !== b, 20000); }
    await idle(p);
    ok(tag + ': Sieg zählt für den Fortschritt', !!(await state(p)).flags.graete_besiegt);
    await C.tap('#bTip'); const tabs = await G(p, () => document.querySelectorAll('#modal [data-task]').length);
    ok(tag + ': Tippfenster bedienbar', (await free(p, '#modal .foot button')).length === 0 && (await G(p, () => document.querySelectorAll('#modal [data-level]').length)) === 1, tabs); await p.keyboard.press('Escape');
    await C.tap('#bTasks'); ok(tag + ': Gelernte Konter in der Aufgabenliste', (await G(p, () => document.querySelectorAll('#konterList li').length)) === 4); await T.shot(p, 'aufgaben-' + tag); await p.keyboard.press('Escape');
    ok(tag + ': Keine Fehler', !p.errors.length, p.errors);
    await p.browserContext().close();
  }
  // Drehen mitten in Teil 2: Joris landet nie im Hindernis, alles bleibt erreichbar
  for (const scene of ['hafen', 'taverne', 'schmiede', 'kartenstube']) {
    const p = await T.open({ width: 390, height: 844, isMobile: true, hasTouch: true }), C = controls(p, true), miss = [];
    await G(p, (t) => localStorage.setItem('tortuga_slot_1', t), teil2Stand(scene)); await p.reload(); await p.waitForFunction(() => window.__game);
    await C.tap('[data-load="1"]'); await idle(p);
    for (const vp of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 360, height: 640 }, { width: 1280, height: 720 }]) {
      await p.setViewport({ ...vp, isMobile: true, hasTouch: true }); await sleep(900);
      for (const id of await G(p, () => window.__game.objects())) if (!(await G(p, (id) => window.__game.pointFor(id), id))) miss.push(vp.width + ':' + id);
    }
    ok(scene + ': alle Klickflächen in vier Formaten erreichbar, auch nach dem Drehen', miss.length === 0 && !p.errors.length, [miss, p.errors]);
    await p.browserContext().close();
  }
}

async function saveTests() {
  console.log('Speichern und Offline');
  let p = await T.open({ width: 1280, height: 720 }), C = controls(p, false);
  await C.tap('[data-new="2"]'); await idle(p);
  await C.thing('netz'); await p.waitForSelector('#wheel button', { visible: true }); await C.tap('#wheel [data-verb="take"]'); await idle(p);
  const key = stateKey(await state(p));
  await p.reload(); await p.waitForFunction(() => window.__game);
  ok('Automatisch gespeichert: Platz 2 nach Neuladen vorhanden', (await visible(p, '[data-load="2"]')) && (await visible(p, '[data-new="1"]')));
  await T.shot(p, 'titel-mit-stand');
  await C.tap('[data-load="2"]'); await idle(p);
  ok('Laden stellt den Stand genau wieder her', stateKey(await state(p)) === key && (await visible(p, '#slots [data-item="leine"]')));
  ok('Nur Schlüssel mit tortuga_', await G(p, () => Object.keys(localStorage).every((k) => k.startsWith('tortuga_'))), await G(p, () => Object.keys(localStorage)));
  await C.tap('#bMenu'); await C.tap('#mExport');
  const text = await G(p, () => document.querySelector('#exportText').value);
  await p.keyboard.press('Escape'); await C.tap('#bMenu'); await C.tap('#mImport');
  await G(p, () => { document.querySelector('#importText').value = '{"game":"brise","state":{"v":1,"scene":"<img src=x onerror=alert(1)>"}}'; }); await C.tap('[data-import="3"]');
  ok('Gefälschter Spielstand wird abgelehnt', (await G(p, () => !!document.querySelector('#modal .error') && !localStorage.getItem('tortuga_slot_3'))));
  await G(p, (t) => { document.querySelector('#importText').value = t; }, text); await C.tap('[data-import="3"]'); await idle(p);
  ok('Export und Import auf Platz 3', stateKey(await state(p)) === key && (await G(p, () => !!localStorage.getItem('tortuga_slot_3'))));
  await C.tap('#bMenu'); await C.tap('#mTitle'); await C.tap('[data-del="3"]'); await C.tap('#delYes');
  ok('Platz löschen', await G(p, () => !localStorage.getItem('tortuga_slot_3')));
  await G(p, () => localStorage.setItem('tortuga_slot_1', '{"kaputt')); await p.reload(); await p.waitForFunction(() => window.__game);
  ok('Beschädigter Platz wird gemeldet und stört nicht', (await G(p, () => document.querySelector('#saves').textContent.includes('Beschädigt'))) && !p.errors.length, p.errors);
  await C.tap('[data-load="2"]'); await idle(p);
  await C.tap('#bMenu'); await C.tap('#mSound'); await C.tap('#mBlub'); await p.reload(); await p.waitForFunction(() => window.__game);
  ok('Ton-Einstellungen bleiben', await G(p, () => { const s = JSON.parse(localStorage.getItem('tortuga_settings')); return s.sound === false && s.blub === false && s.slot === 2; }));
  await p.browserContext().close();

  // Offline mit Service Worker
  p = await T.open({ width: 1280, height: 720 }, '?speed=12'); C = controls(p, false);
  ok('Service Worker übernimmt', !!(await until(() => G(p, async () => !!navigator.serviceWorker.controller && (await caches.keys()).some((k) => k.startsWith('brise-'))), 30000, 'Service Worker')));
  await T.offline(); await p.setOfflineMode(true);
  await p.reload({ waitUntil: 'load' }); const up = !!(await p.waitForFunction(() => window.__game, { timeout: 30000 }).catch(() => null));
  let offlineOk = false;
  if (up) { await C.tap('[data-new="1"]'); await idle(p); await C.thing('taverne'); offlineOk = !!(await until(async () => (await info(p)).scene === 'taverne', 15000, 'Taverne offline')); }
  ok('Offline: Spiel startet und wechselt die Szene', up && offlineOk);
  ok('Keine fremden Adressen', !p.external.length, p.external);
  await p.browserContext().close();
}

try {
  if (parts.includes('play')) for (const size of SIZES.filter((s) => !process.env.SIZE || s.name.includes(process.env.SIZE))) await playThrough(size);
  if (parts.includes('old')) for (const size of [SIZES[0], SIZES[2]]) await playThrough(size, nachSchlussbild);
  if (parts.includes('duel')) await duelTests();
  if (parts.includes('input')) await inputTests();
  if (parts.includes('save')) await saveTests();
} catch (e) { T.abort(e); }
await T.done();
