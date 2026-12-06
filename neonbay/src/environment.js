// Abendhimmel, Licht, Dunst und Wasser.
import * as THREE from '../vendor/three.module.js';
import { SUN } from './textures.js';
import { MAP } from './config.js';

export const FOG = 0xe9907f;
const SKY = /* glsl */`
  uniform vec3 sun, cHorizon, cLow, cMid, cHigh, cGlow; uniform float disk, clouds; varying vec3 dir;
  float band(float y, float c, float w) { return smoothstep(w, 0.0, abs(y - c)); }
  void main() {
    vec3 d = normalize(dir); float h = max(d.y, 0.0);
    vec3 horizon = cHorizon, low = cLow, mid = cMid, high = cHigh;
    vec3 c = mix(horizon, low, smoothstep(0.0, 0.07, h)); c = mix(c, mid, smoothstep(0.07, 0.3, h)); c = mix(c, high, smoothstep(0.28, 0.75, h));
    float s = max(dot(d, normalize(sun)), 0.0);
    c += cGlow * pow(s, 9.0) * 0.55;
    float disc = smoothstep(0.9975, 0.9981, s) * disk;
    float stripes = step(0.5, fract(d.y * 95.0)) * step(d.y, normalize(sun).y - 0.012);
    c = mix(c, vec3(1.0, 0.86, 0.55), disc * (1.0 - stripes * 0.75));
    float a = atan(d.x, d.z);
    float cl = band(h, 0.16 + 0.018 * sin(a * 3.0), 0.022) * smoothstep(0.1, 0.9, sin(a * 5.0 + 1.0) * sin(a * 2.0 - 0.4) + 0.35)
             + band(h, 0.27 + 0.02 * sin(a * 4.0 + 2.0), 0.016) * smoothstep(0.2, 0.9, sin(a * 7.0) * sin(a * 3.0 + 1.7) + 0.25)
             + band(h, 0.09, 0.009) * smoothstep(0.35, 0.9, sin(a * 9.0 + 0.6) * sin(a * 4.0) + 0.3);
    c = mix(c, mix(vec3(1.0, 0.72, 0.66) - h * 0.7, cHigh * 0.6, step(1.5, clouds)), clamp(cl * clouds, 0.0, 1.0) * 0.75);
    gl_FragColor = vec4(c, 1.0);
  }`;

