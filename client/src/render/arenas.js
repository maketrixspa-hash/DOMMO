import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { calidadActual, liso, material } from './materiales.js';
import { conResplandor } from './sombreado.js';
import { conFoto } from './fotos.js';
import { azarDe, calco } from './guerra.js';
import { palmera } from './vegetacionBarrios.js';
import { alturaTerreno, normalTerreno } from '../../../shared/terreno.js';
import { huellaToca } from '../../../shared/geometria.js';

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
    ladrillo: suelo('bloques', 0xa7846f, 1.28), bloque: suelo('bloques', 0xa7846f, 1.2), estuco: suelo('hormigon', 0xcdb084, 2.5),
    estucoFrio: suelo('hormigon', 0x9fadb2, 2.5), madera: suelo('madera', 0xa48967, 1.4), tablon: suelo('madera', 0xa48967, 1.4),
    vidrio: liso(0x495c68, { rugosidad: .27, metalico: .25 }), chapa: mate(0x5c6164),
    pintura: mate(0xd5ccae), techoRojo: mate(0x854b45), techoAzul: mate(0x3f5968),
    marco: mate(0x303c42), metal: liso(0x777d83, { rugosidad: .5, metalico: .45 }), goma: mate(0x22262b),
    optica: mate(0xe3e4db), rojo: mate(0xb44033), verde: mate(0x5c7360),
    // Egipto: arena, sillares de arenisca y muros tallados (tools/blender/guerra.py).
    arena: suelo('tierra', 0xe2c18a, 3.4), sillar: suelo('bloques', 0xd9b784, 2.6), jeroglifo: suelo('hormigon', 0xd0a868, 3.2),
    sillarLejos: suelo('bloques', 0xd9b784, 9), dunaArena: suelo('tierra', 0xe2c18a, 6),
    dorado: liso(0xb08a3c, { rugosidad: .45, metalico: .7 }),
    quemado: liso(0x12100e, { rugosidad: 1 }), cortina: suelo('chapa', 0x74706a, 1.1, 1),
    tablaVerde: suelo('madera', 0xa48967, 1.4),
    contenedorVerde: suelo('chapa', 0x5d8f74, 1.7, 1), contenedorAzul: suelo('chapa', 0x4f86ad, 1.7, 1),
    mancha: new THREE.MeshStandardMaterial({ color: 0x1c1d1f, roughness: .45, transparent: true, opacity: .32, depthWrite: false }),
    autoRojo: liso(0x884239, { rugosidad: .66, metalico: .35 }), autoAzul: liso(0x466878, { rugosidad: .56, metalico: .35 }),
    perfileriaMall: mate(0x323e48), cieloMall: mate(0xa0a7af), duna: mate(0x777c4f),
    agua: liso(0x488999, { rugosidad: .4, metalico: .1 }),
    cristal: new THREE.MeshStandardMaterial({ color: 0xbfe3ee, roughness: .08, metalness: .1, transparent: true, opacity: .22, depthWrite: false }),
    aguaBaja: new THREE.MeshStandardMaterial({ color: 0x3f7f8f, roughness: .15, metalness: .2, transparent: true, opacity: .72 }),
    luz: conResplandor(new THREE.MeshStandardMaterial({ color: 0xe4edf1, emissive: 0x9ebed1, emissiveIntensity: .65 }), .5),
    roca: Object.assign(material('hormigon', { normal: .9 }).clone(), { vertexColors: true }),
    cerro: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, vertexColors: true }),
    hierba: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, vertexColors: true }),
  };
  m.roca.userData = { uvMundo: 2.6 };
  m.roca.envMapIntensity *= .25; // la piedra no refleja el cielo: sin esto se marca una línea a la altura de los ojos
  m.roca.color.setScalar(2.7); // el dibujo del hormigón es gris medio: se compensa para conservar el tono de cada roca
  m.cerro.userData.cerro = true;
  m.tablon.userData.uvGiro = m.tablaVerde.userData.uvGiro = true; // tablas de pie: la veta sube
  conFoto(m.roca, 'granito', { luz: 2.7, relieve: .7 });
  conFoto(m.granito, 'granito', { tinte: 0xe8e4de, luz: 1.2 });
  conFoto(m.basalto, 'granito', { tinte: 0xbab4ab });
  conFoto(m.pasto, 'pasto', { luz: 1.4, relieve: .5 });
  conFoto(m.tierra, 'tierra', { tinte: 0xf4ebdf, luz: 1.15, relieve: .7 });
  conFoto(m.cemento, 'hormigon', { tinte: 0xb9b5ad });
  conFoto(m.bloque, 'bloques', { tinte: 0xe6dfd4, luz: 1.1 });
  conFoto(m.estuco, 'estuco', { tinte: 0xd2b486 });
  conFoto(m.estucoFrio, 'estuco', { tinte: 0xa4b2b7 });
  conFoto(m.madera, 'madera', { tinte: 0xe8d2b4, luz: 1.1 });
  conFoto(m.tablaVerde, 'madera', { tinte: 0x7fa88c, luz: 1.2 });
  conFoto(m.tablon, 'madera', { tinte: 0xe0c5a2, luz: 1.1 });
  conFoto(m.asfalto, 'asphalt_02', { carpeta: 'barrios', tinte: 0xd8dae0, luz: 1.25 });
  conFoto(m.arena, 'coast_sand_01', { carpeta: 'barrios', tinte: 0xffe0a8, luz: 1.75, relieve: .55 });
  conFoto(m.sillar, 'sandstone_blocks_05', { carpeta: 'barrios', tinte: 0xf2d3a0, luz: 1.12 });
  conFoto(m.sillarLejos, 'sandstone_blocks_05', { carpeta: 'barrios', tinte: 0xe8c793, luz: 1.05 });
  conFoto(m.dunaArena, 'coast_sand_01', { carpeta: 'barrios', tinte: 0xffe0a8, luz: 1.75, relieve: .4 });
  conFoto(m.jeroglifo, 'jeroglifos', { carpeta: 'guerra', tinte: 0xffeccb, luz: 1.1, relieve: 1 });
  conFoto(m.ladrillo, 'red_brick_03', { carpeta: 'barrios', tinte: 0xe6cdbd, luz: 1.15 });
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

