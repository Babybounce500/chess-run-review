// Spielkarte "Düsseldorf 1758" aus der Plan-Nachzeichnung bauen (gleiches Format und gleicher Nullpunkt wie Düsseldorf Mitte).
// node tools/bake-1758.mjs   (danach: node tools/bake-nav.mjs duesseldorf-1758)
import fs from 'node:fs';
import * as L from './plan1758.mjs';

const ID = 'duesseldorf-1758', HALF = 1600, CH = 500, N = Math.ceil(2 * HALF / CH), dir = 'data/' + ID;
const FIT = JSON.parse(fs.readFileSync('design/fit-1758.json', 'utf8'));
// Abgleich als komplexe Zahl: px = a*m + b
const mul = (p, q) => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]], sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
const div = (p, q) => { const d = q[0] ** 2 + q[1] ** 2; return [(p[0] * q[0] + p[1] * q[1]) / d, (p[1] * q[0] - p[0] * q[1]) / d]; };
const [P0, P1] = [FIT.punkte[0], FIT.punkte[2]], A = div(sub(P1.fit, P0.fit), sub(P1.m, P0.m)), B = sub(P0.fit, mul(A, P0.m));
const W = (px) => div(sub(px, B), A).map((v) => Math.round(v * 10) / 10);   // Bildpunkt -> Meter
const ring = (r) => r.map(W);

let seed = 1758; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const inside = (p, x, z) => { let o = false; for (let a = 0, c = p.length - 1; a < p.length; c = a++) if ((p[a][1] > z) !== (p[c][1] > z) && x < (p[c][0] - p[a][0]) * (z - p[a][1]) / (p[c][1] - p[a][1]) + p[a][0]) o = !o; return o; };
const area = (r) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
const centroid = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];

const solids = [];   // {h, f, p, w, r, c}
const dm = (p) => [Math.round(p[0] * 10), Math.round(p[1] * 10), Math.round(p[2] * 10)];
const tri = (list, a, b, c) => list.push(...dm(a), ...dm(b), ...dm(c));
const quad = (list, a, b, c, d) => { tri(list, a, b, c); tri(list, a, c, d); };
function add(f, foot, h, w, r, c) { solids.push({ h, f, rt: 0, p: foot.flat(), w, r, ...(c ? { c: 1 } : {}) }); }
// Quader mit Grundriss foot: Wände y0..y1, Flachdach
function prism(f, foot, y0, y1, o = {}) {
  const w = [], r = []; let p = area(foot) < 0 ? foot.slice().reverse() : foot;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; quad(w, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]); }
  if (!o.open) for (let i = 1; i < p.length - 1; i++) tri(r, [p[0][0], y1, p[0][1]], [p[i][0], y1, p[i][1]], [p[i + 1][0], y1, p[i + 1][1]]);
  add(f, foot, y1, w, r, o.pass);
}
// Haus mit Satteldach: Viereck [a,b,c,d], First parallel zu a->b (swap: quer dazu, Giebel zur Straße)
function gabled(f, q, eave, ridge, swap, o = {}) {
  let [a, b, c, d] = swap ? [q[1], q[2], q[3], q[0]] : q;
  const w = [], r = [], at = (p, y) => [p[0], y, p[1]], m1 = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2], m2 = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], R1 = at(m1, ridge), R2 = at(m2, ridge);
  for (const [p, s] of [[a, b], [b, c], [c, d], [d, a]]) quad(w, at(p, 0), at(s, 0), at(s, eave), at(p, eave));
  tri(w, at(d, eave), at(a, eave), R1); tri(w, at(b, eave), at(c, eave), R2);
  quad(r, at(a, eave), at(b, eave), R2, R1); quad(r, at(c, eave), at(d, eave), R1, R2);
  add(f, q, ridge, w, r, o.pass);
}
// Turmhaube / Helm: Ringe [Höhe, Radius] um (x,z), achteckig, Spitze mit goldener Kugel
function roofRings(f, x, z, rings, n = 8) {
  const r = [], at = (y, rr, k) => { const t = (k + 0.5) / n * Math.PI * 2; return [x + Math.cos(t) * rr, y, z + Math.sin(t) * rr]; };
  for (let i = 0; i < rings.length - 1; i++) { const [y0, r0] = rings[i], [y1, r1] = rings[i + 1]; for (let k = 0; k < n; k++) quad(r, at(y0, r0, k), at(y0, r0, k + 1), at(y1, r1, k + 1), at(y1, r1, k)); }
  add(f, [[x - 1, z - 1], [x + 1, z - 1], [x + 1, z + 1], [x - 1, z + 1]], rings[rings.length - 1][0], [], r, true);
}
const square = (x, z, s, ang = 0) => [[-s, -s], [s, -s], [s, s], [-s, s]].map(([u, v]) => [x + u * Math.cos(ang) - v * Math.sin(ang), z + u * Math.sin(ang) + v * Math.cos(ang)]);
function tower(f, c, s, ang, h, rings, roofF = '1758_slate') { prism(f, square(c[0], c[1], s, ang), 0, h); roofRings(roofF, c[0], c[1], rings.map(([y, k]) => [h + y, k * s])); roofRings('1758_gold', c[0], c[1], [[h + rings[rings.length - 1][0], 0.45], [h + rings[rings.length - 1][0] + 1.4, 0.05]]); }
const angOf = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);

