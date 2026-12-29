// Dinero del duelo y compra del chaleco antibalas. Es plata del juego (pesos ficticios por duelo), no la billetera
// de la entrega 3. Lo usan el servidor (duelo autoritativo) y la práctica, así las reglas son las mismas.
import { GRANADAS, sinGranadas } from './granadas.js';

// Chaleco: protege solo el torso. Sin chaleco el fusil M4 mata con 1 bala a la cabeza o 3 al cuerpo;
// con chaleco el torso necesita 4. La cabeza sigue siendo mortal de un tiro.
export const CHALECO = { precio: 20, factorTorso: 0.75 };

export const ECONOMIA = {
  inicial: 20, // alcanza para el chaleco de la primera ronda
  ganarRonda: 15,
  baja: 10, // por cada enemigo eliminado, en el momento
  perderRonda: 10, // también el empate
  bonoPorDerrota: 5, bonoMaximo: 15, // cada derrota seguida paga $5 más (hasta +$15): siempre hay con qué remontar
  maximo: 60,
  tiempoCompra: 10, // segundos de ronda (después de la cuenta regresiva) en que todavía se puede comprar
};

// Granadas: una de cada tipo como máximo; la que no se usa se conserva si se sobrevive a la ronda.
export const ARTICULOS = { chaleco: CHALECO, humo: GRANADAS.humo, cegadora: GRANADAS.cegadora };
export const esGranada = (articulo) => articulo === 'humo' || articulo === 'cegadora';

export function danoConChaleco(dano, zona, chaleco) {
  return chaleco && zona === 'torso' ? Math.round(dano * CHALECO.factorTorso) : dano;
}

// fase: 'previa' (cuenta regresiva) o 'jugando'; transcurrido: segundos de ronda ya jugados.
export function enTiempoDeCompra(fase, transcurrido) {
  return fase === 'previa' || (fase === 'jugando' && transcurrido <= ECONOMIA.tiempoCompra);
}

// Devuelve el motivo del rechazo o null si se puede comprar. cuenta: { dinero, chaleco, vivo }
export function motivoRechazo(cuenta, articulo, fase, transcurrido) {
  if (!ARTICULOS[articulo]) return 'articulo';
  if (!enTiempoDeCompra(fase, transcurrido)) return 'tiempo';
  if (cuenta.vivo === false) return 'muerto';
  if (articulo === 'chaleco' && cuenta.chaleco) return 'ya_tiene';
  if (esGranada(articulo) && (cuenta.granadas?.[articulo] ?? 0) >= 1) return 'ya_tiene';
  if (cuenta.dinero < ARTICULOS[articulo].precio) return 'dinero';
  return null;
}

export function comprar(cuenta, articulo, fase, transcurrido) {
  const motivo = motivoRechazo(cuenta, articulo, fase, transcurrido);
  if (motivo) return motivo;
  cuenta.dinero -= ARTICULOS[articulo].precio;
  if (articulo === 'chaleco') cuenta.chaleco = true;
  if (esGranada(articulo)) { cuenta.granadas ??= sinGranadas(); cuenta.granadas[articulo] = 1; }
  return null;
}

// Pago al cerrar la ronda. Quien muere pierde el chaleco y las granadas; quien sigue vivo los conserva.
export function pagoDeRonda(gano, derrotasPrevias = 0) {
  if (gano) return ECONOMIA.ganarRonda;
  return ECONOMIA.perderRonda + Math.min(ECONOMIA.bonoMaximo, ECONOMIA.bonoPorDerrota * derrotasPrevias);
}

// Premio por eliminar a un enemigo. Devuelve lo que de verdad se sumó (la cuenta tiene tope).
export function premiarBaja(cuenta) {
  const premio = Math.max(0, Math.min(ECONOMIA.baja, ECONOMIA.maximo - cuenta.dinero));
  cuenta.dinero += premio;
  return premio;
}

export function pagarRonda(cuenta, { gano, murio }) {
  const pago = pagoDeRonda(gano, cuenta.derrotasSeguidas ?? 0);
  cuenta.derrotasSeguidas = gano ? 0 : (cuenta.derrotasSeguidas ?? 0) + 1;
  cuenta.ultimoPago = pago;
  cuenta.dinero = Math.min(ECONOMIA.maximo, cuenta.dinero + pago);
  if (murio) { cuenta.chaleco = false; cuenta.granadas = sinGranadas(); }
}

export const TEXTO_RECHAZO = {
  tiempo: 'Ya pasó el tiempo de compra',
  dinero: 'No te alcanza',
  ya_tiene: 'Ya lo tienes',
  muerto: 'No puedes comprar ahora',
  articulo: 'Artículo desconocido',
};
