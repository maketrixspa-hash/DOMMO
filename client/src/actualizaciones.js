// Versión nueva del juego: avisa y pide permiso, y se actualiza con un toque sin reinstalar la app.
// La compilación deja su número en version.json y dentro del código (tools/vite-sw.js); si no coinciden,
// esta página es vieja. En el celular la app queda en memoria, por eso también se revisa al volver a ella.
/* global __DOMO_VERSION__ */
const ESTA = typeof __DOMO_VERSION__ === 'undefined' ? null : __DOMO_VERSION__;
const CADA = 5 * 60_000;      // revisión con el juego abierto
const DESCANSO = 30 * 60_000; // tras tocar "Más tarde"
const MARCA = 'domo.actualizado';

export const hayNueva = (esta, publicada) => !!esta && typeof publicada === 'string' && publicada !== '' && publicada !== esta;
export const tocaPreguntar = ({ nueva, libre, ahora, descansoHasta }) => !!nueva && libre && ahora >= descansoHasta;

const conPlazo = (promesa, ms) => Promise.race([promesa, new Promise((ok) => setTimeout(ok, ms))]);

async function versionPublicada() {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' });
    return r.ok ? (await r.json()).version : null;
  } catch { return null; } // sin conexión: se intenta en la próxima
}

const registroSw = () => navigator.serviceWorker?.getRegistration().catch(() => null);

function instalado(sw) {
  if (!sw || sw.state !== 'installing') return Promise.resolve();
  return new Promise((ok) => sw.addEventListener('statechange', () => { if (sw.state !== 'installing') ok(); }));
}

// Descarga la versión nueva completa, la activa y recarga. Si algo tarda demasiado se recarga igual:
// las páginas se piden primero a la red, así que de todas formas llega la nueva.
async function aplicar() {
  try { sessionStorage.setItem(MARCA, '1'); } catch { /* opcional */ }
  const reg = await conPlazo(Promise.resolve(registroSw()), 2000);
  if (reg) {
    await conPlazo(reg.update().catch(() => {}), 5000);
    await conPlazo(instalado(reg.installing), 15000);
    if (reg.waiting) {
      const cambio = new Promise((ok) => navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }));
      reg.waiting.postMessage('actualizar');
      await conPlazo(cambio, 3000);
    }
  }
  location.reload();
}

// `libre` dice si se puede interrumpir: nunca durante una partida, una sala, una búsqueda o el editor.
export function conectarActualizaciones({ libre, aviso }) {
  if (!ESTA) return; // en desarrollo no hay versiones
  let nueva = null, descansoHasta = 0, cartel = null, consultando = false, aplicando = false;

  let recienActualizado = false;
  try { recienActualizado = !!sessionStorage.getItem(MARCA); sessionStorage.removeItem(MARCA); } catch { /* opcional */ }

  const quitar = () => { cartel?.remove(); cartel = null; };
  const mostrar = () => {
    cartel = document.createElement('section');
    cartel.className = 'aviso-version';
    cartel.setAttribute('role', 'status');
    cartel.innerHTML = '<div><b>Hay una versión nueva de DOMO</b><p>¿La actualizamos ahora? Tu cuenta y tus ajustes se mantienen.</p></div>'
      + '<div class="aviso-version-acciones"><button type="button" class="primario">Actualizar</button><button type="button">Más tarde</button></div>';
    const [si, no] = cartel.querySelectorAll('button');
    si.onclick = () => {
      aplicando = true;
      si.disabled = no.disabled = true;
      si.textContent = 'Actualizando…';
      void aplicar();
    };
    no.onclick = () => { descansoHasta = Date.now() + DESCANSO; quitar(); };
    document.body.append(cartel);
  };
  const pintar = () => {
    if (aplicando) return;
    const toca = tocaPreguntar({ nueva, libre: libre(), ahora: Date.now(), descansoHasta });
    if (toca && !cartel) mostrar(); else if (!toca && cartel) quitar();
  };
  const revisar = async () => {
    if (consultando || aplicando || document.hidden) return;
    consultando = true;
    const publicada = await versionPublicada();
    consultando = false;
    if (publicada === null) return;
    nueva = hayNueva(ESTA, publicada) ? publicada : null;
    // La página ya es la última pero el service worker nuevo quedó esperando: entra sin preguntar.
    if (!nueva) (await registroSw())?.waiting?.postMessage('actualizar');
    if (!nueva && recienActualizado) aviso?.('DOMO quedó actualizado.');
    recienActualizado = false;
    pintar();
  };

  setTimeout(revisar, 3000);
  setInterval(revisar, CADA);
  setInterval(() => { if (nueva) pintar(); }, 1500); // aparece al volver al menú y se guarda al entrar a jugar
  document.addEventListener('visibilitychange', revisar);
  addEventListener('pageshow', (e) => { if (e.persisted) void revisar(); });
  addEventListener('online', revisar);
}
