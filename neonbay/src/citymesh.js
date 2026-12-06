// Statische Stadt als wenige zusammengefasste Netze je Kachel: Fassaden, Boden, Schilder.
import * as THREE from '../vendor/three.module.js';
import { createBuilder, col, mat } from './geo.js';
import { facadeTextures, signTexture, groundTexture, stripV, signUv } from './textures.js';
import { createRng } from './rng.js';
import { MAP, CHUNK } from './config.js';

const N = Math.ceil(600 / CHUNK);
const chunkOf = (x, z) => Math.max(0, Math.min(N - 1, Math.floor((z + 300) / CHUNK))) * N + Math.max(0, Math.min(N - 1, Math.floor((x + 300) / CHUNK)));

/* ---------- Fassaden ---------- */
const PLAIN = stripV(6);
const plainUv = [[0.5, (PLAIN[0] + PLAIN[1]) / 2], [0.5, (PLAIN[0] + PLAIN[1]) / 2], [0.5, (PLAIN[0] + PLAIN[1]) / 2], [0.5, (PLAIN[0] + PLAIN[1]) / 2]];
const arcadeArch = new THREE.TorusGeometry(1.05, 0.12, 5, 16, Math.PI);
function walls(B, x0, z0, x1, z1, y0, floors, fh, style, color, offset) {
  const faces = [
    { a: [x0, z1], b: [x1, z1], n: [0, 0, 1] }, { a: [x1, z0], b: [x0, z0], n: [0, 0, -1] },
    { a: [x1, z1], b: [x1, z0], n: [1, 0, 0] }, { a: [x0, z0], b: [x0, z1], n: [-1, 0, 0] }
  ];
  for (const f of faces) {
    const len = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]), bays = Math.max(1, Math.round(len / 3));
    for (let k = 0; k < floors; k++) {
      const s = typeof style === 'function' ? style(k) : style, v = stripV(s), u0 = (offset % 8) / 8, u1 = u0 + bays / 8;
      const y = y0 + k * fh, c = typeof color === 'function' ? color(k) : color;
      B.quad([f.a[0], y, f.a[1]], [f.b[0], y, f.b[1]], [f.b[0], y + fh, f.b[1]], [f.a[0], y + fh, f.a[1]], f.n, c, [[u0, v[0]], [u1, v[0]], [u1, v[1]], [u0, v[1]]]);
    }
  }
}
function slab(B, x0, y0, z0, x1, y1, z1, c) {                       // Quader mit einfarbiger Textur
  const old = B.flat; B.flat = plainUv; B.box(x0, y0, z0, x1, y1, z1, c, y0 > 0.5); B.flat = old;
}
function sideBand(B, side, from, to, depth, y0, y1, color) {
  const [ax, az, bx, bz, nx, nz] = side, x0 = ax + (bx - ax) * from, x1 = ax + (bx - ax) * to;
  const z0 = az + (bz - az) * from, z1 = az + (bz - az) * to;
  slab(B, Math.min(x0, x1, x0 + nx * depth, x1 + nx * depth), y0, Math.min(z0, z1, z0 + nz * depth, z1 + nz * depth),
    Math.max(x0, x1, x0 + nx * depth, x1 + nx * depth), y1, Math.max(z0, z1, z0 + nz * depth, z1 + nz * depth), color);
}
function sidePost(B, side, at, depth, y0, y1, width, color) {
  const [ax, az, bx, bz, nx, nz] = side, x = ax + (bx - ax) * at + nx * depth, z = az + (bz - az) * at + nz * depth;
  slab(B, x - width, y0, z - width, x + width, y1, z + width, color);
}
function profileArchitecture(B, b, sides, profile) {
  if (!profile || profile.id === 'neonbay') return;
  const kron = profile.id === 'kronhafen', sol = profile.kind === 'desert';
  const iron = col(kron ? '#455259' : '#514538'), pale = col(kron ? '#d4c5ad' : '#efd7a8');
  const roofY = b.h, width = b.x1 - b.x0, depth = b.z1 - b.z0;

  if (kron && b.architecture === 'sawtooth-warehouse' && width > 16 && depth > 14) {
    const count = Math.max(2, Math.min(4, Math.floor(Math.max(width, depth) / 10)));
    if (width >= depth) for (let i = 0; i < count; i++) {
      const x0 = b.x0 + width * i / count, x1 = b.x0 + width * (i + 1) / count, xm = (x0 + x1) / 2, peak = roofY + 2.1;
      B.quad([x0, roofY, b.z0], [xm, peak, b.z0], [xm, peak, b.z1], [x0, roofY, b.z1], [0.7, 0.7, 0], col('#849092'));
      B.quad([xm, peak, b.z0], [x1, roofY, b.z0], [x1, roofY, b.z1], [xm, peak, b.z1], [-0.7, 0.7, 0], col('#58666c'));
    } else for (let i = 0; i < count; i++) {
      const z0 = b.z0 + depth * i / count, z1 = b.z0 + depth * (i + 1) / count, zm = (z0 + z1) / 2, peak = roofY + 2.1;
      B.quad([b.x0, roofY, z0], [b.x1, roofY, z0], [b.x1, peak, zm], [b.x0, peak, zm], [0, 0.7, -0.7], col('#849092'));
      B.quad([b.x0, peak, zm], [b.x1, peak, zm], [b.x1, roofY, z1], [b.x0, roofY, z1], [0, 0.7, 0.7], col('#58666c'));
    }
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      if (width >= depth) slab(B, b.x0 + width * t - 0.13, roofY + 0.15, b.z0, b.x0 + width * t + 0.13, roofY + 0.45, b.z1, iron);
      else slab(B, b.x0, roofY + 0.15, b.z0 + depth * t - 0.13, b.x1, roofY + 0.45, b.z0 + depth * t + 0.13, iron);
    }
  }

  if (kron && b.architecture === 'artdeco') {
    const top = roofY + (b.top ? 1.2 : 0.4);
    for (const x of [b.x0 + 0.7, b.x1 - 1.05]) for (const z of [b.z0 - 0.16, b.z1 + 0.02])
      slab(B, x, 1, z, x + 0.34, Math.max(4, top), z + 0.14, pale);
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    slab(B, cx - 0.65, roofY, cz - 0.65, cx + 0.65, roofY + 4.5, cz + 0.65, iron);
    slab(B, cx - 1.3, roofY + 4.3, cz - 1.3, cx + 1.3, roofY + 4.65, cz + 1.3, pale);
  }

  if (kron && b.architecture === 'mansard-row') {
    const c = col('#564844'), cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    for (const [x, z] of [[b.x0 + 1.2, b.z0 + 1.2], [b.x1 - 2.4, b.z0 + 1.2], [b.x0 + 1.2, b.z1 - 2.4], [b.x1 - 2.4, b.z1 - 2.4]])
      slab(B, x, roofY, z, x + 1.2, roofY + 1.6, z + 1.2, c);
    slab(B, cx - 0.22, roofY, cz - 0.22, cx + 0.22, roofY + 2.8, cz + 0.22, iron);
  }

  if (kron && b.architecture === 'fire-escape' && sides.length && b.floors > 2) {
    const side = sides[0], levels = Math.min(b.floors - 1, 7), t0 = 0.6, t1 = 0.88;
    for (let k = 1; k <= levels; k++) {
      const y = k * b.floor - 0.12;
      sideBand(B, side, t0, t1, 0.72, y - 0.11, y + 0.03, iron);
      sideBand(B, side, t0, t0 + 0.035, 0.72, y + 0.04, y + 0.86, pale);
      sideBand(B, side, t1 - 0.035, t1, 0.72, y + 0.04, y + 0.86, pale);
      sideBand(B, side, t0, t1, 0.72, y + 0.82, y + 0.9, iron);
    }
    sideBand(B, side, t0 - 0.025, t0, 0.72, b.floor, levels * b.floor + 0.95, iron);
  }

  if (sol && b.architecture === 'mission-house') {
    const x = b.x0 + 1.3, z = b.z0 + 1.3, y = roofY;
    slab(B, x, y, z, x + 2.2, y + 3.6, z + 2.2, pale);
    slab(B, x - 0.25, y + 3.45, z - 0.25, x + 2.45, y + 3.7, z + 2.45, col('#a95743'));
    B.add(new THREE.ConeGeometry(1.55, 1.8, 4), mat(x + 1.1, y + 4.55, z + 1.1, 0, Math.PI / 4), col('#b9674c'));
    slab(B, x + 0.8, y + 0.6, z - 0.08, x + 1.4, y + 2.25, z + 0.05, iron);
  }

  if (sol && b.architecture === 'adobe-courtyard') {
    const parapet = col('#a85c43'), tank = col('#79685a'), cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    slab(B, b.x0 + 0.3, roofY, b.z0 + 0.3, b.x1 - 0.3, roofY + 0.95, b.z0 + 0.6, parapet);
    slab(B, b.x0 + 0.3, roofY, b.z1 - 0.6, b.x1 - 0.3, roofY + 0.95, b.z1 - 0.3, parapet);
    slab(B, b.x0 + 0.3, roofY, b.z0 + 0.6, b.x0 + 0.6, roofY + 0.95, b.z1 - 0.6, parapet);
    slab(B, b.x1 - 0.6, roofY, b.z0 + 0.6, b.x1 - 0.3, roofY + 0.95, b.z1 - 0.6, parapet);
    if (width > 15 && depth > 15) {
      B.add(new THREE.CylinderGeometry(0.72, 0.82, 1.05, 8), mat(cx + width * 0.2, roofY + 1.35, cz - depth * 0.18), tank);
      slab(B, cx + width * 0.2 - 0.92, roofY + 1.85, cz - depth * 0.18 - 0.92, cx + width * 0.2 + 0.92, roofY + 2, cz - depth * 0.18 + 0.92, col('#d2b478'));
    }
  }

  if (sol && b.architecture === 'ramada-house' && width > 9 && depth > 9) {
    const beams = 4, span = Math.min(width, depth) * 0.52, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    for (let i = 0; i < beams; i++) {
      const z = cz - span / 2 + span * i / (beams - 1);
      slab(B, cx - span / 2, roofY + 0.15, z - 0.1, cx + span / 2, roofY + 0.35, z + 0.1, iron);
    }
    for (const x of [cx - span / 2, cx + span / 2]) for (const z of [cz - span / 2, cz + span / 2])
      slab(B, x - 0.12, 0, z - 0.12, x + 0.12, roofY + 0.2, z + 0.12, col('#8f563e'));
  }

  if (sol && b.architecture === 'desert-workshop') {
    const vent = col('#716452'), cx = (b.x0 + b.x1) / 2;
    for (const x of [cx - 1.8, cx + 1.8]) slab(B, x - 1.1, 0.28, b.z1 - 0.16, x + 1.1, Math.min(b.floor * 1.9, 2.9), b.z1 + 0.04, vent);
    for (const y of [0.72, 1.18, 1.64, 2.1]) slab(B, cx - 2.8, y, b.z1 - 0.2, cx + 2.8, y + 0.08, b.z1 + 0.06, pale);
    slab(B, cx - 3.1, b.floor, (b.z0 + b.z1) / 2 - 0.7, cx + 3.1, b.floor + 0.22, (b.z0 + b.z1) / 2 + 0.7, col('#976746'));
  }

  if (sol && b.architecture === 'service-court') {
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, canopy = col('#a34f3f');
    slab(B, cx - width * 0.32, 3, cz - depth * 0.28, cx + width * 0.32, 3.28, cz + depth * 0.28, canopy);
    for (const x of [cx - width * 0.28, cx + width * 0.28]) for (const z of [cz - depth * 0.24, cz + depth * 0.24])
      slab(B, x - 0.12, 0, z - 0.12, x + 0.12, 3, z + 0.12, iron);
  }

  if (sides.length && b.shopfront) {
    const side = sides[0], y = Math.max(2.15, b.floor - 0.82), cloth = col(sol ? '#b65f46' : '#49615b');
    if (sol && (b.architecture === 'mercado-arcade' || b.architecture === 'adobe-courtyard')) {
      sideBand(B, side, 0.03, 0.97, 1.35, y + 0.43, y + 0.7, col('#8d6344'));
      sideBand(B, side, 0.03, 0.97, 1.4, y + 0.3, y + 0.44, cloth);
      const length = Math.hypot(side[2] - side[0], side[3] - side[1]), posts = Math.max(2, Math.floor(length / 5));
      for (let i = 0; i <= posts; i++) sidePost(B, side, i / posts, 1.25, 0.15, y + 0.45, 0.11, col('#a26f4c'));
      for (let i = 0; i < 8; i += 2) sideBand(B, side, 0.03 + i / 8 * 0.94, 0.03 + (i + 1) / 8 * 0.94, 1.42, y + 0.27, y + 0.48, pale);
      if (b.architecture === 'mercado-arcade') {
        const count = Math.max(2, Math.min(8, Math.floor(length / 4.2)));
        for (let i = 0; i < count; i++) {
          const at = (i + 0.5) / count, x = side[0] + (side[2] - side[0]) * at + side[4] * 0.09;
          const z = side[1] + (side[3] - side[1]) * at + side[5] * 0.09;
          B.add(arcadeArch, mat(x, 1.65, z, 0, Math.abs(side[4]) ? Math.PI / 2 : 0, 0, 1.12, 1.12, 1), col('#a6533b'));
        }
      }
    } else if (!sol) {
      sideBand(B, side, 0.1, 0.9, 0.92, y + 0.22, y + 0.45, col('#e6c996'));
      sideBand(B, side, 0.1, 0.9, 1.02, y + 0.05, y + 0.22, cloth);
      for (let i = 0; i < 8; i += 2) sideBand(B, side, 0.1 + i / 8 * 0.8, 0.1 + (i + 1) / 8 * 0.8, 1.04, y + 0.02, y + 0.24, pale);
      sideBand(B, side, 0.12, 0.88, 0.22, y + 0.48, y + 0.78, col('#51463f'));
    } else {
      sideBand(B, side, 0.12, 0.88, 0.9, y + 0.2, y + 0.43, col('#d2ad75'));
      sideBand(B, side, 0.12, 0.88, 0.98, y + 0.05, y + 0.2, cloth);
      for (let i = 0; i < 8; i += 2) sideBand(B, side, 0.12 + i / 8 * 0.76, 0.12 + (i + 1) / 8 * 0.76, 1, y + 0.02, y + 0.2, pale);
    }
  }
}
function building(B, b, inner, profile) {
  const rng = createRng(b.roof), wall = col(b.color), ground = col(b.color, 0.82), trim = col(b.color, 0.62), roof = col('#8d7f8a'), light = col('#f5e9dc');
  const offset = rng.int(0, 7);
  walls(B, b.x0, b.z0, b.x1, b.z1, 0, b.floors, b.floor, (k) => (k ? b.style : b.ground), (k) => (k ? wall : b.ground === 3 ? ground : col('#fff4ea')), offset);
  const roofFor = (x0, z0, x1, z1, h) => {
    const old = B.flat; B.flat = plainUv; B.top(x0 + 0.05, z0 + 0.05, x1 - 0.05, z1 - 0.05, h + 0.02, roof); B.flat = old;
    for (const [a, c, d, e] of [[x0, z0, x1, z0 + 0.35], [x0, z1 - 0.35, x1, z1], [x0, z0 + 0.35, x0 + 0.35, z1 - 0.35], [x1 - 0.35, z0 + 0.35, x1, z1 - 0.35]]) slab(B, a, h, c, d, h + 0.55, e, light);
    const w = x1 - x0, d = z1 - z0;
    for (let k = 0, n = rng.int(1, 4); k < n && w > 6 && d > 6; k++) { const sx = rng.range(1, 3), sz = rng.range(1, 3), x = rng.range(x0 + 1, x1 - 1 - sx), z = rng.range(z0 + 1, z1 - 1 - sz); slab(B, x, h, z, x + sx, h + rng.range(0.7, 1.8), z + sz, col('#b9b0b8')); }
    if (rng.chance(0.2) && w > 8 && d > 8) { const x = rng.range(x0 + 2.5, x1 - 2.5), z = rng.range(z0 + 2.5, z1 - 2.5); for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) slab(B, x + dx - 0.1, h, z + dz - 0.1, x + dx + 0.1, h + 1.4, z + dz + 0.1, trim); B.add(new THREE.CylinderGeometry(1.5, 1.5, 2.2, 8), mat(x, h + 2.5, z), col('#c98d6a')); B.add(new THREE.ConeGeometry(1.7, 0.8, 8), mat(x, h + 4, z), col('#8a5a4a')); }
    if (h > 30 && rng.chance(0.6)) { const x = (x0 + x1) / 2, z = (z0 + z1) / 2; slab(B, x - 0.12, h, z - 0.12, x + 0.12, h + 8, z + 0.12, col('#6d6478')); }
  };
  if (b.top) {
    const t = b.top.inset;
    roofFor(b.x0, b.z0, b.x1, b.z1, b.base);
    walls(B, b.x0 + t, b.z0 + t, b.x1 - t, b.z1 - t, b.base, b.top.floors, b.floor, b.style, col(b.color, 0.92), offset);
    roofFor(b.x0 + t, b.z0 + t, b.x1 - t, b.z1 - t, b.h);
  } else roofFor(b.x0, b.z0, b.x1, b.z1, b.h);
  // Vorsprünge an Straßenseiten: je Stadt eine eigene Laden- und Fassadensprache.
  if (!inner) return;
  const sides = [];
  if (Math.abs(b.x0 - inner.x0) < 0.01) sides.push([b.x0, b.z0, b.x0, b.z1, -1, 0]);
  if (Math.abs(b.x1 - inner.x1) < 0.01) sides.push([b.x1, b.z0, b.x1, b.z1, 1, 0]);
  if (Math.abs(b.z0 - inner.z0) < 0.01) sides.push([b.x0, b.z0, b.x1, b.z0, 0, -1]);
  if (Math.abs(b.z1 - inner.z1) < 0.01) sides.push([b.x0, b.z1, b.x1, b.z1, 0, 1]);
  profileArchitecture(B, b, sides, profile);
  if (profile && profile.id !== 'neonbay') return;
  const awning = col(rng.pick(['#e8576a', '#2fb7ac', '#f2a63a', '#8a63c9']));
  for (const [ax, az, bx, bz, nx, nz] of sides) {
    const out = (a, c, d, y0, y1, color) => {                       // Leiste entlang der Seite, a..c Anteil, d Tiefe
      sideBand(B, [ax, az, bx, bz, nx, nz], a, c, d, y0, y1, color);
    };
    out(0, 1, 0.22, b.floor - 0.14, b.floor + 0.1, light);
    if (b.type !== 'warehouse' && b.type !== 'towers' && rng.chance(0.55)) { const from = rng.range(0.05, 0.4); out(from, from + rng.range(0.35, 0.55), 0.95, b.floor - 0.72, b.floor - 0.55, awning); }
    if (b.style === 2) for (let k = 1; k < b.floors; k++) { out(0.06, 0.94, 0.55, k * b.floor - 0.02, k * b.floor + 0.1, light); out(0.06, 0.94, 0.04, k * b.floor + 0.1, k * b.floor + 0.12, trim); }
    if (b.style === 0 || b.style === 7) for (const a of [0, 0.985]) out(a, a + 0.015, 0.18, b.floor, b.base, light);
  }
}
function containerMesh(B, k) {
  const c = col(k.color), d = col(k.color, 0.7);
  slab(B, k.x0, k.y + 0.02, k.z0, k.x1, k.y + 2.58, k.z1, c);
  const alongX = k.x1 - k.x0 > k.z1 - k.z0;
  for (let t = 0.5; t < (alongX ? k.x1 - k.x0 : k.z1 - k.z0) - 0.3; t += 0.7) {
    if (alongX) { slab(B, k.x0 + t, k.y + 0.15, k.z0 - 0.04, k.x0 + t + 0.18, k.y + 2.45, k.z0, d); slab(B, k.x0 + t, k.y + 0.15, k.z1, k.x0 + t + 0.18, k.y + 2.45, k.z1 + 0.04, d); }
    else { slab(B, k.x0 - 0.04, k.y + 0.15, k.z0 + t, k.x0, k.y + 2.45, k.z0 + t + 0.18, d); slab(B, k.x1, k.y + 0.15, k.z0 + t, k.x1 + 0.04, k.y + 2.45, k.z0 + t + 0.18, d); }
  }
}
function crane(B, c) {
  const y = col('#e8a53a'), dark = col('#4a3f55');
  for (const dx of [-6, 6]) for (const dz of [-4, 4]) { slab(B, c.x + dx - 0.55, 0, c.z + dz - 0.55, c.x + dx + 0.55, 20, c.z + dz + 0.55, y); slab(B, c.x + dx - 0.7, 0, c.z + dz - 0.7, c.x + dx + 0.7, 1.2, c.z + dz + 0.7, dark); }
  for (const dz of [-4, 4]) slab(B, c.x - 6.5, 19, c.z + dz - 0.4, c.x + 6.5, 20.4, c.z + dz + 0.4, y);
  slab(B, c.x - 1.4, 20.4, c.z - 14, c.x + 1.4, 22, c.z + 30, y);
  slab(B, c.x - 2.2, 22, c.z - 4, c.x + 2.2, 25, c.z + 1, dark);
  slab(B, c.x - 0.08, 12, c.z + 24, c.x + 0.08, 20.4, c.z + 24.16, dark);
  slab(B, c.x - 1.2, 11.2, c.z + 22.8, c.x + 1.2, 12, c.z + 25.4, col('#c0503c'));
}

