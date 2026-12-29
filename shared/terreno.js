// Relieve de los mapas de naturaleza: lomas suaves que se pisan, tapan la vista y paran balas. El servidor y el
// cliente usan la misma rejilla. Es igual para los dos bandos (giro de 180°) y queda plano junto a las rocas, los
// muros y las bases, para que las coberturas midan lo mismo que antes y nadie pueda saltar el borde.
import { JUGADOR } from './constantes.js';
import { fondoZanja } from './trincheras.js';

const CELDA = 0.5;
const PENDIENTE = 0.42; // metros que sube por metro: se corre sin frenar
const ALCANCE_CAJA = 8; // más lejos una caja ya no cambia el suelo
const VELOCIDAD_SALTO = 6.2; // algo más que correr con el arma más liviana

// Ondas de distinto largo: lomas grandes con ondulación chica encima. Entre -1 y 1, y f(x, z) = f(-x, -z).
function ondas(x, z, largo, fase) {
  const o = (ax, az, k) => Math.cos((x * ax + z * az) * 2 * Math.PI / (largo * k));
  const a = Math.cos(fase), b = Math.sin(fase);
  return (o(a, b, 1) * .9 + o(-b, a, .78) * .8 + o(a * .6 + b * .8, b * .6 - a * .8, .52) * .5 + o(b, a, .33) * .22) / 2.42;
}

// Alto de los pies en un salto al recorrer `d` metros, cayendo o en lo más alto.
function altoSalto(d) {
  const t = d / VELOCIDAD_SALTO, v = Math.sqrt(2 * JUGADOR.gravedad * JUGADOR.alturaSalto);
  return t * JUGADOR.gravedad <= v ? JUGADOR.alturaSalto : v * t - JUGADOR.gravedad * t * t / 2;
}

function distanciaCaja({ b, c, s }, x, z) {
  const dx = x - b.cx, dz = z - b.cz;
  const lx = Math.abs(dx * c - dz * s) - b.hw, lz = Math.abs(dx * s + dz * c) - b.hd;
  return Math.hypot(Math.max(0, lx), Math.max(0, lz));
}

const suave = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

// relieve: { alto: metros, largo: metros entre lomas, fase, zanjas?: trincheras excavadas (trincheras.js) }
export function crearTerreno({ limites, cajas, apariciones, relieve }) {
  const { minX, maxX, minZ, maxZ } = limites;
  const nx = Math.round((maxX - minX) / CELDA) + 1, nz = Math.round((maxZ - minZ) / CELDA) + 1;
  const alto = new Float32Array(nx * nz);
  const solidas = cajas.filter((b) => b.colision && b.y0 < 2).map((b) => ({ b, c: Math.cos(b.rot), s: Math.sin(b.rot), lejos: Math.hypot(b.hw, b.hd) + ALCANCE_CAJA }));
  let max = 0;
  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const x = minX + ix * CELDA, z = minZ + iz * CELDA;
    let h = relieve.alto * suave(.5 + .62 * ondas(x, z, relieve.largo, relieve.fase));
    for (const p of solidas) {
      const { b } = p;
      if (h < 1e-4) break;
      if (Math.abs(x - b.cx) > p.lejos || Math.abs(z - b.cz) > p.lejos) continue;
      const d = distanciaCaja(p, x, z);
      h *= suave((d - .5) / 3.2);
      // Un borde que hoy no se puede subir de un salto tampoco se sube desde una loma.
      const tope = b.y1 - JUGADOR.alturaPaso - .08;
      if (b.y1 > JUGADOR.alturaSalto + JUGADOR.alturaPaso) h = Math.min(h, Math.max(0, tope - altoSalto(Math.max(0, d - .5))));
    }
    for (const a of Object.values(apariciones)) h *= suave((Math.hypot(x - a.x, z - a.z) - 4) / 5);
    alto[iz * nx + ix] = h;
  }
  // Mismo relieve para los dos bandos, y ninguna ladera más empinada que PENDIENTE.
  const n = alto.length, R = CELDA * PENDIENTE, D = R * Math.SQRT2;
  for (let i = 0; i < n; i++) alto[i] = alto[n - 1 - i] = Math.min(alto[i], alto[n - 1 - i]);
  for (let cambio = true; cambio;) {
    cambio = false;
    for (const s of [1, -1]) for (let k = 0; k < n; k++) {
      const i = s > 0 ? k : n - 1 - k, ix = i % nx, iz = (i - ix) / nx;
      let h = alto[i];
      if (ix > 0) h = Math.min(h, alto[i - 1] + R);
      if (ix < nx - 1) h = Math.min(h, alto[i + 1] + R);
      if (iz > 0) h = Math.min(h, alto[i - nx] + R, ix > 0 ? alto[i - nx - 1] + D : Infinity, ix < nx - 1 ? alto[i - nx + 1] + D : Infinity);
      if (iz < nz - 1) h = Math.min(h, alto[i + nx] + R, ix > 0 ? alto[i + nx - 1] + D : Infinity, ix < nx - 1 ? alto[i + nx + 1] + D : Infinity);
      if (h < alto[i] - 1e-6) { alto[i] = h; cambio = true; }
    }
  }
  // Dos pasadas de suavizado: sin aristas donde se cruzan los topes. Nunca sube el suelo.
  for (let v = 0; v < 2; v++) {
    const a = alto.slice();
    for (let iz = 1; iz < nz - 1; iz++) for (let ix = 1; ix < nx - 1; ix++) {
      const i = iz * nx + ix;
      alto[i] = Math.min(a[i], a[i] / 4 + (a[i - 1] + a[i + 1] + a[i - nx] + a[i + nx]) / 8 + (a[i - nx - 1] + a[i - nx + 1] + a[i + nx - 1] + a[i + nx + 1]) / 16);
    }
  }
  // Las trincheras se excavan al final: sus taludes son verticales y no entran en los topes de arriba.
  if (relieve.zanjas) for (let i = 0; i < n; i++) {
    const hondo = fondoZanja(relieve.zanjas, minX + (i % nx) * CELDA, minZ + Math.floor(i / nx) * CELDA);
    if (hondo) alto[i] = -hondo;
  }
  let min = 0;
  for (const h of alto) { max = Math.max(max, h); min = Math.min(min, h); }
  return { celda: CELDA, nx, nz, minX, minZ, alto, max, min };
}

