// Geometrías low-poly reutilizables.
import * as THREE from 'three';

// Caja con UV a escala de mundo: la textura se repite cada "metros" en todas las caras.
export function cajaUV(w, h, d, metros = 1) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  // Orden de caras en BoxGeometry: +x, -x, +y, -y, +z, -z (4 vértices cada una).
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = dims[f];
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, (uv.getX(i) * su) / metros, (uv.getY(i) * sv) / metros);
    }
  }
  return g;
}

// Caja ahusada (8 vértices) con el origen en el centro de la cara superior: ideal para extremidades que cuelgan de una articulación.
export function cajaAhusada(wArriba, dArriba, wAbajo, dAbajo, h, { origen = 'arriba', avanceAbajo = 0 } = {}) {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const arriba = p.getY(i) > 0;
    const w = arriba ? wArriba : wAbajo, d = arriba ? dArriba : dAbajo;
    let y = p.getY(i) * h;
    if (origen === 'arriba') y -= h / 2;
    else if (origen === 'abajo') y += h / 2;
    p.setXYZ(i, p.getX(i) * w, y, p.getZ(i) * d + (arriba ? 0 : avanceAbajo));
  }
  g.computeVertexNormals();
  return g;
}

export function malla(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}
