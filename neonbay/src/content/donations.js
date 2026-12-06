// Spenden: Ziele, Beträge, Stufen und dankende Meldungen (alle Namen erfunden).
export const AMOUNTS = [100, 500, 2000];
export const TARGETS = {
  wacht: { name: 'Wacht-Kasse', who: 'die Hafenwacht', desc: 'Schenkt dem Viertel Vertrauen in die Wacht.', goal: 0, thanks: ['Danke! Die Wacht kann wieder Funkgeräte kaufen.', 'Die Wacht verneigt sich. Das Viertel merkt es sich.', 'Eine Spende in dieser Größe hat die Wacht noch nie gesehen. Danke!'] },
  tierheim: { name: 'Tierheim Pfotenkai', who: 'das Tierheim', desc: 'Futter, Decken und ein neuer Anbau für heimatlose Tiere.', goal: 1500, done: 'Der neue Anbau am Pfotenkai ist fertig!', thanks: ['Wuff! Die Tiere sagen Danke.', 'Das gibt Futter für Wochen. Danke!', 'Der Pfotenkai hat einen neuen Flügel dank dir.'] },
  brunnen: { name: 'Wasserstelle Sol Seco', who: 'die Wasserstelle', desc: 'Pumpen und Rohre, damit der Brunnen nie versiegt.', goal: 1500, done: 'Die neue Wasserstelle sprudelt. Ganz Sol Seco dankt dir!', thanks: ['Das Wasser fließt ein Stück weiter.', 'Ein neuer Hahn für den Mercado. Danke!', 'Der ganze Platz jubelt: Der Brunnen läuft wieder!'] },
  kueche: { name: 'Kinderküche Kronhafen', who: 'die Kinderküche', desc: 'Warme Teller für Kinder aus dem Hafenviertel.', goal: 1000, done: 'Die Kinderküche kann jetzt täglich kochen!', thanks: ['Eine warme Suppe mehr. Danke!', 'Heute gibt es Nachtisch für alle. Danke!', 'Die Kinderküche kocht die ganze Woche für dich mit.'] }
};
export const TARGET_IDS = Object.keys(TARGETS);
// Vertrauen für die Wacht-Kasse je Betrag
export const WACHT_TRUST = { 100: 3, 500: 7, 2000: 12 };
// Stufen nach Gesamtsumme: Titel, im Album sichtbar; ab 'Stifter' ein Erinnerungsstück
export const RANKS = [
  { at: 0, title: 'Noch kein Spender' },
  { at: 100, title: 'Spender' },
  { at: 500, title: 'Gönner' },
  { at: 1500, title: 'Stifter' },
  { at: 4000, title: 'Wohltäter', keepsake: 'Wohltäter-Medaille' },
  { at: 10000, title: 'Ehrenbürger der Bucht' }
];
export const rankOf = (total) => { let r = RANKS[0]; for (const k of RANKS) if (total >= k.at) r = k; return r; };
export const nextRank = (total) => RANKS.find((k) => k.at > total) || null;
