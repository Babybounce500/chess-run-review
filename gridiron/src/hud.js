// Spiel-eigene Oberfläche: Spielzug-Karten, Schilder über den Passempfängern, Anzeigezeile und Ausrufe.
import { FIELD, MATCH, TIME, PLAYS, FORMATIONS, LINEUP, PASS, KICK, POINTS } from './config.js';
import { openness, openClass, canPass, rushLeft, routePoints, canKick, kickDist, kickAim, kickPow, kickJudge, targetsOf } from './sim.js';
import { TAG } from './view.js';

const make = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };
const text = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const OPEN = ['ZU', 'ENG', 'FREI'];
const WHY = ['', '', 'Zu kurz', 'Links vorbei', 'Rechts vorbei'];
const comma = (v) => v.toFixed(1).replace('.', ',');
// Skizze für den Tritt: Stangen und Flugbahn
const KICK_SKETCH = '<svg viewBox="0 0 100 66" aria-hidden="true"><path d="M50 52V36M31 36H69M31 36V8M69 36V8" stroke="#ffd34d" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M18 60Q34 6 52 20" stroke="#fff" stroke-width="2.5" stroke-dasharray="4 4" fill="none"/><ellipse cx="53" cy="21" rx="6.5" ry="4" fill="#c9672c" stroke="#fff"/></svg>';

// Kleine Skizze eines Spielzugs bzw. einer Aufstellung (oben = Richtung Endzone des Angriffs)
function sketch(kind, i) {
  const X = (x) => (50 + x * 5.6).toFixed(1), Y = (z) => (50 - z * 3.1).toFixed(1);
  let s = `<svg viewBox="0 0 100 66" aria-hidden="true"><line x1="2" y1="${Y(0)}" x2="98" y2="${Y(0)}" stroke="#4d8cff" stroke-width="1.5"/>`;
  if (kind === 'play') {
    targetsOf(i).forEach((p, k) => {
      const pts = routePoints(i, 0, p) || [[LINEUP[p][0], LINEUP[p][1]], [LINEUP[p][0] * 0.85, 2]];
      const clip = pts.map(([x, z]) => [x, Math.min(15, z)]), d = clip.map(([x, z]) => X(x) + ',' + Y(z)).join(' '), end = clip[clip.length - 1];
      s += `<polyline points="${d}" fill="none" stroke="${TAG[k]}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"${PLAYS[i].routes[p].block !== undefined ? ' stroke-dasharray="3 3"' : ''}/><circle cx="${X(end[0])}" cy="${Y(end[1])}" r="3" fill="${TAG[k]}"/><circle cx="${X(LINEUP[p][0])}" cy="${Y(LINEUP[p][1])}" r="3.4" fill="#fff"/>`;
    });
    const pl = PLAYS[i], q = pl.passer || 0;
    if (q) { const a = routePoints(i, 0, q), e = a[a.length - 1]; s += `<line x1="${X(0)}" y1="${Y(LINEUP[0][1])}" x2="${X(e[0])}" y2="${Y(e[1])}" stroke="#fff" stroke-width="2" stroke-dasharray="3 3"/><circle cx="${X(e[0])}" cy="${Y(e[1])}" r="3.8" fill="#ffb066"/>`; }
    else s += `<circle cx="${X(0)}" cy="${Y(LINEUP[0][1])}" r="3.8" fill="#ffb066"/>`;
    if (pl.script && !q) s += `<path d="M${X(0)} ${Y(-3.6)}Q${X(3)} ${Y(-1)} ${X(0.7)} ${Y(-6)}Z" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 3"/>`;
    if (pl.lat) s += `<path d="M${X(-3.7)} ${Y(5.2)}L${X(-4)} ${Y(1)}" stroke="#fff" stroke-width="2.5" stroke-dasharray="3 3"/>`;
  } else {
    const f = FORMATIONS[i];
    f.spots.forEach(([x, z], k) => {
      const job = f.job[k];
      if (job === 'zone' || job === 'deep') s += `<circle cx="${X(x)}" cy="${Y(z)}" r="${job === 'deep' ? 17 : 13}" fill="rgba(255,255,255,.13)" stroke="#fff" stroke-dasharray="3 3"/>`;
      if (job === 'rush') s += `<line x1="${X(x)}" y1="${Y(z)}" x2="${X(x * 0.3)}" y2="${Y(-3)}" stroke="#ff6a7c" stroke-width="3" stroke-linecap="round"/>`;
      s += `<circle cx="${X(x)}" cy="${Y(z)}" r="4" fill="${job === 'rush' ? '#ff6a7c' : '#fff'}"/>`;
    });
  }
  return s + '</svg>';
}

