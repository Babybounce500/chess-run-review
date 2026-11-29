// Löser-, Inhalts- und Speichertest ohne Browser. Aufruf: node tests/sim-test.mjs
import fs from 'node:fs';
import game from '../content/index.js';
import { createState, act, actions, choices, test, hint, stateKey, isVariants, relevantFlags, taskList, learned, canWin } from '../src/sim/engine.js';
import { createStore, serialize, parse, PREFIX, knownFlags } from '../src/sim/save.js';
import { explore, reachable } from './solver.mjs';
import walk, { teil1, teil2 } from './walkthrough.mjs';

let pass = 0, fail = 0;
const ok = (name, c, x) => { if (c) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 500) : '')); } };

// Spielt Schritte nach; 'fight' gewinnt das laufende Gefecht mit richtigen Kontern
function replay(s, steps, check) {
  for (const a of steps) {
    if (a.t === 'fight') { if (!s.duel) { check && check({ a, why: 'kein Gefecht' }); continue; } while (s.duel) { const k = s.duel.seq[s.duel.i]; if (!s.duel.opts.includes(k)) { check && check({ a, why: 'Konter fehlt', k }); s = act(game, s, { t: 'flee' }).state; break; } s = act(game, s, { t: 'konter', k }).state; } continue; }
    if (a.t === 'choose' && !choices(game, s).some((c) => c.id === a.c)) check && check({ a, why: 'Antwort fehlt', has: choices(game, s).map((c) => c.id) });
    const r = act(game, s, a); if (!r.events.length && a.t !== 'choose') check && check({ a, why: 'keine Wirkung' }); s = r.state;
  }
  return s;
}

console.log('Löser');
const full = explore(game);
console.log('    erreichbare Zustände: ' + full.states + ', kürzester Weg: ' + (full.path && full.path.length) + ' Aktionen');
ok('Ende ist erreichbar', full.goals > 0);
ok('Von jedem erreichbaren Zustand ist das Ende noch erreichbar (keine Sackgasse)', full.dead.length === 0, full.dead.slice(0, 5));
{
  const one = reachable(full, game, { goal: (s) => !!s.flags.kapitel2 }), two = reachable(full, game, { from: one.node });
  ok('Keine Abkürzung: Teil 1 braucht mindestens 22, Teil 2 mindestens 28 Aktionen', one.steps >= 22 && two.steps >= 28, [one.steps, two.steps]);
  console.log('    kürzester Weg Teil 1: ' + one.steps + ', Teil 2: ' + two.steps);
  let bad = null;
  const s = replay(createState(game), walk, (x) => { bad = bad || x; });
  ok('Lösungsweg (' + walk.length + ' Schritte) führt zum Ende', !bad && s.flags[game.endFlag] && !s.dialog && !s.duel, bad || s.flags);
  ok('Am Ende: Kompass und Säbel im Gepäck', s.inv.sort().join() === 'kompass,pfannensaebel', s.inv);
}
// Jeder Gegenstand wird gebraucht: ohne je einen Stand mit ihm zu betreten, gibt es kein Ende
for (const id of Object.keys(game.items)) {
  if (id === game.compass) ok('Gegenstand wird gebraucht: ' + id, !reachable(full, game, { edge: (a) => a.i !== id }).yes);
  else ok('Gegenstand wird gebraucht: ' + id, !reachable(full, game, { state: (s) => !s.inv.includes(id) }).yes);
}
// Jedes Rätsel ist ein Pflichtschritt
const MUST = ['brodel_behauptet', 'luege_entlarvt', 'gestanden', 'nuss_unten', 'schuppen_offen', 'dengel_behauptet', 'dengel_erwischt', 'dengel_gestanden', 'kohle_drin', 'esse_brennt', 'saebel_fertig', 'siegel_frei', 'karte_c_geprueft', 'karte_gesiegelt', 'graete_besiegt'];
{
  const skip = MUST.filter((f) => reachable(full, game, { state: (s) => !s.flags[f] }).yes);
  ok(`Pflichtschritte ohne Umweg (${MUST.length})`, skip.length === 0, skip);
  const optional = Object.keys(game.pairs).filter((k) => !reachable(full, game, { state: (s) => !s.flags['k.' + k] }).yes);
  ok('Zwangsläufig sind nur die zwei Konter aus der Säbel-Handlung, die übrigen sind wählbar', optional.sort().join() === 'blech,vogel', optional);
  ok('Drei Stränge offen: Säbel, Karte und Konter lassen sich in beliebiger Reihenfolge beginnen', (() => {
    const from = reachable(full, game, { goal: (s) => !!s.flags.kapitel2 }).node;
    const others = ['saebel_fertig', 'karte_gesiegelt', 'k.schlaf'];
    return others.every((first) => reachable(full, game, { from, state: (s) => others.every((f) => f === first || !s.flags[f]), goal: (s) => !!s.flags[first] }).yes);
  })());
}
ok('Zu Beginn nur der Kompass', createState(game).inv.join() === 'kompass');

