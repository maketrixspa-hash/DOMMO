// Progreso de la cuenta: misiones diarias y semanales, pase de temporada gratis, racha de días, temporadas de
// rango y tienda de aspectos. Todo lo que se gana es visual: nada da ventaja en el duelo.
// Lo usan el servidor (fuente de verdad) y el cliente (para mostrar textos y catálogo).

// Las fechas se cuentan en hora de Chile continental (UTC−3 en verano, que es cuando parte el juego).
export const DESFASE_CHILE = -3 * 3600e3;
const DIA = 864e5;
export const diaDe = (ms) => Math.floor((ms + DESFASE_CHILE) / DIA);
// Lunes 30 de noviembre de 2026 (día 0 de la semana 0).
const LUNES_BASE = diaDe(Date.UTC(2026, 10, 30, 12));
export const semanaDe = (ms) => Math.floor((diaDe(ms) - LUNES_BASE) / 7);

// ---------------------------------------------------------------- temporadas
// 8 semanas por temporada. Al cambiar: insignia del rango alcanzado, puntaje a medio camino del inicial y
// las partidas de calibración de nuevo.
export const TEMPORADA = { semanas: 8, nivelesPase: 30, xpPorNivel: 400 };
export const temporadaDe = (ms) => Math.floor(semanaDe(ms) / TEMPORADA.semanas) + 1;
export function finTemporada(numero) {
  const dia = LUNES_BASE + numero * TEMPORADA.semanas * 7;
  return dia * DIA - DESFASE_CHILE;
}

// ---------------------------------------------------------------- experiencia
export const XP = {
  duelo: 60, victoria: 60, ronda: 10, practica: 30, practicaVictoria: 30, tutorial: 200,
  racha: 15, rachaMax: 7, // por día de racha, con tope de 7 días
};
export const nivelDe = (xp) => Math.min(TEMPORADA.nivelesPase, Math.floor(xp / TEMPORADA.xpPorNivel));

// ---------------------------------------------------------------- misiones
// cuenta: qué se suma. dónde: 'linea' (solo duelos en línea) o 'todo' (también práctica contra el bot).
export const MISIONES = {
  jugar: { texto: (n) => `Juega ${n} duelos`, cuenta: 'duelos', donde: 'todo' },
  ganar: { texto: (n) => `Gana ${n} duelos`, cuenta: 'victorias', donde: 'todo' },
  ganarLinea: { texto: (n) => `Gana ${n} duelo${n > 1 ? 's' : ''} en línea`, cuenta: 'victorias', donde: 'linea' },
  bajas: { texto: (n) => `Elimina ${n} veces al rival`, cuenta: 'bajas', donde: 'todo' },
  cabeza: { texto: (n) => `Haz ${n} bajas de un tiro a la cabeza`, cuenta: 'cabeza', donde: 'todo' },
  granadas: { texto: (n) => `Lanza ${n} granadas`, cuenta: 'granadas', donde: 'todo' },
  rondas: { texto: (n) => `Gana ${n} rondas`, cuenta: 'rondas', donde: 'todo' },
  humoGana: { texto: (n) => `Gana ${n} ronda${n > 1 ? 's' : ''} en la que usaste humo`, cuenta: 'rondasConHumo', donde: 'todo' },
};
const DIARIAS = [['jugar', 2], ['ganar', 1], ['bajas', 5], ['cabeza', 2], ['granadas', 2], ['rondas', 6], ['humoGana', 1]];
const SEMANALES = [['ganarLinea', 3], ['cabeza', 12], ['rondas', 30], ['jugar', 12], ['granadas', 10]];
export const RECOMPENSA_MISION = { diaria: { xp: 150, fichas: 20 }, semanal: { xp: 500, fichas: 80 } };

