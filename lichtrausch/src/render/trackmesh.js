// Baut aus den Streckendaten die Szene: Bahn, Leuchtkanten, Wände, Tunnel, Sprünge, Kulisse.
import * as THREE from '../../vendor/three.module.js';
import { createBuilder, solidMaterial, glowMaterial, matrix } from './geo.js';
import { rng } from '../util.js';

const C = (h) => new THREE.Color(h);

function corridorTest(P, margin) {
  // liegt (x,z) innerhalb dieses Korridors?
  return (x, z, y) => { for (let i = 0; i < P.n; i++) { const dx = x - P.x[i], dz = z - P.z[i]; if (dx * dx + dz * dz < (P.hw[i] - margin) ** 2 && Math.abs(y - P.y[i]) < 5) return true; } return false; };
}

function ribbon(track, P, th, solid, glow, others, lift) {
  const edge = C(th.edge), edge2 = C(th.edge2), road = C(th.road), warn = C('#ffd23c');
  const n = P.closed ? P.n : P.n - 1;
  const at = (i, d, h = 0) => [P.x[i] + P.nx[i] * d + P.ux[i] * (h + lift), P.y[i] + P.uy[i] * (h + lift), P.z[i] + P.nz[i] * d + P.uz[i] * (h + lift)];
  for (let i = 0; i < n; i++) {
    const j = P.idx(i + 1);
    if (P.gap[i] || P.gap[j]) continue;
    const a = P.hw[i], b = P.hw[j], band = Math.floor(i / 3) % 2;
    const inLoop = P.loop[i] >= 0;
    solid.quad(at(i, -a), at(i, a), at(j, b), at(j, -b), road, (band ? 1.18 : 0.95) * (inLoop ? 1.7 : 1));
    // Außenseite des Loopings mit Leuchtkanten, damit er von weitem als Ring zu lesen ist
    if (inLoop) { for (const s of [-1, 1]) glow.quad(at(i, s * a * 0.82, -2.25), at(j, s * b * 0.82, -2.25), at(j, s * (b * 0.82 - 0.5), -2.25), at(i, s * (a * 0.82 - 0.5), -2.25), s < 0 ? edge : edge2, 0.9); if (i % 3 === 0) glow.quad(at(i, -a + 0.8, 0.08), at(i, a - 0.8, 0.08), at(j, b - 0.8, 0.08), at(j, -b + 0.8, 0.08), edge, 0.22); }
    // Seitenschürze, damit die Bahn Körper hat
    for (const s of [-1, 1]) solid.quad(at(i, s * a), at(j, s * b), at(j, s * b * 0.82, -2.2), at(i, s * a * 0.82, -2.2), road, 0.9, 0.9, 0.25, 0.25);
    // Querstreifen und Mittelmarke geben das Tempogefühl
    if (i % 5 === 0) glow.quad(at(i, -a + 0.6, 0.04), at(i, a - 0.6, 0.04), at(j, b - 0.6, 0.04), at(j, -b + 0.6, 0.04), edge2, 0.1);
    if (i % 4 < 2) glow.quad(at(i, -0.18, 0.05), at(i, 0.18, 0.05), at(j, 0.18, 0.05), at(j, -0.18, 0.05), edge, 0.4);
    for (const s of [-1, 1]) {
      const color = s < 0 ? edge : edge2;
      const mid = at(i, s * (a - 0.4));
      if (others.some((inside) => inside(mid[0], mid[2], mid[1]))) continue;
      // Bodenleiste, halbdurchsichtige Wand, helle Oberkante
      glow.quad(at(i, s * (a - 0.7), 0.06), at(i, s * a, 0.06), at(j, s * b, 0.06), at(j, s * (b - 0.7), 0.06), color, 0.9);
      glow.quad(at(i, s * a, 0.05), at(j, s * b, 0.05), at(j, s * b, 1.35), at(i, s * a, 1.35), color, 0.2, 0.2, 0.02, 0.02);
      solid.quad(at(i, s * a, 1.3), at(j, s * b, 1.3), at(j, s * b, 1.46), at(i, s * a, 1.46), color, 0.95);
      // Pfeile in scharfen Kurven an der Außenseite
      if (Math.abs(P.k[i]) > 1 / 75 && -s === Math.sign(P.k[i]) && i % 4 === 0) {
        const w = s * (a - 0.05);
        const along = (m, h) => { const q = at(i, w, h); q[0] += P.tx[i] * m; q[2] += P.tz[i] * m; return q; };
        glow.quad(along(0, 1.7), along(1.4, 2.45), along(2.4, 2.45), along(1, 1.7), warn, 0.85);
        glow.quad(along(0, 3.2), along(1.4, 2.45), along(2.4, 2.45), along(1, 3.2), warn, 0.85);
      }
    }
    // Tunnel: Ringe und matte Decke
    if (P.tunnel[i]) {
      const R = (k, idx, hw) => { const ang = (k / 8) * Math.PI; return at(idx, -Math.cos(ang) * (hw + 1), Math.sin(ang) * hw * 0.72 + 0.4); };
      for (let k = 0; k < 8; k++) {
        solid.quad(R(k, i, a), R(k + 1, i, a), R(k + 1, j, b), R(k, j, b), road, k % 2 ? 1.5 : 1.1);
        if (i % 6 === 0) glow.quad(R(k, i, a - 0.15), R(k + 1, i, a - 0.15), R(k + 1, j, b - 0.15), R(k, j, b - 0.15), i % 12 === 0 ? edge : edge2, 0.75);
      }
      for (const k of [2, 6]) glow.quad(R(k, i, a - 0.2), R(k + 0.12, i, a - 0.2), R(k + 0.12, j, b - 0.2), R(k, j, b - 0.2), edge, 0.8);
    }
  }
}

