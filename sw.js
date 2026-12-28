const CACHE_VERSION = 'jonojatra-v0.6.7';
const PREFIX = 'jonojatra-' + self.registration.scope + ':';
const CACHE_NAME = PREFIX + CACHE_VERSION + '-local-5';
const MAPS = ['./data/district-map.json', './data/dhaka.json'];
const PRECACHE_URLS = [
  './',
  './index.html',
  './offline.html',
  './LICENSE',
  './THIRD_PARTY_NOTICES.md',
  './docs/BUS-LICENSE.txt',
  './docs/MAP_SOURCES.md',
  './assets/fonts/OFL.txt',
  './PRIVACY.md',
  './manifest.webmanifest',
  './assets/css/styles.css',
  './assets/css/travel.css',
  './assets/js/compare.js',
  './assets/js/planning.js',
  './assets/js/planner-ux.js',
  './data/intercity/timetable.js',
  './assets/js/options.js',
  './assets/js/map-tiles.js',
  './assets/js/safety.js',
  './data/safety.js',
  './data/cities/local.js',
  './data/cities/roads.json',
  './data/dhaka-routes.json',
  './data/intercity/hubs.js',
  './data/intercity/routes.js',
  './assets/js/road-map.js',
  './data/intercity/roads.js',
  './data/intercity/road-detail.js',
  './data/intercity/rail.js',
  './data/cities/streets.js',
  './assets/js/app.js',
  './assets/js/navigation.js',
  './assets/js/trips.js',
  './assets/js/commute.js',
  './assets/js/connections.js',
  './assets/js/router.js',
  './assets/js/gps.js',
  './assets/js/metro.js',
  './data/metro-service.json',
  './data/future-rail.js',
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

// A failed map download must not disable the planner or cache a hosting error page.
async function storeMap(cache, path, response) {
  if (!response.ok) throw new Error('Map unavailable');
  const data = await response.clone().json();
  const valid = path === MAPS[0]
    ? (await (await cache.match('./data/locations.json')).json()).districts
        .every(({id}) => /^M[0-9M ,Z]+Z$/.test(data[id]))
    : data.tiles?.length && data.tiles.every(t => t.paths && Number.isFinite(t.a) && Number.isFinite(t.b)
        && Object.values(t.paths).every(d => /^M[-0-9M ,Z]+$/.test(d)))
      && Array.isArray(data.places) && Array.isArray(data.hubs);
  if (!valid) throw new Error('Invalid map');
  await cache.put(path, response);
}

async function prepareMaps(cache) {
  await Promise.allSettled(MAPS.map(async path => {
    if (!await cache.match(path)) {
      await storeMap(cache, path, await fetch(path, { cache: 'reload' }));
    }
  }));
}

async function installMaps(cache) {
  await prepareMaps(cache);
  // Never replace a working offline installation with an incomplete upgrade.
  const earlier = (await caches.keys()).filter(k => k.startsWith(PREFIX) && k !== CACHE_NAME);
  for (const path of MAPS) {
    if (await cache.match(path)) continue;
    for (const name of earlier) {
      if (await caches.match(path, {cacheName:name})) throw new Error('Map upgrade interrupted');
    }
  }
}

self.addEventListener('message', event => {
  if (event.data?.type === 'skip-waiting') {
    event.waitUntil(self.skipWaiting());
    return;
  }
  if (event.data?.type === 'get-version' && event.ports[0]) {
    event.ports[0].postMessage({ version: CACHE_VERSION, cacheName: CACHE_NAME });
    return;
  }
  if (event.data?.type !== 'map-status' || !event.ports[0]) return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (event.data.retry) await prepareMaps(cache);
    const ready = await Promise.all(MAPS.map(async path => !!await cache.match(path)));
    event.ports[0].postMessage(ready);
  })());
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => caches.open(CACHE_NAME))
      .then(installMaps)
      .then(() => {
        if (!self.registration.active) return self.skipWaiting();
      })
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
  if (url.href === new URL('./data/metro-service.json?refresh=1',self.registration.scope).href) return;
  // Keep code and bundled data on the same release until the worker updates.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      const path = MAPS.find(path => url.href === new URL(path, self.registration.scope).href);
      if (path) await storeMap(cache, path, response.clone()).catch(() => {});
      return response;
    } catch {
      if (request.mode === 'navigate') return (await cache.match('./index.html')) || cache.match('./offline.html');
      return new Response('Offline', {status:503});
    }
  })());
});
