// Utilería original de DOMO. Las armas largas miran hacia -Z y comparten el origen del agarre.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { material, liso, calidadActual, texturaPintada, manchar } from './materiales.js';
import { modeloBlender, texturaAvatar } from './modelos.js';

const materialesPorCalidad = new WeakMap();
function mats() {
  const calidad = calidadActual();
  if (materialesPorCalidad.has(calidad)) return materialesPorCalidad.get(calidad);
  const M = {
    acero: material('acero', { color: 0x2a2b2c, metalico: 0.75, rugosidad: 0.75, envio: 1.2 }),
    aluminio: material('acero', { color: 0x45423b, metalico: 0.55, rugosidad: 0.85, normal: 1.5 }),
    polimero: material('polimero', { color: 0x2f2d29, rugosidad: 1, normal: 3 }),
    goma: liso(0x161514, { rugosidad: 0.95 }),
    oscuro: liso(0x0c0c0c, { rugosidad: 0.9 }),
    brillo: liso(0x6b6b6b, { metalico: 0.9, rugosidad: 0.3 }),
    madera: material('madera', { color: 0x7a4930, rugosidad: 0.72, normal: 0.75 }),
  };
  materialesPorCalidad.set(calidad, M);
  return M;
}

// Perfil lateral [z, y] extruido en x (centrado) con bisel.
function perfil(puntos, ancho, bisel = 0.003, curvas = 4) {
  const s = new THREE.Shape();
  s.moveTo(puntos[0][0], puntos[0][1]);
  for (const p of puntos.slice(1)) {
    if (p.length === 4) s.quadraticCurveTo(p[0], p[1], p[2], p[3]); else s.lineTo(p[0], p[1]);
  }
  s.closePath();
  const prof = Math.max(0.001, ancho - bisel * 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: prof, bevelEnabled: bisel > 0, bevelThickness: bisel, bevelSize: bisel, bevelSegments: 2, curveSegments: curvas });
  g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0)));
  g.translate(prof / 2, 0, 0);
  g.computeVertexNormals();
  return g;
}
const cil = (r, largo, seg = 16) => new THREE.CylinderGeometry(r, r, largo, seg).rotateX(Math.PI / 2);
const caja = (ancho, alto, largo, radio = 0.004) =>
  new RoundedBoxGeometry(ancho, alto, largo, 2, radio);

function añadirMalla(grupo, geo, mat, x, y, z) {
  const objeto = new THREE.Mesh(geo, mat);
  objeto.position.set(x, y, z);
  objeto.castShadow = true;
  grupo.add(objeto);
  return objeto;
}

function visorReflex(añadir, m, altura, z) {
  añadir(caja(0.068, 0.019, 0.065, 0.003), m.aluminio, 0, altura - 0.036, z + 0.014);
  añadir(caja(0.068, 0.008, 0.024, 0.002), m.acero, 0, altura + 0.031, z);
  for (const lado of [-1, 1]) {
    añadir(caja(0.008, 0.06, 0.024, 0.002), m.acero, lado * 0.030, altura, z);
  }
}

// Anclas del arma. empunadura: eje de la empuñadura en el perfil lateral (arriba y abajo como [z, y]), punto t de la
// mano sobre ese eje y medio ancho, frente y dorso de su sección. apoyo: centro de la mano de apoyo bajo el
// guardamanos y sus secciones [x, y, medio ancho, alto arriba, alto abajo]; sin apoyo (pistola) la mano izquierda
// envuelve a la derecha. Con esto brazos.js apoya la palma y cierra los dedos hasta tocar el arma (agarre.js).
function modeloArma(grupo, cargador, { centroMira, boca, empunadura, gatillo, apoyo = null, agarreIzq = null }) {
  const ancla = (coords) => {
    const punto = new THREE.Object3D();
    punto.position.fromArray(coords);
    grupo.add(punto);
    return punto;
  };
  const { arriba, abajo, t = 0.3, ancho = 0.015, frente = 0.022, atras = 0.022 } = empunadura;
  const dz = abajo[0] - arriba[0], dy = abajo[1] - arriba[1], largo = Math.hypot(dz, dy);
  const agarreDer = [0, arriba[1] + dy * t, arriba[0] + dz * t];
  const agarreDerecho = ancla(agarreDer);
  agarreDerecho.rotation.x = -Math.atan2(dz, -dy);
  agarreIzq ??= apoyo ? apoyo.centro : [0.022, agarreDer[1], agarreDer[2]];
  const agarreIzquierdo = ancla(apoyo ? apoyo.centro : agarreDer);
  if (!apoyo) agarreIzquierdo.rotation.copy(agarreDerecho.rotation);
  // Puntos de las muñecas para la cinemática inversa en tercera persona.
  const manoDerecha = ancla([agarreDer[0] + 0.02, agarreDer[1] - 0.02, agarreDer[2] + 0.055]);
  // La izquierda queda con la palma justo bajo el guardamanos (su borde inferior más el grosor de la mano).
  const bajo = apoyo ? apoyo.formas[0][4] + 0.02 : 0.07;
  const manoIzquierda = ancla([agarreIzq[0] - 0.025, agarreIzq[1] - bajo, agarreIzq[2] + 0.05]);
  grupo.add(cargador);
  const agarre = {
    empunadura: [{ ejes: 'xz', c: [0, 0], a: ancho, bPos: atras, bNeg: frente, e: 3, lim: [-(1 - t) * largo, t * largo + 0.01] }],
    gatillo: new THREE.Vector3(...gatillo),
    apoyo: apoyo && apoyo.formas.map(([x, y, a, arr, abj]) => ({ ejes: 'xy', c: [x - apoyo.centro[0], y - apoyo.centro[1]], a, bPos: arr, bNeg: abj, e: 2.4, lim: [-0.07, 0.07] })),
    pistola: !apoyo,
  };
  return { grupo, cargador, centroMira, boca: ancla(boca), manoDerecha, manoIzquierda, agarreDerecho, agarreIzquierdo, agarre };
}

