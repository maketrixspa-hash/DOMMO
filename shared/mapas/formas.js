import { cajasMuralla } from './muralla.js';

// Colisión ajustada al dibujo. Las piezas que no son cajas (rocas, autos volcados, turbinas, cercos, el carrito,
// el andamio) chocaban con su caja entera: las esquinas eran un borde invisible que paraba balas y jugadores en el
// aire. Aquí la pieza queda solo como dibujo (no choca) y su forma se arma con varias cajas que siguen el modelo
// de client/src/render (arenas.js, props.js y guerra.js). Si cambia un modelo, cambia también su forma aquí.
//
// Cada forma da cajas en coordenadas locales de la pieza (antes de girar), en metros:
// { x, z, w, d, y0, h, material? } con x en el ancho (w), z en el fondo (d) e y0 sobre la base de la pieza.

// Contorno redondeado de las rocas (función piedra): 12 lados y radio 1/max(|cos|,|sin|)^0,55. Cinco cajas cuyas
// esquinas quedan sobre el contorno lo cubren sin asomarse.
const CONTORNO_ROCA = [[.97, .26], [.937, .541], [.739, .739], [.541, .937], [.26, .97]];
// Capas de la roca: [desde, hasta] en fracción del alto, escala del contorno (el perfil se angosta hacia arriba)
// y corrimiento en x (fracción del ancho; en 0: el dibujo apenas se corre y así la roca central sigue simétrica). Peso medio de los vértices: 0,94.
const CAPAS_ROCA = [[0, .47, .975, 0], [.47, .83, .93, 0], [.83, .93, .74, 0], [.93, .99, .48, 0]];
// Círculo (turbina): cinco cajas con esquinas sobre la circunferencia (llegan al borde también en los ejes).
const CIRCULO = [[.98, .2], [.866, .5], [.707, .707], [.5, .866], [.2, .98]];

const contorno = (lista, rx, rz, y0, h, dx = 0) => lista.map(([a, b]) => ({ x: dx, z: 0, w: 2 * rx * a, d: 2 * rz * b, y0, h }));

function roca(w, d, h) {
  return CAPAS_ROCA.flatMap(([a, b, escala, desv]) => contorno(CONTORNO_ROCA, w / 2 * escala * .94, d / 2 * escala * .94, a * h, (b - a) * h, desv * w));
}

// Autos quemados (tools/blender/guerra.py), medidos sobre el modelo: la carrocería entera para balas y vista; por las
// ventanas sin vidrios se ve y se dispara, pero no se pasa. Fracciones del ancho, el largo (frente hacia -z) y el alto.
const AUTOS = {
  sedan: { cuerpo: [.05, .67], cabina: [-.2, .33], techo: [-.17, .25] },
  camioneta: { cuerpo: [.06, .64], cabina: [-.22, .49], techo: [-.17, .47] },
};
// Medidas reales de cada modelo de pie: ancho, largo y alto.
export const MEDIDAS = { sedan: [1.91, 4.73, 1.44], camioneta: [1.98, 4.9, 1.77], tanque: [3.6, 6.76, 2.4], sacos: [2, .62, 1], escombros: [2.4, 2.1, .5], esfinge: [2.44, 6.29, 3.44] };

const partesAuto = (m) => {
  const { cuerpo: [a, b], cabina: [c, d], techo: [e, f] } = AUTOS[m];
  return [
    { x: 0, z: 0, w: .95, d: .97, y0: a, h: b - a },
    { x: 0, z: (c + d) / 2, w: .8, d: d - c, y0: b, h: 1 - b, opaca: false },
    { x: 0, z: (e + f) / 2, w: .74, d: f - e, y0: .91, h: .09 },
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({ x: sx * .42, z: sz * .3, w: .13, d: .14, y0: 0, h: .3 }))),
  ];
};
// pie: sobre sus ruedas. techo: dado vuelta. lado: de costado, con el techo hacia -x y las ruedas hacia +x.
const autoEn = (modelo, pose) => (w, d, h) => partesAuto(modelo).map((p) => {
  const y0 = pose === 'pie' ? p.y0 : 1 - p.y0 - p.h, resto = p.opaca === false ? { opaca: false } : {};
  if (pose !== 'lado') return { ...resto, x: p.x * w * (pose === 'pie' ? 1 : -1), z: p.z * d, w: p.w * w, d: p.d * d, y0: y0 * h, h: p.h * h };
  return { ...resto, x: (y0 + p.h / 2 - .5) * w, z: p.z * d, w: p.h * w, d: p.d * d, y0: (.5 + p.x - p.w / 2) * h, h: p.w * h };
});