/* ---------- Bürgerhäuser: Parzellen entlang der Blockränder ---------- */
const houses = [];
const overlaps = (q) => { const c = centroid(q), probes = [c, ...q.map((p) => [p[0] * 0.8 + c[0] * 0.2, p[1] * 0.8 + c[1] * 0.2])]; return houses.some((h) => Math.abs(h.c[0] - c[0]) < 25 && Math.abs(h.c[1] - c[1]) < 25 && (probes.some(([x, z]) => inside(h.q, x, z)) || inside(q, h.c[0], h.c[1]))); };
const bigFoot = [];
function fill(block, dens = 1) {
  let p = ring(block); if (area(p) < 0) p = p.slice().reverse();
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 6) continue;
    const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, nx = -uz, nz = ux;   // Normale ins Blockinnere
    for (let t = 0.2; t < len - 4;) {
      const wd = Math.min(len - t - 0.2, 4.8 + rnd() * 3.2), dp = 8 + rnd() * 3.5; if (wd < 4) break;
      const c0 = [a[0] + ux * t, a[1] + uz * t], c1 = [a[0] + ux * (t + wd - 0.15), a[1] + uz * (t + wd - 0.15)];
      let q = null; for (const d of [dp, dp * 0.6, 4.8]) { const k = [c0, c1, [c1[0] + nx * d, c1[1] + nz * d], [c0[0] + nx * d, c0[1] + nz * d]], probe = [[(k[2][0] + k[3][0]) / 2, (k[2][1] + k[3][1]) / 2]]; if (probe.every(([x, z]) => inside(p, x, z)) && !overlaps(k) && !bigFoot.some((f) => k.some(([x, z]) => inside(f, x, z)))) { q = k; break; } }
      t += wd; if (!q || rnd() > dens) continue;
      const house = { q, c: centroid(q), alt: dens === 1 }; houses.push(house);
      const floors = rnd() < 0.2 ? 2 : rnd() < 0.75 ? 3 : 4, eave = floors * 2.9 + rnd() * 0.6, gable = rnd() < 0.55, span = gable ? wd : Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]);
      Object.assign(house, { f: rnd() < 0.45 ? '1758_brick' : '1758_plaster', eave, ridge: eave + span * (0.42 + rnd() * 0.18), gable });
    }
  }
}

/* ---------- Großbauten ---------- */
const S = L.SPECIAL;
const big = (px) => { const r = ring(px); bigFoot.push(r); return r; };
{ // St. Lambertus: Backstein-Halle, schlanker GERADER Turmhelm (die Verdrehung entstand erst beim Neubau nach dem Brand von 1815)
  const n = big(S.lambertus.nave), c = W(S.lambertus.tower), ang = angOf(n[0], n[1]); gabled('1758_church', n, 14, 25, false); tower('1758_church', c, 5.2, ang, 34, [[0, 1.12], [3, 0.85], [32, 0.04]]); }
{ // St. Andreas: zwei Osttürme mit Hauben (1637), Obelisken an der Fassade (1765 abgetragen), Mausoleum mit Kuppel
  const n = big(S.andreas.nave), ang = angOf(n[0], n[1]); gabled('1758_white', n, 15, 24, false);
  for (const t of S.andreas.towers) tower('1758_white', W(t), 3.2, ang, 30, [[0, 1.25], [2.2, 1.3], [4.6, 0.7], [6, 0.35], [8, 0.55], [9.4, 0.1]]);
  const m = W(S.andreas.mausoleum); prism('1758_white', square(m[0], m[1], 4.5, ang), 0, 11, { open: false }); roofRings('1758_slate', m[0], m[1], [[11, 4.6], [13.5, 4], [15.2, 2.4], [16, 0.3]]);
  for (const [u, v] of [[n[0], n[3]]]) for (const k of [0.12, 0.88]) { const x = u[0] + (v[0] - u[0]) * k, z = u[1] + (v[1] - u[1]) * k; roofRings('1758_stone', x, z, [[15, 0.7], [21, 0.08]], 4); } }
{ // Neanderkirche (1683-1687): reformierte Hinterhofkirche, Turm mit Posaunenengel als Wetterfahne
  const n = big(S.neander.nave); gabled('1758_brick', n, 10, 17, false); tower('1758_brick', W(S.neander.tower), 2.6, angOf(n[0], n[1]), 21, [[0, 1.2], [2.4, 0.9], [4, 0.4], [7.5, 0.05]]); }
{ // Franziskanerkirche (heute St. Maximilian), Backstein, 1735-1737, mit Klosterflügel
  const n = big(S.max.nave); gabled('1758_brick', n, 12, 20, false); const w = big(S.max.wing); prism('1758_brick', w, 0, 8); tower('1758_brick', W(S.max.tower), 1.8, angOf(n[0], n[1]), 22, [[0, 1.3], [2, 0.9], [4, 0.45], [7, 0.05]]); }
{ // Schloss: Flügel um den Hof, dreizeilige Fensterfront; Galeriebau (ab etwa 1705) an der Südseite
  for (const f of S.schloss.wings) gabled('1758_castle', big(f), 14, 19.5, false);
  for (const f of S.schloss.galerie) gabled('1758_castle', big(f), 10, 13.5, false);
}
{ // Rathaus von 1573 am Markt mit Treppenturm
  const n = big(S.rathaus.bau); gabled('1758_brick', n, 11, 18, false); tower('1758_stone', W(S.rathaus.turm), 2.4, angOf(n[0], n[1]), 21, [[0, 1.15], [1.6, 1], [3.5, 0.4], [6, 0.05]]); }
{ // Karmelitinnen (1759: H) und Kapuziner (1759: E)
  const k = big(S.karmel.nave); gabled('1758_white', k, 9, 14, false); tower('1758_white', W(S.karmel.tower), 1.6, angOf(k[0], k[1]), 15, [[0, 1.2], [1.6, 0.8], [3, 0.3], [5, 0.05]]);
  const c = big(S.kapuziner.nave); gabled('1758_brick', c, 9, 15, false); const w = big(S.kapuziner.wing); prism('1758_brick', w, 0, 8); tower('1758_brick', W(S.kapuziner.tower), 1.3, angOf(c[0], c[1]), 15, [[0, 1.2], [2, 0.6], [4.5, 0.05]]); }
