import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { calidadActual, liso, material } from './materiales.js';
import { conResplandor } from './sombreado.js';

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
    luz: conResplandor(new THREE.MeshStandardMaterial({ color: 0xe4edf1, emissive: 0x9ebed1, emissiveIntensity: .65 }), .5),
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
  coche.position.set(lateral ? w / 2 : 0, lateral ? h / 2 : h, 0); // de costado: el auto llena su caja (antes quedaba corrido medio ancho)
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
    case 'carrito_sopaipillas': { // carro de fritura con toldo a rayas, ruedas y vitrina
      caja(g, w, h * .62, d, M.pintura, 0, h * .31 + .18, 0, .04);
      caja(g, w * .9, h * .22, d * .55, M.cristal, 0, h * .76, -d * .15);
      for (const s of [-1, 1]) colocar(g, new THREE.CylinderGeometry(.2, .2, .08, 12).rotateZ(Math.PI / 2), M.goma, s * (w / 2 + .02), .2, d * .25);
      for (let i = 0; i < 4; i++) caja(g, w + .1, .05, d / 4 - .01, i % 2 ? M.pintura : M.rojo, 0, h + .55, -d / 2 + (i + .5) * d / 4);
      for (const sz of [-1, 1]) caja(g, .04, .6, .04, M.metal, w / 2 - .05, h + .25, sz * (d / 2 - .05));
      caja(g, .5, .18, .35, M.metal, 0, h * .66, d * .3);
      break;
    }
    case 'puerta_corrediza': { // portón de tablas con marco metálico y riel arriba
      const largo = Math.max(w, d), enX = w >= d, grosor = Math.min(w, d);
      const tabla = (ancho, alto, x, y, mat) => caja(g, enX ? ancho : grosor, alto, enX ? grosor : ancho, mat, enX ? x : 0, y, enX ? 0 : x);
      for (let i = 0; i < 7; i++) tabla(largo / 7 - .03, h - .1, -largo / 2 + (i + .5) * largo / 7, h / 2, M.madera);
      tabla(largo, .09, 0, .3, M.metal); tabla(largo, .09, 0, h - .25, M.metal);
      for (const s of [-1, 1]) tabla(.08, h, s * (largo / 2 - .04), h / 2, M.metal);
      tabla(.12, .3, largo * .32, h * .5, M.marco);
      break;
    }
    case 'andamio': { // plataforma de tablones sobre caños, con baranda hacia afuera
      caja(g, w, h * .4, d, M.madera, 0, h * .8);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) caja(g, .07, b.y0 + h + 1, .07, M.metal, sx * (w / 2 - .05), -b.y0 + (b.y0 + h + 1) / 2, sz * (d / 2 - .05));
      for (const sz of [-1, 1]) caja(g, w, .05, .05, M.metal, 0, h + .95, sz * (d / 2 - .05));
      caja(g, .05, .05, d, M.metal, -w / 2 + .05, h + .95, 0);
      for (const y of [.9, 1.7]) caja(g, .05, .05, d, M.metal, w / 2 - .05, -b.y0 + y, 0);
      break;
    }
    case 'techo_ducto': caja(g, w, h, d, M.chapa); for (let z = -d / 2 + .5; z < d / 2; z += 1) caja(g, w + .04, .04, .06, M.marco, 0, h, z); break;
    case 'vidrio_muelle': { // vitrina: se ve a través y no para las balas
      caja(g, w, h, d, M.cristal);
      const largo = Math.max(w, d), enX = w >= d;
      for (const s of [-1, 1]) caja(g, enX ? .08 : d + .04, h, enX ? d + .04 : .08, M.marco, enX ? s * largo / 2 : 0, h / 2, enX ? 0 : s * largo / 2);
      caja(g, enX ? w : d + .06, .08, enX ? d + .06 : d, M.marco, 0, h - .04, 0);
      caja(g, enX ? w : d + .06, .1, enX ? d + .06 : d, M.marco, 0, .05, 0);
      break;
    }
    // ------------------------------------------------ estructuras que se recorren (muros en trozos, techos, muebles)
    case 'muro_local': caja(g, w, h, d, M.estucoFrio); if (b.y0 === 0) caja(g, w + .02, .12, d + .02, M.perfileriaMall, 0, .06); break;
    case 'losa_mall': caja(g, w, h, d, M.cieloMall); caja(g, w + .06, .14, d + .06, M.perfileriaMall, 0, h - .07); break;
    case 'meson': caja(g, w, h - .06, d, M.madera, 0, (h - .06) / 2); caja(g, w + .08, .06, d + .08, M.pintura, 0, h - .03); break;
    case 'muro_casa': {
      caja(g, w, h, d, b.cx > 0 ? M.estucoFrio : M.estuco);
      if (b.y0 === 0) caja(g, w + .06, .29, d + .06, M.cemento, 0, .145); // zócalo
      if (Math.abs(b.y1 - 1.05) < .02) caja(g, w + .06, .07, d + .16, M.pintura, 0, h - .035); // alféizar
      if (b.y0 > .5 && b.y0 < 2.4) caja(g, w + .04, .1, d + .08, M.pintura, 0, .05); // dintel
      break;
    }
    case 'techo_casa': {
      const muro = b.cx > 0 ? M.estucoFrio : M.estuco, techo = b.cx > 0 ? M.techoAzul : M.techoRojo;
      // Cumbrera a lo largo del lado largo; aleros con grosor y cielo pintado por dentro.
      const enZ = d >= w, luz = enZ ? w : d, largo = enZ ? d : w;
      const t = new THREE.Group();
      perfilExtrudido(t, [[-luz / 2, 0], [0, h], [luz / 2, 0]], largo * .985, muro);
      const inclinacion = Math.atan2(h, luz / 2);
      for (const sg of [-1, 1]) {
        const alero = caja(t, Math.hypot(luz / 2, h) + .34, .14, largo + .45, techo, sg * luz / 4, h / 2, 0);
        alero.rotation.z = -sg * inclinacion;
        caja(t, .14, .11, largo + .4, M.marco, sg * (luz / 2 + .09), -.025, 0, .028);
      }
      caja(t, luz, .06, largo, M.pintura, 0, .03, 0);
      if (!enZ) t.rotation.y = Math.PI / 2;
      g.add(t);
      break;
    }
    case 'mesa': { // mesa volcada de canto: la cubierta hace de escudo
      caja(g, w, h, .06, M.madera, 0, h / 2, -d / 2 + .03);
      for (const sx of [-1, 1]) for (const y of [.15, h - .15]) caja(g, .07, .07, d - .1, M.marco, sx * (w / 2 - .12), y, .02);
      break;
    }
    case 'muro_caseta': caja(g, w, h, d, M.verde); if (b.y0 === 0) caja(g, w + .04, .18, d + .04, M.marco, 0, .09); break;
    case 'losa_caseta': caja(g, w + .3, h, d + .3, M.pintura, 0, h / 2, 0, .03); break;
    case 'contenedor_abierto': case 'contenedor_lateral': contenedorHueco(g, w, d, h, M, b.visual === 'contenedor_lateral'); break;
    case 'paradero': {
      caja(g, w, h, d, M.chapa, 0, h / 2, 0, .02);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) caja(g, .12, b.y0, .12, M.metal, sx * 1.65, -b.y0 / 2, sz * 1.45);
      for (const sz of [-1, 1]) {
        caja(g, 2.6, .07, .42, M.madera, 0, -b.y0 + .47, sz * .55);
        for (const sx of [-1, 1]) caja(g, .06, .44, .06, M.metal, sx * 1.1, -b.y0 + .22, sz * .55);
      }
      break;
    }
    case 'panel_paradero': caja(g, w, h, d, M.marco); caja(g, w - .3, h - .7, d + .02, M.luz, 0, h / 2 + .15); break;
    case 'peldano_vagon': caja(g, w, h, d, M.marco); caja(g, w + .02, .05, d + .02, M.metal, 0, h - .025); break;
    // ------------------------------------------------ puertas (se abren con Usar; el escenario las corre o las sube)
    case 'puerta_metal': case 'puerta_vidrio': case 'puerta_casa': case 'puerta_vagon':
    case 'puerta_contenedor': case 'cortina_metal': case 'porton_nave':
      hojaPuerta(g, w, h, d, M, b.visual);
      break;
    default: return null;
  }
  return g;
}

