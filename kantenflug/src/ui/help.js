// Anleitung im Menü: Grinden, alle Tricks mit Tasten und Punkten, Kombo-Rezepte. Punkte kommen aus der Spiellogik.
import { TRICKS, SPORTS } from '../sim/sim.js';

// [Gruppe, [Trickname, Tastatur, Finger, Zusatz]]
export function movesFor(sport) {
  const snow = sport === 'snow', T = SPORTS[sport];
  return [
    ['In der Luft', [
      [T.flips[0], 'J', 'FLIP', snow ? 'Salto: braucht Höhe' : ''], [T.flips[1], '↑ + J', 'Stick hoch + FLIP'], [T.flips[2], '↓ + J', 'Stick runter + FLIP'],
      ['Indy Grab', 'K halten', 'GRAB halten', 'vor der Landung loslassen'], ['Melon Grab', '↑ + K', 'Stick hoch + GRAB'], ['Tail Grab', '↓ + K', 'Stick runter + GRAB'],
      ['Spin 180', '← oder → kurz', 'Stick kurz zur Seite', 'erst in der Luft neu drücken'], ['Spin 360', '← oder → länger', 'Stick länger zur Seite']
    ]],
    [snow ? 'Auf Boxen und Rohren' : 'Auf Stangen', [[T.grinds[0], 'L halten', 'GRIND halten'], [T.grinds[1], '↑ + L', 'Stick hoch + GRIND'], [T.grinds[2], '↓ + L', 'Stick runter + GRIND']]],
    ['Am Boden', [[T.manual, 'L tippen', 'GRIND tippen', 'nochmal tippen: absetzen']]]
  ];
}
export const COMBOS = [
  { id: 'dreier', name: 'Boden-Dreier', steps: 'Anschieben → Sprung → J (Kickflip) → nach der Landung sofort L (Manual) → Sprung → ↑ + J (Heelflip).' },
  { id: 'stange', name: 'Stangenkette', steps: 'Vor der Stange Sprung → sofort J → L halten, bis du auf der Stange stehst → Balance halten → am Ende Sprung → ↓ + J.' },
  { id: 'rampe', name: 'Rampen-Klassiker', steps: 'Mit Anlauf in die hohe Rampe → oben K halten, loslassen → → kurz antippen und halten bis zur halben Drehung → sauber landen.' }
];

const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
export function buildHelp(target, touch, sport = 'skate') {
  const T = SPORTS[sport], rename = (t) => t.replace('(Kickflip)', '(' + T.flips[0] + ')').replace('(Manual)', '(' + T.manual + ')').replace('Heelflip', T.flips[1]);
  const box = el('div', undefined, 'help');
  box.appendChild(el('h3', 'So grindest du'));
  const how = el('ol');
  for (const s of ['Fahr auf eine gelbe Stange zu.', 'Kurz davor springen' + (touch ? ' (SPRUNG halten, loslassen).' : ' (Leertaste halten, loslassen).'), (touch ? 'GRIND' : 'L') + ' gedrückt halten, bis du auf der Stange stehst.', 'Balance: gegen die Kippseite drücken, kurz tippen.', 'Am Ende Sprung: weiter in der Kombo.']) how.appendChild(el('li', s));
  box.appendChild(how);
  box.appendChild(el('h3', 'Spine und Grat (Hafendocks, Gipfelrinne)'));
  box.appendChild(el('p', 'Mit Anlauf hinauffahren: oben fliegst du auf die andere Seite (Spine-Transfer). Hältst du oben die Gegenrichtung, kommst du auf deiner Seite zurück. Schräge Stangen beschleunigen bergab und bremsen bergauf.'));
  box.appendChild(el('h3', 'Tricks'));
  const table = el('table');
  for (const [group, list] of movesFor(sport)) {
    const head = el('tr'), th = el('th', group); th.colSpan = 3; head.appendChild(th); table.appendChild(head);
    for (const [name, key, finger, note] of list) { const row = el('tr'), a = el('td', name); if (note) a.appendChild(el('small', note)); row.append(a, el('td', touch ? finger : key, 'key'), el('td', String(TRICKS[name]), 'pts')); table.appendChild(row); }
  }
  box.appendChild(table);
  box.appendChild(el('h3', 'Kombos'));
  box.appendChild(el('p', 'Punkte zählen erst nach sauberer Landung. Jeder neue Trickname erhöht den Faktor, Wiederholungen bringen weniger. Manual hält die Kombo am Boden offen.'));
  const list = el('ul'); for (const c of COMBOS) { const li = el('li'); li.append(el('b', c.name + ': '), document.createTextNode(rename(touch ? c.steps.replace(/↑ \+ J/g, 'Stick hoch + FLIP').replace(/↓ \+ J/g, 'Stick runter + FLIP').replace(/\bJ\b/g, 'FLIP').replace(/\bK\b/g, 'GRAB').replace(/\bL\b/g, 'GRIND') : c.steps))); list.appendChild(li); }
  box.appendChild(list);
  box.appendChild(el('h3', 'Tasten'));
  box.appendChild(el('p', '← → / A D anschieben und drehen · ↓ / S auf Rampen pumpen · Leertaste Sprung · Esc / P Pause · im Menü Pfeil hoch/runter und Enter · Gamepad: A Sprung, X Flip, B Grab, Y Grind, Start Menü'));
  target.replaceChildren(box);
}
