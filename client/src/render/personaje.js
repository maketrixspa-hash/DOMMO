// Ambos personajes comparten el controlador de animación y las zonas de impacto.
// El esqueleto visual de Vega se posa a partir de ese controlador.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { crearArma, crearCuchillo } from './arma.js';
import { texturaDestello } from './texturas.js';
import { tubo, mezclaPesos, geometriaCabeza, uvCabeza, geometriaOreja, capaPelo, densidadPelo, densidadBarba, LINEA_PELO } from './anatomia.js';
import { crearMano } from './manos.js';
import { derechaArma, izquierdaPistola } from './agarre.js';
import { poseGolpe } from './brazos.js';
import { modeloBlender, texturaBlender, cuerpoBlender, vegaBlender } from './modelos.js';
import {
  materialTorso, materialManga, materialGorra, materialPierna, materialChaleco, materialPanuelo, materialCuero, materialPiel,
  materialGuante, materialUnas, materialCabeza, materialMechones, ROPA,
} from './ropa.js';

import { PERFILES } from '../perfiles.js';
export { PERFILES } from '../perfiles.js';


const lerp = (a, b, t) => a + (b - a) * t;
const suave = (t) => t * t * (3 - 2 * t);
const ABAJO = new THREE.Vector3(0, -1, 0);
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _q = new THREE.Quaternion();
const LARGO_MUSLO = 0.37, LARGO_PANTORRILLA = 0.38;
const materialesCabezaBlender = new WeakMap();

function cabezaBlender(id) {
  const modelo = modeloBlender(`cabeza_${id}`);
  const atlas = texturaBlender('hebras');
  if (!modelo?.getObjectByName('cabeza') || !atlas) return null;

  const base = materialCabeza(id);
  if (!materialesCabezaBlender.has(base)) {
    const cara = base.clone();
    for (const clave of ['map', 'roughnessMap']) {
      cara[clave] = cara[clave].clone();
      cara[clave].flipY = false;
      cara[clave].needsUpdate = true;
    }
    const normal = texturaBlender(`cabeza_${id}_normal`);
    cara.normalMap = normal ?? null;
    cara.normalScale.setScalar(0.54);
    cara.aoMap = texturaBlender(`cabeza_${id}_ao`) ?? null;
    cara.aoMapIntensity = 0.30;
    // Mechones: el atlas trae hebras grises (0.45–1) y el color de vértice oscurece la raíz; el tono se aclara
    // para que el resultado quede en el castaño de la referencia y no en negro.
    const pelo = new THREE.MeshStandardMaterial({
      color: new THREE.Color(ROPA[id].pelo).multiplyScalar(1.7), map: atlas, alphaTest: 0.42, alphaToCoverage: true,
      roughness: 0.78, side: THREE.DoubleSide, vertexColors: true,
    });
    const barba = pelo.clone();
    barba.color.set(ROPA[id].pelo).multiplyScalar(2.1);
    materialesCabezaBlender.set(base, { cara, pelo, barba });
  }
  const { cara, pelo, barba } = materialesCabezaBlender.get(base);
  modelo.traverse((objeto) => {
    if (objeto.isMesh) objeto.material = objeto.name === 'cabeza' ? cara : objeto.name === 'barba' ? barba : pelo;
  });
  return modelo;
}

// Radio horizontal del cráneo por ángulo (alrededor del eje vertical) en una franja de alturas.
function radiosCraneo(geo, y0, y1, n) {
  const r = new Float32Array(n), pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < y0 || y > y1) continue;
    const x = pos.getX(i), z = pos.getZ(i);
    const k = Math.round(((Math.atan2(z, x) / (Math.PI * 2)) + 1) * n) % n;
    r[k] = Math.max(r[k], Math.hypot(x, z));
  }
  // Rellena huecos y suaviza.
  for (let pasada = 0; pasada < 3; pasada++) {
    const c = r.slice();
    for (let k = 0; k < n; k++) {
      const a = c[(k + n - 1) % n], b = c[(k + 1) % n];
      r[k] = c[k] ? (a && b ? (a + 2 * c[k] + b) / 4 : c[k]) : Math.max(a, b);
    }
  }
  return r;
}

