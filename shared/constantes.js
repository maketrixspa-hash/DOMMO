// Reglas y medidas compartidas por el cliente, las herramientas y (desde la entrega 2) el servidor autoritativo.
// Vega y Risco usan exactamente estos valores: las diferencias entre personajes son solo visuales.

export const JUGADOR = {
  radio: 0.35,
  alturaDePie: 1.8,
  alturaAgachado: 1.3,
  alturaTendido: .58,
  ojosDePie: 1.62,
  ojosAgachado: 1.15,
  ojosTendido: .43,
  // +3 % sobre la base anterior (5,2 · 2,6 · 2,0 · 1,06 m/s): se sentía lento al recorrer las arenas.
  velocidadCorrer: 5.356,
  velocidadCaminar: 2.678,
  velocidadAgachado: 2.06,
  velocidadTendido: 1.092,
  // Suelo: fricción y aceleración proporcionales (como los tácticos clásicos). Al soltar las teclas el
  // jugador frena en unos 0,35 s; si pulsa la dirección contraria (contrafrenado) frena en unos 0,12 s.
  acelerar: 5.5, // fracción de la velocidad deseada que se gana por segundo
  friccion: 5.2, // fracción de la velocidad que se pierde por segundo
  velocidadParada: 1.9, // bajo esta velocidad la fricción frena a ritmo constante
  aceleracionAire: 8,
  // Precisión: bajo este porcentaje de la velocidad de carrera el arma dispara como si estuviera quieta.
  umbralPrecision: 0.34,
  // Al recibir un impacto el jugador pierde velocidad (frenado por impacto) y la recupera en ~0,4 s.
  frenadoImpacto: 0.5,
  recuperaFrenado: 1.25,
  // Barrida: arrastrarse corriendo lanza al jugador agachado y deslizándose; al terminar se levanta (o sigue agachado si lo pide).
  impulsoBarrida: 1.7, // velocidad inicial, en veces la de carrera
  duracionBarrida: 0.8,
  friccionBarrida: 0.6, // fracción de la velocidad que se pierde por segundo durante la barrida
  minimoBarrida: 0.8, // fracción de la velocidad de carrera necesaria para barrerse
  enfriamientoBarrida: 0.8,
  // Asomarse por una esquina: los ojos (y la cabeza) se corren hacia el lado; inclinado se avanza a lo más caminando.
  inclinacionMax: 0.36, // metros
  velocidadInclinar: 6, // fracción de la inclinación completa por segundo (~0,17 s)
  gravedad: 16,
  alturaSalto: 1.0,
  alturaPaso: 0.45,
  saludMaxima: 100,
};

export const ARMA = {
  id: 'm4a1',
  nombre: 'M4A1',
  danoBase: 34,
  multiplicadores: { cabeza: 3, torso: 1, brazos: 0.75, piernas: 0.75 },
  intervalo: 0.11, // segundos entre disparos (~545 disparos por minuto)
  cargador: 30,
  reserva: 90,
  tiempoRecarga: 2.3,
  alcance: 200,
  dispersion: { base: 0.003, movimiento: 0.03, aire: 0.06, factorAgachado: 0.6, factorApuntar: 0.4 },
  retroceso: 0.01,
  zoom: 0.72,
  automatico: true,
  movilidad: 1, // factor sobre la velocidad de carrera
  movilidadApuntando: 1,
};

export const ARMAS = {
  m4a1: ARMA,
  ak47: {
    ...ARMA, id: 'ak47', nombre: 'AK-47', danoBase: 40, intervalo: 0.13, tiempoRecarga: 2.6,
    multiplicadores: { cabeza: 2.65, torso: 1, brazos: 0.75, piernas: 0.75 },
    dispersion: { ...ARMA.dispersion, base: 0.004, movimiento: 0.034 }, retroceso: 0.016, zoom: 0.70, movilidad: 0.97,
  },
  pistola: {
    ...ARMA, id: 'pistola', nombre: 'Pistola', danoBase: 26, intervalo: 0.24, cargador: 12, reserva: 36,
    multiplicadores: { cabeza: 2.4, torso: 1, brazos: 0.8, piernas: 0.8 },
    tiempoRecarga: 1.6, alcance: 75, dispersion: { ...ARMA.dispersion, base: 0.006, movimiento: 0.026 },
    retroceso: 0.013, zoom: 0.87, automatico: false, movilidad: 1.04,
  },
  sniper: {
    ...ARMA, id: 'sniper', nombre: 'Francotirador', danoBase: 90, intervalo: 1.15, cargador: 5, reserva: 20,
    multiplicadores: { cabeza: 1.5, torso: 1, brazos: 0.7, piernas: 0.7 },
    tiempoRecarga: 3.0, alcance: 265,
    dispersion: { ...ARMA.dispersion, base: 0.022, movimiento: 0.08, aire: 0.09, factorApuntar: 0.08 },
    retroceso: 0.026, zoom: 0.24, automatico: false, // visor de unos 12° de campo
    movilidad: 0.88, movilidadApuntando: 0.55, // pesado; con el visor puesto se avanza despacio
    // Atraviesa murallas de hasta `muro` metros (medidos por donde pasa la bala) y madera; cada capa le quita daño.
    // Rocas, contenedores, lomas y coberturas macizas la siguen deteniendo.
    perfora: { muro: 0.8, capas: 3, solido: 0.6, madera: 0.85 },
  },
};

