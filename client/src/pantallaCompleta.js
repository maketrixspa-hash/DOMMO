// antes(): se llama antes de entrar a pantalla completa (p. ej. para pedir el micrófono); devuelve true si
// mostró un aviso del sistema, porque entonces el navegador ya no acepta ese mismo toque para la pantalla completa.
export function conectarPantallaCompleta(usaTactil, { antes } = {}) {
  const raiz = document.documentElement;
  const botones = document.querySelectorAll('[data-pantalla-completa]');
  const aviso = document.querySelector('#estado-pantalla-completa');
  const completa = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  const esIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let cambiando = false, orientacion = false, plazo, plazoVolver;
  let deseada = false; // el jugador la activó y no la ha quitado él

  // Si el sistema quita la pantalla completa (aviso de permisos, notificación…), queda un botón para volver.
  const volver = document.createElement('button');
  volver.type = 'button';
  volver.className = 'volver-completa primario';
  volver.textContent = '⛶ Volver a pantalla completa';
  volver.hidden = true;
  document.body.append(volver);
  volver.addEventListener('click', async () => {
    volver.hidden = true;
    try { await (raiz.requestFullscreen?.({ navigationUI: 'hide' }) ?? raiz.webkitRequestFullscreen?.()); } catch { /* el navegador no la dio */ }
  });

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
    clearTimeout(plazoVolver);
    if (activa) volver.hidden = true;
    else if (deseada && !cambiando && usaTactil()) {
      volver.hidden = false;
      plazoVolver = setTimeout(() => { volver.hidden = true; }, 15000);
    }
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
    let pidio = false;
    try {
      if (document.fullscreenElement) { deseada = false; await document.exitFullscreen(); }
      else if (document.webkitFullscreenElement) { deseada = false; await document.webkitExitFullscreen(); }
      else {
        pidio = !!(await antes?.());
        if (raiz.requestFullscreen && document.fullscreenEnabled !== false) await raiz.requestFullscreen({ navigationUI: 'hide' });
        else if (raiz.webkitRequestFullscreen && document.webkitFullscreenEnabled) await raiz.webkitRequestFullscreen();
        else { alternativa(); return; }
        deseada = true;
      }
    } catch {
      // Tras el aviso del micrófono el navegador exige un toque nuevo.
      if (pidio) informar('Listo el micrófono. Toca otra vez "Pantalla completa".');
      else alternativa();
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