// Hoja de puerta sobre su lado largo (x o z según la caja). Cada tipo con su material y sus detalles.
function hojaPuerta(g, w, h, d, M, tipo) {
  const largo = Math.max(w, d), enX = w >= d, grosor = Math.min(w, d);
  const tabla = (ancho, alto, x, y, mat, prof = grosor) => caja(g, enX ? ancho : prof, alto, enX ? prof : ancho, mat, enX ? x : 0, y, enX ? 0 : x);
  const marco = (mat, b = .07) => {
    for (const s of [-1, 1]) tabla(b, h, s * (largo / 2 - b / 2), h / 2, mat, grosor + .02);
    tabla(largo, b, 0, h - b / 2, mat, grosor + .02); tabla(largo, b, 0, b / 2, mat, grosor + .02);
  };
  switch (tipo) {
    case 'puerta_metal':
      tabla(largo, h, 0, h / 2, M.metal); marco(M.marco);
      tabla(.14, .05, largo * .32, 1.02, M.goma, grosor + .1);
      break;
    case 'puerta_vidrio':
      tabla(largo - .1, h - .1, 0, h / 2, M.cristal); marco(M.perfileriaMall, .06);
      tabla(largo * .5, .04, 0, 1.05, M.metal, grosor + .08);
      break;
    case 'puerta_casa':
      tabla(largo, h, 0, h / 2, M.madera); marco(M.pintura, .06);
      for (const y of [h * .3, h * .72]) tabla(largo * .62, h * .3, 0, y, M.madera, grosor + .03);
      tabla(.06, .06, largo * .36, 1.0, M.metal, grosor + .1);
      break;
    case 'puerta_vagon': case 'puerta_contenedor': {
      const pintura = tipo === 'puerta_vagon' ? M.rojo : M.verde;
      tabla(largo, h, 0, h / 2, pintura);
      for (let x = -largo / 2 + .15; x < largo / 2; x += .3) tabla(.08, h - .1, x, h / 2, pintura, grosor + .04);
      marco(M.marco, .06);
      tabla(.04, h * .6, largo * .3, h / 2, M.metal, grosor + .12);
      break;
    }
    case 'cortina_metal':
      for (let y = .06; y < h; y += .12) tabla(largo, .1, 0, y, Math.round(y / .12) % 2 ? M.chapa : M.metal);
      tabla(largo, .08, 0, .04, M.marco, grosor + .04);
      break;
    case 'porton_nave':
      tabla(largo, h, 0, h / 2, M.chapa); marco(M.marco, .12);
      for (let x = -largo / 2 + .6; x < largo / 2 - .3; x += .6) tabla(.05, h - .2, x, h / 2, M.marco, grosor + .03);
      tabla(largo, .12, 0, h * .5, M.marco, grosor + .04);
      break;
    default: tabla(largo, h, 0, h / 2, M.madera);
  }
}

