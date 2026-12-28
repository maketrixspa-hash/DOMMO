import * as T from 'three';
import { ampliarSombreador, conResplandor, conRugosidad } from './sombreado.js';

const estilos = {
  positano: { paredes: [0xec9d79, 0xffdc95, 0xe9a09b, 0xf1987e], marco: 0x2d655c, piso: 'cobblestone_floor_08', bruma: 0xc4d8e3, agua: 0x247995 },
  alseef: { paredes: [0xd7ab7c, 0xf3d19e, 0xbd9162, 0xeac598], marco: 0x644137, piso: 'sandstone_blocks_05', bruma: 0xf2daba, agua: 0x3c8386 },
  nubia: { paredes: [0x44c9cd, 0xf6b93e, 0xffefd6, 0x46acce], marco: 0x155791, piso: 'coast_sand_01', bruma: 0xead5b8, agua: 0x407990 },
  kirribilli: { paredes: [0xbf7462, 0xefe1cc, 0xe1936c, 0xffe8c2], marco: 0x35524e, piso: 'asphalt_02', bruma: 0xcadbe2, agua: 0x468aa7 },
};

let texturas = new Map(), pendientes = new Map(), ahorroActivo = false;
const paletas = new Map();
const cargador = new T.TextureLoader();

function textura(nombre, color = true) {
  if (texturas.has(nombre)) return texturas.get(nombre);
  const cache = texturas, cargas = pendientes;
  const url = import.meta.env.BASE_URL + (ahorroActivo ? 'ahorro/' : 'barrios/') + nombre + '.webp';
  const mapa = new T.Texture();
  if (!color) {
    mapa.image = lienzo(1,1,ctx => { ctx.fillStyle='#8080ff'; ctx.fillRect(0,0,1,1); }).image;
    mapa.needsUpdate = true;
  }
  const pendiente = cargador.loadAsync(url).then(origen => {
    mapa.image = origen.image;
    mapa.needsUpdate = true;
  }).catch(() => {
    // Si el recurso falla se conserva el color base y se reintenta en la próxima carga.
    cache.delete(nombre);
    mapa.image = lienzo(4, 4, ctx => {
      ctx.fillStyle = color ? '#dddddd' : '#8080ff';
      ctx.fillRect(0, 0, 4, 4);
    }).image;
    mapa.needsUpdate = true;
  }).finally(() => cargas.delete(nombre));
  pendientes.set(nombre, pendiente);
  if (color) mapa.colorSpace = T.SRGBColorSpace;
  mapa.anisotropy = ahorroActivo ? 2 : 4;
  if (nombre !== 'cielo') mapa.wrapS = mapa.wrapT = T.RepeatWrapping;
  texturas.set(nombre, mapa);
  return mapa;
}

export function aleatorio(semilla) {
  return () => ((semilla = (Math.imul(1664525, semilla) + 1013904223) >>> 0) / 4294967296);
}

// Solo se piden las superficies presentes en el barrio elegido.
export async function prepararBarrio(id, ahorro = false, progresiva = false) {
  if (ahorroActivo !== ahorro) {
    ahorroActivo = ahorro;
    texturas = new Map();
    pendientes = new Map();
    paletas.clear();
  }
  const e = estilos[id];
  const fuentes = new Set([e.piso, 'rough_plaster_03', 'pavement_02', 'sandstone_blocks_05', 'wood_table_001']);
  if (id === 'kirribilli' || id === 'positano') fuentes.add('roof_tiles_14');
  if (id === 'kirribilli') fuentes.add('red_brick_03');
  const archivos = ['cielo'];
  for (const id of fuentes) archivos.push(id + '_diff', id + '_nor_gl');
  const cargar = nombre => {
    textura(nombre, !nombre.endsWith('_nor_gl'));
    return pendientes.get(nombre);
  };
  if (!progresiva) return Promise.all(archivos.map(cargar));
  await Promise.all(archivos.filter(n => !n.endsWith('_nor_gl')).map(cargar));
  // Las normales usan temporalmente un píxel plano. La geometría y los colores ya están disponibles.
  for (const n of archivos) if (n.endsWith('_nor_gl')) cargar(n);
}

function material(color, rugosidad = .84, metal = 0) {
  return new T.MeshStandardMaterial({ color, roughness: rugosidad, metalness: metal });
}

// Tono oscuro y claro de cada escaneo (percentiles, en lineal) y la rugosidad que le toca a cada uno. En el ladrillo
// va al revés: lo claro es el mortero, que es lo más áspero.
const RUGOSIDAD = {
  cobblestone_floor_08: [.10, .32, .95, .52], pavement_02: [.13, .28, .93, .60], sandstone_blocks_05: [.15, .45, .96, .76],
  asphalt_02: [.06, .16, .95, .70], coast_sand_01: [.11, .22, .97, .86], wood_table_001: [.010, .024, .68, .36],
  red_brick_03: [.07, .20, .68, .95], roof_tiles_14: [.02, .11, .92, .60], rough_plaster_03: [.15, .40, .94, .78],
};

