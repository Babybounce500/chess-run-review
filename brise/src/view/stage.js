// Bühne: baut aus den Szenendaten ein 3D-Diorama, führt die Kamera, bewegt Figuren und findet Angetipptes.
import * as THREE from '../../vendor/three.module.js';
import { test } from '../sim/engine.js';
import { createFigure, LINES } from './figure.js';
import { props, itemModels } from './props.js';

const FOV = 34, MIN_HIT = 56, SPEED = 2.7;
// Hochformat: Figuren etwas größer, eigene Anordnung je Szene (Feld portrait)
const TALL_FIGURE = 1.2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const turnTo = (cur, goal, k) => cur + Math.atan2(Math.sin(goal - cur), Math.cos(goal - cur)) * k;

const SKIES = {
  abend: { stops: [[0, '#2b2157'], [0.3, '#7a3a72'], [0.55, '#d9627a'], [0.75, '#ffa066'], [1, '#ffc27a']], fog: 0xc4636c, hemi: [0xffdcb8, 0x39294a, 1.5], sun: [0xffb472, 2.1, -5, 7, 5], rim: [0x80b0ff, 1.2, 5, 3, -5] },
  nacht: { stops: [[0, '#150c1c'], [1, '#2a1626']], fog: 0x2a1626, hemi: [0xffd8b0, 0x3a2430, 1.35], sun: [0xffc890, 1.25, -3, 6, 6], rim: [0x8aa8ff, 0.9, 4, 4, -2] }
};

