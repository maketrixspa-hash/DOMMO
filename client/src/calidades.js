export const CALIDADES = {
  ahorro: { tex: 128, sombras: 0, oclusion: false, anisotropia: 1, reflejos: 0, pixeles: .7, efectos: false, presupuesto: 518400, fps: 30 },
  minima: { presupuesto: 1048576, tex: 128, sombras: 0, oclusion: false, anisotropia: 1, reflejos: 0, pixeles: 0.85, efectos: false },
  media: { presupuesto: 2073600, tex: 256, sombras: 1024, oclusion: false, anisotropia: 2, reflejos: 0.45, pixeles: 1.25, efectos: true },
  completa: { tex: 512, sombras: 2048, oclusion: true, anisotropia: 8, reflejos: 1, pixeles: 1.75, efectos: true },
};

// En modo automático se usa lo que el modo de rendimiento aprendió en este equipo (si bajó la calidad antes).
const CLAVE_AUTO = 'domo.calidadAuto.v1';
export function calidadAprendida() { try { return localStorage.getItem(CLAVE_AUTO); } catch { return null; } }
export function aprenderCalidad(nivel) { try { localStorage.setItem(CLAVE_AUTO, nivel); } catch { /* opcional */ } }

export function nivelGrafico(preferencia, tactil, equipo = globalThis.navigator) {
  if (Object.hasOwn(CALIDADES, preferencia)) return preferencia;
  const aprendida = calidadAprendida();
  if (Object.hasOwn(CALIDADES, aprendida)) return aprendida;
  const limitado = equipo?.hardwareConcurrency <= 4 || equipo?.deviceMemory <= 4;
  return tactil || limitado ? 'minima' : 'media';
}

export function escalaGrafica(calidad, ancho, alto, densidad, escala = 1) {
  const techo = Math.sqrt((calidad.presupuesto ?? Infinity) / Math.max(1, ancho * alto));
  return Math.min(techo, Math.max(.35, Math.min(densidad, calidad.pixeles) * escala));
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
    if (t - inicio > 3200 && cuadros >= 8) {
      const fps = 1000 / (suma / cuadros);
      if (fps < 40 && bajadas < 3) {
        bajadas++;
        const pr = Math.min(juego.renderer.getPixelRatio(), Math.max(.35, base * (1 - .2 * bajadas)));
        juego.renderer.setPixelRatio(pr);
        juego.composer?.setPixelRatio(pr);
        if (bajadas === 1) {
          juego.renderer.shadowMap.enabled = false;
          juego.omitirOclusion = true;
        }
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
