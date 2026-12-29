// Emparejamiento de la cola competitiva pública. Primero agrupa por tipo de control (PC con PC, celular con
// celular); el juego cruzado es opcional y solo ocurre si ambos lo aceptan. Dentro de eso busca habilidad y
// latencia parecidas, y abre los márgenes a medida que la espera se alarga para que nadie quede sin rival.
import { rangoDe, HABILIDAD } from './habilidad.js';
export const EMPAREJAMIENTO = {
  // Primeros segundos: solo rivales del mismo rango (o a pocos puntos, para quien está justo en el límite entre dos).
  // Después se acepta cada vez más diferencia, para que nadie quede sin rival.
  esperaRango: 30, bordeRango: 50,
  habilidadBase: 150, habilidadPorSegundo: 20, habilidadMax: 800,
  latenciaBase: 60, latenciaPorSegundo: 8, latenciaMax: 300,
  esperaOtraRegion: 20, // segundos antes de aceptar un rival de otra región
};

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
    habilidad: Math.min(E.habilidadMax, E.habilidadBase + E.habilidadPorSegundo * Math.max(0, s - E.esperaRango)),
    latencia: Math.min(E.latenciaMax, E.latenciaBase + E.latenciaPorSegundo * s),
  };
}

export function mismoControlOCruzado(a, b) {
  return a.control === b.control || (a.cruzado && b.cruzado);
}

const rango = (puntaje) => rangoDe(puntaje, HABILIDAD.partidasCalibracion).id;
export const mismoRango = (a, b) => rango(a.puntaje) === rango(b.puntaje) || Math.abs(a.puntaje - b.puntaje) <= EMPAREJAMIENTO.bordeRango;

// En qué va la búsqueda, para contárselo a quien espera: 'rango', 'cercanos' o 'todos'.
export function etapaDeBusqueda(segundos) {
  if (segundos < EMPAREJAMIENTO.esperaRango) return 'rango';
  return margenes(segundos * 1000).habilidad < EMPAREJAMIENTO.habilidadMax ? 'cercanos' : 'todos';
}

// Costo del emparejamiento (menor es mejor) o null si todavía no son compatibles.
export function costo(a, b, ahora) {
  if (!mismoControlOCruzado(a, b)) return null;
  const espera = ahora - Math.min(a.desde, b.desde);
  const region = distanciaRegion(a, b, espera / 1000);
  if (region === null) return null;
  const m = margenes(espera);
  const dh = Math.abs(a.puntaje - b.puntaje), dl = Math.abs((a.latencia ?? 0) - (b.latencia ?? 0));
  if (dl > m.latencia || !(mismoRango(a, b) || (espera >= EMPAREJAMIENTO.esperaRango * 1000 && dh <= m.habilidad))) return null;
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
