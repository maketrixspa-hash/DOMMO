// Imágenes de perfil que cualquier jugador puede elegir. Los cuatro primeros son los retratos de los personajes;
// el resto se dibuja con tools/dibujarInsignias.js.
export const IMAGENES_PERFIL = [
  ['vega', 'Vega'], ['risco', 'Risco'], ['andes', 'Andes'], ['condor', 'Cóndor'],
  ['casco', 'Casco'], ['mira', 'Mira'], ['torres', 'Torres del sur'], ['moai', 'Moái'],
  ['domo', 'Domo'], ['ancla', 'Ancla'], ['paracaidas', 'Paracaídas'], ['ave', 'Ave andina'],
].map(([id, nombre], i) => ({ id, nombre, archivo: i < 4 ? `personajes/${id}.webp` : `perfiles/${id}.svg` }));
const PORID = new Map(IMAGENES_PERFIL.map((x) => [x.id, x]));

export const esImagenPerfil = (id) => typeof id === 'string' && PORID.has(id);

// Imagen de un jugador: la que eligió o, si no ha elegido, siempre la misma según su alias.
export function imagenDe(alias, elegida = null) {
  if (PORID.has(elegida)) return PORID.get(elegida);
  let n = 7;
  for (const c of String(alias ?? '').toLowerCase()) n = (n * 31 + c.codePointAt(0)) >>> 0;
  return IMAGENES_PERFIL[n % IMAGENES_PERFIL.length];
}
