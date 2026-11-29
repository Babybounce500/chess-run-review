// Geometrie-Baukasten: alles mit Eckenfarben, damit wenige Zeichenaufrufe reichen.
import * as THREE from '../../vendor/three.module.js';

export function createBuilder() {
  const pos = [], col = [];
  const vert = (p, c, k = 1) => { pos.push(p[0], p[1], p[2]); col.push(c.r * k, c.g * k, c.b * k); };
  return {
    tri(a, b, c, color, k = 1) { vert(a, color, k); vert(b, color, k); vert(c, color, k); },
    // Viereck a-b-c-d (im Umlauf); ka..kd = Helligkeit je Ecke
    quad(a, b, c, d, color, ka = 1, kb = ka, kc = ka, kd = ka) { vert(a, color, ka); vert(b, color, kb); vert(c, color, kc); vert(a, color, ka); vert(c, color, kc); vert(d, color, kd); },
    // fertige Geometrie einfügen, mit leichter Scheinbeleuchtung
    add(geometry, color, matrix, shade = 0) {
      const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      if (matrix) g.applyMatrix4(matrix);
      g.computeVertexNormals();
      const p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) { const k = shade ? 1 - shade + shade * Math.max(0, n.getY(i) * 0.8 + n.getX(i) * 0.35 + 0.25) * 1.1 : 1; vert([p.getX(i), p.getY(i), p.getZ(i)], color, k); }
      g.dispose();
    },
    get count() { return pos.length / 3; },
    build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeBoundingSphere(); return g; }
  };
}

export const solidMaterial = (extra = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, ...extra });
export const glowMaterial = (extra = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, ...extra });
export const matrix = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