// Mezcla determinista por día o semana: todos ven las mismas misiones ese día.
function elegir(lista, cantidad, semilla) {
  const copia = [...lista];
  let s = (semilla * 2654435761) >>> 0;
  for (let i = copia.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia.slice(0, cantidad);
}
export function misionesDe(ms) {
  const dia = diaDe(ms), semana = semanaDe(ms);
  const crear = (tipo, periodo) => ([id, meta], i) => ({ id: `${periodo}${tipo === 'diaria' ? dia : semana}-${i}`, tipo, mision: id, meta,
    texto: MISIONES[id].texto(meta), donde: MISIONES[id].donde, ...RECOMPENSA_MISION[tipo] });
  return [...elegir(DIARIAS, 3, dia + 7).map(crear('diaria', 'd')), ...elegir(SEMANALES, 2, semana + 101).map(crear('semanal', 's'))];
}

// ---------------------------------------------------------------- catálogo de aspectos
// tipo: aspecto (color del arma), tarjeta (fondo del perfil), titulo (texto bajo el alias).
export const CATALOGO = {
  arma_arena: { tipo: 'aspecto', nombre: 'Arena', color: '#b49a6c', precio: 120 },
  arma_bosque: { tipo: 'aspecto', nombre: 'Bosque', color: '#56704a', precio: 120 },
  arma_nieve: { tipo: 'aspecto', nombre: 'Nieve', color: '#d9dde0', precio: 160 },
  arma_carbon: { tipo: 'aspecto', nombre: 'Carbón', color: '#2c2f33', precio: 160 },
  arma_cobre: { tipo: 'aspecto', nombre: 'Cobre', color: '#a8643a', precio: 240 },
  arma_cobalto: { tipo: 'aspecto', nombre: 'Cobalto', color: '#3c5c9a', precio: 240 },
  tarjeta_atardecer: { tipo: 'tarjeta', nombre: 'Atardecer', fondo: 'linear-gradient(135deg,#f08a4b,#7a3b69)', precio: 100 },
  tarjeta_cordillera: { tipo: 'tarjeta', nombre: 'Cordillera', fondo: 'linear-gradient(160deg,#dfe8f0,#5d7186 60%,#2a3440)', precio: 100 },
  tarjeta_desierto: { tipo: 'tarjeta', nombre: 'Desierto', fondo: 'linear-gradient(180deg,#f6d79b,#c47a3f)', precio: 100 },
  tarjeta_noche: { tipo: 'tarjeta', nombre: 'Noche', fondo: 'radial-gradient(circle at 70% 20%,#3d4f8f,#0d1020 70%)', precio: 140 },
  titulo_puntero: { tipo: 'titulo', nombre: 'Puntero', precio: 80 },
  titulo_sombra: { tipo: 'titulo', nombre: 'Sombra del patio', precio: 80 },
  titulo_estratega: { tipo: 'titulo', nombre: 'Estratega', precio: 80 },
  // Solo del pase (precio null: no se venden).
  arma_glaciar: { tipo: 'aspecto', nombre: 'Glaciar', color: '#7fc7d9', precio: null },
  arma_brasa: { tipo: 'aspecto', nombre: 'Brasa', color: '#c2412d', precio: null },
  tarjeta_aurora: { tipo: 'tarjeta', nombre: 'Aurora', fondo: 'linear-gradient(135deg,#1b2a4a,#2e8a7a 50%,#9be08a)', precio: null },
  titulo_veterano: { tipo: 'titulo', nombre: 'Veterano de temporada', precio: null },
  titulo_imparable: { tipo: 'titulo', nombre: 'Imparable', precio: null },
  // Solo del evento de Año Nuevo (se ganan con sus misiones).
  arma_champana: { tipo: 'aspecto', nombre: 'Champaña', color: '#cfae62', precio: null, evento: 'ano_nuevo_2027' },
  tarjeta_fuegos: { tipo: 'tarjeta', nombre: 'Fuegos sobre la Calle', fondo: 'radial-gradient(circle at 25% 30%,#f7d774 0 3%,transparent 9%),radial-gradient(circle at 72% 22%,#ff6b8a 0 2.5%,transparent 8%),radial-gradient(circle at 55% 55%,#7fd6ff 0 2%,transparent 7%),linear-gradient(180deg,#0b0f2a,#2a1840 70%,#4a2a35)', precio: null, evento: 'ano_nuevo_2027' },
  titulo_pirotecnico: { tipo: 'titulo', nombre: 'Pirotécnico', precio: null, evento: 'ano_nuevo_2027' },
};

// Paquetes con dinero real: se muestran, pero el pago real está desactivado hasta tener revisión legal.
export const PAQUETES = [
  { id: 'inicio', nombre: 'Pack de inicio', detalle: '600 fichas + tarjeta Atardecer', precioCLP: 1990 },
  { id: 'fichas_1500', nombre: '1.500 fichas', detalle: 'Para aspectos y tarjetas', precioCLP: 4990 },
];

// Pase gratis: fichas en cada nivel y un aspecto exclusivo en algunos.
export function recompensaNivel(nivel) {
  const especiales = { 5: 'titulo_imparable', 10: 'arma_glaciar', 15: 'tarjeta_aurora', 20: 'arma_brasa', 30: 'titulo_veterano' };
  return { fichas: nivel % 5 === 0 ? 60 : 25, cosmetico: especiales[nivel] ?? null };
}

// ---------------------------------------------------------------- racha
// Un día sin jugar no corta la racha (día de gracia); dos sí.
export function avanzarRacha(racha, hoy) {
  if (!racha || racha.ultimo === undefined) return { dias: 1, ultimo: hoy, nueva: true };
  const salto = hoy - racha.ultimo;
  if (salto <= 0) return { ...racha, nueva: false };
  return { dias: salto <= 2 ? racha.dias + 1 : 1, ultimo: hoy, nueva: true };
}
export const premioRacha = (dias) => ({ xp: XP.racha * Math.min(dias, XP.rachaMax), fichas: dias % 7 === 0 ? 50 : 0 });
