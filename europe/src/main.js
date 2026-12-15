// Europe Edition (Prototyp): echte Städte auf OpenStreetMap- und Landesdaten, fahrbares Auto, Züge und Straßenbahnen.
// Kartendaten © OpenStreetMap-Mitwirkende (ODbL). Gebäudemodelle (Köln, Düsseldorf): Geobasis NRW, Datenlizenz Deutschland – Zero 2.0.
import * as THREE from '../vendor/three.module.js';
import { createTouch } from './touch.js';
import { createNavi } from './navi.js';
import { createDayNight } from './daynight.js';
import { createTours } from './tours.js';
import { createAirport } from './airport.js';
import { heroCar, SHAPES } from './nb/vehiclemodels.js';
import { createLife } from './life.js';   // Automodelle aus Neon Bay
import { createLandmarks, replaceList } from './landmarks.js';
import { createAltstadt, altReplace, altClip } from './altstadt.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search), TEST = params.has('test');
const city = params.get('city') || 'koeln';
const Z45 = city === 'duesseldorf' && params.get('zeit') === '1945';   // Zeitstufe Kriegsende (src/era1945.js)
// Daten: gekachelt (data/<stadt>/meta.json + Kacheln, für große Städte) oder ein Block (data/<stadt>.json)
let D, CHUNKED = false;
{ const IDX = await (await fetch('data/index.json')).json(); CHUNKED = IDX[city] === 'chunked'; D = await (await fetch(CHUNKED ? `data/${city}/meta.json` : `data/${city}.json`)).json(); }
document.getElementById('street').textContent = D.name || '';   // bis eine benannte Straße erreicht ist
const HALF = D.half, LOD = CHUNKED || !!(D.lod2 && D.lod2.length);
for (const a of document.querySelectorAll('#cities a')) a.classList.toggle('on', a.dataset.city === city && a.hasAttribute('data-game') === params.has('spiel'));

/* ---------- Szene ---------- */
// Sparversion: viele Android-Geräte haben weniger Grafikspeicher als iPhones. Erzwingen mit ?lite, abschalten mit ?lite=0.
const LITE = params.get('lite') !== '0' && (params.has('lite') || /Android/i.test(navigator.userAgent) || (() => { try { return localStorage.getItem('eu-lite') === '1'; } catch (e) { return false; } })());
const WEIT = LITE ? 0.6 : 1;   // Umkreis, in dem Kacheln mit Details geladen werden
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: !TEST && !LITE, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
const COARSE = matchMedia('(pointer: coarse)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, LITE ? 1.15 : COARSE ? 1.6 : 2));   // Handy: 3-fach-Displays kosten sonst nur Bildrate
const SHADOWS = params.has('shadow');   // Schatten nur auf Wunsch (?shadow): kosten viel Leistung renderer.shadowMap.enabled = SHADOWS; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), SKY = 0xc2d8ec;
scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 160, 950);
{   // Himmel mit Farbverlauf: am Horizont dunstig, oben tiefer blau (folgt der Kamera)
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3500, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color(0x5f98d6) }, hor: { value: new THREE.Color(SKY) } }, vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader: `uniform vec3 top; uniform vec3 hor; varying float h; void main(){ float t = pow(clamp(h,0.0,1.0),0.55); gl_FragColor = vec4(mix(hor, top, t), 1.0);
#include <colorspace_fragment>
}` }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky); scene.userData.sky = sky;
}
const hemi = new THREE.HemisphereLight(0xdfe9f7, 0x6a6470, 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe2bd, 2.1), SUNDIR = new THREE.Vector3(-260, 340, 180).normalize(); sun.position.copy(SUNDIR).multiplyScalar(500); scene.add(sun, sun.target);
if (SHADOWS) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.5; sun.shadow.camera.near = 10; sun.shadow.camera.far = 1600; }
function aimSun(x, z, size) { const c = sun.shadow.camera; if (c.right !== size) { c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.updateProjectionMatrix(); } const snap = size / 512; x = Math.round(x / snap) * snap; z = Math.round(z / snap) * snap; sun.target.position.set(x, 0, z); sun.position.set(x + SUNDIR.x * 700, SUNDIR.y * 700, z + SUNDIR.z * 700); }
const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 4000);

/* ---------- Texturen ---------- */
const ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const canvasTex = (w, h, draw, repeat = true) => { const c = document.createElement('canvas'), S = w > 8 ? 2 : 1; c.width = w * S; c.height = h * S; const x = c.getContext('2d'); x.scale(S, S); draw(x, w, h); /* doppelte Auflösung */ const t = new THREE.CanvasTexture(c); if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; return t; };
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
// Nacht: leuchtende Fenster als eigene Leuchttextur (4 x 4 Felder, damit nicht alle Fenster gleich an sind)
function nightTex(w, h, rects, o = {}) {
  const N = 4, c = document.createElement('canvas'); c.width = w * N; c.height = h * N; const x = c.getContext('2d'); x.fillStyle = o.wash || '#000'; x.fillRect(0, 0, c.width, c.height);
  let sd = o.seed || 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (const [rx, ry, rw, rh] of rects) { if (r() > (o.p || 0.45)) continue; const k = r(); x.fillStyle = o.cols ? o.cols[Math.floor(r() * o.cols.length)] : k < 0.12 ? '#aac6ff' : k < 0.32 ? '#ffe7bd' : k < 0.86 ? '#ffc36e' : '#d98c45'; x.fillRect(i * w + rx, j * h + ry, rw, rh); if (o.glow) { x.globalAlpha = 0.35; x.fillRect(i * w + rx - 2, j * h + ry - 2, rw + 4, rh + 4); x.globalAlpha = 1; } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / N, 1 / N); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; return t;
}
const NIGHT = new Map([
  [WINDOWS.uuid, nightTex(128, 128, [[40, 34, 48, 64]], { p: 0.42, seed: 3 })],
  [MODERN.uuid, nightTex(128, 128, [0, 1, 2, 3].map((i) => [i * 32 + 3, 38, 26, 50]), { p: 0.38, seed: 5, cols: ['#e8f0ff', '#cfe0ff', '#fff3d6', '#bcd4ff'] })],
  [OLDTOWN.uuid, nightTex(128, 128, [[20, 40, 24, 64], [84, 40, 24, 64]], { p: 0.5, seed: 9 })],
  [GOTHIC.uuid, nightTex(128, 256, [[44, 50, 48, 182]], { p: 0.85, seed: 11, wash: '#4a3217', cols: ['#ffb45c', '#ffcf86', '#ff9f4a'] })],
  [SHOPS.uuid, nightTex(256, 128, [0, 1, 2, 3].flatMap((i) => [[i * 64 + 6, 34, 34, 80], [i * 64 + 4, 8, 56, 18]]), { p: 0.8, seed: 13, glow: 1, cols: ['#fff1cf', '#ffe0a0', '#ff6b8a', '#6be3ff', '#ffd24a', '#b58cff'] })],
  [PLINTH.uuid, nightTex(128, 128, [[12, 40, 22, 40], [94, 40, 22, 40]], { p: 0.4, seed: 17 })]
]);
const PLAIN = canvasTex(4, 4, (x) => { x.fillStyle = '#fff'; x.fillRect(0, 0, 4, 4); });

