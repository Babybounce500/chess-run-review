// Löser-, Inhalts- und Speichertest ohne Browser. Aufruf: node tests/sim-test.mjs
import fs from 'node:fs';
import game from '../content/index.js';
import { createState, act, actions, choices, test, hint, stateKey, isVariants, visibleObjects, relevantFlags } from '../src/sim/engine.js';
import { createStore, serialize, parse, PREFIX, knownFlags } from '../src/sim/save.js';
import { explore } from './solver.mjs';
import walk from './walkthrough.mjs';

let pass = 0, fail = 0;
const ok = (name, c, x) => { if (c) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 500) : '')); } };

console.log('Löser');
const full = explore(game);
console.log('    erreichbare Zustände: ' + full.states + ', kürzester Weg: ' + (full.path && full.path.length) + ' Aktionen');
ok('Ende ist erreichbar', full.goals > 0);
ok('Von jedem erreichbaren Zustand ist das Ende noch erreichbar', full.dead.length === 0, full.dead.slice(0, 5));
ok('Keine Abkürzung: kürzester Weg hat mindestens 22 Aktionen', full.path && full.path.length >= 22, full.path && full.path.length);
{
  let s = createState(game), bad = null, trace = [];
  for (const a of walk) {
    const r = act(game, s, a);
    if (!r.events.length && a.t !== 'choose') bad = bad || { a, why: 'keine Wirkung' };
    if (a.t === 'choose' && !choices(game, s).some((c) => c.id === a.c)) bad = bad || { a, why: 'Antwort fehlt', has: choices(game, s).map((c) => c.id) };
    s = r.state; trace.push(a);
  }
  ok('Lösungsweg führt zum Ende', !bad && s.flags[game.endFlag] && !s.dialog, bad || s.flags);
  ok('Am Ende nur noch der Kompass im Gepäck', s.inv.join() === 'kompass', s.inv);
}
// Jeder Gegenstand wird gebraucht: wird er nie erhalten, ist das Ende unerreichbar
const clone = () => structuredClone(game);
const strip = (g, match) => { const walkAll = (x) => { if (Array.isArray(x)) { for (let i = x.length - 1; i >= 0; i--) { if (x[i] && typeof x[i] === 'object' && match(x[i])) x.splice(i, 1); else walkAll(x[i]); } } else if (x && typeof x === 'object') Object.values(x).forEach(walkAll); }; walkAll(g); return g; };
for (const id of Object.keys(game.items)) {
  if (id === game.compass) { const g = clone(); g.start.inv = []; ok('Gegenstand wird gebraucht: ' + id, explore(g).goals === 0); continue; }
  ok('Gegenstand wird gebraucht: ' + id, explore(strip(clone(), (e) => e.give === id)).goals === 0);
}
// Jedes Rätsel ist ein Pflichtschritt
for (const flag of ['brodel_behauptet', 'luege_entlarvt', 'gestanden', 'nuss_unten', 'schuppen_offen']) {
  ok('Pflichtschritt ohne Umweg: ' + flag, explore(strip(clone(), (e) => e.set === flag)).goals === 0);
}
{
  // Drei beliebige Aktionen am Anfang dürfen nicht weit führen (Fehler der Vorlage)
  const s = createState(game);
  ok('Zu Beginn nur der Kompass', s.inv.join() === 'kompass');
}