// Proyección en caja: UV según el eje dominante de la normal, en metros del mundo (el GLB no trae UV).
function uvCaja(geo, metrosPorRepeticion) {
  if (geo.userData.uvCaja) return;
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = ax >= ay && ax >= az ? [p.getZ(i), p.getY(i)] : ay >= az ? [p.getZ(i), p.getX(i)] : [p.getX(i), p.getY(i)];
    uv[i * 2] = u / metrosPorRepeticion; uv[i * 2 + 1] = v / metrosPorRepeticion;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.userData.uvCaja = true;
}

// Acabados del fusil: anodizado y pavonado con micro-relieve, polímero granulado y bordes gastados más claros.
// Sin reflejos del entorno (perfil mínimo) el metal muy metálico se ve negro: ahí baja la metalicidad.
const acabadosPorCalidad = new WeakMap();
function acabadosFusil() {
  const calidad = calidadActual();
  if (acabadosPorCalidad.has(calidad)) return acabadosPorCalidad.get(calidad);
  const conReflejos = calidad.reflejos > 0;
  const metal = (base) => (conReflejos ? base : base * 0.35);
  const n = Math.min(256, calidad.tex);
  // Acabado limpio: moteado fino, roces claros cortos y relieve leve (nada de óxido).
  const acabado = (color, { roces = 40, grano = 1.5, semilla = 1 } = {}) => texturaPintada(n, (c, a, n, r) => {
    c.fillStyle = color; c.fillRect(0, 0, n, n);
    manchar(c, n, r, 220, 'rgba(255,255,255,A)', 3, 14, 0.025);
    manchar(c, n, r, 160, 'rgba(0,0,0,A)', 3, 18, 0.05);
    for (let i = 0; i < n * n * 0.05; i++) { a.fillStyle = r() < 0.5 ? '#787878' : '#888888'; a.fillRect(r() * n, r() * n, grano, grano); }
    c.lineWidth = 0.8;
    for (let i = 0; i < roces; i++) {
      const x = r() * n, y = r() * n, l = 3 + r() * 12, ang = r() * Math.PI;
      c.strokeStyle = `rgba(200,205,212,${(0.08 + r() * 0.14).toFixed(3)})`;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(ang) * l, y + Math.sin(ang) * l); c.stroke();
    }
  }, 1.2, semilla);
  const pbr = (color, opciones, props) => {
    const t = acabado(color, opciones);
    return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, envMapIntensity: calidad.reflejos * 1.2, ...props });
  };
  // Madera con veta continua a lo largo del arma (la proyección de UV pone el largo en u).
  const madera = (base, veta, semilla) => texturaPintada(n, (c, a, n, r) => {
    c.fillStyle = base; c.fillRect(0, 0, n, n);
    for (let i = 0; i < 80; i++) {
      const y0 = r() * n, amp = 0.6 + r() * 3.5, fase = r() * 6.3, k = (1 + Math.floor(r() * 3)) * Math.PI * 2 / n;
      const alfa = (0.06 + r() * 0.24).toFixed(3), grosor = 0.5 + r() * 1.8;
      for (const [x, color] of [[c, `rgba(${veta},${alfa})`], [a, 'rgba(60,60,60,0.25)']]) {
        x.strokeStyle = color; x.lineWidth = grosor;
        x.beginPath();
        for (let u = 0; u <= n; u += 4) { const v = y0 + Math.sin(u * k + fase) * amp; if (u) x.lineTo(u, v); else x.moveTo(u, v); }
        x.stroke();
      }
    }
    manchar(c, n, r, 60, 'rgba(255,220,180,A)', 6, 26, 0.03);
    manchar(c, n, r, 90, 'rgba(20,8,2,A)', 2, 10, 0.06);
  }, 0.9, semilla);
  const pbrMadera = (base, veta, semilla, props) => {
    const t = madera(base, veta, semilla);
    return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, envMapIntensity: calidad.reflejos * 1.2, ...props });
  };
  const A = {
    'Madera barnizada': pbrMadera('#7a3f1f', '42,16,6', 16, { metalness: 0, roughness: 0.42 }),
    'Baquelita rojiza': pbr('#4c1d14', { roces: 14, grano: 2, semilla: 17 }, { metalness: 0, roughness: 0.38 }),
    'Polímero oliva': pbr('#4d4f39', { roces: 18, grano: 2.5, semilla: 18 }, { metalness: 0, roughness: 0.86 }),
    Lente: new THREE.MeshStandardMaterial({ color: 0x0c1822, metalness: 0.3, roughness: 0.05, envMapIntensity: calidad.reflejos * 2 }),
    'Puntos de mira': new THREE.MeshStandardMaterial({ color: 0xe2e0cc, emissive: 0x8fd49a, emissiveIntensity: 0.35, roughness: 0.5 }),
    'Anodizado gris oscuro': pbr('#3d4045', { roces: 50, semilla: 11 }, { metalness: metal(0.6), roughness: 0.55 }),
    'Acero pavonado': pbr('#2f3237', { roces: 35, semilla: 12 }, { metalness: metal(0.75), roughness: 0.45 }),
    'Bordes con roce': pbr('#80838a', { roces: 90, semilla: 13 }, { metalness: metal(0.85), roughness: 0.35 }),
    'Polímero negro mate': pbr('#2c2d30', { roces: 12, grano: 2, semilla: 14 }, { metalness: 0, roughness: 0.82 }),
    'Cantonera mate': pbr('#202123', { roces: 4, grano: 2.5, semilla: 15 }, { metalness: 0, roughness: 0.95 }),
    Hendiduras: liso(0x141518, { rugosidad: 0.85 }),
  };
  acabadosPorCalidad.set(calidad, A);
  return A;
}

