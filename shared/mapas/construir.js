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

export function zonaEn(mapa, x, z) {
  for (const zn of mapa.zonas ?? []) {
    if (x >= zn.minX && x <= zn.maxX && z >= zn.minZ && z <= zn.maxZ) return zn.nombre;
  }
  return '';
}
