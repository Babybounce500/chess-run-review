// Vereinsgeschichten: Typ passend zu Ausrichtung, Ansehen und Rivalität, dazu Spitzname, alte Titel und Derby.
// c.story = { typ, nick, since, m (alte Meisterschaften), p (alte Pokalsiege), last (Jahr der letzten Meisterschaft, 0 = nie), derby }
import { LEAGUES } from '../config.js';
import { int, shuffle } from '../rng.js';

export const STORIES = {
  rekord: { name: 'Satter Rekordmeister', m: [0, 0], since: [1885, 1920], text: ['Seit Jahrzehnten das Maß der Dinge in {town}. Ein zweiter Platz gilt hier als Krise.', 'Volle Vitrinen, verwöhnte Ränge: In {town} wird nicht gehofft, sondern erwartet.'],
    nick: ['Die Titelsammler', 'Die Platzhirsche', 'Der Hausherr', 'Die Unersättlichen', 'Die Tonangeber', 'Die Vitrinenbauer', 'Die Hochwohlgeborenen', 'Die Gewohnheitssieger'] },
  arbeiter: { name: 'Arbeiterverein', m: [0, 3], since: [1895, 1935], text: ['Aus einer Werksmannschaft gewachsen. Die Stehtribüne ist laut, ehrlich und verzeiht alles außer Bequemlichkeit.', 'Der Verein der Nachtschichten und Werkbänke in {town}. Auf den Stehplätzen wird bis zur letzten Minute gesungen.'],
    nick: ['Die Hammerschmiede', 'Die Nachtschicht', 'Die Kesselflicker', 'Die Werkbank', 'Die Rußgesichter', 'Die Nieter', 'Die Schichtarbeiter', 'Die Maurerkelle', 'Die Seilerjungs', 'Die Blaumänner', 'Die Ambossriege', 'Die Frühschicht'] },
  investor: { name: 'Neureicher Investorenklub', m: [0, 1], since: [1920, 1975], text: ['Lange ein unauffälliger Verein, bis das große Geld kam. Neue Logen, neue Stars, alte Zweifel.', 'In {town} wird neuerdings groß eingekauft. Die alten Mitglieder schauen misstrauisch auf die Rechnung.'],
    nick: ['Die Goldjungen', 'Die Neureichen', 'Die Scheckbuchelf', 'Die Glaspaläste', 'Die Aufkäufer', 'Die Hochglanztruppe', 'Die Millionenriege', 'Die Emporkömmlinge'] },
  talent: { name: 'Talentschmiede', m: [0, 2], since: [1900, 1960], text: ['Die Nachwuchsschule von {town} ist der Stolz des Vereins: Wer hier groß wird, kann überall bestehen.', 'Lieber selbst ausbilden als teuer kaufen. Bei den Jugendspielen stehen die Beobachter Schlange.'],
    nick: ['Die Nestlinge', 'Die Schulbank', 'Die Jungspunde', 'Die Baumschule', 'Die Küken', 'Die Lehrmeister', 'Die Frühstarter', 'Die Setzlinge'] },
  sprungbrett: { name: 'Sprungbrett-Verein', m: [0, 2], since: [1900, 1960], text: ['Viele große Laufbahnen begannen in {town}. Halten lässt sich hier selten jemand, bezahlt wird gut.', 'Ein Schaufenster für Aufsteiger: finden, formen, teuer verkaufen.'],
    nick: ['Die Durchreise', 'Das Schaufenster', 'Die Fährleute', 'Die Türöffner', 'Die Händler', 'Die Absprungbasis', 'Die Wegbereiter', 'Die Marktfahrer'] },
  kaufleute: { name: 'Sparsame Kaufleute', m: [0, 2], since: [1895, 1950], text: ['Kein Euro zu viel: In {town} führt man den Verein wie ein gut geordnetes Kontor.', 'Solide Bücher, nüchterne Entscheidungen. Abenteuer überlässt man anderen.'],
    nick: ['Die Buchhalter', 'Das Kontor', 'Die Pfennigfuchser', 'Die Krämer', 'Die Rechenmeister', 'Die Sparbüchsen', 'Die Zunftbrüder', 'Die Waagmeister'] },
  tradition: { name: 'Traditionsverein', m: [1, 4], since: [1885, 1925], text: ['Fest in {town} verwurzelt, mit Vereinsheim, Chronik und Dauerkarten in der dritten Generation.', 'Gute und schlechte Jahre hat man alle gesehen. Der Verein bleibt, was er war.'],
    nick: ['Die Alteingesessenen', 'Die Chronisten', 'Die Turmwächter', 'Die Brunnenelf', 'Die Wappenträger', 'Die Beständigen', 'Die Glockenschläger', 'Die Ratsherren'] },
  gefallen: { name: 'Gefallener Traditionsverein', m: [3, 7], since: [1885, 1920], text: ['Früher eine große Adresse, heute lebt man von Erinnerungen. In {town} wartet man auf die Rückkehr.', 'Die Pokale verstauben, das Stadion ist zu groß geworden. Die Sehnsucht ist geblieben.'],
    nick: ['Die schlafenden Riesen', 'Die alte Garde', 'Die Verblichenen', 'Die Wartenden', 'Die Ruinenfürsten', 'Die Nostalgiker', 'Die Gestrigen', 'Die Heimkehrer'] },
  dorf: { name: 'Kleiner Außenseiter', m: [0, 0], since: [1910, 1965], text: ['Kleines Stadion, kurze Wege, großer Zusammenhalt. Jeder Sieg gegen die Großen wird lange erzählt.', 'Niemand rechnet mit {town}, und genau das gefällt ihnen.'],
    nick: ['Die Dorfschreck-Elf', 'Die Nachbarsjungen', 'Die Stolpersteine', 'Die Feierabendhelden', 'Die Unbeugsamen', 'Die Wiesenläufer', 'Die Kirchplatzelf', 'Die Außenseiter'] }
};
const DERBIES = ['Flussderby', 'Brückenduell', 'Marktplatzderby', 'Turmduell', 'Mühlenderby', 'Talderby', 'Hügelduell', 'Kirchturmderby', 'Laternenderby', 'Fährderby', 'Ziegelduell', 'Brunnenderby'];