// La foto trae los dos costados en una lámina: arriba el derecho (boca a la derecha) y abajo el izquierdo, 1 m de ancho
// centrado en z = -0,135 e y = -0,04 (ver tools/blender/fusil.py). Se proyecta de lado; arriba, abajo y al frente, donde
// se estiraría, queda el acabado de siempre.
const fotosPorCalidad = new WeakMap();
function acabadosConFoto(foto) {
  const calidad = calidadActual();
  if (fotosPorCalidad.has(calidad)) return fotosPorCalidad.get(calidad);
  foto.anisotropy = 4;
  const A = {};
  for (const [nombre, base] of Object.entries(acabadosFusil())) {
    const m = (A[nombre] = base.clone());
    m.onBeforeCompile = (shader) => {
      shader.uniforms.fotoArma = { value: foto };
      shader.vertexShader = 'varying vec3 vArma; varying float vCostado;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvArma = position * .35 + vec3(0., .025, -.059); vCostado = normal.x;');
      shader.fragmentShader = 'uniform sampler2D fotoArma; varying vec3 vArma; varying float vCostado;\n' + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        vec2 uvFoto = vec2(.5 + (vCostado > 0. ? -1. : 1.) * (vArma.z + .135), .25 + vArma.y + .04 + (vCostado > 0. ? .5 : 0.));
        vec3 foto = texture2D(fotoArma, uvFoto).rgb;
        diffuseColor.rgb = mix(diffuseColor.rgb, foto * 1.5, smoothstep(.3, .62, abs(vCostado)));`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (.12 - dot(foto, vec3(.33))) * .8 * smoothstep(.3, .62, abs(vCostado)), .25, 1.);`);
    };
    m.customProgramCacheKey = () => 'dommo-foto-arma';
  }
  fotosPorCalidad.set(calidad, A);
  return A;
}

// Acabado horneado de un arma: su propio juego de texturas. Sin reflejos del entorno el metal pleno se vería negro.
const horneadosPorCalidad = new WeakMap();
function acabadoHorneado(id) {
  const calidad = calidadActual();
  if (!horneadosPorCalidad.has(calidad)) horneadosPorCalidad.set(calidad, new Map());
  const hechos = horneadosPorCalidad.get(calidad);
  if (!hechos.has(id)) {
    const map = texturaAvatar(`${id}_diff`);
    if (!map) return acabadosFusil()['Acero pavonado'];
    const normalMap = texturaAvatar(`${id}_nor`) ?? null, orm = texturaAvatar(`${id}_orm`) ?? null;
    const m = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: orm, metalnessMap: orm, envMapIntensity: calidad.reflejos * 1.2,
      roughness: orm ? 1 : 0.6, metalness: orm ? (calidad.reflejos > 0 ? 0.9 : 0.3) : 0.15 });
    m.normalScale.set(1, -1); // en el GLB la v de las UV crece hacia abajo
    hechos.set(id, m);
  }
  return hechos.get(id);
}

const lentes = new Map();
function materialLente(opacidad) {
  if (!lentes.has(opacidad)) {
    const n = 128, lienzo = document.createElement('canvas');
    lienzo.width = lienzo.height = n;
    const c = lienzo.getContext('2d'), g = c.createRadialGradient(n / 2, n / 2, n * .1, n / 2, n / 2, n / 2);
    g.addColorStop(0, 'rgba(120,170,190,.25)'); g.addColorStop(.84, 'rgba(110,150,190,.35)'); g.addColorStop(.96, 'rgba(80,70,140,.8)'); g.addColorStop(1, 'rgba(20,16,30,1)');
    c.fillStyle = g; c.fillRect(0, 0, n, n);
    const map = new THREE.CanvasTexture(lienzo);
    map.colorSpace = THREE.SRGBColorSpace;
    lentes.set(opacidad, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, transparent: true, opacity: opacidad * 2.2, depthWrite: false }));
  }
  return lentes.get(opacidad);
}

// Los cristales de una mira redonda: casi invisibles, con un velo que tiñe el borde como un lente tratado.
function ponerCristales(grupo, y, radio, zs) {
  for (const [z, opacidad] of zs) {
    const lente = new THREE.Mesh(new THREE.CircleGeometry(radio, 40), materialLente(opacidad));
    lente.name = 'Cristal de la mira';
    lente.position.set(0, y, z);
    grupo.add(lente);
  }
}

function crearM4A1() {
  const vista = modeloBlender('m4a1');
  const cargadorOriginal = vista?.getObjectByName('Cargador_curvo');
  if (!cargadorOriginal) return null;

  const grupo = new THREE.Group();
  grupo.name = 'M4A1_editable';
  const escala = 0.35;
  vista.scale.setScalar(escala);
  vista.position.set(0, 0.025, -0.059);
  const foto = texturaAvatar('m4a1-foto');
  const acabados = foto ? acabadosConFoto(foto) : acabadosFusil();
  vista.traverse((pieza) => {
    if (!pieza.isMesh) return;
    pieza.castShadow = true;
    const nombre = pieza.material?.name?.replace(/\.\d+$/, '');
    if (acabados[nombre]) {
      uvCaja(pieza.geometry, 0.12 / escala); // una repetición de textura cada 12 cm
      pieza.material = acabados[nombre];
    }
  });
  grupo.add(vista);

  // El cargador conserva su transformación del archivo, con un pivote propio para la recarga.
  const cargador = new THREE.Group();
  cargador.position.set(0, -0.042, -0.149);
  grupo.add(cargador);
  cargador.attach(cargadorOriginal);

  const centroMira = 0.15, zVisor = -0.086;
  ponerCristales(grupo, centroMira, 0.0264, [[zVisor - 0.029, 0.16], [zVisor + 0.027, 0.07]]);

  return modeloArma(grupo, cargador, {
    centroMira,
    boca: [0, 0.045, -0.592],
    empunadura: { arriba: [0.007, -0.018], abajo: [0.045, -0.137], t: 0.3, ancho: 0.015, frente: 0.026, atras: 0.026 },
    gatillo: [0, -0.029, -0.047],
    apoyo: { centro: [0, 0.045, -0.315], formas: [[0, 0.045, 0.0285, 0.0285, 0.0285]] },
  });
}

