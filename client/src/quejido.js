// Vocal corta sintetizada: pulsos de la glotis, resonancias de una "a" y
// exhalación. Se calcula una vez por timbre y se reutiliza en cada impacto.
export function crearQuejido(ctx, agudo) {
  const hz = ctx.sampleRate;
  const muestra = ctx.createBuffer(1, Math.round(hz * .48), hz);
  const canal = muestra.getChannelData(0);
  const resonancias = [[690, 135, 1], [1210, 185, .76], [2440, 250, .34]].map(([f, ancho, peso]) => {
    const r = Math.exp(-Math.PI * ancho / hz);
    return { a: 2 * r * Math.cos(2 * Math.PI * f * (agudo ? 1.16 : 1) / hz),
      b: r * r, peso, anterior: 0, previo: 0 };
  });
  let fase = 0, pulso = 0, aspereza = 1, pico = .001;
  for (let i = 0; i < canal.length; i++) {
    const t = i / hz, k = i / canal.length;
    const f = (agudo ? 202 : 137) * (1 + .38 * Math.sin(Math.min(Math.PI, 21 * t)) - .48 * k);
    fase += f * aspereza / hz;
    if (fase >= 1) {
      fase -= 1;
      pulso = .65 + Math.random() * .5;
      aspereza = .94 + Math.random() * .12;
    }
    const aire = (Math.random() - .5) * (.045 + .28 * k * k);
    const voz = aire + pulso * Math.max(0, 1 - 1.28 * k);
    pulso *= Math.exp(-4200 / hz);
    let suma = 0;
    for (const r of resonancias) {
      const valor = voz + r.a * r.anterior - r.b * r.previo;
      r.previo = r.anterior;
      r.anterior = valor;
      suma += r.peso * valor;
    }
    const envolvente = Math.min(1, t / .036) * (1 - k ** 1.5) ** 1.65;
    canal[i] = suma * envolvente;
    pico = Math.max(pico, Math.abs(canal[i]));
  }
  for (let i = 0; i < canal.length; i++) canal[i] = .88 * Math.tanh(2.1 * canal[i] / pico);
  return muestra;
}
