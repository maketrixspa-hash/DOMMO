// Menú de amigos: arriba la sala de espera (crearla, unirse con un código, ver quién está), y abajo los amigos y
// las solicitudes. «Invitar» funciona siempre: si no hay sala, la crea y manda la invitación. La página pregunta al servidor cada 5 s
// mientras está abierta; con eso también avisa que sigues conectado. Las invitaciones llegan como aviso.
import { api, cuentaActual, alCambiarCuenta, textoError } from './cuenta.js';
import { regionChile } from '../../shared/regiones.js';
import { ARMAS } from '../../shared/constantes.js';
import { MAPAS } from '../../shared/mapas/index.js';
import { htmlMedalla, htmlPerfil } from './insignias.js';

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const INTERVALO = 5_000;
const ESTADOS = {
  jugando: ['En un duelo', 'jugando'], en_sala: ['En una sala', 'sala'], buscando: ['Buscando rival', 'buscando'],
  conectado: ['Conectado', 'conectado'], desconectado: ['Desconectado', 'desconectado'],
};
const TEXTOS = {
  perfil_inexistente: 'No existe ese alias.', eres_tu: 'Ese alias es el tuyo.', ya_son_amigos: 'Ya son amigos.',
  solicitud_enviada: 'Ya le enviaste una solicitud.', amigos_lleno: 'La lista de amigos está llena (100).',
  demasiadas_solicitudes: 'Hay demasiadas solicitudes pendientes.', sin_solicitud: 'Esa solicitud ya no existe.',
  no_son_amigos: 'Solo puedes invitar a tus amigos.', sala_no_invitable: 'Crea una sala privada y espera en ella para invitar.',
  invitacion_seguida: 'Espera unos segundos antes de invitar de nuevo.',
};
const error = (e) => TEXTOS[e.message] ?? textoError(e.message);

let datos = null;
let reloj = null;
let aliasActivo, revision = 0;
let opcionesConexion = null; // { sala(), salaParaInvitar(), crearSala(equipos) y unirse(invitacion) → texto de error o null, … }
let vista = 'amigos';
let formato = 1; // jugadores por bando de la sala que se crea desde aquí
let escuadraPintada = '';
const vistas = new Set(); // invitaciones ya avisadas

export function conectarAmigos(conexion) {
  opcionesConexion = conexion;
  $('#abrir-amigos').onclick = () => abrirAmigos();
  $('#cerrar-amigos').onclick = cerrarAmigos;
  for (const b of document.querySelectorAll('[data-vista-amigos]')) b.onclick = () => { vista = b.dataset.vistaAmigos; mensaje(''); pintar(); };
  for (const b of document.querySelectorAll('[data-formato-amigos]')) b.onclick = () => { formato = Number(b.dataset.formatoAmigos); pintarFormato(); };
  $('#crear-sala-amigos').onclick = () => { mensaje(opcionesConexion?.crearSala?.(formato === 2) ?? ''); };
  $('#form-codigo-amigos').onsubmit = (e) => {
    e.preventDefault();
    const codigo = $('#codigo-amigos').value.trim().toUpperCase();
    if (!/^[A-Z2-9]{5}$/.test(codigo)) { mensaje('Ingresa el código de cinco caracteres.'); $('#codigo-amigos').focus(); return; }
    mensaje(opcionesConexion?.unirse?.({ codigo }) ?? '');
  };
  $('#ir-sala-amigos').onclick = cerrarAmigos;
  $('#salir-sala-amigos').onclick = () => opcionesConexion?.salirSala?.();
  $('#copiar-sala-amigos').onclick = async () => { await opcionesConexion?.compartirSala?.(); mensaje('Invitación lista para pegar donde quieras.', true); };
  $('#form-amigo').onsubmit = async (e) => {
    e.preventDefault();
    const alias = new FormData(e.target).get('alias')?.toString().trim();
    if (!alias) return;
    await accion('amigos/pedir', { alias }, `Solicitud enviada a ${alias}.`);
    e.target.reset();
  };
  $('.menu-amigos').addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-accion]');
    if (!b) return;
    const alias = b.dataset.alias;
    switch (b.dataset.accion) {
      case 'aceptar': await accion('amigos/aceptar', { alias }, `Ahora eres amigo de ${alias}.`); break;
      case 'rechazar': await accion('amigos/quitar', { alias }, 'Solicitud rechazada.'); break;
      case 'cancelar': await accion('amigos/quitar', { alias }, 'Solicitud cancelada.'); break;
      case 'quitar':
        if (confirm(`¿Quitar a ${alias} de tus amigos?`)) await accion('amigos/quitar', { alias }, `${alias} ya no está en tu lista.`);
        break;
      case 'invitar': await invitar(alias, b); break;
      case 'unirse': unirse(datos?.invitaciones.find((i) => i.de === alias)); break;
      case 'perfil': cerrarAmigos(); opcionesConexion?.verPerfil?.(alias); break;
    }
  });
  alCambiarCuenta((c) => {
    $('#abrir-amigos').hidden = !c;
    if (c?.alias !== aliasActivo) { datos = null; vistas.clear(); aliasActivo = c?.alias; revision++; }
    if (c) { void actualizar(); arrancar(); } else { detener(); datos = null; pintarInsignia(); }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && cuentaActual()) void actualizar(); });
}