// Armas de la temporada 1: subfusil para rondas sin plata y escopeta para pasillos.
ARMAS.subfusil = {
  ...ARMA, id: 'subfusil', nombre: 'Subfusil', danoBase: 25, intervalo: 0.075, cargador: 32, reserva: 96, tiempoRecarga: 2.0,
  multiplicadores: { cabeza: 2.6, torso: 1, brazos: 0.8, piernas: 0.8 }, alcance: 90,
  dispersion: { ...ARMA.dispersion, base: 0.0055, movimiento: 0.018, aire: 0.05 }, // preciso corriendo, impreciso lejos
  retroceso: 0.008, zoom: 0.8, movilidad: 1.07,
};
// Escopeta: 8 perdigones por disparo en un cono; mata de un tiro a corta distancia y casi no sirve lejos.
ARMAS.escopeta = {
  ...ARMA, id: 'escopeta', nombre: 'Escopeta', danoBase: 17, perdigones: 8, cono: 0.05, intervalo: 0.85, cargador: 6, reserva: 24,
  multiplicadores: { cabeza: 2, torso: 1, brazos: 0.75, piernas: 0.75 }, tiempoRecarga: 2.8, alcance: 32,
  dispersion: { ...ARMA.dispersion, base: 0.004, movimiento: 0.02, aire: 0.05, factorApuntar: 0.7 },
  retroceso: 0.03, zoom: 0.86, automatico: false, movilidad: 1.0,
};

// Direcciones de los perdigones (o una sola para las demás armas). azar: () => número en [-1, 1].
export function rayosDeDisparo(arma, dispersion, azar) {
  const n = arma.perdigones ?? 1;
  if (n === 1) return [dispersion];
  return Array.from({ length: n }, () => Math.max(dispersion, arma.cono) * (0.35 + 0.65 * Math.abs(azar())));
}

export function esArma(id) { return typeof id === 'string' && Object.hasOwn(ARMAS, id); }
export function armaPorId(id) { return esArma(id) ? ARMAS[id] : ARMA; }

// Cuchillo: clic izquierdo = corte rápido (se repite al mantener); clic derecho = gancho fuerte (un golpe por clic).
// impacto: segundos desde el clic hasta que el gancho llega al frente en la animación (cuadro clave 0,5 de 0,6 s); recién ahí hace daño.
export const CUCHILLO = {
  alcance: 1.7,
  factorMovimiento: 1.07,
  golpes: { rapido: { dano: 10, intervalo: 0.32 }, gancho: { dano: 50, intervalo: 0.95, impacto: 0.3 } },
};

export const TIEMPO_CAMBIO_ARMA = 0.24;

// Daño entero por zona: cabeza 102 (elimina), torso 34, brazos y piernas 26.
export function danoPorZona(zona, arma = ARMA) {
  return Math.round(arma.danoBase * (arma.multiplicadores[zona] ?? 1));
}

// Zonas de impacto en espacio local del jugador (pies en el origen, mirando hacia -z).
// c = centro, m = medias dimensiones. Idénticas para ambos personajes.
export const ZONAS_IMPACTO = {
  dePie: [
    { zona: 'cabeza', c: [0, 1.645, 0], m: [0.13, 0.135, 0.14] },
    { zona: 'torso', c: [0, 1.22, 0], m: [0.22, 0.28, 0.14] },
    { zona: 'brazos', c: [-0.29, 1.2, -0.1], m: [0.07, 0.26, 0.17] },
    { zona: 'brazos', c: [0.29, 1.2, -0.1], m: [0.07, 0.26, 0.17] },
    { zona: 'piernas', c: [0, 0.47, 0], m: [0.2, 0.47, 0.13] },
  ],
  agachado: [
    { zona: 'cabeza', c: [0, 1.17, -0.05], m: [0.13, 0.135, 0.14] },
    { zona: 'torso', c: [0, 0.78, -0.02], m: [0.22, 0.26, 0.15] },
    { zona: 'brazos', c: [-0.29, 0.78, -0.14], m: [0.07, 0.24, 0.17] },
    { zona: 'brazos', c: [0.29, 0.78, -0.14], m: [0.07, 0.24, 0.17] },
    { zona: 'piernas', c: [0, 0.26, -0.05], m: [0.2, 0.26, 0.24] },
  ],
  tendido: [
    { zona: 'cabeza', c: [0, .43, -.68], m: [.135, .128, .126] },
    { zona: 'torso', c: [0, .291, -.26], m: [.22, .14, .29] },
    { zona: 'brazos', c: [-.24, .23, -.63], m: [.085, .13, .28] },
    { zona: 'brazos', c: [.24, .23, -.63], m: [.085, .13, .28] },
    { zona: 'piernas', c: [0, .194, .38], m: [.20, .14, .44] },
  ],
};

// Reglas del duelo (la entrega 2 las ejecuta en el servidor).
export const DUELO = {
  rondasParaGanar: 4, // al mejor de 7
  duracionRonda: 120, // al llegar a 0 explota la bomba y sigue la muerte súbita
  // Muerte súbita sin reloj tras la bomba. Tope de seguridad: si en 3 minutos más nadie cae, la ronda queda empatada
  // (evita salas eternas si los dos se esconden o dejan el control).
  muerteSubitaMax: 180,
  empatesConsecutivosParaCerrar: 2,
  pausaEntreRondas: 4,
};
export const TEXTO_META = `Al mejor de ${DUELO.rondasParaGanar * 2 - 1} · gana quien llegue a ${DUELO.rondasParaGanar}`;
