// Anzeige im Rennen: Platz, Runde, Zeit, Tacho, Energie, Minikarte, Meldungen.
import { fmtTime, clamp } from '../util.js';
import { ranking } from '../race.js';

export function createHud(root) {
  const box = document.createElement('div'); box.id = 'hud'; box.hidden = true;
  box.innerHTML = `
    <div id="info"><div class="cell"><small id="posLbl">Platz</small><b id="pos">1/1</b></div><div class="cell"><small id="lapLbl">Runde</small><b id="lap">1/3</b></div><div class="cell time"><small id="timeSub">Zeit</small><b id="time">0:00,00</b></div></div>
    <div id="mapBox"><canvas id="mini" width="220" height="220" aria-label="Minikarte"></canvas></div>
    <button id="btnPause" type="button" aria-label="Pause">II</button>
    <div id="target" hidden><small id="targetName"></small><span><i id="targetHp"></i></span><small id="targetDist"></small></div>
    <p id="msg" role="status" hidden></p>
    <p id="count" hidden></p>
    <div id="gauge"><div class="speed"><b id="kmh">0</b><small>km/h</small></div><div class="energy"><span><i id="energy"></i></span><small id="energyLbl">Energie</small></div></div>
    <div id="flash"></div>`;
  root.appendChild(box);
  const $ = (id) => box.querySelector('#' + id);
  const el = {}; for (const id of ['pos', 'posLbl', 'lap', 'lapLbl', 'time', 'timeSub', 'mini', 'target', 'targetName', 'targetHp', 'targetDist', 'msg', 'count', 'kmh', 'energy', 'energyLbl', 'gauge', 'flash']) el[id] = $(id);
  const ctx = el.mini.getContext('2d');
  let base = null, tf = null, msgT = 0, countT = 0, last = {};
  const set = (k, v) => { if (last[k] !== v) { last[k] = v; el[k].textContent = v; } };

  function prepareMap(track) {
    base = document.createElement('canvas'); base.width = base.height = 220;
    const g = base.getContext('2d');
    const b = track.arena ? { minX: -track.arena.r, maxX: track.arena.r, minZ: -track.arena.r, maxZ: track.arena.r } : track.bounds;
    const span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) + 40, k = 220 / span, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    // Karte von oben: Welt-x nach links, damit rechts auch rechts ist
    tf = (x, z) => [110 - (x - cx) * k, 110 - (z - cz) * k];
    g.lineJoin = g.lineCap = 'round';
    if (track.arena) {
      g.strokeStyle = track.theme.edge; g.lineWidth = 3; g.beginPath();
      const [mx, my] = tf(0, 0), r = track.arena.r * k;
      if (track.arena.shape === 'circle') g.arc(mx, my, r, 0, 7); else g.rect(mx - r, my - r, r * 2, r * 2);
      g.stroke();
      for (const [x, z, pr] of track.arena.pillars) { const [a, c] = tf(x, z); g.beginPath(); g.arc(a, c, pr * k, 0, 7); g.stroke(); }
      return;
    }
    const draw = (P, color, w) => { g.beginPath(); for (let i = 0; i <= (P.closed ? P.n : P.n - 1); i++) { const j = P.idx(i); if (P.loop[j] >= 0) continue; const [a, c] = tf(P.x[j], P.z[j]); i ? g.lineTo(a, c) : g.moveTo(a, c); } g.strokeStyle = color; g.lineWidth = w; g.stroke(); };
    for (const br of track.branches) { g.setLineDash([6, 5]); draw(br.path, '#ffd23c', 4); g.setLineDash([]); }
    draw(track.main, 'rgba(255,255,255,0.18)', 12); draw(track.main, track.theme.edge, 4);
    // Loopings als Ring auf der Bahn
    for (const l of track.loops) { const [a, c] = tf((l.ex + l.hx) / 2, (l.ez + l.hz) / 2); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(a, c, 8, 0, 7); g.stroke(); }
    const [sx, sy] = tf(track.main.x[0], track.main.z[0]); g.fillStyle = '#fff'; g.fillRect(sx - 6, sy - 3, 12, 6);
  }

  function drawMap(race) {
    ctx.clearRect(0, 0, 220, 220); ctx.drawImage(base, 0, 0);
    for (let i = race.cars.length - 1; i >= 0; i--) {
      const c = race.cars[i]; if (c.out) continue;
      const [x, y] = tf(c.x, c.z);
      if (i === 0) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 8.5, 0, 7); ctx.fill(); }
      ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(x, y, i === 0 ? 6 : 5.5, 0, 7); ctx.fill();
    }
  }

  return {
    show(on) { box.hidden = !on; },
    setRace(race) { prepareMap(race.track); last = {}; el.msg.hidden = true; el.count.hidden = true; msgT = countT = 0; el.target.hidden = race.mode !== 'chase'; if (race.mode === 'chase') el.targetName.textContent = race.cars[1].name; },
    message(text, seconds = 2) { el.msg.textContent = text; el.msg.hidden = false; msgT = seconds; },
    count(text, seconds = 0.8) { el.count.textContent = text; el.count.hidden = false; el.count.classList.remove('pop'); void el.count.offsetWidth; el.count.classList.add('pop'); countT = seconds; },
    flash(color) { el.flash.style.background = color; el.flash.classList.remove('go'); void el.flash.offsetWidth; el.flash.classList.add('go'); },
    update(race, dt) {
      if (msgT > 0) { msgT -= dt; if (msgT <= 0) el.msg.hidden = true; }
      if (countT > 0) { countT -= dt; if (countT <= 0) el.count.hidden = true; }
      const me = race.player, mode = race.mode, order = ranking(race), t = Math.max(0, me.finished ? me.time : race.t);
      if (mode === 'time') { set('posLbl', 'Gold'); set('pos', race.cfg.times ? fmtTime(race.cfg.times[0]) : '–'); }
      else if (mode === 'arena') { set('posLbl', 'Im Feld'); set('pos', race.cars.filter((c) => !c.out).length + '/' + race.cars.length); }
      else { set('posLbl', 'Platz'); set('pos', order.indexOf(me) + 1 + '/' + (mode === 'elim' ? race.cars.filter((c) => !c.out).length : race.cars.length)); }
      if (mode === 'elim') { set('lapLbl', 'Aus in'); set('lap', Math.max(0, Math.ceil(race.elimEvery - race.elimTimer)) + ' s'); }
      else if (mode === 'chase') { set('lapLbl', 'Rest'); set('lap', Math.max(0, Math.ceil(race.limit - t)) + ' s'); }
      else if (mode === 'arena') { set('lapLbl', 'Rest'); set('lap', Math.max(0, Math.ceil((race.limit || 120) - t)) + ' s'); }
      else { set('lapLbl', 'Runde'); set('lap', clamp(me.lap + 1, 1, race.laps) + '/' + race.laps); }
      set('time', fmtTime(t));
      set('timeSub', me.laps.length ? 'Beste Runde ' + fmtTime(Math.min(...me.laps)) : 'Zeit');
      set('kmh', String(Math.round(Math.abs(me.v) * 3.6)));
      el.energy.style.width = (me.energy / me.stats.energyMax) * 100 + '%';
      el.gauge.classList.toggle('boost', me.boosting || me.boostT > 0);
      el.gauge.classList.toggle('low', me.energy < 12);
      set('energyLbl', me.drift ? 'Drift lädt' : me.draft ? 'Windschatten' : me.trailOn && mode !== 'arena' ? 'Lichtspur aktiv' : 'Energie');
      if (mode === 'chase') { const tg = race.cars[1]; el.targetHp.style.width = clamp(tg.hp, 0, 100) + '%'; set('targetDist', Math.max(0, Math.round(tg.prog - me.prog)) + ' m voraus'); }
      drawMap(race);
    }
  };
}