function arrancar() {
  if (reloj) return;
  reloj = setInterval(() => { if (!document.hidden && cuentaActual()) void actualizar(); }, INTERVALO);
}
function detener() { clearInterval(reloj); reloj = null; }

export function abrirAmigos() {
  $('#pantalla-amigos').hidden = false;
  mensaje('');
  vista = datos?.recibidas.length && !datos.invitaciones.length ? 'agregar' : 'amigos';
  pintarFormato();
  pintarEscuadra();
  pintar();
  void actualizar();
  $('#cerrar-amigos').focus({ preventScroll: true });
}
export function cerrarAmigos() { $('#pantalla-amigos').hidden = true; }

function recibirLista(lista) {
  const anterior = datos;
  datos = lista;
  const solicitud = lista.recibidas.some(alias => !anterior?.recibidas.includes(alias));
  const agregado = anterior && lista.amigos.some(a => !anterior.amigos.some(b => b.alias === a.alias));
  if (solicitud || agregado) opcionesConexion?.sonar?.('amistad');
  avisarInvitaciones();
}

async function actualizar() {
  const turno = ++revision;
  try {
    const lista = await api('amigos');
    if (turno !== revision) return;
    recibirLista(lista);
  } catch { return; }
  pintarInsignia();
  if (!$('#pantalla-amigos').hidden) { pintarEscuadra(); pintar(); }
}

async function accion(ruta, cuerpo, ok) {
  try {
    const cuenta = aliasActivo;
    const lista = await api(ruta, cuerpo);
    if (aliasActivo !== cuenta) return;
    revision++;
    recibirLista(lista);
    mensaje(ok, true);
    pintar();
    pintarInsignia();
  } catch (e) { mensaje(error(e)); }
}

async function invitar(alias, boton) {
  boton.disabled = true;
  let codigo = opcionesConexion?.salaParaInvitar?.();
  if (!codigo) {
    const problema = opcionesConexion?.crearSala?.(formato === 2);
    if (problema) { mensaje(problema); boton.disabled = false; return; }
    mensaje('Creando la sala…', true);
    for (let i = 0; i < 80 && !(codigo = opcionesConexion.salaParaInvitar()); i++) await new Promise((r) => setTimeout(r, 100));
    if (!codigo) { mensaje('No se pudo crear la sala. Intenta de nuevo.'); boton.disabled = false; return; }
  }
  try {
    const r = await api('amigos/invitar', { alias, codigo });
    opcionesConexion?.sonar?.('invitacion');
    invitados.set(alias, { codigo, hasta: Date.now() + 8_000 }); // el servidor no acepta otra antes de 8 s
    setTimeout(pintar, 8_100);
    pintar();
    mensaje(r.estado === 'desconectado' ? `Invitación enviada. ${alias} no está conectado: la verá si entra en los próximos 2 minutos.` : `Invitación enviada a ${alias}.`, true);
  } catch (e) { mensaje(error(e)); boton.disabled = false; }
}
const invitados = new Map(); // alias → última invitación enviada

function unirse(inv) {
  if (!inv) return;
  const problema = opcionesConexion?.unirse?.(inv);
  if (problema) { mensaje(problema); avisoInvitacion(inv, problema); return; }
  void api('amigos/descartar', { alias: inv.de }).catch(() => {});
  datos.invitaciones = datos.invitaciones.filter((i) => i !== inv);
  cerrarAmigos();
  document.querySelector(`.aviso-invitacion[data-de="${CSS.escape(inv.de)}"]`)?.remove();
}

// La sala rechazó la entrada (código que no existe, sala llena…): se dice aquí si el menú de amigos está abierto.
export function avisarAmigos(texto) { if (!$('#pantalla-amigos').hidden) mensaje(texto); }

function pintarFormato() {
  for (const b of document.querySelectorAll('[data-formato-amigos]')) b.setAttribute('aria-pressed', String(Number(b.dataset.formatoAmigos) === formato));
  $('#crear-sala-amigos').textContent = `Crear sala ${formato} vs ${formato}`;
}