// Altura del suelo en (x, z). Fuera de la rejilla, o sin relieve, 0.
export function alturaTerreno(t, x, z) {
  if (!t) return 0;
  const u = (x - t.minX) / t.celda, v = (z - t.minZ) / t.celda;
  if (!(u >= 0 && v >= 0 && u <= t.nx - 1 && v <= t.nz - 1)) return 0;
  const i = Math.min(t.nx - 2, Math.floor(u)), j = Math.min(t.nz - 2, Math.floor(v)), a = u - i, b = v - j, k = j * t.nx + i;
  return (t.alto[k] * (1 - a) + t.alto[k + 1] * a) * (1 - b) + (t.alto[k + t.nx] * (1 - a) + t.alto[k + t.nx + 1] * a) * b;
}

// Cuánto sube o baja el suelo entre dos puntos cercanos. El talud de una trinchera no es una ladera: ahí no cuenta.
export function ladera(t, x0, z0, x, z) {
  const d = alturaTerreno(t, x, z) - alturaTerreno(t, x0, z0);
  return t?.min < 0 && Math.abs(d) > .75 * Math.hypot(x - x0, z - z0) ? 0 : d;
}

export function normalTerreno(t, x, z) {
  const e = .25, dx = alturaTerreno(t, x + e, z) - alturaTerreno(t, x - e, z), dz = alturaTerreno(t, x, z + e) - alturaTerreno(t, x, z - e);
  const l = Math.hypot(dx, 2 * e, dz);
  return [-dx / l, 2 * e / l, -dz / l];
}

// Primer punto donde el rayo entra al suelo: { t, n } o null. Solo mira el tramo por debajo de la loma más alta.
export function rayoTerreno(terreno, ox, oy, oz, dx, dy, dz, tMax) {
  if (!terreno || !terreno.max && !terreno.min) return null;
  let desde = 0, hasta = tMax;
  if (oy > terreno.max) { if (dy >= -1e-9) return null; desde = (terreno.max - oy) / dy; }
  else if (dy > 1e-9) hasta = Math.min(hasta, (terreno.max - oy) / dy);
  if (dy < -1e-9) hasta = Math.min(hasta, (terreno.min - oy) / dy);
  hasta = Math.min(hasta, 400);
  const sobre = (t) => oy + dy * t - alturaTerreno(terreno, ox + dx * t, oz + dz * t);
  const paso = Math.max(.12, .35 / Math.max(.2, Math.hypot(dx, dz)));
  let previo = desde;
  if (!(hasta > desde) || sobre(desde) < 0) return null; // origen bajo el suelo: no se cuenta
  while (previo < hasta) {
    const t = Math.min(hasta, previo + paso);
    if (sobre(t) < -1e-6) {
      let a = previo, b = t;
      for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (sobre(m) < 0) b = m; else a = m; }
      return { t: a, n: normalTerreno(terreno, ox + dx * a, oz + dz * a) };
    }
    previo = t;
  }
  return null;
}
