// Aufnahme im Spiel: nimmt das Spielbild auf, das Video ist flüssig (Bildabstände), Ton-Spur vorhanden, saubere Ansicht. node tests/recorder-test.mjs
// Braucht ffprobe (Pfad über Umgebungsvariable FFPROBE, sonst Suche im PATH); ohne ffprobe wird nur Größe und Format geprüft.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import './nogpu.mjs';
import { harness } from './harness.mjs';
import { pickMime, fileName, clock } from '../src/recorder.js';

const T = await harness();
const { ok, sleep, until } = T;
ok('Dateiname mit Datum und Uhrzeit', /^neonbay-\d{8}-\d{6}\.webm$/.test(fileName(new Date(2026, 11, 6, 9, 5, 7))) && fileName(new Date(2026, 11, 6, 9, 5, 7)) === 'neonbay-20261206-090507.webm');
ok('Zeitanzeige mm:ss', clock(75) === '01:15' && clock(5) === '00:05');
ok('Formatwahl nimmt das erste unterstützte', pickMime((m) => m.includes('vp8')) === 'video/webm;codecs=vp8,opus' && pickMime(() => false) === null);

try {
  const p = await T.open({ width: 1280, height: 720 }, '?test&nosw&city=neonbay');
  await p.click('#btnPlay');
  await until(async () => p.evaluate(() => window.__game.sim().tick > 5), 15000, 'Spiel startet');
  await p.evaluate(() => { window.__test.state().quest = null; });
  ok('Aufnahme wird unterstützt', (await p.evaluate(() => window.__test.recorder.support())) === '');

  // Saubere Ansicht
  await p.keyboard.press('KeyH');
  ok('H blendet die Anzeigen aus', await p.evaluate(() => document.documentElement.classList.contains('clean') && getComputedStyle(document.getElementById('hud')).visibility === 'hidden'));
  await p.keyboard.press('KeyH');
  ok('H blendet sie wieder ein', await p.evaluate(() => !document.documentElement.classList.contains('clean') && getComputedStyle(document.getElementById('hud')).visibility !== 'hidden'));

  // Aufnahme von rund 5 Sekunden Fahrt
  await p.keyboard.down('KeyW');
  const r = await p.evaluate(() => window.__test.recorder.start({ noDownload: true }));
  ok('Aufnahme startet', r.ok, r);
  await sleep(300);
  ok('Anzeige „REC“ erscheint', await p.evaluate(() => !document.getElementById('recBadge').hidden && /REC/.test(document.getElementById('recBadge').textContent)));
  await sleep(5200);
  await p.evaluate(() => window.__test.recorder.stop());
  await p.keyboard.up('KeyW');
  const b64 = await until(async () => p.evaluate(async () => { const s = window.__test.recorder.state(); if (!s.last) return null; const buf = new Uint8Array(await s.last.blob.arrayBuffer()); let bin = ''; for (let i = 0; i < buf.length; i += 32768) bin += String.fromCharCode(...buf.subarray(i, i + 32768)); return btoa(bin); }), 15000, 'Video fertig');
  const SOFT = !!process.env.NOGPU, MINB = SOFT ? 20000 : 100000;   // Software-Zeichnen liefert nur wenige Bilder
  ok('Video liegt vor', !!b64 && b64.length > MINB, b64 && b64.length);
  const file = path.join(os.tmpdir(), 'neonbay-recorder-test.webm');
  fs.writeFileSync(file, Buffer.from(b64, 'base64'));
  ok('Video ist keine leere Datei', fs.statSync(file).size > MINB * 0.75, fs.statSync(file).size);

  let probe = process.env.FFPROBE || 'ffprobe';
  try {
    const out = JSON.parse(execFileSync(probe, ['-v', 'error', '-show_entries', 'frame=pts_time', '-select_streams', 'v:0', '-of', 'json', file], { maxBuffer: 1 << 26 }).toString());
    const ts = out.frames.map((f) => +f.pts_time).filter((x) => !Number.isNaN(x)).sort((a, b) => a - b);
    const gaps = ts.slice(1).map((v, i) => v - ts[i]), span = ts[ts.length - 1] - ts[0], fps = (ts.length - 1) / span, maxGap = Math.max(...gaps);
    const slow = gaps.filter((g) => g > 0.04).length / gaps.length;
    console.log(`    ${ts.length} Bilder in ${span.toFixed(2)} s = ${fps.toFixed(1)} Bilder/s, größte Lücke ${(maxGap * 1000).toFixed(0)} ms, Lücken über 40 ms: ${(slow * 100).toFixed(1)} %`);
    ok('Dauer rund 5 Sekunden', SOFT ? span > 1 : span > 4.3 && span < 6.5, span);
    if (process.env.NOGPU) console.log('    (Software-Zeichnen: Bildrate hier nicht aussagekräftig, nur Format und Inhalt)'); else { ok('mindestens 30 Bilder pro Sekunde', fps >= 30, fps); ok('flüssig: weniger als 5 % Lücken über 40 ms', slow < 0.05, slow); }
    ok('mindestens zwei Bilder insgesamt', ts.length >= 2, ts.length);
    const streams = execFileSync(probe, ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', file]).toString();
    ok('Tonspur vorhanden', /audio/.test(streams), streams);
  } catch (e) { console.log('    (ffprobe nicht verfügbar, Bildabstände nicht geprüft: ' + String(e.message).slice(0, 80) + ')'); }
  ok('keine Konsolenfehler', p.errors.length === 0, p.errors.slice(0, 3));
} finally { await T.done(); }