/* ---------- Geometrie-Sammler ---------- */
const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const shade = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
const MATS = new Map();
// Gebäude nie ganz schwarz: nachts (oder wenn ein Handy-Grafikchip beim Licht patzt) bleibt ein Rest der Fassadenfarbe sichtbar
const nieSchwarz = (m) => { m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = max(outgoingLight, diffuseColor.rgb * 0.11);\n#include <opaque_fragment>'); }; return m; };
class Soup {
  constructor(ao = 0) { this.p = []; this.c = []; this.u = []; this.ao = ao; }
  tri(a, b, c, col, uv) { this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); if (this.ao) for (const q of [a, b, c]) { const k = 0.66 + 0.34 * Math.min(1, q[1] / this.ao); this.c.push(col[0] * k, col[1] * k, col[2] * k); } else for (let i = 0; i < 3; i++) this.c.push(col[0], col[1], col[2]); if (uv) this.u.push(...uv); else this.u.push(0.03, 0.03, 0.03, 0.03, 0.03, 0.03); }
  quad(a, b, c, d, col, uv) { this.tri(a, b, c, col, uv && [uv[0], uv[1], uv[2], uv[3], uv[4], uv[5]]); this.tri(a, c, d, col, uv && [uv[0], uv[1], uv[4], uv[5], uv[6], uv[7]]); }
  wall(a, b, h, col, floors = true) { const len = Math.hypot(b[0] - a[0], b[1] - a[1]), u1 = len / 3.6, v1 = floors ? Math.max(1, Math.round(h / 3.3)) : 0.03; this.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], col, [0, 0, u1, 0, u1, v1, 0, v1]); }
  box(x0, y0, z0, x1, y1, z1, c) { const P = (x, y, z) => [x, y, z]; this.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), c); this.quad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), c); this.quad(P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), c); this.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), c); this.quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), c); this.quad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), c); }
  mesh(map = PLAIN, extra = {}, cast = false, phong = null) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.computeVertexNormals();
    const mk = map.uuid + JSON.stringify(extra) + JSON.stringify(phong) + (cast ? 'b' : ''); let mat = MATS.get(mk);   // Materialien teilen (keine neuen Shader je Kachel)
    if (!mat) { mat = phong ? new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, map, ...phong, ...extra }) : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map, ...extra }); const nm = NIGHT.get(map.uuid); if (nm) { mat.emissiveMap = nm; mat.emissive = new THREE.Color(0xffffff); mat.emissiveIntensity = 0; } if (cast) nieSchwarz(mat); MATS.set(mk, mat); }
    const m = new THREE.Mesh(g, mat); m.frustumCulled = CHUNKED; m.receiveShadow = SHADOWS; m.castShadow = SHADOWS && cast; return m;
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
const PLAZA = hex(0xc4bba8), GROUND = hex(0x9b9588), WATER = hex(0x3f7fae), PARK = hex(0x86b062), FOREST = hex(0x6f9a58), PITCH = hex(0x8fbd6c);
if (Z45) { GROUND.splice(0, 3, ...hex(0x847a6e)); PLAZA.splice(0, 3, ...hex(0x9a9083)); WATER.splice(0, 3, ...hex(0x5a7078)); PARK.splice(0, 3, ...hex(0x8a8462)); FOREST.splice(0, 3, ...hex(0x6f6c50)); PITCH.splice(0, 3, ...hex(0x8a8462)); }
if (D.era) { GROUND.splice(0, 3, ...hex(0x8b8a5c)); PLAZA.splice(0, 3, ...hex(0xa8997c)); WATER.splice(0, 3, ...hex(0x55737a)); }
const ground = new Soup(); { const s = HALF + 600; ground.quad([-s, 0, -s], [s, 0, -s], [s, 0, s], [-s, 0, s], GROUND); }
{ const gm = ground.mesh(); gm.renderOrder = -2; scene.add(gm); }
// Rasen: feine Halm- und Fleckenstruktur in Weltkoordinaten (keine Streifen, keine harten Kanten zwischen Flächen)
const GRASS = canvasTex(128, 128, (x) => {
  x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128); let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) { const cx = r() * 128, cy = r() * 128, rad = 10 + r() * 22, g = x.createRadialGradient(cx, cy, 0, cx, cy, rad), d = r() < 0.5; g.addColorStop(0, d ? 'rgba(40,60,10,.10)' : 'rgba(255,250,200,.10)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) { x.save(); x.translate(ox, oy); x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); x.restore(); } }
  for (let i = 0; i < 2600; i++) { const px = r() * 128, py = r() * 128, k = r(); x.fillStyle = k < 0.5 ? `rgba(30,55,15,${0.08 + r() * 0.1})` : `rgba(255,255,215,${0.06 + r() * 0.08})`; x.fillRect(px, py, 0.7, 1.6 + r() * 1.4); }
});
const flats = new Soup();
{ // Große Flächen zuerst, kleine darüber (Lichtungen, Sportplätze, Plätze zuletzt): gleiche Höhe, ohne Tiefenschreiben -> kein Flimmern
  const area = (p) => Math.abs(signedArea(p)), list = D.green.filter((g) => g.p && g.p.length > 2).map((g) => ({ g, a: area(g.p), pr: g.k === 3 ? 3 : g.k === 2 ? 2 : 0 })).sort((a, b) => a.pr - b.pr || b.a - a.a);
  const flatUV = (outer, col) => { const V = outer.map((p) => new THREE.Vector2(p[0], p[1])); let tris; try { tris = THREE.ShapeUtils.triangulateShape(V, []); } catch (e) { return; } for (const t of tris) { const P = t.map((i) => V[i]); flats.tri([P[0].x, 0.04, P[0].y], [P[1].x, 0.04, P[1].y], [P[2].x, 0.04, P[2].y], col, [P[0].x / 9, P[0].y / 9, P[1].x / 9, P[1].y / 9, P[2].x / 9, P[2].y / 9]); } };
  for (const { g } of list) flatUV(g.p, g.k === 1 ? FOREST : g.k === 2 ? PITCH : g.k === 3 ? PLAZA : PARK);
}
{ const m = flats.mesh(GRASS, { depthWrite: false }); m.renderOrder = -1; scene.add(m); }
// Wald: Bäume in die Waldflächen streuen (statt dunkler Teppiche)
{
  const pts = [], inP = (p, x, z) => { let ins = false; for (let a = 0, c = p.length - 1; a < p.length; c = a++) if ((p[a][1] > z) !== (p[c][1] > z) && x < (p[c][0] - p[a][0]) * (z - p[a][1]) / (p[c][1] - p[a][1]) + p[a][0]) ins = !ins; return ins; };
  let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const g of D.green) { if (g.k !== 1 || !g.p || g.p.length < 3) continue; let bb = [1e9, 1e9, -1e9, -1e9]; for (const q of g.p) bb = [Math.min(bb[0], q[0]), Math.min(bb[1], q[1]), Math.max(bb[2], q[0]), Math.max(bb[3], q[1])]; const A = Math.abs(signedArea(g.p)), n = Math.min(4000, Math.round(A / 180));
    for (let i = 0, tries = 0; i < n && tries < n * 3; tries++) { const x = bb[0] + r() * (bb[2] - bb[0]), z = bb[1] + r() * (bb[3] - bb[1]); if (!inP(g.p, x, z)) continue; pts.push([x, z, 0.8 + r() * 0.8, r()]); i++; if (pts.length >= 25000) break; } if (pts.length >= 25000) break; }
  if (pts.length) {
    const cg = new THREE.IcosahedronGeometry(2.4, 0), cm = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const crowns = new THREE.InstancedMesh(cg, cm, pts.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), col = new THREE.Color();
    pts.forEach(([x, z, k, h], i) => { M.compose(new THREE.Vector3(x, 3.6 * k, z), Q, new THREE.Vector3(k * 1.2, k * 1.7, k * 1.2)); crowns.setMatrixAt(i, M); crowns.setColorAt(i, col.setHSL(0.24 + h * 0.08, 0.4, 0.24 + h * 0.1)); });
    crowns.computeBoundingSphere(); scene.add(crowns);   // im Wald ohne Stämme: Kronen bis zum Boden sparen Dreiecke
  }
}
let SIGHTS = []; try { const r = await fetch(Z45 ? 'data/duesseldorf-1945/sights.json' : CHUNKED ? `data/${city}/sights.json` : `data/${city}.sights.json`); if (r.ok) SIGHTS = await r.json(); } catch (e) {}
/* ---------- Flutlicht: Wahrzeichen und Kirchen nachts angestrahlt (additive Kopie der Wände, unten hell, nach oben auslaufend) ---------- */
const FLOODMAT = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
FLOODMAT.userData.night = 0.6; MATS.set('flood', FLOODMAT);
const FLOODSIGHTS = SIGHTS.filter((g) => /Rathaus|Schlossturm/.test(g.name) || !/straße|allee|gasse|meile|markt|park|wandbild|brunnen|promenade|carlsplatz|brücke|hafen|kiefern|denkmal/i.test(g.name));
const ALT = city === 'duesseldorf' ? await fetch('data/duesseldorf/altstadt-models.json').then((r) => (r.ok ? r.json() : null)).catch(() => null) : null;   // Altstadt-Detailmodelle (src/altstadt.js)
const ALTPATH = ALT ? await fetch('data/duesseldorf/altstadt-tour.json').then((r) => r.json()).then((t) => t.path).catch(() => null) : null;
const RPL = [...replaceList(SIGHTS), ...altReplace(ALT)], ALTCLIP = ALT ? altClip(ALT, ALTPATH) : null;
const LMSKIP = SIGHTS.filter((g) => /Jan-Wellem|Radschläger/.test(g.name)).map((g) => [g.x, g.z]);   // LoD2-Klötze an Stellen mit Detailmodell weglassen
function floodMesh(P, y0, y1, warm = [1, 0.8, 0.55]) {
  const C = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { const t = Math.max(0, Math.min(1, (P[i + 1] - y0) / ((y1 - y0) || 1))), k = 0.95 - 0.6 * t; C[i] = warm[0] * k; C[i + 1] = warm[1] * k; C[i + 2] = warm[2] * k; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, FLOODMAT); m.renderOrder = 2; return m;
}
function footDist(fp, x, z) { let o = false, d = 1e9; for (let i = 0, j = fp.length - 1; i < fp.length; j = i++) { const [ax, az] = fp[j], [bx, bz] = fp[i]; if ((bz > z) !== (az > z) && x < (ax - bx) * (z - bz) / (az - bz) + bx) o = !o; const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return o ? 0 : d; }
const waters = new Soup(); for (const w of D.water) flat(waters, w.p, null, 0.06, WATER);
const RHEIN = D.water.filter((w) => { let a = 0; for (let i = 0, n = w.p.length; i < n; i++) { const p = w.p[i], q = w.p[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return /Rhein/.test(w.name || '') || Math.abs(a / 2) > 250000; });
const imRhein = (x, z) => RHEIN.some((w) => { const p = w.p; let o = false; for (let a = 0, c = p.length - 1; a < p.length; c = a++) if ((p[a][1] > z) !== (p[c][1] > z) && x < (p[c][0] - p[a][0]) * (z - p[a][1]) / (p[c][1] - p[a][1]) + p[a][0]) o = !o; return o; });
{ const BANK = hex(0x5d6a48); for (const st of D.streams || []) { const p = st.p, n = p.length; if (n < 2) continue;
  for (const [hw, y, col] of [[st.w / 2 + 1.3, 0.064, BANK], [st.w / 2, 0.078, WATER]]) { const L = [], R = [];
    for (let k = 0; k < n; k++) { const a = p[Math.max(0, k - 1)], b = p[Math.min(n - 1, k + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; L.push([p[k][0] - dz * hw, y, p[k][1] + dx * hw]); R.push([p[k][0] + dz * hw, y, p[k][1] - dx * hw]); }
    for (let k = 0; k < n - 1; k++) waters.quad(L[k], R[k], R[k + 1], L[k + 1], col); } } }
const waterMesh = waters.mesh(PLAIN, {}, false, D.era ? { shininess: 30, specular: 0x222a30 } : { shininess: 120, specular: 0x9fb6cc }); waterMesh.receiveShadow = false; scene.add(waterMesh);

/* ---------- Raster mit Besitzer (Kacheln können wieder entfernt werden) ---------- */
const CONCRETE = hex(0xa9a49a), CONCRETE_D = hex(0x7d7972), NONE = [];
class TGrid {
  constructor(cell, name) { this.cell = cell; this.name = name; this.m = new Map(); }
  add(bb, item, owner) { const c = this.cell; item.owner = owner; for (let x = Math.floor(bb[0] / c); x <= Math.floor(bb[2] / c); x++) for (let z = Math.floor(bb[1] / c); z <= Math.floor(bb[3] / c); z++) { const k = x + ',' + z; let a = this.m.get(k); if (!a) this.m.set(k, (a = [])); a.push(item); owner.keys.add(this.name + '|' + k); } }
  at(x, z) { return this.m.get(Math.floor(x / this.cell) + ',' + Math.floor(z / this.cell)) || NONE; }
}
const solidGrid = new TGrid(24, 's'), deckGrid = new TGrid(20, 'd'), segGrid = new TGrid(40, 'n'), GRIDS = { s: solidGrid, d: deckGrid, n: segGrid };
function dropOwner(owner) { for (const kk of owner.keys) { const [g, k] = [GRIDS[kk[0]], kk.slice(2)], a = g.m.get(k); if (!a) continue; const f = a.filter((it) => it.owner !== owner); if (f.length) g.m.set(k, f); else g.m.delete(k); } owner.keys.clear(); }
const bboxOf = (p) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } return [a, b, c, d]; };
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

// Höhe der Fahrfläche bei (x,z) für ein Auto auf Höhe cur: Deck in der Nähe von cur, sonst Boden; null = neben dem Deck in der Luft (Geländer)
function surfaceAt(x, z, cur) {
  let best = null, bd = 1.6;
  for (const s of deckGrid.at(x, z)) {
    const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / l2));
    if (Math.hypot(x - s.a[0] - t * dx, z - s.a[1] - t * dz) > s.hw) continue;
    const y = (s.a[2] || 0) + ((s.b[2] || 0) - (s.a[2] || 0)) * t, d = Math.abs(y - cur); if (d < bd) { bd = d; best = y; }
  }
  if (best !== null) return best; return cur < 1.6 ? 0 : null;
}
function blocked(x, z, y = 0) {
  for (const s of solidGrid.at(x, z)) {
    const b = s.bb; if (s.top < y + 0.3 || x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
    let inside = false; const p = s.p;
    for (let a = 0, c = p.length - 1; a < p.length; c = a++) if ((p[a][1] > z) !== (p[c][1] > z) && x < (p[c][0] - p[a][0]) * (z - p[a][1]) / (p[c][1] - p[a][1]) + p[a][0]) inside = !inside;
    if (inside) return true;
  }
  return false;
}
function streetAt(x, z) {
  let best = null, bd = 16; const c = segGrid.cell;
  for (let gx = Math.floor(x / c) - 1; gx <= Math.floor(x / c) + 1; gx++) for (let gz = Math.floor(z / c) - 1; gz <= Math.floor(z / c) + 1; gz++) for (const s of segGrid.m.get(gx + ',' + gz) || NONE) {
    const a = s.a, b = s.b, dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), d = Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
    if (d < bd) { bd = d; best = s.n; }
  }
  return best;
}

/* ---------- Farben und Materialien der Kacheln ---------- */
const ROADCOL = [hex(0x3b3b44), hex(0x3f3f48), hex(0x45454e), hex(0x4a4a53), hex(0x5a5961), hex(0xb7ae9c)], CURB = hex(0xbdb8ae);
const BALLAST = hex(0x8a847b), STEEL = hex(0x2e2a33), SLEEP = hex(0x6a5b4d);
const WALLS = [0xece0c8, 0xdccdaa, 0xcdb08f, 0xc29274, 0xb4826a, 0xd3ccc2, 0xc3beb4, 0xeadabb, 0xb9b5ac].map(hex);
const TILE = [0xa8553f, 0x9a4a38, 0xb4624a, 0x8f4a3c].map(hex), SLATE = [0x4a4854, 0x57535c, 0x433f4a].map(hex), FLATC = [0x8a8a90, 0x7d7d84, 0x95949a].map(hex);
const STONE = hex(0xd2cab9), STONEDARK = hex(0xb0a898);
// Gotteshäuser: Backstein, Sandstein, heller Putz, Tuff; Schieferdach, Kupfer-Patina an Turmhelmen, goldenes Kreuz
const SACRED_WALLS = [hex(0xa35f49), hex(0x8e5242), hex(0xcbbb9c), hex(0xe2dbcc), hex(0xb2aa9b), hex(0xd8cdb5)], SACRED_ROOF = hex(0x4b4d58), PATINA = hex(0x5e9784), GOLD = hex(0xd8b356);
const OFFSET = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 2.8, 6), crownGeo = new THREE.IcosahedronGeometry(2.1, 1), trunkMat = new THREE.MeshLambertMaterial({ color: 0x5b4636 }), crownMat = new THREE.MeshLambertMaterial({ color: 0xffffff });

// Gleise in Kachelstücke teilen (Züge nutzen weiter das ganze Netz)
const railPieces = new Map();
{ const CH = D.chunk || 0, N = D.n || 1, ci = (v) => Math.max(0, Math.min(N - 1, Math.floor((v + HALF) / CH)));
  for (const r of D.rails) { let cur = null, curK = null; for (let k = 0; k < r.p.length - 1; k++) { const a = r.p[k], b = r.p[k + 1], K = CHUNKED ? ci((a[0] + b[0]) / 2) + '_' + ci((a[1] + b[1]) / 2) : 'all'; if (K !== curK) { cur = { ...r, p: [a] }; (railPieces.get(K) || railPieces.set(K, []).get(K)).push(cur); curK = K; } cur.p.push(b); } } }

