// Service worker: red primero y caché como respaldo, para que la app funcione sin cobertura en el monte.
// Producción y pruebas comparten dominio (y almacén de cachés): cada una usa
// y limpia solo las suyas, según la carpeta en la que está instalada.
const SCOPE = new URL(self.registration.scope).pathname;
const PREFIX = `guason${SCOPE.replace(/[^a-z0-9]+/gi, '-')}`;
const CACHE = `${PREFIX}v5`;
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && (k.startsWith(PREFIX) || /^guason-v\d+$/.test(k) && SCOPE === '/runner-guason/')).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
  );
});
