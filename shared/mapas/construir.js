// Utilidades para describir mapas como listas de cajas.
import { caja } from '../geometria.js';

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
  const cajas = [...defs.map((d) => nuevaCaja(d)), ...extras];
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
