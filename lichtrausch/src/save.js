// Speichern in localStorage (Präfix lightgrid_). Alles wird beim Laden geprüft; drei Plätze, Export und Import.
import { EVENTS, UPGRADES, MAX_LEVEL, COLORS } from './campaign.js';
import { TRACKS, timeKey } from './tracks.js';

export const PREFIX = 'lightgrid_';
export const SLOTS = 3;
const VERSION = 1;

export const freshProgress = () => ({ v: VERSION, medals: {}, credits: 0, upgrades: {}, color: 'cyan', times: {}, wins: 0, races: 0, finished: false, updated: 0 });
export const DEFAULT_SETTINGS = { quality: 'auto', autogas: true, shake: true, camera: 0, difficulty: 'normal' };

const num = (v, min, max, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// Nur bekannte Felder übernehmen. Unbrauchbare Daten ergeben null.
export function sanitize(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.v !== VERSION) return null;
  const out = freshProgress(), medals = obj(raw.medals), up = obj(raw.upgrades), times = obj(raw.times);
  for (const e of EVENTS) if (own(medals, e.id)) { const m = Math.round(num(medals[e.id], 0, 3)); if (m) out.medals[e.id] = m; }
  for (const u of UPGRADES) if (own(up, u.id)) { const l = Math.round(num(up[u.id], 0, MAX_LEVEL)); if (l) out.upgrades[u.id] = l; }
  for (const t of TRACKS) { const k = timeKey(t.id); if (own(times, k)) { const v = num(times[k], 5, 3600); if (v) out.times[k] = v; } }
  out.credits = Math.round(num(raw.credits, 0, 999999));
  out.color = COLORS.some((c) => c.id === raw.color) ? raw.color : 'cyan';
  out.wins = Math.round(num(raw.wins, 0, 1e6)); out.races = Math.round(num(raw.races, 0, 1e6));
  out.finished = raw.finished === true; out.updated = num(raw.updated, 0, 1e14);
  return out;
}

export function sanitizeSettings(raw) {
  const r = obj(raw);
  return { quality: ['auto', 'low', 'medium', 'high'].includes(r.quality) ? r.quality : 'auto', autogas: r.autogas !== false, shake: r.shake !== false, camera: Math.round(num(r.camera, 0, 2)), difficulty: ['leicht', 'normal', 'schwer'].includes(r.difficulty) ? r.difficulty : 'normal' };
}

export function validGhost(g) {
  return Array.isArray(g) && g.length > 10 && g.length <= 3000 && g.every((p) => Array.isArray(p) && p.length === 4 && p.every((v) => Number.isFinite(v) && Math.abs(v) < 1e6));
}

export function createStore(storage) {
  let st = storage;
  if (st === undefined) { try { st = globalThis.localStorage; } catch (e) { st = null; } }
  const memory = new Map();
  let broken = false;
  const get = (k) => { try { const v = st.getItem(PREFIX + k); return v === null && memory.has(k) ? memory.get(k) : v; } catch (e) { broken = true; return memory.get(k) ?? null; } };
  const set = (k, v) => { memory.set(k, v); try { st.setItem(PREFIX + k, v); return true; } catch (e) { broken = true; return false; } };
  const del = (k) => { memory.delete(k); try { st.removeItem(PREFIX + k); } catch (e) { broken = true; } };
  const json = (k) => { const v = get(k); if (typeof v !== 'string' || v.length > 400000) return null; try { return JSON.parse(v); } catch (e) { return null; } };
  const key = (n) => 'slot_' + n;
  const api = {
    get broken() { return broken; },
    active() { const n = Number(get('active')); return Number.isInteger(n) && n >= 1 && n <= SLOTS ? n : 1; },
    setActive(n) { if (n >= 1 && n <= SLOTS) set('active', String(n)); },
    // Zustand: 'empty' | 'ok' | 'damaged'
    slot(n) { const v = get(key(n)); if (v === null) return { state: 'empty', data: null }; const data = sanitize(json(key(n))); return data ? { state: 'ok', data } : { state: 'damaged', data: null }; },
    load(n = api.active()) {
      const s = api.slot(n);
      // Beschädigtes aufheben, statt es stillschweigend zu überschreiben
      if (s.state === 'damaged') { const v = get(key(n)); if (v) set('rettung_' + n, String(v).slice(0, 100000)); }
      return s.data || freshProgress();
    },
    save(progress, n = api.active()) { const data = sanitize({ ...progress, v: VERSION, updated: Date.now() }); if (!data) return false; return set(key(n), JSON.stringify(data)); },
    erase(n) { del(key(n)); },
    export(progress) { return JSON.stringify({ spiel: 'lichtrausch', v: VERSION, stand: sanitize(progress) }); },
    import(text) {
      if (typeof text !== 'string' || text.length > 100000) return null;
      try { const d = JSON.parse(text.trim()); return d && d.spiel === 'lichtrausch' ? sanitize(d.stand) : null; } catch (e) { return null; }
    },
    settings() { return sanitizeSettings(json('settings')); },
    saveSettings(s) { set('settings', JSON.stringify(sanitizeSettings(s))); },
    ghost(track) { const g = json('ghost_' + timeKey(track)); return g && validGhost(g.p) && Number.isFinite(g.time) ? g : null; },
    saveGhost(track, time, p) { if (validGhost(p)) set('ghost_' + timeKey(track), JSON.stringify({ time, p })); }
  };
  return api;
}