// Contenedor hueco que se cruza por dentro: lateral = vanos al centro de los lados largos; si no, extremos abiertos.
// Se arma a lo largo de x y se gira si el contenedor va a lo largo de z.
function contenedorHueco(g, w, d, h, M, lateral) {
  const enZ = d >= w, largo = enZ ? d : w, ancho = enZ ? w : d;
  const c = new THREE.Group();
  const pintura = lateral ? M.verde : M.autoAzul;
  const t = .08, vano = 1.5, altoVano = h - .25;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) caja(c, .14, h, .14, M.marco, sx * (largo / 2 - .07), h / 2, sz * (ancho / 2 - .07));
  caja(c, largo, .1, ancho, pintura, 0, h - .05);
  for (let x = -largo / 2 + .3; x < largo / 2; x += .6) caja(c, .08, .04, ancho, pintura, x, h + .02);
  caja(c, largo - .2, .04, ancho - .2, M.madera, 0, .02); // piso de tablas
  for (const sz of [-1, 1]) {
    const z = sz * (ancho / 2 - t / 2);
    const lado = (xa, xb, ya = 0, yb = h) => caja(c, xb - xa, yb - ya, t, pintura, (xa + xb) / 2, (ya + yb) / 2, z);
    if (lateral) { lado(-largo / 2, -vano / 2); lado(vano / 2, largo / 2); lado(-vano / 2, vano / 2, altoVano, h); }
    else lado(-largo / 2, largo / 2);
    for (let x = -largo / 2 + .25; x < largo / 2; x += .28) {
      if (lateral && Math.abs(x) < vano / 2 + .05) continue;
      caja(c, .06, h - .2, t + .05, pintura, x, h / 2, z);
    }
  }
  // Extremos: cerrados con barras de cierre (lateral) o abiertos con las hojas abiertas contra el costado.
  for (const sx of [-1, 1]) {
    const x = sx * (largo / 2 - t / 2);
    if (lateral) {
      caja(c, t, h, ancho, pintura, x, h / 2, 0);
      for (const z of [-.2, .2]) caja(c, t + .06, h - .3, .04, M.metal, x, h / 2, z * ancho);
    } else {
      caja(c, .1, .25, ancho, M.marco, x, h - .125, 0); // dintel: tan alto como el que choca
      for (const sz of [-1, 1]) caja(c, ancho / 2, h - .2, .05, pintura, x + sx * ancho / 4, h / 2, sz * (ancho / 2 + .04));
    }
  }
  if (enZ) c.rotation.y = Math.PI / 2;
  g.add(c);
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
  const orilla = -(mapa.limites.maxX + (paine ? 7.5 : 18)); // mar a un costado, más allá del perímetro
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
      const z = s * (mapa.limites.maxZ + 7); // plataforma de moáis detrás de cada base
      caja(g, 25, 1.27, 5, M.basalto, s * 5, .33, z, .18);
      const plataforma = new THREE.Group(); plataforma.position.y = .96; g.add(plataforma);
      for (let i = 0; i < 5; i++) moai(plataforma, M, s * 5 + (i - 2) * 4.7, z, 6.8 + Math.sin(i * 2.7) * .52, i + (s > 0 ? 1 : 0));
      for (const x of [-39, 30, 61]) piedra(g, 49, 11, 32, [[0, 1, 0], [.49, .82, -.05], [.82, .5, .12], [1, 0, .12]], 0x646f50, x, 0, s * (mapa.limites.maxZ + 50), x);
    }
  }
}

