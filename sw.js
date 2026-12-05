const cachePrefix = `la-catedral-shell:${self.registration.scope}:`;
const cacheName = `${cachePrefix}v3`;
const shell = ['./', './index.html', './styles.css', './app.js',
  './icon-192.png', './icon-512.png', './logo-lacatedral.jpg', './app.webmanifest',
  './barlow-condensed-bold.ttf',
  './barlow-semi-condensed-semibold.ttf', './agenda-finde.jpg', './agenda-juntada.jpg', './fondo-poster.jpg?v=2'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(shell)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys
    .filter((key) => key.startsWith(cachePrefix) && key !== cacheName)
    .map((key) => caches.delete(key)))));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('./index.html')));
  } else if (shell.some((path) => new URL(path, self.registration.scope).href === request.url)) {
    event.respondWith(caches.match(request).then((cached) => cached || fetch(request)));
  }
});
