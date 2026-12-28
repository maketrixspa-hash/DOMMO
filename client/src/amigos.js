// Menú de amigos: arriba la sala de espera (crearla, unirse con un código, ver quién está), y abajo los amigos y
// las solicitudes. «Invitar» funciona siempre: si no hay sala, la crea y manda la invitación. La página pregunta al servidor cada 3 s
// mientras está abierta; con eso también avisa que sigues conectado. Las invitaciones llegan como aviso.
import { api, cuentaActual, alCambiarCuenta, textoError } from './cuenta.js';
import { regionChile } from '../../shared/regiones.js';
import { ARMAS } from '../../shared/constantes.js';
import { MAPAS } from '../../shared/mapas/index.js';
import { htmlMedalla, htmlPerfil } from './insignias.js';

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const INTERVALO = 3_000;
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
      case 'invitar': await invitar(alias, mensaje); break;
      case 'unirse': unirse(datos?.invitaciones.find((i) => i.de === alias)); break;
      case 'perfil': cerrarAmigos(); opcionesConexion?.verPerfil?.(alias); break;
    }
  });
  $('#abrir-lista-sala').onclick = () => { listaAbierta = !listaAbierta; pintarAmigosSala(); };
  $('#amigos-sala').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mas]');
    if (b) void invitar(b.dataset.mas, (texto, bien) => { if (!bien) opcionesConexion?.aviso?.(texto); });
    else if (e.target.closest('[data-ver-amigos]')) { listaAbierta = false; pintarAmigosSala(); abrirAmigos(); }
  });
  document.addEventListener('pointerdown', (e) => { if (listaAbierta && !e.target.closest('#amigos-sala')) { listaAbierta = false; pintarAmigosSala(); } });
  $('#amigos-sala').addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && listaAbierta) { e.stopPropagation(); listaAbierta = false; pintarAmigosSala(); $('#abrir-lista-sala').focus(); }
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
  formato = opcionesConexion?.formato?.() ?? formato;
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
  for (const i of [...lista.invitaciones, ...(lista.invitados ?? [])]) i.hasta = performance.now() + (i.resta ?? 0);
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
  pintarAmigosSala();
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

async function invitar(alias, decir) {
  if (invitando.has(alias)) return;
  invitando.add(alias);
  try {
    let codigo = opcionesConexion?.salaParaInvitar?.();
    if (!codigo) {
      const problema = opcionesConexion?.crearSala?.(formato === 2);
      if (problema) { decir(problema); return; }
      decir('Creando la sala…', true);
      for (let i = 0; i < 80 && !(codigo = opcionesConexion.salaParaInvitar()); i++) await new Promise((r) => setTimeout(r, 100));
      if (!codigo) { decir('No se pudo crear la sala. Intenta de nuevo.'); return; }
    }
    const r = await api('amigos/invitar', { alias, codigo });
    opcionesConexion?.sonar?.('invitacion');
    decir(r.estado === 'desconectado' ? `Invitación enviada. ${alias} no está conectado: la verá si entra en los próximos 2 minutos.` : `Invitación enviada a ${alias}.`, true);
    await actualizar();
  } catch (e) { decir(error(e)); } finally { invitando.delete(alias); }
}
const invitando = new Set(); // evita invitar dos veces con un doble toque

// Invitación mía a esta sala que sigue esperando (o que acaban de rechazar).
function invitacionA(alias) {
  const codigo = opcionesConexion?.salaParaInvitar?.();
  return (codigo && datos?.invitados?.find((i) => i.alias === alias && i.codigo === codigo && i.hasta > performance.now())) || null;
}

// ------------------------------------------------------------------ segundos que quedan
const quedan = (i) => Math.max(0, Math.ceil((i.hasta - performance.now()) / 1000));
let segundero = null;
function contar() {
  if (segundero) return;
  segundero = setInterval(() => {
    const cuentas = document.querySelectorAll('[data-hasta]');
    let vencio = false;
    for (const c of cuentas) {
      const s = quedan({ hasta: Number(c.dataset.hasta) });
      if (c.textContent !== String(s)) c.textContent = s;
      if (!s) { vencio = true; c.closest('.aviso-invitacion')?.remove(); c.removeAttribute('data-hasta'); }
    }
    if (vencio) void actualizar();
    if (!cuentas.length) { clearInterval(segundero); segundero = null; }
  }, 250);
}

