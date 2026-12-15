import * as T from 'three';
import { aleatorio, caja, contacto, materiales, pieza, tubo } from './materialesBarrios.js';
import { jardinera, racimo } from './vegetacionBarrios.js';
import { modeloRefugio } from './refugiosBarrios.js';
import { grafiti, placa } from './arteUrbano.js';
import { construirCalle } from './callesBarrios.js';

// Se usan las piezas físicas del recinto. Las aberturas del modelo y de la
// simulación comparten posición, anchura y altura en las cuatro caras.
export function modeloBarrio(b, estilo) {
  const m = materiales(estilo);
  if (b.id.startsWith('refugio_')) return modeloRefugio(b, m);
  const indice = b.visual?.match(/^barrio_fachada_([0-3])$/)?.[1];
  const mat = indice !== undefined ? m.paredes[indice] : b.visual === 'barrio_techo' ? m.techo : m.piedra;
  const g = new T.Group();
  if (b.id.startsWith('limite_')) {
    // Antepecho bajo y reja a la altura del límite físico. Se sigue viendo la costa.
    const reja = new T.Group();
    if (b.hd > b.hw) reja.rotation.y = Math.PI / 2;
    g.add(reja);
    const ancho = Math.max(b.hw, b.hd) * 2;
    const n = Math.max(1, Math.round(ancho / 3.9));
    const alto = b.visual === 'barrio_costa' ? .51 : .80;
    caja(reja, m.piedra, 0, alto / 2, 0, ancho, alto, .48);
    caja(reja, m.claro, 0, alto + .036, 0, ancho, .09, .54);
    for (let i = 0; i < n; i++) {
      const tramo = new T.Group();
      const paso = ancho / n;
      tramo.position.x = (i - (n - 1) / 2) * paso;
      reja.add(tramo);
      caja(tramo, m.piedra, -paso / 2, 1.47, 0, .36, 2.94, .49);
      caja(tramo, m.claro, -paso / 2, 2.94, 0, .46, .12, .54);
      baranda(tramo, m, paso - .33, alto + .09, 0, 2.75 - alto);
    }
    return g;
  }
  const altura = b.y1 - b.y0;
  if (b.visual === 'barrio_reja') {
    const reja = new T.Group();
    reja.rotation.y = b.hd > b.hw ? Math.PI / 2 : 0;
    g.add(reja);
    baranda(reja, m, 2 * Math.max(b.hw, b.hd), 0, 0, altura);
    return g;
  }
  // El volumen físico del captador de viento se detalla en azotea().
  if (b.visual === 'barrio_torre') return g;
  const superficies = {
    barrio_azotea: m.acera, barrio_piso: m.sueloInterior, barrio_balcon: m.piedra,
    barrio_escalon: m.piedra, barrio_pretil: m.piedra,
  };
  if (superficies[b.visual]) {
    const losa = b.visual === 'barrio_piso' || b.visual === 'barrio_azotea';
    const remate = losa ? .04 : b.visual === 'barrio_pretil' ? .08 : b.visual === 'barrio_escalon' ? .037 : 0;
    const w = b.hw * 2, d = b.hd * 2, extra = losa ? 0 : .016;
    caja(g, losa ? m.claro : superficies[b.visual], 0, (altura - remate) / 2, 0, w, altura - remate, d);
    if (remate) caja(g, losa ? superficies[b.visual] : m.claro, 0, altura - remate / 2, 0, w + extra, remate, d + extra);
    return g;
  }
  const base = indice !== undefined && !b.y0 ? .42 : 0;
  if (base) caja(g, m.piedra, 0, base / 2, 0, b.hw * 2, base, b.hd * 2);
  caja(g, mat, 0, (altura + base) / 2, 0, b.hw * 2, altura - base, b.hd * 2);
  return g;
}

// Moldura semicircular, construida encima del vano libre.
function arco(g, mat, x, y, z, radio, grosor, alto) {
  const perfil = new T.Shape();
  perfil.absarc(0, 0, radio + grosor, 0, Math.PI, false);
  perfil.absarc(0, 0, radio, Math.PI, 0, true);
  perfil.closePath();
  const geo = new T.ExtrudeGeometry(perfil, { bevelEnabled: false, depth: .11, curveSegments: 12 });
  pieza(g, geo, mat, x, y, z).scale.y = alto / radio;
}

