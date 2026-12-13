// Texturas tomadas de las láminas de referencia (client/public/referencias).
// Personajes: la lámina frontal se proyecta sobre el modelo en pose A (misma pose que la lámina).
// Mapas: recortes de la lámina del Patio Ferroviario usados como texturas repetibles con espejo (oculta las uniones).
import * as THREE from 'three';

const imagenes = {};
let cargadas = false;

function cargarImagen(url) {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = url;
  });
}

export async function cargarReferencias(base = './referencias/') {
  if (cargadas) return imagenes;
  const [p, m] = await Promise.all([cargarImagen(`${base}Personajes.png`), cargarImagen(`${base}Mapas.png`)]);
  imagenes.personajes = p;
  imagenes.mapas = m;
  cargadas = true;
  return imagenes;
}

export function hayReferencias() { return !!imagenes.personajes; }

// ------------------------------------------------------------------ personajes
// Calibración de cada lámina: centro horizontal del cuerpo, línea de los pies y píxeles por metro.
export const LAMINA = {
  vega: { cx: 426, pies: 878, ppm: 484, cabezaDx: 13 },
  risco: { cx: 1330, pies: 858, ppm: 479, cabezaDx: 2 },
};

let texPersonajes = null;
export function texturaLaminaPersonajes() {
  if (!imagenes.personajes) return null;
  if (!texPersonajes) {
    texPersonajes = new THREE.Texture(imagenes.personajes);
    texPersonajes.colorSpace = THREE.SRGBColorSpace;
    texPersonajes.anisotropy = 4;
    texPersonajes.needsUpdate = true;
  }
  return texPersonajes;
}

// UV de un punto del modelo (metros, pose de referencia, mirando a -z) sobre la lámina.
// El modelo mira hacia -z: su derecha (+x) aparece a la izquierda de la lámina.
export function uvLamina(id, x, y, dx = 0) {
  const c = LAMINA[id];
  const W = imagenes.personajes.width, H = imagenes.personajes.height;
  const px = c.cx + dx - x * c.ppm;
  const py = c.pies - y * c.ppm;
  return [px / W, 1 - py / H];
}

// Color promedio de una zona de la lámina (para las caras traseras y laterales planas).
export function colorPromedio(id, x0, y0, x1, y1) {
  const img = imagenes.personajes;
  const c = LAMINA[id];
  const cv = document.createElement('canvas');
  cv.width = cv.height = 8;
  const ctx = cv.getContext('2d');
  const sx = c.cx - x1 * c.ppm, sy = c.pies - y1 * c.ppm;
  ctx.drawImage(img, sx, sy, (x1 - x0) * c.ppm, (y1 - y0) * c.ppm, 0, 0, 8, 8);
  const d = ctx.getImageData(0, 0, 8, 8).data;
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
  const n = d.length / 4;
  return `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})`;
}

// ------------------------------------------------------------------ mapas
// Recortes [x, y, ancho, alto] en la lámina de mapas (1774×887) y metros que cubre cada repetición.
const RECORTES_MAPA = {
  techo: { r: [300, 62, 70, 46], metros: 3 },
  muroBodega: { r: [258, 706, 52, 40], metros: 2.5 },
  muroPerimetro: { r: [18, 470, 30, 70], metros: 2.4 },
  caja: { r: [271, 410, 44, 44], metros: 1.1 },
  suelo: { r: [110, 540, 90, 60], metros: 4 },
  vagon: { r: [414, 330, 54, 110], metros: 2.2 },
  anden: { r: [60, 430, 60, 30], metros: 2 },
  barrera: { r: [342, 318, 40, 30], metros: 1.2 },
  galpon: { r: [52, 360, 60, 40], metros: 2.5 },
};

const cacheMapa = new Map();
export function texturaMapa(nombre) {
  if (!imagenes.mapas || !RECORTES_MAPA[nombre]) return null;
  if (cacheMapa.has(nombre)) return cacheMapa.get(nombre);
  const { r: [x, y, w, h], metros } = RECORTES_MAPA[nombre];
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  cv.getContext('2d').drawImage(imagenes.mapas, x, y, w, h, 0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
  t.anisotropy = 4;
  t.userData.metros = metros;
  cacheMapa.set(nombre, t);
  return t;
}

export function imagenPersonajes() { return imagenes.personajes ?? null; }

// Calibración de los rostros en la lámina: centro entre los ojos y píxeles por metro (ojos–mentón = 0,115 m).
export const ROSTROS = {
  vega: { ojosX: 445, ojosY: 69, k: 426, elipse: { cy: -0.028, rx: 0.056, ry: 0.093 } },
  risco: { ojosX: 1337, ojosY: 58, k: 400, elipse: { cy: -0.02, rx: 0.06, ry: 0.1 } },
};
