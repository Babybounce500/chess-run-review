// Automatische Qualität: misst in Fenstern von zwei Sekunden und wechselt die Stufe, ohne hin und her zu springen.
// Die Automatik geht höchstens bis Mittel; Hoch gibt es nur auf ausdrücklichen Wunsch im Menü
const ORDER = ['niedrig', 'mittel', 'hoch'], TOP = 1;
export function createAuto(change) {
  let at = 1, ceiling = TOP, time = 0, frames = 0, good = 0, wait = 1.5;
  return {
    level: () => ORDER[at],
    reset() { at = 1; ceiling = TOP; time = 0; frames = 0; good = 0; wait = 1.5; },
    // dt in Sekunden; Aussetzer (Tab gewechselt) zählen nicht
    frame(dt) {
      if (dt > 0.5) return;
      if (wait > 0) { wait -= dt; return; }
      time += dt; frames++;
      if (time < 2) return;
      const fps = frames / time; time = 0; frames = 0;
      if (fps < 48 && at > 0) { at--; ceiling = at; good = 0; wait = 1; change(ORDER[at]); }
      else if (fps >= 57.5 && at < ceiling) { if (++good >= 3) { at++; good = 0; wait = 1; change(ORDER[at]); } }
      else good = 0;
    }
  };
}