/* ---------- Eine Kachel bauen: Straßen, Brücken, Gleise, Gebäude, Bäume, Kollision ---------- */
/* ---------- Fernsehturm (schlanker LoD2-Zylinder über 150 m): Schaft, Kanzel mit Glasbändern, Antenne, Lichtzeitpegel ---------- */
const TOWERS = [], BLINK = [], CLOCKS = [];
// Lichtzeitpegel: von unten Einer- und Zehner-Sekunden, -Minuten, -Stunden (9, 5, 9, 5, 9, 2 Lampen), dazwischen rote Trennlichter
function towerClock(cx, cz, S) {
  const s = new Soup(), groups = [9, 5, 9, 5, 9, 2], lamps = []; let y = 36, k = 0;
  const lamp = (yy, col) => { const r = 9 - (yy - 8) / 142 * 2.8 + 0.12, w = 0.95; for (const sg of [-1, 1]) { const x = cx + sg * r; s.quad([x, (yy - w) * S, cz - w], [x, (yy - w) * S, cz + w], [x, (yy + w) * S, cz + w], [x, (yy + w) * S, cz - w], col); } return k++; };
  groups.forEach((n, gi) => { const g = []; for (let i = 0; i < n; i++) { g.push(lamp(y, [0.5, 0.48, 0.42])); y += 2.6; } lamps.push(g); if (gi < groups.length - 1) { lamp(y, [1, 0.16, 0.1]); y += 2.6; } });
  const m = s.mesh(PLAIN, {}, false); m.material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.frustumCulled = false; scene.add(m); CLOCKS.push({ m, lamps, last: '' });
}
function updateClocks(hours, night) {
  const h = Math.floor(hours), mi = Math.floor((hours - h) * 60), se = new Date().getSeconds(), digits = [se % 10, Math.floor(se / 10), mi % 10, Math.floor(mi / 10), h % 10, Math.floor(h / 10)], key = digits.join('') + (night > 0.5);
  for (const c of CLOCKS) { if (c.last === key) continue; c.last = key; const col = c.m.geometry.attributes.color, on = [1, 0.95, 0.75], off = night > 0.5 ? [0.12, 0.1, 0.08] : [0.55, 0.53, 0.47];
    c.lamps.forEach((g, gi) => g.forEach((li, j) => { const v = j < digits[gi] ? on : off; for (let q = 0; q < 12; q++) col.setXYZ(li * 12 + q, v[0], v[1], v[2]); })); col.needsUpdate = true; }
}
function slimTower(pts, h) { if (h < 150 || pts.length < 3) return null; let cx = 0, cz = 0; for (const q of pts) { cx += q[0]; cz += q[1]; } cx /= pts.length; cz /= pts.length; let r = 0; for (const q of pts) r = Math.max(r, Math.hypot(q[0] - cx, q[1] - cz)); return r < 20 ? [cx, cz] : null; }
function tvTower(cx, cz, top) {
  if (TOWERS.some((t) => Math.hypot(t[0] - cx, t[1] - cz) < 60)) return; TOWERS.push([cx, cz]);
  const s = new Soup(), S = top / 196, CON = hex(0xc9c6bf), CON2 = hex(0xa8a59f), GL = hex(0x2a3d55), GL2 = hex(0x3d5a78), RED = hex(0xd23a2e), WHITE = hex(0xf2f0ea), LAMP = hex(0xffd37a), SEG = 48;
  const ring = (y0, r0, y1, r1, col) => { for (let i = 0; i < SEG; i++) { const a = i / SEG * Math.PI * 2, b = (i + 1) / SEG * Math.PI * 2, P = (y, r, t) => [cx + Math.cos(t) * r, y * S, cz + Math.sin(t) * r]; s.quad(P(y0, r0, a), P(y0, r0, b), P(y1, r1, b), P(y1, r1, a), col); } };
  // [Höhe, Radius, Farbe des Abschnitts darüber]
  const prof = [[0, 9, CON], [8, 8.2, CON], [150, 5.4, CON], [158, 5.2, CON2], [162, 8.5, CON2], [166.5, 13.6, CON], [167.5, 14.2, GL], [170.5, 14.6, CON], [171.5, 14.6, GL2], [175, 14.1, CON], [176.5, 14, CON2], [179, 11.5, CON2], [181.5, 6.5, CON], [183, 4.6, CON], [196, 3.8, null]];
  for (let i = 0; i < prof.length - 1; i++) ring(prof[i][0], prof[i][1], prof[i + 1][0], prof[i + 1][1], prof[i][2]);
  ring(196, 3.8, 196.4, 0, CON2);
  // Antenne bis 240 m, rot-weiß gestreift, mit Flugwarnlicht
  for (let y = 196.4, k = 0; y < 238; y += 6, k++) ring(y, 1.7 - (y - 196) * 0.025, Math.min(238, y + 6), 1.7 - (Math.min(238, y + 6) - 196) * 0.025, k % 2 ? WHITE : RED);
  ring(238, 0.65, 240.5, 0, RED);
  // Lichtzeitpegel (echte Uhr, siehe towerClock) und leuchtende Glasbänder der Kanzel
  towerClock(cx, cz, S); { const gs = new Soup(); for (const [y0, r0, y1, r1] of [[167.5, 14.25, 170.5, 14.65], [171.5, 14.65, 175, 14.15]]) for (let i = 0; i < SEG; i++) { const a = i / SEG * Math.PI * 2, b = (i + 1) / SEG * Math.PI * 2, P = (y, r, t) => [cx + Math.cos(t) * r, y * S, cz + Math.sin(t) * r]; gs.quad(P(y0, r0, a), P(y0, r0, b), P(y1, r1, b), P(y1, r1, a), hex(0x2a3d55)); } const gm = gs.mesh(PLAIN, { emissive: 0xffbe6a }); gm.material.userData.glow = 1.1; gm.frustumCulled = false; scene.add(gm); }
  { const ws = new Soup(); for (let y = 0; y < 150; y += 10) for (let i = 0; i < SEG; i++) { const a = i / SEG * Math.PI * 2, b = (i + 1) / SEG * Math.PI * 2, rr = (yy) => (yy < 8 ? 9 : 8.2 - (yy - 8) / 142 * 2.8) + 0.06, P = (yy, t) => [cx + Math.cos(t) * rr(yy), yy * S, cz + Math.sin(t) * rr(yy)]; const v = Math.max(0.15, 1 - y / 150) ; ws.quad(P(y, a), P(y, b), P(y + 10, b), P(y + 10, a), [v, v * 0.92, v * 0.8]); }
    const wm = ws.mesh(PLAIN, {}, false); wm.material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); wm.material.userData.night = 0.45; MATS.set('towerwash' + TOWERS.length, wm.material); wm.frustumCulled = false; scene.add(wm); }
  { const red = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff2a1a, fog: false })); red.position.set(cx, 241 * S, cz); scene.add(red); BLINK.push(red); const r2 = red.clone(); r2.position.y = 182 * S; r2.position.x += 6.6; scene.add(r2); BLINK.push(r2); }
  for (let i = 0; i < 0; i++) { const y = 40 + i * 3, r = 9 - (y - 8) / 142 * 2.8 + 0.08, a = Math.PI, w = 0.55; if (i === 6 || i === 13 || i === 20 || i === 27 || i === 34) continue; s.quad([cx + Math.cos(a) * r, (y - w) * S, cz - w], [cx + Math.cos(a) * r, (y - w) * S, cz + w], [cx + Math.cos(a) * r, (y + w) * S, cz + w], [cx + Math.cos(a) * r, (y + w) * S, cz - w], LAMP); }
  const m = s.mesh(PLAIN, {}, true); m.frustumCulled = false; scene.add(m);
}

let WAR = null;
if (Z45) { const { createWar } = await import('./era1945.js'); WAR = createWar({ THREE, scene, canvasTex, hex, PLAIN, Soup }); }
// Zeitalter 1758 (src/era1758.js): eigene Farben, Fahrzeuge, Stadtvolk, Kupferstich
let ERA = null;
if (D.era === 1758) {
  const { createEra } = await import('./era1758.js'); ERA = createEra({ THREE, scene, D, canvasTex, nightTex, NIGHT, hex, PLAIN, MATS, Soup });
  [0x6f665a, 0x776d60, 0x7d7264, 0x847869, 0x8b7f6e, 0x9a8d78].forEach((c, i) => (ROADCOL[i] = hex(c)));
}

