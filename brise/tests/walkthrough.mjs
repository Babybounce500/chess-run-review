// Lösungsweg von Etappe 1 (für Löser-Test und Browser-Test).
const c = (c) => ({ t: 'choose', c });
export default [
  { t: 'take', o: 'netz' },
  { t: 'talk', o: 'brodel' }, c('moewen'), c('zettel'), c('tschuess'),
  { t: 'item', i: 'kompass', o: 'brodel' },
  { t: 'talk', o: 'brodel' }, c('kompass'),
  { t: 'use', o: 'taverne' },
  { t: 'take', o: 'holzbein' },
  { t: 'use', o: 'ausgang' },
  { t: 'item', i: 'holzbein', o: 'palme' },
  { t: 'take', o: 'nuss' },
  { t: 'talk', o: 'fipsi' }, c('flasche'), c('preis'), c('tschuess'),
  { t: 'item', i: 'holzbein', o: 'fipsi' },
  { t: 'use', o: 'taverne' },
  { t: 'talk', o: 'marenna' }, c('becher'), c('tschuess'),
  { t: 'item', i: 'kokosnuss', o: 'marenna' },
  { t: 'combine', a: 'leine', b: 'gabel' },
  { t: 'use', o: 'ausgang' },
  { t: 'item', i: 'angel', o: 'becken' },
  { t: 'combine', a: 'zitronensaft', b: 'rostschluessel' },
  { t: 'item', i: 'blankschluessel', o: 'schuppen' },
  { t: 'take', o: 'kiste' },
  { t: 'use', o: 'taverne' },
  { t: 'talk', o: 'kiekser' }, c('warm'), c('tschuess'),
  { t: 'item', i: 'notiz', o: 'kerze' },
  { t: 'item', i: 'notiz_lesbar', o: 'kiekser' }
];
