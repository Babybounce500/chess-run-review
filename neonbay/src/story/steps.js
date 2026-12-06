// Die Zielarten der Aufgaben. Jede Art: init (Anfang), update (je Takt), optional actions/act (Knopfdruck),
// talk (Gespräch mit Figur), guide (Wegmarken). api kommt aus engine.js.
import { createActor, stepActor, createFollower, stepFollower, makePath, setPath, pathFromNodes } from './actors.js';
import { takeover, release, placeOnRoad } from './cars.js';
import { initRace, updateRace, raceById, recordRace } from './race.js';
import { roadNet, routeBetween, pathAt, pathProject } from '../roadnet.js';
import { walkSpot, roadSpot, anchorPoint, homeSpot } from '../places.js';
import { clearFraction, roadPoses } from '../world.js';
import { createCar, carFree, speedOf, sideSpeed, wrapAngle } from '../vehicles.js';
import { distanceToCar, createPlayer } from '../player.js';
import KRON from '../content/kronhafen.js';
import SOL from '../content/solseco.js';
import { CHARACTERS } from '../content/characters.js';
import { endingLines, endingOf } from '../content/missions.js';
const FINALES = { neonbay: endingLines, kronhafen: KRON.endingLines, solseco: SOL.endingLines };
import { specOf } from '../config.js';

export function resolve(world, spec, type, avoid) {
  let [kind, x, z, dx, dz] = spec;
  if (typeof x === 'string') { const a = anchorPoint(world, x.slice(1), dx || 0, dz || 0); x = a.x; z = a.z; }   // ['w', '@name', dx, dz]
  if (kind === 'w') return walkSpot(world, x, z, avoid);
  if (kind === 'r') return roadSpot(world, x, z, undefined, type);
  return { x, z, h: 0 };
}
// Mehrere Stellen eines Schritts nacheinander auflösen: zu Fuß halten sie Abstand zueinander (und zu avoid)
export function resolveGroup(world, specs, avoid = [], type) {
  const out = [];
  for (const s of specs) out.push(resolve(world, s, type, [...avoid, ...out]));
  return out;
}
const where = (st) => (st.mode === 'car' ? st.car : st.player);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const first = (name) => CHARACTERS[name].name.split(' ')[0];
// Ziel erreicht? (Art, Abstand, Anhalten)
function arrived(st, step, q, r) {
  if (step.mode && st.mode !== step.mode) return false;
  if (dist(where(st), q) > r) return false;
  if (step.stop && st.mode === 'car' && speedOf(st.car) > 1.8) return false;
  return true;
}
// Abgestelltes Aufgabenfahrzeug
function parkedActor(world, st, at, type, color, role) {
  const p = roadSpot(world, at[1], at[2], undefined, type), car = createCar(p.x, p.z, p.h, color || 0, type);
  car.actor = { static: true, role, ox: 0, oz: 0 };
  if (st.life) st.life.cars = st.life.cars.filter((o) => Math.hypot(o.x - p.x, o.z - p.z) > 10);
  if (!carFree(world, car.x, car.z, car.h, specOf(car))) placeOnRoad(world, st, car, p.x, p.z);
  st.actors.push(car); return car;
}
const actorByRole = (st, role) => st.actors.find((c) => c.actor && c.actor.role === role);

/* ---------- Hilfen für die Minispiele ---------- */
// Minispiel geschafft: Bestzeit und Medaille im Spielstand merken (Gold/Silber bis zu den Zeiten in step.medals [gold, silber], sonst Bronze)
function finishMini(api, step, seconds) {
  const id = api.st.quest.id;
  if (!step.medals) { api.events.push({ type: 'miniDone', id, time: seconds, medal: 0, record: false }); return api.complete(); }
  const s = api.st.story, old = s.best[id], medal = seconds <= step.medals[0] ? 1 : seconds <= step.medals[1] ? 2 : 3, better = !old || seconds < old.time;
  s.best[id] = { time: Math.max(1.01, Math.round((better ? seconds : old.time) * 100) / 100), place: 1, medal: old && old.medal ? Math.min(old.medal, medal) : medal };
  api.events.push({ type: 'miniDone', id, time: seconds, medal, record: better && !!old });
  api.complete();
}
// Startzählung wie beim Rennen (3, 2, 1, Los); solange sie läuft, steht der Wagen (engine.frozen)
function countdown(vars, dt, events) {
  if (!(vars.count > 0)) return false;
  const before = Math.ceil(vars.count - 0.6); vars.count = Math.max(0, vars.count - dt); const after = Math.ceil(vars.count - 0.6);
  if (after !== before && after > 0) events.push({ type: 'count', n: after });
  if (vars.count === 0) events.push({ type: 'go' });
  return true;
}
// Den eigenen Wagen an eine Stelle des Wegs setzen (Blick in Fahrtrichtung) und einsteigen
function placeAt(api, path, s) {
  const st = api.st, q = pathAt(path, s, {});
  if (placeOnRoad(api.world, st, st.car, q.x, q.z)) st.car.h = q.h;
  st.mode = 'car'; st.player.x = st.car.x; st.player.z = st.car.z; st.player.h = st.car.h; api.events.push({ type: 'moved' });
}
// Noch nicht eingesammelte Dinge, von denen höchstens "window" gleichzeitig offen sind (in Listenreihenfolge)
const openItems = (vars, window) => vars.done.map((d, i) => i).filter((i) => !vars.done[i]).slice(0, window || 99);
// Welches Foto-Motiv ist gerade im Bild (Abstand, Blickrichtung, freie Sicht)? -1: keins
function photoAim(api, step, vars) {
  const st = api.st; if (st.mode !== 'foot') return -1;
  const p = st.player, [lo, hi] = step.range || [6, 24], cone = step.cone || 0.45; let best = -1, bd = Infinity;
  vars.list.forEach((q, i) => {
    if (vars.done[i]) return; const d = dist(p, q); if (d < lo || d > hi || d >= bd) return;
    if (Math.abs(wrapAngle(Math.atan2(q.x - p.x, q.z - p.z) - p.h)) > cone) return;
    if (clearFraction(api.world, p.x, 1.4, p.z, q.x, 1.4, q.z, 0) < 0.97) return;
    best = i; bd = d;
  });
  return best;
}
// Memory-Hackerzugang: Folge zeigen, dann Symbol für Symbol abfragen (als Gespräch mit Auswahl; die Wahlen kommen als "picked" zurück)
function memoryLines(step, vars) {
  const code = step.codes[vars.round], names = step.names || ['Rot', 'Gelb', 'Blau', 'Grün'];
  return [['juno', 'Runde ' + (vars.round + 1) + ' von ' + step.codes.length + '. Merk dir die Folge: ' + code.map((i) => names[i]).join(' – ')], ...code.map((c, k) => ({ choice: names.map((text) => ({ text, reply: [] })) }))];
}

