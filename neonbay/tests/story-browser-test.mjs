// Geschichte im Browser (headless): node tests/story-browser-test.mjs    Bildschirmfotos mit SHOT_DIR=<ordner>
import { harness } from './harness.mjs';
const T = await harness();
const { ok, sleep, until, shot } = T;
const sim = (p) => T.sim(p);
const set = (p, patch) => p.evaluate((x) => window.__test.set(x), patch);
const when = (p, fn, what, ms = 15000) => until(async () => fn(await sim(p)), ms, what);
const text = (p, sel) => p.$eval(sel, (e) => (e.getClientRects().length ? e.textContent : ''));
const shown = (p, sel) => p.evaluate((sel) => { const e = document.querySelector(sel); return !!e && e.getClientRects().length > 0; }, sel);
const speed = (c) => Math.hypot(c.vx, c.vz);
const press = async (p, key) => { await p.keyboard.press(key); await sleep(250); };
// Figur neben eine Figur stellen und ansprechen
async function talkNear(p, who, key = true) {
  const q = await p.evaluate((who) => { const g = window.__game.guide(); const t = g.targets.find((t) => t.who === who) || g.targets[0]; return t; }, who);
  await set(p, { mode: 'foot', player: { x: q.x + 1.5, z: q.z, vx: 0, vz: 0 } }); await sleep(500);
  if (key) await press(p, 'KeyE');
  return q;
}
const clickThrough = async (p, max = 30) => { for (let i = 0; i < max; i++) { if (!(await sim(p)).talk) return true; if (await shown(p, '#dlgNext')) await p.click('#dlgNext'); else await p.click('#choices button'); await sleep(120); } return false; };
// Alles im Bild und Knöpfe groß genug
const fits = (p, sel) => p.evaluate((sel) => { const bad = []; for (const e of document.querySelectorAll(sel)) { if (!e.getClientRects().length) continue; const r = e.getBoundingClientRect(); if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) bad.push('außerhalb ' + (e.id || e.className) + ' ' + Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); if (e.tagName === 'BUTTON' && r.height < 47.5) bad.push('zu klein ' + (e.id || e.textContent)); } return bad; }, sel);

