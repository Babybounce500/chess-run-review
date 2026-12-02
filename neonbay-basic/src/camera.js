// Verfolgerkamera als reine Rechnung (ohne Grafik, dadurch testbar). Bleibt immer außerhalb der Gebäude.
// Steht eine Wand im Rücken, schwenkt sie zur Seite, statt steil von oben zu schauen.
import { clearFraction, occluderGap } from './world.js';
import { wrapAngle, speedOf, forwardSpeed } from './vehicles.js';

export function createCamera(yaw = 0) { return { yaw, orbit: 0, swing: 0, pitch: 0, idle: 9, dist: 8, lift: 0, mode: '', reverse: 0, pos: [0, 5, 0], look: [0, 1, 0], clipped: false }; }

const PAD = 0.45;
export const MAX_PITCH = 0.66;                          // höchste Neigung von selbst (rund 38 Grad)
// Seitliche Schwenks (Bogenmaß) und [Abstandsfaktor, zusätzliche Höhe]
const SWINGS = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.45, -1.45, 1.9, -1.9, 2.45, -2.45, Math.PI];
const TRIES = [[1, 0], [0.8, 0.5], [0.62, 0.8]];

export function updateCamera(cam, world, st, look, dt, viewScale = 1) {
  const car = st.mode === 'car', t = car ? st.car : st.player;
  if (cam.mode !== st.mode) { cam.mode = st.mode; cam.orbit = 0; cam.idle = 9; }
  // Eigenes Umschauen (Ziehen, rechter Stick)
  if (look.dx || look.dy) { cam.idle = 0; if (car) cam.orbit = wrapAngle(cam.orbit - look.dx); else cam.yaw = wrapAngle(cam.yaw - look.dx); cam.pitch = Math.max(-0.6, Math.min(1.1, cam.pitch + look.dy)); }
  else cam.idle += dt;

  let base, height, pivotY, ahead;
  if (car) {
    const u = forwardSpeed(st.car), sp = speedOf(st.car);
    cam.reverse = u < -2 ? cam.reverse + dt : 0;
    let want = st.car.h;
    if (u > 5) want = st.car.h + wrapAngle(Math.atan2(st.car.vx, st.car.vz) - st.car.h) * 0.55;       // beim Driften in Fahrtrichtung schauen
    if (cam.reverse > 1.1 && cam.idle > 1) want = st.car.h + Math.PI;
    cam.yaw = wrapAngle(cam.yaw + wrapAngle(want - cam.yaw) * Math.min(1, dt * (sp < 1 ? 1.6 : 4.5)));
    if (cam.idle > 1.6) { cam.orbit *= Math.max(0, 1 - dt * 2.5); cam.pitch *= Math.max(0, 1 - dt * 2); }
    base = (7.4 + Math.min(2.2, sp * 0.065)) * viewScale; height = 1.7 + cam.pitch * 2.5; pivotY = 1.7; ahead = 2.2;
  } else {
    const sp = Math.hypot(st.player.vx, st.player.vz);
    if (cam.idle > 1.2 && sp > 1) { const diff = wrapAngle(Math.atan2(st.player.vx, st.player.vz) - cam.yaw); if (Math.abs(diff) < 2.3) cam.yaw = wrapAngle(cam.yaw + diff * Math.min(1, dt * 1.1)); }
    cam.orbit = 0;
    // Im Stand wird der Schwenk zur Blickrichtung, damit „vorwärts“ danach dorthin führt, wohin man schaut
    if (sp < 0.15 && Math.abs(cam.swing) > 0.01) { const d = cam.swing * Math.min(1, dt * 3); cam.yaw = wrapAngle(cam.yaw + d); cam.swing -= d; }
    base = 5.2 * viewScale; height = 1.1 + cam.pitch * 2.5; pivotY = 1.6 + st.player.y * 0.6; ahead = 0.8;
  }
  const px = t.x, pz = t.z;
  const pad = Math.max(0.05, Math.min(PAD, occluderGap(world, px, pz, 1) - 0.03));
  const need = car ? 5.4 : 3.6;
  const steep = Math.tan(MAX_PITCH + Math.max(0, cam.pitch) * 0.35);
  const view = cam.yaw + cam.orbit;
  const probe = (swing, f, up) => {
    const a = view + swing, d = base * f, ex = px - Math.sin(a) * d, ez = pz - Math.cos(a) * d;
    const ey = Math.max(0.7, pivotY + Math.min(height * Math.max(0.5, f) + up, d * steep));
    const free = Math.max(0, clearFraction(world, px, pivotY, pz, ex, ey, ez, pad) - 0.002);
    const len = Math.hypot(ex - px, ey - pivotY, ez - pz);
    return { swing, f, up, ex, ey, ez, free, len, usable: len * free };
  };
  let best = probe(0, 1, 0), bestCost = Infinity;
  if (best.free < 0.99 || Math.abs(cam.swing) > 0.02) {
    let widest = best;
    const enough = (c) => c.usable >= Math.min(c.len, need);
    if (enough(best)) bestCost = Math.abs(cam.swing) * 0.8;
    for (const swing of SWINGS) for (const [f, up] of TRIES) {
      const cost = Math.abs(swing) * 1.5 + Math.abs(wrapAngle(swing - cam.swing)) * 0.8 + (1 - f) * 2.5;
      if (cost >= bestCost) continue;
      const c = probe(swing, f, up);
      if (c.usable > widest.usable + 0.2) widest = c;
      if (enough(c)) { best = c; bestCost = cost; }
    }
    if (bestCost === Infinity) best = widest;
  }
  // Weich schwenken und herausfahren; ist der Zwischenweg verbaut, sofort auf die freie Lage springen
  cam.swing = wrapAngle(cam.swing + wrapAngle(best.swing - cam.swing) * Math.min(1, dt * 5));
  cam.lift += (best.up - cam.lift) * Math.min(1, dt * 5);
  const wantDist = best.len * Math.min(1, best.free);
  cam.dist = wantDist < cam.dist ? wantDist : cam.dist + (wantDist - cam.dist) * Math.min(1, dt * 3);
  let v = probe(cam.swing, best.f, cam.lift);
  if (v.usable < Math.min(cam.dist, wantDist) - 0.3) { cam.swing = best.swing; cam.lift = best.up; v = probe(cam.swing, best.f, cam.lift); }
  const full = v.len || 1, k = Math.min(cam.dist / full, v.free, 1);
  cam.clipped = k < 0.98;
  cam.pos = [px + (v.ex - px) * k, pivotY + (v.ey - pivotY) * k, pz + (v.ez - pz) * k];
  const yaw = view + cam.swing, near = Math.max(0, Math.min(1, (full * k - 1.5) / 3));   // ganz nah: auf die Figur schauen statt voraus
  cam.look = [px + Math.sin(yaw) * ahead * near, pivotY * 0.75 + (1 - near) * 0.2, pz + Math.cos(yaw) * ahead * near];
  return cam;
}
