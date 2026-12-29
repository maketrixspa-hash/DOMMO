// Zonas de impacto en el mundo y resolución de disparos (mismo código en cliente y servidor).
import { ARMA, CUCHILLO, JUGADOR, ZONAS_IMPACTO, armaPorId, danoPorZona } from './constantes.js';
import { caja, rayoVsCaja, rayoMundo, salidaDeCaja } from './geometria.js';
import { ladera as ladearSuelo } from './terreno.js';

// Cajas de impacto en coordenadas de mundo para un jugador { x, y, z, yaw, agachado }.
// Tendido en una loma, el cuerpo sigue la ladera (igual que se dibuja): cada zona sube o baja con el suelo que pisa.
export function cajasDeImpacto(j, terreno = null) {
  const zonas = j.tendido ? ZONAS_IMPACTO.tendido : j.agachado ? ZONAS_IMPACTO.agachado : ZONAS_IMPACTO.dePie;
  const c = Math.cos(j.yaw), s = Math.sin(j.yaw);
  // Asomado: la cabeza se corre entera hacia el lado, el torso a medias y las piernas no se mueven.
  const corrimiento = (j.tendido ? 0 : j.inclinacion || 0) * JUGADOR.inclinacionMax;
  return zonas.map((zn) => {
    const [lx0, ly, lz] = zn.c;
    const lx = lx0 + corrimiento * Math.min(1, Math.max(0, (ly - .8) / .8));
    const wx = j.x + lx * c + lz * s;
    const wz = j.z - lx * s + lz * c;
    const ladera = terreno && j.tendido ? ladearSuelo(terreno, j.x, j.z, wx, wz) : 0;
    const b = caja({ x: wx, z: wz, w: zn.m[0] * 2, d: zn.m[2] * 2, h: zn.m[1] * 2, y0: j.y + ladera + ly - zn.m[1], rot: j.yaw });
    b.zona = zn.zona;
    return b;
  });
}

export function rayoContraJugador(j, ox, oy, oz, dx, dy, dz, tMax = Infinity, terreno = null) {
  let mejor = null;
  for (const b of cajasDeImpacto(j, terreno)) {
    const r = rayoVsCaja(b, ox, oy, oz, dx, dy, dz, mejor ? mejor.t : tMax);
    if (r && (!mejor || r.t < mejor.t)) mejor = { t: r.t, n: r.n, zona: b.zona };
  }
  return mejor;
}

// Todas las armas de fuego cruzan hasta dos tablas; el francotirador también murallas (ARMAS.sniper.perfora).
const PERFORA = { muro: 0, capas: 2, solido: 1, madera: .58 };

// Primero se encuentra el blanco o muro que detiene la bala. Solo cuentan las capas que lo preceden.
export function resolverDisparo(mundo, jugadores, idTirador, origen, dir, alcance, arma = ARMA, penetrar = true) {
  const [ox, oy, oz] = origen, [dx, dy, dz] = dir;
  const bloquea = (b) => b.opaca && b.colision !== false;
  const P = arma.perfora ?? PERFORA;
  // Capa que la bala puede cruzar: { t, n, salida } o null si no la toca o si la detiene.
  const capa = (b, hasta) => {
    if (b.material !== 'madera' && !P.muro) return null;
    const r = rayoVsCaja(b, ox, oy, oz, dx, dy, dz, hasta);
    if (!r) return null;
    const s = salidaDeCaja(b, ox, oy, oz, dx, dy, dz, r.t);
    return b.material === 'madera' || s.t - r.t <= P.muro ? { ...r, salida: s } : null;
  };
  let pared = rayoMundo(mundo.cajas, ox, oy, oz, dx, dy, dz, alcance, (b) => bloquea(b) && (!penetrar || !capa(b, alcance)));
  // El suelo (y = 0, o el fondo de las trincheras) también detiene la bala y deja marca.
  const piso = mundo.cajas.terreno?.min ?? 0;
  if (dy < -1e-6 && oy > piso) {
    const tSuelo = (piso - oy) / dy;
    if (tSuelo < (pared ? pared.t : alcance)) pared = { t: tSuelo, n: [0, 1, 0], caja: { id: null } };
  }
  let tope = pared ? pared.t : alcance;
  let impacto = null;
  for (const j of jugadores) {
    if (j.id === idTirador || !j.vivo) continue;
    const r = rayoContraJugador(j.estado, ox, oy, oz, dx, dy, dz, tope, mundo.cajas.terreno);
    if (r && r.t < tope) { tope = r.t; impacto = { tipo: 'jugador', id: j.id, zona: r.zona, dano: danoPorZona(r.zona, arma), t: r.t, n: r.n }; }
  }
  if (!impacto && pared) impacto = { tipo: 'mundo', t: pared.t, n: pared.n, caja: pared.caja.id };
  const punto = (t) => [ox + dx * t, oy + dy * t, oz + dz * t];
  if (penetrar) {
    const capas = [];
    for (const b of mundo.cajas) {
      if (!bloquea(b)) continue;
      const r = capa(b, tope);
      if (r && r.t < tope) capas.push({ tipo: 'mundo', t: r.t, n: r.n, caja: b.id, ...(b.material === 'madera' ? {} : { muro: true, salida: r.salida }) });
    }
    capas.sort((a, b) => a.t - b.t);
    if (capas.length > P.capas) impacto = capas[P.capas];
    const entradas = capas.slice(0, P.capas);
    if (entradas.length) {
      impacto ??= entradas[0];
      const atraviesa = entradas.filter((r) => r.t < impacto.t);
      if (atraviesa.length) impacto.atravesadas = atraviesa.map(({ salida, ...r }) => ({ ...r, punto: punto(r.t), ...(salida ? { salida: { punto: punto(salida.t), n: salida.n } } : {}) }));
      if (impacto.tipo === 'jugador') impacto.dano = Math.max(1, Math.round(atraviesa.reduce((dano, r) => dano * (r.muro ? P.solido : P.madera), impacto.dano)));
    }
  }
  if (impacto) impacto.punto = punto(impacto.t);
  return impacto;
}

// golpe (solo cuchillo): 'rapido' (clic izquierdo) o 'gancho' (clic derecho).
export function resolverAtaque(mundo, jugadores, idTirador, origen, dir, idArma, golpe = 'rapido') {
  const arma = armaPorId(idArma);
  const cuchillo = idArma === 'cuchillo';
  const impacto = resolverDisparo(mundo, jugadores, idTirador, origen, dir, cuchillo ? CUCHILLO.alcance : arma.alcance, arma, !cuchillo);
  if (cuchillo && impacto?.tipo === 'jugador') impacto.dano = (CUCHILLO.golpes[golpe] ?? CUCHILLO.golpes.rapido).dano;
  return impacto;
}

// Dirección de disparo a partir de yaw/pitch, con dispersión determinista opcional (azar: () => [-1..1, -1..1]).
export function direccionDisparo(yaw, pitch, dispersion = 0, azar = null) {
  let y = yaw, p = pitch;
  if (dispersion > 0 && azar) {
    const [a, b] = azar();
    y += a * dispersion; p += b * dispersion;
  }
  const cp = Math.cos(p);
  return [-Math.sin(y) * cp, Math.sin(p), -Math.cos(y) * cp];
}
