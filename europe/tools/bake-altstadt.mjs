// Lagen der Altstadt-Detailmodelle (src/altstadt.js) aus OSM (design/altstadt-ways.json) und den LoD2-Grundrissen berechnen.
// node tools/bake-altstadt.mjs  ->  data/duesseldorf/altstadt-models.json
// Torbauten über Hausdurchgängen, Fassaden für Spieluhr/Likörstube/Wandbild, Denkmäler, Kasematten-Linie, U-Bahn-Eingänge, Bolkerstraße
import fs from 'node:fs';
import { toUTM32 } from './utm.mjs';
import { CITIES } from './cities.mjs';
const C = CITIES.duesseldorf, [E0, N0] = toUTM32(C.lat, C.lon);
const P = (la, lo) => { const [E, N] = toUTM32(la, lo); return [Math.round((E - E0) * 10) / 10, Math.round(-(N - N0) * 10) / 10]; };
const r1 = (v) => Math.round(v * 10) / 10, r3 = (v) => Math.round(v * 1000) / 1000;
const W = JSON.parse(fs.readFileSync('design/altstadt-ways.json', 'utf8'));

// LoD2-Grundrisse im Altstadtbereich
const foots = [];
for (let i = 3; i <= 6; i++) for (let j = 4; j <= 6; j++) { const f = `data/duesseldorf/c/${i}_${j}.json`; if (!fs.existsSync(f)) continue;
  for (const b of JSON.parse(fs.readFileSync(f, 'utf8')).lod2 || []) { if (!b.p || b.p.length < 6 || b.c) continue; const Q = []; for (let k = 0; k < b.p.length; k += 2) Q.push([b.p[k], b.p[k + 1]]);
    let eave = 1e9; for (let k = 1; k < (b.R || []).length; k += 3) eave = Math.min(eave, b.R[k] / 10); if (eave > 1e8) eave = b.h;
    foots.push({ Q, h: b.h, eave, f: b.f || '', cx: Q.reduce((s, q) => s + q[0], 0) / Q.length, cz: Q.reduce((s, q) => s + q[1], 0) / Q.length }); } }
const inside = (Q, x, z) => { let c = false; for (let a = 0, b = Q.length - 1; a < Q.length; b = a++) if ((Q[a][1] > z) !== (Q[b][1] > z) && x < Q[b][0] + (Q[a][0] - Q[b][0]) * (z - Q[b][1]) / (Q[a][1] - Q[b][1])) c = !c; return c; };
const hit = (x, z) => foots.find((f) => !f.f.startsWith('51009') && Math.abs(f.cx - x) < 90 && Math.abs(f.cz - z) < 90 && inside(f.Q, x, z));
// nächste Hauswand zu einem Punkt: Fußpunkt, Wandrichtung, Normale zur Straße hin
function wall(x, z, maxD = 25, minLen = 2) {
  let best = null;
  for (const f of foots) { if (f.f.startsWith('51009') || Math.abs(f.cx - x) > 90 || Math.abs(f.cz - z) > 90) continue; const Q = f.Q;
    for (let a = 0, b = Q.length - 1; a < Q.length; b = a++) { const A = Q[b], B = Q[a], dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz); if (L < minLen) continue; const t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (z - A[1]) * dz) / (L * L))), d = Math.hypot(x - (A[0] + dx * t), z - (A[1] + dz * t)), px = minLen > 2 ? A[0] + dx / 2 : A[0] + dx * t, pz = minLen > 2 ? A[1] + dz / 2 : A[1] + dz * t;
      if (d < maxD && (!best || d < best.d)) { let nx = -dz / L, nz = dx / L; if (inside(Q, px + nx * 0.3, pz + nz * 0.3)) { nx = -nx; nz = -nz; } best = { d, x: r1(px), z: r1(pz), ux: r3(dx / L), uz: r3(dz / L), nx: r3(nx), nz: r3(nz), len: r1(L), t: r3(t), h: f.h, eave: r1(f.eave) }; } } }
  return best;
}
const way = (id) => W.ways.find((w) => w.id === id).g.map((q) => P(q[0], q[1]));

