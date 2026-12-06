// Europe Edition · Köln (Prototyp): echte OpenStreetMap-Straßen und -Gebäude, fahrbares Auto. Kartendaten © OpenStreetMap-Mitwirkende (ODbL).
import * as THREE from '../vendor/three.module.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search), TEST = params.has('test');
const city = params.get('city') || 'koeln';
const D = await (await fetch(`data/${city}.json`)).json();
const HALF = D.half;

/* ---------- Szene ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: !TEST, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
const scene = new THREE.Scene(), SKY = 0xb4cfe8;
scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 160, 950);
scene.add(new THREE.HemisphereLight(0xdfe9f7, 0x6a6470, 1.25));
const sun = new THREE.DirectionalLight(0xffe2bd, 1.9); sun.position.set(-260, 340, 180); scene.add(sun);
const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 4000);

/* ---------- Geometrie-Sammler ---------- */
const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const shade = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
// Fensterfassade: Kachel mit Fenster und Sims, Wandfarbe kommt aus den Eckfarben
const facade = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#6f7d90'; x.fillRect(34, 36, 58, 70); x.fillStyle = '#e8edf3'; x.fillRect(38, 40, 24, 62); x.fillStyle = '#dcdcdc'; x.fillRect(30, 104, 66, 6); x.fillStyle = '#e4e0d8'; x.fillRect(0, 118, 128, 10); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const plainTex = () => { const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 4, 4); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const WINDOWS = facade(), PLAIN = plainTex();
class Soup {
  constructor() { this.p = []; this.c = []; this.u = []; }
  tri(a, b, c, col, uv) { this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (let i = 0; i < 3; i++) this.c.push(col[0], col[1], col[2]); if (uv) this.u.push(...uv); else this.u.push(0.03, 0.03, 0.03, 0.03, 0.03, 0.03); }
  quad(a, b, c, d, col, uv) { this.tri(a, b, c, col, uv && [uv[0], uv[1], uv[2], uv[3], uv[4], uv[5]]); this.tri(a, c, d, col, uv && [uv[0], uv[1], uv[4], uv[5], uv[6], uv[7]]); }
  wall(a, b, h, col, floors = true) { const len = Math.hypot(b[0] - a[0], b[1] - a[1]), u1 = len / 3.6, v1 = floors ? Math.max(1, Math.round(h / 3.3)) : 0.03; this.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], col, [0, 0, u1, 0, u1, v1, 0, v1]); }
  mesh(opts = {}) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: opts.windows ? WINDOWS : PLAIN, ...opts, windows: undefined })); m.frustumCulled = false; return m;
  }
}
const signedArea = (r) => { let a = 0; for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
function flat(soup, outer, holes, y, col) {
  const V = (r) => r.map((p) => new THREE.Vector2(p[0], p[1])), o = V(outer), hs = (holes || []).map(V);
  let tris; try { tris = THREE.ShapeUtils.triangulateShape(o, hs); } catch (e) { return; }
  const all = o.concat(...hs);
  for (const t of tris) soup.tri([all[t[0]].x, y, all[t[0]].y], [all[t[1]].x, y, all[t[1]].y], [all[t[2]].x, y, all[t[2]].y], col);
}
let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

/* ---------- Boden, Wasser, Grün ---------- */
const GROUND = hex(0x9b9588), WATER = hex(0x3f7fae), PARK = hex(0x6f9a55), FOREST = hex(0x4f7a46), PITCH = hex(0x7fae64);
const ground = new Soup(); { const s = HALF + 600; ground.quad([-s, 0, -s], [s, 0, -s], [s, 0, s], [-s, 0, s], GROUND); }
scene.add(ground.mesh());
const flats = new Soup();
for (const g of D.green) flat(flats, g.p, null, 0.04, g.k === 1 ? FOREST : g.k === 2 ? PITCH : PARK);
for (const w of D.water) flat(flats, w.p, null, 0.07, WATER);
scene.add(flats.mesh({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));

/* ---------- Straßen ---------- */
const ROADCOL = [hex(0x3b3b44), hex(0x3f3f48), hex(0x45454e), hex(0x4a4a53), hex(0x5a5961), hex(0xb7ae9c)];
const roads = new Soup();
const order = D.roads.map((r, i) => i).sort((a, b) => D.roads[b].c - D.roads[a].c);   // kleine zuerst, große zuletzt (oben)
for (const i of order) {
  const r = D.roads[i], p = r.p, n = p.length; if (n < 2) continue;
  const y = 0.1 + (6 - r.c) * 0.035 + (r.b ? 0.05 : 0), hw = r.w / 2, L = [], R = [];
  for (let k = 0; k < n; k++) {
    const a = p[Math.max(0, k - 1)], b = p[Math.min(n - 1, k + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    L.push([p[k][0] - dz * hw, y, p[k][1] + dx * hw]); R.push([p[k][0] + dz * hw, y, p[k][1] - dx * hw]);
  }
  const col = ROADCOL[Math.min(5, r.c)];
  for (let k = 0; k < n - 1; k++) roads.quad(L[k], R[k], R[k + 1], L[k + 1], col);
}
scene.add(roads.mesh());
const rails = new Soup();
for (const r of D.rails) { const p = r.p; for (let k = 0; k < p.length - 1; k++) { const dx = p[k + 1][0] - p[k][0], dz = p[k + 1][1] - p[k][1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * 0.9, nz = dx / l * 0.9; rails.quad([p[k][0] - nx, 0.3, p[k][1] - nz], [p[k][0] + nx, 0.3, p[k][1] + nz], [p[k + 1][0] + nx, 0.3, p[k + 1][1] + nz], [p[k + 1][0] - nx, 0.3, p[k + 1][1] - nz], r.tram ? hex(0x6d6674) : hex(0x35303a)); } }
scene.add(rails.mesh());

/* ---------- Gebäude ---------- */
const WALLS = [0xe7dcc6, 0xd8c9a8, 0xc9a98a, 0xb98467, 0xa8765c, 0xcfc8be, 0xbfbab0, 0xe9d9b8, 0xb5b1a8].map(hex), ROOFS = [0x6d4d42, 0x57535c, 0x7a5a4a, 0x4a4650].map(hex);
const bsoup = new Soup(), grid = new Map(), CELL = 24, key = (x, z) => Math.floor(x / CELL) + ',' + Math.floor(z / CELL), solids = [];
function addSolid(poly, bb) { const idx = solids.length; solids.push({ p: poly, bb }); for (let x = Math.floor(bb[0] / CELL); x <= Math.floor(bb[2] / CELL); x++) for (let z = Math.floor(bb[1] / CELL); z <= Math.floor(bb[3] / CELL); z++) { const k = x + ',' + z; (grid.get(k) || grid.set(k, []).get(k)).push(idx); } }
const bboxOf = (p) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } return [a, b, c, d]; };
function extrude(poly, holes, h, wall, roof, floors = true) {
  let o = poly; if (signedArea(o) < 0) o = o.slice().reverse();
  const ring = (r, rev) => { for (let i = 0, n = r.length; i < n; i++) { const a = r[i], b = r[(i + 1) % n]; if (rev) bsoup.wall(b, a, h, wall, floors); else bsoup.wall(a, b, h, wall, floors); } };
  ring(o, false); for (const hole of holes || []) ring(hole, true);
  flat(bsoup, o, holes, h, roof);
}
let dom = null;
for (const b of D.buildings) {
  const wall = shade(WALLS[Math.floor(rnd() * WALLS.length)], 0.9 + rnd() * 0.18), roof = ROOFS[Math.floor(rnd() * ROOFS.length)];
  if (b.k === 'dom') { dom = b; extrude(b.p, b.i, 46, hex(0xa29c92), hex(0x6a6770), false); addSolid(b.p, bboxOf(b.p)); continue; }
  extrude(b.p, b.i, b.h, b.ch ? shade(hex(0xa39d92), 1) : wall, b.ch ? hex(0x5b5961) : roof);
  if (b.p.length >= 3) addSolid(b.p, bboxOf(b.p));
}
// Kölner Dom: zwei Türme am Westende (Längsachse aus dem Grundriss), mit Turmspitzen
if (dom) {
  const pts = dom.p, cx = pts.reduce((s, q) => s + q[0], 0) / pts.length, cz = pts.reduce((s, q) => s + q[1], 0) / pts.length;
  let sxx = 0, sxz = 0, szz = 0; for (const q of pts) { const x = q[0] - cx, z = q[1] - cz; sxx += x * x; sxz += x * z; szz += z * z; }
  const th = 0.5 * Math.atan2(2 * sxz, sxx - szz), ax = [Math.cos(th), Math.sin(th)], px = [-ax[1], ax[0]];
  let lo = 1e9, hi = -1e9; for (const q of pts) { const t = (q[0] - cx) * ax[0] + (q[1] - cz) * ax[1]; lo = Math.min(lo, t); hi = Math.max(hi, t); }
  const westIsLo = (cx + ax[0] * lo) < (cx + ax[0] * hi), end = westIsLo ? lo : hi, sgn = westIsLo ? 1 : -1;
  const stone = hex(0x9d978c), dark = hex(0x5f5c63);
  for (const s of [-1, 1]) {
    const bx = cx + ax[0] * (end + sgn * 9) + px[0] * s * 13, bz = cz + ax[1] * (end + sgn * 9) + px[1] * s * 13, w = 9;
    const c = (u, v) => [bx + ax[0] * u + px[0] * v, bz + ax[1] * u + px[1] * v];
    const corners = [c(-w, -w), c(w, -w), c(w, w), c(-w, w)];
    for (let i = 0; i < 4; i++) bsoup.wall(corners[i], corners[(i + 1) % 4], 118, stone, false);
    const top = c(0, 0), step = [[-w * 0.72, -w * 0.72], [w * 0.72, -w * 0.72], [w * 0.72, w * 0.72], [-w * 0.72, w * 0.72]].map(([u, v]) => c(u, v));
    for (let i = 0; i < 4; i++) { const a = corners[i], b = corners[(i + 1) % 4], a2 = step[i], b2 = step[(i + 1) % 4]; bsoup.quad([a[0], 118, a[1]], [b[0], 118, b[1]], [b2[0], 118, b2[1]], [a2[0], 118, a2[1]], dark); bsoup.quad([a2[0], 118, a2[1]], [b2[0], 118, b2[1]], [b2[0], 124, b2[1]], [a2[0], 124, a2[1]], stone); bsoup.tri([a2[0], 124, a2[1]], [b2[0], 124, b2[1]], [top[0], 157, top[1]], dark); }
    addSolid(corners, bboxOf(corners));
  }
}
scene.add(bsoup.mesh({ windows: true }));

/* ---------- Straßennamen ---------- */
const segGrid = new Map(), SC = 40;
D.roads.forEach((r, ri) => { if (!r.n || r.c > 3) return; for (let k = 0; k < r.p.length - 1; k++) { const a = r.p[k], b = r.p[k + 1]; for (let x = Math.floor(Math.min(a[0], b[0]) / SC); x <= Math.floor(Math.max(a[0], b[0]) / SC); x++) for (let z = Math.floor(Math.min(a[1], b[1]) / SC); z <= Math.floor(Math.max(a[1], b[1]) / SC); z++) { const kk = x + ',' + z; (segGrid.get(kk) || segGrid.set(kk, []).get(kk)).push([ri, k]); } } });
function streetAt(x, z) {
  let best = null, bd = 16;
  for (let gx = Math.floor(x / SC) - 1; gx <= Math.floor(x / SC) + 1; gx++) for (let gz = Math.floor(z / SC) - 1; gz <= Math.floor(z / SC) + 1; gz++) for (const [ri, k] of segGrid.get(gx + ',' + gz) || []) {
    const r = D.roads[ri], a = r.p[k], b = r.p[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), d = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
    if (d < bd) { bd = d; best = r.n; }
  }
  return best;
}

/* ---------- Auto ---------- */
const car = { x: 0, z: 0, h: 0, v: 0, steer: 0 }, carGroup = new THREE.Group();
{
  const s = new Soup(), body = hex(0xd6455c), glass = hex(0x2a3550), dark = hex(0x17131f);
  const box = (x0, y0, z0, x1, y1, z1, c) => { const P = (x, y, z) => [x, y, z]; s.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), c); s.quad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), c); s.quad(P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), c); s.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), c); s.quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), c); s.quad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), c); };
  box(-0.9, 0.35, -2.1, 0.9, 0.95, 2.1, body); box(-0.78, 0.95, -1.0, 0.78, 1.45, 1.15, glass); box(-0.76, 1.45, -0.9, 0.76, 1.5, 1.05, body);
  for (const [x, z] of [[-0.85, -1.4], [0.85, -1.4], [-0.85, 1.4], [0.85, 1.4]]) box(x - 0.12, 0, z - 0.34, x + 0.12, 0.68, z + 0.34, dark);
  box(-0.7, 0.55, 2.1, -0.4, 0.7, 2.14, hex(0xfff3cf)); box(0.4, 0.55, 2.1, 0.7, 0.7, 2.14, hex(0xfff3cf));
  carGroup.add(s.mesh()); scene.add(carGroup);
}
const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.7, 16), new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0.28, transparent: true })); shadow.rotation.x = -Math.PI / 2; shadow.scale.set(0.62, 1.25, 1); scene.add(shadow);

