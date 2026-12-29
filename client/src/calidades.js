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

// ¿A cuántos hercios trabaja la pantalla? Se deduce de los avisos del navegador (ms entre uno y otro). Con el equipo
// cargado se pierden avisos, así que vale la velocidad más alta que aparezca en al menos un cuarto de ellos.
const PANTALLAS = [120, 100, 90, 75, 60];
export function hzDePantalla(deltas) {
  const calzan = (hz) => deltas.filter((d) => Math.abs(d - 1000 / hz) < 1000 / hz * .05 || (hz === 120 && d > 1 && d < 7.9)).length;
  return PANTALLAS.find((hz) => calzan(hz) >= deltas.length / 4) ?? 0;
}

// Resolución automática: parte nítida y baja un escalón solo si el equipo no llega a los cuadros que muestra la pantalla
// (hasta 120). Si bajar no sirve (el límite es otro: ahorro de batería, procesador), devuelve la nitidez y no insiste.
// Tras un rato estable prueba subir; si no aguanta, vuelve y tarda el doble en probar otra vez.
export const ESCALAS = [1, .85, .72, .6];
export function crearFluidez({ inicial = 1, hz = 60, tope = FPS_MAX } = {}) {
  let i = Math.max(0, ESCALAS.indexOf(inicial)), pantalla = hz, techo = Infinity;
  let desde = null, ultimo = 0, n = 0, malos = 0, buenos = 0, espera = 8, probando = false, bajada = null, saltar = false;
  const cambiar = (j) => { i = j; malos = buenos = 0; saltar = true; };
  return {
    get escala() { return ESCALAS[i]; },
    get hz() { return pantalla; },
    pantalla(v) { if (v > pantalla) { pantalla = v; techo = Infinity; } },
    // Tras cada cuadro presentado en el instante t (ms): devuelve la escala que corresponde.
    cuadro(t) {
      if (desde === null || t - ultimo > 400) { desde = ultimo = t; n = 0; return ESCALAS[i]; } // pausa o cambio de pestaña
      ultimo = t; n++;
      if (t - desde < 1000) return ESCALAS[i];
      const logrado = n * 1000 / (t - desde), meta = Math.min(pantalla, tope, techo);
      desde = t; n = 0;
      if (saltar) { saltar = false; return ESCALAS[i]; } // el segundo del cambio no cuenta
      if (logrado < meta * .9) { malos++; buenos = 0; } else { buenos++; malos = 0; if (buenos > 3) bajada = null; }
      if (malos >= 2) {
        const ultimoEscalon = i === ESCALAS.length - 1;
        if (bajada && (i - bajada.i >= 2 || ultimoEscalon) && logrado < bajada.fps * 1.08) {
          techo = logrado; cambiar(bajada.i); bajada = null;
        } else if (!ultimoEscalon) {
          if (probando) espera = Math.min(240, espera * 2);
          bajada ??= { i, fps: logrado };
          probando = false; cambiar(i + 1);
        }
      } else if (buenos >= espera && i > 0) { probando = true; bajada = null; cambiar(i - 1); }
      return ESCALAS[i];
    },
  };
}

// Interpolar únicamente la posición de cámara entre los dos últimos pasos.
// Mantener la orientación actual del ratón y evitar arrastre en reapariciones.
export function posicionSuave(s, anterior, fraccion) {
  if (!anterior || Math.hypot(s.x-anterior.x,s.z-anterior.z) > .5) return s;
  const f = Math.max(0, Math.min(1, fraccion));
  return { ...s, x: anterior.x+(s.x-anterior.x)*f, z: anterior.z+(s.z-anterior.z)*f };
}

// Lo mismo para otro personaje: además la altura y el giro, por el lado más corto.
export function poseSuave(s, anterior, fraccion) {
  const v = posicionSuave(s, anterior, fraccion);
  if (v === s) return s;
  const f = Math.max(0, Math.min(1, fraccion)), giro = Math.atan2(Math.sin(s.yaw - anterior.yaw), Math.cos(s.yaw - anterior.yaw));
  return { ...v, y: anterior.y + (s.y - anterior.y) * f, yaw: anterior.yaw + giro * f };
}
