// Aspecto de guerra de todos los mapas: autos y tanques quemados, sacos de arena, escombros, impactos en los muros, suelo
// quemado, alambre de púas, edificios en ruinas y columnas de humo. Los modelos salen de tools/blender/guerra.py.
// Lo que choca viene del mapa (shared/mapas/guerra.js); lo demás es adorno, va pegado a los muros o fuera del área de juego
// y es igual en todas las calidades para que nadie vea menos (o más) que el otro.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAPAS } from '../../../shared/mapas/index.js';
import { MEDIDAS } from '../../../shared/mapas/formas.js';
import { SILUETAS, dentroDe, enMuralla } from '../../../shared/mapas/muralla.js';
import { huellaToca } from '../../../shared/geometria.js';
import { alturaTerreno } from '../../../shared/terreno.js';
import { conFoto } from './fotos.js';
import { calidadActual, material } from './materiales.js';

const VARIANTES = { sedan: ['', '_blanco'], camioneta: ['', '_arena'], tanque: ['', '_arena'] };
// Piezas que se dibujan como copias de un modelo (el erizo se arma con vigas).
export const DE_GUERRA = /^(sedan|camioneta|tanque|sacos|escombros|esfinge|erizo|muralla_rota)(_|$)/;
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const azarDe = (semilla) => { let s = hash(semilla) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; };

// ------------------------------------------------------------------ recursos
const recursos = new Map(); // `${ahorro}|${modelo}|${variante}` → { geo, mat }
const pedidos = new Map();
const gltf = new GLTFLoader(), imagen = new THREE.TextureLoader();

// Las mallas vienen cuantizadas: se pasan a decimales para poder girarlas y fundirlas sin perder su escala.
function geometriaDe(escena) {
  let malla;
  escena.updateMatrixWorld(true);
  escena.traverse((o) => { if (o.isMesh) malla = o; });
  const geo = new THREE.BufferGeometry(), src = malla.geometry;
  for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const a = src.attributes[k], f = new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++) for (let j = 0; j < n; j++) f[i * n + j] = a.getComponent(i, j);
    geo.setAttribute(k, new THREE.BufferAttribute(f, n));
  }
  geo.setIndex(src.index);
  return geo.applyMatrix4(malla.matrixWorld);
}

function pedir(modelo, variante, ahorro) {
  const clave = `${ahorro}|${modelo}|${variante}`;
  if (recursos.has(clave)) return Promise.resolve();
  if (!pedidos.has(clave)) {
    const raiz = import.meta.env.BASE_URL, carpeta = raiz + (ahorro ? 'ahorro/' : 'guerra/');
    const textura = (nombre, color) => imagen.loadAsync(`${carpeta}${nombre}.webp`).then((t) => {
      t.flipY = false; t.anisotropy = ahorro ? 2 : 6;
      if (color) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    });
    // Los escombros son chicos y van repetidos: siempre con la malla liviana.
    const malla = `${modelo === 'escombros' ? raiz + 'ahorro/' : carpeta}${modelo}.glb`;
    pedidos.set(clave, Promise.all([gltf.loadAsync(malla), textura(modelo + variante + '_diff', true),
      ahorro ? null : textura(modelo + '_nor'), ahorro ? null : textura(modelo + '_orm')]).then(([g, map, normalMap, orm]) => {
      const mat = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: orm, metalnessMap: orm, aoMap: orm, roughness: orm ? 1 : .85, metalness: orm ? 1 : 0 });
      recursos.set(clave, { geo: geometriaDe(g.scene), mat });
    }).finally(() => pedidos.delete(clave)));
  }
  return pedidos.get(clave);
}

// Cargas que necesita un mapa (cargarModelos las cuenta en la barra de carga).
export function recursosGuerra(idMapa, ahorro) {
  const mapa = MAPAS[idMapa];
  if (!mapa) return [];
  return [...new Set(atrezo(mapa).map((p) => `${p.modelo}|${p.variante}`))].map((k) => () => pedir(...k.split('|'), ahorro));
}

// ------------------------------------------------------------------ qué va en cada mapa
const DESIERTO = new Set(['egipto', 'el_cairo', 'dubai']);
const INTERIOR = new Set(['mall']);
// Fuera del perímetro, del lado A (el B recibe lo mismo girado): [modelo, pose, x, z, giro].
const AFUERA = {
  torres_del_paine: [['tanque', 'pie', 28, 6, .5], ['camioneta', 'pie', -27, 14, 2.1]],
  rapa_nui: [['tanque', 'pie', 28, 9, -.4], ['camioneta', 'techo', 27, -8, 1.9]],
  valle_del_glaciar: [['tanque', 'pie', 27, 16, .7], ['tanque', 'pie', -28, 34, -.5]],
  costa_larga: [['tanque', 'pie', 28, 20, -.6], ['camioneta', 'pie', 27, -14, .4]],
  entre_dos_casas: [['sedan', 'pie', 20.5, 14, .3], ['camioneta', 'pie', -20, 15, 2.8]],
  torre_de_agua: [['camioneta', 'pie', 19, 6, .2]],
};

// Muros en pie donde pegó una bomba sin atravesarlos: { x, y, z, nx, nz, k } con el centro del hoyo, hacia dónde mira y su
// tamaño. Repartidos lo más lejos posible unos de otros, siempre con el frente despejado para que se vean.
const mapasCrateres = new WeakMap();
export const separaMuro = (b, barrio) => (b.visual === 'fachada_urbana' ? .085 : b.visual === 'fachada_mall' ? .1 : barrio ? .075 : .012);
export function crateres(mapa) {
  if (mapasCrateres.has(mapa)) return mapasCrateres.get(mapa);
  const l = mapa.limites, cx = (l.minX + l.maxX) / 2, cz = (l.minZ + l.maxZ) / 2, mx = (l.maxX - l.minX) / 2, mz = (l.maxZ - l.minZ) / 2;
  const barrio = !!mapa.estiloBarrio || mapa.id === 'cerro_portuario', azar = azarDe('bomba' + mapa.id), sitios = [];
  const choca = mapa.cajas.filter((b) => b.colision && b.y0 < 2 && b.y1 > .2);
  for (const b of mapa.cajas) {
    const alto = b.y1 - b.y0, liso = !b.visual || /muro|muralla|fachada|barrio_|estructura|nave|bloque/.test(b.visual) || b.tipo === 'muro';
    if (!liso || b.colision === false || b.vida || b.puerta || b.y0 > .1 || b.y0 < -.2 || alto < 2.2 || b.visual === 'ninguno') continue;
    // Donde no hay albañilería que reventar: rejas de los barrios, casas de calamina de Valpo y cortinas metálicas del patio.
    if (mapa.estiloBarrio && /^limite/.test(b.id) || mapa.id === 'cerro_portuario' && !/^borde/.test(b.id) || mapa.id === 'patio_ferroviario' && b.tipo !== 'muro') continue;
    for (const [largo, fondo, enX] of [[b.hw, b.hd, true], [b.hd, b.hw, false]]) for (const s of [-1, 1]) {
      const orilla = barrio ? .65 : .8; // paños angostos entre ventana y ventana
      if (largo < orilla) continue;
      const modulo = /^fachada_(urbana|mall)$/.test(b.visual) ? largo * 2 / Math.max(1, Math.round(largo / 2)) : 0; // en la cuadra, en el machón entre dos vitrinas
      for (let u = -largo + (modulo || orilla); u <= largo - orilla + 1e-6; u += modulo || Math.max(.4, Math.min(1.6, (largo - orilla) * 2))) {
        const v = s * (fondo + separaMuro(b, barrio)), lx = enX ? u : v, lz = enX ? v : u, x = b.cx + lx * b.cos + lz * b.sin, z = b.cz - lx * b.sin + lz * b.cos;
        const nx = enX ? s * b.sin : s * b.cos, nz = enX ? s * b.cos : -s * b.sin, k = Math.min(3.3, alto - .1, (largo - Math.abs(u)) * 2);
        if (Math.abs(x + nx * .9 - cx) > mx || Math.abs(z + nz * .9 - cz) > mz) continue;
        const frente = (d, r) => !choca.some((c) => c !== b && Math.abs(c.cx - x) < 40 && huellaToca(c, x + nx * d, z + nz * d, r));
        if (!frente(.4, .3) || !frente(1.2, .5)) continue;
        sitios.push({ x, z, nx, nz, k, y: b.y0 + k / 2 + Math.min(.5, (alto - k) * .4) });
      }
    }
  }
  const puestos = mapa.cajas.filter((b) => /^muralla_rota/.test(b.visual ?? '')).map((b) => ({ x: b.cx, z: b.cz })), elegidos = [];
  const cuantos = Math.max(8, Math.min(14, Math.round(mx * mz * 4 / 170)));
  while (elegidos.length < cuantos && sitios.length) {
    let mejor = -1, valor = -1;
    sitios.forEach((p, i) => { const d = Math.min(12, ...puestos.map((q) => Math.hypot(q.x - p.x, q.z - p.z))); if (d < (barrio ? 3 : 4)) return; const v = d + p.k * 2.5 + azar() * 2; if (v > valor) { valor = v; mejor = i; } });
    if (mejor < 0) break;
    const [p] = sitios.splice(mejor, 1);
    elegidos.push(p); puestos.push(p);
  }
  mapasCrateres.set(mapa, elegidos);
  return elegidos;
}