console.log('Wortgefecht');
{
  const ids = Object.keys(game.pairs), D = game.duels.graete;
  const base = (known, seed, tries = 0) => ({ ...createState(game, seed), tries, flags: { intro: true, ende_etappe1: true, kapitel2: true, ...Object.fromEntries(known.map((k) => ['k.' + k, true])) }, inv: ['kompass', 'pfannensaebel'] });
  const start = (s, id = 'graete') => { let r = s; r = act(game, r, { t: 'talk', o: id === 'graete' ? 'graete' : 'fipsi' }).state; return act(game, r, { t: 'choose', c: id === 'graete' ? 'fordern' : 'ueben' }).state; };
  const subsets = (min) => Array.from({ length: 1 << ids.length }, (_, m) => ids.filter((_, i) => m >> i & 1)).filter((x) => x.length >= min);
  const play = (s, choose) => { let n = 0; while (s.duel && n++ < 20) s = act(game, s, { t: 'konter', k: choose(s.duel, s) }).state; return s; };
  const perfect = (d) => (d.opts.includes(d.seq[d.i]) ? d.seq[d.i] : d.opts[0]);
  const lost = [], badOpts = [], position = [0, 0, 0, 0]; let games = 0;
  for (const known of subsets(4)) for (let seed = 1; seed <= 60; seed++) {
    let s = start(base(known, seed, seed % 7));
    if (!s.duel) { lost.push({ known, why: 'startet nicht' }); break; }
    if (!canWin(game, s)) lost.push({ known, seed, seq: s.duel.seq });
    while (s.duel) {
      const d = s.duel, cur = d.seq[d.i];
      if (new Set(d.opts).size !== d.opts.length || d.opts.length !== Math.min(4, known.length) || !d.opts.every((k) => known.includes(k)) || known.includes(cur) !== d.opts.includes(cur)) badOpts.push({ known, opts: d.opts, cur });
      if (d.opts.includes(cur)) position[d.opts.indexOf(cur)]++;
      s = act(game, s, { t: 'konter', k: perfect(d) }).state;
    }
    games++; if (!s.flags.graete_besiegt) lost.push({ known, seed });
  }
  ok(`Mit vier oder mehr Kontern gewinnt richtiges Antworten immer (${games} Gefechte)`, lost.length === 0, lost.slice(0, 4));
  ok('Angeboten werden nur gelernte Konter, die richtige darunter, ohne Dopplung', badOpts.length === 0, badOpts.slice(0, 3));
  // Alle möglichen Spruchfolgen: in jeder stecken genug gelernte
  const perms = (list, n) => (n === 0 ? [[]] : list.flatMap((x) => perms(list.filter((y) => y !== x), n - 1).map((p) => [x, ...p])));
  const all = perms(D.pool, D.win + D.lose - 1);
  ok(`Alle ${all.length} Spruchfolgen sind mit vier Kontern gewinnbar`, subsets(4).every((k) => all.every((q) => q.filter((x) => k.includes(x)).length >= D.win)));
  const total = position.reduce((x, y) => x + y, 0), share = position.map((x) => x / total);
  ok('Richtige Antwort an jeder Stelle etwa gleich oft', share.every((x) => x > 0.21 && x < 0.29), share);
  const rate = (choose) => { let w = 0; for (let seed = 1; seed <= 3000; seed++) { const s = play(start(base(ids, seed * 7919)), choose); if (s.flags.graete_besiegt) w++; } return w / 3000; };
  let r = 12345; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647;
  const first = rate((d) => d.opts[0]), guess = rate((d) => d.opts[Math.floor(rnd() * d.opts.length)]);
  ok('Immer die oberste Antwort oder Raten gewinnt selten (unter 16 %)', first < 0.16 && guess < 0.16, [first, guess]);
  console.log('    Siegquote immer oberste: ' + (first * 100).toFixed(1) + ' %, geraten: ' + (guess * 100).toFixed(1) + ' %');
  const orders = new Set(); let st = base(ids, 5); for (let i = 0; i < 12; i++) { st = start(st); orders.add(st.duel.seq.join()); st = act(game, st, { t: 'flee' }).state; }
  ok('Jeder neue Versuch mischt neu', orders.size >= 10, orders.size);
  const before = base(ids, 3), after = play(start(before), (d) => d.opts.find((k) => k !== d.seq[d.i]));
  ok('Niederlage ändert nichts am Fortschritt, neuer Versuch möglich', !after.duel && stateKey(after, relevantFlags(game)) === stateKey(before, relevantFlags(game)) && !!start(after).duel);
  const fled = act(game, start(before), { t: 'flee' }).state;
  ok('Aufgeben jederzeit möglich', !fled.duel && !fled.flags.graete_besiegt);
  ok('Im Gefecht sind andere Aktionen gesperrt', act(game, start(before), { t: 'talk', o: 'fipsi' }).events.length === 0 && act(game, start(before), { t: 'lookItem', i: 'kompass' }).events.length === 0);
  const few = base(ids.slice(0, 3), 1), t3 = act(game, few, { t: 'talk', o: 'graete' }).state;
  ok('Unter vier Kontern keine Herausforderung', !choices(game, t3).some((c) => c.id === 'fordern') && choices(game, t3).some((c) => c.id === 'ohneworte'));
  const prac = [];
  for (const known of subsets(2)) for (let seed = 1; seed <= 25; seed++) { const s = play(start(base(known, seed), 'uebung'), perfect); if (s.duel || !s.flags['k.ohr']) prac.push({ known, seed }); }
  ok('Übungsgefecht ist ab zwei Kontern immer gewinnbar', prac.length === 0, prac.slice(0, 3));
  const lines = ids.flatMap((k) => Object.values(game.pairs[k].lines));
  ok('Jeder Spruch: zwei verschiedene Fassungen, Konter eindeutig', ids.every((k) => game.pairs[k].lines.fipsi !== game.pairs[k].lines.graete && game.pairs[k].short) && new Set(lines).size === lines.length && new Set(ids.map((k) => game.pairs[k].counter)).size === ids.length);
}