// past = Chronik des Vorlaufs, damit alte Titel und tatsächlich Erlebtes zusammenpassen
export function assignStories(w, past = []) {
  const wins = (id) => past.filter((h) => Object.entries(h.champions).some(([l, c]) => c === id && w.leagues[l].tier === 1));
  const typ = new Map(), byHome = (a, b) => b.home - a.home || a.id - b.id;
  const leagueClubs = (id) => w.clubs.filter((c) => c.league === id).sort(byHome);
  for (const L of LEAGUES) {
    const list = leagueClubs(L.id);
    if (L.tier === 1) { const top = list.find((c) => c.identity !== 'investor') || list[0]; typ.set(top.id, 'rekord'); }
    else list.filter((c) => c.identity !== 'investor' && !wins(c.id).length).slice(0, 2).forEach((c) => typ.set(c.id, 'gefallen'));
  }
  // zwei gefallene Größen auch in Erstligen
  for (const id of shuffle(w, LEAGUES.filter((l) => l.tier === 1).map((l) => l.id)).slice(0, 2)) {
    const c = leagueClubs(id).slice(3).find((x) => !typ.has(x.id) && x.identity === 'normal' && !wins(x.id).length);
    if (c) typ.set(c.id, 'gefallen');
  }
  const FIXED = { investor: 'investor', ausbilder: 'talent', verkaeufer: 'sprungbrett' };
  for (const L of LEAGUES) {
    const list = leagueClubs(L.id), open = list.filter((c) => !typ.has(c.id));
    for (const c of open) if (FIXED[c.identity]) typ.set(c.id, FIXED[c.identity]);
    const rest = open.filter((c) => !FIXED[c.identity]);
    rest.forEach((c, i) => {
      const small = i === rest.length - 1 && list.indexOf(c) >= list.length - 4;
      typ.set(c.id, i === 0 ? 'arbeiter' : small ? 'dorf' : c.identity === 'sparer' ? (i % 2 ? 'kaufleute' : 'arbeiter') : (i % 2 ? 'tradition' : 'arbeiter'));
    });
  }
  // Titel: erst alle anderen, dann der Rekordmeister knapp oder deutlich davor
  const story = new Map();
  for (const c of w.clubs) {
    const kind = typ.get(c.id), def = STORIES[kind], upper = w.leagues[c.league].tier === 1, own = wins(c.id);
    const m = upper || kind === 'gefallen' ? int(w, def.m[0], def.m[1]) : int(w, 0, 1) * (def.m[1] ? 1 : 0);
    const p = int(w, 0, Math.min(5, m + 1));
    const last = own.length ? own[own.length - 1].year : !m ? 0 : w.year - (kind === 'gefallen' ? int(w, 22, 45) : past.length + int(w, 1, 30));
    story.set(c.id, { typ: kind, nick: '', since: int(w, def.since[0], def.since[1]), m: m + own.length, p: p + past.filter((h) => h.cup === c.id).length, last, derby: '' });
  }
  for (const L of LEAGUES) {
    const list = leagueClubs(L.id), top = list.find((c) => story.get(c.id).typ === 'rekord');
    if (top) {
      const s = story.get(top.id), most = Math.max(...list.filter((c) => c !== top).map((c) => story.get(c.id).m));
      s.m = Math.max(12, most + int(w, 4, 9), s.m); s.p = Math.max(s.p, int(w, 5, 11));
      if (!wins(top.id).length) s.last = w.year - past.length - int(w, 1, 3);
    }
    // Spitznamen je Liga eindeutig
    const used = new Set();
    for (const c of list) {
      const s = story.get(c.id), own = shuffle(w, [...STORIES[s.typ].nick]), spare = Object.values(STORIES).flatMap((x) => x.nick);
      s.nick = own.find((n) => !used.has(n)) || spare.find((n) => !used.has(n)); used.add(s.nick);
    }
  }
  const names = new Map(LEAGUES.map((l) => [l.id, shuffle(w, [...DERBIES])]));
  for (const c of w.clubs) {
    const r = c.rival === null ? null : w.clubs[c.rival];
    if (r && !story.get(c.id).derby) { const d = names.get(c.league).pop() || 'Nachbarschaftsduell'; story.get(c.id).derby = d; story.get(r.id).derby = d; }
  }
  for (const c of w.clubs) c.story = story.get(c.id);
}

