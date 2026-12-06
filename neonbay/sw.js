/* Offline-Speicher. Netz zuerst, damit Updates sofort ankommen; ohne Netz (oder nach 4 s) die gespeicherte Fassung.
   VERSION und SHELL werden von tools/update-sw.mjs geschrieben. */
const PREFIX = 'neonbay-';
const VERSION = PREFIX + '7db29f364f';
const SHELL = ["./","icons/icon-192.png","icons/icon-512.png","index.html","manifest.webmanifest","src/camera.js","src/cities/index.js","src/cities/kronhafen.js","src/cities/neonbay.js","src/cities/sol-seco.js","src/citymesh.js","src/config.js","src/content/characters.js","src/content/donations.js","src/content/kronhafen.js","src/content/missions.js","src/content/outfits.js","src/content/races.js","src/content/shops.js","src/content/side.js","src/content/solseco.js","src/content/talk.js","src/crowd.js","src/dialog.js","src/economy.js","src/effects.js","src/environment.js","src/figure.js","src/geo.js","src/home/catalog.js","src/home/data.js","src/home/door.js","src/home/furniture.js","src/home/panel.js","src/home/room.js","src/home/scene.js","src/home/state.js","src/interact.js","src/jobs.js","src/kit/audio.js","src/kit/controls.js","src/kit/shell.js","src/life.js","src/main.js","src/marks.js","src/minimap.js","src/models.js","src/nav.js","src/peds.js","src/pins.js","src/places.js","src/player.js","src/recorder.js","src/rng.js","src/roadnet.js","src/save.js","src/shops.js","src/sim.js","src/story/actors.js","src/story/arcs.js","src/story/cars.js","src/story/engine.js","src/story/race.js","src/story/steps.js","src/story/validate.js","src/textures.js","src/traffic.js","src/ui/albumart.js","src/ui/albumpanel.js","src/ui/fullmap.js","src/ui/gameui.js","src/ui/panels.js","src/ui/portraits.js","src/ui/travel.js","src/vehiclemodels.js","src/vehicles.js","src/view.js","src/world.js","style.css","vendor/three.module.js"];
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