export function createHud({ onPick, onConfirm, onTag }) {
  // Karten
  const panel = make('div', '', document.body); panel.id = 'plays'; panel.hidden = true;
  const head = make('div', 'phead', panel), title = make('b', '', head), timer = make('i', '', head); make('u', '', timer);
  const list = make('div', 'cards', panel);
  const go = make('button', 'primary', panel); go.type = 'button'; go.id = 'btnPick'; go.onclick = () => onConfirm();
  let builtKind = '';
  function build(kind, s) {
    const key = kind === 'play' ? 'play' + s.pat + (canKick(s) ? Math.round(kickDist(s.pat ? KICK.xpLos : s.los)) : 'x') : kind;
    if (builtKind === key) return; builtKind = key; list.textContent = ''; panel.dataset.kind = kind;
    const items = (kind === 'play' ? PLAYS : FORMATIONS).map((p, i) => ({ name: p.name, info: kind === 'play' && s.pat ? '2 Punkte · ' + p.info : p.info, art: sketch(kind, i), mark: kind === 'play' && s.pat ? '+' + POINTS.two : '' }));
    if (kind === 'play') {
      const ok = canKick(s), d = Math.round(kickDist(s.pat ? KICK.xpLos : s.los));
      items.push({ name: s.pat ? 'Extrapunkt' : 'Feldtor', info: s.pat ? 'Tritt: 1 Punkt' : ok ? 'Tritt aus ' + d + ' m: 3 Punkte' : 'Zu weit entfernt', art: KICK_SKETCH, mark: s.pat ? '+' + POINTS.xp : ok ? '+' + POINTS.fg : 'zu weit', off: !ok });
    }
    items.forEach((p, i) => {
      const b = make('button', 'pcard', list); b.type = 'button'; b.dataset.pick = String(i); if (p.off) b.dataset.off = '1';
      b.innerHTML = p.art; const n = make('b', '', b); n.textContent = p.name; const d = make('small', '', b); d.textContent = p.info; const k = make('em', '', b); k.textContent = String(i + 1);
      if (p.mark) make('span', 'pts', b).textContent = p.mark;
      b.onclick = () => onPick(i);
    });
  }
  // Kick-Anzeige: Richtung, Kraft, Wind
  const meter = make('div', '', document.body); meter.id = 'meter'; meter.hidden = true;
  const mHead = make('div', 'mhead', meter), mDist = make('b', '', mHead), mWind = make('span', '', mHead);
  const bar = (label) => { const row = make('div', 'mrow', meter); make('span', '', row).textContent = label; const track = make('div', 'mtrack', row); return { row, track, zone: make('s', '', track), pin: make('i', '', track) }; };
  const mAim = bar('Richtung'), mPow = bar('Kraft');
  mAim.row.dataset.bar = 'aim'; mPow.row.dataset.bar = 'pow';
  const mTip = make('small', '', meter);
  function kickMeter(s, me, ui) {
    const k = s.kick, on = ui.playing && s.ph === 'kick' && !!k; meter.hidden = !on; if (!on) return;
    const mine = s.off === me, aim = k.st === 0 ? kickAim(k.t) : k.aim, pow = k.st === 1 ? kickPow(k.t) : k.st === 0 ? 0 : k.pow;
    text(mDist, (s.pat ? 'Extrapunkt' : 'Feldtor') + ' · ' + Math.round(k.d) + ' m');
    const w = Math.abs(k.wind); text(mWind, w < 0.15 ? 'Windstill' : 'Wind ' + (k.wind < 0 ? '← ' : '') + comma(w) + (k.wind > 0 ? ' →' : ''));
    // Fenster, in dem der Ball ohne Wind zwischen die Stangen geht
    const half = Math.min(1, Math.atan((KICK.half - 0.15) / k.d) / KICK.maxAngle);
    mAim.zone.style.left = (50 - half * 50) + '%'; mAim.zone.style.width = half * 100 + '%';
    let need = 0.3; while (need < 0.95 && !reaches(need, k.d)) need += 0.01;
    mPow.zone.style.left = need * 100 + '%'; mPow.zone.style.width = Math.max(0, KICK.hard - need) * 100 + '%';
    mAim.pin.style.left = (50 + aim * 50) + '%'; mPow.pin.style.left = pow * 100 + '%'; mPow.track.style.setProperty('--fill', pow * 100 + '%');
    mAim.row.dataset.on = k.st === 0 ? '1' : '0'; mPow.row.dataset.on = k.st === 1 ? '1' : '0';
    text(mTip, !mine ? 'Der Gegner tritt' : k.st === 0 ? '1. Richtung stoppen (an den Wind denken)' : k.st === 1 ? '2. Kraft stoppen: grün reicht, rechts verzieht' : 'Der Ball fliegt');
  }
  // Reicht diese Kraft über die Latte?
  const reaches = (pow, d) => kickJudge({ pow, d, dev: 0, wind: 0, z0: 0 }) === 1;
  // Schilder der Passempfänger
  const tags = [0, 1, 2].map((k) => {
    const b = make('button', 'tag', document.body); b.type = 'button'; b.dataset.tag = String(k); b.hidden = true; b.style.setProperty('--c', TAG[k]);
    make('b', '', b).textContent = String(k + 1); make('small', '', b);
    const down = (e) => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } onTag(k, true); };
    const up = () => onTag(k, false);
    b.addEventListener('pointerdown', down); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, up);
    return b;
  });
  const chip = make('div', '', document.body); chip.id = 'chip'; chip.hidden = true;
  let roles = null;                                                                // die Anzeige baut die Hülle erst nach uns

  function setVisible(on) { if (!on) { panel.hidden = true; chip.hidden = true; meter.hidden = true; for (const t of tags) t.hidden = true; } }

  function update(s, me, view, ui) {
    const offense = s.off === me;
    // Karten
    const picking = s.ph === 'pick' && ui.playing;
    panel.hidden = !picking;
    if (picking) {
      build(offense ? 'play' : 'form', s);
      text(title, ui.locked ? 'Festgelegt. Gleich geht es los …' : offense ? (s.pat ? 'Tritt (1) oder Spielzug (2)?' : 'Wähle deinen Spielzug') : s.pat ? 'Zusatzversuch abwehren' : 'Wähle deine Aufstellung');
      timer.firstChild.style.width = Math.max(0, Math.min(100, (1 - s.pt / TIME.pick) * 100)) + '%';
      for (const b of list.children) { const on = Number(b.dataset.pick) === ui.sel; b.setAttribute('aria-pressed', String(on)); b.disabled = b.dataset.off === '1' || (ui.locked && !on); }
      go.disabled = ui.locked; text(go, ui.locked ? 'Festgelegt ✓' : 'Festlegen');
    }
    // Anzeigezeile
    const togo = s.line >= FIELD.goal - 0.1 ? 'Tor' : String(Math.max(1, Math.ceil(s.line - s.los - 0.01)));
    const quota = s.q || MATCH.drives, series = s.ot ? 'Verlängerung ' + s.ot : 'Serie ' + Math.max(1, Math.min(quota, s.drv[s.off] + (s.res && s.res.over && s.ph !== 'pick' ? 0 : 1))) + '/' + quota;
    if (!roles) roles = [0, 1].map((k) => make('small', 'role', document.getElementById('side' + k)));
    for (let k = 0; k < 2; k++) { text(roles[k], s.off === k ? 'ANGRIFF' : 'ABWEHR'); roles[k].dataset.off = s.off === k ? '1' : '0'; }
    // Statusfeld
    let info = '';
    if (ui.playing) {
      const rush = rushLeft(s);
      if (s.ph === 'pick' || s.ph === 'set') info = s.pat ? 'Zusatzversuch nach dem Touchdown' : s.down + '. Versuch · ' + (togo === 'Tor' ? 'bis zur Endzone' : 'noch ' + togo + ' m');
      else if (s.ph === 'live' && rush > 0) info = 'Rusher startet in ' + (Math.ceil(rush * 10) / 10).toFixed(1).replace('.', ',') + ' s';
      else if (s.ph === 'live' && canPass(s)) info = offense ? 'Rusher kommt! Wirf oder lauf' : 'Jetzt darf gestürmt werden';
      else if (s.ph === 'dead' && s.res && s.kick) info = s.kick.res === 1 ? (s.pat ? 'Extrapunkt: 1 Punkt' : 'Feldtor: 3 Punkte') : WHY[s.kick.res] + ': keine Punkte';
      else if (s.ph === 'dead' && s.res && s.res.type !== 'int') { const g = Math.round(s.res.gain); info = s.res.type === 'td' ? 'Touchdown: 6 Punkte' : s.res.type === 'two' ? 'Zusatzversuch gelungen: 2 Punkte' : s.res.type === 'notry' ? 'Zusatzversuch vergeben' : s.res.type === 'safety' ? 'Safety: 2 Punkte für die Abwehr' : g < 0 ? 'Raumverlust ' + -g + ' m' : 'Raumgewinn ' + g + ' m'; }
    }
    chip.hidden = !info; text(chip, info); chip.dataset.warn = s.ph === 'live' && canPass(s) && rushLeft(s) <= 0 ? '1' : '0';
    kickMeter(s, me, ui);
    // Schilder
    const showTags = ui.playing && offense && (s.ph === 'set' || (s.ph === 'live' && canPass(s)));
    const placed = [];
    for (let k = 0; k < 3; k++) {
      const t = tags[k]; if (!showTags) { t.hidden = true; continue; }
      const p = s.pl[targetsOf(s.ph === 'pick' ? 0 : s.call.o)[k]], q = view.project(p.x, 3.7, p.z); t.hidden = false;
      const w = t.offsetWidth || 56, h = t.offsetHeight || 52, I = ui.insets;
      let x = Math.max(4 + w / 2, Math.min(innerWidth - 4 - w / 2, q.x)), y = Math.max(I.top + h, Math.min(innerHeight - 8, q.y));
      for (const o of placed) if (Math.abs(o.x - x) < w + 2 && Math.abs(o.y - y) < h) { x = o.x + (x >= o.x ? w + 3 : -w - 3); x = Math.max(4 + w / 2, Math.min(innerWidth - 4 - w / 2, x)); if (Math.abs(o.x - x) < w) y = o.y - h - 2; }
      placed.push({ x, y }); t.style.transform = `translate(${Math.round(x - w / 2)}px, ${Math.round(y - h)}px)`;
      const open = s.ph === 'live' ? openClass(openness(s, k)) : -1;
      t.dataset.open = String(open); t.disabled = s.ph !== 'live';
      const holding = s.ph === 'live' && s.hold.k === k;
      t.classList.toggle('hold', holding); text(t.lastChild, holding ? (s.hold.t >= PASS.highAfter ? 'HOCH' : 'FLACH') : open < 0 ? '' : OPEN[open]);
    }
    return series;
  }
  return { update, setVisible, panel, chip, meter };
}