for (const f of S.kaserne) gabled('1758_barrack', big(f), 9, 13.5, false);
for (const f of S.halls) { const r = big(f); if (r.length === 4) gabled('1758_stone', r, 8.5, 13, Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]) < Math.hypot(r[2][0] - r[1][0], r[2][1] - r[1][1])); else prism('1758_stone', r, 0, 11); }

// Düssel-Arm als Sperrstreifen für die Häuser merken
const KP = ring(L.KANAL.p), strips = [];
for (let i = 0; i < KP.length - 1; i++) { const a = KP[i], b = KP[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ox = -(b[1] - a[1]) / l * L.KANAL.w / 2, oz = (b[0] - a[0]) / l * L.KANAL.w / 2, q = [[a[0] + ox, a[1] + oz], [b[0] + ox, b[1] + oz], [b[0] - ox, b[1] - oz], [a[0] - ox, a[1] - oz]]; strips.push(q); bigFoot.push(q); }
for (const b of L.BLOCKS) fill(b); for (const b of L.SUBURB) fill(b, 0.55);

/* ---------- Beschießung vom 27./28. Juni 1758: laut Hofbaumeister Pigage 144 beschädigte Häuser. WELCHE es traf, ist angenommen ---------- */
const SCHADEN = 144, KIRCHEN = [S.lambertus.tower, S.andreas.nave[0], S.neander.tower, S.max.tower].map(W);   // Kirchtürme waren die Ziele
const getroffen = new Set(houses.filter((h) => h.alt).map((h) => ({ h, k: rnd() * (KIRCHEN.some((c) => Math.hypot(c[0] - h.c[0], c[1] - h.c[1]) < 90) ? 0.35 : 1) })).sort((a, b) => a.k - b.k).slice(0, SCHADEN).map((o) => o.h));
const brand = [];
function sparren(q, eave, ridge, swap, von, bis) {   // offener Dachstuhl: verkohlte Sparren und Firstbalken
  const [a, b, c, d] = swap ? [q[1], q[2], q[3], q[0]] : q, len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, br = 0.28 / len, r = [];
  const mix = (p, o, t) => [p[0] + (o[0] - p[0]) * t, p[1] + (o[1] - p[1]) * t], at = (p, y) => [p[0], y, p[1]], first = (t) => mix(mix(a, d, 0.5), mix(b, c, 0.5), t);
  for (let t = von; t <= bis; t += Math.max(br * 2, 1.3 / len)) for (const [u, v] of [[a, b], [d, c]]) if (rnd() < 0.8) quad(r, at(mix(u, v, t), eave), at(mix(u, v, t + br), eave), at(first(t + br), ridge), at(first(t), ridge));
  quad(r, at(first(von), ridge), at(first(bis), ridge), at(first(bis), ridge + 0.25), at(first(von), ridge + 0.25));
  add('1758_char', q, ridge, [], r, true);
}
function schutt(h) {   // Trümmerhaufen vor der Front
  const [a, b, c] = h.q, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ox = m[0] - h.c[0], oz = m[1] - h.c[1], l = Math.hypot(ox, oz) || 1, x = m[0] + ox / l * 0.7, z = m[1] + oz / l * 0.7;
  const n = 6, rr = 1 + rnd() * 1.1, top = [x, 0.6 + rnd() * 0.8, z], pts = Array.from({ length: n }, (_, k) => { const t = k / n * 6.283, k2 = rr * (0.6 + rnd() * 0.6); return [x + Math.cos(t) * k2, 0, z + Math.sin(t) * k2]; }), r = [];
  for (let k = 0; k < n; k++) tri(r, pts[k], pts[(k + 1) % n], top);
  add('1758_rubble', [[x - 1, z - 1], [x + 1, z - 1], [x, z + 1]], 1.4, [], r, true);
}
for (const h of houses) {
  if (!getroffen.has(h)) { gabled(h.f, h.q, h.eave, h.ridge, h.gable); continue; }
  const ausgebrannt = rnd() < 0.4;
  if (ausgebrannt) { const eave = h.eave * (0.55 + rnd() * 0.3); prism('1758_burnt', h.q, 0, eave, { open: true }); if (rnd() < 0.7) sparren(h.q, eave, eave + (h.ridge - h.eave), h.gable, 0.05, 0.3 + rnd() * 0.6); if (brand.length < 16 && rnd() < 0.3) brand.push([Math.round(h.c[0]), Math.round(eave), Math.round(h.c[1])]); }
  else {   // Dach zur Hälfte weg: ein Teil mit Ziegeln, der Rest nur noch Sparren
    const [a, b, c, d] = h.gable ? [h.q[1], h.q[2], h.q[3], h.q[0]] : h.q, cut = 0.35 + rnd() * 0.3, mix = (p, o) => [p[0] + (o[0] - p[0]) * cut, p[1] + (o[1] - p[1]) * cut], m1 = mix(a, b), m2 = mix(d, c);
    gabled(h.f, [a, m1, m2, d], h.eave, h.ridge, false); prism('1758_burnt', [m1, b, c, m2], 0, h.eave, { open: true }); sparren([a, b, c, d], h.eave, h.ridge, false, cut, 0.96);
  }
  schutt(h);
}

// Schlossturm (einziger erhaltener Teil, daher an seiner heutigen Lage): Renaissance-Kuppel mit Laterne und welscher Haube
const SIGHT_M = JSON.parse(fs.readFileSync('data/duesseldorf/sights.json', 'utf8'));
const today = (n) => { const s = SIGHT_M.find((q) => q.name.includes(n)); return [s.x, s.z]; };
{ const c = today('Schlossturm'); prism('1758_castle', Array.from({ length: 12 }, (_, k) => [c[0] + Math.cos(k / 12 * 6.283) * 6, c[1] + Math.sin(k / 12 * 6.283) * 6]), 0, 26);
  roofRings('1758_copper', c[0], c[1], [[26, 6.6], [29, 6], [31.5, 3.8], [33, 1.6]], 12); prism('1758_stone', square(c[0], c[1], 1.4), 33, 36, { pass: true }); roofRings('1758_copper', c[0], c[1], [[36, 2], [37.6, 1.5], [39, 0.4], [41, 0.05]]); }

/* ---------- Wälle und Gräben ---------- */
const water = [], green = [];
const offset = (a, b, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l * d, (b[0] - a[0]) / l * d]; };
const gates = L.GATES.map(([n, p, q]) => ({ n, c: W(p), dir: W(q) }));
const kanonen = [];   // [x, y, z, Blickrichtung] – Zahl und Standorte angenommen
const flach = (code, pts) => { const r = []; quad(r, ...pts); add(code, [[pts[0][0], pts[0][2]], [pts[1][0], pts[1][2]], [pts[2][0], pts[2][2]]], Math.max(...pts.map((q) => q[1])), [], r, true); };
const wand = (code, pts) => { const w = []; quad(w, ...pts); add(code, [[pts[0][0], pts[0][2]], [pts[1][0], pts[1][2]], [pts[2][0], pts[2][2]]], Math.max(...pts.map((q) => q[1])), w, [], true); };
// Gewölbeöffnung (Kasematte/Scharte) in einer Wandfläche: Mitte m, Richtung längs u, leicht vor der Fläche (vor = aus der Wand heraus)
function bogen(m, u, vor, y0, br, ho) {
  const w = [], at = (s2, y, d = 0.14) => [m[0] + u[0] * s2 + vor[0] * d, y, m[1] + u[1] * s2 + vor[1] * d], R = br / 2, ky = y0 + ho - R;
  quad(w, at(-R, y0), at(R, y0), at(R, ky), at(-R, ky));
  for (let k = 0; k < 6; k++) { const t0 = k / 6 * Math.PI, t1 = (k + 1) / 6 * Math.PI; tri(w, at(0, ky), at(Math.cos(t0) * R, ky + Math.sin(t0) * R), at(Math.cos(t1) * R, ky + Math.sin(t1) * R)); }
  add('1758_dark', [[m[0] - 1, m[1] - 1], [m[0] + 1, m[1] - 1], [m[0], m[1] + 1]], y0 + ho, w, [], true);
  const s3 = []; for (let k = 0; k < 6; k++) { const t0 = k / 6 * Math.PI, t1 = (k + 1) / 6 * Math.PI, p = (t, rr) => at(Math.cos(t) * rr, ky + Math.sin(t) * rr, 0.18); quad(s3, p(t0, R), p(t0, R + 0.32), p(t1, R + 0.32), p(t1, R)); }
  add('1758_cordon', [[m[0] - 1, m[1] - 1], [m[0] + 1, m[1] - 1], [m[0], m[1] + 1]], y0 + ho + 0.3, s3, [], true);
}
let oeffnungen = 0;
for (const wl of L.WALLS) {
  const p = ring(wl.p), main = wl.kind === 1, H = main ? 9.5 : 5.2, T = main ? 11 : 7;
  const ccw = area(p) > 0 ? 1 : -1;   // Außenseite: weg von der Stadt
  let lauf = 0;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i], b = p[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 1) continue;
    const [ox, oz] = offset(a, b, ccw), n = Math.ceil(len / 8), u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];   // (ox,oz): Einheitsvektor nach innen
    for (let k = 0; k < n; k++, lauf++) {
      const s = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], e = [a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n];
      if (gates.some((g) => Math.hypot(g.c[0] - (s[0] + e[0]) / 2, g.c[1] - (s[1] + e[1]) / 2) < 7)) continue;
      const at = (q, d, y) => [q[0] + ox * d, y, q[1] + oz * d], band = (d0, y0, d1, y1) => [at(s, d0, y0), at(e, d0, y0), at(e, d1, y1), at(s, d1, y1)], mid = [(s[0] + e[0]) / 2, (s[1] + e[1]) / 2];
      const scharte = main && lauf % 4 === 1 && len / n > 5, HG = H - 0.7;   // HG: Wallgang hinter der Brustwehr
      const w = [], r = [];
      quad(w, ...band(0, 0, 1.4, H));                                                    // geböschte Ziegelfront
      quad(r, ...band(1.6, H, 2.4, H + (main ? 1.5 : 0.9))); quad(r, ...band(2.4, H + (main ? 1.5 : 0.9), 4.2, HG));  // Brustwehr aus Erde
      quad(r, ...band(4.2, HG, T - 1.5, HG)); quad(r, ...band(T - 1.5, HG, T, H * 0.52));   // Wallgang und innere Böschung
      if (scharte) { r.length = 0; quad(r, ...band(1.6, H, T - 1.5, HG)); quad(r, ...band(T - 1.5, HG, T, H * 0.52)); }
      add('1758_wall', [s, e, [e[0] + ox * T, e[1] + oz * T], [s[0] + ox * T, s[1] + oz * T]], H, w, r);
      wand('1758_wall', band(T, 0, T, H * 0.52));                                         // innere Stützmauer zur Stadt
      wand('1758_cordon', band(1.28, H - 0.35, 1.28, H + 0.15)); flach('1758_cordon', band(1.28, H + 0.15, 1.75, H + 0.15));   // Kordonstein
      wand('1758_cordon', band(T + 0.08, H * 0.52 - 0.3, T + 0.08, H * 0.52 + 0.15));
      if (scharte) kanonen.push([...[mid[0] + ox * 4.4, HG, mid[1] + oz * 4.4].map((q) => Math.round(q * 10) / 10), Math.round(Math.atan2(-ox, -oz) * 100) / 100]);
      if (main && lauf % 3 === 0 && len / n > 5) { bogen([mid[0] + ox * T, mid[1] + oz * T], u, [ox, oz], 0, 2.6, 3.4); oeffnungen++; }   // Kasematten-Eingang, Stadtseite
      if (lauf % (main ? 5 : 2) === 2 && len / n > 5) { const y = 1.6, d = 1.4 * (y + 0.6) / H; bogen([mid[0] + ox * d, mid[1] + oz * d], u, [-ox, -oz], y, main ? 1.3 : 1.1, 1.2); oeffnungen++; }   // Kasematten-Scharte über dem Graben
    }
    if (wl.moat) { const w0 = main ? 26 : 16, o = (q, d) => [q[0] - ox * d, q[1] - oz * d]; water.push({ p: [o(a, 1), o(b, 1), o(b, w0), o(a, w0)], name: 'Festungsgraben' }); for (const q of [a, b]) water.push({ p: Array.from({ length: 8 }, (_, k) => [q[0] - ox * w0 / 2 + Math.cos(k / 8 * 6.283) * w0 / 2.1, q[1] - oz * w0 / 2 + Math.sin(k / 8 * 6.283) * w0 / 2.1]), name: '' }); }
    // Wachtürmchen an den vorspringenden Ecken
    if (main && i > 0) { const o0 = p[i - 1], v1 = [a[0] - o0[0], a[1] - o0[1]], v2 = [b[0] - a[0], b[1] - a[1]], dreh = (v1[0] * v2[1] - v1[1] * v2[0]) / (Math.hypot(...v1) * Math.hypot(...v2) || 1);
      if (dreh * ccw > 0.55 && Math.hypot(...v1) > 14 && len > 14 && !gates.some((g) => Math.hypot(g.c[0] - a[0], g.c[1] - a[1]) < 14)) {
        const c = [a[0] + ox * 0.6, a[1] + oz * 0.6], okt = (rr) => Array.from({ length: 8 }, (_, k) => [c[0] + Math.cos(k / 8 * 6.283) * rr, c[1] + Math.sin(k / 8 * 6.283) * rr]);
        prism('1758_cordon', okt(1.5), H - 1.6, H + 2.4, { pass: true }); roofRings('1758_slate', c[0], c[1], [[H + 2.4, 1.9], [H + 3.6, 0.9], [H + 4.6, 0.08]]); roofRings('1758_gold', c[0], c[1], [[H + 4.6, 0.22], [H + 5.3, 0.03]]); } }
  }
}
{ // Rheinfront: senkrechte Ufermauer mit Steinkrone, Rheintor und Rundtürmen
  const p = ring(L.RHEINMAUER), H = 5.6, T = 3.2;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i], b = p[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 1) continue;
    let [ox, oz] = offset(a, b, 1); if (W([962, 900])[0] * ox + W([962, 900])[1] * oz < a[0] * ox + a[1] * oz) { ox = -ox; oz = -oz; }   // nach innen = zur Stadt
    const n = Math.ceil(len / 6), u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    for (let k = 0; k < n; k++) {
      const s = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], e = [a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n], mid = [(s[0] + e[0]) / 2, (s[1] + e[1]) / 2];
      if (gates.some((g) => Math.hypot(g.c[0] - mid[0], g.c[1] - mid[1]) < 6)) continue;
      const at = (q, d, y) => [q[0] + ox * d, y, q[1] + oz * d], band = (d0, y0, d1, y1) => [at(s, d0, y0), at(e, d0, y0), at(e, d1, y1), at(s, d1, y1)], w = [], r = [];
      quad(w, ...band(0, 0, 0.5, H)); quad(w, ...band(T, 0, T, H)); quad(r, ...band(0.5, H, T, H));
      add('1758_wall', [s, e, [e[0] + ox * T, e[1] + oz * T], [s[0] + ox * T, s[1] + oz * T]], H, w, r);
      wand('1758_cordon', band(0.3, H - 0.3, 0.3, H + 1.0)); flach('1758_cordon', band(0.3, H + 1.0, 1.1, H + 1.0)); wand('1758_cordon', band(1.1, H, 1.1, H + 1.0));
      if (k % 4 === 1) { bogen([mid[0] + ox * 0.2, mid[1] + oz * 0.2], u, [-ox, -oz], 1.4, 1.2, 1.3); oeffnungen++; }
    }
  }
  for (const px of L.RHEINTUERME) { const c = W(px), okt = Array.from({ length: 10 }, (_, k) => [c[0] + Math.cos(k / 10 * 6.283) * 4, c[1] + Math.sin(k / 10 * 6.283) * 4]); prism('1758_wall', okt, 0, 9); roofRings('1758_slate', c[0], c[1], [[9, 4.5], [13.5, 1.4], [15, 0.1]], 10); }
}
for (const g of gates) {   // Torbauten: zwei Pfeiler mit Durchfahrt
  const ang = angOf(g.c, g.dir), u = [Math.cos(ang), Math.sin(ang)], v = [-u[1], u[0]], at = (a, b) => [g.c[0] + u[0] * a + v[0] * b, g.c[1] + u[1] * a + v[1] * b];
  for (const s of [-1, 1]) prism('1758_stone', [at(-5, s * 3.6), at(5, s * 3.6), at(5, s * 8), at(-5, s * 8)], 0, 9);
  prism('1758_stone', [at(-4, -3.6), at(4, -3.6), at(4, 3.6), at(-4, 3.6)], 5.2, 9, { pass: true });
  gabled('1758_stone', [at(-5.3, -8.2), at(5.3, -8.2), at(5.3, 8.2), at(-5.3, 8.2)].map((p) => p), 9, 13.5, true, { pass: true });
  solids[solids.length - 1].w = [];
}
for (const br of L.BRIDGES) { const p = ring(br.p), [ox, oz] = offset(p[0], p[1], br.w / 2); prism('1758_wood', [[p[0][0] + ox, p[0][1] + oz], [p[1][0] + ox, p[1][1] + oz], [p[1][0] - ox, p[1][1] - oz], [p[0][0] - ox, p[0][1] - oz]], 0, 0.45, { pass: true }); }

