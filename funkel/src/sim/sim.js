// Spiellogik ohne Browser: fester Takt (60 pro Sekunde), gleiche Eingaben ergeben immer denselben Ablauf.
// Eingabe: { x: -1..1, y: -1..1 (oben positiv), jump: bool, arm: bool }
import { ROOM } from './room.js';

export const HZ = 60, DT = 1 / HZ;
export const C = {
  PW: 0.7, PH: 1.4, SHOULDER: 0.85,
  RUN: 8, ACC_GROUND: 60, ACC_STOP: 75, ACC_AIR: 42, DRAG_AIR: 16,
  G_UP: 38, G_DOWN: 55, MAX_FALL: 20,
  JUMP: 15.2, AIR_JUMP: 12.5, JUMP_CUT: 0.45, COYOTE: 7, BUFFER: 8,
  GLIDE_FALL: 2.2, GLIDE_RUN: 7.2,
  SLIDE_FALL: 3.2, WALL_X: 9, WALL_Y: 14, WALL_LOCK: 11, WALL_COYOTE: 6,
  BOUNCE: 18, BOUNCE_HIGH: 21.5,
  PUNCH_REACH: 3.8, PUNCH_OUT: 7, PUNCH_HOLD: 2, PUNCH_BACK: 8,
  RING_REACH: 5.2, ROPE_MIN: 1.6, ROPE_MAX: 3.4, SWING_G: 30, SWING_PUMP: 13, SWING_MAX: 13.5, SWING_BOOST: 8.5,
  PULL_SPEED: 3.4, PULL_GAP: 0.85, PULL_BREAK: 5.2,
  RESPAWN: 36
};
const EPS = 1e-6;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const toward = (v, t, d) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));

export function moverAt(m, tick) {
  const s = (1 - Math.cos((2 * Math.PI * (tick % m.period)) / m.period)) / 2;
  return { x: m.x0 + (m.x1 - m.x0) * s, y: m.y0 + (m.y1 - m.y0) * s, w: m.w };
}

export function createGame(room = ROOM) {
  const cp = room.checkpoints[0];
  return {
    room: room.name, tick: 0, time: 0, started: false, finished: false, finishTime: 0,
    cp: 0, got: room.seeds.map(() => false), count: 0, gold: 0, falls: 0, assisted: false,
    p: freshPlayer(cp),
    crate: { x: room.crate.x, y: room.crate.y, vy: 0 },
    target: { hits: 0, wobble: 0 },
    prev: { jump: false, arm: false },
    events: []
  };
}
function freshPlayer(at) {
  return {
    x: at.x, y: at.y, vx: 0, vy: 0, face: 1, ground: true, on: '', coyote: 0, buffer: 0, air: 1, jumping: false, glideArmed: false, gliding: false,
    wall: 0, wallCoyote: 0, wallLast: 0, lock: 0, lockDir: 0, sliding: false, arm: null, ringCool: 0, ringLast: -1, drop: 0, dead: 0
  };
}

const hit = (x, y, w, h, b) => x < b.x + b.w - EPS && x + w > b.x + EPS && y < b.y + b.h - EPS && y + h > b.y + EPS;
export const playerBox = (p) => ({ x: p.x - C.PW / 2, y: p.y, w: C.PW, h: C.PH });
export const crateBox = (s, room = ROOM) => ({ id: 'kiste', x: s.crate.x, y: s.crate.y, w: room.crate.w, h: room.crate.h });
const solidsFor = (s, room) => room.solids.concat([crateBox(s, room)]);

