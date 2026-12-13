// Apuesta entre los dos participantes de un duelo (entrega 3, CLP de prueba).
// Todo se calcula en pesos enteros. Redondeo: la comisión se redondea hacia abajo (a favor de los jugadores)
// y el pago es exactamente pozo − comisión, así pago + comisión = pozo, sin pesos perdidos ni inventados.
export const APUESTA = { minimo: 100, maximo: 20000, comisionPorcentaje: 8 };

export function aporteValido(aporte) {
  return Number.isSafeInteger(aporte) && aporte >= APUESTA.minimo && aporte <= APUESTA.maximo;
}

export function desglose(aporte) {
  if (!aporteValido(aporte)) return null;
  const pozo = aporte * 2;
  const comision = Math.floor((pozo * APUESTA.comisionPorcentaje) / 100);
  return { aporte, pozo, comision, pago: pozo - comision, porcentaje: APUESTA.comisionPorcentaje };
}

export const clp = (n) => `$${Math.trunc(n).toLocaleString('es-CL')}`;

export const REGLA_REDONDEO = 'La comisión (8 % del pozo) se redondea hacia abajo al peso entero; el ganador recibe el pozo menos esa comisión.';