function gorraCampana(geoCraneo) {
  const n = 64;
  const bandaFrente = 0.05, bandaAtras = 0.03;
  const R = radiosCraneo(geoCraneo, bandaAtras - 0.004, bandaFrente + 0.004, n);
  // Anillos: [subida sobre la banda, holgura, escala de la copa]; el primero cierra el hueco contra la cabeza.
  const anillos = [[-0.002, 0.0005, 1], [0, 0.004, 1], [0.025, 0.008, 1], [0.06, 0.0105, 1], [0.088, 0.011, 0.985], [0.094, 0.009, 0.93], [0.096, 0.004, 0.86]];
  const pos = [], uv = [], idx = [];
  const altoBanda = (ang) => lerp(bandaAtras, bandaFrente, (1 - Math.sin(ang)) / 2); // frente: z < 0 (sin(ang) = -1)
  anillos.forEach(([sube, holgura, escala], j) => {
    for (let i = 0; i <= n; i++) {
      const ang = (i / n) * Math.PI * 2, k = i % n;
      const r = (R[k] + holgura) * escala;
      const yBase = altoBanda(ang);
      // La copa termina plana: todos los anillos altos convergen a la misma altura.
      const y = j >= 4 ? 0.126 + (j - 4) * 0.002 : yBase + sube;
      pos.push(Math.cos(ang) * r, y, Math.sin(ang) * r);
      uv.push(i / n * 3, j / (anillos.length - 1));
    }
  });
  const fila = n + 1;
  for (let j = 0; j < anillos.length - 1; j++) for (let i = 0; i < n; i++) {
    const a = j * fila + i, b = a + fila;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const centro = pos.length / 3;
  pos.push(0, 0.1265, 0); uv.push(1.5, 1);
  const ult = (anillos.length - 1) * fila;
  for (let i = 0; i < n; i++) idx.push(ult + i, centro, ult + i + 1);
  const gorra = new THREE.BufferGeometry();
  gorra.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  gorra.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  gorra.setIndex(idx);
  gorra.computeVertexNormals();

  // Visera: su borde trasero es el contorno frontal de la banda; cae levemente hacia adelante.
  const contorno = [];
  for (let k = 0; k < n; k++) {
    const ang = (k / n) * Math.PI * 2;
    if (Math.sin(ang) < -0.25) contorno.push([Math.cos(ang) * (R[k] + 0.006), Math.sin(ang) * (R[k] + 0.006)]);
  }
  contorno.sort((a, b) => a[0] - b[0]);
  const ancho = Math.min(0.072, -contorno[0][0], contorno[contorno.length - 1][0]);
  const borde = contorno.filter(([x]) => Math.abs(x) <= ancho);
  const forma = new THREE.Shape();
  forma.moveTo(borde[0][0], borde[0][1]);
  for (const [x, z] of borde.slice(1)) forma.lineTo(x, z);
  const zFrente = Math.min(...borde.map(([, z]) => z));
  forma.quadraticCurveTo(ancho * 0.9, zFrente - 0.062, 0, zFrente - 0.066);
  forma.quadraticCurveTo(-ancho * 0.9, zFrente - 0.062, borde[0][0], borde[0][1]);
  const visera = new THREE.ExtrudeGeometry(forma, { depth: 0.005, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 1, curveSegments: 10 });
  visera.rotateX(Math.PI / 2); // forma (x, y) -> mundo (x, z = y); grosor hacia abajo
  const pv = visera.attributes.position;
  for (let i = 0; i < pv.count; i++) {
    const x = pv.getX(i), z = pv.getZ(i);
    const atras = borde.reduce((m, [bx, bz]) => (Math.abs(bx - x) < Math.abs(m[0] - x) ? [bx, bz] : m), borde[0])[1];
    const adelante = Math.max(0, atras - z);
    pv.setY(i, pv.getY(i) + bandaFrente + 0.004 - adelante * 0.32 - adelante * adelante * 1.2);
  }
  visera.computeVertexNormals();
  return { gorra, visera };
}

function trayectoriaPie(fase, apoyo, zancada, altura) {
  if (fase < apoyo) return { avance: (apoyo / 2 - fase) * zancada, alza: 0 };
  const vuelo = (fase - apoyo) / (1 - apoyo);
  return {
    avance: lerp(-apoyo / 2, apoyo / 2, suave(vuelo)) * zancada,
    alza: Math.sin(vuelo * Math.PI) ** 2 * altura,
  };
}

// Cinemática inversa de dos huesos en el espacio del padre del hombro.
const _dirBrazo = new THREE.Vector3();

const _m = new THREE.Matrix4(), _escala = new THREE.Vector3(), _ejeY = new THREE.Vector3(0, 1, 0);

// Postura de tiro en tercera persona (marco del torso sin girar: x derecha, y arriba, -z adelante).
// Fusiles: la culata apoya en el hueco del hombro derecho y el torso gira (hombro izquierdo adelante) para que la
// mano de apoyo alcance el guardamanos con los brazos semi estirados. Pistola: tomada a dos manos al frente.
export const POSTURA = {
  fusil: { giro: -0.42, culata: [0.15, 0.33, -0.07] },
  pistola: { giro: -0.12, arma: [0.04, 0.31, -0.42] },
};
function ik(hombro, codo, objetivo, polo, l1, l2) {
  const S = hombro.position;
  const d = _v1.copy(objetivo).sub(S);
  let dist = d.length();
  dist = Math.min(Math.max(dist, Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-3);
  d.normalize();
  const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
  const a = Math.acos(Math.min(1, Math.max(-1, cosA)));
  const perp = _v2.copy(polo).addScaledVector(d, -polo.dot(d)).normalize();
  const u = _v3.copy(d).multiplyScalar(Math.cos(a)).addScaledVector(perp, Math.sin(a)).normalize();
  hombro.quaternion.setFromUnitVectors(ABAJO, u);
  const E = u.clone().multiplyScalar(l1).add(S);
  const f = objetivo.clone().sub(E).normalize();
  _q.copy(hombro.quaternion).invert();
  f.applyQuaternion(_q);
  codo.quaternion.setFromUnitVectors(ABAJO, f);
}


// Proporciones de cada personaje (las articulaciones son idénticas; solo cambia el volumen de la ropa y del cuerpo).
const CUERPO = {
  vega: { hombroX: 0.185, cadera: 1.04, cintura: 0.92, pecho: 0.98, hombros: 1.0, fondo: 1.0, busto: 0.014, brazo: 0.93, pierna: 1.0, cabeza: { ancho: 0.95, mandibula: 1.4, nariz: 0.85, menton: 0.8 } },
  risco: { hombroX: 0.2, cadera: 1.06, cintura: 1.1, pecho: 1.14, hombros: 1.15, fondo: 1.12, busto: 0, brazo: 1.06, pierna: 1.06, cabeza: { ancho: 1.04, mandibula: 1.3, nariz: 1.1, barba: 0.9, menton: 1.1 } },
};

// Anillos del torso (alturas del mundo en pose de enlace).
function anillosTorso(C, chaqueta = false) {
  const P = (y) => (y < 0.98 ? [['cadera', 1]] : y < 1.12 ? mezclaPesos(y, 0.98, 1.12, 'cadera', 'columna') : y < 1.44 ? [['columna', 1]] : mezclaPesos(y, 1.44, 1.5, 'columna', 'cuello'));
  const base = [
    // Pelvis: su ancho coincide con el borde exterior de los muslos (sin escalón en la cadera);
    // el anillo inferior queda metido entre los muslos para cerrar la entrepierna.
    [0.83, 0.091 * C.cadera, 0.044, 0.052],
    ...(chaqueta
      ? [[0.862, 0.165 * C.cadera, 0.09, 0.102], [0.872, 0.186 * C.cadera, 0.113, 0.127]] // bastilla de la chaqueta
      : [[0.88, 0.178 * C.cadera, 0.098, 0.112]]),
    [0.93, 0.176 * C.cadera, 0.101, 0.115],
    [0.97, 0.167 * C.cadera, 0.1, 0.11],
    [1.03, 0.152 * C.cintura, 0.095, 0.1],
    [1.1, 0.146 * C.cintura, 0.093, 0.098],
    [1.18, 0.155 * C.pecho, 0.102 + C.busto * 0.3, 0.1],
    [1.26, 0.168 * C.pecho, 0.112 + C.busto, 0.104],
    [1.33, 0.178 * C.pecho, 0.11 + C.busto * 0.6, 0.104],
    [1.39, 0.168 * C.hombros, 0.097, 0.1],
    [1.425, 0.155 * C.hombros, 0.083, 0.088],
    [1.45, 0.13 * C.hombros, 0.07, 0.078],
    [1.475, 0.085, 0.058, 0.066],
    [1.5, 0.047, 0.047, 0.051],
    [1.6, 0.043, 0.043, 0.046],
  ];
  return base.map(([y, rx, rzF, rzB]) => ({
    y, cx: 0, cz: 0, rx, rzF: rzF * C.fondo, rzB: rzB * C.fondo, exp: y > 1.45 ? 2 : 2.3, pesos: P(y),
    pliegue: y > 1.0 && y < 1.12 ? { a: 0.012, k: 9 } : null,
  })).reverse();
}

function anillosBrazo(C, s) {
  const P = (y) => (y > 1.17 ? [['hombro_' + s.l, 1]] : y > 1.11 ? mezclaPesos(y, 1.11, 1.17, 'codo_' + s.l, 'hombro_' + s.l) : [['codo_' + s.l, 1]]);
  const R = [[1.468, 0.022], [1.458, 0.043], [1.44, 0.054], [1.41, 0.058], [1.36, 0.056], [1.29, 0.053, 0.056], [1.22, 0.052], [1.17, 0.049], [1.14, 0.047], [1.11, 0.049], [1.06, 0.051], [1.0, 0.046], [0.955, 0.04], [0.94, 0.043], [0.905, 0.041]];
  return R.map(([y, r, rf]) => ({
    y, cx: s.x * C.hombroX, cz: 0, rx: r * C.brazo, rzF: (rf ?? r) * C.brazo, rzB: r * C.brazo, exp: 2, pesos: P(y),
    pliegue: y > 1.1 && y < 1.18 ? { a: 0.05, k: 6, f: s.x } : y > 0.95 && y < 1.02 ? { a: 0.025, k: 5 } : null,
  }));
}

function anillosPierna(C, s) {
  const m = 'muslo_' + s.l, r = 'rodilla_' + s.l;
  const P = (y) => (y > 0.86 ? mezclaPesos(y, 0.86, 1.12, m, 'cadera') : y > 0.58 ? [[m, 1]] : y > 0.515 ? mezclaPesos(y, 0.515, 0.58, r, m) : [[r, 1]]);
  const R = [[0.99, 0.072], [0.93, 0.082, 0.085, 0.095], [0.86, 0.089, 0.092, 0.1], [0.78, 0.090], [0.72, 0.086], [0.64, 0.078], [0.575, 0.073], [0.545, 0.067, 0.073], [0.515, 0.069], [0.46, 0.07, 0.067, 0.076], [0.38, 0.067, 0.063, 0.070], [0.3, 0.061], [0.24, 0.058], [0.2, 0.062], [0.175, 0.053]];
  return R.map(([y, rx, rzF, rzB]) => ({
    y, cx: s.x * 0.1, cz: 0, rx: rx * C.pierna, rzF: (rzF ?? rx) * C.pierna, rzB: (rzB ?? rx) * C.pierna, exp: 2, pesos: P(y),
    pliegue: y < 0.64 ? { a: y < 0.31 ? 0.09 : 0.045, k: 5, f: y * 37 + s.x } : null,
  }));
}

// Bota: caña, empeine con perfil y suela de goma (rígida sobre el hueso del tobillo; origen = tobillo).
// alto: altura de la caña sobre el tobillo. Vega usa bota alta con cordones; Risco, botín (hoja de personajes).
function bota(mat, goma, { alto = 0.095, cordones = null } = {}) {
  const g = new THREE.Group();
  const largo = alto + 0.055;
  const cana = new THREE.Mesh(new THREE.CylinderGeometry(alto > 0.12 ? 0.053 : 0.049, 0.057, largo, 16), mat);
  cana.scale.z = 1.12; cana.position.y = alto - largo / 2;
  g.add(cana);
  if (cordones) {
    // Cordones cruzados al frente de la caña y lengüeta.
    const n = Math.round((alto + 0.03) / 0.028);
    for (let i = 0; i < n; i++) {
      for (const s of [-1, 1]) {
        const c = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.0035, 0.004), cordones);
        c.position.set(0, -0.02 + i * 0.028 + 0.007, -0.062);
        c.rotation.z = s * 0.42;
        g.add(c);
      }
    }
  }
  const s = new THREE.Shape();
  s.moveTo(0.058, -0.145);
  s.quadraticCurveTo(0.073, -0.087, 0.062, -0.02);
  s.lineTo(-0.03, -0.02);
  s.quadraticCurveTo(-0.086, -0.075, -0.171, -0.099);
  s.quadraticCurveTo(-0.206, -0.106, -0.2, -0.145);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 4 });
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.04, 0, 0);
  g.add(new THREE.Mesh(geo, mat));
  const suela = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.028, 0.29, 2, 0.01), goma);
  suela.position.set(0, -0.146, -0.07);
  g.add(suela);
  const tacon = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.02, 0.08, 1, 0.006), goma);
  tacon.position.set(0, -0.15, 0.03);
  g.add(tacon);
  return g;
}

