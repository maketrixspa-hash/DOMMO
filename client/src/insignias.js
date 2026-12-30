// Medalla del rango e imagen de perfil, como HTML listo para poner junto a un alias.
import { imagenDe } from '../../shared/perfiles.js';
import { RANGOS, MEDALLAS_POR_RANGO, HABILIDAD } from '../../shared/habilidad.js';

const base = import.meta.env?.BASE_URL ?? '/';

export const rutaPerfil = (alias, elegida) => base + imagenDe(alias, elegida).archivo;
export const rutaMedalla = (rango) => `${base}rangos/${RANGOS.some((r) => r.id === rango) ? rango : 'calibrando'}.svg`;
export const htmlMedalla = (rango, clase = '') => `<img class="medalla-rango ${clase}" src="${rutaMedalla(rango)}" alt="" width="256" height="256" />`;
// Las cinco medallas de un rango, con las ganadas a color. pie(n) agrega un texto bajo cada una.
export const htmlMedallas = (id, ganadas = 0, pie = null) => RANGOS.some((r) => r.id === id)
  ? `<span class="cinco-medallas" role="img" aria-label="${ganadas} de ${MEDALLAS_POR_RANGO} medallas">${Array.from({ length: MEDALLAS_POR_RANGO }, (_, i) =>
    `<span class="${i < ganadas ? 'ganada' : ''}"><img src="${base}rangos/${id}-${i + 1}.svg" alt="" width="128" height="144" />${pie ? `<small>${pie(i + 1)}</small>` : ''}</span>`).join('')}</span>` : '';
// "2/5 medallas", o nada mientras calibra.
export const cuentaMedallas = (rango) => (Number.isInteger(rango?.medallas) && !rango.calibrando ? `${rango.medallas}/${MEDALLAS_POR_RANGO} medallas` : '');
export const textoCalibracion = (r) => {
  const total = HABILIDAD.partidasCalibracion, faltan = total - (r?.jugadas ?? 0);
  return `Tus primeras ${total} partidas competitivas deciden en qué rango quedas. ${faltan === 1 ? 'Te falta 1.' : `Te faltan ${faltan}.`}`;
};
export const textoSiguiente = (r) => (!r || r.calibrando || r.faltan === undefined ? ''
  : r.faltan === null ? 'Ganaste todas las medallas.'
    : r.medallas === MEDALLAS_POR_RANGO - 1 && r.siguiente ? `${r.faltan === 1 ? 'Te falta 1 punto' : `Te faltan ${r.faltan} puntos`} para la quinta medalla y subir a ${r.siguiente}.`
      : `${r.faltan === 1 ? 'Te falta 1 punto' : `Te faltan ${r.faltan} puntos`} para la próxima medalla.`);
export const htmlPerfil = (alias, elegida, clase = '') => `<img class="foto-perfil ${clase}" src="${rutaPerfil(alias, elegida)}" alt="" />`;
