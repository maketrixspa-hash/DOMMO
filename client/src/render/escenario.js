import { arteArena } from './arteUrbano.js';
import { cargarFotos, prepararPanorama } from './fotos.js';
import { alturaTerreno, normalTerreno } from '../../../shared/terreno.js';
import { decoracionBarrio, modeloBarrio } from './barrios.js';
import { ambienteBarrio, iluminarBarrio } from './materialesBarrios.js';
import { ambientePortuario, decoracionPortuaria, fondoPortuario, iluminarPortuario, modeloPortuario } from './portuario.js';
// Construye la escena 3D a partir de los datos compartidos del mapa.
// Modo "estilo": modelos detallados (props.js) con materiales físicos, luz de tarde y sombras de contacto.
// Modo "bloqueo": colores por categoría + cuadrícula de 1 m, para medir.
// Cada modelo se arma dentro de su caja de colisión; luego todo se fusiona por material (pocas llamadas de dibujo).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cajaUV } from './geo.js';
import { texturaBloqueo } from './texturas.js';
import { texturaSombraRect, material } from './materiales.js';
import { crearLuzTarde } from './iluminacion.js';
import { ambienteArena, decoracionArena, modeloArena } from './arenas.js';
import { DE_GUERRA, ajar, decoracionGuerra, vestirDeGuerra } from './guerra.js';
import { calidadActual } from './materiales.js';
import { BODEGA_ABIERTA, VAGON } from '../../../shared/mapas/patioFerroviario.js';
import { esDinamica } from '../../../shared/dinamicos.js';
import {
  materialesMapa, pilaCajas, bloqueHormigon, contenedor, barreraJersey, vagon, vagonAbierto, bodega, losaBahia, galpon, techoAnden,
  pilar, baranda, torre, muroPerimetral, anden, peldano, via, entrepiso, peldanoBodega, turbina, naveNevada } from './props.js';

const BLOQUEO = {
  estructura: 0x8a8378, muro: 0x6d675e, anden: 0x7f97b2, escalera: 0xa9bfd6, techo: 0x77746e, vagon: 0xa0473a,
  cobertura_alta: 0xd9822b, cobertura_baja: 0xf2c94c, barrera: 0xbab4a4, torre: 0x3d3a35, pilar: 0x3d3a35,
  baranda: 0xe0b000, riel: 0x5a5550, turbina: 0x5d7f99, muro_bodega: 0x8a8378, entrepiso: 0x9a9286,
};

const cacheBloqueo = new Map();

function matBloqueo(color) {
  if (!cacheBloqueo.has(color)) cacheBloqueo.set(color, new THREE.MeshLambertMaterial({ map: texturaBloqueo(color) }));
  return cacheBloqueo.get(color);
}

const hashId = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

// Puertas y ventanas de cada bloque de bodega, en el marco de la Bodega Sur (la Norte es la misma girada 180°).
// Las bodegas laterales están abiertas (portón, puerta y ventanas del frente): medidas en BODEGA_ABIERTA (mapa).
function carasBodega(cxSur, w) {
  if (w < 8) return { '-z': { porton: [{ x: 0, an: 4.2, al: 3.6 }] } }; // fondo de la bahía
  const oeste = cxSur < 0, B = BODEGA_ABIERTA;
  return {
    interior: true,
    '-z': { porton: [{ x: oeste ? -B.porton.desplazamiento : B.porton.desplazamiento, an: B.porton.ancho, al: B.porton.alto }], ventanas: 3, abierta: true },
    [oeste ? '+x' : '-x']: { porton: [{ x: oeste ? -B.puerta.z : B.puerta.z, an: B.puerta.ancho, al: B.puerta.alto, tipo: 'puerta' }], ventanas: 2, luces: true, abierta: true },
    [oeste ? '-x' : '+x']: { ventanas: 2, luces: true },
  };
}

