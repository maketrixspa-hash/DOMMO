// Texturas de ropa y rostro de Vega y Risco, pintadas por código sobre el mapa UV de cada tubo:
// u = vuelta completa (frente en 0,5), v = altura. Cada textura trae su mapa de relieve (costuras, pliegues, trama).
import * as THREE from 'three';
import { texturaPintada, manchar, calidadActual } from './materiales.js';
import { AREA_CABEZA, densidadPelo, densidadBarba, LINEA_PELO } from './anatomia.js';

// ------------------------------------------------------------------ utilidades
const conAlfa = (hex, a) => {
  const c = new THREE.Color(hex);
  return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
};

// Tela base: color, moteado suave, trama fina y (opcional) camuflaje de manchas.
function telaBase(c, a, n, r, { base, oscuro, claro, camuflaje = null }) {
  c.fillStyle = base; c.fillRect(0, 0, n, n);
  if (camuflaje) {
    // Manchas blandas de camuflaje (tamaños en fracción de la textura), difuminadas como tela teñida.
    c.filter = `blur(${Math.max(1, n / 160)}px)`;
    for (const [col, cant, min, max] of camuflaje) {
      for (let i = 0; i < cant; i++) {
        const x = r() * n, y = r() * n, s = (min + r() * (max - min)) * n;
        c.fillStyle = col;
        c.beginPath();
        for (let k = 0; k < 9; k++) {
          const ang = (k / 9) * Math.PI * 2, rr = s * (0.6 + r() * 0.6);
          const px = x + Math.cos(ang) * rr * 1.5, py = y + Math.sin(ang) * rr;
          if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.closePath(); c.fill();
      }
    }
    c.filter = 'none';
  }
  manchar(c, n, r, 160, oscuro.replace(')', ',A)').replace('rgb', 'rgba'), n * 0.01, n * 0.06, 0.07);
  manchar(c, n, r, 120, claro.replace(')', ',A)').replace('rgb', 'rgba'), n * 0.01, n * 0.05, 0.06);
  // Trama de sarga muy suave (en color casi no se ve: a distancia formaba rayas horizontales).
  c.globalAlpha = 0.025;
  for (let y = 0; y < n; y += 2) { c.fillStyle = y % 4 ? '#000' : '#fff'; c.fillRect(0, y, n, 1); }
  for (let x = 0; x < n; x += 3) { c.fillStyle = '#000'; c.fillRect(x, 0, 1, n); }
  c.globalAlpha = 1;
  a.globalAlpha = 0.05;
  for (let y = 0; y < n; y += 2) { a.fillStyle = y % 4 ? '#606060' : '#a0a0a0'; a.fillRect(0, y, n, 1); }
  for (let x = 0; x < n; x += 3) { a.fillStyle = '#707070'; a.fillRect(x, 0, 1, n); }
  a.globalAlpha = 1;
}

// Pliegues: líneas onduladas en una franja (u0..u1, y0..y1 en píxeles), surco en el relieve y sombra/luz en el color.
function pliegues(c, a, r, { x0, x1, y0, y1, cantidad = 6, inclinacion = 0, fuerza = 1, ancho = 3 }) {
  for (let i = 0; i < cantidad; i++) {
    const y = y0 + r() * (y1 - y0);
    const xa = x0 + r() * (x1 - x0) * 0.3, xb = x1 - r() * (x1 - x0) * 0.3;
    const curva = (r() - 0.5) * (y1 - y0) * 0.5;
    const tray = (ctx) => { ctx.beginPath(); ctx.moveTo(xa, y); ctx.quadraticCurveTo((xa + xb) / 2, y + curva, xb, y + inclinacion * (xb - xa)); };
    c.lineCap = a.lineCap = 'round';
    c.strokeStyle = `rgba(0,0,0,${0.1 * fuerza})`; c.lineWidth = ancho * 1.6; tray(c); c.stroke();
    c.save(); c.translate(0, -ancho * 0.9); c.strokeStyle = `rgba(255,255,255,${0.05 * fuerza})`; c.lineWidth = ancho * 0.8; tray(c); c.stroke(); c.restore();
    a.strokeStyle = `rgba(20,20,20,${0.55 * fuerza})`; a.lineWidth = ancho * 1.2; tray(a); a.stroke();
  }
}

// Pliegues de tela con volumen: cada uno es un valle ancho y difuminado con su cresta al lado (en el relieve) y una
// sombra suave en el color, como la tela doblada en codos, rodillas o cintura. Región en píxeles (x puede pasar de
// 0 a n: el dibujo se repite a ambos lados para cerrar la vuelta del tubo). angulo: 0 = horizontal, π/2 = vertical.
function plieguesSuaves(c, a, r, n, { x0, x1, y0, y1, cantidad = 5, largo = [0.4, 0.9], angulo = 0, varia = 0.3, ancho = 1, fuerza = 1, curva = 0.25 }) {
  const w = Math.max(2, n / 70) * ancho;
  const extension = Math.max(x1 - x0, y1 - y0);
  c.save(); a.save();
  c.lineCap = a.lineCap = 'round';
  for (let i = 0; i < cantidad; i++) {
    const cx = x0 + r() * (x1 - x0), cy = y0 + r() * (y1 - y0);
    const ang = angulo + (r() - 0.5) * 2 * varia;
    const L = extension * (largo[0] + r() * (largo[1] - largo[0])) * 0.5;
    const dx = Math.cos(ang) * L, dy = -Math.sin(ang) * L;
    const px = -dy / L, py = dx / L; // perpendicular unitaria
    const comba = (r() - 0.5) * 2 * curva * L;
    const k = fuerza * (0.7 + r() * 0.6);
    // Copias a ±n solo si el pliegue toca el borde (cierra la vuelta del tubo).
    const margen = Math.abs(dx) + Math.abs(comba) + w * 2;
    const copias = [0];
    if (cx - margen < 0) copias.push(n);
    if (cx + margen > n) copias.push(-n);
    // Trazo blando sin filtros (rápido también en celular): capas concéntricas, anchas y tenues afuera, angostas al
    // centro; el resultado es un perfil redondeado como el de un difuminado.
    const trazo = (ctx, desp, grosor, color, alfa) => {
      for (const [g, f] of [[1.9, 0.3], [1.3, 0.35], [0.75, 0.35]]) {
        ctx.lineWidth = grosor * g;
        ctx.strokeStyle = `rgba(${color},${(alfa * f).toFixed(3)})`;
        for (const t of copias) {
          ctx.beginPath();
          ctx.moveTo(cx - dx + px * desp + t, cy - dy + py * desp);
          ctx.quadraticCurveTo(cx + px * (desp + comba) + t, cy + py * (desp + comba), cx + dx + px * desp + t, cy + dy + py * desp);
          ctx.stroke();
        }
      }
    };
    // Relieve: valle (oscuro) y cresta (clara) a un costado.
    trazo(a, 0, w, '0,0,0', 0.42 * k);
    trazo(a, w * 0.9, w * 0.9, '255,255,255', 0.36 * k);
    // Color: sombra de oclusión en el valle y luz muy leve en la cresta.
    trazo(c, 0, w * 1.1, '0,0,0', 0.13 * k);
    trazo(c, w * 0.9, w * 0.7, '255,255,255', 0.05 * k);
  }
  c.restore(); a.restore();
}

function costura(c, a, x0, y0, x1, y1, n) {
  c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = Math.max(1, n / 400);
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  c.setLineDash([n / 160, n / 200]); c.strokeStyle = 'rgba(255,255,255,0.12)';
  c.beginPath(); c.moveTo(x0 + 2, y0); c.lineTo(x1 + 2, y1); c.stroke(); c.setLineDash([]);
  a.strokeStyle = 'rgba(30,30,30,0.6)'; a.lineWidth = Math.max(1.5, n / 300);
  a.beginPath(); a.moveTo(x0, y0); a.lineTo(x1, y1); a.stroke();
}

function bolsilloPintado(c, a, x, y, w, h, color = 'rgba(0,0,0,0.25)', solapa = true) {
  c.strokeStyle = color; c.lineWidth = 2; c.strokeRect(x, y, w, h);
  a.strokeStyle = 'rgba(40,40,40,0.7)'; a.lineWidth = 2.5; a.strokeRect(x, y, w, h);
  if (solapa) {
    c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(x - 2, y - 2, w + 4, h * 0.32);
    a.fillStyle = 'rgba(190,190,190,0.6)'; a.fillRect(x - 2, y - 2, w + 4, h * 0.32);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x - 2, y + h * 0.3, w + 4, 2);
  }
}

