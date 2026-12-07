// Europe Edition (Prototyp): echte Städte auf OpenStreetMap- und Landesdaten, fahrbares Auto, Züge und Straßenbahnen.
// Kartendaten © OpenStreetMap-Mitwirkende (ODbL). Gebäudemodelle (Köln, Düsseldorf): Geobasis NRW, Datenlizenz Deutschland – Zero 2.0.
import * as THREE from '../vendor/three.module.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search), TEST = params.has('test');
const city = params.get('city') || 'koeln';
const D = await (await fetch(`data/${city}.json`)).json();
const HALF = D.half, LOD = !!(D.lod2 && D.lod2.length);
for (const a of document.querySelectorAll('#cities a')) a.classList.toggle('on', a.dataset.city === city);

/* ---------- Szene ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: !TEST, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
const SHADOWS = !params.has('noshadow'); renderer.shadowMap.enabled = SHADOWS; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), SKY = 0xc2d8ec;
scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 160, 950);
{   // Himmel mit Farbverlauf: am Horizont dunstig, oben tiefer blau (folgt der Kamera)
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3500, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color(0x5f98d6) }, hor: { value: new THREE.Color(SKY) } }, vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: `uniform vec3 top; uniform vec3 hor; varying float h; void main(){ float t = pow(clamp(h,0.0,1.0),0.55); gl_FragColor = vec4(mix(hor, top, t), 1.0);
#include <colorspace_fragment>
}` }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky); scene.userData.sky = sky;
}
scene.add(new THREE.HemisphereLight(0xdfe9f7, 0x6a6470, 1.25));
const sun = new THREE.DirectionalLight(0xffe2bd, 2.1), SUNDIR = new THREE.Vector3(-260, 340, 180).normalize(); sun.position.copy(SUNDIR).multiplyScalar(500); scene.add(sun, sun.target);
if (SHADOWS) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.5; sun.shadow.camera.near = 10; sun.shadow.camera.far = 1600; }
function aimSun(x, z, size) { const c = sun.shadow.camera; if (c.right !== size) { c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.updateProjectionMatrix(); } const snap = size / 512; x = Math.round(x / snap) * snap; z = Math.round(z / snap) * snap; sun.target.position.set(x, 0, z); sun.position.set(x + SUNDIR.x * 700, SUNDIR.y * 700, z + SUNDIR.z * 700); }
const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 4000);

/* ---------- Texturen ---------- */
const canvasTex = (w, h, draw, repeat = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const WINDOWS = canvasTex(128, 128, (x) => {   // Putzfassade mit Fenster, Sims und Sockelband
  x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = '#5d6b7e'; x.fillRect(36, 30, 56, 72); x.fillStyle = '#9fb2c6'; x.fillRect(40, 34, 22, 64); x.fillStyle = '#7d8da1'; x.fillRect(64, 34, 24, 28);
  x.fillStyle = '#f3efe6'; x.fillRect(31, 25, 66, 6); x.fillRect(31, 104, 66, 7); x.fillStyle = '#d9d4c8'; x.fillRect(0, 120, 128, 8);
  x.fillStyle = 'rgba(0,0,0,.06)'; x.fillRect(0, 0, 4, 128);
});
const ROOFTEX = canvasTex(64, 64, (x) => { x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 8; i++) { x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(0, i * 8, 64, 1.5); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(0, i * 8 + 2, 64, 1); } x.fillStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < 6; i++) x.fillRect(i * 11 + ((i % 2) * 5), 0, 1, 64); });
const MODERN = canvasTex(128, 128, (x) => {   // Bandfenster (Nachkriegs- und Bürobau)
  x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#4f6074'; x.fillRect(0, 34, 128, 58); x.fillStyle = '#8fa6bd'; for (let i = 0; i < 4; i++) x.fillRect(i * 32 + 3, 38, 26, 50); x.fillStyle = '#e9e6df'; x.fillRect(0, 28, 128, 6); x.fillRect(0, 92, 128, 5);
});
const OLDTOWN = canvasTex(128, 128, (x) => {   // Gründerzeit: hohe Fenster mit Bogen, Gesims
  x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128);
  for (const cx of [32, 96]) { x.fillStyle = '#f6f1e6'; x.fillRect(cx - 17, 18, 34, 92); x.fillStyle = '#56657a'; x.beginPath(); x.moveTo(cx - 12, 104); x.lineTo(cx - 12, 36); x.arc(cx, 36, 12, Math.PI, 0); x.lineTo(cx + 12, 104); x.fill(); x.fillStyle = '#9bb0c5'; x.fillRect(cx - 9, 40, 7, 60); x.fillRect(cx + 2, 40, 7, 60); }
  x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, 0, 128, 5); x.fillStyle = '#ece6d8'; x.fillRect(0, 112, 128, 6);
});
const SHOPS = canvasTex(256, 128, (x) => {   // Ladenzeile im Erdgeschoss: Schilderband, Schaufenster, Türen
  x.fillStyle = '#3a3440'; x.fillRect(0, 0, 256, 128); const signs = ['#c8553d', '#2f7f7a', '#d9a441', '#4b5d8c', '#7a4f7e', '#3f7f4f'];
  for (let i = 0; i < 4; i++) { x.fillStyle = signs[(i * 7 + 3) % signs.length]; x.fillRect(i * 64 + 4, 8, 56, 18); x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(i * 64 + 12, 14, 26 + (i % 3) * 6, 5); x.fillStyle = '#9db5c9'; x.fillRect(i * 64 + 6, 34, 34, 80); x.fillStyle = '#c4d6e4'; x.fillRect(i * 64 + 8, 36, 12, 76); x.fillStyle = '#26212c'; x.fillRect(i * 64 + 44, 40, 16, 78); x.fillStyle = '#b9905c'; x.fillRect(i * 64 + 56, 78, 2, 6); }
  x.fillStyle = '#d6d0c4'; x.fillRect(0, 118, 256, 10);
});
const PLINTH = canvasTex(128, 128, (x) => { x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128); x.fillStyle = 'rgba(0,0,0,.1)'; for (let i = 0; i < 8; i++) x.fillRect(0, i * 16, 128, 2); x.fillStyle = '#4d4552'; x.fillRect(48, 44, 32, 84); x.fillStyle = '#7f93a8'; x.fillRect(12, 40, 22, 40); x.fillRect(94, 40, 22, 40); });
const GOTHIC = canvasTex(128, 256, (x) => {   // Spitzbogenfenster mit Maßwerk, Strebepfeiler, Fugen
  x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 256); x.fillStyle = 'rgba(0,0,0,.07)'; for (let i = 0; i < 32; i++) x.fillRect(0, i * 8, 128, 1);
  x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, 0, 10, 256); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(10, 0, 3, 256);
  const lancet = (cx, w, y0, y1, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(cx - w, y1); x.lineTo(cx - w, y0 + w * 1.6); x.quadraticCurveTo(cx - w, y0, cx, y0 - w * 0.4); x.quadraticCurveTo(cx + w, y0, cx + w, y0 + w * 1.6); x.lineTo(cx + w, y1); x.fill(); };
  lancet(68, 34, 40, 236, 'rgba(0,0,0,.18)'); lancet(68, 28, 46, 230, '#3b4352'); x.fillStyle = 'rgba(150,170,200,.35)'; x.fillRect(46, 90, 18, 136); x.fillRect(72, 90, 18, 136);
  x.fillStyle = '#9d978b'; x.fillRect(66, 60, 4, 170); for (const y of [110, 160]) x.fillRect(40, y, 56, 3); x.beginPath(); x.arc(68, 70, 11, 0, Math.PI * 2); x.lineWidth = 3; x.strokeStyle = '#9d978b'; x.stroke();
});
const PLAIN = canvasTex(4, 4, (x) => { x.fillStyle = '#fff'; x.fillRect(0, 0, 4, 4); });

