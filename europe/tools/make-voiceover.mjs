// Sprecher für die Altstadt-Tour erzeugen: jede Gesprächszeile (design/altstadt-tour.json) wird mit einer eigenen KI-Stimme vertont.
// node tools/make-voiceover.mjs [--force]   ->  audio/vo/<de|en>/<station>-<n>.mp3  und "vo"-Kennung je Zeile in design/altstadt-tour.json
// Die Stimmen kommen über einen eigenen TTS-Proxy (OpenAI-Sprachsynthese, Schlüssel liegen serverseitig). Es gehen nur die Spieltexte raus.
import fs from 'node:fs'; import path from 'node:path';
const PROXY = process.env.VO_PROXY || 'https://glow-up-gemini.replit.app', MODEL = process.env.VO_MODEL || 'tts-1-hd', FORCE = process.argv.includes('--force');
const VOICES = { daniel: 'onyx', ingrid: 'shimmer', mia: 'nova', kenji: 'alloy', juergen: 'echo', sam: 'fable' };
// Aussprachehilfe für deutsche Namen in englischen Zeilen (nur für die Stimme, der angezeigte Text bleibt unverändert)
const PRON = { en: [[/Heinrich-Heine-Allee/g, 'Heinrich Heine Alleh'], [/Wehrhahn/g, 'Vair-hahn'], [/Köbes/g, 'Kur-bess']] };
const say = (lang, t) => (PRON[lang] || []).reduce((x, [a, b]) => x.replace(a, b), t);
const f = 'design/altstadt-tour.json', T = JSON.parse(fs.readFileSync(f, 'utf8'));
const jobs = [];
for (const s of T.stations) (s.talk || []).forEach((l, j) => { l.vo = s.id + '-' + j; for (const lang of ['de', 'en']) jobs.push({ id: l.vo, lang, who: l.who, text: l[lang] }); });
fs.writeFileSync(f, JSON.stringify(T, null, 1));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let made = 0, skipped = 0, failed = 0;
for (const j of jobs) {
  const out = path.join('audio/vo', j.lang, j.id + '.mp3'); fs.mkdirSync(path.dirname(out), { recursive: true });
  if (!FORCE && fs.existsSync(out) && fs.statSync(out).size > 2000) { skipped++; continue; }
  let ok = false;
  for (let t = 0; t < 5 && !ok; t++) {
    try {
      const r = await fetch(PROXY + '/api/audio/speech', { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': 'europe-edition-prototype/1.0' }, body: JSON.stringify({ model: MODEL, input: say(j.lang, j.text), voice: VOICES[j.who] || 'alloy', response_format: 'mp3' }) });
      if (r.status === 429) { await sleep(8000 * (t + 1)); continue; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const b = Buffer.from(await r.arrayBuffer()); if (b.length < 2000) throw new Error('zu klein'); fs.writeFileSync(out, b); ok = true; made++;
    } catch (e) { console.log('Fehler', j.id, j.lang, String(e).slice(0, 80)); await sleep(3000); }
  }
  if (!ok) failed++;
  await sleep(700);
}
console.log('fertig:', made, 'neu,', skipped, 'vorhanden,', failed, 'fehlgeschlagen, Zeilen', jobs.length / 2);
