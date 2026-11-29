// Kampagne: Figuren, Kapitel, Dialoge, Ereignisse, Aufrüstung und Freischaltungen. Alles frei erfunden.
import { getTrack, TRACKS } from './tracks.js';
import { BASE_STATS } from './physics.js';

export const CHARACTERS = {
  kiv:     { name: 'Kiv', role: 'du', color: '#22e6ff' },
  vesna:   { name: 'Vesna Torr', role: 'Werkstattchefin', color: '#ffd34d' },
  pix:     { name: 'Pix', role: 'Funker', color: '#3dffa0' },
  tilo:    { name: 'Tilo', role: 'Kurierfahrer', color: '#9fd8ff', persona: 'rookie' },
  juna:    { name: 'Juna', role: 'Kurierfahrerin', color: '#7dffc0', persona: 'rookie' },
  bero:    { name: 'Bero', role: 'Hafenläufer', color: '#c9a8ff', persona: 'rookie' },
  rook:    { name: 'Rook Calder', role: 'Rammer', color: '#ff7a1f', persona: 'bully' },
  liora:   { name: 'Liora Sen', role: 'Linienfahrerin', color: '#f2f6ff', persona: 'clean' },
  nyx:     { name: 'Nyx', role: 'Spurweberin', color: '#ff3fd2', persona: 'weaver' },
  jax:     { name: 'Jax Veller', role: 'Draufgänger', color: '#ffe23c', persona: 'daredevil' },
  sigma:   { name: 'Wächter Sigma', role: 'Streife', color: '#ff4a5e', persona: 'bully' },
  omikron: { name: 'Wächter Omikron', role: 'Streife', color: '#ff6a3d', persona: 'weaver' },
  kurator: { name: 'Der Kurator', role: 'Verwalter des Netzes', color: '#ff2a3d', persona: 'warden' }
};

export const CHAPTERS = [
  { id: 1, title: 'Zündfunke', text: 'Im Hafenviertel gehen die Lichter aus. Du brauchst eine Lizenz für die Lichtläufe.' },
  { id: 2, title: 'Die Schlucht', text: 'Rook Calder hält den ersten Bezirksschlüssel – und teilt gern aus.' },
  { id: 3, title: 'Leise Leitungen', text: 'In den Glasfaserröhren zählt nur die saubere Linie.' },
  { id: 4, title: 'Sprung ins Dunkle', text: 'Die Streife des Kurators ist wach. Nyx weiß mehr, als sie sagt.' },
  { id: 5, title: 'Himmelsleiter', text: 'Ganz oben sendet das Funkdach. Von dort sieht man den Kern.' },
  { id: 6, title: 'Der Kern', text: 'Maras Lichtsignatur liegt hinter der letzten Schranke.' }
];

