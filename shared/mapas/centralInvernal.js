// CENTRAL INVERNAL — estación hidroeléctrica nevada (segundo mapa, habilitado en la entrega 3).
// Casas de máquinas al norte y al sur (apariciones), sala de turbinas central cerrada y dos pasarelas laterales elevadas.
import { definirMapa, muro, espejoPunto, espejoX, recinto } from './construir.js';
import { parapetos, taludes } from './guerra.js';
import { zanjasGemelas } from '../trincheras.js';

const PASARELA = 1.6;

// Naves de la casa de máquinas: se recorren por dentro. Puerta hacia la bahía de aparición y puerta con dos
// ventanas hacia la explanada (las puertas empiezan cerradas: Usar para abrir). Se definen para el sur y se giran.
function naveRecorrible(lado) {
  const id = `nave_${lado < 0 ? 'o' : 'e'}`, nombre = 'Casa de Máquinas Sur';
  const puerta = { visual: 'puerta_metal' };
  return recinto({
    id, nombre, x: 7.75 * lado, z: 34, w: 8.5, d: 8, h: 7, grosor: 0.4, visual: 'nave_nevada', tipo: 'estructura',
    caras: {
      '-z': [{ c: 0, ancho: 1.4, y1: 2.3, puerta }, { c: -2.7, ancho: 1.4, y0: 1.1, y1: 2.1 }, { c: 2.7, ancho: 1.4, y0: 1.1, y1: 2.1 }],
      [lado < 0 ? '+x' : '-x']: [{ c: 0, ancho: 1.4, y1: 2.3, puerta }],
    },
    techo: { h: 0.3, visual: 'nave_nevada' },
  });
}
const naves = [...naveRecorrible(-1), ...naveRecorrible(1)];

function casaDeMaquinas(signo, nombre) {
  const zc = 34 * signo;
  return [
    ...(signo > 0 ? naves : naves.map((b) => ({ ...espejoPunto(b), nombre }))),
    { tipo: 'estructura', visual: 'nave_nevada', nombre, x: 0, z: 36.5 * signo, w: 7, d: 3, h: 7 },
    { tipo: 'techo', visual: 'nave_nevada', nombre, x: 0, z: 32.5 * signo, w: 7, d: 5, h: 0.5, y0: 4.5 },
  ];
}

// Sala de turbinas: muros con puertas laterales al centro y entradas parciales en los extremos.
const sala = [
  { tipo: 'estructura', visual: 'nave_nevada', nombre: 'Sala de Turbinas', x: -6, z: -10.5, w: 0.6, d: 15, h: 5 },
  { tipo: 'estructura', visual: 'nave_nevada', nombre: 'Sala de Turbinas', x: -6, z: 10.5, w: 0.6, d: 15, h: 5 },
  { tipo: 'estructura', visual: 'nave_nevada', nombre: 'Sala de Turbinas', x: 6, z: -10.5, w: 0.6, d: 15, h: 5 },
  { tipo: 'estructura', visual: 'nave_nevada', nombre: 'Sala de Turbinas', x: 6, z: 10.5, w: 0.6, d: 15, h: 5 },
  ...[-1, 1].flatMap((s) => [
    { tipo: 'estructura', visual: 'nave_nevada', nombre: 'Sala de Turbinas', x: -4.15, z: 18 * s, w: 3.7, d: 0.6, h: 5 },
    { tipo: 'estructura', visual: 'nave_nevada', nombre: 'Sala de Turbinas', x: 4.15, z: 18 * s, w: 3.7, d: 0.6, h: 5 },
  ]),
  { tipo: 'techo', visual: 'nave_nevada', nombre: 'Sala de Turbinas', x: 0, z: 0, w: 12.6, d: 36.6, h: 0.5, y0: 5 },
  // Portones corredizos de la sala (Usar para cerrarlos): empiezan abiertos, como estaba la sala.
  ...[-1, 1].flatMap((s) => [
    { id: `porton_sala_${s > 0 ? 'e' : 'o'}`, tipo: 'cobertura_alta', visual: 'porton_nave', nombre: 'Sala de Turbinas', puerta: true, abiertaInicial: true,
      x: s * 6.35, z: 0, w: 0.1, d: 6.1, h: 4.2 },
    { id: `porton_sala_${s > 0 ? 's' : 'n'}`, tipo: 'cobertura_alta', visual: 'porton_nave', nombre: 'Sala de Turbinas', puerta: true, abiertaInicial: true,
      x: 0, z: s * 18.42, w: 4.7, d: 0.1, h: 4.2 }, // por fuera del cartel TURBINAS
  ]),
  ...[-9, 0, 9].map((z) => ({ tipo: 'turbina', nombre: 'Sala de Turbinas', x: 0, z, w: 3.2, d: 3.2, h: 2.4 })),
  // Tuberías rojas junto a la turbina central: cobertura baja en las puertas laterales.
  { tipo: 'cobertura_baja', nombre: 'Sala de Turbinas', x: -3.6, z: 2.6, w: 1.0, d: 1.6, h: 1.2 },
  { tipo: 'cobertura_baja', nombre: 'Sala de Turbinas', x: 3.6, z: -2.6, w: 1.0, d: 1.6, h: 1.2 },
];

