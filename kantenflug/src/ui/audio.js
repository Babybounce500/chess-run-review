// Töne nur bei Ereignissen. Das Schleifen klingt ausschließlich, solange gegrindet wird.
export function createAudio() {
  let ctx = null, master = null, noise = null, grindGain = null, on = true;
  try { on = localStorage.getItem('kf_ton') !== 'aus'; } catch (e) { /* privat */ }
  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function tone(freq, len, type = 'triangle', vol = 0.25, slide = 0, delay = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(master); o.start(t); o.stop(t + len + 0.02);
  }
  function hiss(len, freq, vol) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + len);
  }
  return {
    unlock, enabled: () => on,
    set(v) { on = v; try { localStorage.setItem('kf_ton', v ? 'an' : 'aus'); } catch (e) { /* nur jetzt */ } if (!v) this.grind(false); },
    play(type, e = {}) {
      if (!on || !ctx) return;
      if (type === 'pop' || type === 'lip' || type === 'vert') hiss(0.09, 1800, 0.5);
      else if (type === 'landed') { hiss(0.14, 500, 0.7); tone(110, 0.12, 'sine', 0.3, -50); }
      else if (type === 'trick') tone(520, 0.08, 'square', 0.08, 180);
      else if (type === 'bail') { hiss(0.4, 260, 0.9); tone(180, 0.35, 'sawtooth', 0.15, -120); }
      else if (type === 'commit') { const n = Math.min(5, e.mult || 1) + 1; for (let i = 0; i < n; i++) tone(440 * 2 ** (i * 3 / 12), 0.14, 'triangle', 0.18, 0, i * 0.06); }
      else if (type === 'letter' || type === 'goal' || type === 'lesson') { tone(660, 0.15, 'sine', 0.25); tone(990, 0.25, 'sine', 0.2, 0, 0.1); }
    },
    grind(active) {
      if (!ctx) return;
      if (active && on && !grindGain) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 2; g.gain.value = 0.18; s.connect(f).connect(g).connect(master); s.start(); grindGain = { s, g }; }
      else if ((!active || !on) && grindGain) { grindGain.s.stop(); grindGain.g.disconnect(); grindGain = null; }
    }
  };
}
