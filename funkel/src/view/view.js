// Darstellung mit Babylon.js. Liest nur den Spielzustand, verändert ihn nie.
// Eine Grafikmaschine, je Level eine eigene Szene (load).
import { C, moverAt } from '../sim/sim.js';
import { foeAt } from '../sim/foes.js';
import { createKit, buildWorld } from './world.js';
import { THEMES, rgb, crowd, seeded } from './themes.js';
import { buildHero } from './hero.js';
import { buildFoe } from './creatures.js';

const B = window.BABYLON;
const FOV = 0.7;
// Stufen: scale = Bildpunkte je Bildschirmpunkt (höchstens), glow = Auflösung des Leuchtens, post = Nachbearbeitung
export const QUALITY = {
  niedrig: { scale: 0.66, maxPixels: 520000, glow: 0, post: false, forest: 0.45, sparks: 0.35 },
  mittel: { scale: 1, maxPixels: 930000, glow: 0.25, kernel: 24, post: false, forest: 0.8, sparks: 0.7 },
  hoch: { scale: 1.5, maxPixels: 2100000, glow: 0.5, kernel: 32, post: true, forest: 1, sparks: 1 }
};
const lerp = (a, b, t) => a + (b - a) * t;

export function createView(canvas) {
  const engine = new B.Engine(canvas, true, { stencil: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', audioEngine: false }, false);
  engine.enableOfflineSupport = false;
  const gl = engine.getGlInfo();
  let world = null, levelName = 'mittel';

  function resize() {
    const level = QUALITY[levelName];
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    // Bildpunkte: höchstens "scale" je CSS-Punkt, nie mehr als der Bildschirm hat, und insgesamt gedeckelt
    let ratio = Math.min(level.scale, window.devicePixelRatio || 1);
    if (levelName === 'mittel') ratio = Math.min(window.devicePixelRatio || 1, 1.25);
    ratio = Math.min(ratio, Math.sqrt(level.maxPixels / (w * h)));
    engine.setHardwareScalingLevel(1 / ratio);
    engine.resize();
    if (world) world.refreeze();
  }
  return {
    engine,
    load(room) { if (world) world.dispose(); world = buildScene(engine, canvas, room); resize(); world.quality(levelName); },
    levelId: () => (world ? world.room.id : ''),
    resize,
    setQuality(name) { levelName = name; resize(); if (world) world.quality(name); },
    draw: (...a) => world.draw(...a),
    event: (e, s) => world.event(e, s),
    snap: () => world.snap(),
    render: () => world.scene.render(),
    ready: (fn) => world.scene.executeWhenReady(fn),
    // Grafikzeit nur auf Wunsch messen (kostet selbst ein wenig)
    timing: () => world.timing(),
    info: () => ({ ...world.info(), quality: levelName, width: engine.getRenderWidth(), height: engine.getRenderHeight(), renderer: gl.renderer, webgl: engine.webGLVersion, babylon: B.Engine.Version, level: world.room.id }),
    // Wo liegt ein Punkt der Spielwelt auf dem Bildschirm (CSS-Punkte)?
    project: (x, y) => world.project(x, y)
  };
}

function buildScene(engine, canvas, room) {
  const theme = THEMES[room.theme];
  const scene = new B.Scene(engine);
  scene.clearColor = new B.Color4(...theme.clear, 1);
  scene.skipPointerMovePicking = true; scene.skipPointerDownPicking = true; scene.skipPointerUpPicking = true;
  scene.fogMode = B.Scene.FOGMODE_EXP2; scene.fogDensity = theme.density; scene.fogColor = rgb(theme.fog);
  const camera = new B.FreeCamera('kamera', new B.Vector3(8, 5, -20), scene);
  camera.fov = FOV; camera.minZ = 0.5; camera.maxZ = 170;
  const hemi = new B.HemisphericLight('himmel', new B.Vector3(0.1, 1, -0.35), scene);
  hemi.diffuse = rgb(theme.hemi[0]); hemi.groundColor = rgb(theme.hemi[1]); hemi.intensity = theme.hemi[2]; hemi.specular = B.Color3.Black();
  const sun = new B.DirectionalLight('sonne', new B.Vector3(-0.45, -0.55, 0.7), scene);
  sun.diffuse = rgb(theme.sun[0]); sun.intensity = theme.sun[1]; sun.specular = B.Color3.Black();
  const ip = scene.imageProcessingConfiguration;
  ip.contrast = 1.18; ip.exposure = theme.exposure; ip.vignetteEnabled = true; ip.vignetteWeight = room.theme === 'wipfel' ? 1.2 : 2.2; ip.vignetteColor = new B.Color4(0.06, 0.01, 0.14, 0); ip.vignetteStretch = 0.4;

  const kit = createKit(scene);
  const { mat, make, place } = kit;
  const back = buildWorld(scene, kit, room, room.theme);

  // ---------- Bewegliche Dinge ----------
  const group = (name) => new B.TransformNode(name, scene);
  const movers = room.movers.map((m, i) => {
    const g = group(m.id);
    if (room.theme === 'wipfel') {
      // Schaukelast: runder Stamm, Blätterbüschel, Ranke nach oben
      place(make.cyl(m.w, 0.42, 0.5, 9), mat('#b07a4c'), 0, -0.27, 0, { rz: Math.PI / 2, parent: g });
      for (let k = 0; k < 8; k++) place(make.rock(0.3 + (k % 3) * 0.1, 1), mat(k % 2 ? '#3f9a4c' : '#77c455'), -m.w / 2 + 0.2 + (k % 4) * (m.w - 0.4) / 3, -0.55 - (k % 2) * 0.22, 0.5 + (k > 3 ? 0.35 : 0), { sy: 0.6, parent: g });
      place(make.cyl(22, 0.07, 0.07, 4), mat('#4a8a4a'), 0, 10.8, 0.75, { parent: g });
      place(make.box(m.w, 0.14, 1.5), mat('#58b84a'), 0, -0.07, 0, { parent: g });
      place(make.box(m.w, 0.08, 0.08), mat('#f4ff9a', { glow: 0.55 }), 0, -0.05, -0.78, { parent: g });
    } else {
      if (i === 0) for (let k = 0; k < 4; k++) place(make.cyl(2.0, 0.52, 0.52, 8), mat(k % 2 ? '#a5683f' : '#8c5535'), -m.w / 2 + 0.38 + k * (m.w - 0.76) / 3, -0.27, 0, { rx: Math.PI / 2, parent: g });
      else { place(make.cyl(0.34, m.w, m.w * 0.55, 14), mat('#3fb7a4'), 0, -0.18, 0, { sz: 0.7, parent: g }); place(make.cyl(0.4, 0.5, 0.1, 8), mat('#2c7d83'), 0, -0.5, 0, { parent: g }); }
      place(make.box(m.w, 0.09, i === 0 ? 2.1 : 1.8), mat('#ffd36b', { glow: 0.45 }), 0, -0.045, 0, { parent: g });
    }
    return g;
  });
  const feathers = room.feathers.map((f) => {
    const g = group(f.id), cx = f.x + f.w / 2; g.position.set(cx, f.y, 0);
    if (room.theme === 'grotte') {
      // Federpilz: dicker gepunkteter Hut, Oberkante genau auf der Sprunghöhe; der Stiel bleibt stehen
      place(make.cyl(f.stem, 0.5, 0.75, 10), mat('#d8cbe8'), cx, f.y - 0.5 - f.stem / 2, 0.35);
      place(make.cyl(0.46, f.w * 1.04, f.w * 0.55, 20), mat('#ff5f8a', { glow: 0.36 }), 0, -0.23, 0, { sz: 1.9 / f.w, parent: g });
      place(make.torus(f.w * 1.02, 0.09, 28), mat('#fff0a0', { glow: 0.7 }), 0, -0.04, 0, { sz: 1.85 / f.w, parent: g });
      for (let k = 0; k < 5; k++) place(make.ball(0.24, 8), mat('#fff6e0', { glow: 0.55 }), (k - 2) * f.w * 0.19, -0.16 - (k % 2) * 0.13, -0.9 + Math.abs(k - 2) * 0.16, { sz: 0.4, sy: 0.7, parent: g });
    } else {
      place(make.cyl(f.stem || f.y || 0.7, 0.2, 0.36, 8), mat('#2f9b7a'), 0, -(f.stem || f.y || 0.7) / 2, 0.1, { parent: g });
      const cols = ['#ff5fa8', '#ffb43c', '#fff07a', '#5ff0c8', '#39b8ff'];
      for (let k = 0; k < 9; k++) { const a = (k / 8 - 0.5) * 1.7; place(make.ball(0.46, 8), mat(cols[k % 5], { glow: 0.42 }), Math.sin(a) * f.w * 0.62, -0.08 - Math.abs(a) * 0.1, (k % 2) * 0.9 - 0.55, { sx: 2.3, sy: 0.34, sz: 0.8, rz: -a * 0.75, parent: g }); }
    }
    return g;
  });
  const feathersState = feathers.map(() => 0);
  const rings = room.rings.map((r) => {
    const t = place(make.torus(0.95, 0.15, 28), mat('#ffd34d', { glow: 0.6 }), r.x, r.y, -0.1, { rx: Math.PI / 2 });
    const halo = place(make.torus(1.35, 0.04, 28), mat('#fff6c0', { glow: 0.9 }), r.x, r.y, -0.1, { rx: Math.PI / 2 }); halo.setEnabled(false);
    return { t, halo };
  });
  let crate = null;
  if (room.crate) {
    crate = group('kiste');
    const { w, h } = room.crate, wood = mat('#b9773f'), band = mat('#5c3a45'), gold = mat('#ffd34d', { glow: 0.5 });
    place(make.box(w - 0.08, h - 0.08, 1.5), wood, 0, h / 2, 0, { parent: crate });
    for (const y of [0.09, h - 0.07]) place(make.box(w, 0.15, 1.6), band, 0, y, 0, { parent: crate });
    for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) place(make.box(0.16, h, 1.6), band, x, h / 2, 0, { parent: crate });
    for (const a of [0.85, -0.85]) place(make.box(0.14, h * 1.12, 0.06), band, 0, h / 2, -0.78, { rz: a * (w / h), parent: crate });
    for (const x of [-w / 2 - 0.04, w / 2 + 0.04]) place(make.torus(0.42, 0.09, 16), gold, x, 0.95, -0.5, { rz: Math.PI / 2, parent: crate });
    place(make.torus(0.5, 0.1, 18), gold, 0, h / 2, -0.84, { rx: Math.PI / 2, parent: crate });
    kit.fuse(crate);
  }
  let targetHead = null;
  if (room.target) {
    const t = room.target, target = group('ziel'); targetHead = group('zielkopf'); target.position.set(t.x, 0, 0.95); targetHead.parent = target;   // hinter der Spielebene, verdeckt Funkel nicht
    place(make.cyl(t.y, 0.12, 0.18, 8), mat('#2f9b7a'), 0, t.y / 2, 0, { parent: targetHead });
    place(make.ball(t.r * 2, 14), mat('#b277ff', { glow: 0.3 }), 0, t.y, 0, { sy: 0.9, parent: targetHead });
    for (const [s, m] of [[1.55, '#fff07a'], [0.9, '#ff5fa8'], [0.35, '#fff07a']]) place(make.torus(t.r * s, 0.07, 20), mat(m, { glow: 0.55 }), 0, t.y, -t.r + 0.02 - (1.6 - s) * 0.03, { rx: Math.PI / 2, parent: targetHead });
    kit.fuse(targetHead);
  }
  movers.forEach((g) => kit.fuse(g)); feathers.forEach((g) => kit.fuse(g));
  const foes = (room.foes || []).map((f, i) => buildFoe(scene, kit, f, i));

  // Übungsschilder hinter der Spielebene: die Lampe wird grün, sobald die Übung geschafft ist
  const signs = (room.stations || []).map((st) => {
    const [x, y] = st.sign;
    place(make.cyl(1.2, 0.12, 0.16, 6), mat('#8a5a3c'), x, y + 0.6, 1.15);
    place(make.box(0.95, 0.62, 0.12), mat('#d8a860', { glow: 0.12 }), x, y + 1.38, 1.15);
    place(make.box(0.6, 0.07, 0.04), mat('#6a3a30'), x, y + 1.48, 1.07); place(make.box(0.46, 0.07, 0.04), mat('#6a3a30'), x - 0.07, y + 1.28, 1.07);
    const off = place(make.ball(0.3, 8), mat('#c06a5a', { glow: 0.25 }), x, y + 1.92, 1.15);
    const on = place(make.ball(0.4, 10), mat('#6aff8a', { glow: 0.85 }), x, y + 1.92, 1.15); on.setEnabled(false);
    return { off, on };
  });

  const posts = room.checkpoints.map((c) => {
    const x = c.x - 0.95;
    place(make.cyl(1.5, 0.09, 0.14, 6), mat('#7a4a3a'), x, c.y + 0.75, 0.95);
    const off = place(make.ball(0.34, 8), mat('#6a5f8f'), x, c.y + 1.6, 0.95);
    const on = place(make.ball(0.38, 10), mat('#ffb03c', { glow: 0.7 }), x, c.y + 1.6, 0.95); on.setEnabled(false);
    return { off, on };
  });

  // Aufwinde: aufsteigende helle Streifen und Blätter, dazu ein Windkranz am Fuß, damit man die Säule klar sieht
  const winds = room.winds || [];
  let streaks = null;
  if (winds.length) {
    const rnd = seeded(5), items = [];
    for (const w of winds) { for (let k = 0; k < Math.round(w.w * w.h * 0.55); k++) items.push({ w, x: w.x + 0.3 + rnd() * (w.w - 0.6), z: -0.7 + rnd() * 1.9, at: rnd(), len: 0.5 + rnd() * 0.8, sp: 0.7 + rnd() * 0.6 }); }
    const mesh = make.ball(1, 5); const m = new B.StandardMaterial('windstreifen', scene); m.disableLighting = true; m.emissiveColor = rgb('#ffffff'); m.diffuseColor = B.Color3.Black(); m.alpha = 0.8; mesh.material = m;
    const data = new Float32Array(items.length * 16); mesh.thinInstanceSetBuffer('matrix', data, 16, false); mesh.alwaysSelectAsActiveMesh = true; mesh.isPickable = false;
    streaks = { mesh, data, items };
    // Ein zarter Schleier zeigt, wo die Säule anfängt und aufhört
    for (const w of winds) { const h = w.y + w.h - Math.max(w.y, room.killY); place(make.box(w.w, h, 0.05), mat('#e8fbff', { unlit: true, alpha: 0.16, fog: false }), w.x + w.w / 2, w.y + w.h - h / 2, 1.35); }
    for (const w of winds) for (let k = 0; k < 2; k++) place(make.torus(w.w * (0.9 - k * 0.25), 0.07, 28), mat('#bff4ff', { glow: 0.75 }), w.x + w.w / 2, Math.max(w.y, room.killY + 1) + 0.15 + k * 0.4, 0.1, { sz: 0.45 });
  }

  // Klangsamen: eine Vorlage, viele Kopien
  const seedProto = make.rock(0.25, 1), goldProto = make.rock(0.36, 1);
  const bright = room.theme === 'wipfel';
  place(seedProto, mat(bright ? '#12e0b0' : '#7dffe0', { glow: bright ? 0.6 : 0.85 }), 0, -50, 0); place(goldProto, mat(bright ? '#ffae00' : '#ffd23c', { glow: 0.9 }), 0, -50, 0);
  const leafProto = make.ball(0.2, 6); place(leafProto, mat('#c9ff7a', { glow: 0.5 }), 0, -50, 0);
  const seeds = room.seeds.map((q, i) => {
    const n = group('samen' + i); n.position.set(q.x, q.y, 0);
    const a = (q.gold ? goldProto : seedProto).createInstance('s' + i); a.parent = n; a.position.set(0, 0, 0); a.scaling.set(0.9, 1.25, 0.9); a.isPickable = false;
    const l = leafProto.createInstance('l' + i); l.parent = n; l.position.set(0.14, q.gold ? 0.46 : 0.33, 0); l.scaling.set(1.5, 0.45, 0.7); l.rotation.z = 0.6; l.isPickable = false;
    return n;
  });
  const echoMat = back.echo.material, echoList = back.echo.list, echoQuiet = rgb(theme.echo[0]), echoLoud = rgb(theme.echo[1]);
  const hero = buildHero(scene, kit);
  // Glühwürmchen, Sporen oder Pollen
  const fly = make.ball(0.09, 4); fly.material = mat(theme.fly, { unlit: true }); fly.isPickable = false; kit.glowing.push(fly);
  const flies = [], flyData = new Float32Array(70 * 16), span = room.maxX - room.minX + 8;
  for (let i = 0; i < 70; i++) flies.push({ x: -4 + ((i * 37.7) % span), y: 0.5 + ((i * 5.3) % 17), z: -1 + ((i * 2.9) % 8), p: i * 1.7 });
  fly.thinInstanceSetBuffer('matrix', flyData, 16, false); fly.alwaysSelectAsActiveMesh = true;
  const still = kit.bake();
  // Zeichenreihenfolge: erst die Spielebene, dann Hintergrund, zuletzt der Himmel. So wird Verdecktes gar nicht erst berechnet.
  for (const m of back.back) { scene.removeMesh(m); scene.addMesh(m); }
  scene.autoClear = false;   // der Himmel füllt immer das ganze Bild
  // Materialien unbeweglicher Teile ändern sich nie: einmal vorbereiten, dann einfrieren (spart Rechenzeit je Bild)
  const fixed = new Set([...still, ...back.back].map((m) => m.material).filter((m) => m !== echoMat));
  const freeze = (on) => { for (const m of fixed) { if (on) m.freeze(); else m.unfreeze(); } };
  // Nach jeder Änderung (Qualität, Bildgröße) erst ein paar Bilder normal zeichnen, dann wieder einfrieren
  let thaw = 0;
  const refreeze = () => { freeze(false); thaw = 3; };
  scene.onAfterRenderObservable.add(() => { if (thaw > 0 && scene.isReady() && --thaw === 0) freeze(true); });

  // ---------- Funken ----------
  const dot = new B.DynamicTexture('punkt', 64, scene, false);
  { const g = dot.getContext(), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); dot.update(); dot.hasAlpha = true; }
  const sparkSet = {};
  for (const [name, a, b, size, grav] of [['klang', '#7dffe0', '#ffffff', 0.28, -2], ['gold', '#ffd23c', '#ff8a3c', 0.42, -3], ['staub', '#c9b8ff', '#6f5fb0', 0.34, 0.5], ['aua', '#ff5a5a', '#ffb0a0', 0.4, -4]]) {
    const ps = new B.ParticleSystem(name, 220, scene);
    ps.particleTexture = dot; ps.emitter = new B.Vector3(0, -50, 0); ps.minEmitBox = new B.Vector3(-0.2, -0.1, -0.2); ps.maxEmitBox = new B.Vector3(0.2, 0.1, 0.2);
    const ca = rgb(a), cb = rgb(b);
    ps.color1 = new B.Color4(ca.r, ca.g, ca.b, 1); ps.color2 = new B.Color4(cb.r, cb.g, cb.b, 1); ps.colorDead = new B.Color4(cb.r, cb.g, cb.b, 0);
    ps.minSize = size * 0.4; ps.maxSize = size; ps.minLifeTime = 0.25; ps.maxLifeTime = 0.65; ps.direction1 = new B.Vector3(-3, -1, -1); ps.direction2 = new B.Vector3(3, 4, 1); ps.minEmitPower = 0.4; ps.maxEmitPower = 1.3;
    ps.gravity = new B.Vector3(0, grav * 3, 0); ps.blendMode = bright ? B.ParticleSystem.BLENDMODE_STANDARD : B.ParticleSystem.BLENDMODE_ADD; ps.updateSpeed = 1 / 60; ps.emitRate = 0; ps.manualEmitCount = 0; ps.start();
    sparkSet[name] = ps;
  }
  let level = QUALITY.mittel;
  function burst(name, x, y, n) { const ps = sparkSet[name]; ps.emitter.set(x, y, -0.4); ps.manualEmitCount = Math.max(2, Math.round(n * level.sparks)); }

  // ---------- Qualität ----------
  let glow = null, pipeline = null;
  function quality(name) {
    level = QUALITY[name];
    freeze(false);   // neue Einstellungen müssen die Materialien erreichen
    if (glow) { glow.dispose(); glow = null; }
    if (pipeline) { pipeline.dispose(); pipeline = null; }
    if (level.post) {
      // hdr = true: sonst wird die Nachbearbeitung dunkler als die anderen Stufen
      pipeline = new B.DefaultRenderingPipeline('nachbearbeitung', true, scene, [camera]);
      pipeline.samples = 1; pipeline.fxaaEnabled = true; pipeline.bloomEnabled = true; pipeline.bloomThreshold = bright ? 0.92 : 0.72; pipeline.bloomWeight = bright ? 0.18 : 0.32; pipeline.bloomKernel = 48; pipeline.bloomScale = 0.5;
    }
    ip.applyByPostProcess = !!pipeline;
    if (level.glow) {
      glow = new B.GlowLayer('leuchten', scene, { mainTextureRatio: level.glow, blurKernelSize: level.kernel });
      glow.intensity = (pipeline ? 0.55 : 0.75) * (bright ? 0.55 : 1);
      for (const m of kit.glowing) glow.addIncludedOnlyMesh(m);
    }
    for (const f of back.forest) f.mesh.thinInstanceCount = Math.max(1, Math.round(f.full * level.forest));
    refreeze();
  }

  // ---------- Kamera ----------
  const cam = { x: room.start.x, y: 4, look: 2, ground: room.start.y, h: 12, w: 20, snap: true };
  function follow(p, x, y, dt, ring) {
    const aspect = engine.getRenderWidth() / Math.max(1, engine.getRenderHeight());
    cam.h = Math.min(22, Math.max(10.4, 13.8 / aspect)); cam.w = cam.h * aspect;
    if (p.ground || p.arm && p.arm.mode === 'ring') cam.ground = y;
    else if (y < cam.ground) cam.ground = y; else if (y > cam.ground + 3) cam.ground = y - 3;
    // Über einem Federpilz bleibt der Blick weiter unten, damit man die Landestelle sieht
    if (!p.ground && !p.arm) { const f = room.feathers.find((q) => Math.abs(q.x + q.w / 2 - x) < 6 && q.y < y - 3); if (f) cam.ground = Math.min(cam.ground, Math.max(f.y, y - 5)); }
    const k = (r) => (cam.snap ? 1 : 1 - Math.exp(-dt * r));
    const look = Math.min(3.2, cam.w * 0.14) * p.face + p.vx * 0.12;
    cam.look = lerp(cam.look, look, k(2.4));
    const half = cam.w / 2;
    let tx = x + cam.look; tx = half * 2 >= room.maxX - room.minX + 3 ? (room.minX + room.maxX) / 2 : Math.max(room.minX - 1.5 + half, Math.min(room.maxX + 1.5 - half, tx));
    const portrait = aspect < 1;
    let ty = Math.max(-4.5 + cam.h / 2, cam.ground + cam.h * (portrait ? 0.06 : 0.17));
    if (ring) ty = Math.max(ty, ring.y - cam.h * 0.3);   // Ring bleibt unter der Anzeige sichtbar
    cam.x = lerp(cam.x, tx, k(6)); cam.y = lerp(cam.y, ty, k(y < cam.ground + 0.1 && p.vy < -8 ? 9 : 4.5));
    cam.snap = false;
    const d = cam.h / (2 * Math.tan(FOV / 2));
    camera.position.set(cam.x, cam.y + d * 0.09, -d); camera.setTarget(new B.Vector3(cam.x, cam.y, 0));
  }

  let t = 0; const flyM = new B.Matrix(), tmp = { x: 0, y: 0 }, one = new B.Vector3(), at = new B.Vector3(), q0 = B.Quaternion.Identity();
  // prev: Positionen des vorigen Takts, alpha: Anteil bis zum nächsten (flüssige Bewegung auch bei 75 oder 144 Hz)
  function draw(s, prev, alpha, dt, hint) {
    t += dt;
    const p = s.p, jump = Math.abs(p.x - prev.x) > 2 || Math.abs(p.y - prev.y) > 2;
    const x = jump ? p.x : lerp(prev.x, p.x, alpha), y = jump ? p.y : lerp(prev.y, p.y, alpha);
    let cx = 0, cy = 0;
    if (crate) {
      cx = Math.abs(s.crate.x - prev.cx) > 2 ? s.crate.x : lerp(prev.cx, s.crate.x, alpha); cy = Math.abs(s.crate.y - prev.cy) > 2 ? s.crate.y : lerp(prev.cy, s.crate.y, alpha);
      crate.position.set(cx + room.crate.w / 2, cy, 0);
    }
    room.movers.forEach((m, i) => { const a = moverAt(m, s.tick - 1 + m.period), b = moverAt(m, s.tick); movers[i].position.set(lerp(a.x, b.x, alpha) + m.w / 2, lerp(a.y, b.y, alpha), 0); });
    let aim = null; const a = p.arm;
    if (a) {
      aim = tmp;
      if (a.mode === 'punch') { aim.x = a.dx * Math.max(0.35, a.len); aim.y = C.SHOULDER + a.dy * a.len; }
      else if (a.mode === 'ring') { const r = room.rings[a.ring]; aim.x = r.x - x; aim.y = r.y - 0.4 - y; }
      else { aim.x = (cx > x ? cx - 0.05 : cx + room.crate.w + 0.05) - x; aim.y = Math.max(0.35, Math.min(1.25, cy + 0.95 - y)); }
    }
    hero.root.position.set(x, y, 0);
    // Nach einem Treffer blinkt Funkel während der Schutzzeit
    hero.root.setEnabled(p.dead === 0 && !(p.inv > 0 && s.light < (room.light || 3) && Math.floor(p.inv / 6) % 2 === 1));
    hero.update({ vx: p.vx, vy: p.vy, ground: p.ground, face: p.face, gliding: p.gliding, sliding: p.sliding, wall: p.wall, arm: a, target: aim, t, dt });
    if (p.sliding && Math.random() < dt * 30) burst('staub', x + p.wall * 0.35, y + 0.5, 3);
    seeds.forEach((n, i) => { const on = !s.got[i]; if (n.isEnabled() !== on) n.setEnabled(on); if (on) { n.position.y = room.seeds[i].y + Math.sin(t * 2.6 + i) * 0.12; n.rotation.y = t * 2 + i; } });
    posts.forEach((q, i) => { const on = i === s.cp; if (q.on.isEnabled() !== on) { q.on.setEnabled(on); q.off.setEnabled(!on); } });
    signs.forEach((q, i) => { const on = s.stations[i].done; if (q.on.isEnabled() !== on) { q.on.setEnabled(on); q.off.setEnabled(!on); } });
    foes.forEach((v, i) => v.update(foeAt(room.foes[i], s.tick - 1 + alpha), s.foes[i] ? Math.max(0, (s.tick - s.foes[i] + alpha) / 60) : -1, t));
    const near = !a && p.dead === 0 ? hint : -1;
    rings.forEach((r, i) => { const on = near === i; r.halo.setEnabled(on); r.halo.scaling.setAll(1 + Math.sin(t * 9) * 0.08); r.t.rotation.y = Math.sin(t * 1.3 + i) * 0.25; });
    if (targetHead) { const w = s.target.wobble; targetHead.rotation.z = Math.sin(w * 22) * w * 0.65; targetHead.rotation.x = Math.sin(w * 17) * w * 0.2; }
    feathers.forEach((g, i) => { feathersState[i] *= Math.exp(-dt * 6); g.scaling.set(1 + feathersState[i] * 0.25, 1 - feathersState[i] * 0.5, 1); g.position.y = room.theme === 'grotte' ? room.feathers[i].y - feathersState[i] * 0.2 : room.feathers[i].y * g.scaling.y; });
    if (streaks) {
      streaks.items.forEach((q, i) => {
        const w = q.w, y0 = Math.max(w.y, room.killY), h = w.y + w.h - y0, u = (q.at + t * w.lift * 0.8 * q.sp / h) % 1, fade = Math.min(1, u * 6, (1 - u) * 5);
        one.set(0.1 * fade, q.len * fade, 0.05); at.set(q.x + Math.sin(t * 2 + q.at * 20) * 0.22, y0 + u * h, q.z);
        B.Matrix.ComposeToRef(one, q0, at, flyM); flyM.copyToArray(streaks.data, i * 16);
      });
      streaks.mesh.thinInstanceBufferUpdated('matrix');
    }
    // Je mehr Klang zurückkehrt, desto lebendiger der Hintergrund
    const share = s.count / room.seeds.length, pulse = share * (0.35 + Math.sin(t * 4) * 0.12);
    echoMat.emissiveColor.set(0.02 + pulse * echoLoud.r, 0.02 + pulse * echoLoud.g, 0.02 + pulse * echoLoud.b); B.Color3.LerpToRef(echoQuiet, echoLoud, share, echoMat.diffuseColor);
    echoList.forEach((h, i) => { const v = 1 + share * Math.max(0, Math.sin(t * 5 + i * 1.3)) * 0.07; h.scaling.x = v; h.scaling.z = v; });
    flies.forEach((f, i) => { B.Matrix.TranslationToRef(f.x + Math.sin(t * 0.5 + f.p) * 1.2, f.y + Math.sin(t * 0.9 + f.p * 2) * 0.6, f.z, flyM); flyM.copyToArray(flyData, i * 16); });
    fly.thinInstanceBufferUpdated('matrix');
    follow(p, x, y, dt, room.rings[a && a.mode === 'ring' ? a.ring : near]);
  }
  function event(e, s) {
    const p = s.p;
    if (e.type === 'seed' || e.type === 'secret') { const q = room.seeds[e.i]; burst(e.type === 'secret' ? 'gold' : 'klang', q.x, q.y, e.type === 'secret' ? 70 : 24); }
    else if (e.type === 'jump' || e.type === 'walljump') burst('staub', p.x + (e.dir || 0) * 0.35, p.y + 0.15, 10);
    else if (e.type === 'airjump') burst('klang', p.x, p.y, 12);
    else if (e.type === 'land') { hero.land(e.v); burst('staub', p.x, p.y + 0.1, 12); }
    else if (e.type === 'bounce') { hero.bounce(); const i = room.feathers.findIndex((f) => f.id === e.id); feathersState[i] = 1; burst('gold', p.x, p.y + 0.2, 22); }
    else if (e.type === 'hit' || e.type === 'knock' || e.type === 'clank') burst(e.type === 'knock' ? 'staub' : 'gold', e.x, e.y, 18);
    else if (e.type === 'defeat') { burst('gold', e.x, e.y, 40); burst('staub', e.x, e.y - 0.3, 20); }
    else if (e.type === 'hurt') burst('aua', p.x, p.y + 0.8, 36);
    else if (e.type === 'station') { const [x, y] = room.stations[e.i].sign; burst('klang', x, y + 1.9, 50); }
    else if (e.type === 'checkpoint') { const c = room.checkpoints[e.i]; burst('gold', c.x - 0.95, c.y + 1.6, 26); }
    else if (e.type === 'respawn') { cam.snap = true; cam.ground = p.y; burst('klang', p.x, p.y + 0.7, 30); }
    else if (e.type === 'finish') burst('gold', p.x, p.y + 1.5, 150);
  }
  const instr = new B.SceneInstrumentation(scene); instr.captureFrameTime = true;
  const engineInstr = new B.EngineInstrumentation(engine);
  return {
    room, scene, draw, event, quality, refreeze,
    snap: () => { cam.snap = true; cam.ground = room.start.y; },
    timing: () => { engineInstr.captureGPUFrameTime = true; },
    info: () => ({ cpuMs: instr.frameTimeCounter.lastSecAverage, gpuMs: engineInstr.captureGPUFrameTime ? engineInstr.gpuFrameTimeCounter.lastSecAverage / 1e6 : 0, drawCalls: instr.drawCallsCounter.current, meshes: scene.meshes.length, activeMeshes: scene.getActiveMeshes().length, post: !!pipeline, glow: !!glow, camera: { x: cam.x, y: cam.y, w: cam.w, h: cam.h } }),
    project: (x, y) => { const v = B.Vector3.Project(new B.Vector3(x, y, 0), B.Matrix.IdentityReadOnly, scene.getTransformMatrix(), camera.viewport.toGlobal(canvas.clientWidth, canvas.clientHeight)); return { x: v.x, y: v.y }; },
    dispose: () => { if (glow) glow.dispose(); if (pipeline) pipeline.dispose(); instr.dispose(); engineInstr.dispose(); scene.dispose(); }
  };
}
