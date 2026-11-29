// Darstellung: Renderer, Kamera, Fahrzeuge, Lichtspuren, Funken, Tempostreifen. Liest den Spielzustand nur.
import * as THREE from '../../vendor/three.module.js';
import { buildTrackScene, disposeGroup } from './trackmesh.js';
import { makeBike } from './bikes.js';
import { createBuilder, glowMaterial, solidMaterial, matrix } from './geo.js';
import { clamp, lerp, wrapAngle } from '../util.js';
import { loopFrameNear } from '../track.js';
import { loopWeight, loopCamera } from '../loopcam.js';

const TRAIL_POINTS = 240, SPARKS = 260, STREAKS = 56;

export function createView(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, 1, 0.3, 1600);
  scene.add(camera);
  const V = { quality: 'auto', ratio: 1, camMode: 0, shakeOn: true, shake: 0, camH: 0, calls: 0, triangles: 0 };
  let world = null, track = null, worldKey = '', bikes = [], trails = [], pickups = null, ghost = null, auto = { t: 0, n: 0, ratio: 1 };

  // Funken
  const sparkGeo = new THREE.BufferGeometry(), sp = new Float32Array(SPARKS * 3), sc = new Float32Array(SPARKS * 3), sparks = Array.from({ length: SPARKS }, () => ({ life: 0, vx: 0, vy: 0, vz: 0, r: 0, g: 0, b: 0 }));
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sparkGeo.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const sparkPoints = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ size: 0.15, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  sparkPoints.frustumCulled = false; scene.add(sparkPoints);
  let sparkNext = 0;
  function burst(x, y, z, hex, n, speed = 12) {
    const c = new THREE.Color(hex);
    for (let i = 0; i < n; i++) { const q = sparks[sparkNext], k = sparkNext++; sparkNext %= SPARKS; q.life = 0.35 + Math.random() * 0.5; q.vx = (Math.random() - 0.5) * speed; q.vy = Math.random() * speed * 0.6; q.vz = (Math.random() - 0.5) * speed; q.r = c.r; q.g = c.g; q.b = c.b; sp[k * 3] = x; sp[k * 3 + 1] = y; sp[k * 3 + 2] = z; }
  }
  // Tempostreifen hängen an der Kamera
  const stGeo = new THREE.BufferGeometry(), st = new Float32Array(STREAKS * 6), streaks = Array.from({ length: STREAKS }, () => ({ a: Math.random() * Math.PI * 2, r: 4 + Math.random() * 8, z: -Math.random() * 60 }));
  stGeo.setAttribute('position', new THREE.BufferAttribute(st, 3));
  const streakMat = new THREE.LineBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const streakLines = new THREE.LineSegments(stGeo, streakMat); streakLines.frustumCulled = false; camera.add(streakLines);

  function trailMesh(hex) {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(TRAIL_POINTS * 72), col = new Float32Array(TRAIL_POINTS * 72);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    const mesh = new THREE.Mesh(geo, glowMaterial()); mesh.frustumCulled = false; mesh.renderOrder = 3;
    return { mesh, pos, col, color: new THREE.Color(hex) };
  }
  function updateTrail(T, pts, now, life, car, on, cx, cy, cz) {
    let v = 0;
    // h = Höhe entlang der Oberseite des Punkts (im Looping zeigt sie zur Kreismitte)
    const up = (p, h) => [p.x + (p.ux || 0) * h, p.y + (p.uy === undefined ? 1 : p.uy) * h, p.z + (p.uz || 0) * h];
    const put = (x, y, z, k) => { T.pos[v] = x; T.col[v++] = T.color.r * k; T.pos[v] = y; T.col[v++] = T.color.g * k; T.pos[v] = z; T.col[v++] = T.color.b * k; };
    // flaches Band, damit die Spur auch genau von hinten zu sehen ist (die Wand steht dann auf Kante)
    const flat = (a, b, ka, kb, h, w) => {
      const ox = a.nx * w, oz = a.nz * w, p = up(a, h), q = up(b, h);
      put(p[0] - ox, p[1], p[2] - oz, ka); put(p[0] + ox, p[1], p[2] + oz, ka); put(q[0] + ox, q[1], q[2] + oz, kb);
      put(p[0] - ox, p[1], p[2] - oz, ka); put(q[0] + ox, q[1], q[2] + oz, kb); put(q[0] - ox, q[1], q[2] - oz, kb);
    };
    const seg = (a, b, ka, kb) => {
      flat(a, b, ka * 0.9, kb * 0.9, 1.25, 0.14); flat(a, b, ka * 0.3, kb * 0.3, 0.12, 0.5);
      const wall = (p, h, k) => put(...up(p, h), k);
      wall(a, 0.15, ka * 0.75); wall(b, 0.15, kb * 0.75); wall(b, 1.15, kb * 0.3); wall(a, 0.15, ka * 0.75); wall(b, 1.15, kb * 0.3); wall(a, 1.15, ka * 0.3);
      wall(a, 1.15, ka); wall(b, 1.15, kb); wall(b, 1.32, kb); wall(a, 1.15, ka); wall(b, 1.32, kb); wall(a, 1.32, ka);
    };
    const fade = (p) => clamp((life - (now - p.t)) / (life * 0.35), 0, 1);
    const from = Math.max(1, pts.length - TRAIL_POINTS + 2);
    for (let i = from; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (!a.end) seg(a, b, fade(a), fade(b)); }
    const last = pts[pts.length - 1];
    if (on && last && !last.end) {
      const f = car.frame ? car.frame.f : [Math.sin(car.h), 0, Math.cos(car.h)], u = car.frame ? car.frame.u : [0, 1, 0];
      const e = { x: cx - f[0] * 1.4, y: cy - f[1] * 1.4, z: cz - f[2] * 1.4, ux: u[0], uy: u[1], uz: u[2], nx: last.nx, nz: last.nz };
      if (Math.hypot(e.x - last.x, e.y - last.y, e.z - last.z) < 8) seg(last, e, fade(last), 1);
    }
    const g = T.mesh.geometry; g.setDrawRange(0, v / 3); g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
  }

  function setRace(race, ghostData) {
    track = race.track;
    const key = track.id + '|' + effective();
    if (worldKey !== key) {
      if (world) { scene.remove(world); disposeGroup(world); }
      world = buildTrackScene(track, effective()); worldKey = key; scene.add(world);
    }
    for (const o of [...bikes.map((b) => b.group), ...trails.map((t) => t.mesh), pickups, ghost && ghost.group].filter(Boolean)) { scene.remove(o); disposeGroup(o); }
    bikes = race.cars.map((c) => { const b = makeBike(c.color); scene.add(b.group); return b; });
    trails = race.cars.map((c) => { const t = trailMesh(c.color); scene.add(t.mesh); return t; });
    pickups = null;
    if (race.pickups.length) {
      const b = createBuilder(), green = new THREE.Color('#5dffb0');
      b.add(new THREE.OctahedronGeometry(0.75), green, null, 0.55); b.add(new THREE.TorusGeometry(1.15, 0.07, 4, 20), green, matrix(0, 0, 0, Math.PI / 2));
      pickups = new THREE.InstancedMesh(b.build(), solidMaterial(), race.pickups.length); pickups.frustumCulled = false; scene.add(pickups);
    }
    ghost = null;
    if (ghostData) { const g = makeBike('#ffffff'); g.mesh.material.transparent = true; g.mesh.material.opacity = 0.28; g.mesh.material.depthWrite = false; g.ground.visible = false; ghost = { ...g, data: ghostData.p }; scene.add(g.group); }
    const th = track.theme;
    scene.background = new THREE.Color(th.sky);
    scene.fog = new THREE.Fog(th.fog, 90, effective() === 'low' ? 430 : 620);
    V.camH = race.player.h; V.shake = 0; camInit = false;
    for (const q of sparks) q.life = 0; sc.fill(0);
    renderer.compile(scene, camera);
  }

  const effective = () => (V.quality === 'auto' ? 'high' : V.quality);
  function applyRatio() {
    const base = Math.min(devicePixelRatio || 1, 1.5);
    // große oder sehr dichte Anzeigen begrenzen
    const cap = Math.sqrt((1280 * 800) / Math.max(1, innerWidth * innerHeight));
    const q = V.quality === 'low' ? 0.62 : V.quality === 'medium' ? 0.82 : V.quality === 'high' ? Math.min(base, Math.max(1, cap)) : Math.min(base, cap) * auto.ratio;
    V.ratio = clamp(q, 0.45, 1.5); renderer.setPixelRatio(V.ratio); renderer.setSize(innerWidth, innerHeight);
  }
  function resize() { camera.aspect = innerWidth / Math.max(1, innerHeight); camera.updateProjectionMatrix(); applyRatio(); }
  addEventListener('resize', resize); resize();

  const basis = new THREE.Matrix4(), bx = new THREE.Vector3(), by = new THREE.Vector3(), bz = new THREE.Vector3();
  function orient(group, fr) { bz.set(...fr.f).normalize(); by.set(...fr.u); bx.crossVectors(by, bz).normalize(); by.crossVectors(bz, bx); basis.makeBasis(bx, by, bz); group.quaternion.setFromRotationMatrix(basis); }
  let camInit = false;
  const camPos = new THREE.Vector3(), look = new THREE.Vector3(), want = new THREE.Vector3(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0), v3 = new THREE.Vector3();

  // prev: Zustand vor dem letzten Simulationsschritt, alpha: Zwischenanteil
  function render(race, prev, alpha, dt, flags = {}) {
    const me = race.player, now = race.t;
    const P = race.cars.map((c, i) => { const p = prev && prev[i]; if (!p || Math.hypot(c.x - p.x, c.z - p.z) > 12) return { x: c.x, y: c.y, z: c.z, h: c.h }; return { x: lerp(p.x, c.x, alpha), y: lerp(p.y, c.y, alpha), z: lerp(p.z, c.z, alpha), h: p.h + wrapAngle(c.h - p.h) * alpha }; });
    race.cars.forEach((c, i) => {
      const b = bikes[i], p = P[i];
      b.group.visible = !c.out && !(c.ghost > 0 && Math.floor(now * 12) % 2 === 0);
      b.group.position.set(p.x, p.y, p.z);
      if (c.frame) orient(b.group, c.frame); else b.group.rotation.set(0, p.h, 0);
      const lean = clamp(c.steer * Math.abs(c.v) / 90 + c.drift * 0.12, -0.55, 0.55);
      b.tilt.rotation.set(c.grounded ? 0 : clamp(-c.vy * 0.018, -0.3, 0.3), -c.slip, lean, 'YXZ');
      b.ground.visible = c.grounded;
      const flame = c.boosting || c.boostT > 0;
      b.flame.visible = flame; if (flame) b.flame.scale.set(1, 1, 0.75 + Math.random() * 0.5);
      updateTrail(trails[i], race.trails.list[i], now, race.trails.life, c, c.trailOn && !c.out, p.x, p.y, p.z);
      if (c.drift && c.grounded && Math.random() < 0.7) burst(p.x - Math.sin(p.h) * 1.4, p.y + 0.15, p.z - Math.cos(p.h) * 1.4, c.color, 1, 7);
      if (c.wallT > 0.2 && c.v > 20 && !c.out) burst(p.x, p.y + 0.6, p.z, '#ffd23c', 2, 14);
    });
    if (pickups) {
      race.pickups.forEach((q, i) => { q4.setFromAxisAngle(up, now * 2 + i); v3.set(q.x, q.y + 1.2 + Math.sin(now * 3 + i) * 0.2, q.z); m4.compose(v3, q4, q.off > 0 ? zero : one); pickups.setMatrixAt(i, m4); });
      pickups.instanceMatrix.needsUpdate = true;
    }
    if (ghost) {
      const f = Math.max(0, now * 10), i = Math.floor(f), a = ghost.data[i], b = ghost.data[i + 1];
      ghost.group.visible = !!(a && b);
      if (a && b) {
        const k = f - i, g = ghost.group.position; g.set(lerp(a[0], b[0], k) / 10, lerp(a[1], b[1], k) / 10, lerp(a[2], b[2], k) / 10);
        const fr = loopFrameNear(race.track, g.x, g.y, g.z);
        if (fr) orient(ghost.group, fr); else ghost.group.rotation.set(0, a[3] / 100 + wrapAngle(b[3] / 100 - a[3] / 100) * k, 0);
      }
    }
    // Funken
    for (let i = 0; i < SPARKS; i++) { const q = sparks[i]; if (q.life <= 0) { sc[i * 3] = sc[i * 3 + 1] = sc[i * 3 + 2] = 0; continue; } q.life -= dt; q.vy -= 18 * dt; sp[i * 3] += q.vx * dt; sp[i * 3 + 1] += q.vy * dt; sp[i * 3 + 2] += q.vz * dt; const k = clamp(q.life * 2.4, 0, 1); sc[i * 3] = q.r * k; sc[i * 3 + 1] = q.g * k; sc[i * 3 + 2] = q.b * k; }
    sparkGeo.attributes.position.needsUpdate = true; sparkGeo.attributes.color.needsUpdate = true;

    // Kamera
    const p = P[0], speed = clamp(Math.abs(me.v) / 80, 0, 1), portrait = camera.aspect < 0.85;
    const spectate = me.out;
    const follow = Math.min(1, dt * (me.drift ? 3.6 : 6.5));
    V.camH = camInit ? V.camH + wrapAngle(p.h - V.camH) * follow : p.h;
    const mode = V.camMode, back = (mode === 1 ? 13 : mode === 2 ? 4.6 : 8.2) + speed * 1.2 + (portrait ? 1.8 : 0), height = (mode === 1 ? 6.4 : mode === 2 ? 2.25 : 3.5) + (portrait ? 1.4 : 0) + (track.arena ? 2.5 : 0);
    const inTunnel = !track.arena && me.path < 0 && track.main.tunnel[me.idx];
    want.set(p.x - Math.sin(V.camH) * back, p.y + (inTunnel ? Math.min(height, 4.6) : height), p.z - Math.cos(V.camH) * back);
    if (flags.intro > 0) { const a = V.camH + Math.PI * flags.intro * 0.9; want.set(p.x - Math.sin(a) * (back + 3 * flags.intro), p.y + height + flags.intro * 3, p.z - Math.cos(a) * (back + 3 * flags.intro)); }
    if (spectate) want.set(p.x * 0.6, 60, p.z * 0.6 - 60);
    if (!camInit) { camPos.copy(want); camInit = true; }
    else { camPos.x = lerp(camPos.x, want.x, Math.min(1, dt * 14)); camPos.z = lerp(camPos.z, want.z, Math.min(1, dt * 14)); camPos.y = lerp(camPos.y, want.y, Math.min(1, dt * (me.grounded ? 7 : 3.5))); }
    // an Loopings läuft die Kamera auf der Bahn mit; Übergang gleitend
    const along = me.s - (race.state === 'countdown' ? 0 : me.v * (1 - alpha) / 60);
    const lw = !track.arena && !spectate && track.loops.length && me.path < 0 ? loopWeight(track, along) : 0;
    const rail = lw > 0 ? loopCamera(track, along, me.d, back, height) : null;
    if (rail) { v3.set(...rail.pos); camPos.lerp(v3, lw); V.camH = lw > 0.98 ? p.h : V.camH; }
    camera.position.copy(camPos);
    V.shake = Math.max(0, V.shake - dt * 2.8);
    const jitter = V.shakeOn ? V.shake * 0.35 + (me.boosting || me.boostT > 0 ? 0.045 : 0) : 0;
    if (jitter) { camera.position.x += (Math.random() - 0.5) * jitter; camera.position.y += (Math.random() - 0.5) * jitter; }
    if (spectate) look.set(0, 0, 0); else look.set(p.x + Math.sin(V.camH) * 7, p.y + (portrait ? -0.9 : 1.35), p.z + Math.cos(V.camH) * 7);
    camera.up.set(0, 1, 0);
    if (rail) { v3.set(...rail.look); look.lerp(v3, lw); v3.set(...rail.up); camera.up.lerp(v3, lw).normalize(); }
    camera.lookAt(look);
    camera.rotateZ(clamp(-me.steer * speed * 0.055 - me.drift * 0.03, -0.08, 0.08));
    const fov = (portrait ? 82 : 64) + speed * speed * 16 + (me.boosting || me.boostT > 0 ? 9 : 0);
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix(); }
    // Streifen
    const amount = clamp((Math.abs(me.v) - 34) / 40, 0, 1) + (me.boosting || me.boostT > 0 ? 0.35 : 0);
    streakMat.opacity = amount * 0.5; streakLines.visible = amount > 0.02 && !spectate;
    if (streakLines.visible) { for (let i = 0; i < STREAKS; i++) { const s = streaks[i]; s.z += (30 + Math.abs(me.v) * 1.7) * dt; if (s.z > -2) { s.z -= 58; s.a = Math.random() * Math.PI * 2; } const x = Math.cos(s.a) * s.r, y = Math.sin(s.a) * s.r * 0.65, o = i * 6; st[o] = x; st[o + 1] = y; st[o + 2] = s.z; st[o + 3] = x; st[o + 4] = y; st[o + 5] = s.z - 1.5 - amount * 5; } stGeo.attributes.position.needsUpdate = true; }
    renderer.render(scene, camera);
    V.calls = renderer.info.render.calls; V.triangles = renderer.info.render.triangles;
  }

  // Auto-Stufe: Auflösung an die Bildrate anpassen
  function frameTime(dtMs) {
    if (V.quality !== 'auto' || dtMs > 250) return;
    auto.t += dtMs; auto.n++;
    if (auto.n < 90) return;
    const avg = auto.t / auto.n; auto.t = 0; auto.n = 0;
    const old = auto.ratio;
    if (avg > 20.5 && auto.ratio > 0.62) auto.ratio -= 0.12; else if (avg < 17.2 && auto.ratio < 1) auto.ratio = Math.min(1, auto.ratio + 0.06);
    if (old !== auto.ratio) applyRatio();
  }

  return {
    setRace, render, burst, resize, frameTime,
    shake(k) { V.shake = Math.min(1.4, V.shake + k); },
    setQuality(q) { V.quality = q; auto.ratio = 1; applyRatio(); worldKey = ''; },
    setCamera(m) { V.camMode = m; }, setShake(on) { V.shakeOn = on; },
    info() { const size = renderer.getDrawingBufferSize(new THREE.Vector2()); let gpu = ''; try { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); gpu = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) { /* ok */ } return { calls: V.calls, triangles: V.triangles, ratio: V.ratio, quality: V.quality, size: [size.x, size.y], gpu, camera: camera.position.toArray() }; },
    project(x, y, z) { const v = new THREE.Vector3(x, y, z).project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, front: v.z < 1 }; }
  };
}
