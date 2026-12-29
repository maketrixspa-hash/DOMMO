import { Desplome, ObjetoSuelto, P } from './desplome.js';
import { alturaTerreno, ladera } from '../../../shared/terreno.js';
import * as THREE from 'three';
import { crearArma, crearCuchillo } from './arma.js';
import { texturaDestello } from './texturas.js';
import { poseGolpe } from './brazos.js';
import { montarAvatar } from './avatar.js';
import { conLuzBorde } from './sombreado.js';
import { PERFILES } from '../perfiles.js';
import { iniciarMarcha, moverPiernas, presentacion } from './locomocion.js';
export { PERFILES };

const lerp = (a, b, t) => a + (b - a) * t;
const suave = (t) => t * t * (3 - 2 * t);
const ABAJO = new THREE.Vector3(0, -1, 0);
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _q = new THREE.Quaternion();
// Cinemática inversa de dos huesos en el espacio del padre del hombro.
const _dirBrazo = new THREE.Vector3();
// Caída: puntos del cuerpo en el marco del grupo, y qué puntos mueven cada lado.
const CENTRO_CABEZA = [0, .1, -.01], PUNTA_PIE = [0, -.105, -.17];
const LADOS_CAIDA = [['izq', P.SI, P.EI, P.MI, P.HI, P.RI, P.TI, P.PI], ['der', P.SD, P.ED, P.MD, P.HD, P.RD, P.TD, P.PD]];
const _puntos = [], _puntosArma = [], _lateral = new THREE.Vector3(), _ejeCabeza = new THREE.Vector3(CENTRO_CABEZA[0], CENTRO_CABEZA[1] + .06, CENTRO_CABEZA[2]).normalize();
const [_qInicio, _qPelvis, _qPecho, _qInverso, _qNuca, _qHueso, _qMuslo, _qCanilla, _qPie] = Array.from({ length: 9 }, () => new THREE.Quaternion());
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _base = new THREE.Matrix4();
// Orientación con x a lo largo de `x` e y hacia `y`. fijarY: manda y (huesos largos), y x se ajusta a ella.
function marco(q, x, y, fijarY = false) {
  if (fijarY) { _y.copy(y).normalize(); _x.copy(x).addScaledVector(_y, -x.dot(_y)).normalize(); }
  else { _x.copy(x).normalize(); _y.copy(y).addScaledVector(_x, -y.dot(_x)).normalize(); }
  return q.setFromRotationMatrix(_base.makeBasis(_x, _y, _z.crossVectors(_x, _y)));
}
// El pie apunta adelante y abajo respecto del tobillo: giro que lleva ese eje a la planta horizontal.
const _piePlano = marco(new THREE.Quaternion(), new THREE.Vector3(1, 0, 0), new THREE.Vector3(...PUNTA_PIE).negate(), true).invert();
const _giroMano = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.48, 0, -1.37, 'ZXY'));
const poloIzq = new THREE.Vector3(), poloDer = new THREE.Vector3();

const _m = new THREE.Matrix4(), _escala = new THREE.Vector3(), _ejeY = new THREE.Vector3(0, 1, 0), _ladera = new THREE.Quaternion();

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


