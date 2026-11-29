// Darstellung ohne Browser: baut alle Szenen wirklich auf (Geometrie, Kamera, Wege, Strahlprüfung), nur ohne Zeichnen.
// Ersetzt den Browser-Test nicht (keine Pixel, keine HTML-Leisten). Aufruf: node tests/view-test.mjs
import game from '../content/index.js';

// Gerade so viel Browser, wie die Kulissen brauchen
const ctx2d = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? () => ({ width: 10 }) : () => ({ addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) };
globalThis.window = { devicePixelRatio: 1 };
const { createStage } = await import('../src/view/stage.js');
const { props, itemModels } = await import('../src/view/props.js');
const { createFigure, GESTURE_NAMES } = await import('../src/view/figure.js');

let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? '  -> ' + JSON.stringify(x).slice(0, 900) : '')); } };
const missing = [];
for (const sc of Object.values(game.scenes)) { for (const [n] of sc.deco) if (!props[n]) missing.push(n); for (const o of Object.values(sc.objects)) if (o.prop && !props[o.prop]) missing.push(o.prop); }
for (const i of Object.values(game.items)) { if (!itemModels[i.icon]) missing.push('Symbol ' + i.icon); else itemModels[i.icon](); }
ok('Alle Requisiten und Gegenstandsmodelle vorhanden und baubar', missing.length === 0, missing);
for (const [id, look] of Object.entries(game.figures)) {
  const f = createFigure(look, id);
  for (const weapon of [null, 'stahl', 'holz']) { f.arm(weapon); for (const g of GESTURE_NAMES) { f.gesture(g); f.walking(g === 'zeigen' ? 2 : 0); for (let t = 0; t < 12; t++) f.update(0.1, false); } }
  let bad = 0; f.root.traverse((o) => { if (![...o.position.toArray(), o.rotation.x, o.rotation.y, o.rotation.z, ...o.scale.toArray()].every(Number.isFinite)) bad++; });
  if (bad) missing.push(id);
}
ok(`Alle Figuren mit allen ${GESTURE_NAMES.length} Gesten rechnen sauber`, missing.length === 0, missing);

const renderer = { setPixelRatio() {}, setSize() {}, render() {}, setClearColor() {}, clear() {}, info: { render: {} }, domElement: { toDataURL: () => '' } };
const FORMATS = [[1280, 720, 56, 90], [1920, 1080, 56, 90], [390, 844, 56, 96], [844, 390, 40, 60], [768, 1024, 56, 90], [360, 640, 56, 96]];
const state = { flags: {}, inv: ['kompass'] };
// Szenenstände, in denen sich die sichtbaren Dinge unterscheiden
const VARIANTS = { Teil1: {}, Fundsachen: { nuss_unten: true, schuppen_offen: true }, Teil2: { intro: true, ende_etappe1: true, kapitel2: true, schuppen_offen: true, notiz_genommen: true, nuss_unten: true, nuss_genommen: true, bein_genommen: true } };
const unreachable = [], badWalk = [], small = [], hidden = [];
for (const [w, h, top, bottom] of FORMATS) {
  globalThis.innerWidth = w; globalThis.innerHeight = h;
  const stage = createStage(null, game, { renderer });
  stage.bind(() => state);
  for (const [sid, sc] of Object.entries(game.scenes)) for (const [vname, flags] of Object.entries(VARIANTS)) {
    if (vname !== 'Teil2' && (sid === 'schmiede' || sid === 'kartenstube')) continue;
    state.flags = { ...flags };
    stage.load(sid, Object.keys(sc.spawns)[0]); stage.resize(w, h, top, bottom);
    for (let i = 0; i < 40; i++) stage.frame(0.1, true);
    stage.camera.updateMatrixWorld();
    const tag = `${w}x${h} ${sid} ${vname}`;
    for (const id of stage.objects()) {
      const r = stage.anchor(id); let found = false;
      const x0 = Math.min(r.x0, r.cx - 24), x1 = Math.max(r.x1, r.cx + 24), y0 = Math.min(r.y0, r.cy - 24), y1 = Math.max(r.y1, r.cy + 24);
      for (let i = 0; i <= 14 && !found; i++) for (let j = 0; j <= 14 && !found; j++) { const x = x0 + (x1 - x0) * i / 14, y = y0 + (y1 - y0) * j / 14; if (x > 1 && x < w - 1 && y > top + 2 && y < h - bottom - 2 && stage.pick(x, y) === id) found = true; }
      if (!found) unreachable.push(tag + ':' + id);
    }
    // Joris muss jeden Standpunkt erreichen, ohne durch ein Hindernis zu laufen
    const tall = w / h < 0.9, walk = tall && sc.portrait ? sc.portrait.walk : sc.walk;
    for (const id of [...stage.objects(), ...stage.objects().reverse()]) {
      const stand = stage.standOf(id); let done = null; stage.walkTo(stand[0], stand[1]).then((v) => { done = v; });
      let inside = 0;
      for (let i = 0; i < 400 && stage.walking; i++) { stage.frame(0.03, true); const p = stage.heroPos(); if ((walk.blocks || []).some(([a, b, c, d]) => p.x > a + 0.05 && p.x < b - 0.05 && p.z > c + 0.05 && p.z < d - 0.05)) inside++; }
      await Promise.resolve();
      const p = stage.heroPos();
      if (stage.walking || Math.hypot(p.x - stand[0], p.z - stand[1]) > 0.1 || inside) badWalk.push({ tag, id, inside, p, stand });
    }
    if (tall && w < 500) { for (let i = 0; i < 20; i++) stage.frame(0.1, true); const r = stage.anchor('joris'); if (r.h < (h > 700 ? 95 : 72)) small.push(tag + ':' + Math.round(r.h)); else if (vname === 'Teil2') console.log('    ' + tag + ': Joris ' + Math.round(r.h) + ' Pixel hoch'); }
  }
  // Säbelgefecht: beide Fechter im Bild
  state.flags = { ...VARIANTS.Teil2 };
  for (const [who, weapon] of [['graete', 'stahl'], ['fipsi', 'holz']]) {
    stage.load('hafen', 'weg'); const bar = Math.min(h * 0.45, 270); stage.resize(w, h, top + 34, bar);
    stage.duelStart(who, weapon);
    for (const phase of ['attack', 'riposte', 'attack', 'hit']) { stage.fence(phase); for (let i = 0; i < 60; i++) stage.frame(0.03, true); }
    for (const id of ['joris', who]) { const r = stage.anchor(id); const seen = r ? (Math.min(r.y1, h - bar) - Math.max(r.y0, 0)) / r.h : 0; if (!r || seen < 0.7 || r.cx < 0 || r.cx > w) hidden.push({ w, h, id, seen, r: r && [Math.round(r.cx), Math.round(r.y0), Math.round(r.y1)] }); }
    stage.duelEnd(true); for (let i = 0; i < 30; i++) stage.frame(0.05, false);
    if (stage.fencing) hidden.push('Gefecht endet nicht');
  }
}
ok('Jedes sichtbare Ding hat in sechs Formaten eine Klickfläche im freien Bereich', unreachable.length === 0, unreachable);
ok('Joris erreicht jeden Standpunkt und läuft nie durch Becken oder Tresen', badWalk.length === 0, badWalk.slice(0, 5));
ok('Hochformat: Figuren deutlich größer als in Etappe 1', small.length === 0, small);
ok('Im Säbelgefecht bleiben beide Fechter über den Antworten sichtbar', hidden.length === 0, hidden);
console.log(`\n${pass} bestanden, ${fail} fehlgeschlagen`);
process.exit(fail ? 1 : 0);
