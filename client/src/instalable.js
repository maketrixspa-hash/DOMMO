// Juego instalable: registra el service worker (solo en la versión compilada) y ofrece "Instalar DOMO".
// Chrome y Edge avisan con beforeinstallprompt; en iPhone hay que hacerlo a mano desde Compartir.
const $ = (s) => document.querySelector(s);

export const enApp = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
export const esIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function conectarInstalable({ aviso }) {
  const seguro = location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
  if (import.meta.env.PROD && seguro && 'serviceWorker' in navigator) {
    addEventListener('load', () => { navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => { /* sin instalación */ }); });
  }
  const boton = $('#instalar-app');
  if (enApp()) {
    navigator.storage?.persist?.().catch(() => {}); // que el sistema no borre la cuenta guardada por falta de espacio
    return;
  }
  let pedido = null;
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    pedido = e;
    boton.hidden = false;
  });
  addEventListener('appinstalled', () => { boton.hidden = true; pedido = null; aviso?.('DOMO quedó instalado: ábrelo desde tu pantalla de inicio.'); });
  if (esIos() && seguro) boton.hidden = false;
  boton.onclick = async () => {
    if (pedido) {
      pedido.prompt();
      const { outcome } = await pedido.userChoice;
      if (outcome === 'accepted') boton.hidden = true;
      pedido = null;
      return;
    }
    if (esIos()) aviso?.('En iPhone: toca Compartir y luego “Agregar a inicio”.');
  };
}