export class Personaje {
  constructor(id, { sombras = true, arma = 'm4a1' } = {}) {
    this.id = id;
    this.perfil = PERFILES[id];
    this.militar = id === 'andes' || id === 'condor';
    const raiz = (this.grupo = new THREE.Group());
    const pivote = (this.pivote = new THREE.Group()); // inclina el cuerpo entero en las lomas
    raiz.add(pivote);
    montarAvatar(this);
    raiz.traverse((x) => { if (x.isMesh) conLuzBorde(x.material); }); // cuerpo, rostro y equipo; el arma no

    // Arma.
    this.fusil = crearArma(arma, { detalle: 'bajo' });
    // Punto más atrasado del arma (cantonera de la culata) en su propio marco.
    this.fusil.grupo.updateMatrixWorld(true);
    this.culataZ = new THREE.Box3().setFromObject(this.fusil.grupo).max.z;
    this.fusil.grupo.rotation.order = 'YXZ'; // giro del torso compensado primero, luego la puntería vertical
    this.giroTorso = 0;
    this.fusil.grupo.position.set(0.065, 0.27, this.fondoFusil);
    this.columna.add(this.fusil.grupo);
    this.posCargador = this.fusil.cargador.position.clone();
    this.agarreMano = {};
    this.reposoManoIzq = this.manos.izq.grupo.quaternion.clone();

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
    iniciarMarcha(this);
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

  // golpe: { dir: [x, y, z] hacia donde iba la bala, zona, fuerza }. El cuerpo cae con física (ver desplome.js).
  morir(golpe = null) {
    if (this.muerto) {
      // En línea la foto de la sala puede llegar antes que el evento con el balazo.
      if (golpe && this.tMuerte < .15) this.desplome.golpear(golpe);
      return;
    }
    this.muerto = true;
    this.tMuerte = 0;
    this.recarga = -1;
    this.grupo.updateWorldMatrix(true, true);
    const en = (o, x = 0, y = 0, z = 0) => o.localToWorld(new THREE.Vector3(x, y, z)).toArray();
    const { izq, der } = this.piernas, bi = this.brazos.izq, bd = this.brazos.der;
    const yaw = this.grupo.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw), vf = this.pasoFrontal, vl = this.pasoLateral;
    this.desplome = new Desplome([
      en(this.columna), en(izq.cadera), en(der.cadera), en(bi.hombro), en(bd.hombro), en(this.cuello), en(this.cabeza, ...CENTRO_CABEZA),
      en(bi.codo), en(bd.codo), en(bi.mano), en(bd.mano), en(izq.rodilla), en(der.rodilla), en(izq.tobillo), en(der.tobillo),
      en(izq.tobillo, ...PUNTA_PIE), en(der.tobillo, ...PUNTA_PIE),
    ], { cajas: this.mapa?.cajas ?? [], velocidad: [vl * c - vf * s, 0, -vl * s - vf * c], golpe });
    this.poseAlMorir = new Map([this.cadera, this.columna, this.cuello, this.cabeza, izq.cadera, izq.rodilla, izq.tobillo, der.cadera, der.rodilla, der.tobillo]
      .map((h) => [h, h.quaternion.clone()]));
    // El giro que traía la pelvis (tendido o barrida) pasa a los puntos: desde aquí manda el cuerpo que cae.
    this.pivoteAlMorir = this.pivote.quaternion.clone();
  }

