// Taktik: Ausrichtung und Pressing. Wirkt nur auf Spiele des eigenen Vereins.
import { clamp } from './rng.js';

export const STYLES = [['Defensiv', 'Weniger Tore auf beiden Seiten. Gut gegen Stärkere und um eine Führung zu halten.'], ['Ausgewogen', 'Keine besonderen Risiken.'], ['Offensiv', 'Mehr Tore auf beiden Seiten. Gut gegen Schwächere und bei Rückstand.']];
export const PRESSING = [['Tief', 'Ruhiger Block, schont Kräfte.'], ['Mittel', 'Normaler Aufwand.'], ['Hoch', 'Stark mit frischen, ausdauernden Spielern. Mit müden Beinen geht es nach hinten los. Kostet viel Kraft.']];
export const DEFAULT = Object.freeze({ style: 1, press: 1 });
export const cleanTactic = (t, base = DEFAULT) => ({ style: t && [0, 1, 2].includes(t.style) ? t.style : base.style, press: t && [0, 1, 2].includes(t.press) ? t.press : base.press });

// Frische und Ausdauer der Elf als Zahl von -1 (platt) bis 1 (topfit)
export function legs(eleven) {
  const list = eleven.filter(Boolean); if (!list.length) return 0;
  const mean = list.reduce((a, p) => a + (p.fit ?? 100) + (p.a[6] - 65) * 0.35, 0) / list.length;
  return clamp((mean - 88) / 10, -1, 1);
}
// own = Faktor auf die eigenen erwarteten Tore, opp = auf die des Gegners, tired = Kraftverbrauch
export function effect(tactic, eleven) {
  const t = cleanTactic(tactic), style = [{ own: 0.78, opp: 0.8 }, { own: 1, opp: 1 }, { own: 1.2, opp: 1.24 }][t.style];
  let own = style.own, opp = style.opp, tired = [0.92, 1, 1.08][t.style];
  if (t.press === 0) { own *= 0.93; opp *= 0.94; tired *= 0.78; }
  if (t.press === 2) { const f = legs(eleven); own *= 1 + 0.09 * f; opp *= 1 - 0.07 * f; tired *= 1.35; }
  return { own, opp, tired };
}
