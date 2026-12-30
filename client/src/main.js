// Menú, opciones guardadas y arranque del prototipo.
import { admiteEquipos, BANDOS, personajeDeBando } from '../../shared/equipos.js';
import { MAPAS, rotacionCompetitiva, armaDelMapa } from '../../shared/mapas/index.js';
import { semanaDe } from '../../shared/progreso.js';
import { HORAS, CLIMAS, horaDeCodigo } from './render/ambiente.js';
import { PERFILES, rivalPractica } from './perfiles.js';
import { Red } from './red.js';
import { Voz } from './voz.js';
import { urlServidor } from './servidor.js';
import { Hud } from './hud.js';
import { Audio } from './audio.js';
import { Entrada } from './entrada/entrada.js';
import { conectarTeclado, bloquearPuntero, TECLA_VOZ, teclaDe, teclasTexto, fijarTeclas, migrarTeclasPC } from './entrada/teclado.js';
import { conectarTactil, esTactil } from './entrada/tactil.js';
import { conectarGiroscopio, pedirPermisoGiroscopio, giroscopioPosible } from './entrada/giroscopio.js';
import { envolverConVibracion, puedeVibrar } from './entrada/hapticos.js';
import { conectarConfiguracion } from './configuracion.js';
import { conectarAjustesEntrada } from './entrada/ajustes.js';
import { conectarProgreso, abrirProgreso, informarPractica, textoPremio, completarTutorial, tutorialHecho } from './progreso.js';
import { conectarCuenta, exigirCuenta, tokenCuenta, cuentaActual, refrescarCuenta, api, textoError, alCambiarCuenta, jugandoSinConexion, cerrarSesion } from './cuenta.js';
import { desglose, clp, REGLA_REDONDEO } from '../../shared/apuesta.js';
import { MINIJUEGOS } from '../../shared/minijuegos.js';
import { ARMAS, esArma } from '../../shared/constantes.js';
import { RETROCESO } from '../../shared/retroceso.js';
import { CALIDADES, nivelGrafico, vigilarRendimiento } from './calidades.js';
import { GrabadorClip, clipsDisponibles, entregarClip } from './clip.js';
import { regionDe, etapaDeBusqueda, EMPAREJAMIENTO } from '../../shared/emparejamiento.js';
import { aviso as avisoBreve } from './progreso.js';
import { perfilAcademia, registrarAcademia, resumenAcademia, sugerenciaAcademia, sugerenciaTrasDuelo, tendenciaAcademia } from './academia.js';
import { EJERCICIOS_ARENA, ESCENARIOS_BOT } from '../../shared/academia.js';
import { historial } from './archivo.js';
import { conectarRepeticion } from './repeticion.js';
import { conectarTorneos } from './torneos.js';
import { conectarAmigos, abrirAmigos, cerrarAmigos, pintarEscuadra, pintarAmigosSala, avisarAmigos } from './amigos.js';
import { cuentaMedallas, htmlMedalla, htmlMedallas, textoCalibracion, textoSiguiente } from './insignias.js';
import { HABILIDAD, medallasTotales } from '../../shared/habilidad.js';
import { conectarRankingRegional } from './rankingRegional.js';
import { conectarCartelEvento, eventoVigente } from './evento.js';
import { conectarInstalable } from './instalable.js';
import { medirRendimiento, mostrarRendimiento } from './rendimiento.js';
import { conectarPantallaCompleta } from './pantallaCompleta.js';
import { conectarInicio } from './inicio.js';
import { cambiarFondo } from './fondos.js';
import { conectarActualizaciones } from './actualizaciones.js';
import { gruposTabla, pintarTabla } from './tablaJugadores.js';

const $ = (s) => document.querySelector(s);
const CLAVE = 'dommo.opciones.v1';
const params = new URLSearchParams(location.search);
const opcionesGuardadas = (() => {
  try { return JSON.parse(localStorage.getItem(CLAVE) ?? '{}'); } catch { return {}; }
})();
const opciones = Object.assign(
  { sensibilidad: 1, sensibilidadTactil: 1, zonaMuerta: .12, miraPC: 'mantener', miraTactil: 'alternar', colorMira: 'normal', volumen: 0.7, invertirY: false, controles: 'auto', calidad: 'auto', personaje: 'vega', lado: 'A', rival: 'reactivo', nivelBot: 'inicial', mapa: 'patio_ferroviario', minijuego: 'punteria', cruzado: false, arma: 'm4a1' },
  { volumenRadio: 1, volumenEfectos: 1, volumenMusica: .48, volumenVoz: 1, modoVoz: 'pulsar', invertirTactil: !!opcionesGuardadas?.invertirY },
  { giroscopio: 'apagado', sensGiroscopio: 1, invertirGiroscopio: false, vibracion: true }, opcionesGuardadas,
  { fov: 50 },
);
migrarTeclasPC(opciones);
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(opciones)); } catch { /* conserva el perfil mientras la página siga abierta */ } };
const armaEnlace = params.get('arma');
const calidadEnlace = params.get('calidad');
const controlesEnlace = params.get('controles');
const mapaEnlace = params.get('mapa');
const personajeEnlace = params.get('personaje');
// El enlace de una sala no cambia lo que uno tiene elegido: el mapa y el arma son los de la sala.
const enlaceDeSala = params.has('sala');
if (!enlaceDeSala && esArma(armaEnlace)) opciones.arma = armaEnlace;
if (calidadEnlace === 'auto' || Object.hasOwn(CALIDADES, calidadEnlace)) opciones.calidad = calidadEnlace;
if (['auto', 'pc', 'tactil'].includes(controlesEnlace)) opciones.controles = controlesEnlace;
if (!enlaceDeSala && MAPAS[mapaEnlace]?.habilitado) opciones.mapa = mapaEnlace;
if (Object.hasOwn(PERFILES, personajeEnlace)) opciones.personaje = personajeEnlace;

const panelArena = {
  linea: ['Sala privada', '1 vs 1 · 2 vs 2', 'Crea la sala y elige adentro el mapa, el arma y tu personaje.', ['crear-sala', 'unirse-sala']],
  competitiva: ['Entra al duelo', 'Competitivo · 1 vs. 1', 'Elige tu arma. Tu rival juega con la misma.', ['buscar-rival']],
  practica: ['Entrena en la arena', 'Academia', 'Practica una habilidad y compara tu próxima marca.', ['jugar', 'continuar']],
  minijuegos: ['Minijuegos', 'Academia', 'Prueba tu marca o invita a un rival.', ['minijuego-solo']],
  torneos: ['Torneos', 'Competición', 'Organiza una copa con el mapa y el arma elegidos.', ['crear-torneo']],
};
const origenAcciones = new Map();
for (const [, , , botones] of Object.values(panelArena)) for (const id of botones) {
  const boton = $(`#${id}`), origen = document.createComment('Acción del panel');
  boton.before(origen);
  origenAcciones.set(boton, origen);
}

// ----------------------------------------------------------------- menú
const imagenArma = (id) => `${import.meta.env.BASE_URL}armas/${id}.webp`;
const detalleArma = (a) => `${a.automatico ? 'Automática' : 'Semiautomática'} · ${RETROCESO[a.id].nombre}`;
const imagenMapa = (id) => `${import.meta.env.BASE_URL}portada/${id === 'patio_ferroviario' ? 'patio-sur' : id === 'mapa_propio' ? 'torre-de-agua' : id.replaceAll('_', '-')}.webp`;
function tarjetas(contenedor, items, clave) {
  contenedor.innerHTML = '';
  for (const it of items) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tarjeta';
    b.disabled = !!it.deshabilitado;
    b.innerHTML = `<b>${it.nombre}</b><small>${it.detalle}</small>`;
    b.onclick = () => { opciones[clave] = it.id; guardar(); marcar(); if (clave === 'arma') { pintarAcademia(); if (modo === 'torneos') pintarLiga(); } };
    b.dataset[clave] = it.id;
    if (clave === 'mapa') b.style.setProperty('--imagen-mapa', `url('${imagenMapa(it.id)}')`);
    contenedor.appendChild(b);
  }
}
if (!MAPAS[opciones.mapa]?.habilitado) opciones.mapa = 'patio_ferroviario';
tarjetas($('#mapas'), Object.values(MAPAS).map((m) => ({ id: m.id, nombre: m.nombre, detalle: m.habilitado ? m.resumen : 'Próximamente', deshabilitado: !m.habilitado })), 'mapa');
if (!esArma(opciones.arma)) opciones.arma = 'm4a1';
if (!Object.hasOwn(PERFILES, opciones.personaje)) opciones.personaje = 'vega';
tarjetas($('#armas'), Object.values(ARMAS).map((a) => ({ id: a.id, nombre: a.nombre, detalle: detalleArma(a) })), 'arma');
tarjetas($('#personajes'), Object.values(PERFILES).map((p) => ({ id: p.id, nombre: p.nombre, detalle: p.rol })), 'personaje');
document.querySelectorAll('[data-lado]').forEach((b) => { b.onclick = () => { opciones.lado = b.dataset.lado; guardar(); marcar(); }; });
document.querySelectorAll('[data-rival]').forEach((b) => { b.onclick = () => { opciones.rival = b.dataset.rival; guardar(); marcar(); }; });
document.querySelectorAll('[data-minijuego]').forEach((b) => { b.onclick = () => { opciones.minijuego = b.dataset.minijuego; guardar(); marcar(); cargarClasificacion(); }; });
function salaEnEquipos() { return modo === 'linea' && $('#sala-equipos').getAttribute('aria-pressed') === 'true'; }
function formatoPrivado(equipos) {
  $('#sala-individual').setAttribute('aria-pressed', String(!equipos));
  $('#sala-equipos').setAttribute('aria-pressed', String(equipos));
  $('#ayuda-equipos').hidden = !equipos;
  $('#opcion-apuesta').hidden = equipos;
  $('#apariciones-cercanas').parentElement.hidden = equipos;
  marcar();
}
function recordarFormato(equipos) { opciones.equipos = equipos; guardar(); formatoPrivado(equipos); }
$('#sala-individual').onclick = () => recordarFormato(false);
$('#sala-equipos').onclick = () => recordarFormato(true);
// La sala parte con el último mapa usado en ese formato: el 2 vs 2 solo admite los grandes y recuerda el suyo.
function mapaDeSala(equipos) {
  if (!equipos) return opciones.mapa;
  return [opciones.mapaEquipos, opciones.mapa].find((id) => admiteEquipos(MAPAS[id])) ?? Object.values(MAPAS).find(admiteEquipos).id;
}
function marcar() {
  const equipos = salaEnEquipos();
  if (modo === 'linea') $('#crear-sala').textContent = equipos ? 'Crear sala 2 vs 2' : 'Crear sala 1 vs 1';
  for (const k of ['mapa', 'personaje', 'arma', 'lado', 'rival', 'minijuego']) document.querySelectorAll(`[data-${k}]`).forEach((b) => {
    const activo = b.dataset[k] === opciones[k];
    b.classList.toggle('activo', activo);
    b.setAttribute('aria-pressed', activo);
  });
  // En práctica y salas privadas, un mapa de solo francotirador fija el arma.
  const mapaElegido = modo === 'linea' ? mapaDeSala(equipos) : opciones.mapa;
  const arma = $('#mapas').hidden ? opciones.arma : armaDelMapa(MAPAS[mapaElegido], opciones.arma);
  const equipo = `${PERFILES[opciones.personaje].nombre} · ${ARMAS[arma].nombre}`;
  const mapa = $('#mapas').hidden ? '' : ` · ${MAPAS[mapaElegido].nombre}`;
  const { descansa, activos } = rotacionCompetitiva(semanaDe(Date.now()), opciones.arma);
  $('#rotacion-mapas').textContent = descansa
    ? `Rotación de esta semana: ${activos.length} mapas. Descansa ${MAPAS[descansa].nombre} hasta el lunes. Con francotirador se juegan los mapas largos.`
    : `Francotirador: se juega solo en los mapas largos (${activos.map((id) => MAPAS[id].nombre).join(' y ')}).`;
  $('#equipo-elegido').textContent = equipo + mapa;
  $('#resumen-arena').textContent = `${equipo}${modo === 'linea' ? mapa : ''} · ${usaTactil() ? 'Celular' : 'PC'} · ${({ lite: 'Lite', ahorro: 'Ahorro', minima: 'Mínima', media: 'Media', completa: 'Ultra' })[nivelGrafico(opciones.calidad, usaTactil())]}`;
}

