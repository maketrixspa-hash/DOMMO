// Lista de amigos: agregar por alias, aceptar solicitudes, ver quién está conectado y qué hace, e invitar a
// tu sala privada con un toque (sin pasar el código por WhatsApp). La página pregunta al servidor cada 5 s
// mientras está abierta; con eso también avisa que sigues conectado. Las invitaciones llegan como aviso.
import { api, cuentaActual, alCambiarCuenta, textoError } from './cuenta.js';
import { regionChile } from '../../shared/regiones.js';
import { ARMAS } from '../../shared/constantes.js';
import { MAPAS } from '../../shared/mapas/index.js';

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
let opcionesConexion = null; // { salaParaInvitar(), unirse(invitacion) → texto de error o null }
const vistas = new Set(); // invitaciones ya avisadas

export function conectarAmigos(conexion) {
  opcionesConexion = conexion;
  $('#abrir-amigos').onclick = () => abrirAmigos();
  $('#cerrar-amigos').onclick = cerrarAmigos;
  $('#form-amigo').onsubmit = async (e) => {
    e.preventDefault();
    const alias = new FormData(e.target).get('alias')?.toString().trim();
    if (!alias) return;
    await accion('amigos/pedir', { alias }, `Solicitud enviada a ${alias}.`);
    e.target.reset();
  };
  $('#contenido-amigos').addEventListener('click', async (e) => {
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
  pintar();
  void actualizar();
  $('#form-amigo [name=alias]').focus({ preventScroll: true });
}
function cerrarAmigos() { $('#pantalla-amigos').hidden = true; }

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
  if (!$('#pantalla-amigos').hidden) pintar();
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
  const codigo = opcionesConexion?.salaParaInvitar?.();
  if (!codigo) { mensaje(TEXTOS.sala_no_invitable); return; }
  try {
    const r = await api('amigos/invitar', { alias, codigo });
    opcionesConexion?.sonar?.('invitacion');
    boton.textContent = 'Invitado';
    boton.disabled = true;
    mensaje(r.estado === 'desconectado' ? `Invitación enviada. ${alias} no está conectado: la verá si entra en los próximos 2 minutos.` : `Invitación enviada a ${alias}.`, true);
  } catch (e) { mensaje(error(e)); }
}

function unirse(inv) {
  if (!inv) return;
  const problema = opcionesConexion?.unirse?.(inv);
  if (problema) { mensaje(problema); avisoInvitacion(inv, problema); return; }
  void api('amigos/descartar', { alias: inv.de }).catch(() => {});
  datos.invitaciones = datos.invitaciones.filter((i) => i !== inv);
  cerrarAmigos();
  document.querySelector(`.aviso-invitacion[data-de="${CSS.escape(inv.de)}"]`)?.remove();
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
  caja.innerHTML = `<p><b>${esc(inv.de)}</b> te invita a su sala · ${esc(MAPAS[inv.mapa]?.nombre ?? '')} · ${esc(ARMAS[inv.arma]?.nombre ?? '')}</p>
    ${nota ? `<p class="nota">${esc(nota)}</p>` : ''}
    <div class="acciones"><button type="button" class="primario" data-si>Unirme</button><button type="button" data-no>Ahora no</button></div>`;
  caja.querySelector('[data-si]').onclick = () => { caja.remove(); unirse(inv); };
  caja.querySelector('[data-no]').onclick = () => { caja.remove(); void api('amigos/descartar', { alias: inv.de }).catch(() => {}); };
  document.body.append(caja);
  setTimeout(() => caja.remove(), Math.max(5000, 120_000 - (Date.now() - inv.creada)));
}

function pintar() {
  const caja = $('#contenido-amigos');
  if (!datos) { caja.innerHTML = '<p class="ayuda">Cargando…</p>'; return; }
  const sala = opcionesConexion?.salaParaInvitar?.();
  const partes = [];
  if (datos.invitaciones.length) {
    partes.push(`<h3>Invitaciones</h3><ul class="lista-amigos">${datos.invitaciones.map((i) => `<li><span><b>${esc(i.de)}</b><small>${esc(MAPAS[i.mapa]?.nombre ?? '')} · ${esc(ARMAS[i.arma]?.nombre ?? '')}</small></span>
      <button type="button" class="primario" data-accion="unirse" data-alias="${esc(i.de)}">Unirme</button></li>`).join('')}</ul>`);
  }
  if (datos.recibidas.length) {
    partes.push(`<h3>Solicitudes recibidas</h3><ul class="lista-amigos">${datos.recibidas.map((a) => `<li><span><b>${esc(a)}</b></span>
      <button type="button" class="primario" data-accion="aceptar" data-alias="${esc(a)}">Aceptar</button>
      <button type="button" data-accion="rechazar" data-alias="${esc(a)}">Rechazar</button></li>`).join('')}</ul>`);
  }
  partes.push(`<h3>Amigos (${datos.amigos.length})</h3>`);
  partes.push(sala ? `<p class="ayuda">Estás en la sala <b>${esc(sala)}</b>: invita a quien quieras con un toque.</p>`
    : '<p class="ayuda">Para invitar, crea una sala privada y ábrela desde ahí.</p>');
  partes.push(datos.amigos.length ? `<ul class="lista-amigos">${datos.amigos.map((a) => {
    const [texto, clase] = ESTADOS[a.estado] ?? ESTADOS.desconectado;
    const region = regionChile(a.region)?.nombre;
    return `<li><span><i class="punto-estado ${clase}" aria-hidden="true"></i><b>${esc(a.alias)}</b>
      <small>${texto} · ${esc(a.rango?.nombre ?? '')}${region ? ` · ${esc(region)}` : ''}</small></span>
      ${sala ? `<button type="button" class="primario" data-accion="invitar" data-alias="${esc(a.alias)}"${a.estado === 'jugando' ? ' title="Está en un duelo: la verá al terminar si no pasan 2 minutos"' : ''}>Invitar</button>` : ''}
      <button type="button" data-accion="perfil" data-alias="${esc(a.alias)}">Perfil</button>
      <button type="button" class="quitar-amigo" data-accion="quitar" data-alias="${esc(a.alias)}" aria-label="Quitar a ${esc(a.alias)}">✕</button></li>`;
  }).join('')}</ul>` : '<p class="ayuda">Todavía no tienes amigos en DOMO. Agrega a alguien por su alias.</p>');
  if (datos.enviadas.length) {
    partes.push(`<h3>Solicitudes enviadas</h3><ul class="lista-amigos">${datos.enviadas.map((a) => `<li><span><b>${esc(a)}</b><small>Esperando respuesta</small></span>
      <button type="button" data-accion="cancelar" data-alias="${esc(a)}">Cancelar</button></li>`).join('')}</ul>`);
  }
  caja.innerHTML = partes.join('');
}
