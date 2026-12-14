export const CALIDADES = {
  minima: { tex: 128, sombras: 0, oclusion: false, anisotropia: 1, reflejos: 0, pixeles: 0.85, efectos: false },
  media: { tex: 256, sombras: 2048, oclusion: false, anisotropia: 2, reflejos: 0.45, pixeles: 1.25, efectos: true },
  completa: { tex: 512, sombras: 2048, oclusion: true, anisotropia: 8, reflejos: 1, pixeles: 1.75, efectos: true },
};

// En modo automático se usa lo que el modo de rendimiento aprendió en este equipo (si bajó la calidad antes).
const CLAVE_AUTO = 'domo.calidadAuto.v1';
export function calidadAprendida() { try { return localStorage.getItem(CLAVE_AUTO); } catch { return null; } }
export function aprenderCalidad(nivel) { try { localStorage.setItem(CLAVE_AUTO, nivel); } catch { /* opcional */ } }

export function nivelGrafico(preferencia, tactil) {
  if (Object.hasOwn(CALIDADES, preferencia)) return preferencia;
  const aprendida = calidadAprendida();
  return Object.hasOwn(CALIDADES, aprendida) ? aprendida : tactil ? 'media' : 'completa';
}

// Modo de rendimiento automático: mide los FPS de la partida; si van bajos, baja la resolución al instante y,
// si no alcanza, deja anotada una calidad menor para la próxima partida. alAvisar(texto) informa al jugador.
export function vigilarRendimiento(juego, { automatico, nivel, alAvisar }) {
  if (!automatico) return () => {};
  let anterior = null, cuadros = 0, suma = 0, inicio = performance.now(), activo = true, bajadas = 0;
  const base = juego.renderer.getPixelRatio();
  const paso = (t) => {
    if (!activo) return;
    if (document.hidden || juego.pausado) { anterior = null; requestAnimationFrame(paso); return; }
    if (anterior !== null) { suma += t - anterior; cuadros++; }
    anterior = t;
    if (t - inicio > 5000 && cuadros > 30) {
      const fps = 1000 / (suma / cuadros);
      if (fps < 40 && bajadas < 3) {
        bajadas++;
        juego.renderer.setPixelRatio(Math.max(0.5, base * (1 - 0.2 * bajadas)));
        if (bajadas === 1) alAvisar?.('Modo de rendimiento: bajamos la resolución para que el juego vaya fluido.');
        if (bajadas === 3 && nivel !== 'minima') {
          aprenderCalidad(nivel === 'completa' ? 'media' : 'minima');
          alAvisar?.('La próxima partida usará una calidad gráfica menor en este equipo.');
        }
      }
      cuadros = 0; suma = 0; inicio = t;
    }
    requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
  return () => { activo = false; };
}
