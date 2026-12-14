// PATIO FERROVIARIO — depósito seco al atardecer. Geometría de bloqueo (medidas en metros).
// Eje x: oeste (-) a este (+). Eje z: norte (-) a sur (+). Aparición A en la Bodega Sur, B en la Bodega Norte.
// Estructuras simétricas en ambos ejes; coberturas con simetría puntual (cada lado ve lo mismo a su izquierda y derecha).
import { definirMapa, muro, espejoPunto, espejoX, muroConVanos } from './construir.js';

const ALTA = 2.2;
const BAJA = 1.1;
const ANDEN = 1.2;

// Bodegas laterales abiertas: portón abierto al patio, puerta hacia la bahía de aparición y un entrepiso a 3 m
// con escalera, desde donde se dispara por las ventanas (sin vidrio). Medidas compartidas con el dibujo (escenario.js).
export const BODEGA_ABIERTA = {
  w: 10.5, d: 8, h: 6,
  muro: 0.58, // espesor de colisión de los muros (bloques de 0,5 m más el relieve de 0,08 m)
  piso: 3.0, losa: 0.2, fondoEntrepiso: 2.4,
  porton: { desplazamiento: 0.25, ancho: 4, alto: 2.8 },
  puerta: { z: -1, ancho: 1.2, alto: 2.4 },
  ventanas: { x: [-3.5, 3.5], ancho: 1.6, y0: 3.9, y1: 4.9 },
  peldanos: 12, huella: 0.3, anchoEscalera: 1.2,
};

// Una bodega lateral de la Bodega Sur (frente hacia el patio en z = 30). La Norte es la misma girada 180°.
function bodegaAbierta(cx, nombre) {
  const B = BODEGA_ABIERTA, T = B.muro, zc = 34;
  const x0 = cx - B.w / 2, x1 = cx + B.w / 2, z0 = zc - B.d / 2, z1 = zc + B.d / 2;
  const oeste = cx < 0;
  const xPorton = cx + (oeste ? B.porton.desplazamiento : -B.porton.desplazamiento);
  const xBahia = oeste ? x1 : x0; // muro que da a la bahía de aparición
  const xExterior = oeste ? x0 : x1; // muro hacia el andén: ahí va la escalera
  const zPuerta = zc + B.puerta.z;
  const frente = [
    { a: xPorton - B.porton.ancho / 2, b: xPorton + B.porton.ancho / 2, y0: 0, y1: B.porton.alto },
    ...B.ventanas.x.map((dx) => ({ a: cx + dx - B.ventanas.ancho / 2, b: cx + dx + B.ventanas.ancho / 2, y0: B.ventanas.y0, y1: B.ventanas.y1 })),
  ];
  const zBorde = z0 + T + B.fondoEntrepiso; // borde interior del entrepiso
  const sx = oeste ? 1 : -1; // hacia adentro desde el muro exterior
  const xEsc0 = xExterior + sx * T, xEsc1 = xEsc0 + sx * B.anchoEscalera;
  const defs = [
    // Bloque visible (el dibujo); no choca ni tapa: lo hacen los muros de abajo.
    { tipo: 'estructura', nombre, x: cx, z: zc, w: B.w, d: B.d, h: B.h, colision: false, opaca: false, abierta: true },
    ...muroConVanos(nombre, 'x', x0, x1, z0, z0 + T, B.h, frente),
    ...muroConVanos(nombre, 'x', x0, x1, z1 - T, z1, B.h, []),
    ...muroConVanos(nombre, 'z', z0 + T, z1 - T, xExterior - (oeste ? 0 : T), xExterior + (oeste ? T : 0), B.h, []),
    ...muroConVanos(nombre, 'z', z0 + T, z1 - T, xBahia - (oeste ? T : 0), xBahia + (oeste ? 0 : T), B.h,
      [{ a: zPuerta - B.puerta.ancho / 2, b: zPuerta + B.puerta.ancho / 2, y0: 0, y1: B.puerta.alto }]),
    // Techo interior (también corta la vista desde arriba).
    { tipo: 'muro_bodega', nombre, visual: 'ninguno', x: cx, z: zc, w: B.w, d: B.d, h: 0.2, y0: B.h - 0.2 },
    // Entrepiso de hormigón a lo largo del frente, con baranda (deja pasar balas y vista) salvo donde llega la escalera.
    { tipo: 'entrepiso', nombre, visual: 'entrepiso', x: cx, z: (z0 + T + zBorde) / 2, w: B.w - 2 * T, d: zBorde - z0 - T, h: B.losa, y0: B.piso - B.losa },
    { tipo: 'baranda', nombre, x: (xEsc1 + (oeste ? x1 - T : x0 + T)) / 2, z: zBorde - 0.04, w: Math.abs((oeste ? x1 - T : x0 + T) - xEsc1), d: 0.08, h: 1.0, y0: B.piso, opaca: false },
    // Puertas (Usar para abrir o cerrar): empiezan abiertas, así la ronda arranca igual que antes.
    // Cortina metálica del portón: sube y se esconde en el dintel.
    { id: `cortina_${oeste ? 'o' : 'e'}`, nombre, tipo: 'cobertura_alta', visual: 'cortina_metal', puerta: true, abiertaInicial: true, subir: true,
      x: xPorton, z: z0 + T / 2, w: B.porton.ancho, d: 0.08, h: B.porton.alto },
    // Puerta lateral hacia la bahía: hoja de acero que corre por fuera del muro.
    { id: `puerta_bahia_${oeste ? 'o' : 'e'}`, nombre, tipo: 'cobertura_alta', visual: 'puerta_metal', puerta: true, abiertaInicial: true,
      x: xBahia + (oeste ? 0.05 : -0.05), z: zPuerta, w: 0.08, d: B.puerta.ancho + 0.1, h: B.puerta.alto + 0.04 },
  ];
  // Escalera junto al muro exterior: sube hacia el frente y llega al borde del entrepiso.
  const sube = B.piso / B.peldanos;
  for (let k = 1; k <= B.peldanos; k++) {
    const za = zBorde + (B.peldanos - k) * B.huella;
    defs.push({ tipo: 'escalera', nombre, visual: 'peldano_bodega', x: (xEsc0 + xEsc1) / 2, z: za + B.huella / 2, w: B.anchoEscalera, d: B.huella, h: sube * k });
  }
  return defs;
}

