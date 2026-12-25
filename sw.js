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
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== SHARE && (k.startsWith(PREFIX) || /^guason-v\d+$/.test(k) && SCOPE === '/runner-guason/')).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// «Compartir» desde otra app (p. ej. COROS → Exportar → Guasón): se guardan los
// archivos y se abre la app en #importar, que los recoge.
const SHARE = `${PREFIX}share`;
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method === 'POST' && new URL(req.url).searchParams.has('share')) {
    e.respondWith((async () => {
      try {
        const fd = await req.formData(), c = await caches.open(SHARE);
        let i = 0;
        for (const f of fd.getAll('files')) {
          if (!f || typeof f === 'string' || f.size > 25e6) continue;
          await c.put(new Request(new URL(`__share/${Date.now()}-${i++}`, self.registration.scope)), new Response(f, { headers: { 'X-Name': encodeURIComponent(f.name || 'actividad.fit') } }));
        }
      } catch (err) { /* se abre la app igualmente */ }
      return Response.redirect(new URL('./#importar', self.registration.scope).href, 303);
    })());
    return;
  }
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
