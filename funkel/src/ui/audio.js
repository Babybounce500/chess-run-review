// Alle Töne werden im Browser erzeugt (keine Dateien). Es gibt nur kurze Töne zu Ereignissen, nie Dauerklang.
export function createAudio() {
  let ctx = null, master = null, noise = null, on = true;
  try { on = localStorage.getItem('funkel_sound') !== '0'; } catch (e) { /* ohne Speicher: Ton an */ }
  const log = [];
  function ready() {
    if (!on) return false;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain(); master.gain.value = 0.6; master.connect(ctx.destination);
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    } catch (e) { return false; }
  }
  function env(node, t, peak, attack, decay) { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay); node.connect(g); g.connect(master); }
  function tone(f0, f1, peak, dur, type = 'sine', delay = 0) { const t = ctx.currentTime + delay, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); env(o, t, peak, 0.006, dur); o.start(t); o.stop(t + dur + 0.05); }
  function hiss(freq, q, peak, dur, delay = 0) { const t = ctx.currentTime + delay, s = ctx.createBufferSource(); s.buffer = noise; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; s.connect(f); env(f, t, peak, 0.008, dur); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.06); }
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];   // Fünftonleiter: die Samen klingen zusammen
  const SOUNDS = {
    jump: () => tone(300, 620, 0.16, 0.12, 'triangle'),
    airjump: () => { tone(480, 940, 0.14, 0.13, 'triangle'); tone(960, 1500, 0.06, 0.1, 'sine', 0.03); },
    walljump: () => { tone(260, 560, 0.18, 0.11, 'square'); hiss(900, 1, 0.12, 0.06); },
    glide: () => hiss(1400, 0.7, 0.13, 0.3),
    land: (v = 10) => { tone(150, 70, Math.min(0.28, v / 70), 0.09); hiss(420, 1, 0.08, 0.05); },
    bounce: () => { tone(180, 760, 0.3, 0.26, 'triangle'); tone(360, 1500, 0.08, 0.22, 'sine', 0.03); },
    punch: () => tone(210, 700, 0.12, 0.1, 'sawtooth'),
    knock: () => { tone(190, 100, 0.2, 0.08, 'square'); hiss(1200, 1, 0.12, 0.04); },
    hit: () => { [392, 587, 784].forEach((f, i) => tone(f, f * 0.98, 0.2 / (i + 1), 0.5, 'triangle')); hiss(2200, 2, 0.14, 0.05); },
    grab: () => { tone(620, 300, 0.2, 0.07, 'square'); tone(880, 880, 0.08, 0.1, 'triangle', 0.05); },
    release: () => tone(420, 250, 0.08, 0.07, 'triangle'),
    leap: () => tone(350, 900, 0.18, 0.16, 'triangle'),
    seed: (n = 0) => { const f = SCALE[n % SCALE.length]; tone(f, f, 0.2, 0.22, 'triangle'); tone(f * 2, f * 2, 0.06, 0.16, 'sine', 0.04); },
    secret: () => [659, 784, 988, 1319, 1568].forEach((f, i) => tone(f, f, 0.16, 0.34, 'triangle', i * 0.08)),
    finish: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.18, 0.3, 'triangle', i * 0.13)),
    checkpoint: () => { tone(784, 784, 0.14, 0.18, 'sine'); tone(1175, 1175, 0.12, 0.3, 'sine', 0.1); },
    fall: () => tone(520, 90, 0.2, 0.5, 'sawtooth'),
    respawn: () => tone(260, 780, 0.14, 0.3, 'sine'),
    drop: () => tone(300, 180, 0.08, 0.08, 'triangle'),
    defeat: () => { tone(520, 1200, 0.2, 0.14, 'square'); hiss(1800, 1, 0.12, 0.08); },
    clank: () => { tone(1400, 1300, 0.12, 0.09, 'square'); tone(2100, 2000, 0.07, 0.12, 'triangle'); },
    hurt: () => { tone(330, 150, 0.24, 0.22, 'sawtooth'); hiss(500, 1, 0.14, 0.1); },
    down: () => [392, 311, 233].forEach((f, i) => tone(f, f * 0.97, 0.16, 0.22, 'triangle', i * 0.16)),
    heal: () => tone(600, 1200, 0.1, 0.2, 'sine'),
    station: () => [784, 988, 1319].forEach((f, i) => tone(f, f, 0.15, 0.24, 'triangle', i * 0.09)),
    updraft: () => hiss(700, 0.6, 0.16, 0.6),
    ui: () => tone(660, 880, 0.12, 0.07, 'triangle')
  };
  return {
    play(name, arg) { if (!SOUNDS[name] || !ready()) return; log.push(name); if (log.length > 60) log.shift(); try { SOUNDS[name](arg); } catch (e) { /* ohne Ton weiter */ } },
    set(v) { on = !!v; try { localStorage.setItem('funkel_sound', on ? '1' : '0'); } catch (e) { /* ok */ } if (ctx) master.gain.value = on ? 0.6 : 0; if (on) ready(); },
    enabled: () => on, log, unlock: ready
  };
}