console.log('Inhalt');
const flags = knownFlags(game), problems = [];
const need = (c, where) => { if (!c) problems.push(where); };
const cond = (c, w) => {
  if (c === undefined) return;
  if (Array.isArray(c)) return c.forEach((x) => cond(x, w));
  if (typeof c === 'object') return c.any ? cond(c.any, w) : cond(c.not, w);
  const n = c.replace(/^!/, '');
  if (n.startsWith('has:')) need(game.items[n.slice(4)], w + ': Gegenstand ' + n); else need(flags.has(n), w + ': Merker wird nie gesetzt: ' + n);
};
const SOUNDS = new Set(fs.readFileSync(new URL('../src/sound.js', import.meta.url), 'utf8').match(/^  (\w+)(?=:)/gm).map((x) => x.trim()));
const spec = (x, w) => {
  if (x === undefined) return;
  if (typeof x === 'string') return need(x.trim().length > 1, w + ': leerer Text');
  if (Array.isArray(x)) {
    if (x.length && x.every((r) => r && typeof r === 'object' && !Array.isArray(r) && 'do' in r)) return x.forEach((r, i) => { cond(r.if, w); need(!Array.isArray(r.do) || r.do.length, w + ': leere Regel'); spec(r.do, w + '/' + i); });
    return x.forEach((e, i) => spec(e, w + '.' + i));
  }
  if (x.say) { need(game.speakers[x.say[0]], w + ': Sprecher ' + x.say[0]); need(x.say[1] && x.say[1].trim().length > 1, w + ': leerer Satz'); need(x.say[1].length < 260, w + ': Satz zu lang (' + x.say[1].length + ')'); return; }
  if (x.cycle) return spec(x.cycle, w);
  if (x.when !== undefined) { cond(x.when, w); spec(x.then, w); return spec(x.else, w); }
  if (x.give || x.lose) return need(game.items[x.give || x.lose], w + ': Gegenstand ' + (x.give || x.lose));
  if (x.dialog) return need(game.dialogs[x.dialog], w + ': Gespräch ' + x.dialog);
  if (x.go) return need(game.scenes[x.go] && game.scenes[x.go].spawns[x.spawn], w + ': Ausgang ' + x.go);
  if (x.sound) return need(SOUNDS.has(x.sound), w + ': Ton ' + x.sound);
  if (x.cam) return need(Object.values(game.scenes).some((s) => s.camera.shots && s.camera.shots[x.cam]), w + ': Kamera ' + x.cam);
  need(['set', 'unset', 'end', 'anim', 'mood', 'cam', 'needle', 'wait', 'toast'].some((k) => k in x), w + ': unbekannte Wirkung ' + JSON.stringify(x));
};
spec(game.intro, 'intro');
for (const [sid, sc] of Object.entries(game.scenes)) {
  need(sc.name && sc.camera.frame && sc.walk, sid + ': Szene unvollständig');
  for (const [oid, o] of Object.entries(sc.objects)) {
    const w = sid + '.' + oid;
    need(o.name && (o.prop || o.actor), w + ': Name/Gestalt'); need(!o.actor || game.figures[o.actor], w + ': Figur ' + o.actor);
    need(o.stand && o.stand[0] >= sc.walk.x[0] && o.stand[0] <= sc.walk.x[1] && o.stand[1] >= sc.walk.z[0] && o.stand[1] <= sc.walk.z[1], w + ': Standpunkt außerhalb');
    cond(o.visible, w);
    for (const v of ['look', 'take', 'talk', 'use']) { need(o[v] !== undefined, w + ': eigener Text fehlt: ' + v); spec(o[v], w + '.' + v); }
    need(o.items && o.items['*'] !== undefined, w + ': eigene Absage fehlt'); need(o.items && o.items.kompass !== undefined, w + ': Kompass-Reaktion fehlt');
    for (const [i, r] of Object.entries(o.items || {})) { need(i === '*' || game.items[i], w + ': Gegenstand ' + i); spec(r, w + '.i.' + i); }
    if (o.exit) need(game.scenes[o.exit.to] && game.scenes[o.exit.to].spawns[o.exit.spawn], w + ': Ausgang');
  }
}
for (const [i, it] of Object.entries(game.items)) { need(it.name && it.look && it.no, i + ': Texte fehlen'); spec(it.look, i); spec(it.no, i); spec(it.self, i); }
game.combos.forEach((c) => { need(game.items[c.a] && game.items[c.b], 'Kombination ' + c.a + '+' + c.b); spec(c.do, 'combo'); });
for (const [d, dlg] of Object.entries(game.dialogs)) {
  if (Array.isArray(dlg.start)) dlg.start.forEach((r) => { cond(r.if, d); need(dlg.nodes[r.node], d + ': Startknoten'); }); else need(dlg.nodes[dlg.start], d + ': Startknoten');
  for (const [n, node] of Object.entries(dlg.nodes)) {
    spec(node.do, d + '.' + n);
    need(node.choices.some((c) => !c.if && !c.once && c.to === null), d + '.' + n + ': kein sicherer Ausgang');
    need(new Set(node.choices.map((c) => c.id)).size === node.choices.length, d + '.' + n + ': doppelte Kennung');
    for (const c of node.choices) { cond(c.if, d + '.' + c.id); need(c.text && c.text.length < 90, d + '.' + c.id + ': Antworttext'); spec(c.do, d + '.' + c.id); need(c.do !== undefined, d + '.' + c.id + ': leerer Zweig'); if (c.to) need(dlg.nodes[c.to], d + ': Ziel ' + c.to); }
  }
}
for (const t of game.tasks) { cond(t.active, t.id); cond(t.done, t.id); need(t.tips.length === 3, t.id + ': drei Tippstufen'); for (const tip of t.tips) { if (typeof tip === 'string') need(tip.length > 5, t.id); else { tip.forEach((r) => cond(r.if, t.id)); need(!tip[tip.length - 1].if, t.id + ': Tipp ohne Auffangzeile'); } } }
// Voraussetzung für den Löser: einmalige Fragen, deren Merker niemand abfragt, ändern nichts am Fortschritt
{
  const rel = relevantFlags(game);
  for (const [d, dlg] of Object.entries(game.dialogs)) for (const node of Object.values(dlg.nodes)) for (const c of node.choices) if (c.once && !rel.has('asked.' + d + '.' + c.id)) need(!/"(set|unset|give|lose|go|end|dialog)":/.test(JSON.stringify(c.do)) && !c.to, d + '.' + c.id + ': einmalige Frage darf keinen Fortschritt auslösen');
}
ok('Alle Verweise, Texte und Bedingungen stimmen', problems.length === 0, problems);
{
  const all = JSON.stringify(game).toLowerCase();
  const banned = ['monkey island', 'guybrush', 'threepwood', 'lechuck', 'grog', 'mêlée', 'melee island', 'affeninsel', 'dreiköpfigen affen', 'stan’s'];
  ok('Keine Namen oder Sprüche aus bestehenden Werken (Stichwortliste)', !banned.some((b) => all.includes(b)), banned.filter((b) => all.includes(b)));
  ok('Inhalt ist reine Daten (verlustfrei als JSON)', JSON.stringify(JSON.parse(JSON.stringify(game))) === JSON.stringify(game) && !/function|=>/.test(JSON.stringify(game)));
}
// Antworten wiederholen sich nicht sofort
{
  const rep = [];
  for (const [sid, sc] of Object.entries(game.scenes)) for (const [oid, o] of Object.entries(sc.objects)) {
    for (const [k, v] of [['look', o.look], ['take', o.take], ['talk', o.talk], ['i.*', o.items['*']]]) {
      if (!isVariants(v) || v.length < 2) continue;
      let s = { ...createState(game), scene: sid, flags: o.visible ? { geist_da: true, nuss_unten: true, schuppen_offen: true } : {} };
      const say = () => { const r = act(game, s, k === 'i.*' ? { t: 'item', i: 'x', o: oid } : { t: k, o: oid }); s = r.state; return JSON.stringify(r.events); };
      if (k === 'i.*') { s.inv = ['kompass', 'rostschluessel']; const u = () => { const r = act(game, s, { t: 'item', i: 'rostschluessel', o: oid }); s = r.state; return JSON.stringify(r.events); }; if (!o.items.rostschluessel && u() === u()) rep.push(sid + oid + k); continue; }
      if (say() === say()) rep.push(sid + '.' + oid + '.' + k);
    }
  }
  ok('Varianten wiederholen sich nicht unmittelbar', rep.length === 0, rep);
  let s = createState(game); s.inv = ['kompass', 'leine', 'kokosnuss'];
  const a = act(game, s, { t: 'combine', a: 'leine', b: 'kokosnuss' }), b = act(game, a.state, { t: 'combine', a: 'kokosnuss', b: 'leine' });
  ok('Sinnloses Kombinieren: eigene, wechselnde Texte', JSON.stringify(a.events) !== JSON.stringify(b.events) && a.state.inv.length === 3);
}
{
  // Jede mögliche Aktion in jedem Zustand des Lösungswegs läuft fehlerfrei und liefert eine Rückmeldung
  let s = createState(game), n = 0; const silent = [];
  for (const a of walk) {
    for (const b of actions(game, s)) { const r = act(game, s, b); n++; if (!r.events.length && b.t !== 'choose') silent.push(b); }
    s = act(game, s, a).state;
  }
  ok(`Keine Aktion bleibt ohne Rückmeldung (${n} geprüft)`, silent.length === 0, silent.slice(0, 6));
}

