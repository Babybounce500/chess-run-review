// Innenszene der Wohnung: eigener Zeichenbereich über dem Spiel, Juno läuft frei umher, Möbel stehen auf festen Plätzen.
// Die Außenwelt wird währenddessen nicht berechnet und nicht verändert.
import * as THREE from '../../vendor/three.module.js';
import { person } from '../figure.js';
import { CHARACTERS } from '../content/characters.js';
import { buildRoom, WALL_H, disposeMaterialCache } from './room.js';
import { buildFurniture, buildPlanTable, buildMarker } from './furniture.js';
import { SLOTS, CATALOG, layout, LEVELS } from './catalog.js';
import { homeOf, slotInfo } from './state.js';

const R = 0.28;                                 // Körperradius für Kollisionen
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const CHIP = 'position:absolute;margin:0;padding:6px 12px;border-radius:14px;background:rgba(28,15,52,.88);border:1px solid #5a3f8f;color:#f4ecff;font:600 .85rem/1.2 system-ui,sans-serif;pointer-events:none;';

const FLAVOR = {
  sofa: ['Du lässt dich ins Sofa fallen. Die Bucht blinkt vor dem Fenster. Herrlich.', 'Kurz die Füße hochlegen. Die nächste Fahrt kann warten.'],
  kitchen: ['Der Kaffee riecht nach Morgen. Und nach Hafen.', 'Du kochst dir einen starken Kaffee und schaust aus dem Fenster.'],
  plant: ['Du gießt die Pflanze. Sie nickt dankbar.', 'Ein Blatt mehr als gestern, schwört sie.'],
  shelf: ['Hafenkunde, Küstenwetter, ein Krimi mit Eselsohren.', 'Neben den Büchern liegt ein alter Strandkiesel von Opa Fiete.'],
  wardrobe: ['Im Schrank hängt die orange Wachtjacke. Sie sitzt noch.', 'Du zupfst deinen Kragen zurecht. Bereit für die Straße.'],
  rug: [''], lamp: ['']
};

