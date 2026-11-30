// Darstellung: 2,5D-Park mit Hintergrundebenen. Liest nur den Spielzustand.
import * as THREE from '../../vendor/three.module.js';
import { PARKS, height, slope, railY } from '../sim/park.js';
import { createRider } from './rider.js';

let seed = 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.03, ...extra });
function canvasTexture(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// Farben je Ort
const THEMES = {
  abend: { files: 'skate', bg: 0x141a45, fog: 0x6a4a72, sky: 0xc6d4ff, ground: 0x4a2c3c, sun: 0xffc690, floor: 0xb0a8bc, facade: 0x3a2438, trim: 0xff7a2f, ramp: 0xd7cfe0, side: 0x6d4a72, edge: 0x19c8b4, rail: 0xffc23c, spark: 0xffd35a, crowd: 0x857a9e },
  hafen: { files: 'hafen', bg: 0x1d5a72, fog: 0xd99a72, sky: 0xd8f0ff, ground: 0x4a3a34, sun: 0xffd9a0, floor: 0xa8a39a, facade: 0x2c4a56, trim: 0xffd23c, ramp: 0xd9d2c4, side: 0x2f6f7a, edge: 0xff7a2f, rail: 0xff5a4a, spark: 0xffc070, crowd: 0x8f8a90 },
  schnee: { files: 'schnee', bg: 0x5aa8e8, fog: 0xcfe6f7, sky: 0xf0f8ff, ground: 0x7a98c0, sun: 0xfff2d8, floor: 0xf4faff, facade: 0x9bbbe0, trim: 0x4aa8ff, ramp: 0xffffff, side: 0xb8d4f0, edge: 0x2a7fff, rail: 0xff3f7a, spark: 0xffffff, crowd: 0xaab6cc }
};
const ridge = (g, w, h, base, amp, step, color, cap) => { const pts = []; for (let x = 0; x <= w; x += step) pts.push([x, h - base - (x === 0 || x + step > w ? 0 : rnd() * amp)]); g.fillStyle = color; g.beginPath(); g.moveTo(0, h); for (const [x, y] of pts) g.lineTo(x, y); g.lineTo(w, h); g.fill(); if (cap) { g.fillStyle = cap; for (let i = 1; i < pts.length - 1; i++) { const [x, y] = pts[i]; if (y < pts[i - 1][1] && y < pts[i + 1][1]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - step * 0.32, y + (pts[i - 1][1] - y) * 0.32); g.lineTo(x - step * 0.08, y + 22); g.lineTo(x + step * 0.1, y + 12); g.lineTo(x + step * 0.32, y + (pts[i + 1][1] - y) * 0.32); g.fill(); } } } };
const sky = (g, w, h, stops, sun) => { const q = g.createLinearGradient(0, 0, 0, h); stops.forEach(([a, c]) => q.addColorStop(a, c)); g.fillStyle = q; g.fillRect(0, 0, w, h); if (sun) { g.fillStyle = sun[2]; g.beginPath(); g.arc(w * sun[0], h * sun[1], sun[3], 0, 7); g.fill(); } };
const PLACES = {
  hafen: {
    himmel: (g, w, h) => sky(g, w, h, [[0, '#14466a'], [0.45, '#3f9bb0'], [0.7, '#f4c79a'], [0.84, '#ff8a5a'], [1, '#2c5a6a']], [0.3, 0.68, '#fff0c0', 44]),
    fern: (g, w, h) => { g.fillStyle = '#2a5f78'; g.fillRect(0, h * 0.72, w, h * 0.28); g.strokeStyle = 'rgba(255,220,180,.35)'; g.lineWidth = 2; for (let i = 0; i < 90; i++) { const y = h * 0.74 + rnd() * h * 0.24, x = rnd() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20 + rnd() * 50, y); g.stroke(); }
      for (let x = 120; x < w - 160; x += 360 + rnd() * 120) { g.strokeStyle = '#5c3b52'; g.lineWidth = 12; g.beginPath(); g.moveTo(x, h * 0.74); g.lineTo(x + 20, h * 0.2); g.lineTo(x + 40, h * 0.74); g.moveTo(x - 30, h * 0.24); g.lineTo(x + 190, h * 0.24); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(x + 20, h * 0.08); g.lineTo(x + 180, h * 0.24); g.moveTo(x + 150, h * 0.24); g.lineTo(x + 150, h * 0.46); g.stroke(); g.fillStyle = '#b0503c'; g.fillRect(x + 128, h * 0.46, 46, 22); }
      g.fillStyle = '#44304a'; g.beginPath(); g.moveTo(w * 0.52, h * 0.72); g.lineTo(w * 0.74, h * 0.72); g.lineTo(w * 0.71, h * 0.82); g.lineTo(w * 0.54, h * 0.82); g.fill(); g.fillRect(w * 0.66, h * 0.62, 70, h * 0.1); },
    mitte: (g, w, h) => { const cols = ['#b3473c', '#2f7f86', '#d99a2f', '#4c5a8c', '#6d8a4a']; for (let x = 0; x < w;) { const bw = 150 + rnd() * 60, stack = 1 + Math.floor(rnd() * 3); for (let k = 0; k < stack; k++) { const y = h - (k + 1) * 74; g.fillStyle = cols[Math.floor(rnd() * cols.length)]; g.fillRect(x, y, bw, 72); g.fillStyle = 'rgba(0,0,0,.22)'; for (let q = x + 10; q < x + bw - 6; q += 14) g.fillRect(q, y + 6, 5, 60); g.fillRect(x, y + 68, bw, 4); } x += bw + 14 + rnd() * 140; } }
  },
  schnee: {
    himmel: (g, w, h) => { sky(g, w, h, [[0, '#1d63c4'], [0.5, '#66b4ef'], [0.78, '#d8f0ff'], [0.9, '#fff3d8'], [1, '#c4ddf4']], [0.72, 0.5, 'rgba(255,250,225,.95)', 38]); g.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 14; i++) { const x = rnd() * w, y = h * (0.18 + rnd() * 0.4); g.beginPath(); g.ellipse(x, y, 60 + rnd() * 90, 8 + rnd() * 8, 0, 0, 7); g.fill(); } },
    fern: (g, w, h) => { ridge(g, w, h, h * 0.22, h * 0.68, 150, '#7fa3d0', '#f4faff'); ridge(g, w, h, h * 0.06, h * 0.34, 120, '#9fc0e4', '#ffffff'); },
    mitte: (g, w, h) => { ridge(g, w, h, h * 0.12, h * 0.16, 190, '#d6e9fa'); for (let x = 12; x < w - 20; x += 16 + rnd() * 52) { const th = 50 + rnd() * 120, y = h - 20 - rnd() * 60; g.fillStyle = rnd() < 0.5 ? '#2f5f6e' : '#3d7280'; for (let k = 0; k < 3; k++) { const ty = y - th + k * th * 0.24, tw = th * (0.14 + k * 0.06); g.beginPath(); g.moveTo(x, ty); g.lineTo(x - tw, ty + th * 0.4); g.lineTo(x + tw, ty + th * 0.4); g.fill(); } g.fillRect(x - 3, y - 14, 6, 18); }
      for (const x of [w * 0.22, w * 0.68]) { g.fillStyle = '#8a5a44'; g.fillRect(x, h - 110, 130, 70); g.fillStyle = '#f4faff'; g.beginPath(); g.moveTo(x - 20, h - 108); g.lineTo(x + 65, h - 160); g.lineTo(x + 150, h - 108); g.fill(); g.fillStyle = '#ffd27a'; g.fillRect(x + 22, h - 90, 26, 26); g.fillRect(x + 82, h - 90, 26, 26); } }
  }
};
// Gemalte Ersatzbilder; eigene Bilder aus assets/kantenflug ersetzen sie
const PAINT = {
  himmel: (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#141a45'); q.addColorStop(0.45, '#4a3a86'); q.addColorStop(0.72, '#d96b7c'); q.addColorStop(0.86, '#ffb066'); q.addColorStop(1, '#5a3a58'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 90; i++) g.fillRect(rnd() * w, rnd() * h * 0.35, 1.5, 1.5); g.fillStyle = 'rgba(255,214,160,.9)'; g.beginPath(); g.arc(w * 0.68, h * 0.66, 34, 0, 7); g.fill(); },
  fern: (g, w, h) => { for (let x = 0; x < w;) { const bw = 40 + rnd() * 90, bh = h * (0.25 + rnd() * 0.55); g.fillStyle = rnd() < 0.5 ? '#3d3566' : '#463c70'; g.fillRect(x, h - bh, bw, bh); if (rnd() < 0.25) { g.fillRect(x + bw * 0.3, h - bh - 26, 22, 26); g.fillRect(x + bw * 0.3 + 4, h - bh - 34, 14, 8); } g.fillStyle = '#ffd58a'; for (let yy = h - bh + 10; yy < h - 8; yy += 16) for (let xx = x + 6; xx < x + bw - 8; xx += 13) if (rnd() < 0.22) g.fillRect(xx, yy, 5, 7); x += bw + 4 + rnd() * 12; } },
  mitte: (g, w, h) => { for (let x = 0; x < w;) { const bw = 120 + rnd() * 180, bh = h * (0.28 + rnd() * 0.45), y = h - bh; g.fillStyle = ['#5b2f4a', '#6b3b43', '#43395c'][Math.floor(rnd() * 3)]; g.fillRect(x, y, bw, bh); g.fillStyle = 'rgba(0,0,0,.18)'; for (let yy = y + 14; yy < h; yy += 14) g.fillRect(x, yy, bw, 2); g.fillStyle = '#271f38'; g.fillRect(x - 3, y - 8, bw + 6, 10); for (let yy = y + 26; yy < h - 40; yy += 52) for (let xx = x + 16; xx < x + bw - 30; xx += 46) { g.fillStyle = rnd() < 0.3 ? '#ffc978' : '#2b2745'; g.fillRect(xx, yy, 22, 30); g.fillStyle = '#18142a'; g.fillRect(xx + 10, yy, 2, 30); } if (rnd() < 0.6) { const c = ['#19c8b4', '#ff6f91', '#ffc23c', '#8f7bff'][Math.floor(rnd() * 4)]; g.fillStyle = c; g.globalAlpha = 0.75; g.beginPath(); g.arc(x + bw * 0.5, h - 40, 26, Math.PI, 0); g.fill(); g.fillRect(x + bw * 0.5 - 44, h - 26, 88, 8); g.globalAlpha = 1; } x += bw + 20 + rnd() * 60; }
    g.strokeStyle = 'rgba(20,16,34,.8)'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= w; x += 256) { g.moveTo(x, h * 0.35); g.quadraticCurveTo(x + 128, h * 0.46, x + 256, h * 0.35); } g.stroke(); g.fillStyle = '#ffe7a0'; for (let x = 20; x < w; x += 42) { const f = (x % 256) / 256; g.beginPath(); g.arc(x, h * 0.35 + 4 * f * (1 - f) * h * 0.055 + 4, 3, 0, 7); g.fill(); } },
  publikum: (g, w, h) => { for (let x = 30; x < w - 30; x += 46 + rnd() * 90) { const s = 0.75 + rnd() * 0.3, c = ['#19c8b4', '#ff6f91', '#ffc23c', '#8f7bff', '#e8e8f0', '#ff8a4c'][Math.floor(rnd() * 6)]; g.save(); g.translate(x, h); g.scale(s, s); g.fillStyle = '#241d38'; g.fillRect(-12, -52, 9, 52); g.fillRect(3, -52, 9, 52); g.fillStyle = c; g.beginPath(); g.roundRect(-18, -104, 36, 56, 12); g.fill(); g.fillStyle = '#c98f6c'; g.beginPath(); g.arc(0, -118, 14, 0, 7); g.fill(); g.fillStyle = '#2a2140'; g.beginPath(); g.arc(0, -123, 14, Math.PI, 0); g.fill(); if (rnd() < 0.55) { g.strokeStyle = c; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(14, -92); g.lineTo(30, -132); g.stroke(); } g.restore(); } }
};