// Convierte altura del mundo a fila del lienzo para un tubo (y1 arriba, y0 abajo).
const filaDe = (n, y0, y1) => (y) => (1 - (y - y0) / (y1 - y0)) * n;

function materialTela(pintado, rug = 0.92, rebote = .13) {
  const m = new THREE.MeshStandardMaterial({ map: pintado.map, normalMap: pintado.normalMap, roughness: rug, metalness: 0,
    envMapIntensity: .8, emissive: 0xffffff, emissiveMap: pintado.map, emissiveIntensity: rebote });
  m.normalScale.set(0.9, 0.9);
  return m;
}

// ------------------------------------------------------------------ paletas
export const ROPA = {
  vega: {
    piel: '#c49478', pelo: '#3e271a',
    // Verde de campaña con camuflaje moteado, como en la hoja de personajes.
    tela: { base: '#56683b', oscuro: 'rgb(36,48,26)', claro: 'rgb(118,136,80)', camuflaje: [['#46582f', 110, 0.02, 0.05], ['#64784a', 70, 0.015, 0.04], ['#4d5c34', 60, 0.02, 0.045]] },
    chaleco: { base: '#57553c', oscuro: 'rgb(40,40,28)', claro: 'rgb(120,116,88)' },
    bota: '#3a2b20', guante: '#2a2a27',
  },
  risco: {
    piel: '#b07a58', pelo: '#2a1d15',
    chaqueta: { base: '#684833', oscuro: 'rgb(48,30,18)', claro: 'rgb(140,100,70)' },
    camisa: '#a8997a',
    pantalon: { base: '#776843', oscuro: 'rgb(70,60,38)', claro: 'rgb(150,138,100)' },
    panuelo: { base: '#c39030', oscuro: 'rgb(130,90,25)', claro: 'rgb(230,190,100)' },
    bota: '#45321f',
  },
};

// ------------------------------------------------------------------ texturas por pieza
const cachePorCalidad = new WeakMap();
function memo(k, f) {
  const calidad = calidadActual();
  let cache = cachePorCalidad.get(calidad);
  if (!cache) cachePorCalidad.set(calidad, cache = new Map());
  if (!cache.has(k)) cache.set(k, f());
  return cache.get(k);
}

