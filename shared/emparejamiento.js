// Emparejamiento de la cola competitiva pública. Primero agrupa por tipo de control (PC con PC, celular con
// celular); el juego cruzado es opcional y solo ocurre si ambos lo aceptan. Dentro de eso busca habilidad y
// latencia parecidas, y abre los márgenes a medida que la espera se alarga para que nadie quede sin rival.
export const EMPAREJAMIENTO = {
  habilidadBase: 100, habilidadPorSegundo: 20, habilidadMax: 800,
  latenciaBase: 60, latenciaPorSegundo: 8, latenciaMax: 300,
  esperaOtraRegion: 20, // segundos antes de aceptar un rival de otra región
  esperaOtraArma: 8, // segundos sin rival con la misma arma antes de cruzar armas (cada uno juega con la suya)
};

// ¿Ya se puede emparejar con alguien que busca con otra arma? Los dos tienen que llevar la espera mínima:
// quien recién entra a la cola de su arma tiene unos segundos para encontrar un rival con la misma.
export function aceptaOtraArma(a, b, ahora) {
  const minimo = EMPAREJAMIENTO.esperaOtraArma * 1000;
  return ahora - a.desde >= minimo && ahora - b.desde >= minimo;
}

// Región aproximada a partir de la zona horaria del navegador (no se pide ubicación).
// Chile, Argentina, Uruguay y Paraguay forman el Cono Sur: entre ellos la latencia suele ser baja.
const REGIONES = {
  'America/Santiago': 'cl', 'America/Punta_Arenas': 'cl', 'Pacific/Easter': 'cl',
  'America/Argentina': 'ar', 'America/Buenos_Aires': 'ar', 'America/Montevideo': 'uy', 'America/Asuncion': 'py',
  'America/Lima': 'pe', 'America/La_Paz': 'bo', 'America/Bogota': 'co', 'America/Guayaquil': 'ec', 'America/Caracas': 've',
  'America/Sao_Paulo': 'br', 'America/Mexico_City': 'mx',
};
const CONO_SUR = new Set(['cl', 'ar', 'uy', 'py']);
export function regionDe(zonaHoraria = '') {
  const z = String(zonaHoraria);
  for (const [prefijo, r] of Object.entries(REGIONES)) if (z === prefijo || z.startsWith(prefijo + '/')) return r;
  if (z.startsWith('America/')) return 'am';
  if (z.startsWith('Europe/')) return 'eu';
  return z ? 'otra' : null;
}
// 0 misma región, 0,2 vecinas del Cono Sur, 0,6 lejos; null si todavía no se acepta.
export function distanciaRegion(a, b, esperaSeg) {
  if (!a.region || !b.region || a.region === b.region) return 0;
  if (CONO_SUR.has(a.region) && CONO_SUR.has(b.region)) return 0.2;
  return esperaSeg >= EMPAREJAMIENTO.esperaOtraRegion ? 0.6 : null;
}

// perfil: { puntaje, control: 'pc'|'tactil', cruzado: bool, latencia: ms, desde: ms (inicio de la espera) }
export function margenes(espera) {
  const E = EMPAREJAMIENTO, s = Math.max(0, espera / 1000);
  return {
    habilidad: Math.min(E.habilidadMax, E.habilidadBase + E.habilidadPorSegundo * s),
    latencia: Math.min(E.latenciaMax, E.latenciaBase + E.latenciaPorSegundo * s),
  };
}

export function mismoControlOCruzado(a, b) {
  return a.control === b.control || (a.cruzado && b.cruzado);
}

// Costo del emparejamiento (menor es mejor) o null si todavía no son compatibles.
export function costo(a, b, ahora) {
  if (!mismoControlOCruzado(a, b)) return null;
  const espera = ahora - Math.min(a.desde, b.desde);
  const region = distanciaRegion(a, b, espera / 1000);
  if (region === null) return null;
  const m = margenes(espera);
  const dh = Math.abs(a.puntaje - b.puntaje), dl = Math.abs((a.latencia ?? 0) - (b.latencia ?? 0));
  if (dh > m.habilidad || dl > m.latencia) return null;
  // Mismo control antes que juego cruzado, aunque ambos lo acepten.
  return dh / m.habilidad + dl / m.latencia + (a.control === b.control ? 0 : 0.5) + region;
}

export function elegirRival(solicitante, candidatos, ahora) {
  let mejor = null, mejorCosto = Infinity;
  for (const c of candidatos) {
    if (c === solicitante) continue;
    const x = costo(solicitante, c, ahora);
    if (x !== null && x < mejorCosto) { mejor = c; mejorCosto = x; }
  }
  return mejor;
}