export function createHomeScene(ctx) {
  const story = () => ctx.story(), level = () => Math.max(1, homeOf(story()).level);
  const dpr = () => Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const layer = document.createElement('div'); layer.id = 'homeLayer'; layer.style.cssText = 'position:fixed;inset:0;z-index:5;background:#120a22;touch-action:none;';
  const fade = document.createElement('div'); fade.style.cssText = 'position:absolute;inset:0;background:#05020c;opacity:0;pointer-events:none;transition:opacity .7s ease;z-index:3;';
  const title = document.createElement('p'); title.style.cssText = CHIP + 'left:calc(12px + env(safe-area-inset-left,0px));top:calc(12px + env(safe-area-inset-top,0px));z-index:2;max-width:calc(100vw - 150px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
  const wallet = document.createElement('p'); wallet.style.cssText = CHIP + 'left:calc(12px + env(safe-area-inset-left,0px));top:calc(54px + env(safe-area-inset-top,0px));z-index:2;color:#ffd34d;';
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr()); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setClearColor('#120a22');
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;';
  layer.append(renderer.domElement, title, wallet, fade); document.body.appendChild(layer);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.5, 80);
  scene.fog = new THREE.Fog('#120a22', 22, 46);
  const hemi = new THREE.HemisphereLight('#d6c8ff', '#5a4668', 1.15), key = new THREE.DirectionalLight('#fff0dc', 2.2), pend = new THREE.PointLight('#ffe2b8', 14, 9, 1.6);
  key.position.set(-3, 7, 5.5); key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 3;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 20 }); key.shadow.camera.updateProjectionMatrix();
  scene.add(hemi, key, key.target, pend);
  const figure = person(CHARACTERS.juno.look); figure.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  scene.add(figure.group);
  const me = { x: 0, z: 0, h: 0, vx: 0, vz: 0, walked: 0 };

  let room = null, furniture = new THREE.Group(), L = null, placed = new Map(), markers = [], obstacles = [], lights = [], tvs = [], target = null, busy = false, clock = 0, tvT = 0, lvl = 0, plan = null, disposed = false;
  scene.add(furniture);
  const lampOn = new Map(), tvOn = new Map();

  const rectOf = (p) => { const sw = Math.abs(Math.sin(p.rot)) > 0.5, hx = (sw ? p.size[1] : p.size[0]) / 2, hz = (sw ? p.size[0] : p.size[1]) / 2; return { x0: p.x - hx, x1: p.x + hx, z0: p.z - hz, z1: p.z + hz }; };
  function fit() {
    const w = Math.max(2, layer.clientWidth || innerWidth), h = Math.max(2, layer.clientHeight || innerHeight);
    renderer.setPixelRatio(dpr()); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = camera.aspect < 0.8 ? 42 : 34; camera.updateProjectionMatrix();
    if (!L) return;
    const pitch = 0.92, tx = 0, ty = 0.7, tz = L.z0 * 0.15 + 0.3, corners = [[L.xl, 0, L.zf], [L.xr, 0, L.zf], [L.xl, WALL_H, L.z0], [L.xr, WALL_H, L.z0], [L.xl, WALL_H, L.zf * 0.3], [L.xr, WALL_H, L.zf * 0.3], [L.xl, 0, L.z0], [L.xr, 0, L.z0]], v = new THREE.Vector3();
    let dist = 5; for (; dist < 40; dist += 0.2) {
      camera.position.set(tx, ty + Math.sin(pitch) * dist, tz + Math.cos(pitch) * dist); camera.lookAt(tx, ty, tz); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
      if (corners.every((c) => { v.set(c[0], c[1], c[2]).project(camera); return Math.abs(v.x) <= 0.95 && v.y <= 0.92 && v.y >= -0.84; })) break;
    }
  }
  function build() {
    const lv = level(), cityId = ctx.city;
    if (lv !== lvl) {
      if (room) { scene.remove(room.group); room.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map && o.material.isMeshLambertMaterial) o.material.map.dispose(); }); }
      room = buildRoom(lv, cityId); L = room.layout; scene.add(room.group); lvl = lv;
      plan = buildPlanTable(); plan.position.set(L.plan.x, 0, L.plan.z); room.group.add(plan);
      key.target.position.set(0, 0, 0.3); pend.position.set(0, WALL_H - 0.2, L.z0 * 0.2 + 0.4); fit();
    }
    // Möbel neu aufstellen
    scene.remove(furniture); furniture.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map && o.material.isMeshLambertMaterial) o.material.map.dispose(); });
    furniture = new THREE.Group(); scene.add(furniture); placed = new Map(); markers = []; obstacles = []; lights = []; tvs = [];
    const h = homeOf(story()), data = ctx.data();
    obstacles.push({ ...{ x0: L.plan.x - 0.32, x1: L.plan.x + 0.32, z0: L.plan.z - 0.32, z1: L.plan.z + 0.32 } });
    for (const slot of SLOTS) {
      if (slot.level > lv) continue;
      const P = L.slots[slot.id], it = h.items[slot.id];
      if (!it) { const mk = buildMarker(slot, P); mk.position.set(P.x, 0, P.z); mk.rotation.y = P.rot; furniture.add(mk); markers.push(mk); placed.set(slot.id, { slot, P, empty: true }); continue; }
      const f = buildFurniture(slot.item, it.tier, data); f.g.position.set(P.x, 0, P.z); f.g.rotation.y = P.rot; furniture.add(f.g);
      const rec = { slot, P, it, f, empty: false }; placed.set(slot.id, rec);
      if (!P.flat && !P.wall) obstacles.push(rectOf(P));
      if (f.light) { const pl = new THREE.PointLight(f.light.color, f.light.i * 11, f.light.d * 1.6, 1.7), wp = f.g.position; pl.position.set(wp.x, f.light.y, wp.z); pl.castShadow = false; furniture.add(pl); rec.light = pl; rec.lightI = f.light.i * 11; if (slot.item === 'lamp' && lampOn.get(slot.id) === false) pl.intensity = 0; lights.push(pl); }
      if (f.tv) { const pl = new THREE.PointLight(f.glow, 0, 5, 1.6); pl.position.set(P.x, 1.1, P.z + 0.8); furniture.add(pl); rec.glow = pl; tvs.push(rec); rec.on = tvOn.get(slot.id) === true; if (rec.on) { pl.intensity = 5; } }
    }
    updateChips();
  }
  function updateChips() { const lv = LEVELS[level()]; title.textContent = (ctx.name || 'Junos Wohnung') + ' · ' + lv.name; wallet.textContent = 'Geld ' + story().money; }

  /* ---------- Bewegung ---------- */
  function collide() {
    const lim = { x0: L.xl + R, x1: L.xr - R, z0: L.z0 + R, z1: L.zf - R };
    me.x = Math.max(lim.x0, Math.min(lim.x1, me.x)); me.z = Math.max(lim.z0, Math.min(lim.z1, me.z));
    for (const o of obstacles) {
      const cx = Math.max(o.x0, Math.min(me.x, o.x1)), cz = Math.max(o.z0, Math.min(me.z, o.z1)), dx = me.x - cx, dz = me.z - cz, d = Math.hypot(dx, dz);
      if (d < R) {
        if (d > 1e-5) { me.x = cx + (dx / d) * R; me.z = cz + (dz / d) * R; }
        else { const l = me.x - o.x0, r = o.x1 - me.x, t = me.z - o.z0, b = o.z1 - me.z, m = Math.min(l, r, t, b); if (m === l) me.x = o.x0 - R; else if (m === r) me.x = o.x1 + R; else if (m === t) me.z = o.z0 - R; else me.z = o.z1 + R; }
      }
    }
  }
  const distTo = (p) => { const r = rectOf(p.wall ? { ...p, size: [p.size[0], 0.6], z: p.z, x: p.x, rot: p.rot } : p), cx = Math.max(r.x0, Math.min(me.x, r.x1)), cz = Math.max(r.z0, Math.min(me.z, r.z1)); return Math.hypot(me.x - cx, me.z - cz); };
  function aim() {
    const dd = Math.hypot(me.x - L.door.x, me.z - (L.z0 + 0.3));
    if (dd < 0.95) return { kind: 'leave', use: 'Wohnung verlassen' };
    if (Math.hypot(me.x - L.plan.x, me.z - L.plan.z) < 0.95) return { kind: 'plan', use: 'Wohnungsmappe: ausbauen und umbauen' };
    let best = null, bd = 0.8;
    for (const rec of placed.values()) { const d = distTo(rec.P) - (rec.P.wall ? 0.15 : 0) + (rec.P.flat ? 0.55 : 0); if (d < bd) { bd = d; best = rec; } }
    if (!best) return null;
    const info = slotInfo(story(), best.slot.id), cat = CATALOG[best.slot.item];
    if (best.empty) return { kind: 'buy', slot: best.slot.id, use: cat.name + ' aufstellen (' + cat.tiers[0].price + ' Geld)', alt: null };
    return { kind: 'item', slot: best.slot.id, item: best.slot.item, use: cat.verb || cat.tiers[best.it.tier - 1].name, alt: info.next ? 'Aufrüsten: ' + info.next.name + ' (' + info.nextPrice + ' Geld)' : null };
  }
  const say = (t) => { if (t) ctx.say(t); };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  function useItem(t) {
    const rec = placed.get(t.slot), d = ctx.data();
    switch (t.item) {
      case 'bed': {
        busy = true; fade.style.opacity = '1';
        setTimeout(() => { if (disposed) return; const text = ctx.onSleep(); say(text); fade.style.opacity = '0'; setTimeout(() => { busy = false; }, 500); }, 800); break;
      }
      case 'tv': rec.on = !rec.on; tvOn.set(t.slot, rec.on); rec.glow.intensity = rec.on ? 5 : 0; rec.f.screen.draw(clock, rec.on); say(rec.on ? 'Der Fernseher läuft: Hafennachrichten und Wetter.' : 'Fernseher aus.'); break;
      case 'lamp': { const on = !(lampOn.get(t.slot) === false); lampOn.set(t.slot, !on); rec.light.intensity = on ? 0 : rec.lightI; say(on ? 'Licht aus.' : 'Licht an.'); break; }
      case 'desk': ctx.onComputer(); break;
      case 'board': say(d.cards.length ? d.cards.length + ' Postkarten hängen an der Wand. Die Sammlung wächst.' : 'Noch keine Postkarten. Die Läden in der Stadt haben welche.'); break;
      case 'trophy': say('Aufgaben erledigt: ' + d.done + ' von ' + d.total + ' · Medaillen: ' + d.medals.length + ' · Pokale: ' + d.cups.filter((c) => c.got).length + ' von ' + d.cups.length); break;
      case 'garage': say(d.fleet.length ? 'Dein Fuhrpark: ' + d.fleet.map((v) => v.name).join(', ') : 'Noch keine Schlüssel am Brett.'); break;
      default: say(pick(FLAVOR[t.item] || ['']));
    }
  }
  function update(input, dt) {
    if (!L || disposed) return;
    if (busy) { me.vx = me.vz = 0; } else {
      let mx = input.x || 0, mz = input.y || 0; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
      const sp = input.sprint ? 3.5 : 2.2, k = Math.min(1, dt * 14);
      me.vx += (mx * sp - me.vx) * k; me.vz += (mz * sp - me.vz) * k;
      me.x += me.vx * dt; me.z += me.vz * dt; collide();
    }
    const sp = Math.hypot(me.vx, me.vz); me.walked += sp * dt;
    if (sp > 0.15) me.h += wrap(Math.atan2(me.vx, me.vz) - me.h) * Math.min(1, dt * 12);
    target = busy ? null : aim();
    if (!busy) {
      if (input.use && target) {
        if (target.kind === 'leave') ctx.onLeave(); else if (target.kind === 'plan') ctx.onPanel('plan'); else if (target.kind === 'buy') ctx.onPanel(target.slot); else if (target.kind === 'item') useItem(target);
      } else if (input.alt && target && target.slot) ctx.onPanel(target.slot);
    }
  }
  function render(dt = 0.016) {
    if (!L || disposed) return;
    clock += dt; tvT -= dt;
    figure.group.position.set(me.x, 0, me.z); figure.group.rotation.y = me.h; figure.animate({ grounded: true }, me.walked, Math.hypot(me.vx, me.vz), dt);
    if (tvT <= 0) { tvT = 0.14; for (const r of tvs) if (r.on) r.f.screen.draw(clock, true); }
    for (const m of markers) { const s = 1 + Math.sin(clock * 3) * 0.06; m.scale.set(s, 1, s); m.position.y = Math.sin(clock * 2) * 0.01; }
    if (room && room.bulbs.length) room.bulbs.forEach((b, i) => { b.scale.setScalar(1 + Math.sin(clock * 3 + i) * 0.18); });
    renderer.render(scene, camera);
  }
  function start() {
    const lv = level(); lvl = 0; build();
    me.x = L.door.x; me.z = L.z0 + 0.95; me.h = 0; me.vx = me.vz = 0; me.walked = 0;
    fit(); addEventListener('resize', fit); if (window.visualViewport) visualViewport.addEventListener('resize', fit);
    return lv;
  }
  function dispose() {
    if (disposed) return; disposed = true; removeEventListener('resize', fit); if (window.visualViewport) visualViewport.removeEventListener('resize', fit);
    scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map && o.material.isMeshLambertMaterial) o.material.map.dispose(); });
    disposeMaterialCache(); renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { /* ok */ } layer.remove();
  }
  start();
  return {
    update, render, dispose, refresh: build, resize: fit,
    prompt: () => (busy ? null : target),
    canvas: renderer.domElement,
    // Nur für Tests
    debug: () => ({ x: me.x, z: me.z, level: lvl, placed: [...placed.entries()].map(([k, v]) => ({ slot: k, empty: v.empty, tier: v.it ? v.it.tier : 0 })), obstacles: obstacles.length, target: target ? target.kind : null, busy }),
    teleport(x, z) { me.x = x; me.z = z; me.vx = me.vz = 0; collide(); },
    layout: () => L
  };
}
