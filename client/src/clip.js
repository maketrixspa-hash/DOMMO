// Clips para compartir: graba la imagen del juego en tramos cortos y guarda los últimos segundos como video
// (WebM o MP4 según el navegador). Cada tramo es un archivo completo; se guardan el anterior y el actual, así
// el clip siempre tiene entre 8 y 16 segundos. Solo la imagen 3D: el HUD es HTML y no sale en el video.
const TRAMO_MS = 8000;

function tipoVideo() {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const t of ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4']) {
    if (MediaRecorder.isTypeSupported?.(t)) return t;
  }
  return null;
}

export const clipsDisponibles = () => Boolean(tipoVideo() && HTMLCanvasElement.prototype.captureStream);

export class GrabadorClip {
  constructor(lienzo, { fps = 30, bits = 4_000_000 } = {}) {
    this.tipo = tipoVideo();
    this.lienzo = lienzo;
    this.fps = fps;
    this.bits = bits;
    this.anterior = null; // { partes, inicio, fin }
    this.actual = null;
    this.activo = false;
  }

  iniciar() {
    if (!this.tipo || this.activo) return false;
    try { this.flujo = this.lienzo.captureStream(this.fps); } catch { return false; }
    this.activo = true;
    this.nuevoTramo();
    return true;
  }

  nuevoTramo() {
    if (!this.activo) return;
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
