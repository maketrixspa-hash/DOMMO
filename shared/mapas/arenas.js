import { definirMapa, recinto } from './construir.js';
import { auto, erizo, escombros, parapetos, sacos, taludes, tanque } from './guerra.js';
import { zanjasGemelas } from '../trincheras.js';

const colores = ['#57bbed', '#ff865e', '#88d3a5'];
const pieza = (id, visual, x, z, w, d, h, extra = {}) => ({ id, tipo: 'estructura', visual, x, z, w, d, h, ...extra });
const madera = (id, x, z, w, d, h, rot = 0) => pieza(id, 'empalizada', x, z, w, d, h, { tipo: 'cobertura_alta', material: 'madera', rot });
const roca = (id, x, z, w, d, h, rot = 0) => pieza(id, 'peñasco', x, z, w, d, h, { tipo: h < 2.5 ? 'cobertura_baja' : 'cobertura_alta', rot });
const gemela = (b) => ({ ...b, id: `${b.id}_b`, x: -b.x, z: -b.z, rot: (b.rot ?? 0) + Math.PI });

// ---------------------------------------------------------------- estructuras que se recorren por dentro
// Todas son del lado A; el lado B las recibe con gemela (giro de 180°). Las puertas se abren con Usar.

// Local del mall: vitrina de vidrio con puerta corrediza de vidrio hacia el atrio y puerta de servicio a la galería.
// Adentro, un mesón bajo para cubrirse.
function localMall(id, x, z, w, d, h) {
  const vitrina = (c, ancho) => ({ c, ancho, y0: 0.5, y1: 2.6 });
  return [
    ...recinto({
      id, nombre: 'Local', x, z, w, d, h, grosor: 0.25, visual: 'muro_local',
      caras: {
        '+x': [{ c: 0, ancho: 1.6, y1: 2.5, puerta: { visual: 'puerta_vidrio', opaca: false } }, vitrina(-2.05, 1.9), vitrina(2.05, 1.9)],
        '-x': [{ c: 0, ancho: 1.2, y1: 2.3, puerta: { visual: 'puerta_metal' } }],
      },
      techo: { h: 0.3, visual: 'losa_mall' },
    }),
    // Vidrios de la vitrina: se ve y se dispara a través; se rompen.
    ...[-2.05, 2.05].map((c, i) => pieza(`${id}_vidrio_${i}`, 'vidrio_muelle', x + w / 2 - 0.125, z + c, .08, 1.9, 2.1,
      { tipo: 'vidrio', y0: .5, opaca: false, material: 'vidrio', vida: 45 })),
    pieza(`${id}_meson`, 'meson', x - .6, z + d / 2 - .75, 2.6, .7, 1.05, { tipo: 'cobertura_baja' }),
  ];
}

// Casa del pasaje: muros de estuco con puerta adelante y atrás, ventanas sin vidrio a la altura del pecho y
// techo a dos aguas. Adentro, una mesa.
function casaRecorrible(id, x, z, w, d, h) {
  const muro = 4.0, puerta = { visual: 'puerta_casa', material: 'madera' };
  const ventana = (c, ancho = 1.3) => ({ c, ancho, y0: 1.05, y1: 2.05 });
  return [
    ...recinto({
      id, nombre: 'Casa', x, z, w, d, h: muro, grosor: 0.3, visual: 'muro_casa',
      caras: {
        '+z': [{ c: w * .17, ancho: 1.1, y1: 2.2, puerta }, ventana(-w * .2, 1.8)],
        '-z': [{ c: w * .17, ancho: 1.1, y1: 2.2, puerta }, ventana(-w * .2, 1.8)],
        '+x': [ventana(-d * .3), ventana(d * .3)],
        '-x': [ventana(-d * .3), ventana(d * .3)],
      },
    }),
    pieza(`${id}_techo`, 'techo_casa', x, z, w, d, h - muro, { tipo: 'techo', y0: muro }),
    pieza(`${id}_mesa`, 'mesa', x - .4, z - .6, 1.8, 1.1, .95, { tipo: 'cobertura_baja' }),
  ];
}

