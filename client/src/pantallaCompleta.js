export function conectarPantallaCompleta(usaTactil) {
  const raiz = document.documentElement;
  const botones = document.querySelectorAll('[data-pantalla-completa]');
  const aviso = document.querySelector('#estado-pantalla-completa');
  const completa = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  const esIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let cambiando = false, orientacion = false, plazo;

  function informar(mensaje) {
    clearTimeout(plazo);
    aviso.hidden = false;
    aviso.textContent = mensaje;
    plazo = setTimeout(() => { aviso.hidden = true; aviso.textContent = ''; }, 10000);
  }

  async function ajustarOrientacion(horizontal) {
    try {
      if (horizontal) await screen.orientation.lock('landscape');
      else screen.orientation?.unlock?.();
    } catch { /* El navegador puede reservar los cambios de orientación al sistema. */ }
  }

  function sincronizar() {
    const activa = completa();
    const etiqueta = activa ? 'Salir de pantalla completa' : 'Pantalla completa';
    for (const b of botones) {
      (b.querySelector('.texto-pantalla-completa') ?? b).textContent = etiqueta;
      b.setAttribute('aria-label', etiqueta);
      b.setAttribute('aria-pressed', String(activa));
      b.title = etiqueta;
    }
    if (activa && usaTactil() && !orientacion && screen.orientation?.lock) {
      orientacion = true;
      void ajustarOrientacion(true);
    } else if (!activa && orientacion) {
      orientacion = false;
      void ajustarOrientacion(false);
    }
  }

  function alternativa() {
    if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) {
      informar('DOMO ya está abierto en modo app, sin la barra del navegador.');
    } else if (esIOS) {
      informar('En Safari, usa Compartir → Añadir a pantalla de inicio → Abrir como app web. Después abre DOMO desde su icono.');
    } else if (usaTactil()) {
      informar('Abre DOMO directamente en Chrome o en el navegador del teléfono para usar pantalla completa.');
    } else {
      informar('Activa Pantalla completa desde el menú de tu navegador.');
    }
  }

  async function alternar() {
    if (cambiando) return;
    cambiando = true;
    clearTimeout(plazo);
    aviso.hidden = true;
    aviso.textContent = '';
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.webkitFullscreenElement) await document.webkitExitFullscreen();
      else if (raiz.requestFullscreen && document.fullscreenEnabled !== false) await raiz.requestFullscreen({ navigationUI: 'hide' });
      else if (raiz.webkitRequestFullscreen && document.webkitFullscreenEnabled) await raiz.webkitRequestFullscreen();
      else alternativa();
    } catch {
      alternativa();
    } finally {
      cambiando = false;
      sincronizar();
    }
  }

  for (const b of botones) b.addEventListener('click', alternar);
  document.addEventListener('fullscreenchange', sincronizar);
  document.addEventListener('webkitfullscreenchange', sincronizar);
  sincronizar();
}
