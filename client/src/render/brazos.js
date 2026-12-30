import { materialUniforme } from './uniforme.js';
// Brazos y fusil en primera persona: modelo propio para la cámara (se dibuja en su escena para no atravesar paredes).
// Manos anatómicas con dedos articulados sobre la empuñadura y el guardamanos, antebrazos con manga y pliegues.
// Encuadre: fusil abajo a la derecha, con la boca lejos del centro de la pantalla.
import * as THREE from 'three';
import { crearCuchillo, crearArma, crearCartucho, teñirArma } from './arma.js';
import { poseCerrojo, CERROJO } from '../cerrojo.js';
import { colorAspecto } from '../progreso.js';
import { crearMano } from './manos.js';
import { agarrarArma, agarrarCuchillo, apuntarPulgar, AJUSTE_AGARRE } from './agarre.js';
import { tubo } from './anatomia.js';
import { materialManga, materialGuante, materialPielDetallada } from './ropa.js';
import { texturaDestello } from './texturas.js';
import { JUGADOR } from '../../../shared/constantes.js';
import { muestra, pesoBarrida } from './locomocion.js';

const ARRIBA = new THREE.Vector3(0, 1, 0);
const lerp = (a, b, t) => a + (b - a) * t;
const suave = (t) => t * t * (3 - 2 * t);

// Posiciones del fusil (cámara: x derecha, y arriba, -z adelante).
// Valores ajustables del encuadre (también accesibles desde la consola para revisar).
export const ENCUADRE = {
  cadera: new THREE.Vector3(0.205, -0.126, -0.49),
  rot: new THREE.Vector3(0.045, 0.055, -0.075),
  mira: new THREE.Vector3(0, -0.12, -0.37),
  // Al accionar el cerrojo: giro (x, y, z) y desplazamiento que se suman a la cadera.
  cerrojo: [0.22, -0.42, 0.8, -0.05, -0.055, 0],
  // Dirección muñeca → codo de cada antebrazo (el codo queda fuera de cuadro).
  codoDer: new THREE.Vector3(0.35, -0.75, 0.55),
  codoIzq: new THREE.Vector3(-0.72, -0.42, 0.5),
};
// Con el apoyo lejos de la cámara el brazo entra más desde abajo: así se ve el antebrazo y no el brazo entero estirado.
const CODO_IZQ = {
  ak47: new THREE.Vector3(-0.6, -0.62, 0.5), sniper: new THREE.Vector3(-0.56, -0.66, 0.5),
  escopeta: new THREE.Vector3(-0.6, -0.62, 0.5), m4a1: new THREE.Vector3(-0.64, -0.56, 0.5), subfusil: new THREE.Vector3(-0.64, -0.56, 0.5),
};
const CADERA = ENCUADRE.cadera, MIRA = ENCUADRE.mira;
const LARGO_ANTEBRAZO = 0.27;
// Golpes del cuchillo. Rápido: corte corto en diagonal. Gancho: carga atrás a la derecha, barre en arco hasta la
// izquierda girando la hoja y vuelve. Cada cuadro clave: [instante 0..1, dx, dy, dz, rx, ry, rz] sobre la guardia.
const GOLPES_CUCHILLO = {
  rapido: { duracion: 0.24, claves: [[0, 0, 0, 0, 0, 0, 0], [0.45, -0.2, 0.05, -0.13, -0.55, 0.55, 1.0], [1, 0, 0, 0, 0, 0, 0]] },
  gancho: { duracion: 0.6, claves: [
    [0, 0, 0, 0, 0, 0, 0], [0.24, 0.07, -0.03, 0.09, 0.15, 0.55, -0.25], [0.5, -0.27, 0.06, -0.21, 0.3, -0.3, 1.2],
    [0.68, -0.33, 0.03, -0.12, 0.35, -0.42, 1.3], [1, 0, 0, 0, 0, 0, 0]] },
};
export function poseGolpe(golpe, fase) {
  const c = (GOLPES_CUCHILLO[golpe] ?? GOLPES_CUCHILLO.rapido).claves;
  let k = 1;
  while (k < c.length - 1 && fase > c[k][0]) k++;
  const a = c[k - 1], b = c[k], t = suave(Math.min(1, Math.max(0, (fase - a[0]) / (b[0] - a[0]))));
  return a.slice(1).map((v, i) => lerp(v, b[i + 1], t));
}
// Mano izquierda con el cuchillo (marco de la cámara): dedos hacia adelante y abajo, palma hacia la derecha, pulgar arriba.
const GUARDIA_IZQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
  new THREE.Vector3(0, -0.894, 0.447), new THREE.Vector3(0, 0.447, 0.894), new THREE.Vector3(-1, 0, 0)));

