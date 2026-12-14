// Eventos de temporada: misiones propias con premios que solo se ganan jugando (no se venden) y un cambio
// visual en un mapa. Fechas en hora de Chile continental (UTC−3 en verano).
// Lo usan el servidor (cuenta el avance y entrega los premios) y el cliente (cartel, fuegos y textos).
import { MISIONES } from './progreso.js';

const chile = (anio, mes, dia, hora = 0) => Date.UTC(anio, mes - 1, dia, hora + 3);

export const EVENTOS = [
  {
    id: 'ano_nuevo_2027',
    nombre: 'Año Nuevo en la Calle Volcada',
    inicio: chile(2026, 12, 22),
    fin: chile(2027, 1, 6),
    medianoche: chile(2027, 1, 1), // cuenta regresiva del cartel
    mapa: 'calle_volcada', // ahí hay fuegos artificiales y es de noche durante el evento
    misiones: [
      { id: 'an_calle', mision: 'jugar', meta: 6, mapa: 'calle_volcada', texto: 'Juega 6 duelos en la Calle Volcada', premio: 'tarjeta_fuegos', xp: 300 },
      { id: 'an_cabeza', mision: 'cabeza', meta: 10, texto: 'Haz 10 bajas de un tiro a la cabeza', premio: 'titulo_pirotecnico', xp: 300 },
      { id: 'an_linea', mision: 'ganarLinea', meta: 4, texto: 'Gana 4 duelos en línea', premio: 'arma_champana', xp: 400 },
    ],
  },
];

// forzado: id de un evento para probarlo fuera de fecha (?evento= en la página, DOMMO_EVENTO en el servidor).
export function eventoActivo(ms, forzado = null) {
  if (forzado) {
    const e = EVENTOS.find((x) => x.id === forzado || x.id.startsWith(`${forzado}_`));
    if (e) return e;
  }
  return EVENTOS.find((e) => ms >= e.inicio && ms < e.fin) ?? null;
}

// ¿Cuenta esta misión con lo que pasó en el duelo? datos: lo mismo que suman las misiones, más mapa.
export function avanceEvento(m, datos, donde) {
  const def = MISIONES[m.mision];
  if (!def || (def.donde === 'linea' && donde !== 'linea')) return 0;
  if (m.mapa && datos.mapa !== m.mapa) return 0;
  return datos[def.cuenta] ?? 0;
}