// Ruido suave y repetible alrededor de una roca: bultos grandes, lomos y aristas chicas.
function bulto(a, y, s) {
  return Math.sin(a * 2 + s * 1.7 + y * 2.1) * .42 + Math.sin(a * 3 - y * 4.3 + s) * .3 + Math.sin(a * 7 + y * 6.7 + s * 2.3) * .17
    + Math.sin(a * 13 - y * 11.9 + s * .7) * .11;
}

// Rocas y cerros: el perfil da la silueta por alturas y el ruido le quita lo geométrico. Las rocas del área de juego van
// suaves y con más anillos; los cerros lejanos conservan caras marcadas.
function piedra(g, w, h, d, perfil, base, x = 0, y = 0, z = 0, semilla = 0, ligero = false) {
  const cerro = Math.max(w, h) > 9, lados = cerro ? (ligero ? 14 : 26) : ligero ? 16 : 30, capas = cerro ? (ligero ? 7 : 13) : ligero ? 6 : 12;
  const en = (t) => {
    let k = 1;
    while (k < perfil.length - 1 && perfil[k][0] < t) k++;
    const [a, b] = [perfil[k - 1], perfil[k]], f = b[0] === a[0] ? 1 : Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
    return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  };
  const alturas = [...new Set([...Array.from({ length: capas }, (_, i) => i / (capas - 1)), ...perfil.map((p) => p[0])])].sort((a, b) => a - b);
  const tinta = new THREE.Color(base), posiciones = [], colores = [], indices = [];
  for (const alto of alturas) {
    const [escala, desv] = en(alto);
    for (let i = 0; i < lados; i++) {
      const a = 2 * Math.PI * i / lados, n = bulto(a, alto * 2, semilla);
      const redondo = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** .55;
      const r = .5 * escala * (.95 + (cerro ? .13 : .05) * n) * redondo;
      const sube = alto > .02 && alto < .98 ? n * (cerro ? .035 : .012) * h : 0;
      posiciones.push(Math.cos(a) * w * r + desv * w, alto * h + sube, Math.sin(a) * d * r);
      // Grietas y base más oscuras; arriba, la cara que recibe el cielo.
      const t = tinta.clone().multiplyScalar(.86 + .2 * n + .16 * alto - .22 * Math.max(0, 1 - alto * 7));
      colores.push(t.r, t.g, t.b);
    }
  }
  for (let c = 1; c < alturas.length; c++) for (let i = 0; i < lados; i++) {
    const j = (i + 1) % lados, a = (c - 1) * lados, b = c * lados;
    indices.push(a + i, b + i, a + j, b + i, b + j, a + j);
  }
  let geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posiciones, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colores, 3));
  geo.setIndex(indices);
  if (cerro) geo = geo.toNonIndexed();
  geo.computeVertexNormals();
  return colocar(g, geo, cerro ? materiales().cerro : materiales().roca, x, y, z);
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
    caja(g, w / n, h * (.969 + .031 * Math.sin(i * 9.3) ** 2), d * .66, M.tablon, x, h / 2, 0, .018);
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

