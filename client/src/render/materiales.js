// Materiales físicos (PBR) generados por código: color, relieve (mapa de normales) y rugosidad propios.
// Materiales originales con resolución y filtrado ajustados al perfil gráfico.
import * as THREE from 'three';
import { CALIDADES } from '../calidades.js';
export { CALIDADES } from '../calidades.js';

let calidad = CALIDADES.completa;
export function fijarCalidad(nombre) { calidad = CALIDADES[nombre] ?? CALIDADES.completa; cache.clear(); imagenes.clear(); }
export function calidadActual() { return calidad; }

// ------------------------------------------------------------------ ruido
function azar(semilla) {
  let s = semilla >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}

// Ruido de valor periódico (se repite sin costuras) con varias octavas.
function crearRuido(semilla, celdas = 8) {
  const r = azar(semilla);
  const tablas = [];
  // Cada octava cuadruplica la tabla (hasta millones de números): se preparan solo las que la receta llega a usar.
  const preparar = (cuantas) => {
    while (tablas.length < cuantas) {
      const n = celdas << tablas.length;
      const t = new Float32Array(n * n);
      for (let i = 0; i < t.length; i++) t[i] = r();
      tablas.push({ n, t });
    }
  };
  // Se llama millones de veces al cargar: sin funciones internas ni restos de división cuando no hacen falta.
  const valor = ({ n, t }, u, v) => {
    const x = u * n, y = v * n;
    let x0 = Math.floor(x), y0 = Math.floor(y);
    let fx = x - x0, fy = y - y0;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    if (x0 < 0 || x0 >= n) x0 = (x0 % n + n) % n;
    if (y0 < 0 || y0 >= n) y0 = (y0 % n + n) % n;
    const x1 = x0 + 1 === n ? 0 : x0 + 1, f0 = y0 * n, f1 = y0 + 1 === n ? 0 : f0 + n;
    const a = t[f0 + x0], b = t[f0 + x1], c = t[f1 + x0], d = t[f1 + x1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  return (u, v, octavas = 4, persistencia = 0.5) => {
    let s = 0, amp = 1, tot = 0;
    if (tablas.length < octavas) preparar(octavas);
    for (let o = 0; o < octavas; o++) { s += valor(tablas[o], u, v) * amp; tot += amp; amp *= persistencia; }
    return s / tot;
  };
}

// ------------------------------------------------------------------ utilidades de textura
function lienzo(n) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  return c;
}

function texturaDe(canvas, color) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = calidad.anisotropia;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Genera color, alto y rugosidad píxel a píxel, y deriva el mapa de normales del alto.
function generar(n, fn, fuerzaNormal = 2) {
  const color = new Uint8ClampedArray(n * n * 4);
  const alto = new Float32Array(n * n);
  const rug = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const p = fn(x / n, y / n);
      color[i * 4] = p.c[0]; color[i * 4 + 1] = p.c[1]; color[i * 4 + 2] = p.c[2]; color[i * 4 + 3] = 255;
      alto[i] = p.h;
      const g = Math.max(0, Math.min(255, p.r * 255));
      rug[i * 4] = g; rug[i * 4 + 1] = g; rug[i * 4 + 2] = g; rug[i * 4 + 3] = 255;
    }
  }
  const nor = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const h = (a, b) => alto[((b + n) % n) * n + ((a + n) % n)];
      const dx = (h(x + 1, y) - h(x - 1, y)) * fuerzaNormal * (n / 256);
      const dy = (h(x, y + 1) - h(x, y - 1)) * fuerzaNormal * (n / 256);
      const l = Math.hypot(dx, dy, 1);
      const i = (y * n + x) * 4;
      nor[i] = ((-dx / l) * 0.5 + 0.5) * 255; nor[i + 1] = ((dy / l) * 0.5 + 0.5) * 255; nor[i + 2] = (1 / l) * 0.5 * 255 + 127; nor[i + 3] = 255;
    }
  }
  const pintar = (datos) => { const c = lienzo(n); c.getContext('2d').putImageData(new ImageData(datos, n, n), 0, 0); return c; };
  return { map: texturaDe(pintar(color), true), normalMap: texturaDe(pintar(nor)), roughnessMap: texturaDe(pintar(rug)) };
}

const mezcla = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const sat = (x) => Math.max(0, Math.min(1, x));

