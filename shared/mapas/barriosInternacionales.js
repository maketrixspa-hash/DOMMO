import { abrirVentanas } from './ventanas.js';
import { definirMapa, recinto } from './construir.js';

const acceso = { c: 0, ancho: 2.15, y1: 2.65 };
const caja = (id, x, z, w, d, y0, h, visual, tipo = 'estructura') =>
  ({ id, x, z, w, d, y0, h, visual, tipo, opaca: visual !== 'barrio_reja' });

// Coordenadas locales de cada casa. La escalera arranca fuera de la cruz que
// une sus cuatro portales. Hay un descanso transitable después del último peldaño.
function escalera(b, terraza) {
  const sz = Math.sign(b.z), sx = Math.sign(b.x) || sz;
  const altura = terraza ? b.h + .22 : 3.48;
  const largo = terraza ? 5.2 : 4.85;
  return {
    x: terraza ? sx * 1.45 : sx * (b.w / 2 - 1.82),
    z: terraza ? sz * (b.d / 2 - 1.82) : sz * 1.45,
    dx: terraza ? sx : 0, dz: terraza ? 0 : sz,
    ancho: 1.72, largo, altura, pasos: Math.ceil(altura / .20), terraza,
  };
}

function construirSubida(b) {
  const a = b.escalera;
  const piezas = [];
  const pieza = (id, x, z, w, d, y, h, mat, tipo) =>
    piezas.push(caja(b.id + '_' + id, b.x + x, b.z + z, w, d, y, h, mat, tipo));

  // Cuatro rectángulos alrededor del hueco real en la losa. También se usan
  // para la colisión del techo, de modo que se puede subir y bajar de pie.
  const cx = a.x + a.dx * a.largo / 2, cz = a.z + a.dz * a.largo / 2;
  const w = a.dx ? a.largo : a.ancho + .18, d = a.dz ? a.largo : a.ancho + .18;
  const luzX = b.w - (a.terraza ? 0 : .5), luzZ = b.d - (a.terraza ? 0 : .5);
  const piso = (id, x, z, ancho, fondo) =>
    pieza('losa_' + id, x, z, ancho, fondo, a.altura - .22, .22, a.terraza ? 'barrio_azotea' : 'barrio_piso', 'entrepiso');
  for (const s of [-1, 1]) {
    const ancho = (luzX - w) / 2 - s * cx, fondo = (luzZ - d) / 2 - s * cz;
    piso('x' + s, s * (luzX - ancho) / 2, 0, ancho, luzZ);
    piso('z' + s, cx, s * (luzZ - fondo) / 2, w, fondo);
    const margen = s * (a.ancho / 2 + .12);
    pieza('guardia' + s, cx + a.dz * margen, cz - a.dx * margen, a.dx ? a.largo : .05,
      a.dz ? a.largo : .05, a.altura, .94, 'barrio_reja', 'baranda');
  }
  pieza('guardia_trasera', a.x - .05 * a.dx, a.z - .05 * a.dz,
    a.dx ? .05 : w + .06, a.dz ? .05 : d + .06, a.altura, .94, 'barrio_reja', 'baranda');
  const huella = a.largo / a.pasos;
  for (let i = 0; i < a.pasos; i++) {
    const t = huella * (i + .5);
    pieza('escalon_' + i, a.x + t * a.dx, a.z + t * a.dz,
      a.dx ? huella : a.ancho, a.dz ? huella : a.ancho,
      0, a.altura * (i + 1) / a.pasos, 'barrio_escalon', 'escalera');
  }
  if (a.terraza) {
    // Pretiles y torre de viento en el rincón opuesto a la escalera.
    for (const s of [-1, 1]) {
      pieza('pretil_x' + s, s * (b.w / 2 - .1), 0, .2, b.d, a.altura, .64, 'barrio_pretil', 'baranda');
      pieza('pretil_z' + s, 0, s * (b.d / 2 - .1), b.w - .4, .2, a.altura, .64, 'barrio_pretil', 'baranda');
    }
    b.torre = { x: -a.dx * (b.w / 2 - 2.23), z: -Math.sign(a.z) * (b.d / 2 - 2), h: 2.8 + b.color * .34 };
    pieza('torre', b.torre.x, b.torre.z, 1.85, 1.85, a.altura, b.torre.h, 'barrio_torre');
  } else {
    const s = -Math.sign(b.x);
    pieza('balcon', s * (b.w / 2 + .78), 0, 1.56, 3.6, a.altura - .18, .18, 'barrio_balcon', 'entrepiso');
    pieza('frente', s * (b.w / 2 + 1.51), 0, .1, 3.6, a.altura, .97, 'barrio_reja', 'baranda');
    for (const k of [-1, 1]) {
      pieza('lateral' + k, s * (b.w / 2 + .78), k * 1.75, 1.56, .1, a.altura, .97, 'barrio_reja', 'baranda');
    }
  }
  return piezas;
}

