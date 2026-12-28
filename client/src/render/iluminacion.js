// Luz natural de tarde: cielo físico, sol cálido con sombras suaves, rebote del suelo y mapa de entorno
// generado desde el mismo cielo (da reflejos coherentes al acero y luz ambiental a los personajes).
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { calidadActual } from './materiales.js';

// Sol bajo desde el oeste-suroeste.
export const SOL = { elevacion: 18, azimut: 245 };

export function direccionSol() {
  const fi = THREE.MathUtils.degToRad(90 - SOL.elevacion), th = THREE.MathUtils.degToRad(SOL.azimut);
  return new THREE.Vector3().setFromSphericalCoords(1, fi, th);
}

const entornos = new WeakMap();
// Mapa de entorno prefiltrado a partir del cielo (se genera una vez y se comparte con la vista en primera persona).
export function entornoCielo(renderer) {
  if (entornos.has(renderer)) return entornos.get(renderer);
  const escena = new THREE.Scene();
  const cielo = crearCieloFisico();
  escena.add(cielo);
  // Suelo cálido para que el rebote venga de abajo con el color de la tierra.
  const suelo = new THREE.Mesh(new THREE.CircleGeometry(5000, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6e5a44 }));
  suelo.position.y = -10;
  escena.add(suelo);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const entorno = pmrem.fromScene(escena, 0, 0.1, 10000).texture;
  entornos.set(renderer, entorno);
  pmrem.dispose();
  return entorno;
}

function crearCieloFisico(nieve = false) {
  const cielo = new Sky();
  cielo.scale.setScalar(4500);
  const u = cielo.material.uniforms;
  u.turbidity.value = 2.2;
  u.rayleigh.value = 2.8;
  u.mieCoefficient.value = 0.003;
  u.mieDirectionalG.value = 0.82;
  u.sunPosition.value.copy(direccionSol());
  if (!nieve) {
    cielo.material.fragmentShader = cielo.material.fragmentShader.replace(
      'gl_FragColor = vec4( retColor, 1.0 );',
      `float altura = max( 0.0, direction.y );
       vec3 horizonte = mix( vec3( 0.51, 0.29, 0.31 ), vec3( 1.18, 0.48, 0.22 ), pow( max( 0.0, cosTheta ), 5.0 ) );
       vec3 colorTarde = mix( horizonte, vec3( 0.17, 0.19, 0.37 ), smoothstep( 0.0, 0.65, altura ) );
       retColor = mix( colorTarde, retColor, 0.35 + 0.65 * sundisk );
       gl_FragColor = vec4( retColor, 1.0 );`,
    );
  }
  return cielo;
}

// Devuelve las luces y el cielo visibles de la escena de juego.
export function crearLuzTarde({ sombras = true, nieve = false, ligero = false, ambiente = null } = {}) {
  const q = calidadActual();
  const grupo = new THREE.Group();
  const cielo = ligero || ambiente ? new THREE.Mesh(new THREE.SphereGeometry(470, ambiente?.panorama ? 48 : 18, ambiente?.panorama ? 32 : 10), new THREE.MeshBasicMaterial({
    color: ambiente?.cielo ?? (nieve ? 0xb1c3d6 : 0xa9a6b3), side: THREE.BackSide, fog: false,
  })) : crearCieloFisico(nieve);
  if (ambiente?.horizonte) {
    const geo = cielo.geometry, pos = geo.attributes.position, rgb = [];
    const horizonte = new THREE.Color(ambiente.horizonte);
    const alto = new THREE.Color(ambiente.cielo);
    const color = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const altura = THREE.MathUtils.smoothstep(pos.getY(i) / 470, -.12, .58);
      color.copy(horizonte).lerp(alto, altura);
      rgb.push(color.r, color.g, color.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
    cielo.material.color.set(0xffffff);
    cielo.material.vertexColors = true;
  }
  cielo.name = 'cielo';
  cielo.material.depthWrite = false;
  cielo.renderOrder = -1;
  cielo.frustumCulled = false;
  grupo.add(cielo);

  // Rebote: cielo azul arriba, tierra cálida abajo.
  const interior = ambiente?.interior;
  // Cielo azulado y rebote cálido del suelo: las sombras tienen color y nada queda negro.
  const hemi = new THREE.HemisphereLight(interior ? 0xe2edff : nieve ? 0xdfe8ff : 0xbcd5fb,
    interior ? 0xb4a69a : nieve ? 0x8a929c : 0x8f7c68, (nieve ? .7 : .95) + (ambiente?.extra ?? 0) + (ligero ? .1 : 0));
  grupo.add(hemi);

  const sol = new THREE.DirectionalLight(interior ? 0xe1ebff : nieve ? 0xf2f5ff : 0xfff0dc, interior ? 2.0 : nieve ? 4.2 : 3.8); // sol blanco cálido, no anaranjado
  sol.position.copy(direccionSol()).multiplyScalar(80);
  sol.castShadow = sombras && !interior;
  if (interior) sol.position.set(-11, 5, 4);
  if (sol.castShadow) {
    sol.shadow.mapSize.set(q.sombras, q.sombras);
    const alcance = ambiente?.sombra ?? 48; // mapas largos: la sombra cubre todo el largo
    Object.assign(sol.shadow.camera, { left: -alcance, right: alcance, top: alcance, bottom: -alcance, near: 20, far: 200 });
    sol.shadow.bias = -0.0004;
    sol.shadow.normalBias = 0.04;
    sol.shadow.radius = 3;
    sol.shadow.camera.updateProjectionMatrix();
  }
  grupo.add(sol, sol.target);
  return { grupo, sol, hemi, cielo, niebla: interior ? null : new THREE.Fog(...(ambiente?.niebla ?? [nieve ? 0xc8d2dc : 0xc9c2b2, 90, 420])) };
}
