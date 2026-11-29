// Kleine selbst erzeugte Töne. Es klingt nur, wenn etwas passiert – kein Dauergeräusch.
let ac = null, out = null, noiseBuf = null;
export const sound = { on: true, blub: true, count: 0 };

export function unlock() {
  try {
    if (!ac) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      ac = new C(); out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
  } catch (e) { ac = null; }
}
// Ton mit Verlauf: Frequenz f -> f2, Beginn nach t Sekunden, Dauer d
function tone(f, d, { t = 0, f2 = f, type = 'sine', v = 0.2, vib = 0 } = {}) {
  const s = ac.currentTime + t, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), s + d);
  g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(v, s + Math.min(0.02, d / 3)); g.gain.exponentialRampToValueAtTime(0.0001, s + d);
  if (vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = vib; lg.gain.value = f * 0.04; l.connect(lg).connect(o.frequency); l.start(s); l.stop(s + d); }
  o.connect(g).connect(out); o.start(s); o.stop(s + d + 0.02);
}
function noise(d, { t = 0, f = 1200, f2 = f, q = 1, v = 0.2, type = 'bandpass' } = {}) {
  const s = ac.currentTime + t, src = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noiseBuf; src.loop = true; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, s); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f2), s + d);
  g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(v, s + Math.min(0.02, d / 3)); g.gain.exponentialRampToValueAtTime(0.0001, s + d);
  src.connect(fl).connect(g).connect(out); src.start(s, Math.random() * 0.5); src.stop(s + d + 0.02);
}
// Eigene kleine Kazoo-Melodie
const kazoo = (v, notes) => notes.forEach(([n, at, d]) => { const f = 220 * 2 ** (n / 12); tone(f, d, { t: at, type: 'sawtooth', v, vib: 7 }); tone(f * 2.01, d, { t: at, type: 'square', v: v * 0.25, vib: 9 }); });
const MELODY = [[7, 0, 0.35], [12, 0.38, 0.22], [10, 0.62, 0.22], [14, 0.86, 0.5], [9, 1.42, 0.22], [10, 1.66, 0.22], [5, 1.9, 0.35], [8, 2.3, 0.22], [7, 2.55, 0.8]];

