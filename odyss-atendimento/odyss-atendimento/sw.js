/* Service worker: guarda a casca do app (abre rápido mesmo com sinal ruim).
   Dados (chamados) sempre vão direto para a rede. Para push com o celular
   bloqueado (fase 2), o handler "push" abaixo já mostra a notificação. */
const CACHE = 'odyss-v1';
const CASCA = ['./', 'index.html', 'css/app.css', 'js/config.js', 'js/vendor/qrcode.js', 'js/core.js', 'js/store-demo.js', 'js/store-supabase.js', 'js/views/cliente.js', 'js/views/garcom.js', 'js/views/painel.js', 'js/views/admin.js', 'js/app.js', 'assets/hangar-logo.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CASCA)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // rede primeiro (sempre a versão nova), cache só se cair a conexão
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
self.addEventListener('push', e => {
  const d = e.data ? e.data.json() : { title: 'Novo chamado', body: 'Uma mesa está chamando.' };
  e.waitUntil(self.registration.showNotification(d.title, { body: d.body, icon: 'assets/icon-192.png', vibrate: [300, 120, 300], tag: 'chamado', renotify: true }));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(clients.openWindow('./?v=garcom')); });