/* ---------- Boden ---------- */
function ground(world, builders) {
  const G = (x, z) => builders[chunkOf(x, z)];
  // Fläche in Stücke je Kachel zerlegen
  const area = (x0, z0, x1, z1, y, c) => {
    for (let x = x0; x < x1 - 1e-6;) {
      const nx = Math.min(x1, -300 + (Math.floor((x + 300) / CHUNK + 1e-6) + 1) * CHUNK);
      for (let z = z0; z < z1 - 1e-6;) { const nz = Math.min(z1, -300 + (Math.floor((z + 300) / CHUNK + 1e-6) + 1) * CHUNK); G((x + nx) / 2, (z + nz) / 2).ground.top(x, z, nx, nz, y, c); z = nz; }
      x = nx;
    }
  };
  const walk = col('#cdb7ad'), asphalt = col('#554a63'), line = col('#f4e6c8'), yellow = col('#ffc65a'), curb = col('#f0ddd0');
  // Grundfläche (Land)
  area(-300, -300, 300, MAP.harbourZ, 0, walk);
  area(-300, MAP.harbourZ, MAP.harbourX, MAP.seaZ, 0, col('#f2cf98'));
  area(MAP.pierX0, MAP.harbourZ, MAP.pierX1, MAP.pierZ1, 0, col('#b98a66'));
  for (let z = MAP.harbourZ; z < MAP.pierZ1; z += 1.6) area(MAP.pierX0, z, MAP.pierX1, z + 0.12, 0.012, col('#7c5645'));
  // Gehwegplatten der Blöcke und Höfe
  for (const b of world.blocks) {
    const i = b.inner;
    area(i.x0, i.z0, i.x1, i.z1, 0.012, col(b.type === 'plaza' ? '#e8c3a8' : b.type === 'parking' ? '#615670' : b.type === 'warehouse' ? '#a99a99' : '#b8a2a0'));
    for (const [x0, z0, x1, z1] of [[b.x0, b.z0, b.x1, b.z0 + 0.3], [b.x0, b.z1 - 0.3, b.x1, b.z1], [b.x0, b.z0 + 0.3, b.x0 + 0.3, b.z1 - 0.3], [b.x1 - 0.3, b.z0 + 0.3, b.x1, b.z1 - 0.3]]) area(x0, z0, x1, z1, 0.028, curb);
    if (b.type === 'plaza') { const cx = (i.x0 + i.x1) / 2, cz = (i.z0 + i.z1) / 2; for (let r = 7; r < Math.min(i.x1 - i.x0, i.z1 - i.z0) / 2; r += 5) { area(cx - r, cz - r, cx + r, cz - r + 0.4, 0.025, col('#c9788a')); area(cx - r, cz + r - 0.4, cx + r, cz + r, 0.025, col('#c9788a')); area(cx - r, cz - r, cx - r + 0.4, cz + r, 0.025, col('#c9788a')); area(cx + r - 0.4, cz - r, cx + r, cz + r, 0.025, col('#c9788a')); } }
  }
  for (const p of world.bays) { area(p.x - 1.7, p.z - 2.8, p.x - 1.58, p.z + 2.8, 0.03, line); area(p.x + 1.58, p.z - 2.8, p.x + 1.7, p.z + 2.8, 0.03, line); }
  // Straßen
  const R = world.roads;
  for (const s of R.segs) area(s.rect.x0, s.rect.z0, s.rect.x1, s.rect.z1, 0.016, asphalt);
  for (let j = 0; j < R.hz.length; j++) for (let i = 0; i < R.vx.length; i++) area(R.vx[i] - R.vw[i] / 2, R.hz[j] - R.hw[j] / 2, R.vx[i] + R.vw[i] / 2, R.hz[j] + R.hw[j] / 2, 0.018, asphalt);
  for (const s of R.segs) {
    const h = s.dir === 'h', a = s.a, b = s.b, A = R.nodes[a], B = R.nodes[b];
    const wa = h ? R.vw[A.i] : R.hw[A.j], wb = h ? R.vw[B.i] : R.hw[B.j];
    const from = (h ? s.ax : s.az) + wa / 2, to = (h ? s.bx : s.bz) - wb / 2, mid = h ? s.az : s.ax;
    const strip = (u0, u1, off, wide, c, y = 0.032) => (h ? area(u0, mid + off - wide / 2, u1, mid + off + wide / 2, y, c) : area(mid + off - wide / 2, u0, mid + off + wide / 2, u1, y, c));
    if (s.w > 13) { strip(from + 4.5, to - 4.5, -0.22, 0.16, yellow); strip(from + 4.5, to - 4.5, 0.22, 0.16, yellow); }
    else for (let u = from + 5; u < to - 7; u += 6) strip(u, u + 3, 0, 0.18, line);
    for (const [u0, u1] of [[from + 0.7, from + 3.5], [to - 3.5, to - 0.7]]) for (let o = -s.w / 2 + 0.9; o < s.w / 2 - 0.9; o += 1.5) strip(u0, u1, o + 0.3, 0.7, col('#e9dccf'));
  }
  // Promenade
  const shore = R.hz[R.hz.length - 1] + R.hw[R.hw.length - 1] / 2;
  area(-300, shore + 4, MAP.harbourX, MAP.beachZ, 0.02, col('#e6a98c'));
  for (let x = -300; x < MAP.harbourX; x += 8) area(x, shore + 4, x + 0.25, MAP.beachZ, 0.026, col('#c98574'));
  area(-300, shore + 14, MAP.harbourX, shore + 14.5, 0.03, col('#f7e4cf'));
  area(-300, MAP.beachZ - 0.6, MAP.harbourX, MAP.beachZ, 0.03, curb);
  area(MAP.harbourX, shore + 4, 300, MAP.harbourZ, 0.02, col('#9d93a0'));
  for (let x = MAP.harbourX + 4; x < 296; x += 4) if (x < MAP.pierX0 || x > MAP.pierX1) area(x, MAP.harbourZ - 2.2, x + 2, MAP.harbourZ - 1.7, 0.028, yellow);
}

