// Kleine Bilder fürs Album, auf eine Zeichenfläche gemalt (keine Bilddateien, keine externen Quellen).
// Entwurfsgröße 160 x 110; die Fläche darf beliebig groß sein, das Bild wird skaliert.
export const ART_W = 160, ART_H = 110;

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

function kit(g) {
  const k = {
    sky(a, b, h = ART_H) { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, a); l.addColorStop(1, b); g.fillStyle = l; g.fillRect(0, 0, ART_W, ART_H); },
    rect(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); },
    circ(x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); },
    glow(x, y, r, c) { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, c); l.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2); },
    poly(pts, c) { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); },
    line(pts, c, w = 1) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); },
    water(y, a, b) { const l = g.createLinearGradient(0, y, 0, ART_H); l.addColorStop(0, a); l.addColorStop(1, b); g.fillStyle = l; g.fillRect(0, y, ART_W, ART_H - y); },
    stars(r, n, h = 60) { for (let i = 0; i < n; i++) k.circ(r() * ART_W, r() * h, r() * 0.9 + 0.3, 'rgba(255,255,255,' + (0.5 + r() * 0.5) + ')'); },
    skyline(r, y, c, lo, hi, win) { for (let x = -4; x < ART_W; ) { const w = 10 + r() * 14, h = lo + r() * (hi - lo); k.rect(x, y - h, w, h + 2, c); if (win) for (let wy = y - h + 4; wy < y - 3; wy += 6) for (let wx = x + 2; wx < x + w - 3; wx += 5) if (r() < 0.45) k.rect(wx, wy, 2, 3, win); x += w + 1; } },
    cloud(x, y, s, c) { for (const [dx, dy, rr] of [[0, 0, 7], [8, -3, 9], [17, 0, 7], [8, 3, 8]]) k.circ(x + dx * s, y + dy * s, rr * s, c); },
    gull(x, y, s, c) { k.line([[x - 14 * s, y + 3 * s], [x - 7 * s, y - 4 * s], [x, y]], c, 2.2 * s); k.line([[x, y], [x + 7 * s, y - 4 * s], [x + 14 * s, y + 3 * s]], c, 2.2 * s); k.circ(x, y + 0.5 * s, 2.2 * s, c); },
    rain(r, n, c) { for (let i = 0; i < n; i++) { const x = r() * ART_W, y = r() * ART_H; k.line([[x, y], [x - 3, y + 8]], c, 0.7); } },
    sandy(y, a, b) { k.water(y, a, b); },
    taxi(x, y, s) { k.rect(x, y, 26 * s, 8 * s, '#ffd34d'); k.rect(x + 5 * s, y - 5 * s, 15 * s, 6 * s, '#ffd34d'); k.rect(x + 7 * s, y - 4 * s, 5 * s, 4 * s, '#2a3550'); k.rect(x + 13 * s, y - 4 * s, 5 * s, 4 * s, '#2a3550'); k.rect(x + 10 * s, y - 7 * s, 6 * s, 2 * s, '#14122a'); k.circ(x + 6 * s, y + 8 * s, 3 * s, '#14122a'); k.circ(x + 20 * s, y + 8 * s, 3 * s, '#14122a'); }
  };
  return k;
}