// ------------------------------------------------------------------ amigos en la sala: arriba a la derecha, con «+»
let listaAbierta = false, amigosSalaPintados = '';
export function pintarAmigosSala() {
  const caja = $('#amigos-sala');
  if (caja.hidden || !datos) { if (caja.hidden) { listaAbierta = false; amigosSalaPintados = ''; } return; }
  const adentro = opcionesConexion?.sala?.()?.jugadores.map((j) => j.nombre) ?? [];
  const amigos = datos.amigos.map((a) => ({ ...a, inv: invitacionA(a.alias), adentro: adentro.includes(a.alias) }));
  const clave = JSON.stringify([listaAbierta, amigos.map((a) => [a.alias, a.imagen, a.estado, a.adentro, a.inv?.rechazada, a.inv?.vista, a.inv?.codigo])]);
  if (clave === amigosSalaPintados) return;
  amigosSalaPintados = clave;
  // «+» para invitar; después, los segundos que le quedan para aceptar, o la equis si dijo que no.
  const marca = (a) => (a.adentro ? '✓' : !a.inv ? '+' : a.inv.rechazada ? '✕' : a.inv.vista ? `<span data-hasta="${a.inv.hasta}">${quedan(a.inv)}</span>` : '…');
  const detalle = (a) => (a.adentro ? 'En tu sala' : !a.inv ? ESTADOS[a.estado]?.[0] ?? '' : a.inv.rechazada ? 'No aceptó' : a.inv.vista ? 'Esperando respuesta' : 'Invitación enviada');
  const ocupado = (a) => a.adentro || !!a.inv || a.estado === 'jugando';
  const mas = (a, dentro) => `<button type="button" data-mas="${esc(a.alias)}" class="${a.inv?.rechazada ? 'rechazo' : a.inv ? 'espera' : ''}" ${ocupado(a) ? 'disabled' : ''} aria-label="${a.inv || a.adentro ? `${esc(a.alias)}: ${detalle(a)}` : `Invitar a ${esc(a.alias)}`}" title="${esc(a.alias)} · ${detalle(a)}">${dentro}<i class="mas">${marca(a)}</i></button>`;
  const enfocado = caja.contains(document.activeElement) ? document.activeElement.dataset.mas : null;
  caja.querySelector('.amigos-rapidos').innerHTML = amigos.filter((a) => !a.adentro && (a.inv || ['conectado', 'en_sala', 'buscando'].includes(a.estado))).slice(0, 3)
    .map((a) => mas(a, htmlPerfil(a.alias, a.imagen))).join('');
  $('#abrir-lista-sala').setAttribute('aria-expanded', String(listaAbierta));
  const lista = $('#lista-sala');
  lista.hidden = !listaAbierta;
  lista.innerHTML = listaAbierta ? `${amigos.length ? `<ul>${amigos.map((a) => `<li class="${a.estado}">${htmlPerfil(a.alias, a.imagen)}<span><b>${esc(a.alias)}</b><small><i class="punto-estado ${ESTADOS[a.estado]?.[1] ?? ''}" aria-hidden="true"></i>${detalle(a)}</small></span>${mas(a, '')}</li>`).join('')}</ul>`
    : '<p class="ayuda">Todavía no tienes amigos en DOMO.</p>'}<button type="button" data-ver-amigos>Agregar amigos</button>` : '';
  if (enfocado) [...caja.querySelectorAll('[data-mas]')].find((b) => b.dataset.mas === enfocado)?.focus({ preventScroll: true });
  contar();
}

function unirse(inv) {
  if (!inv) return;
  const problema = opcionesConexion?.unirse?.(inv);
  if (problema) { mensaje(problema); avisoInvitacion(inv, problema); return; }
  if (!inv.de) return;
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
  pintarAmigosSala();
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
  // Se cancelaron o vencieron: el aviso se va con ellas.
  for (const caja of document.querySelectorAll('.aviso-invitacion')) if (!datos?.invitaciones.some((i) => i.de === caja.dataset.de)) caja.remove();
  for (const inv of datos?.invitaciones ?? []) {
    const clave = `${inv.de}:${inv.codigo}:${inv.creada}`;
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    opcionesConexion?.sonar?.('invitacion');
    avisoInvitacion(inv);
  }
}