// Vagón que se recorre por dentro: dos pasadizos que lo cruzan de lado a lado (se ve de un andén al otro),
// cada uno con escalones a ambos lados y puertas corredizas que empiezan abiertas. Medidas compartidas con el dibujo.
export const VAGON = {
  w: 3.4, d: 15, h: 3.9,
  piso: 1.2, techo: 3.62, pared: 0.12,
  pasos: [-3.6, 3.6], ancho: 1.8, alto: 2.15, // pasadizos (z del centro) y su vano
  peldanos: 2, huella: 0.36,
};

function vagonRecorrible() {
  const V = VAGON, nombre = 'Vagón', x1 = V.w / 2, z1 = V.d / 2, T = V.pared;
  const vanos = V.pasos.map((z) => ({ a: z - V.ancho / 2, b: z + V.ancho / 2, y0: 0, y1: V.alto }));
  const alto = V.techo - V.piso;
  const defs = [
    // Bastidor y piso (lo que se pisa adentro). Este bloque lleva el dibujo de todo el vagón.
    { id: 'vagon_piso', tipo: 'vagon', nombre, visual: 'vagon_abierto', x: 0, z: 0, w: V.w, d: V.d, h: V.piso },
    // Laterales con los dos vanos, testeros y techo.
    ...muroConVanos(nombre, 'z', -z1 + T, z1 - T, -x1, -x1 + T, alto, vanos, { tipo: 'vagon', visual: 'ninguno' }, V.piso, 'vagon_oeste'),
    ...muroConVanos(nombre, 'z', -z1 + T, z1 - T, x1 - T, x1, alto, vanos, { tipo: 'vagon', visual: 'ninguno' }, V.piso, 'vagon_este'),
    { id: 'vagon_testero_s', tipo: 'vagon', nombre, visual: 'ninguno', x: 0, z: z1 - 0.05 - T / 2, w: V.w - 0.1, d: T, h: alto, y0: V.piso },
    { id: 'vagon_testero_n', tipo: 'vagon', nombre, visual: 'ninguno', x: 0, z: -z1 + 0.05 + T / 2, w: V.w - 0.1, d: T, h: alto, y0: V.piso },
    // Techo abovedado: capas que se angostan como el arco dibujado (flecha de 0,25 m).
    ...[[0, 0.06, 0.92], [0.06, 0.14, 0.75], [0.14, 0.2, 0.55], [0.2, 0.26, 0.28]].map(([a, b, f], i) => (
      { id: `vagon_techo_${i}`, tipo: 'vagon', nombre, visual: 'ninguno', x: 0, z: 0, w: V.w * f, d: V.d - 0.1, h: b - a, y0: V.techo + a })),
  ];
  for (const [i, z] of V.pasos.entries()) {
    for (const s of [-1, 1]) {
      // Escalones de subida (0,4 m cada uno: bajo el paso máximo) y la puerta corrediza por fuera.
      for (let k = 1; k <= V.peldanos; k++) {
        defs.push({ id: `vagon_peldano_${i}_${s > 0 ? 'e' : 'o'}_${k}`, tipo: 'escalera', nombre, visual: 'peldano_vagon',
          x: s * (x1 + (V.peldanos - k + 0.5) * V.huella), z, w: V.huella, d: V.ancho, h: (V.piso * k) / (V.peldanos + 1) });
      }
      defs.push({ id: `vagon_puerta_${i}_${s > 0 ? 'e' : 'o'}`, tipo: 'cobertura_alta', nombre, visual: 'puerta_vagon', puerta: true, abiertaInicial: true,
        x: s * (x1 + 0.05), z, w: 0.08, d: V.ancho + 0.1, h: V.alto + 0.04, y0: V.piso });
    }
  }
  return defs;
}

