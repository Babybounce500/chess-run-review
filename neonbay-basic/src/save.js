// Spielstände: drei Plätze, Prüfen, Übernehmen alter Fassungen, Export und Import als Text.
// Ohne DOM; der Speicher wird übergeben (get/set/del). Alle Schlüssel beginnen mit „nbbasic_“.
import { serialize, restore } from './sim.js';
import { CHAPTERS, chapterOf, nextMain, questById } from './story/engine.js';

export const SLOTS = 3;
export const slotKey = (n) => (n === 1 ? 'nbbasic_save' : 'nbbasic_save_' + n);   // Platz 1 = bisheriger Schlüssel
const PREFIX = 'NEONBAY1:';
const MAX = 60000;

export function checksum(text) { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); }

// raw: { get(key) -> string|null, set(key, value) -> bool, del(key) }; wirft nie
export function createSaves(world, raw) {
  const safe = {
    get(k) { try { const v = raw.get(k); return typeof v === 'string' ? v : null; } catch (e) { return null; } },
    set(k, v) { try { return raw.set(k, v) !== false; } catch (e) { return false; } },
    del(k) { try { raw.del(k); } catch (e) { /* gesperrt */ } }
  };
  const parse = (text) => { if (!text || text.length > MAX) return null; try { return JSON.parse(text); } catch (e) { return null; } };
  const revive = (data) => { try { return restore(world, data); } catch (e) { return null; } };
  let slot = Math.max(1, Math.min(SLOTS, parseInt(safe.get('nbbasic_slot'), 10) || 1));
  // Speichert überhaupt etwas? (privates Fenster, gesperrt, voll)
  const works = () => { const ok = safe.set('nbbasic_probe', '1') && safe.get('nbbasic_probe') === '1'; safe.del('nbbasic_probe'); return ok; };

  const api = {
    works,
    slot: () => slot,
    select(n) { if (n >= 1 && n <= SLOTS) { slot = n; safe.set('nbbasic_slot', String(n)); } },
    // { state } oder { empty: true } oder { broken: true }
    load(n = slot) {
      const text = safe.get(slotKey(n));
      if (text === null) return { empty: true };
      const data = parse(text), state = data && revive(data);
      return state ? { state, at: typeof data.at === 'number' ? data.at : 0, migrated: data.v === 1 } : { broken: true };
    },
    // Gibt false zurück, wenn der Speicher nicht schreibt; der alte Stand bleibt dann erhalten
    save(state, n = slot, at = Date.now()) {
      let text; try { text = JSON.stringify({ ...serialize(state), at }); } catch (e) { return false; }
      return safe.set(slotKey(n), text) && safe.get(slotKey(n)) === text;
    },
    // Unlesbaren Stand beiseitelegen, bevor er überschrieben wird
    keepBroken(n = slot) { const t = safe.get(slotKey(n)); if (t !== null) safe.set('nbbasic_defekt_' + n, t.slice(0, MAX)); },
    remove(n = slot) { safe.del(slotKey(n)); },
    info(n) {
      const r = api.load(n);
      if (!r.state) return { slot: n, empty: !!r.empty, broken: !!r.broken };
      const s = r.state.story, ch = chapterOf(s), q = r.state.quest ? questById(r.state.quest.id) : nextMain(s);
      return { slot: n, empty: false, broken: false, at: r.at, chapter: ch, chapterTitle: CHAPTERS[ch].title, mission: q ? (q.race ? 'Rennen ' : q.id[0] === 's' ? 'Nebenaufgabe ' : '') + q.no + ' ' + q.title : 'Geschichte abgeschlossen', trust: Math.round(s.trust), money: s.money, done: Object.keys(s.done).length };
    },
    exportText(n = slot) {
      const r = api.load(n); if (!r.state) return null;
      const body = JSON.stringify({ ...serialize(r.state), at: r.at || 0 });
      return PREFIX + checksum(body) + ':' + btoaUtf8(body);
    },
    // Prüft und schreibt in Platz n; Rückgabe { ok } oder { error: Text }
    importText(text, n = slot) {
      if (typeof text !== 'string') return { error: 'Kein Text.' };
      const t = text.replace(/\s+/g, '');
      if (!t.startsWith(PREFIX)) return { error: 'Das ist kein Neon-Bay-Spielstand.' };
      if (t.length > MAX * 2) return { error: 'Der Text ist viel zu lang.' };
      const rest = t.slice(PREFIX.length), cut = rest.indexOf(':');
      let body; try { body = atobUtf8(rest.slice(cut + 1)); } catch (e) { return { error: 'Der Text ist unvollständig.' }; }
      if (cut < 0 || checksum(body) !== rest.slice(0, cut)) return { error: 'Der Text ist unvollständig oder verändert.' };
      const data = parse(body), state = data && revive(data);
      if (!state) return { error: 'Der Spielstand lässt sich nicht lesen.' };
      return api.save(state, n, typeof data.at === 'number' ? data.at : Date.now()) ? { ok: true } : { error: 'Speichern nicht möglich: Der Gerätespeicher ist voll oder gesperrt.' };
    }
  };
  return api;
}
const btoaUtf8 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const atobUtf8 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));
