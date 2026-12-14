// Complemento de Vite (solo al compilar): escribe dist/sw.js, el service worker que deja instalar DOMO y
// jugar la práctica sin conexión. Precarga la página, el código y los estilos de esta versión (los nombres
// llevan hash); los modelos, sonidos e imágenes se guardan la primera vez que se usan.
import { createHash } from 'node:crypto';

export function serviceWorker() {
  return {
    name: 'dommo-service-worker',
    apply: 'build',
    enforce: 'post', // después de que Vite agrega las páginas .html al paquete
    generateBundle(_, paquete) {
      const precarga = Object.keys(paquete).filter((f) => /\.(js|css|html)$/.test(f)).sort();
      if (!precarga.includes('index.html')) precarga.unshift('index.html');
      // La hora de compilación entra en la versión: cualquier cambio publicado (también solo en el HTML) renueva la caché.
      const version = createHash('sha1').update(precarga.join('|') + Date.now()).digest('hex').slice(0, 12);
      precarga.push('manifest.webmanifest', 'iconos/icono-192.png', 'iconos/icono-512.png');
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: codigoSw(version, precarga) });
    },
  };
}

// El service worker en sí (se escribe tal cual en dist/sw.js).
export function codigoSw(version, precarga) {
  return `// DOMO · service worker generado al compilar (tools/vite-sw.js). Versión ${version}.
const CACHE = 'domo-${version}';
const RECURSOS = 'domo-recursos-v1'; // modelos, sonidos e imágenes: sobreviven a las versiones nuevas
const PRECARGA = ${JSON.stringify(precarga)};

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECARGA)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((claves) => Promise.all(claves.filter((k) => k.startsWith('domo-') && k !== CACHE && k !== RECURSOS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const conHash = (ruta) => ruta.includes('/assets/');
const esCodigo = (ruta) => /\\.(js|css|html)$/.test(ruta);

async function guardar(cache, peticion, respuesta) {
  if (respuesta.ok && respuesta.status === 200 && respuesta.type === 'basic') await (await caches.open(cache)).put(peticion, respuesta.clone());
  return respuesta;
}

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || r.headers.has('range')) return;
  const url = new URL(r.url);
  if (url.origin !== self.location.origin || /^\\/(api|ws|salud)(\\/|$)/.test(url.pathname)) return;

  // Páginas: primero la red (así llega la versión nueva); sin conexión, la guardada.
  if (r.mode === 'navigate') {
    const clave = url.pathname.endsWith('/') ? 'index.html' : url.pathname.slice(1);
    e.respondWith(fetch(r).then((resp) => guardar(CACHE, clave, resp))
      .catch(async () => (await caches.match(clave)) ?? (await caches.match('index.html')) ?? Response.error()));
    return;
  }
  // Archivos con hash: nunca cambian, se usan los guardados.
  if (conHash(url.pathname)) {
    e.respondWith(caches.match(r).then((guardada) => guardada ?? fetch(r).then((resp) => guardar(esCodigo(url.pathname) ? CACHE : RECURSOS, r, resp))));
    return;
  }
  // El resto (modelos, sonidos, planos): se responde con lo guardado y se actualiza por detrás.
  e.respondWith(caches.match(r).then((guardada) => {
    const red = fetch(r).then((resp) => guardar(RECURSOS, r, resp)).catch(() => guardada ?? Response.error());
    if (guardada) { e.waitUntil(red.catch(() => {})); return guardada; }
    return red;
  }));
});
`;
}