function buildChunk(C, key) {
  const owner = { key, keys: new Set(), group: new THREE.Group(), data: C };
  seed = 7; for (const ch of key) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;   // gleiche Farben bei jedem Laden
  const roads = new Soup(), marks = new Soup(), bridgeSoup = new Soup(), rails = new Soup();
  const bwalls = new Soup(7), bmodern = new Soup(7), bold = new Soup(7), bstone = new Soup(14), bshops = new Soup(), bplinth = new Soup(), broofs = new Soup(), bflat = new Soup();
  const addSolid = (poly, bb, top = 999) => solidGrid.add(bb, { p: poly, bb, top }, owner);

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

  // 1945: die Rheinbrücken sind gesprengt – Stücke über dem Strom fallen weg, Pfeilerreste und Trümmer bleiben
  if (Z45 && !C.gesprengt) { C.gesprengt = true;
    const out = [];
    for (const r of C.roads) { if (!r.b) { out.push(r); continue; } let cur = [], acc = 0;
      for (let k = 0; k < r.p.length - 1; k++) { const a = r.p[k], b = r.p[k + 1], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        if (!imRhein(mx, mz)) { if (!cur.length) cur.push(a); cur.push(b); continue; }
        if (cur.length > 1) out.push({ ...r, p: cur }); cur = [];
        acc += Math.hypot(b[0] - a[0], b[1] - a[1]); if (acc > 55 && r.c <= 3) { acc = 0; bridgeSoup.box(mx - 3, 0, mz - 3, mx + 3, 1 + ((Math.abs(mx) * 7) % 4), mz + 3, CONCRETE_D); const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, ux = dx / l * 16, uz = dz / l * 16, nx = -dz / l * 3, nz = dx / l * 3; bridgeSoup.quad([mx - nx, 3.5, mz - nz], [mx + nx, 3.5, mz + nz], [mx + ux + nx, 0.1, mz + uz + nz], [mx + ux - nx, 0.1, mz + uz - nz], CONCRETE); } }
      if (cur.length > 1) out.push({ ...r, p: cur }); }
    C.roads = out; }
  // Straßen
  const order = C.roads.map((r, i) => i).sort((a, b) => C.roads[b].c - C.roads[a].c);
  for (const i of order) {
    const r = C.roads[i], p = r.p, n = p.length; if (n < 2) continue;
    const y = 0.1 + (6 - r.c) * 0.035 + (r.b ? 0.05 : 0), hw = r.w / 2, L = [], R = [];
    for (let k = 0; k < n; k++) {
      const a = p[Math.max(0, k - 1)], b = p[Math.min(n - 1, k + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const yk = y + (p[k][2] || 0); L.push([p[k][0] - dz * hw, yk, p[k][1] + dx * hw]); R.push([p[k][0] + dz * hw, yk, p[k][1] - dx * hw]);
    }
    const col = ROADCOL[Math.min(5, r.c)];
    for (let k = 0; k < n - 1; k++) roads.quad(L[k], R[k], R[k + 1], L[k + 1], col);
    if (!ERA && r.c <= 3 && r.w >= 4) for (const side of [L, R]) for (let k = 0; k < n - 1; k++) { const a = side[k], b = side[k + 1], o = side === L ? 1 : -1, dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l * 0.28 * o, nz = dx / l * 0.28 * o; marks.quad([a[0], a[1] + 0.04, a[2]], [b[0], b[1] + 0.04, b[2]], [b[0] + nx, b[1] + 0.04, b[2] + nz], [a[0] + nx, a[1] + 0.04, a[2] + nz], CURB); }
    if (r.b) { deckParts(L, R, p, r.w); for (let k = 0; k < n - 1; k++) { const a = p[k], b = p[k + 1]; deckGrid.add([Math.min(a[0], b[0]) - 8, Math.min(a[1], b[1]) - 8, Math.max(a[0], b[0]) + 8, Math.max(a[1], b[1]) + 8], { a, b, hw: r.w / 2 + 0.4 }, owner); } }
    if (r.n && r.c <= 3) for (let k = 0; k < n - 1; k++) { const a = p[k], b = p[k + 1]; segGrid.add([Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])], { a, b, n: r.n }, owner); }
    if (!ERA && r.c <= 2 && r.w >= 5.5 && !(r.o && r.w < 8)) {   // Mittelstrich (gestrichelt)
      let acc = 0; const lw = 0.07;
      for (let k = 0; k < n - 1; k++) {
        const dx = p[k + 1][0] - p[k][0], dz = p[k + 1][1] - p[k][1], l = Math.hypot(dx, dz); if (l < 0.1) continue; const ux = dx / l, uz = dz / l;
        const ya = p[k][2] || 0, yb = p[k + 1][2] || 0; for (let t = 0; t < l; t += 1) { if (Math.floor((acc + t) / 3) % 2 !== 0) continue; const x0 = p[k][0] + ux * t, z0 = p[k][1] + uz * t, x1 = x0 + ux, z1 = z0 + uz, MY = y + 0.02 + ya + (yb - ya) * t / l; marks.quad([x0 - uz * lw, MY, z0 + ux * lw], [x0 + uz * lw, MY, z0 - ux * lw], [x1 + uz * lw, MY, z1 - ux * lw], [x1 - uz * lw, MY, z1 + ux * lw], [0.82, 0.8, 0.7]); }
        acc += l;
      }
    }
  }

  // Gleise dieser Kachel
  for (const r of railPieces.get(key) || NONE) {
    const p = r.p, heavy = r.k === 0, w = heavy ? 3.4 : 0, y = 0.34, off = 0.72;
    for (let k = 0; k < p.length - 1; k++) {
      const dx = p[k + 1][0] - p[k][0], dz = p[k + 1][1] - p[k][1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
      const ya = p[k][2] || 0, yb = p[k + 1][2] || 0, strip = (o, hw, yy, col) => rails.quad([p[k][0] + nx * (o - hw), yy + ya, p[k][1] + nz * (o - hw)], [p[k][0] + nx * (o + hw), yy + ya, p[k][1] + nz * (o + hw)], [p[k + 1][0] + nx * (o + hw), yy + yb, p[k + 1][1] + nz * (o + hw)], [p[k + 1][0] + nx * (o - hw), yy + yb, p[k + 1][1] + nz * (o - hw)], col);
      if (heavy) strip(0, w / 2, y, BALLAST);
      strip(-off, 0.09, y + 0.05, STEEL); strip(off, 0.09, y + 0.05, STEEL);
      if (heavy && l > 0.8) for (let t = 0.4; t < l; t += 0.9) { const x = p[k][0] + dx / l * t, z = p[k][1] + dz / l * t, yy = y + 0.03 + ya + (yb - ya) * t / l; rails.quad([x - nx * 1.25, yy, z - nz * 1.25], [x + nx * 1.25, yy, z + nz * 1.25], [x + nx * 1.25 + dx / l * 0.28, yy, z + nz * 1.25 + dz / l * 0.28], [x - nx * 1.25 + dx / l * 0.28, yy, z - nz * 1.25 + dz / l * 0.28], SLEEP); }
    }
    if (r.b) { const hw = r.k === 0 ? 2.4 : 1.7, L = [], R = []; for (let k = 0; k < p.length; k++) { const a = p[Math.max(0, k - 1)], b = p[Math.min(p.length - 1, k + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const yk = 0.3 + (p[k][2] || 0); L.push([p[k][0] - dz * hw, yk, p[k][1] + dx * hw]); R.push([p[k][0] + dz * hw, yk, p[k][1] - dx * hw]); } deckParts(L, R, p, hw * 2, true); }
  }

  // Straßennähe für Ladenzeilen
  const roadNear = new Set(), RN = 20;
  for (const r of C.roads) { if (r.c > 4) continue; for (let k = 0; k < r.p.length - 1; k++) { const a = r.p[k], b = r.p[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t <= l; t += RN / 2) roadNear.add(Math.floor((a[0] + (b[0] - a[0]) * t / (l || 1)) / RN) + ',' + Math.floor((a[1] + (b[1] - a[1]) * t / (l || 1)) / RN)); } }
  const byRoad = (x, z) => { for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (roadNear.has((Math.floor(x / RN) + dx) + ',' + (Math.floor(z / RN) + dz))) return true; return false; };
  function groundFloor(foot, h) {   // Erdgeschoss-Band entlang des Grundrisses: Läden an Straßen, sonst Sockel mit Tür
    if (h < 6 || foot.length < 3) return; const cx = foot.reduce((s, q) => s + q[0], 0) / foot.length, cz = foot.reduce((s, q) => s + q[1], 0) / foot.length, shop = byRoad(cx, cz) && rnd() < 0.8, soup = shop ? bshops : bplinth, tint = shop ? [1, 1, 1] : shade(pick(WALLS), 0.82), H = shop ? 3.9 : 3.2;
    for (let i = 0; i < foot.length; i++) {
      const a = foot[i], b = foot[(i + 1) % foot.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 3.5) continue;
      let nx = -dz / l, nz = dx / l; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
      const o = 0.09, u1 = l / (shop ? 16 : 8); soup.quad([a[0] + nx * o, 0.05, a[1] + nz * o], [b[0] + nx * o, 0.05, b[1] + nz * o], [b[0] + nx * o, H, b[1] + nz * o], [a[0] + nx * o, H, a[1] + nz * o], tint, [0, 0, u1, 0, u1, 1, 0, 1]);
    }
  }
  function extrudeOsm(poly, holes, h, wall, roof, floors = true) {
    let o = poly; if (signedArea(o) < 0) o = o.slice().reverse();
    const ring = (r, rev) => { for (let i = 0, n = r.length; i < n; i++) { const a = r[i], b = r[(i + 1) % n]; if (rev) bwalls.wall(b, a, h, wall, floors); else bwalls.wall(a, b, h, wall, floors); } };
    ring(o, false); for (const hole of holes || []) ring(hole, true);
    flat(bflat, o, holes, h, roof);
  }
  const floodP = [], EC = (ERA && ERA.chunk()) || (WAR && WAR.chunk());
  function addLod2(b) {
    if (EC) { EC.add(b); const fp = pairs(b.p); if (!b.c && fp.length >= 3) addSolid(fp, bboxOf(fp), b.h); return; }
    const fcode = +(b.f || '').slice(6), sacred = (b.f || '').startsWith('31001_30') && ((fcode >= 3041 && fcode <= 3048 && fcode !== 3044) || (fcode === 3040 && b.h >= 10)), church = sacred && fcode !== 3042 && fcode !== 3046 && fcode !== 3047, copper = church && rnd() < 0.4;
    if (b.p.length && RPL.some((q) => { let cx = 0, cz = 0; for (let i = 0; i < b.p.length; i += 2) { cx += b.p[i]; cz += b.p[i + 1]; } return Math.hypot(cx / (b.p.length / 2) - q[0], cz / (b.p.length / 2) - q[1]) < q[2]; })) return;
    if (ALTCLIP && b.p.length >= 6) { const cl = ALTCLIP(pairs(b.p)); if (cl) { if (!(b.f || '').startsWith('51009')) { const cw = shade(pick(WALLS), 0.92 + rnd() * 0.16), cr = pick(SLATE); for (const pc of cl) { extrudeOsm(pc, [], b.h, cw, cr); addSolid(pc, bboxOf(pc), b.h); if (b.h > 4) groundFloor(pc, b.h); } } return; } }
    if ((b.f || '').startsWith('51009') && b.p.length && LMSKIP.some((q) => Math.hypot(b.p[0] - q[0], b.p[1] - q[1]) < 14)) return;
    { const fp0 = pairs(b.p), tw = slimTower(fp0, b.h); if (tw) { tvTower(tw[0], tw[1], b.h); return; } }
    let fl = false; if (b.h >= 8 && b.p.length) { const fp1 = pairs(b.p), fc = +(b.f || '').slice(6), pub = (b.f || '').startsWith('31001_3'); if (sacred && b.h >= 10) fl = true; else for (const g of FLOODSIGHTS) { if (Math.abs(g.x - fp1[0][0]) > 150 || Math.abs(g.z - fp1[0][1]) > 150) continue; const d = footDist(fp1, g.x, g.z); if ((pub && d <= 15) || (d <= 4 && b.h >= 15)) { fl = true; break; } } }
    const near = D.landmark && b.p.length ? pairs(b.p).some((q) => Math.hypot(q[0] - D.landmark[0], q[1] - D.landmark[1]) < 35) : false, cathedral = near && b.h > 35;
    const wall = cathedral ? STONE : sacred ? shade(pick(SACRED_WALLS), 0.95 + rnd() * 0.1) : shade(pick(WALLS), 0.92 + rnd() * 0.16), steep = rnd() < 0.55, roofCol = cathedral ? STONEDARK : sacred ? SACRED_ROOF : steep ? (rnd() < 0.6 ? pick(TILE) : pick(SLATE)) : pick(FLATC);
    const fp = pairs(b.p), pylon = b.c && b.h > 30 && fp.length, pcx = pylon ? fp.reduce((s, q) => s + q[0], 0) / fp.length : 0, pcz = pylon ? fp.reduce((s, q) => s + q[1], 0) / fp.length : 0, PS = 0.4;
    const W = b.w, R = b.r, v = pylon ? (a, k) => [pcx + (a[k] / 10 - pcx) * PS, a[k + 1] / 10, pcz + (a[k + 2] / 10 - pcz) * PS] : (a, k) => [a[k] / 10, a[k + 1] / 10, a[k + 2] / 10], target = pylon ? bflat : (cathedral || sacred) ? bstone : (!steep && b.h > 16) ? bmodern : steep && rnd() < 0.5 ? bold : bwalls, cellW = (cathedral || sacred) ? 5.5 : target === bold ? 4.4 : target === bmodern ? 6 : 3.6, flH = cathedral ? 17 : sacred ? Math.max(8, Math.min(17, b.h * 0.55)) : target === bold ? 3.8 : 3.3;
    for (let k = 0; k + 8 < W.length; k += 9) {
      const p0 = v(W, k), p1 = v(W, k + 3), p2 = v(W, k + 6);
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
      let nx = uy * vz - uz * vy, nz = ux * vy - uy * vx; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      const tx = -nz, tz = nx;
      if (pylon) { bflat.tri(p0, p1, p2, CONCRETE); continue; }
      if (fl) floodP.push(...p0, ...p1, ...p2);
      target.tri(p0, p1, p2, wall, [(p0[0] * tx + p0[2] * tz) / cellW, p0[1] / flH, (p1[0] * tx + p1[2] * tz) / cellW, p1[1] / flH, (p2[0] * tx + p2[2] * tz) / cellW, p2[1] / flH]);
    }
    for (let k = 0; k + 8 < R.length; k += 9) {
      const p0 = v(R, k), p1 = v(R, k + 3), p2 = v(R, k + 6);
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
      const rc = copper && Math.abs(ny) / l < 0.8 && Math.min(p0[1], p1[1], p2[1]) > b.h * 0.5 ? PATINA : roofCol;
      if (Math.abs(ny) / l > 0.94) bflat.tri(p0, p1, p2, rc); else { const hl = Math.hypot(nx, nz) || 1, tx = -nz / hl, tz = nx / hl; broofs.tri(p0, p1, p2, rc, [(p0[0] * tx + p0[2] * tz) / 1.1, p0[1] / 0.9, (p1[0] * tx + p1[2] * tz) / 1.1, p1[1] / 0.9, (p2[0] * tx + p2[2] * tz) / 1.1, p2[1] / 0.9]); }
    }
    if (church && R.length && b.h > 14) { let top = -1, tx = 0, tz = 0; for (let k = 0; k < R.length; k += 3) if (R[k + 1] > top) { top = R[k + 1]; tx = R[k] / 10; tz = R[k + 2] / 10; } top /= 10; let spread = 0; for (let k = 0; k < R.length; k += 3) if (R[k + 1] / 10 > top - 2) spread = Math.max(spread, Math.hypot(R[k] / 10 - tx, R[k + 2] / 10 - tz)); if (spread < 1.6) { const cs = Math.min(1.6, 0.7 + top / 60); bflat.box(tx - 0.12 * cs, top, tz - 0.12 * cs, tx + 0.12 * cs, top + 2.6 * cs, tz + 0.12 * cs, GOLD); bflat.box(tx - 0.8 * cs, top + 1.6 * cs, tz - 0.1 * cs, tx + 0.8 * cs, top + 1.85 * cs, tz + 0.1 * cs, GOLD); } }
    const foot = pairs(b.p), f = b.f || '', minor = f.startsWith('51009'); if (foot.length >= 3) { if (!b.c && !(minor && b.h < 2.5)) addSolid(foot, bboxOf(foot), b.h); if (!cathedral && !minor && (!f || f.startsWith('31001_1') || f.startsWith('31001_2'))) groundFloor(foot, b.h); }
  }
  for (const b of C.lod2 || NONE) addLod2(b);
  if (EC) for (const msh of EC.meshes()) owner.group.add(msh);
  if (floodP.length) { let y1 = 0; for (let i = 1; i < floodP.length; i += 3) y1 = Math.max(y1, floodP[i]); const fm = floodMesh(floodP, 0, Math.max(20, y1 * 1.1)); fm.frustumCulled = CHUNKED; owner.group.add(fm); }
  const hasLod = !!(C.lod2 && C.lod2.length);
  let dom = null;
  for (const b of (Z45 ? NONE : C.buildings) || NONE) {
    const wall = shade(pick(WALLS), 0.9 + rnd() * 0.18), roof = pick(SLATE);
    if (b.k === 'dom' && !hasLod) { dom = b; extrudeOsm(b.p, b.i, 46, hex(0xa29c92), hex(0x6a6770), false); addSolid(b.p, bboxOf(b.p)); continue; }
    if (b.k === 'dom') continue;
    extrudeOsm(b.p, b.i, b.h, b.ch ? hex(0xa39d92) : wall, b.ch ? hex(0x5b5961) : roof);
    if (b.p.length >= 3) { addSolid(b.p, bboxOf(b.p), b.h); if (!b.ch) groundFloor(b.p, b.h); }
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

  // Bäume
  const trees = (C.trees || NONE).filter(([x, z]) => !blocked(x, z)), n = trees.length;
  if (n) {
    const trunk = new THREE.InstancedMesh(trunkGeo, trunkMat, n), crown = new THREE.InstancedMesh(crownGeo, crownMat, n), m = new THREE.Matrix4(), col = new THREE.Color(), Q = new THREE.Quaternion();
    trees.forEach(([x, z], i) => { const s = 0.8 + rnd() * 0.7; m.compose(new THREE.Vector3(x, 1.5, z), Q, new THREE.Vector3(s, s, s)); trunk.setMatrixAt(i, m); m.compose(new THREE.Vector3(x, 4.2 * s + 0.3, z), Q, new THREE.Vector3(s, s * 1.15, s)); crown.setMatrixAt(i, m); crown.setColorAt(i, col.setHSL(0.25 + rnd() * 0.07, 0.42, 0.28 + rnd() * 0.12)); });
    trunk.castShadow = crown.castShadow = SHADOWS; trunk.computeBoundingSphere(); crown.computeBoundingSphere(); owner.group.add(trunk, crown); owner.instanced = [trunk, crown];
  }
  for (const msh of [roads.mesh(), marks.mesh(), bridgeSoup.mesh(PLAIN, {}, true), rails.mesh(), bwalls.mesh(WINDOWS, {}, true), bmodern.mesh(MODERN, {}, true), bold.mesh(OLDTOWN, {}, true), bstone.mesh(GOTHIC, {}, true), bshops.mesh(SHOPS, OFFSET), bplinth.mesh(PLINTH, OFFSET), broofs.mesh(ROOFTEX, {}, true), bflat.mesh(PLAIN, {}, true)]) if (msh) owner.group.add(msh);
  // Straßenlaternen: Mast, Leuchte, Lichtschein und Lichtkegel auf der Straße (nachts)
  { const poles = new Soup(), heads = new Soup(), glow = [], pool = [], pu = [], idx = []; let acc = 0, side = 1;
    for (const r of C.roads) { if (ERA || Z45 || r.c > 3 || r.w < 5 || r.p.length < 2) continue; const hw = r.w / 2 + 0.7;
      for (let k = 0; k < r.p.length - 1; k++) { const a = r.p[k], b = r.p[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.1) continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
        for (let t = (34 - acc) % 34; t < l; t += 34) { const yb = (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * t / l, x = a[0] + ux * t - uz * hw * side, z = a[1] + uz * t + ux * hw * side; side = -side;
          poles.box(x - 0.09, yb, z - 0.09, x + 0.09, yb + 6.2, z + 0.09, [0.28, 0.29, 0.32]); heads.box(x - 0.35, yb + 6.0, z - 0.25, x + 0.35, yb + 6.25, z + 0.25, [0.95, 0.85, 0.6]); glow.push(x, yb + 5.9, z);
          const R = 7.5, y = yb + 0.36, o = pool.length / 3; pool.push(x - R, y, z - R, x + R, y, z - R, x + R, y, z + R, x - R, y, z + R); pu.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(o, o + 2, o + 1, o, o + 3, o + 2); }
        acc = (acc + l) % 34; } }
    if (glow.length) {
      owner.group.add(poles.mesh(PLAIN), (() => { const m = heads.mesh(PLAIN, { emissive: 0xffd9a0 }); m.material.userData.glow = 1.6; return m; })());
      const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.Float32BufferAttribute(glow, 3)); const pts = new THREE.Points(gp, LAMPGLOW); pts.frustumCulled = CHUNKED; owner.group.add(pts);
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pool, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(pu, 2)); pg.setIndex(idx); pg.computeBoundingSphere(); const pm = new THREE.Mesh(pg, LAMPPOOL); pm.renderOrder = 2; pm.frustumCulled = CHUNKED; owner.group.add(pm); }
  }
  scene.add(owner.group);
  return owner;
}

const radial = (inner, outer) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, inner); g.addColorStop(0.35, outer); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const LAMPGLOW = new THREE.PointsMaterial({ map: radial('rgba(255,236,190,1)', 'rgba(255,190,110,.35)'), size: 7, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: true });
const LAMPPOOL = new THREE.MeshBasicMaterial({ map: radial('rgba(255,214,150,.9)', 'rgba(255,190,120,.35)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
LAMPGLOW.userData.night = 1; LAMPPOOL.userData.night = 0.55; LAMPGLOW.visible = LAMPPOOL.visible = false; MATS.set('lampglow', LAMPGLOW); MATS.set('lamppool', LAMPPOOL);
/* ---------- Kacheln laden und entladen, Skyline für die Ferne ---------- */
const loaded = new Map(), pending = new Set(), lite = new Map(); let busy = false, focus = [0, 0, 1000];
const chunkCenter = (k) => { const [i, j] = k.split('_').map(Number); return [-HALF + (i + 0.5) * D.chunk, -HALF + (j + 0.5) * D.chunk]; };
async function loadChunk(k) {
  busy = true; pending.add(k);
  try { const c = await (await fetch(`data/${city}/c/${k}.json`)).json(); if (!loaded.has(k)) loaded.set(k, buildChunk(c, k)); const l = lite.get(k); if (l) l.visible = false; }
  catch (e) { console.warn('Kachel', k, String(e).slice(0, 80)); }
  pending.delete(k); busy = false;
}
function unloadChunk(k) {
  const ch = loaded.get(k); scene.remove(ch.group); ch.group.traverse((o) => { if (o.geometry && o.geometry !== trunkGeo && o.geometry !== crownGeo) o.geometry.dispose(); }); for (const im of ch.instanced || NONE) im.dispose();
  dropOwner(ch); loaded.delete(k); const l = lite.get(k); if (l) l.visible = true;
}
const missing = () => CHUNKED ? D.chunks.filter((k) => { const [cx, cz] = chunkCenter(k); return Math.hypot(cx - focus[0], cz - focus[1]) < focus[2] && !loaded.has(k); }) : [];
function stream() {
  if (!CHUNKED) return;
  if (!busy) { let best = null, bd = 1e9; for (const k of missing()) { const [cx, cz] = chunkCenter(k), d = Math.hypot(cx - focus[0], cz - focus[1]); if (d < bd) { bd = d; best = k; } } if (best) loadChunk(best); }
  for (const k of [...loaded.keys()]) { const [cx, cz] = chunkCenter(k); if (Math.hypot(cx - focus[0], cz - focus[1]) > focus[2] + (LITE ? 250 : 500)) unloadChunk(k); }
}
if (CHUNKED) {
  const L = await (await fetch(`data/${city}/lite.json`)).json(), mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: WINDOWS, emissiveMap: NIGHT.get(WINDOWS.uuid), emissive: 0xffffff, emissiveIntensity: 0 }); MATS.set('lite', nieSchwarz(mat));
  for (const [k, arr] of Object.entries(L)) {
    const s = new Soup(); seed = 99; for (const ch of k) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    for (let i = 0; i < arr.length;) { const h = arr[i], n = arr[i + 1], pts = []; for (let j = 0; j < n; j++) pts.push([arr[i + 2 + j * 2], arr[i + 3 + j * 2]]); i += 2 + n * 2;
      { const tw = slimTower(pts, h); if (tw) { if (!Z45) tvTower(tw[0], tw[1], h); continue; } }
      if (Z45 && h > 30) continue;
      const wc = shade(pick(WALLS), Z45 ? 0.5 : 0.85), rc = Z45 ? wc : pick(FLATC); const hh = Z45 ? h * 0.45 : h; for (let j = 0; j < n; j++) { const a = pts[j], b = pts[(j + 1) % n]; s.wall(a, b, hh, wc); } for (let j = 1; j < n - 1; j++) s.tri([pts[0][0], h, pts[0][1]], [pts[j][0], h, pts[j][1]], [pts[j + 1][0], h, pts[j + 1][1]], rc); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(s.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(s.u, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.material.side = THREE.DoubleSide; scene.add(m); lite.set(k, m);
  }
  focus = [D.spawn[0], D.spawn[1], 750 * WEIT]; { const start = missing(); let i = 0; for (const k of start) { $('boot').textContent = `Die Stadt wird gebaut … ${++i} von ${start.length}`; await loadChunk(k); } }   // Start: Kacheln um den Startpunkt sofort
} else loaded.set('all', buildChunk(D, 'all'));

/* ---------- Kirchturmhelme aus OSM (LoD2 schneidet sie ab): Schaft bis zur LoD2-Höhe, achteckiger Helm aus Schiefer oder Kupfer, goldenes Kreuz ---------- */
function churchSpire(t, i) {
  const s = new Soup(), copper = t.cu !== undefined ? !!t.cu : (i * 7919 % 10) < 4, HELM = copper ? PATINA : SACRED_ROOF, SHAFT = hex(0xb7ae9e), fp = t.p.map((q) => [t.x + q[0], t.z + q[1]]);
  let r = 0; for (const q of t.p) r = Math.max(r, Math.hypot(q[0], q[1])); const rs = r * 0.62, b0 = Math.max(0, t.base - 0.3);
  for (let k = 0; k < fp.length; k++) { const a = fp[k], c = fp[(k + 1) % fp.length]; s.quad([a[0], 0, a[1]], [c[0], 0, c[1]], [c[0], b0, c[1]], [a[0], b0, a[1]], SHAFT); }
  if (t.s === 'flat') { for (let k = 1; k < fp.length - 1; k++) s.tri([fp[0][0], b0, fp[0][1]], [fp[k][0], b0, fp[k][1]], [fp[k + 1][0], b0, fp[k + 1][1]], SACRED_ROOF); }
  else { const top = t.h, N = 8, ring = (y, rr) => Array.from({ length: N }, (_, k) => { const a = (k + 0.5) / N * Math.PI * 2; return [t.x + Math.cos(a) * rr, y, t.z + Math.sin(a) * rr]; });
    const r0 = ring(b0, rs * 1.08), r1 = ring(b0 + 1.2, rs), apex = [t.x, top, t.z];
    for (let k = 1; k < fp.length - 1; k++) s.tri([fp[0][0], b0, fp[0][1]], [fp[k][0], b0, fp[k][1]], [fp[k + 1][0], b0, fp[k + 1][1]], SACRED_ROOF);
    if (/Lambertus/.test(t.n || '')) {   // berühmter verdrehter Turmhelm (Holz beim Trocknen verzogen)
      const L = 9, H0 = b0 + 1.2, ringT = (j) => { const y = H0 + (top - H0) * j / L, rr = rs * Math.pow(1 - j / L, 0.85), tw = j * 0.13 + Math.sin(j / L * Math.PI) * 0.12; return Array.from({ length: N }, (_, k) => { const a = (k + 0.5) / N * Math.PI * 2 + tw; return [t.x + Math.cos(a) * rr, y, t.z + Math.sin(a) * rr]; }); };
      for (let k = 0; k < N; k++) { const n = (k + 1) % N; s.quad(r0[k], r0[n], r1[n], r1[k], SHAFT); }
      for (let j = 0; j < L - 1; j++) { const A = ringT(j), B = ringT(j + 1); for (let k = 0; k < N; k++) { const n = (k + 1) % N; s.quad(A[k], A[n], B[n], B[k], HELM); } }
      const last = ringT(L - 1); for (let k = 0; k < N; k++) s.tri(last[k], last[(k + 1) % N], apex, HELM);
    } else for (let k = 0; k < N; k++) { const n = (k + 1) % N; s.quad(r0[k], r0[n], r1[n], r1[k], SHAFT); s.tri(r1[k], r1[n], apex, HELM); }
    if (t.cross !== 0) { const cs = Math.min(1.8, 0.8 + top / 70); s.box(t.x - 0.13 * cs, top - 0.3, t.z - 0.13 * cs, t.x + 0.13 * cs, top + 2.8 * cs, t.z + 0.13 * cs, GOLD); s.box(t.x - 0.85 * cs, top + 1.7 * cs, t.z - 0.1 * cs, t.x + 0.85 * cs, top + 1.95 * cs, t.z + 0.1 * cs, GOLD); } }
  const m = s.mesh(PLAIN, {}, true); m.frustumCulled = false; scene.add(m);
  const fm = floodMesh(s.p, 0, t.h * 1.3, [0.62, 0.48, 0.3]); fm.frustumCulled = false; scene.add(fm);
}
const PLACES = [];
if (D.towers) try { const T = await (await fetch(CHUNKED ? `data/${city}/towers.json` : `data/${city}.towers.json`)).json(); T.forEach(churchSpire); for (const t of T) if (t.n) PLACES.push({ name: t.n, x: t.x, z: t.z, kind: 'church' }); } catch (e) { console.warn('Türme', e); }
for (const t of TOWERS) PLACES.push({ name: city.startsWith('duesseldorf') ? 'Rheinturm' : 'Fernsehturm', x: t[0], z: t[1], kind: 'tower' });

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
  for (const { i } of cand((r) => r.k === 0 && lengthOf(r.p) > 60, CHUNKED ? 2600 : 700)) { if (made >= (CHUNKED ? 10 : 6)) break; if (far(i) && addTrain(i, 'rail')) { made++; usedStarts.push(i); } }
  made = 0; usedStarts = [];
  for (const { i } of cand((r) => r.k !== 0 && lengthOf(r.p) > 40, CHUNKED ? 2600 : 900)) { if (made >= (CHUNKED ? 10 : 5)) break; if (far(i) && addTrain(i, 'tram')) { made++; usedStarts.push(i); } }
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
let SOLID = params.has('solid');   // Kollision mit Gebäuden: standardmäßig aus (Taste K schaltet um)
const car = { x: 0, z: 0, y: 0, vy: 0, pitch: 0, roll: 0, h: 0, v: 0, steer: 0 }, carGroup = new THREE.Group(); scene.add(carGroup);
/* ---------- Fuhrpark: Kombi, Sportwagen, SUV, Taxi, Bus, Hubschrauber ---------- */
const VEHICLES = {
  kombi: { name: 'Kombi', icon: '🚗', nb: 'kombi', paint: '#c8323f', vmax: 38, acc: 11.5, brake: 26, steer: 0.55, wb: 2.7, cam: [7.2, 3.1], info: 'Der Alleskönner für die Stadt' },
  sport: { name: 'Sportwagen', icon: '🏎️', nb: 'sport', paint: '#f2b705', vmax: 64, acc: 21, brake: 36, steer: 0.5, wb: 2.6, cam: [7, 2.5], info: 'Schnell, tief, giftig' },
  suv: { name: 'SUV', icon: '🚙', nb: 'suv', paint: '#2f4f46', vmax: 44, acc: 12.5, brake: 26, steer: 0.5, wb: 2.9, cam: [8, 3.6], info: 'Hoch sitzen, Überblick behalten' },
  taxi: { name: 'Taxi', icon: '🚕', nb: 'taxi', paint: '#efe6c8', vmax: 40, acc: 12, brake: 27, steer: 0.57, wb: 2.7, cam: [7.2, 3.1], info: 'Hellelfenbein mit Dachschild' },
  bus: { name: 'Stadtbus', icon: '🚌', vmax: 24, acc: 5.5, brake: 15, steer: 0.42, wb: 6.4, cam: [15, 5.8], info: 'Lang, träge, gemütlich' },
  heli: { name: 'Hubschrauber', icon: '🚁', vmax: 60, fly: true, cam: [19, 6.5], info: 'Über die Stadt fliegen' },
  kompakt: { name: 'Kleinwagen', icon: '🚘', nb: 'kompakt', paint: '#3fb8c9', vmax: 34, acc: 11, brake: 26, steer: 0.62, wb: 2.2, cam: [6.6, 2.9], info: 'Passt in jede Lücke' },
  limo: { name: 'Limousine', icon: '🚖', nb: 'limo', paint: '#2b2f3a', vmax: 46, acc: 13, brake: 28, steer: 0.52, wb: 3, cam: [7.6, 3.1], info: 'Lang, ruhig, elegant' },
  van: { name: 'Transporter', icon: '🚐', nb: 'van', paint: '#e9e4ee', vmax: 32, acc: 8.5, brake: 22, steer: 0.48, wb: 3.4, cam: [9, 3.8], info: 'Für Umzüge und Lieferungen' },
  volt: { name: 'E-Auto', icon: '🔋', nb: 'volt', paint: '#e9e4ee', vmax: 44, acc: 17, brake: 28, steer: 0.55, wb: 2.8, cam: [7.2, 3], info: 'Leise und spritzig' },
  roadster: { name: 'Cabrio', icon: '🌞', nb: 'roadster', paint: '#d6455c', vmax: 52, acc: 16, brake: 32, steer: 0.58, wb: 2.4, cam: [6.8, 2.6], info: 'Offen durch die Altstadt' },
  oldie: { name: 'Oldtimer', icon: '🕰️', nb: 'oldie', paint: '#3fb8c9', vmax: 30, acc: 7, brake: 18, steer: 0.5, wb: 2.6, cam: [7, 3], info: 'Chrom und Charme' },
  hyper: { name: 'Supersportler', icon: '⚡', nb: 'hyper', paint: '#e8b83c', vmax: 72, acc: 24, brake: 38, steer: 0.5, wb: 2.7, cam: [7, 2.4], info: 'Nur für die Nacht' },
  kanu: { name: 'Ruderboot', icon: '🛶', vmax: 4, acc: 1, brake: 2, steer: 0.5, wb: 3, cam: [9, 4], info: 'Düsselfahrt', hidden: true },
  boat: { name: 'Ausflugsschiff', icon: '🚢', vmax: 10, acc: 1.5, brake: 3, steer: 0.2, wb: 20, cam: [32, 11], info: 'Schiffstour auf dem Rhein', hidden: true }
};
if (ERA) { for (const v of Object.values(VEHICLES)) v.hidden = true; Object.assign(VEHICLES, ERA.VEHICLES); VEHICLES.boat = { ...VEHICLES.boat, name: 'Rheinschiff', icon: '⛵' }; }
const VKEY = ERA ? 'eu-vehicle-1758' : 'eu-vehicle';
SHAPES.kombi = { ...SHAPES.wacht, bar: null };   // Kombi ohne Lichtbalken
let hero = null, LIFE = null, GAME = null, MENU = null;   // Stadtleben und Spielbereich (werden unten geladen)   // Neon-Bay-Modell mit drehenden Rädern
let vkind = VEHICLES[localStorage.getItem(VKEY)] && !(ERA && VEHICLES[localStorage.getItem(VKEY)].hidden) ? localStorage.getItem(VKEY) : ERA ? 'kutsche' : 'kombi', V = VEHICLES[vkind], rotor = null, tailRotor = null;
function carBody(o) {   // Karosserie wie der Kombi, mit Maßen je Modell
  const s = new Soup(), g = new Soup(), { W, L, y0 = 0.28, y1 = 0.78, hz = 1.1, hy = 0.92, tz = -1.55, ty = 0.95, cf = 0.35, cb = -1.4, top = 1.52, col } = o, Wt = o.Wt || W - 0.16;
  const body = hex(col), trim = hex(0x1d1a22), glass = hex(0x22324a), b = Math.max(hy, ty);
  s.box(-W, y0, -L, W, y1, L, body); s.box(-W - 0.02, y0 - 0.04, -L - 0.03, W + 0.02, y0 + 0.14, L + 0.03, trim);
  s.quad([-W, y1, L], [W, y1, L], [W, hy, hz], [-W, hy, hz], body); s.quad([-W, y1, -L], [W, y1, -L], [W, ty, tz], [-W, ty, tz], body);
  s.box(-W, y1, tz, W, b, hz, body);
  const c0 = [[-W, b, hz], [W, b, hz], [W, b, tz], [-W, b, tz]], c1 = [[-Wt, top, cf], [Wt, top, cf], [Wt, top, cb], [-Wt, top, cb]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(c0[i], c0[j], c1[j], c1[i], glass); }
  s.quad(c1[0], c1[1], c1[2], c1[3], body);
  for (const sx of [-1, 1]) { s.box(sx * (W - 0.26) - 0.2, y1 - 0.22, L - 0.02, sx * (W - 0.26) + 0.2, y1 - 0.08, L + 0.04, hex(0xfff6dc)); s.box(sx * (W - 0.22) - 0.18, y1 - 0.2, -L - 0.04, sx * (W - 0.22) + 0.18, y1 - 0.06, -L + 0.02, hex(0xb3121c)); }
  s.box(-0.28, y0 + 0.18, L, 0.28, y0 + 0.3, L + 0.05, trim); s.box(-0.3, y0 + 0.14, -L - 0.06, 0.3, y0 + 0.24, -L - 0.01, hex(0xe8e8e8));
  return { s, g, top, W, L };
}
function addWheels(r, x, zs) {
  const tyre = new THREE.CylinderGeometry(r, r, 0.28, 18).rotateZ(Math.PI / 2), rim = new THREE.CylinderGeometry(r * 0.6, r * 0.6, 0.3, 12).rotateZ(Math.PI / 2), tm = new THREE.MeshLambertMaterial({ color: 0x18161c }), rm = new THREE.MeshPhongMaterial({ color: 0xb9bec6, shininess: 90 });
  for (const z of zs) for (const sx of [-1, 1]) { const t = new THREE.Mesh(tyre, tm), q = new THREE.Mesh(rim, rm); t.position.set(sx * x, r - 0.32, z); q.position.copy(t.position); carGroup.add(t, q); }
}
function buildVehicle(kind) {
  for (const c of [...carGroup.children]) { carGroup.remove(c); c.traverse((o) => o.geometry && o.geometry.dispose()); }
  vkind = kind; V = VEHICLES[kind]; rotor = tailRotor = hero = null; try { localStorage.setItem(VKEY, kind); } catch (e) {}
  const finish = (s, g) => { carGroup.add(s.mesh(PLAIN, {}, true, { shininess: 70, specular: 0x8a8a8a })); if (g.p.length) carGroup.add(g.mesh(PLAIN, {}, true, { shininess: 140, specular: 0xd0d8e8 })); };
  if (ERA && (kind === 'kutsche' || kind === 'ballon' || kind === 'boat')) ERA.vehicle(kind, carGroup);
  else if (V.nb) { hero = heroCar(V.nb, V.paint); hero.group.position.y = -0.32; carGroup.add(hero.group); }
  else if (kind === 'kombi' || kind === 'taxi') { const k = carBody({ W: 0.88, L: 2.15, col: kind === 'taxi' ? 0xefe6c8 : 0xc8323f }); if (kind === 'taxi') { k.s.box(-0.32, 1.52, -0.65, 0.32, 1.78, -0.35, hex(0xffd23a)); k.s.box(-0.25, 1.58, -0.66, 0.25, 1.72, -0.34, hex(0x222222)); } finish(k.s, k.g); addWheels(0.36, 0.8, [-1.38, 1.38]); }
  else if (kind === 'sport') { const k = carBody({ W: 0.94, L: 2.25, y0: 0.2, y1: 0.6, hz: 0.85, hy: 0.7, tz: -1.45, ty: 0.74, cf: 0.05, cb: -1.05, top: 1.12, Wt: 0.74, col: 0xf2b705 }); k.s.box(-0.18, 0.6, -2.25, 0.18, 0.76, 2.25, hex(0x1d1a22)); k.s.box(-0.9, 0.98, -2.3, 0.9, 1.04, -1.95, hex(0x1d1a22)); for (const sx of [-0.7, 0.7]) k.s.box(sx - 0.05, 0.74, -2.15, sx + 0.05, 0.98, -2.05, hex(0x1d1a22)); finish(k.s, k.g); addWheels(0.34, 0.86, [-1.45, 1.45]); }
  else if (kind === 'suv') { const k = carBody({ W: 0.98, L: 2.35, y0: 0.42, y1: 1.05, hz: 1.25, hy: 1.15, tz: -2.15, ty: 1.2, cf: 0.6, cb: -2.15, top: 1.95, Wt: 0.92, col: 0x2f4f46 }); for (const sx of [-0.75, 0.75]) k.s.box(sx - 0.04, 1.95, -1.9, sx + 0.04, 2.02, 0.4, hex(0x9a9aa0)); finish(k.s, k.g); addWheels(0.46, 0.88, [-1.5, 1.5]); }
  else if (kind === 'bus') {
    const s = new Soup(), g = new Soup(), white = hex(0xeef0f2), red = hex(0xb0182a), dark = hex(0x1d1a22), glass = hex(0x22324a);
    s.box(-1.25, 0.3, -6, 1.25, 3.05, 6, white); s.box(-1.27, 0.3, -6.02, 1.27, 0.55, 6.02, dark); s.box(-1.27, 0.85, -6.02, 1.27, 1.1, 6.02, red); s.box(-1.1, 3.05, -5, 1.1, 3.3, 3, hex(0xcfd3d8));
    g.box(-1.28, 1.35, -5.6, 1.28, 2.75, 5.3, glass); g.box(-1.15, 1.1, 5.9, 1.15, 2.85, 6.04, glass); g.box(-1.1, 1.4, -6.04, 1.1, 2.6, -5.9, glass);
    for (const z of [3.8, -0.2]) s.box(1.25, 0.4, z - 0.7, 1.29, 2.75, z + 0.7, dark);   // Türen rechts
    s.box(-0.9, 2.86, 6.0, 0.9, 3.0, 6.06, hex(0xffb000));   // Zielanzeige ohne Text
    for (const sx of [-1, 1]) { s.box(sx * 0.95 - 0.18, 0.62, 6.0, sx * 0.95 + 0.18, 0.8, 6.06, hex(0xfff6dc)); s.box(sx * 0.95 - 0.18, 0.62, -6.06, sx * 0.95 + 0.18, 0.8, -6.0, hex(0xb3121c)); }
    finish(s, g); addWheels(0.5, 1.08, [4.1, -3.4]);
  } else if (kind === 'kanu') {
    const s = new Soup(), g = new Soup(), wood = hex(0x8a5a32), dark = hex(0x5a3a20), red = hex(0xb0302a), cream = hex(0xeee4cc);
    s.box(-0.7, -0.25, -1.9, 0.7, 0.35, 1.9, wood); s.box(-0.72, 0.2, -1.92, 0.72, 0.32, 1.92, red);
    for (const zz of [1.9, -1.9]) { const t = Math.sign(zz); s.tri([-0.7, -0.25, zz], [0.7, -0.25, zz], [0, 0.35, zz + t * 0.9], wood); s.tri([-0.7, 0.35, zz], [0, 0.35, zz + t * 0.9], [0.7, 0.35, zz], wood); s.tri([-0.7, -0.25, zz], [0, 0.35, zz + t * 0.9], [-0.7, 0.35, zz], wood); s.tri([0.7, -0.25, zz], [0.7, 0.35, zz], [0, 0.35, zz + t * 0.9], wood); }
    s.box(-0.62, 0.33, -1.5, 0.62, 0.37, 1.5, dark); for (const zz of [-0.9, 0.5]) s.box(-0.66, 0.37, zz - 0.15, 0.66, 0.45, zz + 0.15, cream);
    s.box(-0.2, 0.45, -0.3, 0.2, 1.05, 0.05, hex(0x2c5e8a)); s.box(-0.13, 1.05, -0.25, 0.13, 1.3, 0.0, hex(0xe0b896));   // Ruderer
    for (const sx of [-1, 1]) s.box(sx * 0.7, 0.42, -0.2, sx * 1.9, 0.46, -0.12, dark);   // Ruder
    s.box(-0.03, 0.45, 1.55, 0.03, 1.1, 1.61, dark); g.box(-0.1, 1.1, 1.48, 0.1, 1.3, 1.68, hex(0xffe2a0));   // Laterne
    finish(s, g);
    const lt = new Soup(); lt.box(-0.11, 1.09, 1.47, 0.11, 1.31, 1.69, hex(0xffe2a0)); const lm = lt.mesh(PLAIN, { emissive: 0xffc27a }); lm.material.userData.glow = 1.6; carGroup.add(lm);
  } else if (kind === 'boat') {
    const s = new Soup(), g = new Soup(), white = hex(0xf2f2ee), blue = hex(0x1f3f73), dark = hex(0x2a2730), glass = hex(0x2a3d55), wood = hex(0x9a6b45);
    s.box(-4.2, -0.6, -19, 4.2, 1.4, 16, white); s.box(-4.25, -0.6, -19.05, 4.25, 0.2, 16.05, blue); s.quad([-4.2, 1.4, 16], [4.2, 1.4, 16], [0, 1.4, 22], [0, 1.4, 22], white); s.tri([-4.2, -0.6, 16], [0, -0.6, 22], [0, 1.4, 22], white); s.tri([4.2, -0.6, 16], [4.2, 1.4, 16], [0, 1.4, 22], white); s.tri([-4.2, -0.6, 16], [-4.2, 1.4, 16], [0, 1.4, 22], white); s.tri([4.2, -0.6, 16], [0, -0.6, 22], [0, 1.4, 22], white);
    s.box(-3.6, 1.4, -15, 3.6, 4.2, 9, white); g.box(-3.65, 2.1, -14.5, 3.65, 3.7, 8.5, glass); s.box(-3.8, 4.2, -15.5, 3.8, 4.45, 9.5, blue); s.box(-2.4, 4.45, 3, 2.4, 6.6, 7.5, white); g.box(-2.45, 5.2, 3.3, 2.45, 6.2, 7.55, glass); s.box(-2.6, 6.6, 2.8, 2.6, 6.85, 7.7, blue);
    s.box(-3.7, 4.45, -15, 3.7, 4.6, 2.5, wood); for (const sx of [-3.75, 3.75]) s.box(sx - 0.05, 4.6, -15, sx + 0.05, 5.6, 2.5, dark); s.box(-0.4, 6.85, 5, 0.4, 8.4, 5.8, dark);
    finish(s, g);
    // nachts: warm leuchtende Salonfenster, Lichterkette über Deck, Positionslichter (Backbord rot, Steuerbord grün, Topplicht weiß)
    const lw = new Soup(); lw.box(-3.68, 2.15, -14.45, 3.68, 3.65, 8.45, glass); lw.box(-2.48, 5.25, 3.35, 2.48, 6.15, 7.58, glass);
    const lm = lw.mesh(PLAIN, { emissive: 0xffc27a }); lm.material.userData.glow = 1.25; carGroup.add(lm);
    const lp = []; for (let zz = -15; zz <= 2.5; zz += 1.25) for (const sx of [-3.75, 3.75]) lp.push(sx, 5.65, zz);
    for (let k = 0; k <= 14; k++) { const t = k / 14; lp.push(0, 8.3 - t * 6.6, 5.4 + t * 15.5); lp.push(0, 8.3 - t * 3.8, 5.4 - t * 20); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); let bg = MATS.get('boatglow'); if (!bg) { bg = LAMPGLOW.clone(); bg.size = 2.2; bg.userData = { night: 1 }; MATS.set('boatglow', bg); } carGroup.add(new THREE.Points(lg, bg));
    for (const [px, col] of [[3.7, 0xff2a2a], [-3.7, 0x22ff66]]) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: col, fog: false })); n.position.set(px, 4.75, 8.8); carGroup.add(n); }
    { const n = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfffbe8, fog: false })); n.position.set(0, 8.55, 5.4); carGroup.add(n); }
  } else if (kind === 'heli') {
    const s = new Soup(), g = new Soup(), col = hex(0x234a8c), white = hex(0xeef0f2), dark = hex(0x2a2730), glass = hex(0x2a3d55);
    s.box(-0.95, 0.7, -1.7, 0.95, 2.3, 1.2, col); s.box(-0.97, 1.2, -1.72, 0.97, 1.4, 1.22, white); g.box(-0.9, 0.8, 1.2, 0.9, 2.15, 2.5, glass); s.box(-0.7, 2.3, -1.2, 0.7, 2.7, 0.6, dark);
    s.box(-0.22, 1.55, -6.6, 0.22, 1.95, -1.7, col); s.box(-0.05, 1.6, -6.9, 0.05, 3.1, -6.2, col); s.box(-1.0, 1.65, -6.5, 1.0, 1.75, -6.1, col);
    for (const sx of [-1, 1]) { s.box(sx * 1.05 - 0.06, 0.32, -1.9, sx * 1.05 + 0.06, 0.42, 1.9, dark); s.box(sx * 0.95 - 0.05, 0.42, -1.1, sx * 0.95 + 0.05, 0.75, -0.9, dark); s.box(sx * 0.95 - 0.05, 0.42, 0.7, sx * 0.95 + 0.05, 0.75, 0.9, dark); }
    finish(s, g);
    const rs = new Soup(); rs.box(-5.6, 0, -0.18, 5.6, 0.06, 0.18, dark); rs.box(-0.18, 0, -5.6, 0.18, 0.06, 5.6, dark); rotor = rs.mesh(PLAIN, {}, true); rotor.position.set(0, 2.78, -0.3); carGroup.add(rotor);
    const ts = new Soup(); ts.box(-0.04, -0.9, -0.1, 0.04, 0.9, 0.1, dark); tailRotor = ts.mesh(PLAIN, {}, true); tailRotor.position.set(0.12, 2.4, -6.6); carGroup.add(tailRotor);
  }
  if (!V.fly) { car.roll = 0; }
  const hud = document.getElementById('vehbadge'); if (hud) hud.textContent = V.icon + ' ' + V.name;
}
buildVehicle(vkind);
const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.7, 16), new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0.28, transparent: true })); shadow.rotation.x = -Math.PI / 2; shadow.scale.set(0.62, 1.25, 1); scene.add(shadow);
function hits(x, z, h) {
  if (!SOLID) return false;
  const s = Math.sin(h), c = Math.cos(h);
  for (const [lx, lz] of [[-0.9, -2.1], [0.9, -2.1], [-0.9, 2.1], [0.9, 2.1], [0, 2.2], [0, -2.2]]) { const px = x + c * lx + s * lz, pz = z - s * lx + c * lz; if (blocked(px, pz, car.y) || (car.y >= 1.6 && surfaceAt(px, pz, car.y) === null)) return true; }
  return false;
}
let startPose = null;
function spawn() {
  if (startPose) { Object.assign(car, startPose); return; }
  const target = D.spawn || [0, 0]; let best = null, bd = 1e9;
  for (const ch of loaded.values()) for (const r of ch.data.roads) { if (r.c > 2 || r.b || r.p.length < 2 || r.w < 5) continue; for (let k = 0; k < r.p.length - 1; k++) { const a = r.p[k], b = r.p[k + 1], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, d = Math.hypot(mx - target[0], mz - target[1]); if (d < bd && !blocked(mx, mz)) { bd = d; best = [mx, mz, Math.atan2(b[0] - a[0], b[1] - a[1])]; } } }
  startPose = { x: best[0], z: best[1], y: 0, pitch: 0, h: best[2], v: 0, steer: 0 }; Object.assign(car, startPose);
}
spawn();
{ const p = (params.get('pos') || '').split(',').map(Number); if (p.length === 3 && p.every(Number.isFinite) && Math.abs(p[0]) < HALF - 10 && Math.abs(p[1]) < HALF - 10) {
  // auf die nächste Gasse setzen, Fahrtrichtung entlang der Straße (nahe an der alten Blickrichtung)
  let best = null, bd = 1e9; for (const ch of loaded.values()) for (const r of ch.data.roads) { if (r.b) continue; for (let k = 0; k < r.p.length - 1; k++) { const a = r.p[k], b = r.p[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))), x = a[0] + dx * u, z = a[1] + dz * u, d = Math.hypot(x - p[0], z - p[1]); if (d < bd && !blocked(x, z)) { bd = d; let h = Math.atan2(dx, dz); if (Math.cos(h - p[2]) < 0) h += Math.PI; best = [x, z, h]; } } }
  if (best) Object.assign(car, { x: best[0], z: best[1], h: best[2] }); } }