function casa(b, estilo) {
  const caras = { '+z': [acceso], '-z': [acceso], '+x': [acceso], '-x': [acceso] };
  if (estilo === 'positano' || estilo === 'alseef') {
    b.escalera = escalera(b, estilo === 'alseef');
    if (!b.escalera.terraza) {
      b.salida = b.x > 0 ? '-x' : '+x';
      const y0 = b.escalera.altura;
      caras[b.salida].push({ c: 0, ancho: 2.15, y0, y1: y0 + 2.36 });
    }
  }
  const muros = recinto({
    ...b, nombre: 'Edificio abierto', grosor: .26,
    visual: 'barrio_fachada_' + b.color, caras: abrirVentanas(caras, b, estilo),
    techo: b.escalera?.terraza ? null : { h: .22, visual: 'barrio_techo' },
  });
  if (b.escalera) muros.push(...construirSubida(b));
  return muros;
}

// Una sola definición para el modelo 3D, las colisiones y la visibilidad.
// Los extremos bajos quedan junto a piezas altas, con huecos para rodearlas.
function refugios(estilo, edificios) {
  const piezas = [];
  const agregar = (visual, x, z, w, d, h, rot = 0, y = 0) => {
    const tipo = h >= 1.8 ? 'cobertura_alta' : 'cobertura_baja';
    piezas.push({ ...caja('refugio_' + piezas.length, x, z, w, d, y, h, 'barrio_' + visual, tipo), rot });
  };
  for (const s of [-1, 1]) {
    if (estilo === 'positano') {
      agregar('biombo', s * 1.06, s * 6.5, 1.4, .54, 2.14, -.18);
      agregar('macetero', s * 3.62, s * 16.86, .94, 2.16, 1.31);
      agregar('macetero', s * 6.6, s * 1.94, 2.5, .84, 1.3, .17);
      agregar('biombo', s * 11, -s * 5.68, 2.7, .68, 2.36, -.48);
      agregar('macetero', s * 11.98, -s * 7.27, .86, 2.3, 1.33);
      agregar('biombo', s * 11.95, s * 22.9, 3.3, .68, 2.28);
    } else if (estilo === 'alseef') {
      agregar('zoco', s * 13.27, s * .82, 2.39, 1.23, 2.35, s * Math.PI / 2);
      agregar('cajones', s * 15, s * 1.62, 2.21, .84, 1.34);
      agregar('cajones', s * 4.25, -s * 1.75, 2.32, .95, 1.32, .19);
      agregar('zoco', s * 23.87, -s * 1.92, 2.48, 1.1, 2.18, s < 0 ? Math.PI : 0);
      agregar('biombo', s * 9.94, s * 4.76, 1.53, .82, 2.05, .27);
      agregar('cajones', s * 21.96, s * 15.16, 2.29, 1.29, 1.31);
    } else if (estilo === 'nubia') {
      agregar('nubio', -s * 1.13, 4 + s * 7.72, 3.68, .74, 2.43, s * .22);
      agregar('macetero', -s * 3.16, 4 + s * 6.72, .92, 2.14, 1.32);
      agregar('nubio', s * 5.28, 4 + s * 3.05, 2.8, .68, 2.26, .96);
      agregar('macetero', s * 4.52, 4 - s * 2.7, 2.49, .78, 1.31, -.91);
      agregar('nubio', s * 16.25, -7.13, 2.81, .8, 2.16, s * .59);
      agregar('cajones', s * 10.68, 14.7, 2.1, 1.45, 1.32);
    } else {
      agregar('furgon', -s * .6, s * 12.74, 1.93, 4.43, 2.1, s < 0 ? Math.PI : 0);
      agregar('macetero', s * 1.61, s * 22.96, 1.31, 2.46, 1.33);
      agregar('biombo', s * 1.68, s * 3.14, 1.4, .61, 2.23, .3);
      agregar('macetero', -11.71, s * 2.26, 2.64, 1.1, 1.28);
      agregar('biombo', 13.82, s * 10, 2.32, .57, 2.29, .42);
    }
  }
  for (const b of edificios) {
    if (!b.escalera) continue;
    const a = b.escalera;
    if (a.terraza) {
      agregar('biombo', b.x + a.dx * 4.28, b.z - Math.sign(a.z) * (b.d / 2 - 1.36), 2.46, .46, 1.97, .16, a.altura);
      agregar('cajones', b.x - a.dx * 3.22, b.z + Math.sign(a.z) * 1.95, 2.14, .9, 1.29, 0, a.altura);
    } else {
      agregar('biombo', b.x - Math.sign(b.x) * 2.23, b.z - a.dz * 3.67, .48, 2.39, 2.1, 0, a.altura);
      agregar('macetero', b.x - Math.sign(b.x) * 2.6, b.z + a.dz * 4.3, 1.9, .78, 1.24, 0, a.altura);
    }
  }
  return piezas;
}

