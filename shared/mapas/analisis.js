// Análisis de un mapa (simetría, visión entre apariciones, rutas y primer contacto). Sin dependencias de Node:
// lo usan las pruebas, la herramienta de planos (tools/analizar-mapas.js) y el editor de mapas del navegador.
import { JUGADOR } from '../constantes.js';
import { hayLineaDeVision } from '../geometria.js';
import { construirRejilla, buscarRuta, puntoEnRuta } from '../nav.js';

const V = JUGADOR.velocidadCorrer;

export function rutasDelMapa(mapa, rejilla) {
  const A = mapa.apariciones.A, B = mapa.apariciones.B;
  const unir = (p, q) => (p && q ? { puntos: [...p.puntos, ...q.puntos.slice(1)], largo: p.largo + q.largo } : null);
  return mapa.rutas.map((r) => {
    const [px, pz] = r.paso;
    const desdeA = unir(buscarRuta(rejilla, A.x, A.z, px, pz), buscarRuta(rejilla, px, pz, B.x, B.z));
    const desdeB = unir(buscarRuta(rejilla, B.x, B.z, -px, -pz), buscarRuta(rejilla, -px, -pz, A.x, A.z));
    const aPasoA = buscarRuta(rejilla, A.x, A.z, px, pz);
    const aPasoB = buscarRuta(rejilla, B.x, B.z, -px, -pz);
    return { ...r, desdeA, desdeB, aPasoA, aPasoB };
  });
}

export function simetria(mapa) {
  const cs = mapa.cajas.filter((b) => b.colision);
  const igual = (a, b) => Math.abs(a - b) < 1e-3;
  let conGemela = 0;
  const sueltas = [];
  for (const b of cs) {
    const ok = cs.some((o) => igual(o.cx, -b.cx) && igual(o.cz, -b.cz) && igual(o.y0, b.y0) && igual(o.y1, b.y1)
      && ((igual(o.hw, b.hw) && igual(o.hd, b.hd) && (igual(Math.sin(2 * o.rot), Math.sin(2 * b.rot)) && igual(Math.cos(2 * o.rot), Math.cos(2 * b.rot))))));
    if (ok) conGemela++; else sueltas.push(b.id);
  }
  return { total: cs.length, conGemela, sueltas };
}

function muestrasCirculo(cx, cz, radio, paso) {
  const pts = [];
  for (let x = -radio; x <= radio + 1e-6; x += paso) for (let z = -radio; z <= radio + 1e-6; z += paso) if (x * x + z * z <= radio * radio + 1e-6) pts.push([cx + x, cz + z]);
  return pts;
}

export function visionEntreApariciones(mapa, radio) {
  const A = mapa.apariciones.A, B = mapa.apariciones.B;
  const pa = muestrasCirculo(A.x, A.z, radio, 0.4), pb = muestrasCirculo(B.x, B.z, radio, 0.4);
  let pares = 0, visibles = 0;
  const ejemplos = [];
  for (const [ax, az] of pa) for (const ojo of [JUGADOR.ojosDePie, JUGADOR.ojosAgachado]) {
    for (const [bx, bz] of pb) for (const h of [0.5, 1.2, 1.65]) {
      pares++;
      if (hayLineaDeVision(mapa.cajas, [ax, ojo, az], [bx, h, bz])) { visibles++; if (ejemplos.length < 3) ejemplos.push([ax, az, bx, bz]); }
    }
  }
  return { pares, visibles, ejemplos };
}

function primerContacto(mapa, ra, rb) {
  const dt = 0.05;
  const tA = ra.largo / V, tB = rb.largo / V;
  for (let t = 0; t <= Math.max(tA, tB) + 0.001; t += dt) {
    const a = puntoEnRuta(ra.puntos, Math.min(t, tA) * V);
    const b = puntoEnRuta(rb.puntos, Math.min(t, tB) * V);
    const ojoA = [a[0], a[1] + JUGADOR.ojosDePie, a[2]];
    const ojoB = [b[0], b[1] + JUGADOR.ojosDePie, b[2]];
    if (hayLineaDeVision(mapa.cajas, ojoA, ojoB)) return { t, dist: Math.hypot(a[0] - b[0], a[2] - b[2]), a, b };
  }
  return null;
}

// ------------------------------------------------------------------ principal
export function analizarMapa(mapa) {
  const rejilla = construirRejilla(mapa);
  const rutas = rutasDelMapa(mapa, rejilla);
  const sim = simetria(mapa);
  const visApar = visionEntreApariciones(mapa, 1.2);
  const contactos = rutas.map((ra) => rutas.map((rb) => (ra.desdeA && rb.desdeB ? primerContacto(mapa, ra.desdeA, rb.desdeB) : null)));
  return { mapa, rejilla, rutas, sim, visApar, contactos };
}