function pasarela(nombre) {
  const defs = [
    { tipo: 'anden', nombre, x: -19.35, z: 0, w: 8.7, d: 24, h: PASARELA },
    { tipo: 'estructura', visual: 'nave_nevada', nombre, x: -22.6, z: 0, w: 2.6, d: 14, h: 3, y0: PASARELA },
    { tipo: 'techo', visual: 'nave_nevada', nombre, x: -19.5, z: 0, w: 9, d: 14, h: 0.3, y0: 4.8 },
    { tipo: 'baranda', nombre, x: -15.04, z: -7, w: 0.08, d: 10, h: 1.0, y0: PASARELA, opaca: false },
    { tipo: 'baranda', nombre, x: -15.04, z: 7, w: 0.08, d: 10, h: 1.0, y0: PASARELA, opaca: false },
  ];
  for (const s of [1, -1]) {
    for (let k = 1; k <= 5; k++) {
      const z0 = 12 + 0.6 * (k - 1), z1 = 12 + 0.6 * k;
      defs.push({ tipo: 'escalera', nombre, x: -17, z: ((z0 + z1) / 2) * s, w: 3, d: 0.6, h: PASARELA - 0.32 * k });
    }
  }
  return defs;
}

const coberturasA = [
  { tipo: 'cobertura_alta', visual: 'cajas', x: -10.5, z: 21, w: 2, d: 2, h: 2.2 },
  { tipo: 'cobertura_baja', visual: 'bloque', x: 10.5, z: 19.5, w: 1.4, d: 1.4, h: 1.1 },
  { tipo: 'cobertura_alta', visual: 'cajas', x: 10.5, z: 6.5, w: 1.6, d: 2.4, h: 2.2 },
  { tipo: 'cobertura_baja', visual: 'bloque', x: -10.0, z: 9.5, w: 1.4, d: 1.4, h: 1.1 },
  { tipo: 'cobertura_baja', visual: 'bloque', x: 3.6, z: 24.5, w: 1.6, d: 1.0, h: 1.1 },
];

// Trincheras en la nieve del lado A (el B recibe las mismas giradas): frente a la sala de turbinas y a lo largo del patio este.
const TRINCHERAS = [
  { x: -4, z: 21.5, w: 8, d: 2 }, { x: 1.5, z: 21.5, w: 3, d: 2, rampa: '+x' }, { x: -7, z: 24, w: 2, d: 3, rampa: '+z' },
  { x: 13, z: 0, w: 2, d: 8 }, { x: 13, z: 5.5, w: 2, d: 3, rampa: '+z' }, { x: 13, z: -5.5, w: 2, d: 3, rampa: '-z' },
];
const PARAPETOS = parapetos([[-5.6, 20.22, 4, 0], [11.72, 1.4, 4, Math.PI / 2]]);

