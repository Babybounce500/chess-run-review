// Gesteuerter Spieler: spielt den ganzen Raum nur über Eingaben durch (kein Versetzen, keine Schummelwerte).
// Alle Eingaben werden mitgeschrieben, damit der Browser-Test denselben Lauf wiederholen kann.
import { createGame, step, C, ringCandidate, moverAt } from '../src/sim/sim.js';
import { ROOM } from '../src/sim/levels/l1-lichtung.js';

export function createBot(room = ROOM) {
  const s = createGame(room), log = [], landed = new Set(), events = [], marks = [];
  let held = { x: 0, y: 0, jump: false, arm: false };
  const p = () => s.p;
  function tick(input) {
    const i = { x: 0, y: 0, jump: false, arm: false, ...input };
    held = i; log.push([i.x, i.y, i.jump ? 1 : 0, i.arm ? 1 : 0]); step(s, i, room);
    if (s.p.ground && s.p.on) landed.add(s.p.on);
    for (const e of s.events) events.push({ ...e, tick: s.tick });
  }
  const fail = (what) => { throw new Error('Bot hängt bei "' + what + '": x=' + p().x.toFixed(2) + ' y=' + p().y.toFixed(2) + ' auf=' + p().on + ' Takt=' + s.tick); };
  function until(policy, done, what, max = 900) { for (let n = 0; n < max; n++) { if (done()) return n; tick(policy(n)); if (p().dead) fail(what + ' (abgestürzt)'); } if (!done()) fail(what); return max; }
  const idle = (n) => { for (let i = 0; i < n; i++) tick({}); };
  const dirTo = (x, soft = 1.2) => { const d = x - p().x - p().vx * 0.07; return Math.abs(d) < 0.06 ? 0 : Math.max(-1, Math.min(1, d / soft)); };
  const walk = (x, what) => until(() => ({ x: dirTo(x) }), () => Math.abs(p().x - x) < 0.2 && p().ground && Math.abs(p().vx) < 1.5, what || 'laufen ' + x);
  const settle = (what) => until(() => ({}), () => p().ground && Math.abs(p().vx) < 0.5, what || 'stehen');
  // Sprung auf eine Fläche: erst hoch, ab Höhe "over" zur Seite, wahlweise Luftsprung am Scheitel
  function hop(x, { air = false, over = -99, what = 'sprung', max = 400 } = {}) {
    idle(1); let second = 0, started = false;
    until(() => {
      const q = p(); let jump = true;
      if (started && air && !second && q.vy < 1) { second = 1; jump = false; }
      else if (second === 1) { second = 2; jump = true; }
      started = true;
      return { x: q.y >= over || second === 2 ? dirTo(x, 0.8) : 0, jump };
    }, () => started && p().ground && p().vy <= 0 && s.tick > 0 && Math.abs(p().x - x) < 0.9 && !held0(), what, max);
    idle(1);
    function held0() { return false; }
  }
  const mark = (name) => marks.push({ name, tick: s.tick, seeds: s.count });
  return { s, room, log, landed, events, marks, p, tick, until, idle, dirTo, walk, settle, hop, mark, fail };
}

