import { definirMapa } from './construir.js';

const colores = ['#57bbed', '#ff865e', '#88d3a5'];
const pieza = (id, visual, x, z, w, d, h, extra = {}) => ({ id, tipo: 'estructura', visual, x, z, w, d, h, ...extra });
const madera = (id, x, z, w, d, h, rot = 0) => pieza(id, 'empalizada', x, z, w, d, h, { tipo: 'cobertura_alta', material: 'madera', rot });
const roca = (id, x, z, w, d, h, rot = 0) => pieza(id, 'peñasco', x, z, w, d, h, { tipo: h < 2.5 ? 'cobertura_baja' : 'cobertura_alta', rot });
const gemela = (b) => ({ ...b, id: `${b.id}_b`, x: -b.x, z: -b.z, rot: (b.rot ?? 0) + Math.PI });

function arena(meta, { ancho, largo, base, bordes, medios, lado, pasos, carteles = [] }) {
  const x = ancho / 2, z = largo / 2;
  const rutas = pasos.map(([nombre, px, pz], i) => ({ id: `ruta_${i + 1}`, nombre, color: colores[i], paso: [px, pz] }));
  const zona = (nombre, minX, maxX, minZ, maxZ) => ({ nombre, minX, maxX, minZ, maxZ });
  return definirMapa({
    habilitado: true, ...meta, carteles,
    limites: { minX: -x, maxX: x, minZ: -z, maxZ: z },
    suelo: [[-x, -z], [x, -z], [x, z], [-x, z]],
    apariciones: {
      A: { x: 0, z: base, yaw: 0, nombre: meta.extremos[0] },
      B: { x: 0, z: -base, yaw: Math.PI, nombre: meta.extremos[1] },
    },
    zonaDesempate: { x: pasos[1][1], z: pasos[1][2], radio: 1.15 },
    zonas: [
      zona(meta.extremos[0], -x, x, base - 3, z), zona(meta.extremos[1], -x, x, -z, -base + 3),
      zona(rutas[0].nombre, -x, -x * .34, -z, z), zona(rutas[2].nombre, x * .34, x, -z, z),
      zona(rutas[1].nombre, -x, x, -z, z),
    ],
    etiquetasPlano: [...rutas.map((r) => ({ nombre: r.nombre, x: r.paso[0], z: r.paso[1] + 4 })),
      { nombre: meta.extremos[0], x: 0, z: z - 1.5 }, { nombre: meta.extremos[1], x: 0, z: -z + 1.5 }],
    rutas, luces: [],
  }, [...bordes, ...medios, ...lado, ...lado.map(gemela)]);
}

function perimetro(x, z, visual, h, w = .65) {
  return [
    pieza('borde_este', visual, x - w / 2, 0, w, 2 * z, h, { tipo: 'muro' }),
    pieza('borde_sur', visual, 0, z - w / 2, 2 * x, w, h, { tipo: 'muro' }),
  ].flatMap((b) => [b, gemela(b)]);
}

export const torresDelPaine = arena({
  id: 'torres_del_paine', nombre: 'Torres del Paine', resumen: 'Macizo de granito y senderos patagónicos', ambiente: 'paine',
  extremos: ['Refugio Sur', 'Refugio Norte'],
}, {
  ancho: 43, largo: 56, base: 24,
  bordes: perimetro(21.5, 28, 'murete_piedra', 1.57, 1.0),
  medios: [roca('monolito', 0, 0, 6.4, 5.8, 4.2, .24)],
  lado: [
    roca('granito_ladera', -12, 8, 6, 5, 3.3, -.2), roca('granito_canal', 8, 11, 4.7, 6.2, 3.45, .42),
    roca('pedrera', -8, -11, 3.2, 4, 1.2, -.25), roca('granito_mirador', 12.6, -1.8, 3.3, 4.7, 2.95, .37),
    madera('refugio', 0, 16.6, 6.1, .32, 2.55),
  ],
  pasos: [['Sendero de la laguna', -17, 0], ['Paso del granito', -5.4, 0], ['Cornisa seca', 17, 0]],
  carteles: [['REFUGIO SUR', 0, 2.22, 16.79, 0], ['REFUGIO NORTE', 0, 2.22, -16.79, Math.PI]],
});

export const rapaNui = arena({
  id: 'rapa_nui', nombre: 'Rapa Nui · Costa de los Moáis', resumen: 'Pradera costera y roca volcánica', ambiente: 'rapanui',
  extremos: ['Senda Sur', 'Senda Norte'],
}, {
  ancho: 44, largo: 52, base: 22,
  bordes: perimetro(22, 26, 'murete_volcanico', 1.57, .95),
  medios: [roca('basalto_central', 0, 0, 6, 4.6, 3.5, -.34)],
  lado: [
    roca('basalto_costa', -13.2, 5.9, 4.8, 6.25, 2.9, -.12), roca('basalto_pasto', 11.2, 10.5, 6.5, 4.5, 3.3, .15),
    roca('basalto_bajo', -8.7, -7.3, 3.7, 2.9, 1, .32),
    pieza('pirca', 'murete_volcanico', 0, 14.8, 6.1, .86, 2.35, { tipo: 'cobertura_alta' }),
  ],
  pasos: [['Borde costero', -18, 0], ['Paso de lava', -5.8, 0], ['Senda de la pradera', 17, 0]],
});