// Caseta (muelle): puertas en los costados para cruzarla de oeste a este; los frentes siguen cerrados.
const caseta = (id, x, z, w, d, h) => recinto({
  id, nombre: 'Caseta', x, z, w, d, h, grosor: 0.22, visual: 'muro_caseta',
  caras: { '+x': [{ c: 0, ancho: 1.3, y1: 2.25, puerta: { visual: 'puerta_metal' } }], '-x': [{ c: 0, ancho: 1.3, y1: 2.25, puerta: { visual: 'puerta_metal' } }] },
  techo: { h: 0.2, visual: 'losa_caseta' },
});

// Contenedor abierto: se cruza por dentro. eje 'z': se entra por los extremos; 'x': por puertas en los costados.
// El techo se pisa (el del muelle tiene escalera).
function contenedorAbierto(id, x, z, w, d, h, { eje = 'z', puertas = false } = {}) {
  const puerta = puertas ? { visual: 'puerta_contenedor' } : undefined;
  const vano = (ancho) => ({ c: 0, ancho, y1: h - .25, ...(puerta ? { puerta } : {}) });
  return [
    // Dibujo del contenedor entero (no choca: lo hacen las piezas de abajo). abierta: el modo bloqueo no lo tapa.
    pieza(id, eje === 'z' ? 'contenedor_abierto' : 'contenedor_lateral', x, z, w, d, h, { colision: false, opaca: false, abierta: true }),
    ...recinto({
      id: `${id}_m`, nombre: 'Contenedor', x, z, w, d, h: h - .12, grosor: .1, visual: 'ninguno',
      caras: eje === 'z' ? { '+z': [vano(w - .2)], '-z': [vano(w - .2)] } : { '+x': [vano(1.5)], '-x': [vano(1.5)] },
      techo: { h: .12, visual: 'ninguno' },
    }),
  ];
}

// Paradero: techo sobre postes y panel central (corta la línea del eje); se pasa por debajo a ambos lados.
const paradero = (id, x, z) => [
  pieza(id, 'paradero', x, z, 3.6, 3.2, .16, { tipo: 'techo', y0: 2.55 }),
  pieza(`${id}_panel`, 'panel_paradero', x, z, 3.4, .22, 2.4, { tipo: 'cobertura_alta' }),
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => pieza(`${id}_poste_${i}`, 'ninguno', x + sx * 1.65, z + sz * 1.45, .12, .12, 2.55, { tipo: 'pilar' })),
];

