import { ARMAS } from './constantes.js';

export const ESCENARIOS_BOT = {
  esquina: { nombre: 'Cruzar la esquina', propio: [-1.7, 21, 0], rival: [0, 13, Math.PI] },
  defensa: { nombre: 'Defender la entrada', propio: [-5.5, 25.5, 0], rival: [-5.5, 17, Math.PI] },
  retirada: { nombre: 'Volver a cobertura', propio: [1.2, 23, 0], rival: [0, 14, Math.PI] },
};

export const EJERCICIOS_ARENA = {
  inicio: { nombre: 'Primer intercambio', limite: 60, objetivo: 'Mueve la mira para empezar.' },
  frenada: { nombre: 'Frenada y disparo', limite: 45, objetivo: 'Sal de cobertura, detente y acierta 5 veces.' },
  asomo: { nombre: 'Asomo y retirada', limite: 45, objetivo: 'Sal, acierta y vuelve a cobertura. Completa 3 ciclos.' },
};

// La referencia nunca entra en la clasificación pública. Repetirla conserva las posiciones y el orden.
export function semillaAcademia(arma) {
  const indice = Object.keys(ARMAS).indexOf(arma);
  return 2030 + Math.max(0, indice) * 109;
}