try {
  console.log('\nErste Aufgabe und Gespräch (1280×720)');
  const p = await T.open({ width: 1280, height: 720 }, '?test&nosw');
  await p.click('#btnPlay'); await sleep(900);
  ok('neues Spiel: Ziel wird angezeigt', (await text(p, '#objective')).includes('Greta'));
  ok('Entfernung und Pfeil', /\d+ m/.test(await text(p, '#objDist')) && await shown(p, '#objArrow'));
  await shot(p, '10-start-ziel');
  await talkNear(p, 'greta', false);
  ok('Hinweis „Mit Greta sprechen“', (await text(p, '#prompt')).includes('Mit Greta sprechen'));
  await press(p, 'KeyE');
  ok('Gespräch öffnet mit Name und deutschem Text', (await shown(p, '#dialog')) && (await text(p, '#who')) === 'Greta Sommer' && (await text(p, '#line')).includes('Du bist spät'));
  const face = await p.$eval('#face', (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let i = 0; i < d.length; i += 64) s.add((d[i] >> 4) + '.' + (d[i + 1] >> 4) + '.' + (d[i + 2] >> 4)); return s.size; });
  ok('Porträt ist gezeichnet', face >= 6, face);
  await shot(p, '11-gespraech-1280');
  const tick = (await sim(p)).tick; await sleep(400);
  ok('während des Gesprächs steht die Welt', (await sim(p)).tick === tick);
  await press(p, 'Enter'); ok('Enter blättert weiter', (await text(p, '#who')) === 'Juno Falk');
  await p.click('#dlgSkip'); await sleep(300);
  await sleep(9000);
  ok('am Rechner bleibt der Auftrag stehen', await shown(p, '#objText'));
  ok('Überspringen beendet das Gespräch, nächstes Ziel', !(await sim(p)).talk && (await sim(p)).quest.step === 1 && (await text(p, '#objText')).includes('Wacht-Auto'));
  let s = await sim(p); await set(p, { player: { x: s.car.x - 0.3, z: s.car.z + 2.2 } }); await sleep(400); await press(p, 'KeyE');
  ok('Einsteigen erfüllt das Ziel', !!(await when(p, (s) => s.quest.step === 2, 'Ziel 3')));
  await sleep(500); await shot(p, '12-hafenpunkte');
  ok('Fortschritt wird angezeigt', (await text(p, '#objText')).includes('(0/3)'));

  console.log('\nPause: Speichern, Aufgabenliste, Werkstatt, Spielstände');
  await press(p, 'Escape');
  await p.click('#btnSave'); await sleep(200);
  ok('„Spielstand speichern“ bestätigt', (await text(p, '#saveNote')) === 'Gespeichert.');
  ok('gespeichert unter neonbay_-Schlüsseln', await p.evaluate(() => !!localStorage.getItem('neonbay_save') && Object.keys(localStorage).every((k) => k.startsWith('neonbay_'))));
  await shot(p, '13-pause');
  await p.click('#btnTasks'); await sleep(250);
  const tasks = await text(p, '#panelBody');
  ok('Aufgabenliste: Kapitel, laufende Aufgabe, Nebenaufgaben, Rennen', tasks.includes('Kapitel 1') && tasks.includes('Läuft: Willkommen zurück') && tasks.includes('Nebenaufgaben') && tasks.includes('Promenadenlauf') && tasks.includes('Vertrauen'), tasks.slice(0, 200));
  await shot(p, '14-aufgaben'); await press(p, 'Escape');
  ok('Esc schließt zuerst die Liste', (await T.shell(p)).screen === 'pause' && !(await shown(p, '#panel')));
  await p.click('#btnGarage'); await sleep(200);
  ok('Werkstatt: spätere Fahrzeuge gesperrt', (await text(p, '#panelBody')).includes('ab Kapitel 3'));
  await p.click('#panelClose'); await p.click('#btnSlots2'); await sleep(200);
  ok('drei Spielplätze', (await p.$$('.slot')).length === 3);
  await p.click('#btnExport'); await sleep(200);
  const exported = await p.$eval('#saveText', (e) => e.value);
  ok('Export liefert Text', exported.startsWith('NEONBAY1:') && exported.length > 400);
  await p.$eval('#saveText', (e) => { e.value = 'Unsinn'; }); await p.click('[data-import="2"]'); await p.click('[data-import="2"]'); await sleep(200);
  ok('falscher Text: Meldung auf Deutsch', (await text(p, '#saveMsg')).includes('kein Neon-Bay-Spielstand'));
  await p.$eval('#saveText', (e, v) => { e.value = v; }, exported); await p.click('[data-import="2"]'); await sleep(100);
  ok('Einlesen fragt nach', await p.evaluate(() => !localStorage.getItem('neonbay_save_2')));
  await p.click('[data-import="2"]'); await sleep(400);
  ok('Import schreibt Platz 2', await p.evaluate(() => !!localStorage.getItem('neonbay_save_2')));
  ok('Import während des Spiels wechselt den aktiven Platz nicht', await p.evaluate(() => (localStorage.getItem('neonbay_slot') || '1') === '1'));
  await shot(p, '15-spielstaende');
  await p.click('#panelClose'); await sleep(200);

  console.log('\nNeuladen mitten in der Aufgabe');
  await p.click('#btnResume'); await sleep(300);
  await set(p, { car: { x: 150, z: 178, h: 1.5708, vx: 0, vz: 0, w: 0 } }); await sleep(700);
  s = await sim(p); ok('erster Hafenpunkt zählt', s.quest.vars.done.filter(Boolean).length === 1, s.quest.vars);
  await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__game); await sleep(300);
  ok('Menü zeigt „Weiterspielen“', (await text(p, '#btnPlay')) === 'Weiterspielen');
  await p.click('#btnPlay'); await sleep(600); const after = await sim(p);
  ok('Aufgabe, Teilfortschritt und Standort sind wieder da', after.quest.id === 'm11' && after.quest.step === 2 && after.quest.vars.done.filter(Boolean).length === 1 && Math.hypot(after.car.x - s.car.x, after.car.z - s.car.z) < 0.3, after.quest);
  // pagehide speichert
  await set(p, { car: { x: 160, z: 178 } }); await p.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  ok('Speichern beim Verlassen der Seite', await p.evaluate(() => Math.abs(JSON.parse(localStorage.getItem('neonbay_save')).car[0] - 160) < 1));

  console.log('\nKamerafahrt, Wahl, Kapitelkarte, Rennen');
  await p.evaluate(() => window.__test.start('m13', false)); await sleep(400);
  s = await sim(p);
  ok('Auftragsbeginn: kurze Kamerafahrt mit Titel', (await shown(p, '#intro')) ? (await text(p, '#intro')).includes('Rauch am Fischmarkt') : !!s.talk);
  await shot(p, '16-intro');
  await p.click('#intro button').catch(() => {}); await sleep(900); await shot(p, '17-brand');
  await p.evaluate(() => { window.__test.start('m13'); }); await set(p, { mode: 'foot', player: { x: 150, z: 213 } });
  ok('Brandstelle erreicht', !!(await when(p, (s) => s.quest.step === 1, 'Brand')));
  s = await sim(p); let f = s.cast.bewohner; await set(p, { player: { x: f.x + 1.2, z: f.z } }); await sleep(400); await clickThrough(p);
  await sleep(200); await shot(p, '18-begleiten');
  await p.evaluate(() => { window.__test.start('m22'); }); await sleep(300);
  await set(p, { mode: 'foot', player: { x: -33, z: 66 } }); await sleep(2500); await shot(p, '19-anhalten');
  const win = await until(async () => (await text(p, '#prompt')).includes('Anhalten'), 15000, 'Winken');
  ok('vorbeifahrendes Auto: „Anhalten“ angeboten', !!win);
  await p.evaluate(() => window.__test.start('r1')); await sleep(1200); await shot(p, '20-countdown');
  ok('Rennen: Countdown', /[123]|LOS/.test(await text(p, '#count')));
  s = await sim(p); const p0 = [s.car.x, s.car.z]; await p.keyboard.down('KeyW'); await sleep(500);
  s = await sim(p); ok('vor dem Start fährt niemand', Math.hypot(s.car.x - p0[0], s.car.z - p0[1]) < 0.2);
  ok('nach dem Countdown geht es los', !!(await when(p, (s) => speed(s.car) > 6, 'Start', 12000))); await p.keyboard.up('KeyW'); await sleep(400); await shot(p, '21-rennen');
  ok('Rennanzeige: Platz und Tore', /Platz \d · Tor/.test(await text(p, '#objDetail')));
  for (let i = 0; i < 12 && (await sim(p)).quest; i++) { const g = (await p.evaluate(() => window.__game.guide())).targets[0]; if (!g) break; await set(p, { car: { x: g.x, z: g.z, vx: 0, vz: 0 } }); await sleep(250); }
  ok('Zieleinlauf: Ergebniskarte mit Zeit', !!(await until(async () => (await shown(p, '#overlay')) && (await text(p, '#overlay')).includes('Zeit'), 8000, 'Ergebnis')));
  await shot(p, '22-ergebnis'); await sleep(450); await p.click('#ovOk'); await sleep(200);
  ok('Ergebniskarte geschlossen', !(await shown(p, '#overlay')));
  ok('Bestzeit gespeichert', await p.evaluate(() => JSON.parse(localStorage.getItem('neonbay_save')).story.best.r1.time > 0));
  // Scheitern
  await p.evaluate(() => window.__test.start('m13')); await sleep(300);
  await p.evaluate(() => window.__test.fail()); await sleep(300);
  ok('Scheitern: Meldung', (await text(p, '#banner')).includes('Nicht geschafft')); await shot(p, '23-gescheitert');
  ok('nach höchstens zwei Sekunden neu', !!(await when(p, (s) => s.quest && s.quest.step === 0 && !s.quest.failed, 'Neustart', 2600)));
  ok('keine Fehler, keine fremden Anfragen', !p.errors.length && !p.external.length && !p.bad.length, [p.errors, p.external, p.bad]);

  console.log('\nStimmungen der Kapitel und Schauplätze');
  const looks = [['m21', 'blau'], ['m31', 'neon'], ['m41', 'regen'], ['m51', 'sturm'], ['m33', 'konvoi'], ['m42', 'datentraeger'], ['m53', 'steuerkasten']];
  for (const [id, name] of looks) {
    await p.evaluate((id) => { const done = {}; for (const q of ['m11', 'm12', 'm13', 'm21', 'm22', 'm23', 'm31', 'm32', 'm33', 'm41', 'm42', 'm43', 'm51', 'm52']) { if (q === id) break; done[q] = true; } window.__test.story({ done }); window.__test.start(id); }, id);
    await sleep(600);
    const g = (await p.evaluate(() => window.__game.guide()));
    if (id === 'm53') { await set(p, { mode: 'foot', player: { x: 244, z: 214, h: Math.PI }, yaw: Math.PI }); } else if (id === 'm21') { await set(p, { mode: 'foot', player: { x: 158, z: 212, h: 1.4 }, yaw: 1.4 }); }
    await sleep(1500); await shot(p, '30-' + name);
    ok(name + ': Szene läuft fehlerfrei', !p.errors.length && !!g.text, p.errors);
  }
  await p.browserContext().close();

  console.log('\nHandy: Gespräche und Listen in vielen Größen');
  for (const [w, h] of [[320, 568], [390, 844], [568, 320], [844, 390], [768, 1024]]) {
    const name = w + 'x' + h, m = await T.open({ width: w, height: h, isMobile: w < 700, hasTouch: true, deviceScaleFactor: 2 }, '?test&nosw');
    await m.tap('#btnPlay'); await sleep(500);
    await shot(m, 'H-' + name + '-ziel');
    const hud = await m.evaluate(() => { const box = (s) => { const e = document.querySelector(s); return e && e.getClientRects().length ? e.getBoundingClientRect() : null; }; const o = box('#objective'), bad = []; if (!o) return ['kein Ziel']; for (const s of ['#mapBox', '#btnPause', '#btnSound', '[data-act=jump]', '[data-act=sprint]', '#stickBase', '#gauge']) { const r = box(s); if (r && o.left < r.right - 1 && o.right > r.left + 1 && o.top < r.bottom - 1 && o.bottom > r.top + 1) bad.push(s); } if (o.left < -0.5 || o.right > innerWidth + 0.5) bad.push('breit'); return bad; });
    ok(name + ': Zielanzeige verdeckt keine Knöpfe', !hud.length, hud);
    // Auftragstext verschwindet am Finger nach ein paar Sekunden, die Karte bleibt
    ok(name + ': Auftragstext zuerst sichtbar', await shown(m, '#objText'));
    await until(async () => !(await shown(m, '#objText')), 25000, 'Auftrag ausgeblendet');
    ok(name + ': nach ein paar Sekunden ausgeblendet, Karte bleibt', !(await shown(m, '#objective')) && (await shown(m, '#mapBox')), await text(m, '#objective'));
    await shot(m, 'H-' + name + '-ohne-ziel');
    await m.tap('#mapBox'); await sleep(300); await m.tap('#panelClose'); await sleep(300);
    ok(name + ': Karte antippen zeigt den Auftrag wieder', await shown(m, '#objText'));
    await sleep(200);
    await talkNear(m, 'greta', false); await sleep(200);
    ok(name + ': Knopf REDEN', await shown(m, '[data-act=talk]'));
    await m.tap('[data-act=talk]'); await sleep(350);
    let bad = await fits(m, '#dialog .box, #dialog button, #face, #line');
    ok(name + ': Gespräch bleibt nach dem Antippen offen und passt auf den Bildschirm', (await shown(m, '#dialog')) && (await text(m, '#who')) === 'Greta Sommer' && !bad.length, [bad, await text(m, '#who')]);
    await shot(m, 'H-' + name + '-gespraech');
    await m.tap('#dlgNext'); await sleep(200); ok(name + ': Antippen blättert', (await text(m, '#who')) === 'Juno Falk');
    await m.tap('#dlgSkip'); await sleep(200);
    // Gespräch mit Wahl
    await m.evaluate(() => { window.__test.story({ done: { m11: true, m12: true, m13: true, m21: true, m22: true, m23: true, m31: true, m32: true, m33: true } }); window.__test.start('m41'); window.__test.advance(1); });
    await sleep(300); await talkNear(m, 'hendrik', false); await m.tap('[data-act=talk]'); await sleep(300);
    for (let i = 0; i < 4 && !(await shown(m, '.choice')); i++) { await m.tap('#dlgNext'); await sleep(150); }
    bad = await fits(m, '#dialog .box, .choice, #face');
    const scroll = await m.$eval('#dialog .box', (e) => e.scrollHeight - e.clientHeight);
    ok(name + ': zwei Antworten vollständig sichtbar', (await m.$$('.choice')).length === 2 && !bad.length && scroll < 3, [bad, scroll]);
    await shot(m, 'H-' + name + '-wahl');
    const trust = (await sim(m)).story.trust; await m.tap('.choice:nth-child(2)'); await sleep(200);
    ok(name + ': Wahl ändert das Vertrauen und wird gespeichert', (await sim(m)).story.trust === trust + 10 && (await sim(m)).story.choices.m41 === 'yusuf');
    await clickThrough(m);
    await m.tap('#btnPause'); await sleep(250);
    bad = await fits(m, '#pause .card'); const top = await m.$eval('#btnResume', (e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
    ok(name + ': Pause erreichbar', top);
    await shot(m, 'H-' + name + '-pause');
    for (const [btn, label] of [['#btnTasks', 'aufgaben'], ['#btnSlots2', 'staende'], ['#btnGarage', 'werkstatt']]) {
      await m.$eval(btn, (e) => e.click()); await sleep(200);
      const wide = await m.evaluate(() => { const c = document.querySelector('#panel .card').getBoundingClientRect(); return c.left >= -0.5 && c.right <= innerWidth + 0.5 && document.querySelector('#panel').scrollWidth <= innerWidth + 1; });
      ok(name + ': Liste ' + label + ' passt in die Breite', wide); await shot(m, 'H-' + name + '-' + label); await m.$eval('#panelClose', (e) => e.click());
    }
    ok(name + ': fehlerfrei', !m.errors.length, m.errors);
    await m.browserContext().close();
  }

  console.log('\nNur mit Gamepad');
  const g = await T.open({ width: 1000, height: 640 }, '?test&nosw');
  await g.evaluate(() => { const pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; window.__pad = pad; Object.defineProperty(navigator, 'getGamepads', { value: () => [pad], configurable: true }); });
  const tap = async (i) => { await g.evaluate((i) => { window.__pad.buttons[i] = { pressed: true, value: 1 }; }, i); await sleep(130); await g.evaluate((i) => { window.__pad.buttons[i] = { pressed: false, value: 0 }; }, i); await sleep(200); };
  await sleep(500); await tap(0); await sleep(500);
  ok('Gamepad startet das Spiel aus dem Menü', (await T.shell(g)).screen === 'play');
  await tap(9); ok('Start öffnet die Pause', (await T.shell(g)).screen === 'pause');
  await tap(13); await tap(13);
  const focus1 = await g.evaluate(() => document.activeElement && document.activeElement.id);
  ok('Steuerkreuz wählt Knöpfe, Auswahl sichtbar', !!focus1 && await g.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== 'none'), focus1);
  await shot(g, '40-gamepad-pause');
  for (let i = 0; i < 14 && (await g.evaluate(() => document.activeElement && document.activeElement.id)) !== 'btnTasks'; i++) await tap(13);
  await tap(0); ok('A öffnet die Aufgabenliste', await shown(g, '#panel'));
  await tap(1); ok('B schließt sie', !(await shown(g, '#panel')) && (await T.shell(g)).screen === 'pause');
  await tap(1); ok('B setzt das Spiel fort', (await T.shell(g)).screen === 'play');
  await talkNear(g, 'greta', false); await tap(3);
  ok('Y beginnt das Gespräch', !!(await sim(g)).talk);
  for (let i = 0; i < 12 && (await sim(g)).talk; i++) await tap(0);
  ok('A blättert bis zum Ende', !(await sim(g)).talk && (await sim(g)).quest.step === 1);
  await tap(9);
  for (let i = 0; i < 40 && (await g.evaluate(() => document.activeElement && document.activeElement.id)) !== 'btnQuit'; i++) await tap(13);
  await tap(0); ok('Gamepad führt ins Menü', (await T.shell(g)).screen === 'menu');
  await tap(9); ok('Start im Menü spielt weiter', (await T.shell(g)).screen === 'play');
  ok('Gamepad: fehlerfrei', !g.errors.length, g.errors);
  await g.browserContext().close();

  console.log('\nGesperrter, voller und beschädigter Speicher');
  const b = await T.open({ width: 900, height: 600 }, '?test&nosw');
  await b.evaluateOnNewDocument(() => { const fail = () => { throw new DOMException('gesperrt', 'SecurityError'); }; Storage.prototype.getItem = fail; Storage.prototype.setItem = fail; Storage.prototype.removeItem = fail; });
  await b.reload({ waitUntil: 'load' }); await b.waitForFunction(() => window.__game);
  ok('gesperrt: Hinweis im Menü', (await text(b, '#storeNote')).includes('speichert gerade nicht'));
  await b.click('#btnPlay'); await sleep(600);
  ok('gesperrt: Spiel läuft, Meldung auf Deutsch', (await T.shell(b)).screen === 'play' && /gesperrt|voll/.test(await text(b, '#toast')));
  await press(b, 'Escape'); await b.click('#btnSave'); await sleep(200);
  ok('gesperrt: Speichern meldet den Fehlschlag', (await text(b, '#saveNote')).includes('Nicht gespeichert'));
  ok('gesperrt: fehlerfrei', !b.errors.length, b.errors);
  await b.browserContext().close();
  const c = await T.open({ width: 900, height: 600 }, '?test&nosw');
  await c.evaluate(() => localStorage.setItem('neonbay_save', JSON.stringify({ v: 2, seed: 20261127, mode: 'car', p: [1, 2, 3], car: [0, 0, 'x'], story: { trust: 'viel' } })));
  await c.reload({ waitUntil: 'load' }); await c.waitForFunction(() => window.__game); await c.click('#btnPlay'); await sleep(600);
  ok('beschädigt: neues Spiel mit Hinweis, Kopie bleibt', (await T.shell(c)).screen === 'play' && (await text(c, '#toast')).includes('beschädigt') && await c.evaluate(() => !!localStorage.getItem('neonbay_defekt_1')) && !c.errors.length, c.errors);
  await c.evaluate(() => localStorage.setItem('neonbay_save', JSON.stringify({ v: 1, seed: 20261127, mode: 'foot', p: [20, 200, 1], car: [2, 184.65, 1.5708, 10], parked: [], km: 50 })));
  await c.reload({ waitUntil: 'load' }); await c.waitForFunction(() => window.__game);
  // das Verlassen der Seite hat den laufenden Stand gespeichert: alten Stand erneut hineinlegen
  await c.evaluate(() => localStorage.setItem('neonbay_save', JSON.stringify({ v: 1, seed: 20261127, mode: 'foot', p: [20, 200, 1], car: [2, 184.65, 1.5708, 10], parked: [], km: 50 })));
  await c.click('#btnPlay'); await sleep(500); const old = await sim(c);
  ok('Phase-1-Stand lädt und startet die Geschichte', Math.hypot(old.player.x - 20, old.player.z - 200) < 0.5 && old.car.damage === 10 && old.quest.id === 'm11', [old.player, old.quest]);
  await c.browserContext().close();
} catch (e) { T.abort(e); }
await T.done();
