// Teclado y mouse (PC). WASD, mouse con bloqueo de puntero, sensibilidad ajustable.
// Controles del PC. Cada acción tiene dos teclas (o botones del mouse); el jugador las cambia en Configuración →
// Teclado y mouse, y una tecla nunca queda en dos acciones. tipo: mov (moverse), hold (mantener), alternar,
// pulso (una vez) y mira (mantener o alternar según "Mira en PC").
export const CONTROLES_PC = [
  { accion: 'adelante', nombre: 'Avanzar', tipo: 'mov', teclas: ['KeyW', 'ArrowUp'] },
  { accion: 'atras', nombre: 'Retroceder', tipo: 'mov', teclas: ['KeyS', 'ArrowDown'] },
  { accion: 'izq', nombre: 'Izquierda', tipo: 'mov', teclas: ['KeyA', 'ArrowLeft'] },
  { accion: 'der', nombre: 'Derecha', tipo: 'mov', teclas: ['KeyD', 'ArrowRight'] },
  { accion: 'disparar', nombre: 'Disparar', tipo: 'hold', teclas: ['Mouse0'] },
  { accion: 'apuntar', nombre: 'Apuntar', tipo: 'mira', teclas: ['Mouse2'] },
  { accion: 'cambiarArma', nombre: 'Alternar arma y cuchillo', tipo: 'pulso', teclas: ['KeyQ'] },
  { accion: 'recargar', nombre: 'Recargar', tipo: 'pulso', teclas: ['KeyR'] },
  { accion: 'comprar', nombre: 'Comprar chaleco', tipo: 'pulso', teclas: ['KeyB'] },
  { accion: 'saltar', nombre: 'Saltar', tipo: 'pulso', teclas: ['Space'] },
  { accion: 'agachar', nombre: 'Agacharse', tipo: 'hold', teclas: ['ControlLeft', 'KeyC'] },
  { accion: 'arrastrarse', nombre: 'Barrida al correr / arrastrarse', tipo: 'alternar', teclas: ['KeyX'] },
  { accion: 'caminar', nombre: 'Caminar en silencio', tipo: 'hold', teclas: ['ShiftLeft', 'ShiftRight'] },
  { accion: 'asomarIzq', nombre: 'Asomarse a la izquierda', tipo: 'hold', teclas: ['KeyZ'] },
  { accion: 'asomarDer', nombre: 'Asomarse a la derecha', tipo: 'hold', teclas: ['KeyP'] },
  { accion: 'humo', nombre: 'Granada de humo', tipo: 'pulso', teclas: ['KeyG'] },
  { accion: 'cegadora', nombre: 'Cegadora', tipo: 'pulso', teclas: ['KeyH'] },
  { accion: 'usar', nombre: 'Abrir y cerrar puertas', tipo: 'pulso', teclas: ['KeyE'] },
  { accion: 'linterna', nombre: 'Prender y apagar la linterna (de noche)', tipo: 'pulso', teclas: ['KeyF', 'KeyL'] },
  { accion: 'tabla', nombre: 'Ver la tabla de jugadores (en línea)', tipo: 'hold', teclas: ['Tab'] },
  { accion: 'medir', nombre: 'Medición (práctica)', tipo: 'pulso', teclas: ['KeyM'] },
  { accion: 'vista', nombre: 'Vista de plano (práctica)', tipo: 'pulso', teclas: ['KeyV'] },
  { accion: 'estilo', nombre: 'Bloqueo y estilo (práctica)', tipo: 'pulso', teclas: ['KeyT'] },
  { accion: 'reiniciarRonda', nombre: 'Reiniciar duelo (práctica)', tipo: 'pulso', teclas: ['KeyN'] },
  { accion: 'animRival', nombre: 'Animación del rival (práctica)', tipo: 'pulso', teclas: ['KeyJ'] },
];

// Fijas: Esc (pausa), K (micrófono en línea), F8 (clip) y las del navegador o el sistema.
export const TECLA_VOZ = 'KeyK';
export const TECLAS_RESERVADAS = ['Escape', TECLA_VOZ, 'F8', 'F5', 'F11', 'F12', 'MetaLeft', 'MetaRight', 'Backspace', 'ContextMenu'];
const VALIDA = /^(Key[A-Z]|Digit\d|Numpad\w+|Arrow(Up|Down|Left|Right)|F\d{1,2}|Space|Tab|Enter|(Shift|Control|Alt)(Left|Right)|Mouse[0-4]|Backquote|Minus|Equal|Bracket(Left|Right)|Backslash|Semicolon|Quote|Comma|Period|Slash|IntlBackslash|CapsLock|Insert|Delete|Home|End|Page(Up|Down))$/;
export const teclaValida = (c) => typeof c === 'string' && VALIDA.test(c) && !TECLAS_RESERVADAS.includes(c);

// El editor guarda el teclado completo aunque solo se cambie una tecla.
// Actualizar una vez el par antiguo sin tocar atajos personalizados.
export function migrarTeclasPC(opciones) {
  if (opciones.versionTeclasPC >= 2) return;
  const t = opciones.teclasPC;
  if (Array.isArray(t?.arrastrarse) && Array.isArray(t.asomarDer) &&
      t.arrastrarse[0] === 'KeyP' && t.asomarDer[0] === 'KeyX') {
    t.arrastrarse[0] = 'KeyX';
    t.asomarDer[0] = 'KeyP';
  }
  opciones.versionTeclasPC = 2;
}

