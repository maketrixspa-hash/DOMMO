// Murallas reventadas por una bomba: su silueta la comparten la colisión (formas.js) y el dibujo (client/src/render/guerra.js).
// Medidas en fracción del largo (u, desde el centro) y del alto (v, desde el suelo).
//   1 brecha: la bomba la partió hasta el suelo y se cruza a pie. 2 boquete: hoyo a la altura del pecho, se ve y se dispara
//   a través. 3 derrumbe: medio muro en el suelo y un hoyo en lo que sigue en pie.
export const MURALLA = [5, 0.42, 2.9]; // largo, grueso y alto
const ovalo = (cu, cv, ru, rv) => [1, .84, 1.08, .92, 1.1, .86, 1.04, .9, 1.06, .82, 1, .95].map((k, i) => [cu + Math.cos(i / 6 * Math.PI) * ru * k, cv + Math.sin(i / 6 * Math.PI) * rv * k]);
export const SILUETAS = {
  1: { foco: [0, .42], trozos: [
    [[-.5, 0], [-.18, 0], [-.21, .2], [-.25, .42], [-.23, .6], [-.3, .74], [-.33, .9], [-.42, 1], [-.5, .97]],
    [[.5, 0], [.5, .8], [.41, .86], [.34, .7], [.27, .63], [.25, .42], [.2, .22], [.17, 0]]], hueco: null },
  2: { foco: [.02, .47], trozos: [[[-.5, 0], [.5, 0], [.5, .9], [.38, 1], [.2, .95], [.06, .9], [-.1, .92], [-.24, 1], [-.5, .96]]], hueco: ovalo(.02, .47, .19, .25) },
  3: { foco: [-.17, .5], trozos: [[[-.5, 0], [.5, 0], [.5, .17], [.36, .24], [.24, .4], [.13, .5], [.06, .78], [-.08, .86], [-.22, 1], [-.5, .93]]], hueco: ovalo(-.17, .48, .12, .19) },
};

export function dentroDe(pol, u, v) {
  let si = false;
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
    const [a, b] = pol[i], [c, d] = pol[j];
    if (b > v !== d > v && u < (c - a) * (v - b) / (d - b) + a) si = !si;
  }
  return si;
}
export const enMuralla = ({ trozos, hueco }, u, v) => trozos.some((t) => dentroDe(t, u, v)) && !(hueco && dentroDe(hueco, u, v));

// Cajas que siguen la silueta: celdas de unos 25 cm juntadas en los rectángulos más grandes posibles.
export function cajasMuralla(tipo, w, d, h) {
  const s = SILUETAS[tipo], nu = Math.round(w / .25), nv = Math.round(h / .24), libre = [];
  for (let j = 0; j < nv; j++) libre.push(Array.from({ length: nu }, (_, i) => enMuralla(s, (i + .5) / nu - .5, (j + .5) / nv)));
  const cajas = [];
  for (;;) {
    let mejor = null;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      let ancho = nu;
      for (let b = 1; j + b <= nv && libre[j + b - 1][i]; b++) {
        let a = 0; while (i + a < nu && a < ancho && libre[j + b - 1][i + a]) a++;
        ancho = a;
        if (!mejor || a * b > mejor.a * mejor.b) mejor = { i, j, a, b };
      }
    }
    if (!mejor || mejor.a * mejor.b < 2) return cajas; // un ladrillo suelto no choca
    for (let b = 0; b < mejor.b; b++) for (let a = 0; a < mejor.a; a++) libre[mejor.j + b][mejor.i + a] = false;
    cajas.push({ x: ((mejor.i + mejor.a / 2) / nu - .5) * w, z: 0, w: mejor.a / nu * w, d, y0: mejor.j / nv * h, h: mejor.b / nv * h });
  }
}