export const STEPS = {
  talk: {
    init(api, step) { const home = CHARACTERS[step.who].home; if (step.at) api.cast(step.who, resolve(api.world, step.at, undefined, Object.values(api.st.cast))); else if (!home) api.cast(step.who, where(api.st)); },
    talk(api, step, vars, id) { if (id !== step.who) return false; api.open(step.lines, { type: 'next' }); return true; },
    targets(api, step) { const n = api.npc(step.who); return n ? [{ x: n.x, z: n.z, tag: 'gold', who: step.who }] : []; }
  },
  enter: {
    update(api) { if (api.st.mode === 'car' && !api.st.car.borrowed) api.complete(); },
    targets(api) { const c = api.st.car; return [{ x: c.x, z: c.z, tag: 'cyan' }]; }
  },
  goto: {
    init(api, step, vars) { vars.at = resolve(api.world, step.at); },
    update(api, step, vars) { if (arrived(api.st, step, vars.at, step.r || 6)) api.complete(); },
    targets(api, step, vars) { return [{ x: vars.at.x, z: vars.at.z, r: step.r || 6, beam: true }]; }
  },
  points: {
    init(api, step, vars) { vars.list = resolveGroup(api.world, step.spots); vars.done = vars.list.map(() => false); },
    update(api, step, vars) {
      for (let i = 0; i < vars.list.length; i++) {
        if (vars.done[i]) continue;
        if (arrived(api.st, step, vars.list[i], step.r || 6)) { vars.done[i] = true; api.events.push({ type: 'point', n: vars.done.filter(Boolean).length, of: vars.list.length }); }
        if (step.ordered) break;
      }
      if (vars.done.every(Boolean)) api.complete();
    },
    count: (vars) => [vars.done.filter(Boolean).length, vars.done.length],
    targets(api, step, vars) { const open = vars.list.map((q, i) => ({ ...q, r: step.r || 6, beam: true, i })).filter((q) => !vars.done[q.i]); return step.ordered ? open.slice(0, 1) : open; }
  },
  search: {
    init(api, step, vars) { vars.list = resolveGroup(api.world, step.spots); vars.done = vars.list.map(() => false); vars.sig = JSON.stringify(step.spots); },
    update(api, step, vars) {
      // Alte Spielstände mit anderer Fundstellen-Liste (nach einer Korrektur) beginnen die Suche neu, mit voller Zeit
      if (vars.sig !== JSON.stringify(step.spots)) { vars.list = resolveGroup(api.world, step.spots); vars.done = vars.list.map(() => false); vars.sig = JSON.stringify(step.spots); if (step.time) vars.left = step.time; }
      if (vars.done.every(Boolean)) return api.complete();
      if (api.st.mode !== 'foot') return;
      for (let i = 0; i < vars.list.length; i++) {
        if (vars.done[i]) continue;
        if (dist(api.st.player, vars.list[i]) < 2.4) {
          vars.done[i] = true; api.events.push({ type: 'found', n: vars.done.filter(Boolean).length, of: vars.list.length });
          if (step.finds && step.finds[i]) api.open(step.finds[i], { type: 'stay' });
          return;
        }
        if (step.ordered) break;
      }
    },
    count: (vars) => [vars.done.filter(Boolean).length, vars.done.length],
    // Fundstellen werden erst aus der Nähe sichtbar; vorher zeigt die Karte nur den Suchkreis
    targets(api, step, vars) {
      const p = api.st.player, open = vars.list.map((q, i) => ({ ...q, i })).filter((q) => !vars.done[q.i]), list = step.ordered ? open.slice(0, 1) : open;
      const near = list.filter((q) => dist(p, q) < (step.sight || 15)).map((q) => ({ x: q.x, z: q.z, tag: 'cyan', spark: true }));
      return near.length ? near : [{ x: step.center[1], z: step.center[2], area: step.radius }];
    }
  },
  lead: {
    init(api, step, vars) {
      const a = resolve(api.world, step.from); vars.to = resolve(api.world, step.to);
      vars.f = createFollower(step.who, a.x, a.z); api.st.cast[step.who] = vars.f; vars.f.silent = true;
    },
    update(api, step, vars, dt) {
      const f = vars.f;
      if (!f.active) { if (api.st.mode === 'foot' && dist(api.st.player, f) < 2.8) { f.active = true; api.events.push({ type: 'follow' }); if (step.lines) api.open(step.lines, { type: 'stay' }); } return; }
      stepFollower(api.world, api.st, f, dt);
      if (dist(f, vars.to) < (step.r || 5)) api.complete();
    },
    targets(api, step, vars) { return vars.f.active ? [{ ...vars.to, r: step.r || 5, beam: true }] : [{ x: vars.f.x, z: vars.f.z, tag: 'gold' }]; }
  },
  ferry: {
    init(api, step, vars) {
      vars.to = resolve(api.world, step.to);
      vars.people = step.people.map((p, i) => { const q = resolve(api.world, p.at); api.st.cast['p' + i] = { who: p.who, x: q.x, z: q.z, silent: true, wave: true }; return { who: p.who, x: q.x, z: q.z, state: 0 }; });
    },
    update(api, step, vars) {
      const st = api.st, c = st.car; if (st.mode !== 'car' || speedOf(c) > 1.8) return;
      const aboard = vars.people.filter((p) => p.state === 1).length;
      if (aboard && dist(c, vars.to) < (step.r || 8)) { for (const p of vars.people) if (p.state === 1) p.state = 2; api.events.push({ type: 'delivered', n: vars.people.filter((p) => p.state === 2).length, of: vars.people.length }); if (vars.people.every((p) => p.state === 2)) api.complete(); return; }
      if (aboard >= step.seats) return;
      const i = vars.people.findIndex((p) => p.state === 0 && dist(c, p) < 7.5);
      if (i >= 0) { vars.people[i].state = 1; delete st.cast['p' + i]; api.events.push({ type: 'board', who: vars.people[i].who }); }
    },
    count: (vars) => [vars.people.filter((p) => p.state === 2).length, vars.people.length],
    detail: (vars) => 'An Bord: ' + vars.people.filter((p) => p.state === 1).length,
    targets(api, step, vars) {
      const aboard = vars.people.filter((p) => p.state === 1).length, waiting = vars.people.filter((p) => p.state === 0);
      const w = aboard < step.seats ? waiting.map((p) => ({ x: p.x, z: p.z, r: 7.5, beam: true })) : [];
      if (aboard) { const goal = { ...vars.to, r: step.r || 8, beam: true, goal: true }; if (aboard >= step.seats || !w.length) return [goal]; return [...w, goal]; }
      return w;
    }
  },
  borrow: {
    init(api, step, vars) {
      const q = resolve(api.world, step.at), net = roadNet(api.world);
      let lane = null, s = 0, bd = Infinity;
      for (const l of net.links.slice(0, net.laneCount)) { if (Math.cos(pathAt(l, 0, {}).h - q.h) < 0.7) continue; const pr = pathProject(l, q.x, q.z); if (pr.d < bd) { bd = pr.d; lane = l; s = pr.s; } }
      vars.at = q;
      const car = createActor(api.st, { path: lane, s: Math.max(0, s - 34), speed: 7, type: step.carType, color: step.color, loop: true, role: 'driver' });
      car.actor.v = 6;
    },
    update(api, step, vars, dt) { const c = actorByRole(api.st, 'driver'); if (c) { c.actor.speed = dist(c, api.st.player) < 14 && c.actor.hail > 0 ? 0 : 7; stepActor(api.world, api.st, c, dt); } },
    actions(api) {
      const st = api.st, c = actorByRole(st, 'driver'); if (!c || st.mode !== 'foot') return null;
      if (c.actor.v < 0.3 && distanceToCar(c, st.player.x, st.player.z) < 2.6) return { primary: { kind: 'borrow', label: 'Wagen übernehmen' } };
      if (c.actor.v > 1 && dist(c, st.player) < 30) return { secondary: { kind: 'hail', label: 'Anhalten' } };
      return null;
    },
    act(api, step, vars, kind) {
      const st = api.st, c = actorByRole(st, 'driver'); if (!c) return;
      if (kind === 'hail') { c.actor.hail = 12; api.events.push({ type: 'hail' }); return; }
      if (kind !== 'borrow') return;
      st.actors.splice(st.actors.indexOf(c), 1);
      const spot = { x: st.player.x, z: st.player.z };
      takeover(st, c, { owner: step.driver, quest: true });
      st.cast[step.driver] = { x: spot.x, z: spot.z, silent: true };
      api.events.push({ type: 'borrowed' });
      api.open(step.lines, { type: 'next' });
    },
    targets(api) { const c = actorByRole(api.st, 'driver'); return c ? [{ x: c.x, z: c.z, tag: 'gold', y: 2.6 }] : []; }
  },
  giveback: {
    init(api, step, vars) { vars.at = resolve(api.world, step.at); api.cast('fahrerin', walkSpot(api.world, vars.at.x + 5, vars.at.z + 5)); },
    update(api, step, vars) {
      const st = api.st;
      if (!st.car.borrowed) return api.fail('Das geliehene Auto ist weg');
      if (st.mode === 'car' && speedOf(st.car) < 1.8 && dist(st.car, vars.at) < (step.r || 9)) { release(api.world, st, vars.at); api.events.push({ type: 'returned' }); api.complete(); }
    },
    targets(api, step, vars) { return [{ ...vars.at, r: step.r || 9, beam: true }]; }
  },
  chase: {
    init(api, step, vars) {
      const path = pathFromNodes(api.world, step.route), st = api.st, c = st.story.choices;
      const respect = step.rasko && c.m31 === 'respekt', mocked = step.rasko && c.m31 === 'spott';
      Object.assign(vars, { p: 0, away: 0, need: step.need, speed: step.speed * (respect ? 0.84 : mocked ? 1.06 : 1) });
      const car = createActor(st, { path, s: step.start, speed: vars.speed, type: step.carType, paint: step.paint, loop: step.loop, role: 'target' });
      car.actor.v = vars.speed * 0.5;
      // Rennt das Ziel weit weg, beginnt man in Sichtweite hinter ihm
      if (dist(where(st), car) > 70 || (st.mode === 'foot' && dist(st.car, car) > 70)) { const back = pathAt(path, Math.max(1, step.start - 32), {}); const own = st.car; if (placeOnRoad(api.world, st, own, back.x, back.z, [car])) { own.h = Math.cos(own.h - back.h) < 0 ? back.h : own.h; st.mode = 'car'; st.player.x = own.x; st.player.z = own.z; api.events.push({ type: 'moved' }); } }
      else if (st.mode === 'foot' && step.goal) { st.mode = 'car'; st.player.x = st.car.x; st.player.z = st.car.z; }
      if (respect) api.events.push({ type: 'say', who: 'rasko', text: 'Meine Jungs machen ihm die Straße eng. Hol ihn dir!' });
      if (mocked) {
        api.events.push({ type: 'say', who: 'rasko', text: 'Anfänger, ja? Dann fahr mal um meine Jungs herum.' });
        for (const f of [0.28, 0.5]) { const p = pathAt(path, path.len * f, {}); const b = createCar(p.x - Math.cos(p.h) * 0.7, p.z + Math.sin(p.h) * 0.7, p.h + 0.5, 4, 'sport'); if (carFree(api.world, b.x, b.z, b.h, specOf(b))) { b.actor = { static: true, role: 'blocker', ox: 0, oz: 0 }; st.actors.push(b); } }
      }
    },
    update(api, step, vars, dt) {
      const st = api.st, c = actorByRole(st, 'target'), d = dist(where(st), c);
      const close = d < 14 && st.mode === 'car';
      vars.p = close ? Math.min(vars.need, vars.p + dt) : Math.max(0, vars.p - dt * 0.3);
      const k = vars.p / vars.need;
      c.actor.speed = vars.p >= vars.need ? 0 : vars.speed * (1 - 0.7 * k) * (d > 55 ? 0.78 : 1);
      stepActor(api.world, st, c, dt);
      if (vars.p >= vars.need) { c.actor.speed = 0; if (c.actor.v < 0.4) return api.complete(); }
      if (c.actor.done) return api.fail(step.goal ? 'Er hat die Steuerung erreicht' : 'Entkommen');
      vars.away = d > step.escape ? vars.away + dt : 0;
      vars.d = d;
      if (vars.away > step.escapeTime) api.fail('Der Wagen ist entkommen');
    },
    detail: (vars, step) => (vars.away > 0 ? 'Er entkommt! ' + Math.ceil(step.escapeTime - vars.away) + ' s' : 'Dranbleiben'),
    bar: (vars) => ({ name: 'Anhalten', value: 100 * vars.p / vars.need }),
    targets(api) { const c = actorByRole(api.st, 'target'); return [{ x: c.x, z: c.z, tag: 'gold', y: 3, car: true }]; }
  },
  follow: {
    init(api, step, vars) {
      const path = pathFromNodes(api.world, step.route), car = createActor(api.st, { path, s: step.start, speed: step.speed, type: step.carType, paint: step.paint, role: 'target' });
      Object.assign(vars, { far: 0, near: 0, grace: 7 });
      const st = api.st;
      if (step.autoCar && st.mode === 'foot' && dist(where(st), car) <= 70) { const back = pathAt(path, Math.max(1, step.start - 16), {}); if (placeOnRoad(api.world, st, st.car, back.x, back.z, [car])) { st.mode = 'car'; st.player.x = st.car.x; st.player.z = st.car.z; api.events.push({ type: 'moved' }); } }   // nach einem Schritt zu Fuß sitzt man schon im Wagen
      if (dist(where(st), car) > 70) { const back = pathAt(path, Math.max(1, step.start - 22), {}); placeOnRoad(api.world, st, st.car, back.x, back.z, [car]); st.mode = 'car'; st.player.x = st.car.x; st.player.z = st.car.z; api.events.push({ type: 'moved' }); }
    },
    update(api, step, vars, dt) {
      const st = api.st, c = actorByRole(st, 'target'), d = dist(where(st), c);
      vars.d = d; vars.grace = Math.max(0, vars.grace - dt);
      stepActor(api.world, st, c, dt, { accel: 3 });
      if (c.actor.done) { if (d <= step.max) return api.complete(); }
      if (vars.grace > 0) return;
      vars.far = d > step.max ? vars.far + dt : Math.max(0, vars.far - dt * 2);
      vars.near = d < step.min && !c.actor.done && c.actor.v > 1 ? vars.near + dt : Math.max(0, vars.near - dt);
      if (vars.far > step.lose) api.fail('Du hast ihn verloren');
      else if (vars.near > 4) api.fail('Zu nah: Du bist aufgefallen');
    },
    detail: (vars, step) => (vars.d === undefined ? '' : vars.d > step.max ? 'Zu weit weg!' : vars.d < step.min + 3 ? 'Zu nah!' : 'Guter Abstand'),
    bar: (vars, step) => ({ name: 'Abstand', value: Math.min(100, 100 * (vars.d || 0) / step.max), warn: vars.d > step.max * 0.85 || vars.d < step.min + 3 }),
    targets(api) { const c = actorByRole(api.st, 'target'); return [{ x: c.x, z: c.z, tag: 'cyan', y: 3, car: true }]; }
  },
  recover: {
    init(api, step, vars) {
      vars.to = resolve(api.world, step.to); vars.done = step.cars.map(() => false); vars.cur = -1;
      step.cars.forEach((c, i) => parkedActor(api.world, api.st, c.at, c.carType, c.color, 'take' + i));
    },
    update(api, step, vars) {
      const st = api.st;
      if (vars.cur >= 0 && st.car.borrowed && st.car.borrowed.i === vars.cur) {
        if (step.gentle && st.car.damage > 35) return api.fail('Der Wagen ist beschädigt');
        if (st.mode === 'car' && speedOf(st.car) < 1.8 && dist(st.car, vars.to) < (step.r || 9)) {
          vars.done[vars.cur] = true; vars.cur = -1;
          api.events.push({ type: 'delivered', n: vars.done.filter(Boolean).length, of: vars.done.length });
          // das eigene Auto steht bereit
          release(api.world, st, { x: vars.to.x + 12, z: vars.to.z + 12 });
          if (vars.done.every(Boolean)) api.complete();
        }
      }
    },
    actions(api, step, vars) {
      const st = api.st; if (st.mode !== 'foot' || st.car.borrowed) return null;
      const c = st.actors.find((c) => c.actor.role.startsWith('take') && distanceToCar(c, st.player.x, st.player.z) < 2.2);
      return c ? { primary: { kind: 'borrow', label: 'Wagen übernehmen' } } : null;
    },
    act(api, step, vars, kind) {
      if (kind !== 'borrow') return;
      const st = api.st, c = st.actors.find((c) => c.actor.role.startsWith('take') && distanceToCar(c, st.player.x, st.player.z) < 2.2); if (!c) return;
      const i = Number(c.actor.role.slice(4)); st.actors.splice(st.actors.indexOf(c), 1);
      vars.cur = i; takeover(st, c, { quest: true, i }); api.events.push({ type: 'borrowed' });
    },
    count: (vars) => [vars.done.filter(Boolean).length, vars.done.length],
    bar: (vars, step, st) => (step.gentle && vars.cur >= 0 ? { name: step.gentle, value: 100 - st.car.damage * 100 / 35, warn: st.car.damage > 20 } : null),
    targets(api, step, vars) {
      if (vars.cur >= 0) return [{ ...vars.to, r: step.r || 9, beam: true, goal: true }];
      return api.st.actors.filter((c) => c.actor.role.startsWith('take')).map((c) => ({ x: c.x, z: c.z, tag: 'gold', y: 2.8 }));
    }
  },
  escort: {
    init(api, step, vars) {
      const path = pathFromNodes(api.world, step.route), st = api.st;
      const truck = createActor(st, { path, s: step.start, speed: step.speed, type: step.carType, paint: step.paint, role: 'truck' });
      Object.assign(vars, { hp: 100, next: 0, push: 0 });
      const back = pathAt(path, Math.max(1, step.start - 7), {});
      if (dist(where(st), truck) > 40) { placeOnRoad(api.world, st, st.car, back.x - Math.sin(back.h) * 12, back.z - Math.cos(back.h) * 12, [truck]); st.mode = 'car'; st.player.x = st.car.x; st.player.z = st.car.z; api.events.push({ type: 'moved' }); }
    },
    update(api, step, vars, dt) {
      const st = api.st, truck = actorByRole(st, 'truck'), me = where(st);
      truck.actor.speed = dist(me, truck) > 45 ? 0 : step.speed;
      stepActor(api.world, st, truck, dt, { accel: 3 });
      const path = truck.path, b = step.blockers[vars.next];
      if (b && truck.actor.s / path.len >= b.at) {
        vars.next++; vars.push = 0;
        const car = createActor(st, { path, s: Math.max(0, truck.actor.s - 22), speed: step.speed, type: b.carType, color: b.color, lateral: 2.6, role: 'blocker' });
        car.actor.v = step.speed + 3; api.events.push({ type: 'say', who: 'rasko', text: 'Platz da! Die Ladung gehört uns.' });
      }
      for (const c of st.actors.filter((c) => c.actor.role === 'blocker' || c.actor.role === 'fled')) {
        const a = c.actor;
        if (a.role === 'fled') { a.speed = 2; a.lateral = Math.min(4.2, a.lateral + dt * 2); a.t -= dt; stepActor(api.world, st, c, dt, { accel: 6 }); if (a.t <= 0) st.actors.splice(st.actors.indexOf(c), 1); continue; }
        const gap = truck.actor.s - a.s;
        a.speed = Math.max(0, Math.min(15, truck.actor.v + gap * 0.9));
        stepActor(api.world, st, c, dt, { accel: 6, solid: [truck] });
        if (Math.abs(truck.actor.s - a.s) < 7) vars.hp -= dt * 3.2;
        if (st.mode === 'car' && dist(st.car, c) < 8.5) { vars.push += dt; if (vars.push > 1.6) { a.role = 'fled'; a.t = 6; vars.push = 0; api.events.push({ type: 'chased' }); } }
      }
      if (vars.hp <= 0) return api.fail('Der Transporter ist zu stark beschädigt');
      if (truck.actor.done) api.complete();
    },
    detail: (vars) => (vars.push > 0 ? 'Abdrängen …' : 'Bleib beim Transporter'),
    bar: (vars) => ({ name: 'Transporter', value: vars.hp, warn: vars.hp < 40 }),
    targets(api) { return api.st.actors.filter((c) => c.actor.role !== 'fled').map((c) => ({ x: c.x, z: c.z, tag: c.actor.role === 'truck' ? 'cyan' : 'gold', y: 3.2, car: true })); }
  },
  find: {
    init(api, step, vars) { parkedActor(api.world, api.st, step.car, step.carType, step.color, 'lost'); },
    update(api) { const c = actorByRole(api.st, 'lost'); if (dist(where(api.st), c) < 11) api.complete(); },
    targets(api, step) { const c = actorByRole(api.st, 'lost'); return dist(where(api.st), c) < 35 ? [{ x: c.x, z: c.z, tag: 'gold', y: 2.6 }] : [{ x: step.center[1], z: step.center[2], area: step.radius }]; }
  },
  shake: {
    init(api, step, vars) {
      const st = api.st, me = where(st);
      Object.assign(vars, { caught: 0, hidden: [], repath: 0, grace: 5, total: step.count });
      const spots = roadPoses(api.world, me.x, me.z).filter((p) => p.d > 34 && p.d < 70 && carFree(api.world, p.x, p.z, p.h, specOf({ type: step.carType })));
      for (let i = 0; i < step.count; i++) {
        const p = spots[Math.min(spots.length - 1, i * 7)] || { x: me.x + 30 + i * 8, z: me.z };
        const car = createActor(st, { path: routeBetween(api.world, p, me), s: 0, speed: 0, type: step.carType, color: step.color, role: 'hunter' });
        car.actor.n = i; vars.hidden[i] = 0;
      }
    },
    update(api, step, vars, dt) {
      const st = api.st, me = where(st), hunters = st.actors.filter((c) => c.actor.role === 'hunter');
      vars.grace = Math.max(0, vars.grace - dt); vars.repath -= dt;
      const again = vars.repath <= 0; if (again) vars.repath = 1.1;
      let near = false;
      for (const c of hunters) {
        const a = c.actor, d = dist(c, me);
        if (again) setPath(c, routeBetween(api.world, c, me), 0);
        a.speed = vars.grace > 2.5 ? 0 : d < 6 ? 2 : (9.5 + a.n * 0.6) * (step.hunt || 1);   // hunt: Tempofaktor der Verfolger (Kronhafen, Sol Seco schneller)
        stepActor(api.world, st, c, dt, { accel: 4, solid: hunters });
        const unseen = d > 70 || (d > 14 && clearFraction(api.world, c.x, 1.4, c.z, me.x, 1.4, me.z, 0) < 0.97);
        vars.hidden[a.n] = unseen ? vars.hidden[a.n] + dt : Math.max(0, vars.hidden[a.n] - dt);
        if (d < 7.5) near = true;
        if (vars.hidden[a.n] >= step.hidden) { st.actors.splice(st.actors.indexOf(c), 1); api.events.push({ type: 'shaken', left: hunters.length - 1 }); }
      }
      vars.caught = near && vars.grace <= 0 ? vars.caught + dt : Math.max(0, vars.caught - dt * 0.6);
      vars.left = st.actors.filter((c) => c.actor.role === 'hunter').length;
      vars.best = Math.max(0, ...vars.hidden);
      if (vars.caught >= step.caught) return api.fail('Sie haben dich eingeholt');
      if (!vars.left) api.complete();
    },
    count: (vars) => [(vars.total || 3) - (vars.left === undefined ? (vars.total || 3) : vars.left), vars.total || 3],
    bar: (vars, step) => (vars.caught > 0.3 ? { name: 'Gefahr', value: 100 * vars.caught / step.caught, warn: true } : { name: 'Außer Sicht', value: 100 * Math.min(1, (vars.best || 0) / step.hidden) }),
    targets(api) { return api.st.actors.filter((c) => c.actor.role === 'hunter').map((c) => ({ x: c.x, z: c.z, tag: 'gold', y: 3, car: true, noArrow: true })); }
  },
  switches: {
    init(api, step, vars) { vars.list = resolveGroup(api.world, step.spots); vars.pos = 0; },
    actions(api, step, vars) { const st = api.st; if (st.mode !== 'foot') return null; const i = vars.list.findIndex((q) => dist(st.player, q) < 2); return i >= 0 ? { primary: { kind: 'switch', label: 'Schalter ' + step.names[i], i } } : null; },
    act(api, step, vars, kind, a) {
      if (kind !== 'switch') return;
      if (step.order[vars.pos] === a.i) { vars.pos++; api.events.push({ type: 'switch', ok: true, n: vars.pos }); if (vars.pos >= step.order.length) api.complete(); }
      else { vars.pos = 0; api.events.push({ type: 'switch', ok: false }); }
    },
    count: (vars) => [vars.pos, 3],
    detail: (vars, step) => 'Reihenfolge: ' + step.order.map((i) => step.names[i]).join(', '),
    targets(api, step, vars) { return vars.list.map((q, i) => ({ x: q.x, z: q.z, sw: i, y: 2 })); }
  },
  gather: {
    init(api, step, vars) {
      vars.done = step.people.map(() => false); vars.yes = [];
      vars.list = step.people.map((p) => homeSpot(api.world, p.who));
      step.people.forEach((p, i) => api.cast(p.who, vars.list[i]));
    },
    talk(api, step, vars, id) {
      const i = step.people.findIndex((p) => p.who === id); if (i < 0 || vars.done[i]) return false;
      const p = step.people[i], agree = api.st.story.trust >= p.need;
      api.open(agree ? p.yes : p.no, { type: 'gather', i, agree }); return true;
    },
    gathered(api, step, vars, end) {
      vars.done[end.i] = true; if (end.agree) vars.yes.push(step.people[end.i].who);
      api.events.push({ type: 'gathered', yes: end.agree, n: vars.done.filter(Boolean).length, of: vars.done.length });
      if (vars.done.every(Boolean)) { api.st.story.helpers = vars.yes.slice(); api.complete(); }
    },
    count: (vars) => [vars.done.filter(Boolean).length, vars.done.length],
    detail: (vars) => 'Zusagen: ' + vars.yes.length,
    targets(api, step, vars) { return vars.list.map((q, i) => ({ x: q.x, z: q.z, tag: 'gold', i })).filter((q) => !vars.done[q.i]); }
  },
  catch: {
    init(api, step, vars) { vars.k = 0; vars.hits = 0; const q = step.spots[0]; vars.bird = { who: 'moewe', x: q[1], z: q[2], y: 0, silent: true, h: 0 }; api.st.cast.moewe = vars.bird; },
    update(api, step, vars, dt) {
      const b = vars.bird, to = step.spots[vars.k % step.spots.length], dx = to[1] - b.x, dz = to[2] - b.z, d = Math.hypot(dx, dz);
      if (d > 0.3) { const s = Math.min(d, 15 * dt); b.x += dx / d * s; b.z += dz / d * s; b.h = Math.atan2(dx, dz); b.y = Math.min(3.5, d * 0.22); return; }
      b.y = 0;
      if (dist(where(api.st), b) < (api.st.mode === 'car' ? 3.4 : 1.6)) {
        vars.hits++; vars.k++; api.events.push({ type: 'found', n: vars.hits, of: step.times });
        if (vars.hits >= step.times) api.complete();
      }
    },
    count: (vars) => [vars.hits, 3],
    targets(api, step, vars) { return [{ x: vars.bird.x, z: vars.bird.z, tag: 'gold', y: 1.6 + vars.bird.y }]; }
  },
  drift: {
    init(api, step, vars) { vars.score = 0; },
    update(api, step, vars, dt) {
      const c = api.st.car; if (api.st.mode !== 'car') return;
      const side = Math.abs(sideSpeed(c)), v = speedOf(c);
      if (side > 2.2 && v > 6 && Math.hypot(c.x - step.center[1], c.z - step.center[2]) < step.radius) vars.score += Math.min(14, side) * v * dt * 0.5;
      if (vars.score >= step.score) api.complete();
    },
    bar: (vars, step) => ({ name: 'Driftpunkte ' + Math.floor(vars.score), value: 100 * vars.score / step.score }),
    targets(api, step) { return [{ x: step.center[1], z: step.center[2], area: step.radius }]; }
  },
  race: {
    init(api, step, vars) { initRace(api.world, api.st, step, vars); api.events.push({ type: 'moved' }); },
    update(api, step, vars, dt) {
      const result = updateRace(api.world, api.st, step, vars, dt, api.events); if (!result) return;
      const def = raceById(step.race), need = step.need || 99;
      if (result.timeout) return api.fail('Zeit abgelaufen');
      const rec = recordRace(api.st.story, def.id, result);
      if (api.st.car.borrowed && api.st.car.borrowed.race) release(api.world, api.st, { x: api.st.car.x + 6, z: api.st.car.z + 6 });   // Rennwagen zurück, der eigene Wagen steht bereit
      api.events.push({ type: 'raceDone', id: def.id, title: def.title, time: result.time, place: result.place, medal: rec.medal, record: rec.record, rivals: vars.rivalTimes.slice().sort((a, b) => a - b) });
      if (result.place > need) return api.fail('Nur Platz ' + result.place + '. Du brauchst mindestens Platz ' + need);
      api.complete();
    },
    detail: (vars) => 'Platz ' + vars.place + ' · Tor ' + vars.gate + '/' + vars.total + ' · ' + vars.time.toFixed(1) + ' s' + (vars.bonus ? ' (−' + vars.bonus + ' s)' : ''),
    targets(api, step, vars) { const g = vars.course.gates.slice(vars.gate, vars.gate + 2); return g.map((q, i) => ({ x: q.x, z: q.z, r: q.r, beam: true, gate: true, next: i > 0 })); }
  },
  // ---------- Minispiele: kurz, in sich geschlossen, ohne Veränderung der Welt, wiederholbar ----------
  // Pylonen-Slalom: Tore im Wechsel links und rechts der Fahrspur, in Reihenfolge, auf Zeit (ausgelassenes Tor: Strafsekunden)
  slalom: {
    init(api, step, vars) {
      const path = pathFromNodes(api.world, step.route), n = step.gates, gap = step.gap || 17, lat = step.lateral || 3.6, s0 = step.start || 24;
      vars.gates = [];
      for (let k = 0; k < n; k++) { const s = Math.min(path.len - 3, s0 + k * gap), p = pathAt(path, s, {}), side = k % 2 ? -1 : 1; vars.gates.push({ x: p.x - Math.cos(p.h) * side * lat, z: p.z + Math.sin(p.h) * side * lat, s, r: step.r || 3.3 }); }
      Object.defineProperty(vars, 'path', { value: path, writable: true, enumerable: false });
      Object.assign(vars, { k: 0, t: 0, miss: 0, count: 3.6 });
      if (vars.left !== undefined) vars.left += vars.count;
      if (api.st.life) { api.st.life.closed = true; api.st.life.cars.length = 0; }
      placeAt(api, path, Math.max(3, s0 - 22));
    },
    update(api, step, vars, dt) {
      if (countdown(vars, dt, api.events)) return;
      const st = api.st; if (st.mode !== 'car') return;
      vars.t += dt;
      const g = vars.gates[vars.k], me = st.car;
      if (g) {
        if (dist(me, g) < g.r) { vars.k++; api.events.push({ type: 'gate', n: vars.k, of: vars.gates.length }); }
        else { const pr = pathProject(vars.path, me.x, me.z, Math.max(0, g.s - 30), g.s + 40); if (pr.s > g.s + 9 && pr.d < 20) { vars.k++; vars.miss++; api.events.push({ type: 'miss', n: vars.miss }); } }
      }
      if (vars.k >= vars.gates.length) finishMini(api, step, vars.t + vars.miss * (step.penalty || 2));
    },
    count: (vars) => [vars.k, vars.gates.length],
    detail: (vars, step) => (vars.count > 0 ? 'Gleich geht es los' : vars.t.toFixed(1) + ' s' + (vars.miss ? ' · ' + vars.miss + ' Tor' + (vars.miss > 1 ? 'e' : '') + ' ausgelassen: +' + vars.miss * (step.penalty || 2) + ' s' : '')),
    targets(api, step, vars) { return vars.gates.slice(vars.k, vars.k + 2).map((q, i) => ({ x: q.x, z: q.z, r: q.r, beam: true, gate: true, next: i > 0 })); }
  },
  // Gleichmäßig fahren (Lieferung ohne Rütteln): zwischen Startlinie und Ziel das Tempo im Band halten
  timing: {
    init(api, step, vars) { vars.from = resolve(api.world, step.from); vars.to = resolve(api.world, step.to); Object.assign(vars, { phase: 0, total: 0, inside: 0, v: 0 }); },
    update(api, step, vars, dt) {
      const st = api.st; if (st.mode !== 'car') return;
      const me = st.car, v = speedOf(me); vars.v = v;
      if (vars.phase === 0) { if (dist(me, vars.from) < (step.r || 9)) { vars.phase = 1; api.events.push({ type: 'gate', n: 1, of: 2 }); } return; }
      vars.total += dt; if (v >= step.band[0] && v <= step.band[1]) vars.inside += dt;
      if (dist(me, vars.to) < (step.r || 9)) {
        const share = vars.inside / Math.max(vars.total, 0.1);
        if (share >= step.need) finishMini(api, step, vars.total);
        else api.fail('Zu unruhig: nur ' + Math.round(share * 100) + ' % im Tempobereich, nötig ' + Math.round(step.need * 100) + ' %');
      }
    },
    detail: (vars, step) => (vars.phase === 0 ? 'Fahr zur Startlinie' : 'Halte ' + Math.round(step.band[0] * 3.6) + ' bis ' + Math.round(step.band[1] * 3.6) + ' km/h (jetzt ' + Math.round(vars.v * 3.6) + ')'),
    bar: (vars, step) => (vars.phase ? { name: 'Im Tempobereich', value: 100 * vars.inside / Math.max(vars.total, 0.1), warn: vars.v < step.band[0] || vars.v > step.band[1] } : null),
    targets(api, step, vars) { return vars.phase ? [{ ...vars.to, r: step.r || 9, beam: true, goal: true }] : [{ ...vars.from, r: step.r || 9, beam: true }]; }
  },
  // Fotojagd: Motive aus der richtigen Entfernung ansehen (Blick auf das Motiv, freie Sicht) und "Foto aufnehmen" drücken
  photo: {
    init(api, step, vars) {
      vars.list = step.subjects.map((s) => resolve(api.world, s.at)); vars.done = vars.list.map(() => false); vars.t = 0;
      step.subjects.forEach((s, i) => { api.st.cast['p' + i] = { who: s.who, x: vars.list[i].x, z: vars.list[i].z, silent: true, wave: true }; });
    },
    update(api, step, vars, dt) { vars.t += dt; },
    actions(api, step, vars) { return photoAim(api, step, vars) >= 0 ? { primary: { kind: 'photo', label: 'Foto aufnehmen' } } : null; },
    act(api, step, vars, kind) {
      if (kind !== 'photo') return; const i = photoAim(api, step, vars); if (i < 0) return;
      vars.done[i] = true; api.events.push({ type: 'photo', n: vars.done.filter(Boolean).length, of: vars.done.length });
      if (vars.done.every(Boolean)) finishMini(api, step, vars.t);
    },
    count: (vars) => [vars.done.filter(Boolean).length, vars.done.length],
    detail: (vars, step) => {
      if (vars.car) return 'Steig aus: Fotos gelingen zu Fuß';
      const p = vars.p, [lo, hi] = step.range || [6, 24], open = vars.list.map((q, i) => ({ q, i })).filter((o) => !vars.done[o.i]);
      if (!p || !open.length) return '';
      const d = Math.min(...open.map((o) => dist(p, o.q)));
      return d < lo ? 'Zu nah dran: geh ein paar Schritte zurück' : d > hi ? 'Noch zu weit weg' : 'Motiv ins Bild nehmen, dann Foto';
    },
    targets(api, step, vars) { vars.p = api.st.mode === 'foot' ? api.st.player : null; vars.car = api.st.mode === 'car'; return vars.list.map((q, i) => ({ x: q.x, z: q.z, tag: 'gold', y: 1.9, i })).filter((q) => !vars.done[q.i]); }
  },
  // Paketjagd: Dinge einsammeln, höchstens "window" liegen gleichzeitig offen; jedes gibt Zeit dazu (bonus), auf Zeit (Bestzeit)
  collect: {
    init(api, step, vars) { vars.list = resolveGroup(api.world, step.spots); vars.done = vars.list.map(() => false); vars.t = 0; vars.got = 0; },
    update(api, step, vars, dt) {
      const st = api.st, me = where(st);
      // Die Uhr läuft erst ab dem ersten Fund: Anfahrt und Aussteigen kosten keine Zeit
      if (!vars.got) { if (vars.left !== undefined) vars.left += dt; } else vars.t += dt;
      if (step.mode && st.mode !== step.mode) return;
      const r = step.r || (st.mode === 'car' ? 4.4 : 2.4);
      for (const i of openItems(vars, step.window)) {
        if (dist(me, vars.list[i]) >= r) continue;
        vars.done[i] = true; vars.got++; if (vars.left !== undefined && step.bonus) vars.left += step.bonus;
        api.events.push({ type: 'found', n: vars.got, of: vars.list.length });
      }
      if (vars.done.every(Boolean)) finishMini(api, step, vars.t);
    },
    count: (vars) => [vars.got, vars.list.length],
    detail: (vars, step) => (step.bonus ? '+' + step.bonus + ' s für jedes' : ''),
    targets(api, step, vars) { return openItems(vars, step.window).map((i) => ({ x: vars.list[i].x, z: vars.list[i].z, r: step.r || 3, beam: true, tag: 'cyan', spark: true, i })); }
  },
  // Hackerzugang: Terminal bedienen, Folge merken und nachklicken (Runden werden länger), wenige Fehlversuche
  memory: {
    init(api, step, vars) { vars.at = resolve(api.world, step.at); Object.assign(vars, { round: 0, of: step.codes.length, lives: step.lives || 3, mistakes: 0 }); },
    actions(api, step, vars) { const st = api.st; return st.mode === 'foot' && dist(st.player, vars.at) < 2.6 ? { primary: { kind: 'memory', label: step.label || 'Zugang knacken' } } : null; },
    act(api, step, vars, kind) { if (kind === 'memory') api.open(memoryLines(step, vars), { type: 'memory' }); },
    answered(api, step, vars, picked) {
      const code = step.codes[vars.round];
      if ((picked || []).length >= code.length && code.every((c, k) => picked[k] === c)) {
        vars.round++; api.events.push({ type: 'found', n: vars.round, of: step.codes.length });
        if (vars.round >= step.codes.length) return api.open([['juno', step.win || 'Zugang offen.']], { type: 'next' });
        return api.open([['juno', 'Richtig. Nächste Sicherung, die Folge wird länger.'], ...memoryLines(step, vars)], { type: 'memory' });
      }
      vars.lives--; vars.mistakes++;
      if (vars.lives <= 0) return api.fail('Der Zugang ist gesperrt');
      api.open([['juno', 'Falsch. Die Sicherung zickt. Noch ' + vars.lives + (vars.lives === 1 ? ' Versuch.' : ' Versuche.')], ...memoryLines(step, vars)], { type: 'memory' });
    },
    count: (vars) => [vars.round, vars.of],
    detail: (vars) => 'Versuche übrig: ' + vars.lives,
    targets(api, step, vars) { return [{ x: vars.at.x, z: vars.at.z, r: 2.6, beam: true }]; }
  },
  dialog: { init(api, step) { api.open(step.lines, { type: 'next' }); } },
  // Ankunft per Fähre oder Bus: zu Fuß am Anker, der eigene Wagen daneben, dann das Gespräch
  arrive: {
    init(api, step) {
      const st = api.st, q = resolve(api.world, step.at);
      Object.assign(st.player, createPlayer(q.x, q.z, step.h === undefined ? st.player.h : step.h), { walked: st.player.walked }); st.mode = 'foot';
      const near = roadSpot(api.world, q.x + (step.carAt ? step.carAt[0] : 7), q.z + (step.carAt ? step.carAt[1] : 7), undefined, st.car.type);
      placeOnRoad(api.world, st, st.car, near.x, near.z);
      api.events.push({ type: 'moved' }); api.open(step.lines, { type: 'next' });
    }
  },
  ending: {
    init(api, step) {
      const s = api.st.story, city = step.city || 'neonbay', kind = endingOf(s);
      if (city === 'neonbay') s.ending = kind; else s.endings[city] = kind;
      api.open(FINALES[city](s), { type: 'next' }); api.events.push({ type: 'ending', kind, city });
    }
  }
};
export { first, resolve as spot, createCar, speedOf, makePath, CHARACTERS };