for (const id of ['sensibilidad', 'sensibilidadTactil', 'sensGiroscopio', 'zonaMuerta', 'volumen', 'volumenRadio', 'volumenEfectos', 'volumenMusica', 'volumenVoz']) {
  const input = $(`#${id}`), out = input.nextElementSibling;
  input.value = opciones[id];
  const mostrar = () => { out.textContent = id.startsWith('volumen') || id === 'zonaMuerta' ? `${Math.round(input.value * 100)} %` : Number(input.value).toFixed(2); };
  mostrar();
  input.oninput = () => {
    opciones[id] = Number(input.value); guardar(); mostrar();
    if (id === 'volumenVoz') voz.configurar({ volumen: opciones.volumenVoz });
    else if (id.startsWith('volumen')) fijarMezcla();
  };
}
for (const id of ['miraPC', 'miraTactil', 'colorMira']) {
  const selector = $(`#${id}`);
  selector.value = opciones[id];
  selector.onchange = () => { opciones[id] = selector.value; guardar(); };
}
// Ayuda del teclado con las teclas que eligió el jugador (se rehace al cambiarlas).
function pintarAyudaTeclas() {
  const k = (accion) => `<kbd>${teclasTexto(accion, '</kbd>/<kbd>')}</kbd>`;
  const mover = ['adelante', 'izq', 'atras', 'der'].map(teclaDe).join(' ');
  $('#ayuda').innerHTML = `<kbd>${mover}</kbd> moverse · <kbd>Mouse</kbd> mirar · ${k('disparar')} disparar · ${k('apuntar')} apuntar · `
    + `${k('cambiarArma')} alternar arma y cuchillo · ${k('recargar')} recargar · ${k('comprar')} comprar chaleco ($20, al inicio de la ronda) · `
    + `${k('saltar')} saltar · ${k('agachar')} agacharse · ${k('arrastrarse')} barrida al correr · en reposo, arrastrarse o levantarse · `
    + `${k('caminar')} caminar en silencio · ${k('asomarIzq')}/${k('asomarDer')} asomarse a la izquierda/derecha (mantener) · `
    + `${k('humo')} granada de humo · ${k('cegadora')} cegadora (comprar por $10 o seleccionar) · Mantén ${k('disparar')} para activar y suelta para lanzar. La cuenta dura 3 s en total · `
    + `${k('usar')} abrir y cerrar puertas · ${k('linterna')} linterna (de noche) · ${k('tabla')} tabla de jugadores en línea (mantener) · ${k('medir')} medición · ${k('vista')} vista de plano · ${k('estilo')} bloqueo/estilo · `
    + `${k('reiniciarRonda')} reiniciar duelo · <kbd>Esc</kbd> pausa · <kbd>K</kbd> micrófono (en línea). Todas se cambian en <b>Teclas</b>, arriba.`;
}
fijarTeclas(opciones);
conectarAjustesEntrada(opciones, guardar, { alCambiar: pintarAyudaTeclas });
pintarAyudaTeclas();
for (const id of ['invertirY', 'invertirTactil', 'invertirGiroscopio', 'vibracion']) {
  $(`#${id}`).checked = opciones[id];
  $(`#${id}`).onchange = (e) => { opciones[id] = e.target.checked; guardar(); };
}
// Giroscopio: el iPhone pide permiso desde un toque; se pide al elegirlo y, si ya estaba elegido, al primer toque.
$('#giroscopio').value = opciones.giroscopio;
$('#giroscopio').onchange = async (e) => {
  opciones.giroscopio = e.target.value; guardar();
  if (opciones.giroscopio !== 'apagado' && !(await pedirPermisoGiroscopio())) $('#aviso-giroscopio').textContent = 'El teléfono no dio permiso para usar el giroscopio.';
  else $('#aviso-giroscopio').textContent = '';
};
if (!giroscopioPosible()) $('#aviso-giroscopio').textContent = 'Este dispositivo no informa el giro: la opción no tendrá efecto.';
if (!puedeVibrar()) $('#aviso-vibracion').textContent = 'Este navegador no permite vibrar (por ejemplo, Safari en iPhone).';
addEventListener('touchend', () => { if (opciones.giroscopio !== 'apagado') void pedirPermisoGiroscopio(); }, { once: true });
$('#controles').value = opciones.controles;
$('#controles').onchange = (e) => { opciones.controles = e.target.value; guardar(); marcar(); pintarAcademia(); };
$('#nivel-bot').value = opciones.nivelBot;
$('#nivel-bot').onchange = (e) => { opciones.nivelBot = e.target.value; guardar(); };
if (opciones.calidad === 'movil') opciones.calidad = 'media';
if (opciones.calidad === 'alta') opciones.calidad = 'completa';
$('#calidad').value = opciones.calidad;
$('#calidad').onchange = (e) => { opciones.calidad = e.target.value; guardar(); marcar(); };

// ----------------------------------------------------------------- juego
const audio = envolverConVibracion(new Audio(), () => opciones.vibracion !== false && !!juego && usaTactil());
function fijarMezcla() {
  audio.fijarVolumen(opciones.volumen);
  audio.fijarMezcla(opciones.volumenRadio, opciones.volumenEfectos);
  audio.fijarVolumenMusica(opciones.volumenMusica);
}
fijarMezcla();
const pantallasConMusica = ['#intro-2030', '#menu', '#carga-duelo', '#sala'].map($);
const actualizarMusica = () => audio.musicaDeEspera(!document.hidden && pantallasConMusica.some((panel) => !panel.hidden));
const observarMusica = new MutationObserver(actualizarMusica);
for (const panel of pantallasConMusica) observarMusica.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
document.addEventListener('visibilitychange', () => { actualizarMusica(); audio.nivelarFondo(); });
const sonidosPendientes = new Set();
function habilitarMusica(e) {
  if (!e.isTrusted) return;
  audio.iniciar();
  for (const tipo of sonidosPendientes) audio.social(tipo);
  sonidosPendientes.clear();
  actualizarMusica();
  document.removeEventListener('click', habilitarMusica, true);
  document.removeEventListener('keydown', habilitarMusica, true);
}
document.addEventListener('click', habilitarMusica, true);
document.addEventListener('keydown', habilitarMusica, true);
$('#probar-audio').onclick = () => audio.probar((texto) => { $('#audio-prueba-estado').textContent = texto; });
const entrada = new Entrada();
const hud = new Hud($('#hud'));
const mostrarRepeticion = conectarRepeticion();
const lienzo = $('#lienzo-juego');
let juego = null;
let desconectar = null;
const red = new Red();

// ----------------------------------------------------------------- voz con el rival (solo en línea)
const voz = new Voz(red);
voz.configurar({ modo: opciones.modoVoz, volumen: opciones.volumenVoz });
voz.addEventListener('cambio', ({ detail }) => { hud.voz(detail, red.sala?.equipos); pintarInterruptorMic(detail); });
function elegirModoVoz(modo) {
  opciones.modoVoz = modo; guardar();
  for (const id of ['#modoVoz', '#modoVozDuelo']) $(id).value = modo;
  voz.configurar({ modo });
}
for (const id of ['#modoVoz', '#modoVozDuelo']) { $(id).value = opciones.modoVoz; $(id).onchange = (e) => elegirModoVoz(e.target.value); }
const esCampo = (e) => e.target?.matches?.('input, select, textarea, [contenteditable="true"]');
// Interruptor del micrófono: encendido = micrófono abierto todo el rato; apagado = silencio (se sigue oyendo al rival).
const alternarMic = () => elegirModoVoz(opciones.modoVoz === 'abierto' ? 'pulsar' : 'abierto');
window.addEventListener('keydown', (e) => { if (e.code === TECLA_VOZ && !e.repeat && salaActiva && juego && !esCampo(e)) alternarMic(); });
let interruptorMic = null;
function pintarInterruptorMic(e = voz.estado) {
  if (!interruptorMic) return;
  const encendido = e.modo === 'abierto';
  interruptorMic.setAttribute('aria-checked', String(encendido));
  interruptorMic.classList.toggle('encendido', encendido);
  interruptorMic.classList.toggle('error', encendido && !!e.error);
  interruptorMic.title = encendido ? (e.error ? 'Micrófono bloqueado o no encontrado' : 'Micrófono encendido: toca para apagar') : 'Micrófono apagado: toca para hablar';
}
function montarInterruptorMic(visible) {
  interruptorMic?.remove();
  interruptorMic = null;
  if (!visible) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'interruptor-mic';
  b.setAttribute('role', 'switch');
  b.setAttribute('aria-label', 'Micrófono con el rival');
  b.innerHTML = '<span class="mic-icono" aria-hidden="true">🎙</span><span class="mic-pista" aria-hidden="true"><i></i></span>';
  b.addEventListener('pointerdown', (e) => e.stopPropagation());
  b.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
  b.addEventListener('click', (e) => { e.stopPropagation(); alternarMic(); b.blur(); });
  document.body.append(b);
  interruptorMic = b;
  pintarInterruptorMic();
}
const actualizarTorneo = conectarTorneos(opciones, entrarTorneo);
let salaActiva = false;
let enColaCompetitiva = false;
let entrenandoCola = false;
let inicioEnLinea = null;
let ultimoEstado = null;
let eventosPendientes = [];
let modo = 'practica';
const usaTactil = () => opciones.controles === 'tactil' || (opciones.controles === 'auto' && esTactil());
// El permiso del micrófono se pide en el menú (al tocar Pantalla completa o al ir a jugar en línea), nunca a
// mitad del duelo: el aviso del sistema saca al celular de la pantalla completa.
const prepararMicrofono = () => (opciones.modoVoz !== 'apagado' ? Voz.prepararPermiso() : false);
conectarPantallaCompleta(usaTactil, { antes: prepararMicrofono });
// Cerrar sesión desde Configuración (fuera de un duelo o una sala).
function pintarSesionConfig() {
  const c = cuentaActual();
  $('#config-sesion').hidden = !c || salaActiva || document.body.classList.contains('en-partida');
  if (c) $('#config-sesion-alias').textContent = `Conectado como ${c.cuenta.perfil.alias}`;
}
$('#cerrar-sesion-config').onclick = () => { $('#cerrar-config').click(); cerrarSesion(); };
conectarConfiguracion({
  opciones, guardar, usaTactil, voz,
  alAbrir: () => { mostrarRendimiento($('#mediciones-rendimiento')); pintarSesionConfig(); },
  alCambiarImagen: () => juego?.aplicarImagen(),
  // Al cerrar, los botones táctiles de una partida en curso toman el nuevo tamaño, posición y transparencia.
  alCerrar: () => { if (juego && document.body.classList.contains('controles-tactiles') && usaTactil()) montarEntrada(true, enLinea()); },
});
const controlAcademia = () => usaTactil() ? 'tactil' : 'pc';
formatoPrivado(!!opciones.equipos);
const enLinea = () => juego?.enLinea === true;
const configuracionJuego = (movil) => ({ lienzo, hud, audio, entrada, opciones, movil, alTerminarDuelo: finDuelo });
const controlesEjercicio = {
  punteria: { acciones: ['disparar'], desplazamiento: false },
  retroceso: { acciones: ['disparar', 'apuntar'], desplazamiento: false },
  recorrido: { acciones: ['saltar', 'agachar'] },
  inicio: { acciones: ['disparar', 'recargar', 'apuntar'] },
  frenada: { acciones: ['disparar', 'recargar', 'apuntar'] },
  asomo: { acciones: ['disparar', 'recargar', 'apuntar'] },
};

function pintarRango() {
  const perfil = cuentaActual()?.cuenta.perfil;
  $('#estado-rango').innerHTML = perfil?.rango ? htmlMedalla(perfil.rango.id) : '';
  $('#estado-rango').append(perfil?.rango?.nombre
    ? perfil.rango.calibrando ? `${perfil.rango.nombre} · ${textoCalibracion(perfil.rango)}`
      : `${perfil.rango.nombre} · ${cuentaMedallas(perfil.rango)} · ${perfil.puntaje} puntos. ${textoSiguiente(perfil.rango)}`
    : `Como invitado puedes competir. Con una cuenta, tus primeras ${HABILIDAD.partidasCalibracion} partidas competitivas deciden en qué rango quedas.`);
}

let consultaLiga = 0;
async function pintarLiga() {
  if (!$('#panel-liga').open) return;
  const consulta = ++consultaLiga, arma = opciones.arma, control = controlAcademia();
  try {
    const [liga, ritmo] = await Promise.all([api(`liga?arma=${arma}&control=${control}`), api('mapas/ritmo')]);
    if (consulta !== consultaLiga) return;
    $('#temporada-liga').textContent = `${liga.nombre} · ${ARMAS[arma].nombre} · ${control === 'pc' ? 'PC' : 'Celular'}${liga.tabla.length ? '' : ' · Aún sin resultados'}`;
    $('#tabla-liga').replaceChildren(...liga.tabla.map((j) => Object.assign(document.createElement('li'), {
      textContent: `${j.alias} · ${j.puntos} puntos · ${j.ganados}/${j.jugados} ganados`,
    })));
    $('#ritmo-arenas').replaceChildren(...ritmo.mapas.map((m) => Object.assign(document.createElement('li'), {
      textContent: `${MAPAS[m.mapa].nombre} · ${m.rondas} rondas · ${m.sinContacto} sin contacto${m.medianaPrimerDanoMs === null ? '' : ` · Primer daño a ${(m.medianaPrimerDanoMs / 1000).toFixed(1)} s (mediana)${m.rutas.length ? ` · ${m.rutas[0][0]}` : ''}`}`,
    })));
  } catch (e) {
    if (consulta === consultaLiga) $('#temporada-liga').textContent = textoError(e.message);
  }
}
$('#panel-liga').addEventListener('toggle', pintarLiga);

