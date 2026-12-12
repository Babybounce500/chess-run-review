// Rheinfunk-Menü: Start, Pause (Esc), Tafeln für Aufträge und Hilfe. Aufbau und Bedienung wie die Hülle von Neon Bay
// (kit/shell.js: sheet, card, primary/ghost, menu2, Panel mit Zurück, „Neu beginnen“ mit Rückfrage), Farben in Rheinfunk-Gold.
import { CHARS } from './content.js';
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const CSS = `
#rfm .sheet{position:fixed;inset:0;z-index:70;display:flex;overflow:auto;padding:12px;background:linear-gradient(180deg,rgba(20,14,6,.25),rgba(20,14,6,.7));font:15px/1.4 system-ui,sans-serif;color:#f5ecd8}
#rfm .sheet.dim{background:rgba(20,14,6,.6)}
#rfm .card{margin:auto;width:min(420px,100%);display:flex;flex-direction:column;gap:10px;padding:22px;border-radius:22px;background:rgba(34,26,14,.94);border:1px solid rgba(255,214,120,.25);box-shadow:0 24px 70px rgba(0,0,0,.5)}
#rfm .card.wide{width:min(640px,100%)}
#rfm h1{margin:0 0 2px;font:900 2.7rem/1 system-ui;letter-spacing:.06em;text-align:center}
#rfm h1 span{color:#ffc83a;text-shadow:0 0 22px rgba(255,200,58,.55)}#rfm h1 em{font-style:normal;color:#f5ecd8}
#rfm h2{margin:0;font-size:1.3rem;color:#ffc83a}
#rfm .sub{margin:0 0 6px;text-align:center;color:#d8c9a6}
#rfm button{font:700 1rem system-ui;padding:11px 14px;border-radius:14px;border:1.5px solid rgba(255,214,120,.4);background:rgba(255,255,255,.06);color:#f5ecd8;cursor:pointer}
#rfm button:hover,#rfm button:focus-visible{border-color:#ffc83a;outline:none}
#rfm button.primary{background:linear-gradient(135deg,#ffc83a,#e0703a);border-color:transparent;color:#2a1606;font-size:1.1rem}
#rfm button.ghost{background:transparent}
#rfm .menu2{display:grid;grid-template-columns:1fr 1fr;gap:6px}#rfm .menu2 button{padding:8px 4px;font-size:.9rem}
#rfm .note{margin:0;color:#b8a984;font-size:.8rem;text-align:center}
#rfm details summary{cursor:pointer;color:#d8c9a6}#rfm .help{font-size:.88rem;color:#e8dcc0;margin-top:6px}
#rfm .head{display:flex;align-items:center;justify-content:space-between;gap:10px}
#rfm .body{display:flex;flex-direction:column;gap:8px}#rfm .body h3{margin:8px 0 0;font-size:1rem;color:#ffc83a}
#rfm-pause{position:fixed;right:16px;top:268px;z-index:35;width:44px;height:44px;border-radius:50%;border:1.5px solid rgba(255,214,120,.5);background:rgba(34,26,14,.85);color:#ffc83a;font:700 18px system-ui;cursor:pointer}
@media (max-width:700px),(max-height:500px){#rfm-pause{top:226px;right:12px}}@media (max-height:500px){#rfm-pause{top:92px;right:calc(128px + env(safe-area-inset-right,0px))}}#rfm .card{box-sizing:border-box;max-height:100%;min-height:0;overflow:auto}#rfm .card>*{flex-shrink:0}
#rfm .row{display:flex;justify-content:space-between;gap:10px;padding:8px 12px;border-radius:12px;background:rgba(255,255,255,.05)}#rfm .row.done{opacity:.6}#rfm .rfm-guide{border:0;border-radius:8px;padding:3px 9px;background:#c9a227;color:#1b1608;font:700 12px system-ui;cursor:pointer}
#rfm .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;text-align:center}#rfm .stats b{display:block;font-size:1.3rem;color:#ffc83a}
`;
const HELP = '<b>W A S D</b> fahren und laufen · <b>E</b> aussteigen, einsteigen, reden · <b>Shift</b> rennen · <b>Leertaste</b> springen · <b>F</b> Funkauftrag annehmen · <b>J</b> Kladde · <b>N</b> Navi (wenn erlaubt) · <b>G</b> Garage · <b>L</b> Verkehr und Passanten · <b>T</b> Tageszeit · Maus ziehen: umsehen · <b>Esc</b> Pause';
const TITLES = { 'm1-zentrale': 'Zentrale Bilk', 'm2-ortskunde': 'Ortskunde, Jung!', 'm3-rallye': 'Radschläger-Rallye' };

