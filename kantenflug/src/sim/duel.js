// Duell mit Freunden: Eine Herausforderung ist ein Lauf (Park, Startwert, Eingaben) als Code im Link.
// Der Empfänger rechnet den Lauf selbst nach; die genannte Punktzahl wird nie ungeprüft geglaubt.
import { createGame, step } from './sim.js';
import { PARK_ORDER } from './park.js';
import { player, checkGhost, VERSION } from './replay.js';

export const PHYSICS = 3;                 // erhöhen, sobald sich das Fahrverhalten ändert
export const MAX_CODE = 24000, MAX_JSON = 120000;
// Steuer- und Formatzeichen (auch Richtungsumkehr) sowie spitze Klammern fallen weg
export const cleanName = (v) => String(v ?? '').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);

const toText = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const toBytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
// Durch einen Packer schicken, mit Obergrenze gegen übergroße Daten
async function pipe(bytes, stream, limit) {
  const writer = stream.writable.getWriter(); writer.write(bytes).catch(() => {}); writer.close().catch(() => {});
  const reader = stream.readable.getReader(), parts = []; let size = 0;
  for (;;) { const { value, done } = await reader.read(); if (done) break; size += value.length; if (size > limit) { reader.cancel().catch(() => {}); throw new Error('zu groß'); } parts.push(value); }
  const out = new Uint8Array(size); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

export async function pack({ park, name, seed, score, inputs }) {
  const bytes = new TextEncoder().encode(JSON.stringify({ f: PHYSICS, p: park, n: cleanName(name), s: seed, q: score, i: inputs }));
  if (typeof CompressionStream === 'function') return 'KFz.' + toText(await pipe(bytes, new CompressionStream('deflate-raw'), MAX_JSON));
  return 'KFp.' + toText(bytes);
}

// Findet den Code auch in einem ganzen Link oder in einer Nachricht
export const findCode = (text) => { const m = String(text ?? '').match(/KF[zp]\.[A-Za-z0-9_-]+/); return m ? m[0] : null; };

export function replayScore(park, seed, inputs) {
  const s = createGame({ park, mode: 'run', seed }), next = player(inputs); let i;
  while (!s.over && (i = next())) step(s, i);
  return { score: s.score, over: s.over };
}

export async function unpack(text) {
  const code = findCode(text); const no = (error) => ({ error });
  if (!code) return no('Das ist kein Duell-Code.');
  if (code.length > MAX_CODE) return no('Der Code ist zu lang.');
  let data;
  try {
    let bytes = toBytes(code.slice(4));
    if (code[2] === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'), MAX_JSON);
    if (bytes.length > MAX_JSON) throw new Error('zu groß');
    data = JSON.parse(new TextDecoder().decode(bytes));
  } catch (e) { return no('Der Code ist unvollständig oder beschädigt. Bitte den ganzen Link kopieren.'); }
  if (!data || typeof data !== 'object' || !PARK_ORDER.includes(data.p)) return no('Der Code ist beschädigt.');
  if (data.f !== PHYSICS) return no('Der Code stammt aus einer anderen Spielversion. Bitte beide die Seite neu laden.');
  const ghost = checkGhost({ v: VERSION, seed: data.s, score: data.q, inputs: data.i });
  if (!ghost) return no('Der Code ist beschädigt.');
  const real = replayScore(data.p, ghost.seed, ghost.inputs);
  if (!real.over || real.score !== ghost.score) return no('Der Lauf im Code passt nicht zur genannten Punktzahl.');
  return { park: data.p, name: cleanName(data.n) || 'Jemand', seed: ghost.seed, score: real.score, inputs: ghost.inputs, code };
}
