// Medalla del rango e imagen de perfil, como HTML listo para poner junto a un alias.
import { imagenDe } from '../../shared/perfiles.js';

const RANGOS = ['calibrando', 'bronce', 'plata', 'oro', 'elite'];
const base = import.meta.env?.BASE_URL ?? '/';

export const rutaPerfil = (alias, elegida) => base + imagenDe(alias, elegida).archivo;
export const rutaMedalla = (rango) => `${base}rangos/${RANGOS.includes(rango) ? rango : 'calibrando'}.svg`;
export const htmlMedalla = (rango, clase = '') => `<img class="medalla-rango ${clase}" src="${rutaMedalla(rango)}" alt="" width="256" height="256" />`;
export const htmlPerfil = (alias, elegida, clase = '') => `<img class="foto-perfil ${clase}" src="${rutaPerfil(alias, elegida)}" alt="" />`;