console.log('Alte Spielstände (Etappe 1)');
{
  const old = JSON.parse(fs.readFileSync(new URL('./fixtures/etappe1-saves.json', import.meta.url), 'utf8')), rel = relevantFlags(game);
  const bad = [];
  for (const f of old) {
    try {
      const s = parse(game, f.save), a = act(game, s, { t: 'auto' }).state, k = full.key(a);
      if (!full.nodes.has(k)) bad.push({ name: f.name, why: 'Stand im neuen Spiel unbekannt', k });
    } catch (e) { bad.push({ name: f.name, why: e.message }); }
  }
  ok(`Alle ${old.length} echten Stände laden und liegen im lösbaren Zustandsraum`, bad.length === 0, bad.slice(0, 4));
  const last = old.find((f) => f.name === 'direkt nach dem Schlussbild'), s = parse(game, last.save), r = act(game, s, { t: 'auto' });
  ok('Stand nach dem alten Schlussbild beginnt Teil 2', !s.flags.kapitel2 && r.state.flags.kapitel2 && r.events.some((e) => e.t === 'card'));
  let why = null; const end = replay(r.state, teil2, (x) => { why = why || x; });
  ok('… und lässt sich bis zum Ende von Insel 1 durchspielen', !why && end.flags[game.endFlag], why);
  ok('Neues Spiel: Teil 2 beginnt von selbst nach Teil 1', replay(createState(game), teil1).flags.kapitel2 === true);
  ok('Auslöser feuert nur einmal', act(game, r.state, { t: 'auto' }).events.length === 0);
}

