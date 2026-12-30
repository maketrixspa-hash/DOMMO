import { texturaParaNivel } from './memoria.js';
import { calidadActual } from './materiales.js';
import * as THREE from 'three';
import { recursosGuerra } from './guerra.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import urlM4A1 from '../../../docs/modelos/M4A1.glb?url';
import urlAK47 from '../../../docs/modelos/AK47.glb?url';
import urlPistola from '../../../docs/modelos/Pistola.glb?url';
import urlFrancotirador from '../../../docs/modelos/Francotirador.glb?url';
import urlSubfusil from '../../../docs/modelos/Subfusil.glb?url';
import urlEscopeta from '../../../docs/modelos/Escopeta.glb?url';


let modelos = new Map(), texturas = new Map(), ahorroActivo = false;
let enCurso = new Map();
const gltf = new GLTFLoader();
const imagen = new THREE.TextureLoader();
// Armas de tools/blender (fusil.py y armas.py), por id de arma del juego.
const ARMAS_GLB = { m4a1: urlM4A1, ak47: urlAK47, pistola: urlPistola, sniper: urlFrancotirador, subfusil: urlSubfusil, escopeta: urlEscopeta };
// Foto de los dos costados del arma (hecha con IA sobre el propio modelo): arma.js la proyecta sobre la malla.
const FOTOS_ARMA = { m4a1: 'm4a1-foto' };
// Las demás traen texturas horneadas (tools/blender/pintar_armas.py): color, relieve y rugosidad/metal. En ahorro, solo color.
const HORNEADAS = new Set(['ak47', 'pistola', 'sniper', 'subfusil', 'escopeta']);
const DE_ARMA = /_(diff|nor|orm)$/;
const ruta = (nombre) => `${import.meta.env.BASE_URL}modelos/${nombre}`;

function cargar(id, textura) {
  const liviano = ahorroActivo && (textura || id === 'dommo-base');
  const familia = textura ? texturas : modelos;
  const cargas = enCurso;
  const clave = `${textura ? 'textura' : 'modelo'}:${id}`;
  if (familia.has(id)) return Promise.resolve();
  if (!enCurso.has(clave)) {
    const url = liviano ? `${import.meta.env.BASE_URL}ahorro/${id}.${textura ? 'webp' : 'glb'}`
      : ARMAS_GLB[id] ?? ruta(`${id}.${textura ? (id.endsWith('-foto') || DE_ARMA.test(id) ? 'webp' : 'png') : 'glb'}`);
    const lectura = textura ? imagen.loadAsync(url).then((mapa) => {
      if (!/_(nor|orm)$/.test(id)) mapa.colorSpace = THREE.SRGBColorSpace;
      if (DE_ARMA.test(id)) { mapa.flipY = false; mapa.anisotropy = liviano ? 2 : 6; }
      return mapa;
    }) : gltf.loadAsync(url).then(({ scene }) => scene);
    enCurso.set(clave, lectura.then((asset) => familia.set(id, asset)).finally(() => cargas.delete(clave)));
  }
  return enCurso.get(clave);
}

export async function cargarModelos({ ahorro = false, mapa = 'patio_ferroviario', personajes = ['vega', 'risco'], armas = ['m4a1'], avance, estricto = false } = {}) {
  if (ahorroActivo !== ahorro) {
    ahorroActivo = ahorro;
    modelos = new Map();
    texturas = new Map();
    enCurso = new Map();
  }
  const mallas = new Set(), mapas = new Set();
  if (mapa === 'patio_ferroviario') {
    mallas.add('techo_bodega_105x80');
    mallas.add('techo_bodega_70x30');
  }
  for (const arma of armas) {
    if (ARMAS_GLB[arma]) mallas.add(arma);
    if (FOTOS_ARMA[arma]) mapas.add(FOTOS_ARMA[arma]);
    if (HORNEADAS.has(arma)) for (const t of ahorro ? ['diff'] : ['diff', 'nor', 'orm']) mapas.add(`${arma}_${t}`);
  }
  if (personajes.length) mallas.add('dommo-base');
  if (personajes.some(id => id === 'andes' || id === 'condor')) {
    mapas.add('rostros');
    mapas.add('chaleco');
  }
  const recursos = [...Array.from(mallas, (id) => [id, false]), ...Array.from(mapas, (id) => [id, true])];
  const guerra = mapa ? recursosGuerra(mapa, ahorro) : [], total = recursos.length + guerra.length;
  let listos = 0;
  avance?.(0, total);
  const estados = await Promise.allSettled([...recursos.map(([id, textura]) => cargar(id, textura)), ...guerra.map((pedir) => pedir())].map((carga) => carga.finally(() => {
    avance?.(++listos, total);
  })));
  if (estricto && estados.some(({ status }, i) => status === 'rejected' && (i >= recursos.length || [...armas, 'dommo-base', 'rostros', 'chaleco'].includes(recursos[i][0])))) {
    throw new Error('No se pudo cargar un modelo del duelo.');
  }
}

export function modeloBlender(id) {
  return modelos.get(id)?.clone(true);
}

export const texturaAvatar = id => texturaParaNivel(texturas.get(id), calidadActual());
