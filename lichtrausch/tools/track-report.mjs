// Prüfbericht je Strecke: Länge, kleinster Radius, Mindestabstand, gerade Abschnitte. node tools/track-report.mjs
import { RACE_TRACKS, getTrack } from '../src/tracks.js';
for (const def of RACE_TRACKS) {
  const t = getTrack(def.id), P = t.main;
  let minR = Infinity, atR = 0;
  for (let i = 0; i < P.n; i++) { const r = 1 / Math.max(1e-6, Math.abs(P.k[i])); if (r < minR) { minR = r; atR = i / P.n; } }
  let minGap = Infinity, where = null;
  for (let i = 0; i < P.n; i += 2) for (let j = i + 2; j < P.n; j += 2) {
    const arc = Math.min(j - i, P.n - (j - i)) * P.ds; if (arc < 90) continue;
    const d = Math.hypot(P.x[i] - P.x[j], P.z[i] - P.z[j]) - P.hw[i] - P.hw[j]; if (d < minGap) { minGap = d; where = [+(i / P.n).toFixed(3), +(j / P.n).toFixed(3)]; }
  }
  const straight = []; let from = -1;
  for (let i = 0; i <= P.n; i++) { const ok = i < P.n && Math.abs(P.k[i]) < 1 / 260; if (ok && from < 0) from = i; if (!ok && from >= 0) { if ((i - from) * P.ds > 50) straight.push((from / P.n).toFixed(3) + '-' + (i / P.n).toFixed(3)); from = -1; } }
  console.log(`${def.id}: ${Math.round(t.length)} m, Radius min ${minR.toFixed(1)} bei u=${atR.toFixed(3)}, Abstand min ${minGap.toFixed(1)} ${JSON.stringify(where)}`);
  console.log('   gerade:', straight.join(' '));
  for (const j of t.jumps) { let k = 0; for (let m = -14; m <= (j.s1 - j.s0) / P.ds + 18; m++) k = Math.max(k, Math.abs(P.k[P.idx(j.i0 + m)])); console.log(`   Sprung u=${(j.i0 / P.n).toFixed(3)} max Radiusbedarf ${(1 / k).toFixed(0)}`); }
  for (const b of t.branches) {
    const Q = b.path; let r = Infinity, near = Infinity;
    for (let i = 3; i < Q.n - 3; i++) r = Math.min(r, 1 / Math.max(1e-6, Math.abs(Q.k[i])));
    for (let i = 0; i < Q.n; i++) for (let j = 0; j < P.n; j++) { const s = j * P.ds; if (s > b.s0 - 60 && s < b.s1 + 60) continue; near = Math.min(near, Math.hypot(Q.x[i] - P.x[j], Q.z[i] - P.z[j]) - Q.hw[i] - P.hw[j]); }
    let mid = 0; for (let i = 0; i < Q.n; i++) { let d = Infinity; for (let j = 0; j < P.n; j++) d = Math.min(d, Math.hypot(Q.x[i] - P.x[j], Q.z[i] - P.z[j]) - Q.hw[i] - P.hw[j]); mid = Math.max(mid, d); }
    console.log(`   Abkürzung: ${Math.round(Q.length)} m statt ${Math.round(b.s1 - b.s0)} m, Radius min ${r.toFixed(1)}, fremder Abstand ${near.toFixed(1)}, größter Abstand zur Hauptbahn ${mid.toFixed(1)}`);
  }
}
