// Apuntar con el giroscopio: girar el teléfono mueve la mira, sumado al arrastre del dedo (el dedo hace los
// giros grandes y el giroscopio los ajustes finos). Usa la velocidad de giro del aparato (devicemotion), que
// no se desvía con el tiempo como la orientación absoluta.
// modo: 'apagado' | 'siempre' | 'apuntando' (solo mientras se mira por la mira).

const GRADO = Math.PI / 180;
const MAX_DT = 0.1; // s: si el navegador se atrasa, no se aplica un salto de giro acumulado
const UMBRAL = 0.6; // °/s: debajo de esto es temblor de la mano y se ignora

// Velocidad de giro del aparato (°/s, ejes del teléfono en vertical) → giro de la vista (rad/s) según cómo
// está la pantalla. Convención de Entrada.mirar: yaw positivo = a la izquierda, pitch positivo = hacia arriba.
// angulo: screen.orientation.angle (0 vertical, 90 horizontal con la parte de arriba a la izquierda, 270 al revés).
export function giroDeVista({ alpha = 0, beta = 0, gamma = 0 } = {}, angulo = 90) {
  const a = ((Math.round(angulo / 90) * 90) % 360 + 360) % 360;
  let yaw, pitch;
  if (a === 90) { yaw = beta; pitch = -gamma; }
  else if (a === 270) { yaw = -beta; pitch = gamma; }
  else if (a === 180) { yaw = -gamma; pitch = -beta; }
  else { yaw = gamma; pitch = beta; }
  const filtro = (v) => (Math.abs(v) < UMBRAL ? 0 : v * GRADO);
  return { yaw: filtro(yaw), pitch: filtro(pitch) };
}

export const giroscopioPosible = () => typeof window !== 'undefined' && 'DeviceMotionEvent' in window;

// iPhone pide permiso explícito, y solo desde un toque del jugador (por eso se llama al activar la opción o al
// pulsar "Jugar"). En Android no hace falta.
export async function pedirPermisoGiroscopio() {
  if (!giroscopioPosible()) return false;
  const pedir = window.DeviceMotionEvent?.requestPermission;
  if (typeof pedir !== 'function') return true;
  try { return (await pedir.call(window.DeviceMotionEvent)) === 'granted'; } catch { return false; }
}

// apuntando(): ¿está mirando por la mira? Devuelve la función para desconectar.
export function conectarGiroscopio(entrada, opciones, { apuntando = () => false } = {}) {
  if (!giroscopioPosible() || (opciones.giroscopio ?? 'apagado') === 'apagado') return () => {};
  let ultimo = null;
  const alMover = (e) => {
    const r = e.rotationRate;
    const ahora = performance.now();
    const dt = ultimo === null ? 0 : Math.min(MAX_DT, (ahora - ultimo) / 1000);
    ultimo = ahora;
    if (!r || !dt) return;
    if (opciones.giroscopio === 'apuntando' && !apuntando()) return;
    const angulo = screen.orientation?.angle ?? (typeof window.orientation === 'number' ? window.orientation : 90);
    const g = giroDeVista(r, angulo);
    const s = opciones.sensGiroscopio ?? 1;
    const inv = opciones.invertirGiroscopio ? -1 : 1;
    entrada.mirar(g.yaw * dt * s, g.pitch * dt * s * inv);
  };
  window.addEventListener('devicemotion', alMover);
  return () => window.removeEventListener('devicemotion', alMover);
}
