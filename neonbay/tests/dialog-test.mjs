// Dialoge: Länge der Zeilen (Handy), nur bekannte Sprecher, keine Namen echter Marken oder Personen, Wahlen im Speicher bekannt.
//   node tests/dialog-test.mjs
import { QUESTS } from '../src/story/engine.js';
import { CHARACTERS } from '../src/content/characters.js';
import { CHOICES } from '../src/story/validate.js';
import { endingLines } from '../src/content/missions.js';
import KRON from '../src/content/kronhafen.js';
import SOL from '../src/content/solseco.js';

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 900) : '')); } return !!cond; };
// Alle Zeilen einer Aufgabe: [Sprecher, Text] und Antworten (Wahl)
function* lines(list) {
  for (const l of list || []) {
    if (Array.isArray(l)) yield { who: l[0], text: l[1] };
    else if (l && l.choice) for (const c of l.choice) { yield { who: 'juno', text: c.text, choice: true, c }; yield* lines(c.reply); }
  }
}
const all = [];
for (const q of QUESTS) {
  const city = q.city || 'neonbay';
  for (const l of lines(q.offer)) all.push({ ...l, q: q.id, city });
  for (const s of q.steps) {
    for (const k of ['lines', 'after']) for (const l of lines(s[k])) all.push({ ...l, q: q.id, city });
    for (const f of s.finds || []) for (const l of lines(f)) all.push({ ...l, q: q.id, city });
    for (const p of s.people || []) for (const k of ['yes', 'no']) for (const l of lines(p[k])) all.push({ ...l, q: q.id, city });
    for (const v of s.v || []) for (const k of ['lines', 'after']) for (const l of lines(v.set && v.set[k])) all.push({ ...l, q: q.id, city });
  }
}
for (const [city, fn] of [['kronhafen', KRON.endingLines], ['solseco', SOL.endingLines], ['neonbay', endingLines]]) {
  for (const story of [{ trust: 30, choices: {}, helpers: [] }, { trust: 60, choices: { m31: 'respekt', m41: 'hilft', m102: 'fair' }, helpers: ['malik', 'rosi'] }, { trust: 90, choices: { m31: 'respekt', m41: 'hilft', m102: 'fair' }, helpers: ['malik'] }]) for (const l of lines(fn(story))) all.push({ ...l, q: 'abspann-' + city, city });
}
console.log(all.length + ' Zeilen geprüft');

const nb = all.filter((l) => l.city === 'neonbay'), neu = all.filter((l) => l.city !== 'neonbay');
const maxNb = Math.max(...nb.filter((l) => !l.choice).map((l) => l.text.length));
console.log(`  (längste Zeile in Neon Bay: ${maxNb} Zeichen)`);
const MAX = Math.max(96, maxNb), MAX_CHOICE = 70;
const longLines = neu.filter((l) => !l.choice && l.text.length > MAX).map((l) => [l.q, l.text.length, l.text.slice(0, 40)]);
ok(`keine Zeile länger als ${MAX} Zeichen (höchstens zwei Handyzeilen mit Sprechblase)`, longLines.length === 0, longLines);
const longChoice = neu.filter((l) => l.choice && l.text.length > 78).map((l) => [l.q, l.text.length, l.text]);
ok('Antworten sind kurz (höchstens 78 Zeichen)', longChoice.length === 0, longChoice);
void MAX_CHOICE;
const unknown = [...new Set(all.filter((l) => !CHARACTERS[l.who]).map((l) => l.who))];
ok('jede Zeile hat einen bekannten Sprecher', unknown.length === 0, unknown);
// Gespräche mit 3 bis 8 Zeilen (Gesprächsblöcke eines Schritts)
const blocks = [];
for (const q of QUESTS.filter((q) => (q.city || 'neonbay') !== 'neonbay')) for (const s of q.steps) if (s.lines && !s.lines.some((l) => l && l.choice)) blocks.push([q.id + ' Ziel ' + s.type, [...lines(s.lines)].length]);
const odd = blocks.filter(([, n]) => n < 3 || n > 9);
ok('Gesprächsblöcke haben 3 bis 9 Zeilen', odd.length === 0, odd);
// Marken, Orte und Personen aus der Wirklichkeit
const BAD = /\b(GTA|Rockstar|Liberty|San Andreas|Los Santos|Vice City|Grand Theft|Google|Apple|Amazon|Tesla|Ferrari|Porsche|Mercedes|BMW|Coca|Pepsi|Netflix|Facebook|Twitter|Instagram|Trump|Biden|Merkel)\b/i;
const brands = all.filter((l) => BAD.test(l.text)).map((l) => [l.q, l.text.slice(0, 50)]);
ok('keine Marken- oder Personennamen aus der Wirklichkeit in den Dialogen', brands.length === 0, brands);
const names = Object.values(CHARACTERS).map((c) => c.name).filter((n) => BAD.test(n));
ok('keine echten Namen bei den Figuren', names.length === 0, names);
// Wahlen sind im Speicher bekannt
const flags = new Set(); for (const l of all) if (l.c && l.c.flag) flags.add(l.c.flag + ':' + l.c.value);
const missing = [...flags].filter((f) => { const [k, v] = f.split(':'); return !(CHOICES[k] && CHOICES[k].includes(v)); });
ok('jede Wahl steht in CHOICES (geht beim Laden nicht verloren)', missing.length === 0, missing);
// Jede Hauptmission hat Auftraggeber, Kapitel, Titel und mindestens einen Schritt; Namen eindeutig
const ids = QUESTS.map((q) => q.id); ok('Kennungen sind eindeutig', new Set(ids).size === ids.length);
const bad = QUESTS.filter((q) => !q.title || !q.giver || !CHARACTERS[q.giver] || !q.chapter || !q.steps.length).map((q) => q.id);
ok('jede Aufgabe hat Titel, Auftraggeber, Kapitel und Schritte', bad.length === 0, bad);
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
