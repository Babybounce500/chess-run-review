// Zu Fuß: Spielfigur (Figur und Animation aus Neon Bay), kamerabezogene Steuerung, Kollision mit den echten Gebäuden (LoD2), Brückendecks.
import { person } from '../nb/figure.js';
export function createWalker({ THREE, scene, blocked, surfaceAt, look = {} }) {
  const P = { x: 0, z: 0, y: 0, vy: 0, h: 0, v: 0, on: false, phase: 0, run: false };
  // Figur aus Neon Bay (Gelenke, Kleidung, Gesicht); Aussehen kommt aus content.js
  const fig = person(look), g = fig.group; let walked = 0;
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 14), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3, depthWrite: false })); shadow.rotation.x = -Math.PI / 2;
  g.visible = false; shadow.visible = false; scene.add(g, shadow);
  const R = 0.32;   // Körperradius für die Kollision
  const hit = (x, z) => { for (const [dx, dz] of [[R, 0], [-R, 0], [0, R], [0, -R]]) if (blocked(x + dx, z + dz, P.y)) return true; return false; };
  function step(dt, input, camYaw) {
    // input: { f, b, l, r, run, jump }  -> Richtung relativ zur Kamera
    let mx = (input.r ? 1 : 0) - (input.l ? 1 : 0), mz = (input.f ? 1 : 0) - (input.b ? 1 : 0); const ml = Math.hypot(mx, mz);
    const want = ml ? (input.run ? 6.4 : 2.3) : 0; P.run = input.run && ml > 0;
    P.v += (want - P.v) * Math.min(1, dt * (want > P.v ? 6 : 10));
    if (ml) { mx /= ml; mz /= ml; const s = Math.sin(camYaw), c = Math.cos(camYaw), dir = Math.atan2(mz * s - mx * c, mz * c + mx * s); let d = ((dir - P.h + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; P.h += d * Math.min(1, dt * 12); }
    const nx = P.x + Math.sin(P.h) * P.v * dt, nz = P.z + Math.cos(P.h) * P.v * dt;
    if (!hit(nx, nz)) { P.x = nx; P.z = nz; } else if (!hit(nx, P.z)) P.x = nx; else if (!hit(P.x, nz)) P.z = nz; else P.v *= 0.3;
    // Boden: Brückendeck oder Straße; Springen und Fallen
    const sy = surfaceAt(P.x, P.z, P.y), floor = sy === null ? 0 : sy, onGround = P.y <= floor + 0.02;
    if (input.jump && onGround) P.vy = 5.2;
    P.vy -= 16 * dt; P.y += P.vy * dt; if (P.y <= floor) { P.y = floor; P.vy = 0; } else if (onGround && P.vy <= 0 && floor < P.y - 0.4) { /* fällt */ }
    // Laufbewegung (Neon-Bay-Animation)
    walked += P.v * dt; P.grounded = P.y <= floor + 0.02; fig.animate(P, walked, P.v, dt);
    g.position.set(P.x, P.y, P.z); g.rotation.y = P.h; shadow.position.set(P.x, floor + 0.05, P.z);
  }
  function show(on) { P.on = on; g.visible = on; shadow.visible = on; if (!on) P.v = 0; }
  function place(x, z, h, y = 0) { P.x = x; P.z = z; P.h = h; P.y = y; P.vy = 0; g.position.set(x, y, z); g.rotation.y = h; }
  // freien Platz neben dem Auto suchen (links, rechts, hinten, vorne)
  function exitSpot(car) { const s = Math.sin(car.h), c = Math.cos(car.h); for (const [lx, lz] of [[-1.8, 0], [1.8, 0], [0, -3.4], [0, 3.4], [-2.8, -1], [2.8, -1]]) { const x = car.x + c * lx + s * lz, z = car.z - s * lx + c * lz; if (!hit(x, z)) return [x, z]; } return [car.x + c * -1.8, car.z - s * -1.8]; }
  return { P, step, show, place, exitSpot, group: g };
}