function barrio({ id, nombre, resumen, suelo, casas, caminos, estilo, centro = [0, 0] }) {
  const edificios = casas.map(([x, z, w, d, h], i) => ({ id: id + '_' + i, x, z, w, d, h, color: i % 4 }));
  const muros = edificios.flatMap(b => casa(b, estilo));
  const rutas = caminos.map(([nombre, puntos], i) => ({
    id: i ? 'interior_' + i : 'calle', nombre, color: ['#86c9a1', '#8abfed', '#f4b783'][i],
    paso: puntos[Math.floor(puntos.length / 2)], puntos,
  }));
  const aparicion = (p, q, nombre) => ({ x: p[0], z: p[1], yaw: Math.atan2(p[0] - q[0], p[1] - q[1]), nombre });
  const via = rutas[0].puntos;
  const xs = suelo.map(p => p[0]), zs = suelo.map(p => p[1]);
  const limites = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  const borde = suelo.map(([x, z], i) => {
    const [u, v] = suelo[(i + 1) % suelo.length];
    const largo = Math.hypot(u - x, v - z);
    return { ...caja('limite_' + i, (x + u) / 2, (z + v) / 2, largo + .25, .5, 0, 3,
      x === limites.maxX && u === x ? 'barrio_costa' : 'muro'), rot: Math.atan2(z - v, u - x) };
  });
  return definirMapa({
    id, nombre, resumen, habilitado: true, prototipo: true, estiloBarrio: estilo, edificios, limites, suelo,
    apariciones: { A: aparicion(via[0], via[1], 'Entrada A'), B: aparicion(via.at(-1), via.at(-2), 'Entrada B') },
    rutas, etiquetasPlano: rutas.map(r => ({ nombre: r.nombre, x: r.paso[0], z: r.paso[1] })),
    zonas: [...edificios.map((b, i) => ({ nombre: 'Casa ' + (i + 1), minX: b.x - b.w / 2, maxX: b.x + b.w / 2,
      minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 })), { nombre: rutas[0].nombre, ...limites }],
    luces: [], carteles: [], zonaDesempate: { x: centro[0], z: centro[1], radio: 1.15 },
  }, [...muros, ...borde, ...refugios(estilo, edificios)]);
}

