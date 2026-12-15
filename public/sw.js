// Only an offline notice is cached. Never intercept API, admin, media, previews or invitations.
const bucket = 'fjroom-offline-8';
self.addEventListener('install', (event) =>
  event.waitUntil(caches.open(bucket).then((cache) => cache.add('/offline.html'))),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith('fjroom-offline-') && k !== bucket).map((k) => caches.delete(k)),
        ),
      ),
  ),
);
self.addEventListener('fetch', (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (
    req.method === 'GET' &&
    req.mode === 'navigate' &&
    url.origin === location.origin &&
    ['/', '/index.html'].includes(url.pathname)
  )
    event.respondWith(fetch(req).catch(() => caches.match('/offline.html')));
});