// Torso (y de 0,84 a 1,58): ropa, cinturón y cuello con piel.
export function materialTorso(id) {
  return memo(`torso_${id}`, () => {
    const n = calidadActual().tex;
    const P = ROPA[id];
    const t = texturaPintada(n, (c, a, n, r) => {
      const Y = filaDe(n, 0.83, 1.58);
      if (id === 'vega') {
        telaBase(c, a, n, r, P.tela);
        // Tapeta con botones, costuras laterales, cinturón de cinta con hebilla.
        costura(c, a, n * 0.5, Y(1.47), n * 0.5, Y(1.0), n);
        for (let y = 1.42; y > 1.02; y -= 0.07) { c.fillStyle = '#2f3322'; c.beginPath(); c.arc(n * 0.505, Y(y), n * 0.006, 0, 7); c.fill(); }
        for (const u of [0.25, 0.75]) costura(c, a, n * u, Y(1.4), n * u, Y(0.88), n);
        pliegues(c, a, r, { x0: n * 0.32, x1: n * 0.68, y0: Y(1.1), y1: Y(1.02), cantidad: 6, fuerza: 1 });
        pliegues(c, a, r, { x0: n * 0.15, x1: n * 0.35, y0: Y(1.36), y1: Y(1.25), cantidad: 4, inclinacion: 0.4 });
        pliegues(c, a, r, { x0: n * 0.65, x1: n * 0.85, y0: Y(1.36), y1: Y(1.25), cantidad: 4, inclinacion: -0.4 });
        // Blusón de la camisa sobre el cinturón, todo alrededor, y pliegues bajo las axilas.
        plieguesSuaves(c, a, r, n, { x0: 0, x1: n, y0: Y(1.045), y1: Y(1.0), cantidad: 16, largo: [0.04, 0.09], angulo: Math.PI / 2, varia: 0.5, ancho: 0.9 });
        for (const u of [0.25, 0.75]) plieguesSuaves(c, a, r, n, { x0: n * (u - 0.04), x1: n * (u + 0.04), y0: Y(1.4), y1: Y(1.3), cantidad: 4, largo: [0.5, 1], angulo: u < 0.5 ? 0.9 : -0.9, varia: 0.3, ancho: 0.8 });
      } else {
        // Chaqueta abierta: camisa al centro, bordes del delantero, bolsillos con solapa y bastilla.
        telaBase(c, a, n, r, P.chaqueta);
        c.fillStyle = P.camisa; c.fillRect(n * 0.455, Y(1.47), n * 0.09, Y(0.99) - Y(1.47));
        manchar(c, n, r, 30, 'rgba(90,80,60,A)', 3, 12, 0.15);
        for (let y = 1.4; y > 1.02; y -= 0.075) { c.fillStyle = '#d8d0bc'; c.beginPath(); c.arc(n * 0.5, Y(y), n * 0.0045, 0, 7); c.fill(); }
        for (const u of [0.455, 0.545]) {
          c.fillStyle = 'rgba(20,12,6,0.55)'; c.fillRect(n * u - 2, Y(1.47), 4, Y(0.99) - Y(1.47));
          a.fillStyle = '#c8c8c8'; a.fillRect(n * u + (u < 0.5 ? -7 : 3), Y(1.47), 4, Y(0.99) - Y(1.47));
          costura(c, a, n * u + (u < 0.5 ? -9 : 9), Y(1.47), n * u + (u < 0.5 ? -9 : 9), Y(0.89), n);
        }
        for (const u of [0.36, 0.64]) {
          bolsilloPintado(c, a, n * u - n * 0.04, Y(1.36), n * 0.08, Y(1.26) - Y(1.36), 'rgba(0,0,0,0.35)');
          bolsilloPintado(c, a, n * u - n * 0.05, Y(1.07), n * 0.1, Y(0.96) - Y(1.07), 'rgba(0,0,0,0.35)');
        }
        costura(c, a, 0, Y(1.4), n, Y(1.4), n); // canesú
        // Bastilla, abertura delantera con cinturón y pantalón, y pantalón bajo la chaqueta.
        c.fillStyle = 'rgba(25,15,8,0.5)'; c.fillRect(0, Y(0.874), n, 3);
        a.fillStyle = '#b0b0b0'; a.fillRect(0, Y(0.885), n, Y(0.872) - Y(0.885));
        costura(c, a, 0, Y(0.882), n, Y(0.882), n);
        const pan = P.pantalon.base;
        c.fillStyle = pan; c.fillRect(0, Y(0.868), n, n - Y(0.868));
        c.fillStyle = 'rgba(20,14,8,0.45)'; c.fillRect(0, Y(0.868), n, n - Y(0.868)); // sombra bajo la chaqueta
        c.fillStyle = pan; c.fillRect(n * 0.458, Y(0.955), n * 0.084, Y(0.872) - Y(0.955));
        c.fillStyle = '#2b2119'; c.fillRect(n * 0.458, Y(0.99), n * 0.084, Y(0.955) - Y(0.99));
        a.fillStyle = '#c0c0c0'; a.fillRect(n * 0.458, Y(0.99), n * 0.084, Y(0.955) - Y(0.99));
        c.fillStyle = '#7a7466'; c.fillRect(n * 0.49, Y(0.987), n * 0.02, Y(0.958) - Y(0.987));
        pliegues(c, a, r, { x0: n * 0.46, x1: n * 0.54, y0: Y(0.95), y1: Y(0.88), cantidad: 3, fuerza: 0.8 });
        pliegues(c, a, r, { x0: n * 0.05, x1: n * 0.45, y0: Y(1.12), y1: Y(1.0), cantidad: 7, fuerza: 1.2 });
        pliegues(c, a, r, { x0: n * 0.55, x1: n * 0.95, y0: Y(1.12), y1: Y(1.0), cantidad: 7, fuerza: 1.2 });
        pliegues(c, a, r, { x0: n * 0.15, x1: n * 0.35, y0: Y(1.36), y1: Y(1.22), cantidad: 4, inclinacion: 0.5, fuerza: 1.2 });
        pliegues(c, a, r, { x0: n * 0.65, x1: n * 0.85, y0: Y(1.36), y1: Y(1.22), cantidad: 4, inclinacion: -0.5, fuerza: 1.2 });
        // Lona que cae: pliegues largos en los delanteros, recogidos en la cintura y en diagonal en la espalda.
        for (const [u0, u1] of [[0.3, 0.44], [0.56, 0.7]]) plieguesSuaves(c, a, r, n, { x0: n * u0, x1: n * u1, y0: Y(1.24), y1: Y(0.98), cantidad: 3, largo: [0.35, 0.6], angulo: Math.PI / 2, varia: 0.25, ancho: 1.7, fuerza: 0.75 });
        for (const [u0, u1] of [[0.12, 0.3], [0.7, 0.88]]) plieguesSuaves(c, a, r, n, { x0: n * u0, x1: n * u1, y0: Y(1.14), y1: Y(1.0), cantidad: 6, largo: [0.4, 0.8], angulo: 0, varia: 0.25, ancho: 1.1 });
        plieguesSuaves(c, a, r, n, { x0: n * -0.15, x1: n * -0.06, y0: Y(1.34), y1: Y(1.12), cantidad: 3, largo: [0.35, 0.6], angulo: 1.0, varia: 0.2, ancho: 1.6, fuerza: 0.8 });
        plieguesSuaves(c, a, r, n, { x0: n * 0.06, x1: n * 0.15, y0: Y(1.34), y1: Y(1.12), cantidad: 3, largo: [0.35, 0.6], angulo: -1.0, varia: 0.2, ancho: 1.6, fuerza: 0.8 });
        for (const u of [0.25, 0.75]) plieguesSuaves(c, a, r, n, { x0: n * (u - 0.04), x1: n * (u + 0.04), y0: Y(1.4), y1: Y(1.28), cantidad: 4, largo: [0.5, 1], angulo: u < 0.5 ? 0.9 : -0.9, varia: 0.3, ancho: 1 });
      }
      // Cinturón (Vega a la vista; en Risco queda bajo la chaqueta).
      if (id === 'vega') {
        c.fillStyle = '#2e2b22'; c.fillRect(0, Y(0.995), n, Y(0.955) - Y(0.995));
        a.fillStyle = '#b8b8b8'; a.fillRect(0, Y(0.995), n, Y(0.955) - Y(0.995));
        c.fillStyle = '#6d6a60'; c.fillRect(n * 0.485, Y(0.998), n * 0.03, Y(0.952) - Y(0.998));
        // Pantalón bajo el cinturón: pliegues de la entrepierna.
        pliegues(c, a, r, { x0: n * 0.4, x1: n * 0.6, y0: Y(0.95), y1: Y(0.86), cantidad: 4 });
      }
      // Cuello con piel y borde del cuello de la prenda.
      c.fillStyle = P.piel; c.fillRect(0, 0, n, Y(1.475));
      manchar(c, n, r, 30, 'rgba(120,70,50,A)', 4, 16, 0.12);
      const gr = c.createLinearGradient(0, Y(1.5), 0, Y(1.47)); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.35)');
      c.fillStyle = gr; c.fillRect(0, Y(1.5), n, Y(1.47) - Y(1.5));
      a.fillStyle = '#808080'; a.fillRect(0, 0, n, Y(1.475));
    }, 3, id === 'vega' ? 21 : 22);
    return materialTela(t, 0.9);
  });
}

// Manga (y de 0,9 a 1,5).
// Gorra de campaña: la misma tela del uniforme, con costuras verticales de la copa y la banda inferior.
export function materialGorra(id) {
  return memo(`gorra_${id}`, () => {
    const n = calidadActual().tex;
    const t = texturaPintada(n, (c, a, n, r) => {
      telaBase(c, a, n, r, ROPA[id].tela);
      for (let k = 0; k < 6; k++) costura(c, a, (n * k) / 6, n * 0.12, (n * k) / 6, n * 0.62, n);
      costura(c, a, 0, n * 0.62, n, n * 0.62, n); // borde de la banda
      c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(0, n * 0.62, n, n * 0.38); // banda algo más oscura
      c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(0, n * 0.95, n, n * 0.05);  // sombra del borde
    }, 3, 33);
    return materialTela(t, 0.9);
  });
}

