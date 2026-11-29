// Rahmen der Übertragung: Einlauf mit Aufstellungen, Torschütze beim Jubel, Spieler des Spiels.
// Liest das Spiel nur; der Einlauf hält es über hold an.
import { sim, ACT } from './sim.js';
import { POSITIONS } from './teams.js';
import { flagSvg } from './flags.js';
import { minuteOf } from './replay.js';

export const INTRO = { walk: 5, total: 9.5 };
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };

/* ---------- Spieler des Spiels (reine Rechnung) ---------- */
export function createRatings() {
  let score = new Array(22).fill(0), goals = new Array(22).fill(0), saves = new Array(22).fill(0), won = new Array(22).fill(0);
  return {
    reset() { score = new Array(22).fill(0); goals = new Array(22).fill(0); saves = new Array(22).fill(0); won = new Array(22).fill(0); },
    event(e) {
      const i = e.k; if (!(i >= 0 && i < 22)) return;
      if (e.type === 'goal' && !e.p) { goals[i]++; score[i] += 4; }
      else if (e.type === 'pen' && e.p) score[i] += 1;
      else if (e.type === 'save') { saves[i]++; score[i] += 1.3; }
      else if (e.type === 'tackle' && e.p) { won[i]++; score[i] += 0.5; }
      else if (e.type === 'pass') score[i] += 0.05;
      else if (e.type === 'shot') score[i] += 0.2;
    },
    // winner: 0, 1 oder -1; die Siegermannschaft bekommt einen Bonus
    best(winner) {
      let b = winner === 1 ? 20 : 9, v = -1;
      for (let i = 0; i < 22; i++) { const s = score[i] + ((i < 11 ? 0 : 1) === winner ? 1.2 : 0); if (s > v) { v = s; b = i; } }
      return { i: b, goals: goals[b], saves: saves[b], tackles: won[b] };
    }
  };
}
export function ratingText(r) {
  const parts = [];
  if (r.goals) parts.push(r.goals + (r.goals > 1 ? ' Tore' : ' Tor'));
  if (r.saves) parts.push(r.saves + (r.saves > 1 ? ' Paraden' : ' Parade'));
  if (r.tackles) parts.push(r.tackles + (r.tackles > 1 ? ' Balleroberungen' : ' Balleroberung'));
  return parts.join(' · ') || 'Spielgestalter';
}

export function createPresent({ audio }) {
  const intro = el('<div id="intro" hidden><div class="title"><small></small><div class="pair"></div></div><div class="lineups"></div><button type="button" id="btnIntro">Überspringen ▸▸</button></div>');
  const cap = el('<div id="goalcap" hidden><span class="fl"></span><b></b><small></small></div>');
  document.body.append(intro, cap);
  let t = -1, base = null, shownGoal = -1, screen = 'menu';
  const active = () => t >= 0;
  function finish() { if (!active()) return; t = -1; base = null; intro.hidden = true; document.body.classList.remove('intro'); audio.play('whistle'); }
  const skip = () => { if (t > 0.35) finish(); };
  intro.addEventListener('pointerdown', (e) => { e.preventDefault(); skip(); });
  intro.querySelector('#btnIntro').addEventListener('click', skip);
  addEventListener('keydown', (e) => { if (!active() || screen !== 'play') return; if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) skip(); } }, true);

  function column(team, squad) {
    const c = document.createElement('div'); const h = document.createElement('h4'); h.innerHTML = flagSvg(team); const n = document.createElement('span'); n.textContent = team.name; h.appendChild(n); c.appendChild(h);
    squad.forEach((p, i) => { const r = document.createElement('p'); for (const [tag, text] of [['i', p.num], ['b', p.n], ['em', POSITIONS[i]]]) { const e = document.createElement(tag); e.textContent = text; r.appendChild(e); } c.appendChild(r); });
    return c;
  }
  // Zwei Reihen, die vom hinteren Spielfeldrand nach vorn laufen und sich der Kamera zuwenden
  function walkState(u) {
    const s = base, k = Math.min(1, u), ease = k * k * (3 - 2 * k), moving = k < 1;
    for (let i = 0; i < 22; i++) {
      const p = s.pl[i], side = i < 11 ? -1 : 1, n = i % 11;
      p.x = side * (1.6 + n * 1.55); p.z = -16 + 28 * ease - (moving ? n * 0.35 * (1 - ease) : 0); p.f = Math.PI / 2; p.vx = 0; p.vz = moving ? 2.2 : 0; p.act = ACT.run; p.at = 0;
    }
    Object.assign(s.ball, { x: 0, y: 0.11, z: 14, vx: 0, vy: 0, vz: 0, own: -1 });
    return s;
  }

  return {
    // match: { teams, squads }, title: Überschrift
    start(match, title, live) {
      base = sim.unpack(sim.pack(live)); t = 0; shownGoal = -1;
      intro.querySelector('small').textContent = title;
      const pair = intro.querySelector('.pair'); pair.textContent = '';
      for (const [k, team] of match.teams.entries()) { if (k) { const v = document.createElement('em'); v.textContent = 'gegen'; pair.appendChild(v); } const s = document.createElement('span'); s.innerHTML = flagSvg(team); const b = document.createElement('b'); b.textContent = team.name; s.appendChild(b); pair.appendChild(s); }
      const box = intro.querySelector('.lineups'); box.textContent = ''; box.append(column(match.teams[0], match.squads[0]), column(match.teams[1], match.squads[1]));
      intro.hidden = false; document.body.classList.add('intro'); audio.play('cheer');
    },
    stop() { t = -1; base = null; intro.hidden = true; cap.hidden = true; document.body.classList.remove('intro'); },
    reset() { shownGoal = -1; cap.hidden = true; },
    active, skip,
    // Je Bild: { hold, view } – view = Einlaufbild für die Szene
    update(dt, live, scr) {
      screen = scr;
      if (!live || (scr !== 'play' && scr !== 'pause')) { if (active()) this.stop(); cap.hidden = true; return { hold: false, view: null }; }
      if (!active()) return { hold: false, view: null };
      intro.hidden = scr !== 'play';
      if (scr === 'play') t += dt;
      if (t >= INTRO.total) { finish(); return { hold: false, view: null }; }
      intro.classList.toggle('lined', t > 2.2);
      return { hold: true, view: { state: walkState(t / INTRO.walk), u: t / INTRO.total, dt: scr === 'play' ? dt : 0 } };
    },
    // Bauchbinde mit dem Schützen während des Jubels
    caption(live, replaying, view) {
      const g = live && live.ph === 'goal' && !replaying && screen === 'play' ? [...(live.events || [])].reverse().find((e) => e.type === 'goal') : null;
      if (!g) { cap.hidden = true; return; }
      if (shownGoal !== g.id) {
        shownGoal = g.id; const m = view.match(), scorerTeam = g.k >= 0 ? (g.k < 11 ? 0 : 1) : g.s;
        cap.querySelector('.fl').innerHTML = flagSvg(m.teams[scorerTeam]);
        cap.querySelector('b').textContent = g.k >= 0 ? view.number(g.k) + ' ' + view.name(g.k) : m.teams[g.s].name;
        cap.querySelector('small').textContent = (g.p ? 'Eigentor · ' : 'Tor für ' + m.teams[g.s].name + ' · ') + minuteOf(live.half, live.clock, live.len) + '. Minute · ' + live.sc[0] + ' : ' + live.sc[1];
      }
      cap.hidden = false;
    }
  };
}
