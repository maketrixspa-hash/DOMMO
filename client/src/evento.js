// Evento vigente en esta página (por fecha, o forzado con ?evento=ano_nuevo para probarlo antes) y el cartel
// que lo anuncia en la portada.
import { eventoActivo, EVENTOS } from '../../shared/eventos.js';

let forzado = null;
try { forzado = new URLSearchParams(location.search).get('evento'); } catch { /* sin location */ }
export const eventoVigente = (ms = Date.now()) => eventoActivo(ms, forzado);

// Cartel de la portada: anuncia el evento dos semanas antes y, durante, cuenta hasta la medianoche.
const AVISO_PREVIO = 14 * 864e5;
const fecha = (ms) => new Date(ms).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', timeZone: 'America/Santiago' });

export function textoCartel(ms = Date.now()) {
  const ev = eventoVigente(ms);
  if (ev) {
    const falta = ev.medianoche - ms;
    if (falta > 0) {
      const horas = Math.ceil(falta / 3600e3), dias = Math.ceil(falta / 864e5);
      return { activo: true, texto: `🎆 ${ev.nombre} · ${horas <= 24 ? `faltan ${horas} h` : `faltan ${dias} días`} para las 00:00 · misiones con premios que no se venden` };
    }
    return { activo: true, texto: `🎆 ¡Feliz Año Nuevo! ${ev.nombre} hasta el ${fecha(ev.fin - 1)} · fuegos y premios del evento` };
  }
  const proximo = EVENTOS.find((e) => e.inicio > ms && e.inicio - ms < AVISO_PREVIO);
  if (proximo) return { activo: false, texto: `🎆 Desde el ${fecha(proximo.inicio)}: ${proximo.nombre}, con fuegos artificiales y premios que solo se ganan jugando` };
  return null;
}

export function conectarCartelEvento(boton, alAbrir) {
  const pintar = () => {
    const c = textoCartel();
    boton.hidden = !c;
    if (!c) return;
    boton.textContent = c.texto;
    boton.disabled = !c.activo;
  };
  boton.onclick = () => alAbrir?.();
  pintar();
  setInterval(pintar, 60_000);
}
