// Porträts der Figuren, auf eine Zeichenfläche gemalt (keine Bilddateien).
// Aus Neon Bay übernommen; Figuren kommen aus Rheinfunk (content.js), Frisur fürs Porträt aus cut abgeleitet.
import { CHARS } from '../game/content.js';
const STYLE = [0, 1, 2, 3, 1, 0, 1];
const CHARACTERS = Object.fromEntries(Object.entries(CHARS).filter(([, c]) => c.look).map(([k, c]) => [k, { ...c, look: { style: STYLE[c.look.cut ?? 0], ...c.look } }]));

const EXTRA = {
  daniel: { mouth: 'smirk', stubble: true, earring: true }, trude: { glasses: true, mouth: 'smile', bun: true }, kalle: { mouth: 'smile', stubble: true }, wanda: { mouth: 'open', cap: '#d6455c' },
  jojo: { mouth: 'smile', band: '#ffd34d', freckles: true }, kirchhoff: { glasses: true, mouth: 'flat', tie: '#5a6a8a' }, ilse: { cap: '#2a4a8a', badge: true, mouth: 'flat' },
  greta: { cap: '#1d3d63', mouth: 'flat' }, malik: { mouth: 'smile', stubble: true }, nia: { mouth: 'smile', earring: true }, yusuf: { cap: '#1d2b55', badge: true, mouth: 'flat' },
  fiete: { cap: '#2f3f35', beard: '#e8e6ee', mouth: 'smile' }, lotte: { mouth: 'open', earring: true }, hendrik: { glasses: true, mouth: 'worry' }, rasko: { stubble: true, mouth: 'smirk', scarf: '#c9a227' },
  veil: { glasses: true, mouth: 'smirk', tie: '#7a1f4a' }, rosi: { cap: '#fff2f6', mouth: 'smile' }, hilde: { glasses: true, mouth: 'smile', bun: true }, jens: { mouth: 'smile', stubble: true },
  pelle: { mouth: 'open', freckles: true }, juno: { mouth: 'flat', band: '#37e6e0' }, bewohner: { mouth: 'worry' }, fahrerin: { mouth: 'open' }, helfer: { cap: '#8a2f2f', mouth: 'worry' }
};
const BACK = { daniel: '#3a1d12', trude: '#33214f', kalle: '#3a2a14', wanda: '#4d1226', jojo: '#143a24', kirchhoff: '#22283a', ilse: '#13254a', juno: '#2c2360', greta: '#143a58', malik: '#5a3a10', nia: '#4d1236', yusuf: '#13254a', fiete: '#153f33', lotte: '#0f4a43', hendrik: '#33364a', rasko: '#3a0f1a', veil: '#241d33', rosi: '#57263f', hilde: '#33214f', jens: '#22401d', pelle: '#4a1b2a', bewohner: '#4a3a10', fahrerin: '#0f3a48', helfer: '#47131f' };

