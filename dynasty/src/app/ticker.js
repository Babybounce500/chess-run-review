// Textmodus: Aus den Ereignissen eines Spiels wird ein Liveticker mit trockenem Witz.
// Der Zufall hängt nur am Spiel selbst und verändert die Spielwelt nicht.
const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const T = {
  start: ['Anpfiff in {h}. Die Bratwurst ist heiß, die Erwartungen auch.', 'Der Ball rollt. {h} gegen {a}, und irgendwo hupt schon jemand.', 'Los geht’s. Der Schiedsrichter sieht noch ausgeschlafen aus.', 'Anpfiff! Die ersten Trainer-Ratschläge verhallen ungehört.'],
  derby: ['Derby! Heute grüßt hier niemand die Nachbarn.', 'Es ist Derbytag. Die Luft riecht nach alten Rechnungen.'],
  goal: ['TOR! {p} schiebt ein, als wäre es Training.', 'TOR! {p} zieht ab, der Torwart schaut nur noch hinterher.', 'DRIN! {p} steht, wo ein Torjäger stehen muss.', 'TOR! {p} trifft. Die Kurve verliert kollektiv die Fassung.', 'TOR! Ein Schuss von {p}, so trocken wie das Vereinsheim-Brötchen.', 'Netzflattern! {p} lässt keine Fragen offen.'],
  assist: ['Vorarbeit von {q}, serviert wie auf dem Tablett.', '{q} mit dem Auge für die Lücke.', 'Den Pass von {q} hätte auch der Platzwart verwandelt.', 'Zuvor hatte {q} zwei Mann stehen lassen.'],
  lead: ['{c} führt.', '{c} liegt vorn.'], level: ['Ausgleich! Alles wieder offen.', 'Der Ausgleich. Auf der Bank wird neu gerechnet.'], rout: ['Das wird deutlich.', 'Beim Gegner sucht man bereits den Schuldigen.'], late: ['Und das so spät!', 'Spät, später, {p}!'],
  yellow: ['Gelb für {p}. „Ich habe nur den Ball gespielt“, sagt der Blick.', '{p} sieht Gelb und versteht die Welt nicht.', 'Verwarnung: {p} kam eine Zehntelsekunde und zwei Meter zu spät.', 'Gelb. {p} diskutiert, der Schiedsrichter nicht.'],
  red: ['ROT! {p} darf früher duschen.', 'Platzverweis für {p}. Das wird in der Kabine ein längeres Gespräch.'],
  hurt: ['{p} bleibt liegen, die Betreuer rennen. Das sieht nicht gut aus.', '{p} humpelt vom Platz. Der Mannschaftsarzt schüttelt den Kopf.'],
  idle: ['{c} lässt den Ball laufen. Der Gegner läuft hinterher.', 'Abseits. Der Linienrichter hatte seinen großen Moment.', 'Ein Fernschuss von {c} landet im Parkplatzbereich.', 'Die Fans von {c} singen sich warm.', '{c} mit viel Ballbesitz und wenig Ideen.', 'Eckball für {c}. Der Trainer fuchtelt, niemand schaut hin.', 'Pfostenschuss! {c} fehlen Millimeter.', 'Im Mittelfeld wird gearbeitet, nicht gezaubert.', 'Der Torwart von {c} pflückt eine Flanke herunter, als wäre es Obst.'],
  half: ['Halbzeit. {s} Zeit für Tee und klare Worte.', 'Pause beim Stand von {s}.'], extra: ['Verlängerung! Die Waden melden sich.'], pens: ['Elfmeterschießen! Jetzt zählt nur noch Nervenstärke.'],
  sub: ['Wechsel: {p} kommt für {q}.', '{q} geht, {p} soll frischen Wind bringen.', 'Der Trainer reagiert: {p} ersetzt {q}.'],
  end: ['Abpfiff. {s}', 'Schluss! {s} Die Statistiker dürfen übernehmen.', 'Aus und vorbei: {s}']
};
export function ticker(world, m, derby = false) {
  const rnd = dice((m.day * 7919 + m.home * 131 + m.away * 17 + m.hg * 5 + m.ag + world.year * 101) >>> 0);
  const used = new Set();
  const line = (key, v = {}) => { const list = T[key]; let i = Math.floor(rnd() * list.length); for (let k = 0; k < list.length && used.has(key + i); k++) i = (i + 1) % list.length; used.add(key + i); return list[i].replace(/\{(\w)\}/g, (_, x) => v[x] ?? ''); };
  const club = (id) => world.clubs[id].name, name = (id) => (world.players[id] ? world.players[id].n : 'ein Spieler');
  const out = [{ minute: 0, kind: 'start', text: line(derby ? 'derby' : 'start', { h: club(m.home), a: club(m.away) }), score: [0, 0] }];
  const events = [
    ...m.events.goals.map((e) => ({ minute: e.minute, type: 'goal', e })),
    // Beim eigenen Spiel fallen Karten und Verletzungen in die zweite Hälfte, damit die erste schon vorher feststeht
    ...m.events.cards.map((e) => ({ minute: (m.split ? 46 : 1) + Math.floor(rnd() * (m.split ? 45 : 90)), type: e.red ? 'red' : 'yellow', e })),
    ...m.events.injuries.map((e) => ({ minute: (m.split ? 46 : 1) + Math.floor(rnd() * (m.split ? 45 : 90)), type: 'hurt', e })),
    ...(m.subs || []).map((pair) => ({ minute: 45.8, type: 'sub', e: { player: pair[1], other: pair[0] } })),
    ...Array.from({ length: 7 }, (_, i) => ({ minute: 5 + i * 12 + Math.floor(rnd() * 8), type: 'idle', e: { club: rnd() < 0.5 ? m.home : m.away } })),
    { minute: 45.5, type: 'half' }, ...(m.et ? [{ minute: 90.5, type: 'extra' }] : []), ...(m.pens ? [{ minute: 121, type: 'pens' }] : [])
  ].filter((x) => !m.partial || x.minute <= 45.5).sort((a, b) => a.minute - b.minute);
  const score = [0, 0], text = () => `${club(m.home)} ${score[0]}:${score[1]} ${club(m.away)}.`;
  for (const x of events) {
    const minute = Math.floor(x.minute);
    if (x.type === 'goal') {
      const side = x.e.club === m.home ? 0 : 1; score[side]++;
      let t = line('goal', { p: name(x.e.player), s: score[0] + ':' + score[1] });
      if (x.e.assist) t += ' ' + line('assist', { q: name(x.e.assist) });
      t = score[0] + ':' + score[1] + ' · ' + t;
      if (minute >= 85) t += ' ' + line('late', { p: name(x.e.player) });
      else if (score[0] === score[1]) t += ' ' + line('level');
      else if (Math.abs(score[0] - score[1]) >= 3) t += ' ' + line('rout');
      else if (Math.abs(score[0] - score[1]) === 1) t += ' ' + line('lead', { c: club(score[0] > score[1] ? m.home : m.away) });
      out.push({ minute, kind: 'goal', side, text: t, score: [...score] });
    } else if (x.type === 'half') out.push({ minute: 45, kind: 'break', text: line('half', { s: text() }), score: [...score] });
    else if (x.type === 'extra' || x.type === 'pens') out.push({ minute: Math.min(minute, 120), kind: 'break', text: line(x.type), score: [...score] });
    else if (x.type === 'sub') out.push({ minute: 46, kind: 'sub', text: line('sub', { p: name(x.e.player), q: name(x.e.other) }), score: [...score] });
    else out.push({ minute, kind: x.type, text: line(x.type, { p: x.e.player !== undefined ? name(x.e.player) : '', c: club(x.e.club) }), score: [...score] });
  }
  if (m.partial) return out;
  const result = text() + (m.pens ? ` Im Elfmeterschießen ${m.pens[0]}:${m.pens[1]}.` : '');
  out.push({ minute: m.et ? 120 : 90, kind: 'end', text: line('end', { s: result }), score: [...score] });
  return out;
}
