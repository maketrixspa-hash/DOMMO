// Vibración en el celular: un pulso corto distinto para cada cosa que importa en el duelo. Se engancha a los
// sonidos del juego (el mismo momento en que suena el disparo, el dolor o el aviso de la baja), así funciona
// igual en la práctica y en línea sin tocar la lógica del duelo. Solo vibra con controles táctiles.
// Ojo: Safari en iPhone no permite vibrar desde una página; ahí esto no hace nada.

export const PATRONES = {
  disparo: 12,
  cuchillo: 18,
  impacto: 22, // le diste al rival
  impactoCabeza: [18, 30, 26],
  dano: 55, // te dieron
  bajaCabeza: [30, 40, 70],
  ruido: [10, 30, 10], // pisaste grava, vidrio o chapa
  estallido: 80,
};
const ESPERA_DISPARO = 70; // ms: las automáticas no convierten el teléfono en un taladro
const SUPERFICIES_RUIDOSAS = new Set(['grava', 'vidrio', 'chapa']);

export const puedeVibrar = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

// Traduce una llamada al audio en un pulso (o null). Separado para probarlo sin navegador.
export function patronDeSonido(metodo, args) {
  switch (metodo) {
    case 'disparo': return args[0] === 0 && (args[1] ?? 0) === 0 ? 'disparo' : null; // distancia 0: el tuyo
    case 'cuchillo': return args.length === 0 ? 'cuchillo' : null;
    case 'impacto': return args[0] ? 'impactoCabeza' : 'impacto';
    case 'dolor': return 'dano';
    case 'aviso': return args[0] === 'headshot' ? 'bajaCabeza' : null;
    case 'paso': return (args[1] ?? 0) === 0 && SUPERFICIES_RUIDOSAS.has(args[0]) ? 'ruido' : null;
    case 'estallido': return (args[0] ?? 99) < 7 ? 'estallido' : null;
    default: return null;
  }
}

// activo(): ¿vibrar ahora? (opción encendida, controles táctiles y en partida).
export function envolverConVibracion(audio, activo) {
  if (!puedeVibrar()) return audio;
  let ultimoDisparo = 0;
  for (const metodo of ['disparo', 'cuchillo', 'impacto', 'dolor', 'aviso', 'paso', 'estallido']) {
    const original = audio[metodo];
    if (typeof original !== 'function') continue;
    audio[metodo] = function (...args) {
      const tipo = patronDeSonido(metodo, args);
      if (tipo && activo()) {
        const ahora = performance.now();
        if (tipo !== 'disparo' || ahora - ultimoDisparo >= ESPERA_DISPARO) {
          if (tipo === 'disparo') ultimoDisparo = ahora;
          try { navigator.vibrate(PATRONES[tipo]); } catch { /* el navegador puede negarlo */ }
        }
      }
      return original.apply(this, args);
    };
  }
  return audio;
}