export function drawPortrait(canvas, who) {
  const c = CHARACTERS[who] || CHARACTERS.daniel, L = c.look, X = EXTRA[who] || {}, g = canvas.getContext('2d');
  const W = canvas.width, k = W / 100;
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, 100, 100);
  const bg = g.createLinearGradient(0, 0, 0, 100); bg.addColorStop(0, BACK[who] || '#2c2360'); bg.addColorStop(1, '#150a2a'); g.fillStyle = bg; g.fillRect(0, 0, 100, 100);
  const ell = (x, y, rx, ry, color, from = 0, to = Math.PI * 2) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, from, to); g.fillStyle = color; g.fill(); };
  const poly = (pts, color) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = color; g.fill(); };
  const line = (pts, color, w = 2) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.stroke(); };
  const kid = L.size < 0.8, cy = kid ? 52 : 46, hr = kid ? 22 : 23;
  // langes Haar hinten
  if (L.style === 1) ell(50, cy + 6, hr + 8, hr + 16, L.hair);
  if (X.bun) ell(50, cy - hr - 3, 10, 9, L.hair);
  // Schultern
  ell(50, 106, 40, 30, L.jacket);
  poly([[40, 80], [50, 96], [60, 80]], X.tie ? '#ffffff' : '#ffffff55');
  if (X.tie) poly([[47, 82], [53, 82], [55, 100], [45, 100]], X.tie);
  if (X.scarf) poly([[34, 78], [66, 78], [50, 92]], X.scarf);
  if (X.badge) ell(68, 90, 4, 5, '#ffd34d');
  g.fillStyle = L.skin; g.fillRect(43, cy + 14, 14, 18);
  // Kopf
  ell(50 - hr + 1, cy + 2, 4, 6, L.skin); ell(50 + hr - 1, cy + 2, 4, 6, L.skin);
  ell(50, cy, hr - 2, hr + 3, L.skin);
  if (X.earring) { ell(50 - hr, cy + 9, 2, 2.5, '#ffd34d'); ell(50 + hr, cy + 9, 2, 2.5, '#ffd34d'); }
  // Augen und Brauen
  for (const s of [-1, 1]) {
    ell(50 + s * 9, cy - 1, 4.2, kid ? 4 : 3, '#fff'); ell(50 + s * 9 + 0.5, cy - 0.7, 1.9, 2.1, '#2a1a22');
    const tilt = X.mouth === 'worry' ? -s * 2 : X.mouth === 'smirk' ? (s > 0 ? -2.4 : 0.6) : X.mouth === 'flat' ? s * 0.6 : 0;
    line([[50 + s * 4.5, cy - 7 - tilt], [50 + s * 13.5, cy - 7 + tilt]], L.style === 3 ? '#3a2430' : L.hair, 2.4);
  }
  line([[50, cy + 1], [48, cy + 8], [51, cy + 9]], '#00000033', 1.4);
  if (X.freckles) for (const [x, y] of [[40, 6], [43, 8], [57, 8], [60, 6]]) ell(x, cy + y, 0.9, 0.9, '#9a5a3a');
  if (X.stubble) { g.globalAlpha = 0.28; ell(50, cy + 13, 15, 11, '#2a1a22', 0, Math.PI); g.globalAlpha = 1; }
  if (X.beard) { ell(50, cy + 12, 19, 18, X.beard, -0.1, Math.PI + 0.1); ell(45, cy + 12, 7, 3.4, X.beard); ell(55, cy + 12, 7, 3.4, X.beard); }
  const my = cy + (X.beard ? 17 : 15);
  if (X.mouth === 'open') ell(50, my - 1, 5.5, 4, '#6a1f2f', 0, Math.PI);
  else if (X.mouth === 'smile') { g.beginPath(); g.arc(50, my - 6, 8, Math.PI * 0.22, Math.PI * 0.78); g.strokeStyle = '#6a1f2f'; g.lineWidth = 2; g.stroke(); }
  else if (X.mouth === 'smirk') line([[44, my], [51, my + 0.5], [57, my - 3]], '#6a1f2f');
  else if (X.mouth === 'worry') line([[44, my + 1], [48, my - 1], [52, my + 1], [56, my - 1]], '#6a1f2f', 1.6);
  else line([[45, my], [55, my]], '#6a1f2f');
  if (X.glasses) { g.strokeStyle = '#1c1c2a'; g.lineWidth = 1.6; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(50 + s * 9, cy - 1, 7, 5.6, 0, 0, 7); g.stroke(); } line([[48, cy - 2], [52, cy - 2]], '#1c1c2a', 1.4); }
  // Frisur oben
  if (L.style !== 3) {
    ell(50, cy - 9, hr - 1, hr - 8, L.hair, Math.PI, Math.PI * 2);
    if (L.style === 0) poly([[29, cy - 8], [38, cy - 24], [66, cy - 22], [71, cy - 8], [60, cy - 15], [44, cy - 13]], L.hair);
    if (L.style === 1) poly([[28, cy], [31, cy - 20], [56, cy - 24], [72, cy - 8], [72, cy + 2], [64, cy - 12], [42, cy - 14], [33, cy - 6]], L.hair);
  }
  const cap = X.cap;
  if (cap) { ell(50, cy - 13, hr + 1, 15, cap, Math.PI, Math.PI * 2); g.fillStyle = cap; g.fillRect(27, cy - 15, 46, 6); poly([[30, cy - 11], [70, cy - 11], [62, cy - 7], [38, cy - 7]], '#00000055'); if (X.badge) ell(50, cy - 19, 3.4, 3.4, '#ffd34d'); }
  if (X.band) { g.fillStyle = X.band; g.fillRect(29, cy - 14, 42, 4); }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