// Torbauten: Lücke quer zum Durchgang abtasten, Breite und Traufhöhe der Nachbarn
const passages = [];
for (const w of W.ways) {
  if (w.t !== 'building_passage' || !/footway|pedestrian|path|living_street|service/.test(w.h)) continue;
  const g = w.g.map((q) => P(q[0], q[1])), A = g[0], B = g[g.length - 1], mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
  if (mx < -660 || mx > -100 || mz < -660 || mz > 40) continue;
  if (hit(mx, mz)) continue;   // LoD2 hat das Haus schon über dem Durchgang
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 3) continue; const ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, nx = -uz, nz = ux;
  const side = (s) => { for (let d = 0.2; d < 7; d += 0.1) { const f = hit(mx + nx * d * s, mz + nz * d * s); if (f) return { d, f }; } return null; };
  const l = side(-1), r = side(1); if (!l || !r) continue;
  if (l.d + r.d > 9) continue;
  const top = Math.min(l.f.eave, r.f.eave, 16); if (top < 6.5) continue;
  passages.push({ id: w.id, n: w.n, x: r1(mx), z: r1(mz), ux: r3(ux), uz: r3(uz), len: r1(L + 1.2), wl: r1(l.d), wr: r1(r.d), top: r1(top) });
}

// U-Bahn Heinrich-Heine-Allee: Eingänge, Richtung von der nächsten Straße
const roads = W.ways.filter((w) => /secondary|tertiary|pedestrian|footway|residential/.test(w.h) && w.t !== 'yes').map((w) => w.g.map((q) => P(q[0], q[1])));
const along = (x, z) => { let best = null; for (const g of roads) for (let k = 0; k < g.length - 1; k++) { const A = g[k], B = g[k + 1], dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz); if (L < 3) continue; const t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (z - A[1]) * dz) / (L * L))), d = Math.hypot(x - A[0] - dx * t, z - A[1] - dz * t); if (!best || d < best.d) best = { d, ux: r3(dx / L), uz: r3(dz / L) }; } return best; };
const ubahn = [[51.225304, 6.776958], [51.225342, 6.777153], [51.225616, 6.777434], [51.225589, 6.777326], [51.226464, 6.776468]].map(([la, lo]) => { const [x, z] = P(la, lo), a = along(x, z); return { x, z, ux: a.ux, uz: a.uz }; });
const pavilion = (() => { const [x, z] = P(51.225529, 6.776494); return { x, z }; })();

// Carsch-Haus, Haus des Karnevals, Pegeluhr: OSM-Grundriss + LoD2-Bauwerke zum Ersetzen
const osmB = (n) => W.buildings.find((b) => b.n === n).g.map((q) => P(q[0], q[1]));
const cover = (Q) => foots.filter((f) => inside(Q, f.cx, f.cz)).map((f) => ({ x: r1(f.cx), z: r1(f.cz), h: f.h, eave: r1(f.eave) }));
const box = (Q) => { // Ausrichtung aus der längsten Kante
  let L = 0, ux = 1, uz = 0; for (let k = 0; k < Q.length - 1; k++) { const dx = Q[k + 1][0] - Q[k][0], dz = Q[k + 1][1] - Q[k][1], l = Math.hypot(dx, dz); if (l > L) { L = l; ux = dx / l; uz = dz / l; } }
  const cx = Q.reduce((s, q) => s + q[0], 0) / Q.length, cz = Q.reduce((s, q) => s + q[1], 0) / Q.length; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const q of Q) { const u = (q[0] - cx) * ux + (q[1] - cz) * uz, v = -(q[0] - cx) * uz + (q[1] - cz) * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const ox = cx + ux * (u0 + u1) / 2 - uz * (v0 + v1) / 2, oz = cz + uz * (u0 + u1) / 2 + ux * (v0 + v1) / 2;
  return { x: r1(ox), z: r1(oz), ux: r3(ux), uz: r3(uz), a: r1(u1 - u0), b: r1(v1 - v0) };
};
const carschQ = osmB('Carsch-Haus'), hdkQ = osmB('Haus des Karnevals'), pegQ = osmB('Pegeluhr');
const carsch = { ...box(carschQ), lod: cover(carschQ) }, hdk = { ...box(hdkQ), lod: cover(hdkQ) }, pegel = { ...box(pegQ), lod: cover(pegQ) };

// Kasematten: Linie der oberen Promenade (Rathausufer), Bögen 5,5 m davor zum Fluss hin
const upper = way(43472550).slice(0, 4);   // (-611,-78) … (-577,-203)
const kas = { line: upper, front: 8.4, back: 4.4, from: 8, to: 108 };

