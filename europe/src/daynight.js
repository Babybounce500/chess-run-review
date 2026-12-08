// Tag und Nacht: Uhrzeit-Regler, Sonnenstand, Himmel, Nebel, Mond und Sterne; liefert night (0..1) für Fenster, Laternen und Rheinturm.
export function createDayNight({ THREE, scene, sun, hemi, sky, MATS, onTime }) {
  const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search);
  const st = { hours: 12, night: 0, day: 1, dusk: 0, running: false };
  { const p = parseFloat(params.get('time')), s = parseFloat(localStorage.getItem('eu-time')); st.hours = Number.isFinite(p) ? p : Number.isFinite(s) ? s : 12; }
  const moonLight = new THREE.DirectionalLight(0x9fb4ff, 0); scene.add(moonLight, moonLight.target);
  // Sterne und Mond hängen am Himmel (der folgt der Kamera)
  const starGeo = new THREE.BufferGeometry(), sp = []; let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1800; i++) { const u = r() * Math.PI * 2, v = 0.06 + r() * 0.94, c = Math.sqrt(1 - v * v); sp.push(Math.cos(u) * c * 3200, v * 3200, Math.sin(u) * c * 3200); }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  stars.frustumCulled = false; stars.renderOrder = -9; sky.add(stars);
  const mc = document.createElement('canvas'); mc.width = mc.height = 128; { const x = mc.getContext('2d'), g = x.createRadialGradient(64, 64, 20, 64, 64, 64); g.addColorStop(0, 'rgba(255,250,230,0.9)'); g.addColorStop(0.45, 'rgba(255,250,230,0.25)'); g.addColorStop(1, 'rgba(255,250,230,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.fillStyle = '#fbf6e4'; x.beginPath(); x.arc(64, 64, 22, 0, 7); x.fill(); x.fillStyle = 'rgba(180,170,150,.35)'; for (const [a, b, c] of [[56, 58, 6], [72, 70, 4], [62, 74, 3]]) { x.beginPath(); x.arc(a, b, c, 0, 7); x.fill(); } }
  const moonTex = new THREE.CanvasTexture(mc); moonTex.colorSpace = THREE.SRGBColorSpace;
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, transparent: true, depthWrite: false, fog: false, opacity: 0 })); moon.scale.set(420, 420, 1); moon.renderOrder = -8; sky.add(moon);
  const C = (h) => new THREE.Color(h), mix = (a, b, t) => a.clone().lerp(b, t);
  const SKY = { dayTop: C(0x5f98d6), dayHor: C(0xc2d8ec), duskTop: C(0x3d4f86), duskHor: C(0xf2a06a), nightTop: C(0x040817), nightHor: C(0x16203a) };
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function apply() {
    const h = ((st.hours % 24) + 24) % 24, ang = (h - 6.25) / 13.5 * Math.PI, e = h > 6.25 && h < 19.75 ? Math.sin(ang) : -Math.sin(Math.min(1, Math.abs(h < 6.25 ? h + 24 - 19.75 : h - 19.75) / 10.5) * Math.PI / 2) * 0.6;
    st.day = smooth(-0.1, 0.28, e); st.night = 1 - smooth(-0.22, 0.06, e); st.dusk = Math.max(0, 1 - Math.abs(e - 0.02) / 0.22) * (1 - st.night * 0.6);
    const az = (h - 12) / 12 * Math.PI, dir = new THREE.Vector3(Math.sin(az) * Math.cos(Math.max(0.05, e)), Math.max(0.05, e), -Math.cos(az) * Math.cos(Math.max(0.05, e))).normalize();
    sun.position.copy(sun.target.position).addScaledVector(dir, 700); sun.intensity = 2.1 * st.day; sun.color.copy(mix(C(0xffe2bd), C(0xff8a4a), st.dusk));
    moonLight.position.copy(dir).multiplyScalar(-700).setY(500); moonLight.intensity = 0.5 * st.night;
    hemi.intensity = 0.32 + 0.93 * st.day; hemi.color.copy(mix(C(0x5a6ea8), C(0xdfe9f7), st.day)); hemi.groundColor.copy(mix(C(0x1c1a26), C(0x6a6470), st.day));
    let top = mix(SKY.nightTop, SKY.dayTop, st.day), hor = mix(SKY.nightHor, SKY.dayHor, st.day); top = mix(top, SKY.duskTop, st.dusk * 0.6); hor = mix(hor, SKY.duskHor, st.dusk * 0.75);
    sky.material.uniforms.top.value.copy(top); sky.material.uniforms.hor.value.copy(hor); scene.fog.color.copy(hor); scene.background.copy(hor);
    stars.material.opacity = st.night * 0.95; moon.material.opacity = st.night; moon.position.copy(dir).multiplyScalar(-2900).setY(900 + 500 * st.night);
    // Fenster, Kanzel, Laternen: Leuchtstärke an allen geteilten Materialien
    for (const m of MATS.values()) { if (m.emissiveMap) m.emissiveIntensity = st.night * (m.userData.nk || 1); else if (m.userData.glow) m.emissiveIntensity = st.night * m.userData.glow; if (m.userData.night) { m.visible = st.night > 0.03; if ('opacity' in m) m.opacity = st.night * m.userData.night; } }
    const hh = Math.floor(h), mm = Math.floor((h - hh) * 60), icon = st.night > 0.6 ? '🌙' : st.dusk > 0.4 ? '🌇' : '☀️';
    const b = $('timebtn'); if (b) b.innerHTML = icon + ' ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
    const sl = $('timeslider'); if (sl && document.activeElement !== sl) sl.value = h;
    if (onTime) onTime(st);
  }
  function set(h, save = true) { st.hours = ((h % 24) + 24) % 24; if (save) try { localStorage.setItem('eu-time', st.hours.toFixed(2)); } catch (e) {} apply(); }
  // Bedienung: Knopf mit Uhrzeit, kleines Fenster mit Regler und Schnellwahl, Taste T schaltet Tag/Nacht
  const ui = document.createElement('div');
  ui.innerHTML = `<button id="timebtn" title="Tageszeit (T)">☀️ 12:00</button>
  <div id="timepanel" hidden><div class="tp-head"><b>Tageszeit</b><button id="timeclose">✕</button></div>
  <input id="timeslider" type="range" min="0" max="23.99" step="0.05">
  <div class="tp-pre"><button data-h="7">🌅 Morgen</button><button data-h="12">☀️ Mittag</button><button data-h="19.6">🌇 Abend</button><button data-h="21.2">🌆 Blaue Stunde</button><button data-h="23">🌃 Nacht</button></div>
  <label class="tp-run"><input id="timerun" type="checkbox"> Uhr läuft (1 Minute = 1 Stunde)</label></div>`;
  document.body.append(...ui.children);
  const panel = $('timepanel');
  $('timebtn').addEventListener('click', () => { panel.hidden = !panel.hidden; });
  $('timeclose').addEventListener('click', () => (panel.hidden = true));
  $('timeslider').addEventListener('input', (e) => set(+e.target.value));
  for (const b of panel.querySelectorAll('[data-h]')) b.addEventListener('click', () => set(+b.dataset.h));
  $('timerun').addEventListener('change', (e) => (st.running = e.target.checked));
  panel.addEventListener('pointerdown', (e) => e.stopPropagation()); panel.addEventListener('keydown', (e) => e.stopPropagation());
  addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT' && e.target.type !== 'range' && e.target.type !== 'checkbox') return; if (e.code === 'KeyT') set(st.night > 0.5 ? 12 : 22.5); });
  let acc = 0;
  function update(dt) { if (st.running) { st.hours = (st.hours + dt / 60) % 24; if ((acc += dt) > 0.25) { acc = 0; apply(); } } }
  apply();
  return { st, set, update, apply };
}