// Modelo visible de una caja del mapa (o null si otra pieza ya lo dibuja).
function modeloDe(b, mapa) {
  if (DE_GUERRA.test(b.visual)) return null; // autos, sacos y escombros van aparte, en copias (guerra.js)
  if (b.tipo === 'mobiliario') {
    if (b.nombre !== 'foco') return null;
    const g = new THREE.Group();
    const poste = new THREE.Mesh(new THREE.CylinderGeometry(.08,.1,6,8),new THREE.MeshStandardMaterial({color:0x3a3d42}));
    const foco = new THREE.Mesh(new THREE.SphereGeometry(.22,10,8),new THREE.MeshStandardMaterial({color:0xd9d6bd}));
    poste.position.y=3; foco.position.y=6.05;
    g.position.set(b.cx,0,b.cz);
    g.add(poste,foco);
    return g;
  }
  const w = b.hw * 2, d = b.hd * 2, h = b.y1 - b.y0;
  let extraRot = 0, g = mapa.id === 'cerro_portuario' && b.visual !== 'bloque'
    ? modeloPortuario(b) : mapa.estiloBarrio ? modeloBarrio(b, mapa.estiloBarrio) : modeloArena(b, mapa);
  const sur = b.cz >= 0, oeste = b.cx < 0;
  if (!g) switch (b.visual ?? b.tipo) {
    case 'ninguno': case 'riel': return null;
    case 'caja': case 'cajas': g = pilaCajas(w, h, d, hashId(b.id)); break;
    case 'bloque': g = bloqueHormigon(w, h, d); break;
    case 'contenedor': g = contenedor(w, h, d, hashId(b.id) % 2 ? 'aceroAzul' : 'aceroVerde'); break;
    case 'barrera': g = barreraJersey(Math.max(w, d), 1.1); if (d > w) extraRot = Math.PI / 2; break;
    case 'torre': g = torre(9.3); break;
    case 'galpon': g = galpon(w, h, d); if (!oeste) extraRot = Math.PI; break;
    case 'techo_anden': g = techoAnden(w, h, d, [-9, -3, 3, 9], (oeste ? -14.6 - b.cx : b.cx - 14.6)); if (!oeste) extraRot = Math.PI; break;
    case 'estructura':
      if (String(b.nombre).startsWith('Bodega')) { g = bodega(w, h, d, carasBodega(sur ? b.cx : -b.cx, w)); if (!sur) extraRot = Math.PI; }
      break;
    case 'techo':
      if (String(b.nombre).startsWith('Bodega')) { g = losaBahia(w, h, d); if (!sur) extraRot = Math.PI; }
      break;
    case 'anden': g = anden(w, h, d, oeste ? 1 : -1); break;
    case 'escalera': g = peldano(w, h, d); break;
    case 'entrepiso': g = entrepiso(w, h, d); if (!sur) extraRot = Math.PI; break;
    case 'peldano_bodega': g = peldanoBodega(w, h, d); break;
    case 'vagon': g = vagon(w, h, d); break;
    case 'vagon_abierto': g = vagonAbierto(w, d, VAGON); break;
    case 'turbina': g = turbina(w, h, d); break;
    case 'nave_nevada': g = naveNevada(w, h, d); break;
    case 'pilar': g = pilar(h); break;
    case 'baranda': g = baranda(Math.max(w, d), h); if (w > d) extraRot = Math.PI / 2; break;
    case 'muro': g = muroPerimetral(w, h, d); break;
    default: break;
  }
  if (!g) {
    // Respaldo genérico (mapas en concepto): caja con hormigón.
    g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), materialesMapa().hormigon);
    m.position.y = h / 2;
    g.add(m);
  }
  g.position.set(b.cx, b.y0, b.cz);
  g.rotation.y = b.rot + extraRot;
  g.userData.base = b.y0;
  return g;
}