function blocked(x, z) {
  for (const i of grid.get(key(x, z)) || []) {
    const s = solids[i], b = s.bb; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
    let inside = false; const p = s.p;
    for (let a = 0, c = p.length - 1; a < p.length; c = a++) if ((p[a][1] > z) !== (p[c][1] > z) && x < (p[c][0] - p[a][0]) * (z - p[a][1]) / (p[c][1] - p[a][1]) + p[a][0]) inside = !inside;
    if (inside) return true;
  }
  return false;
}
function hits(x, z, h) {
  const s = Math.sin(h), c = Math.cos(h);
  for (const [lx, lz] of [[-0.9, -2.1], [0.9, -2.1], [-0.9, 2.1], [0.9, 2.1], [0, 2.2], [0, -2.2]]) if (blocked(x + c * lx + s * lz, z - s * lx + c * lz)) return true;
  return false;
}
function spawn() {
  // nächste benannte Straße südlich des Doms, Fahrtrichtung entlang der Straße
  const target = [-49, -60]; let best = null, bd = 1e9;
  for (const r of D.roads) { if (r.c > 2 || r.p.length < 2) continue; for (let k = 0; k < r.p.length - 1; k++) { const a = r.p[k], b = r.p[k + 1], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, d = Math.hypot(mx - target[0], mz - target[1]); if (d < bd && !blocked(mx, mz)) { bd = d; best = [mx, mz, Math.atan2(b[0] - a[0], b[1] - a[1])]; } } }
  Object.assign(car, { x: best[0], z: best[1], h: best[2], v: 0, steer: 0 });
}
spawn();