function baranda(g, m, ancho, y, z, alto) {
  for (const h of [0, alto * .81, alto]) caja(g, m.hierro, 0, y + h, z, ancho, .035, .04);
  const n = Math.ceil(ancho / .19);
  for (let i = 0; i <= n; i++) {
    const x = ancho * (i / n - .5);
    caja(g, m.hierro, x, y + alto / 2, z, .024, alto, .024);
  }
}

function ventana(frente, m, estilo, x, y, ancho, alto, balcon, azar) {
  const italiana = estilo === 'positano', arabe = estilo === 'alseef', nubia = estilo === 'nubia';
  const marco = arabe || nubia ? m.marco : m.claro;
  const base = y - alto / 2;
  caja(frente, m.oscuro, x, y, .016, ancho + .15, alto + .16, .04);
  caja(frente, m.vidrio, x, y, .04, ancho, alto, .035);
  for (const lado of [-1, 1]) {
    caja(frente, marco, x + lado * ancho / 2, y, .082, .085, alto + .16, .12);
    caja(frente, marco, x, y + lado * alto / 2, .086, ancho + .15, .09, .13);
  }
  caja(frente, m.piedra, x, base - .096, .119, ancho + .32, .11, .27);
  caja(frente, marco, x, y, .08, .04, alto, .047);
  for (const dy of [-.16, .21]) caja(frente, marco, x, y + dy * alto, .078, ancho, .036, .04);
  if (italiana) {
    const color = azar() > .3 ? m.marco : m.verde;
    for (const lado of [-1, 1]) {
      const hoja = new T.Group();
      hoja.position.set(x + lado * (ancho * .5 + .08), y, .11);
      hoja.rotation.y = -lado * (.065 + azar() * .25);
      frente.add(hoja);
      const centro = lado * ancho * .184;
      caja(hoja, color, centro, 0, 0, ancho * .37, alto + .07, .05);
      for (let i = 1; i <= 9; i++) {
        caja(hoja, color, centro, alto * (i / 10 - .5), .04, ancho * .30, .057, .064).rotation.x = -.42;
      }
    }
  } else if (arabe) {
    caja(frente, m.madera, x, y + alto / 2 + .15, .15, ancho + .49, .17, .35);
    for (let k = 1; k <= 7; k++) caja(frente, m.madera, x + ancho * (k / 8 - .5), y, .147, .05, alto, .07);
    for (let k = 1; k <= 5; k++) caja(frente, m.madera, x, base + alto * k / 6, .18, ancho + .06, .044, .038);
  } else if (nubia) {
    arco(frente, m.claro, x, y + alto / 2 + .05, .008, ancho / 2, .12, .34);
    caja(frente, m.marco, x, base - .19, .052, ancho + .28, .07, .12);
  } else {
    caja(frente, m.claro, x, y + alto / 2 + .14, .117, ancho + .29, .12, .22);
  }
  if (balcon) {
    const terraza = new T.Group();
    terraza.position.set(x, base - .15, 0);
    frente.add(terraza);
    caja(terraza, m.claro, 0, 0, .412, ancho + .66, .14, .88);
    baranda(terraza, m, ancho + .52, .09, .79, .70);
    for (const lado of [-1, 1]) {
      caja(terraza, m.hierro, lado * (ancho + .52) / 2, .786, .39, .038, .038, .79);
      tubo(terraza, m.hierro, [lado * .48, -.4, 0], [lado * .48, -.07, .58], .035);
    }
    caja(terraza, m.barro, 0, .34, .81, ancho * .78, .23, .22);
    racimo(terraza, 'hojas', 0, .52, .84, 1.32, .61, azar, 6);
    racimo(terraza, 'buganvilla', .21, .49, .94, 1.02, .65, azar, 7);
  }
}

