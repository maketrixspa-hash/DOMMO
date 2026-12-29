// Coberturas de guerra que chocan: muros de sacos de arena y erizos antitanque, iguales para los dos bandos.
// Los lugares los propuso tools/coberturas-guerra.js: lejos de las bases, sin tapar puertas ni rutas.
import { HONDO, murosZanja, zanjasGemelas } from '../trincheras.js';
import { MEDIDAS } from './formas.js';
import { MURALLA } from './muralla.js';

const pieza = (id, visual, x, z, w, d, h, extra) => ({ id, tipo: 'cobertura_baja', visual, x, z, w, d, h, ...extra });

// Auto quemado: pose 'pie', 'techo' (dado vuelta) o 'lado' (de costado).
export function auto(id, modelo, pose, x, z, rot = 0) {
  const [w, d, h] = MEDIDAS[modelo], lado = pose === 'lado';
  return pieza(id, `${modelo}_${pose}`, x, z, lado ? h : w, d, lado ? w : h, { rot, tipo: lado ? 'cobertura_alta' : 'cobertura_baja' });
}
export const tanque = (id, x, z, rot = 0) => pieza(id, 'tanque', x, z, ...MEDIDAS.tanque, { rot, tipo: 'cobertura_alta' });
export const sacos = (id, x, z, largo = 2, rot = 0, extra = {}) => pieza(id, 'sacos', x, z, largo, MEDIDAS.sacos[1], MEDIDAS.sacos[2], { rot, ...extra });
export const erizo = (id, x, z, rot = 0) => pieza(id, 'erizo', x, z, 1.35, 1.35, 1.15, { rot });
export const escombros = (id, x, z, rot = 0, k = 1) => pieza(id, 'escombros', x, z, ...MEDIDAS.escombros.map((m) => m * k), { rot });

// Muralla reventada por una bomba: 1 brecha que se cruza, 2 boquete a la altura del pecho, 3 medio derrumbada (muralla.js).
export const muralla = (id, tipo, x, z, rot = 0, largo = MURALLA[0]) => pieza(id, `muralla_rota_${tipo}`, x, z, largo, MURALLA[1], MURALLA[2], { rot, tipo: 'cobertura_alta' });

// Taludes de las trincheras: tablas y tierra que sujetan la zanja. Van de abajo del fondo hasta el nivel del prado.
export const taludes = (zanjas) => murosZanja(zanjasGemelas(zanjas)).map((m, i) => pieza(`talud_${i}`, 'talud_trinchera', m.x, m.z, m.w, m.d, HONDO + .1, { tipo: 'muro', y0: -HONDO - .1 }));
// Sacos semienterrados al borde de una trinchera (asoman 35 cm): se dispara por encima; donde no hay, se sale de un salto.
export const parapetos = (lista) => lista.map(([x, z, largo, rot], i) => sacos(`parapeto_${i}`, x, z, largo, rot, { y0: -.62 }));

// Por mapa, el lado A: [x, z, largo, giro]. El lado B recibe lo mismo girado 180°.
export const SACOS = {
  patio_ferroviario: [[5.5, 6, 4, 0], [12.5, 21.5, 4, .24]],
  napoles: [[-11, 2.5, 2, -.72], [-11.5, 14, 2, 0]],
  dubai: [[9.5, .5, 2, .12], [-18, 16, 4, 0]],
  el_cairo: [[3.5, 15.5, 2, -.12]],
  sidney: [[-1, 7.5, 2, -.12], [13, 7.5, 2, .24]],
  central_invernal: [[-9.4, 3.2, 2, -.24], [11, 14, 4, .24], [-20, 18.5, 4, -.12]],
  torres_del_paine: [[7.5, 2.5, 4, -.24], [15, 12, 4, -.12]],
  rapa_nui: [[8.5, .5, 4, -.12], [-16.5, 13, 4, 0]],
  mall: [[6.5, 4.5, 4, .24], [15.5, 3.5, 4, .24]],
  entre_dos_casas: [[0, 5.5, 4, 0]],
  torre_de_agua: [[-3, 5.5, 4, -.12]],
  muelle_de_vidrio: [[4, 6.5, 4, .12], [-8.5, 12.5, 4, .12]],
  valle_del_glaciar: [[-12.5, 0, 4, -.24], [5.5, 6.5, 4, .12], [-11.5, 15, 4, -.24], [2, 34, 4, .1]],
  costa_larga: [[-15.5, 0, 4, -.24], [-7, 8.5, 4, 0], [12, 8.5, 4, -.24], [-4, 38, 4, .1]],
};