// Verschiebt einen Kasten (x, y = linke untere Ecke) in kleinen Schritten, erst waagerecht, dann senkrecht
function sweep(x, y, w, h, dx, dy, solids) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.2));
  let hx = 0, hy = 0, floor = null;
  for (let i = 0; i < n; i++) {
    if (!hx && dx) {
      let nx = x + dx / n;
      for (const b of solids) if (hit(nx, y, w, h, b)) { nx = dx > 0 ? b.x - w : b.x + b.w; hx = Math.sign(dx); }
      x = nx;
    }
    if (!hy && dy) {
      let ny = y + dy / n;
      for (const b of solids) if (hit(x, ny, w, h, b)) { if (dy > 0) ny = b.y - h; else { ny = b.y + b.h; floor = b; } hy = Math.sign(dy); }
      y = ny;
    }
  }
  return { x, y, hx, hy, floor };
}
const free = (x, y, w, h, solids) => !solids.some((b) => hit(x, y, w, h, b));

// Verschiebt den Spieler; kleine Ecken an der Decke werden zur Seite umgangen
function movePlayer(p, dx, dy, solids) {
  if (dy > 0 && !free(p.x - C.PW / 2, p.y + dy, C.PW, C.PH, solids) && free(p.x - C.PW / 2, p.y, C.PW, C.PH, solids)) {
    for (const o of [0.1, -0.1, 0.2, -0.2]) if (free(p.x - C.PW / 2 + o, p.y + dy, C.PW, C.PH, solids) && free(p.x - C.PW / 2 + o, p.y, C.PW, C.PH, solids)) { p.x += o; break; }
  }
  const r = sweep(p.x - C.PW / 2, p.y, C.PW, C.PH, dx, dy, solids);
  p.x = r.x + C.PW / 2; p.y = r.y;
  return r;
}

function emit(s, type, extra) { s.events.push(extra ? { type, ...extra } : { type }); }

// Nur-von-oben-Flächen (fest und bewegt) mit Stand in diesem und im letzten Takt
function platforms(room, tick) {
  const out = room.ledges.map((l) => ({ id: l.id, x: l.x, y: l.y, w: l.w, px: l.x, py: l.y }));
  for (const m of room.movers) { const a = moverAt(m, tick), b = moverAt(m, tick - 1 + m.period); out.push({ id: m.id, x: a.x, y: a.y, w: a.w, px: b.x, py: b.y, moves: true }); }
  return out;
}

function groundNear(s, room, dist) {
  const p = s.p, x = p.x - C.PW / 2;
  if (!free(x, p.y - dist, C.PW, dist, solidsFor(s, room))) return true;
  return platforms(room, s.tick).some((l) => x < l.x + l.w && x + C.PW > l.x && p.y >= l.y - 0.01 && p.y - l.y <= dist);
}

export function ringCandidate(s, room = ROOM) {
  const p = s.p, sx = p.x, sy = p.y + C.SHOULDER; let best = -1, bd = C.RING_REACH;
  room.rings.forEach((r, i) => {
    if (p.ringCool > 0 && p.ringLast === i) return;
    const dx = r.x - sx, dy = r.y - sy, d = Math.hypot(dx, dy);
    if (d >= bd || dy < 0.3 || dx * p.face < -1.5) return;
    for (let k = 1; k < 12; k++) { const px = sx + (dx * k) / 12, py = sy + (dy * k) / 12; if (room.solids.some((b) => px > b.x && px < b.x + b.w && py > b.y && py < b.y + b.h)) return; }
    best = i; bd = d;
  });
  return best;
}

function collect(s, room, i) {
  if (s.got[i]) return;
  s.got[i] = true; s.count++; const g = !!room.seeds[i].gold; if (g) s.gold++;
  emit(s, g ? 'secret' : 'seed', { i, n: s.count });
  // Geschafft ist der Raum mit allen Klangsamen; die Verstecke sind Zugabe
  if (!s.finished && room.seeds.every((q, k) => q.gold || s.got[k])) { s.finished = true; s.finishTime = s.time; emit(s, 'finish', { time: s.time }); }
}

