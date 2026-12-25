/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// Versión de pruebas: avisos al móvil y copia de la app para abrirla sin cobertura.
// Siempre se intenta internet primero (así los cambios se ven al momento); si no hay, la copia guardada.
// En acgolf.es se usa el sw.js de acgolf-es/.
importScripts('sw-avisos.js');
const CACHE = 'acgolf-pruebas-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  const libreria = url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('supabase-js');
  if(url.origin !== location.origin && !libreria) return; // la base de datos va siempre por internet
  const guardada = () => caches.match(req, { ignoreSearch: req.mode === 'navigate' });
  const red = fetch(req).then(res => {
    if(res && res.ok){ const copia = res.clone(); caches.open(CACHE).then(c => c.put(req, copia)); }
    return res;
  });
  if(libreria){ e.respondWith(guardada().then(g => g || red)); return; }
  e.respondWith(new Promise((ok, mal) => {
    const t = setTimeout(() => guardada().then(g => { if(g) ok(g); }), 3000);
    red.then(res => { clearTimeout(t); ok(res); })
      .catch(err => { clearTimeout(t); guardada().then(g => g ? ok(g) : mal(err)); });
  }));
});
