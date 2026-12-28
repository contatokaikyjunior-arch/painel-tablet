// Abre sem internet: usa a rede quando há e a cópia guardada quando não há.
const C = 'painel', A = ['./', 'iphone.css', 'iphone.js', 'dados.js', 'sinc.js', 'icone.png', 'fontes/familjen.ttf', 'fontes/atkinson.ttf'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(A))); });
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