  // Tendido, deslizándose o caído en una loma: el cuerpo entero toma la inclinación del suelo, sin enterrarse.
  apoyarLadera(peso) {
    this.pivote.position.y = 0;
    const t = this.mapa?.cajas.terreno;
    if (!t || peso < .001) return;
    const {x,y,z} = this.grupo.position, yaw = this.grupo.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw);
    const centro = alturaTerreno(t,x,z), h = (lx,lz) => centro + ladera(t, x,z, x+lx*c+lz*s, z-lx*s+lz*c);
    if (Math.abs(y-centro) > .3) return; // sobre una caja o en el aire
    const largo = (h(0,.8)-h(0,-.8))/1.6, ancho = (h(.45,0)-h(-.45,0))/.9;
    _q.setFromUnitVectors(_ejeY, _v1.set(-ancho,1,-largo).normalize());
    this.pivote.quaternion.premultiply(_ladera.identity().slerp(_q, Math.min(1,peso)));
    let alza = 0; // en una loma curva, lo que sobresale entre los apoyos
    for (let lz = -.9; lz <= .91; lz += .3) for (const lx of [-.25,.25]) alza = Math.max(alza, h(lx,lz)-centro-ancho*lx-largo*lz);
    this.pivote.position.y = alza*Math.min(1,peso);
  }

  caer(dt) {
    this.tMuerte += dt;
    const d = this.desplome, conFusil = this.arma !== 'cuchillo';
    this.destello.visible = false;
    this.cuchillo.visible = !conFusil && this.tMuerte < .35;
    if (conFusil && !this.armaSuelta && this.tMuerte > .09) this.soltarArma();
    d.avanzar(dt);
    this.armaSuelta?.avanzar(dt);
    if (d.dormido && this.posado) return;
    this.posado = d.dormido && (!this.armaSuelta || this.armaSuelta.dormido);
    this.grupo.updateMatrixWorld();
    const inversa = _m.copy(this.grupo.matrixWorld).invert(), q = d.p.map((x, i) => (_puntos[i] ??= new THREE.Vector3()).fromArray(x).applyMatrix4(inversa));
    this.pivote.position.set(0, 0, 0);
    this.pivote.quaternion.identity();
    const asentar = suave(Math.min(1, this.tMuerte / .22));
    const poner = (hueso, meta, alivio = this.pivoteAlMorir) => {
      if (asentar >= 1) { hueso.quaternion.copy(meta); return; }
      _qInicio.copy(this.poseAlMorir.get(hueso));
      if (hueso === this.cadera) _qInicio.premultiply(alivio);
      hueso.quaternion.copy(_qInicio.slerp(meta, asentar));
    };
    // Pelvis y pecho: el eje entre caderas u hombros y el que sube por la columna.
    const lateral = _lateral.subVectors(q[P.HD], q[P.HI]);
    const qPelvis = marco(_qPelvis, lateral, _v1.copy(q[P.C]).multiplyScalar(2).sub(q[P.HI]).sub(q[P.HD]));
    this.cadera.position.copy(q[P.C]).addScaledVector(_v2.set(0, 1, 0).applyQuaternion(qPelvis), -this.columna.position.y);
    poner(this.cadera, qPelvis);
    const qPecho = marco(_qPecho, _v1.subVectors(q[P.SD], q[P.SI]), _v2.subVectors(q[P.N], q[P.C]));
    poner(this.columna, _q.copy(qPelvis).invert().multiply(qPecho));
    // La cabeza cuelga: medio doblez en el cuello y medio en la nuca.
    const invPecho = _qInverso.copy(qPecho).invert();
    const nuca = _qNuca.setFromUnitVectors(_ejeCabeza, _v1.subVectors(q[P.K], q[P.N]).normalize().applyQuaternion(invPecho));
    _q.identity().slerp(nuca, .5);
    poner(this.cuello, _q);
    poner(this.cabeza, _qPie.copy(_q).invert().multiply(nuca));
    for (const [l, S, E, M, H, R, T, U] of LADOS_CAIDA) {
      // Brazos: giro mínimo desde la pose anterior, así no saltan cuando quedan sobre la cabeza.
      const { hombro, codo, mano } = this.brazos[l];
      _v1.subVectors(q[E], q[S]).normalize().applyQuaternion(invPecho);
      hombro.quaternion.premultiply(_q.setFromUnitVectors(_v2.copy(ABAJO).applyQuaternion(hombro.quaternion), _v1)).normalize();
      _qHueso.copy(qPecho).multiply(hombro.quaternion).invert();
      _v1.subVectors(q[M], q[E]).normalize().applyQuaternion(_qHueso);
      codo.quaternion.premultiply(_q.setFromUnitVectors(_v2.copy(ABAJO).applyQuaternion(codo.quaternion), _v1)).normalize();
      mano.quaternion.slerp(_ladera.identity(), 1 - Math.exp(-dt * 6));
      // Piernas: la rodilla dobla sobre el eje de las caderas.
      const p = this.piernas[l];
      const qMuslo = marco(_qMuslo, lateral, _v1.subVectors(q[H], q[R]), true);
      poner(p.cadera, _q.copy(qPelvis).invert().multiply(qMuslo));
      const qCanilla = marco(_qCanilla, lateral, _v1.subVectors(q[R], q[T]), true);
      poner(p.rodilla, _q.copy(qMuslo).invert().multiply(qCanilla));
      const qPie = marco(_qPie, lateral, _v1.subVectors(q[T], q[U]), true).multiply(_piePlano);
      poner(p.tobillo, _q.copy(qCanilla).invert().multiply(qPie));
    }
    if (this.armaSuelta) this.posarArma(inversa);
    this.sincronizarClaviculas();
  }

  soltarArma() {
    const g = this.fusil.grupo;
    g.updateWorldMatrix(true, false);
    const b = this.fusil.boca.position;
    this.puntosArma = [b.clone(), new THREE.Vector3(0, b.y - .02, this.culataZ), new THREE.Vector3(0, -.11, -.1)];
    const c = this.desplome;
    this.armaSuelta = new ObjetoSuelto(this.puntosArma.map((x) => x.clone().applyMatrix4(g.matrixWorld).toArray()), { cajas: this.mapa?.cajas ?? [], velocidad: c.v[P.MD].map((x) => x * .6) });
    this.grupo.attach(g);
    g.visible = true;
  }

  posarArma(inversa) {
    const [a, b, c] = this.armaSuelta.p.map((x, i) => (_puntosArma[i] ??= new THREE.Vector3()).fromArray(x).applyMatrix4(inversa));
    const g = this.fusil.grupo, [la, lb, lc] = this.puntosArma;
    marco(_q, _v1.subVectors(b, a), _v2.subVectors(a, c));
    marco(_qHueso, _v1.subVectors(lb, la), _v2.subVectors(la, lc));
    g.quaternion.copy(_q.multiply(_qHueso.invert()));
    g.position.copy(a).sub(_v1.copy(la).applyQuaternion(g.quaternion));
  }

  revivir() {
    this.muerto = this.posado = false;
    this.desplome = null;
    this.tMuerte = 0;
    if (this.armaSuelta) {
      this.armaSuelta = null;
      this.columna.add(this.fusil.grupo);
      this.fusil.grupo.rotation.set(0, 0, 0);
      this.fusil.grupo.position.set(0.065, 0.27, this.fondoFusil);
    }
    // La caída giró todos los huesos: se parte de nuevo desde la postura de reposo, sin restos de la muerte anterior.
    for (const h of this.esqueleto.bones) if (!h.name.startsWith('clavicula')) h.rotation.set(0, 0, 0);
    this.agachadoSuave = this.tendidoSuave = this.aireSuave = this.inclinacionSuave = 0;
    this.pasoFrontal = this.pasoLateral = 0;
    iniciarMarcha(this);
    this.pivote.rotation.set(0, 0, 0);
    this.pivote.position.set(0, 0, 0);
  }

  // e: { adelante, derecha (velocidad local en m/s), agachado, tendido, barrida (s restantes), enSuelo, pitch, inclinacion (-1..1) }
  actualizar(dt, e) {
    dt = Math.min(0.1, Math.max(0, dt || 0));
    if (e.mapa) this.mapa = e.mapa;
    if (this.muerto) { this.caer(dt); return; }
    this.t += dt;
    const k = 1 - Math.exp(-dt * 12);
    this.pasoFrontal = lerp(this.pasoFrontal, e.adelante || 0, k);
    this.pasoLateral = lerp(this.pasoLateral, e.derecha || 0, k);
    const v = Math.hypot(this.pasoFrontal, this.pasoLateral);
    this.agachadoSuave = lerp(this.agachadoSuave, e.agachado ? 1 : (e.flexion ?? 0), k);
    this.aireSuave = lerp(this.aireSuave, e.enSuelo === false ? 1 : 0, k);
    const marcha = this.marcha;
    marcha.fraccionTendido = THREE.MathUtils.clamp(marcha.fraccionTendido + (e.tendido ? dt / .32 : -dt / .39), 0, 1);
    this.tendidoSuave = suave(marcha.fraccionTendido);
    const pr = this.tendidoSuave, ag = this.agachadoSuave * (1 - pr), aire = this.aireSuave;
    moverPiernas(this, dt, e);
    const { ritmo: carrera, gateo, barrida } = marcha;
    const erguido = (1 - pr) * (1 - barrida);
    const amp = Math.min(1, v / 5.2) * (0.75 - 0.35 * ag) * (1 - aire) * erguido;
    const zancada = Math.sin(this.fase - .34) * carrera * marcha.gesto;
    const balanceo = marcha.hombro * marcha.actividad * marcha.frontal * (1 - pr)
      - .85 * marcha.torsionSuelo;
    if (this.enPresentacion) {
      this.cabeza.rotation.set(0,0,0);
      this.cuello.rotation.set(0,0,0);
      this.brazos.izq.mano.rotation.set(0,0,0);
      this.brazos.der.mano.rotation.set(0,0,0);
      this.enPresentacion = false;
    }
    // Torso: respiración, inclinación al correr, puntería vertical, retroceso y sacudida por impacto.
    this.retroceso = Math.max(0, this.retroceso - dt * 10);
    this.sacudida = Math.max(0, this.sacudida - dt * 6);
    const pitch = e.pitch || 0;
    // Ceder al arrancar, recibir el peso al frenar y recostarse sobre la
    // cadera en la barrida. El cuello compensa la inclinación de los hombros.
    const respirar = Math.sin(this.t * marcha.respiracion + marcha.desfase);
    const inclinacion = (marcha.pecho + .16 * ag + marcha.impulso + .07 * marcha.impacto) * erguido
      - marcha.reclinado - .043 * pr + .11 * Math.sin(pr * Math.PI);
    this.columna.rotation.x = respirar * .014 - inclinacion + pitch * .6 + this.retroceso * .06 + this.sacudida * .15;
    // Postura de tiro: el torso gira con el arma en las manos (menos tendido) y la cabeza sigue mirando al frente.
    const pistola = !!this.fusil.agarre?.pistola;
    const P = pistola ? POSTURA.pistola : POSTURA.fusil;
    const giroObjetivo = this.arma === 'cuchillo' ? 0 : P.giro * (1 - pr);
    this.giroTorso += (giroObjetivo - this.giroTorso) * (1 - Math.exp(-dt * 10));
    this.columna.rotation.y = -this.cadera.rotation.y + this.giroTorso + balanceo;
    this.cuello.rotation.y = -this.giroTorso - balanceo + .055 * marcha.giro * erguido;
    // Asomarse: el torso se ladea hacia el lado (x local = derecha); tendido no se inclina.
    this.inclinacionSuave = lerp(this.inclinacionSuave ?? 0, (e.inclinacion || 0) * erguido, k);
    // Asomarse: el torso se corre y se inclina para que la cabeza quede donde el servidor pone su zona de impacto
    // (0,36 m al costado en shared/impactos.js); las piernas no se mueven, igual que sus zonas.
    this.columnaX0 ??= this.columna.position.x;
    this.columna.position.x = this.columnaX0 + this.inclinacionSuave * 0.1;
    const ladeo = (-.031 * marcha.actividad * marcha.apoyo - marcha.cambioLateral
      - .067 * marcha.lateral * marcha.actividad) * erguido - marcha.ladeoBarrida;
    this.columna.rotation.z = ladeo + this.sacudida * .1 * Math.sin(this.t * 40) - this.inclinacionSuave * .5;
    // Los hombros absorben la zancada antes de que llegue a la cabeza.
    this.cuello.rotation.x = -.028 * zancada - .055 * marcha.impulso;
    this.cabeza.rotation.z = -.58 * ladeo - .56 * marcha.torsionSuelo;
    const giroAhora = this.grupo.rotation.y;
    const giroPrevio = this.yawPrevio ?? giroAhora;
    const diferencia = Math.atan2(Math.sin(giroAhora-giroPrevio),Math.cos(giroAhora-giroPrevio));
    this.yawPrevio = giroAhora;
    this.anticipacion = THREE.MathUtils.clamp((this.anticipacion ?? 0)*Math.exp(-9*dt) + diferencia*.59, -.34, .34);
    const descanso = (1-marcha.actividad)*erguido;
    this.cabeza.rotation.y = -.026*zancada + this.anticipacion + .058*descanso*Math.sin(this.t*1.25);
    this.columna.rotation.x += .015*respirar*descanso;
    this.columna.rotation.z += marcha.lateral*.034*amp;
    const cara = this.rostro ?? this.cuerpo;
    if (cara.morphTargetInfluences?.length) {
      this.gesto = Math.max(this.sacudida, (this.gesto ?? 0)*Math.exp(-5*dt));
      cara.morphTargetInfluences[0] = Math.min(1, this.gesto + .13*Math.abs(respirar)*amp);
    }
    this.cabeza.rotation.x = pitch * .4 + .83 * inclinacion + 1.14 * pr;
    this.fusil.grupo.rotation.x = pitch * .4 + inclinacion + 1.36 * pr - .058 * carrera + .024 * zancada;
    // El arma queda fija respecto del cuerpo sin girar: su posición se lleva al marco girado del torso.
    const enCuerpo = pistola ? new THREE.Vector3(...P.arma) : new THREE.Vector3(P.culata[0], P.culata[1], P.culata[2] - this.culataZ);
    // Con el pecho horizontal, los brazos se extienden por delante de la
    // cabeza. Girar la referencia con la postura evita atravesar el suelo.
    enCuerpo.y -= enCuerpo.z * Math.sin(1.36 * pr);
    enCuerpo.z = lerp(enCuerpo.z, -.034, pr);
    enCuerpo.x += .034 * zancada - .038 * marcha.torsionSuelo;
    enCuerpo.z += carrera * (.041 + .017 * Math.cos(this.fase - .28)) + .036 * barrida;
    enCuerpo.y -= .052 * carrera + .013 * barrida;
    enCuerpo.z += this.retroceso * 0.03;
    enCuerpo.y += Math.cos(2 * this.fase) * amp * 0.017;
    this.fusil.grupo.position.copy(enCuerpo.applyAxisAngle(_ejeY, -this.giroTorso));
    this.fusil.grupo.rotation.y = -this.giroTorso;

    // Recarga: el fusil se inclina y la mano izquierda cambia el cargador.
    let manoIzq = null;
    this.fusil.cargador.visible = true;
    this.fusil.cargador.position.copy(this.posCargador);
    this.fusil.grupo.rotation.z = .047 * zancada - .058 * marcha.lider * barrida;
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
    this.cuchillo.visible = conCuchillo;
    this.fusil.grupo.visible = !conCuchillo;

    this.pivote.rotation.set(0, 0, 0);
    this.apoyarLadera(Math.max(pr, barrida));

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
      // Plantar la muñeca a una altura real sobre el suelo, compensando
      // la inclinación y la torsión de la columna en el espacio de la pelvis.
      const apoyo = marcha.apoyoMano;
      this.objetivoDer.y -= (apoyo - .5) * gateo * .061;
      this.objetivoIzq.x = lerp(this.objetivoIzq.x, -.232 - .072 * (1 - apoyo), gateo);
      this.objetivoIzq.y = lerp(this.objetivoIzq.y, .373 + .39 * apoyo, gateo);
      _q.copy(this.cadera.quaternion).multiply(this.columna.quaternion);
      const origenY = this.cadera.position.y + _v1.copy(this.columna.position).applyQuaternion(this.cadera.quaternion).y;
      const normal = _v2.set(0, 1, 0).applyQuaternion(_q.invert());
      const altura = .048 + Math.max(0, marcha.alzaMano - .019) * 1.3;
      const z = (altura - origenY - normal.x * this.objetivoIzq.x - normal.y * this.objetivoIzq.y) / Math.max(.6, normal.z);
      this.objetivoIzq.z = lerp(this.objetivoIzq.z, THREE.MathUtils.clamp(z, -.39, -.08), gateo);
    }
    // Al bajar el pecho los codos siguen apuntando al piso del mundo.
    const abajo = Math.sin(pr * Math.PI / 2), atras = Math.cos(pr * Math.PI / 2);
    poloDer.set(.7 - pr * .35, -atras + .08 * zancada, .4 * atras - abajo);
    poloIzq.set(-.5 + pr * .22, -atras - .08 * zancada, .1 * atras - abajo);
    // La flexión alterna en el plano del suelo. Un polo vertical enterraría
    // el codo al recoger la mano junto al pecho.
    poloIzq.x -= gateo * (.88 - .42 * marcha.apoyoMano);
    poloIzq.z += gateo * .54;
    poloDer.x += .35 * gateo;
    poloDer.z += .43 * gateo;
    ik(this.brazos.der.hombro, this.brazos.der.codo, this.objetivoDer, poloDer, this.largoBrazo, this.largoAntebrazo + (sujetar.der ? 0 : 0.045));
    ik(this.brazos.izq.hombro, this.brazos.izq.codo, this.objetivoIzq, poloIzq, this.largoBrazo, this.largoAntebrazo + (sujetar.izq ? 0 : 0.045 * (1 - gateo)));
    const brazo = this.brazos.izq;
    brazo.mano.quaternion.identity();
    if (gateo > .01 && this.recarga < 0) {
      // Alinear los dedos con la dirección de avance durante el apoyo.
      _q.copy(this.cadera.quaternion).multiply(this.columna.quaternion)
        .multiply(brazo.hombro.quaternion).multiply(brazo.codo.quaternion).invert();
      _q.multiply(_giroMano);
      brazo.mano.quaternion.slerp(_q, gateo);
    }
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

  // Movimiento libre del visor y de las fichas.
  presentar() {
    this.enPresentacion = true;
    this.fusil.grupo.visible = false;
    presentacion(this);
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

  }
}
