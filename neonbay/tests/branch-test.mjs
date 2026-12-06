// Verzweigungen aus Neon Bay: Ende × Rasko × Hendrik/Yusuf × Nias Loyalität ergibt die im Drehbuch beschriebenen Szenen.
//   node tests/branch-test.mjs
import { questById, stepsFor, freshStory, arcOf, arcIds, arcOpen, currentArc, nextMain, chapterOf, isOpen, QUESTS } from '../src/story/engine.js';
import { sanitizeStory } from '../src/story/validate.js';

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 500) : '')); } return !!cond; };
const story = (ending, m31, m41, nia, extra = {}) => ({ ...freshStory(), ending, nia, choices: { m31, m41, m13: 'ehrlich', ...extra.choices }, keepsakes: extra.keepsakes || [] });
const steps = (id, s) => stepsFor(questById(id), s);
let combos = 0;
for (const ending of [1, 2, 3]) for (const m31 of ['spott', 'respekt']) for (const m41 of ['hilft', 'yusuf']) for (const nia of [1, 6]) {
  combos++; const s = story(ending, m31, m41, nia), tag = `Ende ${ending}/${m31}/${m41}/Nia ${nia}`;
  const m71 = steps('m71', s).find((x) => x.type === 'shake');
  ok(tag + ': m71 Verfolger je nach Rasko', m71.count === (m31 === 'spott' ? 4 : 2), m71.count);
  const m82 = steps('m82', s);
  ok(tag + ': m82 prüft mit ' + (m41 === 'hilft' ? 'Hendrik' : 'Yusuf'), m82[0].who === (m41 === 'hilft' ? 'hendrik' : 'yusuf'), m82[0].who);
  ok(tag + ': m82 Veil ' + (ending === 1 ? 'auf der Flucht' : 'per Video'), ending === 1 ? m82.some((x) => x.type === 'chase') && !m82.some((x) => x.type === 'dialog') : m82.some((x) => x.type === 'dialog') && !m82.some((x) => x.type === 'chase'), m82.map((x) => x.type));
  const m83 = steps('m83', s).find((x) => x.type === 'talk');
  ok(tag + ': m83 ' + (nia >= 5 ? 'Nia sendet' : 'Voigt überzeugt'), m83.who === (nia >= 5 ? 'nia' : 'voigt'), m83.who);
  ok(tag + ': m102 Rasko ' + (m31 === 'respekt' ? 'fährt mit' : 'fehlt'), steps('m102', s).some((x) => x.type === 'dialog' && JSON.stringify(x.lines).includes('"rasko"')) === (m31 === 'respekt'));
}
// Wahl in Kronhafen: Archiv
const early = story(1, 'spott', 'yusuf', 1, { choices: { m72: 'veroeffentlichen' } }), late = story(1, 'spott', 'yusuf', 1, { choices: { m72: 'warten' } });
ok('m81: Bei sofortiger Veröffentlichung wartet Kern schon (kürzere Zeit, zusätzlicher Verfolger)', steps('m81', early).length === 3 && steps('m81', late).length === 2 && steps('m81', early)[0].time < steps('m81', late)[0].time);
ok('m91: Fietes Boje bringt eine Zusatzszene', steps('m91', story(2, 'respekt', 'hilft', 6, { keepsakes: ['Fietes Boje'] })).length === steps('m91', story(2, 'respekt', 'hilft', 6)).length + 1);
// Der Bogen
const s0 = freshStory();
ok('Neon Bay offen, die anderen gesperrt', arcOpen(s0, arcOf('neonbay')) && !arcOpen(s0, arcOf('kronhafen')) && !arcOpen(s0, arcOf('solseco')));
ok('Am Anfang ist m11 die nächste Hauptmission', nextMain(s0, 'neonbay').id === 'm11' && nextMain(s0, 'kronhafen') === null && currentArc(s0).city === 'neonbay');
const sNb = { ...freshStory(), done: Object.fromEntries(arcIds(arcOf('neonbay')).filter((i) => i !== 'm60').map((i) => [i, true])) };
ok('Nach den 15 Missionen kommt m60', nextMain(sNb, 'neonbay').id === 'm60' && !arcOpen(sNb, arcOf('kronhafen')) && chapterOf(sNb) === 5);
const sKh = { ...sNb, done: { ...sNb.done, m60: true } };
ok('Nach m60 beginnt Kronhafen mit m61 (Kapitel 6)', arcOpen(sKh, arcOf('kronhafen')) && nextMain(sKh, 'kronhafen').id === 'm61' && chapterOf(sKh, 'kronhafen') === 6 && currentArc(sKh).city === 'kronhafen');
ok('Nebenaufgaben von Kronhafen sind dann offen, Sol Seco bleibt gesperrt', isOpen(sKh, questById('kn1')) && !isOpen(sKh, questById('so1')) && !isOpen(sKh, questById('m91')));
ok('Hauptmission m62 ist erst nach m61 offen', !isOpen(sKh, questById('m62')) && isOpen({ ...sKh, done: { ...sKh.done, m61: true } }, questById('m62')));
const sSs = { ...sKh, done: { ...sKh.done, ...Object.fromEntries(arcIds(arcOf('kronhafen')).map((i) => [i, true])) } };
ok('Nach m90 beginnt Sol Seco mit m91 (Kapitel 9)', nextMain(sSs, 'solseco').id === 'm91' && chapterOf(sSs, 'solseco') === 9 && currentArc(sSs).city === 'solseco' && nextMain(sSs, 'kronhafen') === null);
const sAll = { ...sSs, done: { ...sSs.done, ...Object.fromEntries(arcIds(arcOf('solseco')).map((i) => [i, true])) } };
ok('Alles erledigt: kein Bogen mehr offen', currentArc(sAll) === null && chapterOf(sAll, 'solseco') === 11);
// Fremde Kapitel öffnen keine Aufgaben einer gesperrten Stadt
ok('keine Hauptmission einer gesperrten Stadt ist offen', QUESTS.filter((q) => (q.city || 'neonbay') !== 'neonbay' && q.id[0] === 'm').every((q) => !isOpen(s0, q)));
// Speicher: neue Felder werden streng geprüft
const dirty = sanitizeStory({ done: { m61: true, evil: true }, endings: { kronhafen: 3, solseco: 9, x: 1 }, arcTrust: { neonbay: 55, kronhafen: 'x' }, unlocked: ['limo', 'rakete'], next: { city: 'solseco', quest: 'm91' }, keepsakes: ['Sandglas', 'Nonsens'], choices: { m63: 'sicher', m72: 'hacke' } });
ok('Speicher: nur Bekanntes bleibt', dirty.done.m61 && !dirty.done.evil && dirty.endings.kronhafen === 3 && dirty.endings.solseco === undefined && dirty.arcTrust.neonbay === 55 && dirty.arcTrust.kronhafen === undefined && JSON.stringify(dirty.unlocked) === '["limo"]'
  && dirty.next && dirty.next.quest === 'm91' && JSON.stringify(dirty.keepsakes) === '["Sandglas"]' && dirty.choices.m63 === 'sicher' && dirty.choices.m72 === undefined, dirty);
ok('Speicher: ungültige Fortsetzung wird verworfen', sanitizeStory({ next: { city: 'mars', quest: 'm91' } }).next === null && sanitizeStory({ next: { city: 'solseco', quest: 's1' } }).next === null);
ok('Speicher: alte Stände ohne neue Felder laden', (() => { const s = sanitizeStory({ done: { m11: true }, trust: 40, money: 100, choices: {} }); return s.done.m11 && s.endings && s.arcTrust && Array.isArray(s.unlocked) && s.next === null; })());
console.log(`${combos} Kombinationen geprüft`);
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
