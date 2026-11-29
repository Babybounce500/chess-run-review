/* Offline-Speicher. Netz zuerst, damit Updates sofort ankommen; ohne Netz (oder nach 4 s) die gespeicherte Fassung.
   VERSION und SHELL werden von tools/update-sw.mjs geschrieben. */
const PREFIX = 'brise-';
const VERSION = PREFIX + 'fbda8cc466';
const SHELL = ["./","content/abfahrt.js","content/dialogs.js","content/duels.js","content/figures.js","content/index.js","content/items.js","content/kurz.js","content/scenes/hafen.js","content/scenes/kartenstube.js","content/scenes/schmiede.js","content/scenes/taverne.js","icons/icon-192.png","icons/icon-512.png","index.html","manifest.webmanifest","src/main.js","src/sim/engine.js","src/sim/save.js","src/sound.js","src/ui/input.js","src/ui/ui.js","src/view/figure.js","src/view/geo.js","src/view/props.js","src/view/stage.js","style.css","vendor/three.module.js"];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith(PREFIX) && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
async function answer(r) {
  const c = await caches.open(VERSION);
  const hit = await c.match(r, { ignoreSearch: true });
  const net = fetch(r).then((res) => { if (res.status === 200) c.put(r, res.clone()).catch(() => {}); return res; });
  if (hit) return Promise.race([net.catch(() => hit), new Promise((ok) => setTimeout(() => ok(hit), 4000))]);
  return net.catch(async () => (r.mode === 'navigate' && (await c.match('./'))) || Response.error());
}
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(answer(r));
});
