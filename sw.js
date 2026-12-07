// Service worker: tiene in cache le immagini delle webcam per la durata di un
// "giro" di aggiornamento (30 minuti). La pagina aggiunge a ogni immagine il
// parametro _v = istante del giro: stesso giro → stesso URL → risposta dalla cache.
const CACHE = 'webcam-img-v1';
const MAX_AGE = 35 * 60 * 1000;   // un po' più del giro, poi le voci vengono eliminate

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.destination !== 'image') return;
  const v = Number(new URL(req.url).searchParams.get('_v'));
  if (!v) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    // le immagini di altri siti arrivano "opache" (status 0): si possono comunque salvare
    if (res.ok || res.type === 'opaque') {
      e.waitUntil(cache.put(req, res.clone()).then(prune).catch(() => {}));
    }
    return res;
  })());
});

let lastPrune = 0;
async function prune() {
  const now = Date.now();
  if (now - lastPrune < 60 * 1000) return;
  lastPrune = now;
  const cache = await caches.open(CACHE);
  for (const r of await cache.keys()) {
    const v = Number(new URL(r.url).searchParams.get('_v'));
    if (!v || now - v > MAX_AGE) await cache.delete(r);
  }
}
