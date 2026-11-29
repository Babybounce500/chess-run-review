// Grundbausteine: Material-Vorrat, gedrehte Formen (wie im Säbelduell), Zusammenfassen von Netzen.
import * as THREE from '../../vendor/three.module.js';

const cache = new Map();
export function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  let m = cache.get(key);
  if (!m) {
    const { basic, ...rest } = o;
    m = basic ? new THREE.MeshBasicMaterial({ color, ...rest }) : new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...rest });
    cache.set(key, m);
  }
  return m;
}
export const gold = () => mat(0xd9a82c, { metalness: 0.65, roughness: 0.35 });
export const iron = () => mat(0x2a2624, { metalness: 0.55, roughness: 0.5 });

export function add(parent, geo, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; }
export function group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; }
export const turned = (profile, seg = 16, depth = 1) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg).scale(1, 1, depth);
export const ball = (rx, ry = rx, rz = rx, seg = 14) => new THREE.SphereGeometry(1, seg, Math.max(6, seg - 4)).scale(rx, ry, rz);
export const cyl = (r0, r1, h, seg = 12) => new THREE.CylinderGeometry(r0, r1, h, seg);
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const torus = (r, t, seg = 20, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 6, seg, arc);
export const limb = (r0, r1, len) => turned([[0.001, -len - r1 * 0.8], [r1, -len], [(r0 + r1) * 0.53, -len * 0.55], [r0, -len * 0.15], [r0 * 0.9, 0.02], [0.001, r0 * 0.7]], 10);
// Schlauch entlang von Punkten (Seile, Griffe, Stämme)
export const tube = (pts, r, seg = 20, radial = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, radial, false);
export function rod(parent, a, b, r, m, seg = 8) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va), len = d.length();
  const o = add(parent, cyl(r, r, len, seg), m); o.position.copy(va).add(vb).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return o;
}

// Fasst alle unbeweglichen Netze einer Gruppe nach Material zusammen (weniger Zeichenaufrufe).
// Nicht angefasst werden Netze mit userData.keep und alles darunter, sowie Untergruppen, wenn deep = false.
export function merge(root, deep = true) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), buckets = new Map(), gone = [];
  const walk = (o) => {
    if (o !== root && o.userData.keep) return;
    if (o.isMesh && o.visible && !o.userData.hit && o.material.visible !== false) {
      if (!buckets.has(o.material)) buckets.set(o.material, []);
      buckets.get(o.material).push(o); gone.push(o);
    }
    for (const c of o.children) if (deep || c.isMesh) walk(c);
  };
  walk(root);
  const m = new THREE.Matrix4(), n = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const [material, meshes] of buckets) {
    if (meshes.length < 2) continue;
    const pos = [], nor = [];
    for (const mesh of meshes) {
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
      m.multiplyMatrices(inv, mesh.matrixWorld); n.getNormalMatrix(m);
      const p = g.attributes.position, q = g.attributes.normal, flip = m.determinant() < 0;
      for (let i = 0; i < p.count; i++) {
        const j = flip ? i - (i % 3) + [0, 2, 1][i % 3] : i;
        v.fromBufferAttribute(p, j).applyMatrix4(m); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(q, j).applyMatrix3(n).normalize(); nor.push(v.x, v.y, v.z);
      }
      mesh.removeFromParent();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    root.add(new THREE.Mesh(out, material));
  }
  return root;
}

// Weicher Schatten unter Figuren und Dingen
let shadowMat = null;
export function shadow(parent, rx, rz = rx, y = 0.015) {
  if (!shadowMat) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 4, 32, 32, 31);
    r.addColorStop(0, 'rgba(20,8,20,0.55)'); r.addColorStop(1, 'rgba(20,8,20,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    shadowMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
  }
  const o = add(parent, new THREE.PlaneGeometry(rx * 2, rz * 2).rotateX(-Math.PI / 2), shadowMat, 0, y, 0);
  o.userData.keep = true; o.userData.noHit = true; o.renderOrder = 1; return o;
}
// Unsichtbare Hilfsfläche, damit kleine oder flache Dinge gut antippbar sind
const hitMat = new THREE.MeshBasicMaterial({ visible: false });
export function hit(parent, geo, x = 0, y = 0, z = 0) { const o = add(parent, geo, hitMat, x, y, z); o.userData.hit = true; return o; }

// Schild mit Schrift als Fläche
export function sign(parent, lines, w, h, o = {}) {
  const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w); const g = c.getContext('2d');
  g.fillStyle = o.bg || '#7a5232'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = o.edge || '#3a2414'; g.lineWidth = 8; g.strokeRect(4, 4, c.width - 8, c.height - 8);
  g.fillStyle = o.fg || '#ffe9b8'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const step = (c.height - 16) / lines.length;
  lines.forEach((t, i) => { let size = Math.min(step * 0.82, 60); do { g.font = 'bold ' + size + 'px Georgia, serif'; size -= 2; } while (g.measureText(t).width > c.width - 26 && size > 10); g.fillText(t, c.width / 2, 8 + step * (i + 0.5)); });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mesh = add(parent, new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  mesh.userData.keep = true; return mesh;
}