const desplazamientoPanel = new Map();
function elegirModo(nuevo) {
  if (!$('#panel-domo').hidden && !$('#menu').hidden) desplazamientoPanel.set(modo, $('#menu').scrollTop);
  for (const [boton, origen] of origenAcciones) origen.after(boton);
  if (nuevo !== modo || $('#panel-domo').hidden) void cambiarFondo($('#menu'));
  modo = nuevo;
  const privada = nuevo === 'linea', competitiva = nuevo === 'competitiva';
  const practica = nuevo === 'practica', mini = nuevo === 'minijuegos', torneos = nuevo === 'torneos';
  $('#portada-domo').hidden = true;
  $('#panel-domo').hidden = false;
  $('#menu').classList.add('panel-abierto');
  const [titulo, contexto, descripcion, botones] = panelArena[nuevo];
  $('#panel-titulo').textContent = titulo;
  $('#panel-contexto').textContent = contexto;
  $('#panel-contexto').hidden = !contexto;
  $('#panel-descripcion').textContent = descripcion;
  $('#acciones-arena').append(...botones.map((id) => $(`#${id}`)));
  $('#menu').scrollTop = desplazamientoPanel.get(nuevo) ?? 0;
  if (!$('#menu').hidden) $('#panel-titulo').focus({ preventScroll: true });
  for (const b of document.querySelectorAll('[data-modo]')) {
    const activo = b.dataset.modo === modo;
    b.classList.toggle('activo', activo);
    b.setAttribute('aria-pressed', activo);
  }
  $('#selector-partida').hidden = mini || privada; // en la sala privada se elige adentro
  $('#mapas').previousElementSibling.hidden = competitiva;
  $('#mapas').hidden = competitiva;
  marcar();
  $('#entrada-sala').hidden = !privada && !competitiva;
  $('#campo-codigo').hidden = !privada;
  $('#entrada-privada').hidden = !privada;
  $('#entrada-competitiva').hidden = !competitiva;
  $('#ajustes-minijuegos').hidden = !mini;
  $('#ajustes-practica').hidden = !practica;
  $('#academia').hidden = !practica;
  $('#panel-torneo').hidden = !torneos;
  $('#acciones-practica').hidden = !practica;
  $('#continuar').hidden = !practica || !juego?.pausado || enLinea() || !!juego?.desafio;
  if (mini) { cargarClasificacion(); cargarSemanal(); }
  if (practica) pintarAcademia();
  if (competitiva) pintarRango();
  if (torneos) actualizarTorneo();
  if (torneos && $('#panel-liga').open) pintarLiga();
}

function pintarAcademia() {
  const perfil = perfilAcademia(controlAcademia(), opciones.arma);
  const marcas = [];
  if (perfil.punteria?.mejor) marcas.push(`Récord de puntería ${perfil.punteria.mejor.puntaje} pts`);
  if (perfil.retroceso?.mejor) marcas.push(`${ARMAS[opciones.arma].nombre} ${perfil.retroceso.mejor.aciertos}/${perfil.retroceso.mejor.disparos} en control`);
  if (perfil.recorrido?.mejor?.completo) marcas.push(`Mejor recorrido ${perfil.recorrido.mejor.tiempo.toFixed(2)} s`);
  $('#academia-marcas').textContent = marcas.length ? marcas.join(' · ') : 'Tu primera sesión fija la marca de referencia.';
  $('#academia-recomendacion').textContent = sugerenciaAcademia(perfil).texto;
  const tendencia = tendenciaAcademia(perfil);
  $('#academia-tendencia').hidden = !tendencia;
  $('#academia-tendencia').textContent = tendencia;
  $('#academia-inicio').textContent = perfil.inicio?.mejor ? 'Repetir primer intercambio' : 'Primer intercambio';
}

function entrenar(tipo) {
  if (tipo === 'practica') {
    opciones.rival = 'reactivo'; marcar();
    return empezar($('#escenario-bot').value);
  }
  if (tipo === 'retroceso' || Object.hasOwn(EJERCICIOS_ARENA, tipo))
    return jugarMinijuego({ tipo, mapa: 'patio_ferroviario', arma: opciones.arma });
  opciones.minijuego = tipo;
  elegirModo('minijuegos');
  marcar();
  return pedirDesafio('minijuego/desafio', { tipo, modo: 'solo', arma: opciones.arma, referencia: true });
}

function mostrarPortada() {
  if (!$('#panel-domo').hidden) {
    desplazamientoPanel.set(modo, $('#menu').scrollTop);
    void cambiarFondo($('#menu'));
  }
  $('#portada-domo').hidden = false;
  void pintarActividad(); // equipamiento recién elegido y gente buscando
  $('#panel-domo').hidden = true;
  $('#menu').classList.remove('panel-abierto');
  $('#menu').scrollTop = 0;
  $('#inicio-domo').focus({ preventScroll: true });
}

let timerIntro;
let focoIntro;
function cerrarIntro() {
  clearTimeout(timerIntro);
  $('#intro-2030').hidden = true;
  $('#menu').inert = false;
  if (focoIntro && focoIntro !== document.body) focoIntro.focus();
}

function abrirIntro(conAudio = false) {
  if (conAudio) { audio.iniciar(); audio.firmaIntro(); }
  focoIntro = document.activeElement;
  $('#menu').inert = true;
  $('#intro-2030').hidden = false;
  $('#omitir-intro').focus({ preventScroll: true });
  clearTimeout(timerIntro);
  timerIntro = setTimeout(cerrarIntro, 3950);
  try { localStorage.setItem('domo.intro2030', 'vista'); } catch { /* almacenamiento opcional */ }
}

let cargaActual = null;
const siguienteCuadro = () => new Promise((resolver) => {
  const cuadro = requestAnimationFrame(() => { clearTimeout(plazo); resolver(); });
  const plazo = setTimeout(() => { cancelAnimationFrame(cuadro); resolver(); }, 120);
});

function abrirCarga(mapa, arma, tipo, reintentar) {
  const carga = (cargaActual = { reintentar, inicio: performance.now() });
  const patio = mapa.id === 'patio_ferroviario';
  const panel = $('#carga-duelo');
  panel.style.setProperty('--imagen-carga', `url('${imagenMapa(mapa.id)}')`);
  $('#carga-modo').textContent = tipo;
  $('#carga-mapa').textContent = patio ? 'Patio Sur' : mapa.nombre;
  $('#carga-detalle').textContent = patio ? `${mapa.nombre} · ${ARMAS[arma].nombre}` : ARMAS[arma].nombre;
  $('#carga-progreso').removeAttribute('value');
  $('#carga-estado').textContent = 'Preparando el cliente…';
  $('#carga-jugadores').hidden = true;
  $('#reintentar-carga').hidden = true;
  $('#menu').hidden = true;
  $('#sala').hidden = true;
  panel.hidden = false;
  $('#cancelar-carga').focus({ preventScroll: true });
  return carga;
}

function confirmarCarga(partida, estado) {
  if (!partida.cargaTerminada || estado.fase !== 'espera') return;
  const propio = estado.jugadores.find((j) => j.id === red.sala?.id);
  if (!propio || propio.listo || performance.now() < (partida.siguienteConfirmacion ?? 0)) return;
  if (red.listo(partida.rivalDeCarga)) partida.siguienteConfirmacion = performance.now() + 750;
}

function cerrarCarga() {
  cargaActual = null;
  $('#carga-duelo').hidden = true;
}

function errorCarga(carga) {
  if (carga !== cargaActual) return;
  $('#carga-estado').textContent = 'No se pudo preparar el mapa. Puedes reintentar.';
  $('#carga-progreso').hidden = true;
  $('#reintentar-carga').hidden = false;
  if (carga.rival) red.informarCarga(carga.rival, 'error');
}

async function prepararModo(carga, importar, mapa, personajes, arma, tactil) {
  $('#carga-progreso').hidden = false;
  const [modulo, { cargarModelos }] = await Promise.all([importar(), import('./render/modelos.js')]);
  if (carga !== cargaActual) return null;
  const ahorro = !!CALIDADES[nivelGrafico(opciones.calidad, tactil)].fps;
  const barrio = mapa.estiloBarrio
    ? import('./render/materialesBarrios.js').then(m => m.prepararBarrio(mapa.estiloBarrio, ahorro, true))
    : null;
  const modelos = cargarModelos({ ahorro, mapa: mapa.id, personajes: personajes.length ? [...personajes, opciones.personaje] : [], armas: [...new Set([arma, ...(carga.armas ?? [])])], estricto: true, avance: (hechos, total) => {
    if (carga !== cargaActual) return;
    const barra = $('#carga-progreso');
    barra.max = total + 1; // la última unidad se completa al abrir la escena
    barra.value = hechos;
    $('#carga-estado').textContent = hechos < total ? `Recursos preparados ${hechos} de ${total}` : 'Construyendo la arena…';
    if (carga.rival && hechos === total) red.informarCarga(carga.rival, 'preparando');
  } });
  await Promise.all([modelos, barrio]);
  await siguienteCuadro();
  await siguienteCuadro();
  return carga === cargaActual ? modulo : null;
}

function pausar() {
  if (!juego || !$('#fin').hidden) return;
  if (enLinea()) {
    $('#opciones-duelo').hidden = false;
    actualizarEntradaOnline();
    return;
  }
  if (juego.desafio) { if (entrenandoCola) regresarCola(); else volverAlMenu(); return; }
  if (juego.fase === 'duelo_fin') return;
  juego.pausado = true;
  $('#jugar').textContent = 'Nueva partida';
  elegirModo('practica');
  $('#menu').hidden = false;
}

function reanudar() {
  $('#menu').hidden = true;
  juego.pausado = false;
  juego.ultimo = performance.now();
  if (!usaTactil()) bloquearPuntero(lienzo);
}

// En partida con controles táctiles se fija el zoom en 1: un zoom heredado del menú desalinea los botones.
const metaVista = document.querySelector('meta[name="viewport"]');
const vistaNormal = metaVista?.content ?? '';
function fijarZoom(fijo) { if (metaVista) metaVista.content = fijo ? `${vistaNormal}, maximum-scale=1, user-scalable=no` : vistaNormal; }

function montarEntrada(tactil, online) {
  desconectar?.();
  entrada.reiniciar();
  if (tactil) {
    fijarZoom(true);
    const quitarTactil = conectarTactil(entrada, $('#tactil'), opciones, { alPausar: pausar, enLinea: online,
      ...controlesEjercicio[juego?.desafio?.tipo] });
    const quitarGiro = conectarGiroscopio(entrada, opciones, { apuntando: () => !!juego?.apuntando });
    desconectar = () => { quitarTactil(); quitarGiro(); };
    hud.ayudaTeclas('');
  } else {
    const off = conectarTeclado(entrada, lienzo, opciones, { alSoltarPuntero: pausar });
    const clic = () => { if (juego && !juego.pausado && $('#fin').hidden && $('#opciones-duelo').hidden) bloquearPuntero(lienzo); };
    lienzo.addEventListener('click', clic);
    desconectar = () => { off(); lienzo.removeEventListener('click', clic); };
    const tipo = juego?.desafio?.tipo;
    const b = (accion) => `<b>${teclaDe(accion)}</b>`;
    const mover = `<b>${['adelante', 'izq', 'atras', 'der'].map(teclaDe).join('')}</b>`;
    hud.ayudaTeclas(tipo === 'recorrido' ? `${mover} moverte · ${b('saltar')} saltar · <b>Esc</b> salir`
      : tipo ? `<b>Mouse</b> apuntar · ${b('disparar')} disparar · <b>Esc</b> salir`
        : online ? `${Voz.disponible() ? '<b>K</b> micrófono · ' : ''}<b>Esc</b> opciones del duelo` : `${b('medir')} medición · ${b('vista')} plano · ${b('estilo')} bloqueo/estilo · <b>Esc</b> pausa`);
  }
  const conMic = online && Voz.disponible();
  montarInterruptorMic(conMic);
  if (conMic) { const off = desconectar; desconectar = () => { off(); montarInterruptorMic(false); }; }
}

let grabador = null, dejarDeVigilar = () => {};
async function guardarClip(estado) {
  if (!grabador) { if (estado) estado.textContent = 'Este navegador no puede grabar video.'; return; }
  const texto = await entregarClip(await grabador.guardar());
  if (estado) { estado.hidden = false; estado.textContent = texto; } else avisoBreve(texto);
}
addEventListener('keydown', (e) => { if (e.code === 'F8' && juego && !e.repeat) { e.preventDefault(); void guardarClip(null); } });

function liberarJuego() {
  grabador?.detener();
  if (juego) juego.alPresentar = null;
  grabador = null;
  dejarDeVigilar();
  desconectar?.();
  desconectar = null;
  juego?.detener();
  juego?.liberar();
  juego = null;
  document.body.classList.remove('en-partida');
  fijarZoom(false);
  document.body.classList.remove('controles-tactiles');
  document.body.removeAttribute('data-ejercicio');
  entrada.reiniciar();
  hud.estadoRed(null, null);
  hud.mostrar(false);
}

async function empezar(escenario, mapaPropio = null) {
  audio.iniciar();
  liberarJuego();
  const tutorial = escenario === 'tutorial';
  const tactil = usaTactil();
  const situacion = typeof escenario === 'string' && Object.hasOwn(ESCENARIOS_BOT, escenario) ? escenario : null;
  const mapa = mapaPropio ?? MAPAS[situacion ? 'patio_ferroviario' : opciones.mapa], arma = armaDelMapa(mapa, opciones.arma), personaje = opciones.personaje;
  const carga = abrirCarga(mapa, arma, mapaPropio ? 'Mapa propio' : 'Entrenamiento', () => empezar(situacion, mapaPropio));
  try {
    const modulo = await prepararModo(carga, () => import('./juego.js'), mapa, [rivalPractica(personaje)], arma, tactil);
    if (!modulo) return;
    juego = new modulo.Juego(configuracionJuego(tactil));
    if (tutorial) {
      juego.alTutorial = async () => {
        const premio = await completarTutorial();
        $('#jugar-tutorial').hidden = true;
        if (premio && !premio.repetido) avisoBreve(`Primera partida guiada: +${premio.xp} XP y ${premio.fichas} fichas`);
      };
    }
    // Práctica: hora al azar (o la del enlace ?hora=noche) y el clima del mapa (o ?clima=lluvia).
    const hora = Object.hasOwn(HORAS, params.get('hora')) ? params.get('hora') : tutorial ? 'dia' : horaDeCodigo(String(Math.random()));
    const clima = Object.hasOwn(CLIMAS, params.get('clima')) ? params.get('clima') : undefined;
    juego.iniciar({ mapa, personaje, lado: opciones.lado, rival: tutorial ? 'quieto' : opciones.rival, arma, situacion, tutorial, hora, clima });
    montarEntrada(tactil, false);
    iniciarVistaJuego();
  } catch (e) { console.error(e); errorCarga(carga); }
}