// Je Kapitel eigene Tageszeit: Himmel, Dunst, Licht, Regen
export const THEMES = {
  evening: { fog: 0xe9907f, horizon: [0.914, 0.565, 0.498], low: [1, 0.62, 0.4], mid: [0.86, 0.38, 0.56], high: [0.2, 0.17, 0.45], glow: [1, 0.55, 0.22], disk: 1, clouds: 1, sky: 0xc9b8ff, ground: 0x9a6a60, hemi: 1.9, sun: 0xffb47a, power: 2.3, rain: 0, view: 1 },
  blue: { fog: 0x5d6fae, horizon: [0.36, 0.44, 0.68], low: [0.46, 0.5, 0.78], mid: [0.25, 0.3, 0.6], high: [0.07, 0.09, 0.27], glow: [0.7, 0.5, 0.6], disk: 0, clouds: 0.5, sky: 0x9db4ff, ground: 0x4a4468, hemi: 1.75, sun: 0x9fb4ff, power: 1.3, rain: 0, view: 1 },
  night: { fog: 0x2a1650, horizon: [0.23, 0.1, 0.36], low: [0.4, 0.12, 0.45], mid: [0.12, 0.06, 0.28], high: [0.03, 0.02, 0.1], glow: [0.9, 0.2, 0.7], disk: 0, clouds: 0.25, sky: 0x8a6ae0, ground: 0x6a2a58, hemi: 1.55, sun: 0xb06aff, power: 1.0, rain: 0, view: 0.95 },
  rain: { fog: 0x6a7084, horizon: [0.42, 0.44, 0.52], low: [0.45, 0.47, 0.56], mid: [0.32, 0.34, 0.43], high: [0.17, 0.19, 0.27], glow: [0.3, 0.3, 0.35], disk: 0, clouds: 2, sky: 0xaab4cc, ground: 0x4c4850, hemi: 1.7, sun: 0xb4bccc, power: 0.9, rain: 0.6, view: 0.82 },
  storm: { fog: 0x2e3346, horizon: [0.18, 0.2, 0.28], low: [0.22, 0.23, 0.33], mid: [0.12, 0.13, 0.21], high: [0.04, 0.05, 0.1], glow: [0.15, 0.15, 0.25], disk: 0, clouds: 2, sky: 0x8090b4, ground: 0x34303c, hemi: 1.35, sun: 0x8890b0, power: 0.6, rain: 1, view: 0.72 },
  overcast: { fog: 0x78818a, horizon: [0.58, 0.62, 0.65], low: [0.62, 0.66, 0.69], mid: [0.38, 0.44, 0.50], high: [0.14, 0.18, 0.25], glow: [0.30, 0.34, 0.38], disk: 0, clouds: 2, sky: 0xb8c2c8, ground: 0x6c6d70, hemi: 1.7, sun: 0xc4c8cc, power: 1.15, rain: 0, view: 0.88 },
  citynight: { fog: 0x302a3a, horizon: [0.43, 0.29, 0.34], low: [0.35, 0.24, 0.35], mid: [0.17, 0.16, 0.28], high: [0.045, 0.06, 0.15], glow: [1, 0.47, 0.2], disk: 0, clouds: 0.45, sky: 0xa98b9c, ground: 0x342d35, hemi: 1.4, sun: 0xff9a55, power: 1.05, rain: 0, view: 0.9 },
  noon: { fog: 0xc8aa78, horizon: [0.88, 0.73, 0.48], low: [0.94, 0.78, 0.5], mid: [0.62, 0.49, 0.34], high: [0.18, 0.25, 0.39], glow: [1, 0.72, 0.34], disk: 1, clouds: 0.35, sky: 0xf1d9a0, ground: 0x9d7445, hemi: 2.15, sun: 0xffd68a, power: 2.7, rain: 0, view: 1.08 },
  desertnight: { fog: 0x241b30, horizon: [0.36, 0.20, 0.28], low: [0.44, 0.24, 0.28], mid: [0.20, 0.12, 0.25], high: [0.04, 0.05, 0.13], glow: [0.8, 0.36, 0.2], disk: 0, clouds: 0.25, sky: 0x80638c, ground: 0x564047, hemi: 1.25, sun: 0xb27a64, power: 0.75, rain: 0, view: 0.92 }
};

