// Wegmarken in der Welt: Lichtsäulen, Zielringe, Suchkreise, Schalter, Hund und Möwe.
import * as THREE from '../vendor/three.module.js';
import { createBuilder, col, mat } from './geo.js';

export function createMarks(scene) {
  const glow = (opacity) => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
  const inst = (geometry, material, max) => { const m = new THREE.InstancedMesh(geometry, material, max); m.frustumCulled = false; m.count = 0; m.visible = false; m.setColorAt(0, new THREE.Color(1, 1, 1)); m.renderOrder = 5; scene.add(m); return m; };
  const beams = inst(new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0), glow(0.2), 8);
  const rings = inst(new THREE.RingGeometry(0.88, 1, 40).rotateX(-Math.PI / 2), glow(0.75), 10);
  // Navigation: gelbe Winkel auf dem Boden (Spitze nach +z) und eine hohe Säule am Ziel
  const chevron = new THREE.Shape([[0, 0.9], [0.95, -0.1], [0.62, -0.42], [0, 0.2], [-0.62, -0.42], [-0.95, -0.1]].map(([x, y]) => new THREE.Vector2(x, y)));
  const guides = inst(new THREE.ShapeGeometry(chevron).rotateX(Math.PI / 2), glow(0.85), 12);
  const flag = inst(new THREE.CylinderGeometry(0.45, 0.45, 1, 12, 1, true).translate(0, 0.5, 0), glow(0.42), 1);
  const boxes = createBuilder(); boxes.box(-0.35, 0, -0.25, 0.35, 1.15, 0.25, col('#9a96a8')); boxes.box(-0.22, 0.55, 0.25, 0.22, 0.95, 0.3, [1, 1, 1]);
  const switches = inst(boxes.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), 3);
  const animal = (build) => { const B = createBuilder(); build(B); const m = new THREE.Mesh(B.build(), new THREE.MeshLambertMaterial({ vertexColors: true })); m.visible = false; scene.add(m); return m; };
  const dog = animal((B) => {
    const fur = col('#c98a4a'), dark = col('#6a4328');
    B.add(new THREE.CapsuleGeometry(0.17, 0.42, 2, 7), mat(0, 0.34, 0, Math.PI / 2), fur);
    B.add(new THREE.SphereGeometry(0.16, 8, 6), mat(0, 0.55, 0.38), fur); B.box(-0.06, 0.47, 0.48, 0.06, 0.56, 0.62, dark);
    for (const x of [-0.13, 0.06]) B.box(x, 0.62, 0.3, x + 0.07, 0.76, 0.38, dark);
    for (const x of [-0.14, 0.07]) for (const z of [-0.25, 0.18]) B.box(x, 0, z, x + 0.07, 0.24, z + 0.08, dark);
    B.add(new THREE.CylinderGeometry(0.025, 0.04, 0.32, 5), mat(0, 0.55, -0.42, -0.8), fur);
  });
  const gull = animal((B) => {
    const white = col('#f4f1f8'), grey = col('#a9b4c4');
    B.add(new THREE.SphereGeometry(0.28, 8, 6), mat(0, 0.45, 0, 0, 0, 0, 0.8, 0.8, 1.3), white);
    B.add(new THREE.SphereGeometry(0.15, 8, 6), mat(0, 0.72, 0.28), white); B.box(-0.04, 0.68, 0.4, 0.04, 0.73, 0.6, col('#ffb52e'));
    for (const s of [-1, 1]) B.box(s < 0 ? -0.62 : 0.14, 0.5, -0.22, s < 0 ? -0.14 : 0.62, 0.55, 0.18, grey);
    for (const x of [-0.1, 0.05]) B.box(x, 0, -0.02, x + 0.05, 0.25, 0.04, col('#ffb52e'));
    B.box(-0.17, 0.52, 0.5, 0.17, 0.74, 0.74, col('#c9935a'));
  });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const C = { gold: new THREE.Color('#ffd34d'), cyan: new THREE.Color('#37e6e0'), dim: new THREE.Color('#8a6a9c'), sw: [new THREE.Color('#ff4a5e'), new THREE.Color('#ffd34d'), new THREE.Color('#3f8dff')], done: new THREE.Color('#2ee59d'), pins: ['#ff2f7e', '#37e6e0', '#9dff5e'].map((c) => new THREE.Color(c)) };
  const put = (m, i, x, y, z, sx, sy, sz, color, rot = 0) => { m4.compose(v.set(x, y, z), q.setFromAxisAngle(up, rot), s.set(sx, sy, sz)); m.setMatrixAt(i, m4); m.setColorAt(i, color); };
  const done = (m, n) => { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } };
  return {
    update(vs, time) {
      let b = 0, r = 0, w = 0;
      for (const t of vs.targets || []) {
        if (t.area) { if (r < 10) put(rings, r++, t.x, 0.12, t.z, t.area, 1, t.area, C.cyan); continue; }
        if (t.beam) { const c = t.pin ? C.pins[t.pinColor] || C.gold : t.next ? C.dim : t.goal ? C.cyan : C.gold, radius = t.gate ? t.r : Math.min(t.r, 4); if (b < 8) put(beams, b++, t.x, 0, t.z, radius, t.next ? 5 : 9, radius, c); if (r < 10) put(rings, r++, t.x, 0.1, t.z, t.r, 1, t.r, c); }
        else if (t.spark && r < 10) { const k = 0.7 + Math.sin(time * 6) * 0.25; put(rings, r++, t.x, 0.12, t.z, k, 1, k, C.cyan); }
      }
      if (vs.switches) vs.switches.list.forEach((p, i) => { const lit = vs.switches.order.slice(0, vs.switches.pos).includes(i); put(switches, w++, p.x, 0, p.z - 0.9, 1, 1, 1, lit ? C.done : C.sw[i]); });
      let a = 0, f = 0;
      if (vs.nav) {
        for (const p of vs.nav.arrows) { const k = 0.82 + Math.max(0, Math.sin(time * 5 - a * 0.9)) * 0.3; put(guides, a, p.x, 0.14, p.z, k, 1, k, C.gold, p.h); a++; }
        put(flag, f++, vs.nav.x, 0, vs.nav.z, 1, 30, 1, C.gold);
      }
      done(guides, a); done(flag, f);
      done(beams, b); done(rings, r); done(switches, w);
      const d = (vs.npcs || []).find((n) => n.who === 'kruemel'), g = vs.bag;
      dog.visible = !!d; if (d) { dog.position.set(d.x, d.moving ? Math.abs(Math.sin(time * 11)) * 0.07 : 0, d.z); dog.rotation.y = d.h || 0; }
      gull.visible = !!g; if (g) { gull.position.set(g.x, g.y, g.z); gull.rotation.y = g.h; gull.scale.x = g.y > 0.05 ? 1 + Math.sin(time * 22) * 0.35 : 1; }
    }
  };
}