/* ---------- Eingabe ---------- */
const keys = new Set(); let stick = { x: 0, y: 0 }, view = 'follow', orbit = { yaw: 0.6, pitch: 0.9, dist: 230 };
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyV') view = view === 'follow' ? 'air' : 'follow';
  if (e.code === 'KeyR') spawn();
  if (e.code === 'KeyP') document.documentElement.classList.toggle('clean');
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
let drag = null;
addEventListener('pointerdown', (e) => { if (e.target.closest('#touch')) return; drag = { x: e.clientX, y: e.clientY }; });
addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', (e) => { if (!drag || view !== 'air') return; orbit.yaw -= (e.clientX - drag.x) * 0.006; orbit.pitch = Math.max(0.25, Math.min(1.5, orbit.pitch + (e.clientY - drag.y) * 0.005)); drag = { x: e.clientX, y: e.clientY }; });
addEventListener('wheel', (e) => { orbit.dist = Math.max(40, Math.min(1400, orbit.dist * (1 + e.deltaY * 0.001))); }, { passive: true });
{ const st = $('stick'); let id = null; const upd = (e) => { const r = st.getBoundingClientRect(); stick = { x: Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width / 2))), y: Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / (r.height / 2))) }; st.firstElementChild.style.transform = `translate(${stick.x * 40}px,${stick.y * 40}px)`; };
  st.addEventListener('pointerdown', (e) => { id = e.pointerId; st.setPointerCapture(id); upd(e); }); st.addEventListener('pointermove', (e) => { if (e.pointerId === id) upd(e); }); st.addEventListener('pointerup', () => { id = null; stick = { x: 0, y: 0 }; st.firstElementChild.style.transform = ''; });
  $('brake').addEventListener('pointerdown', () => keys.add('Space')); $('brake').addEventListener('pointerup', () => keys.delete('Space')); $('cam').addEventListener('click', () => { view = view === 'follow' ? 'air' : 'follow'; }); }