// Autos quemados: [modelo, pose, x, z, giro], también del lado A.
export const AUTOS = {
  patio_ferroviario: [['camioneta', 'techo', -2, 16.5, 1.69]],
  cerro_portuario: [['sedan', 'pie', -6, 18, 1.57]],
  central_invernal: [['camioneta', 'pie', -11, 15, 1.69]],
  entre_dos_casas: [['sedan', 'pie', -9, 10.5, 1.81]],
  torre_de_agua: [['sedan', 'techo', -6.5, 11.5, 1.81]],
};

// Murallas reventadas: [tipo, x, z, giro, largo], también del lado A.
export const MURALLAS = {
  patio_ferroviario: [[1, 21.5, 18.5, 1.45], [2, -5.5, 3.5, 1.57], [3, -21, 18.5, 1.81]],
  cerro_portuario: [[3, 6, 18, -.12], [1, -13.5, 19, .12, 3.4]],
  napoles: [[1, 15.5, 6, 1.57], [2, -10, 21, 1.69]],
  dubai: [[1, -10, 15.5, 1.57], [2, 30.5, 5, 1.81, 3.4]],
  el_cairo: [[1, -21.5, 0, 1.33], [2, -11.5, 17, -.12, 3.4]],
  sidney: [[2, 13.5, 14, 1.57, 3.4]],
  central_invernal: [[1, 21, 17.5, 1.33]],
  torres_del_paine: [[3, -7, 2, -.6], [1, -16, 14, -.24], [2, 6.5, 20, -.12]],
  rapa_nui: [[1, 15, 2, 1.45], [3, -6.5, 4.5, .12], [2, 17, 7.5, 0]],
  calle_volcada: [[1, -11, 7.5, 1.45], [2, 11, 2.5, 1.33]],
  egipto: [[1, 18, 2.5, .24], [3, -1.5, 8, 1.81]],
  mall: [[2, .5, 7, -.24], [1, 12, 8, .12]],
  entre_dos_casas: [[1, 6.5, 15, -.12], [3, -5, 16, .12]],
  torre_de_agua: [[2, -7.5, .5, -.36], [1, 12.5, 8, 1.57]],
  muelle_de_vidrio: [[1, -10, 1, 1.09], [2, -.5, 11, -.24]],
  valle_del_glaciar: [[3, -7, 3.5, .97], [1, 13, 5, -.12], [2, 7, 2, 1.33]],
  costa_larga: [[2, -9, 0, -.6], [1, -16.5, 5, 1.33], [3, 16, 4.5, -.12]],
};

const gemelas = (a) => [a, { ...a, id: `${a.id}_b`, x: -a.x, z: -a.z, rot: a.rot + Math.PI }];
export function coberturasGuerra(id) {
  return [...(SACOS[id] ?? []).flatMap(([x, z, largo, rot = 0], i) => gemelas(sacos(`sacos_${i}`, x, z, largo, rot))),
    ...(MURALLAS[id] ?? []).flatMap(([tipo, x, z, rot, largo], i) => gemelas(muralla(`muralla_${i}`, tipo, x, z, rot, largo))),
    ...(AUTOS[id] ?? []).flatMap(([modelo, pose, x, z, rot], i) => gemelas(auto(`auto_${i}`, modelo, pose, x, z, rot)))];
}
