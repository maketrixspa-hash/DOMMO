// En iPhone la app agregada al inicio tiene su propio almacenamiento: no ve la sesión de Safari.
// Con la cuenta abierta en Safari se pide al servidor un pase de un solo uso (vence en una hora) y se deja donde
// la app nueva pueda encontrarlo al abrirse: en la dirección de inicio del manifiesto y, por si esa versión de
// iOS no la toma, en una cookie y en la caché. La app lo cambia por su propia sesión y desde ahí la recuerda sola.
// Nunca viajan la clave ni la sesión de Safari, y el pase no se muestra en la barra de direcciones.
const COOKIE = 'domo_pase';
const CACHE = 'pase-domo'; // sin el prefijo "domo-": el service worker borra esas cachés en cada versión
const RUTA = '/__pase';
const RENOVAR = 45 * 60_000;

export const paseValido = (p) => typeof p === 'string' && /^[A-Za-z0-9_-]{32,64}$/.test(p);

export function manifiestoConPase(base, pase, origen) {
  const abs = (u) => new URL(u, origen).href;
  return {
    ...base, id: abs('./'), scope: abs('./'), start_url: abs(`./?app=1&pase=${pase}`),
    icons: base.icons.map((i) => ({ ...i, src: abs(i.src) })),
  };
}

// Los pases que haya, en orden: el de la dirección, el de la cookie y el de la caché. Se borran al leerlos.
export async function tomarPases() {
  const pases = [];
  const url = new URL(location.href);
  if (url.searchParams.has('pase')) {
    pases.push(url.searchParams.get('pase'));
    url.searchParams.delete('pase');
    history.replaceState(history.state, '', url);
  }
  pases.push(document.cookie.match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`))?.[1]);
  try { pases.push(await (await (await caches.open(CACHE)).match(RUTA))?.text()); } catch { /* sin caché */ }
  await borrarPase();
  return [...new Set(pases.filter(paseValido))];
}

let original = null; // manifiesto publicado
export async function borrarPase() {
  document.cookie = `${COOKIE}=; path=/; max-age=0; secure; samesite=strict`;
  try { await caches.delete(CACHE); } catch { /* sin caché */ }
  if (original) ponerManifiesto(original);
}

function ponerManifiesto(href) {
  const nuevo = Object.assign(document.createElement('link'), { rel: 'manifest', href });
  document.querySelector('link[rel=manifest]')?.remove();
  document.head.append(nuevo);
}

async function dejarPase(pase) {
  document.cookie = `${COOKIE}=${pase}; path=/; max-age=3600; secure; samesite=strict`;
  try { await (await caches.open(CACHE)).put(RUTA, new Response(pase)); } catch { /* sin caché */ }
  original ??= document.querySelector('link[rel=manifest]').href;
  const base = await (await fetch(original)).json();
  ponerManifiesto(`data:application/manifest+json,${encodeURIComponent(JSON.stringify(manifiestoConPase(base, pase, document.baseURI)))}`);
}

// Mantiene un pase fresco mientras la cuenta esté abierta en Safari. `pedir` devuelve el pase o lanza si no hay servidor.
let ultimo = 0, quien = null, pidiendo = false;
export async function prepararPase(cuenta, pedir, ahora = Date.now()) {
  if (!cuenta) { if (quien) { quien = null; ultimo = 0; await borrarPase(); } return; }
  if (pidiendo || (cuenta === quien && ahora - ultimo < RENOVAR)) return;
  pidiendo = true;
  try {
    const pase = await pedir();
    if (paseValido(pase)) { await dejarPase(pase); quien = cuenta; ultimo = ahora; }
  } catch { /* sin servidor o versión anterior: la app pedirá la clave una vez */ } finally { pidiendo = false; }
}