// El color del escaneo se multiplica en espacio lineal por el tinte de cada superficie.
function superficie(id, metros, tinte = 0xffffff, luz = 1, relieve = .66) {
  const mat = material(tinte);
  mat.color.multiplyScalar(luz);
  mat.map = textura(id + '_diff');
  mat.normalMap = textura(id + '_nor_gl', false);
  mat.normalScale.setScalar(relieve);
  mat.userData.uvMundo = metros;
  return conRugosidad(mat, RUGOSIDAD[id]);
}

export function lienzo(ancho, alto, pintar) {
  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;
  pintar(canvas.getContext('2d'), ancho, alto);
  const mapa = new T.CanvasTexture(canvas);
  mapa.colorSpace = T.SRGBColorSpace;
  mapa.anisotropy = 4;
  return mapa;
}

function sombra() {
  const map = lienzo(96, 96, ctx => {
    const grad = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
    grad.addColorStop(0, '#251b15cd');
    grad.addColorStop(.42, '#251b1570');
    grad.addColorStop(1, '#251b1500');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 96, 96);
  });
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, userData: { sombraContacto: true } });
}

function vidrio() {
  const map = lienzo(128, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#2b3a42');
    grad.addColorStop(.42, '#63828b');
    grad.addColorStop(.48, '#364145');
    grad.addColorStop(1, '#172425');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 32; i++) {
      ctx.fillStyle = 'rgba(246,219,187,' + (.04 + .055 * Math.sin(i * 1.27)) + ')';
      ctx.fillRect(i * 4, 0, 4, h);
    }
  });
  return new T.MeshStandardMaterial({ map, metalness: .34, roughness: .27 });
}

function agua(color) {
  const azar = aleatorio(174);
  const map = lienzo(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#a9c3d1';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) {
      ctx.fillStyle = azar() < .6 ? '#134f714d' : '#fffef686';
      ctx.fillRect(azar() * w, azar() * h, 2 + azar() * 27, azar() * 2);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  const mat = new T.MeshStandardMaterial({ map, color, metalness: .15, roughness: .3 });
  mat.userData.uvMundo = 14;
  return mat;
}

// La pintura deja ver el árido sobre todo en las zonas bajas y desgastadas.
function estuco(color) {
  const mat = superficie('rough_plaster_03', 4.7, color, 1, .19);
  return ampliarSombreador(mat, 'estuco', shader => {
    shader.vertexShader = 'varying float cota;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n cota = position.y;');
    shader.fragmentShader = 'varying float cota;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>', [
        'vec4 sampledDiffuseColor = texture2D(map, vMapUv);',
        'vec3 revoco = sampledDiffuseColor.rgb;',
        'float desgaste = 1.0 - smoothstep(0.0, 1.55, cota);',
        'float grano = dot(revoco, vec3(.299, .587, .114));',
        'diffuseColor.rgb *= mix(vec3(.66), vec3(grano) * 1.95, .28 + .55 * desgaste);',
        'diffuseColor.rgb *= 1.0 - .31 * desgaste;'
      ].join('\n'));
  });
}

// Baldosas de pasta pintada. La veta mineral del suelo se conserva en el relieve.
function baldosa(id) {
  const paleta = {
    positano: ['#ede0c4', '#286765', '#be873a'],
    alseef: ['#cba979', '#774430', '#e9c77a'],
    nubia: ['#dec292', '#245978', '#bb5026'],
  }[id];
  const azar = aleatorio(283);
  const map = lienzo(512, 512, ctx => {
    ctx.fillStyle = '#847460';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      ctx.save();
      ctx.translate(i * 128 + 64, j * 128 + 64);
      ctx.fillStyle = paleta[0];
      ctx.fillRect(-63, -63, 126, 126);
      ctx.fillStyle = 'rgba(86,51,24,' + azar() * .13 + ')';
      ctx.fillRect(-63, -63, 126, 126);
      ctx.strokeStyle = paleta[1];
      ctx.lineWidth = 3;
      ctx.strokeRect(-58, -58, 116, 116);
      for (let k = 0; k < 4; k++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.arc(58, 58, 25, Math.PI, Math.PI * 1.5);
        ctx.lineTo(58, 58);
        ctx.fillStyle = paleta[1];
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0, 40, 5, 12, 0, 0, Math.PI * 2);
        ctx.fillStyle = paleta[2];
        ctx.fill();
      }
      ctx.beginPath();
      for (let k = 0; k < 16; k++) {
        const a = k * Math.PI / 8, r = k % 2 ? 13 : 31;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.fillRect(-5, -5, 10, 10);
      ctx.restore();
    }
    for (let i = 0; i < 39000; i++) {
      ctx.fillStyle = azar() < .55 ? '#805d3624' : '#fffadb38';
      ctx.fillRect(azar() * 512, azar() * 512, 1.6, 1.6);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  // Esmalte liso con zonas gastadas y junta áspera. La rugosidad se lee del canal verde.
  const roughnessMap = lienzo(512, 512, ctx => {
    ctx.fillStyle = '#f0f0f0';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16; i++) {
      const x = (i % 4) * 128 + 1, y = Math.floor(i / 4) * 128 + 1, tono = Math.round(82 + azar() * 38);
      ctx.fillStyle = `rgb(${tono},${tono},${tono})`;
      ctx.fillRect(x, y, 126, 126);
    }
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = 'rgba(225,225,225,' + azar() * .22 + ')';
      ctx.beginPath();
      ctx.arc(azar() * 512, azar() * 512, 2 + azar() * 13, 0, 7);
      ctx.fill();
    }
  });
  roughnessMap.colorSpace = T.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = T.RepeatWrapping;
  const mat = new T.MeshStandardMaterial({ map, roughness: 1, roughnessMap, normalMap: textura('pavement_02_nor_gl', false) });
  mat.normalScale.setScalar(.13);
  mat.userData.uvMundo = 1.58;
  return mat;
}

