// Elfmeterschießen im Käfig: öffnet das eingebettete Spiel aus cage/ bildschirmfüllend und meldet das Ergebnis zurück.
let open = null;

export const cageActive = () => !!open;

// Liefert { goals: [ich, gegner], won } oder null, wenn abgebrochen wurde
export function openCage({ names, level = 'normal', sound = true, params = {} }) {
  if (open) return open.promise;
  const box = document.createElement('div'); box.id = 'cage';
  const frame = document.createElement('iframe');
  frame.title = 'Elfmeterschießen'; frame.setAttribute('allow', 'autoplay; gamepad; fullscreen');
  const q = new URLSearchParams({ embed: '1', n0: names[0], n1: names[1], level, sound: sound ? '1' : '0', ...params });
  frame.src = 'cage/index.html?' + q;
  box.appendChild(frame);
  const before = document.activeElement;
  let done;
  const promise = new Promise((resolve) => { done = resolve; });
  const close = (result) => {
    removeEventListener('message', onMessage); box.remove(); open = null;
    if (before && before.focus) before.focus();
    done(result);
  };
  const goal = (n) => Number.isInteger(n) && n >= 0 && n < 1000;
  function onMessage(e) {
    if (e.origin !== location.origin || e.source !== frame.contentWindow || !e.data) return;
    if (e.data.type === 'cage-quit') close(null);
    else if (e.data.type === 'cage-end' && Array.isArray(e.data.goals) && e.data.goals.length === 2 && e.data.goals.every(goal)) close({ goals: e.data.goals.slice(), won: e.data.goals[0] > e.data.goals[1] });
  }
  addEventListener('message', onMessage);
  frame.addEventListener('load', () => { try { frame.contentWindow.focus(); } catch (e) { /* ok */ } });
  open = { promise };
  document.body.appendChild(box);
  return promise;
}
