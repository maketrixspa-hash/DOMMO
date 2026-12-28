// Controles táctiles (celular en horizontal): joystick virtual a la izquierda, arrastre para mirar a la derecha
// y botones. La posición y el tamaño de cada botón vienen de las opciones; se editan en Configuración → Botones
// táctiles (x e y en fracción de la pantalla, tam en píxeles, más un tamaño y una opacidad para todos).
// mantiene: qué acción de la entrada sostiene el botón si no es la suya (el segundo disparo mantiene "disparar").
export const BOTONES_POR_DEFECTO = {
  disparar: { x: 0.88, y: 0.55, tam: 76, texto: 'Disparar', tipo: 'mantener' },
  disparar2: { x: 0.07, y: 0.45, tam: 60, texto: 'Disparar', tipo: 'mantener', mantiene: 'disparar' }, // pulgar izquierdo
  asomarIzq: { x: 0.05, y: 0.24, tam: 46, texto: '◀', tipo: 'alternar' },
  asomarDer: { x: 0.13, y: 0.24, tam: 46, texto: '▶', tipo: 'alternar' },
  humo: { x: 0.80, y: 0.22, tam: 46, texto: 'Humo', tipo: 'pulso' }, // compra en el tiempo de compra; si se tiene, selecciona
  cegadora: { x: 0.90, y: 0.22, tam: 46, texto: 'Ceg.', tipo: 'pulso' },
  apuntar: { x: 0.94, y: 0.42, tam: 56, texto: 'Mira', tipo: 'alternar' },
  recargar: { x: 0.72, y: 0.84, tam: 56, texto: 'Recargar', tipo: 'pulso' },
  cambiarArma: { x: 0.635, y: 0.86, tam: 52, texto: 'Arma', tipo: 'pulso' }, // a la derecha del panel de munición
  comprar: { x: 0.22, y: 0.24, tam: 52, texto: 'Chaleco $20', tipo: 'pulso' }, // visible solo en el tiempo de compra
  saltar: { x: 0.93, y: 0.8, tam: 62, texto: 'Saltar', tipo: 'pulso' },
  agachar: { x: 0.83, y: 0.9, tam: 52, texto: 'Agachar', tipo: 'alternar' },
  arrastrarse: { x: 0.705, y: 0.64, tam: 54, texto: 'Arrastrarse', tipo: 'alternar' },
  usar: { x: 0.6, y: 0.62, tam: 50, texto: 'Usar', tipo: 'pulso' }, // visible solo junto a una puerta
  linterna: { x: 0.3, y: 0.24, tam: 48, texto: 'Luz', tipo: 'pulso' }, // visible solo de noche
  tabla: { x: 0.22, y: 0.1, tam: 44, texto: 'Tabla', tipo: 'alternar' }, // solo en línea
  medir: { x: 0.06, y: 0.12, tam: 44, texto: 'Medir', tipo: 'pulso' },
  vista: { x: 0.14, y: 0.12, tam: 44, texto: 'Plano', tipo: 'pulso' },
};

export const ESCALA_BOTONES = [0.7, 1.5];
export const TAM_BOTON = [0.6, 1.7]; // tamaño propio de cada botón respecto del original
export const LIMITES_POSICION = { x: [0.02, 0.98], y: [0.04, 0.96] };
const limitar = (v, min, max) => Math.min(max, Math.max(min, v));
const numero = (v, si) => (Number.isFinite(v) ? v : si);

// Botones con las preferencias del jugador aplicadas y saneadas (un valor guardado roto vuelve al original).
export function botonesConfigurados(opciones = {}) {
  const escala = limitar(numero(opciones.escalaBotones, 1), ...ESCALA_BOTONES);
  return Object.fromEntries(Object.entries(BOTONES_POR_DEFECTO).map(([accion, def]) => {
    const propio = opciones.botones?.[accion] ?? {};
    const x = limitar(numero(propio.x, def.x), ...LIMITES_POSICION.x);
    const y = limitar(numero(propio.y, def.y), ...LIMITES_POSICION.y);
    const tamPropio = limitar(numero(propio.tam, def.tam), def.tam * TAM_BOTON[0], def.tam * TAM_BOTON[1]);
    return [accion, { ...def, x, y, tamPropio, tam: Math.round(tamPropio * escala) }];
  }));
}