// Gegner: [Figur, Können]
const E = (id, chapter, title, mode, track, o) => ({ id, chapter, title, mode, track, ...o });
export const EVENTS = [
  E('k1a', 1, 'Erste Runde', 'race', 'hafen', { laps: 2, tier: 0, foes: [['tilo', 0.62], ['juna', 0.58], ['bero', 0.55]],
    intro: [['vesna', 'Kiv. Seit Mara im Netz verschwunden ist, hast du keinen Renner mehr angefasst.'], ['kiv', 'Der Kurator hat ihre Signatur. Die Schlüssel gibt es nur in den Lichtläufen.'], ['vesna', 'Dann fang unten an. Unter die ersten drei, und ich schraube weiter.']],
    outro: [['pix', 'Sauber! Ich habe deine Spur auf der Anzeige. Sie leuchtet wie ihre.']] }),
  E('k1b', 1, 'Uhrenprobe', 'time', 'hafen', { laps: 2, tier: 0, times: [48, 52, 60],
    intro: [['pix', 'Die Lizenzstelle will eine Zeit sehen. Nitro nur auf der Geraden, in engen Bögen driften.'], ['vesna', 'Driften lädt die Zelle. Und beim Loslassen gibt es einen Stoß.']],
    outro: [['vesna', 'Lizenz erteilt. Jetzt wird es persönlich.']] }),
  E('k1c', 1, 'Hafenmeisterschaft', 'race', 'hafen', { laps: 3, tier: 1, foes: [['rook', 0.74], ['juna', 0.68], ['tilo', 0.7], ['bero', 0.66]],
    intro: [['rook', 'Neue Farbe im Hafen? Die kratze ich dir ab.'], ['pix', 'Das ist Rook. Wenn er neben dir ist, gib ihm keinen Platz zum Ausholen.']],
    outro: [['rook', 'Glück. Komm in meine Schlucht, dann reden wir.']] }),
  E('k2a', 2, 'Abwärts', 'race', 'schlucht', { laps: 2, tier: 1, foes: [['rook', 0.88], ['juna', 0.83], ['tilo', 0.85], ['jax', 0.82]],
    intro: [['vesna', 'An der Sprungkante brauchst du Tempo. Wer zögert, landet im Schacht.'], ['jax', 'Bremsen? Nie gehört!']],
    outro: [['jax', 'Du springst wie jemand mit einem Plan. Langweilig. Aber schnell.']] }),
  E('k2b', 2, 'Der Letzte fliegt', 'elim', 'schlucht', { tier: 2, every: 20, foes: [['rook', 0.88], ['jax', 0.82], ['juna', 0.8], ['tilo', 0.8]],
    intro: [['pix', 'Ausscheidung: Alle zwanzig Sekunden schaltet das Netz den Letzten ab.'], ['rook', 'Ich halte dir den letzten Platz frei.']],
    outro: [['pix', 'Rook tobt. Er fordert dich zum Duell.']] }),
  E('k2c', 2, 'Boss: Rook Calder', 'duel', 'schlucht', { laps: 2, tier: 2, boss: true, foes: [['rook', 1.0]],
    intro: [['rook', 'Nur du und ich. Der Verlierer geht zu Fuß heim.'], ['vesna', 'Lege deine Lichtspur, wenn er hinter dir drängelt. Er weicht schlecht aus.']],
    outro: [['rook', 'Nimm den Schlüssel. ... Der Kurator hat auch von mir jemanden. Hol sie alle raus.']] }),
  E('k3a', 3, 'Röhrenpost', 'race', 'glasfaser', { laps: 2, tier: 2, foes: [['liora', 0.9], ['jax', 0.86], ['rook', 0.86], ['juna', 0.82], ['bero', 0.8]],
    intro: [['liora', 'Du fährst laut. Hier unten hört man jeden Fehler.'], ['kiv', 'Dann hör gut zu.']],
    outro: [['liora', 'Zu weite Bögen. Aber du lernst.']] }),
  E('k3b', 3, 'Lichtspur-Arena', 'arena', 'ring', { tier: 2, foes: [['nyx', 0.82], ['rook', 0.8], ['juna', 0.7]],
    intro: [['nyx', 'In meiner Arena gibt es keine Ziellinie. Nur wer übrig bleibt.'], ['pix', 'Berühr keine Spur. Auch nicht deine eigene!']],
    outro: [['nyx', 'Hübsch gewebt. Ich merke mir dich.']] }),
  E('k3c', 3, 'Boss: Liora Sen', 'duel', 'glasfaser', { laps: 2, tier: 3, boss: true, foes: [['liora', 1.06]],
    intro: [['liora', 'Zwei Runden. Eine saubere Linie gegen deine.'], ['vesna', 'Sie rammt nicht. Du musst schlicht schneller sein: Windschatten, dann Nitro.']],
    outro: [['liora', 'Mara ist hier zuletzt gefahren. Sie suchte einen Weg in den Kern. Nimm den Schlüssel.']] }),
  E('k4a', 4, 'Über die Schächte', 'race', 'sprungwerk', { laps: 2, tier: 3, foes: [['jax', 0.96], ['nyx', 0.92], ['rook', 0.92], ['liora', 0.94]],
    intro: [['pix', 'Drei Sprünge. Mit Nitro auf die Kante fliegst du weiter und lädst in der Luft nach.']],
    outro: [['nyx', 'Die Streife hat euch gefilmt. Fahrt lieber weiter.']] }),
  E('k4b', 4, 'Verfolgung: Sigma', 'chase', 'sprungwerk', { tier: 3, limit: 90, foes: [['sigma', 0.9]],
    intro: [['pix', 'Wächter Sigma trägt das Protokoll mit Maras letzter Fahrt. Stell ihn!'], ['vesna', 'Ramm ihn mit Nitro oder setz dich vor ihn und zieh deine Spur.']],
    outro: [['pix', 'Protokoll gesichert. Da steht ein Name: Nyx.']] }),
  E('k4c', 4, 'Boss: Nyx', 'duel', 'nadel', { laps: 2, tier: 4, boss: true, foes: [['nyx', 1.08]],
    intro: [['kiv', 'Du hast Mara in den Kern gelotst.'], ['nyx', 'Sie wollte es so. Schlag mich, dann zeige ich dir den Weg. Und pass auf meine Fäden auf.']],
    outro: [['nyx', 'Der Weg führt über das Funkdach. Die Abkürzungen dort sind eng. Nimm sie trotzdem.']] }),
  E('k5a', 5, 'Aufstieg', 'race', 'himmel', { laps: 2, tier: 4, foes: [['liora', 1.0], ['jax', 1.02], ['nyx', 0.98], ['omikron', 0.95], ['rook', 0.97]],
    intro: [['vesna', 'Da oben ist die Luft dünn und die Bahn schmal. Wer die Abkürzung sauber trifft, gewinnt.']],
    outro: [['pix', 'Ich habe ein Signal! Schwach, aber das ist sie.']] }),
  E('k5b', 5, 'Sendezeit', 'time', 'himmel', { laps: 2, tier: 4, times: [69, 73, 80],
    intro: [['pix', 'Der Sender öffnet ein kurzes Fenster. Du musst die Zeit unterbieten.']],
    outro: [['kurator', 'Ein Funke auf meinem Dach. Wie unordentlich.']] }),
  E('k5c', 5, 'Verfolgung: Omikron', 'chase', 'himmel', { tier: 5, limit: 115, foes: [['omikron', 1.0]],
    intro: [['kurator', 'Omikron, bring den Kernschlüssel in Sicherheit.'], ['jax', 'Hinterher! Ich halte dir den Rücken frei. Gedanklich.']],
    outro: [['pix', 'Wir haben den Kernschlüssel. Das Tor steht offen.']] }),
  E('k5d', 5, 'Käfig aus Licht', 'arena', 'quader', { tier: 5, foes: [['omikron', 0.95], ['sigma', 0.95], ['nyx', 0.98], ['jax', 0.9]],
    intro: [['kurator', 'Bleibt in eurem Feld.'], ['nyx', 'Alle gegen alle. Ich werde dich nicht schonen.']],
    outro: [['nyx', 'Geh. Ich halte die Wächter auf.']] }),
  E('k6a', 6, 'Vor dem Tor', 'race', 'nadel', { laps: 3, tier: 5, foes: [['liora', 1.08], ['jax', 1.08], ['nyx', 1.06], ['sigma', 1.02], ['omikron', 1.02]],
    intro: [['vesna', 'Alle sind gekommen. Gewinn das, und der Kern lässt dich rein.']],
    outro: [['rook', 'Fahr schon. Und kratz diesmal du ihm die Farbe ab.']] }),
  E('k6b', 6, 'Letzte Ausscheidung', 'elim', 'kern', { tier: 5, every: 22, foes: [['liora', 1.03], ['jax', 1.0], ['sigma', 0.98], ['omikron', 0.98]],
    intro: [['kurator', 'Das Netz duldet nur einen Läufer. Der Rest wird gelöscht.'], ['kiv', 'Dann sieh zu.']],
    outro: [['kurator', 'Gut. Komm in die Mitte.']] }),
  E('k6c', 6, 'Endgegner: Der Kurator', 'duel', 'kern', { laps: 2, tier: 5, boss: true, final: true, foes: [['kurator', 1.12]],
    intro: [['kurator', 'Deine Schwester fährt in meinen Speichern endlose Runden. Vollkommen gleichmäßig. Wunderschön.'], ['kiv', 'Sie ist keine Zahl in deinem Archiv.'], ['vesna', 'Alles, was du gelernt hast, Kiv. Zwei Runden.']],
    outro: [['pix', 'Der Kern geht auf! Die Lichter im Hafen sind wieder an!'], ['kiv', 'Mara?'], ['vesna', 'Eine zweite Spur auf der Anzeige. Direkt neben deiner. Fahrt heim, ihr zwei.']] })
];