// Ein Malprogramm je Postkarte
const SCENES = {
  'nb-1': (k, r) => { k.sky('#3b2a6e', '#ff9a5a', 70); k.circ(100, 60, 14, '#ffe3a0'); k.glow(100, 60, 40, 'rgba(255,170,90,.6)'); k.water(66, '#e8785e', '#3a2a66'); for (let i = 0; i < 6; i++) k.rect(88 + r() * 24, 70 + i * 6, 10 + r() * 14, 1.4, 'rgba(255,230,170,.7)'); k.rect(0, 84, ART_W, 3, '#2a1d4a'); k.rect(0, 87, ART_W, 23, '#4a3566'); for (let x = 12; x < ART_W; x += 34) { k.rect(x, 62, 1.6, 24, '#1b1230'); k.circ(x + 0.8, 62, 3, '#ffd88a'); k.glow(x + 0.8, 62, 11, 'rgba(255,210,130,.5)'); } },
  'nb-2': (k, r) => { k.sky('#1f2a63', '#f08a6a', 75); k.water(75, '#5a4a8a', '#1b1740'); k.rect(0, 74, ART_W, 3, '#1a1633'); k.rect(104, 24, 4, 52, '#e8503a'); k.rect(60, 24, 62, 4, '#e8503a'); k.rect(96, 22, 24, 2, '#c43b2a'); k.line([[64, 28], [64, 52]], '#c9c4cf', 0.8); k.rect(61, 52, 6, 5, '#ffd34d'); k.line([[104, 24], [60, 28]], '#c43b2a', 1); for (let i = 0; i < 4; i++) k.rect(8 + i * 17, 62, 15, 12, ['#37a6c9', '#c43d7a', '#ffd34d', '#37c9a8'][i]); },
  'nb-3': (k, r) => { k.sky('#5fb8f0', '#d6f0ff'); k.cloud(24, 30, 1.1, 'rgba(255,255,255,.9)'); k.cloud(110, 22, 0.8, 'rgba(255,255,255,.8)'); k.water(88, '#3a8fd0', '#1f5fa0'); k.gull(80, 52, 2.6, '#ffffff'); k.line([[80, 54], [92, 54]], '#ffb040', 1.6); k.gull(36, 78, 0.8, '#ffffff'); },
  'nb-4': (k, r) => { k.sky('#0e0a24', '#2a1550'); k.skyline(r, 100, '#17102e', 40, 72, '#ffd88a'); const cols = ['#ff2f7e', '#37e6e0', '#ffd34d', '#8a5cff']; for (let i = 0; i < 5; i++) { const x = 10 + i * 30 + r() * 8, y = 30 + r() * 40, c = cols[i % 4]; k.glow(x + 8, y + 4, 22, c + '88'); k.rect(x, y, 16, 8, c); k.rect(x + 2, y + 2, 12, 4, '#14102a'); } k.rect(0, 100, ART_W, 10, '#120c26'); },
  'nb-5': (k, r) => { k.sky('#080b26', '#1f2a63'); k.stars(r, 40); k.circ(130, 22, 9, '#f4f0d0'); k.circ(133, 20, 8, '#0e1438'); k.rect(0, 84, ART_W, 26, '#c9a56a'); k.water(80, '#1c3a7a', '#0f1e4a'); k.rect(0, 80, ART_W, 5, '#c9a56a'); k.poly([[50, 52], [80, 38], [110, 52]], '#c43d3d'); k.rect(56, 52, 48, 30, '#2a3a6a'); k.rect(64, 58, 16, 12, '#ffd88a'); k.glow(72, 64, 28, 'rgba(255,210,130,.5)'); k.rect(86, 58, 12, 24, '#14122a'); },
  'nb-6': (k, r) => { k.sky('#2a2f3f', '#6a7488'); for (let i = 0; i < 4; i++) k.cloud(10 + i * 40, 18 + r() * 14, 1.3, 'rgba(30,34,48,.8)'); k.line([[96, 0], [88, 24], [100, 24], [84, 52]], '#fff8c0', 1.8); k.water(66, '#3a5a8a', '#10203a'); for (let x = 0; x < ART_W; x += 14) { k.poly([[x, 80], [x + 7, 66 + r() * 6], [x + 14, 80]], '#6a8ac0'); } for (let x = 30; x < 140; x += 10) k.rect(x, 40, 2.5, 38, '#14182a'); k.rect(26, 38, 120, 3, '#14182a'); k.rect(0, 92, ART_W, 18, '#10203a'); },
  'kh-1': (k, r) => { k.sky('#3a4658', '#7a8aa0'); k.skyline(r, 62, '#2a3446', 18, 36); k.water(66, '#3a4a64', '#1a2236'); k.rect(0, 62, ART_W, 5, '#10141f'); g_arch(k, 80, 62, 60); k.rain(r, 70, 'rgba(210,225,255,.55)'); },
  'kh-2': (k, r) => { k.sky('#4a4f66', '#8a8fa8', 60); k.rect(0, 60, ART_W, 50, '#34364a'); for (let x = 0; x < ART_W; x += 20) k.rect(x, 90, 11, 2, '#c9c4cf'); k.rect(0, 40, ART_W, 20, '#5a3a3a'); for (let x = 4; x < ART_W; x += 18) k.rect(x, 44, 10, 14, '#2a2030'); k.taxi(14, 66, 1.3); k.taxi(88, 76, 1.5); k.taxi(58, 90, 0.9); },
  'kh-3': (k, r) => { k.sky('#2a2f5f', '#e8967a'); k.skyline(r, 100, '#201a3a', 14, 30); k.rect(66, 10, 28, 90, '#4a5680'); k.rect(70, 4, 20, 8, '#4a5680'); k.rect(78, -4, 4, 10, '#c9c4cf'); for (let y = 14; y < 96; y += 6) for (let x = 70; x < 92; x += 6) k.rect(x, y, 3, 3.4, r() < 0.55 ? '#ffd88a' : '#26305a'); k.rect(0, 100, ART_W, 10, '#14122a'); },
  'kh-4': (k, r) => { k.sky('#0b0a22', '#2a1a4a'); k.skyline(r, 72, '#171236', 20, 44, '#ffd88a'); k.rect(0, 72, ART_W, 38, '#2b2748'); for (let x = 0; x < ART_W; x += 16) { k.line([[x, 72], [x - 30 + x * 0.4, 110]], 'rgba(255,255,255,.07)', 1); } for (const x of [30, 80, 130]) { k.rect(x, 52, 1.8, 24, '#10101e'); k.circ(x + 0.9, 51, 3, '#fff0b0'); k.glow(x + 0.9, 51, 18, 'rgba(255,230,150,.55)'); k.glow(x + 0.9, 82, 14, 'rgba(255,230,150,.2)'); } },
  'kh-5': (k, r) => { k.sky('#d89a6a', '#f6d2a0'); k.rect(10, 10, 140, 100, '#9a3f32'); for (let y = 12; y < 110; y += 5) k.rect(10, y, 140, 0.8, '#7a2f26'); for (let y = 18; y < 90; y += 28) for (let x = 20; x < 140; x += 30) { k.rect(x, y, 14, 18, '#2a1a24'); k.rect(x + 1, y + 1, 12, 16, r() < 0.5 ? '#ffd88a' : '#3a3a5a'); } k.line([[100, 12], [120, 24], [100, 36], [120, 48], [100, 60], [120, 72], [100, 84], [120, 96]], '#1a1420', 1.6); k.rect(0, 100, ART_W, 10, '#3a2a30'); },
  'kh-6': (k, r) => { k.sky('#c9d2dc', '#eef0f2'); k.cloud(30, 28, 1.6, 'rgba(255,255,255,.7)'); k.water(66, '#9aaabd', '#6a7a90'); for (const x of [20, 50, 90, 124]) { k.rect(x, 54, 3, 30, '#4a4a58'); } k.rect(0, 70, ART_W, 5, '#5a5260'); k.poly([[96, 62], [130, 62], [124, 70], [102, 70]], '#8a98ab'); k.rect(112, 48, 2, 14, '#6a7488'); for (let i = 0; i < 5; i++) k.cloud(r() * ART_W, 50 + r() * 40, 1.8, 'rgba(240,244,248,.45)'); },
  'so-1': (k, r) => { k.sky('#7ac0e8', '#f6e2b0'); k.rect(0, 74, ART_W, 36, '#d8b27a'); k.rect(0, 40, 40, 36, '#e6c690'); k.rect(120, 36, 40, 40, '#e6c690'); k.rect(10, 52, 10, 24, '#8a5a3a'); for (const x of [8, 138]) k.rect(x, 48, 14, 10, '#2f8f8a'); k.rect(60, 62, 40, 14, '#c9c4cf'); k.rect(66, 56, 28, 8, '#b0b8c4'); k.rect(78, 40, 4, 18, '#c9c4cf'); k.circ(80, 38, 4, '#c9c4cf'); for (let i = 0; i < 5; i++) k.line([[80, 40], [80 + (i - 2) * 8, 62]], 'rgba(150,220,255,.8)', 1.4); k.rect(56, 74, 48, 3, '#8a6a4a'); },
  'so-2': (k, r) => { k.sky('#58b6ea', '#d8f0ff'); k.rect(0, 78, ART_W, 32, '#d9b47c'); const cs = ['#d93a3a', '#f4ede4', '#2f8f8a', '#ffd34d']; for (let i = 0; i < 6; i++) { const x = 4 + i * 26; k.poly([[x, 46], [x + 24, 46], [x + 22, 58], [x + 2, 58]], cs[i % 4]); k.rect(x + 2, 58, 2, 22, '#6a4a2a'); k.rect(x + 20, 58, 2, 22, '#6a4a2a'); k.rect(x + 5, 66, 14, 8, ['#e8503a', '#ffd34d', '#8acb5a'][i % 3]); } k.circ(136, 18, 10, '#fff2a0'); k.glow(136, 18, 34, 'rgba(255,240,150,.5)'); },
  'so-3': (k, r) => { k.sky('#e08a4a', '#f6c98a', 60); k.rect(0, 60, ART_W, 50, '#b8864e'); k.poly([[62, 60], [98, 60], [150, 110], [10, 110]], '#4a4650'); k.line([[80, 62], [80, 108]], '#ffd34d', 1.2); for (let i = 0; i < 9; i++) k.circ(60 + r() * 44, 44 + r() * 26, 10 + r() * 16, 'rgba(236,196,140,' + (0.25 + r() * 0.2) + ')'); k.rect(74, 62, 12, 7, '#14122a'); },
  'so-4': (k, r) => { k.sky('#5a3a8a', '#ff9a4a', 64); k.circ(40, 62, 12, '#ffe0a0'); k.glow(40, 62, 40, 'rgba(255,170,80,.6)'); k.water(66, '#e0784a', '#3a2a5a'); k.poly([[70, 30], [160, 30], [160, 70], [70, 70]], '#4a3a52'); for (let x = 74; x < 160; x += 12) k.rect(x, 30, 1, 40, '#3a2c44'); k.rect(70, 26, 90, 5, '#6a5a70'); k.rect(0, 92, ART_W, 18, '#2a2040'); },
  'so-5': (k, r) => { k.sky('#f6a860', '#fbe2b0', 70); k.rect(0, 70, ART_W, 40, '#c99a5a'); k.rect(0, 84, ART_W, 14, '#4a4650'); k.rect(24, 54, 84, 30, '#2f8f8a'); k.rect(24, 54, 84, 6, '#ffd34d'); for (let i = 0; i < 6; i++) k.rect(30 + i * 13, 62, 9, 9, '#ffe9b0'); k.rect(96, 62, 10, 18, '#14122a'); k.circ(42, 86, 6, '#14122a'); k.circ(92, 86, 6, '#14122a'); k.circ(42, 86, 2.5, '#c9c4cf'); k.circ(92, 86, 2.5, '#c9c4cf'); k.rect(128, 40, 2, 44, '#6a4a2a'); k.rect(122, 36, 14, 8, '#ffd34d'); },
  'so-6': (k, r) => { k.sky('#080624', '#4a2a7a'); k.stars(r, 70, 110); k.glow(80, 56, 50, 'rgba(180,140,255,.3)'); k.poly([[62, 18], [98, 18], [82, 54], [98, 92], [62, 92], [78, 54]], 'rgba(190,220,255,.28)'); k.rect(58, 14, 44, 4, '#c9a56a'); k.rect(58, 92, 44, 4, '#c9a56a'); k.poly([[70, 24], [90, 24], [80, 40]], '#ffd88a'); k.poly([[70, 90], [90, 90], [80, 72], [80, 72]], '#ffd88a'); k.rect(79.4, 42, 1.2, 28, '#ffd88a'); k.rect(0, 100, ART_W, 10, '#2a1a3a'); }
};
function g_arch(k, cx, y, w) { k.line([[cx - w, y], [cx - w * 0.5, y - 26], [cx, y - 32], [cx + w * 0.5, y - 26], [cx + w, y]], '#c9d2dc', 2); for (let i = -4; i <= 4; i++) k.line([[cx + i * w / 4.5, y], [cx + i * w / 4.5, y - 32 + Math.abs(i) * 5.5]], '#aab4c0', 0.7); }