function profileGround(world, builders) {
  const half = world.map.half, river = world.map.river;
  const G = (x, z) => builders[chunkOf(x, z)];
  const area = (x0, z0, x1, z1, y, color) => {
    for (let x = x0; x < x1 - 1e-6;) {
      const nx = Math.min(x1, -half + (Math.floor((x + half) / CHUNK + 1e-6) + 1) * CHUNK);
      for (let z = z0; z < z1 - 1e-6;) {
        const nz = Math.min(z1, -half + (Math.floor((z + half) / CHUNK + 1e-6) + 1) * CHUNK);
        G((x + nx) / 2, (z + nz) / 2).ground.top(x, z, nx, nz, y, color);
        z = nz;
      }
      x = nx;
    }
  };
  const soil = col(world.profile?.kind === 'desert' ? '#c9a76f' : '#b9b5ae');
  const road = col(world.profile?.kind === 'desert' ? '#7a6250' : '#55565a');
  const sidewalk = col(world.profile?.kind === 'desert' ? '#d6bb8a' : '#c9c4bc');
  area(-half, -half, half, half, 0, soil);
  for (const b of world.blocks) {
    area(b.x0, b.z0, b.x1, b.z1, 0.012, sidewalk);
    if (b.type === 'park') area(b.inner.x0, b.inner.z0, b.inner.x1, b.inner.z1, 0.018, col(world.profile?.kind === 'desert' ? '#b59159' : '#6e8b6c'));
  }
  const R = world.roads;
  for (const s of R.segs) area(s.rect.x0, s.rect.z0, s.rect.x1, s.rect.z1, 0.016, road);
  for (let j = 0; j < R.hz.length; j++) for (let i = 0; i < R.vx.length; i++) {
    if (river && R.vx[i] > river.x0 && R.vx[i] < river.x1 && !world.map.bridgeRows.includes(j)) continue;
    area(R.vx[i] - R.vw[i] / 2, R.hz[j] - R.hw[j] / 2, R.vx[i] + R.vw[i] / 2, R.hz[j] + R.hw[j] / 2, 0.018, road);
  }
  if (river) {
    for (const w of world.water) {
      area(w.x0 - 0.3, w.z0 - 0.3, w.x1 + 0.3, w.z1 + 0.3, 0.024, col('#465e69'));
      area(w.x0, w.z0, w.x1, w.z1, 0.03, col('#546f7c'));
    }
  }
  for (const park of world.parks || []) {
    for (const p of park.paths) area(p.x0, p.z0, p.x1, p.z1, 0.026, col(world.profile?.kind === 'desert' ? '#c8aa78' : '#d3c09c'));
    if (park.lake) area(park.lake.x0, park.lake.z0, park.lake.x1, park.lake.z1, 0.032, col('#435f6b'));
  }
}