export const UPGRADES = [
  { id: 'antrieb', name: 'Antrieb', text: 'höheres Spitzentempo', apply: (s, n) => { s.top += 1.6 * n; } },
  { id: 'schub', name: 'Schubspule', text: 'stärkere Beschleunigung', apply: (s, n) => { s.accel += 2.6 * n; } },
  { id: 'haftung', name: 'Haftfeld', text: 'mehr Grip in Kurven', apply: (s, n) => { s.grip += 2.8 * n; } },
  { id: 'zelle', name: 'Energiezelle', text: 'größerer Vorrat, lädt schneller', apply: (s, n) => { s.energyMax += 18 * n; s.regen += 0.45 * n; s.boost += 0.8 * n; } },
  { id: 'schild', name: 'Prallschild', text: 'Spurtreffer bremsen weniger', apply: (s, n) => { s.shield += n; } }
];
export const MAX_LEVEL = 3;
export const COSTS = [260, 460, 720];
export const MEDAL_CREDITS = [0, 220, 320, 440];
export const MEDAL_NAMES = ['–', 'Bronze', 'Silber', 'Gold'];

export const COLORS = [
  { id: 'cyan', name: 'Funke', hex: '#22e6ff', medals: 0 }, { id: 'gruen', name: 'Leiter', hex: '#3dffa0', medals: 0 },
  { id: 'gold', name: 'Bernstein', hex: '#ffc23c', medals: 10 }, { id: 'violett', name: 'Faden', hex: '#b06bff', medals: 18 },
  { id: 'weiss', name: 'Dach', hex: '#f2f8ff', medals: 28 }, { id: 'rot', name: 'Kern', hex: '#ff2a55', medals: 40 }
];

