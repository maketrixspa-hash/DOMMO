import { patioFerroviario } from './patioFerroviario.js';
import { centralInvernal } from './centralInvernal.js';
import { arenasNuevas } from './arenas.js';

export const MAPAS = Object.fromEntries([patioFerroviario, centralInvernal, ...arenasNuevas].map((mapa) => [mapa.id, mapa]));
export { patioFerroviario, centralInvernal };