// Zeitschalter Heute | 1945 | 1758 (alle Karten haben denselben Nullpunkt)
if (city === 'duesseldorf' || city === 'duesseldorf-1758') {
  const b = document.createElement('div'); b.id = 'timejump'; b.innerHTML = '<button data-c="duesseldorf">Heute</button><button data-c="duesseldorf&zeit=1945">1945</button><button data-c="duesseldorf-1758">1758</button>'; document.body.append(b);
  b.addEventListener('pointerdown', (e) => e.stopPropagation());
  const hier = Z45 ? 'duesseldorf&zeit=1945' : city;
  for (const t of b.querySelectorAll('button')) { t.classList.toggle('on', t.dataset.c === hier); t.addEventListener('click', () => { if (t.dataset.c !== hier) location.href = '?city=' + t.dataset.c + '&pos=' + [car.x, car.z, car.h].map((v) => v.toFixed(1)).join(',') + (TEST ? '&test' : ''); }); }
}

/* ---------- Eingabe ---------- */
const keys = new Set(); let view = 'follow', orbit = { yaw: 0.6, pitch: 0.9, dist: 230 };
addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'INPUT') return;
  keys.add(e.code);
  if (e.code === 'KeyV') view = view === 'follow' ? 'air' : 'follow';
  if (e.code === 'KeyR') { spawn(); car.vy = 0; }
  if (e.code === 'KeyG') toggleGarage();
  if (!garage.hidden) { const n = +e.key; { const vis = Object.keys(VEHICLES).filter((k) => !VEHICLES[k].hidden); if (n >= 1 && n <= Math.min(9, vis.length)) pickVehicle(vis[n - 1]); } if (e.code === 'Escape') toggleGarage(false); }
  if (e.code === 'KeyK') toggleSolid();
  if (e.code === 'KeyL' && LIFE) { LIFE.setOn(!LIFE.on()); $('street').textContent = LIFE.on() ? 'Stadtleben an' : 'Stadtleben aus'; hudT = -1.5; }
  if (e.code === 'KeyP') document.documentElement.classList.toggle('clean');
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
let drag = null;
addEventListener('pointerdown', (e) => { if (e.target.closest('#touch') || e.target.closest('#cities') || e.target.closest('#garage') || e.target.closest('#garbtn') || e.target.closest('#navpanel') || e.target.closest('#navbtn') || e.target.closest('#navcard')) return; drag = { x: e.clientX, y: e.clientY }; });
addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', (e) => { if (!drag || view !== 'air') return; orbit.yaw -= (e.clientX - drag.x) * 0.006; orbit.pitch = Math.max(0.25, Math.min(1.5, orbit.pitch + (e.clientY - drag.y) * 0.005)); drag = { x: e.clientX, y: e.clientY }; });
addEventListener('wheel', (e) => { if (e.target.closest && e.target.closest('#navpanel')) return; orbit.dist = Math.max(40, Math.min(1400, orbit.dist * (1 + e.deltaY * 0.001))); }, { passive: true });
const touch = createTouch(keys, { onCam: () => { view = view === 'follow' ? 'air' : 'follow'; } });
// Kollision mit Gebäuden an/aus: Taste K oder Knopf 🧱 am Handy
function showSolid() { const b = $('koll'); if (!b) return; b.classList.toggle('on', SOLID); b.setAttribute('aria-pressed', SOLID); b.querySelector('small').textContent = SOLID ? 'AN' : 'AUS'; }
function toggleSolid() { SOLID = !SOLID; showSolid(); $('street').textContent = SOLID ? 'Kollision an' : 'Freie Fahrt (Kollision aus)'; hudT = -1.5; }
$('koll').addEventListener('pointerdown', (e) => { e.preventDefault(); toggleSolid(); });
showSolid();