export function materialManga(id) {
  return memo(`manga_${id}`, () => {
    const n = calidadActual().tex;
    const P = ROPA[id];
    const t = texturaPintada(n, (c, a, n, r) => {
      const Y = filaDe(n, 0.9, 1.5);
      telaBase(c, a, n, r, id === 'vega' ? P.tela : P.chaqueta);
      costura(c, a, n * 0.75, 0, n * 0.75, n, n); // costura interior
      costura(c, a, 0, Y(1.43), n, Y(1.43), n); // sisa
      // Pliegues del codo (por dentro) y arrugas del antebrazo.
      pliegues(c, a, r, { x0: n * 0.35, x1: n * 0.65, y0: Y(1.19), y1: Y(1.09), cantidad: 7, fuerza: 1.3 });
      pliegues(c, a, r, { x0: n * 0.85, x1: n * 1.0, y0: Y(1.2), y1: Y(1.08), cantidad: 3 });
      pliegues(c, a, r, { x0: 0, x1: n * 0.15, y0: Y(1.2), y1: Y(1.08), cantidad: 3 });
      pliegues(c, a, r, { x0: n * 0.1, x1: n * 0.9, y0: Y(1.02), y1: Y(0.95), cantidad: 6, fuerza: 0.8 });
      // Volumen de la tela: compresión en la cara interna del codo, torsión en diagonal en brazo y antebrazo,
      // manga recogida sobre el puño y tirones bajo la axila.
      const g = id === 'risco' ? 1.25 : 1;
      plieguesSuaves(c, a, r, n, { x0: n * 0.33, x1: n * 0.67, y0: Y(1.2), y1: Y(1.08), cantidad: 7, largo: [0.35, 0.7], angulo: 0, varia: 0.35, curva: 0.4, ancho: 1.1 * g, fuerza: 1.2 });
      plieguesSuaves(c, a, r, n, { x0: 0, x1: n, y0: Y(1.38), y1: Y(1.22), cantidad: 7, largo: [0.25, 0.45], angulo: 0.7, varia: 0.25, ancho: g });
      plieguesSuaves(c, a, r, n, { x0: 0, x1: n, y0: Y(1.07), y1: Y(0.98), cantidad: 7, largo: [0.2, 0.4], angulo: -0.5, varia: 0.25, ancho: 0.9 * g });
      plieguesSuaves(c, a, r, n, { x0: 0, x1: n, y0: Y(0.975), y1: Y(0.952), cantidad: 12, largo: [0.06, 0.12], angulo: 0, varia: 0.4, ancho: 0.8, fuerza: 1.2 });
      plieguesSuaves(c, a, r, n, { x0: n * 0.68, x1: n * 0.82, y0: Y(1.42), y1: Y(1.33), cantidad: 4, largo: [0.4, 0.8], angulo: 1.1, varia: 0.35, ancho: 0.8 });
      // Puño.
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, Y(0.95), n, 3);
      a.fillStyle = '#d0d0d0'; a.fillRect(0, Y(0.95), n, Y(0.9) - Y(0.95));
      if (id === 'risco') {
        // Refuerzo de cuero en el codo.
        c.fillStyle = 'rgba(40,24,14,0.6)'; c.beginPath(); c.ellipse(n * 0.0, Y(1.14), n * 0.1, Y(1.08) - Y(1.14) + n * 0.04, 0, 0, 7); c.fill();
        c.beginPath(); c.ellipse(n * 1.0, Y(1.14), n * 0.1, Y(1.08) - Y(1.14) + n * 0.04, 0, 0, 7); c.fill();
      } else {
        // Parche de unidad (ficticia): escudo liso sin símbolos reales.
        c.fillStyle = '#3a3f2b'; c.strokeStyle = '#8a8a6a'; c.lineWidth = 2;
        c.beginPath(); c.roundRect(n * 0.2, Y(1.37), n * 0.1, Y(1.29) - Y(1.37), 4); c.fill(); c.stroke();
        c.fillStyle = '#9a9578'; c.fillRect(n * 0.23, Y(1.345), n * 0.04, 3);
      }
    }, 3, id === 'vega' ? 31 : 32);
    return materialTela(t, 0.9);
  });
}

// Pierna (y de 0,17 a 0,99).
export function materialPierna(id) {
  return memo(`pierna_${id}`, () => {
    const n = calidadActual().tex;
    const P = ROPA[id];
    const t = texturaPintada(n, (c, a, n, r) => {
      const Y = filaDe(n, 0.17, 0.99);
      telaBase(c, a, n, r, id === 'vega' ? P.tela : P.pantalon);
      costura(c, a, n * 0.25, 0, n * 0.25, n, n);
      costura(c, a, n * 0.75, 0, n * 0.75, n, n);
      // Rodilla: pliegues atrás (u≈0) y adelante (u≈0,5), refuerzo de rodilla.
      pliegues(c, a, r, { x0: n * 0.88, x1: n * 1.0, y0: Y(0.58), y1: Y(0.5), cantidad: 3, fuerza: 0.6 });
      pliegues(c, a, r, { x0: 0, x1: n * 0.12, y0: Y(0.58), y1: Y(0.5), cantidad: 3, fuerza: 0.6 });
      pliegues(c, a, r, { x0: n * 0.4, x1: n * 0.6, y0: Y(0.6), y1: Y(0.5), cantidad: 3, fuerza: 0.8 });
      // Entrepierna y bastilla recogida sobre la bota.
      pliegues(c, a, r, { x0: n * 0.6, x1: n * 0.9, y0: Y(0.97), y1: Y(0.86), cantidad: 4, inclinacion: 0.5 });
      for (let k = 0; k < 4; k++) { const x0 = r() * n * 0.7; pliegues(c, a, r, { x0, x1: x0 + n * (0.2 + r() * 0.3), y0: Y(0.3), y1: Y(0.19), cantidad: 3, fuerza: 1.1, ancho: 4, inclinacion: (r() - 0.5) * 0.4 }); }
      // Volumen de la tela: caídas desde la ingle, compresión de rodilla (adelante y en la corva), asiento y
      // la tela recogida abajo (Vega: blusón sobre la bota alta; Risco: basta apilada sobre el botín).
      plieguesSuaves(c, a, r, n, { x0: n * 0.4, x1: n * 0.62, y0: Y(0.93), y1: Y(0.72), cantidad: 3, largo: [0.35, 0.6], angulo: 1.25, varia: 0.25, ancho: 1.8, fuerza: 0.7 });
      plieguesSuaves(c, a, r, n, { x0: n * 0.37, x1: n * 0.63, y0: Y(0.6), y1: Y(0.49), cantidad: 5, largo: [0.5, 0.9], angulo: 0, varia: 0.3, curva: 0.45, ancho: 1.1 });
      plieguesSuaves(c, a, r, n, { x0: n * -0.1, x1: n * 0.1, y0: Y(0.58), y1: Y(0.5), cantidad: 6, largo: [0.5, 0.9], angulo: 0, varia: 0.35, curva: 0.4, ancho: 1.1, fuerza: 1.3 });
      plieguesSuaves(c, a, r, n, { x0: n * -0.12, x1: n * 0.12, y0: Y(0.92), y1: Y(0.8), cantidad: 4, largo: [0.4, 0.8], angulo: 0.5, varia: 0.5, ancho: 1.2 });
      plieguesSuaves(c, a, r, n, { x0: n * 0.42, x1: n * 0.58, y0: Y(0.47), y1: Y(id === 'vega' ? 0.4 : 0.3), cantidad: 2, largo: [0.4, 0.7], angulo: Math.PI / 2, varia: 0.2, ancho: 1.8, fuerza: 0.7 });
      if (id === 'vega') plieguesSuaves(c, a, r, n, { x0: 0, x1: n, y0: Y(0.4), y1: Y(0.335), cantidad: 16, largo: [0.06, 0.14], angulo: Math.PI / 2, varia: 0.6, ancho: 1.1, fuerza: 1.3 });
      else plieguesSuaves(c, a, r, n, { x0: 0, x1: n, y0: Y(0.29), y1: Y(0.18), cantidad: 12, largo: [0.12, 0.25], angulo: 0, varia: 0.45, curva: 0.4, ancho: 1.2, fuerza: 1.3 });
      // Bolsillo cargo pintado al costado exterior, sobre el volumen modelado en Blender (la pierna izquierda usa
      // la textura reflejada, así ambos quedan por fuera).
      bolsilloPintado(c, a, n * 0.29 - n * 0.065, Y(0.83), n * 0.13, Y(0.6) - Y(0.83), 'rgba(0,0,0,0.3)');
    }, 3, id === 'vega' ? 41 : 42);
    return materialTela(t, 0.92);
  });
}

