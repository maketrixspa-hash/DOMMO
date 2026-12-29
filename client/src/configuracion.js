// Configuración: ventana con pestañas que se abre desde el menú, el panel de cada modo, la sala de espera, la
// pantalla de carga y las opciones del duelo. Los controles de siempre (sensibilidad, volúmenes, calidad…) los
// conecta main.js por su id; aquí van el editor de botones táctiles, el micrófono, la imagen y la mira.
import { BOTONES_POR_DEFECTO, TAM_BOTON, LIMITES_POSICION, botonesConfigurados, esTactil } from './entrada/tactil.js';
import { restriccionesMicrofono } from './voz.js';
import { CALIDADES, nivelGrafico } from './calidades.js';

const $ = (s) => document.querySelector(s);
const PESTANAS = ['controles', 'botones', 'audio', 'graficos', 'pantalla'];
const porcentaje = (v) => `${Math.round(v * 100)} %`;
const limitar = (v, min, max) => Math.min(max, Math.max(min, v));

export function conectarConfiguracion({ opciones, guardar, usaTactil, voz, alAbrir, alCerrar, alCambiarImagen }) {
  const modal = $('#configuracion');
  let origen = null;
  let pestana = usaTactil() ? 'botones' : 'controles';

  // ------------------------------------------------------------ abrir, cerrar y pestañas
  function abrir(e) {
    origen = e?.currentTarget ?? document.activeElement;
    if (document.pointerLockElement) document.exitPointerLock();
    modal.hidden = false;
    elegir(pestana, false);
    alAbrir?.();
    modal.querySelector(`[data-pestana="${pestana}"]`).focus({ preventScroll: true });
  }
  function cerrar() {
    if (modal.hidden) return;
    salirPantallaCompletaEditor();
    detenerPruebaMicrofono();
    modal.hidden = true;
    alCerrar?.();
    if (origen?.isConnected && !origen.closest('[hidden]')) origen.focus({ preventScroll: true });
  }
  function elegir(nombre, enfocar = true) {
    pestana = nombre;
    for (const b of modal.querySelectorAll('[data-pestana]')) {
      const activa = b.dataset.pestana === nombre;
      b.classList.toggle('activo', activa);
      b.setAttribute('aria-selected', String(activa));
      b.tabIndex = activa ? 0 : -1;
      if (activa && enfocar) b.focus();
    }
    for (const s of modal.querySelectorAll('.config-seccion')) s.hidden = s.id !== `seccion-${nombre}`;
    modal.querySelector('.config').scrollTop = 0;
    if (nombre === 'botones') pintarEditor();
    if (nombre === 'audio') listarMicrofonos();
    if (nombre === 'graficos') describirCalidad();
  }
  for (const b of document.querySelectorAll('[data-abrir-config]')) b.addEventListener('click', abrir);
  $('#cerrar-config').onclick = cerrar;
  for (const b of modal.querySelectorAll('[data-pestana]')) b.onclick = () => elegir(b.dataset.pestana, false);
  modal.querySelector('[role="tablist"]').addEventListener('keydown', (e) => {
    const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!paso) return;
    e.preventDefault();
    elegir(PESTANAS[(PESTANAS.indexOf(pestana) + paso + PESTANAS.length) % PESTANAS.length]);
  });
  // Esc cierra la configuración antes que cualquier otro atajo (pausa, intro…).
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || modal.hidden) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (editor.classList.contains('completo')) salirPantallaCompletaEditor();
    else cerrar();
  }, true);
  // Mientras está abierta, las teclas no llegan al juego (salvo dentro de los campos del panel).
  for (const tipo of ['keydown', 'keyup']) window.addEventListener(tipo, (e) => {
    if (!modal.hidden && e.key !== 'Escape' && !modal.contains(e.target)) e.stopImmediatePropagation();
  }, true);

  // ------------------------------------------------------------ deslizadores propios de este panel
  function rango(id, formato, alCambiar) {
    const input = $(`#${id}`), salida = input.nextElementSibling;
    const mostrar = () => { salida.textContent = formato(Number(input.value)); };
    input.oninput = () => { alCambiar(Number(input.value)); mostrar(); guardar(); };
    return (valor) => { input.value = valor; mostrar(); };
  }

  // ------------------------------------------------------------ editor de botones táctiles
  const editor = $('#editor-tactil');
  const lienzo = $('#editor-lienzo');
  const selector = $('#boton-tactil-editar');
  const nombres = Object.fromEntries(Object.entries(BOTONES_POR_DEFECTO).map(([a, d]) => [a, d.texto]));
  const notas = { comprar: ' (al inicio de la ronda)', medir: ' (solo práctica)', vista: ' (solo práctica)', tabla: ' (jugadores, en línea)', arrastrarse: ' (corriendo: barrida)',
    disparar2: ' (izquierda)', asomarIzq: ' (asomarse a la izquierda)', asomarDer: ' (asomarse a la derecha)',
    linterna: ' (linterna, solo de noche)',
    humo: ' (granada de humo: comprar o seleccionar)', cegadora: ' (cegadora: comprar o seleccionar)' };
  for (const [accion, texto] of Object.entries(nombres)) selector.add(new Option(texto + (notas[accion] ?? ''), accion));
  let elegido = 'disparar';
  const elementos = {};
  for (const accion of Object.keys(nombres)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `editor-boton ${accion}`;
    b.textContent = nombres[accion];
    b.dataset.accion = accion;
    b.setAttribute('aria-label', `${nombres[accion]}: arrastrar para mover`);
    lienzo.append(b);
    elementos[accion] = b;
  }

  // Pantalla de referencia: la del propio celular en horizontal, o una típica si se edita desde el PC.
  function referencia() {
    if (esTactil()) return { w: Math.max(innerWidth, innerHeight), h: Math.min(innerWidth, innerHeight) };
    return { w: 844, h: 390 };
  }
  // Márgenes seguros del celular en horizontal (muesca y bordes redondeados), en píxeles de pantalla. El juego ubica
  // los botones dentro de esa zona; el editor la descuenta igual para que lo que se ve aquí sea lo que sale al jugar.
  function margenesSeguros() {
    if (!esTactil()) return { izq: 0, der: 0, arr: 0, aba: 0 };
    const sonda = document.createElement('div');
    sonda.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    document.body.append(sonda);
    const c = getComputedStyle(sonda), px = (v) => parseFloat(v) || 0;
    const m = { arr: px(c.paddingTop), der: px(c.paddingRight), aba: px(c.paddingBottom), izq: px(c.paddingLeft) };
    sonda.remove();
    if (innerHeight > innerWidth) { // editando en vertical: la muesca de arriba queda a un costado al jugar en horizontal
      const lado = Math.max(m.arr, m.izq, m.der);
      return { izq: lado, der: lado, arr: 0, aba: Math.min(m.aba, 21) };
    }
    return m;
  }
  let margenes = margenesSeguros();
  addEventListener('resize', () => { margenes = margenesSeguros(); });
  function pintarEditor() {
    const ref = referencia();
    if (!editor.classList.contains('completo')) {
      lienzo.style.aspectRatio = `${ref.w} / ${ref.h}`;
      lienzo.style.width = `calc(var(--alto-max) * ${(ref.w / ref.h).toFixed(4)})`; // cabe entero también en pantallas bajas
    }
    const ancho = lienzo.clientWidth || 1, alto = lienzo.clientHeight || 1;
    const escala = ancho / ref.w;
    const botones = botonesConfigurados(opciones);
    for (const [accion, b] of Object.entries(elementos)) {
      const cfg = botones[accion];
      const radio = Math.min(cfg.tam / 2, ref.h * 0.11) * escala;
      const m = margenes, ex = ancho / ref.w, ey = alto / ref.h;
      b.style.left = `${limitar((m.izq + cfg.x * (ref.w - m.izq - m.der)) * ex, m.izq * ex + radio, ancho - m.der * ex - radio)}px`;
      b.style.top = `${limitar((m.arr + cfg.y * (ref.h - m.arr - m.aba)) * ey, m.arr * ey + radio, alto - m.aba * ey - radio)}px`;
      b.style.width = b.style.height = `${radio * 2}px`;
      b.style.fontSize = `${Math.max(7, Math.min(11, radio * 0.42))}px`;
      b.classList.toggle('elegido', accion === elegido);
      b.setAttribute('aria-pressed', String(accion === elegido));
    }
    const cfg = botones[elegido];
    selector.value = elegido;
    fijarTam(Math.round((cfg.tamPropio / (accionBase(elegido).tam)) * 100));
    $('#editor-nombre').textContent = nombres[elegido];
  }
  const accionBase = (accion) => BOTONES_POR_DEFECTO[accion];
  const propio = (accion) => ((opciones.botones ??= {})[accion] ??= {});
  function elegirBoton(accion) { elegido = accion; pintarEditor(); }
  function cambiarTam(porciento) {
    const base = accionBase(elegido).tam;
    propio(elegido).tam = Math.round(base * limitar(porciento / 100, ...TAM_BOTON));
    pintarEditor();
    guardar();
  }
  function mover(accion, x, y) {
    const p = propio(accion);
    p.x = Math.round(limitar(x, ...LIMITES_POSICION.x) * 1000) / 1000;
    p.y = Math.round(limitar(y, ...LIMITES_POSICION.y) * 1000) / 1000;
    pintarEditor();
  }
  selector.onchange = () => elegirBoton(selector.value);
  const fijarTam = rango('tam-boton', (v) => `${Math.round(v)} %`, cambiarTam);

  let arrastre = null;
  lienzo.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.editor-boton');
    if (!b) return;
    e.preventDefault();
    elegirBoton(b.dataset.accion);
    b.setPointerCapture?.(e.pointerId);
    const caja = b.getBoundingClientRect();
    arrastre = { id: e.pointerId, accion: b.dataset.accion, dx: e.clientX - (caja.left + caja.width / 2), dy: e.clientY - (caja.top + caja.height / 2) };
    b.focus({ preventScroll: true });
  });
  lienzo.addEventListener('pointermove', (e) => {
    if (arrastre?.id !== e.pointerId) return;
    const caja = lienzo.getBoundingClientRect();
    // De la posición en el lienzo a la fracción de la zona segura (lo inverso de pintarEditor).
    const ref = referencia(), m = margenes;
    const px = (e.clientX - arrastre.dx - caja.left) * ref.w / caja.width, py = (e.clientY - arrastre.dy - caja.top) * ref.h / caja.height;
    mover(arrastre.accion, (px - m.izq) / (ref.w - m.izq - m.der), (py - m.arr) / (ref.h - m.arr - m.aba));
  });
  const soltar = (e) => { if (arrastre?.id === e.pointerId) { arrastre = null; guardar(); } };
  lienzo.addEventListener('pointerup', soltar);
  lienzo.addEventListener('pointercancel', soltar);
  lienzo.addEventListener('keydown', (e) => {
    const accion = e.target.dataset?.accion;
    if (!accion) return;
    const paso = e.shiftKey ? 0.05 : 0.01;
    const d = { ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] }[e.key];
    const cfg = botonesConfigurados(opciones)[accion];
    if (d) { e.preventDefault(); mover(accion, cfg.x + d[0], cfg.y + d[1]); guardar(); }
    else if (e.key === '+' || e.key === '-') { e.preventDefault(); cambiarTam(Number($('#tam-boton').value) + (e.key === '+' ? 10 : -10)); }
  });
  $('#editor-mas').onclick = () => cambiarTam(Number($('#tam-boton').value) + 10);
  $('#editor-menos').onclick = () => cambiarTam(Number($('#tam-boton').value) - 10);

  function entrarPantallaCompletaEditor() {
    editor.classList.add('completo');
    lienzo.style.aspectRatio = '';
    requestAnimationFrame(pintarEditor);
    elementos[elegido].focus({ preventScroll: true });
  }
  function salirPantallaCompletaEditor() {
    if (!editor.classList.contains('completo')) return;
    editor.classList.remove('completo');
    requestAnimationFrame(pintarEditor);
    $('#editor-completo').focus({ preventScroll: true });
  }
  $('#editor-completo').onclick = entrarPantallaCompletaEditor;
  $('#editor-listo').onclick = salirPantallaCompletaEditor;
  $('#restaurar-tactil').onclick = () => {
    delete opciones.botones;
    opciones.escalaBotones = 1;
    opciones.opacidadBotones = 1;
    fijarEscala(1); fijarOpacidad(1); aplicarOpacidad();
    pintarEditor();
    guardar();
  };
  const fijarEscala = rango('escalaBotones', porcentaje, (v) => { opciones.escalaBotones = v; pintarEditor(); });
  const fijarOpacidad = rango('opacidadBotones', porcentaje, (v) => { opciones.opacidadBotones = v; aplicarOpacidad(); });
  const aplicarOpacidad = () => document.documentElement.style.setProperty('--opacidad-botones', String(limitar(Number(opciones.opacidadBotones) || 1, 0.25, 1)));
  fijarEscala(opciones.escalaBotones ?? 1);
  fijarOpacidad(opciones.opacidadBotones ?? 1);
  aplicarOpacidad();
  addEventListener('resize', () => { if (!modal.hidden && pestana === 'botones') pintarEditor(); });

  // ------------------------------------------------------------ micrófono
  const selectorMic = $('#microfono');
  const nivel = $('#nivel-microfono');
  const estadoMic = $('#estado-microfono');
  const hayMicrofono = !!navigator.mediaDevices?.getUserMedia;
  opciones.microfono ??= '';
  opciones.reduccionRuido ??= true;
  opciones.gananciaMicrofono ??= 1;
  const datosMic = () => ({ dispositivo: opciones.microfono, reduccionRuido: opciones.reduccionRuido, ganancia: opciones.gananciaMicrofono });
  voz.configurar(datosMic());
  rango('gananciaMicrofono', porcentaje, (v) => { opciones.gananciaMicrofono = v; voz.configurar(datosMic()); if (prueba) prueba.ganancia.gain.value = v; })(opciones.gananciaMicrofono);
  $('#reduccionRuido').checked = opciones.reduccionRuido;
  $('#reduccionRuido').onchange = (e) => { opciones.reduccionRuido = e.target.checked; guardar(); voz.configurar(datosMic()); reiniciarPrueba(); };
  selectorMic.onchange = () => { opciones.microfono = selectorMic.value; guardar(); voz.configurar(datosMic()); reiniciarPrueba(); };
  if (!hayMicrofono) {
    for (const id of ['#microfono', '#probar-microfono', '#gananciaMicrofono', '#reduccionRuido']) $(id).disabled = true;
    estadoMic.textContent = location.protocol === 'https:' || location.hostname === 'localhost'
      ? 'Este navegador no permite usar el micrófono.'
      : 'El micrófono necesita la página segura (https). En la versión publicada funciona.';
  }
  async function listarMicrofonos() {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const entradas = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default');
      const actual = opciones.microfono;
      selectorMic.length = 1;
      entradas.forEach((d, i) => selectorMic.add(new Option(d.label || `Micrófono ${i + 1}`, d.deviceId)));
      if (actual && !entradas.some((d) => d.deviceId === actual)) selectorMic.add(new Option('Micrófono guardado (no conectado)', actual));
      selectorMic.value = actual;
    } catch { /* sin lista: queda el predeterminado */ }
  }
  navigator.mediaDevices?.addEventListener?.('devicechange', () => { if (!modal.hidden) listarMicrofonos(); });

  let prueba = null;
  async function probarMicrofono() {
    if (prueba) { detenerPruebaMicrofono(); return; }
    estadoMic.textContent = 'Pidiendo permiso para el micrófono…';
    let flujo;
    try {
      flujo = await navigator.mediaDevices.getUserMedia({ audio: restriccionesMicrofono(datosMic()) });
    } catch (e) {
      estadoMic.textContent = e?.name === 'NotAllowedError'
        ? 'El navegador bloqueó el micrófono. Permítelo en el candado de la barra de direcciones.'
        : 'No se encontró un micrófono.';
      return;
    }
    if (modal.hidden) { flujo.getTracks().forEach((t) => t.stop()); return; }
    const ctx = new AudioContext();
    ctx.resume?.().catch(() => {});
    const fuente = ctx.createMediaStreamSource(flujo);
    const ganancia = ctx.createGain();
    ganancia.gain.value = opciones.gananciaMicrofono;
    const analizador = ctx.createAnalyser();
    analizador.fftSize = 1024;
    fuente.connect(ganancia).connect(analizador); // solo se mide, no suena (evita el eco)
    const datos = new Float32Array(analizador.fftSize);
    prueba = { flujo, ctx, ganancia, pico: 0, inicio: performance.now(), cuadro: 0 };
    $('#probar-microfono').textContent = 'Detener prueba';
    estadoMic.textContent = 'Habla normal: la barra debe moverse.';
    listarMicrofonos();
    const medir = () => {
      if (!prueba) return;
      analizador.getFloatTimeDomainData(datos);
      let suma = 0;
      for (const v of datos) suma += v * v;
      const rms = Math.sqrt(suma / datos.length);
      nivel.value = Math.min(1, rms * 6);
      prueba.pico = Math.max(prueba.pico * 0.995, rms);
      const segundos = (performance.now() - prueba.inicio) / 1000;
      if (segundos > 2.5) {
        estadoMic.textContent = prueba.pico > 0.12 ? 'Se escucha muy fuerte: baja el volumen de tu micrófono.'
          : prueba.pico > 0.02 ? 'Se te escucha bien.'
            : 'Se escucha muy bajo: acércate o sube el volumen de tu micrófono.';
      }
      if (segundos > 20) { detenerPruebaMicrofono(); return; }
      prueba.cuadro = requestAnimationFrame(medir);
    };
    medir();
  }
  function detenerPruebaMicrofono() {
    if (!prueba) return;
    cancelAnimationFrame(prueba.cuadro);
    prueba.flujo.getTracks().forEach((t) => t.stop());
    prueba.ctx.close().catch(() => {});
    prueba = null;
    nivel.value = 0;
    $('#probar-microfono').textContent = 'Probar micrófono';
  }
  function reiniciarPrueba() { if (prueba) { detenerPruebaMicrofono(); probarMicrofono(); } }
  $('#probar-microfono').onclick = probarMicrofono;

  // ------------------------------------------------------------ gráficos y mira
  const nombresCalidad = { lite: 'Lite', ahorro: 'Ahorro', minima: 'Mínima', media: 'Media', completa: 'Ultra' };
  function describirCalidad() {
    const nivelActual = nivelGrafico(opciones.calidad, usaTactil());
    const c = CALIDADES[nivelActual];
    const partes = [c.fps ? `hasta ${c.fps} FPS y sin grabación automática` : null, c.sombras ? 'sombras' : 'sin sombras', c.reflejos ? (c.reflejos < 1 ? 'reflejos reducidos' : 'reflejos') : 'sin reflejos',
      c.oclusion ? 'sombreado ambiental, resplandor en las luces' : null, `texturas de ${c.tex} px`].filter(Boolean);
    $('#detalle-calidad').textContent = `${opciones.calidad === 'auto' ? `Automática usa ${nombresCalidad[nivelActual]}` : nombresCalidad[nivelActual]}: ${partes.join(', ')}.`;
  }
  $('#calidad').addEventListener('change', describirCalidad);
  $('#controles').addEventListener('change', describirCalidad);
  const resolucion = $('#escalaResolucion');
  resolucion.value = [1, 0.85, 0.7, 0.5].includes(Number(opciones.escalaResolucion)) ? String(Number(opciones.escalaResolucion)) : 'auto';
  resolucion.onchange = () => { opciones.escalaResolucion = resolucion.value === 'auto' ? 'auto' : Number(resolucion.value); guardar(); alCambiarImagen?.(); };
  rango('brillo', porcentaje, (v) => { opciones.brillo = v; alCambiarImagen?.(); })(opciones.brillo ?? 1);
  const aplicarMira = () => document.documentElement.style.setProperty('--escala-mira', String(limitar(Number(opciones.tamMira) || 1, 0.6, 2)));
  rango('tamMira', porcentaje, (v) => { opciones.tamMira = v; aplicarMira(); })(opciones.tamMira ?? 1);
  aplicarMira();
  const muestraMira = () => $('.muestra-mira').classList.toggle('mira-alto-contraste', opciones.colorMira === 'alto');
  $('#colorMira').addEventListener('change', muestraMira);
  muestraMira();

  // Contador de cuadros por segundo, solo durante la partida.
  const contador = $('#contador-fps');
  let cuadros = 0, desde = performance.now(), bucleFps = 0;
  function contar(t) {
    if (t - desde >= 500) {
      const j = window.__dommo, red = j?.red;
      const total = j?.cuadrosPresentados ?? 0;
      const fps = Math.round(Math.max(0,total-cuadros)*1000/(t-desde));
      const redTexto = red?.latencia == null ? '' : ` · ${Math.round(red.latencia)} ms · ±${Math.round(red.variacion)} ms`;
      // Los cuadros que se ven tienen el techo de la pantalla: se dice cuál es para no buscar un problema donde no lo hay.
      const hz = j?.fluidez?.hz;
      contador.textContent = fps + ' FPS' + (hz ? ` · pantalla ${hz} Hz` : '') + redTexto;
      cuadros = total; desde = t;
    }
    contador.hidden = !document.body.classList.contains('en-partida');
    bucleFps = requestAnimationFrame(contar);
  }
  function aplicarFps() {
    cancelAnimationFrame(bucleFps);
    contador.hidden = true;
    if (opciones.mostrarFps) { cuadros = 0; desde = performance.now(); bucleFps = requestAnimationFrame(contar); }
  }
  $('#mostrarFps').checked = !!opciones.mostrarFps;
  $('#mostrarFps').onchange = (e) => { opciones.mostrarFps = e.target.checked; guardar(); aplicarFps(); };
  aplicarFps();

  return { abrir, cerrar, abierta: () => !modal.hidden };
}
