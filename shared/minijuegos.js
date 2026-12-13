// Minijuegos competitivos (etapa 5): puntería contra dianas y recorrido contrarreloj en el Patio Ferroviario.
// Ambos participantes reciben el mismo desafío (misma semilla) y el servidor valida el resultado repitiendo
// el registro de la partida con este mismo código: nadie puede mandar "hice 5.000 puntos" sin haberlos hecho.
import { JUGADOR } from './constantes.js';
import { crearEstadoJugador, pasoFisico } from './fisica.js';
import { rayoMundo, hayLineaDeVision } from './geometria.js';
import { direccionDisparo } from './impactos.js';
import { azarConSemilla } from './jugador.js';

export const HZ = 60;
export const PASO_MJ = 1 / HZ;
const r4 = (v) => Math.round(v * 1e4) / 1e4;
const r2 = (v) => Math.round(v * 100) / 100;

// ------------------------------------------------------------------ puntería
export const PUNTERIA = {
  id: 'punteria', nombre: 'Puntería contra dianas',
  tirador: { x: 0, z: 21, yaw: 0 }, // en el Patio Sur, mirando hacia el norte
  dianas: 30, inicio: 1.0, intervalo: 1.5, vida: 1.4, radio: 0.35,
  cadenciaMin: 6, // ticks entre disparos (10 por segundo)
  giroMaxPorTick: 0.5, // rad: más rápido que eso no lo hace una mano
};
export const ticksPunteria = () => Math.round((PUNTERIA.inicio + PUNTERIA.dianas * PUNTERIA.intervalo + 1) * HZ);
export const ojoTirador = () => [PUNTERIA.tirador.x, JUGADOR.ojosDePie, PUNTERIA.tirador.z];

// Dianas del desafío: misma semilla → mismas posiciones y tiempos en cliente y servidor.
export function dianasDe(semilla, mapa) {
  const azar = azarConSemilla(semilla);
  const ojo = ojoTirador();
  const lista = [];
  for (let i = 0; i < PUNTERIA.dianas; i++) {
    let p = null;
    for (let intento = 0; intento < 200 && !p; intento++) {
      const x = -20 + azar() * 40, z = -26 + azar() * 38, y = 0.5 + azar() * 2.6;
      const d = Math.hypot(x - ojo[0], z - ojo[2]);
      if (d < 8 || d > 48 || z > ojo[2] - 6) continue;
      if (!hayLineaDeVision(mapa.cajas, ojo, [x, y, z])) continue;
      if (mapa.cajas.some((b) => b.colision && y > b.y0 - PUNTERIA.radio && y < b.y1 + PUNTERIA.radio && Math.abs(x - b.cx) < b.hw + 0.6 && Math.abs(z - b.cz) < b.hd + 0.6)) continue;
      p = { x: r2(x), y: r2(y), z: r2(z) };
    }
    p ??= { x: 0, y: 1.5, z: 8 };
    const t0 = Math.round((PUNTERIA.inicio + i * PUNTERIA.intervalo) * HZ);
    lista.push({ ...p, t0, t1: t0 + Math.round(PUNTERIA.vida * HZ) });
  }
  return lista;
}

// Rayo contra esfera: distancia t o null.
function rayoEsfera(o, d, c, r) {
  const ox = o[0] - c.x, oy = o[1] - c.y, oz = o[2] - c.z;
  const b = ox * d[0] + oy * d[1] + oz * d[2];
  const cc = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - cc;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t > 0 ? t : null;
}