function iniciarVistaJuego() {
  const partida = juego, carga = cargaActual;
  if (partida && carga) {
    const medir = medirRendimiento(partida, carga.inicio, nivelGrafico(opciones.calidad, partida.movil));
    const tomar = (t) => { if (juego === partida && medir(t)) requestAnimationFrame(tomar); };
    requestAnimationFrame(tomar);
  }
  if (partida) {
    dejarDeVigilar = vigilarRendimiento(partida, { automatico: !Object.hasOwn(CALIDADES, opciones.calidad),
      nivel: nivelGrafico(opciones.calidad, partida.movil), alAvisar: (t) => avisoBreve(t) });
    if (clipsDisponibles() && !partida.desafio && !partida.calidad?.fps) {
      grabador = new GrabadorClip(lienzo, partida.movil ? { fps: 24, bits: 2_000_000 } : {});
      if (grabador.iniciar()) partida.alPresentar = (t) => grabador?.cuadro(t);
    }
  }
  $('#guardar-video').hidden = !grabador;
  cerrarCarga();
  document.body.classList.add('en-partida');
  document.body.classList.toggle('controles-tactiles', !!juego?.movil);
  document.body.classList.toggle('mira-alto-contraste', opciones.colorMira === 'alto');
  if (juego?.desafio) document.body.dataset.ejercicio = juego.desafio.tipo;
  hud.mostrar(true);
  actualizarEntradaOnline();
}

function finDuelo({ resultado, puntos, ganador, motivo, resumen, lado, repeticion, escenario, situacion, segundos, practica }) {
  const abandono = ganador && ganador !== red.sala?.lado ? 'Abandonaste el duelo' : 'El rival abandonó';
  const titulos = { victoria: 'Victoria', derrota: 'Derrota', sin_ganador: 'Duelo sin ganador', abandono, anulado: 'Duelo anulado' };
  $('#fin-titulo').textContent = titulos[resultado] ?? 'Duelo terminado';
  // Los motivos llegan como códigos del servidor: se muestran en palabras.
  const motivos = { plazo_reconexion: ganador && ganador !== red.sala?.lado
    ? 'Se acabó el plazo para volver a conectarte.' : 'El rival no volvió a conectarse a tiempo.' };
  if (motivo) motivo = motivos[motivo] ?? (/^[a-z_]+$/.test(motivo) ? '' : motivo);
  $('#fin-detalle').textContent = escenario ? `${escenario} · ${segundos} s en juego` : motivo || (resultado === 'sin_ganador'
    ? 'Dos empates consecutivos cierran el duelo sin ganador.'
    : puntos?.length === 2 ? `Marcador final ${puntos[0]} – ${puntos[1]}.` : '');
  $('#estado-revancha').hidden = true;
  $('#fin-academia').hidden = true;
  $('#seguir-academia').hidden = true;
  if (situacion && juego) {
    const { anterior } = registrarAcademia(juego.movil ? 'tactil' : 'pc', `bot:${situacion}:${opciones.nivelBot}`,
      { completo: true, victoria: resultado === 'victoria', tiempo: segundos }, juego.armaPrincipal);
    $('#fin-academia').textContent = anterior ? `Intento anterior · ${anterior.victoria ? 'victoria' : 'sin victoria'} en ${anterior.tiempo} s` : 'Marca de referencia guardada para este escenario y nivel.';
    $('#fin-academia').hidden = false;
  }
  const estadisticas = resumen?.jugadores[lado];
  const indicadores = $('#fin-resumen');
  indicadores.hidden = !estadisticas;
  const jugadores = juego?.instantanea?.jugadores, tablaFinal = $('#fin-tabla');
  tablaFinal.hidden = !jugadores;
  if (jugadores) pintarTabla(tablaFinal, gruposTabla(jugadores, juego.id, { bandos: juego.instantanea.bandos }), { caidos: false });
  mostrarRepeticion(repeticion);
  const archivo = juego?.archivo;
  const abrir = $('#ver-historial');
  abrir.hidden = true;
  if (archivo && archivo.cuadros.length > 1 && MAPAS[archivo.mapa]) {
    juego.archivo = null;
    archivo.resultado = resultado;
    archivo.puntos = puntos;
    historial('guardar', archivo).then(() => {
      abrir.href = './historial.html#' + archivo.fecha;
      abrir.hidden = false;
    }).catch(() => avisoBreve('No hay espacio para guardar esta repetición en el navegador.'));
  }
  const calor = juego?.calor, panelCalor = $('#fin-calor');
  panelCalor.hidden = !calor?.ruta.length;
  panelCalor.open = false;
  panelCalor.ontoggle = () => { if (panelCalor.open && calor) import('./render/plano.js').then(({ dibujarCalor }) => dibujarCalor($('#lienzo-calor'), juego?.mapa ?? MAPAS[opciones.mapa], calor)); };
  const detalle = $('#fin-estadisticas');
  detalle.querySelector('summary').textContent = juego?.equipos ? 'Estadísticas del equipo' : 'Estadísticas del duelo';
  detalle.hidden = !estadisticas;
  detalle.open = false;
  if (estadisticas) {
    const { tiros, impactos, dano } = estadisticas;
    const precision = tiros ? `${Math.round(impactos * 100 / tiros)} % (${impactos}/${tiros})` : 'Sin tiros';
    const otro = lado === 'A' ? 'B' : 'A';
    const danado = resumen.jugadores[otro]?.dano ?? {};
    const recibido = Object.values(danado).reduce((a, b) => a + b, 0);
    const decisivo = resumen.rondas.at(-1)?.ultimoImpacto;
    const tarjetas = [`${juego?.equipos ? 'Precisión del equipo' : 'Precisión'} · ${precision}`, `Daño recibido · ${recibido}`];
    if (decisivo) tarjetas.push(`Último impacto · ${decisivo.zona}`);
    indicadores.replaceChildren(...tarjetas.map((texto) => Object.assign(document.createElement('span'), { textContent: texto })));
    $('#fin-dano').textContent = `Daño infligido: ${dano.cabeza} cabeza, ${dano.torso} torso, ${dano.brazos} brazos, ${dano.piernas} piernas.`;
    $('#fin-rondas').replaceChildren(...resumen.rondas.map((ronda) => {
      const item = document.createElement('li');
      const tiempo = ronda.primerDanoMs === null ? 'Sin impactos' : `Primer impacto a los ${(ronda.primerDanoMs / 1000).toFixed(1)} s`;
      const marcador = [ronda.puntos[lado], ronda.puntos[lado === 'A' ? 'B' : 'A']].join('–');
      const danio = ronda.dano ? ` · daño ${ronda.dano[lado]} dado / ${ronda.dano[otro]} recibido` : '';
      const lugar = ronda.encuentro?.origen ? ` · ${ronda.encuentro.origen}` : '';
      item.textContent = `Ronda ${ronda.numero} · ${marcador} · ${tiempo}${lugar}${danio}`;
      return item;
    }));
    if (resumen.rondas.length && !red.sala?.torneo) {
      const siguiente = sugerenciaTrasDuelo(estadisticas, resumen.rondas, perfilAcademia(juego?.movil ? 'tactil' : 'pc', juego?.armaPrincipal));
      $('#fin-academia').textContent = siguiente.texto;
      $('#fin-academia').hidden = false;
      const boton = $('#seguir-academia');
      boton.textContent = 'Practicar este ejercicio';
      boton.hidden = false;
      boton.onclick = () => { volverAlMenu(); elegirModo('practica'); entrenar(siguiente.tipo); };
    }
  }
  $('#revancha').disabled = false;
  $('#cambiar-mapa').disabled = $('#cambiar-mapa').checked = false;
  $('#opcion-cambiar').hidden = !enLinea() || ['abandono','anulado'].includes(resultado) || !!red.sala?.torneo;
  $('#revancha').hidden = resultado === 'abandono' || resultado === 'anulado' || Boolean(red.sala?.torneo);
  if (red.sala?.torneo) {
    $('#fin-detalle').textContent += resultado === 'sin_ganador' ? ' Vuelve al cuadro para repetir el cruce.' : ' Vuelve al cuadro para ver quién avanza.';
  }
  pintarLiquidacion();
  if (practica) {
    informarPractica(practica).then((premio) => {
      const texto = textoPremio(premio);
      if (!texto) return;
      const p = $('#fin-cuenta');
      p.textContent = texto;
      p.hidden = false;
    });
  }
  $('#opciones-duelo').hidden = true;
  $('#fin').hidden = false;
  actualizarEntradaOnline();
  if (document.pointerLockElement === lienzo) document.exitPointerLock();
}

function actualizarEntradaOnline() {
  const sinPuntero = !!juego && !juego.movil && document.pointerLockElement !== lienzo;
  const cubierto = !$('#opciones-duelo').hidden || !$('#fin').hidden || !$('#menu').hidden || !!cargaActual;
  const bloqueada = sinPuntero || cubierto;
  if (enLinea() && juego.entradaBloqueada !== bloqueada) juego.bloquearEntrada(bloqueada);
  $('#capturar-puntero').hidden = !sinPuntero || cubierto || juego.pausado;
}

function mostrarInvitaciones() {
  $('#compartir-sala').hidden = !red.sala || red.sala.publica || Boolean(red.sala.torneo);
  $('#amigos-sala').hidden = !cuentaActual() || $('#compartir-sala').hidden;
  pintarAmigosSala();
}

function mostrarSala() {
  eleccionPintada = '';
  $('#menu').hidden = true;
  $('#sala').hidden = false;
  $('#titulo-sala').textContent = modo === 'torneos' ? 'Cruce del torneo' : modo === 'competitiva' ? 'Duelo competitivo' : red.sala?.equipos ? 'Sala privada · 2 vs 2' : 'Sala privada';
  $('#codigo-sala').hidden = !red.sala || Boolean(red.sala.torneo);
  $('#codigo-sala').textContent = red.sala?.codigo ?? '';
  mostrarInvitaciones();
  $('#compartir-espectador').hidden = $('#compartir-sala').hidden;
  $('#compartir-espectador').textContent = 'Copiar enlace para espectadores';
  $('#enlace-sala').hidden = true;
  $('#compartir-sala').textContent = 'Copiar invitación';
  $('#entrenar-en-cola').hidden = !enColaCompetitiva;
  $('#equipo-sala').hidden = true; // lo muestra pintarEquipo() con el primer estado
  cerrarOpcionesSala();
  $('#listo-sala').hidden = $('#eleccion-sala').hidden = true;
  $('#jugadores-sala').hidden = false;
  $('#iniciar-sala').hidden = true; // lo muestra pintarIniciar() cuando llega el estado de la sala
  if (!enColaCompetitiva) { $('#info-cola').hidden = true; $('#aceptar-cruzado').hidden = true; }
}

// Sala 2 vs 2: quien la creó (el primero de la lista) puede partir con tres, sin esperar al cuarto.
function pintarIniciar(estado) {
  const boton = $('#iniciar-sala'), n = estado.jugadores.length;
  boton.hidden = !estado.equipos || estado.fase !== 'espera' || n >= estado.cupo || estado.jugadores[0]?.id !== red.sala?.id;
  boton.disabled = n !== 3;
}
$('#iniciar-sala').onclick = () => {
  if (!red.iniciarConTres()) $('#estado-sala').textContent = 'Recuperando la conexión…';
};

