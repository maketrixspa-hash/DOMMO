import { rayoMundo } from '../../../shared/geometria.js';
import { alturaApoyo } from './detalle.js';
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
const _poloCaida = new THREE.Vector3();
const _hombroCaida = new THREE.Quaternion(), _codoCaida = new THREE.Quaternion();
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
    const pivote = (this.pivote = new THREE.Group()); // para la caída al morir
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

  morir() {
    if (this.muerto) return;
    this.muerto = true;
    this.tMuerte = 0;
    this.recarga = -1;
    const huesos = [this.cadera, this.columna, this.cuello, this.cabeza];
    for (const l of ['izq','der']) {
      const { cadera, rodilla, tobillo } = this.piernas[l];
      const { hombro, codo, mano } = this.brazos[l];
      huesos.push(cadera, rodilla, tobillo, hombro, codo, mano);
    }
    this.objetivoCaida ??= new THREE.Vector3();
    const {x,y,z} = this.grupo.position, yaw = this.grupo.rotation.y;
    let giro = 0, desnivel = 0;
    if (this.mapa) {
      let mejor = -Infinity;
      for (const a of [0,1.38,-1.38,Math.PI]) {
        const dx = Math.sin(yaw+a), dz = Math.cos(yaw+a);
        const pared = rayoMundo(this.mapa.cajas, x,y+.45,z,dx,0,dz,1.42,b=>b.colision);
        const px = x+dx*.8, pz = z+dz*.8, t = this.mapa.cajas.terreno;
        // La ladera la sigue el cuerpo entero (apoyarLadera); aquí solo cuentan bordes y peldaños.
        const nivel = alturaApoyo(this.mapa,px,y,pz) - alturaTerreno(t,px,pz) + alturaTerreno(t,x,z);
        const valor = (pared?.t ?? 1.42)-Math.abs(nivel)-.06*Math.abs(a);
        if (valor > mejor) { giro=a; desnivel=nivel; mejor=valor; }
      }
    }
    this.caida = {
      giro, desnivel,
      inicio: new Map(huesos.map(h => [h, h.quaternion.clone()])),
      pelvis: this.cadera.position.clone(),
      lado: Math.abs(this.pasoLateral) > .4 ? Math.sign(this.pasoLateral) : Math.cos(this.fase) > 0 ? 1 : -1,
      tendido: this.tendidoSuave > .52,
    };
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
    const t = this.tMuerte = Math.min(1.2, this.tMuerte + dt);
    const { inicio, pelvis, lado, tendido } = this.caida;
    const tramo = (desde, hasta) => THREE.MathUtils.smoothstep(t, desde, hasta);
    const doblar = tramo(0, .32);
    const suelo = tendido ? tramo(0,.31) : tramo(.16,.71);
    this.pivote.rotation.y = suelo*this.caida.giro;
    this.pivote.rotation.x = -suelo*this.caida.desnivel*Math.cos(this.caida.giro);
    this.pivote.rotation.z = suelo*this.caida.desnivel*Math.sin(this.caida.giro);
    this.apoyarLadera(tendido ? 1 : suelo);
    const golpe = tramo(.66,.76) * (1 - tramo(.76,.96));
    const soltar = tramo(.1,.85);
    const girar = (h, peso, x, y = 0, z = 0) => {
      h.rotation.set(x, y, z);
      h.quaternion.slerp(inicio.get(h), 1 - peso);
    };
    // La pelvis baja antes que el pecho. El brazo exterior y la cabeza
    // terminan de asentarse tras el contacto del cuerpo con el suelo.
    const altura = tendido ? .18 : .166 + golpe*.024;
    this.cadera.position.set(lerp(pelvis.x, lado*.14, suelo),
      lerp(pelvis.y - (tendido ? 0 : .156*doblar), altura, suelo) + (tendido ? 0 : .09*Math.sin(Math.PI*suelo)),
      lerp(pelvis.z, tendido ? .06 : .34, suelo));
    girar(this.cadera, suelo, tendido ? -1.56 : 1.56, lado*.054, lado*.086);
    girar(this.columna, doblar, tendido ? .02 : -.32*(1-suelo) - golpe*.09, -lado*.054, lado*.09);
    girar(this.cuello, soltar, .06, lado*.21);
    girar(this.cabeza, tramo(.12,.92), (tendido ? .04 : -.08) + .13*golpe, lado*.48, -.1*lado);
    for (const [l,s] of [['izq',-1],['der',1]]) {
      const { cadera, rodilla, tobillo } = this.piernas[l];
      const { hombro, codo, mano } = this.brazos[l];
      const exterior = lado === s;
      const liberar = tramo(exterior ? .02 : .13, exterior ? .68 : .84);
      const flex = exterior ? .22 : .44;
      girar(cadera, doblar, tendido ? .03 : lerp(.91,flex,soltar), -s*.18, s*(exterior ? .34 : .17));
      girar(rodilla, doblar, tendido ? -.12 : lerp(-1.62,-flex*2.13,soltar));
      girar(tobillo, doblar, tendido ? .25 : .56*(1-soltar), s*.28);
      girar(hombro, liberar, tendido ? -.27 : .14, 0, s*(tendido ? 2.02 : exterior ? 1.29 : .58));
      girar(codo, liberar, tendido ? -.09 : .017, 0, s*(exterior ? .64 : .22));
      girar(mano, liberar, .04);
      // Corregir el arco si la muñeca va a cruzar el piso, sobre todo
      // cuando el movimiento parte desde los codos y no de pie.
      if (tendido || suelo > .65) {
        _q.copy(this.cadera.quaternion).multiply(this.columna.quaternion);
        const normal = _v1.set(0, 1, 0).applyQuaternion(_q.invert());
        const origen = this.cadera.position.y + _v2.copy(this.columna.position).applyQuaternion(this.cadera.quaternion).y;
        const meta = this.objetivoCaida.copy(mano.position).applyQuaternion(codo.quaternion)
          .add(codo.position).applyQuaternion(hombro.quaternion).add(hombro.position);
        const y = origen + normal.dot(meta);
        const ajuste = Math.max(.066 - y, (.076 - y) * tramo(.71,1));
        if (Math.abs(ajuste) < .0001) continue;
        _hombroCaida.copy(hombro.quaternion);
        _codoCaida.copy(codo.quaternion);
        meta.addScaledVector(normal, ajuste);
        ik(hombro, codo, meta, _poloCaida.set(s, .12, tendido ? -.58 : .58), this.largoBrazo, this.largoAntebrazo);
        const conservar = 1 - THREE.MathUtils.smoothstep(Math.abs(ajuste), 0, .042);
        hombro.quaternion.slerp(_hombroCaida, conservar);
        codo.quaternion.slerp(_codoCaida, conservar);
      }
    }
    this.sincronizarClaviculas();
  }

  revivir() {
    this.muerto = false;
    this.caida = null;
    this.tMuerte = 0;
    this.agachadoSuave = this.tendidoSuave = this.aireSuave = this.inclinacionSuave = 0;
    this.pasoFrontal = this.pasoLateral = 0;
    iniciarMarcha(this);
    this.pivote.rotation.set(0, 0, 0);
    this.pivote.position.set(0, 0, 0);
  }

  // e: { adelante, derecha (velocidad local en m/s), agachado, tendido, barrida (s restantes), enSuelo, pitch, inclinacion (-1..1) }
  actualizar(dt, e) {
    dt = Math.min(0.1, Math.max(0, dt || 0));
    this.t += dt;
    const k = 1 - Math.exp(-dt * 12);
    this.pasoFrontal = lerp(this.pasoFrontal, e.adelante || 0, k);
    this.pasoLateral = lerp(this.pasoLateral, e.derecha || 0, k);
    const v = Math.hypot(this.pasoFrontal, this.pasoLateral);
    this.agachadoSuave = lerp(this.agachadoSuave, e.agachado ? 1 : (e.flexion ?? 0), k);
    this.aireSuave = lerp(this.aireSuave, e.enSuelo === false ? 1 : 0, k);
    if (e.mapa) this.mapa = e.mapa;
    const marcha = this.marcha;
    if (!this.muerto) {
      marcha.fraccionTendido = THREE.MathUtils.clamp(marcha.fraccionTendido + (e.tendido ? dt / .32 : -dt / .39), 0, 1);
      this.tendidoSuave = suave(marcha.fraccionTendido);
    }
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
    const giroObjetivo = this.arma === 'cuchillo' || this.muerto ? 0 : P.giro * (1 - pr);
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
    const armaVisible = !this.muerto || this.tMuerte < 0.35;
    this.cuchillo.visible = conCuchillo && armaVisible;
    this.fusil.grupo.visible = !conCuchillo && armaVisible;

    if (this.muerto) { this.caer(dt); return; }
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