export function materiales(id) {
  if (paletas.has(id)) return paletas.get(id);
  const e = estilos[id];
  const ciudad = id === 'kirribilli';
  const m = {
    paredes: e.paredes.map((c, i) => ciudad && i % 2 === 0
      ? superficie('red_brick_03', 2.25, 0xffecdf, 1.48)
      : estuco(c)),
    marco: material(e.marco), claro: material(0xf8e7c9), oscuro: material(0x272627),
    hierro: material(0x3c3935, .46, .55), cobre: material(0xb28a54, .45, .45),
    techo: id === 'positano' || ciudad
      ? superficie('roof_tiles_14', 3.1, ciudad ? 0xb0b4c4 : 0xffc098, ciudad ? 1.1 : 2.15)
      : superficie('sandstone_blocks_05', 3.2, 0xffe8c5),
    piso: superficie(e.piso, 3.2, 0xffffff, id === 'nubia' ? 1.6 : id === 'alseef' ? .84 : 1.18),
    piedra: superficie('sandstone_blocks_05', 2.55, 0xf6e5cf),
    acera: superficie('pavement_02', 2.2, 0xfff7eb, 1.21),
    corteza: superficie('rough_plaster_03', .85, 0x826a56, 1.1, .95),
    madera: superficie('wood_table_001', 2, 0xffffff, 1.5, .35),
    sueloInterior: ciudad ? superficie('wood_table_001', 3.4, 0xffeedb, 2.85) : baldosa(id),
    exterior: material(e.bruma), sombra: sombra(), vidrio: vidrio(), agua: agua(e.agua),
    petalo: material(0xae8ad1), barro: material(0xb8613e), verde: material(0x537451), azul: material(0x12658a),
    telas: [0xb94b2e, 0x2b7579, 0xf6c56a, 0xece0c4, 0x8a3746].map(c => material(c)),
    luz: conResplandor(new T.MeshStandardMaterial({ color: 0xffefbc, emissive: 0xffad58, emissiveIntensity: 1.6 })),
  };
  paletas.set(id, m);
  return m;
}

export function ambienteBarrio(estilo) {
  const e = estilos[estilo], m = materiales(estilo);
  return { cielo: 0xffffff, piso: m.piso, exterior: m.piso,
    niebla: [e.bruma, 35, estilo === 'alseef' ? 225 : 140], sombra: estilo === 'alseef' ? 44 : 37, extra: .6 };
}

export function iluminarBarrio(luz, estilo) {
  luz.cielo.material.map = textura('cielo');
  luz.cielo.material.toneMapped = false;
  luz.cielo.rotation.y = -.65;
  luz.sol.position.set(-30, estilo === 'nubia' ? 61 : 44, 47);
  luz.sol.color.setHex(estilo === 'alseef' ? 0xffdbad : 0xffebcc);
  luz.sol.intensity = 4.25;
  luz.hemi.groundColor.setHex(0xc2a485);
}

export function pieza(g, geometria, mat, x, y, z) {
  const malla = new T.Mesh(geometria, mat);
  malla.position.set(x, y, z);
  g.add(malla);
  return malla;
}

const cubo = new T.BoxGeometry();
export function caja(g, mat, x, y, z, w, h, d) {
  const malla = pieza(g, cubo, mat, x, y, z);
  malla.scale.set(w, h, d);
  return malla;
}

export function tubo(g, mat, inicio, fin, radio, radioFinal = radio, lados = 7) {
  const a = new T.Vector3(...inicio), b = new T.Vector3(...fin);
  const delta = b.clone().sub(a);
  const geo = new T.CylinderGeometry(radioFinal, radio, delta.length(), lados);
  const malla = pieza(g, geo, mat, ...a.lerp(b, .5).toArray());
  malla.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
  return malla;
}

export function contacto(g, m, x, z, w, d, altura = .022) {
  const plano = pieza(g, new T.PlaneGeometry(w, d), m.sombra, x, altura, z);
  plano.rotation.x = -Math.PI / 2;
}