// Mapa y arma dentro de la sala. En la privada los cambia quien la creó y los demás lo ven al instante; en las otras
// solo se muestran. Con apuesta se cambian mientras está solo: el otro acepta la apuesta viéndolos.
let equipoPintado = '', opcionesAbiertas = null;
function puedeAjustar(estado) {
  return !!estado?.eligiendo && !red.sala.publica && !red.sala.torneo && estado.jugadores[0]?.id === red.sala.id
    && (!red.sala.apuesta || estado.jugadores.length === 1);
}
function pintarEquipo(estado) {
  const visible = estado.fase === 'espera' && !!MAPAS[red.sala.mapa];
  $('#equipo-sala').hidden = !visible;
  const puede = visible && puedeAjustar(estado);
  if (!puede) cerrarOpcionesSala();
  if (!visible) return;
  const mapa = MAPAS[red.sala.mapa], arma = ARMAS[red.sala.arma] ?? ARMAS.m4a1, anfitrion = estado.jugadores[0];
  const clave = [mapa.id, arma.id, puede, anfitrion?.nombre, estado.jugadores.length].join();
  if (clave === equipoPintado) return;
  equipoPintado = clave;
  const fijo = red.sala.publica ? 'Igual para los dos' : red.sala.torneo ? 'Del torneo' : red.sala.apuesta ? 'Fijo por la apuesta'
    : anfitrion?.id === red.sala.id ? '' : `Lo elige ${anfitrion?.nombre ?? 'quien creó la sala'}`;
  for (const [tipo, elegido, imagen] of [['mapa', mapa, imagenMapa(mapa.id)], ['arma', arma, imagenArma(arma.id)]]) {
    const b = $(`[data-cambiar=${tipo}]`), delMapa = tipo === 'arma' && !!mapa.soloArma;
    b.disabled = !puede || delMapa;
    b.querySelector('img').src = imagen;
    b.querySelector('b').textContent = elegido.nombre;
    b.querySelector('small').textContent = delMapa ? 'La fija el mapa' : puede ? 'Cambiar' : fijo;
  }
}
function abrirOpcionesSala(tipo) {
  if (!puedeAjustar(ultimoEstado)) return;
  opcionesAbiertas = tipo;
  const esMapa = tipo === 'mapa', actual = esMapa ? red.sala.mapa : red.sala.arma;
  const lista = esMapa ? Object.values(MAPAS).filter((m) => m.habilitado && (!red.sala.equipos || admiteEquipos(m))) : Object.values(ARMAS);
  $('#titulo-opciones-sala').textContent = esMapa ? 'Elige el mapa' : 'Elige el arma';
  $('.lista-opciones-sala').className = `lista-opciones-sala de-${tipo}`;
  $('.lista-opciones-sala').replaceChildren(...lista.map((it) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.opcionSala = it.id;
    b.setAttribute('aria-pressed', String(it.id === actual));
    b.append(Object.assign(document.createElement('img'), { src: esMapa ? imagenMapa(it.id) : imagenArma(it.id), alt: '', loading: 'lazy' }),
      Object.assign(document.createElement('b'), { textContent: it.nombre }),
      Object.assign(document.createElement('small'), { textContent: esMapa ? it.resumen : detalleArma(it) }));
    b.onclick = () => {
      if (!red.ajustar({ [tipo]: it.id })) { $('#estado-sala').textContent = 'Recuperando la conexión…'; return; }
      opciones[esMapa && red.sala.equipos ? 'mapaEquipos' : tipo] = it.id; // la próxima sala parte igual
      guardar();
      marcar();
      cerrarOpcionesSala();
    };
    return b;
  }));
  $('#opciones-sala').hidden = false;
  $('.menu-sala').classList.add('eligiendo-equipo');
  $('.menu-sala').scrollTop = 0;
  ($('.lista-opciones-sala [aria-pressed=true]') ?? $('#cerrar-opciones-sala')).focus({ preventScroll: true });
}
function cerrarOpcionesSala() {
  if (!opcionesAbiertas) return;
  const boton = $(`[data-cambiar=${opcionesAbiertas}]`);
  opcionesAbiertas = null;
  $('#opciones-sala').hidden = true;
  $('.menu-sala').classList.remove('eligiendo-equipo');
  boton.focus({ preventScroll: true });
}
for (const b of document.querySelectorAll('[data-cambiar]')) b.onclick = () => abrirOpcionesSala(b.dataset.cambiar);
$('#cerrar-opciones-sala').onclick = cerrarOpcionesSala;
$('#sala').addEventListener('keydown', (e) => { if (e.key === 'Escape' && opcionesAbiertas) { e.stopPropagation(); cerrarOpcionesSala(); } });

// Elección en la sala: bando (Militares o Terroristas), personaje y «Listo». La arena se carga cuando todos están
// listos o se acaba el tiempo. Se redibuja solo si algo cambió: el estado llega muchas veces por segundo.
let eleccionPintada = '';
function pintarEleccion(estado) {
  const propio = estado.jugadores.find((j) => j.id === red.sala?.id);
  const visible = !!estado.eligiendo && !!propio && red.sala.apuesta?.estado !== 'pendiente';
  $('#eleccion-sala').hidden = $('#listo-sala').hidden = !visible;
  $('#jugadores-sala').hidden = visible;
  if (!visible) { eleccionPintada = ''; return; }
  const llena = estado.jugadores.length === estado.cupo;
  if (llena) $('#amigos-sala').hidden = $('#compartir-sala').hidden = true;
  const clave = JSON.stringify([red.sala.codigo, estado.cupo, estado.jugadores.map((j) => [j.id, j.nombre, j.lado, j.personaje, j.elegido, j.quiere])]);
  if (clave === eleccionPintada) return;
  if (llena && !JSON.parse(eleccionPintada || '[0,0,[]]')[2].some((j) => j[0] === estado.jugadores.at(-1).id)) audio.aviso('inicio'); // llegó el que faltaba
  else if (!llena) mostrarInvitaciones();
  eleccionPintada = clave;
  const porLado = estado.equipos ? 2 : 1;
  for (const b of document.querySelectorAll('[data-bando]')) {
    const lado = b.dataset.bando, gente = estado.jugadores.filter((j) => j.lado === lado);
    b.setAttribute('aria-pressed', String(propio.lado === lado));
    b.classList.toggle('pedido', propio.quiere === lado);
    b.replaceChildren(Object.assign(document.createElement('b'), { textContent: `${BANDOS[lado].nombre} · ${gente.length}/${porLado}` }),
      ...gente.map((j) => Object.assign(document.createElement('small'), { className: j.elegido ? 'listo' : '',
        textContent: `${j.id === propio.id ? 'Tú' : j.nombre} · ${PERFILES[j.personaje].nombre}${j.elegido ? ' ✓' : ''}` })));
  }
  $('.personajes-sala').replaceChildren(...BANDOS[propio.lado].personajes.map((id) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.personajeSala = id;
    b.setAttribute('aria-pressed', String(propio.personaje === id));
    b.append(Object.assign(document.createElement('img'), { src: `${import.meta.env.BASE_URL}personajes/${id}.webp`, alt: '', width: 360, height: 270 }),
      Object.assign(document.createElement('b'), { textContent: PERFILES[id].nombre }));
    b.onclick = () => {
      red.elegir({ personaje: id });
      opciones.personaje = id; // la próxima sala parte con este personaje y su bando
      guardar();
      marcar();
    };
    return b;
  }));
  const pide = estado.jugadores.find((j) => j.id !== propio.id && j.quiere === propio.lado);
  const aviso = $('#aviso-bando');
  aviso.textContent = propio.quiere ? `${BANDOS[propio.quiere].nombre} está completo: el cambio se hace si alguien de ese bando también toca el tuyo.`
    : pide ? `${pide.nombre} quiere cambiar de bando contigo. Toca ${BANDOS[pide.lado].nombre} para aceptar.` : '';
  aviso.hidden = !aviso.textContent;
  $('#listo-sala').textContent = propio.elegido ? 'Listo ✓' : 'Estoy listo';
  $('#listo-sala').setAttribute('aria-pressed', String(!!propio.elegido));
}
for (const b of document.querySelectorAll('[data-bando]')) {
  // Tocar el bando propio cancela un cambio pedido.
  b.onclick = () => {
    red.elegir({ lado: b.dataset.bando });
    opciones.personaje = personajeDeBando(b.dataset.bando, opciones.personaje); // la próxima sala parte en este bando
    guardar();
    marcar();
  };
}
$('#listo-sala').onclick = () => red.elegir({ listo: $('#listo-sala').getAttribute('aria-pressed') !== 'true' });
function mensajeEleccion(estado) {
  const faltan = estado.jugadores.filter((j) => !j.elegido).map((j) => (j.id === red.sala?.id ? 'tú' : j.nombre));
  return `Parten en ${Math.ceil(estado.tEleccion)} s${faltan.length ? ` · Falta${faltan.length > 1 ? 'n' : ''}: ${faltan.join(', ')}` : ''}`;
}
function mensajeEquipos(jugadores, cupo) {
  if (jugadores.length < 3) return `Sala 2 vs 2 · ${jugadores.length} de ${cupo} jugadores. Comparte el código. Con 3 ya se puede iniciar.`;
  return jugadores[0].id === red.sala?.id ? 'Ya son 3. Inicia 2 contra 1 o espera al cuarto jugador.'
    : `Ya son 3. ${jugadores[0].nombre} puede iniciar 2 contra 1 o esperar al cuarto jugador.`;
}

function entrarTorneo(codigo, cruce) {
  audio.iniciar();
  salaActiva = true;
  listarSala([]);
  mostrarSala();
  $('#estado-sala').textContent = 'Esperando al otro jugador del cuadro…';
  red.entrarTorneo({ codigo, cruce, personaje: opciones.personaje, control: usaTactil() ? 'tactil' : 'pc', sesion: tokenCuenta() });
}

function regresarCola() {
  entrenandoCola = false;
  cerrarCarga();
  liberarJuego();
  if (document.pointerLockElement === lienzo) document.exitPointerLock();
  $('#fin').hidden = true;
  mostrarSala();
}

$('#compartir-espectador').onclick = async () => {
  if (!red.sala) return;
  const url = `${location.origin}${location.pathname}?mirar=${red.sala.codigo}`;
  try { await navigator.clipboard.writeText(url); $('#compartir-espectador').textContent = 'Enlace de espectador copiado'; }
  catch { prompt('Copia el enlace para espectadores', url); }
};
$('#compartir-sala').onclick = async () => {
  const sala = red.sala;
  if (!sala || sala.publica) return;
  const url = new URL(location.pathname, location.origin);
  const retador = cuentaActual()?.cuenta?.perfil?.alias;
  url.search = new URLSearchParams({ modo: 'linea', sala: sala.codigo, ...(sala.equipos ? { equipos: '2' } : {}), calidad: opciones.calidad, ...(retador ? { reto: retador } : {}) });
  // Desafío con texto listo para mandar por WhatsApp o redes.
  const formato = sala.equipos ? '2 vs 2' : '1 vs 1';
  const texto = `Juguemos ${formato} en ${MAPAS[sala.mapa]?.nombre ?? 'DOMMO'} · ${url.href}`;
  try {
    if (navigator.share && usaTactil()) { await navigator.share({ title: 'Desafío en DOMO', text: texto }); $('#compartir-sala').textContent = 'Desafío enviado'; return; }
    await navigator.clipboard.writeText(texto);
    $('#compartir-sala').textContent = 'Desafío copiado';
  } catch {
    const campo = $('#enlace-sala');
    campo.value = url.href;
    campo.hidden = false;
    campo.select();
  }
};

function listarSala(jugadores) {
  const estados = { esperando: 'En la sala', descargando: 'Descargando recursos', preparando: 'Preparando arena', error: 'Puede reintentar la descarga', listo: 'Listo' };
  const filas = jugadores.map((j) => {
    const prefijo = red.sala?.bandos ? BANDOS[j.lado].nombre + ' · ' : red.sala?.equipos ? 'Equipo ' + j.lado + ' · ' : '';
    const titulo = `${prefijo}${j.nombre} · ${ARMAS[j.armaPrincipal]?.nombre ?? 'M4A1'}`;
    const estado = j.conectado === false ? 'Reconectando' : estados[j.cargaEstado] ?? (j.listo ? 'Listo' : 'En la sala');
    return [titulo, `${estado} · ${j.control === 'tactil' ? 'Celular' : 'PC'}`];
  });
  for (const lista of [$('#jugadores-sala'), $('#carga-jugadores')]) {
    if (lista.children.length === filas.length && filas.every(([a, b], i) => lista.children[i].textContent === a + b)) continue;
    lista.replaceChildren(...filas.map(([titulo, estado]) => {
      const fila = document.createElement('li'), nombre = document.createElement('strong'), detalle = document.createElement('small');
      nombre.textContent = titulo; detalle.textContent = estado;
      fila.append(nombre, detalle);
      return fila;
    }));
  }
}

let reintentoArma = false; // al unirse a una sala con otra arma, se cambia sola una vez
function solicitarSala(unirse, reintento = false) {
  reintentoArma = reintento;
  const alias = $('#alias');
  const nombre = alias.value.trim() || cuentaActual()?.cuenta.perfil.alias || 'Invitado';
  const codigo = $('#codigo').value.trim().toUpperCase();
  if (unirse && !/^[A-Z2-9]{5}$/.test(codigo)) {
    $('#codigo').focus();
    $('#error-sala').textContent = 'Ingresa el código de cinco caracteres.';
    return;
  }
  audio.iniciar();
  liberarJuego();
  opciones.alias = nombre;
  guardar();
  $('#error-sala').textContent = '';
  $('#estado-sala').textContent = 'Conectando…';
  listarSala([]);
  salaActiva = true;
  mostrarSala();
  const jugador = { nombre, personaje: opciones.personaje, arma: opciones.arma, control: usaTactil() ? 'tactil' : 'pc', sesion: tokenCuenta() };
  if (unirse) red.unir(codigo, jugador);
  else red.crear({ ...jugador, mapa: mapaDeSala(salaEnEquipos()), apuesta: apuestaPedida,
    equipos: salaEnEquipos(), aparicionesCercanas: !salaEnEquipos() && $('#apariciones-cercanas').checked });
}

// Quien crea una sala con apuesta confirma el desglose antes de crearla (una vez por duelo completo).
let apuestaPedida = null;
function crearSalaConApuesta() {
  const v = salaEnEquipos() ? '' : $('#monto-apuesta').value.trim();
  apuestaPedida = null;
  if (!v) return solicitarSala(false);
  const d = desglose(Number(v));
  if (!d) { $('#error-sala').textContent = 'La apuesta debe ser un entero entre $100 y $20.000.'; return; }
  if (!cuentaActual()) { $('#error-sala').textContent = 'Para apostar necesitas ingresar con tu cuenta.'; return; }
  if (cuentaActual().billetera.disponible < d.aporte) { $('#error-sala').textContent = `Saldo disponible insuficiente (${clp(cuentaActual().billetera.disponible)}).`; return; }
  mostrarConfirmacion(d, (acepto) => {
    if (!acepto) return;
    apuestaPedida = d.aporte;
    solicitarSala(false);
  });
}

