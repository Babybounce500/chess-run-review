// Speicherstand im Browser (IndexedDB, ersatzweise localStorage). Ohne Speicher läuft das Spiel trotzdem.
const DB = 'eleven-dynasty', KEY = 'karriere';
function db() {
  return new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('save'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
const run = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('save', mode), req = fn(t.objectStore('save')); t.oncomplete = () => { d.close(); res(req.result); }; t.onerror = () => { d.close(); rej(t.error); }; }); };
export async function write(text) {
  try { await run('readwrite', (s) => s.put(text, KEY)); try { localStorage.removeItem(KEY); } catch (x) { /* ok */ } return true; }
  catch (e) { try { await run('readwrite', (s) => s.delete(KEY)); } catch (x) { /* ok */ } try { localStorage.setItem(KEY, text); return true; } catch (x) { return false; } }
}
export async function read() {
  try { const v = await run('readonly', (s) => s.get(KEY)); if (v) return v; } catch (e) { /* ersatzweise unten */ }
  try { return localStorage.getItem(KEY); } catch (e) { return null; }
}
export async function remove() { try { await run('readwrite', (s) => s.delete(KEY)); } catch (e) { /* ok */ } try { localStorage.removeItem(KEY); } catch (e) { /* ok */ } }
