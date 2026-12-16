import { abrirVentanas } from './ventanas.js';
import { definirMapa, recinto } from './construir.js';

const bloque = (id, x, z, w, d, h, extra = {}) =>
  ({ id, x, z, w, d, h, tipo: 'estructura', ...extra });

function casa(id, x, z, w, d, h, visual) {
  const entrada = [{ c: 0, ancho: 1.8, y1: 2.45 }];
  return [
    bloque(id, x, z, w, d, h, { visual, colision: false, opaca: false, abierta: true }),
    ...recinto({
      id, nombre: 'Casa portuaria', x, z, w, d, h, grosor: .22,
      visual: visual + '_muro', caras: abrirVentanas({ '+x': [...entrada], '-x': [...entrada], '+z': [...entrada], '-z': [...entrada] }, { w, d, h, z }, 'portuario'),
    }),
  ];
}

const xEscalera = -11;
const cantidad = 12;
const altura = .25;
const fondo = .5;
const ancho = 3;
const terraza = cantidad * altura;

// Dos tramos comunican la terraza con las calles de ambos extremos.
const tramo = (id, inicio, direccion) => Array.from({ length: cantidad }, (_, i) =>
  bloque(`${id}_${i}`, xEscalera, inicio + direccion * (i + .5) * fondo,
    ancho, fondo, (i + 1) * altura, { tipo: 'escalera' }));

export const cerroPortuario = definirMapa({
  id: 'cerro_portuario',
  nombre: 'Valpo',
  resumen: 'Prototipo · Calle principal, pasaje y escalera',
  habilitado: true,
  prototipo: true,
  limites: { minX: -20, maxX: 20, minZ: -24, maxZ: 24 },
  suelo: [[-20, -24], [20, -24], [20, 24], [-20, 24]],
  apariciones: {
    A: { x: 1, z: 20, yaw: 0, nombre: 'Calle baja' },
    B: { x: 1, z: -20, yaw: Math.PI, nombre: 'Calle alta' },
  },
  zonaDesempate: { x: 1, z: 0, radio: 1.15 },
  rutas: [
    { id: 'escalera', nombre: 'Escalera', color: '#57bbed', paso: [xEscalera, 0] },
    { id: 'pasaje', nombre: 'Pasaje', color: '#ff865e', paso: [1, 0] },
    { id: 'calle', nombre: 'Calle principal', color: '#88d3a5', paso: [16, 0] },
  ],
  zonas: [
    { nombre: 'Escalera', minX: -12.5, maxX: -9.5, minZ: -16, maxZ: 16 },
    { nombre: 'Pasaje', minX: -1, maxX: 3, minZ: -14, maxZ: 14 },
    { nombre: 'Calle principal', minX: 9, maxX: 20, minZ: -24, maxZ: 24 },
  ],
  etiquetasPlano: [
    { nombre: 'Escalera', x: -11, z: 0 },
    { nombre: 'Pasaje', x: 1, z: 0 },
    { nombre: 'Calle principal', x: 13, z: 0 },
  ],
  luces: [],
}, [
  bloque('terraza', xEscalera, 0, ancho, 20, terraza),
  ...tramo('escalera_sur', 16, -1),
  ...tramo('escalera_norte', -16, 1),
  ...casa('fachada_turquesa', -16, 0, 7, 30, 7, 'portuario_turquesa'),
  ...casa('fachada_coral_sur', -5.25, 7, 8.5, 13, 5.5, 'portuario_coral'),
  ...casa('fachada_coral_norte', -5.25, -7, 8.5, 13, 6, 'portuario_coral'),
  ...casa('fachada_ocre_sur', 6, 7, 6, 13, 6, 'portuario_ocre'),
  ...casa('fachada_ocre_norte', 6, -7, 6, 13, 5, 'portuario_ocre'),
  bloque('puesto_calle', 13, 0, 3, 2, 1.5, { visual: 'bloque' }),
  bloque('borde_norte', 0, -24, 40, .5, 3),
  bloque('borde_sur', 0, 24, 40, .5, 3),
  bloque('borde_este', 20, 0, .5, 48, 3),
  bloque('borde_oeste', -20, 0, .5, 48, 3),
]);