export function decoracionArena(mapa, ligero) {
  const g = new THREE.Group(), M = materiales();
  switch (mapa.ambiente) {
    case 'paine': case 'rapanui': paisaje(g, M, mapa, ligero); break;
    case 'calle': {
      // Murales comunitarios en el segundo piso de las fachadas interiores (uno por lado, simétricos).
      for (const s of [-1, 1]) {
        const mural = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.3), new THREE.MeshStandardMaterial({ map: texturaMural(s > 0 ? 1 : 2), roughness: .9 }));
        mural.position.set(s * 15.5, 4.75, s * 10); // segundo piso: sobre los toldos de los locales
        mural.rotation.y = -s * Math.PI / 2;
        g.add(mural);
      }
      if (fiestas()) for (const z of [-14, 14]) banderines(g, M, [-15.5, 5.5, z], [15.5, 5.5, z], 3.6);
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
      // Tambores, cañerías y cables por fuera del muro; manchas de aceite y líneas pintadas en el patio.
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) colocar(g, new THREE.CylinderGeometry(.32, .32, .9, 12), i % 2 ? M.rojo : M.chapa, s * (16.4 + (i % 2) * .7), .45, s * (-12 + i * 2.2));
        caja(g, .22, .22, 38, M.metal, s * 15.6, 3.45, 0, .05);
        caja(g, 3, .01, .12, M.pintura, s * 5, .006, s * 12);
        colocar(g, new THREE.CylinderGeometry(1.1, 1.1, .005, 16), M.goma, s * 6, .004, s * -9).material = M.goma;
      }
      for (const [x, z, w, h] of [[-24, -10, 12, 9], [25, 8, 10, 12], [0, 30, 26, 7], [-6, -31, 18, 10]]) caja(g, w, h, 8, M.estucoFrio, x, h / 2, z, .1);
      // Estanque arriba de la torre central y patas metálicas.
      colocar(g, new THREE.CylinderGeometry(3.1, 3.1, 3.2, ligero ? 12 : 24), M.chapa, 0, 8.1, 0);
      colocar(g, new THREE.ConeGeometry(3.3, 1.2, ligero ? 12 : 24), M.techoRojo, 0, 10.3, 0);
      for (const [x, z] of [[1.95, 1.95], [-1.95, 1.95], [1.95, -1.95], [-1.95, -1.95]]) caja(g, .16, 3.2, .16, M.metal, x, 8.1, z);
      break;
    }
    case 'muelle': {
      for (const a of mapa.agua ?? []) caja(g, a.hw * 2, .05, a.hd * 2, M.aguaBaja, a.x, .03, a.z);
      // Tablas del muelle, botes de pescadores en el agua de afuera, boyas y faroles.
      for (let z = -24; z <= 24; z += .9) caja(g, 26, .006, .03, M.marco, 0, .004, z);
      for (const [x, z, giro, color] of [[-26, -8, .3, M.rojo], [27, 12, -.4, M.techoAzul], [-24, 18, 1.2, M.verde], [25, -20, 2.4, M.pintura]]) {
        const bote = new THREE.Group();
        bote.position.set(x, -.1, z); bote.rotation.y = giro;
        caja(bote, 1.8, .55, 5, color, 0, .27, 0, .2);
        caja(bote, 1.5, .05, 4.4, M.madera, 0, .5, 0);
        caja(bote, .9, .7, 1.2, M.pintura, 0, .85, -.8, .08);
        g.add(bote);
      }
      for (const [x, z] of [[-30, 0], [30, -4], [0, 34], [4, -34]]) colocar(g, new THREE.SphereGeometry(.35, 10, 8), M.rojo, x, .1, z);
      for (const s of [-1, 1]) for (const z of [-18, 0, 18]) {
        caja(g, .1, 3.6, .1, M.marco, s * 18.6, 1.8, z);
        colocar(g, new THREE.SphereGeometry(.18, 8, 6), M.luz, s * 18.6, 3.7, z);
      }
      for (const s of [-1, 1]) for (let z = -22; z <= 22; z += 4) caja(g, .3, .9, .3, M.madera, s * 13, .45, z);
      break;
    }
    case 'casas': {
      caja(g, 5.9, .03, 39.8, M.cemento, 0, .005, 0);
      micro(g, M, 21.5, 3, 0);
      kiosko(g, M, -20.5, 6);
      if (fiestas()) banderines(g, M, [-14, 6, 0], [14, 6, 0], 4.2);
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

const largo = (mapa) => mapa.limites.maxZ > 40;
const sombraDe = (mapa) => Math.max(48, Math.ceil(mapa.limites.maxZ + 10));

export function ambienteArena(mapa, ligero) {
  const M = materiales();
  switch (mapa.ambiente) {
    // Mapas largos de francotirador: la niebla empieza más lejos y la sombra cubre todo el largo.
    case 'paine': return { piso: M.tierra, exterior: M.pasto, cielo: 0x6796bf, horizonte: 0xd4d2c6, niebla: [0x9bacb5, largo(mapa) ? 110 : 59, 290], sombra: sombraDe(mapa) };
    case 'rapanui': return { piso: M.pasto, exterior: M.pasto, cielo: 0x5a9ac3, horizonte: 0xc1d6db, niebla: [0xa4bac5, largo(mapa) ? 110 : 68, 280], sombra: sombraDe(mapa) };
    case 'calle': return { piso: M.asfalto, exterior: M.cemento, cielo: 0x8b92ac, horizonte: 0xdabcae, niebla: [0xaeb0b2, 46, 145] };
    case 'mall': return { piso: M.pisoMall, exterior: M.cemento, cielo: 0xa6b4c3, interior: true, extra: ligero ? .36 : .48 };
    case 'torre': case 'propio': return { piso: M.cemento, exterior: M.tierra, cielo: 0x8aa7c4, horizonte: 0xe2d6c2, niebla: [0xb4b8b6, 48, 160] };
    case 'muelle': return { piso: M.madera, exterior: M.agua, cielo: 0x7fa9cf, horizonte: 0xd3e2e8, niebla: [0xa9bfc9, 52, 200] };
    case 'casas': return { piso: M.pasto, exterior: M.pasto, cielo: 0x879cbd, horizonte: 0xefe0cc, niebla: [0xb7b5ad, 53, 185] };
    default: return null;
  }
}

// Fiestas Patrias: banderines solo en septiembre (o con ?fiestas en el enlace para probar).
function fiestas() {
  try { return new Date().getMonth() === 8 || new URLSearchParams(location.search).has('fiestas'); } catch { return false; }
}

// Guirnalda de banderines triangulares rojos, blancos y azules entre dos puntos, con su comba.
function banderines(g, M, [x1, y1, z1], [x2, y2, z2], comba = 1) {
  const n = Math.round(Math.hypot(x2 - x1, z2 - z1) / .55);
  const mats = [0xc8323a, 0xf2f2ee, 0x2f4fa8].map((color) => new THREE.MeshStandardMaterial({ color, roughness: .8, side: THREE.DoubleSide }));
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-.17, 0, 0, .17, 0, 0, 0, -.36, 0], 3));
  geo.computeVertexNormals();
  for (let i = 0; i <= n; i++) {
    const t = i / n, y = y1 + (y2 - y1) * t - Math.sin(Math.PI * t) * comba * .35;
    const m = new THREE.Mesh(geo, mats[i % 3]);
    m.position.set(x1 + (x2 - x1) * t, y, z1 + (z2 - z1) * t);
    m.rotation.y = Math.atan2(-(z2 - z1), x2 - x1);
    g.add(m);
  }
}

