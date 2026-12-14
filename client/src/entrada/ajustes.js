import { CONTROLES_PC, TECLAS_RESERVADAS, teclasConfiguradas, teclaValida, etiquetaTecla, fijarTeclas } from './teclado.js';

// Teclas del PC editables (Configuración → Teclado y mouse). Cada acción tiene dos casillas: se toca una y se
// aprieta la tecla o el botón del mouse. Si ya la usaba otra acción, se intercambian: nunca quedan dos acciones
// con la misma tecla. Esc cancela, Retroceso deja la casilla vacía. Los botones táctiles se editan en configuracion.js.
export function conectarAjustesEntrada(opciones, guardar, { alCambiar } = {}) {
  const lista = document.getElementById('ajustes-teclas');
  lista.classList.add('editor-teclas');
  const aviso = document.createElement('p');
  aviso.className = 'ayuda aviso-teclas';
  aviso.setAttribute('role', 'status');
  const tabla = document.createElement('div');
  tabla.className = 'tabla-teclas';
  const casillas = {};
  for (const c of CONTROLES_PC) {
    const fila = document.createElement('div');
    fila.className = 'fila-tecla';
    const nombre = document.createElement('span');
    nombre.textContent = c.nombre;
    fila.append(nombre);
    casillas[c.accion] = [0, 1].map((i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'casilla-tecla';
      b.dataset.accion = c.accion;
      b.dataset.i = String(i);
      b.onclick = () => esperar(c, i, b);
      fila.append(b);
      return b;
    });
    tabla.append(fila);
  }
  const restaurar = document.createElement('button');
  restaurar.type = 'button';
  restaurar.textContent = 'Restaurar teclas';
  restaurar.onclick = () => {
    delete opciones.teclasPC; delete opciones.teclas;
    aviso.textContent = 'Volvieron las teclas de siempre.';
    aplicar();
  };
  lista.append(tabla, aviso, restaurar);

  function pintar() {
    const t = teclasConfiguradas(opciones);
    for (const c of CONTROLES_PC) {
      casillas[c.accion].forEach((b, i) => {
        b.textContent = etiquetaTecla(t[c.accion][i]);
        b.classList.toggle('vacia', !t[c.accion][i]);
        b.setAttribute('aria-label', `${c.nombre}, ${i ? 'tecla secundaria' : 'tecla principal'}: ${etiquetaTecla(t[c.accion][i])}. Tocar para cambiar`);
      });
    }
  }
  function aplicar() {
    fijarTeclas(opciones);
    pintar();
    guardar();
    alCambiar?.();
  }

  let espera = null;
  function terminar() {
    if (!espera) return;
    espera.boton.classList.remove('esperando');
    removeEventListener('keydown', alTeclear, true);
    removeEventListener('mousedown', alClic, true);
    removeEventListener('contextmenu', sinMenu, true);
    espera = null;
    pintar();
  }
  function esperar(c, i, boton) {
    terminar();
    espera = { c, i, boton };
    boton.classList.add('esperando');
    boton.textContent = 'Aprieta…';
    aviso.textContent = `${c.nombre}: aprieta una tecla o un botón del mouse. Esc cancela, Retroceso la deja vacía.`;
    // El clic que abrió la espera no cuenta: se escucha desde el siguiente.
    setTimeout(() => {
      if (espera?.boton !== boton) return;
      addEventListener('keydown', alTeclear, true);
      addEventListener('mousedown', alClic, true);
      addEventListener('contextmenu', sinMenu, true);
    }, 0);
  }
  const sinMenu = (e) => e.preventDefault();
  function alTeclear(e) {
    e.preventDefault(); e.stopPropagation();
    if (e.code === 'Escape') { aviso.textContent = 'Sin cambios.'; terminar(); return; }
    if (e.code === 'Backspace') { asignar(null); return; }
    asignar(e.code);
  }
  function alClic(e) {
    e.preventDefault(); e.stopPropagation();
    asignar(`Mouse${e.button}`);
  }
  function asignar(codigo) {
    const { c, i } = espera;
    if (codigo && !teclaValida(codigo)) {
      aviso.textContent = TECLAS_RESERVADAS.includes(codigo)
        ? `${etiquetaTecla(codigo)} está reservada (Esc: pausa, K: micrófono, F8: clip). Elige otra.`
        : `${etiquetaTecla(codigo)} no se puede usar. Elige otra.`;
      return; // sigue esperando
    }
    const t = teclasConfiguradas(opciones);
    const anterior = t[c.accion][i];
    let texto = codigo ? `${c.nombre}: ${etiquetaTecla(codigo)}.` : `${c.nombre}: casilla vacía.`;
    if (codigo && codigo !== anterior) {
      // Si otra acción la usaba, se lleva la tecla que se reemplazó (intercambio).
      for (const otro of CONTROLES_PC) {
        const j = t[otro.accion].indexOf(codigo);
        if (j < 0 || (otro.accion === c.accion && j === i)) continue;
        t[otro.accion][j] = anterior;
        texto += anterior
          ? ` ${otro.nombre} pasó a ${etiquetaTecla(anterior)}.`
          : ` ${otro.nombre} quedó sin esa tecla.`;
      }
    }
    t[c.accion][i] = codigo;
    if (!t[c.accion][0] && t[c.accion][1]) t[c.accion] = [t[c.accion][1], null]; // la principal nunca queda vacía si hay otra
    for (const otro of CONTROLES_PC) if (!t[otro.accion][0] && !t[otro.accion][1]) texto += ` Ojo: ${otro.nombre} no tiene tecla.`;
    opciones.teclasPC = t;
    delete opciones.teclas;
    aviso.textContent = texto;
    terminar();
    aplicar();
  }
  fijarTeclas(opciones);
  pintar();
}