/* ---------- Geometrie-Sammler ---------- */
const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const shade = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
class Soup {
  constructor(ao = 0) { this.p = []; this.c = []; this.u = []; this.ao = ao; }
  tri(a, b, c, col, uv) { this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); if (this.ao) for (const q of [a, b, c]) { const k = 0.66 + 0.34 * Math.min(1, q[1] / this.ao); this.c.push(col[0] * k, col[1] * k, col[2] * k); } else for (let i = 0; i < 3; i++) this.c.push(col[0], col[1], col[2]); if (uv) this.u.push(...uv); else this.u.push(0.03, 0.03, 0.03, 0.03, 0.03, 0.03); }
  quad(a, b, c, d, col, uv) { this.tri(a, b, c, col, uv && [uv[0], uv[1], uv[2], uv[3], uv[4], uv[5]]); this.tri(a, c, d, col, uv && [uv[0], uv[1], uv[4], uv[5], uv[6], uv[7]]); }
  wall(a, b, h, col, floors = true) { const len = Math.hypot(b[0] - a[0], b[1] - a[1]), u1 = len / 3.6, v1 = floors ? Math.max(1, Math.round(h / 3.3)) : 0.03; this.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], col, [0, 0, u1, 0, u1, v1, 0, v1]); }
  box(x0, y0, z0, x1, y1, z1, c) { const P = (x, y, z) => [x, y, z]; this.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), c); this.quad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), c); this.quad(P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), c); this.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), c); this.quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), c); this.quad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), c); }
  mesh(map = PLAIN, extra = {}, cast = false, phong = null) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.computeVertexNormals();
    const mat = phong ? new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, map, ...phong, ...extra }) : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map, ...extra });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = SHADOWS; m.castShadow = SHADOWS && cast; return m;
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
const pairs = (f) => { const o = []; for (let i = 0; i + 1 < f.length; i += 2) o.push([f[i], f[i + 1]]); return o; };

/* ---------- Boden, Wasser, Grün ---------- */
const GROUND = hex(0x9b9588), WATER = hex(0x3f7fae), PARK = hex(0x6f9a55), FOREST = hex(0x4f7a46), PITCH = hex(0x7fae64);
const ground = new Soup(); { const s = HALF + 600; ground.quad([-s, 0, -s], [s, 0, -s], [s, 0, s], [-s, 0, s], GROUND); }
scene.add(ground.mesh());
const flats = new Soup();
for (const g of D.green) flat(flats, g.p, null, 0.04, g.k === 1 ? FOREST : g.k === 2 ? PITCH : PARK);
scene.add(flats.mesh(PLAIN, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
const waters = new Soup(); for (const w of D.water) flat(waters, w.p, null, 0.06, WATER);
const waterMesh = waters.mesh(PLAIN, {}, false, { shininess: 120, specular: 0x9fb6cc }); waterMesh.receiveShadow = false; scene.add(waterMesh);

/* ---------- Brücken: Höhenprofil (Rampen von den ebenerdigen Enden aus, bis 10 m über Wasser) ---------- */
const BKEY = (q) => Math.round(q[0] * 2) + ',' + Math.round(q[1] * 2), CONCRETE = hex(0xa9a49a), CONCRETE_D = hex(0x7d7972);
const inPoly = (p, x, z) => { let ins = false; for (let a = 0, c = p.length - 1; a < p.length; c = a++) if ((p[a][1] > z) !== (p[c][1] > z) && x < (p[c][0] - p[a][0]) * (z - p[a][1]) / (p[c][1] - p[a][1]) + p[a][0]) ins = !ins; return ins; };
const overWater = (x, z) => D.water.some((w) => w.p && inPoly(w.p, x, z));
const bways = [...D.roads.filter((r) => r.b), ...D.rails.filter((r) => r.b)];
for (const r of bways) { const out = [r.p[0]]; for (let k = 1; k < r.p.length; k++) { const a = r.p[k - 1], b = r.p[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 8); for (let i = 1; i < n; i++) out.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); out.push(b); } r.p = out; }
{
  const groundKeys = new Set(); for (const r of [...D.roads, ...D.rails]) if (!r.b) for (const q of r.p) groundKeys.add(BKEY(q));
  const nodes = new Map(), node = (q) => { const k = BKEY(q); let n = nodes.get(k); if (!n) nodes.set(k, (n = { x: q[0], z: q[1], adj: [], d: Infinity, c: null, rail: false })); return n; };
  for (const r of bways) { const rail = D.rails.includes(r); for (let k = 0; k < r.p.length - 1; k++) { const a = node(r.p[k]), b = node(r.p[k + 1]), l = Math.hypot(b.x - a.x, b.z - a.z); a.adj.push([b, l]); b.adj.push([a, l]); a.rail = b.rail = rail; } }
  for (const n of nodes.values()) if (!n.c) {   // zusammenhängende Brücke: Länge, über Wasser?
    const c = { len: 0, water: false, list: [] }, st = [n]; n.c = c;
    while (st.length) { const q = st.pop(); c.list.push(q); for (const [o, l] of q.adj) { c.len += l / 2; if (!o.c) { o.c = c; st.push(o); } } }
    c.water = c.list.some((q) => overWater(q.x, q.z)); c.H = c.water ? 10 : c.len < 35 ? 0.5 : 5.5;
  }
  for (const r of bways) for (const q of [r.p[0], r.p[r.p.length - 1]]) { const n = node(q); if (groundKeys.has(BKEY(q)) || n.adj.length <= 1) n.d = 0; }
  let todo = [...nodes.values()].filter((n) => n.d === 0);
  while (todo.length) { const next = []; for (const a of todo) for (const [b, l] of a.adj) if (a.d + l < b.d - 0.01) { b.d = a.d + l; next.push(b); } todo = next; }
  for (const r of bways) for (const q of r.p) { const n = nodes.get(BKEY(q)); q[2] = Number.isFinite(n.d) ? Math.min(n.c.H, n.d * 0.065) : 0; }
}
// Fahrbare Decks (nur Straßen) für die Höhenabfrage des Autos
const deckGrid = new Map(), DG = 20;
for (const r of D.roads) if (r.b) for (let k = 0; k < r.p.length - 1; k++) { const a = r.p[k], b = r.p[k + 1], s = { a, b, hw: r.w / 2 + 0.4 }; for (let x = Math.floor((Math.min(a[0], b[0]) - 8) / DG); x <= Math.floor((Math.max(a[0], b[0]) + 8) / DG); x++) for (let z = Math.floor((Math.min(a[1], b[1]) - 8) / DG); z <= Math.floor((Math.max(a[1], b[1]) + 8) / DG); z++) { const kk = x + ',' + z; (deckGrid.get(kk) || deckGrid.set(kk, []).get(kk)).push(s); } }
// Höhe der Fahrfläche bei (x,z) für ein Auto auf Höhe cur: Deck in der Nähe von cur, sonst Boden; null = neben dem Deck in der Luft (Geländer)
function surfaceAt(x, z, cur) {
  let best = null, bd = 1.6;
  for (const s of deckGrid.get(Math.floor(x / DG) + ',' + Math.floor(z / DG)) || []) {
    const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / l2));
    if (Math.hypot(x - s.a[0] - t * dx, z - s.a[1] - t * dz) > s.hw) continue;
    const y = (s.a[2] || 0) + ((s.b[2] || 0) - (s.a[2] || 0)) * t, d = Math.abs(y - cur); if (d < bd) { bd = d; best = y; }
  }
  if (best !== null) return best; return cur < 1.6 ? 0 : null;
}