// Cerrojo móvil del francotirador en primera persona. La palanca es una pieza propia del GLB («Palanca»): gira y corre
// alrededor del ánima, con el cilindro que va por dentro, la ventana abierta y el cartucho que se ve en ella.
const EJE_ANIMA = 0.043;
const palancas = new WeakMap();
function palancaCentrada(geo) {
  if (!palancas.has(geo)) palancas.set(geo, geo.clone().translate(0, -EJE_ANIMA, 0));
  return palancas.get(geo);
}
let cartucho = null;
export function crearCartucho(conBala = true) {
  cartucho ??= {
    laton: new THREE.MeshStandardMaterial({ color: 0xd6a548, metalness: .55, roughness: .3, emissive: 0x3a2508 }),
    cobre: new THREE.MeshStandardMaterial({ color: 0xa85f35, metalness: .5, roughness: .35, emissive: 0x1c0d05 }),
    vaina: new THREE.LatheGeometry([[0, .029], [.0068, .029], [.0068, .0265], [.0058, .0255], [.0066, .024], [.0061, -.018], [.0044, -.024], [.0044, -.031]].map(([r, y]) => new THREE.Vector2(r, y)), 14).rotateX(Math.PI / 2),
    bala: new THREE.LatheGeometry([[.0043, -.03], [.0043, -.038], [.0026, -.049], [0, -.055]].map(([r, y]) => new THREE.Vector2(r, y)), 12).rotateX(Math.PI / 2),
  };
  const g = new THREE.Group();
  g.add(new THREE.Mesh(cartucho.vaina, cartucho.laton));
  if (conBala) g.add(new THREE.Mesh(cartucho.bala, cartucho.cobre));
  return g;
}
function conCerrojo(rifle) {
  const dz = ARMAS_BLENDER.sniper.desplazar, palanca = rifle.grupo.getObjectByName('Palanca');
  if (!palanca?.isMesh) return rifle;
  const cerrojo = new THREE.Group();
  cerrojo.position.set(0, EJE_ANIMA, dz);
  cerrojo.add(new THREE.Mesh(palancaCentrada(palanca.geometry), palanca.material));
  palanca.removeFromParent();
  cerrojo.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0092, 0.0092, 0.11, 18).rotateX(Math.PI / 2).translate(0, 0, 0.027), mats().brillo));
  const ventana = new THREE.Mesh(new THREE.CylinderGeometry(0.0189, 0.0189, 0.066, 12, 1, true, Math.PI / 2 + 0.12, 0.86).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x060606, side: THREE.DoubleSide }));
  ventana.position.set(0, EJE_ANIMA, dz - 0.0025);
  const vaina = crearCartucho(false), bala = crearCartucho(true);
  for (const c of [vaina, bala]) c.position.set(0.0135, EJE_ANIMA + 0.0105, dz);
  ventana.visible = vaina.visible = bala.visible = false;
  rifle.grupo.add(cerrojo, ventana, vaina, bala);
  // pomo: dónde lo toma la mano, en el marco del cerrojo.
  return Object.assign(rifle, { cerrojo: { grupo: cerrojo, z: dz, ventana, vaina, bala, pomo: new THREE.Vector3(0.05, -0.019, 0.054) } });
}

// Armas modeladas en tools/blender/armas.py y pintadas en pintar_armas.py (medidas del juego en el GLB). desplazar corre el modelo en z para
// que la empuñadura quede donde la usan las manos en tercera persona.
const ARMAS_BLENDER = {
  ak47: {
    desplazar: -0.0125, centroMira: 0.07, boca: [0, 0.025, -0.572], pivote: [0, -0.01, -0.131],
    empunadura: { arriba: [0.016, -0.008], abajo: [0.062, -0.118], t: 0.35, ancho: 0.0145, frente: 0.0185, atras: 0.018 },
    gatillo: [0, -0.028, -0.038],
    apoyo: { centro: [0, 0.016, -0.285], formas: [[0, 0.016, 0.0265, 0.018, 0.032], [0, 0.053, 0.0155, 0.0145, 0.009]] },
  },
  pistola: {
    desplazar: -0.034, centroMira: 0.047, boca: [0, 0.02, -0.168], pivote: [0, -0.104, 0.04],
    empunadura: { arriba: [0.012, -0.006], abajo: [0.04, -0.104], t: 0.35, ancho: 0.015, frente: 0.0235, atras: 0.024 },
    gatillo: [0, -0.024, -0.032],
  },
  sniper: {
    desplazar: -0.067, centroMira: 0.115, boca: [0, 0.043, -0.946], pivote: [0, -0.03, -0.075],
    empunadura: { arriba: [0.08, -0.03], abajo: [0.096, -0.13], t: 0.35, ancho: 0.016, frente: 0.0205, atras: 0.021 },
    gatillo: [0, -0.047, 0.03],
    apoyo: { centro: [0, 0.01, -0.3], formas: [[0, 0.01, 0.026, 0.026, 0.026]] },
  },
  subfusil: {
    desplazar: 0, centroMira: 0.102, boca: [0, 0.03, -0.384], pivote: [0, -0.05, -0.108],
    empunadura: { arriba: [0.012, -0.012], abajo: [0.044, -0.124], t: 0.35, ancho: 0.0156, frente: 0.0208, atras: 0.0215 },
    gatillo: [0, -0.029, -0.04],
    apoyo: { centro: [0, 0.016, -0.215], formas: [[0, 0.016, 0.0224, 0.034, 0.031]] },
    cristales: [0.0217, [[-0.066, 0.16], [-0.024, 0.07]]],
  },
  escopeta: {
    desplazar: 0, centroMira: 0.0675, boca: [0, 0.043, -0.764], pivote: [0, -0.003, -0.09],
    empunadura: { arriba: [0.03, 0], abajo: [0.065, -0.122], t: 0.4, ancho: 0.0166, frente: 0.0213, atras: 0.0235 },
    gatillo: [0, -0.032, -0.001],
    apoyo: { centro: [0, 0.0145, -0.335], formas: [[0, 0.0145, 0.0236, 0.0195, 0.023]] },
  },
};

