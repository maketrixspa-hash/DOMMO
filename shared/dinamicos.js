// Objetos del mapa que cambian durante la ronda: vidrio y coberturas de madera que se rompen, y puertas.
// Mismo código en el servidor (autoritativo) y en el cliente (práctica y predicción). Cada duelo trabaja sobre
// su propia copia del mapa: las cajas dinámicas se copian y el resto se comparte.
import { rayoVsCaja, huellaToca } from './geometria.js';
import { JUGADOR } from './constantes.js';

export const PUERTA = { alcance: 2.3, espera: 0.45 };

export const esDinamica = (b) => b.vida > 0 || !!b.puerta;

export function clonarMundo(mapa) {
  if (mapa.copiaDinamica) return mapa;
  const cajas = mapa.cajas.map((b) => {
    if (!esDinamica(b)) return b;
    const c = { ...b, vidaMax: b.vida ?? 0, colisionBase: b.colisionCerrada ?? b.colision, opacaBase: b.opacaCerrada ?? b.opaca, rota: false, abierta: false };
    if (c.puerta && c.abiertaInicial) fijarPuerta(c, true);
    return c;
  });
  if (mapa.cajas.terreno) cajas.terreno = mapa.cajas.terreno;
  return { ...mapa, cajas, copiaDinamica: true };
}

export const dinamicas = (mundo) => mundo.cajas.filter((b) => b.vidaMax !== undefined);

export function reiniciarDinamicos(mundo) {
  for (const b of dinamicas(mundo)) {
    b.vida = b.vidaMax; b.rota = false; b.abierta = false;
    b.colision = b.colisionBase; b.opaca = b.opacaBase;
    if (b.puerta && b.abiertaInicial) fijarPuerta(b, true);
  }
}

function romper(b) { b.rota = true; b.vida = 0; b.colision = false; b.opaca = false; }

export function fijarPuerta(b, abierta) {
  b.abierta = abierta;
  b.colision = abierta ? false : b.colisionBase;
  b.opaca = abierta ? false : b.opacaBase;
}

// Daño de una bala a lo que cruza hasta `hasta` metros: devuelve los ids que se rompieron.
export function danarCajas(mundo, origen, dir, hasta, dano) {
  const rotas = [];
  if (!mundo.copiaDinamica || !(dano > 0)) return rotas;
  const [ox, oy, oz] = origen, [dx, dy, dz] = dir;
  for (const b of mundo.cajas) {
    if (!(b.vidaMax > 0) || b.rota) continue;
    if (!rayoVsCaja(b, ox, oy, oz, dx, dy, dz, hasta + 0.02)) continue;
    b.vida -= dano;
    if (b.vida <= 0) { romper(b); rotas.push(b.id); }
  }
  return rotas;
}

// Abre o cierra la puerta más cercana delante del jugador. No cierra sobre alguien que esté en el vano.
export function alternarPuerta(mundo, s, ocupantes = []) {
  let mejor = null, dMejor = Infinity;
  for (const b of mundo.cajas) {
    if (!b.puerta || !huellaToca(b, s.x, s.z, PUERTA.alcance)) continue;
    const d = Math.hypot(b.cx - s.x, b.cz - s.z);
    if (d < dMejor) { dMejor = d; mejor = b; }
  }
  if (!mejor) return null;
  const abrir = !mejor.abierta;
  if (!abrir && ocupantes.some((o) => huellaToca(mejor, o.x, o.z, JUGADOR.radio))) return null;
  fijarPuerta(mejor, abrir);
  return { id: mejor.id, abierta: abrir };
}

export const puertaCerca = (mundo, s) => mundo.cajas.some((b) => b.puerta && huellaToca(b, s.x, s.z, PUERTA.alcance));

// Estado compacto para la instantánea (quien entra tarde o mira la sala lo recibe completo).
export function estadoDinamicos(mundo) {
  const rotas = [], abiertas = [];
  for (const b of dinamicas(mundo)) { if (b.rota) rotas.push(b.id); if (b.abierta) abiertas.push(b.id); }
  return { rotas, abiertas };
}

// Aplica un estado recibido; devuelve los cambios para actualizar la escena.
export function aplicarEstadoDinamicos(mundo, { rotas = [], abiertas = [] } = {}) {
  const cambios = [];
  for (const b of dinamicas(mundo)) {
    const debeRota = rotas.includes(b.id);
    if (debeRota && !b.rota) { romper(b); cambios.push({ id: b.id, rota: true }); }
    if (!debeRota && b.rota) { b.rota = false; b.vida = b.vidaMax; b.colision = b.colisionBase; b.opaca = b.opacaBase; cambios.push({ id: b.id, rota: false }); }
    const debeAbierta = abiertas.includes(b.id);
    if (b.puerta && debeAbierta !== b.abierta) { fijarPuerta(b, debeAbierta); cambios.push({ id: b.id, abierta: debeAbierta }); }
  }
  return cambios;
}
