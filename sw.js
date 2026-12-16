// Service worker de Asta.
// Siempre intenta la red primero (para tener lo último) y, si no hay conexión,
// usa la copia guardada. Si cambias archivos, sube el número de CACHE.
const CACHE = 'asta-v12';
const ARCHIVOS = [
  './',
  'index.html',
  'css/estilos.css',
  'css/asistente.css',
  'js/app.js',
  'js/datos.js',
  'js/vistas.js',
  'js/iconos.js',
  'js/asta.js',
  'js/cerebro.js',
  'js/asistente.js',
  'js/sincronizar.js',
  'js/planificaciones.js',
  'js/captura.js',
  'datos.json',
  'manifest.webmanifest',
  'favicon.ico',
  'fuentes/inter-latin.woff2',
  'fuentes/inter-latin-ext.woff2',
  'fondos/movil.jpg',
  'fondos/ordenador.jpg',
  'imagenes/asta.jpg',
  'imagenes/asta-cara.jpg',
  'iconos/asta-32.png',
  'iconos/asta-192.png',
  'iconos/asta-512.png',
  'iconos/asta-maskable-192.png',
  'iconos/asta-maskable-512.png',
  'iconos/asta-apple-touch-180.png',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ARCHIVOS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      // Solo borra copias antiguas de esta web (otras webs de goonzaa87.github.io comparten el almacén).
      .then((claves) =>
        Promise.all(
          claves
            .filter((k) => k !== CACHE && (k.startsWith('asta-') || k.startsWith('plangrv-')))
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;
  if (peticion.method !== 'GET') return;
  const url = new URL(peticion.url);
  if (url.origin !== self.location.origin) return;
  // Se guarda sin "?t=..." para que datos.json ocupe una sola entrada.
  const clave = url.origin + url.pathname;

  evento.respondWith(
    (async () => {
      try {
        const respuesta =
          peticion.mode === 'navigate' ? await fetch(peticion) : await fetch(peticion, { cache: 'no-cache' });
        if (respuesta.ok && respuesta.type === 'basic') {
          const copia = respuesta.clone();
          evento.waitUntil(caches.open(CACHE).then((cache) => cache.put(clave, copia)));
        }
        return respuesta;
      } catch (error) {
        const guardada = await caches.match(clave);
        if (guardada) return guardada;
        if (peticion.mode === 'navigate') {
          const inicio = await caches.match(new URL('./', self.registration.scope).href);
          if (inicio) return inicio;
        }
        return new Response('Sin conexión', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      }
    })(),
  );
});
