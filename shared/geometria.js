// Cajas orientadas (girables solo en Y) y pruebas de colisión/rayos. Sin dependencias: corre en navegador y Node.

// rot sigue la convención de three.js (rotation.y): mundo = R(rot) * local.
// visual: modelo que dibuja el cliente ("ninguno" = pieza de colisión que ya cubre otro modelo).
// Puertas: puerta = se abre con Usar; abiertaInicial = empieza abierta cada ronda; subir = cortina que sube en vez de correr.
import { rayoTerreno } from './terreno.js';
export function caja({ id, tipo, x, z, w, d, h, y0 = 0, rot = 0, colision = true, opaca = true, nombre, visual, material, abierta, vida, puerta, abiertaInicial, subir }) {
  return {
    id, tipo, nombre, visual, ...(material ? { material } : {}), ...(abierta ? { abierta: true } : {}),
    ...(vida > 0 ? { vida } : {}), ...(puerta ? { puerta: true } : {}), // destructible (puntos de daño) y puerta corrediza
    ...(puerta && abiertaInicial ? { abiertaInicial: true } : {}), ...(puerta && subir ? { subir: true } : {}),
    cx: x, cz: z, hw: w / 2, hd: d / 2, y0, y1: y0 + h, rot,
    cos: Math.cos(rot), sin: Math.sin(rot),
    // Una puerta que empieza abierta ya viene abierta en el mapa (así lo ve todo lo que no clona el mundo);
    // colisionCerrada / opacaCerrada guardan cómo queda al cerrarla.
    ...(puerta && abiertaInicial ? { colision: false, opaca: false, colisionCerrada: colision, opacaCerrada: opaca } : { colision, opaca }),
  };
}

export function aLocal(b, x, z) {
  const dx = x - b.cx, dz = z - b.cz;
  return [dx * b.cos - dz * b.sin, dx * b.sin + dz * b.cos];
}

export function dirALocal(b, x, z) {
  return [x * b.cos - z * b.sin, x * b.sin + z * b.cos];
}

export function dirAMundo(b, lx, lz) {
  return [lx * b.cos + lz * b.sin, -lx * b.sin + lz * b.cos];
}

// Empuje mínimo para sacar un círculo (x, z, r) de la huella de la caja; null si no se tocan.
export function circuloVsCaja(b, x, z, r) {
  const [lx, lz] = aLocal(b, x, z);
  const px = Math.max(-b.hw, Math.min(b.hw, lx));
  const pz = Math.max(-b.hd, Math.min(b.hd, lz));
  let dx = lx - px, dz = lz - pz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return null;
  let nx, nz, pen;
  if (d2 > 1e-10) {
    const d = Math.sqrt(d2);
    nx = dx / d; nz = dz / d; pen = r - d;
  } else {
    // Centro dentro de la caja: salir por la cara más cercana.
    const sx = b.hw - Math.abs(lx), sz = b.hd - Math.abs(lz);
    if (sx < sz) { nx = Math.sign(lx) || 1; nz = 0; pen = sx + r; }
    else { nx = 0; nz = Math.sign(lz) || 1; pen = sz + r; }
  }
  const [wx, wz] = dirAMundo(b, nx, nz);
  return { x: wx * pen, z: wz * pen, nx: wx, nz: wz };
}

export function huellaToca(b, x, z, r) {
  const [lx, lz] = aLocal(b, x, z);
  const px = Math.max(-b.hw, Math.min(b.hw, lx));
  const pz = Math.max(-b.hd, Math.min(b.hd, lz));
  const dx = lx - px, dz = lz - pz;
  return dx * dx + dz * dz < r * r;
}

export function puntoDentroHuella(b, x, z, margen = 0) {
  const [lx, lz] = aLocal(b, x, z);
  return Math.abs(lx) <= b.hw + margen && Math.abs(lz) <= b.hd + margen;
}

// Rayo (o + d·t) contra caja orientada. Devuelve { t, n:[x,y,z] } o null.
export function rayoVsCaja(b, ox, oy, oz, dx, dy, dz, tMax = Infinity) {
  const [lox, loz] = aLocal(b, ox, oz);
  const [ldx, ldz] = dirALocal(b, dx, dz);
  let tMin = 0, tSal = tMax, eje = -1, signo = 0;
  const ejes = [
    [lox, ldx, -b.hw, b.hw],
    [oy, dy, b.y0, b.y1],
    [loz, ldz, -b.hd, b.hd],
  ];
  for (let i = 0; i < 3; i++) {
    const [o, d, mn, mx] = ejes[i];
    if (Math.abs(d) < 1e-12) {
      if (o < mn || o > mx) return null;
      continue;
    }
    let t1 = (mn - o) / d, t2 = (mx - o) / d, s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tMin) { tMin = t1; eje = i; signo = s; }
    if (t2 < tSal) tSal = t2;
    if (tMin > tSal) return null;
  }
  if (eje === -1) return { t: 0, n: [0, 1, 0] }; // origen dentro de la caja
  let n;
  if (eje === 1) n = [0, signo, 0];
  else {
    const [wx, wz] = eje === 0 ? dirAMundo(b, signo, 0) : dirAMundo(b, 0, signo);
    n = [wx, 0, wz];
  }
  return { t: tMin, n };
}

// Por dónde sale de la caja un rayo que ya entró en t (se mira el mismo rayo al revés). n apunta hacia afuera.
export function salidaDeCaja(b, ox, oy, oz, dx, dy, dz, t) {
  const L = t + 2 * (b.hw + b.hd) + (b.y1 - b.y0) + 1;
  const r = rayoVsCaja(b, ox + dx * L, oy + dy * L, oz + dz * L, -dx, -dy, -dz, L);
  return r ? { t: L - r.t, n: r.n } : { t, n: [0, 1, 0] };
}

const SUELO = Object.freeze({ id: null, tipo: 'suelo' });
// Rayo contra todas las cajas del mundo y el relieve del suelo, si el mapa tiene (cajas.terreno).
// filtro(b) decide qué cajas cuentan.
export function rayoMundo(cajas, ox, oy, oz, dx, dy, dz, tMax = Infinity, filtro = (b) => b.opaca) {
  let mejor = null;
  for (const b of cajas) {
    if (!filtro(b)) continue;
    const r = rayoVsCaja(b, ox, oy, oz, dx, dy, dz, mejor ? mejor.t : tMax);
    if (r && r.t <= (mejor ? mejor.t : tMax)) mejor = { ...r, caja: b };
  }
  const suelo = cajas.terreno && rayoTerreno(cajas.terreno, ox, oy, oz, dx, dy, dz, mejor ? mejor.t : tMax);
  if (suelo) mejor = { ...suelo, caja: SUELO };
  return mejor;
}

export function hayLineaDeVision(cajas, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const L = Math.hypot(dx, dy, dz);
  if (L < 1e-6) return true;
  const g = rayoMundo(cajas, a[0], a[1], a[2], dx / L, dy / L, dz / L, L - 1e-3);
  return !g;
}
