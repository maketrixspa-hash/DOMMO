// Texturas compactas generadas por código (128 px o menos), al estilo de los shooters de PC de principios de los 2000.
// Todo se dibuja aquí: no hay imágenes externas.
import * as THREE from 'three';

export function azar(semilla = 1) {
  let s = semilla >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
}

function lienzo(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function aTextura(c, repetir = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;

function variar(ctx, w, h, r, color, n, tam, alfa) {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = alfa * (0.4 + r() * 0.6);
    const s = tam * (0.3 + r());
    ctx.fillRect(r() * w, r() * h, s, s);
  }
  ctx.globalAlpha = 1;
}

function manchas(ctx, w, h, r, color, n, radio, alfa) {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = alfa * (0.3 + r() * 0.7);
    const x = r() * w, y = r() * h, rad = radio * (0.4 + r());
    for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
      ctx.beginPath(); ctx.ellipse(x + ox, y + oy, rad, rad * (0.5 + r() * 0.6), r() * 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// ----------------------------------------------------------------- escenario (estilo)
const generadores = {
  tierra(r) {
    const [c, x] = lienzo(128);
    x.fillStyle = '#9b7d57'; x.fillRect(0, 0, 128, 128);
    manchas(x, 128, 128, r, '#7d6343', 14, 16, 0.35);
    manchas(x, 128, 128, r, '#b39469', 10, 12, 0.3);
    variar(x, 128, 128, r, '#5d4a33', 260, 2, 0.6);
    variar(x, 128, 128, r, '#cdb38a', 160, 1.5, 0.5);
    return { c, metros: 3 };
  },
  grava(r) {
    const [c, x] = lienzo(64);
    x.fillStyle = '#6e675e'; x.fillRect(0, 0, 64, 64);
    variar(x, 64, 64, r, '#3f3a34', 220, 2.2, 0.8);
    variar(x, 64, 64, r, '#a39b8e', 160, 1.8, 0.7);
    return { c, metros: 1 };
  },
  hormigon(r) {
    const [c, x] = lienzo(128);
    x.fillStyle = '#958e82'; x.fillRect(0, 0, 128, 128);
    manchas(x, 128, 128, r, '#7b7468', 12, 18, 0.3);
    manchas(x, 128, 128, r, '#5f4a36', 4, 10, 0.25);
    variar(x, 128, 128, r, '#6e675c', 300, 1.5, 0.4);
    x.strokeStyle = 'rgba(40,35,30,0.35)'; x.lineWidth = 1;
    for (const y of [0, 64]) { x.beginPath(); x.moveTo(0, y + 0.5); x.lineTo(128, y + 0.5); x.stroke(); }
    // Manchas de óxido que escurren.
    for (let i = 0; i < 4; i++) {
      const g = x.createLinearGradient(0, 0, 0, 60);
      g.addColorStop(0, 'rgba(110,60,30,0.35)'); g.addColorStop(1, 'rgba(110,60,30,0)');
      x.fillStyle = g; x.fillRect(r() * 120, r() * 60, 3 + r() * 4, 60);
    }
    return { c, metros: 3 };
  },
  bloques(r) {
    const [c, x] = lienzo(128);
    x.fillStyle = '#8e877a'; x.fillRect(0, 0, 128, 128);
    for (let fila = 0; fila < 8; fila++) {
      const desf = fila % 2 ? 16 : 0;
      for (let col = -1; col < 5; col++) {
        const t = 0.85 + r() * 0.3;
        x.fillStyle = `rgb(${Math.floor(142 * t)},${Math.floor(135 * t)},${Math.floor(122 * t)})`;
        x.fillRect(col * 32 + desf + 1, fila * 16 + 1, 30, 14);
      }
    }
    variar(x, 128, 128, r, '#5d564c', 200, 1.5, 0.35);
    manchas(x, 128, 128, r, '#4a3c2e', 5, 14, 0.18);
    return { c, metros: 3.2 };
  },
  chapa(r) {
    const [c, x] = lienzo(64);
    for (let i = 0; i < 64; i++) {
      const v = Math.sin((i / 64) * Math.PI * 16) * 0.5 + 0.5;
      const l = 70 + v * 40;
      x.fillStyle = `rgb(${l + 18},${l - 8},${l - 30})`;
      x.fillRect(i, 0, 1, 64);
    }
    manchas(x, 64, 64, r, '#7a3b1c', 10, 8, 0.45);
    manchas(x, 64, 64, r, '#3d2f26', 5, 6, 0.3);
    return { c, metros: 1.6 };
  },
  caja(r) {
    const [c, x] = lienzo(128);
    x.fillStyle = '#b8873a'; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#a9792f' : '#c29343'; x.fillRect(0, i * 21 + 1, 128, 20); }
    variar(x, 128, 128, r, '#6b4a1e', 120, 1.5, 0.5);
    x.fillStyle = '#7a5520';
    x.fillRect(0, 0, 128, 12); x.fillRect(0, 116, 128, 12); x.fillRect(0, 0, 12, 128); x.fillRect(116, 0, 12, 128);
    x.save(); x.translate(64, 64); x.rotate(Math.PI / 4); x.fillRect(-82, -6, 164, 12); x.rotate(-Math.PI / 2); x.fillRect(-82, -6, 164, 12); x.restore();
    x.strokeStyle = 'rgba(40,25,10,0.6)'; x.strokeRect(0.5, 0.5, 127, 127);
    x.fillStyle = '#2e2418';
    for (const [px, py] of [[6, 6], [122, 6], [6, 122], [122, 122]]) x.fillRect(px - 1.5, py - 1.5, 3, 3);
    return { c, metros: 1.1 };
  },
  vagon(r) {
    const [c, x] = lienzo(128);
    for (let i = 0; i < 16; i++) {
      const t = 0.85 + r() * 0.25;
      x.fillStyle = `rgb(${Math.floor(138 * t)},${Math.floor(52 * t)},${Math.floor(36 * t)})`;
      x.fillRect(i * 8, 0, 7, 128);
    }
    x.fillStyle = '#2e1d16';
    for (const y of [4, 64, 124]) { x.fillRect(0, y - 3, 128, 6); for (let i = 4; i < 128; i += 8) x.fillRect(i, y - 1, 2, 2); }
    manchas(x, 128, 128, r, '#5a2a1a', 10, 10, 0.35);
    manchas(x, 128, 128, r, '#b38a6a', 6, 6, 0.2);
    return { c, metros: 2 };
  },
  tablones(r) {
    const [c, x] = lienzo(64);
    for (let i = 0; i < 8; i++) {
      const t = 0.8 + r() * 0.3;
      x.fillStyle = `rgb(${Math.floor(120 * t)},${Math.floor(98 * t)},${Math.floor(72 * t)})`;
      x.fillRect(0, i * 8, 64, 7);
      x.fillStyle = 'rgba(30,20,10,0.5)'; x.fillRect(Math.floor(r() * 64), i * 8, 1, 7);
    }
    variar(x, 64, 64, r, '#3f3122', 80, 1, 0.5);
    return { c, metros: 1.2 };
  },
  barrera(r) {
    const [c, x] = lienzo(64);
    x.fillStyle = '#a39d8e'; x.fillRect(0, 0, 64, 64);
    variar(x, 64, 64, r, '#6f695c', 160, 1.4, 0.5);
    for (let i = -2; i < 8; i++) { x.fillStyle = i % 2 ? '#d6a51c' : '#26221d'; x.beginPath(); x.moveTo(i * 10, 0); x.lineTo(i * 10 + 10, 0); x.lineTo(i * 10 + 4, 10); x.lineTo(i * 10 - 6, 10); x.fill(); }
    return { c, metros: 1.2 };
  },
  acero(r) {
    const [c, x] = lienzo(32);
    x.fillStyle = '#4b4842'; x.fillRect(0, 0, 32, 32);
    variar(x, 32, 32, r, '#6a5040', 40, 2, 0.5);
    variar(x, 32, 32, r, '#2b2925', 40, 1, 0.5);
    return { c, metros: 1 };
  },
  amarillo(r) {
    const [c, x] = lienzo(32);
    x.fillStyle = '#c9a227'; x.fillRect(0, 0, 32, 32);
    variar(x, 32, 32, r, '#6b5a2a', 30, 2, 0.5);
    return { c, metros: 1 };
  },
  // Nieve para el concepto de Central Invernal.
  nieve(r) {
    const [c, x] = lienzo(64);
    x.fillStyle = '#dfe6ec'; x.fillRect(0, 0, 64, 64);
    manchas(x, 64, 64, r, '#b8c4cf', 8, 8, 0.4);
    return { c, metros: 3 };
  },
};

const cache = new Map();
export function texturaEstilo(nombre) {
  if (cache.has(nombre)) return cache.get(nombre);
  const { c, metros } = generadores[nombre](azar(nombre.length * 7919 + nombre.charCodeAt(0)));
  const t = aTextura(c);
  t.userData.metros = metros;
  cache.set(nombre, t);
  return t;
}

// Texturas de bloqueo: cuadrícula de 1 m sobre color por categoría (para medir a simple vista).
export function texturaBloqueo(color) {
  const k = `bloqueo_${color}`;
  if (cache.has(k)) return cache.get(k);
  const [c, x] = lienzo(64);
  x.fillStyle = hex(color); x.fillRect(0, 0, 64, 64);
  x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(0, 0, 64, 2); x.fillRect(0, 0, 2, 64);
  x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(0, 31, 64, 1); x.fillRect(31, 0, 1, 64);
  const t = aTextura(c);
  t.userData.metros = 1;
  t.magFilter = THREE.NearestFilter;
  cache.set(k, t);
  return t;
}

// ----------------------------------------------------------------- personajes
export function texturaTela({ base, oscuro, claro, semilla = 3, camuflaje = false, tam = 64 }) {
  const r = azar(semilla);
  const [c, x] = lienzo(tam);
  x.fillStyle = base; x.fillRect(0, 0, tam, tam);
  if (camuflaje) {
    manchas(x, tam, tam, r, oscuro, 12, tam / 7, 0.55);
    manchas(x, tam, tam, r, claro, 9, tam / 9, 0.45);
  } else {
    manchas(x, tam, tam, r, oscuro, 8, tam / 6, 0.25);
    manchas(x, tam, tam, r, claro, 5, tam / 8, 0.18);
  }
  // Trama de tela.
  x.fillStyle = 'rgba(0,0,0,0.07)';
  for (let i = 0; i < tam; i += 2) x.fillRect(0, i, tam, 1);
  return aTextura(c, false);
}

// Dibuja encima de una tela: bolsillos, costuras, cierres.
export function texturaConDetalles(opciones, dibujar) {
  const t = texturaTela(opciones);
  const c = t.image, x = c.getContext('2d');
  dibujar(x, c.width, c.height);
  t.needsUpdate = true;
  return t;
}

export function bolsillo(x, px, py, w, h, color = 'rgba(0,0,0,0.28)', solapa = true) {
  x.strokeStyle = color; x.lineWidth = 1;
  x.strokeRect(px + 0.5, py + 0.5, w, h);
  if (solapa) { x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(px, py, w + 1, Math.max(2, h * 0.3)); x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(px, py, w + 1, 1); }
}

// Rostro pintado sobre la cara frontal de la cabeza (64×64).
export function texturaRostro({ piel, sombra, pelo, cejas, ojos = '#3a2a1e', labios, barba = null, mujer = false }) {
  const [c, x] = lienzo(64);
  x.fillStyle = piel; x.fillRect(0, 0, 64, 64);
  // Sombreado lateral y del mentón.
  const g = x.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, sombra); g.addColorStop(0.2, 'rgba(0,0,0,0)'); g.addColorStop(0.8, 'rgba(0,0,0,0)'); g.addColorStop(1, sombra);
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  // Pelo en la frente.
  x.fillStyle = pelo; x.fillRect(0, 0, 64, mujer ? 13 : 9);
  if (mujer) { x.beginPath(); x.moveTo(0, 13); x.quadraticCurveTo(14, 18, 30, 11); x.lineTo(30, 0); x.lineTo(0, 0); x.fill(); }
  // Cejas.
  x.fillStyle = cejas;
  x.fillRect(13, 22, 13, mujer ? 2 : 3); x.fillRect(38, 22, 13, mujer ? 2 : 3);
  // Ojos.
  for (const ox of [15, 40]) {
    x.fillStyle = '#e8e0d4'; x.fillRect(ox, 27, 10, 4);
    x.fillStyle = ojos; x.fillRect(ox + 3, 27, 4, 4);
    x.fillStyle = '#111'; x.fillRect(ox + 4, 28, 2, 2);
    x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(ox - 1, 26, 12, 1);
  }
  // Nariz (sombra) y boca.
  x.fillStyle = sombra; x.fillRect(30, 30, 4, 12); x.fillRect(28, 41, 8, 2);
  x.fillStyle = labios; x.fillRect(25, 48, 14, mujer ? 3 : 2);
  x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(25, 50 + (mujer ? 1 : 0), 14, 1);
  if (barba) {
    x.fillStyle = barba;
    x.globalAlpha = 0.85;
    x.fillRect(6, 40, 8, 24); x.fillRect(50, 40, 8, 24); x.fillRect(10, 52, 44, 12);
    x.fillRect(22, 44, 20, 3); // bigote
    x.globalAlpha = 0.35;
    x.fillRect(4, 34, 56, 30);
    x.globalAlpha = 1;
    x.fillStyle = labios; x.fillRect(26, 48, 12, 2);
  }
  return aTextura(c, false);
}

export function texturaPelo(pelo, semilla = 9) {
  const r = azar(semilla);
  const [c, x] = lienzo(32);
  x.fillStyle = pelo; x.fillRect(0, 0, 32, 32);
  x.fillStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i < 40; i++) x.fillRect(r() * 32, r() * 32, 1, 3 + r() * 5);
  x.fillStyle = 'rgba(255,255,255,0.08)';
  for (let i = 0; i < 20; i++) x.fillRect(r() * 32, r() * 32, 1, 3 + r() * 4);
  return aTextura(c, false);
}

// Destello de disparo (aditivo).
export function texturaDestello() {
  if (cache.has('destello')) return cache.get('destello');
  const [c, x] = lienzo(64);
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,220,1)'); g.addColorStop(0.25, 'rgba(255,200,90,0.9)'); g.addColorStop(1, 'rgba(255,120,20,0)');
  x.fillStyle = g;
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, rad = i % 2 ? 12 : 32;
    x.lineTo(32 + Math.cos(a) * rad, 32 + Math.sin(a) * rad);
  }
  x.fill();
  const t = aTextura(c, false);
  cache.set('destello', t);
  return t;
}

