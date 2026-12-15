import { patioFerroviario } from './patioFerroviario.js';
import { centralInvernal } from './centralInvernal.js';
import { arenasNuevas } from './arenas.js';

import { cerroPortuario } from './cerroPortuario.js';
import { barriosInternacionales } from './barriosInternacionales.js';

export const MAPAS = Object.fromEntries([patioFerroviario, centralInvernal, ...arenasNuevas, cerroPortuario, ...barriosInternacionales].map((mapa) => [mapa.id, mapa]));
export { patioFerroviario, centralInvernal };

// Mapas que admiten un arma: los de solo francotirador quedan fuera para las demás armas.
export const mapaAdmite = (mapa, arma) => !mapa.soloArma || mapa.soloArma === arma;
export const armaDelMapa = (mapa, arma) => mapa?.soloArma ?? arma;

// Rotación competitiva: cada semana (lunes, hora de Chile) descansa un mapa distinto, en orden.
// La fila de francotirador juega solo los mapas largos de francotirador (sin descanso: son dos).
// Las salas privadas, la práctica y los torneos pueden usar cualquiera.
export function rotacionCompetitiva(semana, arma = null) {
  const habilitados = Object.values(MAPAS).filter((m) => m.habilitado && !m.prototipo);
  const largos = habilitados.filter((m) => m.soloArma === 'sniper').map((m) => m.id);
  if (arma === 'sniper' && largos.length) return { descansa: null, activos: largos };
  const ids = habilitados.filter((m) => !m.soloArma).map((m) => m.id);
  const descansa = ids[((semana % ids.length) + ids.length) % ids.length];
  return { descansa, activos: ids.filter((id) => id !== descansa) };
}