// UV a escala de mundo por proyección según la normal de cada triángulo.
function proyectarUV(g, metros, girar) {
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.subVectors(c, b).cross(a.clone().sub(b));
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    for (let k = 0; k < 3; k++) {
      const v = [a, b, c][k];
      let u, w;
      if (ay >= ax && ay >= az) { u = v.x; w = v.z; } else if (ax >= az) { u = v.z; w = v.y; } else { u = v.x; w = v.y; }
      if (girar) [u, w] = [w, u];
      uv[(i + k) * 2] = u / metros; uv[(i + k) * 2 + 1] = w / metros;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// Fusiona todas las mallas por material. Calcula "altura" (metros sobre el apoyo de cada objeto) para la suciedad.
function hornear(raiz, { sombras, tipo, ligero }) {
  raiz.updateMatrixWorld(true);
  const porMat = new Map();
  raiz.traverse((o) => {
    if (!o.isMesh) return;
    let base = 0;
    for (let a = o; a; a = a.parent) if (a.userData.base !== undefined) { base = a.userData.base; break; }
    // En equipos con memoria compartida reutilizar vértices en las piezas estáticas.
    // La proyección UV por cara sí necesita separar los triángulos.
    const separar = o.geometry.index && (!ligero || o.material.userData.uvMundo);
    const g = separar ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (o.material.userData.uvMundo) proyectarUV(g, o.material.userData.uvMundo, o.material.userData.uvGiro);
    else if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const p = g.attributes.position, alt = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) alt[i] = p.getY(i) - base;
    g.setAttribute('altura', new THREE.BufferAttribute(alt, 1));
    const atributos = ['position', 'normal', 'uv', 'altura'];
    if (o.material.vertexColors) atributos.push('color');
    for (const k of Object.keys(g.attributes)) if (!atributos.includes(k)) g.deleteAttribute(k);
    // mergeGeometries exige que todo el lote use el mismo tipo de geometría.
    if (ligero && !o.material.userData.uvMundo && !g.index) {
      const indices = p.count > 65535 ? new Uint32Array(p.count) : new Uint16Array(p.count);
      for (let i = 0; i < indices.length; i++) indices[i] = i;
      g.setIndex(new THREE.BufferAttribute(indices, 1));
    }
    g.clearGroups();
    if (!porMat.has(o.material)) porMat.set(o.material, []);
    porMat.get(o.material).push(g);
  });
  const salida = [];
  // Separar únicamente los lotes pesados. El frustum descarta sectores completos
  // sin pagar una llamada de dibujo por cada pieza de una fachada.
  const lotes = [];
  for (const [mat, originales] of porMat) {
    if (originales.length < 140 || mat.transparent || originales.reduce((n,g)=>n+g.attributes.position.count,0)<12000) {
      lotes.push([mat,originales]);
      continue;
    }
    const sectores = new Map();
    for (const g of originales) {
      const p = g.attributes.position;
      const clave = (p.getX(0)>0?1:0) + (p.getZ(0)>0?2:0);
      if (!sectores.has(clave)) sectores.set(clave,[]);
      sectores.get(clave).push(g);
    }
    for (const gs of sectores.values()) lotes.push([mat,gs]);
    originales.length=0;
  }
  for (const [mat, geos] of lotes) {
    const fusion = mergeGeometries(geos, false);
    if (ligero) {
      // Los vectores normales ya están en [-1, 1]. WebGL los normaliza al leerlos.
      const normales = fusion.attributes.normal.array;
      const compactas = Int8Array.from(normales, n => Math.round(Math.max(-1, Math.min(1, n)) * 127));
      fusion.setAttribute('normal', new THREE.BufferAttribute(compactas, 3, true));
    }
    const malla = new THREE.Mesh(fusion, mat);
    const esSombra = mat === materialesMapa().sombra || mat.userData.sombraContacto;
    malla.castShadow = sombras && !esSombra && !mat.userData.pintura && mat !== materialesMapa().lampara;
    malla.receiveShadow = sombras && !esSombra;
    malla.userData.tipo = tipo;
    if (esSombra) malla.renderOrder = 1;
    salida.push(malla);
    for (const g of geos) g.dispose();
    geos.length = 0;
  }
  return salida;
}

// Suelo con lomas: la misma rejilla que pisa el jugador, con las crestas algo más claras y las hondonadas oscuras.
function mallaRelieve(t) {
  const geo = new THREE.PlaneGeometry((t.nx - 1) * t.celda, (t.nz - 1) * t.celda, t.nx - 1, t.nz - 1).rotateX(-Math.PI / 2);
  geo.translate(t.minX + (t.nx - 1) * t.celda / 2, 0, t.minZ + (t.nz - 1) * t.celda / 2);
  const p = geo.attributes.position, n = geo.attributes.normal, color = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = alturaTerreno(t, x, z);
    p.setY(i, y);
    const normal = normalTerreno(t, x, z);
    n.setXYZ(i, ...normal);
    const alrededor = (alturaTerreno(t, x + 1.2, z) + alturaTerreno(t, x - 1.2, z) + alturaTerreno(t, x, z + 1.2) + alturaTerreno(t, x, z - 1.2)) / 4;
    const luz = Math.max(.72, Math.min(1.14, 1 + (y - alrededor) * .9 - (1 - normal[1]) * 1.4 + Math.sin(x * .9 + z * .4) * Math.sin(z * .7 - x * .3) * .06));
    color.set([luz, luz * .995, luz * .97], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return geo;
}

export function construirEscenario(mapa, { sombras = true, ligero = false } = {}) {
  const M = materialesMapa();
  M.sombra.map = texturaSombraRect();
  for (const k of ['chapa', 'chapaVerde']) { M[k].side = THREE.DoubleSide; M[k].shadowSide = THREE.DoubleSide; }
  const grupo = new THREE.Group();
  const nieve = mapa.ambiente === 'nieve';
  const portuario = mapa.id === 'cerro_portuario';
  const barrio = mapa.estiloBarrio;
  const ambiente = portuario ? ambientePortuario() : barrio ? ambienteBarrio(barrio) : ambienteArena(mapa, ligero);

  // ---------------------------------------------------------------- estilo
  const crudo = new THREE.Group(), crudoTechos = new THREE.Group();
  // Vidrio, madera destructible y puertas no se funden: se esconden, se rompen o se deslizan durante la ronda.
  const grupoDinamico = new THREE.Group(), piezas = new Map();
  for (const b of mapa.cajas) {
    const g = modeloDe(b, mapa);
    if (!g) continue;
    if (esDinamica(b)) {
      g.traverse((o) => { if (o.isMesh) { o.castShadow = sombras && b.material !== 'vidrio'; o.receiveShadow = sombras; } });
      grupoDinamico.add(g);
      const inicial = b.abiertaInicial ? 1 : 0; // puertas que empiezan abiertas
      const p = { g, b, base: g.position.clone(), objetivo: inicial, actual: inicial };
      piezas.set(b.id, p);
      colocarPuerta(p);
    } else (b.tipo === 'techo' ? crudoTechos : crudo).add(g);
  }
  grupo.add(grupoDinamico);
  // La puerta corre a lo largo de su lado largo hasta quedar casi entera fuera del vano; la cortina sube al dintel.
  function colocarPuerta(p) {
    if (p.b.subir) { p.g.position.set(p.base.x, p.base.y + (p.b.y1 - p.b.y0) * 0.92 * p.actual, p.base.z); return; }
    const largo = Math.max(p.b.hw, p.b.hd) * 2 * 0.92 * p.actual;
    const enX = p.b.hw >= p.b.hd, c = Math.cos(p.b.rot), s = Math.sin(p.b.rot);
    p.g.position.set(p.base.x + (enX ? c : s) * largo, p.base.y, p.base.z + (enX ? -s : c) * largo);
  }
  const esquirlas = [];
  const matEsquirla = {
    vidrio: new THREE.MeshStandardMaterial({ color: 0xcfeaf2, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.55 }),
    madera: new THREE.MeshStandardMaterial({ color: 0x9b7a52, roughness: 0.9 }),
  };
  const geoEsquirla = new THREE.BoxGeometry(1, 1, 1);
  function romperVisual(p) {
    p.g.visible = false;
    const vidrio = p.b.material === 'vidrio';
    const n = ligero ? 8 : 18;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geoEsquirla, vidrio ? matEsquirla.vidrio : matEsquirla.madera);
      const tam = vidrio ? 0.06 + Math.random() * 0.14 : 0.08 + Math.random() * 0.3;
      m.scale.set(tam, vidrio ? 0.012 : tam * 0.25, tam * (vidrio ? 0.7 : 0.4));
      const lx = (Math.random() - 0.5) * p.b.hw * 2, lz = (Math.random() - 0.5) * p.b.hd * 2;
      const c = Math.cos(p.b.rot), s = Math.sin(p.b.rot);
      m.position.set(p.b.cx + lx * c + lz * s, p.b.y0 + Math.random() * (p.b.y1 - p.b.y0), p.b.cz - lx * s + lz * c);
      m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      m.userData.v = new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2.2, (Math.random() - 0.5) * 3);
      m.userData.vida = 2.4 + Math.random();
      grupo.add(m);
      esquirlas.push(m);
    }
  }
  // Vía central con balasto, durmientes y rieles con perfil.
  if (mapa.id === 'patio_ferroviario') crudo.add(via(70));
  if (portuario) crudo.add(decoracionPortuaria(), fondoPortuario());
  else if (barrio) crudo.add(decoracionBarrio(mapa, ligero));
  else if (ambiente) crudo.add(decoracionArena(mapa, ligero));
  else if (!ligero) crudo.add(construirDecoracion(mapa));
  if (!barrio && !portuario) crudo.add(arteArena(mapa));
  crudo.add(decoracionGuerra(mapa));
  const estilo = hornear(crudo, { sombras, ligero, tipo: 'estilo' });
  const techos = hornear(crudoTechos, { sombras, ligero, tipo: 'techo' });
  for (const m of [...estilo, ...techos]) grupo.add(m);

  // Suelo del patio y terreno exterior (tierra compactada con su rugosidad).
  const relieve = mapa.cajas.terreno;
  const sueloForma = new THREE.Shape(mapa.suelo.map(([x, z]) => new THREE.Vector2(x, -z)));
  const sueloGeo = relieve ? mallaRelieve(relieve) : new THREE.ShapeGeometry(sueloForma).rotateX(-Math.PI / 2);
  const uv = sueloGeo.attributes.uv, pos = sueloGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 3.2, pos.getZ(i) / 3.2);
  const pisoEstilo = ambiente?.piso ?? (nieve ? M.nieve : M.tierra);
  const pisoExterior = ambiente?.exterior ?? pisoEstilo;
  const pisoSuelo = relieve ? Object.assign(pisoEstilo.clone(), { vertexColors: true }) : pisoEstilo;
  const suelo = new THREE.Mesh(sueloGeo, pisoSuelo);
  suelo.receiveShadow = sombras;
  suelo.userData.tipo = 'suelo';
  grupo.add(suelo);

  const colorRuido = { grava: 0x6f6a62, vidrio: 0xbfdde6, chapa: 0x6b7378 };
  for (const r of mapa.ruidosas ?? []) {
    const mat = new THREE.MeshStandardMaterial({ color: colorRuido[r.material] ?? 0x777777, roughness: r.material === 'vidrio' ? .2 : .95, metalness: r.material === 'grava' ? 0 : .4 });
    const parche = new THREE.Mesh(new THREE.BoxGeometry(r.hw * 2, .03, r.hd * 2), mat);
    parche.position.set(r.x, .016, r.z);
    parche.receiveShadow = sombras;
    grupo.add(parche);
    if (r.material !== 'chapa') for (let i = 0; i < (ligero ? 12 : 40); i++) { // piedras o trozos de vidrio sueltos
      const p = new THREE.Mesh(new THREE.IcosahedronGeometry(.035 + (i % 4) * .012, 0), mat);
      p.position.set(r.x + Math.sin(i * 12.9898) * r.hw * .95, .04, r.z + Math.sin(i * 78.233) * r.hd * .95);
      grupo.add(p);
    }
  }
  // En los barrios recortamos el exterior para que nunca cubra la calzada
  // al mirar de frente a ras de suelo con poca precisión de profundidad.
  let geoExterior;
  if (barrio || relieve?.min < 0) { // con trincheras, el plano de afuera taparía la zanja
    const contorno = new THREE.Shape([
      new THREE.Vector2(-450, -450), new THREE.Vector2(-450, 450),
      new THREE.Vector2(450, 450), new THREE.Vector2(450, -450),
    ]);
    contorno.holes.push(sueloForma);
    geoExterior = new THREE.ShapeGeometry(contorno);
  } else {
    geoExterior = new THREE.PlaneGeometry(900, 900);
  }
  const exterior = new THREE.Mesh(geoExterior, pisoExterior);
  exterior.rotation.x = -Math.PI / 2;
  exterior.position.y = -0.02;
  const uvE = exterior.geometry.attributes.uv;
  const calado = geoExterior.type === 'ShapeGeometry', escalaExterior = (calado ? 1 : 900) / 3.2;
  for (let i = 0; i < uvE.count; i++) {
    uvE.setXY(i, uvE.getX(i) * escalaExterior, uvE.getY(i) * (calado ? -1 : 1) * escalaExterior);
  }
  exterior.receiveShadow = sombras;
  grupo.add(exterior);

  // ---------------------------------------------------------------- bloqueo
  const bloqueo = [];
  for (const b of mapa.cajas) {
    if (b.abierta) continue; // las bodegas abiertas se ven por sus muros
    const w = b.hw * 2, d = b.hd * 2, h = b.y1 - b.y0;
    const m = new THREE.Mesh(cajaUV(w, h, d, 1), matBloqueo(BLOQUEO[b.tipo] ?? 0x888888));
    m.position.set(b.cx, b.y0 + h / 2, b.cz);
    m.rotation.y = b.rot;
    m.userData.tipo = b.tipo === 'techo' ? 'techo' : 'bloqueo';
    m.visible = false;
    bloqueo.push(m);
    grupo.add(m);
  }

  // ---------------------------------------------------------------- luz
  // La central nevada tiene decoración propia, pero comparte la cordillera fotográfica.
  const fondo = ambiente ?? (nieve ? { cielo: 0xa9bfd6, horizonte: 0xd5dee6, niebla: [0xc8d2dc, 90, 420], panorama: { nombre: 'cielo_paine', horizonte: .6 } } : null);
  const luz = crearLuzTarde({ sombras, nieve, ligero, ambiente: fondo });
  if (portuario) iluminarPortuario(luz);
  if (barrio) iluminarBarrio(luz, barrio);
  grupo.add(luz.grupo);
  if (mapa.id === 'patio_ferroviario' && !ligero) {
    for (const lado of [-1, 1]) {
      const anden = new THREE.PointLight(0xffc17b, 25, 8);
      anden.position.set(lado * 17, 3.78, 0);
      const entrada = new THREE.PointLight(0xffc17b, 32, 8);
      entrada.position.set(0, 4.05, lado * 31.5);
      luz.grupo.add(anden, entrada);
    }
  }

  // Cielo algo sucio de humo (aplicarHora pone el suyo al atardecer y de noche).
  if (!fondo?.interior && luz.cielo.material.color && !luz.cielo.material.uniforms) luz.cielo.material.color.multiply(new THREE.Color(0xdcd2c8));
  if (luz.niebla) luz.niebla.color.lerp(new THREE.Color(0x857c74), .3);
  if (barrio || portuario) ajar(grupo);
  const guerra = vestirDeGuerra(mapa, { sombras, ligero, ahorro: !!calidadActual().fps, niebla: luz.niebla });
  grupo.add(guerra.grupo);

  let modo = 'estilo';
  function aplicarModo(nuevo) {
    modo = nuevo;
    const est = modo === 'estilo';
    for (const m of [...estilo, ...techos]) m.visible = est && m.userData.oculta !== false;
    for (const m of bloqueo) m.visible = !est;
    guerra.grupo.visible = est;
    suelo.material = est ? pisoSuelo : matBloqueo(nieve ? 0xc9d2da : 0xa8977a);
    exterior.material = est ? pisoExterior : matBloqueo(0x5e5346);
  }
  aplicarModo('estilo');
  cargarFotos(grupo, ligero);
  // Con la foto del horizonte puesta, los cerros modelados sobran.
  if (fondo?.panorama) prepararPanorama(luz.cielo, fondo.panorama, ligero, () => { for (const m of estilo) if (m.material.userData.cerro) m.visible = m.userData.oculta = false; });

  return {
    grupo,
    sol: luz.sol,
    hemi: luz.hemi,
    cielo: luz.cielo,
    // Cambio de una pieza dinámica: { rota } o { abierta }.
    dinamica(id, cambio) {
      const p = piezas.get(id);
      if (!p) return null;
      if (cambio.rota === true && p.g.visible) romperVisual(p);
      if (cambio.rota === false) p.g.visible = true;
      if (cambio.abierta !== undefined) p.objetivo = cambio.abierta ? 1 : 0;
      return p.b;
    },
    reiniciarDinamicos() {
      for (const p of piezas.values()) { p.g.visible = true; p.objetivo = p.actual = p.b.abiertaInicial ? 1 : 0; colocarPuerta(p); }
      for (const m of esquirlas.splice(0)) grupo.remove(m);
    },
    fijarHora: guerra.hora,
    animar(dt) {
      guerra.animar(dt);
      for (const p of piezas.values()) {
        if (p.actual === p.objetivo) continue;
        p.actual += Math.sign(p.objetivo - p.actual) * Math.min(Math.abs(p.objetivo - p.actual), dt * 2.6);
        colocarPuerta(p);
      }
      for (let i = esquirlas.length - 1; i >= 0; i--) {
        const m = esquirlas[i], v = m.userData.v;
        m.userData.vida -= dt;
        if (m.position.y > 0.02) { v.y -= 9.8 * dt; m.position.addScaledVector(v, dt); m.rotation.x += dt * 6; }
        else { m.position.y = 0.01; v.set(0, 0, 0); }
        if (m.userData.vida <= 0) { grupo.remove(m); esquirlas.splice(i, 1); }
      }
    },
    cambiarModo: aplicarModo,
    get modo() { return modo; },
    niebla: luz.niebla,
  };
}

