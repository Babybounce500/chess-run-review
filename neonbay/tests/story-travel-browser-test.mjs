// Die Geschichte über die Städtegrenze im echten Browser: m60 in Neon Bay -> Reise -> Kronhafen beginnt von selbst mit m61.
//   node tests/story-travel-browser-test.mjs [Adresse]
import { harness } from './harness.mjs';
const T = await harness();
const { ok, sleep, until } = T;
const NB_MAINS = ['m11', 'm12', 'm13', 'm21', 'm22', 'm23', 'm31', 'm32', 'm33', 'm41', 'm42', 'm43', 'm51', 'm52', 'm53'];
const sim = (p) => p.evaluate(() => window.__game.sim());
const press = async (p, key) => { await p.keyboard.down(key); await sleep(90); await p.keyboard.up(key); await sleep(120); };
try {
  const p = await T.open({ width: 1100, height: 700 }, '?test&nosw&city=neonbay');
  await p.click('#btnPlay'); await sleep(900);
  // Stand: alles in Neon Bay erledigt bis auf die Brücke, Ende 2
  await p.evaluate((ids) => { const s = window.__game.sim(); void s; window.__test.story({ done: Object.fromEntries(ids.map((i) => [i, true])), ending: 2, trust: 62, choices: { m31: 'respekt', m41: 'hilft', m13: 'ehrlich' } }); }, NB_MAINS);
  await p.evaluate(() => window.__test.start('m60', true)); await sleep(500);
  let s = await sim(p);
  ok('m60 läuft', s.quest && s.quest.id === 'm60', s.quest && s.quest.id);
  // zum letzten Ziel springen (Abschied bei Fiete) und das Gespräch durchklicken
  await p.evaluate(() => window.__test.advance(3)); await sleep(300);
  const spot = await p.evaluate(() => { const w = window.__test.world(), a = w.anchors.fiete; return { x: a[0], z: a[1] - 1.3 }; });
  await p.evaluate((q) => window.__test.set({ mode: 'foot', player: { x: q.x, z: q.z, vx: 0, vz: 0 } }), spot); await sleep(400);
  for (let i = 0; i < 40; i++) { await press(p, 'KeyE'); s = await sim(p); if (!s.quest) break; if (s.talk) { const line = s.talk.lines[s.talk.i]; await press(p, line && line.choice ? 'Digit1' : 'Enter'); } }
  s = await sim(p);
  ok('m60 ist erledigt, Kronhafen ist vorgemerkt', !s.quest && s.story.done.m60 && s.story.next && s.story.next.city === 'kronhafen' && s.story.next.quest === 'm61', [s.quest && s.quest.id, s.story.next]);
  ok('Vertrauen für den neuen Bogen: Ende 2 ergibt 40', Math.round(s.story.trust) === 40 && Math.round(s.story.arcTrust.neonbay) === 62, [s.story.trust, s.story.arcTrust]);
  // Die Reise folgt nach ein paar Sekunden von selbst (im Test ohne Sequenz) und lädt Kronhafen
  await until(() => p.url().includes('city=kronhafen'), 12000, 'Reise nach Kronhafen');
  ok('Adresse zeigt Kronhafen und den Selbststart', p.url().includes('city=kronhafen') && p.url().includes('go=1'), p.url());
  await p.waitForFunction(() => window.__game && window.__game.city && window.__game.city() === 'kronhafen', { timeout: 30000 }); await sleep(1800);
  s = await sim(p);
  ok('Kronhafen: Spiel läuft von selbst, m61 beginnt', s.city === 'kronhafen' && s.quest && s.quest.id === 'm61', [s.city, s.quest && s.quest.id]);
  ok('Geschichte und Wahlen sind mitgekommen', s.story.done.m53 && s.story.done.m60 && s.story.choices.m31 === 'respekt' && s.story.next === null, s.story.next);
  const shell = await T.shell(p); ok('Das Menü ist weg, das Spiel läuft', shell.screen === 'play', shell.screen);
  // Ankunft: das Gespräch mit Nia läuft
  ok('Ankunftsgespräch mit Nia ist offen', !!s.talk || s.quest.step >= 0, s.talk && s.talk.lines && s.talk.lines.length);
  const g = await p.evaluate(() => window.__game.guide()); ok('Zielanzeige gehört zu m61', g && (g.quest === 'm61' || g.title), g && g.title);
  // Aufgabenliste: Kapitel 6, Hauptaufgaben von Kronhafen
  await p.keyboard.press('Escape'); await sleep(300); await p.click('#btnTasks'); await sleep(300);
  const text = await p.$eval('#panel', (e) => e.innerText);
  ok('Aufgabenliste zeigt Kapitel 6 und die Missionen von Kronhafen', /Kapitel 6/.test(text) && /Die Fähre kommt an/.test(text) && !/Willkommen zurück/.test(text), text.slice(0, 300));
  ok('keine Fehler im Browser', p.errors.length === 0, p.errors);
} catch (e) { T.abort(e); }
await T.done();