function farol(g, m, x, y) {
  caja(g, m.hierro, x, y + .32, .23, .05, .06, .51);
  tubo(g, m.hierro, [x, y + .33, .43], [x, y + .21, .43], .018);
  pieza(g, new T.CylinderGeometry(.048, .21, .13, 6), m.hierro, x, y + .16, .43);
  pieza(g, new T.CylinderGeometry(.155, .108, .31, 6), m.luz, x, y - .05, .43);
  pieza(g, new T.CylinderGeometry(.134, .028, .13, 6), m.hierro, x, y - .26, .43);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    tubo(g, m.hierro, [x + .16 * Math.sin(a), y + .11, .43 + .16 * Math.cos(a)],
      [x + .11 * Math.sin(a), y - .22, .43 + .11 * Math.cos(a)], .012);
  }
}

function toldo(frente, m, tela, ancho, y, salida) {
  const n = Math.ceil(ancho / .32);
  for (let i = 0; i < n; i++) {
    const x = ancho * ((i + .5) / n - .5);
    const mat = i % 2 ? m.telas[3] : tela;
    caja(frente, mat, x, y, salida / 2, ancho / n + .001, .037, salida * 1.04).rotation.x = .26;
    caja(frente, mat, x, y - salida * .132 - .076, salida, ancho / n, .16, .028);
  }
  for (const lado of [-1, 1]) {
    const x = lado * (ancho / 2 - .13);
    tubo(frente, m.hierro, [x, y - .56, .04], [x, y - salida * .13, salida], .018);
  }
}

