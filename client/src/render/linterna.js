// Linternas de los jugadores, solo en las partidas de noche. La propia sale desde los ojos; las ajenas, desde el pecho
// de cada personaje, con su foco visible. Las luces se crean al empezar y se apagan con la intensidad: agregarlas o
// quitarlas en plena partida obligaría a recompilar los materiales y daría un tirón.
import * as THREE from 'three';
import { rayoMundo } from '../../../shared/geometria.js';
import { alturaOjos } from '../../../shared/fisica.js';

const COLOR = 0xfff0d2;
const ALCANCE = 34, ANGULO = 0.42, FUERZA = 20, CAIDA = .75;
const LARGO_HAZ = 4.5;

function texturaFoco() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.16, 'rgba(255,244,214,.85)');
  r.addColorStop(.45, 'rgba(255,226,170,.2)'); r.addColorStop(1, 'rgba(255,220,160,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
// Haz tenue en el aire: cono con el vértice en el foco. Se apaga hacia la punta y hacia los bordes, sin contorno duro.
const geometriaHaz = () => new THREE.CylinderGeometry(.012, Math.tan(ANGULO) * .8, 1, 28, 1, true).rotateX(Math.PI / 2).translate(0, 0, -.5);
const materialHaz = () => new THREE.ShaderMaterial({
  uniforms: { color: { value: new THREE.Color(COLOR) } },
  vertexShader: `varying float vLargo; varying vec3 vNormal, vVista;
    void main() {
      vec4 p = modelViewMatrix * vec4(position, 1.0);
      vLargo = -position.z; vNormal = normalMatrix * normal; vVista = -p.xyz;
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `uniform vec3 color; varying float vLargo; varying vec3 vNormal, vVista;
    void main() {
      float borde = abs(dot(normalize(vNormal), normalize(vVista))), resto = 1.0 - clamp(vLargo, 0.0, 1.0);
      gl_FragColor = vec4(color, 0.13 * borde * borde * resto * resto);
    }`,
  blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide,
});

export class Linternas {
  // ajenas: cuántas luces de otros jugadores alumbran a la vez (el foco y el haz se ven en todos).
  constructor(escena, mapa, { ajenas = 1, sombra = 0 } = {}) {
    Object.assign(this, { escena, mapa, sombra });
    this.propia = this.crearLuz(0);
    this.luces = Array.from({ length: ajenas }, () => this.crearLuz(sombra));
    this.focos = [];
    this.textura = texturaFoco();
    this.haz = geometriaHaz();
    this.aire = materialHaz();
    for (let i = 0; i < ajenas; i++) this.foco(i).grupo.visible = false; // listos desde la carga (ver prepararEfectos)
  }

  crearLuz(sombra) {
    const luz = new THREE.SpotLight(COLOR, 0, ALCANCE, ANGULO, .85, CAIDA);
    if (sombra) {
      luz.castShadow = true;
      luz.shadow.mapSize.set(sombra, sombra);
      luz.shadow.camera.near = .12;
      luz.shadow.bias = -.0015;
      luz.shadow.normalBias = .03;
      luz.shadow.autoUpdate = false;
    }
    this.escena.add(luz, luz.target);
    return luz;
  }

  foco(i) {
    return this.focos[i] ??= (() => {
      const grupo = new THREE.Group();
      const brillo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.textura, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
      const haz = new THREE.Mesh(this.haz, this.aire);
      grupo.add(brillo, haz);
      this.escena.add(grupo);
      return { grupo, brillo, haz };
    })();
  }

  // Metros libres por delante. Sin sombras la luz atravesaría los muros: se corta un poco después del primero.
  libre(origen, dir) {
    return Math.min(ALCANCE, rayoMundo(this.mapa.cajas, ...origen, ...dir, ALCANCE)?.t ?? ALCANCE);
  }

  // propia: ¿encendida la de quien mira? otros: [{ estado, encendida }] de los demás personajes a la vista.
  actualizar(camara, propia, otros = [], conSombras = true) {
    const dir = camara.getWorldDirection(this._dir ??= new THREE.Vector3());
    this.propia.intensity = propia ? FUERZA : 0;
    if (propia) {
      this.propia.position.set(.14, -.16, 0).applyQuaternion(camara.quaternion).add(camara.position);
      this.propia.target.position.copy(camara.position).addScaledVector(dir, 12);
    }
    const lista = otros.filter((o) => o.encendida && o.estado).map(({ estado: s }) => {
      const cp = Math.cos(s.pitch || 0), d = new THREE.Vector3(-Math.sin(s.yaw) * cp, Math.sin(s.pitch || 0), -Math.cos(s.yaw) * cp);
      const alto = s.y + alturaOjos(s) - (s.tendido ? .02 : .3), centro = [s.x, alto, s.z];
      const libre = this.libre(centro, d.toArray()), fuera = Math.min(.34, Math.max(.05, libre - .1));
      const p = new THREE.Vector3(...centro).addScaledVector(d, fuera);
      return { d, p, libre: libre - fuera, lejos: p.distanceTo(camara.position) };
    }).sort((a, b) => a.lejos - b.lejos);
    this.luces.forEach((luz, i) => {
      const o = lista[i];
      luz.intensity = o ? FUERZA : 0;
      if (luz.castShadow) luz.shadow.autoUpdate = !!o;
      if (!o) return;
      luz.position.copy(o.p);
      luz.target.position.copy(o.p).addScaledVector(o.d, 10);
      luz.distance = luz.castShadow && conSombras ? ALCANCE : Math.min(ALCANCE, o.libre * 1.25 + 1);
    });
    for (let i = 0; i < Math.max(lista.length, this.focos.length); i++) {
      const f = this.foco(i), o = lista[i];
      f.grupo.visible = !!o;
      if (!o) continue;
      f.grupo.position.copy(o.p);
      // De frente encandila; de lado apenas se ve el foco.
      const frente = Math.max(0, o.d.dot(camara.position.clone().sub(o.p).normalize()));
      f.brillo.scale.setScalar(.16 + .3 * frente + (.5 + o.lejos * .045) * frente ** 6);
      f.brillo.material.opacity = .35 + .65 * frente;
      f.haz.quaternion.setFromUnitVectors(this._frente ??= new THREE.Vector3(0, 0, -1), o.d);
      f.haz.scale.setScalar(Math.max(.1, Math.min(LARGO_HAZ, o.libre)));
    }
  }
}