function bodega(signo, nombre) {
  const zc = 34 * signo;
  const laterales = [...bodegaAbierta(-8.75, nombre), ...bodegaAbierta(8.75, nombre)];
  return [
    ...(signo > 0 ? laterales : laterales.map(espejoPunto)),
    { tipo: 'estructura', nombre, x: 0, z: 36.5 * signo, w: 7, d: 3, h: 6 },
    { tipo: 'techo', nombre, x: 0, z: 32.5 * signo, w: 7, d: 5, h: 0.5, y0: 4.2 },
    // Pila de cajas frente a la bahía (5 m delante de la aparición): tapa la aparición desde las ventanas
    // del entrepiso rival, al otro lado del patio. Se rodea por ambos lados.
    { tipo: 'cobertura_alta', nombre, x: 0, z: 28.0 * signo, w: 3.8, d: 1.0, h: 2.1, visual: 'cajas' },
  ];
}

function anden(lado, nombre) {
  // lado = -1 oeste, +1 este. Se define para el oeste y se refleja.
  const defs = [
    { tipo: 'anden', nombre, x: -18.85, z: 0, w: 9.7, d: 26, h: ANDEN },
    { tipo: 'estructura', nombre: `Galpón ${nombre.split(' ')[1]}`, x: -22.1, z: 0, w: 3.2, d: 16, h: 2.75, y0: ANDEN, visual: 'galpon' },
    // Techo del andén: la caja incluye las vigas que se ven bajo la cubierta (3,95 m a 4,5 m).
    { tipo: 'techo', nombre, x: -19.0, z: 0, w: 9.4, d: 18, h: 0.55, y0: 3.95, visual: 'techo_anden' },
    ...[-9, -3, 3, 9].map((z) => ({ tipo: 'pilar', nombre, x: -14.6, z, w: 0.3, d: 0.3, h: 2.75, y0: ANDEN })),
    // Barandas en el borde interior (no detienen balas ni bloquean la vista), con abertura central para saltar al patio.
    { tipo: 'baranda', nombre, x: -14.06, z: -9, w: 0.08, d: 8, h: 1.0, y0: ANDEN, opaca: false },
    { tipo: 'baranda', nombre, x: -14.06, z: 9, w: 0.08, d: 8, h: 1.0, y0: ANDEN, opaca: false },
  ];
  // Escaleras en ambos extremos: 4 peldaños de 0,24 m (bajo la altura de paso de 0,45 m).
  for (const s of [1, -1]) {
    for (let k = 1; k <= 4; k++) {
      const z0 = 13 + 0.6 * (k - 1), z1 = 13 + 0.6 * k;
      defs.push({ tipo: 'escalera', nombre, x: -18, z: ((z0 + z1) / 2) * s, w: 4, d: 0.6, h: ANDEN - 0.24 * k });
    }
  }
  return lado < 0 ? defs : defs.map(espejoX);
}

