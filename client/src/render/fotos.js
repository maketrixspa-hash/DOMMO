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

// Franja del horizonte de cada cielo en alta resolución (tools/horizonte-nitido.js): qué parte de la foto cubre, desde
// arriba. Sin ella, la mira del francotirador agranda la foto unas 7 veces y los cerros se ven borrosos.
export const FRANJAS = { cielo_paine: [.2393, .6799], cielo_rapanui: [.6997, .9604] };

function ponerFranja(mat, lejos, [arriba, abajo]) {
  lejos.wrapS = THREE.MirroredRepeatWrapping; lejos.wrapT = THREE.ClampToEdgeWrapping;
  const dato = mat.userData.franja = { nitida: { value: 1 } };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { lejos: { value: lejos }, nitida: dato.nitida, franja: { value: new THREE.Vector2(1 - abajo, 1 - arriba) } });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D lejos; uniform float nitida; uniform vec2 franja;')
      .replace('#include <map_fragment>', `vec4 fondo = texture2D( map, vMapUv );
        float enFranja = ( vMapUv.y - franja.x ) / ( franja.y - franja.x );
        vec3 cerca = texture2D( lejos, vec2( vMapUv.x, enFranja ) ).rgb;
        fondo.rgb = mix( fondo.rgb, cerca, nitida * smoothstep( 0., .04, enFranja ) * ( 1. - smoothstep( .92, 1., enFranja ) ) );
        diffuseColor *= fondo;`);
  };
  mat.customProgramCacheKey = () => 'cielo-con-franja';
  mat.needsUpdate = true;
}

// Cielo con foto panorámica: ocupa media vuelta y la otra mitad es su reflejo, así cierra sin costura y los dos bandos
// ven lo mismo al fondo. horizonte: fracción de la foto, desde arriba, que queda a la altura de los ojos.
// Con neblina o lluvia se dibuja un velo del color de la niebla encima.
export function prepararPanorama(cielo, { nombre, horizonte, velo = 0xb9c6cc }, ligero, alListo) {
  let turbio = 0, foto = null, lejos = null;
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
    if (lejos && !mat.userData.franja) ponerFranja(mat, lejos, FRANJAS[nombre]);
    if (mat.userData.franja) mat.userData.franja.nitida.value = turbio ? 0 : 1; // el velo de niebla tapa los cerros
    alListo?.();
  };
  cielo.userData.enturbiar = (cuanto) => { turbio = cuanto; pintar(); };
  const base = import.meta.env.BASE_URL + (ligero ? 'ahorro' : 'mapas') + '/' + nombre;
  pedir(base + '.webp', true).then((t) => { foto = t; pintar(); });
  pedir(base + '_lejos.webp', true).then((t) => { lejos = t; pintar(); });
}
