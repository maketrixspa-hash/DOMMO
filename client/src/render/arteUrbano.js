import * as T from 'three';

// Todo está en coordenadas de la pared. El frente se orienta a +z local.
// El material usa profundidad y una sola cara para no atravesar casas.
const materiales = new Map();
const plano = new T.PlaneGeometry();
function pintura(g, clave, x, y, ancho, alto, proporcion, dibujar) {
  if (!materiales.has(clave)) {
    const lienzo = document.createElement('canvas');
    lienzo.width = 768;
    lienzo.height = 768 / proporcion;
    dibujar(lienzo.getContext('2d'), lienzo.width, lienzo.height);
    const map = new T.CanvasTexture(lienzo);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const material = new T.MeshStandardMaterial({
      map, roughness: .96, transparent: true, depthWrite: false, alphaTest: .12,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    material.userData.pintura = true;
    materiales.set(clave, material);
  }
  const marca = new T.Mesh(plano, materiales.get(clave));
  marca.position.set(x, y, .004);
  marca.scale.set(ancho, alto, 1);
  g.add(marca);
}

export function placa(g, nombre, x, y, ancho = 1.72) {
  pintura(g, 'placa:' + nombre, x, y, ancho, ancho / 5, 5, (ctx, w, h) => {
    ctx.fillStyle = '#102a39';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f7e7c1';
    ctx.lineWidth = 5;
    ctx.strokeRect(9, 9, w - 18, h - 18);
    ctx.fillStyle = '#fff5db';
    ctx.font = 'bold 66px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(nombre.toUpperCase(), w / 2, h / 2, w - 100);
    for (const dx of [26, w - 26]) {
      ctx.beginPath();
      ctx.arc(dx, h / 2, 6, 0, 2 * Math.PI);
      ctx.fill();
    }
  });
}

const paletas = {
  positano: ['#102c4a', '#25beae', '#ffd550', '#ff6037'],
  alseef: ['#17293e', '#00b2b6', '#ffc662', '#c74532'],
  nubia: ['#151442', '#43dacc', '#fff09d', '#ec5324'],
  kirribilli: ['#202840', '#cb96fc', '#ffbc65', '#d45982'],
  portuario: ['#102d48', '#0fc3c7', '#ffe681', '#fa4d5d'],
};

function aerosol(ctx, estilo, variante) {
  const [tinta, agua, dorado, sol] = paletas[estilo];
  let semilla = 192 + variante * 41;
  const azar = () => (semilla = (Math.imul(semilla, 1664525) + 1013904223) >>> 0) / 4294967296;
  const disco = (x, y, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const trazo = (d, color, ancho) => {
    const p = new Path2D(d);
    ctx.strokeStyle = color;
    ctx.lineWidth = ancho;
    ctx.stroke(p);
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Salpicaduras y goteos debajo de la plantilla.
  for (let i = 0; i < 230; i++) {
    const a = azar() * Math.PI * 2, r = .64 + azar() * .36;
    disco(384 + 355 * Math.cos(a) * r, 250 + 214 * Math.sin(a) * r,
      azar() ** 4 * 8 + 1, [agua, tinta, sol][i % 3]);
  }
  for (let i = 0; i < 25; i++) {
    const x = 120 + 515 * azar(), y = 346 + azar() * 140;
    const r = 1.2 + azar() * 2.5, color = i % 3 ? tinta : agua;
    ctx.fillStyle = color;
    ctx.fillRect(x, 305, r * 1.5, y - 305);
    disco(x + r * .75, y, r, color);
  }
  disco(413, 223, 173, tinta);
  disco(413, 223, 154, sol);
  disco(413, 218, 119, dorado);
  trazo('M85 345L290 314L180 239L646 308L454 350L615 381L232 372', tinta, 46);
  if (variante === 0) {
    // Ola de cresta blanca y contraluz.
    const curva = 'M97 332 Q215 362 294 242 C390 91 550 156 576 254 Q458 187 439 291 Q417 398 672 331';
    trazo(curva, tinta, 74);
    trazo(curva, agua, 47);
    trazo('M269 255 C365 129 465 92 567 201 M128 346 Q215 353 282 294 M459 324 Q533 366 613 339', '#fff2cc', 12);
    trazo('M317 363 Q378 323 388 251 M563 283 L606 301', dorado, 17);
  } else {
    // Golondrina con las alas abiertas.
    const vuelo = 'M79 120 Q226 128 343 237 L503 175 L677 90 L604 217 L480 260 L528 273 L488 295 L350 297 L174 404 L255 287 L144 238 Z';
    ctx.fillStyle = agua;
    ctx.fill(new Path2D(vuelo));
    trazo(vuelo, tinta, 21);
    trazo('M150 159 L300 239 M429 236 L609 151 L578 198 M293 302 L248 346', '#fff2cc', 15);
    disco(453, 261, 10, tinta);
    trazo('M78 252 L147 286 M131 288 L175 316 M552 271 L668 236', dorado, 11);
  }
  // Erosión irregular para que asomen estuco, ladrillo o piedra.
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#0009';
  for (let i = 0; i < 10000; i++) ctx.fillRect(azar() * 768, azar() * 512, azar() * 4, azar() * 3);
}

export function grafiti(g, estilo, variante, x, y, ancho) {
  pintura(g, estilo + variante, x, y, ancho, ancho / 1.5, 1.5, ctx => aerosol(ctx, estilo, variante));
}

// Para las arenas clásicas escogemos caras macizas de los modelos. Los datos
// de los rótulos antiguos indicaban puntos en el aire, a veces sobre portones.
export function arteArena(mapa) {
  const g = new T.Group();
  if (mapa.estiloBarrio || mapa.id === 'cerro_portuario') return g;
  const paredes = mapa.cajas.filter(b => !b.puerta && !b.vida && !b.y0 && b.y1 > 1.4 && Math.max(b.hw, b.hd) >= 1.3 &&
    (['muro_vecinal', 'muro_casa', 'muro_caseta', 'muro_local', 'murete_piedra', 'murete_volcanico',
      'nave_nevada', 'fachada_urbana', 'fachada_mall'].includes(b.visual) || (!b.visual && b.tipo === 'muro')));
  const rutas = mapa.rutas ?? [];
  // Como máximo tres referencias por mapa y una por pared.
  for (const [i, r] of rutas.entries()) {
    if (!paredes.length || i >= 3) break;
    const distancia = b => Math.hypot(r.paso[0] - b.cx, r.paso[1] - b.cz);
    paredes.sort((a, b) => distancia(a) - distancia(b));
    const b = paredes.shift();
    const frente = new T.Group();
    frente.position.set(b.cx, 0, b.cz);
    const giro = b.rot + (b.hd > b.hw ? Math.PI / 2 : 0);
    const mirandoAfuera = b.cx * Math.sin(giro) + b.cz * Math.cos(giro) > 0;
    frente.rotation.y = giro + (mirandoAfuera ? Math.PI : 0);
    const espesor = Math.min(b.hw, b.hd);
    const ancho = 2 * Math.max(b.hw, b.hd);
    const paneles = !b.visual || b.visual === 'fachada_urbana';
    const bahias = Math.max(1, Math.round(ancho / 4));
    const x = paneles && bahias % 2 === 0 ? ancho / bahias / 2 : 0;
    // La persiana ocupa 7,95 cm delante de la pared. Los muros de hormigón
    // del ferrocarril van 5 cm detrás de sus pilares.
    const persiana = b.visual === 'fachada_urbana';
    frente.translateZ(espesor + (persiana ? .0795 : !b.visual ? -.05 : 0));
    g.add(frente);
    const y = persiana ? b.y1 * .31 : b.visual === 'fachada_mall' ? b.y1 * .79 : Math.min(1.72, b.y1 * .47);
    if (i === 1) {
      grafiti(frente, 'portuario', mapa.id.length % 2, x, y, Math.min(ancho - .44, b.y1 * 1.04, persiana ? 2.3 : 2.78));
    } else {
      placa(frente, r.nombre, x, y);
    }
  }
  return g;
}