// Chaleco de tela de Vega: cintas de enganche y ribete.
export function materialChaleco() {
  return memo('chaleco', () => {
    const n = calidadActual().tex;
    const P = ROPA.vega;
    const t = texturaPintada(n, (c, a, n, r) => {
      const Y = filaDe(n, 0.98, 1.36);
      telaBase(c, a, n, r, P.chaleco);
      for (let y = 1.04; y < 1.3; y += 0.045) {
        for (const [u0, u1] of [[0.33, 0.67], [0.0, 0.2], [0.8, 1.0]]) {
          c.fillStyle = 'rgba(30,30,20,0.35)'; c.fillRect(n * u0, Y(y + 0.012), n * (u1 - u0), Y(y) - Y(y + 0.012));
          a.fillStyle = '#c0c0c0'; a.fillRect(n * u0, Y(y + 0.012), n * (u1 - u0), Y(y) - Y(y + 0.012));
          for (let u = u0; u < u1; u += 0.035) { c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(n * u, Y(y + 0.012), 2, Y(y) - Y(y + 0.012)); }
        }
      }
      c.fillStyle = 'rgba(30,28,20,0.6)'; c.fillRect(0, 0, n, n * 0.03); c.fillRect(0, n * 0.97, n, n * 0.03);
      costura(c, a, n * 0.5, 0, n * 0.5, n, n);
      pliegues(c, a, r, { x0: n * 0.2, x1: n * 0.8, y0: Y(1.08), y1: Y(1.0), cantidad: 4, fuerza: 0.8 });
    }, 3, 51);
    return materialTela(t, 0.85);
  });
}

// Pañuelo ocre de Risco.
export function materialPanuelo() {
  return memo('panuelo', () => {
    const n = Math.min(256, calidadActual().tex);
    const t = texturaPintada(n, (c, a, n, r) => {
      telaBase(c, a, n, r, ROPA.risco.panuelo);
      // Pliegues sesgados del nudo y caídas verticales.
      for (let k = 0; k < 14; k++) { const x0 = r() * n; pliegues(c, a, r, { x0, x1: x0 + n * 0.25, y0: 0, y1: n, cantidad: 1, fuerza: 1.3, ancho: 7, inclinacion: 1.2 + r() }); }
      for (let k = 0; k < 10; k++) { const x = r() * n; c.fillStyle = 'rgba(60,35,5,0.18)'; c.fillRect(x, 0, 3 + r() * 6, n); a.fillStyle = 'rgba(40,40,40,0.4)'; a.fillRect(x, 0, 4, n); }
    }, 4, 61);
    return materialTela(t, 0.95, .32);
  });
}

export function materialCuero(color, semilla = 71) {
  return memo(`cuero_${color}`, () => {
    const n = Math.min(256, calidadActual().tex);
    const t = texturaPintada(n, (c, a, n, r) => {
      c.fillStyle = color; c.fillRect(0, 0, n, n);
      manchar(c, n, r, 160, 'rgba(0,0,0,A)', 2, 14, 0.12);
      manchar(c, n, r, 90, 'rgba(255,230,200,A)', 3, 18, 0.05);
      for (let i = 0; i < 1500; i++) { a.fillStyle = r() > 0.5 ? '#707070' : '#909090'; a.fillRect(r() * n, r() * n, 2, 2); }
      pliegues(c, a, r, { x0: 0, x1: n, y0: n * 0.2, y1: n * 0.5, cantidad: 6, fuerza: 1 });
    }, 3, semilla);
    const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: 0.6, metalness: 0 });
    return m;
  });
}

export function materialPiel(id) {
  return memo(`piel_${id}`, () => new THREE.MeshStandardMaterial({ color: ROPA[id].piel, roughness: 0.62, metalness: 0 }));
}
export function materialGuante(color = ROPA.vega.guante) {
  return memo(`guante_${color}`, () => {
    const n = Math.min(256, calidadActual().tex);
    const t = texturaPintada(n, (c, a, n, r) => {
      c.fillStyle = color; c.fillRect(0, 0, n, n);
      manchar(c, n, r, 120, 'rgba(255,255,255,A)', 2, 10, 0.05);
      manchar(c, n, r, 60, 'rgba(0,0,0,A)', 4, 16, 0.07);
      // Tejido fino y paneles con costura (relieve).
      for (let y = 0; y < n; y += 3) { a.fillStyle = y % 6 ? '#707070' : '#909090'; a.fillRect(0, y, n, 1); }
      a.fillStyle = '#5a5a5a';
      for (let i = 1; i < 4; i++) { a.fillRect(0, (n * i) / 4, n, 2); a.fillRect((n * i) / 4, 0, 2, n); }
    }, 2.4, 81);
    return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: 0.82, metalness: 0 });
  });
}

// Piel con variación de tono, poros y venas suaves (antebrazo en primera persona).
export function materialPielDetallada(color) {
  return memo(`pielDetallada_${color}`, () => {
    const n = Math.min(256, calidadActual().tex);
    const t = texturaPintada(n, (c, a, n, r) => {
      c.fillStyle = color; c.fillRect(0, 0, n, n);
      manchar(c, n, r, 160, 'rgba(120,40,30,A)', 6, 22, 0.05);
      manchar(c, n, r, 120, 'rgba(255,220,190,A)', 4, 18, 0.04);
      manchar(c, n, r, 900, 'rgba(60,30,20,A)', 0.4, 1.2, 0.12);
      for (let i = 0; i < 1500; i++) { a.fillStyle = r() < 0.5 ? '#767676' : '#8a8a8a'; a.fillRect(r() * n, r() * n, 1, 1); }
      a.strokeStyle = '#9a9a9a'; a.lineWidth = 2.2;
      for (let k = 0; k < 4; k++) {
        a.beginPath(); let x = r() * n; a.moveTo(x, 0);
        for (let y = 0; y <= n; y += n / 8) { x += (r() - 0.5) * n * 0.08; a.lineTo(x, y); }
        a.stroke();
      }
    }, 1.6, 57);
    return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: 0.58, metalness: 0 });
  });
}
export function materialUnas() {
  return memo('unas', () => new THREE.MeshStandardMaterial({ color: '#d8b0a0', roughness: 0.35 }));
}
export function materialPelo(id) {
  return memo(`pelo_${id}`, () => {
    const n = Math.min(256, calidadActual().tex);
    const t = texturaPintada(n, (c, a, n, r) => {
      c.fillStyle = ROPA[id].pelo; c.fillRect(0, 0, n, n);
      for (let i = 0; i < 1400; i++) {
        const x = r() * n, y = r() * n, l = 6 + r() * 18;
        c.strokeStyle = r() > 0.5 ? 'rgba(0,0,0,0.35)' : 'rgba(255,220,180,0.08)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 4, y + l); c.stroke();
        a.strokeStyle = r() > 0.5 ? '#606060' : '#a0a0a0'; a.beginPath(); a.moveTo(x, y); a.lineTo(x, y + l); a.stroke();
      }
    }, 4, id === 'vega' ? 91 : 92);
    return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: 0.7, metalness: 0 });
  });
}