// Aviso con los segundos que quedan para aceptar.
function avisoInvitacion(inv, nota = '') {
  document.querySelector(`.aviso-invitacion[data-de="${CSS.escape(inv.de)}"]`)?.remove();
  const caja = document.createElement('div');
  caja.className = 'aviso-invitacion';
  caja.dataset.de = inv.de;
  caja.setAttribute('role', 'alert');
  caja.innerHTML = `<p><b>${esc(inv.de)}</b> te invita a su sala ${inv.equipos ? '2 vs 2' : '1 vs 1'} · ${esc(MAPAS[inv.mapa]?.nombre ?? '')} · ${esc(ARMAS[inv.arma]?.nombre ?? '')}</p>
    ${nota ? `<p class="nota">${esc(nota)}</p>` : ''}
    <div class="barra-invitacion" aria-hidden="true"><i style="--desde:${Math.min(1, quedan(inv) / 30)};animation-duration:${quedan(inv)}s"></i></div>
    <div class="acciones"><button type="button" class="primario" data-si>Unirme · <span data-hasta="${inv.hasta}">${quedan(inv)}</span> s</button><button type="button" data-no>Ahora no</button></div>`;
  caja.querySelector('[data-si]').onclick = () => { caja.remove(); unirse(inv); };
  caja.querySelector('[data-no]').onclick = () => { caja.remove(); void api('amigos/descartar', { alias: inv.de, rechaza: true }).catch(() => {}); };
  document.body.append(caja);
  contar();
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
  contar();
  if (enfocado?.accion) caja.querySelector(`[data-accion="${enfocado.accion}"][data-alias="${CSS.escape(enfocado.alias)}"]`)?.focus({ preventScroll: true });
}

const fila = (alias, imagen, detalle, botones, clase = '') => `<li class="${clase}">${htmlPerfil(alias, imagen)}<span><b>${esc(alias)}</b><small>${detalle}</small></span>${botones}</li>`;
const boton = (accion, alias, texto, resto = '') => `<button type="button" data-accion="${accion}" data-alias="${esc(alias)}" ${resto}>${texto}</button>`;

function htmlInvitaciones() {
  if (!datos.invitaciones.length) return '';
  return `<h3>Te invitan a su sala</h3><ul class="lista-amigos">${datos.invitaciones.map((i) => fila(i.de, datos.amigos.find((a) => a.alias === i.de)?.imagen,
      `${i.equipos ? '2 vs 2' : '1 vs 1'} · ${esc(MAPAS[i.mapa]?.nombre ?? '')} · ${esc(ARMAS[i.arma]?.nombre ?? '')}`, boton('unirse', i.de, `Unirme · <span data-hasta="${i.hasta}">${quedan(i)}</span> s`, 'class="primario"'), 'invitacion')).join('')}</ul>`;
}

function htmlLista() {
  const partes = [];
  if (!datos.amigos.length) partes.push('<p class="ayuda">Todavía no tienes amigos en DOMO. Toca «Agregar y solicitudes» y escribe su alias.</p>');
  else {
    const adentro = opcionesConexion?.sala?.()?.jugadores.map((j) => j.nombre) ?? [];
    partes.push(`<ul class="lista-amigos">${datos.amigos.map((a) => {
      const [texto, clase] = ESTADOS[a.estado] ?? ESTADOS.desconectado;
      const inv = invitacionA(a.alias);
      const region = regionChile(a.region)?.nombre;
      return fila(a.alias, a.imagen, `<i class="punto-estado ${clase}" aria-hidden="true"></i>${texto} · ${htmlMedalla(a.rango?.id)}${esc(a.rango?.nombre ?? '')}${region ? ` · ${esc(region)}` : ''}`,
        `${adentro.includes(a.alias) ? '<small class="en-tu-sala">En tu sala ✓</small>' : boton('invitar', a.alias, !inv ? 'Invitar' : inv.rechazada ? 'No aceptó' : inv.vista ? `Invitado · <span data-hasta="${inv.hasta}">${quedan(inv)}</span> s` : 'Invitado ✓', `${a.estado === 'desconectado' ? '' : 'class="primario"'} ${inv ? 'disabled' : ''}`)}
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
