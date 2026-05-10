const CACHE_NAME = 'number-guesser-v2';
const ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/styles/tokens.css',
  '/styles/base.css',
  '/styles/components.css',
  '/styles/effects.css',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  '/pages/lobby.html',
  '/pages/waiting.html',
  '/pages/game.html'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.map((name) => (name === CACHE_NAME ? null : caches.delete(name))))
    )
  );
  self.clients.claim();
});

// Estratégia: rede primeiro, com fallback de cache. Mantém PWA utilizável
// offline mas garante que código atualizado chegue rápido.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});
