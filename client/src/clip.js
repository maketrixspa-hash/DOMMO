// Clips para compartir: graba la imagen del juego en tramos cortos y guarda los últimos segundos como video
// (WebM o MP4 según el navegador). Cada tramo es un archivo completo; se guardan el anterior y el actual, así
// el clip siempre tiene entre 8 y 16 segundos. Solo la imagen 3D: el HUD es HTML y no sale en el video.
const TRAMO_MS = 8000;

function tipoVideo() {
  if (typeof MediaRecorder === 'undefined') return null;
  // Primero H.264: casi todos los equipos lo graban con un chip propio. VP9 lo hace el procesador y traba el juego.
  for (const t of ['video/mp4;codecs=avc1.42E01F', 'video/mp4;codecs=avc1', 'video/webm;codecs=h264', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4']) {
    if (MediaRecorder.isTypeSupported?.(t)) return t;
  }
  return null;
}

export const clipsDisponibles = () => Boolean(tipoVideo() && HTMLCanvasElement.prototype.captureStream);

// Lado corto de hasta `corto` puntos, misma forma que la pantalla y medidas pares (las pide H.264).
export function medidasVideo(ancho, alto, corto) {
  const k = Math.min(1, corto / Math.max(1, Math.min(ancho, alto))), par = (n) => Math.max(2, Math.round(n * k / 2) * 2);
  return { ancho: par(ancho), alto: par(alto) };
}

export class GrabadorClip {
  // Se graba una copia chica, no la pantalla completa: comprimir 1080 en vivo se llevaba buena parte del cuadro.
  constructor(lienzo, { fps = 30, bits = 3_000_000, alto = 540 } = {}) {
    this.tipo = tipoVideo();
    this.lienzo = lienzo;
    this.alto = alto;
    this.copia = document.createElement('canvas');
    this.ultimo = -Infinity;
    this.fps = fps;
    this.bits = bits;
    this.anterior = null; // { partes, inicio, fin }
    this.actual = null;
    this.activo = false;
  }

  iniciar() {
    if (!this.tipo || this.activo) return false;
    this.pincel = this.copia.getContext('2d', { alpha: false });
    try { this.flujo = this.copia.captureStream(0); } catch { return false; }
    this.activo = true; // el primer tramo parte con el primer cuadro: antes el lienzo del juego no tiene su tamaño
    return true;
  }

  // Tamaño del video según la forma de la pantalla. Solo cambia entre un tramo y otro (al girar el celular, por ejemplo).
  medir() {
    const { ancho, alto } = medidasVideo(this.lienzo.clientWidth || this.lienzo.width, this.lienzo.clientHeight || this.lienzo.height, this.alto);
    if (this.copia.width !== ancho || this.copia.height !== alto) Object.assign(this.copia, { width: ancho, height: alto });
  }

  // Se llama justo después de dibujar cada cuadro del juego; copia solo los que caben en los cuadros del video.
  cuadro(t = performance.now()) {
    if (!this.activo || t - this.ultimo < 1000 / this.fps - 3) return;
    this.ultimo = t;
    if (!this.actual) this.nuevoTramo();
    this.pincel.drawImage(this.lienzo, 0, 0, this.copia.width, this.copia.height);
    this.flujo.getVideoTracks()[0]?.requestFrame?.();
  }

  nuevoTramo() {
    if (!this.activo) return;
    this.medir();
    const tramo = { partes: [], inicio: performance.now(), fin: null };
    const rec = new MediaRecorder(this.flujo, { mimeType: this.tipo, videoBitsPerSecond: this.bits });
    rec.ondataavailable = (e) => { if (e.data.size) tramo.partes.push(e.data); };
    rec.onstop = () => {
      tramo.fin = performance.now();
      tramo.listo?.();
    };
    rec.start(1000);
    tramo.rec = rec;
    this.actual = tramo;
    this.reloj = setTimeout(() => {
      const viejo = this.actual;
      this.anterior = viejo;
      viejo.rec.stop();
      this.nuevoTramo();
    }, TRAMO_MS);
  }

  detener() {
    this.activo = false;
    clearTimeout(this.reloj);
    if (this.actual?.rec.state === 'recording') this.actual.rec.stop();
    for (const p of this.flujo?.getTracks() ?? []) p.stop();
    this.flujo = null;
  }

  // Cierra el tramo en curso y entrega los últimos segundos como archivos (1 o 2, cada uno reproducible).
  async guardar() {
    if (!this.actual) return [];
    const actual = this.actual, anterior = this.anterior;
    clearTimeout(this.reloj);
    const cerrado = new Promise((ok) => { actual.listo = ok; });
    if (actual.rec.state === 'recording') actual.rec.stop(); else actual.listo?.();
    await cerrado;
    this.anterior = null;
    if (this.activo) this.nuevoTramo();
    const ext = this.tipo.includes('mp4') ? 'mp4' : 'webm';
    const tramos = [anterior, actual].filter((t) => t?.partes.length);
    // Si el tramo actual es corto, se entrega también el anterior para completar ~10 s.
    const elegidos = actual.fin - actual.inicio < 5000 ? tramos : [actual];
    return elegidos.map((t, i) => ({ blob: new Blob(t.partes, { type: this.tipo.split(';')[0] }), nombre: `domo-clip-${Date.now()}${elegidos.length > 1 ? `-${i + 1}` : ''}.${ext}` }));
  }
}

// Descarga o comparte (en celulares con la hoja de compartir del sistema).
export async function entregarClip(archivos) {
  if (!archivos.length) return 'No hay video grabado todavía.';
  const files = archivos.map((a) => new File([a.blob], a.nombre, { type: a.blob.type }));
  if (navigator.canShare?.({ files })) {
    try { await navigator.share({ files, title: 'Clip de DOMO' }); return 'Clip listo para compartir.'; } catch { /* se canceló: se descarga */ }
  }
  for (const a of archivos) {
    const url = URL.createObjectURL(a.blob);
    Object.assign(document.createElement('a'), { href: url, download: a.nombre }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  return archivos.length > 1 ? 'Se guardaron 2 videos con los últimos segundos.' : 'Clip guardado con los últimos segundos.';
}