// Mano derecha en el cerrojo (marco de la cámara): dedos hacia arriba y palma hacia el rifle.
const DEDOS_CERROJO = new THREE.Vector3(0, -0.106, -0.03);
const MANO_CERROJO = (() => {
  const dedos = new THREE.Vector3(-0.3, 0.88, -0.36).normalize(), palma = new THREE.Vector3(-0.85, -0.2, -0.3);
  const y = dedos.clone().negate(), z = palma.addScaledVector(dedos, -palma.dot(dedos)).normalize().negate();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
})();

// Punto bajo la base del cargador, en el marco del arma: centro de sus vértices más bajos, 1 cm por debajo.
function baseCargador(arma) {
  arma.grupo.updateMatrixWorld(true);
  const aArma = arma.grupo.matrixWorld.clone().invert();
  const v = new THREE.Vector3(), puntos = [];
  arma.cargador.traverse((o) => {
    const pos = o.isMesh && o.geometry.attributes.position;
    if (!pos) return;
    const m = aArma.clone().multiply(o.matrixWorld);
    for (let i = 0; i < pos.count; i++) puntos.push(v.fromBufferAttribute(pos, i).applyMatrix4(m).clone());
  });
  if (!puntos.length) return arma.cargador.position.clone().add(new THREE.Vector3(0, -0.07, 0));
  const fondo = Math.min(...puntos.map((p) => p.y));
  const bajos = puntos.filter((p) => p.y < fondo + 0.012);
  const c = bajos.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / bajos.length);
  c.y = fondo - 0.01;
  return c;
}
// Cuánto sigue el antebrazo al eje de la mano (el resto, la dirección del encuadre). Con la pistola las manos
// apuntan a la cámara: ahí manda el encuadre para que los codos queden abajo y afuera.
const SIGUE_MANO = { pistola: 0.2, otro: 0.6 };

// Antebrazo: tubo de manga del codo (y = 0) a la muñeca (y = -0,27), con pliegues y puño.
function geometriaAntebrazo(id) {
  const desnudo = id === 'vega' || id === 'condor';
  const g = desnudo ? 0.91 : 0.98;
  // El brazo sigue más allá del codo: su final nunca queda a la vista, tampoco en pantallas anchas.
  const R = [[1.3, 0.074, 0.07], [0.7, 0.07, 0.066], [0.34, 0.062, 0.058], [0.2, 0.06, 0.056], [0.08, 0.056, 0.052], [0.02, 0.054, 0.05], [0.0, 0.056, 0.052], [-0.03, 0.058, 0.055], [-0.07, 0.057, 0.054], [-0.12, 0.053, 0.05], [-0.17, 0.048, 0.045], [-0.215, 0.043, 0.04], [-0.235, 0.044, 0.041], [-0.25, 0.047, 0.044], [-0.272, 0.046, 0.043]];
  const anillos = R.map(([y, rx, rz], i) => {
    const muñeca = desnudo ? 1 - 0.29 * THREE.MathUtils.smoothstep(-y, 0.14, 0.272) : 1;
    const músculo = desnudo ? 0.37 * Math.exp(-(((y + 0.029) / 0.135) ** 2)) : 0;
    return {
      y, cx: 0, cz: 0, rx: rx * g * muñeca * (1 + músculo),
      rzF: rz * g * muñeca * (1 + músculo * 0.84), rzB: rz * g * muñeca * (1 + músculo * 0.60), exp: 2, pesos: [['x', 1]],
      pliegue: desnudo || i < 5 ? null : i < 9 ? { a: 0.025, k: 5, f: i * 1.3 } : i > 10 ? { a: 0.015, k: 7, f: i } : { a: 0.008, k: 4, f: i },
    };
  });
  const geo = tubo(anillos, { segs: 28, huesos: { x: 0 }, tapaArriba: true });
  geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight');
  // La manga usa la parte baja de su textura (antebrazo y puño).
  // Más arriba del codo la textura vuelve sobre sí misma, sin estirarse.
  const uv = geo.attributes.uv, alto = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) { const v = (alto.getY(i) + 0.272) / 0.612 * 0.6; uv.setY(i, v > 0.6 ? 0.6 - (v - 0.6) * 0.35 : v); }
  return geo;
}