// Cuadra bombardeada: segundo piso con vanos vacíos, tapiados o caídos (el borde queda dentado) y locales saqueados.
function fachadaRota(g, w, d, h, M, b) {
  const transversal = w < d, ancho = Math.max(w, d), e = Math.min(w, d), azar = azarDe(b.id), pared = new THREE.Group();
  pared.rotation.y = transversal ? Math.PI / 2 : 0;
  g.add(pared);
  const y1 = h * .63, v0 = h * .67, v1 = h * .87, modulos = Math.max(1, Math.round(ancho / 4)), vano = ancho / modulos;
  const toldos = [M.techoAzul, M.estuco, M.rojo, M.verde];
  const tabla = (largo, x, y, z, giro) => { caja(pared, largo, .17, .05, M.tablon, x, y, z).rotation.z = giro; };
  caja(pared, ancho, y1, e, M.ladrillo);
  caja(pared, ancho, .19, e + .12, M.cemento, 0, y1);
  for (let i = 0; i < modulos; i++) {
    const x = ((i + .5) / modulos - .5) * ancho, largo = transversal ? b.cz - x : b.cx + x, conMural = transversal && Math.abs(largo - Math.sign(b.cx) * 10) < 6;
    const hueco = vano * .52, pilar = (vano - hueco) / 2;
    if (!conMural && azar() < .45) { // paño caído
      const n = 8, p = vano / n, medio = (azar() - .5) * n * .6;
      for (let k = 0; k < n; k++) {
        const alto = (h - y1) * Math.min(1, .1 + Math.abs(k - n / 2 + .5 - medio) * .2 + azar() * .24);
        caja(pared, p + .002, alto, e * (.8 + azar() * .2), M.ladrillo, x - vano / 2 + (k + .5) * p, y1 + alto / 2);
        if (azar() < .3) caja(pared, .03, .5 + azar() * .7, .03, M.metal, x - vano / 2 + (k + .5) * p, y1 + alto + .25, (azar() - .5) * e * .6).rotation.set((azar() - .5) * .9, 0, (azar() - .5) * .9);
      }
    } else {
      for (const s of [-1, 1]) caja(pared, pilar, h - y1, e, M.ladrillo, x + s * (vano - pilar) / 2, (h + y1) / 2);
      caja(pared, hueco, v0 - y1, e, M.ladrillo, x, (v0 + y1) / 2);
      caja(pared, hueco, h - v1, e, M.ladrillo, x, (h + v1) / 2);
      caja(pared, hueco, v1 - v0, e * .5, M.quemado, x, (v0 + v1) / 2);
      caja(pared, vano, .19, e + .12, M.cemento, x, h - .1);
      for (const cara of [-1, 1]) {
        const z = cara * (e / 2 + .02), tipo = azar();
        caja(pared, hueco + .2, .1, .16, M.cemento, x, v0 - .03, z);
        if (tipo < .4) for (let k = 0; k < 3; k++) tabla(hueco + .3, x, v0 + (v1 - v0) * (.2 + k * .3), z + cara * .03, (azar() - .5) * .22);
        else for (const s of [-1, 1]) caja(pared, .06, v1 - v0, .08, M.marco, x + s * (hueco / 2 - .03), (v0 + v1) / 2, z - cara * .05);
        if (tipo > .55) { // incendio: el humo tiznó el muro sobre la ventana
          const m = colocar(pared, new THREE.PlaneGeometry(hueco * 1.5, h - v0 + .1), calco('hollin'), x, (h + v0) / 2 + .1, cara * (e / 2 + .07));
          m.rotation.y = cara > 0 ? 0 : Math.PI;
        }
      }
    }
    for (const cara of [-1, 1]) {
      const z = cara * (e / 2 + .012), estado = azar(), sube = estado < .3 ? .35 + azar() * .4 : 0, ab = h * .3;
      caja(pared, vano * .81, h * .34, .08, M.marco, x, h * .31, z, .015);
      caja(pared, vano * .75, ab, .086, M.quemado, x, h * .31, z + cara * .02);
      if (estado < .62) { const c = caja(pared, vano * .75, ab * (1 - sube), .06, M.cortina, x, h * .31 + ab * sube / 2, z + cara * .05); if (sube) c.rotation.z = (azar() - .5) * .1; }
      else for (let k = 0; k < 4; k++) if (azar() < .8) tabla(vano * .8, x, h * .31 + (k - 1.5) * ab * .24, z + cara * .08, (azar() - .5) * .16);
      const toldo = azar();
      if (toldo < .4) caja(pared, vano * .79, .05, .5, toldos[(i + modulos) % 4], x, h * .51, z + cara * .16).rotation.x = cara * .3;
      else if (toldo < .72) { const t = caja(pared, vano * .7, .05, .45, toldos[i % 4], x + vano * .05, h * .46, z + cara * .16); t.rotation.set(cara * .8, 0, (azar() < .5 ? -1 : 1) * .2); }
    }
  }
}

