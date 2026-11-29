// Spielregeln ohne Darstellung. Zustand rein, Aktion rein -> neuer Zustand und eine Liste von Ereignissen.
// Alles Inhaltliche steht in content/. Das Format ist in STATUS.md beschrieben.

export const VERBS = ['look', 'take', 'talk', 'use'];
const LOG_MAX = 120;

export function createState(game) {
  return { v: 1, scene: game.start.scene, spawn: game.start.spawn, inv: [...game.start.inv], flags: {}, dialog: null, said: {}, tips: {}, log: [], moves: 0 };
}

/* ---------- Bedingungen ----------
   'flag'  '!flag'  'has:gegenstand'  '!has:gegenstand'  [alle]  { any: [..] }  { not: .. } */
export function test(state, c) {
  if (c === undefined || c === null) return true;
  if (typeof c === 'string') {
    if (c[0] === '!') return !test(state, c.slice(1));
    if (c.startsWith('has:')) return state.inv.includes(c.slice(4));
    return !!state.flags[c];
  }
  if (Array.isArray(c)) return c.every((x) => test(state, x));
  if (c.any) return c.any.some((x) => test(state, x));
  if (c.not !== undefined) return !test(state, c.not);
  throw new Error('Unbekannte Bedingung: ' + JSON.stringify(c));
}

export const sceneOf = (game, state) => game.scenes[state.scene];
export const visibleObjects = (game, state) => Object.entries(sceneOf(game, state).objects).filter(([, o]) => test(state, o.visible)).map(([id]) => id);
export const objectName = (state, o) => (Array.isArray(o.name) ? (o.name.find((n) => test(state, n.if)) || o.name[o.name.length - 1]).text : o.name);

/* Eine "Antwort" (spec) hat eine von vier Formen:
   'Text'                      Joris sagt das
   ['A', 'B'] / [[..], [..]]    reihum eine Variante (nie zweimal hintereinander dieselbe); Text = Joris, innere Liste = Folge
   [{ if, do }, { do }]        erste passende Regel
   [effekt, effekt, ...]       Folge von Wirkungen
   { cycle: [..] }, { when, then, else }   wie oben bzw. Verzweigung */
const isRules = (a) => Array.isArray(a) && a.length > 0 && a.every((x) => x && typeof x === 'object' && !Array.isArray(x) && 'do' in x);
export const isVariants = (a) => Array.isArray(a) && a.length > 0 && a.every((x) => typeof x === 'string' || Array.isArray(x));

function pick(ctx, key, list) {
  const n = ctx.s.said[key] || 0;
  ctx.s.said[key] = (n + 1) % 1000000;
  return list[n % list.length];
}

function run(ctx, spec, key) {
  if (spec === undefined || spec === null) return;
  if (typeof spec === 'string') return say(ctx, ctx.game.hero, spec);
  if (isVariants(spec)) { const i = (ctx.s.said[key] || 0) % spec.length; return run(ctx, pick(ctx, key, spec), key + '#' + i); }
  if (isRules(spec)) {
    const i = spec.findIndex((r) => test(ctx.s, r.if));
    if (i >= 0) run(ctx, spec[i].do, key + '/' + i);
    return;
  }
  if (Array.isArray(spec)) return spec.forEach((e, i) => effect(ctx, e, key + '.' + i));
  effect(ctx, spec, key);
}

function say(ctx, who, text) {
  ctx.ev.push({ t: 'say', who, text });
  ctx.s.log.push([who, text]);
  if (ctx.s.log.length > LOG_MAX) ctx.s.log.splice(0, ctx.s.log.length - LOG_MAX);
}