// Micro antigua estacionada afuera: carrocería amarilla, ventanas en fila y ruedas.
function micro(g, M, x, z, giro) {
  const m = new THREE.Group();
  m.position.set(x, 0, z); m.rotation.y = giro;
  const amarillo = liso(0xd8a634, { rugosidad: .6, metalico: .2 });
  caja(m, 2.5, 2.2, 10, amarillo, 0, 1.55, 0, .25);
  caja(m, 2.4, .25, 9.8, M.pintura, 0, 2.72, 0, .1);
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) caja(m, .04, .75, 1.05, M.vidrio, s * 1.26, 2.05, -4 + i * 1.3);
  caja(m, 2.2, .9, .05, M.vidrio, 0, 2.05, 5.01);
  for (const zr of [-3.2, 3.4]) for (const s of [-1, 1]) colocar(m, new THREE.CylinderGeometry(.48, .48, .3, 14).rotateZ(Math.PI / 2), M.goma, s * 1.18, .48, zr);
  caja(m, 2.52, .12, 10.02, M.marco, 0, .62, 0);
  g.add(m);
}

// Kiosko de diarios y dulces con cortina metálica a medio subir.
function kiosko(g, M, x, z) {
  caja(g, 2.4, 2.4, 2, M.verde, x, 1.2, z, .05);
  caja(g, 2.8, .14, 2.4, M.techoRojo, x, 2.5, z);
  caja(g, 2.0, .9, .05, M.chapa, x, 1.95, z + 1.01);
  caja(g, 2.0, .7, .3, M.madera, x, .9, z + 1.15);
}