function crearDesdeBlender(id) {
  const d = ARMAS_BLENDER[id];
  const vista = modeloBlender(id);
  const cargadorOriginal = vista?.getObjectByName('Cargador');
  if (!cargadorOriginal) return null;
  const grupo = new THREE.Group();
  grupo.name = `${id}_blender`;
  const dz = d.desplazar;
  vista.position.z = dz;
  const acabados = acabadosFusil(), horneado = acabadoHorneado(id);
  vista.traverse((pieza) => {
    if (!pieza.isMesh) return;
    pieza.castShadow = true;
    const nombre = pieza.material?.name?.replace(/\.\d+$/, '');
    pieza.material = acabados[nombre] ?? horneado; // el cristal y los puntos de mira conservan el suyo
  });
  grupo.add(vista);
  const mover = ([x, y, z]) => [x, y, z + dz];
  const cargador = new THREE.Group();
  cargador.position.fromArray(mover(d.pivote));
  grupo.add(cargador);
  cargador.attach(cargadorOriginal);
  if (d.cristales) ponerCristales(grupo, d.centroMira, ...d.cristales);
  const e = d.empunadura;
  return modeloArma(grupo, cargador, {
    centroMira: d.centroMira,
    boca: mover(d.boca),
    empunadura: { ...e, arriba: [e.arriba[0] + dz, e.arriba[1]], abajo: [e.abajo[0] + dz, e.abajo[1]] },
    gatillo: mover(d.gatillo),
    apoyo: d.apoyo && { centro: mover(d.apoyo.centro), formas: d.apoyo.formas },
  });
}

export function crearFusil({ detalle = 'alto' } = {}) {
  const m = mats();
  const seg = detalle === 'alto' ? 20 : 10;
  const g = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); g.add(o); return o; };

  // Cajón superior con riel, ventana de expulsión y manija de carga.
  add(perfil([[0.085, 0.0], [0.085, 0.052], [0.07, 0.064], [-0.2, 0.064], [-0.2, 0.0]], 0.05, 0.004), m.aluminio);
  add(perfil([[0.075, 0.064], [0.075, 0.072], [-0.2, 0.072], [-0.2, 0.064]], 0.034, 0.002), m.aluminio);
  for (let z = 0.06; z > -0.195; z -= 0.012) add(new THREE.BoxGeometry(0.036, 0.006, 0.006), m.aluminio, 0, 0.0755, z);
  add(new RoundedBoxGeometry(0.004, 0.022, 0.07, 1, 0.0015), m.acero, 0.0265, 0.03, -0.055); // tapa de la ventana
  add(new RoundedBoxGeometry(0.012, 0.012, 0.014, 1, 0.003), m.acero, 0.03, 0.038, -0.015); // asistente de cierre
  add(perfil([[0.105, 0.05], [0.105, 0.062], [0.085, 0.062], [0.085, 0.05]], 0.05, 0.002), m.acero); // manija en T

  // Cajón inferior con brocal del cargador y guardamonte.
  add(perfil([[0.07, 0.0], [0.07, -0.03], [0.04, -0.045], [-0.07, -0.045], [-0.075, -0.078], [-0.142, -0.078], [-0.15, -0.045], [-0.16, 0.0]], 0.047, 0.004), m.aluminio);
  add(perfil([[0.005, -0.045], [0.005, -0.058], [-0.01, -0.066], [-0.068, -0.066], [-0.068, -0.045], [-0.062, -0.045], [-0.062, -0.06], [-0.012, -0.06], [-0.001, -0.052], [-0.001, -0.045]], 0.012, 0.0015), m.aluminio);
  add(perfil([[-0.028, -0.04], [-0.03, -0.052], [-0.026, -0.064, -0.032, -0.07], [-0.036, -0.07], [-0.034, -0.054], [-0.034, -0.04]], 0.006, 0.001), m.acero);
  add(new RoundedBoxGeometry(0.006, 0.01, 0.02, 1, 0.002), m.acero, -0.026, -0.012, 0.03); // selector
  add(new THREE.CylinderGeometry(0.007, 0.007, 0.006, 10).rotateZ(Math.PI / 2), m.acero, -0.025, -0.022, -0.115); // retén

  // Empuñadura de pistola con rebajes para los dedos.
  add(perfil([[0.012, -0.035], [-0.03, -0.042], [-0.028, -0.06, -0.018, -0.075], [-0.018, -0.09, -0.008, -0.1], [-0.006, -0.115, 0.004, -0.128], [0.01, -0.15], [0.052, -0.152], [0.06, -0.145], [0.04, -0.04]], 0.034, 0.006, 6), m.polimero);

  // Tubo del amortiguador y culata ajustable con apoyo de mejilla y cantonera de goma.
  add(cil(0.0165, 0.2, seg), m.aluminio, 0, 0.03, 0.18);
  add(perfil([[0.14, 0.06], [0.33, 0.062], [0.335, -0.07], [0.31, -0.075], [0.25, -0.02, 0.2, -0.008], [0.16, 0.0], [0.14, 0.012]], 0.045, 0.006, 6), m.polimero);
  add(perfil([[0.17, 0.062], [0.33, 0.064], [0.33, 0.08], [0.2, 0.078, 0.17, 0.07]], 0.04, 0.005), m.polimero); // apoyo de mejilla
  add(new RoundedBoxGeometry(0.047, 0.14, 0.016, 2, 0.006), m.goma, 0, -0.004, 0.341);
  add(new THREE.TorusGeometry(0.01, 0.003, 6, 10).rotateY(Math.PI / 2), m.acero, -0.025, -0.03, 0.29); // anilla de correa

  // Guardamanos octogonal con ranuras laterales y riel superior.
  const gm = new THREE.CylinderGeometry(0.029, 0.029, 0.32, 8, 1).rotateX(Math.PI / 2).rotateZ(Math.PI / 8);
  add(gm, m.polimero, 0, 0.03, -0.36);
  add(new THREE.CylinderGeometry(0.031, 0.031, 0.015, 8).rotateX(Math.PI / 2).rotateZ(Math.PI / 8), m.aluminio, 0, 0.03, -0.205);
  for (const s of [-1, 1]) for (let z = -0.25; z > -0.5; z -= 0.045) add(new THREE.BoxGeometry(0.004, 0.008, 0.03), m.oscuro, s * 0.0275, 0.03, z);
  for (let z = -0.21; z > -0.515; z -= 0.045) add(new THREE.BoxGeometry(0.008, 0.008, 0.03), m.oscuro, 0, 0.003, z);
  add(new THREE.BoxGeometry(0.022, 0.008, 0.3), m.aluminio, 0, 0.061, -0.36);
  for (let z = -0.215; z > -0.51; z -= 0.012) add(new THREE.BoxGeometry(0.026, 0.005, 0.006), m.aluminio, 0, 0.0665, z);

  // Cañón, bloque de gases, guion abatible y bocacha con ranuras.
  add(cil(0.0095, 0.2, seg), m.acero, 0, 0.03, -0.6);
  add(new RoundedBoxGeometry(0.03, 0.03, 0.03, 2, 0.006), m.acero, 0, 0.032, -0.535);
  if (detalle !== 'alto') {
    add(perfil([[-0.5, 0.068], [-0.5, 0.098], [-0.508, 0.098], [-0.512, 0.068]], 0.012, 0.0015), m.acero);
    add(new THREE.BoxGeometry(0.003, 0.018, 0.003), m.acero, 0, 0.108, -0.505);
  }
  add(cil(0.0145, 0.065, seg), m.acero, 0, 0.03, -0.73);
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.004, 0.006, 0.012), m.oscuro, s * 0.0135, 0.03, -0.71 - k * 0.016);
  add(cil(0.006, 0.005, 10), m.oscuro, 0, 0.03, -0.7625);

  if (detalle === 'alto') {
    // Visor de ventanilla abierta. El centro coincide con el punto del HUD en primera persona.
    visorReflex(add, m, 0.12, -0.035);
  } else {
    add(perfil([[0.06, 0.078], [0.06, 0.108], [0.035, 0.108], [0.03, 0.078]], 0.03, 0.002), m.acero);
    add(new THREE.TorusGeometry(0.006, 0.0025, 6, 12), m.acero, 0, 0.1, 0.047);
  }

  // Cargador curvo con nervios, en un grupo propio (se anima en la recarga).
  const cargador = new THREE.Group();
  cargador.position.set(0, -0.045, -0.106);
  const cg = perfil([[0.03, 0.0], [0.03, -0.06], [0.022, -0.12, 0.005, -0.19], [-0.06, -0.17], [-0.035, -0.1, -0.034, -0.03], [-0.034, 0.0]], 0.026, 0.003, 8);
  cargador.add(new THREE.Mesh(cg, m.acero));
  for (let k = 0; k < 4; k++) {
    const n = new THREE.Mesh(new THREE.BoxGeometry(0.029, 0.004, 0.05), m.acero);
    n.position.set(0, -0.045 - k * 0.032, -0.004 - k * 0.007);
    n.rotation.x = -0.1 - k * 0.08;
    cargador.add(n);
  }
  const base = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.012, 0.07, 1, 0.003), m.polimero);
  base.position.set(0, -0.182, -0.027);
  base.rotation.x = -0.34;
  cargador.add(base);
  g.add(cargador);

  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return modeloArma(g, cargador, {
    centroMira: 0.12, boca: [0, 0.03, -0.77],
    empunadura: { arriba: [0.012, -0.038], abajo: [0.035, -0.15], t: 0.3, ancho: 0.017, frente: 0.022, atras: 0.022 },
    gatillo: [0, -0.055, -0.032],
    apoyo: { centro: [0, 0.03, -0.36], formas: [[0, 0.03, 0.029, 0.029, 0.029]] },
  });
}

