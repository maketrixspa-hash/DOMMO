// Retroceso por arma: cada una tiene su propio patrón (cuánto sube, hacia dónde deriva, cuánto tarda en
// volver y cuánto sacude la vista). El patrón es fijo por número de disparo de la ráfaga, así se puede
// aprender a controlarlo, con un poco de variación aleatoria encima. Lo usan la práctica y el duelo en línea.
// Ángulos en radianes: pitch positivo sube la mira; yaw positivo la lleva a la izquierda.

export const RETROCESO = {
  // Fusil equilibrado: sube recto y parejo, deriva poco a la derecha y luego oscila suave. Recupera rápido.
  m4a1: {
    nombre: 'Sube recto y parejo; deriva leve a la derecha',
    vertical: 0.0105, subida: [0.55, 0.8, 1, 1.1], meseta: { desde: 11, factor: 0.42 },
    horizontal: [[6, -0.0013], [14, 0.0018], [22, -0.0016], [Infinity, 0.0014]],
    azar: 0.0014, maximo: 0.17, retardo: 0.13, recuperacion: 9, reinicio: 0.32, sacudida: 0.12, empuje: 1,
  },
  // Fusil pesado: patada fuerte, sube más y después barre a la izquierda y a la derecha (forma de S).
  ak47: {
    nombre: 'Patada fuerte; sube alto y barre izquierda-derecha',
    vertical: 0.0165, subida: [0.7, 0.95, 1.15, 1.25], meseta: { desde: 9, factor: 0.5 },
    horizontal: [[4, -0.0012], [11, 0.0052], [18, -0.0062], [24, 0.0048], [Infinity, -0.004]],
    azar: 0.0032, maximo: 0.24, retardo: 0.15, recuperacion: 6.5, reinicio: 0.45, sacudida: 0.3, empuje: 1.35,
  },
  // Pistola: cada disparo da un golpe seco hacia arriba que vuelve rápido; disparar seguido acumula.
  pistola: {
    nombre: 'Golpe seco por disparo; vuelve rápido',
    vertical: 0.021, subida: [1, 1.15, 1.3], meseta: { desde: 6, factor: 1.3 },
    horizontal: [[Infinity, 0]],
    azar: 0.0045, maximo: 0.12, retardo: 0.05, recuperacion: 15, reinicio: 0.3, sacudida: 0.18, empuje: 0.8,
  },
  // Francotirador: una patada grande que saca la mira del objetivo y vuelve lento.
  sniper: {
    nombre: 'Patada grande y sacudida; vuelve lento',
    vertical: 0.048, subida: [1], meseta: { desde: 2, factor: 1 },
    horizontal: [[Infinity, 0]],
    azar: 0.006, maximo: 0.09, retardo: 0.12, recuperacion: 3.6, reinicio: 1.3, sacudida: 1, empuje: 2.2,
  },
};

RETROCESO.subfusil = {
  nombre: 'Vibra rápido y sube poco; tiembla a los lados',
  vertical: 0.0072, subida: [0.5, 0.7, 0.9, 1], meseta: { desde: 10, factor: 0.5 },
  horizontal: [[8, 0.0016], [16, -0.0022], [Infinity, 0.0018]],
  azar: 0.0024, maximo: 0.13, retardo: 0.1, recuperacion: 11, reinicio: 0.28, sacudida: 0.1, empuje: 0.75,
};
RETROCESO.escopeta = {
  nombre: 'Un golpe fuerte por disparo; vuelve a tiempo para el siguiente',
  vertical: 0.04, subida: [1], meseta: { desde: 2, factor: 1 },
  horizontal: [[Infinity, 0]],
  azar: 0.006, maximo: 0.1, retardo: 0.08, recuperacion: 5, reinicio: 0.8, sacudida: 0.7, empuje: 1.9,
};

export const perfilRetroceso = (arma) => RETROCESO[arma] ?? RETROCESO.m4a1;

export function nuevoRetroceso() {
  return { pitch: 0, yaw: 0, disparos: 0, desde: Infinity, sacudida: 0 };
}

// Patada del disparo número n de la ráfaga (0 = primero), sin la parte aleatoria.
export function patronRetroceso(arma, n) {
  const p = perfilRetroceso(arma);
  const factor = n >= p.meseta.desde ? p.meseta.factor : p.subida[Math.min(n, p.subida.length - 1)];
  const dYaw = p.horizontal.find(([hasta]) => n < hasta)[1];
  return [p.vertical * factor, dYaw];
}

// Aplica un disparo. azar: () => [-1, 1]. Devuelve la patada aplicada [dPitch, dYaw].
export function aplicarDisparo(r, arma, azar = () => Math.random() * 2 - 1) {
  const p = perfilRetroceso(arma);
  if (r.desde > p.reinicio) r.disparos = 0; // pausa suficiente: la ráfaga vuelve a empezar
  const [base, lateral] = patronRetroceso(arma, r.disparos);
  const dPitch = base + azar() * p.azar * 0.5;
  const dYaw = lateral + azar() * p.azar;
  r.pitch = Math.min(p.maximo, r.pitch + dPitch);
  r.yaw = Math.max(-p.maximo * 0.6, Math.min(p.maximo * 0.6, r.yaw + dYaw));
  r.disparos++;
  r.desde = 0;
  r.sacudida = p.sacudida;
  return [dPitch, dYaw];
}

// Avanza el tiempo: tras un breve retardo la mira vuelve sola a su lugar, con la rapidez de cada arma.
export function pasoRetroceso(r, arma, dt) {
  const p = perfilRetroceso(arma);
  r.desde += dt;
  if (r.desde > p.retardo) {
    const k = Math.exp(-p.recuperacion * dt);
    r.pitch *= k;
    r.yaw *= k;
  }
  r.sacudida *= Math.exp(-dt * 18);
}

// Sacudida visual de la cámara (no cambia hacia dónde van las balas).
export function sacudidaCamara(r, t) {
  const s = r.sacudida * 0.006;
  return [Math.sin(t * 91) * s, Math.sin(t * 73 + 1.3) * s * 0.6];
}
