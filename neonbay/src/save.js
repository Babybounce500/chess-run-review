// Spielstände: drei Plätze, Prüfen, Übernehmen alter Fassungen, Export und Import als Text.
// Ohne DOM; der Speicher wird übergeben (get/set/del). Alle Schlüssel beginnen mit „neonbay_“.
import { serialize, restore } from './sim.js';
import { CHAPTERS, chapterOf, nextMain, questById, currentArc, ARCS } from './story/engine.js';

export const SLOTS = 3;
export const slotKey = (n, city = 'neonbay') => city === 'neonbay'
  ? (n === 1 ? 'neonbay_save' : 'neonbay_save_' + n)
  : 'neonbay_city_' + city + '_save' + (n === 1 ? '' : '_' + n);
const PREFIX = 'NEONBAY1:';
const MAX = 60000;
const SHARED_KEY = (n) => 'neonbay_shared_progress_' + n;

export function checksum(text) { let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); }

// raw: { get(key) -> string|null, set(key, value) -> bool, del(key) }; wirft nie
export function createSaves(world, raw) {
  const city = world.city || 'neonbay';
  const key = (n) => slotKey(n, city);
  const slotSetting = city === 'neonbay' ? 'neonbay_slot' : 'neonbay_slot_' + city;
  const safe = {
    get(k) { try { const v = raw.get(k); return typeof v === 'string' ? v : null; } catch (e) { return null; } },
    set(k, v) { try { return raw.set(k, v) !== false; } catch (e) { return false; } },
    del(k) { try { raw.del(k); } catch (e) { /* gesperrt */ } }
  };
  const parse = (text) => { if (!text || text.length > MAX) return null; try { return JSON.parse(text); } catch (e) { return null; } };
  const revive = (data) => { try { return restore(world, data); } catch (e) { return null; } };
  const shared = (n) => {
    const value = parse(safe.get(SHARED_KEY(n)));
    return value && value.story && typeof value.story === 'object' ? value : null;
  };
  const applyShared = (data, progress) => {
    if (!data || typeof data !== 'object') return data;
    if (progress) {
      data.story = progress.story;
      if (Number.isInteger(progress.jobsStreak)) data.jobsStreak = progress.jobsStreak;
    }
    return data;
  };
  const sharedText = (state) => JSON.stringify({ story: state.story, jobsStreak: state.jobsStreak || 0 });
  let slot = Math.max(1, Math.min(SLOTS, parseInt(safe.get(slotSetting), 10) || 1));
  // Speichert überhaupt etwas? (privates Fenster, gesperrt, voll)
  const works = () => { const ok = safe.set('neonbay_probe', '1') && safe.get('neonbay_probe') === '1'; safe.del('neonbay_probe'); return ok; };

  const api = {
    works,
    hydrate(state, n = slot) {
      const progress = shared(n);
      if (!state || !progress) return state;
      return revive({ ...serialize(state), story: progress.story, jobsStreak: Number.isInteger(progress.jobsStreak) ? progress.jobsStreak : state.jobsStreak }) || state;
    },
    slot: () => slot,
    select(n) { if (n >= 1 && n <= SLOTS) { slot = n; safe.set(slotSetting, String(n)); } },
    // { state } oder { empty: true } oder { broken: true }
    load(n = slot) {
      const text = safe.get(key(n));
      if (text === null) return { empty: true };
      const data = parse(text), progress = shared(n), state = data && revive(applyShared(data, progress));
      if (state && !progress) safe.set(SHARED_KEY(n), sharedText(serialize(state)));
      return state ? { state, at: typeof data.at === 'number' ? data.at : 0, migrated: data.v === 1 } : { broken: true };
    },
    // Gibt false zurück, wenn der Speicher nicht schreibt; der alte Stand bleibt dann erhalten
    save(state, n = slot, at = Date.now()) {
      let text, progress; try { const data = serialize(state); text = JSON.stringify({ ...data, at }); progress = sharedText(data); } catch (e) { return false; }
      const progressKey = SHARED_KEY(n), oldSave = safe.get(key(n)), oldProgress = safe.get(progressKey);
      if (!safe.set(key(n), text) || safe.get(key(n)) !== text) return false;
      if (!safe.set(progressKey, progress) || safe.get(progressKey) !== progress) {
        if (oldSave === null) safe.del(key(n)); else safe.set(key(n), oldSave);
        if (oldProgress === null) safe.del(progressKey); else safe.set(progressKey, oldProgress);
        return false;
      }
      return true;
    },
    // Unlesbaren Stand beiseitelegen, bevor er überschrieben wird
    keepBroken(n = slot) { const t = safe.get(key(n)); if (t !== null) safe.set(city === 'neonbay' ? 'neonbay_defekt_' + n : 'neonbay_defekt_' + city + '_' + n, t.slice(0, MAX)); },
    remove(n = slot) { safe.del(key(n)); },
    info(n) {
      const r = api.load(n);
      if (!r.state) return { slot: n, empty: !!r.empty, broken: !!r.broken };
      const s = r.state.story, arc = currentArc(s) || ARCS[ARCS.length - 1], ch = chapterOf(s, arc.city), q = r.state.quest ? questById(r.state.quest.id) : nextMain(s, arc.city);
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
