// Complemento de Vite (solo al compilar): escribe dist/sw.js, el service worker que deja instalar DOMO y
// jugar la práctica sin conexión. Precarga la página, el código y los estilos de esta versión (los nombres
// llevan hash); los modelos, sonidos e imágenes se guardan la primera vez que se usan.
// También escribe dist/version.json: client/src/actualizaciones.js la compara con la suya para avisar que hay una nueva.
import { createHash } from 'node:crypto';

export function serviceWorker() {
  // Cada compilación tiene su número: cualquier cambio publicado (también solo en el HTML) renueva la caché.
  const version = createHash('sha1').update(`${Date.now()}|${process.pid}|${Math.random()}`).digest('hex').slice(0, 12);
  return {
    name: 'dommo-service-worker',
    apply: 'build',
    enforce: 'post', // después de que Vite agrega las páginas .html al paquete
    config: () => ({ define: { __DOMO_VERSION__: JSON.stringify(version) } }),
    generateBundle(_, paquete) {
      const precarga = Object.keys(paquete).filter((f) => /\.(js|css|html)$/.test(f)).sort();
      if (!precarga.includes('index.html')) precarga.unshift('index.html');
      precarga.push('manifest.webmanifest', 'iconos/icono-192.png', 'iconos/icono-512.png');
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: codigoSw(version, precarga) });
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) });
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
  // Espera el permiso del jugador: activarse borra el código anterior y podría cortar una partida en curso.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECARGA)));
});

self.addEventListener('message', (e) => { if (e.data === 'actualizar') self.skipWaiting(); });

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

async function recurso(e, r, url) {
  const marca = '/__revisado' + url.pathname + url.search;
  const [guardada, revisado] = await Promise.all([caches.match(r), (await caches.open(CACHE)).match(marca)]);
  if (guardada && revisado) return guardada;
  const red = fetch(r).then(async (resp) => {
    const copia = await guardar(RECURSOS, r, resp);
    if (resp.ok) await (await caches.open(CACHE)).put(marca, new Response(''));
    return copia;
  });
  if (!guardada) return red.catch(() => Response.error());
  e.waitUntil(red.catch(() => {}));
  return Promise.race([red.then((resp) => (resp.ok ? resp : guardada)).catch(() => guardada), new Promise((ok) => setTimeout(ok, 2500, guardada))]);
}

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || r.headers.has('range')) return;
  const url = new URL(r.url);
  if (url.origin !== self.location.origin || /^\\/(api|ws|salud)(\\/|$)/.test(url.pathname) || url.pathname.endsWith('/version.json')) return;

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
  // El resto (modelos, sonidos, imágenes) no cambia de nombre: la primera vez en cada versión se pregunta a la
  // red, para que lo nuevo se vea de inmediato; después sale de lo guardado. Con internet lento o sin conexión, lo guardado.
  e.respondWith(recurso(e, r, url));
});
`;
}
