/* Offline-Speicher. Die große Bibliothek (vendor/) kommt aus dem Speicher, alles andere zuerst aus dem Netz,
   damit Updates sofort ankommen; ohne Netz (oder nach 4 s) die gespeicherte Fassung.
   VERSION und SHELL werden von tools/update-sw.mjs geschrieben. */
const PREFIX = 'funkel-';
const VERSION = PREFIX + '2bb992d455';
const SHELL = ["./","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable.png","index.html","manifest.webmanifest","src/main.js","src/sim/foes.js","src/sim/levels/index.js","src/sim/levels/l1-lichtung.js","src/sim/levels/l2-pilzgrotte.js","src/sim/levels/l3-windwipfel.js","src/sim/sim.js","src/ui/audio.js","src/ui/auto.js","src/ui/controls.js","src/ui/gpu.js","src/ui/save.js","src/view/creatures.js","src/view/hero.js","src/view/themes.js","src/view/view.js","src/view/world.js","style.css","vendor/babylon.js"];
self.addEventListener('install', (e) => {
  // 'no-cache' fragt beim Server nach, lädt aber Unverändertes nicht doppelt
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith(PREFIX) && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
async function answer(r) {
  const c = await caches.open(VERSION);
  const hit = await c.match(r, { ignoreSearch: true });
  if (hit && new URL(r.url).pathname.includes('/vendor/')) return hit;
  const net = fetch(r).then((res) => { if (res.status === 200) c.put(r, res.clone()).catch(() => {}); return res; });
  if (hit) return Promise.race([net.catch(() => hit), new Promise((ok) => setTimeout(() => ok(hit), 4000))]);
  return net.catch(async () => (r.mode === 'navigate' && (await c.match('./'))) || Response.error());
}
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(answer(r));
});
