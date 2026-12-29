import { mobiliario } from './mobiliario.js';
// Utilidades para describir mapas como listas de cajas.
import { caja } from '../geometria.js';
import { ajustarFormas } from './formas.js';
import { coberturasGuerra } from './guerra.js';
import { crearTerreno } from '../terreno.js';

let contador = 0;
export function nuevaCaja(props) {
  const material = props.material ?? (['caja', 'cajas'].includes(props.visual) ? 'madera' : undefined);
  return caja({ id: props.id ?? `${props.tipo}_${contador++}`, ...props, material });
}

// Muro recto entre dos puntos.
export function muro(x1, z1, x2, z2, { espesor = 0.6, h = 4, tipo = 'muro', nombre } = {}) {
  const dx = x2 - x1, dz = z2 - z1;
  const L = Math.hypot(dx, dz);
  return nuevaCaja({ tipo, nombre, x: (x1 + x2) / 2, z: (z1 + z2) / 2, w: L + espesor, d: espesor, h, rot: Math.atan2(-dz, dx) });
}

// Copia girada 180° alrededor del centro (simetría puntual): el lado B recibe lo mismo que el lado A.
export function espejoPunto(def) {
  return { ...def, x: -def.x, z: -def.z, id: def.id ? `${def.id}_b` : undefined };
}

// Copia reflejada en el eje x = 0.
export function espejoX(def) {
  return { ...def, x: -def.x, rot: -(def.rot ?? 0), id: def.id ? `${def.id}_e` : undefined };
}

export function definirMapa(meta, defs, extras = []) {
  const cajas = [...ajustarFormas([...defs, ...coberturasGuerra(meta.id)]).map((d) => nuevaCaja(d)), ...extras];
  cajas.push(...mobiliario(meta,cajas));
  // El relieve se calcula la primera vez que se juega el mapa: el menú carga todos los mapas y no lo necesita.
  if (meta.relieve) {
    let terreno = null;
    Object.defineProperty(cajas, 'terreno', { configurable: true, get: () => (terreno ??= crearTerreno({ ...meta, cajas })) });
  }
  return { ...meta, cajas };
}

// Material de la zona ruidosa bajo (x, z), o null: ahí hasta caminar se oye.
export function zonaRuidosa(mapa, x, z) {
  for (const r of mapa.ruidosas ?? []) if (Math.abs(x - r.x) <= r.hw && Math.abs(z - r.z) <= r.hd) return r.material;
  return null;
}

export function zonaEn(mapa, x, z) {
  for (const zn of mapa.zonas ?? []) {
    if (x >= zn.minX && x <= zn.maxX && z >= zn.minZ && z <= zn.maxZ) return zn.nombre;
  }
  return '';
}

// Dónde explota la bomba al agotarse el tiempo: el punto medio del mapa (la antigua zona neutral, o el centro).
export function puntoBomba(mapa) {
  const z = mapa.zonaDesempate, l = mapa.limites;
  return z ? { x: z.x, z: z.z } : { x: l ? (l.minX + l.maxX) / 2 : 0, z: l ? (l.minZ + l.maxZ) / 2 : 0 };
}

