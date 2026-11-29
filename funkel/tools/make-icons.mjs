// Zeichnet die App-Symbole (kleine Laterne) selbst und schreibt sie als PNG. Start: node tools/make-icons.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'icons');
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]), len = Buffer.alloc(4), sum = Buffer.alloc(4); len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
function png(size, scale) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const ell = (u, v, cx, cy, rx, ry) => ((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2 <= 1;
  // u, v von -1 bis 1, v nach unten
  function color(u, v) {
    let c = mix([58, 34, 118], [18, 12, 44], Math.min(1, Math.hypot(u, v) * 0.8));
    u /= scale; v /= scale;
    const glow = Math.max(0, 1 - Math.hypot(u, v - 0.12) / 0.85); c = mix(c, [255, 150, 60], glow * glow * 0.8);
    if (Math.abs(u - 0.16) < 0.05 && v > 0.5 && v < 0.72) c = [138, 90, 42];
    if (Math.abs(u + 0.16) < 0.05 && v > 0.5 && v < 0.72) c = [138, 90, 42];
    if (ell(u, v, 0.2, 0.73, 0.13, 0.07) || ell(u, v, -0.12, 0.73, 0.13, 0.07)) c = [217, 154, 53];
    if (ell(u, v, 0, 0.16, 0.43, 0.4)) c = mix([255, 214, 110], [255, 140, 50], Math.min(1, Math.hypot(u + 0.1, v) * 1.7));
    if (Math.abs(v - 0.52) < 0.065 && Math.abs(u) < 0.33) c = [217, 154, 53];
    if (v > -0.5 && v < -0.18 && Math.abs(u) < 0.16 + (v + 0.5) * 1.15) c = [47, 198, 192];
    if (Math.abs(v + 0.18) < 0.045 && Math.abs(u) < 0.56) c = [255, 224, 138];
    if (ell(u, v, 0, -0.63, 0.08, 0.15)) c = [255, 212, 90];
    if (ell(u, v, -0.15, 0.08, 0.11, 0.13) || ell(u, v, 0.17, 0.08, 0.11, 0.13)) c = [255, 255, 255];
    if (ell(u, v, -0.12, 0.1, 0.055, 0.07) || ell(u, v, 0.2, 0.1, 0.055, 0.07) || ell(u, v, 0.03, 0.31, 0.12, 0.055)) c = [42, 22, 54];
    return c;
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sum = [0, 0, 0];
    for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 3; sx++) { const c = color(((x + (sx + 0.5) / 3) / size) * 2 - 1, ((y + (sy + 0.5) / 3) / size) * 2 - 1); for (let i = 0; i < 3; i++) sum[i] += c[i]; }
    for (let i = 0; i < 3; i++) raw[y * (size * 3 + 1) + 1 + x * 3 + i] = Math.round(sum[i] / 9);
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
fs.mkdirSync(dir, { recursive: true });
for (const [name, size, scale] of [['icon-192', 192, 1.08], ['icon-512', 512, 1.08], ['icon-maskable', 512, 0.82]]) fs.writeFileSync(path.join(dir, name + '.png'), png(size, scale));
console.log('Symbole geschrieben');