export class BrazosPrimeraPersona {
  // armaPrincipal: m4a1, ak47, pistola o sniper (el modelo en las manos es el del arma elegida).
  constructor(idPersonaje, armaPrincipal = 'm4a1') {
    this.armaPrincipal = armaPrincipal;
    this.encuadre = ENCUADRE;
    this.sigueMano = SIGUE_MANO.otro;
    this.escena = new THREE.Scene();
    this.camara = new THREE.PerspectiveCamera(58, 1, 0.01, 10);
    this.escena.add(new THREE.HemisphereLight(0xdfe6ee, 0x7a634a, 0.9));
    const sol = new THREE.DirectionalLight(0xffe6c8, 2.6);
    sol.position.set(-1.2, 2, 0.6);
    this.escena.add(sol);
    const relleno = new THREE.DirectionalLight(0xb8c8dc, 0.5);
    relleno.position.set(1.5, 0.3, 1);
    this.escena.add(relleno);
    this.raiz = new THREE.Group();
    this.camara.add(this.raiz);
    this.luzBoca = new THREE.PointLight(0xffb36b, 0, 2.5, 2);
    this.luzBoca.position.set(0.2, -0.05, -0.95);
    this.camara.add(this.luzBoca);
    this.escena.add(this.camara);
    this.cambiarPersonaje(idPersonaje);

    this.t = 0; this.fase = 0; this.tendido = 0; this.ritmo = 0; this.retroceso = 0; this.apuntar = 0; this.tGatillo = 0;
    this.balanceo = new THREE.Vector2(); this.recarga = -1; this.duracionRecarga = 2.3; this.subida = 1; this.tDestello = 0;
    this.tCorte = 0;
    this.tCerrojo = -1;
    this.vaina = null; // la que va saltando
    this.duracionCorte = 1;
    this.golpe = 'rapido';
  }

