// Flaggen, im Code als SVG gezeichnet (vereinfacht, keine Bilddateien). Feld 60 x 40.
const rect = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const circle = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const poly = (pts, c, extra = '') => `<polygon points="${pts.map((p) => p.map((v) => Math.round(v * 100) / 100).join(',')).join(' ')}" fill="${c}"${extra}/>`;
const star = (x, y, r, c, turn = 0, inner = 0.4) => poly(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + turn + (i * Math.PI) / 5, q = i % 2 ? r * inner : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), c);
const sun = (x, y, r) => poly(Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI) / 12, q = i % 2 ? r * 0.65 : r * 1.35; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), '#f6b40e') + circle(x, y, r * 0.65, '#f6b40e');
const union = (w, h) => rect(0, 0, w, h, '#012169') + `<path d="M0 0L${w} ${h}M${w} 0L0 ${h}" stroke="#fff" stroke-width="${h * 0.2}"/><path d="M0 0L${w} ${h}M${w} 0L0 ${h}" stroke="#c8102e" stroke-width="${h * 0.08}"/>` + rect(w / 2 - h * 0.17, 0, h * 0.34, h, '#fff') + rect(0, h / 2 - h * 0.17, w, h * 0.34, '#fff') + rect(w / 2 - h * 0.1, 0, h * 0.2, h, '#c8102e') + rect(0, h / 2 - h * 0.1, w, h * 0.2, '#c8102e');

const MARKS = {
  badge: () => rect(15, 15, 7, 10, '#aa151b') + rect(16.5, 12.5, 4, 2.5, '#d9a400'),
  orb: (f) => circle(60 * (f.at || 0.5), 20, 6.5, '#d9a400') + rect(60 * (f.at || 0.5) - 3.5, 16.5, 7, 7, '#a4161a'),
  check: () => { let s = ''; for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) s += rect(22.5 + x * 3, 12.5 + y * 3, 3, 3, (x + y) % 2 ? '#f4f4f4' : '#d62828'); return s; },
  plus: () => rect(26, 9, 8, 22, '#fff') + rect(19, 16, 22, 8, '#fff'),
  crescent: () => circle(23, 20, 10, '#fff') + circle(26, 20, 8, '#e30a17') + star(36.5, 20, 5, '#fff', -Math.PI / 2),
  diamond: () => poly([[30, 4], [55, 20], [30, 36], [5, 20]], '#fedf00') + circle(30, 20, 9, '#002776') + '<path d="M21.5 18.5Q30 15 38.8 22.5" stroke="#fff" stroke-width="1.6" fill="none"/>',
  sun: () => sun(30, 20, 5),
  cantonsun: () => rect(0, 0, 25.7, 22.9, '#f4f4f4') + sun(12.8, 11.4, 6),
  canton: () => { let s = rect(0, 0, 27, 22.9, '#3c3b6e'); for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) s += star(3.4 + x * 5, 3.2 + y * 5.4, 1.8, '#fff'); return s; },
  leaf: () => poly([[30, 8], [33, 14], [37, 12], [35.5, 20], [41, 17], [39.5, 22], [43, 23], [35, 27], [36, 30], [31, 29], [31, 34], [29, 34], [29, 29], [24, 30], [25, 27], [17, 23], [20.5, 22], [19, 17], [24.5, 20], [23, 12], [27, 14]], '#d80621'),
  disc: () => circle(30, 20, 11.5, '#bc002d'),
  yinyang: () => '<path d="M20 20a10 10 0 0 1 20 0a5 5 0 0 1-10 0a5 5 0 0 0-10 0z" fill="#cd2e3a"/><path d="M20 20a10 10 0 0 0 20 0a5 5 0 0 1-10 0a5 5 0 0 0-10 0z" fill="#0047a0"/>' + [[10, 9, -56], [50, 9, 56], [10, 31, 56], [50, 31, -56]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">${rect(x - 5, y - 3.6, 10, 1.7, '#141414')}${rect(x - 5, y - 0.85, 10, 1.7, '#141414')}${rect(x - 5, y + 1.9, 10, 1.7, '#141414')}</g>`).join(''),
  southern: () => union(30, 20) + star(15, 30, 5, '#fff', 0, 0.5) + [[45, 7, 3], [38, 18, 3], [52, 16, 3], [46, 24, 1.8], [45, 33, 3]].map(([x, y, r]) => star(x, y, r, '#fff', 0, 0.5)).join(''),
  tulip: () => '<path d="M30 14c5 3 5 9 0 12c-5-3-5-9 0-12zM26 16c-4 4-2 9 3 10M34 16c4 4 2 9-3 10" stroke="#da0000" stroke-width="1.4" fill="none"/>' + rect(29.3, 15, 1.4, 11, '#da0000'),
  sword: () => '<path d="M17 15q4-5 8 0t8 0t8 0t4-1" stroke="#fff" stroke-width="2" fill="none"/>' + rect(16, 25.2, 27, 1.8, '#fff') + rect(40, 23.4, 1.6, 5.4, '#fff'),
  pentagram: () => `<polygon points="${[0, 2, 4, 1, 3].map((i) => { const a = -Math.PI / 2 + (i * Math.PI * 2) / 5; return (30 + Math.cos(a) * 10.5).toFixed(2) + ',' + (21 + Math.sin(a) * 10.5).toFixed(2); }).join(' ')}" fill="none" stroke="#006233" stroke-width="1.7"/>`,
  star: (f) => star(30, 20, 6.5, f.color)
};

export function flagSvg(team, cls = 'flag') {
  const f = team && team.flag; let s = '';
  if (!f) { const c = (v) => '#' + v.toString(16).padStart(6, '0'); s = rect(0, 0, 60, 40, c(team.home.shirt)) + poly([[0, 40], [60, 8], [60, 40]], c(team.home.shorts)); }
  else {
    if (f.bg) s += rect(0, 0, 60, 40, f.bg);
    if (f.h) f.h.forEach((c, i) => { s += rect(0, (40 / f.h.length) * i, 60, 40 / f.h.length + 0.2, c); });
    if (f.v) f.v.forEach((c, i) => { s += rect((60 / f.v.length) * i, 0, 60 / f.v.length + 0.2, 40, c); });
    if (f.cross) s += rect(26, 0, 8, 40, f.cross) + rect(0, 16, 60, 8, f.cross);
    if (f.nordic) s += rect(17, 0, 7, 40, f.nordic) + rect(0, 16.5, 60, 7, f.nordic);
    if (f.mark) s += MARKS[f.mark](f);
  }
  return `<svg class="${cls}" viewBox="0 0 60 40" role="img" aria-label="Flagge ${team.name}" xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
}