const mapasAtrezo = new WeakMap();
// Todas las copias de modelos del mapa: las piezas que chocan y el adorno de los bordes.
export function atrezo(mapa) {
  const lista = [], arena = DESIERTO.has(mapa.id), t = mapa.cajas.terreno;
  if (mapasAtrezo.has(mapa)) return mapasAtrezo.get(mapa);
  const poner = (modelo, pose, id, x, y, z, rot, escala = [1, 1, 1], color = null) => {
    const v = VARIANTES[modelo];
    lista.push({ modelo, variante: !v ? '' : arena && modelo !== 'sedan' ? '_arena' : v[hash(id) % v.length], pose, x, y, z, rot, escala, color });
  };
  for (const b of mapa.cajas) {
    const m = /^(sedan|camioneta|tanque|sacos|escombros|esfinge)(?:_(pie|techo|lado))?$/.exec(b.visual ?? '');
    if (!m) continue;
    const w = b.hw * 2, d = b.hd * 2, h = b.y1 - b.y0, [mw, md, mh] = MEDIDAS[m[1]];
    if (m[1] === 'sacos') {
      const n = Math.max(1, Math.round(w / mw)), paso = w / n;
      for (let i = 0; i < n; i++) {
        const u = (i + .5) * paso - w / 2;
        poner('sacos', 'pie', b.id, b.cx + b.cos * u, b.y0, b.cz - b.sin * u, b.rot + (i % 2 ? Math.PI : 0), [paso / mw, h / mh, d / md], arena ? 0xffe9c8 : null);
      }
    } else poner(m[1], m[2] ?? 'pie', b.id, b.cx, b.y0, b.cz, b.rot, m[2] === 'lado' ? [h / mw, w / mh, d / md] : [w / mw, h / mh, d / md], m[1] === 'escombros' && arena ? 0xf0d3a4 : null);
  }
  for (const [modelo, pose, x, z, rot] of AFUERA[mapa.id] ?? []) for (const s of [1, -1]) {
    poner(modelo, pose, `${modelo}${x * s}`, x * s, 0, z * s, rot + (s < 0 ? Math.PI : 0));
  }
  // Lo que botó cada bomba: montones a los dos lados de las murallas reventadas y al pie de los muros con hoyo.
  const polvo = mapa.ambiente === 'nieve' ? 0xe8eef6 : arena ? 0xf0d3a4 : null;
  const monton = (x, z, k, giro) => poner('escombros', 'pie', '', x, alturaTerreno(t, x, z) - .02, z, giro, [k, k * .9, k], polvo);
  if (mapa.id !== 'egipto') for (const b of mapa.cajas) {
    const m = /^muralla_rota_(\d)$/.exec(b.visual ?? '');
    if (!m) continue;
    const u = SILUETAS[m[1]].foco[0] * b.hw * 2;
    for (const [du, v, k] of [[-.9, .75, .58], [.95, -.8, .62], [m[1] === '3' ? 1.7 : 1.1, .7, .5], [-1.1, -.7, .46]]) monton(b.cx + b.cos * (u + du) + b.sin * v, b.cz - b.sin * (u + du) + b.cos * v, k, du * 3 + v);
  }
  if (mapa.id !== 'egipto') for (const p of crateres(mapa)) monton(p.x + p.nx * .5, p.z + p.nz * .5, .4 + p.k * .06, p.x + p.z);
  // Escombros al pie de los muros altos: chicos, pegados a la pared y lejos de puertas y pasadas.
  const azar = azarDe(mapa.id), nieve = mapa.ambiente === 'nieve', tinte = nieve ? 0xe8eef6 : arena ? 0xf0d3a4 : null;
  const l = mapa.limites, choca = mapa.cajas.filter((b) => b.colision && b.y0 < 1);
  const puertas = mapa.cajas.filter((b) => b.puerta), montones = [];
  for (const b of mapa.cajas) {
    if (montones.length >= 34) break;
    if (!b.colision || b.vida || b.puerta || b.y0 > .1 || b.y0 < -.2 || b.y1 < 1.9 || Math.max(b.hw, b.hd) < 1.4 || b.visual === 'ninguno' && b.tipo !== 'muro_bodega') continue;
    const enX = b.hw >= b.hd, largo = enX ? b.hw : b.hd, fondo = enX ? b.hd : b.hw;
    for (const s of [-1, 1]) for (let u = -largo + 1; u < largo; u += 4.5 + azar() * 4) {
      const k = .34 + azar() * .22, giro = azar() * 6.28, v = s * (fondo + k * .75), e = u + azar() * 2;
      if (azar() < .35 || e > largo - .6) continue;
      const lx = enX ? e : v, lz = enX ? v : e, x = b.cx + lx * b.cos + lz * b.sin, z = b.cz - lx * b.sin + lz * b.cos;
      if (Math.abs(x - (l.minX + l.maxX) / 2) > (l.maxX - l.minX) / 2 - .5 || Math.abs(z - (l.minZ + l.maxZ) / 2) > (l.maxZ - l.minZ) / 2 - .5) continue;
      if (choca.some((c) => c !== b && huellaToca(c, x, z, k)) || puertas.some((p) => Math.hypot(p.cx - x, p.cz - z) < 1.9)) continue;
      if (montones.some((m) => Math.hypot(m[0] - x, m[1] - z) < 3) || montones.length >= 34) continue;
      montones.push([x, z]);
      poner('escombros', 'pie', '', x, alturaTerreno(t, x, z) - .02, z, giro, [k, k * .95, k], tinte);
    }
  }
  mapasAtrezo.set(mapa, lista);
  return lista;
}

const EJE_Z = new THREE.Vector3(0, 0, 1), EJE_Y = new THREE.Vector3(0, 1, 0);
function matrizDe({ modelo, pose, x, y, z, rot, escala }) {
  const [mw, , mh] = MEDIDAS[modelo];
  const m = new THREE.Matrix4().makeRotationAxis(EJE_Y, rot).setPosition(x, y, z), paso = new THREE.Matrix4();
  if (pose === 'techo') m.multiply(paso.makeTranslation(0, mh * escala[1], 0)).multiply(paso.makeRotationAxis(EJE_Z, Math.PI));
  if (pose === 'lado') m.multiply(paso.makeTranslation(mh * escala[1] / 2, mw * escala[0] / 2, 0)).multiply(paso.makeRotationAxis(EJE_Z, Math.PI / 2));
  return m.multiply(paso.makeScale(...escala));
}