function crearPistola(detalle) {
  const m = mats(), grupo = new THREE.Group(), cargador = new THREE.Group();
  const add = (...args) => añadirMalla(grupo, ...args);
  add(caja(0.041, 0.045, 0.227), m.brillo, 0, 0.026, -0.077);
  add(caja(0.039, 0.026, 0.193), m.polimero, 0, -0.009, -0.054);
  add(perfil([[0.023, -0.015], [-0.055, -0.015], [-0.034, -0.139], [0.045, -0.125]], 0.036, 0.007), m.polimero, 0, 0, 0);
  add(perfil([[-0.042, -0.021], [-0.11, -0.021], [-0.106, -0.067], [-0.042, -0.061],
    [-0.048, -0.046], [-0.094, -0.053], [-0.095, -0.031], [-0.045, -0.031]], 0.017, 0.002), m.acero, 0, 0, 0);
  add(cil(0.009, 0.003, 12), m.oscuro, 0, 0.024, -0.192);
  if (detalle === 'alto') visorReflex(add, m, 0.091, 0.011);
  else add(caja(0.018, 0.009, 0.014, 0.002), m.acero, 0, 0.052, 0.015);
  cargador.position.set(0, -0.105, 0.014);
  añadirMalla(cargador, caja(0.024, 0.075, 0.039), m.acero, 0, 0.011, 0);
  añadirMalla(cargador, caja(0.031, 0.012, 0.051), m.polimero, 0, -0.034, 0.002);
  return modeloArma(grupo, cargador, {
    centroMira: 0.091, boca: [0, 0.024, -0.198],
    empunadura: { arriba: [-0.016, -0.015], abajo: [0.005, -0.132], t: 0.35, ancho: 0.018, frente: 0.022, atras: 0.022 },
    gatillo: [0, -0.03, -0.06],
  });
}

