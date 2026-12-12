// Handy-Steuerung wie in Neon Bay: links ein schwebender Lenk-Schieber (analog, in der Mitte feinfühlig),
// rechts GAS, BREMSE und DRIFT. Zu Fuß wird der Schieber zum runden Steuerknüppel, im Hubschrauber heißen die Knöpfe HOCH/TIEF.
// createTouch(keys, { onCam }) -> { x, y, gas, brake, sink, setMode('car'|'foot'|'fly'), clear() }
export function createTouch(keys, { onCam }) {
  const $ = (id) => document.getElementById(id);
  const root = $('touch'), zone = $('stickZone'), base = $('stick'), knob = base.querySelector('i');
  const T = { x: 0, y: 0, gas: false, brake: false, sink: false };
  let mode = '', id = null, origin = null;

  // ---------- Lenk-Schieber / Steuerknüppel ----------
  const rest = () => { id = null; origin = null; T.x = T.y = 0; knob.style.transform = ''; base.classList.remove('on'); base.style.left = base.style.top = ''; };
  function move(e) {
    const reach = Math.max(62, base.offsetWidth * 0.42), travel = mode === 'foot' ? reach : Math.max(30, (base.offsetWidth - knob.offsetWidth) / 2);
    let dx = e.clientX - origin.x, dy = mode === 'foot' ? e.clientY - origin.y : 0;
    const l = Math.hypot(dx, dy); if (l > reach) { dx *= reach / l; dy *= reach / l; }
    const n = Math.hypot(dx, dy) / reach, dead = 0.1, k = n < dead ? 0 : (n - dead) / (1 - dead);
    T.x = n ? (dx / reach / n) * k : 0; T.y = n ? (dy / reach / n) * k : 0;
    knob.style.transform = `translate(${(dx / reach) * travel}px, ${(dy / reach) * travel}px)`;
  }
  zone.addEventListener('pointerdown', (e) => {
    if (id !== null) return; e.preventDefault(); id = e.pointerId; try { zone.setPointerCapture(id); } catch (x) { /* ok */ }
    // Schieber erscheint unter dem Daumen, bleibt aber ganz im Bild
    const z = zone.getBoundingClientRect(), hw = base.offsetWidth / 2, hh = base.offsetHeight / 2;
    const cx = Math.min(z.right - hw, Math.max(z.left + hw, e.clientX)), cy = Math.min(z.bottom - hh, Math.max(z.top + hh, e.clientY));
    base.style.left = cx - hw - z.left + 'px'; base.style.top = cy - hh - z.top + 'px'; base.classList.add('on'); origin = { x: cx, y: cy }; move(e);
  });
  zone.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(t, (e) => { if (e.pointerId === id) rest(); });

  // ---------- Haltetasten ---------- (DRIFT/SPRUNG/HOCH läuft über die Leertaste, damit Auto, Figur und Hubschrauber sie gleich verstehen)
  const holds = [];
  function hold(btn, set) {
    let pid = null;
    const off = (e) => { if (pid === null || (e && e.pointerId !== pid)) return; pid = null; btn.classList.remove('on'); set(false); };
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); pid = e.pointerId; try { btn.setPointerCapture(pid); } catch (x) { /* ok */ } btn.classList.add('on'); set(true); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(t, off);
    holds.push(() => off());
  }
  hold($('gas'), (v) => (T.gas = v));
  hold($('brake'), (v) => (T.brake = v));
  hold($('hand'), (v) => (v ? keys.add('Space') : keys.delete('Space')));
  hold($('sink'), (v) => (T.sink = v));
  $('cam').addEventListener('pointerdown', (e) => { e.preventDefault(); onCam(); });   // pointerdown: geht auch, während der andere Daumen lenkt

  const clear = () => { rest(); for (const f of holds) f(); };
  addEventListener('blur', clear); document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  for (const el of [root, $('gl')]) el.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- Vollbild und Bildschirm wachhalten ----------
  const full = $('full'), doc = document.documentElement;
  if (!doc.requestFullscreen) full.hidden = true;   // iPhone-Safari kann das nicht
  full.addEventListener('click', () => { const p = document.fullscreenElement ? document.exitFullscreen() : doc.requestFullscreen({ navigationUI: 'hide' }); if (p) p.catch(() => {}); });
  let lock = null;
  const awake = async () => { if (lock || !navigator.wakeLock || document.hidden) return; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => (lock = null)); } catch (e) { /* Akkusparmodus */ } };
  addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') awake(); }, true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) awake(); });

  const LABEL = { car: { gas: 'GAS', brake: 'BREMSE', hand: 'DRIFT' }, fly: { gas: 'VOR', brake: 'ZURÜCK', hand: 'HOCH' }, foot: { hand: 'SPRUNG' } };
  T.setMode = (m) => {
    if (m === mode) return; clear(); mode = m; root.dataset.mode = m;
    for (const [k, v] of Object.entries(LABEL[m])) $(k).textContent = v;
  };
  T.clear = clear;
  T.setMode('car');
  return T;
}