console.log('Tipps');
{
  let s = createState(game); const miss = [];
  for (const a of walk) {
    let h = hint(game, s);
    if (!s.flags[game.endFlag] && (!h.task || !h.texts[0])) miss.push(a);
    for (let i = 0; i < 3; i++) h = hint(game, h.state);
    if (h.task && (h.level !== 3 || h.texts.length !== 3)) miss.push({ level: h.level });
    s = act(game, s, a).state;
  }
  ok('In jedem Stand gibt es drei Tippstufen', miss.length === 0, miss);
  ok('Keine offene Aufgabe nach dem Ende', hint(game, s).task === null);
}

console.log('Speichern');
{
  const mem = new Map(), storage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const store = createStore(game, storage);
  let s = createState(game), roundtrip = true;
  for (const a of walk) {
    s = act(game, s, a).state; store.save(2, s);
    const l = store.load(2); if (!l.state || stateKey(l.state) !== stateKey({ ...s, dialog: null })) roundtrip = l;
  }
  ok('Jeder Zwischenstand übersteht Speichern und Laden', roundtrip === true, roundtrip);
  ok('Schlüssel mit Präfix tortuga_', [...mem.keys()].every((k) => k.startsWith(PREFIX)) && PREFIX === 'tortuga_', [...mem.keys()]);
  ok('Leerer Platz wird erkannt', store.load(3).empty === true);
  const good = JSON.parse(serialize(s));
  const bad = [
    ['kein JSON', 'xx{'], ['fremdes Spiel', JSON.stringify({ game: 'x', state: good.state })], ['riesig', ' '.repeat(300000)],
    ...[['v', 2], ['scene', 'mond'], ['scene', '__proto__'], ['scene', 'constructor'], ['spawn', 'x'], ['inv', ['kompass', 'laser']], ['inv', ['kompass', 'kompass']], ['inv', []], ['inv', 'kompass'], ['flags', { cheat: true }], ['flags', { gestanden: 'ja' }], ['flags', null], ['dialog', { d: 'brodel', n: 'x' }], ['said', { a: -1 }], ['tips', { brodel: 9 }], ['log', [['hacker', '<img>']]], ['log', [['joris', 5]]], ['moves', 1.5], ['extra', 1]]
      .map(([k, v]) => [k + ' = ' + JSON.stringify(v), JSON.stringify({ game: 'brise', state: { ...good.state, [k]: v } })])
  ];
  const accepted = bad.filter(([, t]) => { try { parse(game, t); return true; } catch (e) { return false; } }).map((x) => x[0]);
  ok(`Ungültige Spielstände werden abgelehnt (${bad.length} Fälle)`, accepted.length === 0, accepted);
  mem.set(PREFIX + 'slot_1', '{kaputt'); ok('Kaputter Platz wird gemeldet, nicht geladen', !!store.load(1).broken);
  ok('Gesperrter Speicher wirft keine Fehler', createStore(game, { getItem: () => { throw 1; }, setItem: () => { throw 1; }, removeItem: () => { throw 1; } }).save(1, s) === false);
}
console.log('Etappe 1: ' + Object.values(game.scenes).reduce((n, sc) => n + Object.keys(sc.objects).length, 0) + ' Dinge, ' + Object.keys(game.items).length + ' Gegenstände');
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