function profileStructures(world, builders) {
  for (const bridge of world.bridges || []) {
    const B = builders[chunkOf((bridge.x0 + bridge.x1) / 2, bridge.z)].facade;
    const edge = bridge.width / 2 + 0.05, rail = col('#788b91'), stone = col('#b5aaa0'), dark = col('#53636c');
    for (const side of [-1, 1]) {
      const z0 = bridge.z + side * (edge - 0.16), z1 = z0 + 0.32;
      slab(B, bridge.x0, 0.58, z0, bridge.x1, 1.05, z1, rail);
      for (let x = bridge.x0 + 1; x < bridge.x1; x += 7) slab(B, x, 0.15, z0 - 0.14, x + 0.38, 1.4, z1 + 0.14, dark);
    }
    for (const x of [bridge.x0 + 0.4, bridge.x1 - 0.8]) {
      for (const side of [-1, 1]) slab(B, x, 0, bridge.z + side * (edge + 0.9) - 0.55, x + 0.9, 5.2, bridge.z + side * (edge + 0.9) + 0.55, stone);
      slab(B, x - 0.1, 4.6, bridge.z - edge - 1.45, x + 1, 5.2, bridge.z + edge + 1.45, stone);
      slab(B, x + 0.9, 4.8, bridge.z - edge - 1.45, x + 1.15, 5.5, bridge.z + edge + 1.45, dark);
    }
    // Hängebrücke im Stil der großen Stahlseilbrücken: Steintürme mit Spitzbogen, Hauptkabel und Hänger (nur Optik, keine Kollision)
    const tx = [bridge.x0 + 0.85, bridge.x1 - 0.35], H = 21, cable = col('#4a5660'), glow = col('#ffd9a0');
    for (const x of tx) {
      for (const side of [-1, 1]) {
        const zc = bridge.z + side * (edge + 2.2);
        slab(B, x - 0.85, 0, zc - 0.8, x + 0.85, H, zc + 0.8, stone);
        slab(B, x - 1.0, H, zc - 0.95, x + 1.0, H + 0.6, zc + 0.95, dark);
        slab(B, x - 0.35, H + 0.6, zc - 0.35, x + 0.35, H + 1.6, zc + 0.35, stone);
      }
      for (const y of [H - 3, H - 8]) slab(B, x - 0.6, y, bridge.z - edge - 2.2, x + 0.6, y + 1.2, bridge.z + edge + 2.2, stone);
      for (const side of [-1, 1]) slab(B, x - 0.2, H - 2.4, bridge.z + side * (edge + 2.2) - 0.25, x + 0.2, H - 2.0, bridge.z + side * (edge + 2.2) + 0.25, glow);
    }
    const a = tx[0], b = tx[1], sag = 12, hOf = (x) => { const u = (x - a) / (b - a); return H + 0.3 - 4 * sag * u * (1 - u); };
    for (const side of [-1, 1]) {
      const zc = bridge.z + side * (edge + 2.2);
      for (let x = a; x < b; x += 0.6) { const h0 = hOf(x), h1 = hOf(Math.min(b, x + 0.6)); slab(B, x, Math.min(h0, h1) - 0.1, zc - 0.12, x + 0.6, Math.max(h0, h1) + 0.15, zc + 0.12, cable); }
      for (let x = a + 1.4; x < b - 0.5; x += 2.2) slab(B, x, 1.0, zc - 0.04, x + 0.08, hOf(x), zc + 0.04, cable);
      for (const [from, dir] of [[a, -1], [b, 1]]) {
        const len = 16;
        for (let s = 0; s < len; s += 0.8) { const h = (H + 0.3) * (1 - s / len) + 2.2; const x = from + dir * s; slab(B, Math.min(x, x + dir * 0.8), h - 0.1, zc - 0.1, Math.max(x, x + dir * 0.8), h + 0.35, zc + 0.1, cable); }
      }
    }
  }
  for (const park of world.parks || []) if (park.lake) {
    const B = builders[chunkOf((park.lake.x0 + park.lake.x1) / 2, (park.lake.z0 + park.lake.z1) / 2)].facade, c = col('#c4b49b');
    const { x0, x1, z0, z1 } = park.lake, y = 0.08, h = 0.42, t = 0.45;
    slab(B, x0 - t, y, z0 - t, x1 + t, h, z0, c); slab(B, x0 - t, y, z1, x1 + t, h, z1 + t, c);
    slab(B, x0 - t, y, z0, x0, h, z1, c); slab(B, x1, y, z0, x1 + t, h, z1, c);
  }
}

