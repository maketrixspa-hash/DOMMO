// Puntaje de habilidad (tipo Elo) y rangos visibles. Las primeras partidas calibran: mueven más el puntaje.
export const HABILIDAD = { inicial: 1000, partidasCalibracion: 10, kCalibracion: 48, kNormal: 24 };

// Ocho rangos con cinco medallas cada uno. Cada 15 puntos dan una medalla y la quinta sube al rango siguiente;
// al perder puntos también se pierden medallas. Quien baja del comienzo de Cobre sigue en Cobre, sin medallas.
export const MEDALLAS_POR_RANGO = 5;
export const PUNTOS_POR_MEDALLA = 15;
const PUNTOS_POR_RANGO = MEDALLAS_POR_RANGO * PUNTOS_POR_MEDALLA;
export const RANGOS = [
  ['cobre', 'Cobre'], ['plata', 'Plata'], ['oro', 'Oro'], ['diamante', 'Diamante'],
  ['maestro', 'Maestro'], ['elite', 'Élite'], ['titan', 'Titán'], ['leyenda', 'Leyenda'],
].map(([id, nombre], i) => ({ id, nombre, desde: 875 + i * PUNTOS_POR_RANGO }));
// Puntaje con que se gana la medalla n (1 a 5) de un rango.
export const puntajeDeMedalla = (rango, n) => rango.desde + n * PUNTOS_POR_MEDALLA;

export function rangoDe(puntaje, partidas) {
  if (partidas < HABILIDAD.partidasCalibracion) {
    return { id: 'calibrando', nombre: `Calibrando (${partidas}/${HABILIDAD.partidasCalibracion})`, calibrando: true, medallas: 0, jugadas: partidas };
  }
  let i = 0;
  while (i < RANGOS.length - 1 && puntaje >= RANGOS[i + 1].desde) i++;
  const r = RANGOS[i];
  const medallas = Math.min(MEDALLAS_POR_RANGO, Math.max(0, Math.floor((puntaje - r.desde) / PUNTOS_POR_MEDALLA)));
  return {
    id: r.id, nombre: r.nombre, calibrando: false, medallas,
    // Puntos para la medalla que viene y el rango al que se sube con la quinta (null en lo más alto).
    faltan: medallas < MEDALLAS_POR_RANGO ? puntajeDeMedalla(r, medallas + 1) - puntaje : null,
    siguiente: RANGOS[i + 1]?.nombre ?? null,
  };
}

// Medallas ganadas desde Cobre: sirve para saber cuántas se ganaron o perdieron en un duelo.
export const medallasTotales = (r) => Math.max(0, RANGOS.findIndex((x) => x.id === r.id)) * MEDALLAS_POR_RANGO + r.medallas;

export const esperado = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));
const k = (partidas) => (partidas < HABILIDAD.partidasCalibracion ? HABILIDAD.kCalibracion : HABILIDAD.kNormal);

// a, b: { puntaje, partidas } antes del duelo. resultadoA: 1 gana A, 0 gana B, 0,5 duelo sin ganador.
export function actualizarPuntajes(a, b, resultadoA) {
  const ea = esperado(a.puntaje, b.puntaje);
  return {
    a: Math.round(a.puntaje + k(a.partidas) * (resultadoA - ea)),
    b: Math.round(b.puntaje + k(b.partidas) * ((1 - resultadoA) - (1 - ea))),
  };
}
