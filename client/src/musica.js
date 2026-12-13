// Tema original, pulsos y armonías sintetizadas. La espera conserva el compás al pasar de un panel a otro.
const PULSO = 60 / 108;
const BAJOS = [38, 34, 41, 36, 38, 34, 43, 36];
const ARPEGIOS = [
  [62, 65, 69, 76], [58, 62, 65, 72], [65, 69, 72, 76], [60, 64, 67, 74],
  [62, 65, 69, 72], [58, 62, 65, 69], [67, 70, 74, 77], [60, 64, 69, 74],
];
const frec = (nota) => 440 * 2 ** ((nota - 69) / 12);

export function crearMusica(audio, destino) {
  const ctx = audio.ctx;
  const nivel = ctx.createGain();
  nivel.connect(destino);
  const arranque = ctx.currentTime;
  nivel.gain.setValueAtTime(0, arranque);
  nivel.gain.linearRampToValueAtTime(1, arranque + .42);
  let siguiente = arranque + .035, pulso = 0;

  function tocar(t, paso) {
    const compas = Math.floor(paso / 8) % BAJOS.length;
    const i = paso % 8;
    const tono = (nota, dur, ganancia, tipo) => audio.tono(nivel, t, { frec: frec(nota), dur, ganancia, tipo });
    if (i === 0 || i === 4 || i === 7) tono(BAJOS[compas], .19 + (i === 0 ? .16 : 0), .17, 'sine');
    if (i === 0 || i === 4) audio.tono(nivel, t, { frec: 98, hasta: 42, dur: .13, ganancia: .18 });
    if (i === 2 || i === 6) audio.rafaga(nivel, t, .12, { frec: 1600, ganancia: .048, caida: .1, tipo: 'bandpass' });
    if (i % 2 || paso > 31) audio.rafaga(nivel, t, .04, { frec: 7800, ganancia: .026, caida: .04, tipo: 'highpass' });
    if (i !== 4 || compas >= 4) tono(ARPEGIOS[compas][[0, 2, 1, 3, 0, 1, 2, 3][i]], .49, i % 2 ? .043 : .062, 'triangle');
    if (i === 0) for (const nota of ARPEGIOS[compas].slice(0, 3)) tono(nota - 12, 1.85, .024, 'sine');
  }

  const programar = () => {
    if (ctx.state !== 'running') return;
    if (siguiente < ctx.currentTime) siguiente = ctx.currentTime + .025;
    while (siguiente < ctx.currentTime + .19) {
      tocar(siguiente, pulso++);
      siguiente += PULSO / 2;
    }
  };
  programar();
  const reloj = setInterval(programar, 75);
  return () => {
    clearInterval(reloj);
    const t = ctx.currentTime;
    if (nivel.gain.cancelAndHoldAtTime) nivel.gain.cancelAndHoldAtTime(t);
    else nivel.gain.cancelScheduledValues(t);
    nivel.gain.setTargetAtTime(0, t, .042);
    setTimeout(() => nivel.disconnect(), 235);
  };
}