const defs = [
  ...taludes(TRINCHERAS), ...PARAPETOS, ...PARAPETOS.map((b) => ({ ...espejoPunto(b), rot: b.rot + Math.PI })),
  ...casaDeMaquinas(1, 'Casa de Máquinas Sur'),
  ...casaDeMaquinas(-1, 'Casa de Máquinas Norte'),
  ...sala,
  ...pasarela('Pasarela Oeste'),
  ...pasarela('Pasarela Este').map(espejoX),
  ...coberturasA,
  ...coberturasA.map(espejoPunto),
];

const muros = [
  muro(-11.5, 30, -24, 20),
  muro(-24, 20, -24, -20),
  muro(-24, -20, -11.5, -30),
  muro(11.5, 30, 24, 20),
  muro(24, 20, 24, -20),
  muro(24, -20, 11.5, -30),
];

export const centralInvernal = definirMapa(
  {
    id: 'central_invernal',
    nombre: 'Central Invernal',
    habilitado: true,
    resumen: 'Central hidroeléctrica nevada',
    ambiente: 'nieve',
    relieve: { alto: 0, largo: 20, fase: 0, zanjas: zanjasGemelas(TRINCHERAS) }, // piso parejo: solo trincheras
    limites: { minX: -26, maxX: 26, minZ: -40, maxZ: 40 },
    suelo: [[-11.5, 30], [-24, 20], [-24, -20], [-11.5, -30], [11.5, -30], [24, -20], [24, 20], [11.5, 30]],
    apariciones: {
      A: { x: 0, z: 33, yaw: 0, nombre: 'Casa de Máquinas Sur' },
      B: { x: 0, z: -33, yaw: Math.PI, nombre: 'Casa de Máquinas Norte' },
    },
    zonaDesempate: { x: -3.9, z: 0, radio: 1.3 },
    zonas: [
      { nombre: 'Casa de Máquinas Sur', minX: -12, maxX: 12, minZ: 29, maxZ: 40 },
      { nombre: 'Casa de Máquinas Norte', minX: -12, maxX: 12, minZ: -40, maxZ: -29 },
      { nombre: 'Sala de Turbinas', minX: -6, maxX: 6, minZ: -18, maxZ: 18 },
      { nombre: 'Pasarela Oeste', minX: -24, maxX: -15, minZ: -15, maxZ: 15 },
      { nombre: 'Pasarela Este', minX: 15, maxX: 24, minZ: -15, maxZ: 15 },
      { nombre: 'Patio Oeste', minX: -15, maxX: -6, minZ: -29, maxZ: 29 },
      { nombre: 'Patio Este', minX: 6, maxX: 15, minZ: -29, maxZ: 29 },
      { nombre: 'Explanada Sur', minX: -24, maxX: 24, minZ: 15, maxZ: 29 },
      { nombre: 'Explanada Norte', minX: -24, maxX: 24, minZ: -29, maxZ: -15 },
    ],
    rutas: [
      { id: 'pasarela_o', nombre: 'Pasarela Oeste', color: '#8e5bd6', paso: [-18, 0] },
      { id: 'patio_o', nombre: 'Patio Oeste', color: '#2f80ed', paso: [-11, 0] },
      { id: 'sala', nombre: 'Sala de Turbinas', color: '#f2994a', paso: [-3, -4.5] },
      { id: 'patio_e', nombre: 'Patio Este', color: '#27ae60', paso: [11, 0] },
      { id: 'pasarela_e', nombre: 'Pasarela Este', color: '#56ccf2', paso: [18, 0] },
    ],
    luces: [],
  },
  defs,
  muros,
);