function effect(ctx, e, key) {
  const { s, ev } = ctx;
  if (typeof e === 'string') return say(ctx, ctx.game.hero, e);
  if (Array.isArray(e)) return run(ctx, e, key);
  if (e.say) return say(ctx, e.say[0], e.say[1]);
  if (e.cycle) return run(ctx, pick(ctx, key, e.cycle), key + ':c');
  if (e.when !== undefined) return run(ctx, test(s, e.when) ? e.then : e.else, key + (test(s, e.when) ? ':t' : ':e'));
  if (e.set) { s.flags[e.set] = true; return ev.push({ t: 'set', flag: e.set, value: true }); }
  if (e.unset) { delete s.flags[e.unset]; return ev.push({ t: 'set', flag: e.unset, value: false }); }
  if (e.give) { if (!s.inv.includes(e.give)) s.inv.push(e.give); return ev.push({ t: 'give', item: e.give }); }
  if (e.lose) { s.inv = s.inv.filter((i) => i !== e.lose); return ev.push({ t: 'lose', item: e.lose }); }
  if (e.dialog) return enterNode(ctx, e.dialog, e.node || startNode(ctx, e.dialog));
  if (e.go) { s.scene = e.go; s.spawn = e.spawn; s.dialog = null; return ev.push({ t: 'scene', to: e.go, spawn: e.spawn }); }
  if (e.end) { s.flags[ctx.game.endFlag] = true; return ev.push({ t: 'end' }); }
  // reine Darstellung
  if (e.anim) return ev.push({ t: 'anim', who: e.anim[0], g: e.anim[1] });
  if (e.mood) return ev.push({ t: 'mood', who: e.mood[0], m: e.mood[1] });
  if (e.sound) return ev.push({ t: 'sound', n: e.sound });
  if (e.cam !== undefined) return ev.push({ t: 'cam', n: e.cam });
  if (e.needle) return ev.push({ t: 'needle', o: e.needle[0], mode: e.needle[1] });
  if (e.wait) return ev.push({ t: 'wait', s: e.wait });
  if (e.toast) return ev.push({ t: 'toast', text: e.toast });
  throw new Error('Unbekannte Wirkung: ' + JSON.stringify(e));
}

/* ---------- Gespräche ---------- */
function startNode(ctx, id) {
  const st = ctx.game.dialogs[id].start;
  if (typeof st === 'string') return st;
  return st.find((r) => test(ctx.s, r.if)).node;
}
function enterNode(ctx, d, n) {
  ctx.s.dialog = { d, n };
  run(ctx, ctx.game.dialogs[d].nodes[n].do, 'dlg.' + d + '.' + n);
}
export function choices(game, state) {
  if (!state.dialog) return [];
  const { d, n } = state.dialog;
  return game.dialogs[d].nodes[n].choices.filter((c) => test(state, c.if) && !(c.once && state.flags['asked.' + d + '.' + c.id]));
}

// Schnelle Kopie (der Löser ruft act() hunderttausendfach auf)
const copy = (s) => ({ ...s, inv: [...s.inv], flags: { ...s.flags }, said: { ...s.said }, tips: { ...s.tips }, log: [...s.log], dialog: s.dialog ? { ...s.dialog } : null });

/* ---------- Aktionen ---------- */
export function act(game, state, a) {
  const s = copy(state), ev = [], ctx = { game, s, ev };
  const done = () => { s.moves++; return { state: s, events: ev }; };
  const ignore = () => ({ state, events: [] });
  if (a.t === 'choose') {
    const c = choices(game, state).find((x) => x.id === a.c);
    if (!c) return ignore();
    const { d } = s.dialog;
    if (!c.silent) say(ctx, game.hero, c.text);
    if (c.once) s.flags['asked.' + d + '.' + c.id] = true;
    run(ctx, c.do, 'dlg.' + d + '.' + c.id);
    if (s.dialog && s.dialog.d === d) { if (c.to === null) s.dialog = null; else if (c.to) enterNode(ctx, d, c.to); }
    return done();
  }
  if (a.t === 'intro') { if (state.flags.intro) return ignore(); s.flags.intro = true; ev.push({ t: 'set', flag: 'intro', value: true }); run(ctx, game.intro, 'intro'); return done(); }
  if (state.dialog || state.flags[game.endFlag]) return ignore();
  if (a.t === 'lookItem' || a.t === 'self') {
    const it = game.items[a.i];
    if (!it || !s.inv.includes(a.i)) return ignore();
    run(ctx, a.t === 'self' ? it.self || game.replies.self : it.look, 'item.' + a.i + '.' + a.t);
    return done();
  }
  if (a.t === 'combine') {
    if (a.a === a.b || !s.inv.includes(a.a) || !s.inv.includes(a.b)) return ignore();
    const combo = game.combos.find((c) => ((c.a === a.a && c.b === a.b) || (c.a === a.b && c.b === a.a)) && test(s, c.if));
    if (combo) run(ctx, combo.do, 'combo.' + combo.a + '.' + combo.b);
    else {
      // Beide Gegenstände haben eigene Ausreden; sie wechseln sich ab
      const [x, y] = [a.a, a.b].sort();
      run(ctx, { cycle: [game.items[x].no, game.items[y].no] }, 'nocombo.' + x + '.' + y);
    }
    return done();
  }
  const o = sceneOf(game, s).objects[a.o];
  if (!o || !test(s, o.visible)) return ignore();
  const base = s.scene + '.' + a.o + '.';
  if (a.t === 'item') {
    if (!s.inv.includes(a.i)) return ignore();
    const own = o.items && o.items[a.i];
    // Regeln für den Gegenstand; passt keine, kommt die eigene Absage des Dings
    if (own !== undefined && !(isRules(own) && !own.some((r) => test(s, r.if)))) run(ctx, own, base + 'i.' + a.i);
    else run(ctx, o.items['*'], base + 'i.*');
    return done();
  }
  if (!VERBS.includes(a.t)) return ignore();
  if (a.t === 'use' && o.exit && test(s, o.exit.if)) { effect(ctx, { sound: o.exit.sound || 'schritt' }, base); effect(ctx, { go: o.exit.to, spawn: o.exit.spawn }, base); return done(); }
  run(ctx, o[a.t], base + a.t);
  return done();
}

