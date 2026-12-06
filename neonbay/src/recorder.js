// Aufnahme im Spiel: nimmt das Spielbild direkt vom Zeichenfläche-Element auf (ohne Bildschirmübertragung), mit Ton aus dem Spiel
// (und der Musik, falls der Musikspieler sie anbietet). Ergebnis: WebM-Datei zum Speichern. Dazu eine saubere Ansicht ohne Anzeigen
// (nützlich für Clips und für Streaming per OBS-Fensteraufnahme). Keine Dateien oder Daten verlassen das Gerät.

export const REC = {
  fps: 60,
  bitrate: 14_000_000,          // Bit pro Sekunde (Video); 14 Mbit/s reicht für 1080p60
  maxSeconds: 20 * 60,
  mimes: ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
};

export const pickMime = (supported = (m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) => REC.mimes.find((m) => { try { return supported(m); } catch (e) { return false; } }) || null;
export const fileName = (d = new Date()) => 'neonbay-' + [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('') + '-' + [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join('') + '.webm';
export const clock = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');

// deps: { canvas() -> HTMLCanvasElement, audio (createAudio-Objekt mit tap()), onChange(state), toast(text) }
export function createRecorder(deps) {
  let rc = null, rctx = null, mr = null, chunks = [], t0 = 0, timer = null, tapNode = null, dest = null, bytes = 0, last = null;
  const state = () => ({ on: !!mr, seconds: mr ? Math.round((performance.now() - t0) / 1000) : 0, bytes, mime: mr ? mr.mimeType : null, last });
  const notify = () => deps.onChange && deps.onChange(state());

  function support() {
    const canvas = deps.canvas();
    if (typeof MediaRecorder === 'undefined') return 'Dieser Browser kann nicht aufnehmen.';
    if (!canvas || !canvas.captureStream) return 'Das Spielbild lässt sich in diesem Browser nicht aufnehmen.';
    if (!pickMime()) return 'Kein passendes Videoformat im Browser.';
    return '';
  }
  function start(opts = {}) {
    if (mr) return { ok: false, text: 'Läuft schon.' };
    const why = support(); if (why) return { ok: false, text: why };
    // Das Spielbild wird nach jedem Zeichnen in eine 2D-Fläche kopiert und von dort aufgenommen. Das klappt in jedem Browser,
    // auch wenn die 3D-Fläche ihren Inhalt nach dem Zeigen verwirft.
    const canvas = deps.canvas(), mime = pickMime();
    rc = document.createElement('canvas'); rc.width = canvas.width; rc.height = canvas.height; rctx = rc.getContext('2d', { alpha: false });
    rctx.drawImage(canvas, 0, 0);
    const stream = rc.captureStream(opts.fps || REC.fps);
    try {   // Ton: Spielgeräusche und, wenn vorhanden, die Musik
      const tap = deps.audio && deps.audio.tap && deps.audio.tap();
      if (tap) { dest = tap.ctx.createMediaStreamDestination(); tap.node.connect(dest); tapNode = tap.node; for (const t of dest.stream.getAudioTracks()) stream.addTrack(t); }
      const music = typeof window !== 'undefined' && window.__musikStream && window.__musikStream();
      if (music) for (const t of music.getAudioTracks()) stream.addTrack(t);
    } catch (e) { /* ohne Ton weiter */ }
    chunks = []; bytes = 0;
    try { mr = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: opts.bitrate || REC.bitrate, audioBitsPerSecond: 160000 }); } catch (e) { mr = null; return { ok: false, text: 'Aufnahme konnte nicht starten.' }; }
    mr.ondataavailable = (e) => { if (e.data && e.data.size) { chunks.push(e.data); bytes += e.data.size; } };
    mr.onstop = () => {
      clearInterval(timer); timer = null;
      const blob = new Blob(chunks, { type: 'video/webm' }), secs = Math.round((performance.now() - t0) / 1000);
      chunks = []; try { if (tapNode && dest) tapNode.disconnect(dest); } catch (e) { /* ok */ } tapNode = dest = null; mr = null; rc = rctx = null;
      last = { blob, seconds: secs, name: fileName(), size: blob.size }; notify();
      if (blob.size && !opts.noDownload) save();
    };
    mr.start(1000); t0 = performance.now();
    timer = setInterval(() => { if ((performance.now() - t0) / 1000 > REC.maxSeconds) stop(); notify(); }, 1000);
    notify(); return { ok: true, text: 'Aufnahme läuft.' };
  }
  // Nach jedem gezeichneten Bild aufrufen: kopiert das Spielbild in die Aufnahmefläche
  function frame() {
    if (!mr || !rc) return;
    const c = deps.canvas(); if (!c || !c.width) return;
    if (rc.width !== c.width || rc.height !== c.height) { rc.width = c.width; rc.height = c.height; }
    rctx.drawImage(c, 0, 0);
  }
  function stop() { if (mr && mr.state !== 'inactive') { mr.stop(); return true; } return false; }
  function save() {
    if (!last || !last.blob.size) return false;
    const a = document.createElement('a'); a.href = URL.createObjectURL(last.blob); a.download = last.name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    deps.toast && deps.toast('Video gespeichert: ' + last.name + ' (' + clock(last.seconds) + ', ' + (last.size / 1048576).toFixed(1) + ' MB)');
    return true;
  }
  return { start, stop, save, frame, state, support, toggle: (o) => (mr ? (stop(), { ok: true, text: 'Aufnahme beendet.' }) : start(o)), isOn: () => !!mr };
}

// Saubere Ansicht: Anzeigen ausblenden (CSS-Klasse am Dokument), merkt sich die Wahl
export function createCleanMode(store) {
  let on = false;
  const apply = () => { document.documentElement.classList.toggle('clean', on); };
  return { get on() { return on; }, set(v) { on = !!v; apply(); try { store && store.set('clean', on ? '1' : '0'); } catch (e) { /* ok */ } return on; }, toggle() { return this.set(!on); } };
}