// ------------------------------------------------------------------ rostro
// Textura de la cabeza pintada a la medida de la escultura (anatomia.js): mitad izquierda = frente, mitad derecha = nuca.
// Se dibuja en metros del espacio local de la cabeza (ojos en y = 0, x hacia la derecha del personaje).
// Trae tres mapas: color, relieve (poros, cejas, barba, labios) y rugosidad (ojos y labios húmedos, piel semimate).
const RASGOS = {
  vega: { iris: '#5b4a33', ceja: 0.7, labio: [176, 98, 92], labioMezcla: 0.45, boca: 0.022, barba: 0, arrugas: 0.2, ojo: 1.0, linea: 0.058 },
  risco: { iris: '#3a2618', ceja: 1.0, labio: [150, 86, 72], labioMezcla: 0.25, boca: 0.024, barba: 1, arrugas: 0.6, ojo: 0.92, linea: 0.066 },
};

function azarCara(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

export function materialCabeza(id) {
  return memo(`cabeza_${id}`, () => {
    const P = ROPA[id], F = RASGOS[id], A = AREA_CABEZA;
    const N = calidadActual().tex; // una mitad del atlas para cada lado
    const alto = A.yArriba - A.yAbajo;
    const lienzo2 = () => { const c = document.createElement('canvas'); c.width = N * 2; c.height = N; return c; };
    const cc = lienzo2(), ch = lienzo2(), cr = lienzo2();
    const c = cc.getContext('2d'), h = ch.getContext('2d'), r = cr.getContext('2d');
    const rnd = azarCara(id === 'vega' ? 1234 : 5678);
    // Componentes sRGB 0..1 tal como se pintan en el lienzo (sin pasar a espacio lineal).
    const piel = new THREE.Color(P.piel).getRGB({}, THREE.SRGBColorSpace);
    const rgb = (k = 1, dr = 0, dg = 0, db = 0, a = 1) => `rgba(${Math.round(piel.r * 255 * k + dr)},${Math.round(piel.g * 255 * k + dg)},${Math.round(piel.b * 255 * k + db)},${a})`;
    // Fondo: piel, relieve neutro, rugosidad semimate.
    c.fillStyle = rgb(); c.fillRect(0, 0, N * 2, N);
    h.fillStyle = '#808080'; h.fillRect(0, 0, N * 2, N);
    r.fillStyle = 'rgb(0,150,0)'; r.fillRect(0, 0, N * 2, N);
    // Transformación a metros: mitad frontal, y hacia arriba.
    const enFrente = (x) => { x.setTransform(N / (2 * A.x), 0, 0, -N / alto, N / 2, (A.yArriba / alto) * N); };
    const enNuca = (x) => { x.setTransform(N / (2 * A.x), 0, 0, -N / alto, N * 1.5, (A.yArriba / alto) * N); };
    const todos = [c, h, r];
    const elipse = (x, cx, cy, rx, ry, rot = 0) => { x.beginPath(); x.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); };
    const mancha = (x, cx, cy, rx, ry, color, rot = 0) => {
      x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(rx, ry);
      const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, color); g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
      x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, Math.PI * 2); x.fill(); x.restore();
    };
    for (const x of todos) enFrente(x);

    // --- Piel: variación de tono, rubor, zonas más oscuras y poros.
    for (let i = 0; i < 260; i++) mancha(c, (rnd() - 0.5) * 0.2, -0.13 + rnd() * 0.25, 0.004 + rnd() * 0.012, 0.004 + rnd() * 0.012, rnd() > 0.5 ? 'rgba(120,50,40,0.05)' : 'rgba(255,225,205,0.05)');
    for (const s of [-1, 1]) {
      mancha(c, s * 0.045, -0.03, 0.022, 0.018, 'rgba(190,70,60,0.13)'); // mejillas
      mancha(c, s * 0.07, -0.02, 0.012, 0.05, 'rgba(60,30,20,0.1)'); // laterales
      mancha(c, s * 0.03, -0.095, 0.02, 0.02, 'rgba(70,35,25,0.12)'); // bajo la mandíbula
    }
    mancha(c, 0, -0.04, 0.01, 0.012, 'rgba(200,80,70,0.14)'); // punta de la nariz
    mancha(c, 0, 0.07, 0.05, 0.03, 'rgba(255,230,210,0.06)'); // frente con luz
    for (let i = 0; i < 6000; i++) {
      const x = (rnd() - 0.5) * 0.22, y = -0.14 + rnd() * 0.27, s = 0.0005 + rnd() * 0.0006;
      h.fillStyle = rnd() > 0.3 ? 'rgba(90,90,90,0.35)' : 'rgba(150,150,150,0.2)'; h.fillRect(x, y, s, s);
    }
    // Arrugas de expresión en la frente y patas de gallo.
    for (let k = 0; k < 3; k++) {
      const y = 0.045 + k * 0.011;
      for (const x of [c, h]) {
        x.strokeStyle = x === c ? `rgba(70,35,25,${0.12 * F.arrugas})` : `rgba(40,40,40,${0.6 * F.arrugas})`;
        x.lineWidth = 0.0009; x.beginPath(); x.moveTo(-0.035, y); x.quadraticCurveTo(0, y + 0.004, 0.035, y); x.stroke();
      }
    }

    // --- Ojos: cuenca sombreada, párpados, esclerótica, iris, pupila y brillo húmedo.
    for (const s of [-1, 1]) {
      const ex = s * 0.031, ey = 0.0;
      mancha(c, ex - s * 0.004, ey + 0.004, 0.022, 0.014, 'rgba(70,35,30,0.3)'); // cuenca
      mancha(c, ex, ey - 0.009, 0.016, 0.006, 'rgba(90,50,60,0.16)'); // ojera suave
      const w = 0.0135 * F.ojo, hh = 0.0048 * F.ojo;
      const forma = (x, k = 1) => {
        x.beginPath();
        x.moveTo(ex - s * w * k, ey - 0.0005);
        x.bezierCurveTo(ex - s * w * 0.4, ey + hh * 1.5 * k, ex + s * w * 0.5, ey + hh * 1.4 * k, ex + s * w * k, ey + 0.001);
        x.bezierCurveTo(ex + s * w * 0.4, ey - hh * 1.1 * k, ex - s * w * 0.5, ey - hh * 1.1 * k, ex - s * w * k, ey - 0.0005);
        x.closePath();
      };
      // Pliegue del párpado.
      c.strokeStyle = 'rgba(60,30,25,0.45)'; c.lineWidth = 0.0011;
      c.beginPath(); c.moveTo(ex - s * w * 0.9, ey + 0.0035); c.bezierCurveTo(ex - s * w * 0.3, ey + hh * 2.4, ex + s * w * 0.5, ey + hh * 2.3, ex + s * w * 1.05, ey + 0.004); c.stroke();
      h.strokeStyle = 'rgba(30,30,30,0.8)'; h.lineWidth = 0.0012;
      h.beginPath(); h.moveTo(ex - s * w * 0.9, ey + 0.0035); h.bezierCurveTo(ex - s * w * 0.3, ey + hh * 2.4, ex + s * w * 0.5, ey + hh * 2.3, ex + s * w * 1.05, ey + 0.004); h.stroke();
      // Globo.
      c.save(); forma(c); c.clip();
      c.fillStyle = 'rgb(196,184,174)'; c.fillRect(ex - 0.02, ey - 0.01, 0.04, 0.02);
      mancha(c, ex - s * w, ey, 0.006, 0.006, 'rgba(170,90,80,0.6)'); // lagrimal
      mancha(c, ex + s * w, ey, 0.007, 0.007, 'rgba(120,90,80,0.5)');
      const ix = ex + s * 0.0008, iy = ey + 0.0004;
      elipse(c, ix, iy, 0.0052, 0.0052); c.fillStyle = F.iris; c.fill();
      for (let k = 0; k < 40; k++) { const a = rnd() * Math.PI * 2; c.strokeStyle = `rgba(${rnd() > 0.5 ? '255,220,160' : '0,0,0'},0.25)`; c.lineWidth = 0.0003; c.beginPath(); c.moveTo(ix + Math.cos(a) * 0.0018, iy + Math.sin(a) * 0.0018); c.lineTo(ix + Math.cos(a) * 0.005, iy + Math.sin(a) * 0.005); c.stroke(); }
      elipse(c, ix, iy, 0.0052, 0.0052); c.strokeStyle = 'rgba(20,12,8,0.7)'; c.lineWidth = 0.0007; c.stroke();
      elipse(c, ix, iy, 0.0021, 0.0021); c.fillStyle = '#0b0807'; c.fill();
      const sombra = c.createLinearGradient(0, ey + hh * 1.5, 0, ey - 0.001); sombra.addColorStop(0, 'rgba(40,20,15,0.7)'); sombra.addColorStop(1, 'rgba(40,20,15,0)');
      c.fillStyle = sombra; c.fillRect(ex - 0.02, ey - 0.002, 0.04, 0.01); // sombra del párpado sobre el globo
      elipse(c, ix - 0.0016, iy + 0.0017, 0.0009, 0.0007); c.fillStyle = 'rgba(255,255,255,0.85)'; c.fill(); // brillo
      c.restore();
      // Línea de pestañas superior e inferior.
      c.save(); forma(c); c.strokeStyle = 'rgba(25,14,10,0.95)'; c.lineWidth = 0.0013; c.stroke(); c.restore();
      c.strokeStyle = 'rgba(25,14,10,0.95)'; c.lineWidth = id === 'vega' ? 0.0022 : 0.0016;
      c.beginPath(); c.moveTo(ex - s * w, ey); c.bezierCurveTo(ex - s * w * 0.4, ey + hh * 1.5, ex + s * w * 0.5, ey + hh * 1.4, ex + s * w * 1.08, ey + 0.0016); c.stroke();
      // Ojo húmedo y liso en relieve.
      r.save(); forma(r); r.fillStyle = 'rgb(0,25,0)'; r.fill(); r.restore();
      h.save(); forma(h); h.fillStyle = 'rgb(150,150,150)'; h.fill(); h.restore();

      // Cejas: pelos cortos sobre el arco superciliar, más densos hacia el centro.
      for (let k = 0; k < 220 * F.ceja; k++) {
        const t = rnd(), x0 = s * (0.012 + t * 0.04);
        const y0 = 0.019 + Math.sin(t * Math.PI * 0.9) * 0.006 - t * 0.002 + (rnd() - 0.5) * 0.004 * (1.2 - t) * F.ceja;
        const l = 0.003 + rnd() * 0.003, ang = s * (0.25 + t * 0.9);
        const x1 = x0 + Math.sin(ang) * l, y1 = y0 + Math.cos(ang) * l * 0.4;
        c.strokeStyle = `rgba(35,22,14,${0.35 + 0.3 * rnd()})`; c.lineWidth = 0.0006 * (1.3 - t * 0.5);
        c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
        h.strokeStyle = 'rgba(200,200,200,0.5)'; h.lineWidth = 0.0006; h.beginPath(); h.moveTo(x0, y0); h.lineTo(x1, y1); h.stroke();
        r.strokeStyle = 'rgb(0,210,0)'; r.lineWidth = 0.0008; r.beginPath(); r.moveTo(x0, y0); r.lineTo(x1, y1); r.stroke();
      }
    }

    // --- Nariz: dorso con luz, alas en sombra, fosas.
    mancha(c, 0, -0.018, 0.004, 0.022, 'rgba(255,230,210,0.14)');
    for (const s of [-1, 1]) {
      mancha(c, s * 0.0105, -0.024, 0.006, 0.02, 'rgba(90,45,35,0.22)');
      mancha(c, s * 0.0135, -0.043, 0.006, 0.006, 'rgba(110,50,40,0.28)'); // ala
      elipse(c, s * 0.0075, -0.0485, 0.0034, 0.0019, s * 0.3); c.fillStyle = `rgba(60,26,20,${0.45 + 0.3 * F.arrugas})`; c.fill();
      elipse(h, s * 0.0075, -0.0485, 0.0034, 0.0019, s * 0.3); h.fillStyle = 'rgba(30,30,30,0.9)'; h.fill();
      // Surco nasogeniano.
      c.strokeStyle = `rgba(90,40,30,${0.02 + 0.22 * F.arrugas * F.arrugas})`; c.lineWidth = 0.0024;
      c.beginPath(); c.moveTo(s * 0.0175, -0.042); c.quadraticCurveTo(s * 0.029, -0.055, s * 0.031, -0.07); c.stroke();
      h.strokeStyle = `rgba(50,50,50,${0.04 + 0.5 * F.arrugas * F.arrugas})`; h.lineWidth = 0.0016;
      h.beginPath(); h.moveTo(s * 0.0175, -0.042); h.quadraticCurveTo(s * 0.029, -0.055, s * 0.031, -0.07); h.stroke();
    }
    mancha(c, 0, -0.053, 0.006, 0.003, 'rgba(90,45,35,0.25)'); // sombra bajo la nariz

    // --- Boca: labio superior en sombra, inferior con luz, comisuras y sombra bajo el labio.
    const bw = F.boca, L = F.labio, lc = (k, a) => `rgba(${Math.round((L[0] * F.labioMezcla + piel.r * 255 * (1 - F.labioMezcla)) * k)},${Math.round((L[1] * F.labioMezcla + piel.g * 255 * (1 - F.labioMezcla)) * k)},${Math.round((L[2] * F.labioMezcla + piel.b * 255 * (1 - F.labioMezcla)) * k)},${a})`;
    const sup = (x) => { x.beginPath(); x.moveTo(-bw, -0.0645); x.bezierCurveTo(-bw * 0.6, -0.061, -bw * 0.3, -0.0575, 0, -0.0595); x.bezierCurveTo(bw * 0.3, -0.0575, bw * 0.6, -0.061, bw, -0.0645); x.quadraticCurveTo(0, -0.0655, -bw, -0.0645); x.closePath(); };
    const inf = (x) => { x.beginPath(); x.moveTo(-bw * 0.95, -0.0648); x.quadraticCurveTo(0, -0.0665, bw * 0.95, -0.0648); x.bezierCurveTo(bw * 0.6, -0.0715, -bw * 0.6, -0.0715, -bw * 0.95, -0.0648); x.closePath(); };
    sup(c); c.fillStyle = lc(0.82, 0.95); c.fill();
    inf(c); c.fillStyle = lc(0.98, 0.95); c.fill();
    mancha(c, 0, -0.068, bw * 0.45, 0.0025, 'rgba(255,235,225,0.18)'); // brillo del labio inferior
    c.strokeStyle = 'rgba(60,22,20,0.85)'; c.lineWidth = 0.0011;
    c.beginPath(); c.moveTo(-bw * 1.05, -0.0642); c.quadraticCurveTo(0, -0.066, bw * 1.05, -0.0642); c.stroke();
    for (const s of [-1, 1]) mancha(c, s * bw * 1.05, -0.0645, 0.003, 0.0025, 'rgba(70,30,25,0.4)');
    mancha(c, 0, -0.0755, bw * 0.7, 0.004, 'rgba(80,40,30,0.25)'); // sombra bajo el labio
    mancha(c, 0, -0.055, 0.004, 0.003, 'rgba(90,45,35,0.15)'); // surco del labio superior
    for (const x of [h]) { sup(x); x.fillStyle = 'rgb(140,140,140)'; x.fill(); inf(x); x.fill(); x.strokeStyle = 'rgb(40,40,40)'; x.lineWidth = 0.001; x.beginPath(); x.moveTo(-bw, -0.0642); x.quadraticCurveTo(0, -0.066, bw, -0.0642); x.stroke(); }
    sup(r); r.fillStyle = 'rgb(0,105,0)'; r.fill(); inf(r); r.fillStyle = 'rgb(0,80,0)'; r.fill();
    // Brillo graso: frente y nariz algo más lisas.
    mancha(r, 0, -0.03, 0.008, 0.025, 'rgba(0,110,0,0.6)');
    mancha(r, 0, 0.06, 0.04, 0.02, 'rgba(0,125,0,0.5)');

    // --- Raíces del pelo y sombra de barba: misma densidad que las capas 3D (anatomia.js), con borde suave.
    // Cada píxel se lleva a un punto de la cabeza (elipsoide aproximado) para evaluar la densidad.
    {
      for (const x of todos) x.setTransform(1, 0, 0, 1, 0, 0);
      const dPelo = densidadPelo(LINEA_PELO[id]);
      const img = c.getImageData(0, 0, N * 2, N), px = img.data;
      const imgR = r.getImageData(0, 0, N * 2, N), pr2 = imgR.data;
      const pc = new THREE.Color(P.pelo);
      const hp = [pc.r, pc.g, pc.b].map((v) => Math.pow(v, 1 / 2.2) * 255);
      for (let j = 0; j < N; j++) {
        const y = A.yArriba - (j / N) * alto;
        for (let i = 0; i < N * 2; i++) {
          const atras = i >= N;
          const lx = (((i % N) + 0.5) / N) * 2 * A.x - A.x;
          const x = atras ? -lx : lx;
          const q = 1 - (x / 0.076) ** 2 - (y / 0.118) ** 2;
          const z = (atras ? 0.104 : -0.094) * Math.sqrt(Math.max(0.02, q));
          let k = dPelo(x, y, z) * 0.9;
          let kb = F.barba ? densidadBarba(x, y, z) * 0.75 : 0;
          if (k <= 0.003 && kb <= 0.003) continue;
          const o = (j * N * 2 + i) * 4;
          const t = Math.max(k, kb);
          // Ruido de raíces: puntos más oscuros para que no se vea un relleno plano.
          const ruido = 0.75 + 0.25 * Math.sin(i * 12.9898 + j * 78.233) * Math.sin(i * 3.1 + j * 1.7);
          for (let ch = 0; ch < 3; ch++) px[o + ch] = px[o + ch] * (1 - t) + hp[ch] * ruido * t;
          pr2[o + 1] = pr2[o + 1] * (1 - t) + 200 * t;
        }
      }
      c.putImageData(img, 0, 0); r.putImageData(imgR, 0, 0);
    }


    // Normal desde el relieve.
    const n2 = N * 2;
    const alt = h.getImageData(0, 0, n2, N).data;
    const nor = new Uint8ClampedArray(n2 * N * 4);
    const H = (a, b) => alt[(Math.min(N - 1, Math.max(0, b)) * n2 + Math.min(n2 - 1, Math.max(0, a))) * 4] / 255;
    const fuerza = 2.2 * (N / 512);
    for (let y = 0; y < N; y++) for (let x = 0; x < n2; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * fuerza, dy = (H(x, y + 1) - H(x, y - 1)) * fuerza;
      const l = Math.hypot(dx, dy, 1), i = (y * n2 + x) * 4;
      nor[i] = (-dx / l * 0.5 + 0.5) * 255; nor[i + 1] = (dy / l * 0.5 + 0.5) * 255; nor[i + 2] = (1 / l) * 0.5 * 255 + 127; nor[i + 3] = 255;
    }
    const cn = lienzo2(); cn.getContext('2d').putImageData(new ImageData(nor, n2, N), 0, 0);
    const tex = (cv, color) => { const t = new THREE.CanvasTexture(cv); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    const m = new THREE.MeshStandardMaterial({ map: tex(cc, true), normalMap: tex(cn), roughnessMap: tex(cr), roughness: 1, metalness: 0, envMapIntensity: 0.6 });
    m.normalScale.set(0.4, 0.4);
    return m;
  });
}

