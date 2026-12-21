import * as T from 'three';
import { aleatorio, contacto, lienzo, pieza, tubo } from './materialesBarrios.js';

const follaje = new Map();
const colores = {
  jacaranda: ['#634186', '#8062ad', '#b198db', '#cfb4ff', '#a67cdb'],
  buganvilla: ['#9d2554', '#c72c62', '#ea5686', '#fa8da9', '#c41656'],
  hojas: ['#244b28', '#436336', '#6d893d', '#839d42', '#486b2d'],
  palma: ['#314e31', '#516d38', '#728844', '#96a556', '#4b692c'],
  olivo: ['#425630', '#758650', '#939f6c', '#bbc38a', '#758e54'],
};

function hoja(ctx, x, y, largo, ancho, angulo, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, largo, ancho, angulo, 0, Math.PI * 2);
  ctx.fill();
}

// Cada lámina tiene una rama con ramitas y hojas recortadas. Los grupos se
// orientan en el espacio, también vistos desde debajo de la copa.
function materialHojas(tipo) {
  if (follaje.has(tipo)) return follaje.get(tipo);
  const azar = aleatorio(577 + tipo.length);
  const tonos = colores[tipo];
  const flor = tipo === 'jacaranda' || tipo === 'buganvilla';
  const map = lienzo(512, 512, ctx => {
    if (tipo === 'palma') {
      ctx.fillStyle = '#706334';
      ctx.fillRect(253, 0, 6, 512);
      for (let i = 0; i < 85; i++) {
        const y = 20 + i * 5.6;
        for (const lado of [-1, 1]) {
          const ancho = Math.sin(Math.PI * (y / 540)) ** .6 * (156 + azar() * 68);
          ctx.beginPath();
          ctx.moveTo(256, y);
          ctx.quadraticCurveTo(256 + lado * ancho * .65, y + 8, 256 + lado * ancho, y - 46 * azar());
          ctx.quadraticCurveTo(256 + lado * ancho * .65, y + 18, 256, y + 7);
          ctx.fillStyle = tonos[Math.floor(azar() * tonos.length)];
          ctx.fill();
        }
      }
      return;
    }
    // La copa tiene un centro denso y un borde irregular que deja ver el cielo.
    for (let i = 0; i < 46; i++) {
      const angulo = azar() * 2 * Math.PI, r = 192 * Math.sqrt(azar());
      const x = 256 + Math.cos(angulo) * r, y = 250 + Math.sin(angulo) * r;
      ctx.strokeStyle = '#54422b';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(256, 320);
      ctx.quadraticCurveTo(x, 300, x, y);
      ctx.stroke();
      for (let j = 0; j < 34; j++) {
        const a = azar() * 6.28, distancia = azar() * 57;
        const px = x + Math.cos(a) * distancia, py = y + Math.sin(a) * distancia;
        const paleta = flor && i % 5 === 0 ? colores.hojas : tonos;
        const tono = paleta[Math.floor(azar() * paleta.length)];
        hoja(ctx, px, py, 6 + azar() * 10, flor ? 5 : 4, a, tono);
        if (flor) hoja(ctx, px + 4, py - 3, 7, 5, a + 1, paleta[3]);
      }
    }
  });
  const mat = new T.MeshStandardMaterial({ map, side: T.DoubleSide, alphaTest: .43, alphaToCoverage: true, roughness: .95 });
  mat.shadowSide = T.DoubleSide;
  mat.userData.brisa={value:0};
  mat.onBeforeCompile = shader=>{
    shader.uniforms.brisa = mat.userData.brisa;
    shader.vertexShader='uniform float brisa;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ntransformed.x += uv.y * .058 * sin(position.z * 1.7 + position.x + brisa*2.1);');
  };
  follaje.set(tipo, mat);
  return mat;
}

// Un arco leve evita que el follaje visto de perfil parezca una lámina.
const plano = new T.PlaneGeometry(1, 1, 3, 2);
const puntos = plano.attributes.position;
for (let i = 0; i < puntos.count; i++) {
  const x = puntos.getX(i), y = puntos.getY(i);
  puntos.setZ(i, .12 - .67 * x * x - .31 * y * y + .25 * x * y);
}
plano.computeVertexNormals();
export function racimo(g, tipo, x, y, z, ancho, alto, azar, cantidad = 5) {
  const mat = materialHojas(tipo);
  for (let i = 0; i < cantidad; i++) {
    const a = 2.4 * i + azar();
    const rama = pieza(g, plano, mat, x + Math.cos(a) * ancho * .16,
      y + (azar() - .5) * alto * .35, z + Math.sin(a) * ancho * .16);
    rama.scale.set(ancho * (.7 + azar() * .5), alto * (.8 + azar() * .42), Math.min(ancho, alto));
    rama.rotation.set((azar() - .5) * 2.7, a, azar() * Math.PI, 'YXZ');
  }
}

