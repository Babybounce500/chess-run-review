// Gesprächsablauf als reiner Zustand. Zeilen: ['wer', 'Text'] oder { choice: [{ text, trust, flag, value, then: [Zeilen] }] }
// Während eines Gesprächs steht die Welt.

export function openTalk(st, lines, end = null) {
  st.talk = { lines: lines.slice(), i: 0, end, picked: [] };
  return st.talk;
}
export const current = (st) => (st.talk ? st.talk.lines[st.talk.i] : null);
export const isChoice = (line) => !!line && !Array.isArray(line) && !!line.choice;

// Weiter (oder Antwort wählen). Gibt { done, end, picked } zurück bzw. null, wenn nichts passieren kann.
export function advanceTalk(st, choice, apply) {
  const t = st.talk; if (!t) return null;
  const line = t.lines[t.i];
  if (isChoice(line)) {
    const c = line.choice[choice]; if (!c) return null;
    t.picked.push(choice);
    if (apply) apply(c);
    t.lines.splice(t.i, 1, ...(c.reply ? [['juno', c.text], ...c.reply] : [['juno', c.text]]));
    // die gewählte Antwort wurde gerade angeklickt: direkt zur Erwiderung
    t.i++;
  } else t.i++;
  if (t.i < t.lines.length) return { done: false };
  st.talk = null;
  return { done: true, end: t.end, picked: t.picked };
}
// Alles bis zur nächsten Wahl (oder zum Ende) überspringen
export function skipTalk(st, apply) {
  const t = st.talk; if (!t) return null;
  while (t.i < t.lines.length && !isChoice(t.lines[t.i])) t.i++;
  if (t.i < t.lines.length) return { done: false };
  st.talk = null;
  return { done: true, end: t.end, picked: t.picked };
}
