// Stellwerte des Transfermarkts, Begründungen (Code + deutscher Satz), Marktzustand und Prüfung von Eingaben.
// Geld in Tausend, immer ganze Zahlen.
export const R = {
  maxMoney: 1e7,
  sellerRate: 0.10,                 // Der Verkäufer zinst spätes Geld ab (der Käufer rechnet seine Schulden voll)
  rates: 4,                         // höchstens vier Jahresraten
  bonuses: 3, maxApps: 150,
  maxSellOn: 0.4,
  softBonus: 0.12, softSellOn: 0.08, softBuyback: 0.04, softAll: 0.2,   // unsichere Teile zählen höchstens so viel der Schmerzgrenze
  buybackMin: 1.2,                  // Rückkaufsumme mindestens so viel mal Marktwert
  releaseMin: 1.5,                  // Ausstiegsklausel mindestens so viel mal Marktwert
  insult: 0.6, low: 0.85,           // darunter: beleidigend / deutlich zu niedrig
  smallFee: 0.05,                   // Handgeld und Berater bis zu diesem Umsatzanteil sind bei Verlängerung und Ablösefreien immer möglich
  overdraft: 0.10,                  // so weit darf die Kasse beim Kauf ins Minus (Anteil Umsatz)
  commit: 0.6,                      // offene Raten, Boni, Kaufpflichten höchstens (Anteil Umsatz)
  costCap: 0.75,                    // Kostendeckel Gehälter (Anteil Umsatz)
  humanCap: 0.85,                   // der Deckel des Menschen: etwas weiter als der der Computerclubs
  renewCap: 0.92,                   // für Verlängerungen eigener Spieler
  cheap: 0.025,                     // ein Gehalt bis zu diesem Umsatzanteil geht immer, solange sein Kader dünn ist
  wageFloor: 0.9,                   // Handgeld ersetzt höchstens 10 % Gehalt
  agentFloor: 0.85,
  bidTop: 1.45, bidListed: 0.8,     // höchstes Gebot der KI als Vielfaches des Marktwerts; Abschlag für angebotene Spieler
  sellout: { free: 2, step: 0.15, floor: 0.4 },   // Ausverkauf: Ab dem dritten Verkauf der Saison sinken die Gebote
  memory: { years: 3, now: 0.95, step: 0.15, ability: 0.1 },            // Marktgedächtnis: gezahlter Preis begrenzt den Weiterverkauf
  days: { summer: 8, winter: 4 },
  talks: 8,
  roles: { stamm: 0.45, rotation: 0.18, talent: 0.06, ergaenzung: 0 },  // zugesagter Einsatzanteil
  penalty: 0.25                     // gebrochenes Versprechen: Anteil eines Jahresgehalts
};

export const TEXT = {
  ok: 'Einverstanden.',
  ungueltig: 'Das Angebot enthält ungültige Angaben.',
  kein_fenster: 'Das Transferfenster ist geschlossen.',
  kein_spieler: 'Diesen Spieler gibt es nicht.',
  eigener: 'Der Spieler gehört bereits eurem Verein.',
  nicht_eigener: 'Der Spieler gehört nicht eurem Verein.',
  verliehen: 'Der Spieler ist verliehen und steht nicht zum Verkauf.',
  vorvertrag_da: 'Er hat bereits einen Vorvertrag unterschrieben.',
  frisch: 'Er ist in diesem Fenster gerade erst gewechselt.',
  gesperrt: 'Nach dem letzten Gespräch will man vorerst nicht mehr verhandeln.',
  zu_viele: 'Ihr führt schon zu viele Gespräche gleichzeitig.',
  kein_ersatz: 'Wir haben keinen Ersatz.',
  mindestkader: 'Euer Kader würde zu klein.',
  stammspieler: 'Wir verleihen keine Stammspieler.',
  falsche_stufe: 'Dieser Schritt ist jetzt nicht dran.',
  zu_niedrig: 'Das Paket ist uns zu wenig wert.',
  deutlich_zu_niedrig: 'Das liegt weit unter unseren Vorstellungen.',
  beleidigend: 'Dieses Angebot ist eine Beleidigung. Das Gespräch ist beendet.',
  geduld: 'Unsere Geduld ist am Ende.',
  zu_viel_unsicher: 'Zu viel hängt an Bedingungen, wir brauchen mehr sicheres Geld.',
  option_zu_niedrig: 'Die Kaufsumme der Leihe ist zu niedrig.',
  gehaltsanteil: 'Ihr müsst mehr vom Gehalt übernehmen.',
  klausel_zu_niedrig: 'Diese Klausel liegt zu niedrig.',
  keine_klausel: 'Für diesen Spieler gibt es keine Klausel, die ihr ziehen könnt.',
  kein_vorvertrag: 'Ein Vorvertrag geht nur im Winter und nur im letzten Vertragsjahr.',
  kasse: 'Dafür reicht eure Kasse nicht.',
  raten_limit: 'Eure offenen Verpflichtungen wären zu hoch.',
  gehaltsdeckel: 'Das sprengt euren Gehaltsdeckel.',
  kader_voll: 'Euer Kader ist voll.',
  transfersperre: 'Nach der Zahlungsunfähigkeit dürft ihr keine Ablösen zahlen.',
  verein_zu_klein: 'Er will auf höherem Niveau spielen.',
  spielzeit: 'Er sieht bei euch zu wenig Spielzeit.',
  treue: 'Er will seinem Verein treu bleiben.',
  wechsel_nein: 'Er sieht in diesem Wechsel keinen Vorteil.',
  gehalt: 'Das Gehalt ist ihm zu niedrig.',
  gesamtpaket: 'Gehalt und Handgeld zusammen reichen ihm nicht.',
  berater: 'Der Berater verlangt ein höheres Honorar.',
  laufzeit: 'Mit dieser Vertragslaufzeit ist er nicht einverstanden.',
  rolle: 'Die angebotene Rolle ist ihm zu klein.',
  unglaubwuerdig: 'Dieses Versprechen glaubt er euch nicht.',
  getaeuscht: 'Er fühlt sich getäuscht und verlängert nicht.',
  will_gehen: 'Er möchte seinen Vertrag nicht verlängern.',
  konkurrent_vorn: 'Ein anderer Verein bietet ihm mehr.',
  konkurrenz: 'Ein anderer Verein ist eingestiegen.',
  weggeschnappt: 'Er hat sich für ein anderes Angebot entschieden.',
  frist: 'Die Frist ist abgelaufen.',
  befund: 'Der Medizincheck zeigt Probleme.',
  zurueckgezogen: 'Die Gespräche wurden beendet.',
  preis_gestiegen: 'Unsere Lage hat sich geändert, der Preis ist gestiegen.',
  zu_teuer: 'So viel zahlen wir nicht.',
  kein_interesse: 'Derzeit hat kein Verein Interesse.',
  schon_angeboten: 'Ihr habt ihn in diesem Fenster schon angeboten.',
  spieler_lehnt_ab: 'Die Vereine waren einig, aber der Spieler lehnt ab.',
  kein_angebot: 'Dieses Angebot gibt es nicht mehr.'
};
export const say = (status, code, extra) => ({ ok: status === 'angenommen' || status === 'offen' || status === 'fertig', status, code, text: TEXT[code] || code, ...extra });
export const no = (code, extra) => say('abgelehnt', code, extra);