  cambiarPersonaje(id) {
    if (this.contenido) this.raiz.remove(this.contenido);
    this.id = id;
    const c = (this.contenido = new THREE.Group());
    this.fusil = teñirArma(crearArma(this.armaPrincipal, { detalle: 'alto' }), colorAspecto());
    // Al apuntar, el centro de la mira de cada arma queda a la altura del ojo.
    this.mira = MIRA.clone().setY(-(this.fusil.centroMira ?? 0.12));
    // La pistola es corta: a la cadera va más arriba y más cerca para que se vea entera.
    // El M4A1 (modelo de tools/blender/fusil.py) es más delgado: a la cadera va un poco más arriba y cerca.
    // El AK y el francotirador (culatas gruesas) van más adelante para que la culata no tape la mano derecha.
    const ajuste = {
      pistola: [-0.03, 0.045, 0.06], m4a1: [-0.035, 0.018, 0.06],
      ak47: [-0.015, 0.008, -0.05], sniper: [-0.01, 0.01, -0.1],
    }[this.armaPrincipal];
    this.cadera = ajuste ? CADERA.clone().add(new THREE.Vector3(...ajuste)) : CADERA.clone();
    c.add(this.fusil.grupo);
    this.sigueMano = SIGUE_MANO[this.armaPrincipal] ?? SIGUE_MANO.otro;
    this.codoIzq = CODO_IZQ[this.armaPrincipal] ?? ENCUADRE.codoIzq;
    this.posCargador = this.fusil.cargador.position.clone();
    this.cuchillo = crearCuchillo();
    this.cuchillo.grupo.visible = false;
    this.piezasCuchillo = [...this.cuchillo.grupo.children]; // la mano se agrega después
    // Granada en la mano: se toma con el mismo agarre del cuchillo (cuerpo, palanca y anilla).
    this.granada = crearGranadaMano();
    this.granada.grupo.visible = false;
    this.cuchillo.grupo.add(this.granada.grupo);
    this.manoLibre = new THREE.Group();
    c.add(this.cuchillo.grupo, this.manoLibre);
    this.arma = 'fusil';
    // Guantes tácticos para los dos; Vega lleva el antebrazo descubierto y Risco la manga de la chaqueta.
    const matMano = materialGuante(id === 'vega' ? '#4b4536' : '#2d2c29');
    const matAntebrazo = id === 'vega' ? materialPielDetallada('#a36a4e')
      : id === 'condor' ? materialPielDetallada('#c49478')
      : id === 'andes' ? materialUniforme('andes', 'manga') : materialManga(id);
    const geoAnte = geometriaAntebrazo(id);
    this.manos = {};
    this.antebrazos = {};
    for (const lado of ['izq', 'der']) {
      const mano = crearMano({ lado, material: matMano, guante: true, detalle: 'alto' });
      const soporte = new THREE.Group(); // marco del agarre dentro del arma (se mueve en la recarga)
      soporte.add(mano.grupo);
      (lado === 'der' ? this.fusil.agarreDerecho : this.fusil.agarreIzquierdo).add(soporte);
      this.manos[lado] = { mano, soporte };
      const ante = new THREE.Mesh(geoAnte, matAntebrazo);
      c.add(ante);
      this.antebrazos[lado] = ante;
    }
    // Palma contra la empuñadura y el guardamanos, dedos cerrados hasta tocar el arma (agarre.js).
    this.reagarrar();
    this.destello = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaDestello(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.destello.scale.setScalar(0.2);
    this.destello.visible = false;
    this.fusil.boca.add(this.destello);
    this.raiz.add(c);
  }

  // Calcula el agarre de las dos manos (también sirve para probar AJUSTE_AGARRE desde la consola).
  reagarrar(ajuste = AJUSTE_AGARRE) {
    this.ajusteAgarre = ajuste;
    const { der, izq } = this.manos;
    for (const m of [der, izq]) { m.soporte.position.set(0, 0, 0); m.soporte.rotation.set(0, 0, 0); }
    // Dirección del codo izquierdo en el marco del agarre, con el arma en su giro de reposo.
    const giroArma = new THREE.Quaternion().setFromEuler(new THREE.Euler(ENCUADRE.rot.x, ENCUADRE.rot.y, ENCUADRE.rot.z));
    giroArma.multiply(this.fusil.agarreIzquierdo.quaternion).invert();
    const codoIzq = this.codoIzq.clone().normalize().applyQuaternion(giroArma);
    this.poseAgarre = agarrarArma(this.fusil, der.mano, izq.mano, { ...ajuste, codoIzq });
    for (const m of [der, izq]) {
      Object.assign(m, { base: new THREE.Vector3(), baseRot: new THREE.Euler(), baseMano: m.mano.grupo.position.clone(), rotMano: m.mano.grupo.quaternion.clone() });
    }
    this.indiceBase = this.poseAgarre.der.dedos.indice;
    // Cuchillo: la mano derecha se cierra por contacto sobre el mango (una vez; equipar la aplica).
    const md = der.mano;
    this.cuchillo.grupo.add(md.grupo);
    agarrarCuchillo(this.cuchillo.grupo, md);
    this.agarreCuchillo = { pos: md.grupo.position.clone(), rot: md.grupo.quaternion.clone(), pose: md.capturar() };
    der.soporte.add(md.grupo);
    md.grupo.position.copy(der.baseMano);
    md.grupo.quaternion.copy(der.rotMano);
    md.aplicar(this.poseAgarre.der);
    // Recarga: desplazamiento que lleva la palma izquierda al cuerpo del cargador (en el marco de su agarre).
    const marco = this.fusil.agarreIzquierdo;
    marco.updateMatrix();
    // La palma toma la base del cargador (bajo su punto más bajo), sea curvo (AK), recto (M4) o dentro de la empuñadura (pistola).
    const cargador = baseCargador(this.fusil).applyMatrix4(marco.matrix.clone().invert());
    this.giroMarcoIzq = marco.quaternion.clone().invert();
    const palma = new THREE.Vector3(0, -0.05, -0.016).applyQuaternion(izq.mano.grupo.quaternion).add(izq.mano.grupo.position);
    this.enCargador = cargador.sub(palma);
  }

  cambiarArmaPrincipal(arma) {
    if (arma === this.armaPrincipal) return;
    this.armaPrincipal = arma;
    this.cambiarPersonaje(this.id);
  }

  // fuerza: empuje visual de cada arma (pistola suave, francotirador fuerte).
  disparar(fuerza = 1) {
    this.tCerrojo = this.armaPrincipal === 'sniper' ? 0 : -1;
    this.vainaPendiente = this.tCerrojo === 0;
    this.retroceso = fuerza; this.tDestello = 0.045; this.tGatillo = 0.07; this.destello.material.rotation = Math.random() * 6;
  }
  recargar(d = 2.3) { this.soltarCerrojo(); this.recarga = 0; this.duracionRecarga = d; }
  sacar() { this.soltarCerrojo(); this.subida = 0; this.recarga = -1; this.tCorte = 0; }

  // Mientras acciona el cerrojo baja el visor: así se ve saltar la vaina y entrar la bala siguiente.
  get cerrojando() { return this.tCerrojo >= CERROJO.baja && this.tCerrojo < CERROJO.cierra; }

  soltarCerrojo() {
    if (this.tCerrojo < 0) return;
    this.tCerrojo = -1;
    this.moverCerrojo(0);
  }

  // Palanca arriba, atrás (salta la vaina), adelante (entra la bala nueva) y abajo, con la mano derecha en el pomo.
  moverCerrojo(dt) {
    const c = this.fusil.cerrojo;
    if (this.tCerrojo >= 0) this.tCerrojo += dt;
    const p = poseCerrojo(this.tCerrojo);
    this.pesoCerrojo = c ? p.mano : 0;
    if (this.tCerrojo >= 0 && !p.activo) this.tCerrojo = -1;
    if (this.vainaPendiente && this.tCerrojo >= CERROJO.atras) { this.vainaPendiente = false; this.saltarVaina(); }
    if (!c) return p;
    c.grupo.rotation.z = p.giro * 1.15;
    c.grupo.position.z = c.z + p.atras * 0.085;
    c.ventana.visible = p.atras > 0.04;
    c.vaina.visible = p.vaina;
    c.vaina.position.z = c.z + 0.004 * p.atras;
    c.bala.visible = p.bala > 0;
    c.bala.position.z = c.z + 0.012 - 0.05 * p.bala;
    const { mano, soporte, baseMano, rotMano } = this.manos.der;
    mano.grupo.position.copy(baseMano);
    mano.grupo.quaternion.copy(rotMano);
    if (p.mano > 0) {
      // Los dedos toman el pomo desde abajo y a la derecha: el antebrazo no tapa la ventana de expulsión.
      this.raiz.updateMatrixWorld(true);
      const aSoporte = soporte.getWorldQuaternion(new THREE.Quaternion()).invert();
      const giro = aSoporte.multiply(this.camara.getWorldQuaternion(new THREE.Quaternion())).multiply(MANO_CERROJO);
      const pomo = soporte.worldToLocal(c.grupo.localToWorld(c.pomo.clone())).sub(DEDOS_CERROJO.clone().applyQuaternion(giro));
      mano.grupo.quaternion.slerp(giro, p.mano);
      mano.grupo.position.lerp(pomo, p.mano);
    }
    const tomado = p.mano > 0.5;
    if (tomado !== !!this.manoEnCerrojo) {
      this.manoEnCerrojo = tomado;
      if (tomado) mano.pose('puno'); else mano.aplicar(this.poseAgarre.der);
    }
    return p;
  }

  saltarVaina() {
    this.vaina ??= crearCartucho(false);
    this.camara.add(this.vaina);
    this.raiz.updateMatrixWorld(true);
    const c = this.fusil.cerrojo, desde = c ? c.vaina.getWorldPosition(new THREE.Vector3()) : this.fusil.cargador.getWorldPosition(new THREE.Vector3());
    this.vaina.position.copy(this.camara.worldToLocal(desde));
    this.vaina.rotation.set(0.2, 0.3, 0);
    this.vaina.visible = true;
    this.vuelo = { t: 0, v: new THREE.Vector3(0.42 + Math.random() * 0.12, 1.05 + Math.random() * 0.15, 0.12), giro: [9 + Math.random() * 5, 13 + Math.random() * 6] };
  }

  volarVaina(dt) {
    const e = this.vuelo;
    if (!e) return;
    e.t += dt;
    e.v.y -= 4.6 * dt;
    this.vaina.position.addScaledVector(e.v, dt);
    this.vaina.rotation.x += e.giro[0] * dt;
    this.vaina.rotation.y += e.giro[1] * dt;
    if (e.t > 0.9) { this.vaina.visible = false; this.vuelo = null; }
  }
  mover(dx, dy) { this.balanceo.x += dx; this.balanceo.y += dy; }

  // Lanzamiento de una granada: el mismo arco del golpe rápido del cuchillo.
  lanzar() {
    this.golpe = 'rapido';
    this.tCorte = this.duracionCorte = GOLPES_CUCHILLO.rapido.duracion;
  }

  // arma: 'fusil', 'cuchillo', 'humo' o 'cegadora' (las granadas usan la mano del cuchillo).
  equipar(arma) {
    if (this.arma === arma) return;
    this.soltarCerrojo();
    const granada = arma === 'humo' || arma === 'cegadora';
    for (const p of this.piezasCuchillo) p.visible = !granada;
    this.granada.grupo.visible = granada;
    if (granada) this.granada.cuerpo.material = this.granada.materiales[arma];
    const eraMano = this.arma && this.arma !== 'fusil';
    this.arma = arma;
    // Entre cuchillo y granada la mano ya está puesta: solo se cambia lo que sostiene.
    if (eraMano && arma !== 'fusil') return;
    this.subida = 0.35;
    this.tCorte = this.tDestello = this.retroceso = 0;
    this.recarga = -1;
    const cuchillo = arma !== 'fusil';
    const { der, izq } = this.manos;
    this.cuchillo.grupo.visible = cuchillo;
    this.fusil.grupo.visible = !cuchillo;
    for (const { mano, soporte, base, baseRot, baseMano, rotMano } of [der, izq]) {
      soporte.position.copy(base);
      soporte.rotation.copy(baseRot);
      mano.grupo.position.copy(baseMano);
      mano.grupo.quaternion.copy(rotMano);
    }
    if (cuchillo) {
      this.cuchillo.grupo.add(der.soporte);
      this.manoLibre.add(izq.soporte);
      izq.soporte.rotation.set(0, 0, 0);
      der.soporte.position.set(0, 0, 0);
      der.soporte.rotation.set(0, 0, 0);
      der.mano.grupo.position.copy(this.agarreCuchillo.pos);
      der.mano.grupo.quaternion.copy(this.agarreCuchillo.rot);
      der.mano.aplicar(this.agarreCuchillo.pose);
      // Mano libre en guardia: puño suelto con la palma hacia adentro, el pulgar arriba y los nudillos adelante.
      izq.mano.grupo.position.set(0, 0, 0);
      izq.mano.grupo.quaternion.copy(GUARDIA_IZQ);
      izq.mano.pose('puno');
      // Pulgar cruzado sobre las falanges medias del índice y el medio (marco de la propia mano).
      apuntarPulgar(izq.mano, izq.mano.grupo, [-0.05, -0.05, -0.03], [-0.015, -0.083, -0.06]);
    } else {
      this.fusil.agarreDerecho.add(der.soporte);
      this.fusil.agarreIzquierdo.add(izq.soporte);
      der.mano.aplicar(this.poseAgarre.der);
      izq.mano.aplicar(this.poseAgarre.izq);
    }
  }

  cortar(golpe = 'rapido') {
    this.equipar('cuchillo');
    this.golpe = GOLPES_CUCHILLO[golpe] ? golpe : 'rapido';
    this.tCorte = this.duracionCorte = GOLPES_CUCHILLO[this.golpe].duracion;
  }

  actualizarCuchillo(dt, bob) {
    this.tCorte = Math.max(0, this.tCorte - dt);
    const fase = this.tCorte > 0 ? 1 - this.tCorte / this.duracionCorte : 0;
    const [dx, dy, dz, rx, ry, rz] = poseGolpe(this.golpe, fase);
    const levantar = 1 - suave(this.subida);
    const paso = Math.sin(this.fase) * 0.014 * bob;
    const k = this.cuchillo.grupo;
    // La granada se sostiene más arriba y más al centro que el cuchillo, para que se vea sobre los botones.
    const g = this.arma === 'humo' || this.arma === 'cegadora' ? 1 : 0;
    k.position.set(0.238 - 0.07 * g + paso + dx - this.balanceo.x * 0.00035, -0.19 + 0.085 * g - 0.175 * levantar + dy, -0.435 + 0.03 * g + dz);
    k.rotation.set(-0.31 + rx - 0.35 * levantar, -0.60 + ry, 0.34 + rz);
    // La mano libre acompaña el giro del cuerpo en el gancho (se recoge hacia el pecho).
    const giro = this.golpe === 'gancho' ? Math.sin(Math.PI * fase) : 0;
    this.manoLibre.position.set(-0.21 - paso + 0.04 * giro, -0.23 - 0.17 * levantar - 0.03 * giro, -0.47 + 0.08 * giro);
  }

  // e: { velocidad, apuntando, agachado, barrida, tendido, enSuelo, aspecto, arma }
  actualizar(dt, e) {
    dt = Math.min(0.1, Math.max(0, dt || 0));
    const arma = e.granada ? e.granada : e.arma === 'cuchillo' ? 'cuchillo' : 'fusil';
    this.equipar(arma);
    this.t += dt;
    this.volarVaina(dt);
    // Asomado: el arma se ladea con la cámara del mundo y se corre hacia el lado (el tiro sale de ahí).
    const inc = e.inclinacion || 0;
    this.camara.aspect = e.aspecto;
    this.camara.updateProjectionMatrix();
    const m4 = this.armaPrincipal === 'm4a1';
    this.apuntar = lerp(this.apuntar, e.apuntando && arma === 'fusil' && !this.cerrojando ? 1 : 0, 1 - Math.exp(-dt * (m4 ? 17 : 14)));
    this.subida = Math.min(1, this.subida + dt * 2.5);
    this.retroceso = Math.max(0, this.retroceso - dt * 9);
    this.balanceo.multiplyScalar(Math.exp(-dt * 10));
    const barrida = pesoBarrida(e.barrida);
    const k = 1 - Math.exp(-12 * dt);
    this.tendido = lerp(this.tendido, e.tendido ? 1 : 0, k);
    this.ritmo = lerp(this.ritmo, e.enSuelo ? e.velocidad : 0, k);
    const v = this.ritmo * (1 - barrida);
    const a = this.apuntar;
    // Una vuelta por zancada. En primera persona solo se mueve el grupo
    // de los brazos, sin inclinar la cámara ni alterar la dirección de la vista.
    const carrera = THREE.MathUtils.smoothstep(v, 2.45, 4.95) * (1 - this.tendido);
    const largo = lerp(1.02 + .275 * Math.min(v, 5.45) + .36 * carrera, 1.02, this.tendido);
    this.fase = (this.fase + dt * 2 * Math.PI * Math.min(v / largo, 2.55)) % (2 * Math.PI);
    const ciclo = this.fase / (2 * Math.PI);
    const bob = (1 - this.tendido) * Math.min(1, v / 5.2) * (1 - a * .8);
    const gateo = this.tendido * Math.min(1, v) * (1 - a);
    const apoyo = (muestra('arrastre', ciclo, 3) * 2 - 1) * gateo;
    const alza = muestra('arrastre', ciclo, 4) * gateo;
    const caida = barrida * (1 - a);
    const ladeo = muestra('barrida', 1 - (e.barrida || 0) / JUGADOR.duracionBarrida, 6) * caida;
    const clip = arma === 'cuchillo' ? 'ligera' : this.fusil.agarre?.pistola ? 'corta' : 'correr';
    const torsion = muestra(clip, ciclo, 5) * carrera * (1 - a);
    const rebote = (muestra(clip, ciclo, 3) + .05) * carrera * (1 - a);
    this.raiz.rotation.z = -inc * .14 - .035 * caida - .14 * ladeo + .029 * apoyo + .16 * torsion;
    this.raiz.position.set(inc * .035 - .017 * caida + .014 * apoyo + .046 * torsion,
      -.023 * caida + .19 * alza + .14 * rebote,
      .024 * caida - .018 * apoyo);

    if (arma !== 'fusil') {
      this.actualizarCuchillo(dt, bob);
      this.colocarAntebrazos();
      return;
    }

    const f = this.fusil.grupo;
    const sway = 1 - a * (m4 ? 0.97 : 0.93);
    f.position.lerpVectors(this.cadera, this.mira, a);
    f.position.x += (Math.sin(this.fase) * 0.01 * bob - this.balanceo.x * 0.0004) * sway;
    f.position.y += (-Math.abs(Math.cos(this.fase)) * 0.012 * bob + Math.sin(this.t * 1.6) * 0.0018 + this.balanceo.y * 0.0004) * sway;
    f.position.y -= (1 - suave(this.subida)) * 0.3;
    f.position.z += this.retroceso * 0.04;
    const R = ENCUADRE.rot;
    const giroRetroceso = this.retroceso * (m4 ? lerp(0.058, 0.023, a) : 0.06);
    f.rotation.set(lerp(R.x, 0, a) + giroRetroceso + (1 - suave(this.subida)) * -0.6, lerp(R.y, 0, a) + this.balanceo.x * 0.002 * sway, lerp(R.z, 0, a));

    // Cerrojo: el rifle se ladea para mostrar la ventana de expulsión.
    const acciona = poseCerrojo(this.tCerrojo).mano;
    const [rx, ry, rz, px, py, pz] = ENCUADRE.cerrojo;
    f.rotation.x += acciona * rx; f.rotation.y += acciona * ry; f.rotation.z += acciona * rz;
    f.position.x += acciona * px; f.position.y += acciona * py; f.position.z += acciona * pz;
    this.moverCerrojo(dt);

    // Dedo en el gatillo.
    this.tGatillo -= dt;
    const md = this.manos.der.mano;
    const [i0, i1, i2] = this.indiceBase, apretar = this.tGatillo > 0 ? 1 : 0;
    if (!this.manoEnCerrojo) md.curvar('indice', i0 + 0.08 * apretar, i1 + 0.22 * apretar, i2 + 0.12 * apretar);

    // Recarga: la mano izquierda baja al cargador, lo saca, toma otro y lo inserta.
    const izq = this.manos.izq;
    izq.soporte.position.copy(izq.base);
    izq.soporte.rotation.copy(izq.baseRot);
    this.fusil.cargador.visible = true;
    this.fusil.cargador.position.copy(this.posCargador);
    if (this.recarga >= 0) {
      this.recarga += dt / this.duracionRecarga;
      const r = this.recarga;
      const inclinar = Math.sin(Math.min(1, r) * Math.PI);
      f.rotation.z += inclinar * 0.5;
      f.rotation.x += inclinar * 0.22;
      f.position.y -= inclinar * 0.035;
      // Destinos de la mano en el marco de su agarre: el cargador y la bolsa del chaleco.
      const enCargador = this.enCargador;
      const bolsa = new THREE.Vector3(-0.12, -0.5, 0.3);
      let destino = null, mezcla = 0;
      if (r < 0.15) { destino = enCargador; mezcla = suave(r / 0.15); }
      else if (r < 0.35) { destino = enCargador; mezcla = 1; this.fusil.cargador.position.y -= suave((r - 0.15) / 0.2) * 0.3; }
      else if (r < 0.5) { this.fusil.cargador.visible = false; destino = bolsa; mezcla = suave(Math.min(1, (r - 0.35) / 0.08)); }
      else if (r < 0.6) { this.fusil.cargador.visible = false; destino = enCargador; mezcla = 1; }
      else if (r < 0.8) { destino = enCargador; mezcla = 1; this.fusil.cargador.position.y -= (1 - suave((r - 0.6) / 0.2)) * 0.3; }
      else if (r < 1) { destino = enCargador; mezcla = 1 - suave((r - 0.8) / 0.2); }
      if (destino) {
        // Mientras la mano sostiene el cargador lo acompaña al sacarlo y al meterlo.
        if (destino === enCargador) {
          const baja = new THREE.Vector3(0, this.fusil.cargador.position.y - this.posCargador.y, 0).applyQuaternion(this.giroMarcoIzq);
          destino = enCargador.clone().add(baja);
        }
        izq.soporte.position.lerp(destino, mezcla);
        izq.soporte.rotation.z = lerp(izq.baseRot.z, 0.5, mezcla);
        if (mezcla > 0.5) izq.mano.pose('puno'); else izq.mano.aplicar(this.poseAgarre.izq);
      }
      if (r >= 1) { this.recarga = -1; izq.mano.aplicar(this.poseAgarre.izq); }
    }

    this.tDestello -= dt;
    this.destello.visible = this.tDestello > 0;
    this.luzBoca.intensity = this.tDestello > 0 ? 6 * (this.tDestello / 0.045) : 0;

    this.colocarAntebrazos();
  }

  colocarAntebrazos() {
    this.raiz.updateMatrixWorld(true);
    this.colocar('der', ENCUADRE.codoDer);
    this.colocar('izq', this.arma === 'fusil' ? this.codoIzq : ENCUADRE.codoIzq);
  }

  // Coloca el antebrazo con su largo real: de la muñeca hacia el codo. La dirección sigue sobre todo el eje de la
  // mano (así la muñeca no se ve quebrada) y en parte la dirección del encuadre, que lleva el codo fuera de cuadro.
  colocar(lado, direccion) {
    const ante = this.antebrazos[lado];
    const grupo = this.manos[lado].mano.grupo;
    const muneca = new THREE.Vector3();
    grupo.getWorldPosition(muneca);
    this.contenido.worldToLocal(muneca);
    const giro = grupo.getWorldQuaternion(new THREE.Quaternion()).premultiply(this.contenido.getWorldQuaternion(new THREE.Quaternion()).invert());
    const eje = ARRIBA.clone().applyQuaternion(giro);
    // Al apuntar los antebrazos van según el encuadre (abajo y afuera) para no tapar la vista.
    const k = this.arma === 'cuchillo' ? 0 : this.sigueMano * (1 - this.apuntar);
    // Con la mano en el cerrojo la muñeca se dobla: la manga se ensancha un poco para cubrir el puño del guante.
    const ancho = lado === 'der' ? 1 + 0.2 * (this.pesoCerrojo ?? 0) : 1;
    ante.scale.set(ancho, 1, ancho);
    const dir = eje.multiplyScalar(k).addScaledVector(direccion.clone().normalize(), 1 - k).normalize();
    const codo = muneca.clone().addScaledVector(dir, LARGO_ANTEBRAZO - 0.012);
    ante.position.copy(codo);
    ante.quaternion.setFromUnitVectors(ARRIBA.clone().negate(), dir.negate());
  }
}

// Granada para la vista en primera persona: un bote con tapa, palanca y anilla, en el color de cada tipo
// (los mismos de render/granadas.js). Se sostiene con el agarre del cuchillo.
function crearGranadaMano() {
  const grupo = new THREE.Group();
  const materiales = {
    humo: new THREE.MeshStandardMaterial({ color: 0x6f7a62, roughness: 0.55, metalness: 0.4 }),
    cegadora: new THREE.MeshStandardMaterial({ color: 0x2e2f33, roughness: 0.5, metalness: 0.5 }),
  };
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9b4a6, roughness: 0.35, metalness: 0.85 });
  const cuerpo = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.1, 16), materiales.humo);
  const tapa = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.019, 0.018, 12), metal);
  tapa.position.y = 0.059;
  const palanca = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.08, 0.005), metal);
  palanca.position.set(0, 0.025, 0.027);
  palanca.rotation.x = -0.1;
  const anilla = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.0022, 6, 16), metal);
  anilla.position.set(-0.02, 0.068, 0);
  anilla.rotation.y = Math.PI / 2;
  grupo.add(cuerpo, tapa, palanca, anilla);
  grupo.position.y = 0.012;
  grupo.scale.setScalar(1.25);
  return { grupo, cuerpo, materiales };
}
