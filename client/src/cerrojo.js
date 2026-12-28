// Tiempos del cerrojo del francotirador después de disparar (segundos). La grabación trae dos golpes, al abrir y
// 0,46 s después al cerrar: la animación los sigue. Todo cabe en los 1,15 s que el rifle espera entre tiros.
export const CERROJO = { baja: .18, toma: .26, abre: .30, atras: .43, avanza: .55, adelante: .74, cierra: .80, vuelve: 1.04 };

const suave = (t) => t * t * (3 - 2 * t);
const tramo = (t, a, b) => suave(Math.min(1, Math.max(0, (t - a) / (b - a))));

// mano: 0 en la empuñadura, 1 en el pomo. giro: palanca levantada. atras: recorrido. t < 0 es en reposo.
export function poseCerrojo(t) {
  const c = CERROJO;
  if (t < 0 || t >= c.vuelve) return { mano: 0, giro: 0, atras: 0, activo: false, vaina: false, bala: 0 };
  return {
    activo: true,
    mano: tramo(t, .08, c.toma) * (1 - tramo(t, c.cierra, c.vuelve)),
    giro: tramo(t, c.toma, c.abre + .02) * (1 - tramo(t, c.adelante, c.cierra)),
    atras: tramo(t, c.abre, c.atras) * (1 - tramo(t, c.avanza, c.adelante)),
    vaina: t >= c.abre && t < c.atras, // la vaina vacía sale con el cerrojo
    bala: t >= c.avanza && t < c.adelante ? .001 + tramo(t, c.avanza, c.adelante) : 0, // la bala nueva entra a la recámara
  };
}