export function playAll(bot = createBot()) {
  const { s, room, p, tick, until, idle, dirTo, walk, settle, mark, fail } = bot;
  // Sprung von hier: Taste halten; ab "over" steuern; Luftsprung, sobald die Steiggeschwindigkeit unter "airAt" fällt
  function leap(x, { air = false, airAt = 1, over = -99, glide = false, done, what = 'sprung', max = 500 } = {}) {
    idle(1); let stage = 0, n0 = 0;
    until(() => {
      const q = p(); n0++;
      let jump = true;
      if (stage === 0 && n0 > 2 && air && q.vy < airAt) { stage = 1; jump = false; }
      else if (stage === 1) stage = 2;
      if (!glide && stage === 2 && q.vy < 0) jump = false;
      return { x: q.y >= over ? dirTo(x, 0.8) : 0, jump };
    }, () => n0 > 4 && (done ? done() : p().ground && Math.abs(p().x - x) < 1), what, max);
    idle(2);
  }

  // 1. Wiese: Übungsziel treffen
  walk(4.4, 'Start'); tick({ x: 1 }); idle(3); tick({ arm: true }); idle(24);
  if (!s.target.hits) fail('Übungsziel');
  mark('ziel');
  // Kiste unter den Ast ziehen
  walk(7.5, 'vor die Kiste'); tick({ x: 1 }); idle(4);
  until(() => ({ arm: true }), () => p().arm && p().arm.mode === 'pull', 'Kiste greifen', 40);
  until(() => ({ x: -1, arm: true }), () => s.crate.x <= 3.05, 'Kiste ziehen', 400);
  idle(20); mark('kiste');
  // Auf die Kiste, dann mit Luftsprung auf den Ast (Versteck 1)
  walk(1.7, 'neben die Kiste');
  leap(3.8, { over: 2.05, done: () => p().ground && p().on === 'kiste', what: 'auf die Kiste' });
  walk(s.crate.x + 0.9, 'Kistenmitte');
  leap(1.2, { air: true, over: 6.45, done: () => p().ground && p().on === 'versteckAst', what: 'Ast' });
  walk(1, 'Samen auf dem Ast'); mark('versteck1');
  walk(2.4); until(() => ({ x: 1 }), () => p().x > 3.4 && p().ground, 'vom Ast herunter');
  // Samen über dem alten Kistenplatz, am Boden, auf dem Zweig
  walk(9.6, 'zum hohen Samen'); leap(9.6, { air: true, done: () => p().ground && p().on === 'wiese', what: 'hoher Samen' });
  walk(11.9);
  walk(11);
  leap(12.6, { air: true, over: 2.75, done: () => p().ground && p().on === 'zweig', what: 'Zweig' });
  walk(13);
  walk(13.2); until(() => ({ y: -1, jump: true }), () => p().on !== 'zweig', 'durch den Zweig fallen', 30); settle();
  mark('wiese');
  // 2. Graben: auf dem Floß hinüber
  walk(15.55, 'Grabenrand');
  const floss = room.movers[0];
  until(() => ({}), () => moverAt(floss, s.tick + 25).x < 16.35 && moverAt(floss, s.tick + 45).x < 16.5, 'auf das Floß warten', 700);
  until(() => ({ x: dirTo(17.4) }), () => p().on === 'floss' && p().x > 16.9, 'auf das Floß', 90);
  for (const [seed, x] of [[4, 18.2], [5, 20.4], [6, 22.6]]) {
    until(() => ({ x: dirTo(moverAt(floss, s.tick).x + 1.5) }), () => moverAt(floss, s.tick).x + 1.5 >= Math.min(x - 0.25, 22.15) && p().on === 'floss', 'Floß unter Samen ' + seed, 400);
    if (!s.got[seed]) { until((n) => ({ x: dirTo(x), jump: n < 14 }), () => s.got[seed], 'Samen ' + seed, 60); until(() => ({ x: dirTo(moverAt(floss, s.tick).x + 1.5) }), () => p().ground, 'Landung auf dem Floß', 90); }
  }
  until(() => ({ x: dirTo(moverAt(floss, s.tick).x + 2.4) }), () => moverAt(floss, s.tick).x > 20.55, 'Floß rechts', 400);
  walk(24.6, 'ans andere Ufer'); mark('graben');
  // 3. Federpflanze zur Baumkrone
  walk(24.4); until(() => ({ x: dirTo(26.8), jump: true }), () => bot.events.some((e) => e.type === 'bounce'), 'auf die Feder', 120);
  until(() => ({ x: dirTo(p().y < 6.1 ? 26.8 : 29, 0.8), jump: true }), () => p().ground && p().on === 'krone', 'Baumkrone', 200);
  idle(2); walk(29); walk(30.5); mark('krone');
  // 4. Rindenschacht: Wandsprünge nach oben
  walk(31, 'Kronenrand'); until(() => ({ x: dirTo(34.4) }), () => p().ground && p().on === 'ufer', 'in den Schacht', 200);
  walk(34.5);
  let dir = 1, jumps = 0, pressed = false;
  until(() => {
    const q = p(); let jump = true;
    if (q.ground) { jump = !pressed; pressed = jump; return { x: dir, jump }; }
    if (q.wall && q.vy < 4 && !pressed) { jump = true; pressed = true; dir = -q.wall; jumps++; }
    else if (q.wall && q.vy < 4 && pressed) { jump = false; pressed = false; }
    else { jump = q.vy > 4; pressed = jump; }
    return { x: dir, jump };
  }, () => p().y > 9.8 && dir === 1 && p().vy > 12, 'Schacht hinauf', 700);
  // letzter Abstoß von der linken Rinde, am Scheitel der Luftsprung, dann über die Kante ins Nest (Versteck 2)
  until(() => ({ x: dirTo(34.4), jump: true }), () => p().vy < 1.2, 'Scheitel', 60);
  tick({ x: dirTo(34.4) });
  until(() => ({ x: dirTo(34.4), jump: true }), () => p().y > 13.1, 'über die Nestkante', 60);
  until(() => ({ x: dirTo(29, 0.8), jump: true }), () => p().ground && p().on === 'nest', 'Nest', 300);
  walk(28.2); mark('versteck2');
  // zurück über die linke Rinde auf die rechte Aussicht
  walk(29.8); leap(32.5, { air: false, done: () => p().ground && p().on === 'rindeLinks', what: 'linke Rinde' });
  walk(32.6);
  leap(37.6, { air: true, glide: true, done: () => p().ground && p().on === 'rindeRechts', what: 'Aussicht' });
  walk(37.4); walk(37.7); mark('schacht');
  // 5. Ringe
  walk(36.8, 'Anlauf'); until(() => ({ x: 1 }), () => p().x > 38.2, 'Absprungkante', 90);
  until((n) => ({ x: 1, jump: true }), () => ringCandidate(s, room) === 0 && p().y > 9.7, 'Ring 1 in Reichweite', 60);
  until(() => ({ x: 1, arm: true }), () => p().arm && p().arm.mode === 'ring', 'Ring 1 greifen', 10);
  const t1 = s.tick;
  until(() => ({ x: p().vx >= 0 ? 1 : -1, arm: true }), () => s.tick - t1 > 40 && p().arm.th > 0.5 && p().arm.w > 1, 'Schwung 1', 400);
  tick({ x: 1, arm: true, jump: true });
  until(() => ({ x: 1, jump: true }), () => ringCandidate(s, room) === 1 && p().x > 44.6, 'Ring 2 in Reichweite', 60);
  until(() => ({ x: 1, arm: true }), () => p().arm && p().arm.mode === 'ring' && p().arm.ring === 1, 'Ring 2 greifen', 10);
  const t2 = s.tick;
  until(() => ({ x: p().vx >= 0 ? 1 : -1, arm: true }), () => s.tick - t2 > 40 && p().arm.th > 0.5 && p().arm.w > 1, 'Schwung 2', 400);
  tick({ x: 1, arm: true, jump: true });
  let air2 = 0;
  until(() => { const q = p(); let jump = true; if (!air2 && q.vy < 0 && q.x < 52.5 && q.y < 10.5) { air2 = 1; jump = false; } return { x: dirTo(54, 0.8), jump }; }, () => p().ground && p().on === 'klippe', 'Klippe', 200);
  for (const [i, x] of [[16, 45.4]]) if (!s.got[i]) fail('Samen ' + i + ' am Schwung bei ' + x);
  walk(54.4); mark('ringe');
  // 6. Aufzug und Turm
  walk(55.5); until(() => ({ x: 1 }), () => p().ground && p().on === 'grund', 'von der Klippe', 120);
  walk(58); walk(59.3);
  const lift = room.movers[1];
  until(() => ({}), () => moverAt(lift, s.tick + 20).y < 0.8, 'auf den Aufzug warten', 900);
  leap(61.5, { done: () => p().ground && p().on === 'aufzug', what: 'auf den Aufzug' });
  until(() => ({ x: dirTo(61.5) }), () => moverAt(lift, s.tick).y > 10.25, 'hinauffahren', 600);
  leap(66.4, { air: true, over: 10, done: () => p().ground && p().on === 'turm', what: 'Turm' });
  walk(66.8); mark('turm');
  // 7. Gleitflug zur schwebenden Insel (Versteck 3)
  walk(67.2); until(() => ({ x: 1 }), () => !p().ground, 'Turmkante', 90);
  until(() => ({ x: 1 }), () => p().coyote === 0, 'kurz fallen', 20);
  until(() => ({ x: 1, jump: true }), () => p().x > 83.5, 'gleiten', 400);
  until(() => ({ x: dirTo(87.2, 0.8) }), () => p().ground && p().on === 'insel', 'Insel', 300);
  walk(87.6); mark('versteck3');
  return bot;
}