/* Alle Aktionen, die den Spielstand weiterbringen könnten (für den Löser) */
export function actions(game, state) {
  if (state.flags[game.endFlag]) return [];
  if (state.dialog) return choices(game, state).map((c) => ({ t: 'choose', c: c.id }));
  const out = [];
  for (const o of visibleObjects(game, state)) {
    for (const t of VERBS) out.push({ t, o });
    for (const i of state.inv) out.push({ t: 'item', i, o });
  }
  for (let x = 0; x < state.inv.length; x++) {
    out.push({ t: 'lookItem', i: state.inv[x] }, { t: 'self', i: state.inv[x] });
    for (let y = x + 1; y < state.inv.length; y++) out.push({ t: 'combine', a: state.inv[x], b: state.inv[y] });
  }
  return out;
}

/* Kennung für den Löser: Texte-Zähler, Protokoll und Tipps zählen nicht zum Fortschritt */
export const stateKey = (s, relevant) => [s.scene, [...s.inv].sort().join(), Object.keys(s.flags).filter((f) => !relevant || relevant.has(f)).sort().join(), s.dialog ? s.dialog.d + '.' + s.dialog.n : ''].join('|');

// Merker, die irgendeine Bedingung abfragt. Alle anderen ändern nichts am Spielverlauf.
export function relevantFlags(game) {
  const out = new Set([game.endFlag]);
  const cond = (c) => { if (typeof c === 'string') out.add(c.replace(/^!/, '')); else if (Array.isArray(c)) c.forEach(cond); else if (c) { cond(c.any); cond(c.not); } };
  const walk = (x) => { if (!x || typeof x !== 'object') return; for (const [k, v] of Object.entries(x)) { if (['if', 'visible', 'when', 'active', 'done', 'glow'].includes(k)) cond(v); if (k === 'open' && typeof v === 'string') out.add(v); walk(v); } };
  walk(game);
  return out;
}

/* ---------- Aufgaben und Tipps ---------- */
export const taskList = (game, state) => game.tasks.filter((t) => test(state, t.active)).map((t) => ({ ...t, isDone: test(state, t.done) }));
export function hint(game, state) {
  const task = taskList(game, state).find((t) => !t.isDone);
  if (!task) return { state, task: null };
  // Ein Tipp kann sich nach dem Zwischenstand richten: Eintrag = Text oder Regelliste [{ if, text }]
  const level = Math.min(3, (state.tips[task.id] || 0) + 1);
  const s = { ...state, tips: { ...state.tips, [task.id]: level } };
  const texts = task.tips.slice(0, level).map((t) => (typeof t === 'string' ? t : t.find((r) => test(state, r.if)).text));
  return { state: s, task, level, texts };
}