/* ---------- Fahren ---------- */
function drive(dt) {
  const up = keys.has('KeyW') || keys.has('ArrowUp') || stick.y < -0.35, down = keys.has('KeyS') || keys.has('ArrowDown') || stick.y > 0.35;
  const left = keys.has('KeyA') || keys.has('ArrowLeft') || stick.x < -0.25, right = keys.has('KeyD') || keys.has('ArrowRight') || stick.x > 0.25, hand = keys.has('Space');
  if (up) car.v += (car.v < 0 ? 22 : 11.5 * (1 - Math.max(0, car.v) / 38)) * dt; else if (down) car.v -= (car.v > 0 ? 26 : 8) * dt; else car.v -= Math.sign(car.v) * Math.min(Math.abs(car.v), 4.2 * dt);
  if (hand) car.v -= Math.sign(car.v) * Math.min(Math.abs(car.v), 34 * dt);
  car.v = Math.max(-9, Math.min(38, car.v));
  const target = ((left ? 1 : 0) - (right ? 1 : 0) + (stick.x ? -stick.x * (Math.abs(stick.x) > 0.25 ? 1 : 0) : 0)) * (0.55 - Math.min(0.38, Math.abs(car.v) / 90));
  car.steer += (target - car.steer) * Math.min(1, dt * 7);
  const dh = car.v / 2.7 * Math.tan(car.steer) * dt, nh = car.h + dh;
  let nx = car.x + Math.sin(nh) * car.v * dt, nz = car.z + Math.cos(nh) * car.v * dt;
  if (!hits(nx, nz, nh)) { car.x = nx; car.z = nz; car.h = nh; }
  else if (!hits(nx, car.z, nh)) { car.x = nx; car.h = nh; car.v *= 0.82; }
  else if (!hits(car.x, nz, nh)) { car.z = nz; car.h = nh; car.v *= 0.82; }
  else car.v *= -0.25;
  const lim = HALF - 6; car.x = Math.max(-lim, Math.min(lim, car.x)); car.z = Math.max(-lim, Math.min(lim, car.z));
}