// Un disparo en el tick k con mira (yaw, pitch). Devuelve el impacto o null (sin daño a dianas ya tocadas).
export function disparoPunteria(mapa, dianas, tocadas, k, yaw, pitch) {
  const o = ojoTirador(), d = direccionDisparo(yaw, pitch, 0);
  const muro = rayoMundo(mapa.cajas, o[0], o[1], o[2], d[0], d[1], d[2], 200);
  let mejor = null;
  dianas.forEach((c, i) => {
    if (tocadas.has(i) || k < c.t0 || k >= c.t1) return;
    const t = rayoEsfera(o, d, c, PUNTERIA.radio);
    if (t === null || (muro && muro.t < t) || (mejor && mejor.t < t)) return;
    // Distancia del centro de la diana al rayo (lo que el jugador ve como "qué tan al centro").
    const v = [c.x - o[0], c.y - o[1], c.z - o[2]];
    const proy = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
    const dc = Math.hypot(v[0] - d[0] * proy, v[1] - d[1] * proy, v[2] - d[2] * proy);
    const precision = Math.max(0, 1 - dc / PUNTERIA.radio);
    const rapidez = Math.max(0, 1 - (k - c.t0) / (c.t1 - c.t0));
    mejor = { i, t, puntos: 100 + Math.round(50 * precision) + Math.round(50 * rapidez), precision, rapidez };
  });
  return mejor;
}

// registro: { mira: [[yaw, pitch], ...] un par por tick, disparos: [k, ...] ticks con disparo }
export function validarPunteria(semilla, mapa, registro) {
  const n = ticksPunteria();
  const mira = registro?.mira, disparos = registro?.disparos;
  if (!Array.isArray(mira) || !Array.isArray(disparos) || mira.length < 1 || mira.length > n) return { valido: false, motivo: 'formato' };
  for (let k = 0; k < mira.length; k++) {
    const m = mira[k];
    if (!Array.isArray(m) || !Number.isFinite(m[0]) || !Number.isFinite(m[1]) || Math.abs(m[1]) > 1.46) return { valido: false, motivo: 'formato' };
    if (k > 0 && (Math.abs(m[0] - mira[k - 1][0]) > PUNTERIA.giroMaxPorTick || Math.abs(m[1] - mira[k - 1][1]) > PUNTERIA.giroMaxPorTick)) {
      return { valido: false, motivo: 'giro_imposible' };
    }
  }
  const dianas = dianasDe(semilla, mapa), tocadas = new Set();
  let puntaje = 0, previo = -Infinity, centro = 0;
  const tiempos = [];
  for (const k of disparos) {
    if (!Number.isInteger(k) || k < 0 || k >= mira.length || k - previo < PUNTERIA.cadenciaMin) return { valido: false, motivo: 'cadencia' };
    previo = k;
    const imp = disparoPunteria(mapa, dianas, tocadas, k, mira[k][0], mira[k][1]);
    if (imp) {
      tocadas.add(imp.i);
      puntaje += imp.puntos;
      centro += imp.precision;
      tiempos.push(k - dianas[imp.i].t0);
    }
  }
  const aciertos = tocadas.size;
  tiempos.sort((a, b) => a - b);
  const medio = Math.floor(tiempos.length / 2);
  const mediana = tiempos.length >= 3 ? (tiempos[medio] + tiempos[Math.floor((tiempos.length - 1) / 2)]) / 2 : null;
  return {
    valido: true, completo: mira.length === n, puntaje, aciertos, disparos: disparos.length,
    precision: disparos.length ? Math.round((aciertos / disparos.length) * 100) : 0,
    centralidad: aciertos ? Math.round(centro * 100 / aciertos) : null,
    medianaDianaMs: mediana === null ? null : Math.round(mediana * 1000 / HZ),
  };
}

export const miraRegistro = (yaw, pitch) => [r4(yaw), r4(pitch)];