// renderer: nur für Prüfungen ohne Browser austauschbar
export function createStage(canvas, game, { onSound = () => {}, renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }) } = {}) {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400), probe = camera.clone();
  const hero = createFigure(game.figures[game.hero], game.hero);
  const built = new Map(), ray = new THREE.Raycaster(), skyTex = {};
  let current = null, getState = () => ({ flags: {}, inv: [] });
  let size = { w: 1, h: 1, top: 0, bottom: 0 }, shot = null, camPos = new THREE.Vector3(), camAim = new THREE.Vector3(), snap = true, time = 0, speedFactor = 1;
  const walk = { goal: null, done: null, face: null };
  let look = null, duel = null, layoutWasTall = null;
  const heroScale = hero.root.scale.x;
  const tall = () => innerWidth / innerHeight < 0.9;
  // Die gültige Anordnung einer Szene für das jetzige Bildformat
  const layoutOf = (data) => { const p = tall() && data.portrait; return p ? { tall: true, frame: p.frame, walk: p.walk, spawns: p.spawns, shots: { ...data.camera.shots, ...p.shots }, duel: p.duel || data.duel, objects: p.objects, deco: p.deco || {} } : { tall: false, frame: data.camera.frame, walk: data.walk, spawns: data.spawns, shots: data.camera.shots || {}, duel: data.duel, objects: {}, deco: {} }; };

  // Funken beim Säbelschlag
  const N = 70, sparkGeo = new THREE.BufferGeometry(), sparkPos = new Float32Array(N * 3).fill(-99), sparks = [];
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMesh = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffe08a, size: 0.085, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  sparkMesh.frustumCulled = false;
  let nextSpark = 0;
  const burst = (x, y, z, n, v = 4) => { for (let i = 0; i < n; i++) { sparks[nextSpark] = { x, y, z, vx: (Math.random() - 0.5) * v, vy: Math.random() * v * 0.8, vz: (Math.random() - 0.5) * v, life: 0.25 + Math.random() * 0.35 }; nextSpark = (nextSpark + 1) % N; } };

  function sky(name) {
    if (!skyTex[name]) {
      const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
      for (const [at, col] of SKIES[name].stops) gr.addColorStop(at * 0.42, col);
      g.fillStyle = gr; g.fillRect(0, 0, 4, 256); skyTex[name] = new THREE.CanvasTexture(c); skyTex[name].colorSpace = THREE.SRGBColorSpace;
    }
    return skyTex[name];
  }

  function build(id) {
    const data = game.scenes[id], s = SKIES[data.sky], scene = new THREE.Scene(), updates = [], things = new Map(), decos = [];
    scene.background = sky(data.sky); scene.fog = new THREE.Fog(s.fog, 25, 110);
    scene.add(new THREE.HemisphereLight(...s.hemi));
    for (const l of [s.sun, s.rim]) { const d = new THREE.DirectionalLight(l[0], l[1]); d.position.set(l[2], l[3], l[4]); scene.add(d); }
    const flames = data.lights.map(([x, y, z, color, power, reach]) => { const l = new THREE.PointLight(color, power, reach, 1.8); l.position.set(x, y, z); scene.add(l); return { l, power }; });
    updates.push((t) => flames.forEach((f, i) => { f.l.intensity = f.power * (1 + Math.sin(t * 9 + i * 2) * 0.04 + Math.sin(t * 23 + i) * 0.025); }));
    for (const [name, opts] of data.deco) {
      const p = props[name](opts); scene.add(p.root);
      // Mitfahrende Figuren (z. B. im Boot), sichtbar sobald die Bedingung gilt
      const crew = (opts.crew || []).map((who, i) => { const f = createFigure(game.figures[who], who); f.root.position.set(-1.05 + i * 0.95, 0.58 + (who === 'nebelbart' ? 0.25 : 0), 0.15); f.root.rotation.y = 0.25 - i * 0.25; p.deck.add(f.root); return f; });
      decos.push({ p, opts, base: p.root.position.clone() });
      if (p.update) updates.push((t, dt) => { const c = ctxOf(opts); p.update(t, dt, c); for (const f of crew) { f.root.visible = c.gone; if (c.gone) f.update(dt, true); } });
    }
    for (const [oid, o] of Object.entries(data.objects)) {
      const thing = { id: oid, data: o };
      if (o.actor) {
        thing.fig = createFigure(game.figures[o.actor], o.actor); thing.root = thing.fig.root; thing.fig.setIdles(o.idle);
        thing.ry = o.ry || 0; thing.root.rotation.y = thing.ry;
      } else {
        thing.prop = props[o.prop](o); thing.root = thing.prop.root; thing.root.rotation.y = o.ry || 0;
      }
      thing.root.position.set(...o.at); thing.speaker = o.actor || o.speaker || null; thing.scale = thing.root.scale.x;
      scene.add(thing.root); things.set(oid, thing);
    }
    // Unbewegtes Beiwerk wird je Kulissenteil schon in props zusammengefasst
    return { id, data, scene, updates, things, decos };
  }

  function load(id, spawn) {
    finishWalk(false);
    if (!built.has(id)) built.set(id, build(id));
    current = built.get(id); shot = null; look = null;
    duel = null; hero.arm(null);
    const [x, z, r] = layoutOf(current.data).spawns[spawn];
    hero.root.position.set(x, 0, z); hero.root.rotation.y = r; hero.stop(); hero.hush(); hero.walking(0);
    current.scene.add(hero.root, sparkMesh); sparks.length = 0;
    for (const t of current.things.values()) { if (t.fig) { t.fig.stop(); t.fig.hush(); t.root.rotation.y = t.ry; } else if (t.prop.hush) t.prop.hush(); }
    snap = true; sync(); tick(0.016, true);
  }

  // Sichtbarkeit und Zustände nach den Merkern ausrichten
  function sync() {
    const s = getState(), l = layoutOf(current.data);
    for (const t of current.things.values()) {
      const alt = l.objects[t.id] || {};
      t.at = alt.at || t.data.at;
      t.root.visible = test(s, t.data.visible);
      if (!duel || duel.t !== t) { t.root.position.x = t.at[0]; t.root.position.z = t.at[2]; if (!t.data.float) t.root.position.y = t.at[1]; }
      t.root.scale.setScalar(t.scale * (alt.scale || (l.tall && t.fig ? TALL_FIGURE : 1)));
      if (t.fig && t.fig.pin) t.fig.pin.visible = test(s, t.fig.look.pin.if);
    }
    for (const d of current.decos) { if (!d.opts.id) continue; const alt = l.deco[d.opts.id]; if (alt) d.p.root.position.set(...alt); else if (!d.opts.gone) d.p.root.position.copy(d.base); }
    hero.root.scale.setScalar(heroScale * (l.tall ? TALL_FIGURE : 1));
    hero.root.visible = !(current.data.heroGone && test(s, current.data.heroGone));
  }
  const ctxOf = (o) => { const s = getState(); return { open: o.open !== undefined && test(s, o.open), gone: o.gone !== undefined && test(s, o.gone), glow: o.glow !== undefined && test(s, o.glow) }; };

  /* ---------- Kamera ---------- */
  function resize(w, h, top, bottom) {
    const reshaped = w !== size.w || h !== size.h;
    size = { w, h, top, bottom };
    // Beim Drehen des Handys: Joris an eine gültige Stelle der neuen Anordnung setzen
    if (current && layoutWasTall !== null && layoutWasTall !== tall()) { finishWalk(false); const p = hero.root.position, q = free(clampTo(layoutOf(current.data).walk, p), layoutOf(current.data).walk); p.x = q.x; p.z = q.z; }
    layoutWasTall = tall();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w * h > 1500000 ? 1 : 1.5));
    // Nur bei neuem Bildformat springt die Kamera; andere Leistenhöhen gleicht sie weich aus
    if (reshaped) { renderer.setSize(w, h, false); snap = true; }
  }
  const corner = new THREE.Vector3();
  // Kleinster Abstand, bei dem der gewünschte Bildausschnitt in den freien Bereich zwischen den Leisten passt
  function fit() {
    const { w, h, top, bottom } = size, l = layoutOf(current.data);
    const frame = (shot && l.shots[shot]) || l.frame;
    const pitch = (frame.pitch || (tall() ? 35 : h < 520 ? 13 : 12)) * Math.PI / 180, safeH = Math.max(120, h - top - bottom);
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

  let shift = null;
  function placeCamera(dt) {
    const goal = fit();
    if (snap) shift = null;
    if (!shot) { const drift = clamp(hero.root.position.x * 0.035, -0.14, 0.14) + Math.sin(time * 0.23) * 0.05; goal.pos.x += drift; goal.aim.x += drift * 0.8; goal.pos.y += Math.sin(time * 0.31) * 0.025; }
    if (snap) { camPos.copy(goal.pos); camAim.copy(goal.aim); camPos.y += 0.35; camPos.z += 0.5; snap = false; }
    const k = 1 - Math.exp(-dt * (shot ? 1.6 : 2.6));
    camPos.lerp(goal.pos, k); camAim.lerp(goal.aim, k);
    camera.aspect = size.w / size.h; camera.position.copy(camPos); camera.lookAt(camAim);
    shift = snap || shift === null ? (size.bottom - size.top) / 2 : shift + ((size.bottom - size.top) / 2 - shift) * Math.min(1, dt * 4);
    camera.setViewOffset(size.w, size.h, 0, shift, size.w, size.h);
    current.scene.fog.near = goal.dist + 9; current.scene.fog.far = goal.dist + 95;
  }

  /* ---------- Figuren ---------- */
  function finishWalk(ok) { const d = walk.done; walk.goal = null; walk.done = null; hero.walking(0); if (d) d(ok); }
  const clampTo = (b, p) => ({ x: clamp(p.x, b.x[0], b.x[1]), z: clamp(p.z, b.z[0], b.z[1]) });
  const inBlock = (b, p) => (b.blocks || []).find(([x0, x1, z0, z1]) => p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1);
  // Punkt aus einem Hindernis (Becken, Tresen) an dessen nächsten Rand schieben
  function free(p, b) { const k = inBlock(b, p); if (!k) return p; const sides = [{ x: k[0], z: p.z }, { x: k[1], z: p.z }, { x: p.x, z: k[2] }, { x: p.x, z: k[3] }].map((q) => clampTo(b, q)).filter((q) => !inBlock(b, q)); return sides.sort((a, c) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(c.x - p.x, c.z - p.z))[0] || p; }
  const clear = (b, a, c) => { for (let i = 1; i < 24; i++) { const k = i / 24; if (inBlock(b, { x: a.x + (c.x - a.x) * k, z: a.z + (c.z - a.z) * k })) return false; } return true; };
  // Kürzester Weg um die Hindernisse herum über deren Ecken
  function route(b, from, to) {
    if (clear(b, from, to)) return [to];
    const nodes = [from, to, ...(b.blocks || []).flatMap(([x0, x1, z0, z1]) => [[x0 - 0.3, z0 - 0.25], [x1 + 0.3, z0 - 0.25], [x0 - 0.3, z1 + 0.25], [x1 + 0.3, z1 + 0.25]].map(([x, z]) => clampTo(b, { x, z })).filter((q) => !inBlock(b, q)))];
    const dist = nodes.map((_, i) => (i ? 1e9 : 0)), prev = [], seen = new Set();
    for (let n = 0; n < nodes.length; n++) {
      let u = -1; for (let i = 0; i < nodes.length; i++) if (!seen.has(i) && (u < 0 || dist[i] < dist[u])) u = i;
      seen.add(u);
      for (let v = 0; v < nodes.length; v++) { const d = dist[u] + Math.hypot(nodes[v].x - nodes[u].x, nodes[v].z - nodes[u].z); if (!seen.has(v) && d < dist[v] && clear(b, nodes[u], nodes[v])) { dist[v] = d; prev[v] = u; } }
    }
    if (prev[1] === undefined) return [to];
    const path = []; for (let i = 1; i !== 0; i = prev[i]) path.unshift(nodes[i]); return path;
  }
  function walkTo(x, z, face) {
    finishWalk(false);
    const b = layoutOf(current.data).walk, goal = free(clampTo(b, { x, z }), b);
    walk.path = route(b, { x: hero.root.position.x, z: hero.root.position.z }, goal);
    walk.goal = walk.path.shift(); walk.face = face || null; look = null; hero.stop();
    return new Promise((r) => { walk.done = r; });
  }
  function faceThing(id) { const t = current.things.get(id); if (t) look = new THREE.Vector3(t.root.position.x, 0, t.root.position.z); }
  const bySpeaker = (who) => { if (who === game.hero) return { fig: hero, root: hero.root }; for (const t of current.things.values()) if (t.speaker === who) return t; return null; };
  function speak(who, seconds) {
    hush(); const t = bySpeaker(who); if (!t) return;
    if (t.fig) t.fig.talk(duel ? Math.min(seconds, 1) : seconds); else if (t.prop && t.prop.talk) t.prop.talk(seconds);
    if (who !== game.hero && !duel) { look = new THREE.Vector3(t.root.position.x, 0, t.root.position.z); if (t.fig) t.facing = true; }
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
      if (d <= step) { p.x = walk.goal.x; p.z = walk.goal.z; if (walk.path.length) walk.goal = walk.path.shift(); else { const f = walk.face; finishWalk(true); if (f) faceThing(f); } }
      else { p.x += dx / d * step; p.z += dz / d * step; hero.walking(SPEED); hero.root.rotation.y = turnTo(hero.root.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 12)); }
    } else if (duel) {
      fenceTick(dt);
    } else if (look) {
      // Nicht ganz von der Kamera abwenden, damit man das Gesicht sieht
      const a = clamp(Math.atan2(look.x - p.x, look.z - p.z), -Math.PI, Math.PI);
      hero.root.rotation.y = turnTo(hero.root.rotation.y, Math.abs(a) > 1.9 ? Math.sign(a || 1) * 1.9 : a, Math.min(1, dt * 7));
    } else hero.root.rotation.y = turnTo(hero.root.rotation.y, clamp(Math.atan2(Math.sin(hero.root.rotation.y), Math.cos(hero.root.rotation.y)), -0.7, 0.7), Math.min(1, dt * 1.5));
    hero.update(dt, quiet);
    for (const t of current.things.values()) {
      if (t.fig) {
        const toHero = Math.atan2(p.x - t.root.position.x, p.z - t.root.position.z);
        t.root.rotation.y = turnTo(t.root.rotation.y, duel && duel.t === t ? -1.25 : t.facing ? clamp(toHero, -1.35, 1.35) : t.ry, Math.min(1, dt * 7));
        if (t.data.float) t.root.position.y = (t.at || t.data.at)[1] + Math.sin(time * 1.7) * 0.09;
        t.fig.update(dt, quiet);
      } else if (t.prop.update) t.prop.update(time, dt, ctxOf(t.data));
    }
    for (const u of current.updates) u(time, dt);
    for (let i = 0; i < N; i++) { const q = sparks[i]; if (!q || q.life <= 0) { sparkPos[i * 3 + 1] = -99; continue; } q.life -= dt; q.vy -= 9 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; sparkPos[i * 3] = q.x; sparkPos[i * 3 + 1] = q.y; sparkPos[i * 3 + 2] = q.z; }
    sparkGeo.attributes.position.needsUpdate = true;
  }

  /* ---------- Säbelgefecht (Bewegungen wie im Säbelduell) ---------- */
  function duelStart(who, weapon) {
    const t = bySpeaker(who); if (!t || !t.fig) return;
    finishWalk(false); look = null;
    duel = { t, line: 'mitte', queue: [], lunge: [0, 0] };
    hero.stop(); t.fig.stop(); hero.arm(weapon); t.fig.arm(weapon); shot = 'duell';
    const spot = layoutOf(current.data).duel;
    hero.root.position.set(spot.you[0], 0, spot.you[1]); t.root.position.set(spot.foe[0], 0, spot.foe[1]);
  }
  function fenceTick(dt) {
    const spot = layoutOf(current.data).duel, p = hero.root.position, f = duel.t.root.position;
    for (const q of [...duel.queue]) if ((q.in -= dt) <= 0) { duel.queue.splice(duel.queue.indexOf(q), 1); q.fn(); }
    for (let i = 0; i < 2; i++) duel.lunge[i] *= Math.max(0, 1 - dt * 3.2);
    p.x = spot.you[0] + duel.lunge[0]; p.z = spot.you[1]; f.x = spot.foe[0] - duel.lunge[1]; f.z = spot.foe[1];
    hero.root.rotation.y = turnTo(hero.root.rotation.y, 1.25, Math.min(1, dt * 10));
  }
  // Ein Schlagabtausch; liefert seine Dauer in Sekunden
  function fence(phase) {
    if (!duel) return 0;
    const foe = duel.t.fig, mid = () => (hero.root.position.x + duel.t.root.position.x) / 2, z = hero.root.position.z + 0.25;
    const after = (s, fn) => duel.queue.push({ in: s / speedFactor, fn });
    const strike = (side, fig, line) => { fig.gesture('schlag_' + line); duel.lunge[side] = 0.55; onSound('hieb'); };
    duel.queue.length = 0;
    if (phase === 'attack') { duel.line = LINES[Math.floor(Math.random() * 3)]; foe.gesture('ausholen_' + duel.line); return 0.35; }
    if (phase === 'riposte') {
      const back = LINES[Math.floor(Math.random() * 3)];
      strike(1, foe, duel.line); hero.gesture('parade_' + duel.line);
      after(0.22, () => { burst(mid(), 1.35, z, 24, 5); onSound('klinge'); });
      after(0.7, () => strike(0, hero, back));
      after(0.95, () => { foe.gesture('getroffen'); foe.mood('erschrocken', 2); burst(mid() + 0.3, 1.25, z, 14, 3); onSound('treffer'); });
      return 1.6;
    }
    strike(1, foe, duel.line);
    after(0.28, () => { hero.gesture('getroffen'); hero.mood('erschrocken', 2); burst(mid() - 0.3, 1.25, z, 12, 3); onSound('treffer'); });
    return 1.2;
  }
  function duelEnd(win) {
    if (!duel) return;
    const t = duel.t; hero.arm(null); t.fig.arm(null); (win ? hero : t.fig).gesture('jubeln');
    duel = null; shot = null; look = null;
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
    hero, renderer, camera, load, resize, frame, walkTo, faceThing, speak, hush, gesture, mood, relax, pick, ground, anchor, icons, duelStart, duelEnd, fence,
    standOf: (id) => (layoutOf(current.data).objects[id] || {}).stand || current.data.objects[id].stand,
    get fencing() { return !!duel; },
    get tall() { return tall(); },
    heroPos: () => ({ x: hero.root.position.x, z: hero.root.position.z }),
    bind(fn) { getState = fn; },
    stopWalk: () => finishWalk(false),
    face(x, z) { look = new THREE.Vector3(x, 0, z); },
    cam(name) { shot = name || null; },
    setSpeed(f) { speedFactor = f; },
    get walking() { return !!walk.goal; },
    get scene() { return current && current.id; },
    objects: () => shown().map((t) => t.id),
    clampWalk: (p) => clampTo(layoutOf(current.data).walk, p)
  };
}
