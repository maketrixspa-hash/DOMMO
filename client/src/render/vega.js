import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { JUGADOR } from '../../../shared/constantes.js';
import { calidadActual } from './materiales.js';
import { POSES } from './manos.js';

const plantillas = new WeakMap();
const ABAJO = new THREE.Vector3(0, -1, 0);
const EJE_X = new THREE.Vector3(1, 0, 0);
const LADOS = [['izq', 'L'], ['der', 'R']];
const nombreHueso = (nombre) => nombre.replace(/[._ ]/g, '');

function preparar(escena) {
  escena.updateMatrixWorld(true);
  const medidas = new THREE.Box3().setFromObject(escena);
  const escala = JUGADOR.alturaDePie / (medidas.max.y - medidas.min.y);
  const espacio = new THREE.Matrix4().makeRotationY(Math.PI);
  espacio.scale(new THREE.Vector3(escala, escala, escala));
  espacio.setPosition(0, -medidas.min.y * escala, 0);
  const porMaterial = new Map();
  let huesos, indice;

  escena.traverse((pieza) => {
    if (!pieza.isSkinnedMesh) return;
    if (!huesos) {
      huesos = pieza.skeleton.bones.map((b) => ({
        nombre: nombreHueso(b.name),
        reposo: new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(espacio),
      }));
      indice = new Map(huesos.map(({ nombre }, i) => [nombre, i]));
    }
    const joints = pieza.skeleton.bones.map((b) => indice.get(nombreHueso(b.name)));
    const geo = pieza.geometry.clone().applyMatrix4(espacio.clone().multiply(pieza.matrixWorld));
    const skin = geo.getAttribute('skinIndex');
    for (let v = 0; v < skin.count; v++) {
      for (let i = 0; i < 4; i++) skin.setComponent(v, i, joints[skin.getComponent(v, i)]);
    }
    if (!porMaterial.has(pieza.material)) porMaterial.set(pieza.material, []);
    porMaterial.get(pieza.material).push(geo);
  });

  if (!huesos) return null;
  const partes = Array.from(porMaterial, ([material, geometrias]) => ({
    material,
    geometria: geometrias.length === 1 ? geometrias[0] : mergeGeometries(geometrias),
  }));
  const reposo = Object.fromEntries(huesos.map((b) => [b.nombre, b.reposo]));
  return { huesos, reposo, partes, materiales: new WeakMap() };
}

function texturaParaCalidad(tex, maximo, anisotropia) {
  const { width, height } = tex.image;
  const factor = Math.min(1, maximo / Math.max(width, height));
  const copia = tex.clone();
  if (factor < 1) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * factor));
    canvas.height = Math.max(1, Math.round(height * factor));
    canvas.getContext('2d').drawImage(tex.image, 0, 0, canvas.width, canvas.height);
    copia.source = new THREE.Source(canvas);
  }
  copia.anisotropy = anisotropia;
  copia.needsUpdate = true;
  return copia;
}

function materialesParaCalidad(plantilla, calidad) {
  if (plantilla.materiales.has(calidad)) return plantilla.materiales.get(calidad);
  const materiales = plantilla.partes.map(({ material }) => {
    const copia = material.clone();
    const cara = !!material.normalMap;
    // El color contiene las cicatrices. Tiene prioridad sobre el relieve en móvil.
    if (copia.map) {
      copia.map = texturaParaCalidad(copia.map, calidad.tex * (cara ? 4 : 1), calidad.anisotropia);
      // Rebote difuso para que la piel y la ropa sigan legibles a contraluz.
      copia.emissive.setRGB(1, 1, 1);
      copia.emissiveMap = copia.map;
      copia.emissiveIntensity = cara ? .48 : .32;
    }
    copia.normalMap = calidad.efectos && material.normalMap
      ? texturaParaCalidad(material.normalMap, calidad.tex * 2, calidad.anisotropia) : null;
    copia.envMapIntensity *= calidad.reflejos;
    return copia;
  });
  plantilla.materiales.set(calidad, materiales);
  return materiales;
}