// Titel einschließlich der laufenden Welt
export function clubHonours(w, id) {
  const c = w.clubs[id], s = c.story || { m: 0, p: 0, last: 0 };
  let m = s.m, p = s.p, k = 0, last = s.last;
  for (const h of w.history) {
    for (const league in h.champions) if (h.champions[league] === id && w.leagues[league].tier === 1) { m++; last = h.year; }
    if (h.cup === id) p++;
    if (h.continental === id) k++;
  }
  return { meister: m, pokal: p, kontinental: k, letzte: last };
}

// Alles für die Vereinsseite
export function clubProfile(w, id) {
  const c = w.clubs[id], s = c.story; if (!s) return null;
  const def = STORIES[s.typ], t = clubHonours(w, id), rival = c.rival === null ? null : w.clubs[c.rival];
  const titles = t.meister ? `${t.meister} ${t.meister === 1 ? 'Meisterschaft' : 'Meisterschaften'}, die letzte ${t.letzte}.` : 'Auf die erste Meisterschaft wartet man noch.';
  return { typ: s.typ, art: def.name, spitzname: s.nick, gegruendet: s.since, titel: t, derby: rival ? { name: s.derby, rivale: rival.id } : null,
    text: `${def.text[c.id % def.text.length].replace('{town}', c.town)} ${titles}${rival ? ` Erzrivale ist ${rival.name} (${s.derby}).` : ''}` };
}
