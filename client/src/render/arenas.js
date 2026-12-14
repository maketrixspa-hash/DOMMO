import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { calidadActual, liso, material } from './materiales.js';

const cache = new WeakMap();
function materiales() {
  const q = calidadActual();
  if (cache.has(q)) return cache.get(q);
  const mate = (color) => liso(color, { rugosidad: .9 });
  const suelo = (tipo, color, escala, rugosidad = .9) => {
    const m = material(tipo, { color, rugosidad, normal: 1.1 }).clone();
    m.userData.uvMundo = escala;
    return m;
  };
  const m = {
    granito: suelo('hormigon', 0xa9a39c, 2.6), basalto: suelo('grava', 0x777672, 2.1),
    pasto: suelo('pasto', 0x91a35e, 3.2), tierra: suelo('tierra', 0xd4bd93, 3.0),
    asfalto: suelo('hormigon', 0x5e6067, 3.2), cemento: suelo('hormigon', 0xa7a39a, 2.2),
    pisoMall: suelo('hormigon', 0xbfc3ca, 1.1, .58),
    ladrillo: suelo('bloques', 0xa7846f, 1.28), estuco: suelo('hormigon', 0xcdb084, 2.5),
    estucoFrio: suelo('hormigon', 0x9fadb2, 2.5), madera: suelo('madera', 0xa48967, 2.65),
    vidrio: liso(0x495c68, { rugosidad: .27, metalico: .25 }), chapa: mate(0x5c6164),
    pintura: mate(0xd5ccae), techoRojo: mate(0x854b45), techoAzul: mate(0x3f5968),
    marco: mate(0x303c42), metal: liso(0x777d83, { rugosidad: .5, metalico: .45 }), goma: mate(0x22262b),
    optica: mate(0xe3e4db), rojo: mate(0xb44033), verde: mate(0x5c7360),
    autoRojo: liso(0x884239, { rugosidad: .66, metalico: .35 }), autoAzul: liso(0x466878, { rugosidad: .56, metalico: .35 }),
    perfileriaMall: mate(0x323e48), cieloMall: mate(0xa0a7af), duna: mate(0x777c4f),
    agua: liso(0x488999, { rugosidad: .4, metalico: .1 }),
    cristal: new THREE.MeshStandardMaterial({ color: 0xbfe3ee, roughness: .08, metalness: .1, transparent: true, opacity: .22, depthWrite: false }),
    aguaBaja: new THREE.MeshStandardMaterial({ color: 0x3f7f8f, roughness: .15, metalness: .2, transparent: true, opacity: .72 }),
    luz: new THREE.MeshStandardMaterial({ color: 0xe4edf1, emissive: 0x9ebed1, emissiveIntensity: .65 }),
    roca: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true, vertexColors: true }),
  };
  cache.set(q, m);
  return m;
}

function colocar(g, geo, mat, x, y, z) {
  const malla = new THREE.Mesh(geo, mat);
  malla.position.set(x, y, z);
  g.add(malla);
  return malla;
}

function caja(g, w, h, d, mat, x = 0, y = h / 2, z = 0, radio = 0) {
  const geo = radio ? new RoundedBoxGeometry(w, h, d, 1, radio) : new THREE.BoxGeometry(w, h, d);
  return colocar(g, geo, mat, x, y, z);
}

// Secciones irregulares en altura para granito, basalto y siluetas del fondo.
function piedra(g, w, h, d, perfil, base, x = 0, y = 0, z = 0, semilla = 0) {
  const lados = 12, posiciones = [], colores = [], puntos = [];
  const tinta = new THREE.Color(base);
  for (const [capa, [alto, escala, desv]] of perfil.entries()) {
    puntos.push(Array.from({ length: lados }, (_, i) => {
      const a = 2 * Math.PI * i / lados;
      const peso = .94 + .06 * Math.sin(i * 91.23 + capa * 3.7 + semilla);
      const redondo = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** .55;
      return [Math.cos(a) * w * .5 * escala * peso * redondo + desv * w, alto * h, Math.sin(a) * d * .5 * escala * peso * redondo];
    }));
  }
  for (let k = 1; k < puntos.length; k++) for (let i = 0; i < lados; i++) {
    const j = (i + 1) % lados;
    posiciones.push(...puntos[k - 1][i], ...puntos[k][i], ...puntos[k - 1][j], ...puntos[k][i], ...puntos[k][j], ...puntos[k - 1][j]);
    const t = tinta.clone().multiplyScalar(.75 + .23 * (1 + Math.sin(i * 31.1 + semilla)) + .045 * k);
    for (let s = 0; s < 6; s++) colores.push(t.r, t.g, t.b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posiciones, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colores, 3));
  geo.computeVertexNormals();
  return colocar(g, geo, materiales().roca, x, y, z);
}