let respuestaApuesta = null;
function mostrarConfirmacion(d, responder) {
  $('#ca-aporte').textContent = clp(d.aporte);
  $('#ca-rival').textContent = clp(d.aporte);
  $('#ca-pozo').textContent = clp(d.pozo);
  $('#ca-comision').textContent = clp(d.comision);
  $('#ca-pago').textContent = clp(d.pago);
  $('#ca-regla').textContent = REGLA_REDONDEO;
  respuestaApuesta = responder;
  $('#confirmar-apuesta').hidden = false;
}
for (const [id, acepto] of [['ca-aceptar', true], ['ca-rechazar', false]]) {
  $(`#${id}`).onclick = () => {
    $('#confirmar-apuesta').hidden = true;
    const r = respuestaApuesta;
    respuestaApuesta = null;
    r?.(acepto);
  };
}

// El que se une ve el desglose al entrar y confirma (o sale de la sala sin cobro).
let apuestaRespondida = false;
function revisarApuesta() {
  const a = red.sala?.apuesta;
  if (!a || a.estado !== 'pendiente' || red.sala.lado !== 'B' || apuestaRespondida || respuestaApuesta) return;
  mostrarConfirmacion(a, (acepto) => {
    apuestaRespondida = true;
    red.confirmarApuesta(acepto, a.aporte);
    $('#estado-sala').textContent = acepto ? 'Reservando los aportes…' : 'Saliendo sin apostar…';
  });
}

// Medallas al terminar un duelo competitivo: las cinco del rango y qué cambió.
function pintarRangoFinal(l) {
  const caja = $('#fin-rango'), r = l?.rango;
  caja.hidden = !(l?.competitivo && l.puntaje && Number.isInteger(r?.medallas));
  if (caja.hidden || caja.dataset.duelo === l.duelo) return; // el historial vuelve a pintar: la animación, una sola vez
  caja.dataset.duelo = l.duelo;
  if (r.calibrando) {
    const total = HABILIDAD.partidasCalibracion;
    caja.classList.remove('sube');
    caja.innerHTML = `${htmlMedalla(r.id)}<div><b>Partida ${r.jugadas} de ${total}</b><progress class="calibracion" max="${total}" value="${r.jugadas}"></progress><small>${textoCalibracion(r)}</small></div>`;
    return;
  }
  const antes = l.rangoAntes, cambio = antes && !antes.calibrando ? medallasTotales(r) - medallasTotales(antes) : 0;
  const n = Math.abs(cambio), medallas = `${n} medalla${n === 1 ? '' : 's'}`;
  const titulo = antes?.calibrando ? `Tu rango es ${r.nombre}`
    : antes && antes.id !== r.id ? (cambio > 0 ? `¡Subiste a ${r.nombre}!` : `Bajaste a ${r.nombre}`)
      : cambio > 0 ? `¡Ganaste ${medallas}!` : cambio < 0 ? `Perdiste ${medallas}` : `${r.nombre} · ${cuentaMedallas(r)}`;
  caja.classList.toggle('sube', cambio > 0 || !!antes?.calibrando);
  // Al subir se celebran las cinco medallas que se acaban de completar, no las vacías del rango nuevo.
  const subio = antes && !antes.calibrando && antes.id !== r.id && cambio > 0;
  caja.innerHTML = `${htmlMedalla(r.id)}<div><b></b>${subio ? htmlMedallas(antes.id, 5) : htmlMedallas(r.id, r.medallas)}<small></small></div>`;
  caja.querySelector('b').textContent = titulo;
  caja.querySelector('small').textContent = (subio ? `Completaste las cinco medallas de ${antes.nombre}. ` : '') + textoSiguiente(r);
}

let liquidacion = null;
function pintarLiquidacion() {
  pintarRangoFinal(liquidacion);
  const p = $('#fin-cuenta');
  const l = liquidacion;
  const reportar = $('#reportar-rival');
  reportar.hidden = !l?.duelo;
  if (reportar.dataset.duelo !== l?.duelo) { reportar.dataset.duelo = l?.duelo ?? ''; reportar.disabled = false; reportar.textContent = 'Reportar juego sospechoso'; }
  reportar.onclick = async () => {
    const motivo = prompt('¿Qué viste? (por ejemplo: apuntaba a través de paredes, giros imposibles)');
    if (!motivo) return;
    reportar.disabled = true;
    try { await api('reporte', { duelo: l.duelo, motivo }); reportar.textContent = 'Reporte enviado: lo revisamos con la repetición'; }
    catch (e) { reportar.textContent = e.message === 'ya_reportado' ? 'Ya reportaste este duelo' : textoError(e.message); }
  };
  if (!l) { p.hidden = true; return; }
  const partes = [];
  if (l.puntaje && l.competitivo) {
    const cambio = l.puntaje.despues - l.puntaje.antes;
    partes.push(`Puntaje ${l.puntaje.antes} → ${l.puntaje.despues} (${cambio >= 0 ? '+' : ''}${cambio}) · ${l.rango.nombre}`);
  }
  else if (l.rango) partes.push(`Rango: ${l.rango.nombre}${l.competitivo ? '' : ' (duelo privado: no cambia el puntaje)'}`);
  if (l.apuesta) {
    partes.push(l.apuesta.estado === 'pagada'
      ? (l.apuesta.gane ? `Ganaste ${clp(l.apuesta.pago)} (pozo ${clp(l.apuesta.pozo)} − comisión ${clp(l.apuesta.comision)})` : `Perdiste tu aporte de ${clp(l.apuesta.aporte)}`)
      : `Sin ganador: tu aporte de ${clp(l.apuesta.aporte)} volvió a tu billetera sin comisión`);
  }
  partes.push(`Disponible: ${clp(l.saldo.disponible)}`);
  const premio = textoPremio(l.premio);
  if (premio) partes.push(premio);
  // Rivalidad: historial entre las dos cuentas (se completa cuando llega).
  if (l.rival && !l.historial) {
    api(`rivalidad?alias=${encodeURIComponent(l.rival)}`).then((r) => {
      if (liquidacion !== l) return;
      l.historial = `Historial contra ${r.rival}: ${r.victorias}–${r.derrotas}${r.empates ? ` (${r.empates} sin ganador)` : ''}`;
      pintarLiquidacion();
    }).catch(() => {});
  }
  if (l.historial) partes.push(l.historial);
  p.textContent = partes.join(' · ');
  p.hidden = false;
}

async function medirLatencia() {
  try {
    const t0 = performance.now();
    await fetch(urlServidor('/salud'), { cache: 'no-store' });
    return Math.round(performance.now() - t0);
  } catch { return null; }
}

async function buscarCompetitiva() {
  const alias = $('#alias');
  const nombre = alias.value.trim() || cuentaActual()?.cuenta.perfil.alias || 'Invitado';
  audio.iniciar();
  liberarJuego();
  opciones.alias = nombre;
  opciones.cruzado = $('#juego-cruzado').checked;
  guardar();
  $('#error-sala').textContent = '';
  listarSala([]);
  salaActiva = true;
  mostrarSala();
  $('#estado-sala').textContent = 'Midiendo tu conexión…';
  const latencia = await medirLatencia();
  if (!salaActiva) return;
  $('#estado-sala').textContent = 'Buscando rival con habilidad, conexión y controles parecidos…';
  red.buscar({ nombre, personaje: opciones.personaje, arma: opciones.arma, control: usaTactil() ? 'tactil' : 'pc', cruzado: opciones.cruzado, latencia, sesion: tokenCuenta(), region: regionDe(Intl.DateTimeFormat().resolvedOptions().timeZone) });
}

async function entrarDuelo() {
  if (inicioEnLinea) return;
  const estado = ultimoEstado;
  const propio = estado?.jugadores.find((j) => j.id === red.sala?.id);
  const rival = estado?.jugadores.find(j => j.lado !== propio?.lado);
  if (estado?.eligiendo || (estado?.equipos && estado.jugadores.length < estado.cupo)) return;
  if (!propio || !rival || red.sala?.apuesta?.estado === 'pendiente') return;
  cerrarAmigos();
  const mapa = MAPAS[red.sala.mapa] ?? MAPAS.patio_ferroviario;
  const arma = propio.armaPrincipal ?? red.sala.arma;
  enColaCompetitiva = false;
  entrenandoCola = false;
  const inicio = (inicioEnLinea = { rival: rival.id });
  liberarJuego();
  $('#fin').hidden = true;
  const carga = abrirCarga(mapa, arma, estado.equipos ? (estado.jugadores.length === 3 ? 'Duelo 2 vs 1' : 'Duelo 2 vs 2') : 'Duelo 1 vs 1', entrarDuelo);
  carga.armas = estado.jugadores.map(j => j.armaPrincipal).filter(Boolean);
  carga.rival = rival.id;
  listarSala(estado.jugadores);
  $('#carga-jugadores').hidden = false;
  red.informarCarga(rival.id, 'descargando');
  const tactil = propio.control === 'tactil';
  try {
    const modulo = await prepararModo(carga, () => import('./juegoEnLinea.js'), mapa, estado.jugadores.map(j => j.personaje), arma, tactil);
    if (!modulo || inicio !== inicioEnLinea || !salaActiva) return;
    montarEntrada(tactil, true);
    const partida = new modulo.JuegoEnLinea({
      ...configuracionJuego(tactil), red,
      alReiniciarDuelo: () => {
        liquidacion = null;
        $('#fin').hidden = true;
        $('#estado-revancha').hidden = true;
        mostrarRepeticion(null);
        actualizarEntradaOnline();
      },
    });
    juego = partida;
    partida.rivalDeCarga = rival.id;
    // La hora sale del código de la sala: los dos jugadores ven la misma luz.
    partida.iniciar({ mapa, personaje: propio.personaje, personajeRival: rival.personaje, lado: propio.lado, id: propio.id, estado: ultimoEstado,
      hora: horaDeCodigo(red.sala?.codigo ?? mapa) });
    actualizarEntradaOnline();
    partida.recibirEventos(eventosPendientes);
    eventosPendientes = [];
    if (juego !== partida || inicio !== inicioEnLinea) return;
    partida.cargaTerminada = true;
    if (ultimoEstado.fase === 'espera') {
      $('#carga-progreso').value = $('#carga-progreso').max;
      $('#carga-estado').textContent = estado.equipos ? 'Arena lista. Esperando a los demás…' : 'Arena lista. Esperando al rival…';
      confirmarCarga(partida, ultimoEstado);
    } else iniciarVistaJuego();
  } catch (e) {
    console.error(e);
    if (inicio === inicioEnLinea) liberarJuego();
    errorCarga(carga);
  } finally {
    if (inicio === inicioEnLinea) inicioEnLinea = null;
  }
}

function volverAlMenu() {
  voz.cerrar();
  if (salaActiva) red.salir();
  salaActiva = false;
  enColaCompetitiva = false;
  entrenandoCola = false;
  inicioEnLinea = null;
  cerrarCarga();
  ultimoEstado = null;
  eventosPendientes = [];
  liquidacion = null;
  apuestaRespondida = false;
  apuestaPedida = null;
  respuestaApuesta = null;
  liberarJuego();
  if (document.pointerLockElement === lienzo) document.exitPointerLock();
  for (const id of ['sala', 'fin', 'opciones-duelo', 'capturar-puntero', 'confirmar-apuesta']) $(`#${id}`).hidden = true;
  pintarEscuadra();
  $('#fin-cuenta').hidden = true;
  $('#fin-rango').hidden = true;
  $('#fin-estadisticas').hidden = true;
  mostrarRepeticion(null);
  void refrescarCuenta();
  $('#jugar').textContent = 'Jugar práctica';
  $('#menu').hidden = false;
  elegirModo(modo);
}