// Hebras de pelo o barba: color con alfa (hebras opacas sobre un fondo semitransparente) y relieve por hebra.
// Se usa con alfa por vértice y corte alfa, así el borde de la línea del pelo y de la barba queda deshilachado.
export function materialMechones(id, tipo = 'pelo') {
  return memo(`mechones_${id}_${tipo}`, () => {
    const n = Math.min(512, calidadActual().tex);
    const base = new THREE.Color(ROPA[id].pelo);
    const b = [base.r, base.g, base.b].map((v) => Math.round(Math.pow(v, 1 / 2.2) * 255));
    const t = texturaPintada(n, (c, a, n, r) => {
      c.clearRect(0, 0, n, n);
      c.fillStyle = `rgba(${b[0]},${b[1]},${b[2]},0.62)`; c.fillRect(0, 0, n, n);
      a.fillStyle = '#707070'; a.fillRect(0, 0, n, n);
      const cant = tipo === 'barba' ? 5200 : 4200;
      for (let i = 0; i < cant; i++) {
        const x = r() * n, y = r() * n;
        const l = (tipo === 'barba' ? 0.025 + r() * 0.05 : 0.05 + r() * 0.14) * n;
        const curva = (r() - 0.5) * 0.08 * n;
        const k = r();
        const col = k < 0.55 ? b.map((v) => v * 0.55) : k < 0.9 ? b : b.map((v) => Math.min(255, v * 1.45 + 18));
        c.strokeStyle = `rgba(${col.map(Math.round).join(',')},1)`; c.lineWidth = 0.6 + r() * 0.9;
        a.strokeStyle = k < 0.55 ? 'rgba(90,90,90,0.8)' : 'rgba(200,200,200,0.8)'; a.lineWidth = 1;
        for (const [ox, oy] of [[0, 0], [0, -n], [-n, 0], [-n, -n], [n, 0], [n, -n]]) {
          for (const g of [c, a]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + curva, y + oy + l / 2, x + ox + curva * 0.4, y + oy + l); g.stroke(); }
        }
      }
    }, 2.5, tipo === 'barba' ? 95 : id === 'vega' ? 93 : 94);
    const m = new THREE.MeshStandardMaterial({
      map: t.map, normalMap: t.normalMap, vertexColors: true, alphaTest: 0.5, alphaToCoverage: true,
      roughness: tipo === 'barba' ? 0.75 : 0.55, metalness: 0, envMapIntensity: 0.5,
    });
    m.normalScale.set(0.8, 0.8);
    return m;
  });
}