// Subfusil compacto original: cajón corto, culata plegable de alambre y cargador recto.
function crearSubfusil(detalle) {
  const m = mats(), grupo = new THREE.Group(), cargador = new THREE.Group();
  const add = (...args) => añadirMalla(grupo, ...args);
  add(caja(0.05, 0.066, 0.3, 0.008), m.polimero, 0, 0.02, -0.07);
  add(caja(0.044, 0.016, 0.22), m.acero, 0, 0.06, -0.08);
  add(cil(0.012, 0.13), m.acero, 0, 0.03, -0.28);
  add(cil(0.019, 0.05), m.oscuro, 0, 0.03, -0.355);
  add(perfil([[0.034, -0.012], [-0.02, -0.02], [0.005, -0.128], [0.05, -0.122]], 0.036, 0.007), m.polimero, 0, 0, 0);
  for (const y of [0.035, -0.01]) add(caja(0.008, 0.008, 0.22), m.acero, 0.018, y, 0.18);
  for (const y of [0.035, -0.01]) add(caja(0.008, 0.008, 0.22), m.acero, -0.018, y, 0.18);
  add(caja(0.048, 0.075, 0.012), m.goma, 0, 0.012, 0.295);
  add(caja(0.04, 0.03, 0.09, 0.006), m.goma, 0, -0.028, -0.2);
  const centroMira = 0.095;
  if (detalle === 'alto') visorReflex(add, m, centroMira, -0.06);
  else add(caja(0.018, 0.02, 0.014, 0.002), m.acero, 0, 0.078, 0.02);
  cargador.position.set(0, -0.05, -0.105);
  añadirMalla(cargador, caja(0.026, 0.15, 0.036), m.acero, 0, -0.05, 0);
  return modeloArma(grupo, cargador, {
    centroMira, boca: [0, 0.03, -0.38],
    empunadura: { arriba: [0.012, -0.016], abajo: [0.044, -0.126], t: 0.35, ancho: 0.016, frente: 0.021, atras: 0.021 },
    gatillo: [0, -0.026, -0.04],
    apoyo: { centro: [0, -0.028, -0.2], formas: [[0, -0.028, 0.02, 0.015, 0.015]] },
  });
}

// Escopeta de corredera original: cañón largo con tubo cargador debajo y corredera de goma.
function crearEscopeta(detalle) {
  const m = mats(), grupo = new THREE.Group(), cargador = new THREE.Group();
  const add = (...args) => añadirMalla(grupo, ...args);
  const culata = liso(0x3e3a33, { rugosidad: 0.9 });
  add(perfil([[0.34, 0.03], [0.31, 0.06], [0.07, 0.04], [0.06, -0.02], [0.3, -0.1], [0.345, -0.095]], 0.05, 0.009), culata, 0, 0, 0);
  add(perfil([[0.06, -0.01], [0.0, -0.022], [0.03, -0.13], [0.075, -0.12]], 0.038, 0.008), culata, 0, 0, 0);
  add(caja(0.054, 0.07, 0.26, 0.008), m.acero, 0, 0.02, -0.07);
  add(cil(0.017, 0.56), m.oscuro, 0, 0.045, -0.48);
  add(cil(0.014, 0.42), m.acero, 0, 0.012, -0.41);
  add(caja(0.05, 0.045, 0.16, 0.012), culata, 0, 0.012, -0.33);
  add(caja(0.006, 0.008, 0.006, 0.001), m.brillo, 0, 0.066, -0.755);
  add(caja(0.054, 0.085, 0.014), m.goma, 0, -0.022, 0.342);
  const centroMira = 0.068;
  if (detalle === 'alto') add(caja(0.02, 0.012, 0.18, 0.002), m.acero, 0, 0.06, -0.09);
  cargador.position.set(0, -0.02, -0.07);
  añadirMalla(cargador, caja(0.02, 0.02, 0.05), m.oscuro, 0, 0, 0);
  return modeloArma(grupo, cargador, {
    centroMira, boca: [0, 0.045, -0.76],
    empunadura: { arriba: [0.02, -0.014], abajo: [0.062, -0.122], t: 0.35, ancho: 0.016, frente: 0.021, atras: 0.021 },
    gatillo: [0, -0.03, -0.0],
    apoyo: { centro: [0, 0.012, -0.33], formas: [[0, 0.012, 0.025, 0.022, 0.022]] },
  });
}

function crearAK(detalle) {
  const m = mats(), grupo = new THREE.Group(), cargador = new THREE.Group();
  const add = (...args) => añadirMalla(grupo, ...args);
  add(caja(0.057, 0.061, 0.295), m.acero, 0, 0.017, -0.077);
  add(perfil([[0.069, 0.043], [0.05, 0.073], [-0.206, 0.068], [-0.211, 0.043]], 0.047, 0.004), m.aluminio, 0, 0, 0);
  add(perfil([[0.07, 0.028], [0.31, 0.009], [0.332, -0.075], [0.28, -0.088], [0.066, -0.021]], 0.052, 0.009), m.madera, 0, 0, 0);
  add(caja(0.056, 0.091, 0.016), m.acero, 0, -0.033, 0.331);
  add(perfil([[0.034, -0.015], [-0.021, -0.024], [0.01, -0.135], [0.055, -0.13]], 0.038, 0.008), m.madera, 0, 0, 0);
  add(caja(0.067, 0.071, 0.239, 0.013), m.madera, 0, 0.028, -0.334);
  add(cil(0.015, 0.19), m.acero, 0, 0.065, -0.373);
  add(cil(0.009, 0.248), m.acero, 0, 0.019, -0.553);
  add(cil(0.013, 0.041), m.aluminio, 0, 0.019, -0.686);
  add(perfil([[-0.587, 0.017], [-0.583, 0.081], [-0.594, 0.098], [-0.612, 0.018]], 0.024, 0.003), m.acero, 0, 0, 0);
  if (detalle === 'alto') visorReflex(add, m, 0.128, -0.046);
  cargador.position.set(0, -0.02, -0.133);
  añadirMalla(cargador, perfil([
    [0.037, 0], [0.039, -0.093], [0.017, -0.161, -0.041, -0.225],
    [-0.102, -0.192], [-0.061, -0.137, -0.041, -0.077], [-0.031, 0],
  ], 0.034, 0.004, 8), m.acero, 0, 0, 0);
  return modeloArma(grupo, cargador, {
    centroMira: 0.128, boca: [0, 0.019, -0.717],
    empunadura: { arriba: [0.006, -0.02], abajo: [0.032, -0.132], t: 0.35, ancho: 0.019, frente: 0.022, atras: 0.022 },
    gatillo: [0, -0.03, -0.045],
    apoyo: { centro: [0, 0.028, -0.332], formas: [[0, 0.028, 0.0335, 0.0355, 0.0355]] },
  });
}