// ------------------------------------------------------------------ recetas
const RECETAS = {
  // Tierra compactada con piedrecillas y huellas.
  tierra: () => {
    const R = crearRuido(11), F = crearRuido(12, 64), H = crearRuido(13, 3);
    const r = azar(14), puntos = new Float32Array(256 * 256);
    for (let i = 0; i < 2600; i++) puntos[Math.floor(r() * 256) * 256 + Math.floor(r() * 256)] = 0.4 + r() * 0.6;
    return (u, v) => {
      const base = R(u, v, 5), fino = F(u, v, 2), huella = H(u, v, 3);
      const p = puntos[Math.floor(v * 256) % 256 * 256 + Math.floor(u * 256) % 256];
      let c = mezcla(hex(0x9a8064), hex(0xb39a7a), base);
      c = mezcla(c, hex(0x86705a), sat((huella - 0.5) * 2) * 0.5);
      c = mezcla(c, mezcla(c, [0, 0, 0], 0.25), fino * 0.35);
      c = mezcla(c, p > 0.7 ? hex(0x8a8580) : hex(0x6e6052), p * 0.6);
      return { c, h: base * 0.35 + fino * 0.25 + p * 0.5, r: 0.95 - p * 0.15 };
    };
  },
  pasto: (color = 0x7a8f50) => {
    const manchas = crearRuido(145, 4), granos = crearRuido(146, 48);
    const verde = hex(color);
    return (u, v) => {
      const seco = sat((manchas(u, v, 4) - .42) * 1.6), fino = granos(u, v, 3);
      const hojas = mezcla(hex(0x455435), verde, .42 + fino * .58);
      return { c: mezcla(hojas, hex(0xa89863), seco * .64), h: fino * .29 + seco * .12, r: .95 };
    };
  },
  // Nieve pisada: blanco azulado, huellas y surcos suaves, granos que brillan.
  nieve: () => {
    const R = crearRuido(61), F = crearRuido(62, 96), H = crearRuido(63, 3);
    return (u, v) => {
      const base = R(u, v, 5), fino = F(u, v, 1), huella = sat((H(u, v, 3) - 0.45) * 2);
      let c = mezcla(hex(0xdfe6ee), hex(0xf4f7fa), base);
      c = mezcla(c, hex(0xb7c3cf), huella * 0.45);
      c = mezcla(c, hex(0xffffff), fino > 0.85 ? 0.6 : 0);
      return { c, h: base * 0.5 - huella * 0.35 + fino * 0.1, r: 0.75 - (fino > 0.85 ? 0.3 : 0) };
    };
  },
  grava: () => {
    const G = crearRuido(21, 48), R = crearRuido(22);
    return (u, v) => {
      const g = G(u, v, 2), m = R(u, v, 3);
      return { c: mezcla(hex(0x5c5650), hex(0x9a938a), g * 0.8 + m * 0.2), h: g, r: 0.85 };
    };
  },
  hormigon: () => {
    const R = crearRuido(31), P = crearRuido(32, 128), M = crearRuido(33, 4);
    return (u, v) => {
      const b = R(u, v, 5), poro = P(u, v, 1) > 0.86 ? 1 : 0, mancha = sat((M(u, v, 3) - 0.5) * 2.5);
      let c = mezcla(hex(0x969087), hex(0xaaa49a), b);
      c = mezcla(c, hex(0x7a7266), mancha * 0.3);
      c = mezcla(c, hex(0x6e695f), poro * 0.25);
      return { c, h: b * 0.4 - poro * 0.3, r: 0.9 - mancha * 0.08 };
    };
  },
  // Tablones de madera con veta, juntas y desgaste.
  madera: () => {
    const V = crearRuido(41, 8), N = crearRuido(42);
    return (u, v) => {
      const tabla = Math.floor(v * 4);
      const fv = v * 4 - tabla;
      const junta = fv < 0.04 || fv > 0.96 ? 1 : 0;
      const veta = Math.sin((u * 40 + V(u * 0.3, v + tabla * 0.37, 3) * 18) * 1.0) * 0.5 + 0.5;
      const tono = N(u * 0.5, tabla * 0.25, 2);
      let c = mezcla(hex(0x8a6844), hex(0xb08a5e), tono);
      c = mezcla(c, hex(0x5c4128), veta * 0.35);
      c = mezcla(c, hex(0x2e2216), junta);
      return { c, h: veta * 0.25 - junta, r: 0.72 + junta * 0.2 };
    };
  },
  // Acero pintado: pintura con desconchados que dejan ver metal y óxido.
  acero: (color = 0x5b6b5a) => {
    const R = crearRuido(51), D = crearRuido(52, 16), O = crearRuido(53, 4);
    return (u, v) => {
      const b = R(u, v, 4), chip = D(u, v, 3) > 0.74 ? 1 : 0, oxido = sat((O(u, v, 3) - 0.6) * 4) * (0.4 + 0.6 * v);
      let c = mezcla(hex(color), mezcla(hex(color), [255, 255, 255], 0.12), b);
      c = mezcla(c, hex(0x7a4a2a), oxido * 0.6);
      c = mezcla(c, hex(0x4a4846), chip);
      return { c, h: -chip * 0.4 + b * 0.1, r: 0.5 + oxido * 0.3 - chip * 0.15 };
    };
  },
  bloques: () => {
    const R = crearRuido(61), M = crearRuido(62, 4);
    return (u, v) => {
      const fila = Math.floor(v * 5), desf = fila % 2 ? 0.5 / 2.5 : 0;
      const fu = ((u + desf) * 2.5) % 1, fv = v * 5 - fila;
      const junta = fu < 0.03 || fv < 0.05 ? 1 : 0;
      const b = R(u, v, 4), m = sat((M(u, v, 3) - 0.55) * 3);
      let c = mezcla(hex(0x8f897e), hex(0xa29c90), b);
      c = mezcla(c, hex(0x5d5850), m * 0.3);
      c = mezcla(c, hex(0x6a645a), junta * 0.8);
      return { c, h: b * 0.3 - junta * 0.8, r: 0.88 };
    };
  },
  // Tela: trama fina y variaciones de tono (para ropa).
  tela: (color = 0x55613f) => {
    const R = crearRuido(71), T = crearRuido(72, 128);
    return (u, v) => {
      const trama = (Math.sin(u * Math.PI * 2 * 96) * Math.sin(v * Math.PI * 2 * 96)) * 0.5 + 0.5;
      const b = R(u, v, 4), fibra = T(u, v, 1);
      const c = mezcla(mezcla(hex(color), mezcla(hex(color), [0, 0, 0], 0.25), 1 - b), mezcla(hex(color), [255, 255, 255], 0.08), fibra * 0.4);
      return { c, h: trama * 0.3 + b * 0.2, r: 0.88 };
    };
  },
  cuero: (color = 0x4a3524) => {
    const R = crearRuido(81, 32), B = crearRuido(82);
    return (u, v) => {
      const p = R(u, v, 2), b = B(u, v, 3);
      return { c: mezcla(mezcla(hex(color), [0, 0, 0], 0.3), mezcla(hex(color), [255, 255, 255], 0.1), b * 0.7 + p * 0.3), h: p * 0.5, r: 0.55 + p * 0.15 };
    };
  },
  goma: () => {
    const R = crearRuido(91, 32);
    return (u, v) => ({ c: mezcla(hex(0x1c1b1a), hex(0x2a2826), R(u, v, 2)), h: R(u, v, 2) * 0.3, r: 0.95 });
  },
  // Camuflaje moteado de tres tonos (uniforme de Vega).
  camuflaje: (color = 0x55643a) => {
    const A = crearRuido(101, 4), B = crearRuido(102, 6), T = crearRuido(103, 128);
    return (u, v) => {
      const a = A(u, v, 3), b = B(u, v, 3), fibra = T(u, v, 1);
      const trama = (Math.sin(u * Math.PI * 2 * 128) * Math.sin(v * Math.PI * 2 * 128)) * 0.5 + 0.5;
      let c = hex(color);
      if (a > 0.58) c = hex(0x3c4529); else if (b > 0.6) c = hex(0x7a7a50);
      if (a < 0.3 && b < 0.4) c = hex(0x6b5a3c);
      c = mezcla(c, [0, 0, 0], fibra * 0.12);
      return { c, h: trama * 0.3 + fibra * 0.2, r: 0.9 };
    };
  },
  // Chapa galvanizada ondulada (relieve en el mapa de normales, ondas a lo largo de u).
  chapa: (color = 0x8d8f8c) => {
    const R = crearRuido(111), O = crearRuido(112, 4);
    return (u, v) => {
      const onda = Math.sin(u * Math.PI * 2 * 8) * 0.5 + 0.5;
      const b = R(u, v, 4), oxido = sat((O(u, v, 3) - 0.55) * 3) * (0.3 + 0.7 * v);
      let c = mezcla(hex(color), mezcla(hex(color), [255, 255, 255], 0.15), b);
      c = mezcla(c, hex(0x7d5134), oxido * 0.7);
      c = mezcla(c, [0, 0, 0], (1 - onda) * 0.12);
      return { c, h: onda * 1.6, r: 0.45 + oxido * 0.4 };
    };
  },
  polimero: (color = 0x24231f) => {
    const R = crearRuido(95, 64);
    return (u, v) => { const p = R(u, v, 2); return { c: mezcla(hex(color), mezcla(hex(color), [255, 255, 255], 0.06), p), h: p * 0.4, r: 0.68 }; };
  },
};