// Nächstes Ziel: erst die Klangsamen, danach die Verstecke. Mit "from" der nächstgelegene, sonst der erste im Raum
export function nextMissing(s, room = ROOM, from = null) {
  const open = room.seeds.map((q, i) => i).filter((i) => !s.got[i]);
  const normal = open.filter((i) => !room.seeds[i].gold), list = normal.length ? normal : open;
  if (!list.length) return -1;
  const rank = from ? (i) => Math.hypot(room.seeds[i].x - from.x, room.seeds[i].y - from.y) : (i) => (room.seeds[i].cp || 0) * 1000 + room.seeds[i].x;
  return list.reduce((a, b) => (rank(b) < rank(a) ? b : a));
}
// Reise zum Lichtpunkt vor dem ersten fehlenden Samen; ein solcher Lauf zählt nicht als Bestzeit
export function travel(s, room = ROOM) {
  const i = nextMissing(s, room);
  if (i < 0) return false;
  s.events = []; s.cp = room.seeds[i].cp || 0; s.assisted = true; respawn(s, room, true);
  return true;
}

export function respawn(s, room = ROOM, resetCrate = false) {
  const at = room.checkpoints[s.cp];
  s.p = freshPlayer(at);
  const cb = crateBox(s, room);
  if (resetCrate || hit(at.x - C.PW / 2, at.y, C.PW, C.PH, cb)) { s.crate = { x: room.crate.x, y: room.crate.y, vy: 0 }; }
  emit(s, 'respawn');
}

