// Erzeugt die App-Symbole (Messingkompass im Abendrot) ohne Browser. Aufruf: node tools/make-icons.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
const crcTable = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4), sum = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type), data]); len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, k)));
// Farbe an der Stelle (x, y) in einem 512er Raster
function color(x, y) {
  let c = y < 250 ? mix([44, 36, 104], [216, 88, 122], y / 250) : mix([216, 88, 122], [255, 171, 99], (y - 250) / 110);
  if (y > 360 + Math.sin(x / 26) * 9) c = mix([27, 88, 119], [16, 40, 70], (y - 360) / 150);
  const dx = x - 256, dy = y - 250, r = Math.hypot(dx, dy);
  if (r < 168) c = r > 146 ? mix([255, 214, 122], [176, 118, 30], (dx + dy + 200) / 400) : r > 138 ? [90, 58, 16] : mix([253, 243, 214], [217, 184, 120], r / 140);
  if (r < 138) {
    const a = 0.7, u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a);
    if (Math.abs(u) < 30 * (1 - Math.abs(v) / 124)) c = v < 0 ? [192, 38, 58] : [42, 36, 56];
    for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4; if (Math.hypot(dx - Math.cos(t) * 118, dy - Math.sin(t) * 118) < (i % 2 ? 5 : 9)) c = [110, 74, 30]; }
    if (r < 15) c = [217, 168, 44];
  }
  return c;
}
for (const size of [192, 512]) {
  const raw = Buffer.alloc(size * (size * 3 + 1)), s = 512 / size;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sum = [0, 0, 0];
    for (let i = 0; i < 4; i++) color((x + 0.25 + (i % 2) / 2) * s, (y + 0.25 + (i >> 1) / 2) * s).forEach((v, k) => { sum[k] += v / 4; });
    sum.forEach((v, k) => { raw[y * (size * 3 + 1) + 1 + x * 3 + k] = Math.round(v); });
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2;
  fs.writeFileSync(new URL('../icons/icon-' + size + '.png', import.meta.url), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
}
console.log('Symbole erzeugt');