// Tanque destruido: casco sobre las orugas, torre y cañón caído hacia un costado.
function tanque(w, d, h) {
  return [
    { x: 0, z: 0, w: w * .92, d: d * .86, y0: 0, h: h * .3 },
    { x: 0, z: 0, w: w * .98, d: d * .98, y0: h * .3, h: h * .4 },
    { x: -.02 * w, z: .03 * d, w: w * .74, d: d * .52, y0: h * .7, h: h * .27 },
    { x: .42 * w, z: -.56 * d, w: .45, d: 1, y0: h * .6, h: .28 }, { x: .56 * w, z: -.68 * d, w: .45, d: .9, y0: h * .6, h: .28 },
  ];
}

// Muro de sacos de arena: base ancha y las dos corridas de arriba más angostas.
function sacos(w, d, h) {
  return [{ x: 0, z: 0, w, d: d * .97, y0: 0, h: h * .7 }, { x: 0, z: 0, w: w * .97, d: d * .7, y0: h * .7, h: h * .25 }];
}

function escombros(w, d, h) {
  return [{ x: 0, z: 0, w: w * .9, d: d * .84, y0: 0, h: h * .4 }, { x: 0, z: 0, w: w * .66, d: d * .6, y0: h * .4, h: h * .38 }];
}

// Esfinge: garras adelante (-z), pecho y cabeza con su tocado, y el lomo.
function esfinge(w, d, h) {
  return [
    { x: 0, z: -.41 * d, w: w * .68, d: .19 * d, y0: 0, h: h * .24 },
    { x: 0, z: -.2 * d, w: w * .8, d: .24 * d, y0: 0, h: h * .62 }, { x: 0, z: -.2 * d, w: w * .72, d: .22 * d, y0: h * .62, h: h * .36 },
    { x: 0, z: .06 * d, w: w * .72, d: .3 * d, y0: 0, h: h * .47 }, { x: 0, z: .34 * d, w: w * .92, d: .3 * d, y0: 0, h: h * .47 },
  ];
}

// Redondo visto desde arriba: tres cajas siguen el contorno de la columna en vez de dejar cuatro esquinas invisibles.
const redondo = (r, y0, h, dx = 0, dz = 0) => [[.95, .42], [.42, .95], [.74, .74]].map(([a, b]) => ({ x: dx, z: dz, w: r * 2 * a, d: r * 2 * b, y0, h }));
function columnaTemplo(w, d, h) {
  const r = w / 2;
  return [...redondo(r, 0, .3), ...redondo(r * .8, .3, h - .85), { x: 0, z: 0, w: w * .9, d: d * .9, y0: h - .55, h: .55 }];
}
const columnaRota = (w, d, h) => [...redondo(w / 2, 0, .3), ...redondo(w * .4, .3, h - .45)];
// Tambor de columna tumbado a lo largo de z.
const tamborCaido = (w, d, h) => [{ x: 0, z: 0, w: w * .6, d: d * .97, y0: 0, h: h * .95 }, { x: 0, z: 0, w: w * .95, d: d * .97, y0: h * .2, h: h * .6 }];
// Obelisco sobre un basamento de tres gradas en talud.
function obelisco(w, d, h) {
  return [{ x: 0, z: 0, w, d, y0: 0, h: .5 }, { x: 0, z: 0, w: w * .86, d: d * .86, y0: .5, h: 1.1 }, { x: 0, z: 0, w: w * .7, d: d * .7, y0: 1.6, h: 1 },
    ...[0, 1, 2].map((i) => ({ x: 0, z: 0, w: w * (.3 - i * .036), d: d * (.3 - i * .036), y0: 2.6 + i * (h - 3.4) / 3, h: (h - 3.4) / 3 }))];
}

// Erizo antitanque: tres vigas cruzadas. Ataja al que camina; entre las vigas pasan las balas y la vista.
function erizo(w, d, h) {
  return [{ x: 0, z: 0, w: w * .72, d: d * .72, y0: 0, h: h * .9, opaca: false }];
}

// Turbina: placa base, carcasa espiral (toro), generador y tapa amarilla.
function turbina(w, d, h) {
  const r = Math.min(w, d) / 2;
  return [[0, .25, r], [.32, .5, r * .78], [.5, 1.05, r * .9], [1.05, 1.25, r * .75], [1.25, h * .9, r * .66], [h * .9, h, r * .3]]
    .flatMap(([a, b, radio]) => contorno(CIRCULO, radio, radio, a, b - a));
}

// Cerco de tablas (cerco): tablas de 0,66 del grueso y dos travesaños por un lado.
function cerco(w, d, h) {
  return [
    { x: 0, z: 0, w, d: d * .66, y0: 0, h: h * .97, material: 'madera' },
    ...[.28, .75].map((y) => ({ x: 0, z: d * .41, w, d: d * .17, y0: h * y - .0625, h: .125, material: 'madera' })),
  ];
}

// Carro de sopaipillas: caja con ruedas, vitrina encima y toldo a rayas sobre postes (sobre la pieza).
function carrito(w, d, h) {
  return [
    { x: 0, z: 0, w, d, y0: .18, h: h * .62 },
    { x: 0, z: -d * .15, w: w * .9, d: d * .55, y0: h * .65, h: h * .22, material: 'vidrio' },
    ...[-1, 1].map((s) => ({ x: s * (w / 2 + .02), z: d * .25, w: .1, d: .4, y0: 0, h: .4 })),
    { x: 0, z: 0, w: w + .1, d, y0: h + .52, h: .06 },
  ];
}