export function texturaPolvo() {
  if (cache.has('polvo')) return cache.get('polvo');
  const [c, x] = lienzo(32);
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(200,180,150,0.9)'); g.addColorStop(1, 'rgba(200,180,150,0)');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  const t = aTextura(c, false);
  cache.set('polvo', t);
  return t;
}

// Marca de bala: halo claro de material pulverizado, borde astillado y núcleo negro (se lee en paredes claras y oscuras).
export function texturaAgujero() {
  if (cache.has('agujero')) return cache.get('agujero');
  const [c, x] = lienzo(64);
  const r = azar(17);
  const halo = x.createRadialGradient(32, 32, 6, 32, 32, 32);
  halo.addColorStop(0, 'rgba(235,228,215,0.75)'); halo.addColorStop(0.55, 'rgba(200,192,180,0.35)'); halo.addColorStop(1, 'rgba(200,192,180,0)');
  x.fillStyle = halo; x.fillRect(0, 0, 64, 64);
  x.strokeStyle = 'rgba(25,20,16,0.55)'; x.lineWidth = 1.2;
  for (let i = 0; i < 7; i++) {
    const a = r() * Math.PI * 2, l = 14 + r() * 14;
    x.beginPath(); x.moveTo(32, 32); x.lineTo(32 + Math.cos(a) * l, 32 + Math.sin(a) * l); x.stroke();
  }
  x.fillStyle = 'rgba(40,32,26,0.9)'; x.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, rad = 9 + r() * 5;
    x.lineTo(32 + Math.cos(a) * rad, 32 + Math.sin(a) * rad);
  }
  x.fill();
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 8);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(12,9,7,0.95)');
  x.fillStyle = g; x.beginPath(); x.arc(32, 32, 7, 0, Math.PI * 2); x.fill();
  const t = aTextura(c, false);
  cache.set('agujero', t);
  return t;
}