/* ---------- Besatzung: Franzosen und Pfälzer. Standorte, Zahl und Uniformfarben sind angenommen ---------- */
const posten = [];
for (const g of gates) { const dx = g.dir[0] - g.c[0], dz = g.dir[1] - g.c[1], l = Math.hypot(dx, dz) || 1, u = [dx / l, dz / l], v = [-u[1], u[0]]; for (const k of [-1, 1]) for (const a of [-8, 7]) posten.push([g.c[0] + u[0] * a + v[0] * k * 3.1, g.c[1] + u[1] * a + v[1] * k * 3.1, Math.atan2(u[0] * Math.sign(a), u[1] * Math.sign(a))].map((q) => Math.round(q * 100) / 100)); }
for (const px of [[925, 872], [975, 872], [920, 905]]) posten.push([...W(px), 0]);
const trupps = [['961,609 964,646 1007,749 1047,859', 16], ['1205,875 1215,915 1262,940 1345,975', 14], ['1290,640 1380,610 1440,590', 18], ['845,585 862,630 879,670 913,783', 10]].map(([p, n]) => ({ p: p.split(' ').map((q) => W(q.split(',').map(Number))), n }));

/* ---------- Wasser, Grün, Plätze, Straßen, Bäume ---------- */
water.unshift({ p: ring([...L.BANK_CITY, ...L.BANK_FAR]), name: 'Rhein' });
for (const q of strips) water.push({ p: q, name: 'Düssel' });
for (const d of L.DUESSEL) { const p = ring(d); for (let i = 0; i < p.length - 1; i++) { const [ox, oz] = offset(p[i], p[i + 1], 4); water.push({ p: [[p[i][0] + ox, p[i][1] + oz], [p[i + 1][0] + ox, p[i + 1][1] + oz], [p[i + 1][0] - ox, p[i + 1][1] - oz], [p[i][0] - ox, p[i][1] - oz]], name: 'Düssel' }); } }
const trees = [];
for (const g of L.GARDENS) { const p = ring(g); green.push({ k: 0, p }); const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); for (let x = Math.min(...xs); x < Math.max(...xs); x += 13) for (let z = Math.min(...zs); z < Math.max(...zs); z += 13) if (inside(p, x, z) && rnd() < 0.3) trees.push([Math.round(x + rnd() * 6), Math.round(z + rnd() * 6)]); }
// Pflaster innerhalb der Wälle, Höfe und Gärten in den Blöcken
green.unshift({ k: 3, n: '', p: ring(L.WALLS[0].p) });
for (const bl of L.BLOCKS) { const p = ring(bl), c = centroid(p); if (Math.abs(area(p)) < 1400) continue; const inner = p.map((q) => [c[0] + (q[0] - c[0]) * 0.55, c[1] + (q[1] - c[1]) * 0.55]); green.push({ k: 0, p: inner }); for (let k = 0; k < 4; k++) { const v = inner[Math.floor(rnd() * inner.length)], t = rnd() * 0.7; const x = c[0] + (v[0] - c[0]) * t, z = c[1] + (v[1] - c[1]) * t; if (!houses.some((h) => inside(h.q, x, z)) && !bigFoot.some((f) => inside(f, x, z))) trees.push([Math.round(x), Math.round(z)]); } }
for (const g of L.PLAZAS) green.push({ k: 3, n: '', p: ring(g) });
const roads = L.STREETS.map((s) => { const p = ring(s.p), main = /Straße|Markt|Tor|Ratingen|Neuss|Rhein|Fähre/.test(s.n); return { c: main ? 2 : 4, w: main ? 6 : 4.2, n: s.n, b: 0, o: 0, p }; });
// Brücken auch befahrbar in das Wegenetz legen
for (const br of L.BRIDGES) roads.push({ c: 4, w: br.w - 1, n: '', b: 0, o: 0, p: ring(br.p) });
// Baumreihen vor der Stadt
for (const wl of L.WALLS.slice(1, 2)) { const p = ring(wl.p); for (let i = 0; i < p.length - 1; i++) { const [ox, oz] = offset(p[i], p[i + 1], area(p) > 0 ? -34 : 34); for (let t = 0; t < 1; t += 0.2) if (rnd() < 0.6) trees.push([Math.round(p[i][0] + (p[i + 1][0] - p[i][0]) * t + ox), Math.round(p[i][1] + (p[i + 1][1] - p[i][1]) * t + oz)]); } }

