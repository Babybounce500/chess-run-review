// RHEINFUNK – Spielbereich der Europe Edition (?spiel): zu Fuß, Funk, Aufträge, Story-Missionen, Kladde, Stadtgedächtnis.
// Nutzt die echten Straßen (nav.json), Sehenswürdigkeiten und Gebäude (Kollision) der Karte. Figuren und Firmen sind erfunden.
import { createWalker } from './walker.js';
import { drawPortrait } from '../nb/portraits.js';
import { randomLook } from '../nb/crowd.js';   // Aussehen der Fahrgäste wie die Passanten in Neon Bay   // Porträts aus Neon Bay
const face = (who) => (CHARS[who] && CHARS[who].look ? '<canvas class="pt" width="112" height="112" data-who="' + who + '"></canvas>' : '');
const paint = (box) => box.querySelectorAll('canvas.pt').forEach((cv) => drawPortrait(cv, cv.dataset.who));
import { CHARS, NPCS, MISSIONS, PERSONAS, FUNK_CALLS, STORY, SIDE, JOB_KINDS } from './content.js';
import { heroCar } from '../nb/vehiclemodels.js';

export async function createGame(ctx) {
  const { THREE, scene, camera, car, keys, blocked, surfaceAt, streetAt, D, city, SIGHTS, navi, dn, toast, getV, stick, tours } = ctx;
  const $ = (id) => document.getElementById(id), now = () => performance.now() / 1000;
  let rs = 99; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(Math.random() * a.length)];

  /* ---------- Straßennetz aus nav.json: Namen, Klassen, Ecken, Nähe ---------- */
  const N = await (await fetch(`data/${city}/nav.json`)).json();
  const ways = N.w.map((w) => { const p = []; for (let i = 2; i + 2 < w.length; i += 3) p.push([w[i], w[i + 1]]); return { n: w[0], c: w[1], p }; });
  const byName = new Map(), clsOf = new Map();
  ways.forEach((w, i) => { if (w.n < 0) return; const nm = N.names[w.n]; (byName.get(nm) || byName.set(nm, []).get(nm)).push(i); clsOf.set(nm, Math.min(clsOf.get(nm) ?? 9, w.c)); });
  const CELL = 80, grid = new Map(); ways.forEach((w, i) => { if (w.n < 0) return; for (const q of w.p) { const k = Math.floor(q[0] / CELL) + ',' + Math.floor(q[1] / CELL); const a = grid.get(k) || grid.set(k, new Set()).get(k); a.add(i); } });
  function namesNear(x, z, r, maxCls = 9) { const out = new Set(), R = Math.ceil(r / CELL); for (let gx = -R; gx <= R; gx++) for (let gz = -R; gz <= R; gz++) for (const i of grid.get((Math.floor(x / CELL) + gx) + ',' + (Math.floor(z / CELL) + gz)) || []) { const w = ways[i]; if (w.c > maxCls) continue; if (w.p.some((q) => Math.hypot(q[0] - x, q[1] - z) < r)) out.add(N.names[w.n]); } return [...out]; }
  const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)); return [Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz), a[0] + t * dx, a[1] + t * dz]; };
  function nearestOnStreet(name, x, z) { let best = null; for (const i of byName.get(name) || []) { const p = ways[i].p; for (let k = 1; k < p.length; k++) { const [d, px, pz] = segDist(x, z, p[k - 1], p[k]); if (!best || d < best.d) best = { d, x: px, z: pz }; } } return best; }
  // Ecken: Knoten, an denen zwei verschieden benannte Straßen zusammenkommen
  const nodeNames = new Map(); ways.forEach((w) => { if (w.n < 0 || w.c > 3) return; for (const q of w.p) { const k = Math.round(q[0]) + ',' + Math.round(q[1]); const e = nodeNames.get(k) || nodeNames.set(k, { x: q[0], z: q[1], n: new Set() }).get(k); e.n.add(N.names[w.n]); } });
  const CORNERS = [...nodeNames.values()].filter((e) => e.n.size >= 2).map((e) => ({ x: e.x, z: e.z, n: [...e.n].slice(0, 2) }));
  function corner(a, b) { let best = null; for (const c of CORNERS) if (c.n.includes(a) && c.n.includes(b)) { best = c; break; } if (best) return best; const A = byName.get(a) || [], B = byName.get(b) || []; let bd = 1e9; for (const i of A) for (const q of ways[i].p) for (const j of B) for (const r of ways[j].p) { const d = Math.hypot(q[0] - r[0], q[1] - r[1]); if (d < bd) { bd = d; best = { x: (q[0] + r[0]) / 2, z: (q[1] + r[1]) / 2, n: [a, b] }; } } return best; }
  const sightBy = (name) => SIGHTS.find((g) => g.name === name) || SIGHTS.find((g) => g.name.startsWith(name));
  function resolve(t) {   // Ziel-Anker -> { x, z, label, street? }
    if (!t) return null;
    if (t.corner) { const c = corner(t.corner[0], t.corner[1]); return c && { x: c.x, z: c.z, label: t.corner[0] + ' Ecke ' + t.corner[1] }; }
    if (t.sight) { const g = sightBy(t.sight); if (!g) return null; const r = navi.nearest(g.x, g.z); return { x: r ? r.x : g.x, z: r ? r.z : g.z, label: g.name, sx: g.x, sz: g.z }; }
    if (t.street) { const ref = t.near ? resolve(t.near) : { x: car.x, z: car.z }, p = nearestOnStreet(t.street, ref.x, ref.z); return p && { x: p.x, z: p.z, label: t.street, street: t.street, near: !!t.near }; }
    if (t.xz) return { x: t.xz[0], z: t.xz[1], label: t.label || 'Ziel' };
    return null;
  }

  /* ---------- Spielstand ---------- */
  const KEY = 'eu-rheinfunk-' + city;
  const S = Object.assign({ v: 1, euro: 0, done: [], unlock: [], kladde: [], stamps: [], secrets: [], jobs: 0, intro: false }, (() => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } })());
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  const known = new Set(S.kladde), TOTAL = N.names.length;

  /* ---------- Oberfläche ---------- */
  const css = document.createElement('style'); css.textContent = `
  #rf-hud{position:fixed;left:14px;top:214px;z-index:30;display:flex;flex-direction:column;gap:6px;font:600 13px system-ui,sans-serif;color:#fff;pointer-events:none}
  #rf-top{display:flex;gap:6px;flex-wrap:wrap}#rf-top span{background:rgba(20,22,34,.78);padding:5px 9px;border-radius:9px}
  #rf-top b{background:#c9a227;color:#1b1608;padding:5px 9px;border-radius:9px;letter-spacing:.06em}
  #rf-obj{background:rgba(20,22,34,.85);border-left:4px solid #c9a227;padding:7px 10px;border-radius:9px;max-width:340px;line-height:1.35}#rf-obj:empty{display:none}
  #rf-obj em{color:#ffd76a;font-style:normal}
  @media (max-width:700px){#rf-hud{top:228px;left:10px;max-width:calc(100vw - 76px)}#rf-obj{max-width:calc(100vw - 84px)}}
  #rf-funk{position:fixed;left:50%;bottom:118px;transform:translateX(-50%);z-index:40;display:flex;gap:10px;align-items:flex-start;background:rgba(18,20,30,.9);color:#fff;border-radius:14px;padding:10px 14px;max-width:min(620px,92vw);font:15px system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.35);border-top:3px solid var(--c,#c9a227)}
  #rf-funk i{font-style:normal;font-size:28px;line-height:1}#rf-funk b{display:block;font-size:12px;color:var(--c,#c9a227);letter-spacing:.04em;text-transform:uppercase}#rf-funk p{margin:2px 0 0}
  #rf-funk small{display:block;margin-top:6px;color:#ffd76a;font-weight:700}
  #rf-funk[hidden]{display:none}
  @media (pointer:coarse) and (orientation:portrait){#rf-stam{bottom:192px}}
  #rf-card{position:fixed;inset:0;z-index:60;display:flex;align-items:flex-end;justify-content:center;padding-bottom:9vh;background:linear-gradient(transparent 40%,rgba(0,0,0,.55))}
  #rf-card>div{background:#fbf7ee;color:#221c14;border-radius:16px;max-width:min(640px,94vw);width:100%;padding:16px 18px;font:16px/1.45 system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.45);border-top:6px solid var(--c,#c9a227)}
  #rf-card canvas.pt{float:left;width:84px;height:84px;border-radius:14px;margin:0 14px 6px 0;box-shadow:0 3px 10px rgba(0,0,0,.3)}#rf-card .who{display:flex;align-items:center;gap:10px;font-weight:800;color:var(--c,#c9a227);text-transform:uppercase;font-size:13px;letter-spacing:.05em}#rf-card .who i{font-style:normal;font-size:30px}
  #rf-card p{margin:8px 0 10px;font-size:17px}#rf-card .go{float:right;color:#8a7a5a;font-size:12px}
  #rf-card .opts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px}#rf-card .opts button{font:600 15px system-ui;color:#221c14;padding:10px;border-radius:10px;border:2px solid #d8ccb0;background:#fff;cursor:pointer;text-align:left}#rf-card .opts button:hover{border-color:#c9a227;background:#fff8e2}
  #rf-card h2{margin:0 0 6px;font-size:26px;letter-spacing:.08em}
  #rf-hint{position:fixed;left:50%;bottom:76px;transform:translateX(-50%);z-index:35;background:rgba(18,20,30,.85);color:#fff;font:700 14px system-ui;padding:7px 14px;border-radius:20px;pointer-events:none}#rf-hint:empty{display:none}
  #rf-hint kbd{background:#c9a227;color:#1b1608;border-radius:5px;padding:1px 7px;margin-right:6px}
  #rf-stam{position:fixed;left:50%;bottom:58px;transform:translateX(-50%);width:120px;height:6px;border-radius:4px;background:rgba(0,0,0,.4);z-index:35;overflow:hidden}#rf-stam i{display:block;height:100%;background:#7bd389}
  #rf-kl{position:fixed;inset:0;z-index:70;background:rgba(14,14,20,.92);display:flex;gap:18px;align-items:center;justify-content:center;color:#f3ead6;font:14px system-ui}
  #rf-kl canvas{background:#1d1c22;border-radius:12px;max-height:88vh;max-width:62vw}#rf-kl aside{max-width:300px}#rf-kl h3{margin:0 0 6px;font-size:22px;color:#e8c35a}#rf-kl li{margin:2px 0}
  #rf-act{position:fixed;right:16px;bottom:170px;z-index:36;width:74px;height:74px;border-radius:50%;border:0;background:#c9a227;color:#1b1608;font:800 15px system-ui;box-shadow:0 4px 14px rgba(0,0,0,.4)}
  @media not (pointer:coarse){#rf-act{display:none}}
  @media (pointer:coarse){#rf-act{right:calc(16px + env(safe-area-inset-right,0px));bottom:calc(214px + env(safe-area-inset-bottom,0px));width:66px;height:66px}#rf-hint{bottom:240px}}
  @media (pointer:coarse) and (max-height:500px){#rf-act{right:calc(124px + env(safe-area-inset-right,0px));bottom:calc(166px + env(safe-area-inset-bottom,0px));width:60px;height:60px}}
  html.rf-nonavi #navbtn,html.rf-nonavi #navcard{display:none!important}
  @media (max-width:700px){#rf-kl{flex-direction:column;justify-content:flex-start;overflow:auto;padding:12px;gap:10px}#rf-kl canvas{max-width:92vw;max-height:40vh}#rf-kl aside{max-width:92vw;font-size:13px}#rf-kl aside ul{columns:2;margin:4px 0;padding-left:18px}#rf-kl aside p{margin:6px 0}}
  /* Querformat am Handy: Spielanzeige oben mittig, E-Knopf neben den Fahrknöpfen, Dialoge kompakt */
  @media (max-height:500px){#rf-hud{top:40px;left:50%;transform:translateX(-50%);max-width:46vw;align-items:center}#rf-top{justify-content:center}#rf-top span,#rf-top b{padding:3px 7px;font-size:12px}#rf-obj{padding:5px 8px;font-size:12px;max-width:46vw}
    #rf-hint{bottom:96px!important}#rf-funk{bottom:auto;top:130px;font-size:13px;padding:7px 10px}#rf-funk i{font-size:22px}
    #rf-card{padding-bottom:2vh}#rf-card>div{max-height:94vh;overflow:auto;padding:10px 14px}#rf-card canvas.pt{width:56px;height:56px}#rf-card p{font-size:14px;margin:4px 0 6px}#rf-card .opts{gap:6px}#rf-card .opts button{padding:8px 10px;font-size:13px;min-height:42px}
    #rf-kl{flex-direction:row;padding:8px}#rf-kl canvas{max-height:90vh;max-width:50vw}#rf-kl aside{font-size:12px;max-height:90vh;overflow:auto}}
  `; document.head.append(css);
  const ui = document.createElement('div'); ui.innerHTML = `<div id="rf-hud"><div id="rf-top"><b>📻 RHEINFUNK</b><span id="rf-euro"></span><span id="rf-kladde" title="Kladde (J)"></span><span id="rf-stamps" title="Stadtgedächtnis"></span></div><div id="rf-obj"></div></div>
  <div id="rf-funk" hidden><i></i><div><b></b><p></p><small hidden></small></div></div><div id="rf-hint"></div><div id="rf-stam" hidden><i></i></div><button id="rf-act">E</button>`;
  document.body.append(...ui.children);
  const sightsCount = SIGHTS.filter((g) => !g.secret).length;
  function hud() { $('rf-euro').textContent = '💶 ' + S.euro + ' €'; $('rf-kladde').textContent = '📒 Kladde ' + (known.size / TOTAL * 100).toFixed(1).replace('.', ',') + ' %'; $('rf-stamps').textContent = '🏛️ ' + S.stamps.length + '/' + sightsCount + (S.secrets.length ? ' · 🔎 ' + S.secrets.length : ''); }
  const setObj = (html) => { $('rf-obj').innerHTML = html || ''; };
  const fill = (t, v = {}) => String(t).replace(/\{(\w+)\}/g, (m, k) => (v[k] !== undefined ? v[k] : m));

  // Funk: nebenher laufende Sprüche mit Rauschen (Warteschlange)
  const funkQ = []; let funkT = 0, funkCur = null;
  const funk = (lines, v) => { for (const l of [].concat(lines)) funkQ.push({ ...l, t: fill(l.t, v) }); };
  function funkTick(dt) {
    if (funkCur) { funkT -= dt; if (funkT <= 0 && !funkCur.hold) { funkCur = null; $('rf-funk').hidden = true; } }
    if (!funkCur && funkQ.length) { funkCur = funkQ.shift(); const c = CHARS[funkCur.who] || CHARS.fahrgast, el = $('rf-funk'); el.style.setProperty('--c', c.col); el.querySelector('i').textContent = c.icon; el.querySelector('b').textContent = (funkCur.name || c.name) + (funkCur.who === 'daniel' ? '' : ' · Funk'); el.querySelector('p').textContent = funkCur.t; const sm = el.querySelector('small'); sm.hidden = !funkCur.prompt; sm.textContent = funkCur.prompt || ''; el.hidden = false; funkT = Math.max(2.8, funkCur.t.length * 0.06); }
  }
  // Dialogkarte (blockierend): weiter mit E, Leertaste, Enter oder Klick
  let cardOpen = null;
  function card(lines, v) {
    return new Promise((res) => {
      const L = [].concat(lines).filter((l) => !l.if || cond(l.if)); let i = 0; const box = document.createElement('div'); box.id = 'rf-card'; document.body.append(box);
      const show = () => { const l = L[i], c = CHARS[l.who] || CHARS.fahrgast; box.style.setProperty('--c', c.col); box.innerHTML = `<div style="--c:${c.col}">${face(l.who)}<div class="who"><i>${c.icon}</i>${l.name || c.name}</div><p>${fill(l.t, v)}</p><span class="go">weiter: E / Klick</span><div style="clear:both"></div></div>`; paint(box); };
      const next = () => { i++; if (i >= L.length) { box.remove(); cardOpen = null; res(); } else show(); };
      box.addEventListener('pointerdown', (e) => { e.stopPropagation(); next(); }); cardOpen = { next }; show();
    });
  }
  function quiz(q, opts, who = 'trude') {
    return new Promise((res) => {
      const c = CHARS[who], box = document.createElement('div'); box.id = 'rf-card'; document.body.append(box);
      box.innerHTML = `<div style="--c:${c.col}">${face(who)}<div class="who"><i>${c.icon}</i>${c.name}</div><p>${q}</p><div class="opts">${opts.map((o, i) => `<button data-i="${i}">${i + 1} · ${o}</button>`).join('')}</div></div>`; paint(box);
      const done = (i) => { box.remove(); cardOpen = null; res(i); };
      box.querySelectorAll('button').forEach((b) => b.addEventListener('pointerdown', (e) => { e.stopPropagation(); done(+b.dataset.i); }));
      cardOpen = { pick: (i) => i < opts.length && done(i) };
    });
  }
  function choice(q, opts, who = 'trude') { return quiz(q, opts, who); }

  /* ---------- Zu Fuß ---------- */
  const W = createWalker({ THREE, scene, blocked, surfaceAt, look: CHARS.daniel.look });
  let parked = null, camYaw = 0, camPitch = 0.28, camDist = 5.2, dragT = 9, stamina = 1, lastHint = '';
  const onFoot = () => !!parked;
  const canvas = $('gl');
  { let drag = null; canvas.addEventListener('pointerdown', (e) => { if (onFoot()) drag = [e.clientX, e.clientY]; }); addEventListener('pointerup', () => (drag = null));
    addEventListener('pointermove', (e) => { if (!drag || !onFoot()) return; camYaw -= (e.clientX - drag[0]) * 0.006; camPitch = Math.max(-0.1, Math.min(1.1, camPitch + (e.clientY - drag[1]) * 0.004)); drag = [e.clientX, e.clientY]; dragT = 0; });
    addEventListener('wheel', (e) => { if (onFoot()) camDist = Math.max(2.4, Math.min(14, camDist * (1 + e.deltaY * 0.001))); }, { passive: true }); }
  function exitCar() {
    const V = getV(); if (tours && tours.T.active) return toast('Erst die Tour beenden');
    if (V.fly && car.y > 0.3) return toast('Erst landen');
    if (Math.abs(car.v) > 4.5) return toast('Erst anhalten');
    parked = { x: car.x, z: car.z, y: car.y, h: car.h }; const [x, z] = W.exitSpot(car); W.place(x, z, car.h, car.y); W.show(true); camYaw = car.h; car.v = 0; dragT = 9;
  }
  function enterCar() { W.show(false); Object.assign(car, { x: parked.x, z: parked.z, y: parked.y, h: parked.h, v: 0, vy: 0 }); parked = null; }
  function walk(dt) {
    const f = keys.has('KeyW') || keys.has('ArrowUp') || stick.y < -0.35, b = keys.has('KeyS') || keys.has('ArrowDown') || stick.y > 0.35, l = keys.has('KeyA') || keys.has('ArrowLeft') || stick.x < -0.35, r = keys.has('KeyD') || keys.has('ArrowRight') || stick.x > 0.35;
    const wantRun = (keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(stick.x, stick.y) > 0.92) && (f || b || l || r);
    const run = wantRun && stamina > 0.05; stamina = Math.max(0, Math.min(1, stamina + (run ? -dt / 9 : dt / 5)));
    if (cardOpen || paused()) { W.step(dt, {}, camYaw); } else W.step(dt, { f, b, l, r, run, jump: keys.has('Space') }, camYaw);
    // Kamera folgt langsam hinter die Figur, wenn man nicht selbst dreht
    dragT += dt; if (dragT > 1.5 && W.P.v > 0.8) { let d = ((W.P.h - camYaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; camYaw += d * Math.min(1, dt * 1.4); }
    Object.assign(car, { x: W.P.x, z: W.P.z, y: W.P.y, h: W.P.h, v: W.P.v });
    $('rf-stam').hidden = stamina > 0.98; $('rf-stam').firstElementChild.style.width = Math.round(stamina * 100) + '%';
  }
  const camV = new THREE.Vector3(), atV = new THREE.Vector3();
  function cam() {
    if (!onFoot()) return null;
    const P = W.P, hx = P.x, hz = P.z, hy = P.y + 1.6; let d = camDist;
    // Kamera nie in Wänden: Strahl vom Kopf nach hinten prüfen und verkürzen (in engen Gassen rückt sie heran)
    const dx = -Math.sin(camYaw) * Math.cos(camPitch), dz = -Math.cos(camYaw) * Math.cos(camPitch), dy = Math.sin(camPitch);
    for (let s = 0.6; s <= camDist; s += 0.3) if (blocked(hx + dx * s, hz + dz * s, hy + dy * s - 0.4)) { d = Math.max(1.1, s - 0.45); break; }
    camV.set(hx + dx * d, hy + dy * d + 0.25, hz + dz * d); atV.set(hx + Math.sin(camYaw) * 1.2, hy - 0.1, hz + Math.cos(camYaw) * 1.2);
    return { want: camV, at: atV, k: 9 };
  }

  /* ---------- Figuren in der Stadt und Infotafeln (werden gesetzt, sobald die Kacheln da sind) ---------- */
  function sidewalkSpot(x, z, rMin = 5, rMax = 16) {
    for (let r = rMin; r <= rMax; r += 1.5) for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2 + r, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (blocked(px, pz, 0) || blocked(px + 0.6, pz, 0) || blocked(px, pz + 0.6, 0)) continue; const n = navi.nearest(px, pz, false); if (n && n.d > 4.5 && n.d < 14) return [px, pz]; }
    return null;
  }
  const label = (text, col) => { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); x.font = 'bold 40px system-ui'; const w = Math.min(500, x.measureText(text).width + 40); x.fillStyle = 'rgba(18,20,30,.85)'; x.beginPath(); x.roundRect((512 - w) / 2, 14, w, 64, 32); x.fill(); x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 47); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, transparent: true })); s.scale.set(3.6, 0.68, 1); return s; };
  const people = NPCS.map((n) => ({ ...n, placed: false, w: null }));
  const signs = SIGHTS.filter((g) => !g.secret).map((g) => ({ g, placed: false, mesh: null, x: 0, z: 0 }));
  const SIGNMAT = [new THREE.MeshLambertMaterial({ color: 0x2b2f3a }), new THREE.MeshLambertMaterial({ color: 0x1f5c8a }), new THREE.MeshLambertMaterial({ color: 0xf3ead6 })];
  function placeThings() {
    for (const n of people) { if (n.placed) continue; const a = resolve(n.at); if (!a) { n.placed = true; continue; } if (Math.hypot(a.x - car.x, a.z - car.z) > 320) continue; const sp = sidewalkSpot(a.sx ?? a.x, a.sz ?? a.z, 4, 22); if (!sp) continue;
      const w = createWalker({ THREE, scene, blocked, surfaceAt, look: CHARS[n.id].look }); w.place(sp[0], sp[1], 0); w.show(true); w.step(0.016, {}, 0); const lb = label(CHARS[n.id].name, CHARS[n.id].col); lb.position.set(0, 2.25, 0); w.group.add(lb); const bang = label('❗ Auftrag', '#ffc83a'); bang.position.set(0, 2.85, 0); bang.visible = false; w.group.add(bang); n.bang = bang; n.w = w; n.placed = true; }
    for (const s of signs) { if (s.placed || Math.hypot(s.g.x - car.x, s.g.z - car.z) > 300) continue; const sp = sidewalkSpot(s.g.x, s.g.z, 3, 26); if (!sp) { s.placed = true; continue; }
      const g = new THREE.Group(); const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.3, 0.1), SIGNMAT[0]); post.position.y = 0.65; const board = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.06), SIGNMAT[1]); board.position.y = 1.45; const face = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.48), SIGNMAT[2]); face.position.set(0, 1.45, 0.035); g.add(post, board, face);
      g.position.set(sp[0], 0, sp[1]); g.rotation.y = Math.atan2(s.g.x - sp[0], s.g.z - sp[1]) + Math.PI; scene.add(g); s.mesh = g; s.x = sp[0]; s.z = sp[1]; s.placed = true; }
  }

  /* ---------- Kladde: jede befahrene Straße wird notiert ---------- */
  const trail = []; let kladdeT = 0, newStreak = [];
  function kladdeTick(dt) {
    if ((kladdeT += dt) < 0.4) return; kladdeT = 0; if (Math.abs(car.v) < 1.5) return;
    const n = streetAt(car.x, car.z); if (!n) return;
    if (!trail.length || trail[trail.length - 1].n !== n) trail.push({ n, c: clsOf.get(n) ?? 9, t: now() }); if (trail.length > 60) trail.shift();
    if (!known.has(n)) { known.add(n); S.kladde.push(n); newStreak.push(n); save(); hud(); if (newStreak.length === 1) setTimeout(() => { if (newStreak.length) { toast('📒 Neu in der Kladde: ' + newStreak.slice(-2).join(', ') + (newStreak.length > 2 ? ' (+' + (newStreak.length - 2) + ')' : '')); newStreak = []; } }, 1800); if (job) job.newStreets++; }
  }
  function kladdeView() {
    if ($('rf-kl')) { $('rf-kl').remove(); return; }
    const el = document.createElement('div'); el.id = 'rf-kl'; const H = D.half, size = 900, k = size / (2 * H), cv = document.createElement('canvas'); cv.width = cv.height = size; const x = cv.getContext('2d');
    for (const pass of [0, 1]) for (const w of ways) { if (w.n < 0) continue; const kn = known.has(N.names[w.n]); if (pass === 0 ? kn : !kn) continue; x.strokeStyle = kn ? '#e8c35a' : 'rgba(150,150,165,.35)'; x.lineWidth = kn ? (w.c <= 1 ? 3 : 2) : (w.c <= 1 ? 1.4 : 0.7); x.beginPath(); w.p.forEach((q, i) => (i ? x.lineTo : x.moveTo).call(x, (q[0] + H) * k, (q[1] + H) * k)); x.stroke(); }
    x.fillStyle = '#ff4d4d'; x.beginPath(); x.arc((car.x + H) * k, (car.z + H) * k, 6, 0, 7); x.fill();
    const pct = (known.size / TOTAL * 100).toFixed(1).replace('.', ','), stufe = known.size / TOTAL < 0.1 ? 'Neu im Funk' : known.size / TOTAL < 0.25 ? 'Kennt die Ecken' : known.size / TOTAL < 0.5 ? 'Taxischein' : known.size / TOTAL < 0.75 ? 'Funkurgestein' : 'Wandelnde Kladde';
    const nev = [...byName.keys()].filter((n) => !known.has(n) && (clsOf.get(n) ?? 9) <= 1).slice(0, 8);
    el.innerHTML = `<aside><h3>📒 Daniels Kladde</h3><p><b>${known.size}</b> von ${TOTAL} Straßen · <b>${pct} %</b><br>Ortskunde: <b>${stufe}</b></p><p>Zuletzt neu:</p><ul>${S.kladde.slice(-8).reverse().map((n) => '<li>' + n + '</li>').join('') || '<li>noch nichts – fahr los!</li>'}</ul><p>Noch nie gefahren (Hauptstraßen):</p><ul>${nev.map((n) => '<li>' + n + '</li>').join('')}</ul><p style="opacity:.7">J oder Klick schließt</p></aside>`;
    el.prepend(cv); el.addEventListener('pointerdown', (e) => { e.stopPropagation(); el.remove(); }); document.body.append(el);
  }

  /* ---------- Bedingungen und Werte ---------- */
  let M = null;   // laufende Mission
  const val = (v) => (typeof v !== 'string' ? v : v[0] === '$' ? (M ? M.vars[v.slice(1)] : 0) : v === '@speed' ? Math.abs(car.v) : v === '@hour' ? dn.st.hours : v);
  function cond(c) { if (!c) return true; if (c.all) return c.all.every(cond); if (c.any) return c.any.some(cond); for (const [op, f] of [['lt', (a, b) => a < b], ['gt', (a, b) => a > b], ['gte', (a, b) => a >= b], ['lte', (a, b) => a <= b], ['eq', (a, b) => a === b]]) if (c[op]) return f(val(c[op][0]), val(c[op][1])); return true; }
  // Warten auf eine Bedingung im Bildtakt
  const waits = []; const until = (f) => new Promise((res) => waits.push({ f, res }));
  const sleep = (s) => { const t = now() + s; return until(() => now() >= t); };
  let talkedTo = null;

  /* ---------- Missions-Engine ---------- */
  async function runMission(def) {
    M = { def, vars: { ...(def.vars || {}) }, step: 0 }; document.documentElement.classList.toggle('rf-nonavi', def.rules && def.rules.navi === 'off'); if (def.rules && def.rules.navi === 'off') navi.clearDest();
    const idx = (id) => def.steps.findIndex((s) => s.id === id); let i = 0, result = true;
    while (i < def.steps.length) {
      const st = def.steps[i]; M.step = i; let next = st.next || null;
      if (st.if && !cond(st.if)) { i++; continue; }
      if (st.type === 'say') { if (st.mode === 'karte') await card(st.lines, M.vars); else funk(st.lines, M.vars); }
      else if (st.type === 'goto') next = (await doGoto(st)) || next;
      else if (st.type === 'mode') { setObj('🎯 ' + st.obj); await until(() => (st.want === 'foot') === onFoot()); }
      else if (st.type === 'talk') { setObj('🎯 ' + st.obj); talkedTo = null; await until(() => talkedTo === st.who); }
      else if (st.type === 'quiz') await doQuiz(st);
      else if (st.type === 'branch') { if (cond(st.if)) next = st.next; else next = null; }
      else if (st.type === 'set') Object.assign(M.vars, st.vars);
      else if (st.type === 'wait') await sleep(st.s);
      else if (st.type === 'when') { setObj('🎯 ' + st.obj); await until(() => cond(st.if)); }
      else if (st.type === 'follow') next = (await doFollow(st)) || next;
      if (next === '@success') { result = true; break; } if (next === '@fail') { result = false; break; }
      i = next && st.type !== 'say' || (next && st.type === 'say') ? (idx(next) >= 0 ? idx(next) : i + 1) : i + 1;
      if (next && idx(next) < 0) i = def.steps.length;
    }
    document.documentElement.classList.remove('rf-nonavi'); navi.clearDest(); setObj(''); funkQ.length = 0; if (funkCur && !funkCur.prompt) { funkCur = null; $('rf-funk').hidden = true; }   // alte Ansagen der Mission verwerfen
    if (result) { if (!S.done.includes(def.id)) S.done.push(def.id); const r = def.reward || {}; S.euro += r.euro || 0; for (const u of r.unlock || []) if (!S.unlock.includes(u)) S.unlock.push(u); save(); hud(); toast('✅ ' + def.title + ' geschafft · +' + (r.euro || 0) + ' €'); }
    else toast('❌ ' + def.title + (def.side ? ' – nochmal bei ' + CHARS[def.giver].name : ' – nochmal an der Zentrale starten'));
    M = null; return result;
  }
  async function doGoto(st) {
    const tg = resolve(st.target); if (!tg) { console.warn('Ziel fehlt', st.target); return null; }
    const naviOn = !(M && M.def.rules && M.def.rules.navi === 'off') && st.navi !== false, t0 = now(), startIdx = trail.length; let hinted = false;
    if (naviOn) navi.setDest({ name: tg.label, x: tg.x, z: tg.z, kind: 'mission' });
    goal = { at: () => { if (tg.street && !tg.near) { const p = nearestOnStreet(tg.street, car.x, car.z); return p ? [p.x, p.z] : null; } return [tg.x, tg.z]; }, navi: naviOn };
    if (st.say) { const timed = st.say.filter((l) => l.at), now0 = st.say.filter((l) => !l.at); funk(now0, M.vars); for (const l of timed) setTimeout(() => { if (M && M.step === M.def.steps.indexOf(st)) funk([l], M.vars); }, l.at * 1000); }
    let overT = -9;
    const reached = () => { if (st.foot && !onFoot()) return false; if (tg.street && !tg.near) { const p = nearestOnStreet(tg.street, car.x, car.z); return p && p.d < Math.max(st.r, 18); } return Math.hypot(car.x - tg.x, car.z - tg.z) < st.r; };
    let late = false;
    await until(() => {
      const left = st.limit ? st.limit - (now() - t0) : null;
      if (left !== null && left < 0 && !late) { late = true; if (M.vars.fehler !== undefined) { M.vars.fehler++; funk([{ who: 'trude', t: 'Zeit is um, Jung. Dat zählt als Fehler. Fahr trotzdem hin.' }]); } }
      if (st.maxKmh && !onFoot() && Math.abs(car.v) * 3.6 > st.maxKmh + 2 && now() - overT > 3) { overT = now(); M.vars.fehler = (M.vars.fehler || 0) + 1; funk([{ who: M.def.giver || 'trude', t: st.warn || 'Langsamer!' }], M.vars); }
      if (!naviOn && !hinted && now() - t0 > 75) { hinted = true; const dx = tg.x - car.x, dz = tg.z - car.z, a = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360, dir = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'][Math.round(a / 45) % 8]; funk([{ who: 'trude', t: 'Tipp von der Zentrale: Richtung ' + dir + ', noch ' + (Math.hypot(dx, dz) > 950 ? (Math.hypot(dx, dz) / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(Math.hypot(dx, dz) / 50) * 50 + ' m') + '.' }]); }
      setObj('🎯 ' + st.obj + (left !== null ? ' · <em>' + (left > 0 ? Math.ceil(left) + ' s' : 'Zeit um') + '</em>' : '') + (naviOn ? '' : ' · <em>ohne Navi</em>'));
      return aborted || (reached() && (!st.stop || Math.abs(car.v) < 1.5));
    });
    navi.clearDest(); goal = null;
    // Werte für das Quiz: Straße vor dem Ziel, zuletzt gekreuzte Hauptstraße
    const here = streetAt(car.x, car.z), recent = trail.slice(startIdx).map((e) => e.n), before = recent.filter((n) => n !== (tg.street || here));
    M.vars.lastStreet = before.length ? before[before.length - 1] : (trail.length > 1 ? trail[trail.length - 2].n : here || '');
    const majors = trail.slice(startIdx).filter((e) => e.c <= 1 && e.n !== tg.street && e.n !== here);
    M.vars.crossedMajor = majors.length ? majors[majors.length - 1].n : M.vars.lastStreet;
    return null;
  }
  // Verfolgung: ein dunkler Wagen fährt die echte Route; Abstand halten, nicht verlieren
  let tail = null;
  async function doFollow(st) {
    const a = resolve(st.from), b = resolve(st.to); if (!a || !b) return null;
    const R = navi.route(a.x, a.z, b.x, b.z); if (!R || R.pts.length < 2) return null;
    const m = heroCar(st.model || 'limo', st.paint || '#23252c'); m.group.position.y = -0.32; const g = new THREE.Group(); g.add(m.group); scene.add(g);
    tail = { x: a.x, z: a.z, v: 0, g }; let sp = 0, stuckT = 0, last = now(), lostT = 0, closeT = 0, warned = false, res = null, k = 1;
    goal = { at: () => [tail.x, tail.z], navi: false };
    const traffic = () => (window.__eu && window.__eu.life && window.__eu.life.on && window.__eu.life.on() && window.__eu.life.traffic) || [];
    await until(() => {
      const t = now(), dt = cardOpen || paused() ? 0 : Math.min(0.1, t - last); last = t;
      if (aborted) { res = 'abort'; return true; }
      const d = Math.hypot(car.x - tail.x, car.z - tail.z);
      let want = d > 110 ? 5 : d > 60 ? 8 : st.speed || 11;
      const fx = Math.sin(tail.h || 0), fz = Math.cos(tail.h || 0);
      for (const q of traffic()) { const dx = q.x - tail.x, dz = q.z - tail.z, ah = dx * fx + dz * fz; if (ah > 0 && ah < 9 && Math.abs(dx * fz - dz * fx) < 2.2 && Math.sin(q.h) * fx + Math.cos(q.h) * fz > 0.3 && stuckT < 4) { want = 0; break; } }
      stuckT = want === 0 ? stuckT + dt : 0;
      tail.v += (want - tail.v) * Math.min(1, dt * 1.5); sp = Math.min(R.len, sp + tail.v * dt);
      while (k < R.cum.length - 1 && R.cum[k] < sp) k++;
      const p0 = R.pts[k - 1], p1 = R.pts[k], u = Math.max(0, Math.min(1, (sp - R.cum[k - 1]) / ((R.cum[k] - R.cum[k - 1]) || 1)));
      tail.x = p0[0] + (p1[0] - p0[0]) * u; tail.z = p0[1] + (p1[1] - p0[1]) * u; const y = (p0[2] || 0) + ((p1[2] || 0) - (p0[2] || 0)) * u;
      const hh = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]); tail.h = hh; g.position.set(tail.x, 0.32 + y, tail.z); g.rotation.y = hh;
      for (const w of m.wheels) { w.spin.rotation.x += tail.v * dt / m.radius; }
      if (d < 12) { if ((closeT += dt) > 2.5 && !warned) { warned = true; funk([{ who: M.def.giver || 'jojo', t: 'Nicht so dicht! Die sehen dich sonst!' }]); } } else closeT = 0;
      if (d > (st.lose || 170)) lostT += dt; else lostT = 0;
      setObj('🎯 ' + st.obj + ' · <em>' + Math.round(d) + ' m' + (d > (st.lose || 170) * 0.7 ? ' · zu weit weg!' : '') + '</em>');
      if (lostT > 5) { res = 'lost'; return true; }
      if (sp >= R.len - 0.5) { res = d < (st.lose || 170) ? 'ok' : 'lost'; return true; }
      return false;
    });
    scene.remove(g); tail = null; goal = null; setObj('');
    return res === 'lost' ? st.onLost || '@fail' : null;
  }
  async function doQuiz(st) {
    const ans = st.answer === '@lastStreet' ? M.vars.lastStreet : st.answer === '@crossedMajor' ? M.vars.crossedMajor : st.answer; if (!ans) return;
    if (Array.isArray(st.options)) { const opts = [...st.options].sort(() => Math.random() - 0.5), i = await quiz(st.q, opts, st.who || 'trude'), ok = opts[i] === ans; M.vars.answer = ans; if (!ok && st.onWrong) for (const [k, v] of Object.entries(st.onWrong)) M.vars[k] = (M.vars[k] || 0) + v; funk(ok ? st.right : st.wrong, M.vars); return; }
    const n = +(String(st.options).split(':')[1] || 4), pool = String(st.options).startsWith('@major') ? namesNear(car.x, car.z, 1500, 1) : namesNear(car.x, car.z, 350);
    const others = pool.filter((x) => x !== ans).sort(() => Math.random() - 0.5).slice(0, n - 1), opts = [...others, ans].sort(() => Math.random() - 0.5);
    const i = await quiz(st.q, opts); const ok = opts[i] === ans; M.vars.answer = ans;
    if (!ok && st.onWrong) for (const [k, v] of Object.entries(st.onWrong)) M.vars[k] = (M.vars[k] || 0) + v;
    funk(ok ? st.right : st.wrong, M.vars);
  }

  /* ---------- Funkfahrten: Abholen an echten Ecken, Fahrgast zu echten Zielen ---------- */
  let job = null, offer = null, offerT = 25, goal = null, aborted = false;
  // Zielmarkierung: goldener Ring mit Lichtsäule; ohne Navi erst auf den letzten 90 m (sonst wäre die Ortskunde geschenkt)
  const gMark = new THREE.Group(), gMat = new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, fog: false });
  gMark.add(new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 26, 24, 1, true).translate(0, 13, 0), gMat), new THREE.Mesh(new THREE.RingGeometry(2.6, 3.4, 32).rotateX(-Math.PI / 2).translate(0, 0.08, 0), new THREE.MeshBasicMaterial({ color: 0xffc83a, fog: false })));
  gMark.visible = false; scene.add(gMark);
  function markTick(t) { const p = goal && goal.at(); const d = p ? Math.hypot(p[0] - car.x, p[1] - car.z) : 1e9; gMark.visible = !!p && (goal.navi || d < 90); if (gMark.visible) { gMark.position.set(p[0], 0, p[1]); gMat.opacity = 0.22 + Math.sin(t * 4) * 0.08; } }
  // Fahrgast als Figur (Neon-Bay-Figur): wartet an der Ecke, steigt ein, geht am Ziel weg
  let pax = null;
  function paxShow(x, z, n) { if (pax) pax.w.show(false); const w = createWalker({ THREE, scene, blocked, surfaceAt, look: randomLook(n) }); const sp = sidewalkSpot(x, z, 3, 14) || [x, z]; w.place(sp[0], sp[1], 0); w.show(true); pax = { w, leave: 0 }; }
  function paxTick(dt) { if (!pax) return; const P = pax.w.P; if (pax.leave > 0) { pax.leave -= dt; pax.w.step(dt, { f: true }, pax.dir); if (pax.leave <= 0) { pax.w.show(false); scene.remove(pax.w.group); pax = null; } return; } const d = Math.hypot(car.x - P.x, car.z - P.z); if (d < 40) P.h += (((Math.atan2(car.x - P.x, car.z - P.z) - P.h + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 4); pax.w.step(dt, {}, 0); }
  let parcel = null;
  function parcelShow(x, z) { parcelHide(); const sp = sidewalkSpot(x, z, 3, 14) || [x, z], b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.5), new THREE.MeshLambertMaterial({ color: 0xb98a52 })); b.position.set(sp[0], 0.25 + (surfaceAt ? surfaceAt(sp[0], sp[1]) || 0 : 0), sp[1]); const tape = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.52), new THREE.MeshLambertMaterial({ color: 0xe8d9a8 })); tape.position.y = 0.2; b.add(tape); scene.add(b); parcel = b; }
  function parcelHide() { if (parcel) { scene.remove(parcel); parcel = null; } }
  function paxBoard() { if (pax) { pax.w.show(false); scene.remove(pax.w.group); pax = null; } }
  function paxDrop(n) { const s = Math.sin(car.h), c = Math.cos(car.h); paxShow(car.x + c * 2.2, car.z - s * 2.2, n); pax.leave = 5; pax.dir = car.h + Math.PI / 2; }
  function cancelJob() { if (!job) return false; aborted = true; return true; }
  let forceKind = null;
  function makeOffer() {
    const near = CORNERS.filter((c) => { const d = Math.hypot(c.x - car.x, c.z - car.z); return d > 250 && d < 900; }); if (!near.length) return null;
    const st = pick(near), goals = [...SIGHTS.filter((g) => !g.secret).map((g) => ({ x: g.x, z: g.z, label: g.name })), ...CORNERS.filter(() => Math.random() < 0.02).map((c) => ({ x: c.x, z: c.z, label: c.n[0] + ' Ecke ' + c.n[1] }))].filter((g) => { const d = Math.hypot(g.x - st.x, g.z - st.z); return d > 700 && d < 3500; });
    if (!goals.length) return null; const gl = pick(goals), h = dn.st.hours, ps = PERSONAS.filter((p) => (h >= p.hours[0] && h < p.hours[1]) || (h + 24 >= p.hours[0] && h + 24 < p.hours[1])), pr = pick(ps.length ? ps : PERSONAS);
    const kinds = Object.entries(JOB_KINDS).flatMap(([k, v]) => Array(v.w).fill(k)); let kind = pick(kinds), via = null;
    if (kind === 'rund') { const vs = SIGHTS.filter((g) => !g.secret && g.name !== gl.label && Math.hypot(g.x - st.x, g.z - st.z) > 300 && Math.hypot(g.x - gl.x, g.z - gl.z) > 300 && Math.hypot(g.x - st.x, g.z - st.z) + Math.hypot(g.x - gl.x, g.z - gl.z) < Math.hypot(gl.x - st.x, gl.z - st.z) * 1.8); if (vs.length) via = pick(vs); else kind = 'taxi'; }
    if (forceKind) { kind = forceKind; if (kind === 'rund' && !via) via = SIGHTS.find((g) => !g.secret && g.name !== gl.label); }
    return { kind, via: via && { x: via.x, z: via.z, label: via.name }, from: { x: st.x, z: st.z, label: st.n[0] + ' Ecke ' + st.n[1] }, to: gl, p: pr, t: now() };
  }
  async function runJob(o, noNavi) {
    const J = job = { ...o, noNavi, newStreets: 0 };
    const pick1 = { type: 'goto', target: { xz: [o.from.x, o.from.z], label: o.from.label }, r: 22, stop: true, obj: 'Abholen: ' + o.from.label };
    M = { def: { id: 'job', title: 'Funkfahrt', rules: { navi: noNavi ? 'off' : 'on' } }, vars: {}, step: 0 }; M.def.steps = [pick1];
    document.documentElement.classList.toggle('rf-nonavi', noNavi);
    const K = JOB_KINDS[o.kind || 'taxi'], look = Math.floor(Math.random() * 4096); if (o.kind === 'kurier') parcelShow(o.from.x, o.from.z); else paxShow(o.from.x, o.from.z, look); aborted = false;
    pick1.obj = (o.kind === 'kurier' ? 'Paket abholen: ' : 'Abholen: ') + o.from.label;
    const quit = () => { paxBoard(); parcelHide(); aborted = false; navi.clearDest(); document.documentElement.classList.remove('rf-nonavi'); setObj(''); M = null; job = null; funk([{ who: 'trude', t: 'Fahrt storniert. Ich geb sie an Wagen sieben.' }]); };
    await doGoto(pick1); if (aborted) return quit(); paxBoard(); parcelHide();
    if (o.kind === 'kurier') funk([{ who: 'trude', t: 'Paket is drin. Ab zur ' + o.to.label + '. Und nicht über jeden Bordstein, Jung.' }]);
    else if (o.kind === 'eil') funk([{ who: 'fahrgast', name: o.p.name, t: 'Schnell, bitte! Zur ' + o.to.label + '. Ich bin spät dran!' }]);
    else if (o.kind === 'rund') funk([{ who: 'fahrgast', name: 'Tourist', t: 'Erst zur ' + o.via.label + ', ein Foto, dann zur ' + o.to.label + '. Bitte!' }]);
    else funk([{ who: 'fahrgast', name: o.p.name, t: fill(o.p.hi, { ziel: o.to.label }) }]);
    if (o.via) { const vs = { type: 'goto', target: { xz: [o.via.x, o.via.z], label: o.via.label }, r: 45, stop: true, obj: 'Fotostopp: ' + o.via.label }; M.def.steps = [vs]; await doGoto(vs); if (aborted) return quit(); funk([{ who: 'fahrgast', name: 'Tourist', t: 'Klick! Wunderschön. Weiter zur ' + o.to.label + '!' }]); await sleep(1.5); }
    const R = navi.route(car.x, car.z, o.to.x, o.to.z), L = R ? R.len : Math.hypot(o.to.x - car.x, o.to.z - car.z) * 1.3, limit = Math.round(o.kind === 'eil' ? L / 12 + 20 : L / 9 + 40), t0 = now();
    const drop = { type: 'goto', target: { xz: [o.to.x, o.to.z], label: o.to.label }, r: 35, stop: true, limit, obj: (o.kind === 'kurier' ? 'Paket zur ' : o.kind === 'eil' ? 'Eilig zur ' : 'Fahrgast zur ') + o.to.label };
    M.def.steps = [drop]; await doGoto(drop); if (aborted) return quit(); if (o.kind !== 'kurier') paxDrop(look);
    if (job !== J) return;
    const t = now() - t0, onTime = t <= limit, base = 6 + L / 1000 * 2.4, pay = Math.round(base * K.mult * (noNavi ? 1.5 : 1) * (onTime ? 1.15 : o.kind === 'eil' ? 0.4 : 0.8) + J.newStreets * 0.5);
    const bye = o.kind === 'kurier' ? [] : o.kind === 'eil' ? [{ who: 'fahrgast', name: o.p.name, t: onTime ? 'Geschafft! Sie sind ein Held!' : 'Zu spät … aber danke trotzdem.' }] : o.kind === 'rund' ? [{ who: 'fahrgast', name: 'Tourist', t: 'Beste Stadtführung ever! Fünf Sterne!' }] : [{ who: 'fahrgast', name: o.p.name, t: o.p.bye }];
    funk([...bye, { who: 'trude', t: (o.kind === 'kurier' ? 'Paket zugestellt. ' : '') + (onTime ? 'Sauber, Jung. ' : o.kind === 'eil' ? 'Eilfahrt verpasst, dat gibt nur ein Trostgeld. ' : 'Bisschen lahm, aber angekommen. ') + pay + ' € auf die Kladde.' }]);
    S.byKind = S.byKind || {}; S.byKind[o.kind || 'taxi'] = (S.byKind[o.kind || 'taxi'] || 0) + 1;
    S.euro += pay; S.jobs++; save(); hud(); document.documentElement.classList.remove('rf-nonavi'); setObj(''); M = null; job = null;
  }
  function funkTickJobs(dt) {
    if (!S.unlock.includes('funk') || M || job || cardOpen || onFoot()) { if (offer && now() - offer.t > 14) { offer = null; funkCur = null; $('rf-funk').hidden = true; } return; }
    if (offer) { if (now() - offer.t > 14) { offer = null; funkCur && (funkCur.hold = false); } return; }
    if ((offerT -= dt) > 0) return; offerT = 35 + Math.random() * 25; offer = makeOffer(); if (!offer) return;
    const KK = JOB_KINDS[offer.kind]; funkQ.unshift({ who: 'trude', t: KK.icon + ' ' + fill(pick(KK.calls || FUNK_CALLS), { start: offer.from.label, ziel: offer.to.label, via: offer.via ? offer.via.label : '' }), prompt: 'F: annehmen' }); funkCur = null;
  }
  async function acceptOffer() { if (job || M) { offer = null; return; } const o = offer; offer = null; funkCur = null; $('rf-funk').hidden = true; const KK = JOB_KINDS[o.kind || 'taxi'], i = await choice(KK.icon + ' ' + KK.name + ': <b>' + o.from.label + '</b> → ' + (o.via ? '<b>' + o.via.label + '</b> → ' : '') + '<b>' + o.to.label + '</b>' + (o.kind === 'eil' ? ' · <b>knappe Zeit, doppeltes Geld</b>' : '') + '. Wie fährst du?', ['Mit Navi (×1,0)', 'Ohne Navi – Ortskunde (×1,5)']); runJob(o, i === 1); }

  /* ---------- Story-Ablauf ---------- */
  const ZENTRALE = () => resolve({ corner: ['Bilker Allee', 'Friedrichstraße'] });
  const zBeam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 120, 20, 1, true).translate(0, 60, 0), new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  zBeam.visible = false; zBeam.frustumCulled = false; scene.add(zBeam);
  let storyBusy = false, storyNext = null;
  async function story() {
    if (storyBusy) return; storyBusy = true;
    if (!S.intro) { await card([{ who: 'trude', name: 'RHEINFUNK', t: '<h2>📻 RHEINFUNK</h2>Daniel ist ein wilder, cooler Typ mit Lederjacke und eigenem Kopf. Seine Großtante Trude betreibt in Bilk die letzte Funkzentrale Düsseldorfs – und braucht einen Fahrer. Gegen sie: GLANZ, eine Fahrdienst-App mit KI-Navi.<br><br><b>E</b> aussteigen/einsteigen/reden · <b>Shift</b> rennen · <b>F</b> Funk annehmen · <b>J</b> Kladde · Maus ziehen: umsehen' }]); S.intro = true; save(); }
    if (!S.done.includes('m1-zentrale')) await runMission(MISSIONS['m1-zentrale']);
    storyBusy = false;
  }
  function storyTick() {
    const z = ZENTRALE(), nextId = STORY.find((id) => !S.done.includes(id)), avail = S.done.includes('m1-zentrale') && nextId && !M && !job; storyNext = nextId;
    zBeam.visible = !!(avail && z); if (z) zBeam.position.set(z.x, 0, z.z);
    if (avail && z && Math.hypot(car.x - z.x, car.z - z.z) < 30 && !onFoot()) return storyNext === 'm2-ortskunde' ? 'Trudes Prüfung starten' : 'Nächster Auftrag: ' + MISSIONS[storyNext].title;
    return null;
  }

  /* ---------- Kontext-Taste E ---------- */
  function context() {
    if (cardOpen) return cardOpen.next ? cardOpen.next() : null;
    if (!onFoot()) { const s = storyTick(); if (s && Math.abs(car.v) < 2) return runMission(MISSIONS[storyNext]); return exitCar(); }
    const P = W.P;
    let best = null, bd = 2.8; for (const n of people) if (n.w) { const d = Math.hypot(n.w.P.x - P.x, n.w.P.z - P.z); if (d < bd) { bd = d; best = n; } }
    if (best) { talkedTo = best.id; if (M && M.def.steps[M.step]?.type === 'talk') return; const sq = sideFor(best.id); if (sq) return offerSide(sq); funk([{ who: best.id, t: pick(best.lines) }]); return; }
    for (const s of signs) if (s.mesh && Math.hypot(s.x - P.x, s.z - P.z) < 3) { navi.openSight(s.g); if (!S.stamps.includes(s.g.name)) { S.stamps.push(s.g.name); save(); hud(); toast('🏛️ Stadtgedächtnis: ' + s.g.name + ' (' + S.stamps.length + '/' + sightsCount + ')'); } return; }
    if (Math.hypot(parked.x - P.x, parked.z - P.z) < 3.2) return enterCar();
  }
  // Nebenauftrag einer Figur, wenn freigeschaltet und noch nicht erledigt
  function sideFor(id) { if (M || job) return null; const q = SIDE.map((k) => MISSIONS[k]).find((d) => d.giver === id && !S.done.includes(d.id) && S.done.includes(d.side.needs)); return q || null; }
  let sideBusy = false;
  async function offerSide(d) { if (sideBusy) return; sideBusy = true; const i = await choice('<b>Nebenauftrag: ' + d.title + '</b><br>' + CHARS[d.giver].name + ' hat was für dich. Machst du mit?', ['Klar, mach ich', 'Später'], d.giver); sideBusy = false; if (i === 0) runMission(d); }
  function sides() { return SIDE.map((k) => { const d = MISSIONS[k], n = people.find((p) => p.id === d.giver), a = n && resolve(n.at); return { id: k, title: d.title, giver: d.giver, done: S.done.includes(k), open: S.done.includes(d.side.needs), running: !!(M && M.def.id === k), needs: d.side.needs, at: a && [a.sx ?? a.x, a.sz ?? a.z] }; }); }
  function hintText() {
    if (cardOpen) return '';
    if (!onFoot()) { const s = storyTick(); if (s) return '<kbd>E</kbd>' + s; if (offer) return '<kbd>F</kbd>Fuhre annehmen'; return Math.abs(car.v) < 4.5 && !getV().fly ? '<kbd>E</kbd>Aussteigen' : ''; }
    const P = W.P; for (const n of people) if (n.w && Math.hypot(n.w.P.x - P.x, n.w.P.z - P.z) < 2.8) return '<kbd>E</kbd>Mit ' + CHARS[n.id].name + ' reden' + (sideFor(n.id) ? ' · ❗ Auftrag' : '');
    for (const s of signs) if (s.mesh && Math.hypot(s.x - P.x, s.z - P.z) < 3) return '<kbd>E</kbd>Tafel lesen: ' + s.g.name;
    if (Math.hypot(parked.x - P.x, parked.z - P.z) < 3.2) return '<kbd>E</kbd>Einsteigen';
    return '';
  }
  addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    if (e.code === 'KeyN' && document.documentElement.classList.contains('rf-nonavi')) { e.stopImmediatePropagation(); toast('Trude: „Navi aus, hab ich gesagt!“'); return; }
    if (cardOpen && cardOpen.pick && /^Digit[1-4]$/.test(e.code)) { cardOpen.pick(+e.code.slice(5) - 1); return; }
    if (e.code === 'KeyE' && !getV().fly) { e.preventDefault(); context(); }
    else if (e.code === 'KeyE' && getV().fly && car.y < 0.3) context();
    else if ((e.code === 'Space' || e.code === 'Enter') && cardOpen && cardOpen.next) { e.preventDefault(); cardOpen.next(); }
    else if (e.code === 'KeyF' && offer) acceptOffer();
    else if (e.code === 'KeyJ') kladdeView();
  }, true);
  $('rf-act').addEventListener('pointerdown', (e) => { e.stopPropagation(); if (offer) acceptOffer(); else context(); });

  /* ---------- Nebenaufträge: Ausrufezeichen und Funk-Hinweis, wenn etwas Neues frei ist ---------- */
  let sideT = 0;
  function sideTick(dt) { if ((sideT += dt) < 0.5) return; sideT = 0; for (const n of people) if (n.bang) n.bang.visible = !!sideFor(n.id);
    if (M || job || cardOpen) return; S.sideHint = S.sideHint || []; for (const q of sides()) if (q.open && !q.done && !S.sideHint.includes(q.id)) { S.sideHint.push(q.id); save(); funk([{ who: 'trude', t: CHARS[q.giver].name + ' sucht dich, Jung. Hat wohl \'n Auftrag. Steht im Menü unter Aufträge.' }]); break; } }
  /* ---------- Bildtakt ---------- */
  let placeT = 0, secretT = 0;
  function update(dt) {
    for (let i = waits.length - 1; i >= 0; i--) if (waits[i].f()) { const w = waits.splice(i, 1)[0]; w.res(); }
    funkTick(dt); funkTickJobs(dt); sideTick(dt); kladdeTick(dt); markTick(now()); paxTick(dt);
    if ((placeT += dt) > 1) { placeT = 0; placeThings(); }
    for (const n of people) if (n.w) { const d = Math.hypot(n.w.P.x - car.x, n.w.P.z - car.z); if (d < 12) { n.w.P.h += (((Math.atan2(car.x - n.w.P.x, car.z - n.w.P.z) - n.w.P.h + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 4); } n.w.step(dt, {}, 0); }
    if (onFoot() && (secretT += dt) > 0.5) { secretT = 0; for (const g of SIGHTS) if (g.secret && !S.secrets.includes(g.name) && Math.hypot(g.x - car.x, g.z - car.z) < 18) { S.secrets.push(g.name); save(); hud(); funk([{ who: 'kirchhoff', t: 'Ein Geheimtipp! ' + g.name + '. Fußnote: Das steht in keinem Navi.' }]); navi.openSight(g); } }
    const h = hintText(); if (h !== lastHint) { $('rf-hint').innerHTML = h; lastHint = h; }
  }
  hud(); let paused = () => false;
  if (ctx.autostart !== false) setTimeout(story, 600);
  return { choice: (q, o) => { choice(q, o); }, sides, guide: (id) => { const q = sides().find((x) => x.id === id); if (q && q.at) navi.setDest({ name: CHARS[q.giver].name, x: q.at[0], z: q.at[1], kind: 'mission' }); }, obstacles: () => [parked, tail].filter(Boolean), tail: () => tail && [tail.x, tail.z], forceKind: (k) => { forceKind = k; }, goalAt: () => goal && goal.at(), cancelJob, job: () => job, pax: () => pax && [pax.w.P.x, pax.w.P.z], npcPos: (id) => { const n = people.find((q) => q.id === id && q.w); return n && [n.w.P.x, n.w.P.z]; }, walkerP: () => W.P, onFoot, walk, cam, update, parked: () => parked, frozen: () => !!cardOpen || paused(), start: () => setTimeout(story, 300), setPause: (fn) => { paused = fn; }, kladde: () => kladdeView(), toCar: () => { if (onFoot()) enterCar(); }, reset: () => { for (const k of Object.keys(S)) delete S[k]; Object.assign(S, { v: 1, euro: 0, done: [], unlock: [], kladde: [], stamps: [], secrets: [], jobs: 0, intro: false }); known.clear(); save(); hud(); }, S, runMission, MISSIONS, context, resolve, state: () => ({ onFoot: onFoot(), mission: M && M.def.id, step: M && M.step, vars: M && M.vars, offer: !!offer, job: !!job, kladde: known.size, euro: S.euro, stamps: S.stamps.length, people: people.filter((p) => p.w).map((p) => p.id), signs: signs.filter((s) => s.mesh).length, walker: { ...W.P } }), makeOffer, acceptOffer: () => offer && acceptOffer(), forceOffer: () => { offer = makeOffer(); return offer; }, card: () => cardOpen, quizPick: (i) => cardOpen && cardOpen.pick && cardOpen.pick(i), next: () => cardOpen && cardOpen.next && cardOpen.next() };
}
