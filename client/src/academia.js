import { mejorResultado, PUNTERIA, RECORRIDO } from '../../shared/minijuegos.js';

const CLAVE = 'domo.academia.v1';
const estado = (() => {
  try { return JSON.parse(localStorage.getItem(CLAVE)) ?? {}; } catch { return {}; }
})();

export function perfilAcademia(control, arma = 'm4a1') {
  const conjunto = estado[control];
  return conjunto?.armas?.[arma] ?? (arma === 'm4a1' ? conjunto ?? {} : {});
}

export function registrarAcademia(control, tipo, resultado, arma = 'm4a1') {
  const conjunto = (estado[control] ??= {});
  const armas = (conjunto.armas ??= {});
  const perfil = (armas[arma] ??= arma === 'm4a1'
    ? Object.fromEntries(Object.entries(conjunto).filter(([clave]) => clave !== 'armas')) : {});
  const anterior = perfil[tipo] ?? {};
  if (tipo !== 'recorrido' && !resultado.completo) return { guardado: false, anterior: anterior.ultimo };
  const mejora = tipo === 'retroceso' ? !anterior.mejor || resultado.aciertos > anterior.mejor.aciertos
    : ['inicio', 'frenada', 'asomo'].includes(tipo) ? !anterior.mejor || resultado.tiempo < anterior.mejor.tiempo
      : tipo.startsWith('bot:') ? !anterior.mejor || (resultado.victoria && (!anterior.mejor.victoria || resultado.tiempo < anterior.mejor.tiempo))
      : mejorResultado(tipo, resultado, anterior.mejor);
  const historial = [...(anterior.historial ?? []), { ...resultado, fecha: Date.now() }].slice(-15);
  perfil[tipo] = { ultimo: resultado, mejor: mejora ? resultado : anterior.mejor, intentos: (anterior.intentos ?? 0) + 1, historial };
  try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch { /* se mantiene en la sesión */ }
  return { guardado: true, anterior: anterior.ultimo, mejora: mejora && !!anterior.mejor };
}

export function tendenciaAcademia(perfil) {
  const serie = perfil.punteria?.historial ?? [];
  if (serie.length < 2) return '';
  const primero = serie[0], ultimo = serie.at(-1);
  const cambios = [
    [ultimo.precision - primero.precision, 'pp de precisión'],
    [Number.isFinite(primero.medianaDianaMs) && Number.isFinite(ultimo.medianaDianaMs) ? ultimo.medianaDianaMs - primero.medianaDianaMs : NaN, 'ms de reacción'],
    [Number.isFinite(ultimo.centralidad) && Number.isFinite(primero.centralidad) ? ultimo.centralidad - primero.centralidad : NaN, 'pp de centrado'],
  ];
  return `Últimos ${serie.length} intentos · ${cambios.filter(([n]) => Number.isFinite(n)).map(([n, unidad]) => `${n > 0 ? '+' : ''}${n} ${unidad}`).join(' · ')}`;
}

export function sugerenciaAcademia(perfil) {
  const mira = perfil.punteria?.ultimo, carrera = perfil.recorrido?.ultimo, retroceso = perfil.retroceso?.ultimo;
  if (!mira) return { tipo: 'punteria', texto: 'Completa 30 dianas para medir tu precisión y el tiempo que tardas en adquirir un blanco.' };
  if (mira.aciertos < 20 || mira.precision < 70) return { tipo: 'punteria', texto: 'Apunta al centro y suelta el gatillo entre dianas. Primero busca 20 aciertos con al menos 70 % de precisión.' };
  if (!carrera?.completo) return { tipo: 'recorrido', texto: 'Haz una vuelta completa. Usa los parciales para saber en qué tramo pierdes más tiempo.' };
  if (!retroceso || retroceso.precision < 65) return { tipo: 'retroceso', texto: 'Haz ráfagas cortas y deja recuperar la mira. Intenta acertar al menos el 65 % de un cargador.' };
  if (mira.medianaDianaMs > 500) return { tipo: 'punteria', texto: 'Ahora trabaja la velocidad. Mantén la precisión al intentar bajar de 500 ms de mediana por diana acertada.' };
  return { tipo: 'practica', texto: 'Pasa al rival reactivo. Haz ráfagas cortas y vuelve a cobertura después de cada intercambio.' };
}

export function sugerenciaTrasDuelo({ tiros, impactos }, rondas, perfil) {
  const intercambios = rondas.filter((ronda) => ronda.primerDanoMs !== null);
  const primeroPromedio = intercambios.reduce((acumulado, ronda) => acumulado + ronda.primerDanoMs, 0) / Math.max(1, intercambios.length);
  if (tiros >= 12 && impactos / tiros < .3) return { tipo: 'punteria', texto: 'Acertaste menos del 30 % de tus disparos. Prueba Puntería para trabajar cambios de blanco y disparos centrados.' };
  if (intercambios.length >= 2 && primeroPromedio >= 18000) return { tipo: 'recorrido', texto: 'El primer intercambio llegó tarde en varias rondas. Practica rutas y compara tus parciales.' };
  return sugerenciaAcademia(perfil);
}

export function resumenAcademia(tipo, r, anterior) {
  if (tipo === 'retroceso') return `${r.aciertos} aciertos de ${r.disparos} disparos a 12 m · ${r.precision} % de precisión`;
  if (tipo === 'punteria') {
    const medidas = [`${r.aciertos}/${PUNTERIA.dianas} dianas`, `${r.precision} % de tiros acertados`];
    if (Number.isFinite(r.medianaDianaMs)) medidas.push(`${r.medianaDianaMs} ms de mediana por diana acertada`);
    if (anterior) {
      const cambio = r.aciertos - anterior.aciertos;
      if (cambio) medidas.push(`${cambio > 0 ? '+' : '−'}${Math.abs(cambio)} aciertos frente al intento anterior`);
      else medidas.push('Mismos aciertos que en el intento anterior');
    }
    return medidas.join(' · ');
  }
  const tramos = r.parciales ?? [];
  const medidas = [r.completo ? `${r.tiempo.toFixed(2)} s` : `${r.puntos}/${RECORRIDO.puntos.length} puntos`];
  if (anterior?.completo && r.completo) {
    const mejora = anterior.tiempo - r.tiempo;
    if (Math.abs(mejora) >= .01) medidas.push(`${Math.abs(mejora).toFixed(2)} s ${mejora > 0 ? 'más rápido' : 'más lento'} que el intento anterior`);
  }
  if (tramos.length) {
    const parciales = tramos.map((t, i) => t - (tramos[i-1] ?? 0));
    const másLargo = parciales.indexOf(Math.max(...parciales));
    medidas.push(`Tramo más largo: ${RECORRIDO.puntos[másLargo].nombre} (${parciales[másLargo].toFixed(1)} s)`);
  }
  return medidas.join(' · ');
}