// Teclas de cada acción con lo elegido por el jugador; lo suyo manda y lo que choca se descarta (nunca se repite).
// Formato guardado: opciones.teclasPC = { accion: [tecla | null, tecla | null] }. Lee también el formato viejo
// (opciones.teclas = { accion: 'KeyY' }, solo cinco acciones).
export function teclasConfiguradas(opciones = {}) {
  const propias = opciones.teclasPC ?? {}, viejas = opciones.teclas ?? {};
  const res = {}, usadas = new Set();
  const tomar = (t) => { if (!teclaValida(t) || usadas.has(t)) return null; usadas.add(t); return t; };
  for (const c of CONTROLES_PC) {
    let p = propias[c.accion];
    if (!Array.isArray(p) && teclaValida(viejas[c.accion])) p = [viejas[c.accion], c.teclas[1] ?? null];
    if (Array.isArray(p)) res[c.accion] = [tomar(p[0]), tomar(p[1])];
  }
  for (const c of CONTROLES_PC) if (!res[c.accion]) res[c.accion] = [tomar(c.teclas[0]), tomar(c.teclas[1])];
  return res;
}

const FLECHAS = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
const RATON = { Mouse0: 'Clic izq.', Mouse1: 'Clic central', Mouse2: 'Clic der.', Mouse3: 'Mouse atrás', Mouse4: 'Mouse adelante' };
export function etiquetaTecla(c) {
  if (!c) return '—';
  if (RATON[c]) return RATON[c];
  if (FLECHAS[c]) return FLECHAS[c];
  if (c.startsWith('Key')) return c.slice(3);
  if (c.startsWith('Digit')) return c.slice(5);
  if (c.startsWith('Numpad')) return `Num ${c.slice(6)}`;
  const nombres = { Space: 'Espacio', ShiftLeft: 'Shift', ShiftRight: 'Shift der.', ControlLeft: 'Ctrl', ControlRight: 'Ctrl der.',
    AltLeft: 'Alt', AltRight: 'Alt der.', Enter: 'Enter', CapsLock: 'Bloq Mayús', Delete: 'Supr', Insert: 'Insert', Home: 'Inicio', End: 'Fin',
    PageUp: 'Re Pág', PageDown: 'Av Pág', // signos según el teclado latinoamericano
    Backquote: '|', Minus: "'", Equal: '¿', BracketLeft: '´', BracketRight: '+', Backslash: '}',
    Semicolon: 'Ñ', Quote: '{', Comma: ',', Period: '.', Slash: '-', IntlBackslash: '<' };
  return nombres[c] ?? c;
}

// Asignación vigente (la cambia la configuración sin reconectar el teclado) y la tecla que se muestra en las ayudas.
let asignacion = teclasConfiguradas();
let porCodigo = new Map();
export function fijarTeclas(opciones) {
  asignacion = teclasConfiguradas(opciones);
  porCodigo = new Map();
  for (const c of CONTROLES_PC) for (const t of asignacion[c.accion]) if (t) porCodigo.set(t, c);
}
fijarTeclas({});
export const teclasDe = (accion) => (asignacion[accion] ?? []).filter(Boolean);
export const teclaDe = (accion) => etiquetaTecla(teclasDe(accion)[0]);
// "W A S D", "Ctrl / C": todas las teclas de una acción para las ayudas.
export const teclasTexto = (accion, sep = ' / ') => teclasDe(accion).map(etiquetaTecla).join(sep) || 'sin tecla';

export function conectarTeclado(entrada, lienzo, opciones, { alSoltarPuntero } = {}) {
  fijarTeclas(opciones);
  const presionadas = new Set();
  const apretar = (codigo, repetida) => {
    const c = porCodigo.get(codigo);
    if (!c) return false;
    presionadas.add(codigo);
    if (c.tipo === 'mov') entrada.teclasMov[c.accion] = 1;
    else if (c.tipo === 'hold') {
      entrada.mantener[c.accion] = true;
      if (c.accion === 'agachar') entrada.mantener.arrastrarse = false;
    } else if (c.tipo === 'mira') entrada.mantener.apuntar = opciones.miraPC === 'alternar' ? (repetida ? entrada.mantener.apuntar : !entrada.mantener.apuntar) : true;
    else if (c.tipo === 'alternar') { if (!repetida) entrada.mantener[c.accion] = !entrada.mantener[c.accion]; }
    else if (!repetida) entrada.pulsar(c.accion);
    return true;
  };
  const soltar = (codigo) => {
    presionadas.delete(codigo);
    const c = porCodigo.get(codigo);
    if (!c) return;
    if ([...presionadas].some((otro) => porCodigo.get(otro) === c)) return; // la otra tecla de la acción sigue apretada
    if (c.tipo === 'mov') entrada.teclasMov[c.accion] = 0;
    else if (c.tipo === 'hold') entrada.mantener[c.accion] = false;
    else if (c.tipo === 'mira' && opciones.miraPC !== 'alternar') entrada.mantener.apuntar = false;
  };
  const abajo = (e) => {
    if (e.target?.matches?.('input, select, textarea, [contenteditable="true"]') || e.target?.closest?.('.editor-teclas')) return;
    if (e.code === 'Tab' && document.pointerLockElement !== lienzo) return; // en los menús, Tab recorre los botones
    if (apretar(e.code, e.repeat)) e.preventDefault();
  };
  const arriba = (e) => soltar(e.code);
  const mouseAbajo = (e) => {
    if (document.pointerLockElement !== lienzo) return;
    if (apretar(`Mouse${e.button}`, false) && e.button > 2) e.preventDefault(); // los laterales no navegan
  };
  const mouseArriba = (e) => {
    if (porCodigo.has(`Mouse${e.button}`)) { soltar(`Mouse${e.button}`); if (e.button > 2) e.preventDefault(); }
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