function fachada(b, frente, largo, estilo, m, azar, salida, rotulo) {
  const italiana = estilo === 'positano', australiana = estilo === 'kirribilli';
  const arabe = estilo === 'alseef', nubia = estilo === 'nubia';
  const { h, color } = b;
  const moldura = arabe ? m.madera : m.claro;
  const anchoLado = (largo - 2.15) / 2;
  const pisos = italiana || australiana;
  const nivel = b.escalera?.altura ?? h * .51;
  caja(frente, moldura, 0, h - .04, .061, largo + .12, .18, .15);
  caja(frente, m.marco, 0, h - .20, .047, largo, .055, .09);
  if (rotulo) placa(frente, rotulo, -Math.min(2.78, largo / 2 - 1.08), australiana ? 2.57 : 2.78, 1.66);
  if (italiana) caja(frente, m.claro, 0, nivel - .085, .067, largo, .117, .152);
  for (const lado of [-1, 1]) {
    const centro = lado * (1.075 + anchoLado / 2);
    caja(frente, m.piedra, centro, .438, .047, anchoLado, .084, .095);
    caja(frente, moldura, lado * 1.164, 1.35, .064, .175, 2.7, .153);
    caja(frente, m.piedra, lado * 1.183, .246, .092, .207, .484, .201);
    caja(frente, moldura, lado * 1.19, 2.59, .093, .23, .126, .192);
    const cantidad = Math.max(1, Math.floor(anchoLado / (italiana ? 2.55 : 2.15)));
    for (let i = 0; i < cantidad; i++) {
      const x = lado * (1.12 + anchoLado * (i + .5) / cantidad);
      const ancho = Math.min(1.16, anchoLado / cantidad * .44);
      if (rotulo && lado === 1 && i === 0) {
        // Reservar un módulo de pared completa para la pintura.
        const espacio = anchoLado / cantidad;
        grafiti(frente, estilo, b.color % 2, Math.max(2.8, x), 1.53, Math.min(2.56, espacio - .3));
      } else ventana(frente, m, estilo, x, 1.55, ancho, 1.37, false, azar);
      if (pisos && h >= 4.45) {
        ventana(frente, m, estilo, x, nivel + 1.25, ancho, h >= 5 ? 1.52 : 1.13, italiana && (i + color) % 2 === 0, azar);
      }
    }
    if (pisos && lado === -1) {
      const x = lado * (largo / 2 - .145);
      tubo(frente, m.hierro, [x, 0, .096], [x, h, .096], .048);
      for (const y of [.64, 2.11, h - .44]) caja(frente, m.hierro, x, y, .09, .134, .052, .148);
    }
    if ((!rotulo || lado < 0) && anchoLado > 2.5 && azar() < .59) {
      jardinera(frente, m, lado * 1.69, .4, .86 + azar() * .52, azar, italiana || nubia);
    }
  }
  caja(frente, moldura, 0, 2.736, .075, 2.55, .172, .176);
  if ((italiana && !salida) || nubia) {
    arco(frente, moldura, 0, 2.79, .024, 1.08, .174, .53);
    arco(frente, m.marco, 0, 2.80, .017, .915, .073, .436);
    caja(frente, moldura, 0, 3.34, .103, .178, .236, .237);
  }
  if (italiana) {
    if (salida) {
      for (const s of [-1, 1]) {
        caja(frente, m.claro, s * 1.16, nivel + 1.18, .08, .17, 2.36, .175);
        caja(frente, m.marco, s * 1.47, nivel + 1.18, .11, .43, 2.3, .09);
        tubo(frente, m.hierro, [s * 1.41, nivel - .81, .1], [s * 1.41, nivel - .18, 1.42], .042);
        caja(frente, m.barro, s * 1.25, nivel + .72, 1.6, .74, .23, .25);
        racimo(frente, 'buganvilla', s * 1.25, nivel + .96, 1.6, 1.02, .66, azar);
      }
      caja(frente, m.claro, 0, nivel + 2.44, .09, 2.58, .17, .2);
    } else {
      ventana(frente, m, estilo, 0, nivel + 1.16, 1.02, 1.72, true, azar);
      if (azar() < .62) toldo(frente, m, m.telas[color % 2], 2.8, 3.16, 1.15);
    }
    for (let i = 0; i < 5; i++) {
      const x = -largo / 2 + .46 + .43 * Math.sin(i * .68);
      racimo(frente, 'hojas', x, h - .55 - .43 * i, .21, 1.29, 1.28, azar);
      racimo(frente, 'buganvilla', x, h - .43 - .42 * i, .38, 1.07, .82, azar);
    }
  } else if (arabe) {
    toldo(frente, m, m.telas[(color + 1) % 3], 3.32, 3.03, 1.45);
    for (let x = -largo / 2 + .28; x < largo / 2; x += .54) {
      caja(frente, m.madera, x, h - .285, .135, .105, .114, .33);
    }
  } else if (nubia) {
    // Friso pintado que sigue todo el perímetro, sin ocupar los portales.
    caja(frente, m.marco, 0, h - .64, .015, largo, .075, .03);
    const n = Math.floor(largo / .38);
    for (let i = 0; i < n; i++) {
      const mat = i % 2 === 0 ? m.marco : m.claro;
      caja(frente, mat, largo * ((i + .5) / n - .5), h - .423, .024, .19, .19, .027).rotation.z = Math.PI / 4;
    }
    for (let i = 0; i < 5; i++) {
      caja(frente, m.telas[i % 3], (i - 2) * .34, 3.92, .025, .177, .177, .044).rotation.z = Math.PI / 4;
    }
  } else if (largo > 6) {
    caja(frente, m.claro, 0, 2.89, .51, largo, .12, 1.08);
    for (const lado of [-1, 1]) {
      caja(frente, m.marco, lado * (largo / 2 - .2), 1.42, .94, .084, 2.84, .084);
    }
    baranda(frente, m, largo - .32, 2.98, .99, .68);
    caja(frente, m.claro, 0, 2.79, 1.03, largo + .06, .13, .092);
  }
  farol(frente, m, 1.39, 2.22);
  if (largo > 8.5) farol(frente, m, -1.42, 2.22);
}