export class Personaje {
  constructor(id, { sombras = true, detalle = 'alto', arma = 'm4a1', vegaLigero = false } = {}) {
    this.id = id;
    this.perfil = PERFILES[id];
    const C = CUERPO[id];
    const raiz = (this.grupo = new THREE.Group());
    const pivote = (this.pivote = new THREE.Group()); // para la caída al morir
    raiz.add(pivote);
    this.vega = id === 'vega' ? vegaBlender(vegaLigero) : null;
    const pos = this.vega?.reposo;
    const offset = (nombre, padre, defecto) => pos ? pos[nombre].clone().sub(pos[padre]).toArray() : defecto;
    const largo = (a, b, defecto) => pos ? pos[a].distanceTo(pos[b]) : defecto;
    this.largoMuslo = largo('MusloL', 'PantorrillaL', LARGO_MUSLO);
    this.largoPantorrilla = largo('PantorrillaL', 'PieL', LARGO_PANTORRILLA);
    this.largoBrazo = largo('BrazoL', 'AntebrazoL', 0.29);
    this.largoAntebrazo = largo('AntebrazoL', 'ManoL', 0.25);
    this.alturaCadera = pos?.Cadera.y ?? 0.95;
    this.alturaPie = pos ? pos.PieL.y - (pos.MusloL.y - pos.Cadera.y) : 0.20;
    this.fondoFusil = pos ? -0.16 : -0.24;

    // ---------------------------------------------------------------- esqueleto
    const hueso = (nombre, x, y, z, padre) => { const b = new THREE.Bone(); b.name = nombre; b.position.set(x, y, z); padre.add(b); return b; };
    const cadera = (this.cadera = hueso('cadera', ...(pos?.Cadera.toArray() ?? [0, 0.95, 0]), pivote));
    const columna = (this.columna = hueso('columna', ...offset('Abdomen', 'Cadera', [0, 0.07, 0]), cadera));
    const cuello = (this.cuello = hueso('cuello', ...offset('Cuello', 'Abdomen', [0, 0.45, 0]), columna));
    const cabeza = (this.cabeza = hueso('cabeza', ...offset('Cabeza', 'Cuello', [0, 0.06, 0]), cuello));
    this.brazos = {};
    this.piernas = {};
    const lados = [{ l: 'izq', x: -1, letra: 'L' }, { l: 'der', x: 1, letra: 'R' }];
    for (const s of lados) {
      const hombro = hueso('hombro_' + s.l, ...offset(`Brazo${s.letra}`, 'Abdomen', [s.x * C.hombroX, 0.41, 0]), columna);
      const codo = hueso('codo_' + s.l, 0, -this.largoBrazo, 0, hombro);
      const mano = hueso('mano_' + s.l, 0, -this.largoAntebrazo, 0, codo);
      this.brazos[s.l] = { hombro, codo, mano };
      const muslo = hueso('muslo_' + s.l, ...offset(`Muslo${s.letra}`, 'Cadera', [s.x * 0.1, -0.04, 0]), cadera);
      const rodilla = hueso('rodilla_' + s.l, 0, -this.largoMuslo, 0, muslo);
      const tobillo = hueso('tobillo_' + s.l, 0, -this.largoPantorrilla, 0, rodilla);
      this.piernas[s.l] = { cadera: muslo, rodilla, tobillo };
    }
    const lista = [cadera, columna, cuello, cabeza];
    for (const s of lados) lista.push(this.brazos[s.l].hombro, this.brazos[s.l].codo, this.brazos[s.l].mano);
    for (const s of lados) lista.push(this.piernas[s.l].cadera, this.piernas[s.l].rodilla, this.piernas[s.l].tobillo);
    // Claviculas: huesos de apoyo en el punto del hombro que se deslizan con el brazo (ver sincronizarClaviculas).
    // Solo los usa el cuerpo de Blender; van al final para no mover los índices de los demás huesos.
    for (const s of lados) {
      const clav = hueso('clavicula_' + s.l, ...this.brazos[s.l].hombro.position.toArray(), columna);
      this.brazos[s.l].clavicula = clav;
      this.brazos[s.l].claviculaReposo = clav.position.clone();
      lista.push(clav);
    }
    const indice = Object.fromEntries(lista.map((b, i) => [b.name, i]));
    pivote.updateMatrixWorld(true);
    this.esqueleto = new THREE.Skeleton(lista);
    this.telas = [];
    if (this.vega) {
      pivote.add(this.vega.grupo);
      this.manos = {};
      for (const { l: lado } of lados) {
        const grupo = new THREE.Group();
        grupo.rotation.y = lado === 'der' ? Math.PI / 2 : -0.5;
        this.brazos[lado].mano.add(grupo);
        const mano = { grupo, agarre: lado === 'der' ? 'empunadura' : 'guardamanos' };
        mano.pose = (pose) => { mano.agarre = pose; };
        this.manos[lado] = mano;
      }
      this.vega.montar(this);
    } else {
      this.construirModeloAnterior(detalle, lados, indice);
    }

    // Arma.
    this.fusil = crearArma(arma, { detalle: 'bajo' });
    // Punto más atrasado del arma (cantonera de la culata) en su propio marco.
    this.fusil.grupo.updateMatrixWorld(true);
    this.culataZ = new THREE.Box3().setFromObject(this.fusil.grupo).max.z;
    this.fusil.grupo.rotation.order = 'YXZ'; // giro del torso compensado primero, luego la puntería vertical
    this.giroTorso = 0;
    this.fusil.grupo.position.set(this.vega ? 0.065 : 0.09, 0.27, this.fondoFusil);
    columna.add(this.fusil.grupo);
    this.posCargador = this.fusil.cargador.position.clone();
    this.prepararAgarre();

    this.cuchillo = crearCuchillo().grupo;
    this.cuchillo.position.set(0.004, -0.1, -0.021);
    this.cuchillo.rotation.z = -Math.PI / 2;
    this.cuchillo.visible = false;
    this.manos.der.grupo.add(this.cuchillo);
    this.arma = arma;
    this.tCorte = 0;

    this.destello = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaDestello(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.destello.scale.setScalar(0.35);
    this.destello.visible = false;
    this.fusil.boca.add(this.destello);

    raiz.traverse((x) => { if (x.isMesh) { x.castShadow = sombras; x.receiveShadow = sombras; } });

    // Estado de animación.
    this.t = 0;
    this.fase = 0;
    this.retroceso = 0;
    this.tDestello = 0;
    this.recarga = -1; // 0..1 mientras recarga
    this.duracionRecarga = 2.3;
    this.muerto = false;
    this.tMuerte = 0;
    this.sacudida = 0;
    this.agachadoSuave = 0;
    this.tendidoSuave = 0;
    this.aireSuave = 0;
    this.pasoFrontal = 0;
    this.pasoLateral = 0;
    this.balanceTela = 0;
    this.objetivoIzq = new THREE.Vector3();
    this.objetivoDer = new THREE.Vector3();
  }

  construirModeloAnterior(detalle, lados, indice) {
    const { id, pivote, cadera, columna, cuello, cabeza, esqueleto } = this;
    const C = CUERPO[id];
    const segs = detalle === 'alto' ? 28 : 18;
    const piel = (anillos, mat, opc = {}) => {
      const geo = tubo(anillos, { segs, huesos: indice, ...opc });
      if (opc.v) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, opc.v[0] + uv.getY(i) * (opc.v[1] - opc.v[0])); }
      const m = new THREE.SkinnedMesh(geo, mat);
      m.frustumCulled = false;
      pivote.add(m);
      m.updateMatrixWorld(true);
      m.bind(esqueleto);
      return m;
    };