export function step(s, input, room = ROOM) {
  s.events = [];
  const inX = clamp(+input.x || 0, -1, 1), inY = clamp(+input.y || 0, -1, 1), jump = !!input.jump, arm = !!input.arm;
  const jumpDown = jump && !s.prev.jump, armDown = arm && !s.prev.arm, jumpUp = !jump && s.prev.jump;
  s.prev.jump = jump; s.prev.arm = arm;
  if (!s.started && (Math.abs(inX) > 0.2 || jump || arm)) s.started = true;
  s.tick++;
  if (s.started && !s.finished) s.time = Math.round((s.time + DT) * 1e6) / 1e6;
  if (s.target.wobble > 0) s.target.wobble = Math.max(0, s.target.wobble - DT * 1.4);
  const p = s.p;
  if (p.dead > 0) { if (--p.dead === 0) respawn(s, room); return s; }
  const plats = platforms(room, s.tick);
  let solids = solidsFor(s, room);

  // Mitfahren auf bewegten Plattformen
  if (p.on && !(p.arm && p.arm.mode === 'ring')) {
    const l = plats.find((q) => q.id === p.on);
    if (l && l.moves) { movePlayer(p, l.x - l.px, 0, solids); const dy = l.y - l.py; if (dy < 0) movePlayer(p, 0, dy, solids); else if (dy > 0) { const r = movePlayer(p, 0, l.y - p.y, solids); if (r.hy > 0) p.on = ''; } else p.y = l.y; }
  }

  if (p.ringCool > 0) p.ringCool--;
  if (p.drop > 0) p.drop--;
  if (p.lock > 0) p.lock--;
  p.buffer = jumpDown ? C.BUFFER : Math.max(0, p.buffer - 1);

  // Arm: neuer Griff oder Schlag
  if (armDown && !p.arm) {
    const ri = ringCandidate(s, room);
    if (ri >= 0) startSwing(s, room, ri);
    else {
      if (Math.abs(inX) > 0.3) p.face = Math.sign(inX);
      let dx = p.face, dy = 0;
      if (inY > 0.5) { if (Math.abs(inX) > 0.3) { dx = p.face * Math.SQRT1_2; dy = Math.SQRT1_2; } else { dx = 0; dy = 1; } }
      p.arm = { mode: 'punch', t: 0, dx, dy, len: 0, done: false };
      emit(s, 'punch');
    }
  }

  // Gehaltener Arm greift in der Luft den nächsten Ring, sobald er in Reichweite kommt (nicht den eben losgelassenen)
  if (arm && !armDown && !p.ground && (!p.arm || p.arm.mode === 'punch')) { const ri = ringCandidate(s, room); if (ri >= 0 && ri !== p.ringLast) startSwing(s, room, ri); }

  if (p.arm && p.arm.mode === 'ring') { swing(s, room, inX, arm, jumpDown, solids); finishTick(s, room); return s; }

  const pulling = p.arm && p.arm.mode === 'pull';
  // Waagerechte Bewegung
  let ix = inX;
  if (p.lock > 0 && ix * p.lockDir > 0) ix = 0;
  const maxRun = pulling ? C.PULL_SPEED : p.gliding ? C.GLIDE_RUN : C.RUN;
  const target = Math.abs(ix) > 0.12 ? ix * maxRun : 0;
  if (p.ground) p.vx = toward(p.vx, target, (target === 0 || target * p.vx < 0 ? C.ACC_STOP : C.ACC_GROUND) * DT);
  else if (target !== 0) { const fast = Math.abs(p.vx) > maxRun && p.vx * target > 0; p.vx = toward(p.vx, target, (fast ? 6 : C.ACC_AIR) * DT); }
  else if (p.lock === 0) p.vx = toward(p.vx, 0, C.DRAG_AIR * DT);
  if (!pulling && p.lock === 0 && Math.abs(ix) > 0.2 && !(p.arm && p.arm.mode === 'punch')) p.face = Math.sign(ix);

  // Wandkontakt (nur an bewachsener Rinde, nur in der Luft)
  p.wall = 0;
  if (!p.ground) for (const d of [1, -1]) if (solids.some((b) => b.grip && hit(p.x - C.PW / 2 + d * 0.06, p.y + 0.15, C.PW, C.PH - 0.4, b))) { p.wall = d; break; }
  if (p.wall) { p.wallCoyote = C.WALL_COYOTE; p.wallLast = p.wall; } else if (p.wallCoyote > 0) p.wallCoyote--;

  // Springen
  if (p.ground) p.coyote = C.COYOTE; else if (p.coyote > 0) p.coyote--;
  if (p.buffer > 0) {
    if (p.ground && inY < -0.6 && !pulling && plats.some((q) => q.id === p.on)) { p.drop = 14; p.buffer = 0; p.ground = false; p.on = ''; p.coyote = 0; p.y -= 0.05; emit(s, 'drop'); }
    else if (p.ground || p.coyote > 0) { p.vy = C.JUMP; leave(p); p.jumping = true; p.buffer = 0; if (pulling) p.arm = null; emit(s, 'jump'); }
    else if (p.wall || p.wallCoyote > 0) {
      const d = p.wall || p.wallLast; p.vx = -d * C.WALL_X; p.vy = C.WALL_Y; p.face = -d; p.lock = C.WALL_LOCK; p.lockDir = d;
      leave(p); p.jumping = true; p.buffer = 0; p.air = 1; p.glideArmed = false; p.wallCoyote = 0; p.wall = 0; emit(s, 'walljump', { dir: d });
    } else if (jumpDown) {
      // Landung in den nächsten sechs Takten: Druck merken statt Luftsprung oder Gleiten
      const landingSoon = p.vy < 0 && groundNear(s, room, Math.max(0.45, -p.vy * 6 * DT + 0.5 * C.G_DOWN * 36 * DT * DT));
      if (!landingSoon) {
        if (p.air > 0) { p.air--; p.vy = C.AIR_JUMP; p.jumping = true; p.buffer = 0; p.coyote = 0; if (p.arm && p.arm.mode === 'pull') p.arm = null; emit(s, 'airjump'); }
        p.glideArmed = true;
      }
    }
  }
  if (jumpUp && p.jumping && p.vy > 4) { p.vy *= C.JUMP_CUT; p.jumping = false; }

  // Schwerkraft, Gleiten, Rutschen
  const wasGliding = p.gliding;
  p.vy = Math.max(-C.MAX_FALL, p.vy - (p.vy > 0 ? C.G_UP : C.G_DOWN) * DT);
  p.gliding = !p.ground && p.glideArmed && jump && p.vy < 0;
  p.sliding = !p.ground && !p.gliding && p.wall !== 0 && p.vy < 0 && inX * p.wall > 0.3;
  if (p.gliding) { p.vy = Math.max(p.vy, wasGliding ? -C.GLIDE_FALL : Math.min(-C.GLIDE_FALL, p.vy * 0.5)); if (p.vy < -C.GLIDE_FALL) p.vy = toward(p.vy, -C.GLIDE_FALL, 60 * DT); if (!wasGliding) emit(s, 'glide'); }
  if (p.sliding) p.vy = Math.max(p.vy, -C.SLIDE_FALL);

  // Bewegen und Kollision
  const fallSpeed = p.vy, wasGround = p.ground, py = p.y;
  const r = movePlayer(p, p.vx * DT, p.vy * DT, solids);
  if (r.hx) p.vx = 0;
  p.ground = false; p.on = '';
  if (r.hy < 0) { p.vy = 0; p.ground = true; p.on = r.floor.id; } else if (r.hy > 0) p.vy = 0;
  // Von oben auf Zweige und Plattformen
  if (p.drop === 0) for (const l of plats) {
    const lx = p.x - C.PW / 2;
    if (lx < l.x + l.w - EPS && lx + C.PW > l.x + EPS && py >= Math.min(l.py, l.y) - 0.02 && p.y <= l.y + EPS && p.vy <= Math.max(0, (l.y - l.py) / DT) + EPS) {
      const rise = l.y - p.y;
      if (rise > EPS) { const rr = movePlayer(p, 0, rise, solids); if (rr.hy > 0) continue; }
      p.y = l.y; p.vy = 0; p.ground = true; p.on = l.id;
    }
  }
  if (!p.ground && p.vy <= 0) { for (const b of solids) if (hit(p.x - C.PW / 2, p.y - 0.02, C.PW, C.PH, b) && b.y + b.h <= p.y + EPS) { p.ground = true; p.on = b.id; p.y = b.y + b.h; p.vy = 0; break; } }

  // Federpflanzen
  for (const f of room.feathers) {
    if (fallSpeed < 0 && py >= f.y - 0.02 && p.y <= f.y && p.x + C.PW / 2 > f.x && p.x - C.PW / 2 < f.x + f.w) {
      p.vy = jump ? C.BOUNCE_HIGH : C.BOUNCE; leave(p); p.jumping = false; p.air = 1; p.glideArmed = false; p.buffer = 0; if (p.arm && p.arm.mode === 'pull') p.arm = null; emit(s, 'bounce', { id: f.id, high: jump });
    }
  }
  if (p.ground) { if (!wasGround && fallSpeed < -6) emit(s, 'land', { v: -fallSpeed }); p.ringLast = -1; p.air = 1; p.glideArmed = false; p.gliding = false; p.sliding = false; p.jumping = false; p.wall = 0; p.wallCoyote = 0; p.lock = 0; }
  if (p.vy <= 0) p.jumping = false;

  if (p.arm) { if (p.arm.mode === 'punch') punch(s, room, arm); else if (p.arm.mode === 'pull') pull(s, room, arm); }
  finishTick(s, room);
  return s;
}

