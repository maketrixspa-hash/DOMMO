// Superficies fotográficas de los mapas básicos. El material parte con su dibujo generado en el equipo y lo cambia
// por la foto cuando llega: si la descarga falla o tarda, el mapa se ve igual que siempre.
import * as THREE from 'three';

const cargador = new THREE.TextureLoader();
const cache = new Map();

function pedir(url, color) {
  if (!cache.has(url)) cache.set(url, cargador.loadAsync(url).then((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }).catch(() => { cache.delete(url); return null; }));
  return cache.get(url);
}

// tinte: color que multiplica la foto. Los perfiles livianos piden la versión chica de `ahorro/`.
export function conFoto(mat, nombre, { carpeta = 'mapas', tinte = 0xffffff, luz = 1, relieve = .8 } = {}) {
  mat.userData.foto = { nombre, carpeta, tinte, luz, relieve };
  return mat;
}

export function cargarFotos(raiz, ligero) {
  const vistos = new Set();
  raiz.traverse((o) => {
    const mat = o.material, f = mat?.userData?.foto;
    if (!f || f.lista || vistos.has(mat)) return;
    vistos.add(mat);
    const base = import.meta.env.BASE_URL + (ligero ? 'ahorro' : f.carpeta) + '/' + f.nombre;
    Promise.all([pedir(base + '_diff.webp', true), pedir(base + '_nor_gl.webp', false)]).then(([map, normal]) => {
      if (!map) return;
      f.lista = true;
      mat.map = map;
      mat.color.set(f.tinte).multiplyScalar(f.luz);
      if (normal) { mat.normalMap = normal; mat.normalScale.setScalar(f.relieve); }
    });
  });
}

// Cielo con foto panorámica: ocupa media vuelta y la otra mitad es su reflejo, así cierra sin costura y los dos bandos
// ven lo mismo al fondo. horizonte: fracción de la foto, desde arriba, que queda a la altura de los ojos.
// Con neblina o lluvia se dibuja un velo del color de la niebla encima.
export function prepararPanorama(cielo, { nombre, horizonte, velo = 0xb9c6cc }, ligero, alListo) {
  let turbio = 0, foto = null;
  const pintar = () => {
    if (!foto) return;
    const { width: w, height: h } = foto.image, mat = cielo.material;
    let mapa = foto;
    if (turbio) {
      const c = document.createElement('canvas'), x = c.getContext('2d'), color = new THREE.Color(velo).getStyle();
      c.width = w >> 1; c.height = h >> 1;
      x.drawImage(foto.image, 0, 0, c.width, c.height);
      const g = x.createLinearGradient(0, 0, 0, c.height * horizonte);
      for (const [t, a] of [[0, .75], [.6, .88], [1, 1]]) g.addColorStop(t, color.replace('rgb', 'rgba').replace(')', `,${Math.min(1, a * turbio)})`));
      x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
      mapa = new THREE.CanvasTexture(c);
      mapa.colorSpace = THREE.SRGBColorSpace;
    }
    mapa.wrapS = THREE.MirroredRepeatWrapping; mapa.wrapT = THREE.ClampToEdgeWrapping;
    const p = cielo.geometry.attributes.position, uv = cielo.geometry.attributes.uv, alto = Math.PI * h / w; // radianes que cubre a lo alto
    for (let i = 0; i < p.count; i++) uv.setY(i, 1 - horizonte + Math.asin(Math.max(-1, Math.min(1, p.getY(i) / 470))) / alto);
    if (!cielo.userData.panorama) for (let i = 0; i < p.count; i++) uv.setX(i, uv.getX(i) * 2);
    uv.needsUpdate = true;
    cielo.userData.panorama = true;
    mat.map = mapa; mat.vertexColors = false; mat.needsUpdate = true;
    alListo?.();
  };
  cielo.userData.enturbiar = (cuanto) => { turbio = cuanto; pintar(); };
  pedir(import.meta.env.BASE_URL + (ligero ? 'ahorro' : 'mapas') + '/' + nombre + '.webp', true).then((t) => { foto = t; pintar(); });
}