    // ---------------------------------------------------------------- cuerpo y ropa con piel
    const telaFlexible = (malla, altura, franja, amplitud, fase) => {
      const geo = malla.geometry, pos = geo.attributes.position;
      const delta = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i), x = pos.getX(i);
        const peso = Math.exp(-((y - altura) ** 2) / (franja ** 2));
        delta[i * 3] = amplitud * peso * Math.sin(y * 42 + x * 10);
        delta[i * 3 + 2] = amplitud * peso * Math.cos(y * 35 - x * 16);
      }
      geo.morphTargetsRelative = true;
      geo.morphAttributes.position = [new THREE.BufferAttribute(delta, 3)];
      malla.updateMorphTargets();
      this.telas.push({ malla, fase });
    };
    const cuerpo = cuerpoBlender(id);
    if (cuerpo) {
      // Cuerpo vestido de Blender: superficie continua (axilas, hombros y entrepierna fundidos) con anatomía y pliegues.
      // Sus UV siguen la convención de los tubos, así que usa las mismas telas pintadas.
      const telas = { torso: materialTorso(id), manga: materialManga(id), pierna: materialPierna(id) };
      const vuelo = id === 'risco' ? 0.022 : 0.012;
      for (const parte of cuerpo) {
        const geo = parte.geometria.clone();
        // glTF guarda v invertida respecto de las texturas de lienzo del juego (flipY): se devuelve a la convención de los tubos.
        const uv = geo.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
        const si = geo.attributes.skinIndex;
        const mapa = parte.huesos.map((n) => indice[n] ?? 0);
        for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) si.setComponent(i, k, mapa[si.getComponent(i, k)]);
        // Vuelo de la tela: depende solo de la posición, así las tres piezas se mueven juntas y no se abren en las costuras.
        const pos = geo.attributes.position, delta = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i);
          const a = vuelo * Math.exp(-((y - 0.91) ** 2) / 0.0081) + 0.013 * Math.exp(-((y - 0.54) ** 2) / 0.0225)
            + 0.005 * Math.exp(-((y - 1.12) ** 2) / 0.0072) * Math.min(1, Math.max(0, (Math.abs(x) - 0.17) / 0.03));
          delta[i * 3] = a * Math.sin(y * 42 + x * 10);
          delta[i * 3 + 2] = a * Math.cos(y * 35 - x * 16);
        }
        geo.morphTargetsRelative = true;
        geo.morphAttributes.position = [new THREE.BufferAttribute(delta, 3)];
        const malla = new THREE.SkinnedMesh(geo, telas[parte.zona] ?? telas.torso);
        malla.frustumCulled = false;
        pivote.add(malla);
        malla.updateMatrixWorld(true);
        malla.bind(esqueleto);
        malla.updateMorphTargets();
        this.telas.push({ malla, fase: 0 });
      }
    } else {
      telaFlexible(piel(anillosTorso(C, id === 'risco'), materialTorso(id), { tapaArriba: true }), 0.91, 0.09, id === 'risco' ? 0.022 : 0.012, 0);
      for (const s of lados) {
        telaFlexible(piel(anillosBrazo(C, s), materialManga(id), { tapaArriba: true }), 1.12, 0.085, 0.005, s.x);
        telaFlexible(piel(anillosPierna(C, s), materialPierna(id)), 0.54, 0.15, 0.013, s.x * Math.PI / 2);
      }
    }
    if (id === 'vega') {
      // Chaleco de tela sobre el torso (mismos pesos), cinturón con volumen y cuello de la camisa.
      const chaleco = anillosTorso(C).filter((a) => a.y >= 0.98 && a.y <= 1.36).map((a) => ({ ...a, rx: a.rx + 0.022, rzF: a.rzF + 0.032, rzB: a.rzB + 0.024, exp: 2.7, pliegue: null }));
      if (!cuerpo) piel(chaleco, materialChaleco()); // con el cuerpo de Blender, Vega lleva arnés de pecho abierto (ropa-vega.glb)
      const cint = anillosTorso(C).filter((a) => a.y > 0.93 && a.y < 1.0).map((a) => ({ ...a, rx: a.rx + 0.006, rzF: a.rzF + 0.006, rzB: a.rzB + 0.006, pliegue: null }));
      if (cint.length < 2) cint.push({ ...cint[0], y: cint[0].y - 0.04 });
      piel([{ ...cint[0], y: 0.997 }, { ...cint[0], y: 0.955 }], materialCuero('#2c2a22', 72));
      const cuelloCamisa = [[1.52, 0.066, 0.064, 0.066], [1.47, 0.08, 0.075, 0.078], [1.44, 0.11, 0.085, 0.09]].map(([y, rx, rzF, rzB]) => ({ y, cx: 0, cz: 0, rx, rzF, rzB, exp: 2, pesos: mezclaPesos(y, 1.44, 1.5, 'columna', 'cuello') }));
      piel(cuelloCamisa, materialManga(id), { v: [0.5, 0.7] });
    } else {
      // Pañuelo ocre enrollado al cuello, con pliegues.
      const panuelo = [[1.54, 0.062, 0.062, 0.06], [1.5, 0.08, 0.085, 0.075], [1.46, 0.095, 0.1, 0.085], [1.425, 0.12, 0.105, 0.09]].map(([y, rx, rzF, rzB], i) => ({ y, cx: 0, cz: 0, rx, rzF, rzB, exp: 2, pesos: mezclaPesos(y, 1.43, 1.52, 'columna', 'cuello'), pliegue: { a: 0.07, k: 7, f: i } }));
      piel(panuelo, materialPanuelo(), { tapaAbajo: false });
      // El borde superior sigue la cabeza y baja hacia la nuca. La base
      // comparte peso con el cuello para acompañar el movimiento de la tela.
      const cobertura = [
        [1.652, 0.086, 0.112, 0.105],
        [1.634, 0.087, 0.123, 0.103],
        [1.615, 0.084, 0.128, 0.097],
        [1.595, 0.084, 0.122, 0.089],
        [1.573, 0.079, 0.115, 0.080],
        [1.55, 0.075, 0.100, 0.072],
        [1.526, 0.074, 0.087, 0.071],
        [1.501, 0.083, 0.087, 0.077],
      ].map(([y, rx, rzF, rzB], i) => ({
        y, cx: 0, cz: 0, rx, rzF, rzB, exp: 2,
        pesos: mezclaPesos(y, 1.508, 1.553, 'cuello', 'cabeza'),
        pliegue: { a: 0.022, k: 5, f: i * 0.74 },
      }));
      const mascara = piel(cobertura, materialPanuelo());
      mascara.name = 'Pañuelo sobre nariz y boca';
      const vertices = mascara.geometry.attributes.position;
      for (let i = 0; i < vertices.count; i++) {
        const y = vertices.getY(i);
        const frente = THREE.MathUtils.smoothstep(-vertices.getZ(i), -0.05, 0.11);
        const borde = THREE.MathUtils.smoothstep(y, 1.58, 1.652);
        vertices.setY(i, y - 0.023 * borde * (1 - frente));
      }
      mascara.geometry.computeVertexNormals();
    }

    // ---------------------------------------------------------------- piezas rígidas
    const rigido = (geo, mat, padre, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); padre.add(m); return m; };
    const ropaExportada = modeloBlender(`ropa-${id}`);
    if (ropaExportada) columna.add(ropaExportada);
    // Cabeza esculpida con una textura generada para sus rasgos.
    // Misma resolución de cabeza en PC y celular: la silueta del rostro no se simplifica.
    const centroCabeza = 0.127; // centro de la cabeza sobre el hueso (cuello visible de largo natural)
    const cabezaExportada = cabezaBlender(id);
    if (cabezaExportada) {
      cabezaExportada.position.y = centroCabeza;
      cabeza.add(cabezaExportada);
    } else {
      const geoCabeza = geometriaCabeza(C.cabeza, 112);
      rigido(uvCabeza(geoCabeza), materialCabeza(id), cabeza, 0, centroCabeza, 0);
      rigido(capaPelo(geoCabeza, densidadPelo(LINEA_PELO[id]),
        id === 'risco' ? { grosor: 0.008, volumenArriba: 0.007, frecuencia: 240 } : { grosor: 0.004, frecuencia: 300 }), materialMechones(id), cabeza, 0, centroCabeza, 0);
      if (id === 'risco') {
        rigido(capaPelo(geoCabeza, densidadBarba, { grosor: 0.0038, minimo: 0.0008, frecuencia: 420, flujo: 'abajo' }), materialMechones(id, 'barba'), cabeza, 0, centroCabeza, 0);
      }
    }
    for (const sx of [-1, 1]) {
      const o = rigido(geometriaOreja(), materialPiel(id), cabeza, sx * 0.073 * C.cabeza.ancho, centroCabeza - 0.006, 0.012);
      o.scale.x = sx; o.rotation.y = sx * -0.15;
    }
    if (id === 'vega') {
      // Gorra de campaña ajustada a la cabeza: banda que sigue el contorno del cráneo, costados rectos,
      // copa plana y visera que nace del borde de la banda.
      const geoCraneo = cabezaExportada?.getObjectByName('cabeza')?.geometry ?? geometriaCabeza(C.cabeza, 64);
      const { gorra, visera } = gorraCampana(geoCraneo);
      rigido(gorra, materialGorra(id), cabeza, 0, centroCabeza, 0);
      rigido(visera, materialCuero('#3d4429', 73), cabeza, 0, centroCabeza, 0);
      // Coleta.
      // Coleta: tubo de hebras que cae desde la nuca con una curva natural, y su elástico.
      const anillosColeta = [[0.0, 0.0, 0.016], [-0.012, 0.008, 0.02], [-0.035, 0.018, 0.026], [-0.07, 0.022, 0.027], [-0.105, 0.018, 0.022], [-0.14, 0.01, 0.014], [-0.165, 0.004, 0.006]]
        .map(([y, cz, r]) => ({ y, cx: 0, cz, rx: r * 0.9, rzF: r, rzB: r, exp: 2, pesos: [['x', 1]], pliegue: { a: 0.12, k: 9, f: y * 50 } }));
      const geoColeta = tubo(anillosColeta, { segs: 20, huesos: { x: 0 }, tapaAbajo: true });
      geoColeta.deleteAttribute('skinIndex'); geoColeta.deleteAttribute('skinWeight');
      const ca = new Float32Array(geoColeta.attributes.position.count * 4).fill(1);
      geoColeta.setAttribute('color', new THREE.BufferAttribute(ca, 4));
      const uvc = geoColeta.attributes.uv; for (let i = 0; i < uvc.count; i++) uvc.setXY(i, uvc.getX(i) * 3, uvc.getY(i) * 2.5);
      if (!cabezaExportada) {
        const coleta = rigido(geoColeta, materialMechones(id), cabeza, 0, centroCabeza - 0.035, 0.088);
        coleta.rotation.x = -0.25;
      }
      const elastico = rigido(new THREE.TorusGeometry(0.016, 0.004, 6, 16), new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.6 }), cabeza, 0, centroCabeza - 0.037, 0.091);
      elastico.rotation.x = Math.PI / 2 - 0.25;
      // Bolsillos del chaleco: portacargadores, bolsillo administrativo y radio.
      const mc = materialChaleco();
      if (!ropaExportada) for (const x of [-0.075, 0, 0.075]) {
        rigido(new RoundedBoxGeometry(0.066, 0.11, 0.052, 2, 0.012), mc, columna, x, 0.095, -0.158);
        rigido(new RoundedBoxGeometry(0.068, 0.037, 0.013, 2, 0.005), mc, columna, x, 0.139, -0.186).rotation.x = 0.13;
      }
      if (!ropaExportada) for (const x of [-0.085, 0.085]) {
        rigido(new RoundedBoxGeometry(0.075, 0.07, 0.04, 2, 0.01), mc, columna, x, 0.27, -0.155);
        rigido(new RoundedBoxGeometry(0.078, 0.025, 0.012, 2, 0.004), mc, columna, x, 0.299, -0.176);
      }
      if (!cuerpo) rigido(new RoundedBoxGeometry(0.05, 0.12, 0.06, 2, 0.012), mc, columna, -0.175, 0.13, 0.01);
      // Tirantes sobre los hombros (con el cuerpo de Blender los tirantes son parte del arnés exportado).
      if (!cuerpo) for (const sx of [-1, 1]) {
        const t = rigido(new RoundedBoxGeometry(0.055, 0.018, 0.22, 2, 0.006), mc, columna, sx * 0.115, 0.405, 0);
        t.rotation.z = sx * -0.25;
        for (const sz of [-1, 1]) rigido(new RoundedBoxGeometry(0.055, 0.1, 0.016, 2, 0.005), mc, columna, sx * 0.11, 0.33, sz * 0.112);
      }
      // Hebilla del cinturón.
      rigido(new RoundedBoxGeometry(0.045, 0.035, 0.012, 1, 0.004), new THREE.MeshStandardMaterial({ color: 0x6d6a60, metalness: 0.8, roughness: 0.4 }), cadera, 0, 0.026, -0.113 * C.cadera);
    } else {
      // Caída del pañuelo sobre el pecho y solapas de la chaqueta.
      const gp = new THREE.PlaneGeometry(0.20, 0.16, 12, 12);
      const pos = gp.attributes.position, uv = gp.attributes.uv;
      const delta = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const caida = 1 - uv.getY(i), ancho = pos.getX(i);
        const onda = Math.cos(ancho * 51 + caida * 9);
        pos.setXYZ(i, ancho * (1 - caida * 0.99), -caida * 0.16, 0.006 + onda * 0.008 + caida * 0.012);
        delta[i * 3] = caida ** 2 * 0.043;
        delta[i * 3 + 2] = caida ** 2 * (onda * 0.013 - 0.015);
      }
      gp.rotateY(Math.PI);
      gp.computeVertexNormals();
      gp.morphTargetsRelative = true;
      gp.morphAttributes.position = [new THREE.BufferAttribute(delta, 3)];
      const cp = rigido(gp, materialPanuelo(), columna, 0, 0.43, -0.112 * C.fondo);
      this.puntaPanuelo = cp;
      if (!ropaExportada) for (const sx of [-1, 1]) {
        const sol = new THREE.Shape();
        sol.moveTo(0, 0); sol.lineTo(sx * 0.06, -0.02); sol.lineTo(sx * 0.02, -0.17); sol.closePath();
        const gs = new THREE.ExtrudeGeometry(sol, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1 });
        const so = rigido(gs, materialTorso(id), columna, sx * 0.045, 0.41, -0.118 * C.fondo);
        so.rotation.x = 0.1;
      }
    }
    // Bolsillos cargo con volumen en los muslos (el cuerpo de Blender ya los trae modelados en el pantalón).
    if (!cuerpo) for (const s of lados) {
      const b = rigido(new RoundedBoxGeometry(0.03, 0.15, 0.12, 2, 0.01), materialPierna(id), this.piernas[s.l].cadera, s.x * 0.098 * C.pierna, -0.2, 0.005);
      b.rotation.z = s.x * 0.04;
      const solapa = new THREE.Mesh(new RoundedBoxGeometry(0.012, 0.042, 0.125, 2, 0.005), b.material);
      solapa.position.set(s.x * 0.015, 0.054, 0);
      solapa.rotation.z = s.x * 0.12;
      b.add(solapa);
    }
    // Botas.
    const goma = new THREE.MeshStandardMaterial({ color: 0x1d1b19, roughness: 0.95 });
    const cana = cuerpo ? (id === 'vega' ? { alto: 0.17, cordones: new THREE.MeshStandardMaterial({ color: 0x2a2620, roughness: 0.9 }) } : { alto: 0.03 }) : {};
    for (const s of lados) this.piernas[s.l].tobillo.add(bota(materialCuero(ROPA[id].bota, 74), goma, cana));
    // Manos con dedos (guantes tácticos en Vega, manos descubiertas en Risco).
    this.manos = {};
    for (const s of lados) {
      const mano = crearMano({ lado: s.l, material: id === 'vega' ? materialGuante() : materialPiel(id), materialUnas: id === 'vega' ? null : materialUnas(), guante: id === 'vega', detalle: 'bajo' });
      mano.pose(s.l === 'der' ? 'empunadura' : 'guardamanos');
      mano.grupo.rotation.y = s.l === 'der' ? Math.PI / 2 : -0.5;
      this.brazos[s.l].mano.add(mano.grupo);
      this.manos[s.l] = mano;
    }
  }

  // Las manos toman el arma con el mismo agarre por contacto de la primera persona: la derecha siempre (dedos,
  // índice en el gatillo y pulgar sobre el armazón) y la izquierda con la pistola, envolviendo a la derecha. Se
  // calcula una vez colgando cada mano un momento del agarre del arma; cada cuadro la muñeca va a ese punto.
  prepararAgarre() {
    this.agarreMano = {};
    this.reposoManoIzq = this.manos.izq.grupo.quaternion.clone();
    // Las manos del modelo de Vega vienen con su propia malla (sin dedos articulados): conservan su pose y su brazo.
    if (!this.manos.der.dedos) return;
    const fijar = (lado, marco, resolver) => {
      const mano = this.manos[lado], padre = mano.grupo.parent;
      const q0 = mano.grupo.quaternion.clone();
      marco.add(mano.grupo);
      resolver(mano);
      this.agarreMano[lado] = {
        marco,
        matriz: new THREE.Matrix4().compose(mano.grupo.position, mano.grupo.quaternion, new THREE.Vector3(1, 1, 1)),
        pose: mano.capturar(),
      };
      padre.add(mano.grupo);
      mano.grupo.position.set(0, 0, 0);
      mano.grupo.quaternion.copy(q0);
    };
    fijar('der', this.fusil.agarreDerecho, (m) => derechaArma(this.fusil, m));
    if (this.fusil.agarre?.pistola) fijar('izq', this.fusil.agarreIzquierdo, (m) => izquierdaPistola(this.fusil, m));
  }

  disparar() {
    this.retroceso = 1;
    this.tDestello = 0.05;
    this.destello.material.rotation = Math.random() * Math.PI;
  }

  equiparArma(arma) {
    if (this.arma === arma) return;
    this.arma = arma;
    this.tCorte = 0;
    this.recarga = -1;
    this.tDestello = 0;
    const cuchillo = arma === 'cuchillo';
    this.manos.der.pose(cuchillo ? 'puno' : 'empunadura');
    this.manos.izq.pose(cuchillo ? 'relajada' : 'guardamanos');
    if (!cuchillo) for (const l of ['der', 'izq']) if (this.agarreMano[l]) this.manos[l].aplicar(this.agarreMano[l].pose);
  }

  cortar(golpe = 'rapido') { this.golpe = golpe === 'gancho' ? 'gancho' : 'rapido'; this.tCorte = this.duracionCorte = this.golpe === 'gancho' ? 0.6 : 0.24; }

  recargar(duracion = 2.3) { this.recarga = 0; this.duracionRecarga = duracion; }

  recibirImpacto() { this.sacudida = 1; }

  morir() { if (!this.muerto) { this.muerto = true; this.tMuerte = 0; this.recarga = -1; } }

  revivir() { this.muerto = false; this.tMuerte = 0; this.tendidoSuave = 0; this.pivote.rotation.set(0, 0, 0); this.pivote.position.set(0, 0, 0); }

  // e: { adelante, derecha (velocidad local en m/s), agachado, tendido, enSuelo, pitch, inclinacion (-1..1) }
  actualizar(dt, e) {
    dt = Math.min(0.1, Math.max(0, dt || 0));
    this.t += dt;
    const k = 1 - Math.exp(-dt * 12);
    this.pasoFrontal = lerp(this.pasoFrontal, e.adelante || 0, k);
    this.pasoLateral = lerp(this.pasoLateral, e.derecha || 0, k);
    const v = Math.hypot(this.pasoFrontal, this.pasoLateral);
    this.agachadoSuave = lerp(this.agachadoSuave, e.agachado ? 1 : 0, k);
    this.aireSuave = lerp(this.aireSuave, e.enSuelo === false ? 1 : 0, k);
    if (!this.muerto) this.tendidoSuave = lerp(this.tendidoSuave, e.tendido ? 1 : 0, 1 - Math.exp(-dt * 9));
    const pr = this.tendidoSuave, ag = this.agachadoSuave * (1 - pr), aire = this.aireSuave;
    const gateo = pr * Math.min(1, v / 1.06);
    this.pivote.rotation.x = -1.48 * pr;
    this.pivote.position.set(0, (.24 + Math.sin(this.fase * 2) * gateo * .021) * pr, .86 * pr);

    const carrera = THREE.MathUtils.smoothstep(v, 2.55, 5.2);
    const zancada = (0.96 + 0.32 * v) * (1 - 0.23 * ag);
    this.fase += (dt * Math.PI * 2 * v) / zancada;
    const amp = Math.min(1, v / 5.2) * (0.75 - 0.35 * ag) * (1 - aire);
    const fw = v > 0.05 ? this.pasoFrontal / v : 1, sd = v > 0.05 ? this.pasoLateral / v : 0;

    // En suelo, cada pie primero retrocede a la velocidad del cuerpo y luego describe un arco.
    const sF = Math.sin(this.fase);
    const apoyo = lerp(0.55, 0.36, carrera);
    const ciclo = (this.fase / (Math.PI * 2)) % 1;
    const pies = [ciclo, (ciclo + 0.5) % 1].map((fase) => trayectoriaPie(fase, apoyo, zancada, lerp(0.13, 0.31, carrera)));
    const mezclaApoyo = THREE.MathUtils.smoothstep(v, 0.18, 1.6) * Math.abs(fw) * (1 - .86 * ag) * (1 - aire);
    const alcance = this.largoMuslo + this.largoPantorrilla - 0.012;
    const alturaPelvis = Math.min(this.alturaCadera - 0.007, ...pies.map(({ avance, alza }) =>
      this.alturaPie + alza + Math.sqrt(Math.max(0, alcance ** 2 - avance ** 2)),
    ));
    this.cadera.position.y = lerp(this.alturaCadera - 0.33 * ag, alturaPelvis, mezclaApoyo);
    for (const [i, lado] of ['izq', 'der'].entries()) {
      const s = i === 0 ? 1 : -1;
      const p = this.piernas[lado];
      const sw = sF * s;
      const avance = pies[i].avance * fw;
      const caida = alturaPelvis - this.alturaPie - pies[i].alza;
      const a = this.largoMuslo, b = this.largoPantorrilla;
      const flexion = Math.acos(THREE.MathUtils.clamp((avance ** 2 + caida ** 2 - a ** 2 - b ** 2) / (2 * a * b), -1, 1));
      const muslo = Math.atan2(avance, caida) + Math.atan2(b * Math.sin(flexion), a + b * Math.cos(flexion));
      p.cadera.rotation.x = lerp(lerp(1.1 * ag + 0.45 * aire + sw * amp * fw, muslo, mezclaApoyo), -.08 + .12 * sw * gateo, pr);
      p.cadera.rotation.z = -sw * amp * .4 * sd * (1 - pr) + s * (.11 + .16 * (1 + sw) * gateo) * pr;
      p.rodilla.rotation.x = lerp(lerp(-1.9 * ag - 0.8 * aire - Math.max(0, Math.cos(this.fase) * s) * amp, -flexion, mezclaApoyo), -.07 - .27 * Math.max(0, sw) * gateo, pr);
      p.tobillo.rotation.x = -(p.cadera.rotation.x + p.rodilla.rotation.x) * lerp(0.6, 1, mezclaApoyo);
    }
    this.cadera.rotation.y = sF * 0.05 * amp;
    this.cadera.rotation.z = sF * 0.025 * amp;
    const retardo = 1 - Math.exp(-dt * 7);
    for (const { malla, fase } of this.telas) {
      const objetivo = Math.sin(this.fase + fase) * amp + 0.17 * aire + 0.12 * ag;
      malla.morphTargetInfluences[0] = lerp(malla.morphTargetInfluences[0], objetivo, retardo);
    }
    if (this.puntaPanuelo) {
      this.balanceTela = lerp(this.balanceTela, sF * amp + sd * amp, retardo);
      this.puntaPanuelo.morphTargetInfluences[0] = THREE.MathUtils.clamp(this.balanceTela + 0.15 * amp, -.6, .75);
    }

    // Torso: respiración, inclinación al correr, puntería vertical, retroceso y sacudida por impacto.
    this.retroceso = Math.max(0, this.retroceso - dt * 10);
    this.sacudida = Math.max(0, this.sacudida - dt * 6);
    const pitch = e.pitch || 0;
    this.columna.rotation.x = Math.sin(this.t * 1.7) * 0.012 - 0.12 * carrera - 0.12 * ag + pitch * 0.6 + this.retroceso * 0.06 + this.sacudida * 0.15;
    // Postura de tiro: el torso gira con el arma en las manos (menos tendido) y la cabeza sigue mirando al frente.
    const pistola = !!this.fusil.agarre?.pistola;
    const P = pistola ? POSTURA.pistola : POSTURA.fusil;
    const giroObjetivo = this.arma === 'cuchillo' || this.muerto ? 0 : P.giro * (1 - pr);
    this.giroTorso += (giroObjetivo - this.giroTorso) * (1 - Math.exp(-dt * 10));
    this.columna.rotation.y = -this.cadera.rotation.y + this.giroTorso;
    this.cuello.rotation.y = -this.giroTorso;
    // Asomarse: el torso se ladea hacia el lado (x local = derecha); tendido no se inclina.
    this.inclinacionSuave = lerp(this.inclinacionSuave ?? 0, (e.inclinacion || 0) * (1 - pr), k);
    // Asomarse: el torso se corre y se inclina para que la cabeza quede donde el servidor pone su zona de impacto
    // (0,36 m al costado en shared/impactos.js); las piernas no se mueven, igual que sus zonas.
    this.columnaX0 ??= this.columna.position.x;
    this.columna.position.x = this.columnaX0 + this.inclinacionSuave * 0.1;
    this.columna.rotation.z = this.sacudida * 0.1 * Math.sin(this.t * 40) - this.inclinacionSuave * 0.5;
    this.cabeza.rotation.x = pitch * .4 + .12 * carrera + .83 * pr;
    this.fusil.grupo.rotation.x = pitch * .4 + 1.32 * pr;
    // El arma queda fija respecto del cuerpo sin girar: su posición se lleva al marco girado del torso.
    const enCuerpo = pistola ? new THREE.Vector3(...P.arma) : new THREE.Vector3(P.culata[0], P.culata[1], P.culata[2] - this.culataZ);
    enCuerpo.z += this.retroceso * 0.03;
    if (this.vega) enCuerpo.y += Math.cos(2 * this.fase) * amp * 0.017;
    this.fusil.grupo.position.copy(enCuerpo.applyAxisAngle(_ejeY, -this.giroTorso));
    this.fusil.grupo.rotation.y = -this.giroTorso;

    // Recarga: el fusil se inclina y la mano izquierda cambia el cargador.
    let manoIzq = null;
    this.fusil.cargador.visible = true;
    this.fusil.cargador.position.copy(this.posCargador);
    this.fusil.grupo.rotation.z = 0;
    if (this.recarga >= 0 && this.arma !== 'cuchillo') {
      this.recarga += dt / this.duracionRecarga;
      const r = this.recarga;
      this.fusil.grupo.rotation.z = Math.sin(Math.min(1, r) * Math.PI) * 0.45;
      const bolsa = new THREE.Vector3(-0.12, 0.12, -0.16);
      const enCargador = () => { this.fusil.grupo.updateMatrix(); return this.fusil.cargador.position.clone().add(new THREE.Vector3(0, -0.08, 0)).applyMatrix4(this.fusil.grupo.matrix); };
      if (r < 0.15) manoIzq = null;
      else if (r < 0.35) { this.fusil.cargador.position.y -= suave((r - 0.15) / 0.2) * 0.25; manoIzq = enCargador(); }
      else if (r < 0.6) { this.fusil.cargador.visible = false; manoIzq = bolsa; }
      else if (r < 0.78) { this.fusil.cargador.position.y -= (1 - suave((r - 0.6) / 0.18)) * 0.25; manoIzq = enCargador(); }
      if (r >= 1) this.recarga = -1;
    }

    // Destello.
    this.tDestello -= dt;
    this.destello.visible = this.tDestello > 0;
    this.tCorte = Math.max(0, this.tCorte - dt);
    const conCuchillo = this.arma === 'cuchillo';
    const armaVisible = !this.muerto || this.tMuerte < 0.35;
    this.cuchillo.visible = conCuchillo && armaVisible;
    this.fusil.grupo.visible = !conCuchillo && armaVisible;

    // Muerte: caída hacia atrás.
    if (this.muerto) {
      this.tMuerte += dt;
      const f = suave(Math.min(1, this.tMuerte / 0.6));
      this.pivote.rotation.x = lerp(f * 1.48, -1.54, pr);
      this.pivote.position.y = lerp(f * .12, .21, pr);
      this.pivote.position.z = lerp(f * .15, .86, pr);
      for (const [lado, s] of [['izq', -1], ['der', 1]]) {
        const b = this.brazos[lado];
        b.hombro.quaternion.setFromEuler(new THREE.Euler(lerp(0.9, 2.6, f), 0, s * lerp(0.2, 0.9, f)));
        b.codo.quaternion.setFromEuler(new THREE.Euler(lerp(0.8, 0.2, f), 0, 0));
      }
      this.sincronizarClaviculas();
      return;
    }

    // Cinemática de los brazos para ambos equipos.
    if (conCuchillo) {
      // Rápido: estocada corta al frente. Gancho: carga atrás a la derecha y barre en arco hasta la izquierda.
      const fase = this.tCorte > 0 ? 1 - this.tCorte / (this.duracionCorte ?? 1) : 0;
      const [dx, dy, dz, , ry] = poseGolpe(this.golpe ?? 'rapido', fase);
      const ancho = this.golpe === 'gancho' ? 1.3 : 0.5;
      this.objetivoDer.set(0.30 + dx * ancho, 0.15 + dy * 1.5, -0.28 + dz * 1.6);
      const giro = this.golpe === 'gancho' ? Math.sin(Math.PI * fase) : 0;
      this.objetivoIzq.set(-0.31 + 0.06 * giro, 0.07 + 0.04 * giro, -0.22 + 0.06 * giro);
      this.manos.der.grupo.rotation.y = Math.PI / 2 - ry * 0.6;
    } else {
      this.manos.der.grupo.rotation.y = Math.PI / 2;
      this.fusil.grupo.updateMatrix();
      this.objetivoDer.copy(this.fusil.manoDerecha.position).applyMatrix4(this.fusil.grupo.matrix);
      this.objetivoIzq.copy(manoIzq ?? this.fusil.manoIzquierda.position.clone().applyMatrix4(this.fusil.grupo.matrix));
    }
    // Arma sostenida: cada muñeca va justo donde la pide su agarre (la izquierda solo con pistola y fuera de la recarga).
    const sujetar = {
      der: !!this.agarreMano.der && !conCuchillo && gateo <= .01,
      izq: !!this.agarreMano.izq && !conCuchillo && !manoIzq && gateo <= .01,
    };
    for (const l of ['der', 'izq']) {
      if (!sujetar[l]) continue;
      const a = this.agarreMano[l];
      a.marco.updateMatrix();
      (l === 'der' ? this.objetivoDer : this.objetivoIzq).setFromMatrixPosition(a.matriz).applyMatrix4(a.marco.matrix).applyMatrix4(this.fusil.grupo.matrix);
    }
    if (gateo > .01 && this.recarga < 0) {
      this.objetivoDer.y += sF * gateo * .09;
      this.objetivoIzq.y -= sF * gateo * .11;
    }
    ik(this.brazos.der.hombro, this.brazos.der.codo, this.objetivoDer, new THREE.Vector3(0.7, -1, 0.4), this.largoBrazo, this.largoAntebrazo + (sujetar.der ? 0 : 0.045));
    ik(this.brazos.izq.hombro, this.brazos.izq.codo, this.objetivoIzq, new THREE.Vector3(-0.5, -1, 0.1), this.largoBrazo, this.largoAntebrazo + (sujetar.izq ? 0 : 0.045));
    for (const l of ['der', 'izq']) {
      const a = this.agarreMano[l], g = this.manos[l].grupo;
      if (!a) continue;
      if (sujetar[l]) {
        // La mano toma la orientación del agarre; la muñeca ya quedó en su lugar con la cinemática.
        this.brazos[l].mano.updateWorldMatrix(true, false);
        a.marco.updateWorldMatrix(true, false);
        _m.copy(this.brazos[l].mano.matrixWorld).invert().multiply(a.marco.matrixWorld).multiply(a.matriz);
        _m.decompose(g.position, g.quaternion, _escala);
      } else {
        g.position.set(0, 0, 0);
        if (l === 'izq') g.quaternion.copy(this.reposoManoIzq);
        else { g.rotation.x = 0; g.rotation.z = 0; }
      }
    }
    this.sincronizarClaviculas();
  }

  // Al llevar el brazo adelante el omóplato se desliza hacia adelante y sube un poco: la parte alta del deltoides
  // y el costado del torso siguen a la clavícula, así la espalda del hombro se aplana en vez de inflarse como una bola.
  // (Copiarle parte del giro del brazo se probó y abultaba más el hombro visto desde atrás.)
  sincronizarClaviculas() {
    for (const l of ['izq', 'der']) {
      const b = this.brazos[l];
      _dirBrazo.set(0, -1, 0).applyQuaternion(b.hombro.quaternion);
      b.clavicula.position.copy(b.claviculaReposo).add(_dirBrazo.set(_dirBrazo.x * 0.05, (_dirBrazo.y + 1) * 0.015, _dirBrazo.z * 0.05));
    }
    this.vega?.actualizar(this.pivote);
  }
}