export function createEnvironment(scene, world = null) {
  scene.fog = new THREE.Fog(FOG, 80, 300);
  scene.background = new THREE.Color(FOG);
  const hemi = new THREE.HemisphereLight(0xc9b8ff, 0x9a6a60, 1.9); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffb47a, 2.3); sun.position.set(SUN[0], SUN[1], SUN[2]); scene.add(sun);
  const sunDir = new THREE.Vector3(SUN[0], SUN[1] * 0.45, SUN[2]);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 14), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: sunDir }, cHorizon: { value: new THREE.Vector3() }, cLow: { value: new THREE.Vector3() }, cMid: { value: new THREE.Vector3() }, cHigh: { value: new THREE.Vector3() }, cGlow: { value: new THREE.Vector3() }, disk: { value: 1 }, clouds: { value: 1 } },
    vertexShader: 'varying vec3 dir; void main(){ dir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKY
  }));
  sky.renderOrder = 10; sky.frustumCulled = false; scene.add(sky);            // zuletzt zeichnen: spart Füllrate

  const river = !!(world && world.city && world.city !== 'neonbay');   // Flüsse und Seen anderer Städte: blau statt rosa
  const uniforms = { cDeep: { value: new THREE.Vector3(...(river ? [0.04, 0.27, 0.50] : [0.07, 0.24, 0.36])) }, cEdge: { value: new THREE.Vector3(...(river ? [0.46, 0.68, 0.86] : [0.80, 0.45, 0.55])) }, glint: { value: river ? 0.5 : 1.2 }, time: { value: 0 }, sun: { value: sunDir }, near: { value: 80 }, far: { value: 300 }, fogColor: { value: new THREE.Vector3((FOG >> 16 & 255) / 255, (FOG >> 8 & 255) / 255, (FOG & 255) / 255) } };   // Bildschirmfarbe, ohne Umrechnung
  const waterMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: /* glsl */`
      uniform float time, near, far; uniform vec3 sun, fogColor, cDeep, cEdge; uniform float glint; varying vec3 w;
      void main() {
        vec2 p = w.xz;
        float a = sin(p.x * 0.31 + time * 0.9) + sin(p.y * 0.47 - time * 1.1) + sin((p.x + p.y) * 0.17 + time * 0.6);
        float b = sin(p.x * 1.3 - time * 1.7 + a) * sin(p.y * 1.1 + time * 1.3 + a);
        vec3 view = normalize(w - cameraPosition);
        vec3 n = normalize(vec3(0.05 * b + 0.03 * a, 1.0, 0.04 * b - 0.02 * a));
        vec3 r = reflect(view, n);
        float f = pow(1.0 - max(-view.y, 0.0), 3.0);
        vec3 c = mix(cDeep, cEdge, f);
        c += vec3(1.0, 0.62, 0.30) * pow(max(dot(r, normalize(sun)), 0.0), 60.0) * glint;
        c += vec3(0.10, 0.07, 0.09) * smoothstep(0.55, 1.0, b);
        float d = length(w - cameraPosition);
        gl_FragColor = vec4(mix(c, fogColor, smoothstep(near * 1.5, far * 1.5, d)), 1.0);
      }`
  });
  const plane = (x0, z0, x1, z1, y = -0.7) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), waterMat); m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); scene.add(m); return m; };
  // zwei Flächen: offenes Meer und Hafenbecken
  let sea = null, basin = null;
  const waterMeshes = [];
  if (!world || !world.city || world.city === 'neonbay') {
    sea = plane(-760, MAP.seaZ, MAP.harbourX, 900);
    basin = plane(MAP.harbourX, MAP.harbourZ, 760, 900);
  } else {
    for (const w of world.water) waterMeshes.push(plane(w.x0, w.z0, w.x1, w.z1, 0.045));
    sea = waterMeshes[0] || null; basin = waterMeshes[1] || null;
  }
  // Regen: kurze Striche in einem Würfel um die Kamera (stumm, nur sichtbar)
  const DROPS = 700, rainPos = new Float32Array(DROPS * 6), drops = Array.from({ length: DROPS }, () => [Math.random() * 40 - 20, Math.random() * 18, Math.random() * 40 - 20]);
  const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xbfd0ee, transparent: true, opacity: 0.35, depthWrite: false })); rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 12; scene.add(rain);
  let T = THEMES.evening, flash = 0;
  function setTheme(name) {
    T = THEMES[name] || THEMES.evening;
    const u = sky.material.uniforms; u.cHorizon.value.set(...T.horizon); u.cLow.value.set(...T.low); u.cMid.value.set(...T.mid); u.cHigh.value.set(...T.high); u.cGlow.value.set(...T.glow); u.disk.value = T.disk; u.clouds.value = T.clouds;
    scene.fog.color.setHex(T.fog); scene.background.setHex(T.fog);
    uniforms.fogColor.value.set((T.fog >> 16 & 255) / 255, (T.fog >> 8 & 255) / 255, (T.fog & 255) / 255);
    hemi.color.setHex(T.sky); hemi.groundColor.setHex(T.ground); hemi.intensity = T.hemi; sun.color.setHex(T.sun); sun.intensity = T.power;
  }
  setTheme(world?.map?.theme || 'evening');
  return {
    sky, sea, basin, waterMeshes, setTheme,
    flash() { flash = 0.45; },
    update(camera, time, view, dt = 0, fine = true) {
      view *= T.view;
      if (flash > 0) { flash -= dt; hemi.intensity = T.hemi + (flash > 0.3 || (flash < 0.18 && flash > 0.08) ? 3.5 : 0); }
      rain.visible = T.rain > 0;
      if (rain.visible) {
        const n = Math.floor(DROPS * T.rain * (fine ? 1 : 0.45)), wind = T.rain > 0.8 ? 5 : 1.5;
        for (let i = 0; i < n; i++) { const d = drops[i]; d[1] -= dt * (22 + (i % 5)); d[0] += dt * wind; if (d[1] < 0) d[1] += 18; if (d[0] > 20) d[0] -= 40; const x = camera.position.x + d[0], y = d[1], z = camera.position.z + d[2]; rainPos.set([x, y, z, x - wind * 0.03, y + 0.75, z], i * 6); }
        rainGeo.setDrawRange(0, n * 2); rainGeo.attributes.position.needsUpdate = true;
      }
      sky.position.copy(camera.position);
      uniforms.time.value = time; uniforms.near.value = view * 0.3; uniforms.far.value = view;
      scene.fog.near = view * 0.28; scene.fog.far = view;
    }
  };
}