// Ausrufe zu den Ereignissen. Je wichtiger, desto eher gewinnt der Text, wenn mehrere gleichzeitig kommen
export function callout(e, s, me) {
  const good = (offGood) => ((s.off === me) === offGood ? 'good' : 'bad'), gain = s.res ? Math.round(s.res.gain) : 0, plus = (gain > 0 ? '+' : '') + gain;
  switch (e.type) {
    case 'td': return [9, 'TOUCHDOWN!', e.s === me ? 'good' : 'bad', 2200];
    case 'two': return [9, '+2 PUNKTE!', e.s === me ? 'good' : 'bad', 2000];
    case 'safety': return [9, 'SAFETY! +2', e.s === me ? 'good' : 'bad', 2200];
    case 'notry': return [8, 'KEINE PUNKTE', e.s === me ? 'bad' : 'good', 1600];
    case 'try': return [6, 'ZUSATZVERSUCH', 'role', 1500];
    case 'good': return [9, 'GUT! +' + e.k, e.s === me ? 'good' : 'bad', 2200];
    case 'wide': return [9, 'DANEBEN!', e.s === me ? 'bad' : 'good', 2000];
    case 'catch': return e.p ? [3, 'UMKÄMPFT GEFANGEN!', good(true), 1100] : null;
    case 'lostball': return [4, 'ABSPIEL VERLOREN', good(false), 1200];
    case 'tip': return [4, 'ABGEFÄLSCHT', good(false), 1100];
    case 'int': return [8, 'ABGEFANGEN!', good(false), 2000];
    case 'downs': return [7, 'BALLWECHSEL', e.s === me ? 'bad' : 'good', 1700];
    case 'sack': return [6, 'SACK!', e.s === me ? 'bad' : 'good', 1300];
    case 'first': return [5, 'ERSTER VERSUCH!', e.s === me ? 'good' : 'bad', 1400];
    case 'swat': return [4, 'ABGEWEHRT!', good(false), 1200];
    case 'drop': return [4, 'FALLEN GELASSEN', good(false), 1200];
    case 'incomplete': return [3, 'UNVOLLSTÄNDIG', good(false), 1200];
    case 'oob': return [3, 'IM AUS ' + plus, 'role', 1100];
    case 'timeout': return [3, 'PFIFF', 'role', 1100];
    case 'tackle': return [2, gain > 0 ? 'GESTOPPT ' + plus : gain < 0 ? 'ZURÜCK ' + plus : 'GESTOPPT', gain >= 4 ? good(true) : good(false), 1100];
    case 'shed': return [1, 'WEGGESTOSSEN!', good(true), 700];
    case 'drive': return [4, e.s === me ? 'DU GREIFST AN' : 'DU VERTEIDIGST', e.s === me ? 'role' : 'role keep', 1500];
    case 'overtime': return [10, 'VERLÄNGERUNG', 'role', 1800];
    case 'final': return s.yardWin ? [10, 'RAUMGEWINN ZÄHLT', 'role', 1800] : null;
    default: return null;
  }
}