function leave(p) { p.ground = false; p.on = ''; p.coyote = 0; }

function punch(s, room, held) {
  const p = s.p, a = p.arm; a.t++;
  const sx = p.x, sy = p.y + C.SHOULDER;
  if (a.t <= C.PUNCH_OUT) a.len = C.PUNCH_REACH * Math.sin((a.t / C.PUNCH_OUT) * Math.PI / 2);
  else if (a.t > C.PUNCH_OUT + C.PUNCH_HOLD) a.len = Math.max(0, a.len - C.PUNCH_REACH / C.PUNCH_BACK);
  if (a.t > C.PUNCH_OUT + C.PUNCH_HOLD + C.PUNCH_BACK) { p.arm = null; return; }
  if (a.done || a.t > C.PUNCH_OUT + C.PUNCH_HOLD) return;
  const from = a.last || 0, steps = Math.max(1, Math.ceil((a.len - from) / 0.2));
  for (let k = 1; k <= steps; k++) {
    const d = from + ((a.len - from) * k) / steps, fx = sx + a.dx * d, fy = sy + a.dy * d;
    room.seeds.forEach((q, i) => { if (!s.got[i] && Math.hypot(q.x - fx, q.y - fy) < 0.6) collect(s, room, i); });
    const t = room.target;
    if (Math.hypot(t.x - fx, t.y - fy) < t.r + 0.2) { s.target.hits++; s.target.wobble = 1; a.done = true; a.len = d; a.t = C.PUNCH_OUT + 1; emit(s, 'hit', { x: fx, y: fy }); break; }
    const cb = crateBox(s, room);
    if (fx > cb.x - 0.2 && fx < cb.x + cb.w + 0.2 && fy > cb.y - 0.1 && fy < cb.y + cb.h + 0.2) {
      a.done = true; a.len = d; a.t = C.PUNCH_OUT + 1;
      const beside = a.dy === 0 && (p.x + C.PW / 2 <= cb.x + 0.05 || p.x - C.PW / 2 >= cb.x + cb.w - 0.05);
      if (held && beside) { p.arm = { mode: 'pull', moving: false }; p.face = cb.x + cb.w / 2 > p.x ? 1 : -1; emit(s, 'grab', { what: 'kiste' }); } else emit(s, 'knock', { x: fx, y: fy });
      break;
    }
    if (room.solids.some((b) => fx > b.x && fx < b.x + b.w && fy > b.y && fy < b.y + b.h)) { a.done = true; a.len = d; a.t = C.PUNCH_OUT + 1; emit(s, 'knock', { x: fx, y: fy }); break; }
  }
  if (p.arm && p.arm.mode === 'punch') p.arm.last = a.len;
}