$('#jugar').onclick = () => empezar();
// Editor de mapas (se carga al abrirlo). Un enlace ?editor=… abre el mapa compartido.
async function abrirEditorMapas(codigo) {
  const { abrirEditor } = await import('./editor.js');
  abrirEditor({ codigo, alJugar: (mapa) => empezar(null, mapa) });
}
$('#abrir-editor').onclick = () => abrirEditorMapas();
if (params.get('editor')) abrirEditorMapas(params.get('editor'));
$('#continuar').onclick = reanudar;
$('#revancha').onclick = () => {
  if (!juego) return;
  if (enLinea()) {
    if (!red.conectado) {
      $('#estado-revancha').textContent = 'Recuperando la conexión…';
      $('#estado-revancha').hidden = false;
      return;
    }
    juego.revancha($('#cambiar-mapa').checked);
    $('#cambiar-mapa').disabled = true;
    $('#revancha').disabled = true;
    $('#estado-revancha').textContent = red.sala?.equipos ? 'Esperando al resto del equipo y los rivales…' : 'Esperando al rival…';
    $('#estado-revancha').hidden = false;
  } else {
    $('#fin').hidden = true;
    juego.revancha();
    if (!usaTactil()) bloquearPuntero(lienzo);
  }
};
for (const id of ['salir', 'cancelar-sala', 'abandonar-duelo', 'cancelar-carga']) {
  $(`#${id}`).onclick = () => { if (entrenandoCola) regresarCola(); else volverAlMenu(); };
}
$('#reintentar-carga').onclick = () => cargaActual?.reintentar();
for (const id of ['cerrar-panel', 'inicio-domo']) $(`#${id}`).onclick = mostrarPortada;
$('#ver-intro').onclick = () => abrirIntro(true);
$('#omitir-intro').onclick = cerrarIntro;
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('#intro-2030').hidden) cerrarIntro();
});
$('#continuar-duelo').onclick = () => {
  $('#opciones-duelo').hidden = true;
  if (enLinea() && !juego.movil) bloquearPuntero(lienzo);
  actualizarEntradaOnline();
};
$('#capturar-puntero').onclick = () => { audio.iniciar(); bloquearPuntero(lienzo); };
document.addEventListener('pointerlockchange', actualizarEntradaOnline);
for (const b of document.querySelectorAll('[data-modo]')) b.onclick = () => elegirModo(b.dataset.modo);
for (const b of document.querySelectorAll('[data-abrir]')) {
  b.onclick = () => {
    if (b.dataset.abrir === 'competitiva' || b.dataset.abrir === 'linea') void prepararMicrofono();
    elegirModo(b.dataset.abrir);
  };
}
// "Cambiar arma" de la portada: abre el competitivo con el equipamiento desplegado y lleva a las armas.
$('#cambiar-arma-portada').onclick = () => {
  void prepararMicrofono();
  elegirModo('competitiva');
  $('#selector-partida').open = true;
  requestAnimationFrame(() => $('#armas').scrollIntoView({ block: 'center' }));
};
$('#alias').value = opciones.alias ?? '';
$('#crear-sala').onclick = crearSalaConApuesta;
$('#buscar-rival').onclick = buscarCompetitiva;
// Portada: un toque busca rival competitivo con el personaje y el arma guardados (sin pasar por el panel).
$('#buscar-rapido').onclick = () => {
  void prepararMicrofono();
  elegirModo('competitiva');
  void buscarCompetitiva();
};
function pintarBuscarRapido() {
  $('#buscar-rapido-detalle').textContent = `Competitivo · ${PERFILES[opciones.personaje].nombre} con ${ARMAS[opciones.arma].nombre}`;
}
pintarBuscarRapido();
// Cuántos buscan y juegan ahora: se consulta mientras la portada está a la vista.
async function pintarActividad() {
  if ($('#menu').hidden || $('#portada-domo').hidden || document.hidden) return;
  pintarBuscarRapido();
  try {
    const r = await fetch(urlServidor('/api/actividad'), { cache: 'no-store' });
    if (!r.ok) throw new Error();
    const { buscando = 0, jugando = 0 } = await r.json();
    const caja = $('#actividad-portada');
    caja.querySelector('span').textContent = buscando || jugando
      ? `${buscando} buscando rival · ${jugando} jugando ahora`
      : '';
    caja.hidden = !buscando && !jugando;
  } catch { $('#actividad-portada').hidden = true; }
}
void pintarActividad();
setInterval(pintarActividad, 10000);
$('#entrenar-en-cola').onclick = () => {
  if (!enColaCompetitiva) return;
  entrenandoCola = true;
  void entrenar('retroceso');
};
$('#juego-cruzado').checked = !!opciones.cruzado;
conectarCuenta();
conectarProgreso();
// Amigos: se puede invitar a la sala privada propia mientras espera rival; una invitación recibida entra a esa sala.
const salaParaInvitar = () => (salaActiva && red.sala && !red.sala.publica && !red.sala.torneo && !enLinea()
  && !(ultimoEstado && ultimoEstado.jugadores?.length >= (ultimoEstado.cupo ?? 2)) ? red.sala.codigo : null);
conectarAmigos({
  formato: () => (opciones.equipos ? 2 : 1),
  sonar(tipo) { if (audio.ctx) audio.social(tipo); else sonidosPendientes.add(tipo); },
  salaParaInvitar,
  verPerfil: (alias) => abrirProgreso('perfil', alias),
  // Sala de espera del menú de amigos: quién está en la sala privada propia.
  sala: () => (!salaActiva || !red.sala || red.sala.publica || red.sala.torneo || enLinea() ? null : {
    codigo: red.sala.codigo, equipos: !!red.sala.equipos, cupo: ultimoEstado?.cupo ?? (red.sala.equipos ? 4 : 2), yo: red.sala.id,
    jugadores: (ultimoEstado?.jugadores ?? []).map(({ id, nombre, lado }) => ({ id, nombre, lado })),
  }),
  crearSala(equipos) {
    if (enLinea() || cargaActual || (juego && !juego.pausado)) return 'Termina tu partida para crear una sala.';
    if (salaActiva) return 'Ya estás en una sala o buscando partida.';
    $('#pantalla-progreso').hidden = true;
    elegirModo('linea');
    recordarFormato(equipos);
    apuestaPedida = null;
    solicitarSala(false);
    return null;
  },
  aviso: avisoBreve,
  salirSala: () => volverAlMenu(),
  compartirSala: () => $('#compartir-sala').onclick(),
  unirse: ({ codigo }) => {
    if (enLinea() || cargaActual || (juego && !juego.pausado)) return 'Termina tu partida para unirte (la invitación dura 2 minutos).';
    // Solo en su propia sala de espera: la deja y entra a la del amigo.
    if (salaActiva && salaParaInvitar() && ultimoEstado?.jugadores.length === 1) volverAlMenu();
    if (salaActiva) return 'Sal de la sala en la que estás para unirte.';
    $('#pantalla-progreso').hidden = true;
    elegirModo('linea');
    $('#codigo').value = codigo;
    solicitarSala(true);
    return null;
  },
});
conectarRankingRegional();
conectarInicio({
  abrirProgreso: (destino) => abrirProgreso(destino),
  abrirAmigos: () => abrirAmigos(),
  abrirCuenta: () => $('#abrir-cuenta').click(),
});
conectarInstalable({ aviso: avisoBreve });
conectarActualizaciones({
  aviso: avisoBreve,
  libre: () => (!$('#menu').hidden || !$('#pantalla-cuenta').hidden) && !document.body.classList.contains('en-partida')
    && !salaActiva && !enColaCompetitiva && $('#carga-duelo').hidden && $('#intro-2030').hidden && !$('#editor-mapas'),
});
// Cartel del evento: abre sus misiones (con cuenta) o deja elegida la Calle Volcada para practicar.
conectarCartelEvento($('#cartel-evento'), () => {
  const ev = eventoVigente();
  if (!ev) return;
  if (MAPAS[ev.mapa]?.habilitado) { opciones.mapa = ev.mapa; guardar(); marcar(); }
  if (cuentaActual()) abrirProgreso('evento');
  else elegirModo('practica');
});
$('#guardar-video').onclick = () => guardarClip($('#estado-video'));
$('#jugar-tutorial').onclick = () => empezar('tutorial');
alCambiarCuenta(() => { $('#jugar-tutorial').hidden = tutorialHecho(); });
alCambiarCuenta((c) => { if (c && !$('#alias').value) $('#alias').value = c.cuenta.perfil.alias; pintarRango(); });
$('#entrada-sala').onsubmit = (e) => { e.preventDefault(); if (modo === 'competitiva') buscarCompetitiva(); else solicitarSala(true); };

red.addEventListener('sala', () => {
  enColaCompetitiva = false;
  if (red.sala?.torneo) { modo = 'torneos'; $('#codigo-torneo').value = red.sala.torneo.codigo; }
  if (salaActiva && !enLinea()) { if (!entrenandoCola) mostrarSala(); revisarApuesta(); }
  pintarEscuadra();
});
red.addEventListener('apuesta', ({ detail: a }) => {
  if (!salaActiva || enLinea()) return;
  if (a.estado === 'reservada') {
    $('#estado-sala').textContent = `Apuesta reservada: ${clp(a.aporte)} cada uno · pozo ${clp(a.pozo)}`;
    void entrarDuelo();
  }
});
red.addEventListener('liquidacion', ({ detail }) => {
  liquidacion = detail;
  if (!$('#fin').hidden) pintarLiquidacion();
  void refrescarCuenta();
});
red.addEventListener('cola', ({ detail }) => {
  if (!salaActiva) return;
  enColaCompetitiva = true;
  if (typeof detail?.cruzado === 'boolean') opciones.cruzado = detail.cruzado;
  $('#entrenar-en-cola').hidden = false;
  $('#estado-sala').textContent = `Buscando · ${ARMAS[opciones.arma].nombre} · ${usaTactil() ? 'Táctil' : 'PC'}${opciones.cruzado ? ' · cruzado' : ''}`;
});
// Cuenta atrás mientras se busca a alguien del mismo rango; después, cuánto lleva ampliando a otros rangos.
// Si nadie de tu tipo de control busca y ya pasó ese tiempo, se ofrece el juego cruzado sin salir de la cola.
const reloj = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const TEXTO_BUSQUEDA = { rango: 'Buscando a alguien de tu rango', cercanos: 'Ampliando la búsqueda a rangos cercanos', todos: 'Buscando en todos los rangos' };
red.addEventListener('cola_info', ({ detail: c }) => {
  if (!salaActiva || !enColaCompetitiva) return;
  const etapa = etapaDeBusqueda(c.segundos), espera = EMPAREJAMIENTO.esperaRango;
  $('#info-cola').hidden = false;
  $('#info-cola b').textContent = reloj(etapa === 'rango' ? espera - c.segundos : c.segundos);
  $('#info-cola span').textContent = TEXTO_BUSQUEDA[etapa] + (c.cruzado ? ' · aceptas juego cruzado' : '');
  $('#info-cola').style.setProperty('--avance', etapa === 'rango' ? c.segundos / espera : 1);
  $('#aceptar-cruzado').hidden = !c.ofrecerCruzado;
});
$('#aceptar-cruzado').onclick = () => {
  if (!red.cruzado(true)) return;
  opciones.cruzado = true;
  $('#juego-cruzado').checked = true;
  guardar();
  $('#aceptar-cruzado').hidden = true;
};
red.addEventListener('estado', ({ detail: estado }) => {
  if (!salaActiva) return;
  ultimoEstado = estado;
  const mapaCambiado = !!estado.mapa && !!MAPAS[estado.mapa] && !!red.sala && estado.mapa !== red.sala.mapa;
  if (mapaCambiado) red.sala.mapa = estado.mapa;
  if (mapaCambiado && !estado.eligiendo) {
    liquidacion = null;
    mostrarRepeticion(null);
    eventosPendientes = [];
    inicioEnLinea = null;
    liberarJuego();
    cerrarCarga();
    $('#fin').hidden = true;
  }
  const mio = estado.jugadores.find((j) => j.id === red.sala?.id);
  if (mio && red.sala && estado.eligiendo && estado.jugadores[0].id !== mio.id && !red.sala.publica && (mapaCambiado || mio.armaPrincipal !== red.sala.arma)) {
    avisoBreve(`${estado.jugadores[0].nombre} eligió ${MAPAS[estado.mapa]?.nombre} con ${ARMAS[mio.armaPrincipal]?.nombre}.`);
  }
  if (mio) Object.assign(red.sala, { arma: mio.armaPrincipal, lado: mio.lado, equipo: mio.lado, puesto: mio.puesto, bandos: estado.bandos }); // pudo cambiar de bando
  listarSala(estado.jugadores);
  if (estado.eligiendo && estado.jugadores.length === estado.cupo && entrenandoCola) regresarCola(); // llegó el rival: a elegir
  const cupo = estado.cupo ?? 2;
  const rival = estado.jugadores.length === cupo && !estado.eligiendo ? estado.jugadores.find(j => j.lado !== red.sala?.lado) : null;
  const par = estado.eligiendo ? null : estado.equipos ? estado.jugadores.find(j => j.lado === red.sala.lado && j.id !== red.sala.id) : rival;
  if (par && par.conectado !== false) voz.actualizar(red.sala, par.id);
  else if (estado.equipos && !par && estado.fase === 'espera') voz.cerrar();
  if (estado.fase === 'espera' && (inicioEnLinea || enLinea()) && (inicioEnLinea?.rival ?? juego.rivalDeCarga) !== rival?.id) {
    inicioEnLinea = null;
    cerrarCarga();
    liberarJuego();
    mostrarSala();
  }
  if (enLinea()) {
    juego.recibirEstado(estado);
    if (cargaActual) {
      if (estado.fase === 'espera') confirmarCarga(juego, estado);
      else iniciarVistaJuego();
    }
    const propio = estado.jugadores.find((j) => j.id === red.sala?.id);
    if (estado.fase === 'fin_duelo' && estado.jugadores.some(j => j.revancha)) {
      const votos = estado.jugadores.filter(j => j.revancha);
      $('#estado-revancha').hidden = false;
      $('#estado-revancha').textContent = `Revancha · ${votos.length}/${cupo} · Otro mapa · ${votos.filter(j => j.cambiarMapa).length} votos`;
      $('#cambiar-mapa').disabled = $('#revancha').disabled = !!propio?.revancha;
    }

    return;
  }
  const a = red.sala?.apuesta;
  const mensaje = estado.fase !== 'espera' ? 'Preparando el duelo…'
    : estado.equipos && estado.jugadores.length < cupo ? mensajeEquipos(estado.jugadores, cupo)
    : estado.jugadores.length < 2 ? `Esperando a otro jugador…${a ? ` (apuesta ${clp(a.aporte)} por jugador)` : ''}`
    : a && a.estado === 'pendiente' ? 'Esperando que ambos confirmen la apuesta…'
    : estado.eligiendo ? mensajeEleccion(estado) : 'Preparando el duelo…';
  if ($('#estado-sala').textContent !== mensaje) $('#estado-sala').textContent = mensaje;
  pintarIniciar(estado);
  pintarEquipo(estado);
  pintarEleccion(estado);
  pintarEscuadra();
  if (estado.jugadores.length === cupo && !estado.eligiendo && (!cargaActual || entrenandoCola)) void entrarDuelo();
});
red.addEventListener('eventos', ({ detail }) => {
  if (!salaActiva) return;
  if (enLinea()) juego.recibirEventos(detail);
  else eventosPendientes = [...eventosPendientes, ...detail].slice(-50);
});
red.addEventListener('conexion', ({ detail }) => {
  if (!salaActiva) return;
  if (enLinea()) juego.recibirConexion(detail);
  else if (detail.estado === 'reconectando') $('#estado-sala').textContent = 'Recuperando la conexión…';
});
red.addEventListener('error', ({ detail }) => {
  if (!salaActiva) return;
  volverAlMenu();
  avisarAmigos(detail.mensaje);
  $(modo === 'torneos' ? '#estado-torneo' : '#error-sala').textContent = detail.mensaje;
  // La sala usa otra arma: se elige esa para que baste con volver a unirse.
  // Un servidor desactualizado no conoce un arma nueva: se dice cuál, para no culpar a la elección.
  if (detail.motivo === 'arma_invalida' && esArma(opciones.arma)) {
    $('#error-sala').textContent = `El servidor de partidas todavía no tiene ${ARMAS[opciones.arma].nombre}: hay que actualizarlo. Mientras, elige otra arma.`;
  }
  if (detail.motivo === 'arma_distinta' && esArma(detail.arma)) {
    opciones.arma = detail.arma; guardar(); marcar();
    if (modo === 'linea' && !reintentoArma) {
      avisoBreve(`La sala usa ${ARMAS[detail.arma].nombre}: la elegimos por ti.`);
      solicitarSala(true, true);
      return;
    }
    $('#error-sala').textContent = `La sala usa ${ARMAS[detail.arma].nombre}: la elegimos por ti, vuelve a unirte.`;
  }
});
red.addEventListener('cierre', ({ detail }) => {
  if (!salaActiva) return;
  const jugado = enLinea();
  volverAlMenu();
  if (jugado) {
    $('#menu').hidden = true;
    finDuelo({ resultado: 'anulado', motivo: detail.mensaje });
  } else {
    $('#error-sala').textContent = detail.mensaje;
  }
});