// Mural pintado a mano (dibujo propio): cordillera, sol, mar y figuras; dos variantes.
const murales = new Map();
function texturaMural(variante) {
  if (murales.has(variante)) return murales.get(variante);
  const c = document.createElement('canvas');
  c.width = 512; c.height = 232;
  const x = c.getContext('2d');
  const cielo = x.createLinearGradient(0, 0, 0, 232);
  cielo.addColorStop(0, variante === 1 ? '#f2a65a' : '#5aa6c8'); cielo.addColorStop(1, variante === 1 ? '#f6d68a' : '#bfe3d6');
  x.fillStyle = cielo; x.fillRect(0, 0, 512, 232);
  x.fillStyle = variante === 1 ? '#fff1b8' : '#ffe27a';
  x.beginPath(); x.arc(variante === 1 ? 380 : 110, 70, 38, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#5b5f86';
  x.beginPath(); x.moveTo(0, 170);
  for (let i = 0; i <= 8; i++) x.lineTo(i * 64, i % 2 ? 80 + (i * 37 % 40) : 150);
  x.lineTo(512, 232); x.lineTo(0, 232); x.fill();
  x.fillStyle = '#ffffff';
  for (let i = 1; i < 8; i += 2) { x.beginPath(); x.moveTo(i * 64 - 18, 112); x.lineTo(i * 64, 80 + (i * 37 % 40)); x.lineTo(i * 64 + 18, 112); x.fill(); }
  x.fillStyle = variante === 1 ? '#2e7d6b' : '#2b5c8a';
  x.fillRect(0, 190, 512, 42);
  // Figuras tomadas de la mano a lo largo del borde inferior.
  const colores = ['#c8443a', '#2d2d2d', '#e9c46a', '#6a4c93', '#f4f1de'];
  for (let i = 0; i < 9; i++) {
    x.fillStyle = colores[i % colores.length];
    const px = 40 + i * 54;
    x.beginPath(); x.arc(px, 168, 10, 0, Math.PI * 2); x.fill();
    x.fillRect(px - 9, 178, 18, 34);
    x.fillRect(px + 9, 186, 18, 5);
  }
  x.fillStyle = 'rgba(0,0,0,.65)'; x.font = 'bold 22px sans-serif';
  x.fillText(variante === 1 ? 'LA CALLE ES DE TODOS' : 'NUESTRO BARRIO', 24, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  murales.set(variante, t);
  return t;
}
