// Wortgefecht: Spruch und Konter. Jeder Gegner formuliert den Spruch anders, der Konter passt zum Sinn.
// Gelernt wird mit der Wirkung { learn: id } (setzt den Merker 'k.<id>').
import { J, F, G } from './kurz.js';

export const pairs = {
  loeffel: {
    short: 'stumpfe Klinge',
    counter: 'Dann guten Appetit: Kau erst mal deine eigenen Worte, die sind zäh.',
    lines: { fipsi: 'Dein Säbel ist so stumpf, den benutzt man als Löffel!', graete: 'Mit deiner Klinge streicht meine Großmutter ihre Butter.' }
  },
  vogel: {
    short: 'Aussehen',
    counter: 'Wenigstens interessiert sich ein Vogel für mich. Um dich fliegen alle einen Bogen.',
    lines: { fipsi: 'Du siehst aus, als hätte dich eine Möwe angezogen!', graete: 'Deinen Mantel hat wohl ein Reiher aus Nistresten genäht.' }
  },
  schlaf: {
    short: 'Tempo',
    counter: 'Schnell genug, um dich zu wecken. Das schafft hier sonst keiner.',
    lines: { fipsi: 'Du bist langsamer als der Hafenmeister beim Aufstehen!', graete: 'Du bewegst dich wie ein Kahn, den man auf dem Trockenen vergessen hat.' }
  },
  netz: {
    short: 'löchriger Plan',
    counter: 'Stimmt, voller Löcher. Und du hängst trotzdem schon drin.',
    lines: { fipsi: 'Dein Plan hat mehr Löcher als ein Fischernetz!', graete: 'Durch deine Taktik könnte man bequem Krabben sieben.' }
  },
  ohr: {
    short: 'Geschwätz',
    counter: 'Du hörst viel zu und begreifst nichts. Wir ergänzen uns prächtig.',
    lines: { fipsi: 'Du redest und redest und sagst überhaupt nichts!', graete: 'Dein Mundwerk ist ein Kazoo: viel Getöse, kein Lied.' }
  },
  blech: {
    short: 'harmlos',
    counter: 'Wer mich für kaltes Blech hält, verbrennt sich zuerst die Finger.',
    lines: { fipsi: 'Vor dir hab ich so viel Angst wie vor einer leeren Pfanne!', graete: 'Du bist ungefähr so gefährlich wie ein Topflappen.' }
  }
};

export const duels = {
  // Übung: nur Sprüche, deren Konter Joris schon kennt
  uebung: {
    title: 'Übungsgefecht mit Fipsi', foe: 'fipsi', pool: 'learned', win: 2, lose: 2, weapon: 'holz',
    ouch: [F('Au! Der saß.'), F('Frech! Das merk ich mir.')],
    gloat: [F('Daneben, Langer!'), F('Das war ja ein Konter zum Einschlafen.')],
    onWin: [{ anim: ['fipsi', 'staunen'] }, { when: '!k.ohr', then: [F('Nicht übel. Dafür kriegst du meinen Geheimkonter.'), F('Wenn einer sagt, du quatschst nur, antwortest du: „Du hörst viel zu und begreifst nichts.“'), { learn: 'ohr' }], else: [F('Du wirst gut. Langsam wird’s langweilig.')] }],
    onLose: [F('Gewonnen! Übung macht den Frechdachs. Nochmal, wenn du magst.')]
  },
  graete: {
    title: 'Wortgefecht mit Käpt’n Gräte', foe: 'graete', pool: ['loeffel', 'vogel', 'schlaf', 'netz', 'ohr', 'blech'], win: 3, lose: 3, weapon: 'stahl',
    ouch: [G('Hrmpf. Glückstreffer.'), G('Das … war unnötig treffend.'), G('Wo hast du das denn her?')],
    gloat: [G('Ha! Dir fehlen die Worte.'), G('Setzen, Landratte.'), G('Schwach. Meine Gräten klappern vor Lachen.')],
    onWin: [{ set: 'graete_besiegt' }, { anim: ['graete', 'kratzen'] }, G('Genug! Mir ist die Sprache ausgegangen. Das ist mir seit dem Seegurkenvorfall nicht passiert.'), { anim: ['joris', 'jubeln'] }, G('Mein Kahn gehört für diese Fahrt dir. Bring mir die Seekarte mit Siegel, dann legen wir ab.')],
    onLose: [{ anim: ['joris', 'zucken'] }, J('Er hat gewonnen. Diesmal. Ich kann es jederzeit wieder versuchen.'), G('Komm wieder, wenn dir etwas Besseres einfällt. Ich bin immer hier.')]
  }
};
export const GRAETE_MIN = { atLeast: [4, ['k.loeffel', 'k.vogel', 'k.schlaf', 'k.netz', 'k.ohr', 'k.blech']] };
export const UEBUNG_MIN = { atLeast: [2, ['k.loeffel', 'k.vogel', 'k.schlaf', 'k.netz', 'k.ohr', 'k.blech']] };