export function createMenu({ game, life, dn, toggleGarage }) {
  document.head.append(el('<style>' + CSS + '</style>'));
  const root = el('<div id="rfm"></div>'); document.body.append(root);
  let screen = 'menu', panel = null;
  const hasSave = () => { const S = game.S; return S.intro || S.done.length > 0 || S.euro > 0; };
  let render = function () {
    root.textContent = '';
    if (panel) return root.append(panel());
    if (screen === 'menu') {
      const saved = hasSave(), c = el(`<section class="sheet"><div class="card">
        <h1><span>RHEIN</span><em>FUNK</em></h1><p class="sub">Düsseldorf, echte Straßen. Daniel fährt für die letzte Funkzentrale der Stadt.</p>
        <button id="rfm-play" class="primary">${saved ? 'Weiterspielen' : 'Losfahren'}</button>
        ${saved ? '<button id="rfm-new" class="ghost">Neu beginnen</button>' : ''}
        <div class="menu2"><button id="rfm-tasks">Aufträge</button><button id="rfm-free">Freie Fahrt</button></div>
        <details><summary>So wird gespielt</summary><div class="help">${HELP}</div></details>
        <p class="note">Der Spielstand bleibt nur auf diesem Gerät.</p></div></section>`);
      root.append(c);
      c.querySelector('#rfm-play').onclick = play;
      const nb = c.querySelector('#rfm-new'); if (nb) nb.onclick = () => { if (nb.dataset.sure) { game.reset(); play(); } else { nb.dataset.sure = '1'; nb.textContent = 'Spielstand wirklich löschen?'; } };
      c.querySelector('#rfm-tasks').onclick = () => openPanel(tasks);
      c.querySelector('#rfm-free').onclick = () => { location.href = '?city=duesseldorf'; };
    } else if (screen === 'pause') {
      const c = el(`<section class="sheet dim"><div class="card"><h2>Pause</h2>
        <button id="rfm-resume" class="primary">Weiter</button>
        <div class="menu2"><button id="rfm-tasks">Aufträge</button><button id="rfm-kladde">Kladde</button><button id="rfm-garage">Garage</button><button id="rfm-time">Tageszeit</button><button id="rfm-life">Stadtleben: ${life && life.on() ? 'an' : 'aus'}</button><button id="rfm-back">Zurück zum Auto</button>${game.job() ? '<button id="rfm-cancel">Fahrt abbrechen</button>' : ''}</div>
        <details><summary>Steuerung</summary><div class="help">${HELP}</div></details>
        <button id="rfm-quit" class="ghost">Ins Menü</button></div></section>`);
      root.append(c);
      c.querySelector('#rfm-resume').onclick = resume;
      c.querySelector('#rfm-tasks').onclick = () => openPanel(tasks);
      c.querySelector('#rfm-kladde').onclick = () => { resume(); game.kladde(); };
      c.querySelector('#rfm-garage').onclick = () => { resume(); toggleGarage(true); };
      c.querySelector('#rfm-time').onclick = () => { const h = (Math.round(dn.st.hours || 12) + 6) % 24; dn.set(h, false); render(); };
      c.querySelector('#rfm-life').onclick = () => { if (life) life.setOn(!life.on()); render(); };
      c.querySelector('#rfm-back').onclick = () => { resume(); game.toCar(); };
      const cx = c.querySelector('#rfm-cancel'); if (cx) cx.onclick = () => { game.cancelJob(); resume(); };
      c.querySelector('#rfm-quit').onclick = () => { screen = 'menu'; render(); };
    }
  };
  function tasks() {
    const S = game.S, st = game.state(), c = el(`<section class="sheet dim"><div class="card wide"><div class="head"><h2>Aufträge</h2><button id="rfm-close">Zurück</button></div><div class="body"></div></div></section>`), b = c.querySelector('.body');
    b.append(el(`<div class="stats"><div><b>${S.euro} €</b>Kasse</div><div><b>${st.kladde}</b>Straßen</div><div><b>${S.stamps.length}</b>Stempel</div><div><b>${S.jobs || 0}</b>Fahrten</div></div>`));
    b.append(el('<h3>Geschichte</h3>'));
    for (const [id, t] of Object.entries(TITLES)) { const done = S.done.includes(id), cur = st.mission === id; b.append(el(`<div class="row${done ? ' done' : ''}"><span>${CHARS.trude.icon} ${t}</span><span>${done ? '✔ erledigt' : cur ? '▶ läuft' : (id === 'm1-zentrale' || S.done.includes(Object.keys(TITLES)[Object.keys(TITLES).indexOf(id) - 1])) ? 'offen' : '🔒'}</span></div>`)); }
    b.append(el('<h3>Nebenaufträge</h3>'));
    for (const q of game.sides()) { const r = el(`<div class="row${q.done ? ' done' : ''}"><span>${CHARS[q.giver].icon} ${q.title} <small style="opacity:.7">· ${CHARS[q.giver].name}</small></span><span>${q.done ? '✔ erledigt' : q.running ? '▶ läuft' : q.open ? '<button class="rfm-guide" data-id="' + q.id + '">📍 Hinführen</button>' : '🔒'}</span></div>`); b.append(r); }
    b.querySelectorAll('.rfm-guide').forEach((x) => (x.onclick = () => { game.guide(x.dataset.id); resume(); }));
    b.append(el('<h3>Funk</h3>'));
    b.append(el(`<div class="row"><span>📻 Funkaufträge</span><span>${S.unlock.includes('funk') ? 'frei – Taxi, Kurier, Eilfahrt, Stadtrundfahrt · Taste F, wenn der Funk ruft' : '🔒 nach „Zentrale Bilk“'}</span></div>`));
    c.querySelector('#rfm-close').onclick = closePanel; return c;
  }
  function openPanel(fn) { panel = fn; render(); }
  function closePanel() { if (!panel) return false; panel = null; render(); return true; }
  function play() { screen = 'play'; panel = null; render(); game.start(); }
  function resume() { screen = 'play'; panel = null; render(); }
  addEventListener('keydown', (e) => {
    const gar = document.getElementById('garage'), cmap = document.getElementById('citymap'); if (e.key !== 'Escape' || game.card() || (gar && !gar.hidden) || (cmap && !cmap.hidden) || (document.activeElement && document.activeElement.tagName === 'INPUT')) return;
    if (closePanel()) return; if (screen === 'play') { screen = 'pause'; render(); } else if (screen === 'pause') resume();
  });
  const pb = el('<button id="rfm-pause" title="Pause (Esc)">⏸</button>'); document.body.append(pb);
  pb.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (screen === 'play' && !game.card()) { screen = 'pause'; render(); } });
  const _render = render; render = () => { _render(); pb.hidden = screen !== 'play'; };
  render();
  return { screen: () => screen, paused: () => screen !== 'play', play, resume, render };
}