export function buildTrackScene(track, quality = 'high') {
  const group = new THREE.Group(), th = track.theme;
  const solid = createBuilder(), glow = createBuilder();
  const edge = C(th.edge), edge2 = C(th.edge2), deco = C(th.deco), warn = C('#ffd23c'), white = C('#ffffff');
  const random = rng(track.id.length * 977 + track.id.charCodeAt(0));

  if (track.arena) {
    const A = track.arena, r = A.r, steps = A.shape === 'circle' ? 96 : 4;
    const corner = (i) => { if (A.shape === 'circle') { const a = (i / steps) * Math.PI * 2; return [Math.sin(a) * r, Math.cos(a) * r]; } return [[-r, -r], [r, -r], [r, r], [-r, r]][i % 4]; };
    const fl = createBuilder();
    for (let i = 0; i < steps; i++) {
      const [x, z] = corner(i), [u, v] = corner(i + 1);
      fl.tri([0, -0.06, 0], [x, -0.06, z], [u, -0.06, v], C(th.road));
      glow.quad([x, 0, z], [u, 0, v], [u, 4, v], [x, 4, z], edge, 0.35, 0.35, 0.02, 0.02);
      solid.quad([x, 3.9, z], [u, 3.9, v], [u, 4.2, v], [x, 4.2, z], edge);
      solid.quad([x, 0, z], [u, 0, v], [u, 0.3, v], [x, 0.3, z], edge2);
    }
    group.add(new THREE.Mesh(fl.build(), solidMaterial()));
    for (let k = -r; k <= r; k += 10) {
      const w = A.shape === 'circle' ? Math.sqrt(Math.max(0, r * r - k * k)) : r;
      glow.quad([k - 0.07, 0.02, -w], [k + 0.07, 0.02, -w], [k + 0.07, 0.02, w], [k - 0.07, 0.02, w], edge2, 0.22);
      glow.quad([-w, 0.02, k - 0.07], [-w, 0.02, k + 0.07], [w, 0.02, k + 0.07], [w, 0.02, k - 0.07], edge2, 0.22);
    }
    for (const [x, z, pr] of A.pillars) {
      solid.add(new THREE.CylinderGeometry(pr, pr, 9, 12), C(th.road), matrix(x, 4.5, z), 0.6);
      for (const y of [0.2, 4.5, 9]) solid.add(new THREE.TorusGeometry(pr + 0.05, 0.14, 4, 24), y === 4.5 ? edge2 : edge, matrix(x, y, z, Math.PI / 2));
    }
  } else {
    const P = track.main;
    const branchTests = track.branches.map((b) => corridorTest(b.path, 0.8));
    ribbon(track, P, th, solid, glow, branchTests, 0);
    const mainTest = corridorTest(P, 0.8);
    for (const b of track.branches) ribbon(track, b.path, { ...th, edge: '#ffd23c', edge2: '#ffd23c' }, solid, glow, [mainTest], 0.03);
    // Sprungkanten
    for (const j of track.jumps) for (const [i, sign] of [[j.i0, -1], [P.idx(j.i1 + 1), 1]]) {
      const w = P.hw[i], at = (d, m, h) => [P.x[i] - P.tz[i] * d + P.tx[i] * m * sign, P.y[i] + h, P.z[i] + P.tx[i] * d + P.tz[i] * m * sign];
      solid.quad(at(-w, 0, 0.08), at(w, 0, 0.08), at(w, 1.1, 0.08), at(-w, 1.1, 0.08), warn);
      for (let k = 2; k < 6; k += 1.6) glow.quad(at(-w + 1, k, 0.09), at(w - 1, k, 0.09), at(w - 1, k + 0.5, 0.09), at(-w + 1, k + 0.5, 0.09), warn, 0.55);
      for (const s of [-1, 1]) solid.add(new THREE.BoxGeometry(0.5, 5, 0.5), warn, matrix(...at(s * (w + 0.6), 0, 2.5)));
    }
    // Rampen: Flanken bis zum Boden, Pfeile und helle Abbruchkante
    for (const j of track.jumps) {
      const prof = (k) => { const t = k / j.ramp; return j.height * t * t * t * (3 - 2 * t); };
      for (let k = 0; k < j.ramp; k++) {
        const i = P.idx(j.i0 - j.ramp + k), n2 = P.idx(i + 1), a = prof(k), c = prof(k + 1);
        const q = (idx, d, h) => [P.x[idx] + P.nx[idx] * d, P.y[idx] + h, P.z[idx] + P.nz[idx] * d];
        for (const s of [-1, 1]) {
          const w0 = s * (P.hw[i] + 0.15), w1 = s * (P.hw[n2] + 0.15);
          solid.quad(q(i, w0, -a), q(n2, w1, -c), q(n2, w1, 0), q(i, w0, 0), warn, 0.28, 0.28, 0.75, 0.75);
          solid.quad(q(i, w0, 1.5), q(n2, w1, 1.5), q(n2, w1, 1.8), q(i, w0, 1.8), warn);
        }
        if (k % 4 === 1) { const w = P.hw[i] * 0.55; for (const s of [-1, 1]) glow.quad(q(i, s * w, 0.14), q(P.idx(i + 2), 0, 0.14 + c - a), q(P.idx(i + 3), 0, 0.14 + (c - a) * 1.5), q(P.idx(i + 1), s * w, 0.14 + (c - a) * 0.5), warn, 0.85); }
      }
      const e = j.i0, w = P.hw[e];
      const q = (d, h) => [P.x[e] + P.nx[e] * d, P.y[e] + h, P.z[e] + P.nz[e] * d];
      solid.quad(q(-w, 0.05), q(w, 0.05), q(w, 0.32), q(-w, 0.32), white);
      if (j.kicker) {
        solid.quad(q(-w, -j.height), q(w, -j.height), q(w, 0.05), q(-w, 0.05), warn, 0.2, 0.2, 0.55, 0.55);
        for (const s of [-1, 1]) solid.add(new THREE.BoxGeometry(0.5, 5, 0.5), warn, matrix(...q(s * (w + 0.7), 2.5)));
      }
    }
    // Loopings: Anlauffeld (Haftfeld), Torpfosten und Stützen
    for (const l of track.loops) {
      for (let m = 36; m > 4; m -= 6) {
        const i = P.idx(l.first - Math.round(m / P.ds)), w = 4.5, q = (d, f) => [P.x[i] + P.nx[i] * d + P.tx[i] * f, P.y[i] + 0.13, P.z[i] + P.nz[i] * d + P.tz[i] * f];
        for (const s of [-1, 1]) glow.quad(q(s * w, 0), q(0, 2.4), q(0, 3.4), q(s * w, 1), white, 0.75);
      }
      const i = P.idx(l.first), w = P.hw[i];
      for (const s of [-1, 1]) solid.add(new THREE.BoxGeometry(0.7, 7, 0.7), white, matrix(P.x[i] + P.nx[i] * s * (w + 8.5), P.y[i] + 3.5, P.z[i] + P.nz[i] * s * (w + 8.5), 0, P.h[i]));
      let top = l.first; for (let k = l.first; k <= l.last; k++) if (P.y[k] > P.y[top]) top = k;
      const floorY = track.bounds.minY - 14;
      for (const s of [-1, 1]) {
        const x = P.x[top] + P.nx[top] * s * (P.hw[top] + 12), z = P.z[top] + P.nz[top] * s * (P.hw[top] + 12), h = P.y[top] + 2 - floorY;
        solid.add(new THREE.BoxGeometry(1.1, h, 1.1), C(th.road), matrix(x, floorY + h / 2, z, 0, P.h[top]), 0.5);
        solid.add(new THREE.BoxGeometry(1.3, 0.4, 1.3), edge, matrix(x, floorY + h, z, 0, P.h[top]));
        const ix = P.x[top] + P.nx[top] * s * (P.hw[top] + 0.3), iz = P.z[top] + P.nz[top] * s * (P.hw[top] + 0.3), len = Math.hypot(x - ix, z - iz);
        solid.add(new THREE.BoxGeometry(len, 0.35, 0.35), edge2, matrix((x + ix) / 2, P.y[top] + 1.6, (z + iz) / 2, 0, Math.atan2(-(iz - z), ix - x)));
      }
    }
    // Startlinie und Torbogen
    {
      const i = 0, w = P.hw[0], at = (d, m, h) => [P.x[i] - P.tz[i] * d + P.tx[i] * m, P.y[i] + h, P.z[i] + P.tx[i] * d + P.tz[i] * m];
      const cells = 12;
      for (let k = 0; k < cells; k++) for (let r = 0; r < 2; r++) { const d0 = -w + (k / cells) * w * 2, d1 = -w + ((k + 1) / cells) * w * 2; if ((k + r) % 2) solid.quad(at(d0, r, 0.07), at(d1, r, 0.07), at(d1, r + 1, 0.07), at(d0, r + 1, 0.07), white, 0.9); }
      for (const s of [-1, 1]) solid.add(new THREE.BoxGeometry(0.8, 9, 0.8), edge, matrix(...at(s * (w + 1.2), 0, 4.5)));
      solid.quad(at(-w - 1.5, 0, 8.4), at(w + 1.5, 0, 8.4), at(w + 1.5, 0, 9.2), at(-w - 1.5, 0, 9.2), edge, 0.9);
      glow.quad(at(-w - 1.5, 0, 6.6), at(w + 1.5, 0, 6.6), at(w + 1.5, 0, 8.4), at(-w - 1.5, 0, 8.4), edge2, 0.05, 0.05, 0.4, 0.4);
    }
    // Beschleunigungsfelder
    for (const q of track.pads) {
      const fx = Math.sin(q.h), fz = Math.cos(q.h), at = (d, m) => [q.x - fz * d + fx * m, q.y + 0.12, q.z + fx * d + fz * m];
      for (let k = 0; k < 3; k++) { const m = k * 1.8 - 2.6; glow.quad(at(-2.4, m), at(0, m + 1.8), at(0, m + 2.7), at(-2.4, m + 0.9), warn, 0.9); glow.quad(at(2.4, m), at(0, m + 1.8), at(0, m + 2.7), at(2.4, m + 0.9), warn, 0.9); }
    }
    // Sperrpylonen
    const red = C('#ff2f55');
    for (const q of track.blocks) {
      solid.add(new THREE.CylinderGeometry(q.r * 0.75, q.r, 2.6, 8), C('#240610'), matrix(q.x, q.y + 1.3, q.z), 0.5);
      for (const y of [0.35, 1.6, 2.6]) solid.add(new THREE.TorusGeometry(q.r * (1 - y * 0.09) + 0.05, 0.14, 4, 16), red, matrix(q.x, q.y + y, q.z, Math.PI / 2));
    }
    // Stützen unter hohen Abschnitten
    const base = track.bounds.minY - 14;
    for (let i = 0; i < P.n; i += 22) {
      if (P.gap[i] || P.loop[i] >= 0) continue; const h = P.y[i] - 2 - base; if (h < 4) continue;
      solid.add(new THREE.BoxGeometry(1.4, h, 1.4), C(th.road), matrix(P.x[i], base + h / 2, P.z[i], 0, P.h[i]), 0.5);
      glow.add(new THREE.BoxGeometry(1.6, 0.25, 1.6), edge2, matrix(P.x[i], base + h - 2, P.z[i], 0, P.h[i]));
    }
  }

  const solidMesh = new THREE.Mesh(solid.build(), solidMaterial()), glowMesh = new THREE.Mesh(glow.build(), glowMaterial());
  glowMesh.renderOrder = 2;
  group.add(solidMesh, glowMesh);

  // Bodengitter tief unten
  const b = track.bounds || { minX: -track.arena.r, maxX: track.arena.r, minZ: -track.arena.r, maxZ: track.arena.r, minY: 0 };
  const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, floor = track.arena ? -0.3 : b.minY - 14, span = 1300, step = quality === 'low' ? 52 : 26;
  const grid = [];
  for (let k = -span; k <= span; k += step) grid.push(cx + k, floor, cz - span, cx + k, floor, cz + span, cx - span, floor, cz + k, cx + span, floor, cz + k);
  if (!track.arena) { const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(grid, 3)); group.add(new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: th.grid }))); }

  // Türme rund um die Strecke, zwei Instanz-Netze
  const wanted = quality === 'low' ? 90 : quality === 'medium' ? 160 : 240;
  const spots = [];
  for (let tries = 0; tries < wanted * 12 && spots.length < wanted; tries++) {
    const x = b.minX - 190 + random() * (b.maxX - b.minX + 380), z = b.minZ - 190 + random() * (b.maxZ - b.minZ + 380), w = 5 + random() * 13;
    let near = Infinity;
    if (track.arena) near = Math.max(Math.abs(x), Math.abs(z)) - track.arena.r * 1.1;
    else for (const Q of [track.main, ...track.branches.map((q) => q.path)]) for (let i = 0; i < Q.n; i += 4) near = Math.min(near, Math.hypot(x - Q.x[i], z - Q.z[i]) - Q.hw[i]);
    if (near < w + 14) continue;
    const tall = random();
    spots.push({ x, z, w, h: 8 + tall * tall * (near > 60 ? 80 : 34), r: random() * 0.8, alt: random() < 0.35 });
  }
  const box = new THREE.BoxGeometry(1, 1, 1);
  const tb = createBuilder(); tb.add(box, C(th.fog).lerp(C('#000000'), 0.25), null, 0.5);
  const towers = new THREE.InstancedMesh(tb.build(), solidMaterial({ side: THREE.FrontSide }), spots.length);
  const bands = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: 0xffffff }), spots.length * 2);
  const m = new THREE.Matrix4();
  spots.forEach((s, i) => {
    towers.setMatrixAt(i, matrix(s.x, floor + s.h / 2, s.z, 0, s.r, 0, s.w, s.h, s.w));
    m.copy(matrix(s.x, floor + s.h, s.z, 0, s.r, 0, s.w * 1.04, 0.35, s.w * 1.04)); bands.setMatrixAt(i * 2, m); bands.setColorAt(i * 2, s.alt ? edge2 : deco);
    m.copy(matrix(s.x, floor + s.h * 0.55, s.z, 0, s.r, 0, s.w * 1.03, 0.18, s.w * 1.03)); bands.setMatrixAt(i * 2 + 1, m); bands.setColorAt(i * 2 + 1, (s.alt ? deco : edge).clone().multiplyScalar(0.45));
  });
  towers.computeBoundingSphere(); bands.computeBoundingSphere();
  group.add(towers, bands);

  // Sterne und Horizontlinie
  const stars = [];
  for (let i = 0; i < 500; i++) { const a = random() * Math.PI * 2, e = 0.04 + random() * 0.9, R = 1100; stars.push(cx + Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, cz + Math.sin(a) * Math.cos(e) * R); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
  group.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: th.deco, size: 2, sizeAttenuation: false, fog: false })));
  const ridge = []; let py = 30;
  for (let i = 0; i <= 90; i++) { const a = (i / 90) * Math.PI * 2, y = i === 90 ? 30 : 12 + random() * 70; if (i) { const a0 = ((i - 1) / 90) * Math.PI * 2, R = 950; ridge.push(cx + Math.cos(a0) * R, floor + py, cz + Math.sin(a0) * R, cx + Math.cos(a) * R, floor + y, cz + Math.sin(a) * R, cx + Math.cos(a) * R, floor + y, cz + Math.sin(a) * R, cx + Math.cos(a) * R, floor, cz + Math.sin(a) * R); } py = y; }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(ridge, 3));
  group.add(new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: th.edge2, fog: false, transparent: true, opacity: 0.35 })));

  group.traverse((o) => { o.matrixAutoUpdate = false; });
  return group;
}

export function disposeGroup(group) {
  group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((mm) => mm.dispose()); if (o.isInstancedMesh) o.dispose(); });
}
