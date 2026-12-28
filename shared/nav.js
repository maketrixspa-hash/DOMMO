// Rejilla de navegación 2,5D y búsqueda A*. Se usa para medir rutas y para el rival de práctica.
import { JUGADOR } from './constantes.js';
import { puntoDentroHuella, huellaToca } from './geometria.js';
import { alturaTerreno } from './terreno.js';

export function construirRejilla(mapa, celda = 0.25) {
  const { minX, maxX, minZ, maxZ } = mapa.limites;
  const nx = Math.round((maxX - minX) / celda);
  const nz = Math.round((maxZ - minZ) / celda);
  const altura = new Float32Array(nx * nz);
  const libre = new Uint8Array(nx * nz);
  // Las puertas cuentan como paso libre: el bot las abre y las rutas se miden con ellas abiertas.
  const cajas = mapa.cajas.filter((b) => b.colision && !b.puerta);
  for (let iz = 0; iz < nz; iz++) {
    const z = minZ + (iz + 0.5) * celda;
    for (let ix = 0; ix < nx; ix++) {
      const x = minX + (ix + 0.5) * celda;
      let suelo = alturaTerreno(mapa.cajas.terreno, x, z);
      for (const b of cajas) {
        if (b.tipo === 'mobiliario') continue;
        if (b.y1 <= 2.5 && b.y1 > suelo && puntoDentroHuella(b, x, z)) suelo = b.y1;
      }
      let ok = true;
      for (const b of cajas) {
        if (b.y1 <= suelo + (b.tipo === 'mobiliario' ? 0 : JUGADOR.alturaPaso) + 1e-4 || b.y0 >= suelo + JUGADOR.alturaDePie) continue;
        if (huellaToca(b, x, z, JUGADOR.radio)) { ok = false; break; }
      }
      const i = iz * nx + ix;
      altura[i] = suelo;
      libre[i] = ok ? 1 : 0;
    }
  }
  return { celda, nx, nz, minX, minZ, altura, libre };
}

export function celdaDe(r, x, z) {
  const ix = Math.floor((x - r.minX) / r.celda);
  const iz = Math.floor((z - r.minZ) / r.celda);
  if (ix < 0 || iz < 0 || ix >= r.nx || iz >= r.nz) return -1;
  return iz * r.nx + ix;
}

export function centroDe(r, i) {
  const ix = i % r.nx, iz = (i - ix) / r.nx;
  return [r.minX + (ix + 0.5) * r.celda, r.altura[i], r.minZ + (iz + 0.5) * r.celda];
}

// Celda libre más cercana (por si el punto pedido cae junto a un obstáculo).
export function celdaLibreCercana(r, x, z, radioMax = 3) {
  const i0 = celdaDe(r, x, z);
  if (i0 >= 0 && r.libre[i0]) return i0;
  const pasos = Math.ceil(radioMax / r.celda);
  let mejor = -1, mejorD = Infinity;
  const ix0 = Math.floor((x - r.minX) / r.celda), iz0 = Math.floor((z - r.minZ) / r.celda);
  for (let dz = -pasos; dz <= pasos; dz++) {
    for (let dx = -pasos; dx <= pasos; dx++) {
      const ix = ix0 + dx, iz = iz0 + dz;
      if (ix < 0 || iz < 0 || ix >= r.nx || iz >= r.nz) continue;
      const i = iz * r.nx + ix;
      if (!r.libre[i]) continue;
      const d = dx * dx + dz * dz;
      if (d < mejorD) { mejorD = d; mejor = i; }
    }
  }
  return mejor;
}

const VECINOS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