// Tronco de pirámide de base cuadrada, con las caras hacia los ejes.
const piramide = (abajo, arriba, alto) => new THREE.CylinderGeometry(arriba * Math.SQRT2, abajo * Math.SQRT2, alto, 4, 1).toNonIndexed().rotateY(Math.PI / 4);

// Muro bajo de sillares comidos por el viento: el borde de arriba queda disparejo.
function muroSillares(g, w, d, h, M, b) {
  const enX = w >= d, largo = Math.max(w, d), n = Math.round(largo / 1.6), azar = azarDe(b.id);
  caja(g, w, h - .3, d, M.sillar);
  for (let i = 0; i < n; i++) {
    const alto = .3 * (.55 + azar() * .45), l = largo / n - .03, u = ((i + .5) / n - .5) * largo;
    if (azar() > .1) caja(g, enX ? l : w * (.9 + azar() * .1), alto, enX ? d * (.9 + azar() * .1) : l, M.sillar, enX ? u : 0, h - .3 + alto / 2, enX ? 0 : u);
  }
}

// Columna papiriforme: basa, fuste con relieves, collarín y capitel abierto. La rota termina en un corte disparejo.
function columnaEgipcia(g, w, h, M, rota, semilla) {
  const r = w / 2, lados = 22, azar = azarDe(semilla);
  colocar(g, new THREE.CylinderGeometry(r, r * 1.02, .3, lados), M.sillar, 0, .15, 0);
  if (rota) {
    const geo = new THREE.CylinderGeometry(r * .8, r * .84, h - .3, lados, 3), p = geo.attributes.position, corte = Array.from({ length: lados }, () => azar() * .3);
    for (let i = 0; i < p.count; i++) if (p.getY(i) > (h - .3) / 2 - .01) p.setY(i, p.getY(i) - (Math.hypot(p.getX(i), p.getZ(i)) < .1 ? .16 : corte[Math.round((Math.atan2(p.getX(i), p.getZ(i)) + Math.PI) / 6.2832 * lados) % lados]));
    geo.computeVertexNormals();
    colocar(g, geo, M.jeroglifo, 0, .3 + (h - .3) / 2, 0);
    return;
  }
  colocar(g, new THREE.CylinderGeometry(r * .76, r * .84, h - 1.35, lados), M.jeroglifo, 0, .3 + (h - 1.35) / 2, 0);
  for (let i = 0; i < 3; i++) colocar(g, new THREE.CylinderGeometry(r * .8, r * .8, .07, lados), M.sillar, 0, h - 1.05 + i * .11, 0);
  colocar(g, new THREE.LatheGeometry([[.76, 0], [.78, .16], [.86, .3], [.98, .42], [.99, .47], [0, .47]].map(([a, y]) => new THREE.Vector2(a * r, y)), lados), M.jeroglifo, 0, h - .76, 0);
  caja(g, w * .9, .3, w * .9, M.sillar, 0, h - .15);
}

