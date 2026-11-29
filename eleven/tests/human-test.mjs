// Abnahme mit gespielten Eingaben "wie ein Mensch" (Skripte in tools/measure-human.mjs), ohne Grafik.
//   node tests/human-test.mjs
// Die Zielbereiche stehen fest; sie werden nicht an Ergebnisse angepasst. Vergleichswerte vor dem Ausbau stehen in STATUS.md.
import { attacks, ATTACKS, defenceInMatch, duels, passes } from '../tools/measure-human.mjs';

let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n + (x !== undefined ? '  (' + x + ')' : '')); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? '  -> ' + x : '')); } };
const N = 300;

console.log('Abwehr: DRUCK halten und antippen');
{
  const m = defenceInMatch(N, 'normal', 'druck'), two = defenceInMatch(N, 'normal', 'zweiter'), hand = defenceInMatch(N, 'normal', 'stick');
  ok('im Spiel erobert er den Ball in 10 s in mindestens 75 % (vorher 59 %)', m.gewonnenProzent >= 75, m.gewonnenProzent + ' %, Median ' + m.zeitMedianSek + ' s');
  ok('ein guter Teil davon im Zweikampf (vorher 24 %)', m.davonImZweikampfProzent >= 40, m.davonImZweikampfProzent + ' %');
  ok('mit zweitem Mann noch öfter und schneller', two.gewonnenProzent >= m.gewonnenProzent && two.zeitMedianSek <= m.zeitMedianSek, two.gewonnenProzent + ' %, Median ' + two.zeitMedianSek + ' s');
  ok('auch selbst gelenkt klar besser als vorher (51 %)', hand.gewonnenProzent >= 62, hand.gewonnenProzent + ' %');
  const hard = defenceInMatch(N, 'hard', 'druck'); ok('gegen schwer bleibt es machbar', hard.gewonnenProzent >= 70, hard.gewonnenProzent + ' %');
  const dumb = duels(N, 'gerade', 'druck'), good = duels(N, 'geschickt', 'druck');
  ok('eins gegen eins: wer geradeaus läuft, verliert meist den Ball', dumb.gewonnenProzent >= 60, dumb.gewonnenProzent + ' % (vorher 45 %)');
  ok('eins gegen eins: geschickt ausweichen lohnt sich (mindestens 30 % entkommen)', good.gewonnenProzent <= 70 && good.gewonnenProzent <= dumb.gewonnenProzent - 8, good.gewonnenProzent + ' % erobert (vorher 25 %)');
}

console.log('Pässe mit ungenauem Stick (Streuung 30 Grad)');
{
  const full = passes(600, 30, 2), off = passes(600, 30, 0);
  ok('voll: mindestens 79 % kommen bei der eigenen Mannschaft an (vorher 76 %)', full.angekommenProzent >= 79, full.angekommenProzent + ' %');
  ok('voll: beim gewollten Mann mindestens 45 % (vorher 38 %)', full.beimGewolltenProzent >= 45, full.beimGewolltenProzent + ' %');
  ok('voll: beim markierten Mann mindestens 70 % (vorher 66 %)', full.beimGewaehltenProzent >= 70, full.beimGewaehltenProzent + ' %');
  ok('voll hilft spürbar mehr als aus', full.angekommenProzent >= off.angekommenProzent + 4 && full.beimGewolltenProzent >= off.beimGewolltenProzent + 4, off.angekommenProzent + ' % / ' + off.beimGewolltenProzent + ' % ohne Hilfe');
}

console.log('Angriff: aufs Tor zulaufen und schießen (' + N + ' Versuche je Fall)');
{
  // Zielbereiche in Prozent je Stufe: [leicht], [normal], [schwer]
  const goals = {
    'Durchbruch 10-14': [[20, 48], [12, 36], [3, 20]],
    'Durchbruch 14-18': [[12, 36], [6, 28], [0, 14]],
    'allein 8-17': [[62, 90], [50, 76], [34, 56]],
    'allein 18-22': [[8, 32], [3, 20], [0, 12]],
    'Fernschuss allein 25-32': [[0, 14], [0, 10], [0, 8]]
  };
  for (const [name, band] of Object.entries(goals)) {
    const got = ['easy', 'normal', 'hard'].map((lv) => attacks(N, lv, ...ATTACKS[name]).torProzent);
    got.forEach((v, i) => ok(name + ', ' + ['leicht', 'normal', 'schwer'][i] + ': ' + band[i][0] + ' bis ' + band[i][1] + ' % Tore', v >= band[i][0] && v <= band[i][1], v + ' %'));
    ok(name + ': schwer hält mehr als leicht', got[2] <= got[0], got.join(' / '));
  }
}

console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`); process.exit(fail ? 1 : 0);