// Muro recto con vanos, partido en cajas sólidas alrededor de cada vano. eje 'x': corre en x a z fija; 'z': al revés.
// vanos: { a, b } a lo largo del muro e { y0, y1 } en altura sobre `base`. extra: tipo y visual de cada trozo.
export function muroConVanos(nombre, eje, desde, hasta, fijo0, fijo1, alto, vanos, extra = { tipo: 'muro_bodega', visual: 'ninguno' }, base = 0, id = null) {
  const cortes = [...new Set([desde, hasta, ...vanos.flatMap((v) => [v.a, v.b])])].filter((c) => c >= desde && c <= hasta).sort((p, q) => p - q);
  const cajas = [];
  for (let i = 0; i < cortes.length - 1; i++) {
    const p = cortes[i], q = cortes[i + 1];
    if (q - p < 1e-3) continue;
    const huecos = vanos.filter((v) => v.a <= p + 1e-6 && v.b >= q - 1e-6).sort((u, v) => u.y0 - v.y0);
    let y = 0;
    const tramos = [];
    for (const v of huecos) { if (v.y0 > y) tramos.push([y, v.y0]); y = Math.max(y, v.y1); }
    if (y < alto) tramos.push([y, alto]);
    for (const [ya, yb] of tramos) {
      const largo = q - p, centro = (p + q) / 2, grueso = fijo1 - fijo0, medio = (fijo0 + fijo1) / 2;
      cajas.push({ nombre, ...extra, ...(id ? { id: `${id}_${cajas.length}` } : {}), y0: base + ya, h: yb - ya,
        ...(eje === 'x' ? { x: centro, z: medio, w: largo, d: grueso } : { x: medio, z: centro, w: grueso, d: largo }) });
    }
  }
  return cajas;
}

// Recinto que se recorre por dentro: cuatro muros con vanos (puertas y ventanas), techo opcional y una puerta
// corrediza en cada vano que la pida (se abre con Usar). Todo en ejes del mapa (sin giro).
// caras: { '+z' | '-z' | '+x' | '-x': [{ c, ancho, y0 = 0, y1, puerta?: { visual, material, opaca, abiertaInicial, subir } }] }
// c es la posición del vano a lo largo de la cara, medida desde el centro del recinto.
export function recinto({ id, nombre, x, z, w, d, h, grosor = 0.25, base = 0, visual, tipo = 'muro', caras = {}, techo = null }) {
  const g = grosor, defs = [];
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
  const muros = {
    '+z': { eje: 'x', desde: x0, hasta: x1, f0: z1 - g, f1: z1, centro: x, fuera: z1 },
    '-z': { eje: 'x', desde: x0, hasta: x1, f0: z0, f1: z0 + g, centro: x, fuera: z0 },
    '+x': { eje: 'z', desde: z0 + g, hasta: z1 - g, f0: x1 - g, f1: x1, centro: z, fuera: x1 },
    '-x': { eje: 'z', desde: z0 + g, hasta: z1 - g, f0: x0, f1: x0 + g, centro: z, fuera: x0 },
  };
  for (const [cara, m] of Object.entries(muros)) {
    const vanos = (caras[cara] ?? []).map((v) => ({ ...v, a: m.centro + v.c - v.ancho / 2, b: m.centro + v.c + v.ancho / 2, y0: v.y0 ?? 0 }));
    defs.push(...muroConVanos(nombre, m.eje, m.desde, m.hasta, m.f0, m.f1, h, vanos, { tipo, visual }, base, `${id}_${cara}`));
    vanos.forEach((v, i) => {
      if (!v.puerta) return;
      const { subir, ...resto } = v.puerta;
      const signo = cara[0] === '+' ? 1 : -1;
      // La corrediza va por fuera, pegada al muro; la cortina, en el plano del muro (sube y se esconde en el dintel).
      const fijo = subir ? (m.f0 + m.f1) / 2 : m.fuera + signo * 0.05;
      const largo = subir ? v.b - v.a : v.b - v.a + 0.1, grueso = subir ? Math.min(0.08, g * 0.5) : 0.08;
      const alto = v.y1 - v.y0 + (subir ? 0 : 0.04);
      defs.push({ id: `${id}_puerta_${cara}_${i}`, nombre, tipo: 'cobertura_alta', puerta: true, subir, y0: base + v.y0, h: alto, ...resto,
        ...(m.eje === 'x' ? { x: (v.a + v.b) / 2, z: fijo, w: largo, d: grueso } : { x: fijo, z: (v.a + v.b) / 2, w: grueso, d: largo }) });
    });
  }
  if (techo) defs.push({ id: `${id}_techo`, nombre, tipo: 'techo', visual: techo.visual ?? visual, x, z, w: w + (techo.alero ?? 0) * 2, d: d + (techo.alero ?? 0) * 2, h: techo.h ?? 0.25, y0: base + h });
  return defs;
}