/* ---------- Straßen ---------- */
const ROADCOL = [hex(0x3b3b44), hex(0x3f3f48), hex(0x45454e), hex(0x4a4a53), hex(0x5a5961), hex(0xb7ae9c)];
const roads = new Soup(), marks = new Soup(), CURB = hex(0xbdb8ae), bridgeSoup = new Soup();
function deckParts(L, R, p, w, rail = false) {
  const T = 1.1, PH = rail ? 0.6 : 0.95;
  for (let k = 0; k < L.length - 1; k++) {
    const a = L[k], b = L[k + 1], c = R[k], d = R[k + 1]; if (Math.max(a[1], b[1]) < 0.9) continue;
    const dn = (q) => [q[0], Math.max(0.05, q[1] - T), q[2]], up = (q) => [q[0], q[1] + PH, q[2]];
    bridgeSoup.quad(dn(a), dn(b), b, a, CONCRETE_D); bridgeSoup.quad(dn(c), dn(d), d, c, CONCRETE_D); bridgeSoup.quad(dn(a), dn(b), dn(d), dn(c), CONCRETE_D);
    bridgeSoup.quad(a, b, up(b), up(a), CONCRETE); bridgeSoup.quad(c, d, up(d), up(c), CONCRETE);
  }
  let acc = 0;
  for (let k = 0; k < p.length - 1; k++) { const l = Math.hypot(p[k + 1][0] - p[k][0], p[k + 1][1] - p[k][1]); acc += l; const h = p[k][2] || 0; if (acc < 36 || h < 3.2) continue; acc = 0; const s = Math.min(w * 0.3, 3); bridgeSoup.box(p[k][0] - s, 0, p[k][1] - s, p[k][0] + s, h - T + 0.2, p[k][1] + s, CONCRETE); }
}
const order = D.roads.map((r, i) => i).sort((a, b) => D.roads[b].c - D.roads[a].c);
for (const i of order) {
  const r = D.roads[i], p = r.p, n = p.length; if (n < 2) continue;
  const y = 0.1 + (6 - r.c) * 0.035 + (r.b ? 0.05 : 0), hw = r.w / 2, L = [], R = [];
  for (let k = 0; k < n; k++) {
    const a = p[Math.max(0, k - 1)], b = p[Math.min(n - 1, k + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const yk = y + (p[k][2] || 0); L.push([p[k][0] - dz * hw, yk, p[k][1] + dx * hw]); R.push([p[k][0] + dz * hw, yk, p[k][1] - dx * hw]);
  }
  const col = ROADCOL[Math.min(5, r.c)];
  for (let k = 0; k < n - 1; k++) roads.quad(L[k], R[k], R[k + 1], L[k + 1], col);
  if (r.c <= 3 && r.w >= 4) for (const side of [L, R]) for (let k = 0; k < n - 1; k++) { const a = side[k], b = side[k + 1], o = side === L ? 1 : -1, dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l * 0.28 * o, nz = dx / l * 0.28 * o; marks.quad([a[0], a[1] + 0.04, a[2]], [b[0], b[1] + 0.04, b[2]], [b[0] + nx, b[1] + 0.04, b[2] + nz], [a[0] + nx, a[1] + 0.04, a[2] + nz], CURB); }
  if (r.b) deckParts(L, R, p, r.w);
  // Mittelstrich (gestrichelt) auf breiteren Straßen
  if (r.c <= 2 && r.w >= 5.5 && !(r.o && r.w < 8)) {
    let acc = 0; const lw = 0.07;
    for (let k = 0; k < n - 1; k++) {
      const dx = p[k + 1][0] - p[k][0], dz = p[k + 1][1] - p[k][1], l = Math.hypot(dx, dz); if (l < 0.1) continue; const ux = dx / l, uz = dz / l;
      const ya = p[k][2] || 0, yb = p[k + 1][2] || 0; for (let t = 0; t < l; t += 1) { if (Math.floor((acc + t) / 3) % 2 !== 0) continue; const x0 = p[k][0] + ux * t, z0 = p[k][1] + uz * t, x1 = x0 + ux, z1 = z0 + uz, MY = y + 0.02 + ya + (yb - ya) * t / l; marks.quad([x0 - uz * lw, MY, z0 + ux * lw], [x0 + uz * lw, MY, z0 - ux * lw], [x1 + uz * lw, MY, z1 - ux * lw], [x1 - uz * lw, MY, z1 + ux * lw], [0.82, 0.8, 0.7]); }
      acc += l;
    }
  }
}
scene.add(roads.mesh()); scene.add(marks.mesh()); scene.add(bridgeSoup.mesh(PLAIN, {}, true));

/* ---------- Gleise ---------- */
const rails = new Soup(), BALLAST = hex(0x8a847b), STEEL = hex(0x2e2a33), SLEEP = hex(0x6a5b4d);
for (const r of D.rails) {
  const p = r.p, heavy = r.k === 0, w = heavy ? 3.4 : 0, y = 0.34, off = 0.72;
  for (let k = 0; k < p.length - 1; k++) {
    const dx = p[k + 1][0] - p[k][0], dz = p[k + 1][1] - p[k][1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
    const ya = p[k][2] || 0, yb = p[k + 1][2] || 0, strip = (o, hw, yy, col) => rails.quad([p[k][0] + nx * (o - hw), yy + ya, p[k][1] + nz * (o - hw)], [p[k][0] + nx * (o + hw), yy + ya, p[k][1] + nz * (o + hw)], [p[k + 1][0] + nx * (o + hw), yy + yb, p[k + 1][1] + nz * (o + hw)], [p[k + 1][0] + nx * (o - hw), yy + yb, p[k + 1][1] + nz * (o - hw)], col);
    if (heavy) strip(0, w / 2, y, BALLAST);
    strip(-off, 0.09, y + 0.05, STEEL); strip(off, 0.09, y + 0.05, STEEL);
    if (heavy && l > 0.8) for (let t = 0.4; t < l; t += 0.9) { const x = p[k][0] + dx / l * t, z = p[k][1] + dz / l * t; const yy = y + 0.03 + ya + (yb - ya) * t / l; rails.quad([x - nx * 1.25, yy, z - nz * 1.25], [x + nx * 1.25, yy, z + nz * 1.25], [x + nx * 1.25 + dx / l * 0.28, yy, z + nz * 1.25 + dz / l * 0.28], [x - nx * 1.25 + dx / l * 0.28, yy, z - nz * 1.25 + dz / l * 0.28], SLEEP); }
  }
}
for (const r of D.rails) if (r.b) { const hw = r.k === 0 ? 2.4 : 1.7, L = [], R = []; for (let k = 0; k < r.p.length; k++) { const a = r.p[Math.max(0, k - 1)], b = r.p[Math.min(r.p.length - 1, k + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const yk = 0.3 + (r.p[k][2] || 0); L.push([r.p[k][0] - dz * hw, yk, r.p[k][1] + dx * hw]); R.push([r.p[k][0] + dz * hw, yk, r.p[k][1] - dx * hw]); } deckParts(L, R, r.p, hw * 2, true); }
scene.add(rails.mesh());

/* ---------- Gebäude ---------- */
const WALLS = [0xece0c8, 0xdccdaa, 0xcdb08f, 0xc29274, 0xb4826a, 0xd3ccc2, 0xc3beb4, 0xeadabb, 0xb9b5ac].map(hex);
const TILE = [0xa8553f, 0x9a4a38, 0xb4624a, 0x8f4a3c].map(hex), SLATE = [0x4a4854, 0x57535c, 0x433f4a].map(hex), FLATC = [0x8a8a90, 0x7d7d84, 0x95949a].map(hex);
const bwalls = new Soup(7), bmodern = new Soup(7), bold = new Soup(7), bstone = new Soup(14), bshops = new Soup(), bplinth = new Soup(), broofs = new Soup(), bflat = new Soup(), grid = new Map(), CELL = 24, key = (x, z) => Math.floor(x / CELL) + ',' + Math.floor(z / CELL), solids = [];
const roadNear = new Map(), RN = 20; for (const r of D.roads) { if (r.c > 4) continue; for (const q of r.p) { const k = Math.floor(q[0] / RN) + ',' + Math.floor(q[1] / RN); roadNear.set(k, (roadNear.get(k) || 0) + 1); } for (let k = 0; k < r.p.length - 1; k++) { const a = r.p[k], b = r.p[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t < l; t += RN / 2) { const x = a[0] + (b[0] - a[0]) * t / l, z = a[1] + (b[1] - a[1]) * t / l, kk = Math.floor(x / RN) + ',' + Math.floor(z / RN); roadNear.set(kk, (roadNear.get(kk) || 0) + 1); } } }
const byRoad = (x, z) => { for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (roadNear.get((Math.floor(x / RN) + dx) + ',' + (Math.floor(z / RN) + dz))) return true; return false; };
// Erdgeschoss-Band entlang des Grundrisses (nach außen versetzt): Läden an Straßen, sonst Sockel mit Tür
function groundFloor(foot, h) {
  if (h < 6 || foot.length < 3) return; const cx = foot.reduce((s, q) => s + q[0], 0) / foot.length, cz = foot.reduce((s, q) => s + q[1], 0) / foot.length, shop = byRoad(cx, cz) && rnd() < 0.8, soup = shop ? bshops : bplinth, tint = shop ? [1, 1, 1] : shade(pick(WALLS), 0.82), H = shop ? 3.9 : 3.2;
  for (let i = 0; i < foot.length; i++) {
    const a = foot[i], b = foot[(i + 1) % foot.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 3.5) continue;
    let nx = -dz / l, nz = dx / l; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
    const o = 0.09, u1 = l / (shop ? 16 : 8); soup.quad([a[0] + nx * o, 0.05, a[1] + nz * o], [b[0] + nx * o, 0.05, b[1] + nz * o], [b[0] + nx * o, H, b[1] + nz * o], [a[0] + nx * o, H, a[1] + nz * o], tint, [0, 0, u1, 0, u1, 1, 0, 1]);
  }
}
function addSolid(poly, bb, top = 999) { const idx = solids.length; solids.push({ p: poly, bb, top }); for (let x = Math.floor(bb[0] / CELL); x <= Math.floor(bb[2] / CELL); x++) for (let z = Math.floor(bb[1] / CELL); z <= Math.floor(bb[3] / CELL); z++) { const k = x + ',' + z; (grid.get(k) || grid.set(k, []).get(k)).push(idx); } }
const bboxOf = (p) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } return [a, b, c, d]; };
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
function extrudeOsm(poly, holes, h, wall, roof, floors = true) {
  let o = poly; if (signedArea(o) < 0) o = o.slice().reverse();
  const ring = (r, rev) => { for (let i = 0, n = r.length; i < n; i++) { const a = r[i], b = r[(i + 1) % n]; if (rev) bwalls.wall(b, a, h, wall, floors); else bwalls.wall(a, b, h, wall, floors); } };
  ring(o, false); for (const hole of holes || []) ring(hole, true);
  flat(bflat, o, holes, h, roof);
}
const STONE = hex(0xd2cab9), STONEDARK = hex(0xb0a898);
function addLod2(b) {
  const near = D.landmark && b.p.length ? pairs(b.p).some((q) => Math.hypot(q[0] - D.landmark[0], q[1] - D.landmark[1]) < 35) : false, cathedral = near && b.h > 35;
  const wall = cathedral ? STONE : shade(pick(WALLS), 0.92 + rnd() * 0.16), steep = rnd() < 0.55, roofCol = cathedral ? STONEDARK : steep ? (rnd() < 0.6 ? pick(TILE) : pick(SLATE)) : pick(FLATC);
  const fp = pairs(b.p), pylon = b.c && b.h > 30 && fp.length, pcx = pylon ? fp.reduce((s, q) => s + q[0], 0) / fp.length : 0, pcz = pylon ? fp.reduce((s, q) => s + q[1], 0) / fp.length : 0, PS = 0.4;
  const W = b.w, R = b.r, v = pylon ? (a, k) => [pcx + (a[k] / 10 - pcx) * PS, a[k + 1] / 10, pcz + (a[k + 2] / 10 - pcz) * PS] : (a, k) => [a[k] / 10, a[k + 1] / 10, a[k + 2] / 10], target = pylon ? bflat : cathedral ? bstone : (!steep && b.h > 16) ? bmodern : steep && rnd() < 0.5 ? bold : bwalls, cellW = cathedral ? 5.5 : target === bold ? 4.4 : target === bmodern ? 6 : 3.6, flH = cathedral ? 17 : target === bold ? 3.8 : 3.3;
  for (let k = 0; k + 8 < W.length; k += 9) {
    const p0 = v(W, k), p1 = v(W, k + 3), p2 = v(W, k + 6);
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    let nx = uy * vz - uz * vy, nz = ux * vy - uy * vx; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    const tx = -nz, tz = nx, cell = cellW, fl = flH;
    if (pylon) { bflat.tri(p0, p1, p2, CONCRETE); continue; }
    target.tri(p0, p1, p2, wall, [(p0[0] * tx + p0[2] * tz) / cell, p0[1] / fl, (p1[0] * tx + p1[2] * tz) / cell, p1[1] / fl, (p2[0] * tx + p2[2] * tz) / cell, p2[1] / fl]);
  }
  for (let k = 0; k + 8 < R.length; k += 9) {
    const p0 = v(R, k), p1 = v(R, k + 3), p2 = v(R, k + 6);
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    if (Math.abs(ny) / l > 0.94) bflat.tri(p0, p1, p2, roofCol); else { const hl = Math.hypot(nx, nz) || 1, tx = -nz / hl, tz = nx / hl; broofs.tri(p0, p1, p2, roofCol, [(p0[0] * tx + p0[2] * tz) / 1.1, p0[1] / 0.9, (p1[0] * tx + p1[2] * tz) / 1.1, p1[1] / 0.9, (p2[0] * tx + p2[2] * tz) / 1.1, p2[1] / 0.9]); }
  }
  const foot = pairs(b.p), f = b.f || '', minor = f.startsWith('51009'); if (foot.length >= 3) { if (!b.c && !(minor && b.h < 2.5)) addSolid(foot, bboxOf(foot), b.h); if (!cathedral && !minor && (!f || f.startsWith('31001_1') || f.startsWith('31001_2'))) groundFloor(foot, b.h); }
}
if (LOD) for (const b of D.lod2) addLod2(b);
let dom = null;
for (const b of D.buildings) {
  const wall = shade(pick(WALLS), 0.9 + rnd() * 0.18), roof = pick(SLATE);
  if (b.k === 'dom' && !LOD) { dom = b; extrudeOsm(b.p, b.i, 46, hex(0xa29c92), hex(0x6a6770), false); addSolid(b.p, bboxOf(b.p)); continue; }
  if (b.k === 'dom') continue;
  extrudeOsm(b.p, b.i, b.h, b.ch ? hex(0xa39d92) : wall, b.ch ? hex(0x5b5961) : roof);
  if (b.p.length >= 3) { addSolid(b.p, bboxOf(b.p)); if (!b.ch) groundFloor(b.p, b.h); }
}
if (dom) {   // ohne Landesdaten: Dom-Türme von Hand (Längsachse aus dem Grundriss)
  const pts = dom.p, cx = pts.reduce((s, q) => s + q[0], 0) / pts.length, cz = pts.reduce((s, q) => s + q[1], 0) / pts.length;
  let sxx = 0, sxz = 0, szz = 0; for (const q of pts) { const x = q[0] - cx, z = q[1] - cz; sxx += x * x; sxz += x * z; szz += z * z; }
  const th = 0.5 * Math.atan2(2 * sxz, sxx - szz), ax = [Math.cos(th), Math.sin(th)], px = [-ax[1], ax[0]];
  let lo = 1e9, hi = -1e9; for (const q of pts) { const t = (q[0] - cx) * ax[0] + (q[1] - cz) * ax[1]; lo = Math.min(lo, t); hi = Math.max(hi, t); }
  const westIsLo = (cx + ax[0] * lo) < (cx + ax[0] * hi), end = westIsLo ? lo : hi, sgn = westIsLo ? 1 : -1, stone = hex(0x9d978c), dark = hex(0x5f5c63);
  for (const s of [-1, 1]) {
    const bx = cx + ax[0] * (end + sgn * 9) + px[0] * s * 13, bz = cz + ax[1] * (end + sgn * 9) + px[1] * s * 13, w = 9, c = (u, vv) => [bx + ax[0] * u + px[0] * vv, bz + ax[1] * u + px[1] * vv];
    const corners = [c(-w, -w), c(w, -w), c(w, w), c(-w, w)];
    for (let i = 0; i < 4; i++) bwalls.wall(corners[i], corners[(i + 1) % 4], 118, stone, false);
    const top = c(0, 0), step = [[-w * 0.72, -w * 0.72], [w * 0.72, -w * 0.72], [w * 0.72, w * 0.72], [-w * 0.72, w * 0.72]].map(([u, vv]) => c(u, vv));
    for (let i = 0; i < 4; i++) { const a = corners[i], b = corners[(i + 1) % 4], a2 = step[i], b2 = step[(i + 1) % 4]; bflat.quad([a[0], 118, a[1]], [b[0], 118, b[1]], [b2[0], 118, b2[1]], [a2[0], 118, a2[1]], dark); bwalls.quad([a2[0], 118, a2[1]], [b2[0], 118, b2[1]], [b2[0], 124, b2[1]], [a2[0], 124, a2[1]], stone); bflat.tri([a2[0], 124, a2[1]], [b2[0], 124, b2[1]], [top[0], 157, top[1]], dark); }
    addSolid(corners, bboxOf(corners));
  }
}
scene.add(bwalls.mesh(WINDOWS, {}, true), bmodern.mesh(MODERN, {}, true), bold.mesh(OLDTOWN, {}, true), bstone.mesh(GOTHIC, {}, true), bshops.mesh(SHOPS, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), bplinth.mesh(PLINTH, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), broofs.mesh(ROOFTEX, {}, true), bflat.mesh(PLAIN, {}, true));

/* ---------- Bäume ---------- */
function blocked(x, z, y = 0) {
  for (const i of grid.get(key(x, z)) || []) {
    const s = solids[i], b = s.bb; if (s.top < y + 0.3 || x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
    let inside = false; const p = s.p;
    for (let a = 0, c = p.length - 1; a < p.length; c = a++) if ((p[a][1] > z) !== (p[c][1] > z) && x < (p[c][0] - p[a][0]) * (z - p[a][1]) / (p[c][1] - p[a][1]) + p[a][0]) inside = !inside;
    if (inside) return true;
  }
  return false;
}
{
  const trees = (D.trees || []).filter(([x, z]) => !blocked(x, z)), n = trees.length;
  if (n) {
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.22, 2.8, 6), new THREE.MeshLambertMaterial({ color: 0x5b4636 }), n);
    const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), n), m = new THREE.Matrix4(), col = new THREE.Color();
    trees.forEach(([x, z], i) => { const s = 0.8 + rnd() * 0.7; m.compose(new THREE.Vector3(x, 1.5, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)); trunk.setMatrixAt(i, m); m.compose(new THREE.Vector3(x, 4.2 * s + 0.3, z), new THREE.Quaternion(), new THREE.Vector3(s, s * 1.15, s)); crown.setMatrixAt(i, m); crown.setColorAt(i, col.setHSL(0.25 + rnd() * 0.07, 0.42, 0.28 + rnd() * 0.12)); });
    trunk.frustumCulled = crown.frustumCulled = false; trunk.castShadow = crown.castShadow = SHADOWS; scene.add(trunk, crown);
  }
}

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