function crearSniper(detalle) {
  const m = mats(), grupo = new THREE.Group(), cargador = new THREE.Group();
  const add = (...args) => añadirMalla(grupo, ...args);
  const culata = liso(0x4d5245, { rugosidad: 0.92 });
  add(perfil([[0.349, 0.025], [0.321, 0.064], [0.086, 0.044], [-0.412, 0.02],
    [-0.417, -0.036], [-0.131, -0.052], [0.023, -0.052], [0.297, -0.106], [0.347, -0.101]], 0.062, 0.009),
  culata, 0, 0, 0);
  add(perfil([[0.042, -0.024], [-0.024, -0.029], [-0.001, -0.143], [0.045, -0.135]], 0.035, 0.007), culata, 0, 0, 0);
  add(caja(0.055, 0.043, 0.25, 0.005), m.acero, 0, 0.048, -0.09);
  add(cil(0.017, 0.739), m.aluminio, 0, 0.043, -0.536);
  add(cil(0.023, 0.052), m.acero, 0, 0.043, -0.914);
  add(caja(0.060, 0.122, 0.014), m.goma, 0, -0.038, 0.347);
  const centroMira = 0.132, seg = detalle === 'alto' ? 20 : 10;
  for (const z of [-0.177, -0.038]) add(caja(0.038, 0.045, 0.036), m.acero, 0, 0.093, z);
  add(new THREE.CylinderGeometry(0.024, 0.024, 0.267, seg, 1, true).rotateX(Math.PI / 2), m.acero, 0, centroMira, -0.12);
  add(new THREE.TorusGeometry(0.029, 0.005, 6, seg), m.acero, 0, centroMira, 0.015);
  add(new THREE.TorusGeometry(0.033, 0.007, 6, seg), m.acero, 0, centroMira, -0.258);
  cargador.position.set(0, -0.036, -0.113);
  añadirMalla(cargador, caja(0.036, 0.056, 0.079), m.acero, 0, -0.016, 0);
  return modeloArma(grupo, cargador, {
    centroMira, boca: [0, 0.043, -0.944],
    empunadura: { arriba: [0.009, -0.026], abajo: [0.022, -0.139], t: 0.35, ancho: 0.0175, frente: 0.02, atras: 0.02 },
    gatillo: [0, -0.04, -0.03],
    apoyo: { centro: [0, -0.005, -0.339], formas: [[0, 0.0, 0.031, 0.03, 0.04]] },
  });
}

// Aspecto comprado en la tienda: tiñe el cuerpo del arma (no el visor ni la lente) con un color.
export function teñirArma(modelo, color) {
  if (!color) return modelo;
  const tinte = new THREE.Color(color);
  (modelo.grupo ?? modelo).traverse((pieza) => {
    if (!pieza.isMesh || pieza.material?.transparent) return;
    const lista = Array.isArray(pieza.material) ? pieza.material : [pieza.material];
    const nuevos = lista.map((m) => {
      if (!m?.color) return m;
      const c = m.clone();
      c.color.lerp(tinte, 0.6);
      return c;
    });
    pieza.material = Array.isArray(pieza.material) ? nuevos : nuevos[0];
  });
  return modelo;
}

// Modelos de Blender cuando están cargados; si no, las versiones armadas en código.
export function crearArma(arma, { detalle = 'alto' } = {}) {
  if (arma === 'pistola') return crearDesdeBlender('pistola') ?? crearPistola(detalle);
  if (arma === 'sniper') {
    const rifle = crearDesdeBlender('sniper');
    return rifle ? (detalle === 'alto' ? conCerrojo(rifle) : rifle) : crearSniper(detalle);
  }
  if (arma === 'ak47') return crearDesdeBlender('ak47') ?? crearAK(detalle);
  if (arma === 'subfusil') return crearDesdeBlender('subfusil') ?? crearSubfusil(detalle);
  if (arma === 'escopeta') return crearDesdeBlender('escopeta') ?? crearEscopeta(detalle);
  return crearM4A1() ?? crearFusil({ detalle });
}

// Cuchillo original de DOMO. El origen está en el agarre y la punta en +Y.
export function crearCuchillo() {
  const m = mats();
  const grupo = new THREE.Group();
  const hoja = new THREE.Mesh(perfil([
    [-0.012, 0.066], [0.016, 0.066], [0.023, 0.104],
    [0.021, 0.145, -0.009, 0.208], [-0.017, 0.175], [-0.018, 0.081],
  ], 0.008, 0.0025), m.brillo);
  grupo.add(hoja);
  const empunadura = new THREE.Mesh(new RoundedBoxGeometry(0.031, 0.119, 0.035, 2, 0.006), m.polimero);
  empunadura.position.y = 0.004;
  grupo.add(empunadura);
  const guarda = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.012, 0.057, 2, 0.004), m.acero);
  guarda.position.y = 0.064;
  grupo.add(guarda);
  for (const altura of [-0.033, -0.015, 0.003, 0.021, 0.039]) {
    const banda = new THREE.Mesh(new RoundedBoxGeometry(0.0325, 0.005, 0.0365, 1, 0.002), m.goma);
    banda.position.y = altura;
    grupo.add(banda);
  }
  return { grupo };
}
