// Löser: durchsucht alle erreichbaren Spielzustände (Breitensuche, ohne Browser).
import { createState, act, actions, stateKey, relevantFlags } from '../src/sim/engine.js';

export function explore(game, limit = 200000) {
  const rel = relevantFlags(game), start = createState(game), startKey = stateKey(start, rel);
  const nodes = new Map([[startKey, { state: start, depth: 0, prev: null, action: null, next: new Set() }]]);
  const queue = [startKey];
  for (let head = 0; head < queue.length; head++) {
    const key = queue[head], node = nodes.get(key);
    for (const a of actions(game, node.state)) {
      const r = act(game, node.state, a), k = stateKey(r.state, rel);
      r.state.log = []; r.state.said = {}; // Protokoll und Textzähler ändern nichts am Fortschritt (Kopieren wäre nur teuer)
      if (k === key) continue;
      node.next.add(k);
      if (!nodes.has(k)) {
        nodes.set(k, { state: r.state, depth: node.depth + 1, prev: key, action: a, next: new Set() });
        queue.push(k);
        if (nodes.size > limit) throw new Error('Zustandsraum zu groß');
      }
    }
  }
  const goals = queue.filter((k) => nodes.get(k).state.flags[game.endFlag]);
  // Rückwärtssuche: von welchen Zuständen aus ist das Ende erreichbar?
  const back = new Map(queue.map((k) => [k, []]));
  for (const [k, n] of nodes) for (const m of n.next) back.get(m).push(k);
  const alive = new Set(goals), todo = [...goals];
  while (todo.length) for (const p of back.get(todo.pop())) if (!alive.has(p)) { alive.add(p); todo.push(p); }
  const dead = queue.filter((k) => !alive.has(k));
  let path = null;
  if (goals.length) { path = []; for (let k = goals[0]; nodes.get(k).action; k = nodes.get(k).prev) path.unshift(nodes.get(k).action); }
  return { states: nodes.size, goals: goals.length, dead, path, nodes };
}