export const barriosInternacionales = [
  barrio({
    id: 'napoles', nombre: 'ITALY', resumen: 'Costa amalfitana · Calle en zigzag y balcones transitables',
    estilo: 'positano',
    suelo: [[-18, -29], [9, -29], [14, -20], [14, -4], [19, 3], [19, 23], [13, 29], [-10, 29], [-14, 18], [-14, 3], [-18, -4]],
    casas: [[-9, -12, 9.5, 17, 7], [4, -12, 8.6, 16, 6.6], [-4, 12, 8.6, 16, 6.7], [9, 12, 9.5, 17, 7.25]],
    caminos: [
      ['Via del Mare', [[2.35, 25], [2.35, 0], [0, 0], [-2.35, 0], [-2.35, -25]]],
      ['Patios', [[-4, 25], [-4, 12], [-4, 1], [-9, 1], [-9, -25]]],
      ['Talleres', [[9, 25], [9, 0], [4, 0], [4, -12], [4, -25]]],
    ],
  }),
  barrio({
    id: 'dubai', nombre: 'DUBAI', resumen: 'Al Seef · Zoco, azoteas y paseo del canal',
    estilo: 'alseef',
    suelo: [[-35, -12], [-28, -21], [14, -21], [14, -18], [33, -18], [33, 17], [11, 17], [6, 21], [-27, 21], [-35, 14]],
    casas: [[-20, -8, 17, 10, 3.7], [0, -11, 16.6, 10, 4.1], [20, -8, 17, 9, 3.8],
      [-20, 9, 16.6, 11, 4.05], [0, 9, 17, 12, 3.65], [20, 9, 16.6, 9, 4.25]],
    caminos: [
      ['Paseo del canal', [[-31, 0], [-19, 0], [-19, 1.33], [-8, 1.33], [0, 0], [8, -1.33], [19, -1.33], [19, 0], [30.5, 0]]],
      ['Mercado textil', [[-31, -8], [-10, -8], [-10, -11], [0, -11], [10, -11], [10, -8], [30.5, -8]]],
      ['Galerías', [[-31, 9], [0, 9], [30.5, 9]]],
    ],
  }),
  barrio({
    id: 'el_cairo', nombre: 'Gharb Soheil', resumen: 'Asuán · Plaza circular y tres patios nubios',
    estilo: 'nubia', centro: [0, 4],
    suelo: [[-25, -7], [-10, -23], [10, -23], [24, -8], [24, 12], [12, 23], [-11, 23], [-25, 11]],
    casas: [[-14, 5, 11, 15, 5.6], [13.5, 6, 12, 12, 4.65], [0, -12, 14, 11, 5.35]],
    caminos: [
      ['Plaza del Nilo', [[0, 20], [0, 15], [1.82, 15], [1.82, 8], [0, 4], [-1.82, 0], [-1.82, -5.35], [0, -5.35], [0, -20]]],
      ['Patio azul', [[-14, 17], [-14, 5], [-14, -4], [-9, -4], [-9, -18]]],
      ['Patio del sol', [[13.5, 17], [13.5, 6], [13.5, -3], [9, -3], [9, -18]]],
    ],
  }),
  barrio({
    id: 'sidney', nombre: 'Kirribilli', resumen: 'Sídney · Avenida de los jacarandás y cruce del puerto',
    estilo: 'kirribilli',
    suelo: [[-15, -31], [16, -31], [16, 30], [-15, 31], [-15, 9], [-21, 4], [-21, -4], [-15, -9]],
    casas: [[-7, -21, 7, 9, 4.6], [-7, -9, 7, 10, 5.2], [-7, 9, 7, 10, 4.7], [-7, 21, 7, 9, 5.1],
      [8, -19, 8, 12, 4.9], [8, 0, 8, 11, 5.1], [8, 18, 8, 11, 4.6]],
    caminos: [
      ['Jacarandás', [[.25, 28], [.25, 18], [1.31, 18], [1.31, 7], [.25, 0], [-1.18, -7], [-1.18, -18], [.25, -18], [.25, -28]]],
      ['Casas en hilera', [[-7, 28], [-7, 0], [-7, -28]]],
      ['Pasaje del puerto', [[-18, 0], [8, 0], [14, 0]]],
    ],
  }),
];