// Sala de espera: un puesto por jugador, con los libres a la vista. La sala avisa cada cambio; solo se redibuja si cambió algo.
export function pintarEscuadra() {
  if ($('#pantalla-amigos').hidden) return;
  const sala = opcionesConexion?.sala?.() ?? null;
  if (sala && sala.jugadores.length >= sala.cupo) { cerrarAmigos(); return; } // completa: a elegir bando y personaje
  const clave = JSON.stringify([sala, datos?.amigos.map((a) => [a.alias, a.imagen])]);
  if (clave === escuadraPintada) return;
  const cambioSala = Boolean(sala) !== !$('#escuadra-con-sala').hidden;
  escuadraPintada = clave;
  $('#escuadra-sin-sala').hidden = Boolean(sala);
  $('#escuadra-con-sala').hidden = !sala;
  $('#escuadra-titulo').innerHTML = sala ? `Sala de espera · ${sala.equipos ? '2 vs 2' : '1 vs 1'} · <span class="codigo-escuadra">${esc(sala.codigo)}</span>` : 'Sala de espera';
  if (sala) {
    const mio = cuentaActual()?.cuenta?.perfil;
    const puestos = Array.from({ length: sala.cupo }, (_, i) => sala.jugadores[i] ?? null);
    $('#escuadra-puestos').innerHTML = puestos.map((j) => {
      if (!j) return '<li class="libre"><span class="hueco" aria-hidden="true">+</span><b>Libre</b></li>';
      const yo = j.id === sala.yo;
      return `<li>${htmlPerfil(j.nombre, yo ? mio?.imagen : datos?.amigos.find((a) => a.alias === j.nombre)?.imagen)}<b>${yo ? 'Tú' : esc(j.nombre)}</b></li>`;
    }).join('');
  }
  if (cambioSala || sala) pintar();
}

function mensaje(texto, bien = false) {
  const m = $('#mensaje-amigos');
  m.textContent = texto;
  m.classList.toggle('bien', bien);
}

// Número en el botón "Amigos": solicitudes por responder + invitaciones vigentes.
function pintarInsignia() {
  const n = (datos?.recibidas.length ?? 0) + (datos?.invitaciones.length ?? 0);
  const conectados = datos?.amigos.filter((a) => a.estado !== 'desconectado').length ?? 0;
  const b = $('#abrir-amigos');
  b.innerHTML = `<svg aria-hidden="true"><use href="#ico-amigos"/></svg><span class="texto-riel">Amigos${conectados ? ` <small>${conectados} en línea</small>` : ''}</span>${n ? ` <b class="insignia-amigos">${n}</b>` : ''}`;
  b.setAttribute('aria-label', `Amigos${conectados ? `, ${conectados} en línea` : ''}${n ? `, ${n} pendientes` : ''}`);
  // El riel de amigos del inicio usa la misma lista.
  document.dispatchEvent(new CustomEvent('domo:amigos', { detail: datos }));
}

function avisarInvitaciones() {
  for (const inv of datos?.invitaciones ?? []) {
    const clave = `${inv.de}:${inv.codigo}:${inv.creada}`;
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    opcionesConexion?.sonar?.('invitacion');
    avisoInvitacion(inv);
  }
}

// Aviso que se queda hasta que lo responden (o vence la invitación).
function avisoInvitacion(inv, nota = '') {
  document.querySelector(`.aviso-invitacion[data-de="${CSS.escape(inv.de)}"]`)?.remove();
  const caja = document.createElement('div');
  caja.className = 'aviso-invitacion';
  caja.dataset.de = inv.de;
  caja.setAttribute('role', 'alert');
  caja.innerHTML = `<p><b>${esc(inv.de)}</b> te invita a su sala ${inv.equipos ? '2 vs 2' : '1 vs 1'} · ${esc(MAPAS[inv.mapa]?.nombre ?? '')} · ${esc(ARMAS[inv.arma]?.nombre ?? '')}</p>
    ${nota ? `<p class="nota">${esc(nota)}</p>` : ''}
    <div class="acciones"><button type="button" class="primario" data-si>Unirme</button><button type="button" data-no>Ahora no</button></div>`;
  caja.querySelector('[data-si]').onclick = () => { caja.remove(); unirse(inv); };
  caja.querySelector('[data-no]').onclick = () => { caja.remove(); void api('amigos/descartar', { alias: inv.de }).catch(() => {}); };
  document.body.append(caja);
  setTimeout(() => caja.remove(), Math.max(5000, 120_000 - (Date.now() - inv.creada)));
}