function azotea(g, b, estilo, m) {
  const { w, h, d, color } = b;
  if (estilo === 'alseef' || estilo === 'nubia') {
    if (!b.torre) for (const lado of [-1, 1]) {
      caja(g, m.paredes[color], lado * w / 2, h + .37, 0, .2, .46, d);
      caja(g, m.paredes[color], 0, h + .37, lado * d / 2, w, .46, .2);
      caja(g, m.claro, 0, h + .61, lado * d / 2, w + .21, .06, .23);
      caja(g, m.claro, lado * w / 2, h + .61, 0, .23, .06, d);
    }
    if (estilo === 'alseef') {
      const torre = new T.Group();
      torre.position.set(b.torre.x, b.escalera.altura, b.torre.z);
      g.add(torre);
      const y = b.torre.h;
      caja(torre, m.paredes[color], 0, .72, 0, 1.85, 1.44, 1.85);
      for (const lado of [-1, 1]) {
        for (const otro of [-1, 1]) caja(torre, m.paredes[color], lado * .81, y / 2, otro * .81, .24, y, .24);
        caja(torre, m.madera, 0, y - .16, lado * .71, 2.63, .081, .09);
        caja(torre, m.madera, lado * .71, y - .14, 0, .08, .081, 2.63);
      }
      for (const angulo of [-Math.PI / 4, Math.PI / 4]) {
        caja(torre, m.paredes[color], 0, y / 2, 0, 2.25, y, .095).rotation.y = angulo;
      }
      for (const nivel of [1.41, y]) caja(torre, m.paredes[color], 0, nivel, 0, 2.05, .20, 2.05);
    } else {
      for (const lado of [-1, 1]) {
        const radio = Math.min(w, d) * .19;
        const cupula = new T.SphereGeometry(radio, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
        pieza(g, cupula, m.paredes[color], lado * w * .225, h + .23, 0).scale.y = .69;
      }
    }
    return;
  }
  const angulo = estilo === 'positano' ? .21 : .31;
  const subida = Math.tan(angulo) * w / 2;
  const fronton = new T.Shape();
  fronton.moveTo(-w / 2, 0);
  fronton.lineTo(0, subida);
  fronton.lineTo(w / 2, 0);
  fronton.closePath();
  for (const lado of [-1, 1]) {
    const cara = pieza(g, new T.ShapeGeometry(fronton), m.paredes[color], 0, h + .22, lado * d / 2);
    cara.rotation.y = lado === 1 ? 0 : Math.PI;
    const largo = w / 2 + .25;
    const panel = caja(g, m.techo, lado * largo / 2, h + .29 + subida - Math.tan(angulo) * largo / 2,
      0, largo / Math.cos(angulo), .15, d + .44);
    panel.rotation.z = -lado * angulo;
    caja(g, m.hierro, lado * (w / 2 + .21), h + .17, 0, .146, .135, d + .55);
    caja(g, m.claro, 0, h + .23, lado * (d / 2 + .07), w + .38, .159, .21);
  }
  tubo(g, m.techo, [0, h + subida + .35, -d / 2 - .24], [0, h + subida + .35, d / 2 + .24], .124);
  caja(g, m.piedra, -.21 * w, h + .55, d / 4, .72, 2.03, .61);
  caja(g, m.techo, -.21 * w, h + 1.62, d / 4, .92, .165, .78);
}

function edificio(raiz, b, estilo, m, azar, rotulo) {
  const { w, d, h } = b;
  const g = new T.Group();
  g.position.set(b.x, 0, b.z);
  raiz.add(g);
  const piso = estilo === 'kirribilli' ? m.sueloInterior : m.acera;
  caja(g, piso, 0, .009, 0, w - .47, .016, d - .47);
  interior(g, b, estilo, m, azar);
  azotea(g, b, estilo, m);
  for (const lateral of [false, true]) for (const lado of [-1, 1]) {
    const largo = lateral ? d : w;
    const frente = new T.Group();
    frente.rotation.y = (lateral ? Math.PI / 2 : 0) + (lado < 0 ? Math.PI : 0);
    frente.translateZ((lateral ? w : d) / 2);
    g.add(frente);
    const salida = lateral && b.salida === (lado > 0 ? '+x' : '-x');
    const calleLateral = estilo !== 'alseef' && b.x !== 0;
    const haciaCalle = lateral === calleLateral && lado === -Math.sign(lateral ? b.x : b.z);
    fachada(b, frente, largo, estilo, m, azar, salida, haciaCalle ? rotulo : null);
    // Zócalos, revestimiento y lámparas también en la cara interior.
    const parte = (largo - 2.15) / 2;
    for (const ladoInterior of [-1, 1]) {
      const x = ladoInterior * (1.075 + parte / 2);
      caja(frente, m.madera, x, .12, -.28, parte, .24, .055);
      caja(frente, m.madera, x, 1.06, -.28, parte, .065, .064);
      caja(frente, m.claro, x, 2.83, -.28, parte, .117, .064);
      contacto(frente, m, x, -.12, parte * 1.45, 1.7, .047);
      if (parte > 2.1) {
        const panel = new T.Group();
        panel.position.set(x, 0, -.27);
        panel.rotation.y = Math.PI;
        frente.add(panel);
        ventana(panel, m, estilo, 0, 1.93, 1.07, 1.22, false, azar);
        if (ladoInterior === 1) farol(panel, m, .89, 2.15);
        if (lateral && parte > 2.62 && ladoInterior === -1 && (!b.escalera || b.escalera.terraza)) aparador(panel, m, estilo);
        if (b.salida) {
          ventana(panel, m, estilo, 0, b.escalera.altura + 1.46, 1.17, 1.46, false, azar);
          caja(frente, m.madera, x, b.escalera.altura + .095, -.29, parte, .19, .062);
        }
      }
    }
    if (salida) {
      for (const s of [-1, 1]) caja(frente, m.madera, s * 1.16, b.escalera.altura + 1.18, -.29, .16, 2.36, .08);
      caja(frente, m.madera, 0, b.escalera.altura + 2.43, -.29, 2.47, .14, .075);
    }
    caja(frente, m.madera, 0, 2.76, -.29, 2.42, .19, .10);
    if (largo > 7) {
      for (const dx of [-1, 1]) caja(frente, m.madera, dx * 1.156, 1.35, -.282, .134, 2.70, .097);
    }
  }
}

export function decoracionBarrio(mapa, ligero) {
  const estilo = mapa.estiloBarrio, m = materiales(estilo), g = new T.Group();
  const azar = aleatorio(4821);
  // Una sola placa por recorrido, fijada a la fachada más cercana a su paso.
  const rotulos = new Map();
  for (const { nombre, paso: [x, z] } of mapa.rutas) {
    const distancia = b => Math.hypot(x - b.x, z - b.z);
    const libres = mapa.edificios.filter(b => !rotulos.has(b));
    libres.sort((a, b) => distancia(a) - distancia(b));
    if (libres.length) rotulos.set(libres[0], nombre);
  }
  for (const b of mapa.edificios) edificio(g, b, estilo, m, azar, rotulos.get(b));
  construirCalle(g, mapa, m, azar, ligero, ventana);
  return g;
}

// Mueble bajo la ventana lateral, pegado al muro y fuera del paso central.
function aparador(g, m, estilo) {
  const pintado = estilo === 'nubia' || estilo === 'positano';
  const borde = pintado ? m.marco : m.madera;
  caja(g, borde, 0, .49, .27, 1.47, .86, .46);
  caja(g, pintado ? m.piedra : m.madera, 0, .95, .28, 1.56, .076, .53);
  for (const lado of [-1, 1]) {
    const x = lado * .359;
    caja(g, m.madera, x, .48, .516, .681, .755, .042);
    caja(g, borde, x, .48, .541, .556, .635, .026);
    pieza(g, new T.SphereGeometry(.032, 8, 6), m.cobre, .116 * lado, .68, .576);
  }
  contacto(g, m, 0, .39, 2.5, 1.42, .042);
  for (let i = 0; i < 3; i++) {
    const alto = [1, .59, .75][i], x = (i - 1) * .371;
    const perfil = [[0, 0], [.105, 0], [.172, .17], [.159, .26], [.067, .357],
      [.067, .488], [.087, .513], [.079, .535], [.056, .53], [.056, .41]];
    const jarra = new T.LatheGeometry(perfil.map(([r, y]) => new T.Vector2(r, y)), 12);
    pieza(g, jarra, [m.barro, m.claro, m.marco][i], x, .988, .28).scale.y = alto;
  }
}

// El mobiliario se apoya en las paredes. Los ejes que unen los cuatro
// vanos se mantienen despejados también en las casas más pequeñas.
function interior(g, b, estilo, m, azar) {
  const { w, d, h } = b;
  const desierto = estilo === 'alseef' || estilo === 'nubia';
  const ancho = w - .55, fondo = d - .55;
  const a = b.escalera;
  const techo = a ? a.altura - .22 : Math.min(3.52, h - .04);
  // Incrustación a ras del suelo. La franja central guía hacia los cuatro accesos.
  if (estilo !== 'kirribilli') {
    caja(g, m.sueloInterior, 0, .022, 0, 1.89, .01, fondo);
    for (const signo of [-1, 1]) {
      caja(g, m.sueloInterior, signo * (ancho + 1.89) / 4, .022, 0, (ancho - 1.89) / 2, .01, 1.89);
    }
  }
  if (!a) caja(g, m.claro, 0, techo, 0, ancho, .115, fondo);
  else {
    pasamanos(g, a, m);
    if (!a.terraza) {
      caja(g, m.claro, 0, h - .042, 0, ancho, .08, fondo);
      for (let z = -d / 2 + .85; z < d / 2; z += 1.65) caja(g, m.madera, 0, h - .15, z, ancho, .14, .16);
    }
  }
  for (let z = -d / 2 + .7; z < d / 2; z += 1.34) {
    if (a && Math.abs(z - a.z - a.dz * a.largo / 2) < (a.dz ? a.largo : a.ancho) / 2 + .24) continue;
    caja(g, m.madera, 0, techo - .12, z, ancho, .19, .16);
  }
  for (const lado of [-1, 1]) {
    for (const signo of [-1, 1]) {
      const x = lado * (w / 2 - .46), z = signo * (d / 2 - .46);
      caja(g, m.madera, x, techo / 2, z, .224, techo, .224);
      caja(g, m.piedra, x, .245, z, .38, .49, .38);
      caja(g, m.piedra, x, techo - .25, z, .41, .46, .41);
      if (lado === signo && !a) jardinera(g, m, x - lado * .58, z - signo * .45, 1.19, azar, false);
    }
    const centro = fondo * lado * .27;
    tubo(g, m.hierro, [0, techo - .1, centro], [0, 2.98, centro], .018);
    pieza(g, new T.CylinderGeometry(.065, .27, .23, 8), desierto ? m.cobre : m.hierro, 0, 2.96, centro);
    pieza(g, new T.SphereGeometry(.11, 8, 6), m.luz, 0, 2.81, centro);
    caja(g, m.piedra, lado * (ancho / 2 - .38), .025, 0, .74, .014, fondo);
    caja(g, m.piedra, 0, .025, lado * (fondo / 2 - .38), ancho - 1.51, .014, .74);
    caja(g, desierto ? m.azul : m.marco, lado * .95, .026, 0, .063, .011, fondo - 1.55);
    caja(g, desierto ? m.azul : m.marco, 0, .026, lado * .95, ancho - 1.55, .009, .063);
  }
}


// Peldaños y losas vienen de la simulación. Las barandas comparten sus cotas.
function pasamanos(g, a, m) {
  const tramo = new T.Group();
  tramo.position.set(a.x, 0, a.z);
  tramo.rotation.y = Math.atan2(a.dx, a.dz);
  g.add(tramo);
  const material = a.terraza ? m.madera : m.hierro;
  const paso = a.largo / a.pasos;
  const alzada = a.altura / a.pasos;
  for (const lado of [-1, 1]) {
    const x = lado * (a.ancho / 2 - .044);
    tubo(tramo, material, [x, .9 + alzada / 2, 0], [x, a.altura + .9 + alzada / 2, a.largo], .041);
    for (let i = 0; i < a.pasos; i += 2) {
      const z = (i + .5) * paso, y = (i + 1) * alzada;
      caja(tramo, material, x, y + .445, z, .046, .92, .046);
    }
  }
}