function perfilExtrudido(g, perfil, profundidad, mat, z = 0) {
  const forma = new THREE.Shape(perfil.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(forma, { depth: profundidad, bevelEnabled: false });
  geo.translate(0, 0, -profundidad / 2);
  return colocar(g, geo, mat, 0, 0, z);
}

function cerco(g, w, d, h, M) {
  const n = Math.ceil(w / .32);
  for (let i = 0; i < n; i++) {
    const x = ((i + .5) / n - .5) * w;
    caja(g, w / n, h * (.969 + .031 * Math.sin(i * 9.3) ** 2), d * .66, M.madera, x, h / 2, 0, .018);
  }
  for (const y of [.28, .75]) caja(g, w, .125, d * .16, M.madera, 0, h * y, d * .41);
}

function muroPiedra(g, w, d, h, M, volcanico) {
  caja(g, w, h, d, volcanico ? M.basalto : M.granito, 0, h / 2, 0, .10);
  const largo = Math.max(w, d), ejeX = w >= d, piezas = Math.ceil(largo / 2.4);
  for (let i = 0; i < piezas; i++) {
    const t = ((i + .5) / piezas - .5) * largo;
    caja(g, ejeX ? largo / piezas * .98 : w * .98, .19, ejeX ? d * .98 : largo / piezas * .98,
      volcanico ? M.granito : M.basalto, ejeX ? t : 0, h - .095, ejeX ? 0 : t, .07);
  }
}

function autoVolcado(g, w, d, h, M, lateral, color) {
  const coche = new THREE.Group();
  const ac = lateral ? h : w, alto = lateral ? w : h;
  const cilindroEje = (radio, ancho) => new THREE.CylinderGeometry(radio, radio, ancho, 12).rotateZ(Math.PI / 2);
  caja(coche, ac * .995, alto * .34, d * .98, color, 0, alto * .46, 0, .15);
  caja(coche, ac * .81, alto * .09, d * .82, M.chapa, 0, alto * .26, 0, .04);
  const perfil = [[-d * .31, alto * .61], [-d * .23, alto * .91], [d * .08, alto * .91], [d * .25, alto * .61]];
  perfilExtrudido(coche, perfil, ac * .79, M.vidrio).rotation.y = Math.PI / 2;
  caja(coche, ac * .83, alto * .11, d * .33, color, 0, alto * .945, d * .075, .06);
  for (const s of [-1, 1]) {
    caja(coche, .066, alto * .29, .09, color, s * ac * .41, alto * .754, d * .038);
    caja(coche, .055, alto * .235, .07, M.marco, s * ac * .43, alto * .729, d * .17);
    for (const k of [-1, 1]) {
      colocar(coche, cilindroEje(alto * .194, ac * .18), M.goma, s * ac * .404, alto * .195, k * d * .315);
      colocar(coche, cilindroEje(alto * .112, .025), M.metal, s * ac * .491, alto * .195, k * d * .315);
    }
    caja(coche, ac * .21, alto * .095, .044, M.optica, s * ac * .335, alto * .469, -d * .484);
    caja(coche, ac * .196, alto * .095, .044, M.rojo, s * ac * .34, alto * .46, d * .484);
  }
  coche.rotation.z = lateral ? Math.PI / 2 : Math.PI;
  coche.position.y = lateral ? h / 2 : h;
  g.add(coche);
}

function fachada(g, w, d, h, M, mall) {
  const transversal = w < d;
  const ancho = Math.max(w, d), espesor = Math.min(w, d);
  const pared = new THREE.Group();
  pared.rotation.y = transversal ? Math.PI / 2 : 0;
  g.add(pared);
  caja(pared, ancho, h, espesor, mall ? M.estucoFrio : M.ladrillo);
  const modulos = Math.max(1, Math.round(ancho / 4));
  const toldos = mall ? [M.verde, M.techoAzul, M.perfileriaMall, M.techoRojo] : [M.techoAzul, M.estuco, M.rojo, M.verde];
  for (const cara of [-1, 1]) for (let i = 0; i < modulos; i++) {
    const x = ((i + .5) / modulos - .5) * ancho, z = cara * (espesor / 2 + .012), vano = ancho / modulos;
    caja(pared, vano * .81, h * (mall ? .48 : .34), .08, M.marco, x, h * .31, z, .015);
    caja(pared, vano * .75, h * (mall ? .45 : .3), .085, mall ? M.vidrio : M.chapa, x, h * .31, z + cara * .025);
    if (mall) {
      caja(pared, .07, h * .45, .11, M.metal, x, h * .31, z + cara * .07);
      caja(pared, vano * .78, .31, .12, toldos[i % toldos.length], x, h * .58, z);
      caja(pared, vano * .65, .042, .15, M.luz, x, h * .57, z);
    } else {
      caja(pared, vano * .79, .23, .44, toldos[i % toldos.length], x, h * .51, z + cara * .12, .04);
      caja(pared, vano * .56, h * .19, .08, M.vidrio, x, h * .76, z);
      caja(pared, .06, h * .19, .13, M.marco, x, h * .76, z);
    }
  }
  for (const y of [h * .63, h - .2]) caja(pared, ancho, .19, espesor + .12, mall ? M.perfileriaMall : M.cemento, 0, y);
}

function casa(g, w, d, h, M, colorAlterno) {
  const muroH = h * .69;
  const muro = colorAlterno ? M.estucoFrio : M.estuco;
  const techo = colorAlterno ? M.techoAzul : M.techoRojo;
  caja(g, w, muroH, d, muro);
  caja(g, w + .08, .29, d + .08, M.cemento);
  const forma = [[-w / 2, muroH], [0, h], [w / 2, muroH]];
  perfilExtrudido(g, forma, d * .985, muro);
  const inclinacion = Math.atan2(h - muroH, w / 2);
  for (const s of [-1, 1]) {
    const alero = caja(g, Math.hypot(w / 2, h - muroH) + .34, .14, d + .45, techo, s * w / 4, (muroH + h) / 2, 0);
    alero.rotation.z = -s * inclinacion;
    caja(g, .14, .11, d + .4, M.marco, s * (w / 2 + .09), muroH - .025, 0, .028);
    for (const z of [-.3, .3]) {
      caja(g, .08, 1.18, 1.43, M.marco, s * w / 2, 2.55, z * d);
      caja(g, .09, 1.02, 1.29, M.vidrio, s * (w / 2 + .028), 2.55, z * d);
      caja(g, .14, .07, 1.47, M.pintura, s * (w / 2 + .04), 1.95, z * d);
      caja(g, .13, .98, .055, M.pintura, s * (w / 2 + .056), 2.55, z * d);
      caja(g, .13, .049, 1.29, M.pintura, s * (w / 2 + .056), 2.55, z * d);
    }
  }
  for (const s of [-1, 1]) {
    caja(g, 1.14, 2.24, .075, M.madera, w * .17, 1.12, s * d / 2);
    caja(g, .09, .09, .085, M.metal, w * .17 - .44, 1.03, s * (d / 2 + .07));
    caja(g, 1.63, .16, .58, techo, w * .17, 2.4, s * (d / 2 + .12), .04);
    caja(g, w * .36, 1.12, .08, M.marco, -w * .20, 2.67, s * d / 2);
    caja(g, w * .32, .97, .09, M.vidrio, -w * .20, 2.67, s * (d / 2 + .025));
  }
}

export function modeloArena(b, mapa) {
  const g = new THREE.Group(), M = materiales();
  const w = b.hw * 2, d = b.hd * 2, h = b.y1 - b.y0;
  switch (b.visual) {
    case 'peñasco': {
      const color = mapa.ambiente === 'rapanui' ? 0x605e58 : 0x898784;
      piedra(g, w, h, d, [[0, .99, 0], [.47, .98, 0], [.83, .91, -.014], [.98, .53, .02], [1, 0, .04]], color, 0, 0, 0, b.cx + b.cz);
      break;
    }
    case 'murete_volcanico': case 'murete_piedra': muroPiedra(g, w, d, h, M, b.visual === 'murete_volcanico'); break;
    case 'empalizada': cerco(g, w, d, h, M); break;
    case 'auto_techo': case 'auto_lado': autoVolcado(g, w, d, h, M, b.visual === 'auto_lado', b.id.startsWith('utilitario') ? M.autoAzul : M.autoRojo); break;
    case 'fachada_urbana': case 'fachada_mall': fachada(g, w, d, h, M, b.visual === 'fachada_mall'); break;
    case 'casa_vecinal': casa(g, w, d, h, M, b.cx > 0); break;
    case 'muro_vecinal': {
      caja(g, w, h, d, M.ladrillo);
      caja(g, w, .12, d, M.estuco, 0, h - .06);
      break;
    }
    case 'quiosco_urbano': case 'isla_mall': {
      const mall = b.visual === 'isla_mall';
      caja(g, w, h, d, mall ? M.estucoFrio : M.verde, 0, h / 2, 0, .095);
      const ranura = mall ? M.vidrio : M.chapa;
      for (const s of [-1, 1]) {
        caja(g, w * .87, h * .44, .07, ranura, 0, h * .48, s * d / 2, .022);
        caja(g, .07, h * .44, d * .84, ranura, s * w / 2, h * .48, 0, .022);
      }
      caja(g, w, h * .095, d, mall ? M.perfileriaMall : M.pintura, 0, h * .94, 0, .035);
      break;
    }
    case 'techo_mall': {
      caja(g, w, h, d, M.cieloMall);
      for (let x = -15; x <= 15; x += 7.5) {
        caja(g, .21, .19, d, M.perfileriaMall, x - 2.5, -.065);
        for (let z = -21; z <= 21; z += 7) {
          caja(g, 3.86, .138, 2.36, M.perfileriaMall, x, -.044, z, .025);
          caja(g, 3.7, .07, 2.21, M.luz, x, -.087, z, .024);
        }
      }
      break;
    }
    case 'columna_mall': {
      caja(g, w, h, d, M.estucoFrio, 0, h / 2, 0, .1);
      caja(g, w, .31, d, M.perfileriaMall, 0, .155, 0, .04);
      break;
    }
    case 'jardinera_mall': {
      caja(g, w, h * .66, d, M.cemento, 0, h * .33, 0, .08);
      caja(g, w * .89, h * .09, d * .87, M.tierra, 0, h * .64);
      for (let i = 0; i < 5; i++) colocar(g, new THREE.IcosahedronGeometry(.33, 0).scale(1, .78, 1), M.verde, (i - 2) * w * .16, h * .76, 0);
      break;
    }
    case 'torre_agua': { // base de ladrillo de la torre: ocupa toda su caja de colisión
      caja(g, w, h, d, M.ladrillo);
      for (let y = 1.6; y < h; y += 1.6) caja(g, w + .06, .1, d + .06, M.estuco, 0, y);
      caja(g, 1.1, 2.1, .08, M.chapa, 0, 1.05, d / 2 + .02);
      caja(g, w + .3, .18, d + .3, M.estuco, 0, h - .09);
      break;
    }
    case 'vidrio_muelle': { // vitrina: se ve a través y no para las balas
      caja(g, w, h, d, M.cristal);
      const largo = Math.max(w, d), enX = w >= d;
      for (const s of [-1, 1]) caja(g, enX ? .08 : d + .04, h, enX ? d + .04 : .08, M.marco, enX ? s * largo / 2 : 0, h / 2, enX ? 0 : s * largo / 2);
      caja(g, enX ? w : d + .06, .08, enX ? d + .06 : d, M.marco, 0, h - .04, 0);
      caja(g, enX ? w : d + .06, .1, enX ? d + .06 : d, M.marco, 0, .05, 0);
      break;
    }
    default: return null;
  }
  return g;
}

function pradera(g, M, mapa, ligero) {
  const xs = mapa.limites.maxX, zs = mapa.limites.maxZ;
  for (let i = 0; i < (ligero ? 49 : 145); i++) {
    const x = Math.sin(i * 28.39) * (xs - 1.2), z = Math.sin(i * 17.26) * (zs - 1.2);
    const ancho = .21 + (i % 3) * .06;
    const geo = new THREE.ConeGeometry(ancho, .22 + (i % 5) * .03, 3);
    colocar(g, geo, i % 3 ? M.verde : M.duna, x, .09, z).rotation.z = (i % 4 - 2) * .21;
  }
}

function moai(g, M, x, z, alto, variante) {
  const talla = new THREE.Group();
  talla.position.set(x, 0, z);
  talla.rotation.y = (z > 0 ? Math.PI : 0) + .34 + variante * .07;
  g.add(talla);
  const piedraMoai = variante % 2 === 0 ? M.granito : M.cemento;
  caja(talla, alto * .39, alto * .48, alto * .29, piedraMoai, 0, alto * .24, 0, alto * .045);
  caja(talla, alto * .32, alto * .564, alto * .30, piedraMoai, 0, alto * .706, 0, alto * .040);
  caja(talla, alto * .36, alto * .103, alto * .24, piedraMoai, 0, alto * .817, alto * .073, alto * .024);
  caja(talla, alto * .108, alto * .204, alto * .132, piedraMoai, 0, alto * .704, alto * .171, alto * .016);
  caja(talla, alto * .208, alto * .069, alto * .14, piedraMoai, 0, alto * .546, alto * .105, alto * .017);
  for (const s of [-1, 1]) caja(talla, alto * .050, alto * .277, alto * .061, piedraMoai, s * alto * .165, alto * .682, -.012, alto * .015);
}

function paisaje(g, M, mapa, ligero) {
  const paine = mapa.ambiente === 'paine';
  pradera(g, M, mapa, ligero);
  const orilla = paine ? -29 : -40;
  caja(g, 210, .05, 275, M.agua, orilla - 105, -.035, 0);
  if (paine) {
    for (const [x, z, w, h] of [[-60, -104, 24, 75], [-40, -110, 19, 89], [-20, -112, 16, 76], [25, 96, 20, 69], [52, 111, 23, 86], [74, 115, 19, 72]]) {
      piedra(g, w, h, 28, [[0, 1.5, 0], [.22, 1, .09], [.45, .87, .01], [.58, .74, .044], [.77, .68, .07], [.96, .53, -.05], [1, 0, 0]], 0xa2a199, x, -1.5, z, x);
      piedra(g, w * 2.55, h * .46, 48, [[0, 1.22, 0], [.40, 1.02, .044], [.73, .55, .12], [1, 0, .12]], 0x7f8a7a, x + 15, -2, z - 6, z);
      piedra(g, w * 1.4, h * .12, 12, [[0, 1, 0], [.25, .76, .04], [.67, .49, .12], [1, 0, .21]], 0xc5d3d4, x + 20, h * .235, z + 11, z);
    }
  } else {
    // Conjunto escultórico en una plataforma fuera del perímetro transitable.
    for (const s of [-1, 1]) {
      const z = s * 33;
      caja(g, 25, 1.27, 5, M.basalto, s * 5, .33, z, .18);
      const plataforma = new THREE.Group(); plataforma.position.y = .96; g.add(plataforma);
      for (let i = 0; i < 5; i++) moai(plataforma, M, s * 5 + (i - 2) * 4.7, z, 6.8 + Math.sin(i * 2.7) * .52, i + (s > 0 ? 1 : 0));
      for (const x of [-39, 30, 61]) piedra(g, 49, 11, 32, [[0, 1, 0], [.49, .82, -.05], [.82, .5, .12], [1, 0, .12]], 0x646f50, x, 0, s * 76, x);
    }
  }
}

export function decoracionArena(mapa, ligero) {
  const g = new THREE.Group(), M = materiales();
  switch (mapa.ambiente) {
    case 'paine': case 'rapanui': paisaje(g, M, mapa, ligero); break;
    case 'calle': {
      for (const s of [-1, 1]) {
        caja(g, 4.3, .08, 55.3, M.cemento, s * 13.96, .029, 0);
        caja(g, .11, .004, 53, M.pintura, s * 9.8, .004, 0);
        for (let k = -5; k <= 5; k++) caja(g, .55, .006, 2.7, M.pintura, k * 1.21, .006, s * 21.4);
        for (const [x, z, w, h] of [[19, 32, 11, 13], [27, -6, 8, 19], [22, -22, 9, 9]]) {
          caja(g, w, h, 12, M.estucoFrio, s * x, h / 2, s * z, .12);
        }
      }
      for (let z = -17; z <= 17; z += 4) caja(g, .10, .005, 1.95, M.pintura, 0, .006, z);
      break;
    }
    case 'mall': {
      for (const x of [-15.9, -12.8, 12.8, 15.9]) caja(g, .11, .004, 49, M.perfileriaMall, x, .005, 0);
      for (let z = -22; z <= 22; z += 2) caja(g, 39.2, .004, .014, M.metal, 0, .005, z);
      for (let x = -18; x <= 18; x += 2) caja(g, .014, .004, 49, M.metal, x, .005, 0);
      break;
    }
    case 'torre': {
      // Estanque arriba de la torre central y patas metálicas.
      colocar(g, new THREE.CylinderGeometry(3.1, 3.1, 3.2, ligero ? 12 : 24), M.chapa, 0, 8.1, 0);
      colocar(g, new THREE.ConeGeometry(3.3, 1.2, ligero ? 12 : 24), M.techoRojo, 0, 10.3, 0);
      for (const [x, z] of [[1.95, 1.95], [-1.95, 1.95], [1.95, -1.95], [-1.95, -1.95]]) caja(g, .16, 3.2, .16, M.metal, x, 8.1, z);
      break;
    }
    case 'muelle': {
      for (const a of mapa.agua ?? []) caja(g, a.hw * 2, .05, a.hd * 2, M.aguaBaja, a.x, .03, a.z);
      for (const s of [-1, 1]) for (let z = -22; z <= 22; z += 4) caja(g, .3, .9, .3, M.madera, s * 13, .45, z);
      break;
    }
    case 'casas': {
      caja(g, 5.9, .03, 39.8, M.cemento, 0, .005, 0);
      for (const s of [-1, 1]) {
        caja(g, 8.1, .022, 4.75, M.cemento, s * 8.3, .004, s * 14.4);
        for (const [x, z] of [[17.6, 3.8], [17.4, -12.2], [9, 25.7]]) {
          colocar(g, new THREE.CylinderGeometry(.13, .22, 4.1, 7), M.madera, s * x, 2.05, s * z);
          colocar(g, new THREE.IcosahedronGeometry(2.14, 1).scale(.81, 1.18, .86), M.verde, s * x, 4.3, s * z);
        }
      }
      break;
    }
  }
  return g;
}

export function ambienteArena(mapa, ligero) {
  const M = materiales();
  switch (mapa.ambiente) {
    case 'paine': return { piso: M.tierra, exterior: M.pasto, cielo: 0x6796bf, horizonte: 0xd4d2c6, niebla: [0x9bacb5, 59, 290] };
    case 'rapanui': return { piso: M.pasto, exterior: M.pasto, cielo: 0x5a9ac3, horizonte: 0xc1d6db, niebla: [0xa4bac5, 68, 280] };
    case 'calle': return { piso: M.asfalto, exterior: M.cemento, cielo: 0x8b92ac, horizonte: 0xdabcae, niebla: [0xaeb0b2, 46, 145] };
    case 'mall': return { piso: M.pisoMall, exterior: M.cemento, cielo: 0xa6b4c3, interior: true, extra: ligero ? .36 : .48 };
    case 'torre': return { piso: M.cemento, exterior: M.tierra, cielo: 0x8aa7c4, horizonte: 0xe2d6c2, niebla: [0xb4b8b6, 48, 160] };
    case 'muelle': return { piso: M.madera, exterior: M.agua, cielo: 0x7fa9cf, horizonte: 0xd3e2e8, niebla: [0xa9bfc9, 52, 200] };
    case 'casas': return { piso: M.pasto, exterior: M.pasto, cielo: 0x879cbd, horizonte: 0xefe0cc, niebla: [0xb7b5ad, 53, 185] };
    default: return null;
  }
}
