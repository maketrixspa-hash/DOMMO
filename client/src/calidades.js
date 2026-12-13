export const CALIDADES = {
  minima: { tex: 128, sombras: 0, oclusion: false, anisotropia: 1, reflejos: 0, pixeles: 0.85, efectos: false },
  media: { tex: 256, sombras: 2048, oclusion: false, anisotropia: 2, reflejos: 0.45, pixeles: 1.25, efectos: true },
  completa: { tex: 512, sombras: 2048, oclusion: true, anisotropia: 8, reflejos: 1, pixeles: 1.75, efectos: true },
};

export function nivelGrafico(preferencia, tactil) {
  return Object.hasOwn(CALIDADES, preferencia) ? preferencia : tactil ? 'media' : 'completa';
}
