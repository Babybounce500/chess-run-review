// Touren: Rundflug im Hubschrauber über alle Sehenswürdigkeiten und Schiffstour auf dem Rhein.
// Der Autopilot steuert das Fahrzeug, an jedem Ort erscheint eine Infokarte; eigene Steuerung (WASD) beendet die Tour.
import { person } from './nb/figure.js';
import { CHARS } from './game/content.js';
export function createTours({ THREE, scene, car, D, sights, pickVehicle, toast, route, setDest, clearDest, city, blocked }) {
  const $ = (id) => document.getElementById(id);
  const T = { active: null, list: [], i: 0, phase: 'go', t: 0, ang: 0, paused: false, path: null, s: 0, shown: new Set() };
  const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

  /* ---------- Sprecher: vorab erzeugte Stimmen (audio/vo/<sprache>/<id>.mp3, tools/make-voiceover.mjs); fehlen sie, bleibt es bei Sprechblasen ---------- */
  const VO = { a: new Audio(), on: (() => { try { return localStorage.getItem('eu-tour-vo') !== '0'; } catch (e) { return true; } })() }; VO.a.preload = 'auto';
  const voStop = () => { try { VO.a.pause(); VO.a.removeAttribute('src'); } catch (e) { /* kein Audio */ } };

  /* ---------- Infokarte unten links ---------- */
  const card = document.createElement('div'); card.id = 'tourcard'; card.hidden = true;
  card.innerHTML = '<div id="tourimg"></div><div id="tourtxt"><small id="tourstep"></small><b id="tourname"></b><p id="tourdesc"></p><div id="tourbtns"><button id="tourpause">⏸ Pause</button><button id="tournext">⏭ Weiter</button><button id="tourlang" hidden>EN</button><button id="tourvo" title="Stimmen an/aus">🔊</button><button id="tourstop">✕ Beenden</button></div><small id="tourcredit" hidden></small></div>';
  document.body.append(card);
  const showCard = (g, step) => {
    card.hidden = false; $('tourstep').textContent = step; $('tourname').textContent = (g.icon ? g.icon + ' ' : '') + g.name; $('tourdesc').textContent = g.desc || '';
    const im = $('tourimg'); im.innerHTML = ''; im.hidden = !g.img; if (g.img) { const i = new Image(); i.referrerPolicy = 'no-referrer'; i.src = g.img; i.alt = g.name; i.onerror = () => (im.hidden = true); im.append(i); i.onclick = () => window.__eraBild && window.__eraBild(g); }
    { const c = $('tourcredit'); c.hidden = !g.credit; c.textContent = g.credit || ''; }
    einklappen();
  };
  let miniT = 0;   // Handy: die Infokarte klappt sich nach ein paar Sekunden ein, Antippen des Namens öffnet sie wieder
  const einklappen = () => { card.classList.remove('mini'); clearTimeout(miniT); miniT = setTimeout(() => card.classList.add('mini'), 7000); };
  const info = (text) => { clearTimeout(miniT); card.classList.remove('mini'); card.hidden = false; $('tourimg').hidden = true; $('tourcredit').hidden = true; $('tourstep').textContent = T.active === 'ship' ? T.cfg.title : (D.era ? '🎈 Ballonfahrt' : '🚁 Rundflug'); $('tourname').textContent = text; $('tourdesc').textContent = ''; };
  for (const id of ['tourname', 'tourstep']) $(id).addEventListener('click', () => { if (card.classList.contains('mini')) einklappen(); else { clearTimeout(miniT); card.classList.add('mini'); } });
  $('tourpause').addEventListener('click', () => { T.paused = !T.paused; $('tourpause').textContent = T.paused ? '▶ Weiter fahren' : '⏸ Pause'; if (T.paused) VO.a.pause(); else if (VO.on && VO.a.src && !VO.a.ended) VO.a.play().catch(() => {}); });
  $('tourvo').textContent = VO.on ? '🔊' : '🔇'; $('tourvo').addEventListener('click', () => { VO.on = !VO.on; try { localStorage.setItem('eu-tour-vo', VO.on ? '1' : '0'); } catch (e) {} $('tourvo').textContent = VO.on ? '🔊' : '🔇'; if (!VO.on) voStop(); });
  $('tournext').addEventListener('click', () => next());
  $('tourstop').addEventListener('click', () => stop('Tour beendet'));
  $('tourlang').addEventListener('click', () => { voStop(); W.lang = W.lang === 'de' ? 'en' : 'de'; try { localStorage.setItem('eu-tour-lang', W.lang); } catch (e) {} langBtn(); if (W.cur >= 0) showStation(W.cur); else if (W.data && !W.atEnd && W.k > 0 && T.active === 'walk') chatCard(); else if (W.data) walkInfo(W.atEnd ? W.data.outro : W.data.intro); });
  for (const ev of ['pointerdown', 'keydown']) card.addEventListener(ev, (e) => e.stopPropagation());

  /* ---------- Rhein-Mittellinie für die Schiffstour (aus der größten Wasserfläche) ---------- */
  function rhinePath() {
    const big = (D.water || []).filter((w) => w.p && w.p.length > 3).map((w) => { let a = 0; for (let i = 0, n = w.p.length; i < n; i++) { const p = w.p[i], q = w.p[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return { w, a: Math.abs(a / 2) }; }).sort((a, b) => b.a - a.a);
    // der Rhein ist in OSM oft in mehrere Flächen geteilt (z. B. zusammengeführte Karten): alle großen Flächen zusammen rastern
    if (!big.length || big[0].a < 200000) return null; const polys = big.filter((b) => b.a > 150000).map((b) => b.w.p);
    const G = 24; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const P of polys) for (const q of P) { x0 = Math.min(x0, q[0]); z0 = Math.min(z0, q[1]); x1 = Math.max(x1, q[0]); z1 = Math.max(z1, q[1]); }
    const W = Math.ceil((x1 - x0) / G), H = Math.ceil((z1 - z0) / G), inside = new Uint8Array(W * H);
    for (const P of polys) for (let j = 0; j < H; j++) { const z = z0 + (j + 0.5) * G, xs = []; for (let a = 0, c = P.length - 1; a < P.length; c = a++) if ((P[a][1] > z) !== (P[c][1] > z)) xs.push(P[c][0] + (P[a][0] - P[c][0]) * (z - P[c][1]) / (P[a][1] - P[c][1])); xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] - x0) / G - 0.5)); i < W && x0 + (i + 0.5) * G < xs[k + 1]; i++) inside[j * W + i] = 1; }
    // Abstand zum Ufer (Rasterschritte), dann Weg zwischen den beiden entferntesten Wasserzellen mit Vorliebe für die Flussmitte
    { const lab = new Int32Array(W * H), size = [0]; let best = 0;   // nur die größte zusammenhängende Wasserfläche (Rhein), keine Seen
      for (let i = 0; i < W * H; i++) if (inside[i] && !lab[i]) { const id = size.length, Q = [i]; lab[i] = id; for (let h = 0; h < Q.length; h++) { const c = Q[h]; for (const n of [c - 1, c + 1, c - W, c + W]) if (n >= 0 && n < W * H && inside[n] && !lab[n]) { lab[n] = id; Q.push(n); } } size.push(Q.length); if (Q.length > size[best]) best = id; }
      for (let i = 0; i < W * H; i++) if (lab[i] !== best) inside[i] = 0; }
    const dist = new Float32Array(W * H).fill(0), q = []; for (let i = 0; i < W * H; i++) if (inside[i]) { const x = i % W, y = (i / W) | 0; if (x === 0 || y === 0 || x === W - 1 || y === H - 1 || !inside[i - 1] || !inside[i + 1] || !inside[i - W] || !inside[i + W]) { dist[i] = 1; q.push(i); } }
    for (let h = 0; h < q.length; h++) { const i = q[h]; for (const n of [i - 1, i + 1, i - W, i + W]) if (n >= 0 && n < W * H && inside[n] && !dist[n]) { dist[n] = dist[i] + 1; q.push(n); } }
    const bfs = (s) => { const d = new Int32Array(W * H).fill(-1), Q = [s]; d[s] = 0; let last = s; for (let h = 0; h < Q.length; h++) { const i = Q[h]; last = i; for (const n of [i - 1, i + 1, i - W, i + W]) if (n >= 0 && n < W * H && inside[n] && d[n] < 0 && dist[n] >= 2) { d[n] = d[i] + 1; Q.push(n); } } return last; };
    let seed = -1, best = 0; for (let i = 0; i < W * H; i++) if (dist[i] > best) { best = dist[i]; seed = i; } if (seed < 0) return null;
    const A = bfs(seed), B = bfs(A);
    // Dijkstra von A nach B, Kosten niedrig in der Mitte
    const g = new Float64Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), heap = [[0, A]]; g[A] = 0;
    const push = (f, i) => { heap.push([f, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let k = 0; for (;;) { const a = 2 * k + 1, b = a + 1; let m = k; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return t; };
    while (heap.length) { const [f, i] = pop(); if (f > g[i]) continue; if (i === B) break; for (const n of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) { if (n < 0 || n >= W * H || !inside[n] || dist[n] < 2) continue; const c = f + (Math.abs(n - i) === 1 || Math.abs(n - i) === W ? 1 : 1.414) * (1 + 6 / dist[n]); if (c < g[n]) { g[n] = c; from[n] = i; push(c, n); } } }
    if (from[B] < 0) return null;
    let pts = []; for (let i = B; i >= 0; i = from[i]) pts.push([x0 + (i % W + 0.5) * G, z0 + (((i / W) | 0) + 0.5) * G]);
    for (let it = 0; it < 6; it++) pts = pts.map((p, k) => k === 0 || k === pts.length - 1 ? p : [(pts[k - 1][0] + p[0] * 2 + pts[k + 1][0]) / 4, (pts[k - 1][1] + p[1] * 2 + pts[k + 1][1]) / 4]);   // glätten
    // nur das längste Stück innerhalb der Bodenplatte (Karte + 600 m Rand), sonst fährt das Schiff ins Leere
    { const L = (D.half || 1e9) + 450, runs = [[]]; for (const p of pts) { if (Math.abs(p[0]) < L && Math.abs(p[1]) < L) runs[runs.length - 1].push(p); else if (runs[runs.length - 1].length) runs.push([]); } pts = runs.sort((a, b) => b.length - a.length)[0]; if (pts.length < 10) return null; }
    // Fahrtrichtung: wie der Rhein fließt, von Süden nach Norden (z nimmt ab)
    if (pts[0][1] < pts[pts.length - 1][1]) pts.reverse();
    const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    return { pts, cum, len: cum[cum.length - 1] };
  }
  const at = (P, s) => { s = Math.max(0, Math.min(P.len - 0.01, s)); let k = 1; while (k < P.cum.length - 1 && P.cum[k] < s) k++; const a = P.pts[k - 1], b = P.pts[k], t = (s - P.cum[k - 1]) / ((P.cum[k] - P.cum[k - 1]) || 1); return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, h: Math.atan2(b[0] - a[0], b[1] - a[1]) }; };

  /* ---------- Start und Ende ---------- */
  function startHeli() {
    if (!sights.length) return toast('Keine Sehenswürdigkeiten in dieser Stadt');
    const rest = sights.slice(), list = []; let x = car.x, z = car.z;
    while (rest.length) { let bi = 0, bd = 1e9; rest.forEach((g, i) => { const d = Math.hypot(g.x - x, g.z - z); if (d < bd) { bd = d; bi = i; } }); const g = rest.splice(bi, 1)[0]; list.push(g); x = g.x; z = g.z; }
    pickVehicle(D.era ? 'ballon' : 'heli'); Object.assign(T, { active: 'heli', list, i: 0, phase: 'go', t: 0, paused: false }); if (car.y < 5) car.vy = 8;
    document.documentElement.classList.add('touring'); info('Start – erster Halt: ' + list[0].name); toast((D.era ? '🎈 Die Ballonfahrt beginnt: ' : '🚁 Rundflug startet: ') + '' + list.length + ' Orte – Maus ziehen zum Umsehen');
  }
  /* ---------- Düssel: Flusslauf aus den Linien (meta.streams), Lücken (verrohrte Stücke) bis 60 m überbrückt, längster Zug ---------- */
  function duesselPath() {
    const segs = (D.streams || []).filter((w) => /Düssel/.test(w.n) && w.p.length > 1); if (!segs.length) return null;
    const nodes = [], nid = (q) => { for (let i = 0; i < nodes.length; i++) if (Math.hypot(nodes[i][0] - q[0], nodes[i][1] - q[1]) < 60) return i; nodes.push(q); return nodes.length - 1; };
    const len = (p) => { let l = 0; for (let k = 1; k < p.length; k++) l += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]); return l; };
    const E = segs.map((w) => ({ a: nid(w.p[0]), b: nid(w.p[w.p.length - 1]), p: w.p, l: len(w.p) })), adj = nodes.map(() => []);
    E.forEach((e, i) => { adj[e.a].push([e.b, i]); adj[e.b].push([e.a, i]); });
    const far = (s) => { const d = nodes.map(() => Infinity), via = nodes.map(() => -1); d[s] = 0; const Q = [s]; while (Q.length) { Q.sort((x, y) => d[x] - d[y]); const u = Q.shift(); for (const [v, ei] of adj[u]) { const nd = d[u] + E[ei].l; if (nd < d[v]) { d[v] = nd; via[v] = ei; Q.push(v); } } } let b = s; d.forEach((x, i) => { if (x < Infinity && x > d[b]) b = i; }); return { b, d, via }; };
    // je Teilnetz der längste Weg (zweimal "weitester Punkt"); gewählt wird die Strecke mit den meisten Orten am Ufer, dann die längste
    const L = (D.half || 1e9) + 300, cands = [], seen = new Set();
    for (let s0 = 0; s0 < nodes.length; s0++) { if (seen.has(s0)) continue; const r1 = far(s0); r1.d.forEach((x, i) => { if (x < Infinity) seen.add(i); }); const r2 = far(r1.b);
      let p = [], u = r2.b; while (u !== r1.b) { const e = E[r2.via[u]], fwd = e.b === u, q = fwd ? e.p.slice().reverse() : e.p; p.push(...(p.length ? q.slice(1) : q)); u = fwd ? e.a : e.b; }
      const runs = [[]]; for (const q of p) { if (Math.abs(q[0]) < L && Math.abs(q[1]) < L) runs[runs.length - 1].push(q); else if (runs[runs.length - 1].length) runs.push([]); }
      p = runs.sort((x, y) => y.length - x.length)[0]; if (!p || p.length < 5) continue;
      const l = len(p), n = sights.filter((g) => p.some((q) => Math.hypot(q[0] - g.x, q[1] - g.z) < 250)).length; if (l > 400) cands.push({ p, score: n * 1500 + l }); }
    let pts = cands.sort((x, y) => y.score - x.score)[0]?.p;
    if (!pts || pts.length < 5) return null;
    const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    return cum[cum.length - 1] > 300 ? { pts, cum, len: cum[cum.length - 1] } : null;
  }
  const SHIP = {
    rhein: { title: '🚢 Schiffstour', icon: '🚢', veh: 'boat', v: 11, slow: 4.5, near: 650, look: 120, cam: [30, 11, 26, 13], v0: 6, end: '⚓ Schiffstour beendet – angelegt!' },
    duessel: { title: '🛶 Düsselfahrt', icon: '🛶', veh: 'kanu', v: 3.4, slow: 1.6, near: 260, look: 40, cam: [9, 4.2, 11, 6], v0: 2, end: '🛶 Düsselfahrt beendet – Ruder hoch!' }
  };
  function startShip(mode = 'rhein') {
    const cfg = SHIP[mode];
    if (mode === 'duessel') { if (T.duessel === undefined) T.duessel = duesselPath(); if (!T.duessel) return toast('Hier fließt keine Düssel'); }
    else if (!T.rhine) T.rhine = rhinePath();
    const P = mode === 'duessel' ? T.duessel : T.rhine; if (!P) return toast('Hier gibt es keinen großen Fluss für eine Schiffstour');
    // Startpunkt: nächster Punkt der Fahrrinne zum Auto, sonst Anfang
    let s0 = 0, bd = 1e9; for (let k = 0; k < P.pts.length; k++) { const d = Math.hypot(P.pts[k][0] - car.x, P.pts[k][1] - car.z); if (d < bd) { bd = d; s0 = P.cum[k]; } } if (P.len - s0 < (mode === 'duessel' ? 300 : 600)) s0 = 0;
    pickVehicle(cfg.veh); const p = at(P, s0); Object.assign(car, { x: p.x, z: p.z, h: p.h, y: 0, vy: 0, v: cfg.v0, pitch: 0, roll: 0 });
    Object.assign(T, { active: 'ship', mode, cfg, path: P, s: s0, paused: false, shown: new Set(), hold: 0, cur: null });
    document.documentElement.classList.add('touring'); info((mode === 'duessel' ? 'Ab ins Boot! ' : 'Leinen los! ') + Math.round((P.len - s0) / 1000 * 10) / 10 + (mode === 'duessel' ? ' km auf der Düssel' : ' km auf dem Rhein')); toast(cfg.title + (mode === 'duessel' ? ' durch die Stadt' : ' auf dem Rhein') + ' – Maus ziehen zum Umsehen, Mausrad zoomt');
  }
  function stop(msg) { if (!T.active) return; Object.assign(look, { yaw: 0, pitch: 0, zoom: 1 }); const was = T.active; T.active = null; card.hidden = true; if (was === 'walk') walkEnd(); document.documentElement.classList.remove('touring'); if (msg) toast(msg); if (was === 'ship') { car.v = 0; } }
  function next() { if (T.active === 'walk') return walkNext(); if (T.active === 'heli') { T.i++; T.phase = 'go'; if (T.i >= T.list.length) { stop(D.era ? '🏁 Sanft gelandet – die ganze Residenzstadt gesehen.' : '🏁 Rundflug beendet – alle Orte gesehen!'); return; } info('Weiter zu: ' + T.list[T.i].name); } else if (T.active === 'ship') { T.hold = 0; T.cur = null; info('Weiter geht die Fahrt'); } }

  /* ---------- Autopilot je Bild ---------- */
  function step(dt, input) {
    if (!T.active) return false;
    if (input) { stop('Tour beendet – du steuerst selbst'); return false; }
    if (T.paused && T.active === 'walk') { car.v = 0; W.fig && W.fig.animate({ grounded: true }, W.walked, 0, dt); return true; }
    if (T.paused) { car.v *= Math.max(0, 1 - dt * 2); if (T.active === 'heli') { car.x += Math.sin(car.h) * car.v * dt; car.z += Math.cos(car.h) * car.v * dt; } return true; }
    return T.active === 'walk' ? walk(dt) : T.active === 'heli' ? heli(dt) : ship(dt);
  }
  function heli(dt) {
    const g = T.list[T.i], tall = /rheinturm|fernseh/i.test(g.name), R = D.era ? 70 : tall ? 130 : 85, alt = D.era ? 82 : tall ? 200 : 95, dx = g.x - car.x, dz = g.z - car.z, d = Math.hypot(dx, dz);
    let wantY;
    if (T.phase === 'go') {
      const want = Math.atan2(dx, dz), diff = angDiff(want, car.h), turn = Math.max(-0.75, Math.min(0.75, diff * 1.6));
      car.h += turn * dt; const vt = D.era ? (Math.abs(diff) > 0.9 ? 6 : Math.min(20, 6 + (d - R) * 0.1)) : Math.abs(diff) > 0.9 ? 12 : Math.min(48, 10 + (d - R) * 0.18); car.v += (vt - car.v) * Math.min(1, dt * 0.8);
      car.x += Math.sin(car.h) * car.v * dt; car.z += Math.cos(car.h) * car.v * dt; car.roll += (-turn * 0.35 - car.roll) * Math.min(1, dt * 3);
      wantY = alt + (d > 700 ? 40 : 0);
      if (d < R + 12) { T.phase = 'orbit'; T.t = 0; T.ang = Math.atan2(car.x - g.x, car.z - g.z); showCard(g, (D.era ? '🎈 Station ' : '🚁 Station ') + (T.i + 1) + ' von ' + T.list.length); }
    } else {
      T.t += dt; const w = (D.era ? 6 : 13) / R; T.ang += w * dt; const px = g.x + Math.sin(T.ang) * R, pz = g.z + Math.cos(T.ang) * R;
      const nh = Math.atan2(Math.cos(T.ang), -Math.sin(T.ang)); car.v = D.era ? 7 : 13; car.x += (px - car.x) * Math.min(1, dt * 2); car.z += (pz - car.z) * Math.min(1, dt * 2); car.h += angDiff(nh, car.h) * Math.min(1, dt * 2); car.roll += (0.18 - car.roll) * Math.min(1, dt * 2);
      wantY = alt - 20; if (T.t > (D.era ? 16 : 14)) next();
    }
    car.y += (wantY - car.y) * Math.min(1, dt * 0.6); car.pitch += (-0.2 * car.v / 60 - car.pitch) * Math.min(1, dt * 3);
    return true;
  }
  function ship(dt) {
    const P = T.path, c = T.cfg; let vt = c.v;
    // Orte am Ufer: langsamer werden, Karte zeigen
    if (!T.cur) for (const g of sights) { if (T.shown.has(g.name)) continue; const ahead = at(P, T.s + c.look), d = Math.hypot(g.x - ahead.x, g.z - ahead.z); if (d < c.near) { T.cur = g; T.shown.add(g.name); T.hold = 0; showCard(g, c.icon + ' Am Ufer · ' + T.shown.size + '. Halt'); break; } }
    if (T.cur) { T.hold += dt; vt = c.slow; if (T.hold > 12) { T.cur = null; info('Weiter geht die Fahrt'); } }
    car.v += (vt - car.v) * Math.min(1, dt * 0.5); T.s += car.v * dt;
    if (T.s >= P.len - 5) { stop(c.end); return true; }
    const p = at(P, T.s), p2 = at(P, T.s + (T.mode === 'duessel' ? 8 : 25)); car.x = p.x; car.z = p.z; car.h += angDiff(Math.atan2(p2.x - p.x, p2.z - p.z), car.h) * Math.min(1, dt * 1.2); car.y = 0;
    car.pitch = Math.sin(performance.now() / 1300) * 0.012; car.roll = Math.sin(performance.now() / 1700) * 0.02;
    return true;
  }
  // Kamera während der Tour: beim Umkreisen auf den Ort schauen, beim Schiff seitlich mit Blick aufs Ufer
  // Umsehen während der Tour: Maus/Finger ziehen dreht den Blick um Schiff bzw. Hubschrauber, Mausrad zoomt, Doppelklick setzt zurück
  const look = { yaw: 0, pitch: 0, zoom: 1 }; let drag = null;
  const onGl = (e) => e.target && (e.target.id === 'gl' || e.target.tagName === 'CANVAS');
  addEventListener('pointerdown', (e) => { if (T.active && onGl(e)) drag = { x: e.clientX, y: e.clientY }; });
  addEventListener('pointermove', (e) => { if (!drag || !T.active) return; look.yaw -= (e.clientX - drag.x) * 0.006; look.pitch = Math.max(-0.5, Math.min(0.9, look.pitch + (e.clientY - drag.y) * 0.004)); drag = { x: e.clientX, y: e.clientY }; });
  addEventListener('pointerup', () => (drag = null)); addEventListener('pointercancel', () => (drag = null));
  addEventListener('wheel', (e) => { if (T.active && onGl(e)) look.zoom = Math.max(0.35, Math.min(3, look.zoom * (1 + e.deltaY * 0.001))); }, { passive: true });
  addEventListener('dblclick', (e) => { if (T.active && onGl(e)) Object.assign(look, { yaw: 0, pitch: 0, zoom: 1 }); });
  function cam() { const c0 = cam1(); return c0 && T.active === 'walk' ? camClear(c0) : c0; }
  // Kamera vom Kopf der Figur aus prüfen: trifft der Blickstrahl ein Haus, rückt sie davor und etwas höher
  function camClear(c) { if (!blocked) return c; const hx = car.x, hz = car.z, hy = 1.7, dx = c.want.x - hx, dy = c.want.y - hy, dz = c.want.z - hz, L = Math.hypot(dx, dz) || 1; let d = L;
    for (let s = 0.5; s <= L + 0.6; s += 0.25) { const k = s / L; if (blocked(hx + dx * k, hz + dz * k, hy + dy * k - 0.5)) { d = Math.max(1.1, s - 0.7); break; } }
    if (d < L) { const k = d / L; c.want.set(hx + dx * k, hy + dy * k + (1 - k) * 2.2, hz + dz * k); c.k = Math.max(c.k, 7); } return c; }
  function cam1() { const c = cam0(); if (!c) return null; if (!look.yaw && !look.pitch && look.zoom === 1) return c;
    const cx = car.x, cy = car.y, cz = car.z, rot = (v) => { const dx = v.x - cx, dz = v.z - cz, co = Math.cos(look.yaw), si = Math.sin(look.yaw); v.x = cx + dx * co + dz * si; v.z = cz - dx * si + dz * co; return v; };
    const w = rot(c.want.clone()), a = rot(c.at.clone()); w.x = cx + (w.x - cx) * look.zoom; w.z = cz + (w.z - cz) * look.zoom; w.y = cy + (w.y - cy) * look.zoom + look.pitch * 25 * look.zoom; a.y -= look.pitch * 18;
    return { want: w, at: a, k: Math.max(c.k, 4), look: true }; }
  function cam0() {
    if (!T.active) return null;
    if (T.active === 'walk') { const st = W.cur >= 0 && W.data.stations[W.cur]; if (st) { const fx = st.fx ?? st.x, fz = st.fz ?? st.z, dx = car.x - fx, dz = car.z - fz, l = Math.hypot(dx, dz) || 1, bx = l > 3 ? dx / l : -Math.sin(car.h), bz = l > 3 ? dz / l : -Math.cos(car.h); return { want: new THREE.Vector3(car.x + bx * 9 - bz * 4, 6, car.z + bz * 9 + bx * 4), at: new THREE.Vector3((car.x + fx) / 2, 4, (car.z + fz) / 2), k: 1.2 }; }
      return { want: new THREE.Vector3(car.x - Math.sin(car.h) * 8, 4.2, car.z - Math.cos(car.h) * 8), at: new THREE.Vector3(car.x + Math.sin(car.h) * 6, 1.6, car.z + Math.cos(car.h) * 6), k: 2.5 }; }
    if (T.active === 'heli' && T.phase === 'orbit') { const g = T.list[T.i], dx = car.x - g.x, dz = car.z - g.z, l = Math.hypot(dx, dz) || 1; return { want: new THREE.Vector3(car.x + dx / l * 55, car.y + 22, car.z + dz / l * 55), at: new THREE.Vector3(g.x, 18, g.z), k: 1.2 }; }
    if (T.active === 'heli') return { want: new THREE.Vector3(car.x - Math.sin(car.h) * 30, car.y + 12, car.z - Math.cos(car.h) * 30), at: new THREE.Vector3(car.x + Math.sin(car.h) * 40, car.y - 15, car.z + Math.cos(car.h) * 40), k: 1.5 };
    const C = T.cfg.cam; if (T.cur) { const g = T.cur; return { want: new THREE.Vector3(car.x - Math.sin(car.h) * C[2] + (car.x - g.x) * 0.06, C[3], car.z - Math.cos(car.h) * C[2] + (car.z - g.z) * 0.06), at: new THREE.Vector3(g.x, 12, g.z), k: 0.8 }; }
    return { want: new THREE.Vector3(car.x - Math.sin(car.h) * C[0], C[1], car.z - Math.cos(car.h) * C[0]), at: new THREE.Vector3(car.x + Math.sin(car.h) * C[0], C[1] * 0.2, car.z + Math.cos(car.h) * C[0]), k: 1.5 };
  }

  /* ---------- Altstadt-Tour zu Fuß (Daten: data/duesseldorf/altstadt-tour.json, kuratiert aus der echten Stadtführung) ---------- */
  const W = { data: null, path: null, stS: [], k: 0, cur: -1, s: 0, walked: 0, hold: 0, fig: null, line: null, lang: (() => { try { return localStorage.getItem('eu-tour-lang') || 'de'; } catch (e) { return 'de'; } })(), atEnd: false };
  const L = (o) => (o ? o[W.lang] || o.de || '' : '');
  const langBtn = () => { const b = $('tourlang'); b.hidden = T.active !== 'walk'; b.textContent = W.lang === 'de' ? '🇬🇧 EN' : '🇩🇪 DE'; };
  const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  function walkInfo(o) { clearTimeout(miniT); card.classList.remove('mini'); card.hidden = false; $('tourimg').hidden = true; $('tourcredit').hidden = true; $('tourstep').textContent = '🚶 ' + L(W.data.title); $('tourname').textContent = W.atEnd ? (W.lang === 'de' ? 'Ende der Tour' : 'End of the tour') : (W.lang === 'de' ? 'Los geht’s' : 'Let’s go'); $('tourdesc').innerHTML = esc(L(o)); }
  function showStation(i) {
    const st = W.data.stations[i]; card.hidden = false; $('tourstep').textContent = '🚶 ' + (W.lang === 'de' ? 'Station ' : 'Stop ') + (i + 1) + (W.lang === 'de' ? ' von ' : ' of ') + W.data.stations.length;
    $('tourname').textContent = L(st.title); $('tourdesc').innerHTML = esc(L(st.text)) + (st.fact ? '<span class="tourfact">💡 ' + esc(L(st.fact)) + '</span>' : '');
    const im = $('tourimg'); im.innerHTML = ''; im.hidden = !st.img; if (st.img) { const a = document.createElement('a'); a.href = st.img; a.target = '_blank'; a.rel = 'noopener'; const g = new Image(); g.referrerPolicy = 'no-referrer'; g.src = st.img; g.alt = L(st.title); g.onerror = () => (im.hidden = true); a.append(g); im.append(a); }
    const cr = $('tourcredit'); cr.hidden = !st.credit; cr.textContent = st.credit ? '📷 ' + st.credit : '';
  }
  // Reisegruppe: Gäste laufen hinter Daniel her, zwischen den Stationen wird geplaudert (Sprechblase über dem Kopf + Verlauf in der Karte)
  const G = { figs: [], chat: [], bubble: null, bubT: 0, said: new Set() };
  const OFFS = [[2.3, 0.55], [3.4, -0.6], [4.6, 0.25], [5.7, -0.45], [6.9, 0.5]];
  function bubbleTex(text) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), W2 = 560; x.font = '600 30px system-ui, sans-serif';
    const words = text.split(' '), lines = []; let ln = '';
    for (const w of words) { const t = ln ? ln + ' ' + w : w; if (x.measureText(t).width > W2 - 50 && ln) { lines.push(ln); ln = w; } else ln = t; } if (ln) lines.push(ln);
    const H = 30 + lines.length * 38 + 26; c.width = W2; c.height = H; x.font = '600 30px system-ui, sans-serif';
    x.fillStyle = 'rgba(255,252,240,.96)'; x.strokeStyle = '#2a2218'; x.lineWidth = 4; x.beginPath(); x.roundRect(4, 4, W2 - 8, H - 30, 22); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(W2 / 2 - 16, H - 28); x.lineTo(W2 / 2, H - 4); x.lineTo(W2 / 2 + 16, H - 28); x.fill(); x.stroke(); x.fillRect(W2 / 2 - 14, H - 32, 28, 6);
    x.fillStyle = '#221c14'; x.textBaseline = 'top'; lines.forEach((l, i) => x.fillText(l, 26, 22 + i * 38));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { t, ar: H / W2 };
  }
  function say(line) {
    const who = line.who === 'daniel' ? { name: 'Daniel', icon: '😎' } : (W.data.guests || []).find((g) => g.id === line.who) || { name: line.who, icon: '💬' };
    const text = line[W.lang] || line.de;
    G.chat.push({ who, text }); if (G.chat.length > 4) G.chat.shift();
    if (G.bubble) { scene.remove(G.bubble); G.bubble.material.map.dispose(); G.bubble.material.dispose(); }
    const { t, ar } = bubbleTex(text), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false })); sp.renderOrder = 10; sp.scale.set(3.4, 3.4 * ar, 1);
    sp.userData.fig = line.who === 'daniel' ? W.fig : (G.figs.find((f) => f.id === line.who) || {}).fig; G.bubble = sp; G.bubT = Math.max(5, text.length * 0.075); scene.add(sp);
    if (VO.on && line.vo) { const a = VO.a; a.onloadedmetadata = () => { if (G.bubble === sp && isFinite(a.duration)) G.bubT = a.duration + 1.4; }; a.src = 'audio/vo/' + W.lang + '/' + line.vo + '.mp3'; a.play().catch(() => {}); }
    if (W.cur < 0 && !W.atEnd) chatCard();
  }
  function chatCard() { $('tourdesc').innerHTML = G.chat.map((c) => '<span class="tourchat"><b>' + c.who.icon + ' ' + esc(c.who.name) + ':</b> ' + esc(c.text) + '</span>').join(''); }
  function guestsShow(on) {
    if (on && !G.figs.length) for (const g of W.data.guests || []) { const f = person(g.look); scene.add(f.group); G.figs.push({ id: g.id, fig: f, x: 0, z: 0, h: 0, walked: 0 }); }
    for (const f of G.figs) f.fig.group.visible = on;
    if (!on && G.bubble) { scene.remove(G.bubble); G.bubble = null; }
  }
  const pathAt = (s) => { const P = W.path; s = Math.max(0, Math.min(P.len, s)); let i = 1; while (i < P.cum.length - 1 && P.cum[i] < s) i++; const a = P.pts[i - 1], b = P.pts[i] || a, l = (P.cum[i] - P.cum[i - 1]) || 1, u = Math.max(0, Math.min(1, (s - P.cum[i - 1]) / l)); return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, ux: (b[0] - a[0]) / l, uz: (b[1] - a[1]) / l }; };
  function guests(dt, moving) {
    const st = W.cur >= 0 ? W.data.stations[W.cur] : null;
    G.figs.forEach((g, i) => {
      const [back, side] = OFFS[i % OFFS.length], p = pathAt(W.s - back), tx = p.x - p.uz * side, tz = p.z + p.ux * side;
      const dx = tx - g.x, dz = tz - g.z, d = Math.hypot(dx, dz);
      let sp = 0; if (d > 25) { g.x = tx; g.z = tz; } else if (d > 0.02) { sp = Math.min(d * Math.min(1, dt * 6), (moving ? 6 : 2.4) * dt); g.x += dx / d * sp; g.z += dz / d * sp; g.walked += sp; }
      g.vel = (g.vel || 0) + (sp / Math.max(dt, 1e-3) - (g.vel || 0)) * Math.min(1, dt * 8);
      const lookX = st ? (st.fx ?? st.x) : g.x + dx, lookZ = st ? (st.fz ?? st.z) : g.z + dz, want = g.vel > 0.6 ? (d > 0.4 ? Math.atan2(dx, dz) : Math.atan2(p.ux, p.uz)) : st ? Math.atan2(lookX - g.x, lookZ - g.z) : g.h;
      let a = want - g.h; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; g.h += a * Math.min(1, dt * 5);
      g.fig.group.position.set(g.x, 0, g.z); g.fig.group.rotation.y = g.h; g.fig.animate({ grounded: true }, g.walked, g.vel > 0.35 ? g.vel * 0.76 : 0, dt);
    });
    if (G.bubble) { G.bubT -= dt; const f = G.bubble.userData.fig; if (f) G.bubble.position.set(f.group.position.x, 2.55 + G.bubble.scale.y / 2, f.group.position.z); if (G.bubT <= 0) { scene.remove(G.bubble); G.bubble.material.map.dispose(); G.bubble.material.dispose(); G.bubble = null; } }
    // Gespräch auf dem Weg zur nächsten Station: Zeilen gleichmäßig über die Strecke verteilt
    if (!moving || W.cur >= 0 || W.atEnd) return;
    const k = W.k, S = W.data.stations[k], talk = S && S.talk; if (!talk || !talk.length) return;
    const s0 = W.stS[k - 1] || 0, s1 = W.stS[k], f = (W.s - s0) / Math.max(1, s1 - s0), L = s1 - s0, n = talk.length;
    for (let j = 0; j < n; j++) { const key = k + ':' + j; if (G.said.has(key)) continue; const at = L < 40 ? 0.15 : 0.06 + j * (0.86 / n); if (f >= at && (!G.bubble || G.bubT < 1.2 || L < 40)) { G.said.add(key); say(talk[j]); } break; }
  }
  async function startWalk() {
    if (city !== 'duesseldorf') return toast('Die Altstadt-Tour gibt es in Düsseldorf Mitte');
    if (!W.data) { try { W.data = await (await fetch('data/duesseldorf/altstadt-tour.json')).json(); } catch (e) { return toast('Tourdaten fehlen'); } }
    const S = W.data.stations; let pts = [], stS = [];
    if (W.data.path && W.data.stS) { pts = W.data.path.map((p) => [p[0], p[1]]); stS = W.data.stS.slice(); }   // Fußweg über echte Gassen (tools/bake-walk.mjs)
    else { const push = (x, z) => { const l = pts[pts.length - 1]; if (!l || Math.hypot(x - l[0], z - l[1]) > 0.3) pts.push([x, z]); }; const idx = [];
      for (let i = 0; i < S.length; i++) { if (i) { const R = route(S[i - 1].x, S[i - 1].z, S[i].x, S[i].z); if (R && R.len < Math.hypot(S[i].x - S[i - 1].x, S[i].z - S[i - 1].z) * 3) for (const p of R.pts) push(p[0], p[1]); } push(S[i].x, S[i].z); idx.push(pts.length - 1); }
      const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); stS = idx.map((k) => c[k]); }
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    W.path = { pts, cum, len: cum[cum.length - 1] }; W.stS = stS;
    // Weg als goldene Linie am Boden, damit man ihn auf der Karte nachlaufen kann
    if (W.line) scene.remove(W.line);
    const g = new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(p[0], 0.35, p[1])));
    W.line = new THREE.Line(g, new THREE.LineDashedMaterial({ color: 0xffc83a, dashSize: 2.2, gapSize: 1.4, fog: false })); W.line.computeLineDistances(); W.line.renderOrder = 2; scene.add(W.line);
    if (!W.fig) { W.fig = person(CHARS.daniel.look); scene.add(W.fig.group); }
    W.fig.group.visible = true; Object.assign(W, { k: 1, cur: 0, s: 0, walked: 0, hold: 0, atEnd: false });
    G.said.clear(); G.chat = []; guestsShow(true); { const p0 = pathAt(0); G.figs.forEach((f, i) => { const [bk, sd] = OFFS[i % OFFS.length]; f.x = p0.x - p0.ux * bk - p0.uz * sd; f.z = p0.z - p0.uz * bk + p0.ux * sd; f.h = Math.atan2(p0.ux, p0.uz); }); }
    Object.assign(car, { x: pts[0][0], z: pts[0][1], y: 0, v: 0, vy: 0 }); if (pts[1]) car.h = Math.atan2(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
    Object.assign(T, { active: 'walk', paused: false }); document.documentElement.classList.add('touring', 'walktour'); langBtn();
    showStation(0); W.hold = 0; toast('🚶 ' + L(W.data.title) + ' · ' + S.length + (W.lang === 'de' ? ' Stationen, ca. ' : ' stops, approx. ') + (W.path.len / 1000).toFixed(1).replace('.', W.lang === 'de' ? ',' : '.') + ' km');
  }
  function walkNext() {
    if (W.cur >= 0) { W.cur = -1; if (W.k >= W.data.stations.length) { W.atEnd = true; walkInfo(W.data.outro); setTimeout(() => { if (T.active === 'walk' && W.atEnd) stop(W.lang === 'de' ? '🏁 Altstadt-Tour geschafft!' : '🏁 Old Town tour complete!'); }, 12000); return; }
      const st = W.data.stations[W.k]; card.hidden = false; $('tourimg').hidden = true; $('tourcredit').hidden = true; $('tourstep').textContent = '🚶 ' + (W.lang === 'de' ? 'Weiter zu Station ' : 'On to stop ') + (W.k + 1); $('tourname').textContent = L(st.title); G.chat = []; $('tourdesc').textContent = ''; return; }
    if (W.atEnd) return stop(W.lang === 'de' ? '🏁 Altstadt-Tour geschafft!' : '🏁 Old Town tour complete!');
    W.s = W.stS[W.k]; arrive();   // während des Laufens: direkt zur nächsten Station springen
  }
  function arrive() { W.cur = W.k; W.k++; W.hold = 0; car.v = 0; clearDest && clearDest(); showStation(W.cur); }
  function walk(dt) {
    const P = W.path; let v = 0;
    if (W.cur >= 0 || W.atEnd) { W.hold += dt; if (W.cur >= 0 && W.hold > 75) walkNext(); }   // an der Station: Zeit zum Lesen, danach geht es allein weiter
    else { v = 4.2; W.s = Math.min(W.stS[W.k], W.s + v * dt); W.walked += v * dt; if (W.s >= W.stS[W.k] - 0.05) arrive(); }
    let i = 1; while (i < P.cum.length - 1 && P.cum[i] < W.s) i++;
    const a = P.pts[i - 1], b = P.pts[i] || a, u = Math.max(0, Math.min(1, (W.s - P.cum[i - 1]) / ((P.cum[i] - P.cum[i - 1]) || 1)));
    car.x = a[0] + (b[0] - a[0]) * u; car.z = a[1] + (b[1] - a[1]) * u; car.y = 0; car.v = v;
    if (v) { const want = Math.atan2(b[0] - a[0], b[1] - a[1]); let d = want - car.h; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; car.h += d * Math.min(1, dt * 8); }
    else if (W.cur >= 0) { const st = W.data.stations[W.cur], fx = st.fx ?? st.x, fz = st.fz ?? st.z; if (Math.hypot(fx - car.x, fz - car.z) > 2) { const want = Math.atan2(fx - car.x, fz - car.z); let d = want - car.h; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; car.h += d * Math.min(1, dt * 3); } }
    W.fig.group.position.set(car.x, 0, car.z); W.fig.group.rotation.y = car.h; W.fig.animate({ grounded: true }, W.walked, v ? 3.2 : 0, dt, W.cur >= 0 && W.hold < 2.2 ? W.hold : 0);
    guests(dt, !!v);
    return true;
  }
  function walkEnd() { voStop(); if (W.fig) W.fig.group.visible = false; guestsShow(false); if (W.line) { scene.remove(W.line); W.line = null; } clearDest && clearDest(); document.documentElement.classList.remove('walktour'); $('tourlang').hidden = true; $('tourcredit').hidden = true; W.cur = -1; car.v = 0; }

  return { T, W, G, startHeli, startShip, startWalk, stop, step, cam, next, rhinePath, duesselPath, look };
}