// Barrera de hormigón tipo New Jersey (2,4 m): la colisión sigue su perfil con dos cajas, base ancha y cuerpo angosto.
function barrera(x, z, rot) {
  return [
    // La base mide más que la altura de paso (0,45 m) para que no se pueda subir a ella.
    { tipo: 'barrera', x, z, w: 2.4, d: 0.54, h: 0.5, rot, visual: 'barrera' },
    { tipo: 'barrera', x, z, w: 2.4, d: 0.34, h: BAJA - 0.5, y0: 0.5, rot, visual: 'ninguno' },
  ];
}

// Coberturas del lado A (z > 0). El lado B las recibe giradas 180°.
const coberturasA = [
  { tipo: 'cobertura_alta', x: 2.8, z: 26.0, w: 3.6, d: 2.0, h: ALTA , visual: 'contenedor' }, // cierra el carril junto al vagón
  { tipo: 'cobertura_baja', x: 5.7, z: 25.6, w: 1.1, d: 1.1, h: BAJA , visual: 'bloque' },
  { tipo: 'cobertura_alta', x: -7.5, z: 23.5, w: 2.2, d: 2.2, h: ALTA , visual: 'cajas' },
  { tipo: 'cobertura_baja', x: -9.7, z: 24.3, w: 1.1, d: 1.1, h: BAJA , visual: 'caja' },
  { tipo: 'cobertura_alta', x: 8.5, z: 21.5, w: 2.0, d: 2.0, h: ALTA , visual: 'cajas' },
  { tipo: 'cobertura_baja', x: 10.6, z: 22.2, w: 1.1, d: 1.1, h: BAJA , visual: 'caja' },
  { tipo: 'cobertura_alta', x: -9.5, z: 4.5, w: 1.6, d: 1.6, h: ALTA , visual: 'cajas' },
  { tipo: 'cobertura_baja', x: -8.6, z: 7.2, w: 1.1, d: 1.1, h: BAJA , visual: 'bloque' },
  { tipo: 'cobertura_baja', x: 9.2, z: 9.0, w: 1.2, d: 1.2, h: BAJA , visual: 'bloque' },
  { tipo: 'cobertura_alta', x: 10.0, z: 12.0, w: 1.6, d: 1.6, h: ALTA , visual: 'cajas' },
  { tipo: 'cobertura_alta', x: 5.8, z: 15.5, w: 2.6, d: 1.8, h: ALTA , visual: 'contenedor' }, // corta el carril largo junto al vagón
  { tipo: 'cobertura_baja', x: -18.5, z: 3.5, w: 1.2, d: 1.2, h: 1.2, y0: ANDEN , visual: 'caja' },
  ...barrera(-5.5, 11, 0.45),
  ...barrera(5.5, 11, -0.45),
  ...barrera(-4.6, -2.2, Math.PI / 2),
];

// Torres de iluminación: dado de hormigón y mástil de acero (la colisión sigue ambas piezas).
const torres = [[-17.5, 23], [17.5, 23], [-17.5, -23], [17.5, -23]].flatMap(([x, z]) => [
  { tipo: 'torre', x, z, w: 0.9, d: 0.9, h: 0.7, visual: 'torre' },
  { tipo: 'torre', x, z, w: 0.42, d: 0.42, h: 8.6, y0: 0.7, visual: 'ninguno' },
]);