export function conectarTactil(entrada, contenedor, opciones, { alPausar, enLinea = false, acciones, desplazamiento = true } = {}) {
  contenedor.innerHTML = '';
  contenedor.hidden = false;
  const base = document.createElement('div');
  base.className = 'joystick-base';
  const punta = document.createElement('div');
  punta.className = 'joystick-punta';
  base.appendChild(punta);
  contenedor.appendChild(base);

  const botones = botonesConfigurados(opciones);
  botones.apuntar.tipo = opciones.miraTactil === 'mantener' ? 'mantener' : 'alternar';
  const elementos = {};
  for (const [accion, b] of Object.entries(botones)) {
    if (acciones && !acciones.includes(accion)) continue;
    if (enLinea && (accion === 'medir' || accion === 'vista')) continue;
    if (!enLinea && accion === 'tabla') continue;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `boton-tactil ${accion}`;
    el.textContent = b.texto;
    // Fracción dentro de la zona segura (sin la muesca ni los bordes redondeados del iPhone): así el botón queda
    // donde se dejó en el editor y los botones de la orilla no se amontonan al empujarlos hacia adentro.
    el.style.setProperty('--control-fx', String(b.x));
    el.style.setProperty('--control-fy', String(b.y));
    el.style.setProperty('--control-tam', `${b.tam}px`);
    el.dataset.accion = accion;
    if (b.tipo === 'alternar') el.setAttribute('aria-pressed', 'false');
    el.onclick = (e) => {
      if (e.detail !== 0) return; // El toque ya se resuelve abajo; este clic cubre teclado y lector de pantalla.
      if (b.tipo === 'alternar') alternar(accion);
      else entrada.pulsar(accion);
    };
    contenedor.appendChild(el);
    elementos[accion] = el;
  }
  const pausa = document.createElement('button');
  pausa.className = 'boton-pausa';
  pausa.textContent = 'II';
  pausa.setAttribute('aria-label', enLinea ? 'Opciones del duelo' : 'Pausa');
  pausa.onclick = () => alPausar?.();
  contenedor.appendChild(pausa);

  const toques = new Map(); // id → { modo, x, y, accion }
  const RADIO = 55;
  const sens = () => opciones.sensibilidadTactil * 0.006;
  function pintar(id) {
    const boton = elementos[id];
    if (!boton) return;
    boton.classList.toggle('activo', !!entrada.mantener[id]);
    boton.setAttribute('aria-pressed', String(!!entrada.mantener[id]));
  }
  function alternar(accion) {
    entrada.mantener[accion] = !entrada.mantener[accion];
    const opuesta = { agachar: 'arrastrarse', arrastrarse: 'agachar', asomarIzq: 'asomarDer', asomarDer: 'asomarIzq' }[accion];
    if (opuesta && entrada.mantener[accion]) entrada.mantener[opuesta] = false;
    pintar(accion);
    if (opuesta) pintar(opuesta);
  }
  entrada.alCambiar = pintar; // el juego apaga "arrastrarse" tras una barrida

  const inicio = (e) => {
    if (e.target === pausa) return;
    for (const t of e.changedTouches) {
      // El botón lo decide el propio navegador (t.target), no elementFromPoint: en celulares la barra de
      // direcciones, el zoom o la pantalla completa pueden desplazar esas coordenadas y "correr" los botones.
      const el = t.target?.closest?.('[data-accion]');
      const accion = el && elementos[el.dataset.accion] === el ? el.dataset.accion : null;
      if (accion) {
        const b = botones[accion];
        el.classList.add('pulsado');
        if (b.tipo === 'mantener') entrada.mantener[b.mantiene ?? accion] = true;
        else if (b.tipo === 'alternar') alternar(accion);
        else entrada.pulsar(accion);
        // El botón de disparo también permite mirar al arrastrar.
        toques.set(t.identifier, { modo: accion === 'disparar' ? 'mirarBoton' : 'boton', x: t.clientX, y: t.clientY, accion, el });
      } else if (desplazamiento && t.clientX < innerWidth * 0.42 && !entrada.joystick.activo) {
        toques.set(t.identifier, { modo: 'joystick', x: t.clientX, y: t.clientY });
        base.style.display = 'block';
        base.style.left = `${t.clientX}px`;
        base.style.top = `${t.clientY}px`;
        punta.style.transform = 'translate(0,0)';
        entrada.joystick.activo = true;
      } else {
        toques.set(t.identifier, { modo: 'mirar', x: t.clientX, y: t.clientY });
      }
    }
    e.preventDefault();
  };
  const mover = (e) => {
    let gesto = false;
    for (const t of e.changedTouches) {
      const q = toques.get(t.identifier);
      if (!q) continue;
      gesto = true;
      if (q.modo === 'joystick') {
        let dx = t.clientX - q.x, dy = t.clientY - q.y;
        const d = Math.hypot(dx, dy);
        if (d > RADIO) { dx *= RADIO / d; dy *= RADIO / d; }
        punta.style.transform = `translate(${dx}px,${dy}px)`;
        const zona = opciones.zonaMuerta ?? .12;
        const magnitud = Math.max(0, (Math.min(d / RADIO, 1) - zona) / (1 - zona));
        const factor = d > 0 ? magnitud / Math.min(d, RADIO) : 0;
        entrada.joystick.x = dx * factor;
        entrada.joystick.y = dy * factor;
      } else if (q.modo === 'mirar' || q.modo === 'mirarBoton') {
        const s = sens();
        entrada.mirar(-(t.clientX - q.x) * s, -(t.clientY - q.y) * s * (opciones.invertirTactil ? -1 : 1));
        q.x = t.clientX; q.y = t.clientY;
      }
    }
    if (gesto && e.cancelable) e.preventDefault();
  };
  const fin = (e) => {
    for (const t of e.changedTouches) {
      const q = toques.get(t.identifier);
      if (!q) continue;
      if (q.modo === 'joystick') {
        base.style.display = 'none';
        entrada.joystick = { x: 0, y: 0, activo: false };
      } else if (q.el) {
        q.el.classList.remove('pulsado');
        const b = botones[q.accion];
        toques.delete(t.identifier);
        // Dos botones pueden sostener lo mismo (los dos disparos): se suelta solo si ninguno sigue apretado.
        const clave = b.mantiene ?? q.accion;
        const otro = [...toques.values()].some((o) => o.accion && (botones[o.accion].mantiene ?? o.accion) === clave);
        if (b.tipo === 'mantener' && !otro) entrada.mantener[clave] = false;
        continue;
      }
      toques.delete(t.identifier);
    }
  };
  const opc = { passive: false };
  contenedor.addEventListener('touchstart', inicio, opc);
  window.addEventListener('touchmove', mover, opc);
  window.addEventListener('touchend', fin);
  window.addEventListener('touchcancel', fin);
  // La zona de mirar/joystick necesita recibir toques en toda la pantalla.
  contenedor.style.pointerEvents = 'auto';
  return () => {
    contenedor.removeEventListener('touchstart', inicio, opc);
    window.removeEventListener('touchmove', mover, opc);
    window.removeEventListener('touchend', fin);
    window.removeEventListener('touchcancel', fin);
    contenedor.hidden = true;
    if (entrada.alCambiar === pintar) entrada.alCambiar = null;
  };
}

export function esTactil() {
  return matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
}