// Nur echte Einträge: Nummern aus der Oberfläche könnten sonst Namen wie "__proto__" sein
export const has = (o, k) => (typeof k === 'string' || Number.isInteger(k)) && Object.prototype.hasOwnProperty.call(o, k);
export const playerOf = (w, id) => (Number.isInteger(id) && has(w.players, id) ? w.players[id] : null);

// Marktzustand in der Welt, bei alten Ständen beim ersten Zugriff angelegt
export function market(w) {
  return w.market || (w.market = { window: null, done: 0, sink: 0, nextId: 1, dues: [], bound: [], talks: [], inbox: [], blocks: [], ticker: [], log: [], listed: [], scouts: [], seen: {}, areas: {} });
}
export const stamp = (w) => { const win = w.market && w.market.window; return w.year * 2 + (win && win.type === 'winter' ? 1 : 0); };
export const isHuman = (w, club) => w.manager !== undefined && w.manager !== null && w.manager === club;

export function block(w, buyer, p, until) { market(w).blocks.push({ buyer, p, until }); }
export const blocked = (w, buyer, p) => market(w).blocks.some((b) => b.buyer === buyer && b.p === p && b.until > stamp(w));

// Eingaben streng prüfen: nur endliche, nicht negative Zahlen in Grenzen. null = ungültig.
const amount = (v) => (v === undefined || v === null ? 0 : typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= R.maxMoney ? Math.round(v) : null);
const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function cleanTerms(t) {
  if (!object(t)) return null;
  const out = { now: amount(t.now), rates: [], bonus: [], sellOn: 0, buyback: amount(t.buyback), loan: null };
  if (out.now === null || out.buyback === null) return null;
  if (t.rates !== undefined) {
    if (!Array.isArray(t.rates) || t.rates.length > R.rates) return null;
    out.rates = t.rates.map(amount); if (out.rates.includes(null)) return null;
  }
  if (t.bonus !== undefined) {
    if (!Array.isArray(t.bonus) || t.bonus.length > R.bonuses) return null;
    for (const b of t.bonus) {
      if (!object(b) || !Number.isInteger(b.apps) || b.apps < 1 || b.apps > R.maxApps || !amount(b.sum)) return null;
      out.bonus.push({ apps: b.apps, sum: amount(b.sum) });
    }
  }
  if (t.sellOn !== undefined) {
    if (typeof t.sellOn !== 'number' || !(t.sellOn >= 0 && t.sellOn <= R.maxSellOn)) return null;
    out.sellOn = Math.round(t.sellOn * 100) / 100;
  }
  if (t.loan !== undefined && t.loan !== null) {
    const l = t.loan; if (!object(l)) return null;
    const apps = l.apps === undefined ? 0 : l.apps;
    if (typeof l.share !== 'number' || !(l.share >= 0 && l.share <= 1) || !Number.isInteger(apps) || apps < 0 || apps > 40) return null;
    const fee = amount(l.fee), option = amount(l.option); if (fee === null || option === null || (l.duty && !option)) return null;
    out.loan = { fee, share: Math.round(l.share * 100) / 100, option, duty: !!l.duty, apps: l.duty ? apps : 0 };
    // Bei einer Leihe gibt es keine Kaufbestandteile daneben
    if (out.now || out.rates.some(Boolean) || out.bonus.length || out.sellOn || out.buyback) return null;
  }
  return out;
}
export function cleanContract(c) {
  if (!object(c)) return null;
  const out = { wage: amount(c.wage), signing: amount(c.signing), agent: amount(c.agent), years: c.years === undefined ? 0 : c.years, role: c.role === undefined ? 'ergaenzung' : c.role, release: amount(c.release) };
  if (out.wage === null || out.signing === null || out.agent === null || out.release === null) return null;
  if (!Number.isInteger(out.years) || out.years < 0 || out.years > 5 || typeof out.role !== 'string' || !Object.prototype.hasOwnProperty.call(R.roles, out.role)) return null;
  return out;
}
export const fixedFee = (t) => (t.loan ? t.loan.fee : t.now + t.rates.reduce((a, b) => a + b, 0));
