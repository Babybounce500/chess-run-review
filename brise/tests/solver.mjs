// Löser: durchsucht alle erreichbaren Spielzustände (Breitensuche, ohne Browser).
import { createState, act, actions, stateKey, relevantFlags, canWin } from '../src/sim/engine.js';

const PROGRESS = /"(set|unset|give|lose|go|dialog|duel|learn|end)":/;
// Aktionen, deren Antwort nur Text, Töne und Gesten enthält, ändern nichts und werden übersprungen
function useful(game, state, memo) {
  const matters = (spec) => { if (spec === undefined) return false; let v = memo.get(spec); if (v === undefined) { v = PROGRESS.test(JSON.stringify(spec)); memo.set(spec, v); } return v; };
  const scene = game.scenes[state.scene];
  return actions(game, state).filter((a) => {
    if (a.t === 'choose' || a.t === 'resolve') return true;
    if (a.t === 'lookItem' || a.t === 'self') return matters(a.t === 'self' ? game.items[a.i].self : game.items[a.i].look);
    if (a.t === 'combine') return game.combos.some((c) => ((c.a === a.a && c.b === a.b) || (c.a === a.b && c.b === a.a)) && matters(c.do));
    const o = scene.objects[a.o];
    if (a.t === 'item') return matters(o.items[a.i]) || matters(o.items['*']);
    return (a.t === 'use' && !!o.exit) || matters(o[a.t]);
  });
}

// start: Ausgangsstand (sonst Spielbeginn). all: auch die folgenlosen Aktionen mitrechnen.
export function explore(game, { start, limit = 600000, all = false } = {}) {
  const rel = relevantFlags(game), memo = new Map(), first = { ...(start || createState(game)), log: [], said: {} };
  const key = (s) => stateKey(s, rel) + (s.duel ? (canWin(game, s) ? '+' : '-') : '');
  const startKey = key(first);
  const nodes = new Map([[startKey, { state: first, prev: null, action: null, next: [] }]]);
  const queue = [startKey];
  for (let head = 0; head < queue.length; head++) {
    const k0 = queue[head], node = nodes.get(k0);
    for (const a of all ? actions(game, node.state) : useful(game, node.state, memo)) {
      const r = act(game, node.state, a), k = key(r.state);
      // Protokoll, Textzähler und Mischzähler ändern nichts am Fortschritt (alle Spruchfolgen prüft der Gefechtstest)
      r.state.log = []; r.state.said = {}; r.state.tries = 0;
      if (k === k0) continue;
      node.next.push([k, a]);
      if (!nodes.has(k)) {
        nodes.set(k, { state: r.state, prev: k0, action: a, next: [] });
        queue.push(k);
        if (nodes.size > limit) throw new Error('Zustandsraum zu groß');
      }
    }
  }
  const goals = queue.filter((k) => nodes.get(k).state.flags[game.endFlag]);
  // Rückwärtssuche: von welchen Zuständen aus ist das Ende erreichbar?
  const back = new Map(queue.map((k) => [k, []]));
  for (const [k, n] of nodes) for (const [m] of n.next) back.get(m).push(k);
  const alive = new Set(goals), todo = [...goals];
  while (todo.length) for (const p of back.get(todo.pop())) if (!alive.has(p)) { alive.add(p); todo.push(p); }
  const dead = queue.filter((k) => !alive.has(k));
  let path = null;
  if (goals.length) { path = []; for (let k = goals[0]; nodes.get(k).action; k = nodes.get(k).prev) path.unshift(nodes.get(k).action); }
  return { states: nodes.size, goals: goals.length, dead, path, nodes, startKey, key };
}

// Ist ein Ende erreichbar, wenn manche Zustände oder Schritte verboten sind? (Beweis, dass etwas gebraucht wird)
export function reachable(graph, game, { state = () => true, edge = () => true, from = graph.startKey, goal = (s) => !!s.flags[game.endFlag] } = {}) {
  const dist = new Map([[from, 0]]), queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const n = graph.nodes.get(queue[i]);
    if (goal(n.state)) return { yes: true, steps: dist.get(queue[i]), node: queue[i] };
    for (const [m, a] of n.next) if (!dist.has(m) && edge(a) && state(graph.nodes.get(m).state)) { dist.set(m, dist.get(queue[i]) + 1); queue.push(m); }
  }
  return { yes: false };
}
