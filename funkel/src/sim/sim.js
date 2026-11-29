// Spiellogik ohne Browser: fester Takt (60 pro Sekunde), gleiche Eingaben ergeben immer denselben Ablauf.
// Eingabe: { x: -1..1, y: -1..1 (oben positiv), jump: bool, arm: bool }
// Ein Level sind reine Daten (src/sim/levels/), der Spielzustand ist reines JSON.
import { ROOM } from './levels/l1-lichtung.js';
import { foeAt } from './foes.js';
export { foeAt };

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
  PUNCH_MISS: 14, PUNCH_BUFFER: 8,                      // nach einem Schlag ins Leere kurz Pause; ein zu früher Druck wird gemerkt
  RING_REACH: 5.2, ROPE_MIN: 1.6, ROPE_MAX: 3.4, SWING_G: 30, SWING_PUMP: 13, SWING_MAX: 13.5, SWING_BOOST: 8.5,
  PULL_SPEED: 3.4, PULL_GAP: 0.85, PULL_BREAK: 5.2,
  HURT_SAFE: 90, HURT_X: 6.5, HURT_Y: 9, HURT_LOCK: 14, // Treffer: Rückstoß und Schutzzeit
  STOMP: 11, STOMP_HIGH: 15,
  WIND_UP: 45, WIND_BRAKE: 70,                          // Aufwind: so schnell kommt der Schirm auf Steigtempo bzw. fängt einen Fall ab
  RESPAWN: 36
};
const EPS = 1e-6;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const toward = (v, t, d) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));

// Pendelnde Plattform. bob: zusätzliches Auf und Ab (schwankende Äste), offset: versetzter Beginn
export function moverAt(m, tick) {
  const t = (tick + (m.offset || 0)) % m.period, s = (1 - Math.cos((2 * Math.PI * t) / m.period)) / 2;
  const bob = m.bob ? m.bob * Math.sin((4 * Math.PI * t) / m.period) : 0;
  return { x: m.x0 + (m.x1 - m.x0) * s, y: m.y0 + (m.y1 - m.y0) * s + bob, w: m.w };
}
export const maxLight = (room) => room.light || 3;
export const windAt = (room, p) => (room.winds || []).find((w) => p.x > w.x && p.x < w.x + w.w && p.y + C.PH / 2 > w.y && p.y + C.PH / 2 < w.y + w.h) || null;

export function createGame(room = ROOM) {
  const cp = room.checkpoints[0];
  return {
    room: room.name, tick: 0, time: 0, started: false, finished: false, finishTime: 0,
    cp: 0, got: room.seeds.map(() => false), count: 0, gold: 0, falls: 0, assisted: false,
    light: maxLight(room), hits: 0, downs: 0,
    p: freshPlayer(cp),
    crate: room.crate ? homeCrate(room) : null,
    target: { hits: 0, wobble: 0 },
    foes: (room.foes || []).map(() => 0),                 // 0 = unterwegs, sonst der Takt, in dem er vertrieben wurde
    stations: (room.stations || []).map((st) => ({ n: st.need.map(() => 0), done: false })),
    prev: { jump: false, arm: false },
    events: []
  };
}
function freshPlayer(at) {
  return {
    x: at.x, y: at.y, vx: 0, vy: 0, face: 1, ground: true, on: '', coyote: 0, buffer: 0, air: 1, jumping: false, glideArmed: false, gliding: false,
    wall: 0, wallCoyote: 0, wallLast: 0, lock: 0, lockDir: 0, sliding: false, arm: null, ringCool: 0, ringLast: -1, drop: 0, dead: 0,
    inv: 0, armCool: 0, armBuf: 0, pulled: 0, lift: 0
  };
}

const hit = (x, y, w, h, b) => x < b.x + b.w - EPS && x + w > b.x + EPS && y < b.y + b.h - EPS && y + h > b.y + EPS;
export const playerBox = (p) => ({ x: p.x - C.PW / 2, y: p.y, w: C.PW, h: C.PH });
export const crateBox = (s, room = ROOM) => ({ id: 'kiste', x: s.crate.x, y: s.crate.y, w: room.crate.w, h: room.crate.h });
const solidsFor = (s, room) => (s.crate ? room.solids.concat([crateBox(s, room)]) : room.solids);
const homeCrate = (room) => ({ x: room.crate.x, y: room.crate.y, vy: 0 });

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