/* ---------- Züge und Straßenbahnen (auf dem echten Gleisnetz) ---------- */
const nodeMap = [new Map(), new Map()], RK = (p) => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2), grpOf = (r) => (r.k === 0 ? 0 : 1);
D.rails.forEach((r, i) => { if (r.p.length < 2) return; const m = nodeMap[grpOf(r)]; for (const [pt, atStart] of [[r.p[0], true], [r.p[r.p.length - 1], false]]) { const k = RK(pt); (m.get(k) || m.set(k, []).get(k)).push({ w: i, atStart }); } });
const lengthOf = (pts) => { let l = 0; for (let i = 0; i < pts.length - 1; i++) l += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); return l; };
function buildRoute(start) {
  const g = grpOf(D.rails[start]), used = new Set([start]); let pts = D.rails[start].p.slice();
  for (let hop = 0; hop < 14 && lengthOf(pts) < 1600; hop++) {
    const end = pts[pts.length - 1], back = pts[Math.max(0, pts.length - 4)]; let tx = end[0] - back[0], tz = end[1] - back[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    let best = null, bc = 0.8;
    for (const c of nodeMap[g].get(RK(end)) || []) {
      if (used.has(c.w)) continue; const q = D.rails[c.w].p, n = q.length, a = c.atStart ? q[0] : q[n - 1], b = c.atStart ? q[Math.min(3, n - 1)] : q[Math.max(0, n - 1 - 3)];
      let dx = b[0] - a[0], dz = b[1] - a[1]; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl; const cs = dx * tx + dz * tz;
      if (cs > bc) { bc = cs; best = c; }
    }
    if (!best) break; used.add(best.w); const q = D.rails[best.w].p.slice(); if (!best.atStart) q.reverse(); pts = pts.concat(q.slice(1));
  }
  return pts;
}
const mkRoute = (pts) => { const cum = [0]; for (let i = 0; i < pts.length - 1; i++) cum.push(cum[i] + Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])); return { pts, cum, len: cum[cum.length - 1] }; };
function sample(rt, s) {
  s = Math.max(0, Math.min(rt.len - 0.001, s)); let lo = 0, hi = rt.cum.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (rt.cum[mid] <= s) lo = mid; else hi = mid; }
  const a = rt.pts[lo], b = rt.pts[lo + 1], t = (s - rt.cum[lo]) / ((rt.cum[lo + 1] - rt.cum[lo]) || 1); return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, y: (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * t, h: Math.atan2(b[0] - a[0], b[1] - a[1]) };
}
function carriageMesh(len, wid, hgt, body, stripe, nose) {
  const s = new Soup(), glass = hex(0x28344a), roof = hex(0xb9bcc4), dark = hex(0x24212b), hw = wid / 2;
  s.box(-hw, 0.55, -len / 2, hw, hgt, len / 2, body); s.box(-hw - 0.01, 1.35, -len / 2 + 0.4, hw + 0.01, 2.35, len / 2 - 0.4, glass); s.box(-hw - 0.012, 0.95, -len / 2, hw + 0.012, 1.2, len / 2, stripe);
  s.box(-hw * 0.9, hgt, -len / 2 + 1, hw * 0.9, hgt + 0.25, len / 2 - 1, roof); s.box(-hw * 0.8, 0.3, -len / 2 + 2, hw * 0.8, 0.55, len / 2 - 2, dark);
  for (const sgn of [-1, 1]) s.box(-hw * 0.7, 0.5, sgn * (len / 2 - 3) - 1, hw * 0.7, 0.9, sgn * (len / 2 - 3) + 1, dark);
  if (nose) for (const sgn of [-1, 1]) { s.box(-hw + 0.3, 0.9, sgn * len / 2, -hw + 0.7, 1.2, sgn * (len / 2 + 0.05), hex(0xfff3cf)); s.box(hw - 0.7, 0.9, sgn * len / 2, hw - 0.3, 1.2, sgn * (len / 2 + 0.05), hex(0xfff3cf)); }
  return s.mesh(PLAIN, {}, true);
}
const trains = [];
function addTrain(startIdx, kind) {
  const rt = mkRoute(buildRoute(startIdx)), heavy = kind === 'rail', n = heavy ? 5 : 3, L = heavy ? 24 : 10.5, gap = 0.9, total = n * (L + gap);
  if (rt.len < total + 40) return false;
  const pal = heavy ? [hex(0xe9ecef), hex(0x1f9c97)] : [hex(0xf0eadc), hex(0xd6455c)], group = new THREE.Group(), cars = [];
  for (let i = 0; i < n; i++) { const m = carriageMesh(L, heavy ? 2.9 : 2.4, heavy ? 3.7 : 3.3, pal[0], pal[1], i === 0 || i === n - 1); group.add(m); cars.push(m); }
  scene.add(group);
  trains.push({ rt, cars, L, gap, s: total + 5 + Math.random() * Math.max(1, rt.len - total - 10), dir: Math.random() < 0.5 ? 1 : -1, v: 0, vmax: heavy ? 15 + Math.random() * 6 : 7.5 + Math.random() * 2, kind });
  return true;
}
{
  const lm = D.landmark || [0, 0], mid = (r) => r.p[Math.floor(r.p.length / 2)];
  const cand = (pred, maxD) => D.rails.map((r, i) => ({ r, i })).filter(({ r }) => r.p.length >= 3 && pred(r) && Math.hypot(mid(r)[0] - lm[0], mid(r)[1] - lm[1]) < maxD).sort((a, b) => lengthOf(b.r.p) - lengthOf(a.r.p));
  let made = 0, usedStarts = []; const far = (i) => usedStarts.every((j) => Math.hypot(mid(D.rails[i])[0] - mid(D.rails[j])[0], mid(D.rails[i])[1] - mid(D.rails[j])[1]) > 30);
  for (const { i } of cand((r) => r.k === 0 && lengthOf(r.p) > 60, 700)) { if (made >= 6) break; if (far(i) && addTrain(i, 'rail')) { made++; usedStarts.push(i); } }
  made = 0; usedStarts = [];
  for (const { i } of cand((r) => r.k !== 0 && lengthOf(r.p) > 40, 900)) { if (made >= 5) break; if (far(i) && addTrain(i, 'tram')) { made++; usedStarts.push(i); } }
}
function moveTrains(dt) {
  for (const t of trains) {
    const total = t.cars.length * (t.L + t.gap), end = t.dir > 0 ? t.rt.len - 2 : total + 2;
    const ahead = t.dir > 0 ? end - t.s : t.s - end, want = ahead < 25 ? Math.max(1.5, t.vmax * ahead / 25) : t.vmax;
    t.v += (want - t.v) * Math.min(1, dt * 0.6);
    t.s += t.dir * t.v * dt; if ((t.dir > 0 && t.s >= end) || (t.dir < 0 && t.s <= end)) { t.dir = -t.dir; t.v = 0.5; }
    t.cars.forEach((m, k) => { const q = sample(t.rt, t.s - t.dir * (k * (t.L + t.gap) + t.L / 2)); m.position.set(q.x, 0.45 + q.y, q.z); m.rotation.y = q.h; });
  }
}