// Una sola llamada de dibujo por modelo y color, con todas sus copias.
function copias(mapa, { sombras, ligero, ahorro }) {
  const grupos = new Map(), g = new THREE.Group();
  for (const p of atrezo(mapa)) {
    const k = `${p.modelo}|${p.variante}`;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(p);
  }
  for (const [k, lista] of grupos) {
    const r = recursos.get(`${ahorro}|${k}`) ?? recursos.get(`${!ahorro}|${k}`);
    if (!r) continue;
    const m = new THREE.InstancedMesh(r.geo, r.mat, lista.length), color = new THREE.Color();
    lista.forEach((p, i) => { m.setMatrixAt(i, matrizDe(p)); if (lista.some((q) => q.color)) m.setColorAt(i, color.set(p.color ?? 0xffffff)); });
    m.castShadow = sombras && !k.startsWith('escombros'); m.receiveShadow = sombras;
    m.computeBoundingSphere();
    m.name = 'guerra:' + k;
    g.add(m);
  }
  if (ligero) g.matrixAutoUpdate = false;
  return g;
}

// ------------------------------------------------------------------ calcos (impactos, quemaduras, hollín, boquetes, alambre)
const calcos = new Map();
export function calco(tipo) {
  if (calcos.has(tipo)) return calcos.get(tipo);
  const [w, h] = { alambre: [256, 128], bomba: [768, 768], bomba_piedra: [768, 768], metralla: [512, 512], boquete: [512, 512], impactos: [512, 512] }[tipo] ?? [256, 256];
  const c = document.createElement('canvas'), x = c.getContext('2d'), azar = azarDe('calco' + tipo);
  c.width = w; c.height = h;
  const mancha = (cx, cy, r, color, a0, borde = 0) => {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(${color},${a0})`); g.addColorStop(borde || .5, `rgba(${color},${a0 * (borde ? 1 : .55)})`); g.addColorStop(1, `rgba(${color},0)`);
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
  };
  if (tipo === 'quemado') { // suelo alcanzado por una explosión: centro negro y chorros de ceniza hacia afuera
    mancha(128, 128, 120, '18,15,13', .85);
    for (let i = 0; i < 60; i++) { const a = azar() * 6.28, r = 40 + azar() * 70; mancha(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 6 + azar() * 16, azar() < .3 ? '120,112,102' : '20,17,15', .25 + azar() * .3); }
  } else if (tipo === 'hollin') { // lengua de humo que sale de una ventana hacia arriba
    for (let i = 0; i < 90; i++) { const t = azar(); mancha(128 + (azar() - .5) * (90 + t * 70), 256 - t * 230, 22 + azar() * 26, '14,12,11', .17 * (1.15 - t)); }
  } else if (tipo === 'impactos') { // ráfaga: hoyos con el revoque saltado alrededor
    for (let i = 0; i < 26; i++) {
      const a = azar() * 6.28, r = azar() ** .7 * 220, cx = 256 + Math.cos(a) * r, cy = 256 + Math.sin(a) * r * .8, k = 6 + azar() * 13;
      x.fillStyle = 'rgba(196,186,170,.75)'; x.beginPath();
      for (let j = 0; j < 9; j++) { const b = j / 9 * 6.28, q = k * (1.1 + azar() * .9); x.lineTo(cx + Math.cos(b) * q, cy + Math.sin(b) * q); }
      x.fill();
      mancha(cx + 1, cy + 1, k * .72, '16,13,11', .95, .55);
      x.strokeStyle = 'rgba(30,26,22,.4)'; x.lineWidth = 1.2;
      for (let j = 0; j < 3; j++) { const b = azar() * 6.28; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(b) * k * 2.4, cy + Math.sin(b) * k * 2.4); x.stroke(); }
    }
  } else if (tipo === 'boquete') { // impacto de proyectil: el revoque saltó en una mancha irregular y asoma la albañilería picada
    const fases = [azar() * 7, azar() * 7, azar() * 7], contorno = (r, aspero) => {
      x.beginPath();
      for (let j = 0; j < 70; j++) { const b = j / 70 * 6.283, q = r * (1 + .2 * Math.sin(b * 2 + fases[0]) + .14 * Math.sin(b * 3 + fases[1]) + .08 * Math.sin(b * 7 + fases[2]) + (azar() - .5) * aspero); x.lineTo(256 + Math.cos(b) * q, 256 + Math.sin(b) * q * .86); }
      x.closePath();
    };
    mancha(256, 256, 250, '24,20,17', .5);
    contorno(172, .09); x.fillStyle = '#a39a8c'; x.fill();
    x.save(); contorno(152, .1); x.clip();
    x.fillStyle = '#5d5248'; x.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 17; j++) for (let i = -1; i < 9; i++) {
      const luz = .5 + azar() * .5;
      x.fillStyle = `rgb(${118 * luz | 0},${82 * luz | 0},${64 * luz | 0})`; x.fillRect(i * 64 + (j % 2) * 32 + 3 + azar() * 3, j * 31 + 3, 57 - azar() * 7, 25 - azar() * 4);
    }
    for (let i = 0; i < 9; i++) mancha(256 + (azar() - .5) * 210, 256 + (azar() - .5) * 170, 20 + azar() * 40, '20,16,13', .7);
    mancha(256, 262, 105, '16,12,10', .78);
    x.restore();
    x.strokeStyle = 'rgba(28,23,19,.55)';
    for (let i = 0; i < 13; i++) { let b = azar() * 6.283, r = 150; x.lineWidth = 1 + azar() * 2; x.beginPath(); x.moveTo(256 + Math.cos(b) * r, 256 + Math.sin(b) * r * .86); for (let k = 0; k < 4; k++) { r += 12 + azar() * 14; b += (azar() - .5) * .16; x.lineTo(256 + Math.cos(b) * r, 256 + Math.sin(b) * r * .86); } x.stroke(); }
  } else if (tipo === 'metralla') { // muro frente a la explosión: chorros de hollín desde el golpe y picaduras de esquirlas
    mancha(256, 256, 235, '15,12,10', .92);
    for (let i = 0; i < 60; i++) { const b = azar() * 6.283, l = 130 + azar() * 118, w = 7 + azar() * 13; for (let r = 60; r < l; r += 9) mancha(256 + Math.cos(b) * r, 256 + Math.sin(b) * r, w * (1.15 - r / l * .8), '14,11,9', .2); }
    for (let i = 0; i < 190; i++) {
      const b = azar() * 6.283, r = 80 + azar() ** .8 * 165, k = .7 + azar() ** 4 * 5, cx = 256 + Math.cos(b) * r, cy = 256 + Math.sin(b) * r;
      x.fillStyle = 'rgba(150,132,114,.5)'; x.beginPath();
      for (let j = 0; j < 8; j++) { const a = j / 8 * 6.283, q = k * (1.1 + azar() * 1.3); x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); }
      x.fill(); mancha(cx, cy, k * 1.1, '30,23,18', .75, .4);
    }
  } else if (/^bomba/.test(tipo)) { // impacto de bomba: hollín en estrella, estuco volado, ladrillos partidos y el hoyo negro al centro
    const piedra = tipo === 'bomba_piedra', [an, al, R, G, B] = piedra ? [92, 44, 176, 136, 88] : [60, 25, 142, 92, 70]; // sillares de arenisca o ladrillos
    const f = [azar() * 7, azar() * 7, azar() * 7], borde = (r, aspero) => {
      x.beginPath();
      for (let j = 0; j < 110; j++) { const b = j / 110 * 6.283, q = r * (1 + .13 * Math.sin(b * 2 + f[0]) + .11 * Math.sin(b * 3 + f[1]) + .07 * Math.sin(b * 8 + f[2]) + (azar() - .5) * aspero); x.lineTo(384 + Math.cos(b) * q, 384 + Math.sin(b) * q); }
      x.closePath();
    };
    mancha(384, 384, 380, '17,14,12', .86);
    for (let i = 0; i < 34; i++) { const b = azar() * 6.283, l = 250 + azar() * 120; for (let r = 150; r < l; r += 13) mancha(384 + Math.cos(b) * r, 384 + Math.sin(b) * r, 9 + (l - r) * .09, '15,12,10', .3); }
    borde(214, .1); x.fillStyle = piedra ? '#b08a58' : '#8f867a'; x.fill();
    x.save(); borde(200, .12); x.clip();
    x.fillStyle = '#463c34'; x.fillRect(0, 0, 768, 768);
    for (let j = 0; j < 768 / al; j++) for (let i = -1; i < 14; i++) {
      const px = i * an + (j % 2) * an / 2, py = j * al, r = Math.hypot(px + 28 - 384, py + 12 - 384) / 200, luz = (.32 + azar() * .4) * (.45 + Math.min(1, r) * .75);
      x.fillStyle = `rgb(${R * luz | 0},${G * luz | 0},${B * luz | 0})`; x.fillRect(px + 2 + azar() * 3, py + 2, an - 6 - azar() * 6, al - 5 - azar() * 3);
      x.fillStyle = `rgba(255,225,190,${.1 * luz})`; x.fillRect(px + 3, py + 2, an - 10, 2);
    }
    x.restore();
    // El hoyo: ladrillos partidos en escalera alrededor, sombra arriba y el borde de abajo con luz.
    x.save(); borde(128, .3); x.clip();
    const g = x.createLinearGradient(0, 250, 0, 520); g.addColorStop(0, '#060505'); g.addColorStop(.7, '#15110e'); g.addColorStop(1, '#3a2f27');
    x.fillStyle = g; x.fillRect(0, 0, 768, 768);
    for (let i = 0; i < 26; i++) { const luz = .35 + azar() * .5; x.fillStyle = `rgb(${96 * luz | 0},${72 * luz | 0},${58 * luz | 0})`; x.save(); x.translate(384 + (azar() - .5) * 220, 474 + azar() * 46); x.rotate(azar() * 3); x.fillRect(-20, -9, 24 + azar() * 22, 13 + azar() * 9); x.restore(); }
    x.restore();
    mancha(384, 330, 150, '6,5,4', .6);
    x.strokeStyle = 'rgba(16,13,11,.75)';
    for (let i = 0; i < 17; i++) { let b = azar() * 6.283, r = 196; x.lineWidth = 1.5 + azar() * 3; x.beginPath(); x.moveTo(384 + Math.cos(b) * r, 384 + Math.sin(b) * r); for (let k = 0; k < 6; k++) { r += 14 + azar() * 16; b += (azar() - .5) * .16; x.lineTo(384 + Math.cos(b) * r, 384 + Math.sin(b) * r); } x.stroke(); }
  } else if (tipo === 'alambre') { // rollo de púas visto de lado: aros traslapados con puntas
    x.strokeStyle = '#6d655c'; x.lineWidth = 2.6;
    for (let i = -1; i < 9; i++) { x.beginPath(); x.ellipse(i * 32 + 16, 64, 30, 56, .12, 0, 7); x.stroke(); }
    x.lineWidth = 2; x.strokeStyle = '#8b8176';
    for (let i = 0; i < 90; i++) { const j = Math.floor(azar() * 8), a = azar() * 6.28, cx = j * 32 + 16 + Math.cos(a) * 30, cy = 64 + Math.sin(a) * 56; x.beginPath(); x.moveTo(cx - 4, cy - 4); x.lineTo(cx + 4, cy + 4); x.moveTo(cx + 4, cy - 4); x.lineTo(cx - 4, cy + 4); x.stroke(); }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const alambre = tipo === 'alambre';
  if (alambre) map.wrapS = THREE.RepeatWrapping;
  const mat = new THREE.MeshStandardMaterial({ map, roughness: .95, ...(alambre ? { alphaTest: .35, side: THREE.DoubleSide, metalness: .4, roughness: .6 }
    : { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) });
  mat.userData.pintura = true; // no proyecta sombra
  calcos.set(tipo, mat);
  return mat;
}
const PLANO = new THREE.PlaneGeometry(1, 1);

// Quemadura en el suelo que sigue las lomas.
function quemadura(g, t, x, z, radio, giro, alza = .022) {
  const n = t ? 7 : 1, geo = new THREE.PlaneGeometry(radio * 2, radio * 2, n, n).rotateX(-Math.PI / 2).rotateY(giro), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, alturaTerreno(t, x + p.getX(i), z + p.getZ(i)) + alza);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, calco('quemado'));
  m.position.set(x, 0, z);
  g.add(m);
}

// Fondo de las trincheras: barro pisado y pasarela de tablas (en las rampas, solo barro).
function pisoZanjas(g, zanjas, t) {
  const { barro, tabla } = materialesObra(), azar = azarDe('zanja');
  for (const z of zanjas) {
    const geo = new THREE.PlaneGeometry(z.w - .06, z.d - .06, Math.round(z.w * 2), Math.round(z.d * 2)).rotateX(-Math.PI / 2), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, alturaTerreno(t, z.x + p.getX(i) * .99, z.z + p.getZ(i) * .99) + .015);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, barro);
    m.position.set(z.x, 0, z.z); g.add(m);
    if (z.rampa) continue;
    const enX = z.w >= z.d, largo = Math.max(z.w, z.d), y = alturaTerreno(t, z.x, z.z);
    for (const s of [-1, 1]) bloque(g, tabla, enX ? largo - .3 : .08, .05, enX ? .08 : largo - .3, z.x + (enX ? 0 : s * .42), y + .035, z.z + (enX ? s * .42 : 0));
    for (let u = -largo / 2 + .3; u < largo / 2 - .2; u += .27) if (azar() > .07) bloque(g, tabla, enX ? .17 : 1.05, .035, enX ? 1.05 : .17, z.x + (enX ? u : 0), y + .075, z.z + (enX ? 0 : u), [0, (azar() - .5) * .09, 0]);
  }
}

// ------------------------------------------------------------------ edificios en ruinas (fuera del área de juego)
const obras = new WeakMap();
function materialesObra() {
  const q = calidadActual();
  if (obras.has(q)) return obras.get(q);
  // Parte con el dibujo generado (el sombreador ya nace con textura) y la foto lo reemplaza al llegar.
  const mate = (color, escala, foto, opciones) => {
    const m = conFoto(material({ ladrillo: 'bloques', madera: 'madera', tierra: 'tierra' }[foto === 'red_brick_03' ? 'ladrillo' : foto] ?? 'hormigon', { color, rugosidad: .95, normal: 1.1 }).clone(), foto, opciones);
    m.userData.uvMundo = escala;
    return m;
  };
  const obra = {
    ladrillo: mate(0x8a6a58, 1.28, 'red_brick_03', { carpeta: 'barrios', tinte: 0x9d8c7c, luz: .95 }),
    partido: mate(0xb08a72, 1.28, 'red_brick_03', { carpeta: 'barrios', tinte: 0xf0d2bc, luz: 1.35 }), // ladrillo recién quebrado
    hormigon: mate(0x86817a, 2.6, 'hormigon', { tinte: 0xa39d94, luz: 1 }),
    estuco: mate(0x9a8c78, 2.5, 'estuco', { tinte: 0xb3a48c, luz: 1 }),
    arenisca: mate(0xb59a72, 2.4, 'sandstone_blocks_05', { carpeta: 'barrios', tinte: 0xe6c99b, luz: 1.1 }),
    barro: mate(0x6d5a45, 3, 'tierra', { tinte: 0xa08b74, luz: .95 }), tabla: mate(0x8d7458, 1.4, 'madera', { tinte: 0xc0a688, luz: 1 }),
    oscuro: new THREE.MeshStandardMaterial({ color: 0x14110f, roughness: 1 }),
    acero: new THREE.MeshStandardMaterial({ color: 0x5a4034, roughness: .8, metalness: .4 }),
  };
  // Las ruinas quedan fuera del área de juego: sin sombra propia no dejan la calle a oscuras (y cuestan menos).
  for (const m of [obra.ladrillo, obra.hormigon, obra.estuco, obra.arenisca]) m.userData.pintura = true;
  obras.set(q, obra);
  return obra;
}

const cubo = new THREE.BoxGeometry(1, 1, 1);
const bloque = (g, mat, w, h, d, x, y, z, rot = null) => {
  const m = new THREE.Mesh(cubo, mat);
  m.scale.set(w, h, d); m.position.set(x, y, z);
  if (rot) m.rotation.set(...rot);
  g.add(m);
  return m;
};

// Esqueleto de un edificio bombardeado: pisos, pilares y paños de muro con sus ventanas vacías; cada columna de vanos llega
// hasta un alto distinto y arriba queda la línea quebrada de los muros caídos.
export function ruina(raiz, x, z, w, h, d, giro, semilla, tipo = 'ladrillo') {
  const M = materialesObra(), muro = M[tipo], azar = azarDe(semilla), g = new THREE.Group();
  g.position.set(x, 0, z); g.rotation.y = giro; raiz.add(g);
  const PISO = 3.1, pisos = Math.max(1, Math.round(h / PISO));
  const alturas = new Map(); // piso más alto que sigue en pie, por esquina: cae hacia un lado
  const cae = azar() * 6.28, queda = (px, pz) => {
    const lado = (px / w * Math.cos(cae) + pz / d * Math.sin(cae)) * 1.5;
    const k = `${px.toFixed(1)}|${pz.toFixed(1)}`;
    if (!alturas.has(k)) alturas.set(k, pisos * Math.max(.3, Math.min(1, .82 + lado + (azar() - .5) * .3)));
    return alturas.get(k);
  };
  for (const [largo, fijo, enX] of [[w, d / 2, true], [w, -d / 2, true], [d, w / 2, false], [d, -w / 2, false]]) {
    const vanos = Math.max(2, Math.round(largo / 3)), paso = largo / vanos;
    for (let i = 0; i < vanos; i++) {
      const u = (i + .5) * paso - largo / 2, tope = queda(enX ? u : fijo, enX ? fijo : u);
      const parte = (mat, an, al, gr, du, y, rot) => bloque(g, mat, enX ? an : gr, al, enX ? gr : an, enX ? u + du : fijo, y, enX ? fijo : u + du, rot);
      for (let k = 0; k < Math.ceil(tope); k++) {
        const y = k * PISO, entero = tope - k >= 1, alto = entero ? PISO : PISO * (tope - k);
        const pilar = paso * .26;
        for (const s of [-1, 1]) parte(muro, pilar, entero ? alto : alto * (.6 + azar() * .7), .34, s * (paso - pilar) / 2, y + alto / 2 * (entero ? 1 : 1));
        if (alto > 1) parte(muro, paso - pilar * 2, 1, .32, 0, y + .5);
        if (entero && azar() > .12) parte(muro, paso - pilar * 2, .55, .32, 0, y + PISO - .27);
        if (entero && azar() < .4) { const m = new THREE.Mesh(PLANO, calco('hollin')); m.scale.set(paso, PISO * .9, 1); const f = Math.sign(fijo) * .19 + fijo; m.position.set(enX ? u : f, y + PISO * 1.15, enX ? f : u); m.rotation.y = enX ? (fijo > 0 ? 0 : Math.PI) : Math.sign(fijo) * Math.PI / 2; if (tope - k > 1.6) g.add(m); }
        if (!entero && azar() < .7) for (let q = 0; q < 2; q++) parte(M.acero, .035, .8 + azar(), .035, (azar() - .5) * paso, y + alto + .3, [(azar() - .5) * .7, 0, (azar() - .5) * .7]);
      }
    }
  }
  // Losas de cada piso, más cortas hacia el lado que se cayó, y el interior en penumbra.
  for (let k = 1; k <= pisos; k++) {
    const q = Math.max(.2, 1 - (k / pisos) ** 2 * .55);
    bloque(g, M.hormigon, w * q, .24, d * (k > pisos * .7 ? .55 : .98), -Math.cos(cae) * w * (1 - q) / 2, k * PISO - .12, -Math.sin(cae) * d * .1);
  }
  bloque(g, M.oscuro, w * .5, Math.min(h * .55, PISO * pisos * .6), d * .4, 0, h * .25, 0);
  return g;
}

// ------------------------------------------------------------------ murallas reventadas por bombas
// Núcleo de ladrillo (o sillares) que quedó dentado, y el estuco, que saltó más lejos y deja ver el muro por dentro.
const OBRA_MURALLA = { egipto: ['arenisca', null, .32], el_cairo: ['barro', 'arenisca', .2], dubai: ['ladrillo', 'arenisca', .16], napoles: ['ladrillo', 'estuco', .16], calle_volcada: ['ladrillo', 'estuco', .16],
  cerro_portuario: ['ladrillo', 'estuco', .16], entre_dos_casas: ['ladrillo', 'estuco', .16], sidney: ['ladrillo', 'estuco', .16] };
function murallaRota(raiz, b, mapa) {
  const M = materialesObra(), [nucleo, piel, hilada] = OBRA_MURALLA[mapa.id] ?? ['ladrillo', 'hormigon', .16];
  const s = SILUETAS[b.visual.at(-1)], w = b.hw * 2, d = b.hd * 2, h = b.y1 - b.y0, azar = azarDe(b.id.replace(/_b$/, '') + mapa.id), g = new THREE.Group();
  g.position.set(b.cx, b.y0, b.cz); g.rotation.y = b.rot; raiz.add(g);
  const cajas = [], filas = Math.round(h / hilada), hf = h / filas, paso = .04;
  const ladrillo = (x0, x1, y, fondo) => cajas.push(new THREE.BoxGeometry(x1 - x0, hf + .002, fondo).translate((x0 + x1) / 2, y, 0));
  for (let j = 0; j < filas; j++) {
    let ini = null;
    for (let u = -.5; u <= .5 + paso; u += paso / w) {
      const lleno = u < .5 && enMuralla(s, u, (j + .5) / filas);
      if (lleno && ini === null) ini = u;
      if (lleno || ini === null) continue;
      // Cada punta partida sobresale o falta medio ladrillo.
      const a = ini <= -.499 ? -w / 2 + (j % 2) * hilada * .5 + azar() * .06 : ini * w + (azar() - .5) * hilada * 1.1, z = u >= .5 ? w / 2 - (j % 2 ? 0 : hilada * .5) - azar() * .06 : u * w + (azar() - .5) * hilada * 1.1;
      if (z - a > .1) ladrillo(a, z, (j + .5) * hf, d - .03 + azar() * .03);
      ini = null;
    }
  }
  g.add(new THREE.Mesh(mergeGeometries(cajas), M[nucleo === 'ladrillo' ? 'partido' : nucleo]));
  const [fu, fv] = [s.foco[0] * w, s.foco[1] * h];
  // Estuco: el mismo contorno, comido hacia afuera del golpe.
  const comer = (pol, esHueco, min, max) => {
    const m = pol.map(([u, v]) => [u * w, v * h]), salida = [];
    m.forEach(([x0, y0], i) => {
      const [x1, y1] = m[(i + 1) % m.length], n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / .17));
      for (let k = 0; k < n; k++) {
        const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n, lado = Math.abs(x) > w / 2 - 1e-6, piso = y < 1e-6, e = min + azar() * (max - min);
        if (!esHueco && lado) { salida.push([x - Math.sign(x) * (.05 + azar() * .22), Math.max(0, y - (y > 1e-6 && (k === 0 && Math.abs(x1) < w / 2 - 1e-6 || i === m.length - 1) ? e : 0))]); continue; }
        const r = Math.hypot(x - fu, y - fv) || 1, ax = x + (x - fu) / r * e, ay = y + (y - fv) / r * e;
        if (esHueco) salida.push([ax, ay]);
        else if (piso) salida.push([x + (s.trozos.length > 1 ? Math.sign(x) * e : 0), 0]);
        else if (dentroMetros(pol, ax, ay, w, h)) salida.push([ax, Math.max(.02, ay)]);
        else salida.push([x, Math.max(.02, y - e * .8)]);
      }
    });
    return salida;
  };
  const forma = (pol, hoyo) => { const f = new THREE.Shape(pol.map((p) => new THREE.Vector2(...p))); if (hoyo) f.holes.push(new THREE.Path(hoyo.map((p) => new THREE.Vector2(...p)))); return f; };
  const hollin = (f, z, tizne = 'metralla') => {
    const geo = new THREE.ShapeGeometry(f), p = geo.attributes.position, uv = geo.attributes.uv, R = 2.1;
    for (let i = 0; i < p.count; i++) uv.setXY(i, .5 + (p.getX(i) - fu) / R / 2, .5 + (p.getY(i) - fv) / R / 2);
    g.add(new THREE.Mesh(geo, calco(tizne)).translateZ(z));
    const atras = geo.clone(), q = atras.index.array; // la otra cara mira al revés
    for (let i = 0; i < q.length; i += 3) [q[i], q[i + 1]] = [q[i + 1], q[i]];
    for (let i = 0; i < atras.attributes.normal.count; i++) atras.attributes.normal.setZ(i, -1);
    g.add(new THREE.Mesh(atras, calco(tizne)).translateZ(-z));
  };
  for (const t of s.trozos) {
    const crudo = (p) => p?.map(([u, v]) => [u * w, v * h]);
    if (!piel) { hollin(forma(crudo(t), crudo(s.hueco)), d / 2 + .008); continue; }
    const f = forma(comer(t, false, .06, .3), s.hueco && comer(s.hueco, true, .07, .24)), geo = new THREE.ExtrudeGeometry(f, { depth: .03, bevelEnabled: false });
    g.add(new THREE.Mesh(geo, M[piel]).translateZ(d / 2), new THREE.Mesh(geo, M[piel]).translateZ(-d / 2 - .03));
    hollin(f, d / 2 + .036);
  }
  // Fierros doblados que quedaron asomados y ladrillos sueltos en el suelo.
  const orilla = s.hueco ?? [...s.trozos[0].slice(2, 6), ...s.trozos[1].slice(2, 6)];
  if (nucleo !== 'arenisca') for (let i = 0; i < 7; i++) {
    const [u, v] = orilla[Math.floor(azar() * orilla.length)], largo = .25 + azar() * .4, haciaU = Math.sign(fu - u * w) || 1;
    bloque(g, M.acero, .022, largo, .022, u * w + haciaU * largo * .25, v * h + (azar() - .5) * .1, (azar() - .5) * d * .7, [(azar() - .5) * 1.6, 0, -haciaU * (1.1 + azar() * .6)]);
  }
  if (nucleo === 'arenisca') for (const v of [.8, -.8]) sillares(raiz, mapa, b.cx + b.cos * fu + b.sin * v, b.cz - b.sin * fu + b.cos * v, azar);
  const t = mapa.cajas.terreno;
  for (let i = 0; i < 26; i++) {
    const u = fu + (azar() + azar() - 1) * 2.4, v = (azar() < .5 ? -1 : 1) * (.3 + azar() * 1.5), k = .7 + azar() * .7;
    const x = b.cx + b.cos * u + b.sin * v, z = b.cz - b.sin * u + b.cos * v;
    bloque(g, M[azar() < .25 && piel ? piel : nucleo === 'ladrillo' ? 'partido' : nucleo], .22 * k, .1 * k, .13 * k, u, alturaTerreno(t, x, z) - b.y0 + .04, v, [azar() * .6, azar() * 6, azar() * .6]);
  }
}
const dentroMetros = (pol, x, y, w, h) => dentroDe(pol, x / w, y / h);

// Bloques de arenisca caídos (en Egipto no hay ladrillo rojo que botar).
function sillares(g, mapa, cx, cz, azar) {
  for (let i = 0; i < 11; i++) {
    const a = azar() * 6.283, r = azar() * .85, k = .5 + azar() ** 2 * 1.3, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    bloque(g, materialesObra().arenisca, .34 * k, .2 * k, .24 * k, x, alturaTerreno(mapa.cajas.terreno, x, z) + .07 * k + (r < .35 ? .1 : 0), z, [azar() * .8, azar() * 6, azar() * .8]);
  }
}

// Muro que aguantó la bomba: el hoyo dibujado y, encima, ladrillos partidos y fierros que sobresalen del borde.
function hoyoDeBomba(g, p, mapa, i) {
  const M = materialesObra(), azar = azarDe('hoyo' + mapa.id + i), a = new THREE.Group(), [nucleo] = OBRA_MURALLA[mapa.id] ?? ['ladrillo'];
  a.position.set(p.x, p.y, p.z); a.rotation.y = Math.atan2(p.nx, p.nz); g.add(a);
  const m = new THREE.Mesh(PLANO, calco(nucleo === 'arenisca' ? 'bomba_piedra' : 'bomba'));
  m.scale.set(p.k, p.k, 1); m.rotation.z = (azar() - .5) * .25; m.position.z = .004; a.add(m);
  const r = p.k * .19;
  for (let j = 0; j < 15; j++) {
    const b = azar() * 6.283, q = r * (.92 + azar() * .4), k = .7 + azar() * .6;
    bloque(a, M[nucleo === 'ladrillo' ? 'partido' : nucleo], .2 * k, .085 * k, .1, Math.cos(b) * q, Math.sin(b) * q, .01 + azar() * .03, [(azar() - .5) * .5, (azar() - .5) * .7, (azar() - .5) * .5]);
  }
  if (nucleo === 'arenisca') return sillares(g, mapa, p.x + p.nx * .7, p.z + p.nz * .7, azar);
  for (let j = 0; j < 5; j++) { const b = azar() * 6.283, largo = .3 + azar() * .35; bloque(a, M.acero, .02, largo, .02, Math.cos(b) * r * .8, Math.sin(b) * r * .8, .08, [(azar() - .5) * 1.2, 0, b + Math.PI / 2 + (azar() - .5)]); }
}

// ------------------------------------------------------------------ todo junto
const URBANOS = { calle_volcada: 'ladrillo', torre_de_agua: 'hormigon', entre_dos_casas: 'estuco', patio_ferroviario: 'hormigon', muelle_de_vidrio: 'hormigon', cerro_portuario: 'ladrillo',
  napoles: 'estuco', sidney: 'ladrillo', dubai: 'arenisca', el_cairo: 'arenisca', central_invernal: 'hormigon' };

// Adorno fijo: se funde por material con el resto del mapa.
export function decoracionGuerra(mapa) {
  const g = new THREE.Group(), azar = azarDe('guerra' + mapa.id), l = mapa.limites, t = mapa.cajas.terreno;
  const cx = (l.minX + l.maxX) / 2, cz = (l.minZ + l.maxZ) / 2, mx = (l.maxX - l.minX) / 2, mz = (l.maxZ - l.minZ) / 2;
  const barrio = !!mapa.estiloBarrio || mapa.id === 'cerro_portuario', alza = barrio ? .05 : .022;
  g.userData.base = 0;
  const choca = mapa.cajas.filter((b) => b.colision && b.y0 < 1.5);
  const libre = (x, z, r) => !choca.some((b) => Math.abs(b.cx - x) < 40 && huellaToca(b, x, z, r));
  // Erizos antitanque.
  for (const b of mapa.cajas) if (b.visual === 'erizo') {
    const e = new THREE.Group(), M = materialesObra();
    e.position.set(b.cx, b.y0, b.cz); e.rotation.y = b.rot; g.add(e);
    for (const [rx, ry, rz] of [[.62, 0, .78], [.62, 2.09, .78], [.62, 4.19, .78]]) {
      const v = new THREE.Group(); v.position.y = .56; v.rotation.set(rx, ry, rz, 'YXZ'); e.add(v);
      bloque(v, M.acero, .15, 1.55, .025, 0, 0, .065); bloque(v, M.acero, .15, 1.55, .025, 0, 0, -.065); bloque(v, M.acero, .025, 1.55, .12, 0, 0, 0);
    }
  }
  for (const b of mapa.cajas) if (/^muralla_rota/.test(b.visual ?? '')) { murallaRota(g, b, mapa); quemadura(g, t, b.cx, b.cz, 2.6, b.rot, alza); }
  const bombas = crateres(mapa);
  bombas.forEach((p, i) => hoyoDeBomba(g, p, mapa, i));
  if (mapa.relieve?.zanjas) pisoZanjas(g, mapa.relieve.zanjas, t);
  // Quemaduras de explosiones, iguales para los dos bandos, y bajo cada auto.
  let puestas = 0;
  for (let i = 0; i < 60 && puestas < 6; i++) {
    const x = (azar() * 2 - 1) * (mx - 3), z = (azar() * 2 - 1) * (mz - 3), r = 1 + azar() * 1.5;
    if (!libre(cx + x, cz + z, .9) || !libre(cx - x, cz - z, .9)) continue;
    if (alturaTerreno(t, x, z) < 0) continue;
    for (const s of [1, -1]) quemadura(g, t, cx + x * s, cz + z * s, r, azar() * 6, alza);
    puestas++;
  }
  for (const p of atrezo(mapa)) if (/sedan|camioneta|tanque/.test(p.modelo) && p.y < .1) quemadura(g, t, p.x, p.z, p.modelo === 'tanque' ? 4.6 : 3.2, p.rot, alza);
  // Impactos y boquetes en los muros que miran al área de juego.
  let rafagas = 0;
  const tope = barrio ? 170 : 110;
  const pegar = (tipo, x, y, z, nx, nz, ancho, alto) => {
    const m = new THREE.Mesh(PLANO, calco(tipo));
    m.position.set(x, y, z); m.rotation.y = Math.atan2(nx, nz); m.scale.set(ancho, alto, 1);
    g.add(m); rafagas++;
  };
  for (const b of mapa.cajas) {
    const alto = b.y1 - b.y0, liso = !b.visual || /muro|muralla|fachada|barrio_|estructura|nave|bloque/.test(b.visual) || b.tipo === 'muro';
    if (!liso || b.colision === false || b.vida || b.puerta || b.y0 < -.2 || b.visual === 'ninguno' || barrio && /^limite|costa/.test(b.id + b.visual)) continue;
    // Dinteles: el humo del incendio salió por la ventana o la puerta de abajo.
    const dintel = b.y0 > 1.8 && b.y0 < 3.2 && alto > .5 && b.tipo === 'muro';
    if (!dintel && (b.y0 > .1 || alto < 1.7 || Math.max(b.hw, b.hd) < (barrio ? .45 : 1))) continue;
    const urbana = separaMuro(b, barrio);
    for (const [largo, fondo, enX] of [[b.hw, b.hd, true], [b.hd, b.hw, false]]) for (const s of [-1, 1]) {
      if (largo < (barrio ? .45 : 1)) continue;
      if (dintel) {
        const v = s * (fondo + urbana), lx = enX ? 0 : v, lz = enX ? v : 0, nx = enX ? s * b.sin : s * b.cos, nz = enX ? s * b.cos : -s * b.sin, k = Math.min(alto, 1.7);
        if (azar() < .5 && rafagas < tope) pegar('hollin', b.cx + lx * b.cos + lz * b.sin, b.y0 + k / 2, b.cz - lx * b.sin + lz * b.cos, nx, nz, largo * 2 + .5, k);
        continue;
      }
      for (let u = largo < 1.3 ? (azar() < .4 ? 0 : 99) : -largo + 1.2 + azar() * 3; u < largo - .3; u += 3.5 + azar() * 5) {
        if (rafagas >= tope) break;
        const v = s * (fondo + urbana), lx = enX ? u : v, lz = enX ? v : u, x = b.cx + lx * b.cos + lz * b.sin, z = b.cz - lx * b.sin + lz * b.cos;
        const nx = enX ? s * b.sin : s * b.cos, nz = enX ? s * b.cos : -s * b.sin;
        if (Math.abs(x + nx * .4 - cx) > mx || Math.abs(z + nz * .4 - cz) > mz || !libre(x + nx * .45, z + nz * .45, .2)) continue;
        if (bombas.some((p) => Math.hypot(p.x - x, p.z - z) < p.k * .5 + .6)) continue;
        const boquete = alto > 2.2 && azar() < .3, k = Math.min(1.7, alto * .75) * (boquete ? .62 + azar() * .3 : .6 + azar() * .4), ancho = Math.min(k, (largo - Math.abs(u)) * 2);
        pegar(boquete ? 'boquete' : 'impactos', x, b.y0 + k / 2 + .1 + azar() * Math.max(0, Math.min(alto, 3) - k - .15), z, nx, nz, ancho, boquete ? ancho : k);
      }
    }
  }
  // Alambre de púas sobre los muros bajos del perímetro.
  for (const b of mapa.cajas) {
    if (!/^borde_/.test(b.id) || b.y1 > 3.4 || b.colision === false) continue;
    const enX = b.hw >= b.hd, largo = (enX ? b.hw : b.hd) * 2;
    for (const s of [-1, 1]) {
      const geo = new THREE.PlaneGeometry(largo, .62), uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * Math.round(largo / 1.24));
      const m = new THREE.Mesh(geo.rotateX(s * .55), calco('alambre'));
      m.position.set(b.cx, b.y1 + .24, b.cz); m.rotation.y = b.rot + (enX ? 0 : Math.PI / 2);
      g.add(m);
    }
    for (let u = -largo / 2 + 1; u < largo / 2; u += 4) bloque(g, materialesObra().acero, .05, .85, .05, b.cx + (enX ? u : 0), b.y1 + .3, b.cz + (enX ? 0 : u), [enX ? .3 : 0, 0, enX ? 0 : .3]);
  }
  // Barrio destruido alrededor.
  const tipo = URBANOS[mapa.id];
  if (tipo) {
    const lejos = mapa.estiloBarrio ? 9 : 13;
    const sitios = mapa.id === 'calle_volcada' ? [[23.4, -19, 1], [24, -5.5, 2, 18], [23.6, 8, 3], [24.5, 21, 6, 15], [-8, 36, 4, 12], [5, 37, 5, 17]] : [[mx + lejos, -mz * .55, 1], [mx + lejos + 5, mz * .4, 2], [-mx * .3, mz + lejos + 3, 3], [mx * .7, mz + lejos + 8, 4], [-mx - lejos - 12, mz * .95, 5]];
    for (const [x, z, n, alto] of sitios) for (const s of [1, -1]) {
      ruina(g, cx + x * s, cz + z * s, 9 + (n * 37 % 5), alto ?? 8 + (n * 53 % 11), 8 + (n * 29 % 4), (n * .37 % .4 - .2) + (s < 0 ? Math.PI : 0), `${mapa.id}${n}`, n % 3 ? tipo : 'hormigon');
    }
  }
  return g;
}

// ------------------------------------------------------------------ humo y fuego: un solo dibujo para todas las columnas
const VERTICE = `
attribute vec4 lugar; attribute vec4 datos; attribute float fase; uniform float tiempo; varying vec2 vUv; varying float vVida; varying vec3 vTono; varying float vLejos; varying float vFuego;
void main() {
  float fuego = datos.z, t = fract( tiempo * ( fuego > .5 ? .55 + fase * .3 : 2.2 / lugar.w ) + datos.w + fase * ( fuego > .5 ? 7.13 : .04 ) );
  float alto = lugar.w, radio = datos.x * ( fuego > .5 ? 1. - .72 * t : .55 + 1.75 * t );
  vec3 centro = lugar.xyz;
  centro.y += alto * ( fuego > .5 ? t : pow( t, .82 ) );
  if ( fuego < .5 ) centro.xz += vec2( .34, .13 ) * alto * pow( t, 1.5 ) + vec2( sin( fase * 41. + t * 5. ), cos( fase * 29. + t * 4. ) ) * radio * .38;
  else centro.xz += vec2( sin( fase * 57. ), cos( fase * 91. ) ) * datos.x * .55 * ( 1. - t );
  vec4 mv = viewMatrix * vec4( centro, 1. );
  float giro = fase * 6.283 + t * ( fase > .5 ? 1.1 : -1.1 ) * ( fuego > .5 ? .3 : 1. ), c = cos( giro ), s = sin( giro );
  mv.xy += mat2( c, s, -s, c ) * position.xy * radio * 2. * ( fuego > .5 ? vec2( .8, 1.25 ) : vec2( 1. ) );
  vUv = uv; vVida = t; vFuego = fuego; vLejos = -mv.z; vTono = vec3( datos.y * ( .75 + .5 * fract( fase * 13.7 ) ) );
  gl_Position = projectionMatrix * mv;
}`;
const FRAGMENTO = `
uniform sampler2D nube; uniform vec3 luz; uniform vec3 bruma; uniform float brumaLejos; varying vec2 vUv; varying float vVida; varying vec3 vTono; varying float vLejos; varying float vFuego;
void main() {
  float n = texture2D( nube, vUv ).a; vec3 color; float a;
  if ( vFuego > .5 ) {
    a = smoothstep( .18 + vVida * .45, .75, n ) * ( 1. - smoothstep( .6, 1., vVida ) );
    color = mix( vec3( 1.5, .62, .12 ), vec3( .8, .13, .015 ), smoothstep( 0., .7, vVida ) ) * a * .8; a *= .55;
  } else {
    a = n * smoothstep( 0., .07, vVida ) * ( 1. - smoothstep( .4, 1., vVida ) ) * .5;
    color = vTono * luz * ( .7 + .55 * vUv.y + .35 * vVida ) + vec3( .9, .3, .06 ) * ( 1. - smoothstep( 0., .1, vVida ) );
    color = mix( color, bruma, min( .6, smoothstep( brumaLejos * .3, brumaLejos * 1.8, vLejos ) ) ) * a;
  }
  if ( a < .004 ) discard;
  gl_FragColor = vec4( color, a );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

let texturaNube = null;
function nube() {
  if (texturaNube) return texturaNube;
  const n = 128, c = document.createElement('canvas'), x = c.getContext('2d'), azar = azarDe('nube');
  c.width = c.height = n;
  for (let i = 0; i < 130; i++) {
    const a = azar() * 6.283, r = azar() ** .8 * 36, k = 8 + azar() * 17, px = 64 + Math.cos(a) * r, py = 64 + Math.sin(a) * r;
    const g = x.createRadialGradient(px, py, 0, px, py, k);
    g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, n, n);
  }
  return (texturaNube = new THREE.CanvasTexture(c));
}

// Columnas [x, y, z, alto, radio, tono] y llamas [x, y, z, alto, radio]. Las del horizonte rodean el mapa; las cercanas salen
// de los autos quemados: nacen sobre el techo para no tapar a nadie.
function columnas(mapa) {
  if (INTERIOR.has(mapa.id)) return { humo: [], fuego: [] };
  const azar = azarDe('humo' + mapa.id), l = mapa.limites, humo = [], fuego = [];
  const cx = (l.minX + l.maxX) / 2, cz = (l.minZ + l.maxZ) / 2, r0 = Math.hypot(l.maxX - cx, l.maxZ - cz);
  for (let i = 0; i < 4; i++) {
    const a = .35 + i * .8 + azar() * .35, r = mapa.estiloBarrio ? r0 + 3 + (i % 2) * 14 : r0 + 14 + (i % 2) * 38 + azar() * 22, alto = 34 + azar() * 30;
    for (const s of [1, -1]) {
      const x = cx + Math.cos(a) * r * s, z = cz + Math.sin(a) * r * s;
      humo.push([x, 0, z, alto, 3.4 + azar() * 2.4, .09 + azar() * .1]);
      fuego.push([x, .3, z, 4.5, 2.6]);
    }
  }
  const autos = atrezo(mapa).filter((p) => /sedan|camioneta|tanque/.test(p.modelo));
  autos.forEach((p, i) => {
    if (i % 3 === 2) return;
    const adentro = Math.abs(p.x - cx) < l.maxX - cx && Math.abs(p.z - cz) < l.maxZ - cz, alto = p.modelo === 'tanque' ? 2.3 : p.pose === 'lado' ? 1.8 : p.pose === 'techo' ? 1.3 : 1;
    const z = p.pose === 'pie' && p.modelo !== 'tanque' ? -1.5 : 0, x = p.x + Math.sin(p.rot) * z, zz = p.z + Math.cos(p.rot) * z;
    if (i < 6) fuego.push([x, alto - .15, zz, .8, .32]);
    humo.push(adentro ? [x, 2.5, zz, 9, .55, .16] : [x, alto, zz, 16, 1.1, .12]);
  });
  return { humo, fuego };
}

function humoYFuego(mapa, ligero, niebla) {
  const { humo, fuego } = columnas(mapa);
  if (!humo.length) return null;
  const nH = ligero ? 14 : 26, nF = ligero ? 5 : 9, lugar = [], datos = [], fases = [];
  for (const [lista, n, tipo] of [[humo, nH, 0], [fuego, nF, 1]]) lista.forEach(([x, y, z, alto, radio, tono = 1], i) => {
    for (let k = 0; k < n; k++) { lugar.push(x, y, z, alto); datos.push(radio, tono, tipo, k / n); fases.push(((i * 7 + k) * .61803) % 1); }
  });
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = PLANO.index; geo.setAttribute('position', PLANO.attributes.position); geo.setAttribute('uv', PLANO.attributes.uv);
  geo.setAttribute('lugar', new THREE.InstancedBufferAttribute(new Float32Array(lugar), 4));
  geo.setAttribute('datos', new THREE.InstancedBufferAttribute(new Float32Array(datos), 4));
  geo.setAttribute('fase', new THREE.InstancedBufferAttribute(new Float32Array(fases), 1));
  geo.instanceCount = fases.length;
  const mat = new THREE.ShaderMaterial({ vertexShader: VERTICE, fragmentShader: FRAGMENTO, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, premultipliedAlpha: true,
    uniforms: { tiempo: { value: 40 }, nube: { value: nube() }, luz: { value: new THREE.Color(1, 1, 1) }, bruma: { value: niebla?.color ?? new THREE.Color(0x8a8a8a) }, brumaLejos: { value: niebla?.far ?? 300 } } });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false; m.renderOrder = 1; m.name = 'humo';
  return m;
}

// En los barrios de colores todo quedó cubierto de polvo y ceniza: pinturas más apagadas y oscuras.
export function ajar(raiz) {
  const hsl = {};
  raiz.traverse((o) => {
    for (const m of [o.material].flat()) {
      if (!m?.color || m.userData.ajado || m.emissiveIntensity > 0 && m.emissive?.getHex()) continue;
      m.userData.ajado = true;
      const opaco = (c) => { c.getHSL(hsl); return c.setHSL(hsl.h, hsl.s * .55, hsl.l * .84); };
      opaco(m.color);
      if (m.alphaTest > 0) m.color.multiply(new THREE.Color(0xb8a98c)); // plantas y flores resecas
      if (m.userData.foto && !m.userData.foto.lista) m.userData.foto.tinte = opaco(new THREE.Color(m.userData.foto.tinte)).getHex();
    }
  });
}

export function vestirDeGuerra(mapa, { sombras, ligero, ahorro, niebla }) {
  const g = copias(mapa, { sombras, ligero, ahorro }), humo = humoYFuego(mapa, ligero, niebla);
  if (humo) g.add(humo);
  return {
    grupo: g,
    animar(dt) { if (humo) humo.material.uniforms.tiempo.value += dt; },
    hora(hora) { humo?.material.uniforms.luz.value.set(hora === 'noche' ? 0x3a4052 : hora === 'atardecer' ? 0xffc9a0 : 0xffffff); },
  };
}