// Geschafft ist ein Level mit allen Klangsamen; die Verstecke sind Zugabe
function collect(s, room, i) {
  if (s.got[i]) return;
  s.got[i] = true; s.count++; const g = !!room.seeds[i].gold; if (g) s.gold++;
  emit(s, g ? 'secret' : 'seed', { i, n: s.count });
  if (!s.finished && room.seeds.every((q, k) => q.gold || s.got[k])) { s.finished = true; s.finishTime = s.time; emit(s, 'finish', { time: s.time }); }
}

// Nächstes Ziel: erst die Klangsamen, danach die Verstecke. Mit "from" der nächstgelegene, sonst der erste im Level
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
  s.light = maxLight(room); s.p.inv = C.HURT_SAFE;
  if (s.crate && (resetCrate || hit(at.x - C.PW / 2, at.y, C.PW, C.PH, crateBox(s, room)))) s.crate = homeCrate(room);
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
  if (p.inv > 0) p.inv--;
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

  // Arm: neuer Griff oder Schlag. Der Ring geht immer; ein Schlag erst, wenn der Arm wieder frei ist.
  if (p.armCool > 0) p.armCool--;
  if (armDown) {
    const ri = p.arm ? -1 : ringCandidate(s, room);
    if (ri >= 0) { startSwing(s, room, ri); p.armBuf = 0; } else p.armBuf = C.PUNCH_BUFFER + 1;
  }
  if (p.armBuf > 0) {
    p.armBuf--;
    if (!p.arm && p.armCool === 0) {
      if (Math.abs(inX) > 0.3) p.face = Math.sign(inX);
      let dx = p.face, dy = 0;
      if (inY > 0.5) { if (Math.abs(inX) > 0.3) { dx = p.face * Math.SQRT1_2; dy = Math.SQRT1_2; } else { dx = 0; dy = 1; } }
      p.arm = { mode: 'punch', t: 0, dx, dy, len: 0, done: false };
      p.armBuf = 0; emit(s, 'punch');
    }
  }

  // Gehaltener Arm greift in der Luft den nächsten Ring, sobald er in Reichweite kommt (nicht den eben losgelassenen)
  if (arm && !armDown && !p.ground && (!p.arm || p.arm.mode === 'punch')) { const ri = ringCandidate(s, room); if (ri >= 0 && ri !== p.ringLast) startSwing(s, room, ri); }

  if (p.arm && p.arm.mode === 'ring') {
    const from = p.y; p.lift = 0;
    swing(s, room, inX, arm, jumpDown, solids); touchFoes(s, room, from, p.vy, jump); finishTick(s, room);
    return s;
  }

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

  // Schwerkraft, Gleiten, Rutschen. Im Aufwind trägt der offene Schirm nach oben.
  const wasGliding = p.gliding, before = p.vy, wind = windAt(room, p);
  p.vy = Math.max(-C.MAX_FALL, p.vy - (p.vy > 0 ? C.G_UP : C.G_DOWN) * DT);
  const rising = !!wind && p.vy <= wind.lift + 0.5;
  p.gliding = !p.ground && p.glideArmed && jump && (p.vy < 0 || rising);
  p.sliding = !p.ground && !p.gliding && p.wall !== 0 && p.vy < 0 && inX * p.wall > 0.3;
  if (p.gliding && wind) { p.vy = toward(before, wind.lift, (before < 0 ? C.WIND_BRAKE : C.WIND_UP) * DT); p.jumping = false; }
  else if (p.gliding) {
    p.vy = Math.max(p.vy, wasGliding && before <= 0 ? -C.GLIDE_FALL : Math.min(-C.GLIDE_FALL, p.vy * 0.5));
    if (p.vy < -C.GLIDE_FALL) p.vy = toward(p.vy, -C.GLIDE_FALL, 60 * DT);
  }
  if (p.gliding && !wasGliding) emit(s, 'glide');
  // Wer sich vom Aufwind ein gutes Stück tragen lässt, löst "updraft" aus (Übungsstation)
  if (p.gliding && wind && p.vy > 0) { const had = p.lift; p.lift += p.vy * DT; if (had < 2 && p.lift >= 2) emit(s, 'updraft', { id: wind.id }); }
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

  // Federpflanzen und Federpilze
  for (const f of room.feathers) {
    if (fallSpeed < 0 && py >= f.y - 0.02 && p.y <= f.y && p.x + C.PW / 2 > f.x && p.x - C.PW / 2 < f.x + f.w) {
      p.vy = jump ? C.BOUNCE_HIGH : C.BOUNCE; leave(p); p.jumping = false; p.air = 1; p.glideArmed = false; p.gliding = false; p.buffer = 0; if (p.arm && p.arm.mode === 'pull') p.arm = null; emit(s, 'bounce', { id: f.id, high: jump });
    }
  }
  if (p.ground) { if (!wasGround && fallSpeed < -6) emit(s, 'land', { v: -fallSpeed }); p.ringLast = -1; p.lift = 0; p.air = 1; p.glideArmed = false; p.gliding = false; p.sliding = false; p.jumping = false; p.wall = 0; p.wallCoyote = 0; p.lock = 0; }
  if (p.vy <= 0) p.jumping = false;

  if (p.arm) { if (p.arm.mode === 'punch') punch(s, room, arm); else if (p.arm.mode === 'pull') pull(s, room, arm); }
  touchFoes(s, room, py, fallSpeed, jump);
  finishTick(s, room);
  return s;
}