const cache = new Map();
const CON_COLOR = new Set(['pasto', 'acero', 'tela', 'cuero', 'camuflaje', 'chapa', 'polimero']); // a las demás recetas el color no las cambia
const imagenes = new Map(); // las mismas texturas sirven a materiales que solo cambian en brillo, tinte o reflejos
// Devuelve un MeshStandardMaterial. opciones: { color (para recetas con color), metalico, escala (metros por repetición), extra }
export function material(receta, { color, metalico = 0, normal = 2, rugosidad = 1, envio = 1, tam, extra = {} } = {}) {
  const clave = `${receta}|${color}|${metalico}|${normal}|${rugosidad}|${tam}|${JSON.stringify(extra)}`;
  if (cache.has(clave)) return cache.get(clave);
  const n = Math.min(tam ?? calidad.tex, calidad.tex);
  const dibujo = `${receta}|${CON_COLOR.has(receta) ? color : ''}|${normal}|${n}`;
  if (!imagenes.has(dibujo)) imagenes.set(dibujo, generar(n, RECETAS[receta](color), normal));
  const t = imagenes.get(dibujo);
  const m = new THREE.MeshStandardMaterial({
    map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: rugosidad, metalness: metalico,
    envMapIntensity: calidad.reflejos * envio, ...extra,
  });
  m.normalScale.set(1, 1);
  cache.set(clave, m);
  return m;
}