export function playerStats(upgrades = {}) {
  const s = { ...BASE_STATS };
  for (const u of UPGRADES) u.apply(s, Math.min(MAX_LEVEL, upgrades[u.id] || 0));
  return s;
}
// Gegner werden mit der Stufe schneller (Aufrüstung nur teilweise nötig, aber hilfreich)
export function foeStats(tier = 0) { return { top: 54.5 + tier * 1.15, accel: 24 + tier * 1.1, grip: 39 + tier * 1.0, boost: 21 + tier * 0.4, energyMax: 100, regen: 2.2 + tier * 0.12, shield: tier >= 5 ? 1 : 0 }; }

export const eventById = (id) => EVENTS.find((e) => e.id === id);
export const totalMedals = (progress) => EVENTS.reduce((n, e) => n + (progress.medals[e.id] || 0), 0);
export function isUnlocked(progress, id) { const i = EVENTS.findIndex((e) => e.id === id); return i === 0 || (i > 0 && (progress.medals[EVENTS[i - 1].id] || 0) > 0); }
export const nextEvent = (progress) => EVENTS.find((e) => !(progress.medals[e.id] > 0)) || null;
export function unlockedTracks(progress) {
  const set = new Set(['hafen', 'schlucht', 'ring', ...TRACKS.filter((t) => t.open).map((t) => t.id)]);
  for (const e of EVENTS) if (isUnlocked(progress, e.id)) set.add(e.track);
  return set;
}

