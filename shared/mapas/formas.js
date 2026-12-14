// Colisión ajustada al dibujo. Las piezas que no son cajas (rocas, autos volcados, turbinas, cercos, el carrito,
// el andamio) chocaban con su caja entera: las esquinas eran un borde invisible que paraba balas y jugadores en el
// aire. Aquí la pieza queda solo como dibujo (no choca) y su forma se arma con varias cajas que siguen el modelo
// de client/src/render (arenas.js y props.js). Si cambia un modelo, cambia también su forma aquí.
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

// Auto con las ruedas arriba (autoVolcado sin lateral): carrocería al medio, cabina abajo, ruedas arriba.
function autoTecho(w, d, h) {
  return [
    { x: 0, z: 0, w: w * .99, d: d * .97, y0: .37 * h, h: .34 * h },
    { x: 0, z: 0, w: w * .8, d: d * .82, y0: .71 * h, h: .08 * h },
    { x: 0, z: d * .045, w: w * .79, d: d * .49, y0: .24 * h, h: .13 * h },
    { x: 0, z: d * .065, w: w * .79, d: d * .37, y0: .1 * h, h: .14 * h },
    { x: 0, z: d * .075, w: w * .83, d: d * .33, y0: 0, h: .11 * h },
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({ x: sx * .404 * w, z: sz * .315 * d, w: .18 * w, d: .3 * h, y0: .63 * h, h: .35 * h }))),
  ];
}

// Auto de costado (autoVolcado lateral): el techo mira a −x y las ruedas a +x; el ancho del auto va en el alto.
function autoLado(w, d, h) {
  const xDe = (a, b) => ({ x: w / 2 - (a + b) / 2 * w, w: (b - a) * w }); // alto del auto (fracción de w) → x local
  return [
    { ...xDe(.29, .63), z: 0, d: d * .97, y0: .005 * h, h: .99 * h },
    { ...xDe(.215, .29), z: 0, d: d * .82, y0: .095 * h, h: .81 * h },
    { ...xDe(.63, .76), z: d * .045, d: d * .49, y0: .105 * h, h: .79 * h },
    { ...xDe(.76, .89), z: d * .065, d: d * .37, y0: .105 * h, h: .79 * h },
    { ...xDe(.89, 1), z: d * .075, d: d * .33, y0: .085 * h, h: .83 * h },
    ...[-1, 1].flatMap((sy) => [-1, 1].map((sz) => ({ ...xDe(.02, .37), z: sz * .315 * d, d: .3 * w, y0: h / 2 + sy * .404 * h - .09 * h, h: .18 * h }))),
  ];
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
  'peñasco': roca, auto_techo: autoTecho, auto_lado: autoLado, turbina, empalizada: cerco,
  carrito_sopaipillas: carrito, andamio, techo_casa: techoCasa, mesa, jardinera_mall: jardinera,
  vagon_abierto: vagonAbierto, techo_anden: techoAnden,
};

// Cambia cada pieza con forma por su dibujo (sin choque) más las cajas que chocan, ya giradas y en su lugar.
export function ajustarFormas(defs) {
  return defs.flatMap((def) => {
    // Barandas: barrotes con aire entre medio. Atajan al que camina, pero las balas y la vista pasan.
    if ((def.visual ?? def.tipo) === 'baranda' && def.opaca !== false) return [{ ...def, opaca: false }];
    const forma = FORMAS[def.visual ?? def.tipo];
    if (!forma || def.colision === false || def.vida || def.puerta) return [def];
    const rot = def.rot ?? 0, c = Math.cos(rot), s = Math.sin(rot), y0 = def.y0 ?? 0;
    const partes = forma(def.w, def.d, def.h).map((p, i) => ({
      tipo: def.tipo, nombre: def.nombre, material: p.material ?? def.material, opaca: def.opaca ?? true,
      id: def.id ? `${def.id}_f${i}` : undefined, visual: 'ninguno',
      x: def.x + c * p.x + s * p.z, z: def.z - s * p.x + c * p.z, w: p.w, d: p.d, y0: y0 + p.y0, h: p.h, rot,
    }));
    return [{ ...def, colision: false, opaca: false }, ...partes];
  });
}