// Material liso (sin textura), útil para piezas chicas.
export function liso(color, { rugosidad = 0.7, metalico = 0, envio = 1, extra = {} } = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: rugosidad, metalness: metalico, envMapIntensity: calidad.reflejos * envio, ...extra });
}

// Sombra de contacto: mancha oscura suave para apoyar objetos en el suelo.
let texSombra = null;
export function texturaSombraContacto() {
  if (texSombra) return texSombra;
  const c = lienzo(64), x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 4, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.6, 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  texSombra = new THREE.CanvasTexture(c);
  return texSombra;
}

// ------------------------------------------------------------------ texturas pintadas a mano (canvas)
// dibujar(color, alto, n) recibe dos contextos 2D: color (sRGB) y alto (gris: claro = más alto).
// Devuelve { map, normalMap } para piezas con UV propias 0..1 (cajas, bloques, ropa).
export function texturaPintada(n, dibujar, fuerzaNormal = 3, semilla = 1) {
  const cc = lienzo(n), ca = lienzo(n);
  const xc = cc.getContext('2d'), xa = ca.getContext('2d');
  xa.fillStyle = '#808080'; xa.fillRect(0, 0, n, n);
  dibujar(xc, xa, n, azar(semilla));
  const alto = xa.getImageData(0, 0, n, n).data;
  const nor = new Uint8ClampedArray(n * n * 4);
  const h = (a, b) => alto[(((b + n) % n) * n + ((a + n) % n)) * 4] / 255;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = (h(x + 1, y) - h(x - 1, y)) * fuerzaNormal * (n / 256);
      const dy = (h(x, y + 1) - h(x, y - 1)) * fuerzaNormal * (n / 256);
      const l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
      nor[i] = ((-dx / l) * 0.5 + 0.5) * 255; nor[i + 1] = ((dy / l) * 0.5 + 0.5) * 255; nor[i + 2] = (1 / l) * 0.5 * 255 + 127; nor[i + 3] = 255;
    }
  }
  const cn = lienzo(n); cn.getContext('2d').putImageData(new ImageData(nor, n, n), 0, 0);
  return { map: texturaDe(cc, true), normalMap: texturaDe(cn) };
}