export const calleVolcada = arena({
  id: 'calle_volcada', nombre: 'Calle Volcada', resumen: 'Autos volcados, veredas y medianera', ambiente: 'calle', superficie: 'hormigon',
  extremos: ['Cruce Sur', 'Cruce Norte'],
}, {
  ancho: 34, largo: 58, base: 24.5,
  bordes: perimetro(17, 29, 'fachada_urbana', 6.4, 1.35),
  medios: [pieza('paradero', 'quiosco_urbano', 0, 0, 3.4, 3.4, 2.76)],
  lado: [
    pieza('sedan', 'auto_techo', -5.8, 9.3, 1.91, 4.55, 1.48, { tipo: 'cobertura_baja', rot: .57 }),
    pieza('utilitario', 'auto_lado', 6.8, 3.9, 1.63, 4.75, 1.94, { tipo: 'cobertura_alta', rot: -.39 }),
    pieza('sedan_vereda', 'auto_techo', -12, -9.5, 1.86, 4.3, 1.46, { tipo: 'cobertura_baja', rot: 1.05 }),
    madera('cierre_obra', 0, 17.2, 6.4, .31, 2.6),
    pieza('contenedor_esquina', 'contenedor', 9.9, 17, 2.2, 3.8, 2.66, { rot: .06 }),
  ],
  pasos: [['Vereda oeste', -13.4, 0], ['Calzada', -3.65, 0], ['Vereda este', 13.4, 0]],
});

export const mall = arena({
  id: 'mall', nombre: 'Mall · Plaza Central', resumen: 'Atrio, vitrinas y galerías laterales', ambiente: 'mall', superficie: 'hormigon',
  extremos: ['Acceso Sur', 'Acceso Norte'],
}, {
  ancho: 42, largo: 52, base: 22,
  bordes: [...perimetro(21, 26, 'fachada_mall', 7.05, 1.4),
    pieza('techo_mall', 'techo_mall', 0, 0, 42, 52, .38, { y0: 7.05, tipo: 'techo' })],
  medios: [pieza('informacion', 'isla_mall', 0, 0, 5.5, 3.3, 2.8)],
  lado: [
    pieza('local', 'isla_mall', -10, 7.5, 5.5, 6.3, 3.45),
    pieza('columna', 'columna_mall', 10.9, 1.4, 1.35, 1.35, 7.05, { tipo: 'pilar' }),
    pieza('jardinera', 'jardinera_mall', 6, -6.6, 4, 1.5, 1.07, { tipo: 'cobertura_baja' }),
    pieza('acceso', 'isla_mall', 0, 14.7, 7.5, 2.3, 3.25),
  ],
  pasos: [['Galería oeste', -16.5, 0], ['Atrio central', -5.2, 0], ['Galería este', 16.5, 0]],
  carteles: [['ACCESO SUR', 0, 2.8, 15.86, 0], ['ACCESO NORTE', 0, 2.8, -15.86, Math.PI],
    ['INFORMACIÓN', 0, 2.46, 1.66, 0], ['INFORMACIÓN', 0, 2.46, -1.66, Math.PI]],
});

export const entreDosCasas = arena({
  id: 'entre_dos_casas', nombre: 'Entre Dos Casas', resumen: 'Patios, cierres de tabla y pasaje vecinal', ambiente: 'casas',
  extremos: ['Patio Sur', 'Patio Norte'],
}, {
  ancho: 32, largo: 42, base: 17.5,
  bordes: perimetro(16, 21, 'muro_vecinal', 2.3, .55),
  medios: [pieza('medianera', 'muro_vecinal', 0, 0, 5.7, 1.5, 2.65)],
  lado: [
    pieza('casa', 'casa_vecinal', -8.8, .8, 7.8, 10.4, 5.8),
    madera('porton', 0, 11.9, 5.8, .3, 2.35), madera('cerco_jardin', 8.2, 8.9, 5.7, .24, 1.64, .18),
    pieza('banco', 'jardinera_mall', -10, -8.8, 3.5, 1.2, 1.02, { tipo: 'cobertura_baja', rot: .2 }),
  ],
  pasos: [['Jardín oeste', -13.7, 0], ['Pasaje entre casas', -3.7, 0], ['Jardín este', 13.7, 0]],
});

export const arenasNuevas = [torresDelPaine, rapaNui, calleVolcada, mall, entreDosCasas];