// Desierto alrededor: dunas, tres pirámides por lado, un templo derruido detrás de cada base, colosos de columnas y palmeras.
function desierto(g, M, mapa, ligero) {
  const { maxX, maxZ } = mapa.limites, azar = azarDe('desierto');
  for (const s of [-1, 1]) {
    for (const [x, z, base, alto] of [[-62, 118, 86, 56], [38, 146, 74, 47], [104, 108, 42, 26]]) {
      const p = colocar(g, piramide(base / 2, .4, alto), M.sillarLejos, s * x, alto / 2 - .6, s * z);
      p.rotation.y = .08;
      if (base > 80) colocar(g, piramide(base * .065, .3, alto * .125), M.pintura, s * x, alto * .94 - .5, s * z).rotation.y = .08; // resto del revestimiento
    }
    for (let i = 0; i < 9; i++) {
      const a = -1.3 + i * .33 + azar() * .2, r = 50 + azar() * 46, w = 30 + azar() * 34;
      piedra(g, w, 3 + azar() * 4.5, w * .5, [[0, 1, 0], [.4, .8, .04], [.8, .36, .12], [1, 0, .2]], 0xe0bd86, s * Math.cos(a) * r, -.4, s * Math.sin(a) * r, i, ligero).material = M.dunaArena;
    }
    // Pilonos del templo detrás de la base: dos torres en talud, una de ellas partida.
    const z = s * (maxZ + 9);
    for (const [x, alto] of [[-8, 13], [8, 8.5]]) {
      const t = new THREE.Group(); t.position.set(s * x, 0, z); g.add(t);
      const torre = colocar(t, piramide(1, .86, alto), M.jeroglifo, 0, alto / 2, 0); torre.scale.set(5.6, 1, 2.3);
      if (alto > 10) { const c = colocar(t, piramide(.88, .98, .8), M.sillar, 0, alto + .4, 0); c.scale.set(5.6, 1, 2.3); }
      else for (let i = 0; i < 9; i++) caja(t, .9 + azar(), .5 + azar() * 2.2, 2.4 + azar() * 1.6, M.sillar, -4.4 + i * 1.1, alto + .2, 0);
    }
    caja(g, 5.6, 1.5, 3, M.sillar, 0, 7.4, z);
    // Columnata exterior a un costado y bloques caídos.
    for (let i = 0; i < 6; i++) {
      const c = new THREE.Group(); c.position.set(s * (maxX + 7), 0, s * (-20 + i * 6)); g.add(c);
      columnaEgipcia(c, 2, i % 3 === 1 ? 3.2 : 7, M, i % 3 === 1, 'fuera' + i);
      if (i % 3 !== 1) caja(g, 1.5, 1, 2.4, M.jeroglifo, s * (maxX + 7), 7.5, s * (-20 + i * 6));
      caja(g, 1.3, .9, 2, M.sillar, s * (maxX + 4 + azar() * 7), .3, s * (-17 + i * 6)).rotation.set(azar() * .5, azar() * 3, azar() * .3);
    }
    for (const [x, zp] of [[-27, -6], [-29, 4], [-26.5, 17], [30, 24], [-14, 35], [16, 36], [-31, 26]]) palmera(g, { madera: M.madera, sombra: calco('quemado') }, s * x, s * zp, 5.4 + azar() * 2.6, azar, ligero);
  }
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
      const color = mapa.ambiente === 'rapanui' ? 0x827d74 : 0xb3aea5;
      piedra(g, w, h, d, [[0, .99, 0], [.47, .98, 0], [.83, .91, -.014], [.98, .53, .02], [1, 0, .04]], color, 0, 0, 0, b.cx + b.cz, calidadActual().tex <= 128);
      break;
    }
    case 'murete_volcanico': case 'murete_piedra': muroPiedra(g, w, d, h, M, b.visual === 'murete_volcanico'); break;
    case 'empalizada': cerco(g, w, d, h, M); break;
    case 'talud_trinchera': { // tablas de pie sujetas con postes por dentro de la zanja y una franja de tierra removida arriba
      const enX = w >= d, largo = Math.max(w, d), n = Math.max(1, Math.round(largo / 1.5));
      caja(g, w, h - .07, d, M.tablon, 0, (h - .07) / 2);
      caja(g, w, .07, d, M.tierra, 0, h - .035);
      for (let i = 0; i < n; i++) { const u = ((i + .5) / n - .5) * largo; caja(g, enX ? .12 : w + .09, h - .16, enX ? d + .09 : .12, M.madera, enX ? u : 0, (h - .16) / 2, enX ? 0 : u); }
      for (const y of [.42, .86]) caja(g, enX ? w : w + .05, .13, enX ? d + .05 : d, M.madera, 0, y * h, 0);
      break;
    }
    // ------------------------------------------------ Egipto
    case 'muro_desierto': muroSillares(g, w, d, h, M, b); break;
    case 'muro_templo': {
      const enX = w >= d;
      caja(g, w, h, d, M.jeroglifo);
      if (b.y0 === 0) caja(g, enX ? w : w + .08, .34, enX ? d + .08 : d, M.sillar, 0, .17);
      if (b.y1 > 2.9 && h > .6) caja(g, enX ? w : w + .12, .2, enX ? d + .12 : d, M.sillar, 0, h - .1);
      break;
    }
    case 'losa_templo': caja(g, w, h, d, M.sillar); break;
    case 'arquitrabe': caja(g, w, h, d, M.jeroglifo); caja(g, w + .1, .14, d + .1, M.sillar, 0, h - .07); break;
    case 'columna_templo': case 'columna_rota': columnaEgipcia(g, w, h, M, b.visual === 'columna_rota', b.id); break;
    case 'tambor_caido': {
      const c = colocar(g, new THREE.CylinderGeometry(w / 2, w / 2, d, 20).rotateX(Math.PI / 2), M.jeroglifo, 0, h / 2, 0);
      colocar(g, new THREE.CylinderGeometry(w * .49, w * .49, d + .02, 20).rotateX(Math.PI / 2), M.sillar, 0, h / 2, 0);
      c.rotation.z = .6;
      break;
    }
    case 'obelisco': {
      for (const [k, y, alto] of [[1, 0, .5], [.86, .5, 1.1], [.7, 1.6, 1]]) colocar(g, piramide(w * k * .5, w * (k - .04) * .5, alto), alto > 1 ? M.jeroglifo : M.sillar, 0, y + alto / 2, 0);
      colocar(g, piramide(w * .15, w * .1, h - 3.4), M.jeroglifo, 0, 2.6 + (h - 3.4) / 2, 0);
      colocar(g, piramide(w * .1, .001, .8), M.dorado, 0, h - .4, 0);
      break;
    }
    case 'fachada_urbana': fachadaRota(g, w, d, h, M, b); break;
    case 'fachada_mall': fachada(g, w, d, h, M, b.visual === 'fachada_mall'); break;
    case 'casa_vecinal': casa(g, w, d, h, M, b.cx > 0); break;
    case 'muro_vecinal': {
      caja(g, w, h, d, M.bloque);
      caja(g, w, .12, d, M.cemento, 0, h - .06);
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
          // Uno de cada tres tableros quedó sin luz, colgando de un lado; la mitad de esos, con el cielo quemado.
          const roto = Math.abs(x * 3 + z * 5 + (x * z) / 7) % 3 < 1;
          caja(g, 3.7, .07, 2.21, roto ? M.quemado : M.luz, x, -.087, z, .024);
          if (!roto) continue;
          const panel = caja(g, 3.7, .05, 2.21, M.cieloMall, x + .5, -.95, z);
          panel.rotation.z = -.5;
          caja(g, .03, .9, .03, M.metal, x + 2.1, -.5, z + .9); caja(g, .02, 1.5, .02, M.marco, x - 1.2, -.8, z - .5);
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
      for (const s of [-1, 1]) caja(g, enX ? .08 : w + .04, h, enX ? d + .04 : .08, M.marco, enX ? s * largo / 2 : 0, h / 2, enX ? 0 : s * largo / 2);
      caja(g, enX ? w : w + .06, .08, enX ? d + .06 : d, M.marco, 0, h - .04, 0);
      caja(g, enX ? w : w + .06, .1, enX ? d + .06 : d, M.marco, 0, .05, 0);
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
    case 'muro_caseta': caja(g, w, h, d, M.tablaVerde); if (b.y0 === 0) caja(g, w + .04, .18, d + .04, M.marco, 0, .09); break;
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
    case 'panel_paradero': caja(g, w, h, d, M.marco); caja(g, w - .3, h - .7, d + .02, M.quemado, 0, h / 2 + .15); caja(g, (w - .3) * .4, (h - .7) * .55, d + .03, M.optica, -w * .24, h / 2 + .4); break;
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
  const pintura = lateral ? M.contenedorVerde : M.contenedorAzul;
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

// Matas de hojas finas y piedras sueltas apoyadas en el relieve. No chocan ni tapan: menos de 30 cm de alto.
function pradera(g, M, mapa, ligero) {
  const xs = mapa.limites.maxX, zs = mapa.limites.maxZ, suelo = mapa.cajas.terreno, rapanui = mapa.ambiente === 'rapanui';
  const area = xs * zs * 4, total = Math.round(Math.min(ligero ? 150 : 620, area * (ligero ? .045 : .19)));
  const azar = (i, k) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
  const tonos = (rapanui ? [0x5f7336, 0x7d8743, 0x94904f] : [0x8a8350, 0xa69a61, 0x6d7440]).map((c) => new THREE.Color(c));
  const dentroDeCaja = (x, z) => mapa.cajas.some((b) => b.colision && b.y0 < .3 && Math.hypot(b.cx - x, b.cz - z) < Math.hypot(b.hw, b.hd) && huellaToca(b, x, z, .1));
  const hojas = ligero ? 5 : 9;
  for (let i = 0; i < total; i++) {
    const x = (azar(i, 1) * 2 - 1) * (xs - 1.2), z = (azar(i, 2) * 2 - 1) * (zs - 1.2);
    if (dentroDeCaja(x, z)) continue;
    const y = alturaTerreno(suelo, x, z), pos = [], col = [], tono = tonos[i % 3], alto = .13 + azar(i, 3) * .16;
    for (let k = 0; k < hojas; k++) {
      const a = azar(i, k + 5) * 6.283, r = .015 + azar(i, k + 20) * .11, giro = azar(i, k + 40) * 3.14, hx = Math.cos(giro) * .013, hz = Math.sin(giro) * .013;
      const bx = Math.cos(a) * r, bz = Math.sin(a) * r, h = alto * (.6 + azar(i, k + 60) * .5), vuelo = .4 + azar(i, k + 80) * .7;
      const A = [bx - hx, -.02, bz - hz], B = [bx + hx, -.02, bz + hz], C = [bx + Math.cos(a) * h * vuelo, h, bz + Math.sin(a) * h * vuelo];
      pos.push(...A, ...B, ...C, ...B, ...A, ...C); // las dos caras, con la misma luz
      for (const luz of [.8, .8, 1.6, .8, .8, 1.6]) col.push(tono.r * luz, tono.g * luz, tono.b * luz);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    // Normal hacia arriba: la mata recibe la misma luz que el suelo y no se ve oscura por un lado.
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: pos.length }, (_, n) => (n % 3 === 1 ? 1 : 0)), 3));
    colocar(g, geo, M.hierba, x, y, z);
  }
  for (let i = 0; i < (ligero ? 20 : 70); i++) {
    const x = (azar(i, 101) * 2 - 1) * (xs - 1.4), z = (azar(i, 102) * 2 - 1) * (zs - 1.4);
    if (dentroDeCaja(x, z)) continue;
    const t = .07 + azar(i, 103) * .16, [nx, , nz] = normalTerreno(suelo ?? null, x, z);
    const roca = piedra(g, t * 2, t * .8, t * 1.6, [[0, 1, 0], [.5, .9, 0], [.85, .55, .03], [1, 0, .05]], rapanui ? 0x969088 : 0xc0bab0, x, alturaTerreno(suelo, x, z) - .02, z, i, true);
    roca.rotation.set(nz, azar(i, 104) * 6.283, -nx);
  }
}