// ----------------------------------------------------------------- minijuegos (modo gratuito)
const textoResultado = (tipo, r) => !r ? 'pendiente'
  : tipo === 'punteria' ? `${r.puntaje} pts (${r.aciertos}/30 dianas)`
  : r.completo ? `${r.tiempo.toFixed(2)} s` : `sin terminar (${r.puntos} puntos de control)`;

async function cargarClasificacion() {
  const lista = $('#tabla-minijuego');
  try {
    const t = await api(`clasificacion?tipo=${opciones.minijuego}`);
    lista.replaceChildren(...(t.tabla.length ? t.tabla : [null]).map((x, i) => {
      const li = document.createElement('li');
      li.textContent = x ? `${i + 1}. ${x.alias} · ${textoResultado(t.tipo, x.resultado)}` : 'Todavía no hay marcas con cuenta. ¡Sé el primero!';
      return li;
    }));
  } catch (e) {
    lista.replaceChildren(Object.assign(document.createElement('li'), { textContent: textoError(e.message) }));
  }
}

async function cargarSemanal() {
  const estado = $('#estado-semanal');
  try {
    const reto = await api('minijuego/semanal');
    estado.textContent = `${MINIJUEGOS[reto.tipo].nombre} · Hasta el ${new Date(reto.vence).toLocaleString('es-CL')}${reto.insignia ? ' · Insignia ganada' : ''}.`;
    $('#tabla-semanal').replaceChildren(...reto.tabla.map((x) => Object.assign(document.createElement('li'), {
      textContent: `${x.alias} · ${textoResultado(reto.tipo, x.resultado)}${x.insignia ? ' · Insignia' : ''}`,
    })));
  } catch (e) { estado.textContent = textoError(e.message); }
}

let sondeo = null;
async function pedirDesafio(ruta, cuerpo) {
  $('#error-minijuego').textContent = '';
  try {
    const d = await api(ruta, { ...cuerpo, alias: $('#alias').value.trim() || opciones.alias || 'Invitado' });
    await jugarMinijuego(d);
  } catch (e) { $('#error-minijuego').textContent = textoError(e.message); }
}

async function jugarMinijuego(desafio) {
  audio.iniciar();
  const tactil = usaTactil();
  liberarJuego();
  const mapa = MAPAS[desafio.mapa], personaje = opciones.personaje, arma = desafio.arma ?? 'm4a1';
  const tactico = Object.hasOwn(EJERCICIOS_ARENA, desafio.tipo);
  const carga = abrirCarga(mapa, arma, 'Entrenamiento', () => jugarMinijuego(desafio));
  try {
    const modulo = await prepararModo(carga, () => tactico ? import('./ejercicioArena.js') : import('./minijuego.js'), mapa, [], arma, tactil);
    if (!modulo) return;
    const ejercicio = { mapa, personaje, desafio, alTerminar: (r) => enviarMinijuego(desafio, r) };
    juego = new (tactico ? modulo.EjercicioArena : modulo.Minijuego)(configuracionJuego(tactil));
    if (tactico) juego.iniciarEjercicio(ejercicio);
    else juego.iniciarMinijuego(ejercicio);
    montarEntrada(tactil, false);
    iniciarVistaJuego();
    if (desafio.codigo) hud.aviso(`Desafío ${desafio.codigo}: compártelo con tu rival (mismo desafío para ambos)`, 6);
  } catch (e) { console.error(e); errorCarga(carga); }
}

async function enviarMinijuego(desafio, { local, registro }) {
  const partida = juego;
  const control = juego?.movil ? 'tactil' : 'pc';
  const arma = desafio.arma ?? 'm4a1';
  if (document.pointerLockElement === lienzo) document.exitPointerLock();
  const retroceso = desafio.tipo === 'retroceso';
  const tactico = EJERCICIOS_ARENA[desafio.tipo];
  $('#fin-titulo').textContent = tactico?.nombre ?? (retroceso ? `Control de ${ARMAS[arma].nombre}` : MINIJUEGOS[desafio.tipo].nombre);
  $('#fin-detalle').textContent = tactico ? `${local.completo ? 'Completado' : 'Tiempo agotado'} · ${local.tiempo} s · ${local.aciertos} impactos · ${local.exposicion} s de exposición · ${local.moviles} tiros en movimiento`
    : retroceso ? resumenAcademia('retroceso', local) : `Tu resultado: ${textoResultado(desafio.tipo, local)} · validando en el servidor…`;
  $('#revancha').hidden = true;
  $('#estado-revancha').hidden = true;
  $('#fin-cuenta').hidden = true;
  $('#fin-rango').hidden = true;
  $('#fin-estadisticas').hidden = true;
  $('#fin-resumen').hidden = true;
  mostrarRepeticion(null);
  $('#fin-academia').hidden = true;
  $('#seguir-academia').hidden = true;
  $('#fin').hidden = false;
  if (tactico) {
    registrarAcademia(control, desafio.tipo, local, arma);
    $('#seguir-academia').hidden = false;
    $('#seguir-academia').textContent = 'Repetir ejercicio';
    $('#seguir-academia').onclick = () => { volverAlMenu(); entrenar(desafio.tipo); };
    return;
  }
  if (retroceso) {
    const { mejora, anterior, guardado } = registrarAcademia(control, 'retroceso', local, arma);
    const sugerencia = sugerenciaAcademia(perfilAcademia(control, arma));
    $('#fin-academia').textContent = mejora ? 'Mejor marca personal.' : guardado && anterior ? `Marca anterior ${anterior.aciertos}/${anterior.disparos}.` : 'Completa el cargador para registrar tu marca.';
    $('#fin-academia').hidden = false;
    $('#seguir-academia').hidden = false;
    $('#seguir-academia').textContent = entrenandoCola ? 'Volver a la búsqueda' : 'Siguiente ejercicio';
    $('#seguir-academia').onclick = () => {
      if (entrenandoCola) regresarCola();
      else { volverAlMenu(); entrenar(guardado ? sugerencia.tipo : 'retroceso'); }
    };
    return;
  }
  if (!(registro.mira ?? registro.entradas).length) {
    $('#fin-detalle').textContent = 'Saliste antes de empezar: no hay resultado que validar.';
    return;
  }
  try {
    const r = await api('minijuego/resultado', { id: desafio.id, participante: desafio.participante, registro });
    if (partida !== juego) return;
    $('#fin-detalle').textContent = `Validado por el servidor: ${textoResultado(desafio.tipo, r.resultado)}${r.mejora ? ' · ¡nueva mejor marca en la clasificación!' : ''}${r.insignia ? ' · Insignia semanal' : ''}`;
    if (desafio.referencia) {
      const { anterior, guardado, mejora } = registrarAcademia(control, desafio.tipo, r.resultado, arma);
      const siguiente = sugerenciaAcademia(perfilAcademia(control, arma));
      $('#fin-academia').textContent = `${resumenAcademia(desafio.tipo, r.resultado, anterior)}. ${mejora ? 'Mejor marca personal. ' : ''}${guardado ? siguiente.texto : 'Completa la prueba para registrar tu marca.'}`;
      $('#fin-academia').hidden = false;
      $('#seguir-academia').hidden = false;
      $('#seguir-academia').textContent = 'Siguiente ejercicio';
      $('#seguir-academia').onclick = () => { volverAlMenu(); entrenar(guardado ? siguiente.tipo : desafio.tipo); };
    }
    const mostrar = (d) => {
      if (d.modo !== 'duelo') return true;
      const p = $('#fin-cuenta');
      p.hidden = false;
      p.textContent = d.participantes.map((x) => `${x.alias}: ${textoResultado(d.tipo, x.resultado)}`).join(' · ')
        + (d.listo ? ` · Ganador: ${d.ganador === 'empate' ? 'empate' : d.ganador}` : ` · Esperando al rival (código ${d.codigo})…`);
      return d.listo;
    };
    if (!mostrar(r.desafio)) {
      clearInterval(sondeo);
      sondeo = setInterval(async () => {
        if ($('#fin').hidden) { clearInterval(sondeo); return; }
        try { if (mostrar(await api(`minijuego/estado?id=${desafio.id}`))) clearInterval(sondeo); } catch { clearInterval(sondeo); }
      }, 2000);
    }
  } catch (e) {
    if (partida !== juego) return;
    $('#fin-detalle').textContent = `Resultado no validado: ${textoError(e.message)}`;
  }
}

$('#minijuego-solo').onclick = () => pedirDesafio('minijuego/desafio', { tipo: opciones.minijuego, modo: 'solo' });
$('#jugar-semanal').onclick = () => pedirDesafio('minijuego/semanal', {});
$('#academia-punteria').onclick = () => entrenar('punteria');
$('#academia-retroceso').onclick = () => entrenar('retroceso');
$('#academia-recorrido').onclick = () => entrenar('recorrido');
$('#academia-duelo').onclick = () => entrenar('practica');
for (const tipo of Object.keys(EJERCICIOS_ARENA)) $(`#academia-${tipo}`).onclick = () => entrenar(tipo);
$('#minijuego-crear').onclick = () => pedirDesafio('minijuego/desafio', { tipo: opciones.minijuego, modo: 'duelo' });
$('#minijuego-unir').onclick = () => {
  const codigo = $('#codigo-desafio').value.trim().toUpperCase();
  if (!/^[A-Z2-9]{5}$/.test(codigo)) { $('#error-minijuego').textContent = 'Ingresa el código de cinco caracteres.'; return; }
  pedirDesafio('minijuego/unir', { codigo });
};

// Antes de jugar hay que ingresar con la cuenta: así el alias, el rango y la billetera ya están cargados.
function arrancar() {
  if (jugandoSinConexion()) {
    elegirModo('practica');
    avisoBreve('Sin conexión: puedes practicar contra el bot. Las misiones y el rango no suman hasta que vuelvas a conectarte.');
    return;
  }
  // ?auto inicia directo (útil para pruebas y para abrir el prototipo desde un enlace).
  if (params.has('minijuego')) {
    opciones.minijuego = params.get('minijuego') === 'recorrido' ? 'recorrido' : 'punteria';
    elegirModo('minijuegos');
    pedirDesafio('minijuego/desafio', { tipo: opciones.minijuego, modo: 'solo' });
  } else if (/^[A-Z2-9]{5}$/.test(params.get('mirar')?.toUpperCase() ?? '')) {
    import('./espectador.js').then((m) => m.abrirEspectador(params.get('mirar').toUpperCase()));
  } else if (params.has('perfil')) {
    abrirProgreso('perfil', params.get('perfil'));
  } else if (params.has('auto')) {
    if (['A', 'B'].includes(params.get('lado'))) opciones.lado = params.get('lado');
    if (['reactivo', 'patrulla', 'quieto', 'libre'].includes(params.get('rival'))) opciones.rival = params.get('rival');
    empezar();
  } else {
    const invitacion = params.get('sala')?.toUpperCase();
    const tieneCodigo = /^[A-Z2-9]{5}$/.test(invitacion ?? '');
    salaActiva = true;
    if (!tieneCodigo && red.restaurar()) {
      elegirModo('linea');
      mostrarSala();
    } else {
      salaActiva = false;
      if (tieneCodigo || params.get('modo') === 'linea') elegirModo('linea');
      if (params.get('equipos') === '2' && modo === 'linea') formatoPrivado(true);
      if (tieneCodigo) $('#codigo').value = invitacion;
      const reto = params.get('reto');
      if (tieneCodigo && reto) avisoBreve(`${reto.slice(0, 16)} te invita a jugar ${params.get('equipos') === '2' ? '2 vs 2' : '1 vs 1'}. ¡Únete a la sala!`);
      const torneo = params.get('torneo')?.toUpperCase();
      if (!tieneCodigo && /^[0-9A-F]{8}$/.test(torneo ?? '')) { elegirModo('torneos'); actualizarTorneo(torneo); }
      if (!tieneCodigo && !params.has('modo') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        try { if (!localStorage.getItem('domo.intro2030')) abrirIntro(); } catch { /* almacenamiento opcional */ }
      }
    }
  }
}
exigirCuenta(arrancar);
