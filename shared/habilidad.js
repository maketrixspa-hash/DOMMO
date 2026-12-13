// Puntaje de habilidad (tipo Elo) y rangos visibles. Las primeras partidas calibran: mueven más el puntaje.
export const HABILIDAD = { inicial: 1000, partidasCalibracion: 5, kCalibracion: 48, kNormal: 24 };

export const RANGOS = [
  { id: 'bronce', nombre: 'Bronce', desde: -Infinity },
  { id: 'plata', nombre: 'Plata', desde: 950 },
  { id: 'oro', nombre: 'Oro', desde: 1100 },
  { id: 'elite', nombre: 'Élite', desde: 1250 },
];

export function rangoDe(puntaje, partidas) {
  if (partidas < HABILIDAD.partidasCalibracion) {
    return { id: 'calibrando', nombre: `Calibrando (${partidas}/${HABILIDAD.partidasCalibracion})`, calibrando: true };
  }
  let r = RANGOS[0];
  for (const x of RANGOS) if (puntaje >= x.desde) r = x;
  return { id: r.id, nombre: r.nombre, calibrando: false };
}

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