// ------------------------------------------------------------------ recorrido contrarreloj
const ANDEN = 1.2;
export const RECORRIDO = {
  id: 'recorrido', nombre: 'Recorrido contrarreloj',
  salida: { x: 0, z: 33, yaw: 0 }, // aparición A (Bodega Sur)
  limite: 180, // segundos
  radio: 1.6,
  // Bodega Oeste por la puerta lateral → entrepiso por la escalera → portón → Andén Oeste → norte del vagón → Andén Este.
  puntos: [
    { x: -5.6, y: 0, z: 33, nombre: 'Bodega por la puerta lateral' },
    { x: -9.0, y: 3, z: 31.7, nombre: 'Entrepiso' },
    { x: -8.5, y: 0, z: 27.5, nombre: 'Portón al patio' },
    { x: -17.5, y: ANDEN, z: 0, nombre: 'Andén Oeste' },
    { x: 0, y: 0, z: -11, nombre: 'Norte del vagón' },
    { x: 17.2, y: ANDEN, z: 0, nombre: 'Meta: Andén Este' },
  ],
};

// Entrada compacta por tick: [adelante, derecha, yaw, banderas] (1 saltar, 2 agachar, 4 caminar).
export const entradaRecorrido = (adelante, derecha, yaw, { saltar = false, agachar = false, caminar = false } = {}) =>
  [r2(Math.max(-1, Math.min(1, adelante))), r2(Math.max(-1, Math.min(1, derecha))), r4(yaw), (saltar ? 1 : 0) | (agachar ? 2 : 0) | (caminar ? 4 : 0)];

export function nuevoCorredor() {
  const s = crearEstadoJugador(RECORRIDO.salida.x, 0, RECORRIDO.salida.z, RECORRIDO.salida.yaw);
  return { s, siguiente: 0, ticks: 0, terminado: false };
}

// Un paso del recorrido (cliente y servidor usan exactamente esto). Devuelve el índice del punto alcanzado o -1.
export function pasoRecorrido(c, ent, mapa) {
  if (c.terminado) return -1;
  const [ad, de, yaw, f] = ent;
  c.s.yaw = yaw;
  pasoFisico(c.s, { adelante: ad, derecha: de, saltar: !!(f & 1), agachar: !!(f & 2), caminar: !!(f & 4) }, PASO_MJ, mapa);
  c.ticks++;
  const p = RECORRIDO.puntos[c.siguiente];
  if (Math.hypot(c.s.x - p.x, c.s.z - p.z) < RECORRIDO.radio && Math.abs(c.s.y - p.y) < 1.0) {
    c.siguiente++;
    if (c.siguiente === RECORRIDO.puntos.length) c.terminado = true;
    return c.siguiente - 1;
  }
  return -1;
}

// registro: { entradas: [[ad, de, yaw, f], ...] } un elemento por tick.
export function validarRecorrido(mapa, registro) {
  const e = registro?.entradas;
  if (!Array.isArray(e) || e.length < 1 || e.length > RECORRIDO.limite * HZ) return { valido: false, motivo: 'formato' };
  const c = nuevoCorredor();
  const parciales = [];
  for (let k = 0; k < e.length && !c.terminado; k++) {
    const x = e[k];
    if (!Array.isArray(x) || x.length !== 4 || !x.slice(0, 3).every(Number.isFinite) || Math.abs(x[0]) > 1 || Math.abs(x[1]) > 1 || !Number.isInteger(x[3])) {
      return { valido: false, motivo: 'formato' };
    }
    if (pasoRecorrido(c, x, mapa) >= 0) parciales.push(Math.round(c.ticks / HZ * 1000) / 1000);
  }
  return c.terminado
    ? { valido: true, completo: true, tiempo: parciales.at(-1), puntos: c.siguiente, parciales }
    : { valido: true, completo: false, tiempo: null, puntos: c.siguiente, parciales };
}

// ------------------------------------------------------------------ comparación y clasificación
export const MINIJUEGOS = { punteria: PUNTERIA, recorrido: RECORRIDO };

// ¿Es a mejor que b? (puntería: más puntaje; recorrido: menos tiempo, y completo antes que incompleto).
export function mejorResultado(tipo, a, b) {
  if (!b) return true;
  if (!a) return false;
  if (tipo === 'punteria') return a.puntaje > b.puntaje;
  if (a.completo !== b.completo) return a.completo;
  if (!a.completo) return a.puntos > b.puntos;
  return a.tiempo < b.tiempo;
}