// Copa hecha de varias masas de hojas irregulares: clara arriba y oscura por dentro.
function arbol(g, M, x, z, semilla, ligero) {
  colocar(g, new THREE.CylinderGeometry(.12, .23, 3.6, 8), M.tablon, x, 1.8, z);
  const n = ligero ? 5 : 9, tono = new THREE.Color(0x4c6839);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + semilla, r = i ? .95 : 0, radio = 1.25 - (i % 3) * .18, cy = 4.1 + (i % 4) * .52;
    const geo = new THREE.IcosahedronGeometry(radio, ligero ? 1 : 2), p = geo.attributes.position, color = [];
    for (let k = 0; k < p.count; k++) {
      const px = p.getX(k), py = p.getY(k), pz = p.getZ(k);
      const f = .84 + .3 * Math.abs(Math.sin(px * 5.1 + semilla + i) * Math.sin(py * 4.7 + i * 2) * Math.sin(pz * 5.6 - i));
      p.setXYZ(k, px * f, py * f * .85, pz * f);
      const luz = (.72 + .42 * (py / radio)) * (f * 1.1 + .1) * (.94 + (i % 3) * .06);
      color.push(tono.r * luz, tono.g * luz, tono.b * luz);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    geo.computeVertexNormals();
    colocar(g, geo, M.hierba, x + Math.cos(a) * r, cy, z + Math.sin(a) * r);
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
      piedra(g, w, h, 28, [[0, 1.5, 0], [.22, 1, .09], [.45, .87, .01], [.58, .74, .044], [.77, .68, .07], [.96, .53, -.05], [1, 0, 0]], 0xa2a199, x, -1.5, z, x, ligero);
      piedra(g, w * 2.55, h * .46, 48, [[0, 1.22, 0], [.40, 1.02, .044], [.73, .55, .12], [1, 0, .12]], 0x7f8a7a, x + 15, -2, z - 6, z, ligero);
      piedra(g, w * 1.4, h * .12, 12, [[0, 1, 0], [.25, .76, .04], [.67, .49, .12], [1, 0, .21]], 0xc5d3d4, x + 20, h * .235, z + 11, z, ligero);
    }
  } else {
    // Conjunto escultórico en una plataforma fuera del perímetro transitable.
    for (const s of [-1, 1]) {
      const z = s * (mapa.limites.maxZ + 7); // plataforma de moáis detrás de cada base
      caja(g, 25, 1.27, 5, M.basalto, s * 5, .33, z, .18);
      const plataforma = new THREE.Group(); plataforma.position.y = .96; g.add(plataforma);
      for (let i = 0; i < 5; i++) moai(plataforma, M, s * 5 + (i - 2) * 4.7, z, 6.8 + Math.sin(i * 2.7) * .52, i + (s > 0 ? 1 : 0));
      for (const x of [-39, 30, 61]) piedra(g, 49, 11, 32, [[0, 1, 0], [.49, .82, -.05], [.82, .5, .12], [1, 0, .12]], 0x646f50, x, 0, s * (mapa.limites.maxZ + 50), x, ligero);
    }
  }
}

