// Alle Töne entstehen im Browser (keine Dateien). Nur bei Ereignissen; Motorton abschaltbar und ab Werk AUS.
export function createAudio(prefix = 'lightgrid_') {
  let ctx = null, master = null, noise = null, motor = null, on = true, engineOn = false;
  try { on = localStorage.getItem(prefix + 'sound') !== '0'; engineOn = localStorage.getItem(prefix + 'engine') === '1'; } catch (e) { /* ok */ }
  const log = [];
  function ready() {
    if (!on) return false;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain(); master.gain.value = 0.45; master.connect(ctx.destination);
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    } catch (e) { return false; }
  }
  function env(node, t, peak, attack, decay) { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay); node.connect(g); g.connect(master); }
  function tone(f0, f1, peak, dur, type = 'sine', delay = 0) { const t = ctx.currentTime + delay, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); env(o, t, peak, 0.006, dur); o.start(t); o.stop(t + dur + 0.05); }
  function hiss(freq, q, peak, dur, type = 'bandpass', delay = 0) { const t = ctx.currentTime + delay, s = ctx.createBufferSource(); s.buffer = noise; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; s.connect(f); env(f, t, peak, 0.01, dur); s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.06); }
  const SOUNDS = {
    ui: () => tone(660, 880, 0.1, 0.07, 'triangle'),
    tick: () => tone(660, 660, 0.14, 0.1, 'square'),
    go: () => tone(1320, 1320, 0.18, 0.35, 'square'),
    boost: () => { tone(180, 720, 0.11, 0.35, 'sawtooth'); hiss(1500, 0.8, 0.12, 0.35); },
    drift: () => hiss(2300, 6, 0.09, 0.25),
    driftboost: () => tone(420, 980, 0.1, 0.2, 'triangle'),
    wall: () => { tone(120, 45, 0.35, 0.18); hiss(900, 0.7, 0.22, 0.14); },
    bump: () => tone(160, 70, 0.22, 0.12, 'triangle'),
    trail: () => tone(880, 1180, 0.05, 0.1, 'sine'),
    zap: () => { tone(900, 90, 0.24, 0.3, 'sawtooth'); hiss(3200, 1.2, 0.16, 0.22); },
    wipe: () => { tone(500, 40, 0.28, 0.6, 'square'); hiss(1800, 0.5, 0.2, 0.55); },
    pickup: () => tone(980, 1580, 0.1, 0.12, 'sine'),
    pad: () => tone(330, 1100, 0.12, 0.22, 'triangle'),
    land: () => hiss(300, 1, 0.18, 0.1),
    lap: () => { tone(784, 784, 0.12, 0.1, 'triangle'); tone(1047, 1047, 0.12, 0.18, 'triangle', 0.1); },
    good: () => { tone(523, 523, 0.14, 0.12, 'triangle'); tone(659, 659, 0.14, 0.12, 'triangle', 0.1); tone(784, 784, 0.16, 0.24, 'triangle', 0.2); },
    bad: () => { tone(330, 300, 0.14, 0.2, 'sawtooth'); tone(247, 200, 0.14, 0.35, 'sawtooth', 0.18); },
    talk: () => tone(520, 600, 0.05, 0.05, 'sine')
  };
  function stopEngine() { if (!motor) return; const m = motor; motor = null; try { m.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04); m.a.stop(ctx.currentTime + 0.25); m.b.stop(ctx.currentTime + 0.25); } catch (e) { /* ok */ } }
  return {
    play(name) { if (!SOUNDS[name] || !ready()) return; log.push(name); if (log.length > 80) log.shift(); try { SOUNDS[name](); } catch (e) { /* ohne Ton weiter */ } },
    // level: null = stumm, sonst 0..1
    engine(level) {
      if (level === null || !on || !engineOn || !ready()) return stopEngine();
      if (!motor) {
        const gain = ctx.createGain(), filter = ctx.createBiquadFilter(), a = ctx.createOscillator(), b = ctx.createOscillator();
        filter.type = 'lowpass'; filter.frequency.value = 500; gain.gain.value = 0.0001; a.type = 'triangle'; b.type = 'sine'; a.connect(filter); b.connect(filter); filter.connect(gain); gain.connect(master); a.start(); b.start();
        motor = { gain, filter, a, b };
      }
      const f = 60 + level * 150, t = ctx.currentTime;
      motor.a.frequency.setTargetAtTime(f, t, 0.06); motor.b.frequency.setTargetAtTime(f * 1.503, t, 0.06);
      motor.filter.frequency.setTargetAtTime(300 + level * 600, t, 0.08); motor.gain.gain.setTargetAtTime(0.02 + level * 0.025, t, 0.08);
    },
    engineRunning: () => !!motor,
    engineEnabled: () => engineOn,
    toggleEngine() { engineOn = !engineOn; try { localStorage.setItem(prefix + 'engine', engineOn ? '1' : '0'); } catch (e) { /* ok */ } if (!engineOn) stopEngine(); return engineOn; },
    enabled: () => on,
    toggle() { on = !on; try { localStorage.setItem(prefix + 'sound', on ? '1' : '0'); } catch (e) { /* ok */ } if (!on) stopEngine(); if (ctx) master.gain.value = on ? 0.45 : 0; return on; },
    log, unlock: ready,
    vibrate(ms) { if (on && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* ok */ } } }
  };
}