/* ---------- Auto ---------- */
const car = { x: 0, z: 0, y: 0, pitch: 0, h: 0, v: 0, steer: 0 }, carGroup = new THREE.Group();
{
  // Kompakter Kombi: Unterbau, abgeschrägte Haube und Heck, schmalere Kabine mit Scheiben, runde Räder, Lichter
  const s = new Soup(), g = new Soup(), body = hex(0xc8323f), trim = hex(0x1d1a22), glass = hex(0x22324a), W = 0.88, Wt = 0.72;
  s.box(-W, 0.28, -2.15, W, 0.78, 2.15, body); s.box(-W - 0.02, 0.24, -2.18, W + 0.02, 0.42, 2.18, trim);
  // Haube und Heck leicht schräg, Kabine trapezförmig
  s.quad([-W, 0.78, 2.15], [W, 0.78, 2.15], [W, 0.92, 1.1], [-W, 0.92, 1.1], body); s.quad([-W, 0.78, -2.15], [W, 0.78, -2.15], [W, 0.95, -1.55], [-W, 0.95, -1.55], body);
  s.box(-W, 0.78, -1.55, W, 0.95, 1.1, body);
  const c0 = [[-W, 0.95, 1.1], [W, 0.95, 1.1], [W, 0.95, -1.55], [-W, 0.95, -1.55]], c1 = [[-Wt, 1.52, 0.35], [Wt, 1.52, 0.35], [Wt, 1.52, -1.4], [-Wt, 1.52, -1.4]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(c0[i], c0[j], c1[j], c1[i], glass); }
  s.quad(c1[0], c1[1], c1[2], c1[3], body);
  for (const sx of [-1, 1]) { s.box(sx * W - 0.04, 0.95, -0.55, sx * W + 0.04, 1.4, -0.47, trim); s.box(sx * (W + 0.02) - 0.06, 1.0, 0.95, sx * (W + 0.02) + 0.06, 1.1, 1.08, body); }
  for (const sx of [-1, 1]) { s.box(sx * 0.62 - 0.2, 0.56, 2.13, sx * 0.62 + 0.2, 0.7, 2.19, hex(0xfff6dc)); s.box(sx * 0.66 - 0.18, 0.58, -2.19, sx * 0.66 + 0.18, 0.72, -2.13, hex(0xb3121c)); }
  s.box(-0.28, 0.46, 2.15, 0.28, 0.58, 2.2, trim); s.box(-0.3, 0.42, -2.21, 0.3, 0.52, -2.16, hex(0xe8e8e8));
  const paint = s.mesh(PLAIN, {}, true, { shininess: 70, specular: 0x8a8a8a }), win = g.mesh(PLAIN, {}, true, { shininess: 140, specular: 0xd0d8e8 });
  carGroup.add(paint, win);
  const tyre = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 18).rotateZ(Math.PI / 2), rim = new THREE.CylinderGeometry(0.22, 0.22, 0.28, 12).rotateZ(Math.PI / 2);
  const tm = new THREE.MeshLambertMaterial({ color: 0x18161c }), rm = new THREE.MeshPhongMaterial({ color: 0xb9bec6, shininess: 90 });
  for (const [x, z] of [[-0.8, -1.38], [0.8, -1.38], [-0.8, 1.38], [0.8, 1.38]]) { const t = new THREE.Mesh(tyre, tm), r = new THREE.Mesh(rim, rm); t.position.set(x, 0.36 - 0.32, z); r.position.copy(t.position); t.castShadow = SHADOWS; carGroup.add(t, r); }
  scene.add(carGroup);
}
const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.7, 16), new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0.28, transparent: true })); shadow.rotation.x = -Math.PI / 2; shadow.scale.set(0.62, 1.25, 1); scene.add(shadow);
function hits(x, z, h) {
  const s = Math.sin(h), c = Math.cos(h);
  for (const [lx, lz] of [[-0.9, -2.1], [0.9, -2.1], [-0.9, 2.1], [0.9, 2.1], [0, 2.2], [0, -2.2]]) { const px = x + c * lx + s * lz, pz = z - s * lx + c * lz; if (blocked(px, pz, car.y) || (car.y >= 1.6 && surfaceAt(px, pz, car.y) === null)) return true; }
  return false;
}
function spawn() {
  const target = D.spawn || [0, 0]; let best = null, bd = 1e9;
  for (const r of D.roads) { if (r.c > 2 || r.b || r.p.length < 2 || r.w < 5) continue; for (let k = 0; k < r.p.length - 1; k++) { const a = r.p[k], b = r.p[k + 1], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, d = Math.hypot(mx - target[0], mz - target[1]); if (d < bd && !blocked(mx, mz)) { bd = d; best = [mx, mz, Math.atan2(b[0] - a[0], b[1] - a[1])]; } } }
  Object.assign(car, { x: best[0], z: best[1], y: 0, pitch: 0, h: best[2], v: 0, steer: 0 });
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
addEventListener('pointerdown', (e) => { if (e.target.closest('#touch') || e.target.closest('#cities')) return; drag = { x: e.clientX, y: e.clientY }; });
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
  const nx = car.x + Math.sin(nh) * car.v * dt, nz = car.z + Math.cos(nh) * car.v * dt;
  if (!hits(nx, nz, nh)) { car.x = nx; car.z = nz; car.h = nh; }
  else if (!hits(nx, car.z, nh)) { car.x = nx; car.h = nh; car.v *= 0.82; }
  else if (!hits(car.x, nz, nh)) { car.z = nz; car.h = nh; car.v *= 0.82; }
  else car.v *= -0.25;
  { const sy = surfaceAt(car.x, car.z, car.y); car.y = sy === null ? car.y : car.y + (sy - car.y) * Math.min(1, dt * 12);
    const fx = Math.sin(car.h) * 1.8, fz = Math.cos(car.h) * 1.8, yf = surfaceAt(car.x + fx, car.z + fz, car.y), yb = surfaceAt(car.x - fx, car.z - fz, car.y);
    const want = yf === null || yb === null ? 0 : Math.atan2(yf - yb, 3.6); car.pitch += (want - car.pitch) * Math.min(1, dt * 8); }
  const lim = HALF - 6; car.x = Math.max(-lim, Math.min(lim, car.x)); car.z = Math.max(-lim, Math.min(lim, car.z));
}