export const DIFFICULTY = { leicht: { name: 'Leicht', top: 0.94, grip: 0.9 }, normal: { name: 'Normal', top: 1, grip: 1 }, schwer: { name: 'Schwer', top: 1.03, grip: 1.05 } };

export function raceConfig(ev, progress, color, seed = 1, difficulty = 'normal') {
  const level = DIFFICULTY[difficulty] || DIFFICULTY.normal;
  return {
    track: getTrack(ev.track), mode: ev.mode, laps: ev.laps, seed, limit: ev.limit, times: ev.times, elimEvery: ev.every,
    player: { name: 'Kiv', color: color || '#22e6ff', stats: playerStats(progress.upgrades) },
    opponents: (ev.foes || []).map(([id, skill]) => {
      const c = CHARACTERS[id], stats = foeStats(ev.tier);
      if (ev.mode === 'chase') { stats.top -= 5.5; stats.boost -= 6; }
      stats.top *= level.top; stats.grip *= level.grip;
      return { id, name: c.name, color: c.color, persona: c.persona, skill, stats };
    }),
    rubber: ev.boss ? 0.02 : 0.035
  };
}

// Freies Rennen: Gegner richten sich nach dem eigenen Tuning
export const FREE_MODES = ['race', 'time', 'elim', 'duel', 'chase', 'arena'];
export function freeConfig({ mode, track, count = 5, difficulty = 'normal', progress, color, seed = 1 }) {
  const levels = Object.values(progress.upgrades || {}).reduce((a, b) => a + b, 0), tier = Math.min(5, Math.round(levels / 2.8));
  const roster = mode === 'chase' ? ['sigma'] : ['liora', 'rook', 'nyx', 'jax', 'omikron', 'tilo'];
  const offset = seed % roster.length;
  const n = mode === 'time' ? 0 : mode === 'duel' || mode === 'chase' ? 1 : mode === 'arena' ? Math.min(4, count) : count;
  const foes = Array.from({ length: n }, (_, i) => [roster[(i + offset) % roster.length], 0.82 + tier * 0.045]);
  const par = getTrack(track).def.par, laps = getTrack(track).def.laps;
  const ev = { id: 'frei', mode, track, laps: mode === 'time' || mode === 'race' ? laps : 2, tier, foes, limit: mode === 'chase' ? 120 : undefined, every: 20, times: mode === 'time' && par ? [par[0] * laps, par[1] * laps, par[2] * laps] : undefined };
  return raceConfig(ev, progress, color, seed, difficulty);
}

// Ergebnis verbuchen. Liefert, was neu ist.
export function applyResult(progress, ev, result) {
  const before = progress.medals[ev.id] || 0, medal = result.won ? result.medal : 0;
  let credits = 0;
  if (medal > 0) {
    credits = medal > before ? MEDAL_CREDITS[medal] - MEDAL_CREDITS[before] + (before === 0 ? 80 : 0) : 60;
    if (ev.boss && before === 0) credits += 200;
    progress.medals[ev.id] = Math.max(before, medal);
  } else credits = 20;
  progress.credits = Math.min(999999, progress.credits + credits);
  return { credits, medal, improved: medal > before, first: before === 0 && medal > 0, finished: !!ev.final && medal > 0 };
}
export function buyUpgrade(progress, id) {
  const lv = progress.upgrades[id] || 0;
  if (!UPGRADES.some((u) => u.id === id) || lv >= MAX_LEVEL || progress.credits < COSTS[lv]) return false;
  progress.credits -= COSTS[lv]; progress.upgrades[id] = lv + 1; return true;
}