export function jardinera(g, m, x, z, escala, azar, flores = false) {
  const alto = escala * .54;
  contacto(g, m, x, z, escala * 1.45, escala * 1.45, .055);
  const geo = new T.LatheGeometry([[.14, 0], [.17, .032], [.22, .33], [.27, .45], [.25, .49],
    [.29, .51], [.29, .56], [.23, .56], [.23, .47], [0, .47]].map(([r, y]) => new T.Vector2(r, y)), 16);
  pieza(g, geo, m.barro, x, .025, z).scale.setScalar(escala);
  racimo(g, 'hojas', x, alto + escala * .21, z, escala * .84, escala * .82, azar);
  if (flores) racimo(g, 'buganvilla', x, alto + escala * .45, z, escala * .69, escala * .41, azar);
}

export function arbol(g, m, x, z, altura, tipo, azar, ligero, haciaCalle = 0) {
  const raiz = new T.Group();
  raiz.position.set(x, 0, z);
  raiz.scale.setScalar(altura / 5.8);
  g.add(raiz);
  contacto(raiz, m, 0, 0, 2.2, 2.1, .065);
  const desvio = (azar() - .5) * .33 + haciaCalle * .14;
  const corteza = m.corteza;
  // Los árboles de las aceras crecen hacia la luz, por fuera de los balcones.
  const ramaX = valor => haciaCalle ? haciaCalle * (Math.max(-.12, valor * haciaCalle) + .75) : valor;
  tubo(raiz, corteza, [0, 0, 0], [desvio, 1.85, .07], .21, .126);
  tubo(raiz, corteza, [desvio, 1.8, .07], [.05 + .54 * haciaCalle, 3.6, -.06], .14, .076);
  for (let i = 0; i < 9; i++) {
    const angulo = i * 2.4 + azar() * .43, nivel = i / 9;
    const largo = 2.1 - nivel * 1.5 + azar() * .43;
    const dx = Math.cos(angulo), dz = Math.sin(angulo);
    const mitad = [ramaX(dx * largo) * .52, 3 + nivel * 1.3, dz * largo * .45];
    const punta = [ramaX(dx * largo), 3.95 + nivel * 1.48, dz * largo];
    tubo(raiz, corteza, [desvio * (1 - nivel) + .54 * haciaCalle * nivel, 1.83 + nivel * 1.66, .04], mitad, .082, .052);
    tubo(raiz, corteza, mitad, punta, .056, .018);
    tubo(raiz, corteza, mitad, [punta[0] * .63, punta[1], punta[2] * .63], .04, .015);
    racimo(raiz, 'hojas', punta[0] * .7, punta[1] - .27, punta[2] * .7, 2.27, 1.49, azar, ligero ? 3 : 6);
    racimo(raiz, tipo, ...punta, 2.35, 1.45, azar, ligero ? 4 : 9);
  }
}

export function palmera(g, m, x, z, altura, azar, ligero) {
  const dx = (azar() - .5) * 1.1;
  const tronco = materialTronco(m);
  tubo(g, tronco, [x, .01, z], [x + dx * .6, altura * .47, z], .22, .16, 10);
  tubo(g, tronco, [x + dx * .6, altura * .47 - .03, z], [x + dx, altura, z], .16, .135, 10);
  contacto(g, m, x, z, 1.85, 1.85, .06);
  for (let i = 0; i < (ligero ? 12 : 21); i++) {
    const largo = 2.35 + azar() * 1.35;
    const angulo = i * 2.4;
    const subida = i % 3 === 0 ? 1.2 : .38 + azar() * .45;
    const geo = new T.PlaneGeometry(.93 + azar() * .38, 1, 2, 9);
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const t = .5 + pos.getY(k);
      pos.setXYZ(k, pos.getX(k), largo * t * (subida - .94 * t) - .38 * Math.abs(pos.getX(k)), largo * t);
    }
    geo.computeVertexNormals();
    pieza(g, geo, materialHojas('palma'), x + dx, altura - i * .017, z).rotation.y = angulo;
  }
}

let tronco;
function materialTronco(m) {
  if (!tronco) {
    tronco = m.madera.clone();
    tronco.color.setHex(0xb39874);
    tronco.map = lienzo(128, 256, ctx => {
      const azar = aleatorio(72);
      for (let i = 0; i < 32; i++) {
        ctx.fillStyle = 'hsl(28 20% ' + (40 + 35 * azar()) + '%)';
        ctx.fillRect(0, i * 8, 128, 8);
        ctx.fillStyle = '#49372e';
        ctx.fillRect(0, i * 8, 128, 1);
      }
    });
    tronco.map.wrapS = tronco.map.wrapT = T.RepeatWrapping;
    tronco.userData.uvMundo = 3.2;
    tronco.normalMap = null;
  }
  return tronco;
}