// Central Invernal por fuera: bosque de coigües nevados, cordillera, chimeneas de la central, torres de
// alta tensión y montículos de nieve contra el muro. Todo fuera del área de juego, sin colisión.
function decoracionInvernal(g) {
  const nieve = new THREE.MeshStandardMaterial({ color: 0xf1f5fa, roughness: .95 });
  const hoja = new THREE.MeshStandardMaterial({ color: 0x2f4a3c, roughness: .9 });
  const tronco = new THREE.MeshStandardMaterial({ color: 0x4a3a2e, roughness: .95 });
  const roca = new THREE.MeshStandardMaterial({ color: 0x6d7682, roughness: 1, flatShading: true });
  const acero = new THREE.MeshStandardMaterial({ color: 0x7c848c, roughness: .5, metalness: .6 });
  const ladrillo = new THREE.MeshStandardMaterial({ color: 0x8a5a48, roughness: .9 });
  const pino = (x, z, alto) => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(.18, .26, alto * .3, 6), tronco);
    t.position.set(x, alto * .15, z); g.add(t);
    for (let i = 0; i < 3; i++) {
      const r = alto * (.34 - i * .08), y = alto * (.3 + i * .22);
      const c = new THREE.Mesh(new THREE.ConeGeometry(r, alto * .36, 7), hoja); c.position.set(x, y + alto * .18, z); g.add(c);
      const n = new THREE.Mesh(new THREE.ConeGeometry(r * .82, alto * .16, 7), nieve); n.position.set(x, y + alto * .3, z); g.add(n);
    }
  };
  // Bosque a ambos lados (pseudoaleatorio estable).
  for (let i = 0; i < 70; i++) {
    const lado = i % 2 ? 1 : -1, z = -60 + ((i * 37) % 120), x = lado * (31 + ((i * 53) % 22));
    pino(x, z, 6 + (i * 7) % 6);
  }
  for (let i = 0; i < 26; i++) pino(-40 + ((i * 29) % 80), (i % 2 ? 1 : -1) * (46 + (i * 13) % 14), 7 + (i % 4));
  // Cordillera nevada al fondo (respaldo mientras llega la foto).
  const rocaLejos = roca.clone(), nieveLejos = nieve.clone();
  rocaLejos.userData.cerro = nieveLejos.userData.cerro = true;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, r = 190 + (i % 3) * 30, alto = 70 + (i * 23) % 50;
    const cerro = new THREE.Mesh(new THREE.ConeGeometry(alto * 1.1, alto, 6, 1), rocaLejos);
    cerro.position.set(Math.cos(a) * r, alto / 2 - 4, Math.sin(a) * r); g.add(cerro);
    const cumbre = new THREE.Mesh(new THREE.ConeGeometry(alto * .45, alto * .41, 6, 1), nieveLejos);
    cumbre.position.set(cerro.position.x, alto - 4 - alto * .2, cerro.position.z); g.add(cumbre);
  }
  // Chimeneas de ladrillo de la central, con anillos de acero.
  for (const [x, z] of [[-38, -30], [-44, -22], [40, 32]]) {
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, 24, 12), ladrillo);
    ch.position.set(x, 12, z); g.add(ch);
    for (const y of [6, 14, 22]) { const a = new THREE.Mesh(new THREE.TorusGeometry(1.35 - y * .012, .09, 6, 16).rotateX(Math.PI / 2), acero); a.position.set(x, y, z); g.add(a); }
    const tope = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.1, .5, 12), nieve); tope.position.set(x, 24.2, z); g.add(tope);
  }
  // Torres de alta tensión en fila hacia la cordillera.
  for (const z of [-90, -55, 55, 90]) {
    const t = new THREE.Group(); t.position.set(-52, 0, z);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const pata = new THREE.Mesh(new THREE.CylinderGeometry(.08, .12, 22, 4), acero);
      pata.position.set(sx * 1.2, 11, sz * 1.2); pata.rotation.set(sz * .06, 0, -sx * .06); t.add(pata);
    }
    for (const [y, l] of [[16, 9], [20, 7]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.15, .2, l), acero); b.position.y = y; t.add(b); }
    g.add(t);
  }
  // Montículos de nieve contra el muro, por fuera.
  for (let i = 0; i < 24; i++) {
    const lado = i % 2 ? 1 : -1, z = -38 + (i >> 1) * 7;
    const m = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), nieve);
    m.scale.set(.9, .45, 1.6); m.position.set(lado * 27.6, 0, z); g.add(m);
  }
  return g;
}

