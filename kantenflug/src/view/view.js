// Darstellung: 2,5D-Park mit Hintergrundebenen. Liest nur den Spielzustand.
import * as THREE from '../../vendor/three.module.js';
import { PARKS, height, slope } from '../sim/park.js';
import { createRider } from './rider.js';

let seed = 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.03, ...extra });
function canvasTexture(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// Gemalte Ersatzbilder; eigene Bilder aus assets/kantenflug ersetzen sie
const PAINT = {
  himmel: (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#141a45'); q.addColorStop(0.45, '#4a3a86'); q.addColorStop(0.72, '#d96b7c'); q.addColorStop(0.86, '#ffb066'); q.addColorStop(1, '#5a3a58'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 90; i++) g.fillRect(rnd() * w, rnd() * h * 0.35, 1.5, 1.5); g.fillStyle = 'rgba(255,214,160,.9)'; g.beginPath(); g.arc(w * 0.68, h * 0.66, 34, 0, 7); g.fill(); },
  fern: (g, w, h) => { for (let x = 0; x < w;) { const bw = 40 + rnd() * 90, bh = h * (0.25 + rnd() * 0.55); g.fillStyle = rnd() < 0.5 ? '#3d3566' : '#463c70'; g.fillRect(x, h - bh, bw, bh); if (rnd() < 0.25) { g.fillRect(x + bw * 0.3, h - bh - 26, 22, 26); g.fillRect(x + bw * 0.3 + 4, h - bh - 34, 14, 8); } g.fillStyle = '#ffd58a'; for (let yy = h - bh + 10; yy < h - 8; yy += 16) for (let xx = x + 6; xx < x + bw - 8; xx += 13) if (rnd() < 0.22) g.fillRect(xx, yy, 5, 7); x += bw + 4 + rnd() * 12; } },
  mitte: (g, w, h) => { for (let x = 0; x < w;) { const bw = 120 + rnd() * 180, bh = h * (0.28 + rnd() * 0.45), y = h - bh; g.fillStyle = ['#5b2f4a', '#6b3b43', '#43395c'][Math.floor(rnd() * 3)]; g.fillRect(x, y, bw, bh); g.fillStyle = 'rgba(0,0,0,.18)'; for (let yy = y + 14; yy < h; yy += 14) g.fillRect(x, yy, bw, 2); g.fillStyle = '#271f38'; g.fillRect(x - 3, y - 8, bw + 6, 10); for (let yy = y + 26; yy < h - 40; yy += 52) for (let xx = x + 16; xx < x + bw - 30; xx += 46) { g.fillStyle = rnd() < 0.3 ? '#ffc978' : '#2b2745'; g.fillRect(xx, yy, 22, 30); g.fillStyle = '#18142a'; g.fillRect(xx + 10, yy, 2, 30); } if (rnd() < 0.6) { const c = ['#19c8b4', '#ff6f91', '#ffc23c', '#8f7bff'][Math.floor(rnd() * 4)]; g.fillStyle = c; g.globalAlpha = 0.75; g.beginPath(); g.arc(x + bw * 0.5, h - 40, 26, Math.PI, 0); g.fill(); g.fillRect(x + bw * 0.5 - 44, h - 26, 88, 8); g.globalAlpha = 1; } x += bw + 20 + rnd() * 60; }
    g.strokeStyle = 'rgba(20,16,34,.8)'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= w; x += 256) { g.moveTo(x, h * 0.35); g.quadraticCurveTo(x + 128, h * 0.46, x + 256, h * 0.35); } g.stroke(); g.fillStyle = '#ffe7a0'; for (let x = 20; x < w; x += 42) { const f = (x % 256) / 256; g.beginPath(); g.arc(x, h * 0.35 + 4 * f * (1 - f) * h * 0.055 + 4, 3, 0, 7); g.fill(); } },
  publikum: (g, w, h) => { for (let x = 30; x < w - 30; x += 46 + rnd() * 90) { const s = 0.75 + rnd() * 0.3, c = ['#19c8b4', '#ff6f91', '#ffc23c', '#8f7bff', '#e8e8f0', '#ff8a4c'][Math.floor(rnd() * 6)]; g.save(); g.translate(x, h); g.scale(s, s); g.fillStyle = '#241d38'; g.fillRect(-12, -52, 9, 52); g.fillRect(3, -52, 9, 52); g.fillStyle = c; g.beginPath(); g.roundRect(-18, -104, 36, 56, 12); g.fill(); g.fillStyle = '#c98f6c'; g.beginPath(); g.arc(0, -118, 14, 0, 7); g.fill(); g.fillStyle = '#2a2140'; g.beginPath(); g.arc(0, -123, 14, Math.PI, 0); g.fill(); if (rnd() < 0.55) { g.strokeStyle = c; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(14, -92); g.lineTo(30, -132); g.stroke(); } g.restore(); } }
};

export async function createView(canvas, parkId = 'dachviertel') {
  const park = PARKS[parkId];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x141a45); scene.fog = new THREE.Fog(0x6a4a72, 45, 120);
  const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.5, 300);
  scene.add(new THREE.HemisphereLight(0xc6d4ff, 0x4a2c3c, 1.5));
  const sun = new THREE.DirectionalLight(0xffc690, 2.1); sun.position.set(14, 18, 16); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x58e6ff, 0.9); rim.position.set(-18, 8, -10); scene.add(rim);

  // Eigene Bilder nur laden, wenn sie in der Liste stehen (so fehlt nie eine Datei)
  let own = [];
  try { own = await (await fetch('assets/kantenflug/liste.json')).json(); } catch (e) { /* ohne eigene Bilder */ }
  const loader = new THREE.TextureLoader();
  async function layerTexture(name, w, h) {
    const file = 'kf-skate-' + name + '.png';
    if (own.includes(file)) { try { const t = await loader.loadAsync('assets/kantenflug/' + file); t.colorSpace = THREE.SRGBColorSpace; return t; } catch (e) { console.warn('Bild unbrauchbar: ' + file); } }
    return canvasTexture(w, h, PAINT[name]);
  }
  // Ebenen: weit hinten, wiederholt sich über die ganze Parkbreite
  async function layer(name, z, y, hWorld, w, h, repeatEvery) {
    const tex = await layerTexture(name, w, h), width = 220; tex.wrapS = THREE.RepeatWrapping;
    const aspect = tex.image.width / tex.image.height; tex.repeat.x = width / (repeatEvery || hWorld * aspect);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, hWorld), new THREE.MeshBasicMaterial({ map: tex, transparent: name !== 'himmel', depthWrite: false, fog: false }));
    // Zuschauer abdunkeln, damit sich der Fahrer abhebt
    if (name === 'publikum') m.material.color.set(0x857a9e);
    m.position.set(park.length / 2, y + hWorld / 2, z); m.renderOrder = -100 + z; scene.add(m);
  }
  await layer('himmel', -90, -34, 90, 1024, 1024);
  await layer('fern', -55, -9, 24, 2048, 512);
  await layer('mitte', -22, -4.5, 13, 2048, 512);
  await layer('publikum', -4.6, 0, 1.9, 1536, 224);

  // Boden und Dachkante
  const concreteTex = canvasTexture(512, 512, (g, w, h) => { g.fillStyle = '#9c97a6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(30,20,40,.09)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); } g.strokeStyle = 'rgba(40,30,55,.35)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); });
  concreteTex.wrapS = concreteTex.wrapT = THREE.RepeatWrapping;
  const floorTex = concreteTex.clone(); floorTex.repeat.set(30, 3);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(110, 0.5, 8.4), std(0xb0a8bc, { map: floorTex })); floor.position.set(park.length / 2, -0.26, -0.9); scene.add(floor);
  const facade = new THREE.Mesh(new THREE.BoxGeometry(110, 9, 7.6), std(0x3a2438)); facade.position.set(park.length / 2, -5, -1.1); scene.add(facade);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(110, 0.2, 0.2), std(0xff7a2f, { emissive: 0x7a2a00 })); trim.position.set(park.length / 2, -0.55, 3.35); scene.add(trim);

  // Rampen: Profil in die Tiefe ziehen
  const rampMat = std(0xd7cfe0, { map: concreteTex }); concreteTex.repeat.set(0.35, 0.35);
  const sideMat = std(0x6d4a72), coping = std(0xdfe7f2, { metalness: 0.75, roughness: 0.25 }), edgeMat = std(0x19c8b4, { emissive: 0x0a5a52 });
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
    if (p.type === 'kicker') { const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.05, 10), std(0xffc23c, { emissive: 0x6a4300 })); lip.rotation.x = Math.PI / 2; lip.position.set(p.lip, p.h + 0.02, 0); scene.add(lip); }
  }
  for (const r of park.rails) {
    const len = r.x2 - r.x1, bar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, len, 12), std(0xffc23c, { metalness: 0.55, roughness: 0.3, emissive: 0x4a2c00 })); bar.rotation.z = Math.PI / 2; bar.position.set((r.x1 + r.x2) / 2, r.y - 0.02, -0.05); scene.add(bar);
    for (let x = r.x1 + 0.25; x < r.x2; x += Math.max(1.2, (len - 0.5) / Math.ceil(len / 2.6))) { const h0 = height(park, x), post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, Math.max(0.05, r.y - h0 - 0.05), 8), coping); post.position.set(x, (r.y + h0) / 2, -0.35); scene.add(post); const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.32), coping); arm.position.set(x, r.y - 0.06, -0.2); scene.add(arm); }
  }
  // Dekoration hinter der Bahn
  const lampMat = std(0xfff0c0, { emissive: 0xffd070, emissiveIntensity: 1.6 });
  for (let x = 6; x < park.length; x += 13) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 5.6, 8), std(0x2c2540)); pole.position.set(x, 2.8, -3.9); scene.add(pole); const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.18, 0.4), lampMat); lamp.position.set(x, 5.6, -3.7); scene.add(lamp); }
  for (const [x, c] of [[8, 0x19c8b4], [16.5, 0xff6f91], [30, 0x8f7bff], [41, 0xffc23c], [51.5, 0x19c8b4]]) { const crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9 + rnd() * 0.5, 0.9), std(c)); crate.position.set(x, crate.geometry.parameters.height / 2, -3.2); scene.add(crate); }

  // Buchstaben
  const letters = park.letters.map((l) => {
    const tex = canvasTexture(128, 128, (g) => { g.fillStyle = 'rgba(255,194,60,.25)'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.font = '900 86px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = '#2a1636'; g.strokeText(l.c, 64, 68); g.fillStyle = '#ffd35a'; g.fillText(l.c, 64, 68); });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, fog: false })); sp.position.set(l.x, l.y, 0.2); sp.scale.set(0.95, 0.95, 1); scene.add(sp); return sp;
  });

  const rider = createRider(); scene.add(rider.root);
  const shadowTex = canvasTexture(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 30); q.addColorStop(0, 'rgba(0,0,0,.6)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); scene.add(shadow);
  // Funken
  const N = 160, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N); pos.fill(-999);
  const sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffd35a, size: 0.13, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sparks.frustumCulled = false; scene.add(sparks);
  let next = 0;
  function burst(x, y, n, spread = 3) { for (let i = 0; i < n; i++) { const k = next++ % N; pos.set([x + (rnd() - 0.5) * 0.3, y, (rnd() - 0.5) * 0.5], k * 3); vel.set([(rnd() - 0.5) * spread, rnd() * spread * 0.8, (rnd() - 0.5) * spread * 0.4], k * 3); life[k] = 0.3 + rnd() * 0.3; } }

  const cam = { x: park.start, y: 2.4, d: 14, snap: true };
  let shake = 0, t = 0;
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(1300000 / (w * h))));
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function draw(s, prev, alpha, dt) {
    t += dt;
    const p = s.p, jump = Math.abs(p.x - prev.x) > 2;
    const x = jump ? p.x : prev.x + (p.x - prev.x) * alpha, y = jump ? p.y : prev.y + (p.y - prev.y) * alpha;
    rider.update(s, x, y, Math.atan(slope(park, x)), dt, t);
    const ground = height(park, x); shadow.position.set(x, ground + 0.03, 0); shadow.rotation.set(-Math.PI / 2, 0, 0); shadow.rotation.order = 'ZXY'; shadow.rotation.z = Math.atan(slope(park, x)); shadow.material.opacity = Math.max(0.15, 1 - (y - ground) * 0.25);
    letters.forEach((l, i) => { l.visible = !s.letters[i]; l.position.y = park.letters[i].y + Math.sin(t * 3 + i) * 0.1; });
    if (p.state === 'grind') burst(x - p.face * 0.3, y + 0.05, 2, 2.4);
    for (let k = 0; k < N; k++) { if (life[k] <= 0) continue; life[k] -= dt; vel[k * 3 + 1] -= 9 * dt; for (let a = 0; a < 3; a++) pos[k * 3 + a] += vel[k * 3 + a] * dt; if (life[k] <= 0) pos[k * 3 + 1] = -999; }
    sparkGeo.attributes.position.needsUpdate = true;
    // Kamera: schaut voraus, zoomt bei Höhe heraus, im Hochformat weiter weg
    const aspect = camera.aspect, high = Math.max(0, y - 2.5);
    const wantD = (aspect >= 1.3 ? 13.5 : aspect >= 0.9 ? 17 : 23) + high * 0.9 + Math.abs(p.v) * 0.12;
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
    else if (e.type === 'commit') burst(p.x, p.y + 1.4, Math.min(60, 10 + e.mult * 6), 4);
  }
  resize();
  return {
    draw, event, resize, snap: () => { cam.snap = true; },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, width: renderer.domElement.width, height: renderer.domElement.height, own: own.length }),
    project: (x, y) => { const v = new THREE.Vector3(x, y, 0).project(camera); return { x: (v.x + 1) / 2 * canvas.clientWidth, y: (1 - v.y) / 2 * canvas.clientHeight }; }
  };
}
