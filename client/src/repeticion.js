import { RED } from '../../shared/duelo.js';

export function conectarRepeticion() {
  const panel = document.querySelector('#fin-repeticion');
  const lienzo = document.querySelector('#repeticion-plano');
  const reproducir = document.querySelector('#reproducir-repeticion');
  const guardar = document.querySelector('#guardar-repeticion');
  const estado = document.querySelector('#estado-repeticion');
  const dibujo = lienzo.getContext('2d');
  let datos = null, fotograma = null, urlClip = null;

  function dibujar(cuadro, tiempo) {
    const { width: ancho, height: alto } = lienzo;
    const area = datos.mapa.cajas.filter((c) => c.colision && c.y0 <= 1.5 && c.y1 > .4);
    const escala = Math.min(3.6, alto / 86);
    dibujo.fillStyle = '#171e19';
    dibujo.fillRect(0, 0, ancho, alto);
    dibujo.fillStyle = '#dcd5be';
    dibujo.font = '15px system-ui';
    dibujo.fillText(datos.mapa.nombre, 14, 24);
    dibujo.fillText(`+${tiempo.toFixed(1)} s`, 14, alto - 14);
    dibujo.save();
    dibujo.translate(ancho / 2, alto / 2);
    for (const c of area) {
      dibujo.save();
      dibujo.translate(c.cx * escala, c.cz * escala);
      dibujo.rotate(-c.rot);
      dibujo.fillStyle = c.y1 > 1.6 ? '#596158' : '#394540';
      dibujo.fillRect(-c.hw * escala, -c.hd * escala, 2 * c.hw * escala, 2 * c.hd * escala);
      dibujo.restore();
    }
    cuadro.jugadores.forEach((j, i) => {
      const x = j.x * escala, z = j.z * escala;
      dibujo.fillStyle = dibujo.strokeStyle = j.lado !== cuadro.jugadores[0].lado ? '#ff9679' : '#8cf0cf';
      dibujo.lineWidth = 2.5;
      dibujo.beginPath();
      dibujo.arc(x, z, 5, 0, Math.PI * 2);
      if (j.salud > 0) dibujo.fill(); else dibujo.stroke();
      dibujo.beginPath();
      dibujo.moveTo(x, z);
      dibujo.lineTo(x - 12 * Math.sin(j.yaw), z - 12 * Math.cos(j.yaw));
      dibujo.stroke();
    });
    dibujo.restore();
    cuadro.jugadores.forEach((j, i) => {
      dibujo.fillStyle = j.lado !== cuadro.jugadores[0].lado ? '#ff9679' : '#8cf0cf';
      dibujo.fillText(`${i ? (j.lado === cuadro.jugadores[0].lado ? 'Aliado' : 'Rival') : 'Tú'} · ${j.salud}`, ancho - 105, 24 + i * 21);
    });
  }

  function parar() {
    if (fotograma !== null) cancelAnimationFrame(fotograma);
    fotograma = null;
  }

  function tocar() {
    if (!datos) return;
    if (fotograma !== null) cancelAnimationFrame(fotograma);
    const cuadros = datos.cuadros;
    const tickInicial = cuadros[0].tick;
    const inicio = performance.now();
    let i = 0;
    function avanzar(t) {
      const visto = tickInicial + (t - inicio) * RED.hz / 1000;
      while (i + 1 < cuadros.length && cuadros[i + 1].tick <= visto) i++;
      dibujar(cuadros[i], (cuadros[i].tick - tickInicial) / RED.hz);
      if (i + 1 < cuadros.length) fotograma = requestAnimationFrame(avanzar);
      else fotograma = null;
    }
    fotograma = requestAnimationFrame(avanzar);
  }

  function mostrar(repeticion) {
    parar();
    if (urlClip) URL.revokeObjectURL(urlClip);
    urlClip = null;
    datos = repeticion?.cuadros.length > 1 ? repeticion : null;
    panel.open = false;
    panel.hidden = !datos;
    estado.hidden = true;
    if (datos) dibujar(datos.cuadros[0], 0);
  }

  reproducir.onclick = tocar;
  panel.addEventListener('toggle', () => { if (!panel.open) parar(); });
  guardar.hidden = false;
  guardar.onclick = async () => {
    if (!datos) return;
    const fuente = datos;
    estado.hidden = false;
    estado.textContent = 'Preparando el clip…';
    guardar.disabled = true;
    parar();
    try {
      const { crearGif } = await import('./gif.js');
      if (fuente !== datos || !panel.open) return;
      const lienzoCopia = document.createElement('canvas');
      lienzoCopia.width = 320;
      lienzoCopia.height = 171;
      const copia = lienzoCopia.getContext('2d', { willReadFrequently: true });
      const { cuadros } = fuente;
      const tickInicial = cuadros[0].tick, ultimo = cuadros.at(-1);
      const muestra = cuadros.filter(({ tick }, i) => i === 0 || tick - cuadros[i - 1].tick > 8 || i % 3 === 0);
      if (muestra.at(-1) !== ultimo) muestra.push(ultimo);
      const fotogramas = muestra.map((cuadro, i) => {
        dibujar(cuadro, (cuadro.tick - tickInicial) / RED.hz);
        copia.drawImage(lienzo, 0, 0, lienzoCopia.width, lienzoCopia.height);
        const centesimas = i < muestra.length - 1 ? Math.round((muestra[i + 1].tick - cuadro.tick) * 100 / RED.hz) : 40;
        return { rgba: copia.getImageData(0, 0, lienzoCopia.width, lienzoCopia.height).data, centesimas };
      });
      if (urlClip) URL.revokeObjectURL(urlClip);
      urlClip = URL.createObjectURL(crearGif(lienzoCopia.width, lienzoCopia.height, fotogramas));
      const enlace = Object.assign(document.createElement('a'), { href: urlClip, download: 'domo-ultimo-intercambio.gif', textContent: 'Descargar clip GIF' });
      estado.replaceChildren(enlace);
    } catch {
      estado.textContent = 'No se pudo exportar el clip. Puedes volver a intentarlo.';
    } finally { guardar.disabled = false; }
  };
  return mostrar;
}
