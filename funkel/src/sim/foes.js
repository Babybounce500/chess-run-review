// Gegner. Ihre Lage hängt nur vom Takt ab (gleiche Eingaben, gleicher Ablauf), darum steht im Spielzustand
// nur, wer schon vertrieben wurde.
//   murkel    läuft gemächlich zwischen x0 und x1
//   stachel   läuft ebenso; fährt regelmäßig Stacheln aus (vorher zittert er sichtbar)
//   huepfer   sitzt, duckt sich als Ankündigung und springt zwischen x0 und x1 hin und her
export const SPIKE = { PERIOD: 330, WARN: 170, OUT: 230 };   // Takte: ab WARN zittert er, ab OUT sind die Stacheln draußen
export const HOP = { PERIOD: 190, CROUCH: 100, AIR: 140, HEIGHT: 2.6 }; // ab CROUCH duckt er sich, ab AIR ist er in der Luft
export const SIZE = { murkel: { w: 1, h: 0.85 }, stachel: { w: 1.05, h: 0.85 }, huepfer: { w: 1, h: 0.8 } };

// Liefert { x, y (linke untere Ecke), w, h, dir, spiky, warn, crouch, air }
export function foeAt(f, tick) {
  const { w, h } = SIZE[f.type], t = tick + (f.offset || 0);
  const out = { x: 0, y: f.y, w, h, dir: 1, spiky: false, warn: false, crouch: false, air: false };
  if (f.type === 'huepfer') {
    const n = Math.floor(t / HOP.PERIOD), c = t % HOP.PERIOD, from = n % 2 ? f.x1 : f.x0, to = n % 2 ? f.x0 : f.x1;
    let x = from;
    out.dir = Math.sign(to - from) || 1;
    if (c >= HOP.AIR) { const u = (c - HOP.AIR) / (HOP.PERIOD - HOP.AIR); x = from + (to - from) * u; out.y = f.y + 4 * HOP.HEIGHT * u * (1 - u); out.air = true; } else out.crouch = c >= HOP.CROUCH;
    out.x = x - w / 2;
    return out;
  }
  // gleichmäßig hin und her
  const span = f.x1 - f.x0, len = span / f.speed * 60, c = len > 0 ? t % (2 * len) : 0;
  out.x = (len > 0 ? (c < len ? f.x0 + span * (c / len) : f.x1 - span * ((c - len) / len)) : f.x0) - w / 2;
  out.dir = c < len ? 1 : -1;
  if (f.type === 'stachel') { const s = t % SPIKE.PERIOD; out.spiky = s >= SPIKE.OUT; out.warn = s >= SPIKE.WARN && s < SPIKE.OUT; }
  return out;
}
