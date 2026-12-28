// Granadas de humo y cegadora (mismo código en el servidor y en la práctica). Se compran con la plata de la ronda,
// una de cada tipo como máximo, y se pierden al morir. El vuelo es determinista: el cliente lo repite para dibujarlo.
import { alturaTerreno } from './terreno.js';
import { huellaToca, hayLineaDeVision } from './geometria.js';
import { puntoOjos } from './fisica.js';
import { direccionDisparo } from './impactos.js';

export const CUENTA_OBJETO = 3;
export const GRANADAS = {
  // La nube aparece al terminar la mecha, crece en ~1,2 s y tapa la vista (no las balas) hasta disiparse.
  humo: { nombre: 'Humo', precio: 10, mecha: CUENTA_OBJETO, radio: 3.6, duracion: 13, crecer: 1.2, disipar: 1.5 },
  // Ciega a quien la ve estallar: más cerca y de frente, más fuerte (hasta `ceguera` segundos).
  cegadora: { nombre: 'Cegadora', precio: 10, mecha: CUENTA_OBJETO, alcance: 28, ceguera: 3.2 },
};
export const TIPOS_GRANADA = Object.keys(GRANADAS);
export const LANZAMIENTO = { velocidad: 17, subida: 2.5, gravedad: 16, rebote: .38, roce: .6, radio: .07 };

export const sinGranadas = () => ({ humo: 0, cegadora: 0 });

const R = LANZAMIENTO.radio;
function dentro(cajas, x, y, z) {
  for (const b of cajas) if (b.colision && y > b.y0 - R && y < b.y1 + R && huellaToca(b, x, z, R)) return true;
  return false;
}

// Sale de la mano, algo por delante de los ojos, hacia donde mira el jugador (con un poco de arco).
export function crearGranada(tipo, s, id, mundo) {
  const ojos = puntoOjos(s);
  const [dx, dy, dz] = direccionDisparo(s.yaw, s.pitch);
  let origen = [ojos[0] + dx * .35, ojos[1] - .1 + dy * .35, ojos[2] + dz * .35];
  if (mundo && dentro(mundo.cajas, ...origen)) origen = [ojos[0], ojos[1] - .1, ojos[2]];
  const v = LANZAMIENTO.velocidad;
  return {
    id, tipo, x: origen[0], y: origen[1], z: origen[2],
    vx: dx * v + (s.vx || 0) * .5, vy: dy * v + LANZAMIENTO.subida, vz: dz * v + (s.vz || 0) * .5,
    t: 0, quieta: false,
  };
}

// Avanza la granada (rebota en cajas y suelo). Devuelve true cuando se cumple la mecha.
export function pasoGranada(g, dt, mundo) {
  dt = Math.min(dt, Math.max(0, CUENTA_OBJETO - g.t));
  g.t += dt;
  if (g.t >= CUENTA_OBJETO - 1e-8) g.t = CUENTA_OBJETO;
  if (!g.quieta) {
    const cajas = mundo.cajas;
    const n = Math.max(1, Math.ceil(Math.hypot(g.vx, g.vy, g.vz) * dt / .08));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const piso = alturaTerreno(cajas.terreno, g.x, g.z) + R;
      if (g.y < piso) g.y = piso; // rodando loma arriba
      const apoyada = g.y <= piso + 1e-3 || dentro(cajas, g.x, g.y - .03, g.z);
      if (apoyada && Math.abs(g.vy) < 1) {
        g.vy = 0;
        const k = Math.max(0, 1 - 4 * h); // rueda y se frena
        g.vx *= k; g.vz *= k;
      } else g.vy -= LANZAMIENTO.gravedad * h;
      const nx = g.x + g.vx * h;
      if (dentro(cajas, nx, g.y, g.z)) g.vx = -g.vx * LANZAMIENTO.rebote; else g.x = nx;
      const nz = g.z + g.vz * h;
      if (dentro(cajas, g.x, g.y, nz)) g.vz = -g.vz * LANZAMIENTO.rebote; else g.z = nz;
      const ny = g.y + g.vy * h;
      if (ny < piso || dentro(cajas, g.x, ny, g.z)) {
        if (g.vy < 0) { g.vx *= LANZAMIENTO.roce; g.vz *= LANZAMIENTO.roce; if (ny < piso) g.y = piso; }
        g.vy = -g.vy * LANZAMIENTO.rebote;
      } else g.y = ny;
    }
    if (Math.hypot(g.vx, g.vy, g.vz) < .2 && (g.y <= alturaTerreno(cajas.terreno, g.x, g.z) + R + .02 || dentro(cajas, g.x, g.y - .03, g.z))) {
      g.quieta = true;
      g.vx = g.vy = g.vz = 0;
    }
  }
  return g.t >= GRANADAS[g.tipo].mecha;
}

// Nube de humo a partir de la granada que estalla: centrada a la altura del pecho para tapar a alguien de pie.
export function crearNube(g) {
  const h = GRANADAS.humo;
  return { id: g.id, x: g.x, y: g.y + 1.1, z: g.z, radio: h.radio, edad: 0, duracion: h.duracion };
}

export function pasoNube(n, dt) { n.edad += dt; return n.edad >= n.duracion; }

// Radio que tapa ahora (crece al principio y se achica al disiparse).
export function radioNube(n) {
  const h = GRANADAS.humo;
  const crece = Math.min(1, n.edad / h.crecer);
  const resta = n.duracion - n.edad;
  return n.radio * crece * Math.max(0, Math.min(1, resta / h.disipar));
}

// ¿El humo tapa la línea entre a y b? (distancia del segmento al centro de cada nube).
export function ocultaHumo(nubes, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const L2 = dx * dx + dy * dy + dz * dz || 1e-9;
  for (const n of nubes ?? []) {
    const r = radioNube(n) * .85;
    if (r <= 0) continue;
    const t = Math.max(0, Math.min(1, ((n.x - a[0]) * dx + (n.y - a[1]) * dy + (n.z - a[2]) * dz) / L2));
    const px = a[0] + dx * t - n.x, py = a[1] + dy * t - n.y, pz = a[2] + dz * t - n.z;
    if (px * px + py * py + pz * pz < r * r) return true;
  }
  return false;
}

// Cuánto ciega una cegadora que estalla en `punto` a un jugador (0 nada, 1 del todo).
export function cegueraDe(s, punto, mundo) {
  const C = GRANADAS.cegadora;
  const ojos = puntoOjos(s);
  const destello = [punto[0], punto[1] + .15, punto[2]];
  const vx = destello[0] - ojos[0], vy = destello[1] - ojos[1], vz = destello[2] - ojos[2];
  const d = Math.hypot(vx, vy, vz);
  if (d > C.alcance) return 0;
  if (d > .3 && !hayLineaDeVision(mundo.cajas, ojos, destello)) return 0;
  const [fx, fy, fz] = direccionDisparo(s.yaw, s.pitch);
  const frente = d > .3 ? (fx * vx + fy * vy + fz * vz) / d : 1;
  const orientacion = frente >= .4 ? 1 : frente >= -.2 ? .5 : .15;
  const distancia = d < 4 ? 1 : 1 - .7 * (d - 4) / (C.alcance - 4);
  return Math.round(orientacion * distancia * 100) / 100;
}