// Andamio: solo los tablones de arriba chocan; abajo hay aire entre caños de 7 cm (sin choque: no tapan nada y
// enredarían las rutas).
function andamio(w, d, h) {
  return [{ x: 0, z: 0, w, d, y0: h * .6, h: h * .4, material: 'madera' }];
}

// Techo a dos aguas de la casa: triángulo con la cumbrera a lo largo del lado largo y aleros que sobresalen.
// Escalones de cajas que siguen las dos aguas.
function techoCasa(w, d, h) {
  const enZ = d >= w, luz = enZ ? w : d, largo = (enZ ? d : w) * .985, capas = 8; // los aleros de las puntas son tablas delgadas: no chocan
  return Array.from({ length: capas }, (_, i) => {
    const ancho = luz * (1 - (i + .5) / capas) + .08;
    return enZ ? { x: 0, z: 0, w: ancho, d: largo, y0: h * i / capas, h: h / capas } : { x: 0, z: 0, w: largo, d: ancho, y0: h * i / capas, h: h / capas };
  });
}

// Mesa volcada de canto: la cubierta (6 cm) hace de escudo; las patas quedan horizontales detrás.
function mesa(w, d, h) {
  return [
    { x: 0, z: -d / 2 + .03, w, d: .06, y0: 0, h, material: 'madera' },
    ...[-1, 1].flatMap((sx) => [.15, h - .15].map((y) => ({ x: sx * (w / 2 - .12), z: .02, w: .07, d: d - .1, y0: y - .035, h: .07, material: 'madera' }))),
  ];
}

// Jardinera: macetero de cemento y cinco arbustos encima.
function jardinera(w, d, h) {
  return [
    { x: 0, z: 0, w, d, y0: 0, h: h * .66 },
    { x: 0, z: 0, w: Math.min(w, w * .64 + .55), d: Math.min(d, .55), y0: h * .66, h: h * .1 + .2 },
  ];
}

// Vagón recorrible (vagonAbierto): bajo el piso hay un faldón más angosto y corto que la caja; la viga del piso
// sí ocupa todo el ancho.
function vagonAbierto(w, d, h) {
  return [{ x: 0, z: 0, w: w - .5, d: d - 1, y0: 0, h: .95, material: 'metal' }, { x: 0, z: 0, w, d: d - .1, y0: .9, h: h - .9, material: 'metal' }];
}

// Techo del andén: bajo la cubierta solo hay vigas sueltas.
function techoAnden(w, d, h) {
  return [{ x: 0, z: 0, w, d, y0: .22, h: h - .22, material: 'metal' }];
}

export const FORMAS = {
  'peñasco': roca, turbina, tanque, sacos, escombros, esfinge, erizo, columna_templo: columnaTemplo, columna_rota: columnaRota, tambor_caido: tamborCaido, obelisco, empalizada: cerco,
  carrito_sopaipillas: carrito, andamio, techo_casa: techoCasa, mesa, jardinera_mall: jardinera,
  vagon_abierto: vagonAbierto, techo_anden: techoAnden,
};

for (const modelo of ['sedan', 'camioneta']) for (const pose of ['pie', 'techo', 'lado']) FORMAS[`${modelo}_${pose}`] = autoEn(modelo, pose);
for (const tipo of [1, 2, 3]) FORMAS[`muralla_rota_${tipo}`] = (w, d, h) => cajasMuralla(tipo, w, d, h);

// Cambia cada pieza con forma por su dibujo (sin choque) más las cajas que chocan, ya giradas y en su lugar.
export function ajustarFormas(defs) {
  return defs.flatMap((def) => {
    // Barandas: barrotes con aire entre medio. Atajan al que camina, pero las balas y la vista pasan.
    if ((def.visual ?? def.tipo) === 'baranda' && def.opaca !== false) return [{ ...def, opaca: false }];
    const forma = FORMAS[def.visual ?? def.tipo];
    if (!forma || def.colision === false || def.vida || def.puerta) return [def];
    const rot = def.rot ?? 0, c = Math.cos(rot), s = Math.sin(rot), y0 = def.y0 ?? 0;
    const partes = forma(def.w, def.d, def.h).map((p, i) => ({
      tipo: def.tipo, nombre: def.nombre, material: p.material ?? def.material, opaca: p.opaca ?? def.opaca ?? true,
      id: def.id ? `${def.id}_f${i}` : undefined, visual: 'ninguno',
      x: def.x + c * p.x + s * p.z, z: def.z - s * p.x + c * p.z, w: p.w, d: p.d, y0: y0 + p.y0, h: p.h, rot,
    }));
    return [{ ...def, colision: false, opaca: false }, ...partes];
  });
}