/* ---------- Garage ---------- */
const garage = document.createElement('div'); garage.id = 'garage'; garage.hidden = true; document.body.append(garage);
{ const b = document.createElement('button'); b.id = 'garbtn'; b.title = 'Garage (G)'; b.innerHTML = '<span id="vehbadge">' + V.icon + ' ' + V.name + '</span>'; b.addEventListener('click', () => toggleGarage()); document.body.append(b); }
const bar = (v) => '<s><u style="width:' + Math.round(Math.min(1, v) * 100) + '%"></u></s>';
function renderGarage() {
  garage.innerHTML = '<div id="garbox"><div id="garhead"><b>🔧 Garage</b><span>Wähle dein Fahrzeug · Tasten 1–9 oder klicken · G/Esc schließen</span><button id="garclose">✕</button></div><div id="garlist"></div></div>';
  const list = garage.querySelector('#garlist'); Object.entries(VEHICLES).filter(([, v]) => !v.hidden).forEach(([k, v], i) => { const c = document.createElement('button'); c.className = 'veh' + (k === vkind ? ' on' : ''); c.innerHTML = '<i>' + v.icon + '</i><b>' + (i + 1) + ' · ' + v.name + '</b><small>' + v.info + '</small>' + (v.fly ? '<em>Fliegen: W/S · A/D · Leertaste hoch · Shift runter</em>' : '<label>Tempo</label>' + bar(v.vmax / 64) + '<label>Antritt</label>' + bar(v.acc / 21) + '<label>Wendigkeit</label>' + bar((v.steer - 0.3) / 0.3)); c.addEventListener('click', () => pickVehicle(k)); list.append(c); });
  garage.querySelector('#garclose').addEventListener('click', () => toggleGarage(false));
}
function toggleGarage(open = garage.hidden) { garage.hidden = !open; if (open) renderGarage(); }
garage.addEventListener('pointerdown', (e) => { if (e.target === garage) toggleGarage(false); e.stopPropagation(); });
function pickVehicle(k) { const wasFly = V.fly; buildVehicle(k); car.v = Math.min(car.v, V.vmax); if (V.fly && !wasFly) { car.vy = 6; } document.documentElement.classList.toggle('flying', !!V.fly); toggleGarage(false); }
document.documentElement.classList.toggle('flying', !!V.fly);
/* ---------- Fahren ---------- */
function drive(dt) {
  touch.setMode(GAME && GAME.onFoot() ? 'foot' : V.fly ? 'fly' : 'car');
  const up = keys.has('KeyW') || keys.has('ArrowUp') || touch.gas, down = keys.has('KeyS') || keys.has('ArrowDown') || touch.brake;
  const left = keys.has('KeyA') || keys.has('ArrowLeft') || touch.x < -0.2, right = keys.has('KeyD') || keys.has('ArrowRight') || touch.x > 0.2, hand = keys.has('Space');
  // Lenkeinschlag -1 … 1 (links positiv): Tasten voll, Schieber analog und in der Mitte feinfühlig
  const keyTurn = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
  const turnIn = keyTurn || -Math.sign(touch.x) * Math.pow(Math.abs(touch.x), 1.35);
  if (MENU && MENU.paused()) { car.v = 0; return; }   // Rheinfunk-Menü offen
  if (GAME) { if (GAME.onFoot()) return GAME.walk(dt); if (GAME.frozen()) car.v *= 1 - Math.min(1, dt * 1.5); }   // Spielbereich: zu Fuß / Dialog offen
  if (tours && tours.T.active && tours.step(dt, up || down || left || right)) return;
  if (vkind === 'boat' || vkind === 'kanu') { buildVehicle(ERA ? 'kutsche' : 'kombi'); car.y = 0; }
  if (V.fly) return fly(dt, up, down, turnIn);
  if (up) car.v += (car.v < 0 ? 22 : V.acc * (1 - Math.max(0, car.v) / V.vmax)) * dt; else if (down) car.v -= (car.v > 0 ? V.brake : 8) * dt; else car.v -= Math.sign(car.v) * Math.min(Math.abs(car.v), 4.2 * dt);
  if (hand) car.v -= Math.sign(car.v) * Math.min(Math.abs(car.v), 34 * dt);
  car.v = Math.max(-9, Math.min(V.vmax, car.v));
  const target = turnIn * (V.steer - Math.min(V.steer * 0.7, Math.abs(car.v) / 90));
  car.steer += (target - car.steer) * Math.min(1, dt * 7);
  const dh = car.v / V.wb * Math.tan(car.steer) * dt, nh = car.h + dh;
  const nx = car.x + Math.sin(nh) * car.v * dt, nz = car.z + Math.cos(nh) * car.v * dt;
  if (hits(car.x, car.z, car.h) || !hits(nx, nz, nh)) { car.x = nx; car.z = nz; car.h = nh; }
  else if (!hits(nx, car.z, nh)) { car.x = nx; car.h = nh; car.v *= 0.82; }
  else if (!hits(car.x, nz, nh)) { car.z = nz; car.h = nh; car.v *= 0.82; }
  else car.v *= -0.25;
  { const sy = surfaceAt(car.x, car.z, car.y), floor = sy === null ? 0 : sy;   // neben dem Deck: runterfallen
    if (floor < car.y - 0.6 || car.vy < 0) { car.vy -= 24 * dt; car.y = Math.max(floor, car.y + car.vy * dt); if (car.y <= floor + 0.01) car.vy = 0; } else { car.vy = 0; car.y += (floor - car.y) * Math.min(1, dt * 12); }
    const fx = Math.sin(car.h) * 1.8, fz = Math.cos(car.h) * 1.8, yf = surfaceAt(car.x + fx, car.z + fz, car.y), yb = surfaceAt(car.x - fx, car.z - fz, car.y);
    const want = yf === null || yb === null ? 0 : Math.atan2(yf - yb, 3.6); car.pitch += (want - car.pitch) * Math.min(1, dt * 8); }
  const lim = HALF - 6; car.x = Math.max(-lim, Math.min(lim, car.x)); car.z = Math.max(-lim, Math.min(lim, car.z));
}