// ruido: zonas del lado A donde hasta caminar se oye (grava, vidrio roto, chapa); se reflejan al lado B.
function arena(meta, { ancho, largo, base, bordes, medios, lado, pasos, carteles = [], ruido = [] }) {
  const x = ancho / 2, z = largo / 2;
  const rutas = pasos.map(([nombre, px, pz], i) => ({ id: `ruta_${i + 1}`, nombre, color: colores[i], paso: [px, pz] }));
  const zona = (nombre, minX, maxX, minZ, maxZ) => ({ nombre, minX, maxX, minZ, maxZ });
  return definirMapa({
    habilitado: true, ...meta, carteles,
    ruidosas: [...ruido, ...ruido.map((r) => ({ ...r, x: -r.x, z: -r.z }))],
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

// Escalera de peldaños macizos hacia +z o −z (cada uno sube 0,42 m: menos que el paso máximo de 0,45 m).
function escalera(id, x, zInicio, paso, peldanos, ancho = 1.4) {
  return Array.from({ length: peldanos }, (_, i) => pieza(`${id}_${i}`, 'escalera', x, zInicio + paso * i, ancho, Math.abs(paso), .42 * (i + 1), { tipo: 'escalera' }));
}

function perimetro(x, z, visual, h, w = .65) {
  return [
    pieza('borde_este', visual, x - w / 2, 0, w, 2 * z, h, { tipo: 'muro' }),
    pieza('borde_sur', visual, 0, z - w / 2, 2 * x, w, h, { tipo: 'muro' }),
  ].flatMap((b) => [b, gemela(b)]);
}

// Trincheras del lado A de Torres del Paine: la del frente, detrás del monolito, y la del flanco oeste, junto al sendero.
const TRINCHERAS_PAINE = [
  { x: -3, z: 11, w: 8, d: 2 }, { x: 2.5, z: 11, w: 3, d: 2, rampa: '+x' }, { x: -6, z: 13.5, w: 2, d: 3, rampa: '+z' },
  { x: -18, z: 0, w: 2, d: 6 }, { x: -18, z: 4.5, w: 2, d: 3, rampa: '+z' }, { x: -18, z: -4.5, w: 2, d: 3, rampa: '-z' },
];

export const torresDelPaine = arena({
  id: 'torres_del_paine', nombre: 'Torres del Paine', resumen: 'Macizo de granito y senderos patagónicos', ambiente: 'paine',
  extremos: ['Refugio Sur', 'Refugio Norte'], relieve: { alto: 1.5, largo: 15, fase: .5, zanjas: zanjasGemelas(TRINCHERAS_PAINE) },
}, {
  ancho: 43, largo: 56, base: 24,
  bordes: [...perimetro(21.5, 28, 'murete_piedra', 1.57, 1.0), ...taludes(TRINCHERAS_PAINE)],
  medios: [roca('monolito', 0, 0, 6.4, 5.8, 4.2, .24)],
  lado: [
    roca('granito_ladera', -12, 8, 6, 5, 3.3, -.2), roca('granito_canal', 8, 11, 4.7, 6.2, 3.45, .42),
    roca('pedrera', -8, -11, 3.2, 4, 1.2, -.25), roca('granito_mirador', 12.6, -1.8, 3.3, 4.7, 2.95, .37),
    madera('refugio', 0, 16.6, 6.1, .32, 2.55),
    ...parapetos([[-4.6, 9.72, 4, 0], [-16.72, 0, 4, Math.PI / 2]]),
  ],
  pasos: [['Sendero de la laguna', -18, 0], ['Paso del granito', -5.4, 0], ['Cornisa seca', 18, 0]],
  carteles: [['REFUGIO SUR', 0, 2.22, 16.79, 0], ['REFUGIO NORTE', 0, 2.22, -16.79, Math.PI]],
});

// Trincheras del lado A de Rapa Nui (el lado B recibe las mismas giradas): la del frente, en zigzag delante de la pirca, y
// la del flanco, a lo largo del borde costero.
const TRINCHERAS_RAPANUI = [
  { x: -3, z: 9, w: 12, d: 2 }, { x: 4.5, z: 9, w: 3, d: 2, rampa: '+x' },
  { x: -8, z: 11.5, w: 2, d: 3 }, { x: -8, z: 14.5, w: 2, d: 3, rampa: '+z' },
  { x: -18, z: 0, w: 2, d: 6 }, { x: -18, z: 4.5, w: 2, d: 3, rampa: '+z' }, { x: -18, z: -4.5, w: 2, d: 3, rampa: '-z' },
];

export const rapaNui = arena({
  id: 'rapa_nui', nombre: 'Rapa Nui · Costa de los Moáis', resumen: 'Pradera costera y roca volcánica', ambiente: 'rapanui', superficie: 'pasto',
  extremos: ['Senda Sur', 'Senda Norte'], relieve: { alto: 1.4, largo: 17, fase: 1.1, zanjas: zanjasGemelas(TRINCHERAS_RAPANUI) },
}, {
  ancho: 44, largo: 52, base: 22,
  bordes: [...perimetro(22, 26, 'murete_volcanico', 1.57, .95), ...taludes(TRINCHERAS_RAPANUI)],
  medios: [roca('basalto_central', 0, 0, 6, 4.6, 3.5, -.34)],
  lado: [
    roca('basalto_costa', -13.2, 5.9, 4.8, 6.25, 2.9, -.12), roca('basalto_pasto', 11.2, 10.5, 6.5, 4.5, 3.3, .15),
    roca('basalto_bajo', -8.7, -7.3, 3.7, 2.9, 1, .32),
    // Parapetos bajos de sacos (asoman 35 cm): de pie en la zanja se dispara por encima; donde no hay, se sale de un salto.
    ...parapetos([[-6.4, 7.72, 4, 0], [1, 7.72, 4, 0], [-16.7, .4, 4, Math.PI / 2]]),
    pieza('pirca', 'murete_volcanico', 0, 14.8, 6.1, .86, 2.35, { tipo: 'cobertura_alta' }),
  ],
  pasos: [['Borde costero', -18, 0], ['Paso de lava', -5.8, 0], ['Senda de la pradera', 18, 0]],
});

export const calleVolcada = arena({
  id: 'calle_volcada', nombre: 'Calle Volcada', resumen: 'Autos volcados, veredas y medianera', ambiente: 'calle', superficie: 'hormigon',
  extremos: ['Cruce Sur', 'Cruce Norte'],
}, {
  ancho: 34, largo: 58, base: 24.5,
  bordes: perimetro(17, 29, 'fachada_urbana', 6.4, 1.35),
  medios: paradero('paradero', 0, 0),
  lado: [
    // Autos quemados: volcados, de costado y sobre lo que queda de sus ruedas.
    auto('sedan', 'sedan', 'techo', -5.8, 9.3, .57), auto('utilitario', 'camioneta', 'lado', 6.8, 3.9, -.39),
    auto('sedan_vereda', 'sedan', 'pie', -12, -9.5, 1.05), auto('camioneta_esquina', 'camioneta', 'pie', 4.6, 12.6, 2.2),
    sacos('sacos_calzada', -1.6, 6.6, 4, .12), sacos('sacos_vereda', -14, 13.4, 2, 0), erizo('erizo_calzada', 2.6, 21.2, .5),
    escombros('escombros_vereda', 14.6, 9.4, .8),
    madera('cierre_obra', 0, 17.2, 6.4, .31, 2.6),
    ...contenedorAbierto('contenedor_esquina', 9.9, 17, 2.2, 3.8, 2.66),
    // Andamio de obra a 2,5 m sobre la vereda este: domina la calzada, pero arriba no hay dónde esconderse.
    pieza('carrito', 'carrito_sopaipillas', -9.6, 2, 1.1, 1.9, 1.15, { tipo: 'cobertura_baja' }),
    pieza('andamio', 'andamio', 14.1, -4, 3, 5, .3, { y0: 2.22, tipo: 'entrepiso' }),
    ...escalera('peldano_andamio', 15, 1.91, -.62, 6, 1.2),
  ],
  pasos: [['Vereda oeste', -13.4, 0], ['Calzada', -3.65, 0], ['Vereda este', 13.4, 0]],
  ruido: [{ x: 13.6, z: -4, hw: 2, hd: 3, material: 'grava' }],
});

export const mall = arena({
  id: 'mall', nombre: 'Mall · Plaza Central', resumen: 'Atrio, vitrinas y galerías laterales', ambiente: 'mall', superficie: 'baldosa',
  extremos: ['Acceso Sur', 'Acceso Norte'],
}, {
  ancho: 42, largo: 52, base: 22,
  bordes: [...perimetro(21, 26, 'fachada_mall', 7.05, 1.4),
    pieza('techo_mall', 'techo_mall', 0, 0, 42, 52, .38, { y0: 7.05, tipo: 'techo' })],
  medios: [pieza('informacion', 'isla_mall', 0, 0, 5.5, 3.3, 2.8)],
  lado: [
    ...localMall('local', -10, 7.5, 5.5, 6.3, 3.45),
    pieza('columna', 'columna_mall', 10.9, 1.4, 1.35, 1.35, 7.05, { tipo: 'pilar' }),
    pieza('jardinera', 'jardinera_mall', 6, -6.6, 4, 1.5, 1.07, { tipo: 'cobertura_baja' }),
    escombros('derrumbe', 14.6, -9.2, .5), escombros('derrumbe_centro', -4.6, 11.2, 2.1),
    pieza('acceso', 'isla_mall', 0, 14.7, 7.5, 2.3, 3.25),
  ],
  pasos: [['Galería oeste', -16.5, 0], ['Atrio central', -5.2, 0], ['Galería este', 16.5, 0]],
  carteles: [['ACCESO SUR', 0, 2.8, 15.86, 0], ['ACCESO NORTE', 0, 2.8, -15.86, Math.PI],
    ['INFORMACIÓN', 0, 2.46, 1.66, 0], ['INFORMACIÓN', 0, 2.46, -1.66, Math.PI]],
});

export const entreDosCasas = arena({
  id: 'entre_dos_casas', nombre: 'Entre Dos Casas', resumen: 'Patios, cierres de tabla y pasaje vecinal', ambiente: 'casas', superficie: 'pasto',
  extremos: ['Patio Sur', 'Patio Norte'],
}, {
  ancho: 32, largo: 42, base: 17.5,
  bordes: perimetro(16, 21, 'muro_vecinal', 2.3, .55),
  medios: [pieza('medianera', 'muro_vecinal', 0, 0, 5.7, 1.5, 2.65)],
  lado: [
    ...casaRecorrible('casa', -8.8, .8, 7.8, 10.4, 5.8),
    madera('porton', 0, 11.9, 5.8, .3, 2.35), madera('cerco_jardin', 8.2, 8.9, 5.7, .24, 1.64, .18),
    pieza('banco', 'jardinera_mall', -10, -8.8, 3.5, 1.2, 1.02, { tipo: 'cobertura_baja', rot: .2 }),
  ],
  pasos: [['Jardín oeste', -13.7, 0], ['Pasaje entre casas', -3.7, 0], ['Jardín este', 13.7, 0]],
});

// Mapa chico y vertical: pasarelas a 2,5 m a los costados y la torre de agua al centro tapando el eje.
export const torreDeAgua = arena({
  id: 'torre_de_agua', nombre: 'Torre de Agua', resumen: 'Mapa chico y vertical: pasarelas en altura y torre central', ambiente: 'torre',
  extremos: ['Portón Sur', 'Portón Norte'], superficie: 'hormigon',
}, {
  ancho: 30, largo: 40, base: 16.5,
  bordes: perimetro(15, 20, 'muro_vecinal', 3.2, .6),
  medios: [pieza('torre_agua', 'torre_agua', 0, 0, 3.6, 3.6, 6.5, { tipo: 'pilar' })],
  lado: [
    // Pasarela oeste en altura (se pasa por debajo) con baranda hacia el centro y su escalera.
    pieza('pasarela', 'entrepiso', -10.5, 3.5, 4, 6, .3, { y0: 2.22, tipo: 'entrepiso' }),
    pieza('baranda_pasarela', 'baranda', -8.6, 3.5, .12, 6, 1.0, { y0: 2.52, tipo: 'baranda' }),
    ...escalera('peldano', -11.8, 11.4, -.62, 6),
    pieza('estanque', 'cajas', 9, 8.5, 2.6, 2.6, 1.3, { tipo: 'cobertura_baja', vida: 260 }),
    madera('cierre', 0, 9.2, 5, .28, 2.4),
    pieza('bidones', 'cajas', 7.5, -4, 1.6, 1.6, 1.1, { tipo: 'cobertura_baja', vida: 180 }),
    // Callejón este: tabique y portón corredizo (E o Usar para abrir; cerrado, la madera deja pasar balas).
    pieza('tabique_callejon', 'muro_vecinal', 6.6, 2.5, 3.8, .3, 2.6, { tipo: 'muro' }),
    pieza('porton_callejon', 'puerta_corrediza', 11.6, 2.5, 5.6, .2, 2.5, { tipo: 'cobertura_alta', material: 'madera', puerta: true }),
    // Ducto de flanqueo junto al muro oeste: hay que ir agachado y el piso de chapa suena.
    pieza('ducto_tabique', 'muro_vecinal', -12.9, 3, .2, 8, 2.4, { tipo: 'muro' }),
    pieza('ducto_techo', 'techo_ducto', -13.65, 3, 1.5, 8, .25, { y0: 1.45, tipo: 'techo' }),
  ],
  pasos: [['Bajo la pasarela', -10.5, 0], ['Patio de la torre', -3.9, 0], ['Callejón este', 11.2, 0]],
  ruido: [{ x: -13.65, z: 3, hw: .75, hd: 4, material: 'chapa' }],
  carteles: [['PORTÓN SUR', 0, 2.6, 19.6, 0], ['PORTÓN NORTE', 0, 2.6, -19.6, Math.PI]],
});

// Muelle con agua baja en las orillas y vitrinas de vidrio: se ve a través y las balas también pasan.
export const muelleDeVidrio = {
  ...arena({
    id: 'muelle_de_vidrio', nombre: 'Muelle de Vidrio', resumen: 'Orillas con agua y vitrinas que no paran las balas', ambiente: 'muelle',
    extremos: ['Embarcadero Sur', 'Embarcadero Norte'], superficie: 'madera',
  }, {
    ancho: 36, largo: 50, base: 21,
    bordes: perimetro(18, 25, 'muro_vecinal', 2.6, .6),
    medios: caseta('caseta', 0, 0, 4.6, 4.6, 3.1),
    lado: [
      pieza('vitrina', 'vidrio_muelle', -6.5, 7.5, 5.5, .16, 2.6, { tipo: 'vidrio', opaca: false, material: 'vidrio', vida: 45 }),
      pieza('vitrina_lateral', 'vidrio_muelle', 7, -2.5, .16, 5, 2.6, { tipo: 'vidrio', opaca: false, material: 'vidrio', vida: 45 }),
      ...contenedorAbierto('contenedor_muelle', 10.5, 9.5, 2.4, 6, 2.6, { eje: 'x', puertas: true }),
      // Escalera al techo del contenedor: mirador sobre la orilla este.
      ...escalera('peldano_contenedor', 10.5, 3.09, .62, 6),
      { ...madera('pallets', -11, -7, 3, 1.2, 1.25), vida: 220 },
      pieza('cajas_pesca', 'cajas', 4, 15, 2.2, 1.4, 1.2, { tipo: 'cobertura_baja', vida: 200 }),
    ],
    pasos: [['Orilla oeste', -15.5, 0], ['Paseo de vitrinas', -4.4, 0], ['Orilla este', 15.5, 0]],
    ruido: [{ x: -6.5, z: 8.6, hw: 2.8, hd: .9, material: 'vidrio' }],
    carteles: [['EMBARCADERO SUR', 0, 2.6, 24.6, 0], ['EMBARCADERO NORTE', 0, 2.6, -24.6, Math.PI]],
  }),
  agua: [{ x: -15.5, z: 0, hw: 2.4, hd: 24.3 }, { x: 15.5, z: 0, hw: 2.4, hd: 24.3 }],
};

// Mapas largos solo de francotirador (~100 m entre bases): rocas espaciadas para avanzar de cubierta en cubierta.
// Solo se juegan con el francotirador: la fila competitiva de francotirador usa únicamente estos mapas.
const soloFrancotirador = { soloArma: 'sniper', francotirador: true };

// Trincheras largas del lado A: una cruza el valle de costado y la otra acerca al frente sin exponerse.
const TRINCHERAS_VALLE = [
  { x: 1, z: 14, w: 12, d: 2 }, { x: 8.5, z: 14, w: 3, d: 2, rampa: '+x' }, { x: -6.5, z: 14, w: 3, d: 2, rampa: '-x' },
  { x: -7, z: 32, w: 2, d: 10 }, { x: -7, z: 38.5, w: 2, d: 3, rampa: '+z' }, { x: -7, z: 25.5, w: 2, d: 3, rampa: '-z' },
];
const TRINCHERAS_COSTA = [
  { x: 2, z: 19, w: 12, d: 2 }, { x: 9.5, z: 19, w: 3, d: 2, rampa: '+x' }, { x: -5, z: 17, w: 2, d: 6 }, { x: -5, z: 12.5, w: 2, d: 3, rampa: '-z' },
  { x: 4, z: 38, w: 2, d: 10 }, { x: 4, z: 44.5, w: 2, d: 3, rampa: '+z' }, { x: 4, z: 31.5, w: 2, d: 3, rampa: '-z' },
];

export const valleDelGlaciar = arena({
  id: 'valle_del_glaciar', nombre: 'Valle del Glaciar', resumen: 'Solo francotirador · valle largo con morrenas', ambiente: 'paine',
  extremos: ['Campamento Sur', 'Campamento Norte'], relieve: { alto: 1.8, largo: 21, fase: .35, zanjas: zanjasGemelas(TRINCHERAS_VALLE) }, ...soloFrancotirador,
}, {
  ancho: 40, largo: 110, base: 50,
  bordes: [...perimetro(20, 55, 'murete_piedra', 1.57, 1.0), ...taludes(TRINCHERAS_VALLE)],
  medios: [roca('morrena_central', 0, 0, 7, 5, 4.4, .2)],
  lado: [
    madera('refugio_valle', 0, 46, 6, .32, 2.55),
    roca('bloque_campamento', -11, 40, 4, 3.5, 2.9, .1), roca('pedrera_campamento', 14, 37, 3, 3, 1.2, -.3),
    roca('bloque_bajo', 8, 30, 5, 3, 1.3, -.2), roca('bloque_ladera', -4, 22, 3.6, 4, 3.2, .3),
    roca('bloque_este', 13, 15, 4.2, 4.8, 3.4, -.15), roca('pedrera_oeste', -13, 9, 3.2, 3, 1.1, .2),
    ...parapetos([[-2.4, 12.72, 4, 0], [4.4, 12.72, 4, 0], [-5.72, 32, 4, Math.PI / 2]]),
  ],
  pasos: [['Ladera oeste', -15.4, 0], ['Morrena central', -5.5, 0], ['Ladera este', 15.4, 0]],
});

export const costaLarga = arena({
  id: 'costa_larga', nombre: 'Costa Larga · Rapa Nui', resumen: 'Solo francotirador · pradera costera de punta a punta', ambiente: 'rapanui', superficie: 'pasto',
  extremos: ['Caleta Sur', 'Caleta Norte'], relieve: { alto: 1.6, largo: 24, fase: .9, zanjas: zanjasGemelas(TRINCHERAS_COSTA) }, ...soloFrancotirador,
}, {
  ancho: 44, largo: 120, base: 55,
  bordes: [...perimetro(22, 60, 'murete_volcanico', 1.57, .95), ...taludes(TRINCHERAS_COSTA)],
  medios: [], // sin roca central (la sacó el usuario): las rocas de los costados dan la cobertura
  lado: [
    pieza('pirca_caleta', 'murete_volcanico', 0, 51, 6.1, .86, 2.35, { tipo: 'cobertura_alta' }),
    roca('basalto_caleta', -12, 45, 4.5, 4, 3, -.1), roca('basalto_bajo_caleta', 10, 38, 5, 3.2, 1.2, .2),
    roca('basalto_medio', -6, 27, 3.8, 4.4, 3.3, .35), roca('basalto_pradera', 14, 18, 4.6, 5, 3.4, -.2),
    roca('basalto_costa_baja', -15, 12, 3.4, 2.8, 1.1, .1), roca('basalto_chico', 5, 9, 3, 2.6, 1, .3),
    ...parapetos([[-1.6, 17.72, 4, 0], [5, 17.72, 4, 0], [5.28, 38, 4, Math.PI / 2]]),
  ],
  pasos: [['Borde costero', -18, 0], ['Ahu central', -7, 0], ['Senda de la pradera', 18.4, 0]],
});

export const mapasFrancotirador = [valleDelGlaciar, costaLarga];
// Trinchera del lado A de Egipto: cruza el patio del obelisco de costado, con salida en rampa por los dos extremos.
const TRINCHERAS_EGIPTO = [{ x: 6, z: 5, w: 8, d: 2 }, { x: 11.5, z: 5, w: 3, d: 2, rampa: '+x' }, { x: .5, z: 5, w: 3, d: 2, rampa: '-x' }];
const columna = (id, x, z, h = 4.7, w = 1.35) => pieza(id, h < 4 ? 'columna_rota' : 'columna_templo', x, z, w, w, h, { tipo: 'pilar' });

export const egipto = arena({
  id: 'egipto', nombre: 'Egipto · Templo del Desierto', resumen: 'Ruinas, esfinges y trincheras frente a las pirámides', ambiente: 'egipto', superficie: 'tierra',
  extremos: ['Campamento Sur', 'Campamento Norte'], relieve: { alto: 2.4, largo: 19, fase: .8, zanjas: zanjasGemelas(TRINCHERAS_EGIPTO) },
}, {
  ancho: 46, largo: 60, base: 26,
  bordes: [...perimetro(23, 30, 'muro_desierto', 1.75, 1), ...taludes(TRINCHERAS_EGIPTO)],
  medios: [pieza('obelisco', 'obelisco', 0, 0, 5, 5, 11.5)],
  lado: [
    pieza('pilono', 'muro_templo', 0, 18.4, 7, 1, 3, { tipo: 'cobertura_alta' }),
    pieza('esfinge', 'esfinge', -7.6, 10.6, 2.6, 6.7, 3.66, { tipo: 'cobertura_alta', rot: -.12 }),
    // Sala hipóstila en ruinas: ocho columnas (dos quebradas) y los dinteles que siguen en pie.
    ...[[9.6, 10, 4.7], [13.4, 10, 4.7], [17.2, 10, 2.1], [9.6, 14.4, 1.5], [13.4, 14.4, 4.7], [17.2, 14.4, 4.7]].map(([x, z, h], i) => columna(`columna_${i}`, x, z, h)),
    pieza('arquitrabe_a', 'arquitrabe', 11.5, 10, 5.2, 1.2, .75, { y0: 4.7, tipo: 'techo' }),
    pieza('arquitrabe_b', 'arquitrabe', 15.3, 14.4, 5.2, 1.2, .75, { y0: 4.7, tipo: 'techo' }),
    pieza('tambor', 'tambor_caido', 5.4, 13.6, 1.35, 2.4, 1.35, { tipo: 'cobertura_baja', rot: .7 }),
    // Capilla: se cruza por dentro, con una ventana hacia el patio.
    ...recinto({ id: 'capilla', nombre: 'Capilla', x: -17.4, z: 13.5, w: 6.4, d: 7.6, h: 3.5, grosor: .5, visual: 'muro_templo',
      caras: { '-z': [{ c: 0, ancho: 1.7, y1: 2.5 }], '+z': [{ c: .8, ancho: 1.7, y1: 2.5 }], '+x': [{ c: -.6, ancho: 1.5, y0: 1.05, y1: 2.1 }] },
      techo: { h: .4, visual: 'losa_templo', alero: .12 } }),
    tanque('tanque', 13.2, -3, 1.2), sacos('sacos_patio', -3, 13.6, 4, .1), sacos('sacos_flanco', -18.6, 4.6, 4, 0), sacos('sacos_columnas', 19.4, 6.4, 2, 0),
    ...parapetos([[2.6, 3.72, 2, 0], [7.4, 3.72, 4, 0]]),
    erizo('erizo_a', -12, 20.5, .3), escombros('bloques_caidos', 18.4, 18.6, .5),
  ],
  pasos: [['Capilla y esfinges', -19, 0], ['Patio del obelisco', -5, 0], ['Sala de columnas', 19, 0]],
});

export const arenasNuevas = [torresDelPaine, rapaNui, calleVolcada, mall, entreDosCasas, torreDeAgua, muelleDeVidrio, egipto, ...mapasFrancotirador];

// Mapa hecho en el editor: piezas del lado A ({tipo, x, z, w, d, rot}) que se reflejan por el centro.
// Tipos: muro (3,2 m), alta (1,9 m), baja (1,1 m), vidrio (se rompe), madera (se rompe), puerta (corrediza).
export const PIEZAS_EDITOR = {
  muro: { nombre: 'Muro', h: 3.2, visual: 'muro_vecinal', extra: { tipo: 'muro' } },
  alta: { nombre: 'Cobertura alta', h: 1.9, visual: 'cajas', extra: { tipo: 'cobertura_alta' } },
  baja: { nombre: 'Cobertura baja', h: 1.1, visual: 'cajas', extra: { tipo: 'cobertura_baja' } },
  vidrio: { nombre: 'Vitrina (se rompe)', h: 2.6, visual: 'vidrio_muelle', extra: { tipo: 'vidrio', opaca: false, material: 'vidrio', vida: 45 } },
  madera: { nombre: 'Tablas (se rompen)', h: 2.4, visual: 'empalizada', extra: { tipo: 'cobertura_alta', material: 'madera', vida: 240 } },
  puerta: { nombre: 'Portón corredizo', h: 2.5, visual: 'puerta_corrediza', extra: { tipo: 'cobertura_alta', material: 'madera', puerta: true } },
};
export const TAMANOS_EDITOR = { chico: [30, 40], mediano: [34, 50], grande: [40, 58] };

export function mapaDelEditor({ nombre = 'Mi mapa', tamano = 'chico', piezas = [], pasos }) {
  const [ancho, largo] = TAMANOS_EDITOR[tamano] ?? TAMANOS_EDITOR.chico;
  const x = ancho / 2;
  return arena({
    id: 'mapa_propio', nombre: String(nombre).slice(0, 32) || 'Mi mapa', resumen: 'Hecho en el editor', ambiente: 'propio',
    extremos: ['Base Sur', 'Base Norte'], superficie: 'hormigon', habilitado: false, propio: true,
  }, {
    ancho, largo, base: largo / 2 - 3.5,
    bordes: perimetro(x, largo / 2, 'muro_vecinal', 3.2, .6),
    medios: [],
    lado: piezas.filter((p) => PIEZAS_EDITOR[p.tipo]).map((p, i) => {
      const t = PIEZAS_EDITOR[p.tipo];
      return pieza(`pieza_${i}`, t.visual, +p.x, +p.z, Math.max(.2, +p.w), Math.max(.2, +p.d), t.h, { ...t.extra, rot: +p.rot || 0 });
    }),
    pasos: pasos ?? [['Flanco oeste', -x * .7, 0], ['Centro', -x * .2, 0], ['Flanco este', x * .7, 0]],
  });
}