// Kiste heranziehen, solange die Armtaste gehalten wird
function pull(s, room, held) {
  const p = s.p, cb = crateBox(s, room), left = cb.x > p.x;
  const gap = left ? cb.x - (p.x + C.PW / 2) : p.x - C.PW / 2 - (cb.x + cb.w);
  const level = p.y < cb.y + cb.h - 0.1 && p.y + C.PH > cb.y + 0.1;
  if (!held || !level || gap < -0.01 || gap > C.PULL_BREAK) { p.arm = null; emit(s, 'release'); return; }
  p.face = left ? 1 : -1;
  p.arm.moving = false;
  if (gap > C.PULL_GAP + 0.01) {
    const away = left ? -p.vx : p.vx, speed = Math.max(C.PULL_SPEED, away);
    const dx = (left ? -1 : 1) * Math.min(speed * DT, gap - C.PULL_GAP);
    const blockers = room.solids.concat([playerBox(p)]);
    const r = sweep(s.crate.x, s.crate.y, cb.w, cb.h, dx, 0, blockers);
    p.arm.moving = Math.abs(r.x - s.crate.x) > 1e-4; s.crate.x = r.x;
  }
}

function startSwing(s, room, i) {
  const p = s.p, r = room.rings[i], dx = p.x - r.x, dy = r.y - (p.y + C.SHOULDER);
  const th = Math.atan2(dx, dy), L = Math.hypot(dx, dy);
  const vt = p.vx * Math.cos(th) + p.vy * Math.sin(th);
  p.arm = { mode: 'ring', ring: i, th, L, w: clamp(vt, -C.SWING_MAX, C.SWING_MAX) / L };
  leave(p); p.jumping = false; p.gliding = false; p.sliding = false; p.glideArmed = false; p.air = 1; p.wall = 0; p.wallCoyote = 0; p.lock = 0; p.buffer = 0;
  p.face = r.x >= p.x ? 1 : -1;
  emit(s, 'grab', { what: 'ring', i });
}