// Ruido de manchas para pintar en canvas (puntos translúcidos).
export function manchar(x, n, r, cantidad, color, tamMin, tamMax, alfa = 0.08) {
  for (let i = 0; i < cantidad; i++) {
    const s = tamMin + r() * (tamMax - tamMin);
    x.fillStyle = color.replace('A', (alfa * (0.4 + r())).toFixed(3));
    x.beginPath(); x.ellipse(r() * n, r() * n, s, s * (0.5 + r()), r() * 3, 0, Math.PI * 2); x.fill();
  }
}

// Borde gastado: franja irregular junto a los cuatro bordes de una cara (para cajas y bloques).
export function bordeGastado(xc, xa, n, r, colorBorde, ancho = 0.06, densidad = 140) {
  for (let i = 0; i < densidad; i++) {
    const lado = Math.floor(r() * 4), t = r() * n, prof = Math.pow(r(), 2.2) * ancho * n;
    const s = 2 + r() * n * 0.025;
    let px, py;
    if (lado === 0) { px = t; py = prof; } else if (lado === 1) { px = t; py = n - prof; } else if (lado === 2) { px = prof; py = t; } else { px = n - prof; py = t; }
    xc.fillStyle = colorBorde.replace('A', (0.35 + r() * 0.5).toFixed(2));
    xc.beginPath(); xc.ellipse(px, py, s * 1.6, s, r() * 3, 0, Math.PI * 2); xc.fill();
    xa.fillStyle = 'rgba(40,40,40,0.5)';
    xa.beginPath(); xa.ellipse(px, py, s * 1.4, s * 0.8, r() * 3, 0, Math.PI * 2); xa.fill();
  }
}

// ------------------------------------------------------------------ desgaste en el sombreador
// Añade suciedad en la base (según el atributo "altura" = metros sobre el apoyo del objeto)
// y una variación de tono a gran escala para romper la repetición de las texturas.
export function conDesgaste(mat, { suciedad = 0x4a3a2a, alturaSuciedad = 0.45, fuerzaSuciedad = 0.5, variacion = 0.12 } = {}) {
  const u = { uSuc: { value: new THREE.Color(suciedad) }, uAltSuc: { value: alturaSuciedad }, uFuerzaSuc: { value: fuerzaSuciedad }, uVar: { value: variacion } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float altura;\nvarying float vAlturaD;\nvarying vec3 vPosD;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlturaD = altura;\nvPosD = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 uSuc; uniform float uAltSuc, uFuerzaSuc, uVar;
varying float vAlturaD; varying vec3 vPosD;
float hashD(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ruidoD(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hashD(i), hashD(i + vec3(1,0,0)), f.x), mix(hashD(i + vec3(0,1,0)), hashD(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hashD(i + vec3(0,0,1)), hashD(i + vec3(1,0,1)), f.x), mix(hashD(i + vec3(0,1,1)), hashD(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{ float g = ruidoD(vPosD * 0.35) * 0.6 + ruidoD(vPosD * 1.7) * 0.4;
  diffuseColor.rgb *= 1.0 + (g - 0.5) * uVar * 2.0;
  float s = (1.0 - smoothstep(0.0, uAltSuc, vAlturaD + (ruidoD(vPosD * 5.0) - 0.5) * uAltSuc * 0.8)) * uFuerzaSuc;
  diffuseColor.rgb = mix(diffuseColor.rgb, uSuc, s); }`);
  };
  mat.customProgramCacheKey = () => `desgaste${alturaSuciedad}`;
  return mat;
}

// Sombra de contacto rectangular (bordes difusos) para apoyar cajas, bloques y barreras en el suelo.
let texSombraRect = null;
export function texturaSombraRect() {
  if (texSombraRect) return texSombraRect;
  const c = lienzo(128), x = c.getContext('2d');
  x.filter = 'blur(14px)';
  x.fillStyle = 'rgba(0,0,0,0.85)';
  x.fillRect(30, 30, 68, 68);
  texSombraRect = new THREE.CanvasTexture(c);
  return texSombraRect;
}