function leave(p) { p.ground = false; p.on = ''; p.coyote = 0; }

function punch(s, room, held) {
  const p = s.p, a = p.arm; a.t++;
  const sx = p.x, sy = p.y + C.SHOULDER;
  if (a.t <= C.PUNCH_OUT) a.len = C.PUNCH_REACH * Math.sin((a.t / C.PUNCH_OUT) * Math.PI / 2);
  else if (a.t > C.PUNCH_OUT + C.PUNCH_HOLD) a.len = Math.max(0, a.len - C.PUNCH_REACH / C.PUNCH_BACK);
  if (a.t > C.PUNCH_OUT + C.PUNCH_HOLD + C.PUNCH_BACK) { p.arm = null; if (!a.done || a.miss) p.armCool = C.PUNCH_MISS; return; }
  if (a.done || a.t > C.PUNCH_OUT + C.PUNCH_HOLD) return;
  const from = a.last || 0, steps = Math.max(1, Math.ceil((a.len - from) / 0.2));
  const stop = (d) => { a.done = true; a.len = d; a.t = C.PUNCH_OUT + 1; };
  for (let k = 1; k <= steps; k++) {
    const d = from + ((a.len - from) * k) / steps, fx = sx + a.dx * d, fy = sy + a.dy * d;
    room.seeds.forEach((q, i) => { if (!s.got[i] && Math.hypot(q.x - fx, q.y - fy) < 0.6) collect(s, room, i); });
    const fi = foeHit(s, room, fx - 0.2, fy - 0.3, 0.4, 0.6);
    if (fi >= 0) {
      stop(d);
      // An ausgefahrenen Stacheln prallt der Arm ab
      if (foeAt(room.foes[fi], s.tick).spiky) { a.miss = true; p.vx = -p.face * 4; emit(s, 'clank', { x: fx, y: fy, i: fi }); } else defeat(s, fi, 'punch', fx, fy);
      break;
    }
    const t = room.target;
    if (t && Math.hypot(t.x - fx, t.y - fy) < t.r + 0.2) { s.target.hits++; s.target.wobble = 1; stop(d); emit(s, 'hit', { x: fx, y: fy }); break; }
    const cb = s.crate && crateBox(s, room);
    if (cb && fx > cb.x - 0.2 && fx < cb.x + cb.w + 0.2 && fy > cb.y - 0.1 && fy < cb.y + cb.h + 0.2) {
      stop(d);
      const beside = a.dy === 0 && (p.x + C.PW / 2 <= cb.x + 0.05 || p.x - C.PW / 2 >= cb.x + cb.w - 0.05);
      if (held && beside) { p.pulled = 0; p.arm = { mode: 'pull', moving: false }; p.face = cb.x + cb.w / 2 > p.x ? 1 : -1; emit(s, 'grab', { what: 'kiste' }); } else emit(s, 'knock', { x: fx, y: fy });
      break;
    }
    if (room.solids.some((b) => fx > b.x && fx < b.x + b.w && fy > b.y && fy < b.y + b.h)) { stop(d); emit(s, 'knock', { x: fx, y: fy }); break; }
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
    const moved = Math.abs(r.x - s.crate.x);
    p.arm.moving = moved > 1e-4; s.crate.x = r.x;
    if (moved > 0 && p.pulled < 2) { p.pulled += moved; if (p.pulled >= 2) emit(s, 'pulled'); }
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
  if (s.crate) {
    const cw = room.crate.w, ch = room.crate.h;
    s.crate.vy = Math.max(-C.MAX_FALL, s.crate.vy - C.G_DOWN * DT);
    const cr = sweep(s.crate.x, s.crate.y, cw, ch, 0, s.crate.vy * DT, room.solids.concat([playerBox(p)]));
    s.crate.y = cr.y; if (cr.hy) s.crate.vy = 0;
    if (s.crate.y < room.killY) { s.crate = homeCrate(room); if (hit(p.x - C.PW / 2, p.y, C.PW, C.PH, crateBox(s, room))) { p.y = s.crate.y + ch; } emit(s, 'cratereset'); }
  }
  // Klangsamen und Lichtpunkte (ein Lichtpunkt füllt auch das Laternenlicht wieder auf)
  if (!p.dead) room.seeds.forEach((q, i) => {
    if (s.got[i]) return;
    const dx = q.x - clamp(q.x, p.x - C.PW / 2, p.x + C.PW / 2), dy = q.y - clamp(q.y, p.y, p.y + C.PH);
    if (dx * dx + dy * dy < 0.45 * 0.45) collect(s, room, i);
  });
  room.checkpoints.forEach((c, i) => {
    if (!p.ground || p.dead || Math.abs(p.x - c.x) >= 0.9 || Math.abs(p.y - c.y) >= 0.3) return;
    const full = maxLight(room);
    if (i !== s.cp) { s.cp = i; s.light = full; emit(s, 'checkpoint', { i }); } else if (s.light < full) { s.light = full; emit(s, 'heal'); }
  });
  if (p.y < room.killY && !p.dead) { p.dead = C.RESPAWN; p.arm = null; p.vx = p.vy = 0; s.falls++; emit(s, 'fall'); }
  stations(s, room);
}

// Gegner: von oben drauf vertreibt sie (außer mit Stacheln), jede andere Berührung kostet ein Licht
function foeHit(s, room, x, y, w, h) {
  for (let i = 0; i < s.foes.length; i++) if (!s.foes[i] && hit(x, y, w, h, foeAt(room.foes[i], s.tick))) return i;
  return -1;
}
function defeat(s, i, how, x, y) { s.foes[i] = s.tick; emit(s, 'defeat', { i, how, x, y }); }
function touchFoes(s, room, py, fallSpeed, jump) {
  const p = s.p;
  if (p.dead || !s.foes.length) return;
  const i = foeHit(s, room, p.x - C.PW / 2 + 0.06, p.y, C.PW - 0.12, C.PH - 0.1);
  if (i < 0) return;
  const f = foeAt(room.foes[i], s.tick), top = f.y + f.h;
  // "Von oben": die Füße waren eben noch über der oberen Hälfte und Funkel fällt
  const above = py >= top - 0.45 && Math.min(fallSpeed, p.vy) <= 0.5;
  if (above && !f.spiky && !(p.arm && p.arm.mode === 'ring')) {
    defeat(s, i, 'stomp', f.x + f.w / 2, top);
    p.vy = jump ? C.STOMP_HIGH : C.STOMP; leave(p); p.jumping = false; p.air = 1; p.glideArmed = false; p.gliding = false; p.buffer = 0;
    return;
  }
  if (p.inv > 0) return;
  const dir = p.x >= f.x + f.w / 2 ? 1 : -1;
  s.light--; s.hits++; p.inv = C.HURT_SAFE; p.vx = dir * C.HURT_X; p.vy = C.HURT_Y; p.arm = null; leave(p); p.jumping = false; p.gliding = false; p.glideArmed = false; p.air = 1; p.lock = C.HURT_LOCK; p.lockDir = -dir; p.buffer = 0; p.armBuf = 0;
  emit(s, 'hurt', { i, light: s.light });
  if (s.light <= 0) { p.dead = C.RESPAWN; p.vx = p.vy = 0; s.downs++; emit(s, 'down'); }
}

// Übungsstationen: zählen mit, was an Ort und Stelle wirklich getan wurde
function stations(s, room) {
  const p = s.p;
  (room.stations || []).forEach((st, k) => {
    const q = s.stations[k];
    const [x0, x1] = st.zone || [st.x0, st.x1];
    if (q.done || p.x < x0 || p.x >= x1 || p.y < st.y0 - 1 || p.y >= st.y1 + 3) return;
    st.need.forEach((need, j) => { for (const e of s.events) if (e.type === need.event && (!need.key || e[need.key] === need.value) && q.n[j] < need.n) q.n[j]++; });
    if (st.need.every((need, j) => q.n[j] >= need.n)) { q.done = true; emit(s, 'station', { i: k }); }
  });
}
