// Bühne: baut aus den Szenendaten ein 3D-Diorama, führt die Kamera, bewegt Figuren und findet Angetipptes.
import * as THREE from '../../vendor/three.module.js';
import { test } from '../sim/engine.js';
import { createFigure } from './figure.js';
import { props, itemModels } from './props.js';

const FOV = 34, MIN_HIT = 56, SPEED = 2.7;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const turnTo = (cur, goal, k) => cur + Math.atan2(Math.sin(goal - cur), Math.cos(goal - cur)) * k;

const SKIES = {
  abend: { stops: [[0, '#2b2157'], [0.3, '#7a3a72'], [0.55, '#d9627a'], [0.75, '#ffa066'], [1, '#ffc27a']], fog: 0xc4636c, hemi: [0xffdcb8, 0x39294a, 1.5], sun: [0xffb472, 2.1, -5, 7, 5], rim: [0x80b0ff, 1.2, 5, 3, -5] },
  nacht: { stops: [[0, '#150c1c'], [1, '#2a1626']], fog: 0x2a1626, hemi: [0xffd8b0, 0x3a2430, 1.35], sun: [0xffc890, 1.25, -3, 6, 6], rim: [0x8aa8ff, 0.9, 4, 4, -2] }
};

export function createStage(canvas, game) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400), probe = camera.clone();
  const hero = createFigure(game.figures[game.hero], game.hero);
  const built = new Map(), ray = new THREE.Raycaster(), skyTex = {};
  let current = null, getState = () => ({ flags: {}, inv: [] });
  let size = { w: 1, h: 1, top: 0, bottom: 0 }, shot = null, camPos = new THREE.Vector3(), camAim = new THREE.Vector3(), snap = true, time = 0, speedFactor = 1;
  const walk = { goal: null, done: null, face: null };
  let look = null;

  function sky(name) {
    if (!skyTex[name]) {
      const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
      for (const [at, col] of SKIES[name].stops) gr.addColorStop(at * 0.42, col);
      g.fillStyle = gr; g.fillRect(0, 0, 4, 256); skyTex[name] = new THREE.CanvasTexture(c); skyTex[name].colorSpace = THREE.SRGBColorSpace;
    }
    return skyTex[name];
  }

  function build(id) {
    const data = game.scenes[id], s = SKIES[data.sky], scene = new THREE.Scene(), updates = [], things = new Map();
    scene.background = sky(data.sky); scene.fog = new THREE.Fog(s.fog, 25, 110);
    scene.add(new THREE.HemisphereLight(...s.hemi));
    for (const l of [s.sun, s.rim]) { const d = new THREE.DirectionalLight(l[0], l[1]); d.position.set(l[2], l[3], l[4]); scene.add(d); }
    const flames = data.lights.map(([x, y, z, color, power, reach]) => { const l = new THREE.PointLight(color, power, reach, 1.8); l.position.set(x, y, z); scene.add(l); return { l, power }; });
    updates.push((t) => flames.forEach((f, i) => { f.l.intensity = f.power * (1 + Math.sin(t * 9 + i * 2) * 0.04 + Math.sin(t * 23 + i) * 0.025); }));
    for (const [name, opts] of data.deco) {
      const p = props[name](opts); scene.add(p.root);
      if (p.update) updates.push((t, dt) => p.update(t, dt, {}));
    }
    for (const [oid, o] of Object.entries(data.objects)) {
      const thing = { id: oid, data: o };
      if (o.actor) {
        thing.fig = createFigure(game.figures[o.actor], o.actor); thing.root = thing.fig.root; thing.fig.setIdles(o.idle);
        thing.ry = o.ry || 0; thing.root.rotation.y = thing.ry;
      } else {
        thing.prop = props[o.prop](o); thing.root = thing.prop.root; thing.root.rotation.y = o.ry || 0;
      }
      thing.root.position.set(...o.at); thing.speaker = o.actor || o.speaker || null;
      scene.add(thing.root); things.set(oid, thing);
    }
    // Unbewegtes Beiwerk wird je Kulissenteil schon in props zusammengefasst
    return { id, data, scene, updates, things };
  }

  function load(id, spawn) {
    finishWalk(false);
    if (!built.has(id)) built.set(id, build(id));
    current = built.get(id); shot = null; look = null;
    const [x, z, r] = current.data.spawns[spawn];
    hero.root.position.set(x, 0, z); hero.root.rotation.y = r; hero.stop(); hero.hush(); hero.walking(0);
    current.scene.add(hero.root);
    for (const t of current.things.values()) { if (t.fig) { t.fig.stop(); t.fig.hush(); t.root.rotation.y = t.ry; } else if (t.prop.hush) t.prop.hush(); }
    snap = true; sync(); tick(0.016, true);
  }

  // Sichtbarkeit und Zustände nach den Merkern ausrichten
  function sync() {
    const s = getState();
    for (const t of current.things.values()) {
      t.root.visible = test(s, t.data.visible);
      // Im Hochformat darf ein Ding anders stehen (Feld portrait: { at, scale })
      if (t.data.portrait) { const alt = size.w / size.h < 0.9 ? t.data.portrait : null; t.root.position.set(...(alt ? alt.at : t.data.at)); t.root.scale.setScalar((alt && alt.scale) || 1); }
      if (t.fig && t.fig.pin) t.fig.pin.visible = test(s, t.fig.look.pin.if);
    }
  }
  const ctxOf = (o) => { const s = getState(); return { open: o.open !== undefined && test(s, o.open), gone: o.gone !== undefined && test(s, o.gone), glow: o.glow !== undefined && test(s, o.glow) }; };

  /* ---------- Kamera ---------- */
  function resize(w, h, top, bottom) {
    size = { w, h, top, bottom };
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w * h > 1500000 ? 1 : 1.5));
    renderer.setSize(w, h, false); snap = true;
  }
  const corner = new THREE.Vector3();
  // Kleinster Abstand, bei dem der gewünschte Bildausschnitt in den freien Bereich zwischen den Leisten passt
  function fit() {
    const { w, h, top, bottom } = size, portrait = w / h < 0.9;
    const frame = shot ? current.data.camera.shots[shot] : (portrait && current.data.camera.portrait) || current.data.camera.frame;
    const pitch = (portrait ? 35 : h < 520 ? 13 : 12) * Math.PI / 180, safeH = Math.max(120, h - top - bottom);
    const aim = new THREE.Vector3((frame.x[0] + frame.x[1]) / 2, (frame.y[0] + frame.y[1]) / 2, (frame.z[0] + frame.z[1]) / 2);
    const dir = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch));
    probe.fov = FOV; probe.aspect = w / h; probe.updateProjectionMatrix();
    let lo = 1, hi = 90;
    for (let n = 0; n < 18; n++) {
      const d = (lo + hi) / 2; probe.position.copy(aim).addScaledVector(dir, d); probe.lookAt(aim); probe.updateMatrixWorld();
      let inside = true;
      for (let i = 0; i < 8 && inside; i++) { corner.set(frame.x[i & 1], frame.y[(i >> 1) & 1], frame.z[i >> 2]).project(probe); inside = Math.abs(corner.x) <= 0.99 && Math.abs(corner.y) * h <= safeH && corner.z < 1; }
      if (inside) hi = d; else lo = d;
    }
    return { pos: aim.clone().addScaledVector(dir, hi), aim, dist: hi };
  }

  function placeCamera(dt) {
    const goal = fit();
    if (!shot) { const drift = clamp(hero.root.position.x * 0.035, -0.14, 0.14) + Math.sin(time * 0.23) * 0.05; goal.pos.x += drift; goal.aim.x += drift * 0.8; goal.pos.y += Math.sin(time * 0.31) * 0.025; }
    if (snap) { camPos.copy(goal.pos); camAim.copy(goal.aim); camPos.y += 0.35; camPos.z += 0.5; snap = false; }
    const k = 1 - Math.exp(-dt * (shot ? 1.6 : 2.6));
    camPos.lerp(goal.pos, k); camAim.lerp(goal.aim, k);
    camera.aspect = size.w / size.h; camera.position.copy(camPos); camera.lookAt(camAim);
    camera.setViewOffset(size.w, size.h, 0, (size.bottom - size.top) / 2, size.w, size.h);
    current.scene.fog.near = goal.dist + 9; current.scene.fog.far = goal.dist + 95;
  }

  /* ---------- Figuren ---------- */
  function finishWalk(ok) { const d = walk.done; walk.goal = null; walk.done = null; hero.walking(0); if (d) d(ok); }
  function walkTo(x, z, face) {
    finishWalk(false);
    const b = current.data.walk;
    walk.goal = new THREE.Vector3(clamp(x, b.x[0], b.x[1]), 0, clamp(z, b.z[0], b.z[1])); walk.face = face || null; look = null; hero.stop();
    return new Promise((r) => { walk.done = r; });
  }
  function faceThing(id) { const t = current.things.get(id); if (t) look = new THREE.Vector3(t.root.position.x, 0, t.root.position.z); }
  const bySpeaker = (who) => { if (who === game.hero) return { fig: hero, root: hero.root }; for (const t of current.things.values()) if (t.speaker === who) return t; return null; };
  function speak(who, seconds) {
    hush(); const t = bySpeaker(who); if (!t) return;
    if (t.fig) t.fig.talk(seconds); else if (t.prop && t.prop.talk) t.prop.talk(seconds);
    if (who !== game.hero) { look = new THREE.Vector3(t.root.position.x, 0, t.root.position.z); if (t.fig) t.facing = true; }
  }
  function hush() { hero.hush(); for (const t of current.things.values()) { if (t.fig) t.fig.hush(); else if (t.prop.hush) t.prop.hush(); } }
  function gesture(who, g) {
    const t = bySpeaker(who) || current.things.get(who); if (!t) return;
    if (t.fig) t.fig.gesture(g); else if (t.prop && t.prop.gesture) t.prop.gesture(g);
  }
  function mood(who, m) { const t = bySpeaker(who); if (t && t.fig) t.fig.mood(m); }
  function relax() { for (const t of current.things.values()) t.facing = false; }

  function tick(dt, quiet) {
    time += dt;
    const p = hero.root.position;
    if (walk.goal) {
      const dx = walk.goal.x - p.x, dz = walk.goal.z - p.z, d = Math.hypot(dx, dz), step = SPEED * dt * speedFactor;
      if (d <= step) { p.x = walk.goal.x; p.z = walk.goal.z; const f = walk.face; finishWalk(true); if (f) faceThing(f); }
      else { p.x += dx / d * step; p.z += dz / d * step; hero.walking(SPEED); hero.root.rotation.y = turnTo(hero.root.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 12)); }
    } else if (look) {
      // Nicht ganz von der Kamera abwenden, damit man das Gesicht sieht
      const a = clamp(Math.atan2(look.x - p.x, look.z - p.z), -Math.PI, Math.PI);
      hero.root.rotation.y = turnTo(hero.root.rotation.y, Math.abs(a) > 1.9 ? Math.sign(a || 1) * 1.9 : a, Math.min(1, dt * 7));
    } else hero.root.rotation.y = turnTo(hero.root.rotation.y, clamp(Math.atan2(Math.sin(hero.root.rotation.y), Math.cos(hero.root.rotation.y)), -0.7, 0.7), Math.min(1, dt * 1.5));
    hero.update(dt, quiet);
    for (const t of current.things.values()) {
      if (t.fig) {
        const toHero = Math.atan2(p.x - t.root.position.x, p.z - t.root.position.z);
        t.root.rotation.y = turnTo(t.root.rotation.y, t.facing ? clamp(toHero, -1.35, 1.35) : t.ry, Math.min(1, dt * 5));
        if (t.data.float) t.root.position.y = t.data.at[1] + Math.sin(time * 1.7) * 0.09;
        t.fig.update(dt, quiet);
      } else if (t.prop.update) t.prop.update(time, dt, ctxOf(t.data));
    }
    for (const u of current.updates) u(time, dt);
  }

  function frame(dt, quiet) { sync(); tick(dt, quiet); placeCamera(dt); renderer.render(current.scene, camera); }

  /* ---------- Antippen ---------- */
  const box = new THREE.Box3(), part = new THREE.Box3(), v = new THREE.Vector3();
  function visibleMeshes(root, out = []) { if (!root.visible || root.userData.noHit) return out; if (root.isMesh) out.push(root); for (const c of root.children) visibleMeshes(c, out); return out; }
  function screenPoint(p) { v.copy(p).project(camera); return { x: (v.x + 1) / 2 * size.w, y: (1 - v.y) / 2 * size.h }; }
  function rectOf(root) {
    box.makeEmpty(); root.updateMatrixWorld(true);
    for (const m of visibleMeshes(root)) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); box.union(part.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld)); }
    if (box.isEmpty()) return null;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < 8; i++) { const q = screenPoint(corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z)); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }
  const shown = () => [...current.things.values()].filter((t) => t.root.visible);
  function pick(x, y, withHero = false) {
    camera.updateMatrixWorld();
    // 1. Kleine Dinge bekommen eine Mindestfläche, damit sie nicht hinter großen verschwinden
    let small = null, smallDist = 1e9;
    for (const t of shown()) {
      const r = rectOf(t.root); if (!r || (r.w >= MIN_HIT && r.h >= MIN_HIT)) continue;
      const hw = Math.max(r.w, MIN_HIT) / 2, hh = Math.max(r.h, MIN_HIT) / 2, d = Math.hypot((x - r.cx) / hw, (y - r.cy) / hh);
      if (d <= 1 && d < smallDist) { small = t.id; smallDist = d; }
    }
    if (small) return small;
    // 2. Strahlprüfung auf die 3D-Formen; das vorderste Ding gewinnt
    ray.setFromCamera({ x: x / size.w * 2 - 1, y: 1 - y / size.h * 2 }, camera);
    let best = null, dist = 1e9;
    for (const t of shown()) { const h = ray.intersectObjects(visibleMeshes(t.root), false)[0]; if (h && h.distance < dist) { best = t.id; dist = h.distance; } }
    if (withHero) { const h = ray.intersectObjects(visibleMeshes(hero.root), false)[0]; if (h && h.distance < dist) return game.hero; }
    return best;
  }
  function ground(x, y) {
    ray.setFromCamera({ x: x / size.w * 2 - 1, y: 1 - y / size.h * 2 }, camera);
    const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -0.01) return null;
    const k = -o.y / d.y; return { x: o.x + d.x * k, z: o.z + d.z * k };
  }
  const anchor = (id) => { const t = id === game.hero ? { root: hero.root } : current.things.get(id); if (!t || !t.root.visible) return null; return rectOf(t.root); };

  /* ---------- Symbole der Gegenstände aus ihren 3D-Modellen ---------- */
  function icons() {
    const out = {}, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.01, 20);
    scene.add(new THREE.HemisphereLight(0xfff0dc, 0x504060, 2)); const d = new THREE.DirectionalLight(0xffffff, 1.8); d.position.set(-2, 3, 4); scene.add(d);
    renderer.setPixelRatio(1); renderer.setSize(128, 128, false); renderer.setClearColor(0x000000, 0);
    for (const [id, item] of Object.entries(game.items)) {
      const m = itemModels[item.icon](); scene.add(m); m.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(m), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
      cam.position.set(c.x, c.y + r * 0.9, c.z + r * 3.1); cam.lookAt(c); renderer.clear(); renderer.render(scene, cam);
      out[id] = renderer.domElement.toDataURL('image/png'); scene.remove(m);
    }
    return out;
  }

  return {
    hero, renderer, camera, load, resize, frame, walkTo, faceThing, speak, hush, gesture, mood, relax, pick, ground, anchor, icons,
    bind(fn) { getState = fn; },
    stopWalk: () => finishWalk(false),
    face(x, z) { look = new THREE.Vector3(x, 0, z); },
    cam(name) { shot = name || null; },
    setSpeed(f) { speedFactor = f; },
    get walking() { return !!walk.goal; },
    get scene() { return current && current.id; },
    objects: () => shown().map((t) => t.id),
    clampWalk: (p) => { const b = current.data.walk; return { x: clamp(p.x, b.x[0], b.x[1]), z: clamp(p.z, b.z[0], b.z[1]) }; }
  };
}
