const CACHE_NAME = 'terreiro-v58';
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
  './js/demo-data.js',
  './js/agenda.js',
  './js/push.js',
  './icon-192.png',
  './logo.png',
  './favicon.png',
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

// Notificações no celular (mensagens "data" enviadas pela função do Firebase)
self.addEventListener('push', (event) => {
  let d = {}; try { d = event.data ? event.data.json() : {}; } catch (e) { d = {}; }
  const dados = d.data || d;
  event.waitUntil(self.registration.showNotification(dados.titulo || 'Templo Pai Tuiamissu', {
    body: dados.texto || '', icon: './icon-192.png', badge: './icon-192.png', data: { url: dados.url || 'dashboard.html' }
  }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const alvo = new URL((event.notification.data && event.notification.data.url) || 'dashboard.html', self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((lista) => {
    for (const c of lista) { if (c.url.startsWith(self.registration.scope) && 'focus' in c) { c.navigate(alvo); return c.focus(); } }
    return self.clients.openWindow(alvo);
  }));
});

self.addEventListener('fetch', (event) => {
  // Ignora extensões, chamadas à API do Firebase (login/banco) e requisições que não são GET.
  // O código do Firebase em gstatic.com/firebasejs ENTRA no cache, senão o app não abre sem internet.
  const url = event.request.url;
  if (event.request.method !== 'GET' || !url.startsWith('http') || url.includes('googleapis.com')) {
    return;
  }

  // páginas e códigos do app: sempre a versão nova primeiro (o cache só serve se estiver sem internet)
  if (event.request.mode === 'navigate' || /\.(html|js|css|json)(\?|$)/.test(url) && url.startsWith(self.location.origin)) {
    event.respondWith(
      fetch(event.request).then((r) => {
        if (r && r.status === 200) { const cp = r.clone(); caches.open(CACHE_NAME).then((c) => c.put(event.request, cp)); }
        return r;
      }).catch(() => caches.match(event.request))
    );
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