// A* desde (x0,z0) hasta (x1,z1). Devuelve { puntos: [[x,y,z]...], largo } o null.
export function buscarRuta(r, x0, z0, x1, z1) {
  const ini = celdaLibreCercana(r, x0, z0), fin = celdaLibreCercana(r, x1, z1);
  if (ini < 0 || fin < 0) return null;
  const n = r.nx * r.nz;
  const g = new Float32Array(n).fill(Infinity);
  const previo = new Int32Array(n).fill(-1);
  const cerrado = new Uint8Array(n);
  const fx = fin % r.nx, fz = (fin - fx) / r.nx;
  const h = (i) => { const ix = i % r.nx, iz = (i - ix) / r.nx; return Math.hypot(ix - fx, iz - fz); };
  // Montículo binario simple.
  const monton = [];
  const push = (i, f) => {
    monton.push([f, i]);
    let k = monton.length - 1;
    while (k > 0) { const p = (k - 1) >> 1; if (monton[p][0] <= monton[k][0]) break; [monton[p], monton[k]] = [monton[k], monton[p]]; k = p; }
  };
  const pop = () => {
    const top = monton[0], last = monton.pop();
    if (monton.length) {
      monton[0] = last; let k = 0;
      for (;;) {
        const a = 2 * k + 1, b = a + 1; let m = k;
        if (a < monton.length && monton[a][0] < monton[m][0]) m = a;
        if (b < monton.length && monton[b][0] < monton[m][0]) m = b;
        if (m === k) break; [monton[m], monton[k]] = [monton[k], monton[m]]; k = m;
      }
    }
    return top;
  };
  g[ini] = 0; push(ini, h(ini));
  while (monton.length) {
    const [, i] = pop();
    if (cerrado[i]) continue;
    if (i === fin) break;
    cerrado[i] = 1;
    const ix = i % r.nx, iz = (i - ix) / r.nx;
    for (const [dx, dz, c] of VECINOS) {
      const jx = ix + dx, jz = iz + dz;
      if (jx < 0 || jz < 0 || jx >= r.nx || jz >= r.nz) continue;
      const j = jz * r.nx + jx;
      if (!r.libre[j] || cerrado[j]) continue;
      if (dx && dz && (!r.libre[iz * r.nx + jx] || !r.libre[jz * r.nx + ix])) continue;
      if (r.altura[j] - r.altura[i] > JUGADOR.alturaPaso + 1e-4) continue; // subir solo por escalones
      const ng = g[i] + c;
      if (ng < g[j]) { g[j] = ng; previo[j] = i; push(j, ng + h(j)); }
    }
  }
  if (!Number.isFinite(g[fin])) return null;
  const celdas = [];
  for (let i = fin; i !== -1; i = previo[i]) celdas.push(i);
  celdas.reverse();
  const puntos = suavizar(r, celdas.map((i) => centroDe(r, i)));
  return { puntos, largo: largoDe(puntos) };
}

export function largoDe(puntos) {
  let L = 0;
  for (let k = 1; k < puntos.length; k++) L += Math.hypot(puntos[k][0] - puntos[k - 1][0], puntos[k][2] - puntos[k - 1][2]);
  return L;
}

// Recorta esquinas innecesarias: une puntos si el tramo recto entre ellos es transitable a la misma altura.
function suavizar(r, pts) {
  if (pts.length < 3) return pts;
  const out = [pts[0]];
  let a = 0;
  while (a < pts.length - 1) {
    let b = pts.length - 1;
    while (b > a + 1 && !tramoLibre(r, pts[a], pts[b])) b--;
    out.push(pts[b]);
    a = b;
  }
  return out;
}

function tramoLibre(r, p, q) {
  const L = Math.hypot(q[0] - p[0], q[2] - p[2]);
  const n = Math.ceil(L / (r.celda * 0.5));
  let hPrev = p[1];
  for (let k = 1; k <= n; k++) {
    const t = k / n;
    const i = celdaDe(r, p[0] + (q[0] - p[0]) * t, p[2] + (q[2] - p[2]) * t);
    if (i < 0 || !r.libre[i]) return false;
    if (r.altura[i] - hPrev > JUGADOR.alturaPaso + 1e-4) return false;
    if (Math.abs(r.altura[i] - hPrev) > 0.3) return false; // no recortar a través de bordes con caída
    hPrev = r.altura[i];
  }
  return true;
}

// Posición a lo largo de una ruta tras recorrer "dist" metros.
export function puntoEnRuta(puntos, dist) {
  let resto = dist;
  for (let k = 1; k < puntos.length; k++) {
    const a = puntos[k - 1], b = puntos[k];
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (resto <= L) {
      const t = L > 0 ? resto / L : 0;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, Math.atan2(-(b[0] - a[0]), -(b[2] - a[2]))];
    }
    resto -= L;
  }
  const u = puntos[puntos.length - 1], v = puntos[puntos.length - 2] || u;
  return [u[0], u[1], u[2], Math.atan2(-(u[0] - v[0]), -(u[2] - v[2]))];
}
