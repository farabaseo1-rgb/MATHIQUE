
const CACHE_NAME = 'mathique-offline-v1';
const BASE_PATH = self.registration.scope;

const CORE_FILES = [
  new URL('index.html', BASE_PATH).href,
  new URL('assets/css/login.css', BASE_PATH).href,
  new URL('js/supabase.js', BASE_PATH).href
];

// Install: save the basic app files.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_FILES))
      .then(() => self.skipWaiting())
  );
});

// Activate: remove old versions of this cache.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) =>
            key.startsWith('mathique-offline-') &&
            key !== CACHE_NAME
          )
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// Fetch: use the network first for pages.
// Save successful same-origin pages and static assets.
self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Do not cache Supabase or other external requests.
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, copy);
            });
          }
          return response;
        })
        .catch(async () => {
          return (
            await caches.match(request) ||
            await caches.match(
              new URL('index.html', BASE_PATH).href
            )
          );
        })
    );

    return;
  }

  event.respondWith(
    caches.match(request).then(async (cached) => {
      if (cached) return cached;

      try {
        const response = await fetch(request);

        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, copy);
          });
        }

        return response;
      } catch (error) {
        return new Response('You are offline. Please reconnect to the internet.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain' }
        });
      }
    })
  );
});
