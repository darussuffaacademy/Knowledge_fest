const BUILD_ID = 'mxbkzw3q';
const CACHE_NAME = 'amazio-fest-2026-' + BUILD_ID;

const PRECACHE_ASSETS = [
  '/manifest.json',
  '/icon.svg',
  '/icons/pwa-192x192.png',
  '/icons/pwa-512x512.png',
  '/icons/pwa-maskable-192x192.png',
  '/icons/pwa-maskable-512x512.png',
  '/icons/apple-touch-icon-180x180.png',
  '/icons/apple-touch-icon.png',
  '/icons/shortcut-data-entry.png',
  '/icons/shortcut-scoring.png',
  '/icons/shortcut-schedule.png'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await Promise.allSettled([
        fetch('/index.html', { cache: 'no-store' })
          .then(res => {
            if (res && res.ok) return cache.put('/index.html', res);
          })
          .catch(() => {}),
        ...PRECACHE_ASSETS.map(url =>
          fetch(url, { cache: 'no-cache' })
            .then(res => {
              if (res && res.ok) return cache.put(url, res);
            })
            .catch(() => {})
        )
      ]);
    })
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  const isNavigation =
    request.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname === '/index.html' ||
    url.pathname.endsWith('.html');

  if (isNavigation) {
    event.respondWith(
      fetch(request.url, { cache: 'no-store', credentials: 'same-origin' })
        .then(networkResponse => {
          if (networkResponse && networkResponse.ok) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then(cache => cache.put('/index.html', copy));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cached = await caches.match('/index.html');
          return cached || Response.error();
        })
    );
    return;
  }

  if (url.pathname === '/manifest.json') {
    event.respondWith(
      fetch(request.url, { cache: 'no-store', credentials: 'same-origin' })
        .then(networkResponse => {
          if (networkResponse && networkResponse.ok) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return networkResponse;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then(cachedResponse => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(request).then(networkResponse => {
          if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  event.respondWith(
    fetch(request.url, { cache: 'no-cache', credentials: 'same-origin' })
      .then(networkResponse => {
        if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return networkResponse;
      })
      .catch(() => caches.match(request))
  );
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    const obsoleteCaches = cacheNames.filter(name => name !== CACHE_NAME);
    const hasLegacyCache = obsoleteCaches.some(name => /^amazio-fest-2026-v\d+$/.test(name));
    await Promise.all(obsoleteCaches.map(name => caches.delete(name)));
    await self.clients.claim();
    if (hasLegacyCache) {
      try {
        const probe = await fetch('/index.html', { cache: 'no-store' });
        if (probe && probe.ok) {
          const windowClients = await self.clients.matchAll({
            type: 'window',
            includeUncontrolled: true
          });
          await Promise.all(
            windowClients.map(client => {
              if (client && typeof client.navigate === 'function') {
                return client.navigate(client.url).catch(() => {});
              }
              return Promise.resolve();
            })
          );
        }
      } catch {
      }
    }
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'GET_BUILD_ID' && event.ports && event.ports[0]) {
    event.ports[0].postMessage({ buildId: BUILD_ID });
  }
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
