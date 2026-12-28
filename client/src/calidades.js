// Tope general de cuadros por segundo. Los perfiles livianos tienen uno propio, más bajo.
export const FPS_MAX = 120;
export const topeFps = (calidad) => Math.min(FPS_MAX, calidad?.fps || FPS_MAX);

// Reparte los cuadros de la pantalla (60, 144, 240 Hz…) sin pasar del tope: true si toca dibujar en el instante t (ms).
export function limitarCuadros(fps) {
  const intervalo = 1000 / fps;
  let siguiente = 0;
  return (t) => {
    if (t + .5 < siguiente) return false;
    siguiente = !siguiente || t - siguiente >= intervalo ? t + intervalo : siguiente + intervalo;
    return true;
  };
}

export const CALIDADES = {
  lite: { lod: 12, ladoTextura: 256, tex: 96, sombras: 0, oclusion: false, anisotropia: 1, reflejos: 0, pixeles: .58, efectos: false, presupuesto: 230400, fps: 24 },
  ahorro: { lod: 17, ladoTextura: 512, tex: 128, sombras: 0, oclusion: false, anisotropia: 2, reflejos: 0, pixeles: 1, efectos: false, presupuesto: 921600, fps: 30 },
  minima: { lod: 21, ladoTextura: 768, presupuesto: 1048576, tex: 128, sombras: 0, oclusion: false, anisotropia: 2, reflejos: 0, pixeles: 1, efectos: false },
  media: { lod: 29, ladoTextura: 1024, presupuesto: 2073600, tex: 256, sombras: 1024, oclusion: false, anisotropia: 2, reflejos: 0.45, pixeles: 1.25, efectos: true },
  completa: { lod: 42, ladoTextura: Infinity, tex: 512, sombras: 2048, oclusion: true, anisotropia: 8, reflejos: 1, pixeles: 1.75, efectos: true },
};

// En modo automático se usa lo que el modo de rendimiento aprendió en este equipo (si bajó la calidad antes).
const CLAVE_AUTO = 'domo.calidadAuto.v1';
export function calidadAprendida() { try { return localStorage.getItem(CLAVE_AUTO); } catch { return null; } }
export function aprenderCalidad(nivel) { try { localStorage.setItem(CLAVE_AUTO, nivel); } catch { /* opcional */ } }

export function nivelGrafico(preferencia, tactil, equipo = globalThis.navigator) {
  if (Object.hasOwn(CALIDADES, preferencia)) return preferencia;
  const aprendida = calidadAprendida();
  if (equipo?.deviceMemory > 0 && equipo.deviceMemory <= 4) return 'ahorro';
  if (aprendida !== 'lite' && Object.hasOwn(CALIDADES, aprendida)) return aprendida;
  const limitado = equipo?.hardwareConcurrency <= 4;
  return tactil || limitado ? 'minima' : 'media';
}

export function escalaGrafica(calidad, ancho, alto, densidad, escala = 1) {
  const techo = Math.sqrt((calidad.presupuesto ?? Infinity) / Math.max(1, ancho * alto));
  return Math.min(techo, Math.max(.35, Math.min(densidad, calidad.pixeles) * escala));
}

// Mantener la resolución elegida durante la partida. Reducir el coste de
// iluminación solo tras dos mediciones lentas, sin oscilar cada pocos segundos.
export function vigilarRendimiento(juego, { automatico, nivel, alAvisar }) {
  if (!automatico || CALIDADES[nivel]?.fps) return () => {};
  let activo = true, inicio, cuadros, lentos = 0;
  function paso(t) {
    if (!activo) return;
    const total = juego.cuadrosPresentados ?? 0;
    if (document.hidden || juego.pausado || juego.fase !== 'jugando') {
      inicio = undefined;
      lentos = 0;
    } else if (inicio === undefined) {
      inicio = t;
      cuadros = total;
    } else if (t - inicio >= 3200) {
      const fps = 1000 * (total - cuadros) / (t - inicio);
      lentos = fps < 36 ? lentos + 1 : 0;
      inicio = t;
      cuadros = total;
      if (lentos === 2 && (juego.renderer.shadowMap.enabled || juego.composer)) {
        juego.renderer.shadowMap.enabled = false;
        juego.omitirOclusion = true;
        alAvisar?.('Se redujeron las sombras para mantener la nitidez.');
      }
      if (lentos >= 4) {
        aprenderCalidad({ completa: 'media', media: 'minima', minima: 'ahorro' }[nivel]);
        alAvisar?.('La próxima partida usará un perfil más ligero.');
        return;
      }
    }
    requestAnimationFrame(paso);
  }
  requestAnimationFrame(paso);
  return () => { activo = false; };
}

// Interpolar únicamente la posición de cámara entre los dos últimos pasos.
// Mantener la orientación actual del ratón y evitar arrastre en reapariciones.
export function posicionSuave(s, anterior, fraccion) {
  if (!anterior || Math.hypot(s.x-anterior.x,s.z-anterior.z) > .5) return s;
  const f = Math.max(0, Math.min(1, fraccion));
  return { ...s, x: anterior.x+(s.x-anterior.x)*f, z: anterior.z+(s.z-anterior.z)*f };
}