// Ein Grafikkontext für alle Parks; beim Wechsel wird nur die Szene neu gebaut
export async function createView(canvas, parkId = 'dachviertel') {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  let current = await buildScene(renderer, canvas, parkId), style = {};
  return {
    async load(id) { const next = await buildScene(renderer, canvas, id); current.dispose(); current = next; current.style(style); },
    style(next) { style = next; current.style(next); },
    draw: (...a) => current.draw(...a), event: (...a) => current.event(...a), resize: () => current.resize(), snap: () => current.snap(), info: () => current.info(), project: (x, y) => current.project(x, y)
  };
}

async function buildScene(renderer, canvas, parkId) {
  const park = PARKS[parkId], look = THEMES[park.theme], snow = park.sport === 'snow';
  seed = 11 + park.length;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(look.bg); scene.fog = new THREE.Fog(look.fog, snow ? 60 : 45, snow ? 160 : 120);
  const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.5, 300);
  scene.add(new THREE.HemisphereLight(look.sky, look.ground, snow ? 1.35 : 1.5));
  const sun = new THREE.DirectionalLight(look.sun, snow ? 1.5 : 2.1); sun.position.set(14, 18, 16); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x58e6ff, 0.9); rim.position.set(-18, 8, -10); scene.add(rim);

  // Eigene Bilder nur laden, wenn sie in der Liste stehen (so fehlt nie eine Datei)
  let own = [];
  try { own = await (await fetch('assets/kantenflug/liste.json')).json(); } catch (e) { /* ohne eigene Bilder */ }
  const loader = new THREE.TextureLoader();
  async function layerTexture(name, w, h) {
    const file = 'kf-' + look.files + '-' + name + '.png';
    if (own.includes(file)) { try { const t = await loader.loadAsync('assets/kantenflug/' + file); t.colorSpace = THREE.SRGBColorSpace; return t; } catch (e) { console.warn('Bild unbrauchbar: ' + file); } }
    return canvasTexture(w, h, (PLACES[park.theme] && PLACES[park.theme][name]) || PAINT[name]);
  }
  // Ebenen: weit hinten, wiederholt sich über die ganze Parkbreite
  let crowd = null, cheer = 0;
  async function layer(name, z, y, hWorld, w, h, repeatEvery) {
    const tex = await layerTexture(name, w, h), width = 220; tex.wrapS = THREE.RepeatWrapping;
    const aspect = tex.image.width / tex.image.height; // Der Himmel wird einmal über die ganze Breite gespannt (sonst gäbe es mehrere Sonnen und Nähte)
    tex.repeat.x = name === 'himmel' ? 1 : width / (repeatEvery || hWorld * aspect);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, hWorld), new THREE.MeshBasicMaterial({ map: tex, transparent: name !== 'himmel', depthWrite: false, fog: false }));
    // Zuschauer abdunkeln, damit sich der Fahrer abhebt
    if (name === 'publikum') m.material.color.set(look.crowd);
    m.position.set(park.length / 2, y + hWorld / 2, z); m.renderOrder = -100 + z; scene.add(m);
    if (name === 'publikum') crowd = { mesh: m, y: m.position.y };
  }
  await layer('himmel', -90, -34, 90, 2048, 840);
  await layer('fern', -55, -9, 24, 2048, 512);
  await layer('mitte', -22, -4.5, 13, 2048, 512);
  await layer('publikum', -4.6, 0, 1.9, 1536, 224);

  // Boden und Dachkante
  const concreteTex = canvasTexture(512, 512, (g, w, h) => { g.fillStyle = '#9c97a6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(30,20,40,.09)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); } g.strokeStyle = 'rgba(40,30,55,.35)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); });
  concreteTex.wrapS = concreteTex.wrapT = THREE.RepeatWrapping;
  const floorTex = concreteTex.clone(); floorTex.repeat.set(30, 3);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(110, 0.5, 8.4), std(look.floor, snow ? {} : { map: floorTex })); floor.position.set(park.length / 2, -0.26, -0.9); scene.add(floor);
  const facade = new THREE.Mesh(new THREE.BoxGeometry(110, 9, 7.6), std(look.facade)); facade.position.set(park.length / 2, -5, -1.1); scene.add(facade);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(110, 0.2, 0.2), std(look.trim, { emissive: new THREE.Color(look.trim).multiplyScalar(0.35) })); trim.position.set(park.length / 2, -0.55, 3.35); scene.add(trim);

  // Rampen: Profil in die Tiefe ziehen
  const rampMat = std(look.ramp, snow ? { roughness: 0.55 } : { map: concreteTex }); concreteTex.repeat.set(0.35, 0.35);
  const sideMat = std(look.side), coping = std(0xdfe7f2, { metalness: 0.75, roughness: 0.25 }), edgeMat = std(look.edge, { emissive: new THREE.Color(look.edge).multiplyScalar(0.35) });
  for (const p of park.pieces) {
    const x0 = p.type === 'quarter' && p.side < 0 ? p.x0 : p.x0, x1 = p.x1, pts = [];
    const n = Math.max(8, Math.round((x1 - x0) * 12));
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; pts.push(new THREE.Vector2(x, height(park, Math.min(x1 - 0.0005, Math.max(x0 + 0.0005, x))))); }
    const shape = new THREE.Shape([new THREE.Vector2(x0, 0), ...pts, new THREE.Vector2(x1, 0)]);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 3, bevelEnabled: false }); geo.translate(0, 0.002, -1.5);
    scene.add(new THREE.Mesh(geo, [sideMat, rampMat]));
    const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(v.x, v.y + 0.02, 1.52))), n * 2, 0.045, 6), edgeMat); scene.add(line);
    if (p.type === 'quarter') {
      const top = p.side < 0 ? x0 : x1, deck = new THREE.Mesh(new THREE.BoxGeometry(5, p.h, 3), sideMat); deck.position.set(top + p.side * 2.5, p.h / 2, 0); scene.add(deck);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(5, 0.08, 3), rampMat); lid.position.set(top + p.side * 2.5, p.h, 0); scene.add(lid);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.05, 12), coping); pipe.rotation.x = Math.PI / 2; pipe.position.set(top, p.h + 0.02, 0); scene.add(pipe);
      for (const z of [-1.3, 0, 1.3]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 8), coping); post.position.set(top + p.side * 1.6, p.h + 0.55, z - 0.2); scene.add(post); }
    }
    if (p.type === 'spine') { const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.05, 12), snow ? edgeMat : coping); pipe.rotation.x = Math.PI / 2; pipe.position.set(p.top, p.h, 0); scene.add(pipe); }
    if (p.type === 'kicker') { const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.05, 10), std(0xffc23c, { emissive: 0x6a4300 })); lip.rotation.x = Math.PI / 2; lip.position.set(p.lip, p.h + 0.02, 0); scene.add(lip); }
  }
  const railMat = std(look.rail, { metalness: 0.5, roughness: 0.3, emissive: new THREE.Color(look.rail).multiplyScalar(0.22) });
  for (const r of park.rails) {
    // Stange (auch schräg): zwischen den beiden Endpunkten aufspannen
    const a = new THREE.Vector2(r.x1, railY(r, r.x1)), b = new THREE.Vector2(r.x2, railY(r, r.x2)), len = a.distanceTo(b), n = Math.ceil((r.x2 - r.x1) / 2.6);
    const bar = new THREE.Mesh(snow ? new THREE.BoxGeometry(0.2, len, 0.3) : new THREE.CylinderGeometry(0.07, 0.07, len, 12), railMat);
    bar.rotation.z = Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2; bar.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 - (snow ? 0.1 : 0.02), -0.05); scene.add(bar);
    for (let i = 0; i <= n; i++) { const x = r.x1 + 0.25 + (r.x2 - r.x1 - 0.5) * (i / n), top = railY(r, x), h0 = height(park, x), post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, Math.max(0.05, top - h0 - 0.05), 8), coping); post.position.set(x, (top + h0) / 2, -0.35); scene.add(post); const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.32), coping); arm.position.set(x, top - 0.08, -0.2); scene.add(arm); }
  }
  // Dekoration hinter der Bahn
  if (snow) {
    const green = std(0x2f6a5e), white = std(0xf6fbff), trunk = std(0x6a4636);
    for (let x = 5; x < park.length; x += 5.5 + rnd() * 5) { const t = 0.8 + rnd() * 0.8, z = -3.4 - rnd() * 0.8; const st = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.6 * t, 7), trunk); st.position.set(x, 0.3 * t, z); scene.add(st); for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry((0.75 - k * 0.17) * t, 0.9 * t, 9), k === 2 ? white : green); c.position.set(x, (0.85 + k * 0.48) * t, z); scene.add(c); } }
    for (const x of [9, 20.5, 40, 56, 75]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), std(0x33415c)); pole.position.set(x, 1.1, -2.4); scene.add(pole); const flag = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.45, 0.03), std(rnd() < 0.5 ? 0xff3f7a : 0x2a7fff)); flag.position.set(x + 0.42, 1.95, -2.4); scene.add(flag); }
  } else {
    const lampMat = std(0xfff0c0, { emissive: 0xffd070, emissiveIntensity: 1.6 });
    for (let x = 6; x < park.length; x += 13) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 5.6, 8), std(0x2c2540)); pole.position.set(x, 2.8, -3.9); scene.add(pole); const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.18, 0.4), lampMat); lamp.position.set(x, 5.6, -3.7); scene.add(lamp); }
    const wide = park.theme === 'hafen';
    for (const [k, c] of [0x19c8b4, 0xff6f91, 0x8f7bff, 0xffc23c, 0x19c8b4].entries()) { const x = park.length * (0.12 + k * 0.19), crate = new THREE.Mesh(new THREE.BoxGeometry(wide ? 2.6 : 1.1, 0.9 + rnd() * 0.5, 0.9), std(c)); crate.position.set(x, crate.geometry.parameters.height / 2, -3.2); scene.add(crate); }
  }

  // Buchstaben
  const letters = park.letters.map((l) => {
    const tex = canvasTexture(128, 128, (g) => { g.fillStyle = 'rgba(255,194,60,.25)'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.font = '900 86px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = '#2a1636'; g.strokeText(l.c, 64, 68); g.fillStyle = '#ffd35a'; g.fillText(l.c, 64, 68); });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, fog: false })); sp.position.set(l.x, l.y, 0.2); sp.scale.set(0.95, 0.95, 1); scene.add(sp); return sp;
  });

  const sportName = park.sport || 'skate';
  let rider = createRider(sportName), styleKey = '';
  scene.add(rider.root);
  const drop = (node) => { scene.remove(node); node.traverse((o) => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) m.dispose(); }); };
  function style(next) { const key = JSON.stringify(next || {}); if (key === styleKey) return; styleKey = key; drop(rider.root); rider = createRider(sportName, next || {}); scene.add(rider.root); }
  const shadowRider = createRider(sportName, { ghost: true }); shadowRider.root.visible = false; scene.add(shadowRider.root);
  const shadowTex = canvasTexture(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 30); q.addColorStop(0, 'rgba(0,0,0,.6)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); scene.add(shadow);
  // Funken
  const N = 160, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N); pos.fill(-999);
  const sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: look.spark, size: snow ? 0.17 : 0.13, transparent: true, depthWrite: false, blending: snow ? THREE.NormalBlending : THREE.AdditiveBlending })); sparks.frustumCulled = false; scene.add(sparks);
  let next = 0;
  function burst(x, y, n, spread = 3) { for (let i = 0; i < n; i++) { const k = next++ % N; pos.set([x + (rnd() - 0.5) * 0.3, y, (rnd() - 0.5) * 0.5], k * 3); vel.set([(rnd() - 0.5) * spread, rnd() * spread * 0.8, (rnd() - 0.5) * spread * 0.4], k * 3); life[k] = 0.3 + rnd() * 0.3; } }

  const cam = { x: park.start, y: 2.4, d: 14, snap: true };
  let shake = 0, t = 0;
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(1300000 / (w * h))));
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function draw(s, prev, alpha, dt, ghost, slow) {
    t += dt;
    const p = s.p, jump = Math.abs(p.x - prev.x) > 2;
    const x = jump ? p.x : prev.x + (p.x - prev.x) * alpha, y = jump ? p.y : prev.y + (p.y - prev.y) * alpha;
    rider.update(s, x, y, Math.atan(slope(park, x)), dt, t);
    shadowRider.root.visible = !!ghost;
    if (ghost) { const g = ghost.s.p, jumpG = Math.abs(g.x - ghost.prev.x) > 2, gx = jumpG ? g.x : ghost.prev.x + (g.x - ghost.prev.x) * alpha, gy = jumpG ? g.y : ghost.prev.y + (g.y - ghost.prev.y) * alpha; shadowRider.update(ghost.s, gx, gy, Math.atan(slope(park, gx)), dt, t); shadowRider.root.position.z = -0.6; }
    // Das Publikum springt nach großen Kombos
    if (crowd) { cheer = Math.max(0, cheer - dt); crowd.mesh.position.y = crowd.y + (cheer > 0 ? Math.abs(Math.sin(t * 11)) * 0.28 * Math.min(1, cheer) : Math.abs(Math.sin(t * 2.2)) * 0.03); }
    const ground = height(park, x); shadow.position.set(x, ground + 0.03, 0); shadow.rotation.set(-Math.PI / 2, 0, 0); shadow.rotation.order = 'ZXY'; shadow.rotation.z = Math.atan(slope(park, x)); shadow.material.opacity = Math.max(0.15, 1 - (y - ground) * 0.25);
    letters.forEach((l, i) => { l.visible = !s.letters[i]; l.position.y = park.letters[i].y + Math.sin(t * 3 + i) * 0.1; });
    if (p.state === 'grind') burst(x - p.face * 0.3, y + 0.05, 2, 2.4);
    if (snow && (p.state === 'ground' || p.state === 'manual') && Math.abs(p.v) > 4 && rnd() < Math.abs(p.v) / 16) burst(x - p.face * 0.6, y + 0.1, 2, 1.8);
    for (let k = 0; k < N; k++) { if (life[k] <= 0) continue; life[k] -= dt; vel[k * 3 + 1] -= 9 * dt; for (let a = 0; a < 3; a++) pos[k * 3 + a] += vel[k * 3 + a] * dt; if (life[k] <= 0) pos[k * 3 + 1] = -999; }
    sparkGeo.attributes.position.needsUpdate = true;
    // Kamera: schaut voraus, zoomt bei Höhe heraus, im Hochformat weiter weg
    const aspect = camera.aspect, high = Math.max(0, y - 2.5);
    const wantD = (aspect >= 1.3 ? 13.5 : aspect >= 0.9 ? 17 : 23) + high * 0.9 + Math.abs(p.v) * 0.12 - (slow ? 3 : 0);
    const halfW = Math.tan(camera.fov * Math.PI / 360) * wantD * aspect;
    const wantX = Math.max(halfW - 3.5, Math.min(park.length - halfW + 3.5, x + Math.max(-2.5, Math.min(2.5, (p.state === 'air' ? p.vx : p.v) * 0.28))));
    const wantY = 1.7 + high * 0.55 + (aspect < 0.9 ? 1.2 : 0);
    const k = (r) => (cam.snap ? 1 : 1 - Math.exp(-dt * r));
    cam.x += (wantX - cam.x) * k(4.5); cam.y += (wantY - cam.y) * k(4); cam.d += (wantD - cam.d) * k(2.5); cam.snap = false;
    shake = Math.max(0, shake - dt * 3);
    camera.position.set(cam.x + (rnd() - 0.5) * shake * 0.3, cam.y + cam.d * 0.13 + (rnd() - 0.5) * shake * 0.3, cam.d);
    camera.lookAt(cam.x, cam.y, 0);
    renderer.render(scene, camera);
  }
  function event(e, s) {
    const p = s.p;
    if (e.type === 'landed') { burst(p.x, p.y + 0.1, 14, 3); shake = Math.max(shake, 0.25); }
    else if (e.type === 'bail') { burst(p.x, p.y + 0.5, 30, 4.5); shake = 1; }
    else if (e.type === 'letter') { const l = PARKS[s.park].letters[e.i]; burst(l.x, l.y, 30, 4); }
    else if (e.type === 'pop' || e.type === 'lip') burst(p.x, p.y + 0.1, 6, 2);
    else if (e.type === 'commit') { burst(p.x, p.y + 1.4, Math.min(60, 10 + e.mult * 6), 4); if (e.total >= 1500) cheer = Math.min(3, 0.8 + e.total / 5000); }
  }
  resize();
  // Alles freigeben, bevor der nächste Park gebaut wird
  const dispose = () => scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { if (m.map) m.map.dispose(); m.dispose(); } });
  return {
    dispose, draw, event, resize, style, cheer: () => cheer, snap: () => { cam.snap = true; },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, width: renderer.domElement.width, height: renderer.domElement.height, own: own.length }),
    project: (x, y) => { const v = new THREE.Vector3(x, y, 0).project(camera); return { x: (v.x + 1) / 2 * canvas.clientWidth, y: (1 - v.y) / 2 * canvas.clientHeight }; }
  };
}