function swing(s, room, inX, held, jumpDown, solids) {
  const p = s.p, a = p.arm, r = room.rings[a.ring];
  const release = (boost) => {
    const v = a.w * a.L;
    p.vx = v * Math.cos(a.th) * 1.08; p.vy = v * Math.sin(a.th) + (boost ? C.SWING_BOOST : 1.5);
    if (boost) p.vx += inX * 2;
    p.arm = null; p.ringCool = 18; p.ringLast = a.ring; p.air = 1; p.buffer = 0;
    emit(s, boost ? 'leap' : 'release');
  };
  if (jumpDown) return release(true);
  if (!held) return release(false);
  a.L = toward(a.L, clamp(a.L, C.ROPE_MIN, C.ROPE_MAX), 7 * DT);
  a.w += (-(C.SWING_G / a.L) * Math.sin(a.th) + ((inX * C.SWING_PUMP) / a.L) * Math.max(0.2, Math.cos(a.th))) * DT;
  a.w *= 0.995;
  a.w = clamp(a.w, -C.SWING_MAX / a.L, C.SWING_MAX / a.L);
  a.th += a.w * DT;
  if (Math.abs(a.th) > 2.2) { a.th = Math.sign(a.th) * 2.2; a.w *= -0.3; }
  const nx = r.x + a.L * Math.sin(a.th), ny = r.y - a.L * Math.cos(a.th) - C.SHOULDER;
  const ox = p.x, oy = p.y;
  const m = movePlayer(p, nx - p.x, ny - p.y, solids);
  p.vx = (p.x - ox) / DT; p.vy = (p.y - oy) / DT;
  if (m.hx || m.hy) { const dx = p.x - r.x, dy = r.y - (p.y + C.SHOULDER); a.th = Math.atan2(dx, dy); a.L = Math.hypot(dx, dy); a.w = 0; }
  if (Math.abs(inX) > 0.2) p.face = Math.sign(inX);
}

function finishTick(s, room) {
  const p = s.p;
  // Kiste fällt, wenn nichts darunter ist
  const cw = room.crate.w, ch = room.crate.h;
  s.crate.vy = Math.max(-C.MAX_FALL, s.crate.vy - C.G_DOWN * DT);
  const cr = sweep(s.crate.x, s.crate.y, cw, ch, 0, s.crate.vy * DT, room.solids.concat([playerBox(p)]));
  s.crate.y = cr.y; if (cr.hy) s.crate.vy = 0;
  if (s.crate.y < room.killY) { s.crate = { x: room.crate.x, y: room.crate.y, vy: 0 }; if (hit(p.x - C.PW / 2, p.y, C.PW, C.PH, crateBox(s, room))) { p.y = s.crate.y + ch; } emit(s, 'cratereset'); }
  // Klangsamen und Lichtpunkte
  room.seeds.forEach((q, i) => {
    if (s.got[i]) return;
    const dx = q.x - clamp(q.x, p.x - C.PW / 2, p.x + C.PW / 2), dy = q.y - clamp(q.y, p.y, p.y + C.PH);
    if (dx * dx + dy * dy < 0.45 * 0.45) collect(s, room, i);
  });
  room.checkpoints.forEach((c, i) => { if (i !== s.cp && p.ground && Math.abs(p.x - c.x) < 0.9 && Math.abs(p.y - c.y) < 0.3) { s.cp = i; emit(s, 'checkpoint', { i }); } });
  if (p.y < room.killY) { p.dead = C.RESPAWN; p.arm = null; p.vx = p.vy = 0; s.falls++; emit(s, 'fall'); }
}
