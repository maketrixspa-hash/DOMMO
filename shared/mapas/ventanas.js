// Coordenadas en la cara exterior. La misma lista recorta los muros y coloca los marcos.
export function ventanas(b, estilo, lateral, lado) {
  const largo = lateral ? b.d : b.w;
  const salida = lateral && b.salida === (lado > 0 ? '+x' : '-x');
  const lista = [];
  if (estilo === 'portuario') {
    const modulos = Math.floor(largo / 2.75);
    for (let i = 0; i < modulos; i++) {
      const x = largo * ((i + .5) / modulos - .5);
      if (Math.abs(x) >= 1.45) lista.push({ x, y: 1.64, ancho: .9, alto: 1.28,
        pintura: lateral && lado === 1 && b.z >= 0 && i === 0 });
      lista.push({ x, y: b.h * .75, ancho: .9, alto: 1.28, jardin: i % 3 !== 1 });
    }
    return lista;
  }
  const italiana = estilo === 'positano';
  const haciaCalle = lateral === (estilo !== 'alseef' && b.x !== 0) && lado === -Math.sign(lateral ? b.x : b.z);
  const tramo = (largo - 2.15) / 2;
  const n = Math.max(1, Math.floor(tramo / (italiana ? 2.55 : 2.15)));
  const ancho = Math.min(1.16, tramo / n * .44);
  const nivel = b.escalera?.altura ?? b.h * .51;
  for (const signo of [-1, 1]) for (let i = 0; i < n; i++) {
    const x = signo * (1.12 + tramo * (i + .5) / n);
    lista.push({ x, y: 1.55, ancho, alto: 1.37, pintura: haciaCalle && signo === 1 && !i, tramo: tramo/n });
    if ((italiana || estilo === 'kirribilli') && b.h >= 4.45) {
      lista.push({ x, y: nivel + 1.25, ancho, alto: b.h >= 5 ? 1.52 : 1.13, balcon: italiana && (i+b.color)%2===0 });
    }
  }
  if (italiana && !salida) lista.push({ x: 0, y: nivel + 1.16, ancho: 1.02, alto: 1.72, balcon: true });
  return lista;
}

export function abrirVentanas(caras, b, estilo) {
  for (const lateral of [false, true]) for (const lado of [-1, 1]) {
    const cara = (lado === 1 ? '+' : '-') + (lateral ? 'x' : 'z');
    for (const v of ventanas(b, estilo, lateral, lado)) {
      if (v.pintura) continue;
      caras[cara].push({ c: v.x * lado * (lateral ? -1 : 1), ancho: v.ancho,
        y0: v.y - v.alto/2, y1: v.y + v.alto/2 });
    }
  }
  return caras;
}