export function crearVega(escena) {
  if (!plantillas.has(escena)) plantillas.set(escena, preparar(escena));
  const plantilla = plantillas.get(escena);
  if (!plantilla) return null;
  const { reposo, huesos, partes } = plantilla;
  const grupo = new THREE.Group();
  grupo.name = 'Vega-nuevo';
  const bones = huesos.map(({ nombre, reposo }) => {
    const bone = new THREE.Bone();
    bone.name = nombre;
    bone.position.copy(reposo);
    grupo.add(bone);
    return bone;
  });
  const porNombre = Object.fromEntries(bones.map((b) => [b.name, b]));
  const inversas = huesos.map(({ reposo: punto }) => new THREE.Matrix4().makeTranslation(-punto.x, -punto.y, -punto.z));
  const esqueleto = new THREE.Skeleton(bones, inversas);
  const mats = materialesParaCalidad(plantilla, calidadActual());
  partes.forEach(({ geometria, material }, i) => {
    const malla = new THREE.SkinnedMesh(geometria, mats[i]);
    malla.name = material.name;
    malla.frustumCulled = false;
    malla.bind(esqueleto, new THREE.Matrix4());
    grupo.add(malla);
  });

  const enlaces = [];
  const dedos = [];
  const matriz = new THREE.Matrix4(), inversa = new THREE.Matrix4();
  const giro = new THREE.Quaternion();
  const escala = new THREE.Vector3();

  function vincular(nombre, control, { ancla = nombre, extremo } = {}) {
    const offset = reposo[nombre].clone().sub(reposo[ancla]);
    const ajuste = new THREE.Quaternion();
    if (extremo) ajuste.setFromUnitVectors(reposo[extremo].clone().sub(reposo[nombre]).normalize(), ABAJO);
    enlaces.push({ bone: porNombre[nombre], control, offset, ajuste });
  }

  function montar(personaje) {
    vincular('Cadera', personaje.cadera);
    vincular('Abdomen', personaje.columna);
    vincular('Pecho', personaje.columna, { ancla: 'Abdomen' });
    vincular('Cuello', personaje.cuello);
    vincular('Cabeza', personaje.cabeza);
    for (const [lado, letra] of LADOS) {
      const brazo = personaje.brazos[lado], pierna = personaje.piernas[lado], mano = personaje.manos[lado];
      vincular(`Clavícula${letra}`, brazo.clavicula, { ancla: `Brazo${letra}` });
      vincular(`Brazo${letra}`, brazo.hombro, { extremo: `Antebrazo${letra}` });
      vincular(`Antebrazo${letra}`, brazo.codo, { extremo: `Mano${letra}` });
      vincular(`Mano${letra}`, mano.grupo, { extremo: `Dedo2${letra}` });
      vincular(`Muslo${letra}`, pierna.cadera, { extremo: `Pantorrilla${letra}` });
      vincular(`Pantorrilla${letra}`, pierna.rodilla, { extremo: `Pie${letra}` });
      vincular(`Pie${letra}`, pierna.tobillo);
      for (const [i, nombre] of ['indice', 'medio', 'anular', 'menique', 'pulgar'].entries()) {
        const raiz = i === 4 ? 'Pulgar' : `Dedo${i + 1}`;
        const primero = `${raiz}${letra}`, punta = `${raiz}punta${letra}`, muñeca = `Mano${letra}`;
        dedos.push({ mano, nombre, articulaciones: [
          { bone: porNombre[primero], padre: porNombre[muñeca], offset: reposo[primero].clone().sub(reposo[muñeca]) },
          { bone: porNombre[punta], padre: porNombre[primero], offset: reposo[punta].clone().sub(reposo[primero]) },
        ] });
      }
    }
  }

  function actualizar(pivote) {
    pivote.updateWorldMatrix(true, true);
    inversa.copy(pivote.matrixWorld).invert();
    for (const { bone, control, offset, ajuste } of enlaces) {
      matriz.multiplyMatrices(inversa, control.matrixWorld).decompose(bone.position, bone.quaternion, escala);
      bone.quaternion.multiply(ajuste);
      bone.position.add(escala.copy(offset).applyQuaternion(bone.quaternion));
    }
    for (const { mano, nombre, articulaciones } of dedos) {
      const angulos = POSES[mano.agarre].dedos[nombre];
      articulaciones.forEach(({ bone, padre, offset }, i) => {
        bone.position.copy(offset).applyQuaternion(padre.quaternion).add(padre.position);
        bone.quaternion.copy(padre.quaternion).multiply(giro.setFromAxisAngle(EJE_X, angulos[i] * 0.76));
      });
    }
  }

  return { grupo, reposo, montar, actualizar };
}