// Bolkerstraße als Linie (Theke), Neanderkirche-Hof für den Biergarten
const bolker = way(147842146);
const pts = (o) => Object.fromEntries(Object.entries(o).map(([k, [la, lo]]) => [k, P(la, lo)]));
const spots = pts({ clock: [51.225629, 6.773325], kab: [51.225053, 6.772486], giess: [51.225649, 6.771617], hopp: [51.225248, 6.771185], mey: [51.228449, 6.775029], neander: [51.226721, 6.774458] });
const walls = { clock: wall(...spots.clock, 14, 7), kab: wall(...spots.kab, 12), mey: wall(...spots.mey, 30) };
// Schwanenbrunnen: freie Stelle im Westen des Marktplatzes (hinten links vom Gießerjungen), 3 m Abstand zu Häusern
let swan = null; for (let x = -516; x <= -482 && !swan; x += 1) for (let z = -124; z <= -96 && !swan; z += 1) { let ok = !hit(x, z); for (const [dx, dz] of [[3, 0], [-3, 0], [0, 3], [0, -3], [2.2, 2.2], [-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2]]) if (hit(x + dx, z + dz)) ok = false; if (ok) swan = [x, z]; }
// kleine LoD2-Strukturen (Mauerreste) am Gießerjungen entfernen
const clear = foots.filter((f) => f.f.startsWith('51009') && Math.hypot(f.cx - spots.giess[0], f.cz - spots.giess[1]) < 6).map((f) => [r1(f.cx), r1(f.cz), 2.5]);
// Burgplatz: Radschläger und Stadterhebungsmonument (Lage auf dem Platz angenähert)
// Radschlägerbrunnen: zwischen den Platanen bei St. Lambertus, dort wo ein kleines Gebäude (51002) steht – das wird ersetzt
const rs = foots.find((f) => f.f.startsWith('51002') && Math.hypot(f.cx + 549, f.cz + 355) < 6); if (rs) clear.push([r1(rs.cx), r1(rs.cz), 2.5]);
const burg = { rad: rs ? [r1(rs.cx), r1(rs.cz)] : [-549, -355], erh: [-475, -210] };
// Biergarten: freie Fläche zwischen Neanderkirche und dem Durchgang zur Andreasstraße
const garden = (() => { const out = []; for (let x = -326; x <= -298; x += 1) for (let z = -232; z <= -212; z += 1) { let ok = !hit(x, z); for (const [dx, dz] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) if (hit(x + dx, z + dz)) ok = false; if (ok) out.push([x, z]); } return out; })();

// Fassadenpunkte beidseits einer Gasse (für Restaurants/Theken): Wandpunkt, Blick zur Gasse, Gassenrichtung
function facades(poly, step, maxD = 9) { const out = []; let acc = step / 2;
  for (let k = 0; k < poly.length - 1; k++) { const A = poly[k], B = poly[k + 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 0.5) continue; const ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, nx = -uz, nz = ux;
    for (; acc < L; acc += step) { const x = A[0] + ux * acc, z = A[1] + uz * acc; for (const sd of [-1, 1]) for (let d = 0.5; d < maxD; d += 0.1) { if (hit(x + nx * d * sd, z + nz * d * sd)) { if (d > 1.2) out.push({ x: r1(x + nx * (d - 0.05) * sd), z: r1(z + nz * (d - 0.05) * sd), fx: r3(-nx * sd), fz: r3(-nz * sd), ux: r3(ux), uz: r3(uz), d: r1(d) }); break; } } }
    acc -= L; }
  return out; }
const wibbel = [...way(39019684), ...way(45685265).slice(1), ...way(144147598).slice(1)];
const stalls = facades(wibbel.slice(2), 7.5, 5), theke = facades(bolker, 8, 12);
const out = { stalls, theke, src: 'OSM (ODbL) + Geobasis NRW LoD2 (dl-de/zero-2.0)', passages, ubahn, pavilion, carsch, hdk, pegel, kas, bolker, spots, walls, swan, garden, clear, burg };
fs.writeFileSync('data/duesseldorf/altstadt-models.json', JSON.stringify(out));
console.log('Torbauten', passages.length, passages.map((p) => p.id + (p.n ? ' ' + p.n : '') + ' w' + r1(p.wl + p.wr) + ' top' + p.top).join(' | '));
console.log('Carsch', JSON.stringify(carsch)); console.log('HdK', JSON.stringify(hdk)); console.log('Pegel', JSON.stringify(pegel));
console.log('Stände', stalls.length, 'Theke', theke.length); console.log('Wände', JSON.stringify(walls)); console.log('Clear', JSON.stringify(clear), 'Burg', JSON.stringify(burg)); console.log('Schwan', swan, 'Garten', garden.length, 'U', ubahn.length);
