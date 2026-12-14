import { patioFerroviario } from './patioFerroviario.js';
import { centralInvernal } from './centralInvernal.js';
import { arenasNuevas } from './arenas.js';

export const MAPAS = Object.fromEntries([patioFerroviario, centralInvernal, ...arenasNuevas].map((mapa) => [mapa.id, mapa]));
export { patioFerroviario, centralInvernal };

// Rotación competitiva: cada semana (lunes, hora de Chile) descansa un mapa distinto, en orden.
// Las salas privadas, la práctica y los torneos pueden usar cualquiera.
export function rotacionCompetitiva(semana) {
  const ids = Object.values(MAPAS).filter((m) => m.habilitado).map((m) => m.id);
  const descansa = ids[((semana % ids.length) + ids.length) % ids.length];
  return { descansa, activos: ids.filter((id) => id !== descansa) };
}