/* ---------- Schreiben ---------- */
const ci = (v) => Math.max(0, Math.min(N - 1, Math.floor((v + HALF) / CH))), ck = (x, z) => ci(x) + '_' + ci(z);
const chunks = new Map(), get = (k) => chunks.get(k) || chunks.set(k, { roads: [], buildings: [], lod2: [], trees: [] }).get(k);
for (const r of roads) { let cur = null, curK = null; for (let k = 0; k < r.p.length - 1; k++) { const a = r.p[k], b = r.p[k + 1], K = ck((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); if (K !== curK) { cur = { ...r, p: [a] }; get(K).roads.push(cur); curK = K; } cur.p.push(b); } }
for (const s of solids) { const pr = []; for (let i = 0; i < s.p.length; i += 2) pr.push([s.p[i], s.p[i + 1]]); s.p = s.p.map((v) => Math.round(v * 10) / 10); get(ck(...centroid(pr))).lod2.push(s); }
for (const t of trees) get(ck(t[0], t[1])).trees.push(t);
fs.mkdirSync(dir + '/c', { recursive: true }); for (const f of fs.readdirSync(dir + '/c')) fs.unlinkSync(dir + '/c/' + f);
const lite = {}; let bytes = 0;
for (const [K, c] of chunks) {
  const arr = []; for (const b of c.lod2) if (!b.c && b.h >= 4) { const n = b.p.length / 2; arr.push(Math.round(b.h * (b.f === '1758_wall' ? 0.8 : 0.75)), n, ...b.p.map(Math.round)); }
  lite[K] = arr; const s = JSON.stringify(c); bytes += s.length; fs.writeFileSync(`${dir}/c/${K}.json`, s);
}
fs.writeFileSync(dir + '/lite.json', JSON.stringify(lite));
const spawn = W([925, 884]), mk = W([950, 905]);
fs.writeFileSync(dir + '/meta.json', JSON.stringify({ id: ID, name: 'Düsseldorp, Ende Juni 1758', era: 1758, half: HALF, chunk: CH, n: N, chunks: [...chunks.keys()], bridges: [], water: water.map((w) => ({ p: w.p.map((q) => q.map((v) => Math.round(v * 10) / 10)), name: w.name })), green, rails: [], spawn, landmark: mk,
  attribution: 'Nach dem Plan von le Rouge, Paris 1758', profiled: 1,
  brand, posten, trupps, kanonen, stich: { a: A, b: B, w: 1920, h: 1687 }, faehre: { anker: W(L.FERRY.anker), stadt: W(L.FERRY.stadt), land: W(L.FERRY.land) } }));
fs.copyFileSync('design/plan-1758.jpg', dir + '/plan.jpg');

/* ---------- Stationen der Ballonfahrt (mit Ausschnitt aus dem Stich; das Zuschneiden macht tools/crop-1758.py) ---------- */
const mAt = (px) => W(px);
const ST = [
  ['Markt und Jan-Wellem', '🐎', today('Jan-Wellem'), [945, 900], 'Kurfürst Johann Wilhelm zu Pferd, von Gabriel Grupello, 1711 aufgestellt. Daneben das Rathaus. Im Stich: „Marché“.\n\nBelegt: Denkmal und Platz. Angenommen: Sockel und Rathaus in der gezeigten Form.'],
  ['Die Beschießung', '🔥', mAt([941, 830]), [941, 830], 'Am 27. und 28. Juni 1758 beschießen die mit Preußen verbündeten Hannoveraner die von Franzosen und Pfälzern gehaltene Stadt. Laut Hofbaumeister Pigage werden 144 Häuser beschädigt, besonders in der Altstadt. Anfang Juli ergibt sich die Stadt.\n\nBelegt: Datum, Besatzung, Zahl der Häuser. Angenommen: welche Häuser getroffen sind.'],
  ['Schloss und Galerie', '🏰', today('Schlossturm'), [850, 965], 'Die Residenz am Rhein. An ihrer Südseite steht der Galeriebau (1709 bis 1714), eine der ersten eigenständigen Gemäldegalerien. 1794 brennt das Schloss aus, nach Wiederaufbau erneut 1872; heute steht nur noch der Turm.\n\nBelegt: Lage nach dem Stich. Angenommen: Fassaden, Dächer und Turmaufsatz.'],
  ['Stiftskirche St. Lambertus', '⛪', mAt([682, 952]), [682, 950], 'Die alte Hauptkirche, im Plan von 1759 als Stiftskirche (Collégiale) bezeichnet. Ihr Turmhelm ist 1758 noch gerade: Die berühmte Drehung entstand erst beim Neubau nach dem Brand von 1815.\n\nBelegt: Lage und Bedeutung. Angenommen: Aufriss und Maße.'],
  ['St. Andreas, Hofkirche', '🕍', mAt([752, 730]), [755, 732], 'Im Plan von 1759 als Jesuitenkirche verzeichnet. Hofkirche, 1629 geweiht, Türme von 1637. Daneben das Mausoleum der Kurfürsten. Die Obelisken der Fassade werden um 1765 wegen der Kriegsschäden abgetragen.\n\nBelegt: Lage, Türme, Obelisken. Angenommen: Form des Mausoleums, Farben.'],
  ['Reformierte Kirche', '🔔', mAt([843, 750]), [843, 748], 'Im Plan von 1759 als reformierte Kirche verzeichnet; der Name Neanderkirche kam erst viel später. Sie durfte nicht an der Straße stehen und liegt deshalb im Hinterhof an der Bolkerstraße (1683 bis 1687).\n\nBelegt: Lage und Bauzeit. Angenommen: Aufriss.'],
  ['Flinger Tor und Wall', '🏯', gates[0].c, [960, 600], 'Am Ende der Flinger Straße geht es durch den Wall nach Osten. Davor Graben, Ravelins und Glacis. Ab 1801 wird der Gürtel geschleift.\n\nBelegt: Wall und Straße. Wahrscheinlich: genaue Lage des Tors. Angenommen: Torbau und Wachen.'],
  ['Zitadelle und Franziskaner', '✝️', mAt([1255, 900]), [1262, 915], 'Die Zitadelle im Süden mit dem Franziskanerkloster; die Backsteinkirche von 1737 ist die heutige Maxkirche.\n\nBelegt: Lage und Kirche. Angenommen: Klosterflügel und Höhen.'],
  ['Die Kaserne', '🛡️', mAt([1437, 522]), [1437, 522], 'Im Außenwerk liegt der große Bau, den der Stich „Cazerne“ nennt: vier Flügel um einen Hof. Ende Juni 1758 liegen französische und pfälzische Truppen in der Stadt.\n\nBelegt: Lage und Grundriss nach dem Stich. Angenommen: Höhe, Dach, Uniformen.'],
  ['Wälle und Kasematten', '🧱', mAt([990, 575]), [1000, 590], 'Erdwälle mit Ziegelfront, davor nasse Gräben. In den Wällen liegen Kasematten: gewölbte, beschusssichere Räume für Geschütze, Pulver und Mannschaft. Die Legende von 1759 nennt kasemattierte Werke ausdrücklich (Nr. 49, 55, 57, 63).\n\nBelegt: Verlauf der Wälle, Gräben, Kasematten in einzelnen Werken. Angenommen: Höhe, Lage jeder Öffnung, Kanonen, Wachtürmchen.'],
  ['Rheinfront und Rheintor', '⚓', mAt([962, 992]), [962, 1000], 'Zum Strom hin schließt eine Ufermauer die Stadt. Der Plan von 1759 nennt ein Rheintor („porte du Rhin“, Nr. 24). Davor legt die fliegende Brücke an.\n\nBelegt: Tor und Uferbefestigung. Angenommen: Mauerhöhe, Türme, genaue Torlage.'],
  ['Die fliegende Brücke', '⛴️', mAt([962, 1100]), [1050, 1180], 'Eine Gierfähre an langer Kette: Die Strömung selbst drückt sie über den Rhein. In Düsseldorf seit dem späten 17. Jahrhundert. Im Stich: „Pont volant“.\n\nBelegt: Fähre und Ankerkette nach dem Stich. Angenommen: Aussehen der Boote.']
];
// KI-Bilder (mit PostEverywhere, Modell gemini-3-pro, 14.12.2026 nach den belegten Angaben erzeugt); alle anderen Stationen zeigen den Stich-Ausschnitt
const KI = { 'Markt und Jan-Wellem': 'markt', 'Die Beschießung': 'beschiessung', 'Schloss und Galerie': 'schloss', 'Wälle und Kasematten': 'waelle', 'Die fliegende Brücke': 'beschiessung' };
const HINWEIS = { waelle: 'KI-Bild: zeigt das Bauprinzip einer bastionierten Festung, nicht den Grundriss Düsseldorfs.' };
const bild = (name, i) => KI[name] ? { img: `data/${ID}/ki/${KI[name]}.jpg`, credit: HINWEIS[KI[name]] || 'KI-Bild: freie Rekonstruktion nach Beschreibungen, keine historische Ansicht.' } : { img: `data/${ID}/img/${i}.jpg`, credit: 'Ausschnitt aus dem Plan von le Rouge, Paris 1758 (gemeinfrei).' };
fs.writeFileSync(dir + '/sights.json', JSON.stringify(ST.map(([name, icon, m, px, desc], i) => ({ name, x: Math.round(m[0] * 10) / 10, z: Math.round(m[1] * 10) / 10, icon, type: '1758', desc, ...bild(name, i), page: '', secret: false, guide: '1758', px }))));
const IDX = JSON.parse(fs.readFileSync('data/index.json', 'utf8')); IDX[ID] = 'chunked'; fs.writeFileSync('data/index.json', JSON.stringify(IDX));
console.log('Häuser', houses.length, 'Körper', solids.length, 'Wasser', water.length, 'Bäume', trees.length, 'Kacheln', chunks.size, (bytes / 1e6).toFixed(2), 'MB  Start', spawn);