/* ---------- Kamera und Anzeige ---------- */
const cam = new THREE.Vector3(), look = new THREE.Vector3(); let camInit = false, hudT = 0;
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
function place(dt) {
  carGroup.position.set(car.x, 0.32, car.z); carGroup.rotation.y = car.h; shadow.position.set(car.x, 0.2, car.z); shadow.rotation.z = -car.h;
  let want, at;
  if (view === 'follow') { const back = 7.2 + Math.min(3, Math.abs(car.v) / 12); want = new THREE.Vector3(car.x - Math.sin(car.h) * back, 3.1 + Math.abs(car.v) / 18, car.z - Math.cos(car.h) * back); at = new THREE.Vector3(car.x + Math.sin(car.h) * 6, 1.4, car.z + Math.cos(car.h) * 6); }
  else { const d = orbit.dist, cy = Math.cos(orbit.pitch), sy = Math.sin(orbit.pitch); want = new THREE.Vector3(car.x + Math.sin(orbit.yaw) * cy * d, sy * d + 4, car.z + Math.cos(orbit.yaw) * cy * d); at = new THREE.Vector3(car.x, 0, car.z); }
  if (!camInit) { cam.copy(want); look.copy(at); camInit = true; }
  const k = view === 'follow' ? Math.min(1, dt * 5.5) : Math.min(1, dt * 4);
  cam.lerp(want, k); look.lerp(at, k); camera.position.copy(cam); camera.lookAt(look);
  const fn = view === 'follow' ? 160 : orbit.dist * 2.2, ff = view === 'follow' ? 950 : orbit.dist * 7; scene.fog.near += (fn - scene.fog.near) * Math.min(1, dt * 3); scene.fog.far += (ff - scene.fog.far) * Math.min(1, dt * 3);
}
let last = performance.now(), frames = 0, fpsT = 0, fps = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  drive(dt); place(dt); renderer.render(scene, camera);
  frames++; fpsT += dt; if (fpsT > 1) { fps = frames / fpsT; frames = 0; fpsT = 0; }
  hudT += dt; if (hudT > 0.2) { hudT = 0; $('kmh').textContent = Math.round(Math.abs(car.v) * 3.6); const s = streetAt(car.x, car.z); if (s) $('street').textContent = s; }
  requestAnimationFrame(frame);
}
$('boot').remove(); requestAnimationFrame(frame);
window.__eu = { car, THREE, scene, camera, renderer, data: D, solids, setView: (v) => { view = v; }, orbit, spawn, fps: () => fps, calls: () => renderer.info.render.calls, tris: () => renderer.info.render.triangles, streetAt, keys };
