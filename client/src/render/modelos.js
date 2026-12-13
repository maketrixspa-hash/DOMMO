import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import urlM4A1 from '../../../docs/modelos/M4A1.glb?url';
import urlAK47 from '../../../docs/modelos/AK47.glb?url';
import urlPistola from '../../../docs/modelos/Pistola.glb?url';
import urlFrancotirador from '../../../docs/modelos/Francotirador.glb?url';
import urlVega from '../../../docs/modelos/Vega-nuevo.glb?url';
import { crearVega } from './vega.js';

const modelos = new Map();
const texturas = new Map();
const enCurso = new Map();
const gltf = new GLTFLoader();
const imagen = new THREE.TextureLoader();
// Armas de tools/blender (fusil.py y armas.py), por id de arma del juego.
const ARMAS_GLB = { m4a1: urlM4A1, ak47: urlAK47, pistola: urlPistola, sniper: urlFrancotirador };
const propios = { ...ARMAS_GLB, 'vega-nuevo': urlVega };
const ruta = (nombre) => `${import.meta.env.BASE_URL}modelos/${nombre}`;

function cargar(id, textura) {
  const familia = textura ? texturas : modelos;
  const clave = `${textura ? 'textura' : 'modelo'}:${id}`;
  if (familia.has(id)) return Promise.resolve();
  if (!enCurso.has(clave)) {
    const lectura = textura ? imagen.loadAsync(ruta(`${id}.png`)).then((mapa) => {
      mapa.flipY = false;
      return mapa;
    }) : gltf.loadAsync(propios[id] ?? ruta(`${id}.glb`)).then(({ scene }) => scene);
    enCurso.set(clave, lectura.then((asset) => familia.set(id, asset)).finally(() => enCurso.delete(clave)));
  }
  return enCurso.get(clave);
}

export async function cargarModelos({ mapa = 'patio_ferroviario', personajes = ['vega', 'risco'], armas = ['m4a1'], vegaLigero = false, avance, estricto = false } = {}) {
  const mallas = new Set(), mapas = new Set();
  if (mapa === 'patio_ferroviario') {
    mallas.add('techo_bodega_105x80');
    mallas.add('techo_bodega_70x30');
  }
  for (const arma of armas) if (ARMAS_GLB[arma]) mallas.add(arma);
  const vega = vegaLigero ? 'vega-nuevo-ligero' : 'vega-nuevo';
  if (personajes.includes('vega')) mallas.add(vega);
  if (personajes.includes('risco')) {
    for (const m of ['cuerpo_risco', 'cabeza_risco', 'ropa-risco']) mallas.add(m);
    for (const t of ['hebras', 'cabeza_risco_normal', 'cabeza_risco_ao']) mapas.add(t);
  }
  const recursos = [...Array.from(mallas, (id) => [id, false]), ...Array.from(mapas, (id) => [id, true])];
  let listos = 0;
  avance?.(0, recursos.length);
  const estados = await Promise.allSettled(recursos.map(([id, textura]) => cargar(id, textura).finally(() => {
    avance?.(++listos, recursos.length);
  })));
  if (estricto && estados.some(({ status }, i) => status === 'rejected' && [...armas, vega].includes(recursos[i][0]))) {
    throw new Error('No se pudo cargar un modelo del duelo.');
  }
}

export function modeloBlender(id) {
  return modelos.get(id)?.clone(true);
}

export function vegaBlender(ligero) {
  const escena = modelos.get(ligero ? 'vega-nuevo-ligero' : 'vega-nuevo');
  return escena ? crearVega(escena) : null;
}

export function texturaBlender(id) {
  return texturas.get(id);
}

// Cuerpo vestido modelado en Blender (tools/blender/cuerpos.py): una pieza por zona de ropa (torso, manga, pierna),
// con los nombres de hueso de cada índice de piel para enlazarla al esqueleto del juego.
export function cuerpoBlender(id) {
  const escena = modelos.get(`cuerpo_${id}`);
  if (!escena) return null;
  const partes = [];
  escena.traverse((o) => {
    if (o.isSkinnedMesh) partes.push({ zona: o.material.name.replace(/\..*$/, ''), geometria: o.geometry, huesos: o.skeleton.bones.map((b) => b.name) });
  });
  return partes.length ? partes : null;
}
