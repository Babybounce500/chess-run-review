// Läufe aufzeichnen und nachfahren. Weil die Logik deterministisch ist, genügen die Eingaben.
const sign = (v) => (v > 0.4 ? 1 : v < -0.4 ? -1 : 0);
// Eingabe auf das festlegen, was gespeichert wird (so ist die Wiederholung exakt)
export const tidy = (i) => ({ x: sign(i.x), y: sign(i.y), jump: !!i.jump, flip: !!i.flip, grab: !!i.grab, grind: !!i.grind });
export const encode = (i) => (i.x + 1) + (i.y + 1) * 3 + (i.jump ? 9 : 0) + (i.flip ? 18 : 0) + (i.grab ? 36 : 0) + (i.grind ? 72 : 0);
export const decode = (c) => ({ x: (c % 3) - 1, y: (Math.floor(c / 3) % 3) - 1, jump: Math.floor(c / 9) % 2 === 1, flip: Math.floor(c / 18) % 2 === 1, grab: Math.floor(c / 36) % 2 === 1, grind: Math.floor(c / 72) % 2 === 1 });
// Lauflängen: [code, anzahl, code, anzahl, ...]
export function record(list, input) { const c = encode(input), n = list.length; if (n && list[n - 2] === c) list[n - 1]++; else list.push(c, 1); }
export function player(list) { let at = 0, used = 0; return () => { if (at >= list.length) return null; const i = decode(list[at]); if (++used >= list[at + 1]) { at += 2; used = 0; } return i; }; }
export const VERSION = 1;
export function checkGhost(raw) {
  if (!raw || raw.v !== VERSION || !Number.isInteger(raw.seed) || raw.seed < 1 || !Number.isFinite(raw.score) || !Array.isArray(raw.inputs) || raw.inputs.length % 2 || raw.inputs.length > 12000) return null;
  let frames = 0;
  for (let i = 0; i < raw.inputs.length; i += 2) { const c = raw.inputs[i], n = raw.inputs[i + 1]; if (!Number.isInteger(c) || c < 0 || c > 143 || !Number.isInteger(n) || n < 1) return null; frames += n; }
  return frames <= 40000 ? raw : null;
}
