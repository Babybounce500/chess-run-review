// Kleiner Webserver ohne Abhängigkeiten. Start: node server.js   Port: $PORT oder 5000
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };
// Nur diese Bereiche sind öffentlich
const PUBLIC = /^\/(index\.html|style\.css|sw\.js|manifest\.webmanifest|(src|vendor|icons)(\/[\w-][\w.-]*)+)$/;
const cache = new Map();   // Datei -> { stamp, etag, data, gz }

function load(file, done) {
  fs.stat(file, (e, st) => {
    if (e || !st.isFile()) return done(null);
    const stamp = st.mtimeMs + ':' + st.size, hit = cache.get(file);
    if (hit && hit.stamp === stamp) return done(hit);
    fs.readFile(file, (err, data) => {
      if (err) return done(null);
      const entry = { stamp, data, etag: '"' + crypto.createHash('sha1').update(data).digest('hex').slice(0, 16) + '"', gz: /\.png$/.test(file) ? null : zlib.gzipSync(data) };
      cache.set(file, entry); done(entry);
    });
  });
}

export const server = http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); return res.end(); }
  if (p === '/healthz') return res.end('ok');
  if (p === '/') p = '/index.html';
  const miss = () => { res.writeHead(404); res.end('nicht gefunden'); };
  if ((req.method !== 'GET' && req.method !== 'HEAD') || !PUBLIC.test(p) || p.includes('..')) return miss();
  load(path.join(ROOT, p), (f) => {
    if (!f) return miss();
    const head = { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', ETag: f.etag, Vary: 'Accept-Encoding' };
    if (req.headers['if-none-match'] === f.etag) { res.writeHead(304, head); return res.end(); }
    const zip = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    if (zip) head['Content-Encoding'] = 'gzip';
    const body = zip ? f.gz : f.data;
    head['Content-Length'] = body.length;
    res.writeHead(200, head);
    res.end(req.method === 'HEAD' ? undefined : body);
  });
});
if (process.argv[1] === fileURLToPath(import.meta.url)) { const port = Number(process.env.PORT) || 5000; server.listen(port, '0.0.0.0', () => console.log('Spiel läuft auf http://localhost:' + port)); }