// Kaimauern, Randmauer und Kulisse außerhalb der Karte (immer sichtbar, je ein Netz)
function backdrop(B, G) {
  const quay = col('#8a7280'), E = MAP.edge;
  slab(B, MAP.harbourX, -3, MAP.harbourZ - 0.05, MAP.pierX0, 0, MAP.harbourZ + 0.35, quay); slab(B, MAP.pierX1, -3, MAP.harbourZ - 0.05, 300, 0, MAP.harbourZ + 0.35, quay);
  slab(B, MAP.harbourX - 0.35, -3, MAP.harbourZ, MAP.harbourX + 0.05, 0, MAP.seaZ, quay);
  for (let z = MAP.harbourZ + 3; z < MAP.pierZ1; z += 7) for (const x of [MAP.pierX0 + 0.2, MAP.pierX1 - 0.6]) slab(B, x, -3, z, x + 0.4, -0.02, z + 0.4, col('#5d4038'));
  // Randmauer
  const wall = col('#d9bfb4'), cap = col('#8c6f7c');
  for (const [x0, z0, x1, z1] of [[-E - 0.6, -E - 0.6, -E, MAP.seaZ], [E, -E - 0.6, E + 0.6, MAP.harbourZ], [-E, -E - 0.6, E, -E]]) { slab(B, x0, 0, z0, x1, 1.3, z1, wall); slab(B, x0 - 0.1, 1.3, z0, x1 + 0.1, 1.5, z1, cap); }
  // Land und Häuser jenseits der Mauer
  G.top(-760, -760, -300, MAP.seaZ, -0.02, col('#93788a')); G.top(300, -760, 760, MAP.harbourZ, -0.02, col('#93788a')); G.top(-300, -760, 300, -300, -0.02, col('#93788a'));
  const rng = createRng(1234);
  const row = (n, place) => { for (let i = 0; i < n; i++) { const [x, z] = place(rng), w = rng.range(14, 30), d = rng.range(14, 30), floors = rng.int(2, 9); walls(B, x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0, floors, 3.4, rng.pick([0, 1, 7, 2]), col(rng.pick(['#8e7894', '#a5808c', '#7c7396', '#b2938f'])), rng.int(0, 7)); slab(B, x - w / 2, floors * 3.4, z - d / 2, x + w / 2, floors * 3.4 + 0.4, z + d / 2, col('#6f607c')); } };
  row(46, (r) => [r.range(-380, -318), r.range(-340, 240)]);
  row(40, (r) => [r.range(318, 380), r.range(-340, 190)]);
  row(46, (r) => [r.range(-340, 340), r.range(-390, -318)]);
  // Hügelkette am Horizont
  for (let i = 0; i < 30; i++) { const a = Math.PI * 0.62 + (i / 29) * Math.PI * 1.76, d = rng.range(520, 600), x = Math.cos(a) * d, z = Math.sin(a) * d - 40; if (z > 120) continue; B.flat = plainUv; B.add(new THREE.ConeGeometry(rng.range(80, 150), rng.range(45, 100), 7), mat(x, 12, z, 0, rng.range(0, 3)), col('#5d4a77')); B.flat = [[0, 0], [0, 0], [0, 0], [0, 0]]; }
}