// Elementos fuera del área de juego: solo ambiente (sin colisión).
function construirDecoracion(mapa) {
  const g = new THREE.Group();
  g.userData.base = 0;
  if (mapa.ambiente === 'nieve') return decoracionInvernal(g);
  const M = materialesMapa();

  // Vagones estacionados fuera del muro.
  for (const [x, z] of [[-34, -12], [-34, 4], [36, 18]]) {
    const v = vagon(3.2, 3.8, 14.5, { sombra: true });
    v.position.set(x, 0, z);
    g.add(v);
    const vv = via(40);
    vv.position.set(x, 0, z);
    g.add(vv);
  }
  // Bodegas del fondo (silueta industrial).
  for (const [x, z, w, d, h, r] of [[-30, 52, 22, 12, 8, 0], [26, 54, 18, 14, 9, 0], [30, -52, 22, 12, 8, Math.PI], [-26, -55, 18, 14, 9, Math.PI], [52, -4, 30, 14, 10, Math.PI / 2], [-54, 6, 26, 12, 9, -Math.PI / 2]]) {
    const b = bodega(w, h, d, { '-z': { porton: [-w / 4, w / 4], ventanas: 5 }, '+z': { ventanas: 5 }, '+x': { ventanas: 3 }, '-x': { ventanas: 3 } });
    b.position.set(x, 0, z);
    b.rotation.y = r;
    g.add(b);
  }
  // Estanque de agua elevado.
  const est = new THREE.Group();
  est.position.set(21, 0, -38);
  const tanque = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 4, 24), M.aceroRojo);
  tanque.position.y = 11;
  const tapa = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.2, 24), M.aceroGris);
  tapa.position.y = 13.6;
  est.add(tanque, tapa);
  for (const [x, z] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) {
    const pata = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 9, 8), M.aceroGris);
    pata.position.set(x, 4.5, z);
    est.add(pata);
    for (const y of [3, 6]) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.6, 6).rotateZ(Math.PI / 2), M.aceroOscuro);
      t.position.set(0, y, z);
      if (x < 0) est.add(t);
    }
  }
  g.add(est);
  // Postes de tendido eléctrico con cables combados.
  const madera = M.durmiente;
  for (const sx of [-1, 1]) {
    const xs = sx * 29;
    const puntas = [];
    for (let z = -64; z <= 64; z += 16) {
      const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 9, 8), madera);
      poste.position.set(xs, 4.5, z);
      const cruceta = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.12), madera);
      cruceta.position.set(xs, 8.6, z);
      g.add(poste, cruceta);
      puntas.push(z);
    }
    for (const dx of [-0.8, 0, 0.8]) {
      for (let i = 0; i < puntas.length - 1; i++) {
        const a = new THREE.Vector3(xs + dx, 8.7, puntas[i]), b = new THREE.Vector3(xs + dx, 8.7, puntas[i + 1]);
        const medio = a.clone().lerp(b, 0.5); medio.y -= 0.7;
        const curva = new THREE.QuadraticBezierCurve3(a, medio, b);
        g.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 10, 0.012, 3), M.goma));
      }
    }
  }
  // Mesetas en el horizonte.
  const roca = M.roca.clone();
  roca.color = new THREE.Color(0xc89a7a);
  roca.flatShading = true;
  roca.userData.uvMundo = 14;
  const r = (s) => { s = Math.sin(s * 127.1) * 43758.5453; return s - Math.floor(s); };
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + r(i) * 0.2;
    const dist = 170 + r(i + 7) * 90;
    const alto = 14 + r(i + 3) * 30;
    const meseta = new THREE.Mesh(new THREE.CylinderGeometry(16 + r(i + 1) * 20, 26 + r(i + 2) * 26, alto, 7, 2), roca);
    meseta.position.set(Math.cos(a) * dist, alto / 2 - 1, Math.sin(a) * dist);
    meseta.rotation.y = r(i + 5) * 3;
    g.add(meseta);
  }
  return g;
}
