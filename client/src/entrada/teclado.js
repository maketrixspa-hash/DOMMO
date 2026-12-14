// Teclado y mouse (PC). WASD, mouse con bloqueo de puntero, sensibilidad ajustable.
const TECLAS = {
  KeyW: ['mov', 'adelante'], ArrowUp: ['mov', 'adelante'],
  KeyS: ['mov', 'atras'], ArrowDown: ['mov', 'atras'],
  KeyA: ['mov', 'izq'], ArrowLeft: ['mov', 'izq'],
  KeyD: ['mov', 'der'], ArrowRight: ['mov', 'der'],
  ShiftLeft: ['hold', 'caminar'], ShiftRight: ['hold', 'caminar'],
  ControlLeft: ['hold', 'agachar'], KeyC: ['hold', 'agachar'],
  KeyP: ['alternar', 'arrastrarse'],
  Space: ['pulso', 'saltar'], KeyR: ['pulso', 'recargar'],
  KeyQ: ['pulso', 'cambiarArma'], KeyB: ['pulso', 'comprar'],
  KeyZ: ['hold', 'asomarIzq'], KeyX: ['hold', 'asomarDer'],
  KeyG: ['pulso', 'humo'], KeyH: ['pulso', 'cegadora'], KeyE: ['pulso', 'usar'],
  KeyM: ['pulso', 'medir'], KeyV: ['pulso', 'vista'], KeyT: ['pulso', 'estilo'],
  KeyF: ['pulso', 'animRival'], KeyN: ['pulso', 'reiniciarRonda'],
};

export const ACCIONES_REASIGNABLES = {
  cambiarArma: ['Arma y cuchillo', 'KeyQ'], recargar: ['Recargar', 'KeyR'],
  comprar: ['Comprar chaleco', 'KeyB'], saltar: ['Saltar', 'Space'], arrastrarse: ['Arrastrarse', 'KeyP'],
};

// K queda para hablar con el rival (voz en línea), por eso no se ofrece para reasignar.
export const teclasLibres = ['KeyY', 'KeyJ', 'KeyL', 'KeyI', 'KeyO', 'KeyU'];
export const TECLA_VOZ = 'KeyK';

export function conectarTeclado(entrada, lienzo, opciones, { alSoltarPuntero } = {}) {
  const teclas = { ...TECLAS };
  for (const [accion, [, predeterminada]] of Object.entries(ACCIONES_REASIGNABLES)) {
    const elegida = opciones.teclas?.[accion];
    if (!teclasLibres.includes(elegida) || teclas[elegida]) continue;
    teclas[elegida] = teclas[predeterminada];
    delete teclas[predeterminada];
  }
  const presionadas = new Set();
  const abajo = (e) => {
    const t = teclas[e.code];
    if (!t || e.target?.matches?.('input, select, textarea, [contenteditable="true"]')) return;
    e.preventDefault();
    presionadas.add(e.code);
    if (t[0] === 'mov') entrada.teclasMov[t[1]] = 1;
    else if (t[0] === 'hold') {
      entrada.mantener[t[1]] = true;
      if (t[1] === 'agachar') entrada.mantener.arrastrarse = false;
    }
    else if (t[0] === 'alternar') { if (!e.repeat) entrada.mantener[t[1]] = !entrada.mantener[t[1]]; }
    else if (!e.repeat) entrada.pulsar(t[1]);
  };
  const arriba = (e) => {
    presionadas.delete(e.code);
    const t = teclas[e.code];
    if (!t) return;
    if ([...presionadas].some((c) => teclas[c]?.[1] === t[1])) return;
    if (t[0] === 'mov') entrada.teclasMov[t[1]] = 0;
    else if (t[0] === 'hold') entrada.mantener[t[1]] = false;
  };
  const mouseAbajo = (e) => {
    if (document.pointerLockElement !== lienzo) return;
    if (e.button === 0) entrada.mantener.disparar = true;
    if (e.button === 2) entrada.mantener.apuntar = opciones.miraPC === 'alternar' ? !entrada.mantener.apuntar : true;
  };
  const mouseArriba = (e) => {
    if (e.button === 0) entrada.mantener.disparar = false;
    if (e.button === 2 && opciones.miraPC !== 'alternar') entrada.mantener.apuntar = false;
  };
  const mover = (e) => {
    if (document.pointerLockElement !== lienzo) return;
    const s = opciones.sensibilidad * 0.0022;
    entrada.mirar(-e.movementX * s, -e.movementY * s * (opciones.invertirY ? -1 : 1));
  };
  const cambioBloqueo = () => {
    if (document.pointerLockElement !== lienzo) { presionadas.clear(); entrada.reiniciar(); alSoltarPuntero?.(); }
  };
  const menuContextual = (e) => e.preventDefault();
  window.addEventListener('keydown', abajo);
  window.addEventListener('keyup', arriba);
  window.addEventListener('mousedown', mouseAbajo);
  window.addEventListener('mouseup', mouseArriba);
  window.addEventListener('mousemove', mover);
  window.addEventListener('contextmenu', menuContextual);
  document.addEventListener('pointerlockchange', cambioBloqueo);
  return () => {
    window.removeEventListener('keydown', abajo);
    window.removeEventListener('keyup', arriba);
    window.removeEventListener('mousedown', mouseAbajo);
    window.removeEventListener('mouseup', mouseArriba);
    window.removeEventListener('mousemove', mover);
    window.removeEventListener('contextmenu', menuContextual);
    document.removeEventListener('pointerlockchange', cambioBloqueo);
  };
}

export function bloquearPuntero(lienzo) {
  try { const p = lienzo.requestPointerLock({ unadjustedMovement: true }); p?.catch?.(() => lienzo.requestPointerLock()); }
  catch { lienzo.requestPointerLock(); }
}
