// Aufzeichnung für die Torwiederholung. Ohne Grafik und DOM: liest den Spielzustand nur und kopiert ihn.
import { sim } from './sim.js';
import { MATCH } from './config.js';

export const REPLAY = {
  rate: 30,                  // gespeicherte Bilder je Sekunde
  before: 4.2, after: 1.1,   // Ausschnitt rund um das Tor
  keep: 6.5,
  at: 4.0,                   // so lange nach dem Tor (Jubel) beginnt die Wiederholung von selbst
  // zwei Einstellungen: von der Seite die ganze Szene, hinter dem Tor der Abschluss noch langsamer
  angles: [{ cam: 'side', before: 3.8, speed: 0.65, label: 'Seitenkamera' }, { cam: 'goal', before: 1.8, speed: 0.45, label: 'Hintertorkamera' }]
};

// Spielminute wie auf der Uhr: 1 bis 6 bei zweimal drei Minuten
export function minuteOf(half, clock, len = MATCH.half) {
  const own = half > 2 ? Math.round(len / 3) : len, before = half > 2 ? 2 * len + (half - 3) * own : (half - 1) * len;
  return Math.floor((before + Math.min(clock, own - 0.01)) / 60) + 1;
}

export function createRecorder() {
  let frames = [], open = null, clips = [];
  const copy = (s) => sim.unpack(sim.pack(s));
  function finish() {
    const c = open; open = null; if (!c) return;
    c.frames = frames.filter((f) => f.t >= c.at - REPLAY.before - 0.05 && f.t <= c.at + REPLAY.after);
    if (c.frames.length > 4) clips.push(c);
  }
  return {
    reset() { frames = []; open = null; clips = []; },
    record(s) {
      if (!s || s.ph === 'pens' || s.ph === 'over' && !open) return;
      const last = frames[frames.length - 1];
      if (last && s.t - last.t < 1 / REPLAY.rate - 0.001) { if (open && (s.ph !== 'goal' || s.t >= open.at + REPLAY.after)) finish(); return; }
      const f = copy(s); if (!f) return;
      frames.push(f); while (frames.length && s.t - frames[0].t > REPLAY.keep) frames.shift();
      if (open && (s.ph !== 'goal' || s.t >= open.at + REPLAY.after)) finish();
    },
    // e = Tor-Ereignis (k = letzter Schütze, s = Mannschaft, p = 1 bei Eigentor)
    goal(e, s) {
      finish();
      open = { at: e.t, team: e.s, who: e.k, own: !!e.p, half: s.half, minute: minuteOf(s.half, s.clock, s.len), score: s.sc.slice(), side: Math.sign(e.x) || 1, id: e.id, frames: [] };
    },
    flush: finish,
    clips: () => clips,
    pending: () => !!open
  };
}

// Zwischenbild zum Zeitpunkt t
export function frameAt(clip, t) {
  const f = clip.frames; let i = 0; while (i < f.length - 2 && f[i + 1].t <= t) i++;
  const a = f[i], b = f[i + 1] || a, q = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 1;
  return sim.lerp(a, b, q);
}

// Abspielen: eine oder mehrere Szenen, jede aus beiden Blickwinkeln
export function createPlayer() {
  let list = [], n = 0, a = 0, t = 0, age = 0, fresh = false;
  const start = () => { const c = list[n]; t = Math.max(c.frames[0].t, c.at - REPLAY.angles[a].before); fresh = true; };
  return {
    play(clips) { list = clips.filter((c) => c.frames.length > 4); n = 0; a = 0; age = 0; if (list.length) start(); return list.length > 0; },
    active: () => n < list.length,
    age: () => age,
    stop() { list = []; n = 0; },
    // Rückgabe: { state, clip, cam, label, cut, index, count, dt } oder null am Ende
    step(dt) {
      if (n >= list.length) return null;
      const clip = list[n], angle = REPLAY.angles[a], end = Math.min(clip.frames[clip.frames.length - 1].t, clip.at + REPLAY.after);
      const out = { state: frameAt(clip, t), clip, cam: angle.cam, label: angle.label, cut: fresh, index: n, count: list.length, dt: dt * angle.speed };
      fresh = false; age += dt; t += dt * angle.speed;
      if (t >= end) { a++; if (a >= REPLAY.angles.length) { a = 0; n++; } if (n < list.length) start(); }
      return out;
    }
  };
}
