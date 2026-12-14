// Zeitstufe 1945: Kriegszerstörung auf dem HEUTIGEN Stadtgrundriss. Anteile nach dem Stadtarchiv Düsseldorf (rund die Hälfte völlig zerstört,
// weniger als 10 % unbeschädigt). WELCHES Haus welchen Schaden zeigt, ist angenommen – eine Schadenskarte je Haus liegt nicht zugrunde.
export function createWar({ THREE, scene, canvasTex, hex, PLAIN, Soup }) {
  const FRONT = canvasTex(128, 128, (x) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 220; i++) { x.fillStyle = `rgba(40,32,28,${0.05 + (i % 5) * 0.03})`; x.fillRect((i * 37) % 128, (i * 71) % 128, 6 + (i % 13), 3 + (i % 7)); }
    x.fillStyle = 'rgba(30,22,18,.55)'; x.fillRect(38, 14, 52, 20); x.fillStyle = '#17110e'; x.fillRect(44, 30, 40, 64);   // ausgebranntes Fensterloch mit Ruß darüber
    x.fillStyle = '#b9b0a4'; x.fillRect(40, 94, 48, 5);
  });
  const WALL = [0xa89886, 0x8f7b6a, 0x9c6f5c, 0xb3a795, 0x7e7269, 0x97897a].map(hex), ROOF = [0x6e4a3e, 0x4c4a4c, 0x5a4034].map(hex), CHAR = hex(0x2b2421), RUBBLE = [0x8c8074, 0x7b6a5c, 0x9a8f82, 0x6d635a].map(hex);
  const pairs = (a) => { const r = []; for (let i = 0; i < a.length; i += 2) r.push([a[i], a[i + 1]]); return r; };

  function chunk() {
    const front = new Soup(7), plain = new Soup();
    function add(b) {
      const fp = pairs(b.p); if (fp.length < 3) return;
      const code = +(b.f || '').slice(6), church = code >= 3041 && code <= 3048;
      if (b.h > 30 && !church) return;   // Hochhäuser gab es 1945 noch nicht
      let cx = 0, cz = 0; for (const q of fp) { cx += q[0] / fp.length; cz += q[1] / fp.length; }
      let s = ((Math.round(cx * 7) * 73856093) ^ (Math.round(cz * 7) * 19349663)) >>> 0; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, pick = (a) => a[Math.floor(rnd() * a.length)];
      const k = rnd(), wall = pick(WALL), W = b.w, R = b.r, v = (a, i) => [a[i] / 10, a[i + 1] / 10, a[i + 2] / 10];
      const lod = () => { for (let i = 0; i + 8 < W.length; i += 9) { const p0 = v(W, i), p1 = v(W, i + 3), p2 = v(W, i + 6), ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2], nx = uy * vz - uz * vy, nz = ux * vy - uy * vx, l = Math.hypot(nx, nz) || 1, uv = (p) => [(p[0] * -nz + p[2] * nx) / l / 2.8, p[1] / 3.2]; front.tri(p0, p1, p2, wall, [...uv(p0), ...uv(p1), ...uv(p2)]); } };
      const schutt = (x, z, r, h) => { const col = pick(RUBBLE), pts = Array.from({ length: 6 }, (_, i) => { const t = i / 6 * 6.283, q = r * (0.6 + rnd() * 0.7); return [x + Math.cos(t) * q, 0.05, z + Math.sin(t) * q]; }); for (let i = 0; i < 6; i++) plain.tri(pts[i], pts[(i + 1) % 6], [x, h, z], col); };
      if (k < 0.08) { lod(); for (let i = 0; i + 8 < R.length; i += 9) plain.tri(v(R, i), v(R, i + 3), v(R, i + 6), ROOF[1]); return; }   // unbeschädigt
      if (k < 0.5 || !W.length) {   // beschädigt: Mauern stehen, Dach ausgebrannt und löchrig
        lod(); const roof = pick(ROOF); for (let i = 0; i + 8 < R.length; i += 9) if (rnd() < 0.3) plain.tri(v(R, i), v(R, i + 3), v(R, i + 6), rnd() < 0.5 ? roof : CHAR);
        if (rnd() < 0.5) { const q = fp[Math.floor(rnd() * fp.length)]; schutt(q[0], q[1], 1 + rnd() * 1.5, 0.6 + rnd()); }
        return;
      }
      for (let e = 0; e < fp.length; e++) {   // zerstört: ausgezackte Mauerreste, innen Trümmer
        const a = fp[e], c = fp[(e + 1) % fp.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.round(len / 3.5)); if (len < 0.5) continue;
        let h0 = b.h * (0.08 + rnd() * 0.5);
        for (let i = 0; i < n; i++) { const p = [a[0] + (c[0] - a[0]) * i / n, a[1] + (c[1] - a[1]) * i / n], q = [a[0] + (c[0] - a[0]) * (i + 1) / n, a[1] + (c[1] - a[1]) * (i + 1) / n], h1 = b.h * (rnd() < 0.12 ? 0.75 : 0.06 + rnd() * 0.45), u0 = len * i / n / 2.8, u1 = len * (i + 1) / n / 2.8;
          front.tri([p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], h1, q[1]], wall, [u0, 0, u1, 0, u1, h1 / 3.2]); front.tri([p[0], 0, p[1]], [q[0], h1, q[1]], [p[0], h0, p[1]], wall, [u0, 0, u1, h1 / 3.2, u0, h0 / 3.2]); h0 = h1; }
        if (len > 4 && rnd() < 0.55) schutt((a[0] + c[0]) / 2 + (rnd() - 0.5) * 2, (a[1] + c[1]) / 2 + (rnd() - 0.5) * 2, 1.2 + rnd() * 2, 0.5 + rnd() * 1.4);
      }
      schutt(cx, cz, 2 + rnd() * 4, 1 + rnd() * 2.5);
    }
    return { add, meshes: () => [front.mesh(FRONT, {}, true), plain.mesh(PLAIN, {}, true)].filter((m) => m.geometry.attributes.position.count) };
  }

  function ui() {
    document.documentElement.classList.add('w45'); document.title = 'Düsseldorf 1945 – Zeitmaschine';
    const c = document.createElement('div'); c.id = 'w45titel'; c.innerHTML = '<b>Düsseldorf 1945</b><small>Schäden auf dem heutigen Stadtplan · welches Haus, ist angenommen</small>'; document.body.append(c);
    const qb = document.createElement('button'); qb.id = 'w45knopf'; qb.textContent = '📊 Wie viel war zerstört?'; document.body.append(qb);
    const q = document.createElement('div'); q.id = 'w45info'; q.hidden = true; document.body.append(q);
    q.innerHTML = '<button id="w45zu">✕</button><h3>Die Bilanz</h3><ul><li><b>Rund die Hälfte</b> der Stadt war völlig zerstört.</li><li><b>Weniger als 10 %</b> blieben unbeschädigt.</li><li><b>243</b> Luftangriffe und sieben Wochen Artilleriebeschuss</li><li>Rund <b>6.000</b> tote Zivilisten</li><li>Etwa <b>10 Millionen m³</b> Trümmer</li></ul>'
      + '<p>Quelle: Stadtarchiv Düsseldorf, <a href="https://www.duesseldorf.de/stadtarchiv/stadtgeschichte/zeitleiste/zeitleiste-09-1930-bis-1960/19421945" target="_blank" rel="noopener">Zeitleiste 1942–1945</a> und <a href="https://www.duesseldorf.de/stadtarchiv/stadtgeschichte/bombenkrieg" target="_blank" rel="noopener">Bombenkrieg</a>.</p>'
      + '<h3>Was das Modell zeigt</h3><p>Grundriss und Häuser sind die von <b>heute</b>; viele davon wurden erst nach dem Krieg gebaut. Die Anteile zerstört / beschädigt / heil folgen den Zahlen oben. <b>Welches Haus wie aussieht, ist angenommen.</b> Die Fotos an den Stationen sind echt.</p>';
    const zeig = (v) => { q.hidden = !v; }; qb.addEventListener('click', () => zeig(q.hidden)); q.querySelector('#w45zu').addEventListener('click', () => zeig(false));
    for (const el of [qb, q]) el.addEventListener('pointerdown', (ev) => ev.stopPropagation()); q.addEventListener('wheel', (ev) => ev.stopPropagation());
    const bv = document.createElement('div'); bv.id = 'erabild'; bv.hidden = true; document.body.append(bv);
    window.__eraBild = (g) => { bv.innerHTML = ''; const i = new Image(), t = document.createElement('p'); i.src = g.img; i.alt = g.name; t.textContent = g.name + ' · ' + (g.credit || ''); bv.append(i, t); bv.hidden = false; };
    bv.addEventListener('click', () => (bv.hidden = true)); bv.addEventListener('pointerdown', (ev) => ev.stopPropagation()); addEventListener('keydown', (ev) => { if (ev.code === 'Escape') bv.hidden = true; });
    const at = document.getElementById('attr'); if (at) at.textContent = '1945: Schadensanteile nach Stadtarchiv Düsseldorf, Verteilung angenommen · Grundriss: heutige Daten · ' + at.textContent;
  }
  return { chunk, ui };
}