export function drawCard(canvas, id, known = true) {
  const g = canvas.getContext('2d'), k = kit(g), s = canvas.width / ART_W;
  g.setTransform(s, 0, 0, s, 0, 0); g.clearRect(0, 0, ART_W, ART_H);
  g.save(); g.beginPath(); g.rect(0, 0, ART_W, ART_H); g.clip();
  const scene = SCENES[id];
  if (!known || !scene) { k.sky('#2a2540', '#14102a'); g.fillStyle = 'rgba(255,255,255,.18)'; g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', ART_W / 2, ART_H / 2 + 2); g.restore(); return canvas; }
  scene(k, rng(hash(id)));
  g.restore();
  // heller Postkartenrand
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; g.strokeRect(1, 1, ART_W - 2, ART_H - 2);
  return canvas;
}
export const cardIds = () => Object.keys(SCENES);

// Schematische Figur für Outfits: Kopf, Rumpf, Arme, Hose, Schuhe nach den Farben des Aussehens
export function drawOutfit(canvas, look, known = true) {
  const g = canvas.getContext('2d'), s = canvas.width / 100;
  g.setTransform(s * (canvas.width / canvas.height < 1 ? 1 : 1), 0, 0, s, 0, 0); g.clearRect(0, 0, 100, canvas.height / s);
  const H = canvas.height / s, bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#2c2360'); bg.addColorStop(1, '#150a2a'); g.fillStyle = bg; g.fillRect(0, 0, 100, H);
  if (!known) { g.fillStyle = 'rgba(255,255,255,.18)'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 50, H / 2); return canvas; }
  const k = kit(g), coat = look.outfit === 'coat', tee = look.outfit === 'tee', hood = look.outfit === 'hoodie', ex = look.extras || [];
  const oy = (H - 100) / 2;
  g.save(); g.translate(0, oy);
  k.rect(34, 62, 12, 26, look.pants); k.rect(54, 62, 12, 26, look.pants);
  k.rect(31, 86, 16, 7, look.shoes); k.rect(53, 86, 16, 7, look.shoes); k.rect(31, 92, 16, 2.4, look.sole || '#cfc6d8'); k.rect(53, 92, 16, 2.4, look.sole || '#cfc6d8');
  if (coat) k.poly([[28, 32], [72, 32], [78, 76], [22, 76]], look.jacket);
  else k.rect(30, 32, 40, 34, look.jacket);
  if (look.inner && !tee && !hood) k.poly([[44, 32], [56, 32], [50, 54]], look.inner);
  if (hood) { k.circ(50, 33, 11, look.jacket); k.rect(46, 44, 8, 12, 'rgba(0,0,0,.2)'); }
  k.rect(18, 33, 11, 28, look.jacket); k.rect(71, 33, 11, 28, look.jacket);
  const skin = look.skin || '#d99a72';
  k.rect(18, 59, 11, 6, ex.includes('gloves') ? '#2a2238' : skin); k.rect(71, 59, 11, 6, ex.includes('gloves') ? '#2a2238' : skin);
  if (tee) { k.rect(18, 46, 11, 15, skin); k.rect(71, 46, 11, 15, skin); }
  k.rect(46, 24, 8, 9, skin); k.circ(50, 18, 11, skin);
  const cut = look.cut ?? look.style ?? 0;
  k.circ(50, 13, 11.5, cut === 2 ? (look.cap || look.hair) : look.hair); k.rect(38.5, 13, 23, 3, skin);
  if (cut === 2) k.rect(38, 11, 24, 3, shade(look.cap || look.hair));
  if (ex.includes('headband')) k.rect(39, 12, 22, 2.6, look.accent || '#37e6e0');
  if (ex.includes('scarf')) { k.rect(41, 30, 18, 5, look.accent || '#ffd34d'); k.rect(52, 33, 5, 12, look.accent || '#ffd34d'); }
  if (ex.includes('tie')) { k.poly([[48, 34], [52, 34], [53, 52], [50, 55], [47, 52]], look.accent || '#ffd34d'); }
  if (ex.includes('stripes')) { k.rect(30, 48, 40, 3, look.accent || '#37e6e0'); k.rect(30, 53, 40, 1.5, '#f4f6ff'); }
  if (ex.includes('badge')) k.circ(60, 42, 2.6, '#ffd34d');
  if (ex.includes('backpack')) { k.rect(26, 38, 5, 20, look.accent || '#3a3470'); k.rect(69, 38, 5, 20, look.accent || '#3a3470'); }
  if (ex.includes('earring')) k.circ(39, 21, 1.5, '#ffd34d');
  g.restore();
  return canvas;
}
function shade(hex) { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.round(v * 0.6)); return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'; }