/* ---------- Kamera und Anzeige ---------- */
const cam = new THREE.Vector3(), look = new THREE.Vector3(); let camInit = false, hudT = 0;
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
function place(dt) {
  carGroup.position.set(car.x, 0.32 + car.y, car.z); carGroup.rotation.order = 'YXZ'; carGroup.rotation.y = car.h; carGroup.rotation.x = -car.pitch; shadow.position.set(car.x, 0.2 + car.y, car.z); shadow.rotation.z = -car.h;
  let want, at;
  if (view === 'follow') { const back = 7.2 + Math.min(3, Math.abs(car.v) / 12); want = new THREE.Vector3(car.x - Math.sin(car.h) * back, car.y + 3.1 + Math.abs(car.v) / 18, car.z - Math.cos(car.h) * back); at = new THREE.Vector3(car.x + Math.sin(car.h) * 6, car.y + 1.4, car.z + Math.cos(car.h) * 6); }
  else { const d = orbit.dist, cy = Math.cos(orbit.pitch), sy = Math.sin(orbit.pitch); want = new THREE.Vector3(car.x + Math.sin(orbit.yaw) * cy * d, sy * d + 4, car.z + Math.cos(orbit.yaw) * cy * d); at = new THREE.Vector3(car.x, 0, car.z); }
  if (!camInit) { cam.copy(want); look.copy(at); camInit = true; }
  const k = view === 'follow' ? Math.min(1, dt * 5.5) : Math.min(1, dt * 4);
  cam.lerp(want, k); look.lerp(at, k); camera.position.copy(cam); camera.lookAt(look); scene.userData.sky.position.copy(cam);
  if (SHADOWS) { if (view === 'follow') aimSun(car.x + Math.sin(car.h) * 40, car.z + Math.cos(car.h) * 40, 110); else aimSun(look.x, look.z, Math.min(700, Math.max(120, orbit.dist * 0.9))); }
  const fn = view === 'follow' ? 160 : orbit.dist * 2.2, ff = view === 'follow' ? 950 : orbit.dist * 7; scene.fog.near += (fn - scene.fog.near) * Math.min(1, dt * 3); scene.fog.far += (ff - scene.fog.far) * Math.min(1, dt * 3);
}
let last = performance.now(), frames = 0, fpsT = 0, fps = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  drive(dt); moveTrains(dt); place(dt); renderer.render(scene, camera);
  frames++; fpsT += dt; if (fpsT > 1) { fps = frames / fpsT; frames = 0; fpsT = 0; }
  hudT += dt; if (hudT > 0.2) { hudT = 0; $('kmh').textContent = Math.round(Math.abs(car.v) * 3.6); const s = streetAt(car.x, car.z); if (s) $('street').textContent = s; }
  requestAnimationFrame(frame);
}
$('boot').remove(); requestAnimationFrame(frame);
window.__eu = { surfaceAt, car, THREE, scene, camera, renderer, data: D, solids, trains, setView: (v) => { view = v; }, orbit, spawn, fps: () => fps, calls: () => renderer.info.render.calls, tris: () => renderer.info.render.triangles, streetAt, keys, lod: LOD };