const defs = [
  ...bodega(1, 'Bodega Sur'),
  ...bodega(-1, 'Bodega Norte'),
  ...anden(-1, 'Andén Oeste'),
  ...anden(1, 'Andén Este'),
  ...vagonRecorrible(),
  { tipo: 'riel', x: -0.72, z: 0, w: 0.1, d: 70, h: 0.12, colision: false, opaca: false },
  { tipo: 'riel', x: 0.72, z: 0, w: 0.1, d: 70, h: 0.12, colision: false, opaca: false },
  ...coberturasA,
  ...coberturasA.map(espejoPunto),
  ...torres,
];

const muros = [
  muro(-14, 30, -24, 22),
  muro(-24, 22, -24, -22),
  muro(-24, -22, -14, -30),
  muro(14, 30, 24, 22),
  muro(24, 22, 24, -22),
  muro(24, -22, 14, -30),
];

export const patioFerroviario = definirMapa(
  {
    id: 'patio_ferroviario',
    nombre: 'Patio Ferroviario',
    habilitado: true,
    resumen: 'Depósito seco',
    ambiente: 'atardecer',
    limites: { minX: -26, maxX: 26, minZ: -40, maxZ: 40 },
    suelo: [[-14, 30], [-24, 22], [-24, -22], [-14, -30], [14, -30], [24, -22], [24, 22], [14, 30]],
    apariciones: {
      A: { x: 0, z: 33, yaw: 0, nombre: 'Bodega Sur' },
      B: { x: 0, z: -33, yaw: Math.PI, nombre: 'Bodega Norte' },
    },
    zonaDesempate: { x: -2.6, z: 0, radio: 1.3 },
    // Zonas con nombre para la interfaz (se evalúan en orden).
    zonas: [
      { nombre: 'Bodega Sur', minX: -30, maxX: 30, minZ: 29.5, maxZ: 50 },
      { nombre: 'Bodega Norte', minX: -30, maxX: 30, minZ: -50, maxZ: -29.5 },
      { nombre: 'Andén Oeste', minX: -30, maxX: -13.9, minZ: -16.5, maxZ: 16.5 },
      { nombre: 'Andén Este', minX: 13.9, maxX: 30, minZ: -16.5, maxZ: 16.5 },
      { nombre: 'Vagón', minX: -4.5, maxX: 4.5, minZ: -9, maxZ: 9 },
      { nombre: 'Pasillo Oeste', minX: -13.9, maxX: -4.5, minZ: -16.5, maxZ: 16.5 },
      { nombre: 'Pasillo Este', minX: 4.5, maxX: 13.9, minZ: -16.5, maxZ: 16.5 },
      { nombre: 'Patio Sur', minX: -30, maxX: 30, minZ: 0, maxZ: 29.5 },
      { nombre: 'Patio Norte', minX: -30, maxX: 30, minZ: -29.5, maxZ: 0 },
    ],
    // Rutas de análisis desde A (punto de paso intermedio). Para B se usan los puntos girados 180°.
    rutas: [
      { id: 'anden_o', nombre: 'Andén Oeste', color: '#8e5bd6', paso: [-18, 0] },
      { id: 'pasillo_o', nombre: 'Pasillo Oeste', color: '#2f80ed', paso: [-11.5, 0] },
      { id: 'centro_o', nombre: 'Vagón (lado oeste)', color: '#f2994a', paso: [-2.7, 0] },
      { id: 'centro_e', nombre: 'Vagón (lado este)', color: '#eb5757', paso: [2.7, 0] },
      { id: 'pasillo_e', nombre: 'Pasillo Este', color: '#27ae60', paso: [11.5, 0] },
      { id: 'anden_e', nombre: 'Andén Este', color: '#56ccf2', paso: [18, 0] },
    ],
    luces: [
      ...torres.filter((t) => t.visual === 'torre').map((t) => ({ x: t.x, y: 8.6, z: t.z, color: 0xffd9a0, intensidad: 1.0, alcance: 22 })),
      { x: 0, y: 4.0, z: 32.5, color: 0xffe0b0, intensidad: 0.8, alcance: 10 },
      { x: 0, y: 4.0, z: -32.5, color: 0xffe0b0, intensidad: 0.8, alcance: 10 },
      { x: 0, y: 3.3, z: 0, color: 0xffd9a0, intensidad: 0.5, alcance: 8 }, // ampolleta dentro del vagón
    ],
  },
  defs,
  muros,
);
