const CACHE_NAME = 'terreiro-v40';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './dashboard.html',
  './perfil.html',
  './admin.html',
  './css/style.css',
  './js/app.js',
  './js/firebase-config.js',
  './manifest.json',
  './data/pontos.json',
  './data/ensinamentos.json',
  './js/demo-data.js',
  './js/agenda.js',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  // Ignora extensões, chamadas à API do Firebase (login/banco) e requisições que não são GET.
  // O código do Firebase em gstatic.com/firebasejs ENTRA no cache, senão o app não abre sem internet.
  const url = event.request.url;
  if (event.request.method !== 'GET' || !url.startsWith('http') || url.includes('googleapis.com')) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        // Retorna do cache e atualiza em background
        fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copia = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copia));
          }
        }).catch(() => {});
        return cachedResponse;
      }
      return fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && url.includes('gstatic.com/firebasejs')) {
          const copia = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copia));
        }
        return networkResponse;
      }).catch(() => {
        if (event.request.mode === 'navigate') {
          return caches.match('./dashboard.html');
        }
      });
    })
  );
});