export function buildCity(world, scene) {
  const profile = world.profile || null;
  const facade = facadeTextures(profile);
  const facadeMat = new THREE.MeshLambertMaterial({ map: facade.map, emissiveMap: facade.emissive, emissive: 0xffffff, emissiveIntensity: 0.85, vertexColors: true });
  const groundMap = groundTexture(world);
  const groundMat = new THREE.MeshLambertMaterial({ map: groundMap, vertexColors: true });
  const signMat = new THREE.MeshBasicMaterial({ map: signTexture(profile?.signs, profile), toneMapped: false });
  const builders = Array.from({ length: N * N }, () => ({ facade: createBuilder(), ground: createBuilder(), sign: createBuilder() }));

  const innerOf = (b) => { const bl = world.blocks.find((k) => b.x0 >= k.x0 && b.x1 <= k.x1 && b.z0 >= k.z0 && b.z1 <= k.z1); return bl && bl.inner; };
  for (const b of world.buildings) building(builders[chunkOf((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2)].facade, b, innerOf(b), profile);
  for (const k of world.containers) containerMesh(builders[chunkOf((k.x0 + k.x1) / 2, (k.z0 + k.z1) / 2)].facade, k);
  if (world.crane) crane(builders[chunkOf(world.crane.x, world.crane.z)].facade, world.crane);
  for (const p of world.props) if (p.kind === 'fountain') {
    const B = builders[chunkOf(p.x, p.z)].facade; B.flat = plainUv;
    B.add(new THREE.CylinderGeometry(4.2, 4.5, 0.8, 20), mat(p.x, 0.4, p.z), col('#f2dccb')); B.add(new THREE.CylinderGeometry(3.7, 3.7, 0.1, 20), mat(p.x, 0.82, p.z), col('#3fc7d6'));
    B.add(new THREE.CylinderGeometry(0.45, 0.7, 2.4, 10), mat(p.x, 1.8, p.z), col('#f2dccb')); B.add(new THREE.CylinderGeometry(1.5, 0.5, 0.4, 14), mat(p.x, 3.1, p.z), col('#ff8fa8'));
    B.flat = [[0, 0], [0, 0], [0, 0], [0, 0]];
  }
  if (world.city && world.city !== 'neonbay') { profileGround(world, builders); profileStructures(world, builders); } else ground(world, builders);

  for (const s of world.signs) {
    const B = builders[chunkOf(s.x, s.z)].sign, [u0, v0, u1, v1] = signUv(s.name), white = [1, 1, 1];
    const face = (mx, mz, cx, cz, rotated) => {                       // Blickrichtung (mx, mz)
      const rx = mz, rz = -mx, w = s.w / 2, h = s.hgt / 2;
      B.quad([cx - rx * w, s.y - h, cz - rz * w], [cx + rx * w, s.y - h, cz + rz * w], [cx + rx * w, s.y + h, cz + rz * w], [cx - rx * w, s.y + h, cz - rz * w], [mx, 0, mz], white,
        rotated ? [[u0, v1], [u0, v0], [u1, v0], [u1, v1]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    };
    if (!s.blade) face(s.nx, s.nz, s.x, s.z, false);
    else {
      const tx = s.nz, tz = -s.nx;
      face(tx, tz, s.x + tx * 0.07, s.z + tz * 0.07, true); face(-tx, -tz, s.x - tx * 0.07, s.z - tz * 0.07, true);
      const F = builders[chunkOf(s.x, s.z)].facade, ex = Math.abs(s.nx) ? s.w / 2 + 0.08 : 0.05, ez = Math.abs(s.nz) ? s.w / 2 + 0.08 : 0.05;
      const backing = profile?.id === 'kronhafen' ? '#31413e' : profile?.kind === 'desert' ? '#80513c' : '#241a33';
      slab(F, s.x - ex, s.y - s.hgt / 2 - 0.1, s.z - ez, s.x + ex, s.y + s.hgt / 2 + 0.1, s.z + ez, col(backing));
       slab(F, Math.min(s.x, s.x - s.nx * 1.15) - 0.04, s.y + s.hgt / 2 - 0.4, Math.min(s.z, s.z - s.nz * 1.15) - 0.04, Math.max(s.x, s.x - s.nx * 1.15) + 0.04, s.y + s.hgt / 2 - 0.3, Math.max(s.z, s.z - s.nz * 1.15) + 0.04, col(backing));
      if (s.mast) {
        slab(F, s.x - 0.12, 0, s.z - 0.12, s.x + 0.12, s.y - s.hgt / 2, s.z + 0.12, col('#554c4a'));
        slab(F, s.x - 0.45, 0.12, s.z - 0.45, s.x + 0.45, 0.28, s.z + 0.45, col('#887866'));
      }
    }
  }

  const half = world.map?.half || 300, span = half * 2;
  const uvOfGround = (x, y, z) => [(x + half) / span, 1 - (z + half) / span];
  const chunks = builders.map((b, k) => {
    const group = new THREE.Group();
    const add = (builder, material, name) => { if (builder.empty()) return; const m = new THREE.Mesh(builder.build(), material); m.name = name; m.matrixAutoUpdate = false; group.add(m); };
    b.ground.mapUv(uvOfGround);
    add(b.facade, facadeMat, 'facade'); add(b.ground, groundMat, 'ground'); add(b.sign, signMat, 'sign');
    scene.add(group);
    const x0 = -half + (k % N) * CHUNK, z0 = -half + Math.floor(k / N) * CHUNK;
    return { group, x0, z0, x1: x0 + CHUNK, z1: z0 + CHUNK };
  });
  const far = createBuilder(), farGround = createBuilder();
  if (!world.city || world.city === 'neonbay') backdrop(far, farGround);
  else {
    const color = col(profile?.kind === 'desert' ? '#b68e5e' : '#898887');
    farGround.top(-half * 2.5, -half * 2.5, half * 2.5, half * 2.5, -0.03, color);
    if (profile?.kind === 'desert') {
      const rng = createRng(world.seed ^ 0x6d2b79f5), dunes = col('#b89463'), rock = col('#81705e');
      for (let i = 0; i < 34; i++) {
        const side = i % 4, along = rng.range(-half * 2.1, half * 2.1), d = rng.range(half + 35, half + 180);
        const x = side < 2 ? (side === 0 ? -d : d) : along, z = side >= 2 ? (side === 2 ? -d : d) : along;
        farGround.add(new THREE.ConeGeometry(rng.range(25, 65), rng.range(12, 38), 7), mat(x, 0, z, 0, rng.range(0, Math.PI)), i % 5 ? dunes : rock);
      }
    }
  }
  farGround.mapUv(() => [0.0005, 0.9995]);
  for (const [b, m] of [[far, facadeMat], [farGround, groundMat]]) { const mesh = new THREE.Mesh(b.build(), m); mesh.matrixAutoUpdate = false; scene.add(mesh); }

  return {
    chunks,
    update(x, z, view) {
      let n = 0;
      for (const c of chunks) { const d = Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.z0 - z, 0, z - c.z1)); c.group.visible = d < view; if (c.group.visible) n++; }
      return n;
    }
  };
}
