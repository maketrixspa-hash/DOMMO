// Emparejamiento de la cola competitiva pública. Primero agrupa por tipo de control (PC con PC, celular con
// celular); el juego cruzado es opcional y solo ocurre si ambos lo aceptan. Dentro de eso busca habilidad y
// latencia parecidas, y abre los márgenes a medida que la espera se alarga para que nadie quede sin rival.
export const EMPAREJAMIENTO = {
  habilidadBase: 100, habilidadPorSegundo: 20, habilidadMax: 800,
  latenciaBase: 60, latenciaPorSegundo: 8, latenciaMax: 300,
};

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
  const m = margenes(ahora - Math.min(a.desde, b.desde));
  const dh = Math.abs(a.puntaje - b.puntaje), dl = Math.abs((a.latencia ?? 0) - (b.latencia ?? 0));
  if (dh > m.habilidad || dl > m.latencia) return null;
  // Mismo control antes que juego cruzado, aunque ambos lo acepten.
  return dh / m.habilidad + dl / m.latencia + (a.control === b.control ? 0 : 0.5);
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