function pintar() {
  const caja = $('#contenido-amigos');
  const pendientes = datos?.recibidas.length ?? 0;
  for (const b of document.querySelectorAll('[data-vista-amigos]')) {
    const suya = b.dataset.vistaAmigos, n = suya === 'amigos' ? datos?.amigos.length ?? 0 : pendientes;
    b.setAttribute('aria-pressed', String(suya === vista));
    b.innerHTML = `${suya === 'amigos' ? 'Mis amigos' : 'Agregar y solicitudes'}${n ? ` <b class="${suya === 'agregar' ? 'insignia-amigos' : ''}">${n}</b>` : ''}`;
  }
  $('#form-amigo').hidden = vista !== 'agregar';
  $('#invitaciones-amigos').innerHTML = datos ? htmlInvitaciones() : '';
  if (!datos) { caja.innerHTML = '<p class="ayuda">Cargando…</p>'; return; }
  const enfocado = caja.contains(document.activeElement) ? document.activeElement.dataset : null; // la lista se redibuja cada 5 s
  caja.innerHTML = vista === 'agregar' ? htmlSolicitudes() : htmlLista();
  if (enfocado?.accion) caja.querySelector(`[data-accion="${enfocado.accion}"][data-alias="${CSS.escape(enfocado.alias)}"]`)?.focus({ preventScroll: true });
}

const fila = (alias, imagen, detalle, botones, clase = '') => `<li class="${clase}">${htmlPerfil(alias, imagen)}<span><b>${esc(alias)}</b><small>${detalle}</small></span>${botones}</li>`;
const boton = (accion, alias, texto, resto = '') => `<button type="button" data-accion="${accion}" data-alias="${esc(alias)}" ${resto}>${texto}</button>`;

function htmlInvitaciones() {
  if (!datos.invitaciones.length) return '';
  return `<h3>Te invitan a su sala</h3><ul class="lista-amigos">${datos.invitaciones.map((i) => fila(i.de, datos.amigos.find((a) => a.alias === i.de)?.imagen,
      `${i.equipos ? '2 vs 2' : '1 vs 1'} · ${esc(MAPAS[i.mapa]?.nombre ?? '')} · ${esc(ARMAS[i.arma]?.nombre ?? '')}`, boton('unirse', i.de, 'Unirme', 'class="primario"'), 'invitacion')).join('')}</ul>`;
}

function htmlLista() {
  const partes = [];
  if (!datos.amigos.length) partes.push('<p class="ayuda">Todavía no tienes amigos en DOMO. Toca «Agregar y solicitudes» y escribe su alias.</p>');
  else {
    const codigo = opcionesConexion?.salaParaInvitar?.();
    const adentro = opcionesConexion?.sala?.()?.jugadores.map((j) => j.nombre) ?? [];
    partes.push(`<ul class="lista-amigos">${datos.amigos.map((a) => {
      const [texto, clase] = ESTADOS[a.estado] ?? ESTADOS.desconectado;
      const inv = invitados.get(a.alias), recien = inv && inv.codigo === codigo && inv.hasta > Date.now();
      const region = regionChile(a.region)?.nombre;
      return fila(a.alias, a.imagen, `<i class="punto-estado ${clase}" aria-hidden="true"></i>${texto} · ${htmlMedalla(a.rango?.id)}${esc(a.rango?.nombre ?? '')}${region ? ` · ${esc(region)}` : ''}`,
        `${adentro.includes(a.alias) ? '<small class="en-tu-sala">En tu sala ✓</small>' : boton('invitar', a.alias, recien ? 'Invitado ✓' : 'Invitar', `${a.estado === 'desconectado' ? '' : 'class="primario"'} ${recien ? 'disabled' : ''}`)}
        ${boton('perfil', a.alias, 'Perfil')}${boton('quitar', a.alias, '✕', `class="quitar-amigo" aria-label="Quitar a ${esc(a.alias)}"`)}`, clase);
    }).join('')}</ul>`);
  }
  return partes.join('');
}

function htmlSolicitudes() {
  const foto = (a) => datos.imagenes?.[a];
  const partes = [];
  if (datos.recibidas.length) partes.push(`<h3>Quieren ser tus amigos</h3><ul class="lista-amigos">${datos.recibidas.map((a) =>
    fila(a, foto(a), 'Te envió una solicitud', boton('aceptar', a, 'Aceptar', 'class="primario"') + boton('rechazar', a, 'Rechazar'))).join('')}</ul>`);
  if (datos.enviadas.length) partes.push(`<h3>Solicitudes enviadas</h3><ul class="lista-amigos">${datos.enviadas.map((a) =>
    fila(a, foto(a), 'Esperando respuesta', boton('cancelar', a, 'Cancelar'))).join('')}</ul>`);
  return partes.join('') || '<p class="ayuda">Escribe el alias de tu amigo tal como aparece en su perfil. Cuando acepte, podrás invitarlo a tu sala.</p>';
}
