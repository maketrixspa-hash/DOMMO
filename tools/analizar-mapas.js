// Analiza los mapas (simetría, visión entre apariciones, rutas y primer contacto) y genera los planos SVG.
// Uso: npm run analizar
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAPAS } from '../shared/mapas/index.js';
import { JUGADOR } from '../shared/constantes.js';
import { hayLineaDeVision } from '../shared/geometria.js';
import { construirRejilla, buscarRuta, puntoEnRuta, largoDe } from '../shared/nav.js';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const V = JUGADOR.velocidadCorrer;
const f1 = (n) => n.toFixed(1).replace('.', ',');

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

function simetria(mapa) {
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

function visionEntreApariciones(mapa, radio) {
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

// ------------------------------------------------------------------ SVG
const COLORES = {
  estructura: '#6f6a62', muro: '#4a4640', anden: '#8fa4bb', escalera: '#b9cbe0', vagon: '#9b3b2a',
  cobertura_alta: '#d9822b', cobertura_baja: '#f2c94c', barrera: '#b8b2a2', torre: '#2d2a26', pilar: '#3d3a35',
  turbina: '#5d7f99', baranda: '#e0b000', riel: '#5a5550', techo: 'none',
};

function svgPlano(mapa, rutas, informe) {
  const s = 12, m = 40;
  const { minX, maxX, minZ, maxZ } = mapa.limites;
  const W = (maxX - minX) * s, H = (maxZ - minZ) * s;
  const ancho = W + m * 2 + 360, alto = Math.max(H + m * 2 + 40, 610);
  const X = (x) => m + (x - minX) * s, Z = (z) => m + 40 + (z - minZ) * s;
  const out = [];
  const nieve = mapa.ambiente === 'nieve';
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}" font-family="Tahoma, Verdana, sans-serif">`);
  out.push(`<rect width="100%" height="100%" fill="#1e1c1a"/>`);
  out.push(`<text x="${m}" y="30" fill="#f0e6d2" font-size="20" font-weight="bold">${mapa.nombre} — vista superior${mapa.habilitado ? '' : ' (CONCEPTO, no habilitado)'}</text>`);
  out.push(`<rect x="${X(minX)}" y="${Z(minZ)}" width="${W}" height="${H}" fill="${nieve ? '#3c4650' : '#3b3128'}"/>`);
  // Cuadrícula de 5 m.
  for (let x = Math.ceil(minX / 5) * 5; x <= maxX; x += 5) out.push(`<line x1="${X(x)}" y1="${Z(minZ)}" x2="${X(x)}" y2="${Z(maxZ)}" stroke="#ffffff" stroke-opacity="0.06"/>`);
  for (let z = Math.ceil(minZ / 5) * 5; z <= maxZ; z += 5) out.push(`<line x1="${X(minX)}" y1="${Z(z)}" x2="${X(maxX)}" y2="${Z(z)}" stroke="#ffffff" stroke-opacity="0.06"/>`);
  out.push(`<polygon points="${mapa.suelo.map(([x, z]) => `${X(x)},${Z(z)}`).join(' ')}" fill="${nieve ? '#d5dde4' : '#b49a74'}" fill-opacity="${nieve ? 0.55 : 0.55}"/>`);
  const orden = ['riel', 'anden', 'escalera', 'estructura', 'muro', 'vagon', 'turbina', 'barrera', 'cobertura_baja', 'cobertura_alta', 'torre', 'pilar', 'baranda', 'techo'];
  const cajas = [...mapa.cajas].sort((a, b) => orden.indexOf(a.tipo) - orden.indexOf(b.tipo) || a.y0 - b.y0);
  for (const b of cajas) {
    const grados = (-b.rot * 180) / Math.PI;
    const t = `translate(${X(b.cx)},${Z(b.cz)}) rotate(${grados})`;
    const enAlto = b.y0 > 0.05 && b.tipo !== 'techo';
    if (b.tipo === 'techo') {
      out.push(`<rect transform="${t}" x="${-b.hw * s}" y="${-b.hd * s}" width="${b.hw * 2 * s}" height="${b.hd * 2 * s}" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-dasharray="6 4"/>`);
      continue;
    }
    const col = b.material === 'madera' ? '#aa7648' : COLORES[b.tipo] || '#888';
    out.push(`<rect transform="${t}" x="${-b.hw * s}" y="${-b.hd * s}" width="${b.hw * 2 * s}" height="${b.hd * 2 * s}" fill="${col}" stroke="#000" stroke-opacity="0.5" stroke-width="${b.tipo === 'baranda' ? 0 : 1}"/>`);
    if (b.tipo.startsWith('cobertura') || b.tipo === 'barrera' || b.tipo === 'vagon' || (enAlto && b.tipo === 'anden')) {
      out.push(`<text x="${X(b.cx)}" y="${Z(b.cz) + 4}" fill="#1a1a1a" font-size="10" text-anchor="middle">${f1(b.y1)}</text>`);
    }
  }
  // Rutas desde A (línea continua) y desde B (punteada, para comprobar equivalencia).
  for (const r of rutas) {
    if (r.desdeA) out.push(`<polyline points="${r.desdeA.puntos.map((p) => `${X(p[0])},${Z(p[2])}`).join(' ')}" fill="none" stroke="${r.color}" stroke-width="2.5" stroke-opacity="0.9"/>`);
    if (r.desdeB) out.push(`<polyline points="${r.desdeB.puntos.map((p) => `${X(p[0])},${Z(p[2])}`).join(' ')}" fill="none" stroke="${r.color}" stroke-width="1.5" stroke-dasharray="4 4" stroke-opacity="0.7"/>`);
  }
  // Apariciones.
  for (const [k, a] of Object.entries(mapa.apariciones)) {
    const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw);
    out.push(`<circle cx="${X(a.x)}" cy="${Z(a.z)}" r="13" fill="${k === 'A' ? '#2f80ed' : '#eb5757'}" stroke="#fff" stroke-width="2"/>`);
    out.push(`<line x1="${X(a.x)}" y1="${Z(a.z)}" x2="${X(a.x + fx * 2.6)}" y2="${Z(a.z + fz * 2.6)}" stroke="#fff" stroke-width="3"/>`);
    out.push(`<text x="${X(a.x)}" y="${Z(a.z) + 5}" fill="#fff" font-size="14" font-weight="bold" text-anchor="middle">${k}</text>`);
  }
  // Nombres de zonas.
  const etiquetas = mapa.etiquetasPlano || mapa.zonas.map((z) => ({ nombre: z.nombre, x: (Math.max(z.minX, minX) + Math.min(z.maxX, maxX)) / 2, z: (Math.max(z.minZ, minZ) + Math.min(z.maxZ, maxZ)) / 2 }));
  for (const e of etiquetas) {
    if (e.nombre.startsWith('Patio')) continue;
    out.push(`<text x="${X(e.x)}" y="${Z(e.z) - 18}" fill="#fff" fill-opacity="0.85" font-size="11" text-anchor="middle" stroke="#000" stroke-width="3" paint-order="stroke">${e.nombre}</text>`);
  }
  // Norte y escala.
  out.push(`<g transform="translate(${X(maxX) - 22},${Z(minZ) + 30})"><polygon points="0,-18 7,4 0,0 -7,4" fill="#fff"/><text y="18" fill="#fff" font-size="12" text-anchor="middle">N</text></g>`);
  out.push(`<line x1="${X(minX) + 10}" y1="${Z(maxZ) - 14}" x2="${X(minX) + 10 + 10 * s}" y2="${Z(maxZ) - 14}" stroke="#fff" stroke-width="3"/><text x="${X(minX) + 10}" y="${Z(maxZ) - 20}" fill="#fff" font-size="11">10 m</text>`);
  // Leyenda.
  const lx = W + m * 2, ly = m + 50;
  const items = [
    ['cobertura_alta', 'Cobertura alta (bloquea de pie)'], ['cobertura_baja', 'Cobertura baja (agachado)'], ['barrera', 'Barrera de hormigón'],
    ['vagon', mapa.ambiente === 'nieve' ? '—' : 'Vagón central'], ['anden', 'Andén / pasarela elevada'], ['escalera', 'Escalera'],
    ['estructura', 'Edificio / galpón'], ['muro', 'Muro perimetral'], ['turbina', mapa.ambiente === 'nieve' ? 'Turbina (cobertura)' : '—'], ['baranda', 'Baranda (no bloquea balas)'],
  ].filter(([k, t]) => t !== '—' && cajas.some((b) => b.tipo === k));
  if (cajas.some((b) => b.material === 'madera')) items.push(['madera', 'Madera (penetrable con daño reducido)']);
  out.push(`<text x="${lx}" y="${ly - 14}" fill="#f0e6d2" font-size="14" font-weight="bold">Leyenda</text>`);
  items.forEach(([k, t], i) => {
    out.push(`<rect x="${lx}" y="${ly + i * 20}" width="14" height="14" fill="${k === 'madera' ? '#aa7648' : COLORES[k]}" stroke="#000"/><text x="${lx + 22}" y="${ly + i * 20 + 11}" fill="#ddd" font-size="11">${t}</text>`);
  });
  let y = ly + items.length * 20 + 6;
  out.push(`<rect x="${lx}" y="${y}" width="14" height="14" fill="none" stroke="#fff" stroke-dasharray="4 3"/><text x="${lx + 22}" y="${y + 11}" fill="#ddd" font-size="11">Techo (no bloquea el paso)</text>`);
  y += 34;
  out.push(`<text x="${lx}" y="${y}" fill="#f0e6d2" font-size="14" font-weight="bold">Rutas A → B (a ${f1(V)} m/s)</text>`);
  y += 8;
  for (const r of rutas) {
    y += 20;
    const L = r.desdeA ? r.desdeA.largo : NaN;
    out.push(`<line x1="${lx}" y1="${y - 4}" x2="${lx + 16}" y2="${y - 4}" stroke="${r.color}" stroke-width="3"/><text x="${lx + 22}" y="${y}" fill="#ddd" font-size="11">${r.nombre}: ${f1(L)} m · ${f1(L / V)} s</text>`);
  }
  y += 18;
  out.push(`<text x="${lx}" y="${y}" fill="#aaa" font-size="10">Línea continua: desde A. Punteada: desde B.</text>`);
  y += 26;
  out.push(`<text x="${lx}" y="${y}" fill="#f0e6d2" font-size="14" font-weight="bold">Comprobaciones</text>`);
  for (const linea of informe) { y += 16; out.push(`<text x="${lx}" y="${y}" fill="#ddd" font-size="11">${linea}</text>`); }
  out.push('</svg>');
  return out.join('\n');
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

function informeMarkdown(res) {
  const { mapa, rutas, sim, visApar, contactos } = res;
  const L = [];
  L.push(`## ${mapa.nombre}${mapa.habilitado ? '' : ' (concepto)'}`, '');
  L.push(`- Simetría puntual: ${sim.conGemela} de ${sim.total} cajas con colisión tienen su gemela girada 180°.${sim.sueltas.length ? ` Sin gemela: ${sim.sueltas.join(', ')}.` : ''}`);
  L.push(`- Visión entre puntos de aparición (radio 1,2 m, ojos de pie y agachado, objetivo a 0,5/1,2/1,65 m): ${visApar.visibles} de ${visApar.pares} pares con línea de visión.${visApar.visibles === 0 ? ' Las coberturas separan ambos extremos.' : ''}`);
  L.push('', `### Rutas (velocidad de carrera ${f1(V)} m/s)`, '');
  L.push('| Ruta | A → punto medio | B → punto medio | A → B completa | B → A completa | Diferencia |');
  L.push('|---|---|---|---|---|---|');
  for (const r of rutas) {
    const a = r.aPasoA?.largo, b = r.aPasoB?.largo, ca = r.desdeA?.largo, cb = r.desdeB?.largo;
    L.push(`| ${r.nombre} | ${f1(a)} m (${f1(a / V)} s) | ${f1(b)} m (${f1(b / V)} s) | ${f1(ca)} m (${f1(ca / V)} s) | ${f1(cb)} m (${f1(cb / V)} s) | ${f1(Math.abs(ca - cb))} m |`);
  }
  L.push('', '### Primer contacto visual si ambos salen corriendo al mismo tiempo', '');
  L.push('Filas: ruta de A. Columnas: ruta de B (nombres desde el punto de vista de cada jugador). Valor: segundos hasta verse · distancia entre ambos.', '');
  L.push(`| A \\ B | ${rutas.map((r) => r.nombre).join(' | ')} |`);
  L.push(`|---|${rutas.map(() => '---').join('|')}|`);
  rutas.forEach((ra, i) => {
    L.push(`| ${ra.nombre} | ${contactos[i].map((c) => (c ? `${f1(c.t)} s · ${f1(c.dist)} m` : '—')).join(' | ')} |`);
  });
  const diag = contactos.map((fila, i) => fila[i]).filter(Boolean);
  if (diag.length) L.push('', `Rutas espejo (misma ruta para ambos): primer contacto entre ${f1(Math.min(...diag.map((c) => c.t)))} s y ${f1(Math.max(...diag.map((c) => c.t)))} s.`);
  L.push('');
  return L.join('\n');
}

const esPrincipal = process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].toLowerCase();
if (esPrincipal) {
  const secciones = ['# Análisis de mapas — generado por `npm run analizar`', '', `Fecha: ${new Date().toISOString().slice(0, 10)}`, ''];
  for (const mapa of Object.values(MAPAS)) {
    const t0 = Date.now();
    const res = analizarMapa(mapa);
    const archivo = mapa.id.replace(/_/g, '-');
    const comprob = [
      `Simetría puntual: ${res.sim.conGemela}/${res.sim.total} cajas`,
      `Visión entre apariciones: ${res.visApar.visibles === 0 ? 'bloqueada ✔' : `${res.visApar.visibles} pares visibles ✘`}`,
      `Rutas A y B: diferencia máx. ${f1(Math.max(...res.rutas.map((r) => Math.abs((r.desdeA?.largo ?? 0) - (r.desdeB?.largo ?? 0)))))} m`,
    ];
    const svg = svgPlano(mapa, res.rutas, comprob);
    for (const dir of [join(raiz, 'docs', 'mapas'), join(raiz, 'client', 'public', 'planos')]) {
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, `${archivo}.svg`), svg);
    }
    secciones.push(informeMarkdown(res));
    console.log(`${mapa.nombre}: ${comprob.join(' | ')} (${Date.now() - t0} ms)`);
    for (const r of res.rutas) console.log(`  ${r.nombre.padEnd(22)} A→B ${f1(r.desdeA?.largo ?? NaN)} m  B→A ${f1(r.desdeB?.largo ?? NaN)} m`);
  }
  mkdirSync(join(raiz, 'docs', 'pruebas'), { recursive: true });
  writeFileSync(join(raiz, 'docs', 'pruebas', 'analisis-mapas.md'), secciones.join('\n'));
  console.log('Planos en docs/mapas y client/public/planos. Informe en docs/pruebas/analisis-mapas.md');
}

export { largoDe };