export function decoracionArena(mapa, ligero) {
  const g = new THREE.Group(), M = materiales();
  switch (mapa.ambiente) {
    case 'paine': case 'rapanui': paisaje(g, M, mapa, ligero); break;
    case 'egipto': desierto(g, M, mapa, ligero); break;
    case 'calle': {
      // Murales comunitarios en el segundo piso de las fachadas interiores (uno por lado, simétricos).
      for (const s of [-1, 1]) {
        const mural = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.3), new THREE.MeshStandardMaterial({ map: texturaMural(s > 0 ? 1 : 2), roughness: .95, color: 0xa59a8c, alphaTest: .5 }));
        mural.position.set(s * 15.5, 4.75, s * 10); // segundo piso: sobre los toldos de los locales
        mural.rotation.y = -s * Math.PI / 2;
        g.add(mural);
      }
      if (fiestas()) for (const z of [-14, 14]) banderines(g, M, [-15.5, 5.5, z], [15.5, 5.5, z], 3.6);
      for (const s of [-1, 1]) {
        caja(g, 4.3, .08, 55.3, M.cemento, s * 13.96, .029, 0);
        caja(g, .11, .004, 53, M.pintura, s * 9.8, .004, 0);
        for (let k = -5; k <= 5; k++) caja(g, .55, .006, 2.7, M.pintura, k * 1.21, .006, s * 21.4);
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
        colocar(g, new THREE.CylinderGeometry(1.1, 1.1, .005, 16), M.mancha, s * 6, .004, s * -9);
      }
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
          arbol(g, M, s * x, s * z, x + z, ligero);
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
    case 'paine': return { panorama: { nombre: 'cielo_paine', horizonte: .64 }, piso: M.tierra, exterior: M.pasto, cielo: 0x6796bf, horizonte: 0xd4d2c6, extra: .9, niebla: [0x9bacb5, largo(mapa) ? 110 : 59, 290], sombra: sombraDe(mapa) };
    case 'rapanui': return { panorama: { nombre: 'cielo_rapanui', horizonte: .93 }, piso: M.pasto, exterior: M.pasto, cielo: 0x5a9ac3, horizonte: 0xc1d6db, extra: .9, niebla: [0xa4bac5, largo(mapa) ? 110 : 68, 280], sombra: sombraDe(mapa) };
    case 'egipto': return { piso: M.arena, exterior: M.arena, cielo: 0x7ea6c8, horizonte: 0xecd2a4, extra: .75, niebla: [0xdcc198, 80, 420], sombra: sombraDe(mapa) };
    case 'calle': return { panorama: { nombre: 'cielo_rapanui', horizonte: .84 }, piso: M.asfalto, exterior: M.cemento, cielo: 0x8b92ac, horizonte: 0xdabcae, extra: .55, niebla: [0xaeb0b2, 46, 145] };
    case 'mall': return { piso: M.pisoMall, exterior: M.cemento, cielo: 0xa6b4c3, interior: true, extra: ligero ? .36 : .48 };
    case 'torre': case 'propio': return { panorama: { nombre: 'cielo_rapanui', horizonte: .84 }, piso: M.cemento, exterior: M.tierra, cielo: 0x8aa7c4, horizonte: 0xe2d6c2, extra: .5, niebla: [0xb4b8b6, 48, 160] };
    case 'muelle': return { panorama: { nombre: 'cielo_rapanui', horizonte: .93 }, piso: M.madera, exterior: M.agua, cielo: 0x7fa9cf, horizonte: 0xd3e2e8, extra: .5, niebla: [0xa9bfc9, 52, 200] };
    case 'casas': return { panorama: { nombre: 'cielo_rapanui', horizonte: .84 }, piso: M.pasto, exterior: M.pasto, cielo: 0x879cbd, horizonte: 0xefe0cc, extra: .5, niebla: [0xb7b5ad, 53, 185] };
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
  const amarillo = liso(0x8f7440, { rugosidad: .85, metalico: .2 });
  caja(m, 2.5, 2.2, 10, amarillo, 0, 1.55, 0, .25);
  caja(m, 2.4, .25, 9.8, M.pintura, 0, 2.72, 0, .1);
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) caja(m, .04, .75, 1.05, M.quemado, s * 1.26, 2.05, -4 + i * 1.3);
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
  // Metralla y fuego: pedazos caídos por los bordes, hollín y desconchones.
  const azar = azarDe('mural' + variante);
  for (let i = 0; i < 7; i++) {
    const px = azar() * 512, py = azar() < .5 ? 232 : 0, r = 40 + azar() * 60, sombra = x.createRadialGradient(px, py, r * .4, px, py, r * 2);
    sombra.addColorStop(0, 'rgba(16,13,11,.9)'); sombra.addColorStop(1, 'rgba(16,13,11,0)');
    x.fillStyle = sombra; x.fillRect(0, 0, 512, 232);
  }
  x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000';
  for (let i = 0; i < 34; i++) {
    const borde = i < 12, px = azar() * 512, py = borde ? (azar() < .5 ? 0 : 232) : azar() * 232, r = borde ? 16 + azar() * 42 : 2 + azar() * 9;
    x.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, q = r * (.6 + azar() * .7); x.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q); } x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  murales.set(variante, t);
  return t;
}