// Hubschrauber: W/S vor/zurück, A/D drehen, Leertaste/E steigen, Shift/Q sinken; am Boden landen
function fly(dt, up, down, turnIn) {
  const rise = keys.has('Space') || keys.has('KeyE'), sink = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyQ') || keys.has('KeyC') || touch.sink;
  const fwd = (up ? 1 : 0) - (down ? 0.5 : 0), turn = turnIn;
  const grounded = car.y < 0.05 && !rise;
  car.v += ((grounded ? 0 : fwd * V.vmax) - car.v) * Math.min(1, dt * (fwd ? 0.7 : 0.9));
  car.h += turn * (grounded ? 0 : 1.15) * dt;
  car.vy += ((rise ? 14 : sink ? -14 : 0) - car.vy) * Math.min(1, dt * 2.5);
  car.y = Math.max(0, Math.min(700, car.y + car.vy * dt)); if (car.y === 0 && car.vy < 0) car.vy = 0;
  car.x += Math.sin(car.h) * car.v * dt; car.z += Math.cos(car.h) * car.v * dt;
  car.pitch += (-0.22 * car.v / V.vmax - car.pitch) * Math.min(1, dt * 3); car.roll += (-turn * 0.28 * Math.min(1, Math.abs(car.v) / 15) - car.roll) * Math.min(1, dt * 3);
  const lim = HALF - 6; car.x = Math.max(-lim, Math.min(lim, car.x)); car.z = Math.max(-lim, Math.min(lim, car.z));
}
const headlight = new THREE.SpotLight(0xfff1d6, 0, 75, 0.5, 0.6, 0); scene.add(headlight, headlight.target);
/* ---------- Kamera und Anzeige ---------- */
const cam = new THREE.Vector3(), look = new THREE.Vector3(); let camInit = false, hudT = 0;
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? Math.min(80, 62 + (1 - w / h) * 34) : 62;   /* Hochformat: weiter sehen */ camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
function place(dt) {
  const cp = (GAME && GAME.parked()) || car;   // zu Fuß bleibt das Auto stehen
  if (hero) for (const w of hero.wheels) { w.spin.rotation.x += car.v * dt / hero.radius; if (w.front) w.pivot.rotation.y = car.steer * 0.6; }
  carGroup.visible = shadow.visible = !(tours && tours.T.active === 'walk');
  carGroup.position.set(cp.x, 0.32 + cp.y, cp.z); carGroup.rotation.order = 'YXZ'; carGroup.rotation.y = cp.h; carGroup.rotation.x = -car.pitch; carGroup.rotation.z = car.roll; shadow.position.set(cp.x, V.fly ? 0.2 : 0.2 + cp.y, cp.z); shadow.rotation.z = -cp.h; shadow.scale.set((V.fly ? 1.6 : vkind === 'bus' ? 1.5 : 0.62) * Math.max(0.2, 1 - car.y / 120), (V.fly ? 4 : vkind === 'bus' ? 3.8 : 1.25) * Math.max(0.2, 1 - car.y / 120), 1);
  { const n = dn ? dn.st.night : 0; headlight.intensity = n * (V.fly ? 6 : 3.2); headlight.visible = n > 0.05 && cp === car; if (V.fly) { headlight.position.set(car.x + Math.sin(car.h) * 2, car.y + 0.6, car.z + Math.cos(car.h) * 2); headlight.target.position.set(car.x + Math.sin(car.h) * 25, Math.max(0, car.y - 40), car.z + Math.cos(car.h) * 25); headlight.distance = 60 + car.y * 1.5; } else { headlight.position.set(car.x + Math.sin(car.h) * 2.2, car.y + 1.2, car.z + Math.cos(car.h) * 2.2); headlight.target.position.set(car.x + Math.sin(car.h) * 30, car.y, car.z + Math.cos(car.h) * 30); headlight.distance = 75; } }
  if (rotor) { const spin = car.y > 0.05 || keys.has('Space') || keys.has('KeyE') ? 28 : 9; rotor.rotation.y += spin * dt; tailRotor.rotation.x += spin * 1.6 * dt; }
  let want, at;
  if (view === 'follow') { const back = V.cam[0] + Math.min(3, Math.abs(car.v) / 12), hgt = V.cam[1] + Math.abs(car.v) / 18 + (V.fly ? Math.min(14, car.y * 0.08) : 0); want = new THREE.Vector3(car.x - Math.sin(car.h) * back, car.y + hgt, car.z - Math.cos(car.h) * back); at = new THREE.Vector3(car.x + Math.sin(car.h) * 6, car.y + (V.fly ? 0.5 - Math.min(10, car.y * 0.05) : 1.4), car.z + Math.cos(car.h) * 6); }
  else { const d = orbit.dist, cy = Math.cos(orbit.pitch), sy = Math.sin(orbit.pitch); want = new THREE.Vector3(car.x + Math.sin(orbit.yaw) * cy * d, sy * d + 4, car.z + Math.cos(orbit.yaw) * cy * d); at = new THREE.Vector3(car.x, 0, car.z); }
  let tc = view === 'follow' && tours ? tours.cam() : null; if (tc) { want = tc.want; at = tc.at; }
  const gc = GAME && view === 'follow' ? GAME.cam() : null; if (gc) { want = gc.want; at = gc.at; tc = gc; }
  if (!camInit) { cam.copy(want); look.copy(at); camInit = true; }
  const k = tc ? Math.min(1, dt * tc.k) : view === 'follow' ? Math.min(1, dt * (V.fly ? 3 : 5.5)) : Math.min(1, dt * 4);
  cam.lerp(want, k); look.lerp(at, k); camera.position.copy(cam); camera.lookAt(look); scene.userData.sky.position.copy(cam);
  if (SHADOWS) { if (view === 'follow') aimSun(car.x + Math.sin(car.h) * 40, car.z + Math.cos(car.h) * 40, 110); else aimSun(look.x, look.z, Math.min(700, Math.max(120, orbit.dist * 0.9))); }
  const lead = V.fly ? Math.min(350, Math.abs(car.v) * 5) : 0;   // in der Luft: nur nahe Kacheln voll laden, in Flugrichtung voraus; Ferne zeigt die Skyline
  focus = view === 'follow' ? [car.x + Math.sin(car.h) * lead, car.z + Math.cos(car.h) * lead, V.fly ? (car.y > 40 ? 600 : 800) : 1000] : [look.x, look.z, Math.min(1700, 600 + orbit.dist)];  focus[2] *= WEIT;
  const fn = view === 'follow' ? 160 + car.y * 2 : orbit.dist * 2.2, ff = view === 'follow' ? Math.min(3200, 950 + car.y * 6) : orbit.dist * 7; scene.fog.near += (fn - scene.fog.near) * Math.min(1, dt * 3); scene.fog.far += (ff - scene.fog.far) * Math.min(1, dt * 3);
}
let last = performance.now(), frames = 0, fpsT = 0, fps = 0;
function frame(now) {
  requestAnimationFrame(frame);   // zuerst neu anmelden: ein Fehler in einem Bild friert das Spiel nicht ein
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  dn.update(dt); LM.update(performance.now() / 1000); ALTS.update(dn.st.hours, now / 1000); if (ERA) { ERA.update(dt, now / 1000, loaded); const gait = car.v * 1.4; ERA.horses.forEach((l, i) => (l.rotation.x = Math.sin(now / 1000 * 7 + (i % 4) * 1.6) * Math.min(0.6, Math.abs(gait) * 0.08))); } AP.update(dt, dn.st.night, performance.now() / 1000); updateClocks(dn.st.hours, dn.st.night); { const on = dn.st.night > 0.2 && (now % 1500) < 750; for (const b of BLINK) b.visible = on; }
  drive(dt); if (GAME) GAME.update(dt); if (LIFE && !V.fly) LIFE.update(dt, !(GAME && GAME.onFoot()) && !(tours && tours.T.active)); if (!Z45) moveTrains(dt); place(dt); navi.update(dt); stream(); renderer.render(scene, camera);
  frames++; fpsT += dt; if (fpsT > 1) { fps = frames / fpsT; frames = 0; fpsT = 0; }
  hudT += dt; if (hudT > 0.2) { hudT = 0; $('kmh').textContent = Math.round(Math.abs(car.v) * 3.6); $('speed').lastChild.textContent = V.fly ? ' km/h · ' + Math.round(car.y) + ' m Höhe' : ' km/h'; const s = streetAt(car.x, car.z); if (s) $('street').textContent = s; }
}
let tours = null;
const lmSolid = (poly) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const q of poly) { x0 = Math.min(x0, q[0]); z0 = Math.min(z0, q[1]); x1 = Math.max(x1, q[0]); z1 = Math.max(z1, q[1]); } const bb = [x0, z0, x1, z1]; solidGrid.add(bb, { p: poly, bb, top: 999 }, { key: 'lm', keys: new Set(), group: null }); };
const LM = Z45 ? { built: [], update() {} } : createLandmarks({ THREE, scene, sights: SIGHTS, MATS, addSolid: lmSolid });
const ALTS = Z45 ? { built: [], update() {} } : createAltstadt({ THREE, scene, MATS, addSolid: lmSolid, A: ALT, tourPath: ALTPATH });
const AP = createAirport({ THREE, scene, D, MATS });   // nur Karten mit meta.aero (Düsseldorf Nord)
const navi = await createNavi({ THREE, scene, D, city, CHUNKED, car, view: () => ({ view, orbit }), places: PLACES, sights: SIGHTS, camera, onTour: (k) => (k === 'ship' ? tours.startShip() : k === 'duessel' ? tours.startShip('duessel') : k === 'altstadt' ? tours.startWalk() : tours.startHeli()) });
const toast = (t) => { const el = document.getElementById('navtoast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), 2600); };
tours = createTours({ THREE, scene, city, blocked, route: (a, b, c, d) => navi.route(a, b, c, d), setDest: (e) => navi.setDest(e), clearDest: () => navi.clearDest(), car, D, sights: SIGHTS, pickVehicle: (k) => { buildVehicle(k); document.documentElement.classList.toggle('flying', !!V.fly); }, toast });
// Direktlink für Gäste: ?city=duesseldorf&tour=altstadt (&lang=en)
if (params.get('tour') === 'altstadt') { if (params.get('lang')) try { localStorage.setItem('eu-tour-lang', params.get('lang') === 'en' ? 'en' : 'de'); } catch (e) {} setTimeout(() => tours.startWalk(), 900); }
const dn = createDayNight({ THREE, scene, sun, hemi, sky: scene.userData.sky, MATS });
if (ERA) { ERA.ui(); ERA.people([...loaded.values()].flatMap((c) => c.data.roads)); if (!TEST && !params.has('pos')) ERA.grow(); }
// Stadtleben: Verkehr und Passanten (Taste L schaltet um, ?leer startet ohne)
if (WAR) WAR.ui();
if (!ERA && !Z45) { try { const N = await (await fetch(CHUNKED ? 'data/' + city + '/nav.json' : 'data/' + city + '.nav.json')).json(); LIFE = createLife({ THREE, scene, N, car, blocked, surfaceAt, MATS, extra: () => GAME && GAME.obstacles() }); if (params.has('leer')) LIFE.setOn(false); setInterval(() => { if (!LIFE.on() || document.hidden) return; const k = LIFE.density(); if (fps < 26 && k > 0.4) LIFE.density(k - 0.15); else if (fps > 42 && k < 1) LIFE.density(k + 0.1); }, 3000); } catch (e) { console.warn('Stadtleben:', e); } }
// Spielbereich RHEINFUNK (?spiel): zu Fuß, Funk, Aufträge, Story – lädt nur auf Wunsch
if (params.has('spiel')) { try { const { createGame } = await import('./game/index.js'); GAME = await createGame({ autostart: false, THREE, scene, camera, car, keys, blocked, surfaceAt, streetAt, D, city, SIGHTS, navi, dn, toast, tours, getV: () => V, stick: touch }); const { createMenu } = await import('./game/menu.js'); MENU = createMenu({ game: GAME, life: LIFE, dn, toggleGarage }); GAME.setPause(MENU.paused); } catch (e) { console.error('Rheinfunk:', e); } }
$('boot').remove(); requestAnimationFrame(frame);
window.__eu = { era: ERA, menu: MENU, life: LIFE, game: GAME, airport: AP, landmarks: () => LM.built.map((b) => b[0]), altstadt: () => ALTS.built, roadsLoaded: () => [...loaded.values()].flatMap((ch) => ch.data.roads), blocked, chunked: CHUNKED, loaded: () => loaded.size, idle: () => !busy && missing().length === 0, stats: () => { let b = 0, r = 0, s = 0; for (const ch of loaded.values()) { b += (ch.data.buildings || []).length + (ch.data.lod2 || []).length; r += ch.data.roads.length; } for (const a of solidGrid.m.values()) s += a.length; return { b, r, solids: s }; }, surfaceAt, car, THREE, scene, camera, renderer, data: D, trains, setView: (v) => { view = v; }, orbit, spawn, fps: () => fps, calls: () => renderer.info.render.calls, tris: () => renderer.info.render.triangles, streetAt, keys, lod: LOD, navi, pickVehicle, tours, dn, vehicle: () => vkind };
