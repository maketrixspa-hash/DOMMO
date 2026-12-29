// Trincheras: zanjas excavadas de verdad en el relieve. Se baja y se sube por las rampas, se corre por dentro sin que
// a uno lo vean desde el prado, se dispara de pie por encima del borde y de un salto se sale. El fondo va en la rejilla
// del terreno (0,5 m) y cada talud vertical lo sujeta una caja sólida del ancho de una celda.
//
// zanja: { x, z, w, d, hondo?, rampa? } con los bordes en múltiplos de 0,5 m. rampa '+x' | '-x' | '+z' | '-z': hacia ese
// lado el fondo sube hasta el nivel del prado; sin rampa, el fondo es parejo. Las zanjas que se tocan se unen solas.
const CELDA = 0.5;
export const HONDO = 1.1;

// Los dos bandos reciben la misma trinchera (giro de 180°).
export const zanjasGemelas = (lista) => [...lista, ...lista.map((q) => ({ ...q, x: -q.x, z: -q.z,
  ...(q.rampa ? { rampa: (q.rampa[0] === '+' ? '-' : '+') + q.rampa[1] } : {}) }))];

// Metros bajo el prado en (x, z): 0 fuera de las zanjas.
export function fondoZanja(zanjas, x, z) {
  let fondo = 0;
  for (const q of zanjas ?? []) {
    const u = x - q.x, v = z - q.z;
    if (Math.abs(u) > q.w / 2 + 1e-6 || Math.abs(v) > q.d / 2 + 1e-6) continue;
    let h = q.hondo ?? HONDO;
    if (q.rampa) {
      const enX = q.rampa[1] === 'x', s = q.rampa[0] === '+' ? 1 : -1;
      h *= Math.max(0, Math.min(1, .5 - s * (enX ? u / q.w : v / q.d)));
    }
    fondo = Math.max(fondo, h);
  }
  return fondo;
}

// Muros de contención: todas las celdas donde el suelo cae de golpe, juntadas en los rectángulos más largos posibles.
export function murosZanja(zanjas) {
  const deep = (i, j) => fondoZanja(zanjas, i * CELDA, j * CELDA) > .03;
  const dentro = (i, j) => zanjas.some((q) => Math.abs((i + .5) * CELDA - q.x) < q.w / 2 && Math.abs((j + .5) * CELDA - q.z) < q.d / 2);
  const celdas = new Map();
  for (const q of zanjas) {
    for (let i = Math.round((q.x - q.w / 2) / CELDA) - 1; i <= Math.round((q.x + q.w / 2) / CELDA); i++) {
      for (let j = Math.round((q.z - q.d / 2) / CELDA) - 1; j <= Math.round((q.z + q.d / 2) / CELDA); j++) {
        if (!dentro(i, j) && (deep(i, j) || deep(i + 1, j) || deep(i, j + 1) || deep(i + 1, j + 1))) celdas.set(`${i},${j}`, [i, j]);
      }
    }
  }
  const muros = [], hay = (i, j) => celdas.has(`${i},${j}`);
  while (celdas.size) {
    let mejor = null;
    for (const [i, j] of celdas.values()) {
      if (!hay(i - 1, j)) { let n = 1; while (hay(i + n, j)) n++; if (!mejor || n > mejor.n) mejor = { i, j, n, enX: true }; }
      if (!hay(i, j - 1)) { let n = 1; while (hay(i, j + n)) n++; if (!mejor || n > mejor.n) mejor = { i, j, n, enX: false }; }
    }
    const { i, j, n, enX } = mejor;
    for (let k = 0; k < n; k++) celdas.delete(enX ? `${i + k},${j}` : `${i},${j + k}`);
    const w = (enX ? n : 1) * CELDA, d = (enX ? 1 : n) * CELDA;
    muros.push({ x: i * CELDA + w / 2, z: j * CELDA + d / 2, w, d });
  }
  return muros;
}
