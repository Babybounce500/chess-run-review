// Fuhrpark im echten Browser (headless): jedes Modell wird als eigenes Fahrzeug (Einzelnetz) und als Parker (Instanznetz)
// gezeichnet. Bildschirmfotos mit SHOT_DIR=<ordner>:  node tests/fleet-browser-test.mjs
import { harness } from './harness.mjs';
const T = await harness();
const { ok, sleep, until, shot } = T;
const TYPES = ['wacht', 'taxi', 'limo', 'sport', 'hyper', 'super', 'volt', 'aero', 'roadster', 'suv', 'oldie', 'roller', 'bike'];
try {
  const p = await T.open({ width: 1000, height: 560 }, '?test&nosw&city=neonbay');
  await p.click('#btnPlay');
  await until(async () => p.evaluate(() => window.__game.sim().tick > 5), 15000, 'Spiel startet');
  await p.evaluate(() => { window.__test.state().quest = null; });
  for (const type of TYPES) {
    // Eigenes Fahrzeug links, gleicher Typ als Parker rechts daneben; Spieler steht seitlich und schaut quer auf beide
    await p.evaluate((type) => {
      const st = window.__test.state(), c = st.car, s = Math.sin(c.h), k = Math.cos(c.h);
      if (type === 'wacht') delete c.type; else c.type = type;
      c.own = true; delete c.paint; c.vx = c.vz = c.w = 0;
      const ref = { x: c.x, z: c.z, h: c.h };
      c.x = ref.x - s * 3.2; c.z = ref.z - k * 3.2;
      st.parked.length = 0; st.parked.push({ x: ref.x + s * 3.2, z: ref.z + k * 3.2, h: ref.h, vx: 0, vz: 0, w: 0, steer: 0, drift: 0, damage: 0, braking: false, reversing: false, color: 3, type: type === 'wacht' ? undefined : type });
      st.player.vx = st.player.vz = 0;
      window.__test.set({ mode: 'foot', player: { x: ref.x - Math.cos(ref.h) * 7 + s * 9.5, z: ref.z + Math.sin(ref.h) * 7 + k * 9.5, y: 0 }, yaw: ref.h + Math.PI / 2 });
    }, type);
    await sleep(900);
    const st = await p.evaluate(() => { const s = window.__game.sim(); return { type: s.car.type || 'wacht', n: s.parked.length, pt: s.parked[0] && s.parked[0].type }; });
    ok(type + ': eigenes Fahrzeug und Parker gesetzt', st.type === type && st.n === 1 && (st.pt || 'wacht') === type, st);
    await shot(p, 'fleet-' + type);
  }
  // Ausstellungsraum: alle Modelle (Einzelnetze mit Fahrer) auf einer eigenen Leinwand, vorn und hinten, damit man sie genau ansehen kann
  const groups = [['wacht', 'taxi', 'limo', 'sport'], ['hyper', 'super', 'volt', 'aero'], ['roadster', 'suv', 'oldie', 'kompakt'], ['roller', 'bike', 'buggy', 'van']];
  for (let g = 0; g < groups.length; g++) for (const view of ['vorn', 'hinten']) {
    await p.evaluate(async (types, view) => {
      const THREE = await import('/vendor/three.module.js'), M = await import('/src/vehiclemodels.js');
      let cv = document.getElementById('__room'); if (!cv) { cv = document.createElement('canvas'); cv.id = '__room'; cv.width = 1000; cv.height = 560; cv.style.cssText = 'position:fixed;left:0;top:0;width:1000px;height:560px;z-index:99999'; document.body.appendChild(cv); }
      const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); r.setSize(1000, 560, false); r.setClearColor(0x6a5a86);
      const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xfff0e0, 0x554466, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 1.4); d.position.set(6, 10, 8); sc.add(d);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ color: 0x3a3447 })); floor.rotation.x = -Math.PI / 2; sc.add(floor);
      types.forEach((t, i) => { const h = M.heroCar(t, M.PAINT_DEFAULT[t] || '#d6455c'); h.group.position.set((i - (types.length - 1) / 2) * 5.2, 0, 0); h.group.rotation.y = view === 'vorn' ? 0.55 : Math.PI + 0.55; sc.add(h.group); });
      const cam = new THREE.PerspectiveCamera(40, 1000 / 560, 0.1, 100); cam.position.set(0, 5.5, view === 'vorn' ? 15 : -15); cam.lookAt(0, 0.8, 0); r.render(sc, cam); r.dispose();
    }, groups[g], view);
    await shot(p, 'raum-' + (g + 1) + '-' + view);
    await p.evaluate(() => { const c = document.getElementById('__room'); if (c) c.remove(); });
  }
  const bad = p.errors.filter((e) => !/favicon/.test(e));
  ok('keine Fehler im Browser (Konsole, Seite)', bad.length === 0, bad.slice(0, 3));
  // Kaufen im Autohaus, dann wählen und fahren (echte Oberfläche)
  const shops = await p.evaluate(() => window.__test.shops());
  const dealer = shops.find((s) => s.id === 'nb-autohaus');
  ok('Autohaus in Neon Bay vorhanden', !!dealer, shops.map((s) => s.id));
  if (dealer) {
    await p.evaluate((s) => { window.__test.state().mode = 'foot'; window.__test.set({ mode: 'foot', player: { x: s.x, z: s.z, vx: 0, vz: 0 } }); window.__test.story({ money: 5000 }); }, dealer);
    await sleep(500);
    await p.keyboard.press('KeyE');
    const open = await until(async () => p.evaluate(() => document.querySelector('#panelBody') && document.querySelector('#panelBody').textContent.includes('Flitzer')), 5000, 'Autohaus-Panel');
    ok('Autohaus-Panel zeigt Fahrzeuge mit Preis', !!open);
    await shot(p, 'autohaus-panel');
    const rows = await p.evaluate(() => [...document.querySelectorAll('#panelBody .row')].map((r) => r.textContent));
    ok('Roller kostet 2000 und ist kaufbar', rows.some((r) => /Flitzer/.test(r) && /2000 Geld/.test(r)), rows);
    ok('Hypersportwagen steht nicht im Neon-Bay-Autohaus, E-Auto schon', !rows.some((r) => /Vandal/.test(r)) && rows.some((r) => /Voltix/.test(r)), rows);
    await p.evaluate(() => { const b = [...document.querySelectorAll('#panelBody .row')].find((r) => /Flitzer/.test(r.textContent)).querySelector('button'); b.click(); });
    await sleep(400);
    const bought = await p.evaluate(() => { const s = window.__test.state().story; return { owned: s.owned, money: s.money }; });
    ok('Kauf über die Oberfläche: Roller im Besitz, 2000 Geld weniger', bought.owned.includes('roller') && bought.money === 3000, bought);
    await p.evaluate(() => [...document.querySelectorAll('#panelBody button')].find((b) => /verlassen/.test(b.textContent)).click());
    await sleep(300);
    const garage = await p.evaluate(() => { const g = window.__game.shell(); return g; });
    ok('Shell erreichbar nach dem Kauf', !!garage);
  }
} catch (e) { T.abort(e); }
await T.done();
