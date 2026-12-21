import { Source } from 'three';

// Los materiales se reutilizan entre partidas. Siempre partir del original al
// subir la calidad y compartir la copia reducida entre mallas y personajes.
const originales = new WeakMap();
const copias = new WeakMap();

export function texturaParaNivel(textura, calidad) {
  const original = originales.get(textura) ?? textura;
  const imagen = original?.image;
  if (!imagen || original.isCanvasTexture || original.isVideoTexture || original.isDataTexture ||
      original.isRenderTargetTexture || original.isCompressedTexture || original.isCubeTexture) return original;
  const lado = Math.max(imagen.width, imagen.height);
  // Conservar detalle en el cielo panorámico, que cubre toda la pantalla.
  const limite = imagen.width === 2 * imagen.height ? Math.max(1024, calidad.ladoTextura) : calidad.ladoTextura;
  if (!(lado > limite)) return original;
  const previa = copias.get(original);
  if (previa?.limite === limite) return previa.textura;

  const lienzo = document.createElement('canvas');
  lienzo.width = Math.max(1, Math.round(imagen.width * limite / lado));
  lienzo.height = Math.max(1, Math.round(imagen.height * limite / lado));
  const ctx = lienzo.getContext('2d');
  if (!ctx) return original;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  const copia = original.clone();
  // Texture.clone comparte Source. Reemplazar solo image alteraría también el original.
  copia.source = new Source(lienzo);
  copia.anisotropy = Math.min(original.anisotropy, calidad.anisotropia);
  copia.needsUpdate = true;
  originales.set(copia, original);
  copias.set(original, { limite, textura: copia });
  return copia;
}

const canales = ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'bumpMap'];

export function ajustarTexturas(raiz, calidad) {
  const vistos = new Set();
  function ajustar(material) {
    if (!material || vistos.has(material)) return;
    vistos.add(material);
    for (const canal of canales) {
      if (material[canal]) material[canal] = texturaParaNivel(material[canal], calidad);
    }
  }
  raiz.traverse(objeto => {
    if (Array.isArray(objeto.material)) objeto.material.forEach(ajustar);
    else ajustar(objeto.material);
  });
}

// Al salir de un duelo los modelos pueden seguir en caché en la CPU. Soltar
// sus recursos de este contexto, incluidos los de la cámara de repetición.
export function liberarEscenas(j) {
  const recursos = new Set();
  const material = m => {
    if (!m || recursos.has(m)) return;
    recursos.add(m);
    for (const t of Object.values(m)) if (t?.isTexture) recursos.add(t);
  };
  const reunir = o => {
    if (o.isInstancedMesh) recursos.add(o);
    if (o.geometry) recursos.add(o.geometry);
    if (o.skeleton) recursos.add(o.skeleton);
    if (Array.isArray(o.material)) o.material.forEach(material);
    else material(o.material);
  };
  for (const sc of [j.escena, j.brazos?.escena, ...Array.from(j.brazosRepeticion?.values() ?? [], b=>b.escena)]) {
    sc?.traverse(reunir);
  }
  j.composer?.passes.forEach(p=>p.dispose());
  j.composer?.dispose();
  for (const r of recursos) r.dispose();
  j.renderer.dispose();
  if (window.__dommo === j) delete window.__dommo;
}