console.log('Inhalt');
const flags = knownFlags(game), problems = [];
const need = (c, where) => { if (!c) problems.push(where); };
const cond = (c, w) => {
  if (c === undefined) return;
  if (Array.isArray(c)) return c.forEach((x) => cond(x, w));
  if (typeof c === 'object') return c.atLeast ? cond(c.atLeast[1], w) : c.any ? cond(c.any, w) : cond(c.not, w);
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
  if (x.learn) return need(game.pairs[x.learn], w + ': Konter ' + x.learn);
  if (x.duel) return need(game.duels[x.duel], w + ': Gefecht ' + x.duel);
  if (x.card) return need(x.card.title && x.card.text, w + ': Karte');
  need(['set', 'unset', 'end', 'anim', 'mood', 'cam', 'needle', 'wait', 'toast'].some((k) => k in x), w + ': unbekannte Wirkung ' + JSON.stringify(x));
};
spec(game.intro, 'intro');
for (const t of game.triggers) { cond(t.if, t.flag); spec(t.do, t.flag); }
for (const [id, d] of Object.entries(game.duels)) { need(game.speakers[d.foe] && game.figures[d.foe], id + ': Gegner'); for (const k of ['ouch', 'gloat', 'onWin', 'onLose']) spec(d[k], id + '.' + k); if (d.pool !== 'learned') d.pool.forEach((k) => need(game.pairs[k] && game.pairs[k].lines[d.foe], id + ': Spruch ' + k)); else Object.keys(game.pairs).forEach((k) => need(game.pairs[k].lines[d.foe], id + ': Spruch ' + k)); }
for (const [sid, sc] of Object.entries(game.scenes)) {
  need(sc.name && sc.camera.frame && sc.walk, sid + ': Szene unvollständig');
  for (const [oid, o] of Object.entries(sc.objects)) {
    const w = sid + '.' + oid;
    need(o.name && (o.prop || o.actor), w + ': Name/Gestalt'); need(!o.actor || game.figures[o.actor], w + ': Figur ' + o.actor);
    const inside = (p, walk) => p && p[0] >= walk.x[0] && p[0] <= walk.x[1] && p[1] >= walk.z[0] && p[1] <= walk.z[1] && !(walk.blocks || []).some(([a, b, c, d]) => p[0] > a && p[0] < b && p[1] > c && p[1] < d);
    need(inside(o.stand, sc.walk), w + ': Standpunkt außerhalb');
    const tall = sc.portrait && (sc.portrait.objects[oid] || {});
    if (sc.portrait) need(inside(tall.stand || o.stand, sc.portrait.walk), w + ': Standpunkt im Hochformat außerhalb');
    cond(o.visible, w);
    for (const v of ['look', 'take', 'talk', 'use']) { need(o[v] !== undefined, w + ': eigener Text fehlt: ' + v); spec(o[v], w + '.' + v); }
    need(o.items && o.items['*'] !== undefined, w + ': eigene Absage fehlt'); need(o.items && o.items.kompass !== undefined, w + ': Kompass-Reaktion fehlt');
    for (const [i, r] of Object.entries(o.items || {})) { need(i === '*' || game.items[i], w + ': Gegenstand ' + i); spec(r, w + '.i.' + i); }
    if (o.exit) need(game.scenes[o.exit.to] && game.scenes[o.exit.to].spawns[o.exit.spawn], w + ': Ausgang');
  }
  if (sc.portrait) {
    for (const id of Object.keys(sc.portrait.objects)) need(sc.objects[id], sid + ': Hochformat-Ding unbekannt ' + id);
    for (const id of Object.keys(sc.portrait.deco || {})) need(sc.deco.some(([, o]) => o.id === id), sid + ': Hochformat-Kulisse unbekannt ' + id);
    for (const id of Object.keys(sc.spawns)) need(sc.portrait.spawns[id], sid + ': Hochformat-Start fehlt ' + id);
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
  const banned = ['wie eine kuh', 'dummer bauer', 'monkey island', 'guybrush', 'threepwood', 'lechuck', 'grog', 'mêlée', 'melee island', 'affeninsel', 'dreiköpfigen affen', 'stan’s'];
  ok('Keine Namen oder Sprüche aus bestehenden Werken (Stichwortliste)', !banned.some((b) => all.includes(b)), banned.filter((b) => all.includes(b)));
  ok('Inhalt ist reine Daten (verlustfrei als JSON)', JSON.stringify(JSON.parse(JSON.stringify(game))) === JSON.stringify(game) && !/function|=>/.test(JSON.stringify(game)));
}
// Antworten wiederholen sich nicht sofort
{
  const rep = [];
  for (const [sid, sc] of Object.entries(game.scenes)) for (const [oid, o] of Object.entries(sc.objects)) {
    for (const [k, v] of [['look', o.look], ['take', o.take], ['talk', o.talk], ['i.*', o.items['*']]]) {
      if (!isVariants(v) || v.length < 2) continue;
      const flags = {}; for (const c of [].concat(o.visible || [])) if (c[0] !== '!') flags[c] = true;
      const other = Object.keys(game.items).find((i) => i !== game.compass && !(o.items || {})[i]);
      let s = { ...createState(game), scene: sid, flags, inv: ['kompass', other] };
      const say = () => { const r = act(game, s, k === 'i.*' ? { t: 'item', i: other, o: oid } : { t: k, o: oid }); s = r.state; return JSON.stringify(r.events); };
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
    s = replay(s, [a]);
  }
  ok(`Keine Aktion bleibt ohne Rückmeldung (${n} geprüft)`, silent.length === 0, silent.slice(0, 6));
}

console.log('Tipps');
{
  let s = createState(game); const miss = [];
  for (const a of walk) {
    if (!s.flags[game.endFlag]) for (const task of taskList(game, s).filter((t) => !t.isDone)) {
      let h = hint(game, s, task.id);
      for (let i = 0; i < 3; i++) h = hint(game, h.state, task.id);
      if (!h.task || h.task.id !== task.id || h.level !== 3 || h.texts.length !== 3 || !h.texts.every((x) => x && x.length > 5)) miss.push({ a, task: task.id });
    }
    s = replay(s, [a]);
  }
  ok('Zu jeder offenen Aufgabe gibt es in jedem Stand drei Tippstufen', miss.length === 0, miss.slice(0, 4));
  ok('Keine offene Aufgabe nach dem Ende', hint(game, s).task === null, hint(game, s).task);
  const two = replay(createState(game), teil1);
  ok('Teil 2 beginnt mit vier offenen Aufgaben', taskList(game, two).filter((t) => !t.isDone).length === 4);
}

console.log('Speichern');
{
  const mem = new Map(), storage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const store = createStore(game, storage);
  let s = createState(game), roundtrip = true;
  for (const a of walk) {
    s = replay(s, [a]); store.save(2, s);
    const l = store.load(2); if (!l.state || stateKey(l.state) !== stateKey({ ...s, dialog: null, duel: null })) roundtrip = l;
  }
  ok('Jeder Zwischenstand übersteht Speichern und Laden', roundtrip === true, roundtrip);
  ok('Schlüssel mit Präfix tortuga_', [...mem.keys()].every((k) => k.startsWith(PREFIX)) && PREFIX === 'tortuga_', [...mem.keys()]);
  ok('Leerer Platz wird erkannt', store.load(3).empty === true);
  const good = JSON.parse(serialize(s));
  const bad = [
    ['kein JSON', 'xx{'], ['fremdes Spiel', JSON.stringify({ game: 'x', state: good.state })], ['riesig', ' '.repeat(300000)],
    ...[['v', 2], ['scene', 'mond'], ['scene', '__proto__'], ['scene', 'constructor'], ['spawn', 'x'], ['inv', ['kompass', 'laser']], ['inv', ['kompass', 'kompass']], ['inv', []], ['inv', 'kompass'], ['flags', { cheat: true }], ['flags', { gestanden: 'ja' }], ['flags', null], ['dialog', { d: 'brodel', n: 'x' }], ['duel', { id: 'graete' }], ['seed', -1], ['seed', 'x'], ['tries', 1.5], ['said', { a: -1 }], ['tips', { brodel: 9 }], ['log', [['hacker', '<img>']]], ['log', [['joris', 5]]], ['moves', 1.5], ['extra', 1]]
      .map(([k, v]) => [k + ' = ' + JSON.stringify(v), JSON.stringify({ game: 'brise', state: { ...good.state, [k]: v } })])
  ];
  const accepted = bad.filter(([, t]) => { try { parse(game, t); return true; } catch (e) { return false; } }).map((x) => x[0]);
  ok(`Ungültige Spielstände werden abgelehnt (${bad.length} Fälle)`, accepted.length === 0, accepted);
  mem.set(PREFIX + 'slot_1', '{kaputt'); ok('Kaputter Platz wird gemeldet, nicht geladen', !!store.load(1).broken);
  ok('Gesperrter Speicher wirft keine Fehler', createStore(game, { getItem: () => { throw 1; }, setItem: () => { throw 1; }, removeItem: () => { throw 1; } }).save(1, s) === false);
}
console.log('Insel 1: ' + Object.values(game.scenes).reduce((n, sc) => n + Object.keys(sc.objects).length, 0) + ' Dinge, ' + Object.keys(game.items).length + ' Gegenstände');
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