const SOUNDS = {
  pfanne: () => { tone(620, 0.5, { type: 'triangle', v: 0.16 }); tone(1480, 0.35, { v: 0.07 }); },
  amboss: () => { noise(0.04, { f: 4000, q: 8, v: 0.35 }); tone(1900, 0.35, { v: 0.1 }); tone(2850, 0.25, { v: 0.05 }); },
  blasebalg: () => { noise(0.45, { f: 300, f2: 900, q: 0.8, v: 0.3 }); },
  polieren: () => { for (let i = 0; i < 4; i++) tone(1100 + i * 90, 0.09, { t: i * 0.13, f2: 1600 + i * 90, type: 'triangle', v: 0.06 }); },
  stempel: () => { tone(150, 0.18, { f2: 55, v: 0.4 }); noise(0.07, { f: 900, v: 0.25 }); },
  klinge: () => { noise(0.05, { f: 5200, q: 10, v: 0.3 }); tone(2400, 0.22, { f2: 2100, type: 'triangle', v: 0.09 }); },
  hieb: () => { noise(0.16, { f: 700, f2: 2600, q: 2, v: 0.16 }); },
  treffer: () => { tone(190, 0.14, { f2: 80, type: 'square', v: 0.12 }); noise(0.08, { f: 600, v: 0.2 }); },
  gelernt: () => { tone(700, 0.1, { v: 0.1 }); tone(930, 0.1, { t: 0.09, v: 0.1 }); tone(1240, 0.2, { t: 0.18, v: 0.1 }); },
  schritt: () => { noise(0.07, { f: 300, v: 0.14 }); noise(0.07, { t: 0.18, f: 260, v: 0.12 }); },
  tuer: () => { tone(130, 0.5, { f2: 190, type: 'sawtooth', v: 0.07, vib: 14 }); noise(0.12, { t: 0.45, f: 200, v: 0.25 }); },
  nehmen: () => { tone(520, 0.1, { v: 0.16 }); tone(780, 0.14, { t: 0.08, v: 0.16 }); },
  quietsch: () => { tone(900, 0.18, { f2: 1750, type: 'triangle', v: 0.13, vib: 30 }); tone(1500, 0.22, { t: 0.2, f2: 700, type: 'triangle', v: 0.13, vib: 25 }); },
  plumps: () => { tone(220, 0.22, { f2: 60, v: 0.35 }); noise(0.15, { f: 250, v: 0.2 }); },
  platsch: () => { noise(0.45, { f: 1800, f2: 300, v: 0.3 }); tone(500, 0.12, { t: 0.05, f2: 200, v: 0.12 }); },
  basteln: () => { for (let i = 0; i < 4; i++) noise(0.05, { t: i * 0.11, f: 2500, q: 4, v: 0.18 }); tone(660, 0.18, { t: 0.5, v: 0.14 }); },
  zisch: () => { noise(0.7, { f: 6000, f2: 2000, v: 0.2, type: 'highpass' }); },
  schloss: () => { noise(0.04, { f: 3000, q: 6, v: 0.35 }); tone(180, 0.12, { t: 0.14, f2: 90, type: 'square', v: 0.14 }); noise(0.05, { t: 0.28, f: 1500, q: 5, v: 0.3 }); },
  papier: () => { for (let i = 0; i < 3; i++) noise(0.09, { t: i * 0.09, f: 3500 + i * 600, v: 0.1 }); },
  knistern: () => { for (let i = 0; i < 12; i++) noise(0.03, { t: i * 0.09 + Math.random() * 0.04, f: 2000 + Math.random() * 3000, q: 3, v: 0.12 }); },
  schluerf: () => { noise(0.6, { f: 500, f2: 1600, q: 5, v: 0.2 }); },
  knack: () => { noise(0.05, { f: 2200, q: 8, v: 0.4 }); },
  moewe: () => { for (const t of [0, 0.28]) tone(900, 0.22, { t, f2: 1400, type: 'sawtooth', v: 0.06, vib: 18 }); },
  papagei: () => { tone(700, 0.12, { f2: 1500, type: 'square', v: 0.07 }); tone(1300, 0.18, { t: 0.14, f2: 800, type: 'square', v: 0.07 }); },
  kazoo: () => kazoo(0.09, MELODY),
  kazoo_fern: () => kazoo(0.035, MELODY.slice(0, 4)),
  geist: () => { tone(300, 1.4, { f2: 620, v: 0.1, vib: 5 }); tone(452, 1.4, { f2: 930, v: 0.06, vib: 6 }); },
  niesen: () => { tone(260, 0.35, { f2: 520, type: 'triangle', v: 0.12 }); noise(0.35, { t: 0.38, f: 2500, f2: 500, v: 0.4 }); },
  nadel: () => { tone(1200, 0.5, { f2: 1900, v: 0.07, vib: 16 }); },
  tipp: () => { tone(880, 0.12, { v: 0.1 }); tone(1180, 0.2, { t: 0.1, v: 0.1 }); },
  auswahl: () => { tone(660, 0.06, { v: 0.08 }); },
  ende: () => { [0, 4, 7, 12].forEach((n, i) => tone(330 * 2 ** (n / 12), 0.7, { t: i * 0.14, type: 'triangle', v: 0.14 })); }
};

export function play(name) {
  sound.count++;
  if (!sound.on || !ac || ac.state !== 'running') return;
  try { SOUNDS[name] && SOUNDS[name](); } catch (e) { /* Ton ist Beiwerk */ }
}
// Sprech-Blubbern: ein paar kurze Silben in der Stimmlage der Figur
export function babble(pitch, length) {
  if (!sound.on || !sound.blub || !ac || ac.state !== 'running') return;
  const n = Math.min(7, 2 + Math.floor(length / 14));
  for (let i = 0; i < n; i++) { const f = 210 * pitch * (0.85 + Math.random() * 0.4); tone(f, 0.06, { t: i * 0.085, f2: f * (Math.random() > 0.5 ? 1.2 : 0.82), type: 'triangle', v: 0.07 }); }
}
