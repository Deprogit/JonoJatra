const CACHE_VERSION = 'jonojatra-v0.6.1';
const PREFIX = 'jonojatra-' + self.registration.scope + ':';
const CACHE_NAME = PREFIX + CACHE_VERSION + '-local';
const PRECACHE_URLS = [
  './',
  './index.html',
  './offline.html',
  './THIRD_PARTY_NOTICES.md',
  './PRIVACY.md',
  './manifest.webmanifest',
  './assets/css/styles.css',
  './assets/js/app.js',
  './assets/js/navigation.js',
  './assets/js/trips.js',
  './assets/js/router.js',
  './data/bus-network.json',
  './assets/css/transit.css',
  './assets/icons/transit.svg',
  './assets/fonts/bengali.woff2',
  './assets/css/explore.css',
  './assets/js/explore.js',
  './assets/js/journey.js',
  './assets/js/data-engine.js',
  './assets/js/storage.js',
  './assets/js/ux-helpers.js',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/apple-touch-icon.png',
  './data/locations.json',
  './data/modes.json',
  './data/transport-records.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => caches.open(CACHE_NAME))
      .then(cache => Promise.allSettled(['./data/district-map.json','./data/dhaka.json'].map(url=>cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(PREFIX) && key !== CACHE_NAME)
            .map((staleKey) => caches.delete(staleKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (!url.href.startsWith(self.registration.scope)) return;
  // Keep code and bundled data on the same release until the worker updates.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok && ['./data/district-map.json','./data/dhaka.json'].some(path=>url.href===new URL(path,self.registration.scope).href)) {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    } catch {
      if (request.mode === 'navigate') return (await cache.match('./index.html')) || cache.match('./offline.html');
      return new Response('Offline', {status:503});
    }
  })());
});
