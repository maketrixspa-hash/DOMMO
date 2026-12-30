// Cuenta, perfil y billetera de prueba (entrega 3). Habla con /api del servidor autoritativo.
// La sesión (token) se guarda en este navegador: con "Recordarme" queda guardada (localStorage) y sin él
// dura hasta cerrar la pestaña o la app (sessionStorage). Nunca se guarda la clave.
import { HABILIDAD } from '../../shared/habilidad.js';
import { clp, desglose, REGLA_REDONDEO, APUESTA } from '../../shared/apuesta.js';
import { urlServidor } from './servidor.js';
import { enApp, esIos } from './instalable.js';
import { tomarPases, prepararPase } from './pase.js';

const CLAVE = 'dommo.cuenta.v1';
const CLAVE_USUARIO = 'dommo.ultimoUsuario'; // solo el alias, para no tener que escribirlo de nuevo
const $ = (s) => document.querySelector(s);

const TEXTOS = {
  alias_invalido: 'El alias debe tener de 3 a 16 letras, números, guion o guion bajo.',
  correo_invalido: 'Revisa el correo.',
  clave_corta: 'La clave debe tener al menos 8 caracteres.',
  correo_usado: 'Ya existe una cuenta con ese correo. Usa “Recuperar acceso”.',
  alias_usado: 'Ese alias ya está en uso.',
  credenciales: 'Correo, alias o clave incorrectos.',
  bloqueada: 'Demasiados intentos. Espera un minuto.',
  codigo_invalido: 'El código no es válido o venció.',
  sin_sesion: 'Tu sesión venció. Ingresa de nuevo.',
  saldo_insuficiente: 'Saldo insuficiente.',
  monto_invalido: 'Monto fuera de los límites.',
  tope_recargas: 'Llegaste al tope de saldo de recargas de prueba.',
  documento_invalido: 'Documento no válido.',
  fecha_invalida: 'Fecha no válida.',
  menor_de_edad: 'Debes ser mayor de 18 años.',
  identidad_usada: 'Esa identidad ya verificó otra cuenta (una sola cuenta por persona).',
  ya_reportada: 'Ya reportaste este duelo.',
  motivo_corto: 'Describe un poco más lo que pasó.',
  desafio_inexistente: 'No existe un desafío con ese código (o venció).',
  desafio_lleno: 'Ese desafío ya tiene dos participantes.',
  ya_participas: 'Ya participas en ese desafío.',
  minijuego_invalido: 'Elige un minijuego.',
  sin_servidor: 'No hay conexión con el servidor (npm run servidor).',
};
export const textoError = (motivo) => TEXTOS[motivo] ?? (motivo?.startsWith('registro_invalido') ? 'El servidor rechazó el registro de la partida.' : 'Ocurrió un error.');

const NOMBRES_MOV = {
  recarga_prueba: 'Recarga de prueba', retiro_simulado: 'Retiro simulado', reserva_apuesta: 'Aporte reservado',
  aporte_apuesta: 'Aporte al pozo', premio_apuesta: 'Premio del duelo', liberacion_apuesta: 'Aporte devuelto',
  reversion_premio: 'Premio revertido', reembolso_aporte: 'Aporte reembolsado',
};
const NOMBRES_RES = { victoria: 'Victoria', derrota: 'Derrota', sin_ganador: 'Sin ganador', anulado: 'Anulado', abandono: 'Abandono', en_curso: 'En curso' };

let token = null;
try { token = localStorage.getItem(CLAVE) ?? sessionStorage.getItem(CLAVE); } catch { /* sin almacenamiento */ }
let actual = null; // { cuenta, billetera }
let ultimoError = null; // motivo del último fallo al cargar la cuenta (p. ej. sin_servidor)
let alEntrar = null; // qué hacer cuando la puerta de ingreso deja pasar
let sinConexion = false; // entró a practicar sin servidor
export const jugandoSinConexion = () => sinConexion && !actual;
const oyentes = new Set();

export const tokenCuenta = () => token;
export const cuentaActual = () => actual;
export function alCambiarCuenta(f) { oyentes.add(f); }

function fijarToken(t, recordar = true) {
  token = t;
  try {
    localStorage.removeItem(CLAVE);
    sessionStorage.removeItem(CLAVE);
    if (t) (recordar ? localStorage : sessionStorage).setItem(CLAVE, t);
  } catch { /* sin almacenamiento */ }
}
function recordarUsuario(alias) {
  try { if (alias) localStorage.setItem(CLAVE_USUARIO, alias); else localStorage.removeItem(CLAVE_USUARIO); } catch { /* sin almacenamiento */ }
}
function usuarioRecordado() { try { return localStorage.getItem(CLAVE_USUARIO) ?? ''; } catch { return ''; } }

// La puerta de ingreso ocupa toda la pantalla (y pide girar el celular si está vertical, como el juego).
function marcarPuerta(si) {
  $('#pantalla-cuenta').classList.toggle('puerta', si);
  document.body.classList.toggle('puerta-ingreso', si);
}

export async function api(ruta, cuerpo) {
  let r;
  try {
    r = await fetch(urlServidor(`/api/${ruta}`), {
      method: cuerpo === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch { throw new Error('sin_servidor'); }
  let datos = {};
  try { datos = await r.json(); } catch { throw new Error('sin_servidor'); }
  if (!r.ok) {
    if (r.status === 401 && token && datos.error === 'sin_sesion') { fijarToken(null); actual = null; avisar(); }
    throw new Error(datos.error || 'error');
  }
  return datos;
}

function avisar() { for (const f of oyentes) f(actual); pintarBarra(); }

export async function refrescarCuenta() {
  ultimoError = null;
  if (!token) { actual = null; avisar(); return null; }
  try { actual = await api('yo'); } catch (e) { actual = null; ultimoError = e.message; }
  avisar();
  return actual;
}

// App recién agregada al inicio del iPhone: cambia el pase que dejó Safari por su propia sesión.
async function entrarConPase() {
  if (!enApp()) return; // un enlace con pase abierto en el navegador no puede meter a nadie en otra cuenta
  for (const pase of await tomarPases()) {
    if (token) return;
    try {
      const r = await api('pase/usar', { pase });
      fijarToken(r.token);
      recordarUsuario(r.cuenta?.perfil?.alias);
    } catch { /* usado o vencido: se pide la clave */ }
  }
}

// En Safari de iPhone, con la cuenta recordada, deja listo un pase por si se agrega el juego al inicio.
function mantenerPase() {
  if (enApp() || !esIos()) return;
  let guardada = false;
  try { guardada = !!token && localStorage.getItem(CLAVE) === token; } catch { /* sin almacenamiento */ }
  void prepararPase(guardada && actual ? actual.cuenta.id : null, async () => (await api('pase', {})).pase);
}
alCambiarCuenta(mantenerPase);
document.addEventListener('visibilitychange', () => { if (!document.hidden) mantenerPase(); });
setInterval(mantenerPase, 5 * 60_000);

// ------------------------------------------------------------------ barra del menú
function pintarBarra() {
  const p = actual?.cuenta?.perfil;
  $('#resumen-cuenta').textContent = p
    ? `${p.alias} · ${p.rango.nombre}${p.rango.calibrando ? '' : ` (${p.puntaje})`} · Disponible ${clp(actual.billetera.disponible)}`
    : 'Invitado (sin puntaje ni billetera)';
  $('#abrir-cuenta').title = p ? `Cuenta de ${p.alias}` : 'Ingresar o crear cuenta';
  actualizarDesglose();
}

// Desglose visible antes de crear una sala con apuesta.
export function actualizarDesglose() {
  const v = $('#monto-apuesta').value.trim();
  const caja = $('#desglose-apuesta');
  if (!v) { caja.hidden = true; return; }
  const d = desglose(Number(v));
  caja.hidden = false;
  caja.textContent = d
    ? `Aporte ${clp(d.aporte)} cada uno · Pozo ${clp(d.pozo)} · Comisión 8 % ${clp(d.comision)} · Pago bruto al ganador ${clp(d.pago)}.${actual ? '' : ' Necesitas una cuenta para apostar.'}`
    : `El aporte debe ser un número entero entre ${clp(APUESTA.minimo)} y ${clp(APUESTA.maximo)}.`;
}

// ------------------------------------------------------------------ pantalla de cuenta
const fecha = (t) => new Date(t).toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' });
function fila(html) { const li = document.createElement('li'); li.innerHTML = html; return li; }
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function mostrarAviso(texto, bueno = false) {
  const a = $('#aviso-cuenta');
  a.textContent = texto;
  a.classList.toggle('bueno', bueno);
}

async function pintarDentro() {
  const yo = actual;
  if (!yo) return;
  const p = yo.cuenta.perfil;
  $('#perfil').innerHTML = `
    <h3>${esc(p.alias)} <span class="rango rango-${p.rango.id}">${esc(p.rango.nombre)}</span></h3>
    <p class="ayuda">Puntaje ${p.puntaje} · Competitivas ${p.competitivas} (${p.victorias} V · ${p.derrotas} D · ${p.empates} E) · Privadas ${p.privadas} · Abandonos ${p.abandonos}<br>
    Jugador desde ${new Date(p.desde).toLocaleDateString('es-CL')} · Identidad: ${yo.cuenta.verificacion === 'verificada' ? 'verificada' : 'sin verificar'}</p>`;
  try {
    const [b, d] = await Promise.all([api('billetera'), api('duelos')]);
    actual.billetera = b.saldo;
    $('#saldo-recargas').textContent = clp(b.saldo.recargas);
    $('#saldo-ganancias').textContent = clp(b.saldo.ganancias);
    $('#saldo-reservado').textContent = clp(b.saldo.reservado);
    const r = b.reglas;
    $('#reglas-billetera').replaceChildren(...[
      'Moneda: CLP de prueba. El dinero real está desactivado hasta contar con revisión legal para Chile, verificación de edad e identidad y autorización del proveedor de pagos y de las tiendas.',
      `Apuesta por jugador entre ${clp(r.apuesta.minimo)} y ${clp(r.apuesta.maximo)}. ${REGLA_REDONDEO}`,
      'Al reservar un aporte se usa primero el saldo de recargas y luego el de ganancias; si se devuelve, cada parte vuelve a su origen.',
      `Retiro: solo desde ganancias, mínimo ${clp(r.retiroMin)} (simulado).`,
      'Reversión: si una disputa se resuelve a favor del reclamante, el premio y la comisión se revierten y cada aporte se reembolsa a su origen.',
      'Reembolso: un duelo anulado, sin ganador o cortado por reinicio del servidor devuelve ambos aportes sin comisión.',
      'Cada movimiento queda en un historial encadenado (huella SHA-256) que permite auditarlo.',
    ].map((t) => fila(esc(t))));
    $('#historial-billetera').replaceChildren(...(b.historial.length ? b.historial.slice(0, 30).map((m) => {
      const total = Object.values(m.cambios).reduce((a, v) => a + v, 0);
      const partes = Object.entries(m.cambios).map(([k, v]) => `${k} ${v > 0 ? '+' : ''}${clp(v)}`).join(' · ');
      return fila(`<span>${fecha(m.fecha)} · ${NOMBRES_MOV[m.tipo] ?? m.tipo}${m.duelo ? ` · duelo ${esc(m.duelo)}` : ''}</span><small>${esc(partes)}</small><b class="${total >= 0 ? 'mas' : 'menos'}">${total > 0 ? '+' : ''}${clp(total)}</b>`);
    }) : [fila('<span>Sin movimientos todavía.</span>')]));
    $('#historial-duelos').replaceChildren(...(d.duelos.length ? d.duelos.map((x) => {
      const li = fila(`<span>${fecha(x.inicio)} · ${x.competitivo ? 'Competitivo' : 'Privado'} · vs ${esc(x.rival)} · <b>${NOMBRES_RES[x.resultado] ?? x.resultado}</b>${x.puntaje ? ` · ${x.puntaje.antes} → ${x.puntaje.despues}` : ''}</span>${x.apuesta ? `<small>Apuesta ${clp(x.apuesta.aporte)} · pozo ${clp(x.apuesta.pozo)} · ${x.apuesta.estado}</small>` : ''}`);
      if (x.resultado !== 'en_curso') {
        if (x.disputa) li.appendChild(fila(`<small>Disputa ${esc(x.disputa)}</small>`).firstChild);
        else {
          const b2 = document.createElement('button');
          b2.type = 'button'; b2.textContent = 'Reportar disputa';
          b2.onclick = async () => {
            const motivo = prompt('¿Qué pasó en este duelo? (se revisa manualmente)');
            if (!motivo) return;
            try { await api('disputa', { duelo: x.id, motivo }); mostrarAviso('Disputa registrada. El resultado queda en revisión.', true); pintarDentro(); } catch (e) { mostrarAviso(textoError(e.message)); }
          };
          li.appendChild(b2);
        }
      }
      return li;
    }) : [fila('<span>Sin duelos con cuenta todavía.</span>')]));
  } catch (e) { mostrarAviso(textoError(e.message)); }
  pintarBarra();
}

function pintarCuenta() {
  $('#cuenta-fuera').hidden = !!actual;
  $('#cuenta-dentro').hidden = !actual;
  // Sin sesión no se puede volver al menú: primero hay que ingresar (o crear la cuenta).
  const puerta = !actual;
  marcarPuerta(puerta);
  $('#puerta-cuenta').hidden = !puerta;
  $('#volver-cuenta').hidden = puerta;
  $('#titulo-cuenta').textContent = puerta ? 'Entra y juega' : 'Cuenta';
  if (puerta) {
    const usuario = $('#form-ingresar [name=usuario]');
    if (!usuario.value) usuario.value = usuarioRecordado();
  }
  if (actual) {
    $('#sesion-alias').textContent = `Conectado como ${actual.cuenta.perfil.alias}`;
    pintarDentro();
  }
}

// Puerta de ingreso: al abrir el juego se carga la cuenta (perfil, rango y billetera) antes de mostrar el menú.
// Sin sesión válida se queda en esta pantalla hasta ingresar o crear la cuenta; luego sigue con continuar().
export async function exigirCuenta(continuar) {
  alEntrar = continuar ?? alEntrar;
  $('#menu').hidden = true;
  $('#pantalla-cuenta').hidden = false;
  marcarPuerta(true);
  for (const id of ['#cuenta-fuera', '#cuenta-dentro', '#puerta-cuenta', '#volver-cuenta', '#reintentar-cuenta', '#entrenar-sin-conexion']) $(id).hidden = true;
  $('#titulo-cuenta').textContent = '';
  $('#cargando-cuenta').hidden = false;
  mostrarAviso('');
  await entrarConPase();
  await refrescarCuenta();
  $('#cargando-cuenta').hidden = true;
  if (actual) { entrarAlJuego(); return; }
  if (ultimoError === 'sin_servidor') {
    $('#titulo-cuenta').textContent = 'Sin conexión';
    mostrarAviso(`${textoError('sin_servidor')} Tu cuenta se carga desde el servidor: revisa la conexión y reintenta.`);
    $('#reintentar-cuenta').hidden = false;
    // Sin servidor igual se puede practicar contra el bot (el juego instalado guarda lo necesario).
    $('#entrenar-sin-conexion').hidden = false;
    return;
  }
  pintarCuenta();
  if (ultimoError === 'sin_sesion') mostrarAviso(textoError('sin_sesion'));
  // Sin sesión guardada y sin internet: igual se puede entrar a practicar.
  if (!navigator.onLine) $('#entrenar-sin-conexion').hidden = false;
  // En el celular no se abre el teclado solo: taparía la pantalla de ingreso.
  if (!matchMedia('(pointer: coarse)').matches) {
    const usuario = $('#form-ingresar [name=usuario]');
    (usuario.value ? $('#form-ingresar [name=clave]') : usuario)?.focus({ preventScroll: true });
  }
}

// Cerrar sesión desde cualquier parte del juego: vuelve a la puerta de ingreso.
export async function cerrarSesion() {
  try { await api('salir', {}); } catch { /* ya cerrada o sin servidor */ }
  fijarToken(null);
  actual = null;
  sinConexion = false;
  avisar();
  await exigirCuenta();
  mostrarAviso('Sesión cerrada.', true);
}

function entrarAlJuego() {
  marcarPuerta(false);
  $('#pantalla-cuenta').hidden = true;
  $('#menu').hidden = false;
  const seguir = alEntrar;
  alEntrar = null;
  seguir?.();
}

export function abrirCuenta() {
  mostrarAviso('');
  $('#menu').hidden = true;
  $('#pantalla-cuenta').hidden = false;
  refrescarCuenta().then(pintarCuenta);
}

function datos(form) {
  const d = Object.fromEntries(new FormData(form).entries());
  delete d.recordar; // es del navegador, no del servidor
  return d;
}

export function conectarCuenta() {
  $('#abrir-cuenta').onclick = abrirCuenta;
  $('#volver-cuenta').onclick = () => { if (!actual) return; $('#pantalla-cuenta').hidden = true; $('#menu').hidden = false; };
  $('#reintentar-cuenta').onclick = () => exigirCuenta();
  $('#entrenar-sin-conexion').onclick = () => { sinConexion = true; entrarAlJuego(); };
  $('#monto-apuesta').oninput = actualizarDesglose;
  document.querySelectorAll('[data-form]').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('[data-form]').forEach((o) => o.classList.toggle('activo', o === b));
      for (const f of ['ingresar', 'registro', 'recuperar']) $(`#form-${f}`).hidden = f !== b.dataset.form;
      mostrarAviso('');
    };
  });
  // Mostrar u ocultar la clave mientras se escribe.
  document.querySelectorAll('.ver-clave').forEach((b) => {
    b.onclick = () => {
      const campo = b.previousElementSibling;
      const ver = campo.type === 'password';
      campo.type = ver ? 'text' : 'password';
      b.textContent = ver ? 'Ocultar' : 'Ver';
      b.setAttribute('aria-pressed', String(ver));
      b.setAttribute('aria-label', ver ? 'Ocultar clave' : 'Mostrar clave');
    };
  });
  const entrar = async (ruta, form) => {
    const boton = form.querySelector('button[type=submit]');
    try {
      boton.disabled = true;
      const recordar = form.querySelector('[name=recordar]')?.checked !== false;
      const r = await api(ruta, datos(form));
      fijarToken(r.token, recordar);
      form.reset();
      form.querySelectorAll('.ver-clave').forEach((b) => { if (b.previousElementSibling.type === 'text') b.click(); });
      const puerta = $('#pantalla-cuenta').classList.contains('puerta');
      await refrescarCuenta();
      recordarUsuario(recordar ? actual?.cuenta?.perfil?.alias : null);
      if (puerta && actual) { entrarAlJuego(); return; }
      pintarCuenta();
      mostrarAviso(ruta === 'registro' ? `Cuenta creada. Tus primeras ${HABILIDAD.partidasCalibracion} partidas competitivas deciden en qué rango quedas.` : 'Sesión iniciada.', true);
    } catch (e) {
      mostrarAviso(textoError(e.message));
      if (e.message === 'sin_servidor' && alEntrar) $('#entrenar-sin-conexion').hidden = false;
    } finally { boton.disabled = false; }
  };
  $('#form-ingresar').onsubmit = (e) => { e.preventDefault(); entrar('sesion', e.target); };
  $('#form-registro').onsubmit = (e) => { e.preventDefault(); entrar('registro', e.target); };
  $('#pedir-codigo').onclick = async () => {
    const correo = $('#form-recuperar [name=correo]').value;
    try {
      const r = await api('recuperar', { correo });
      mostrarAviso(r.codigoPrueba
        ? `Modo prueba (sin proveedor de correo): tu código es ${r.codigoPrueba}. Vence en 15 minutos.`
        : 'Si el correo tiene cuenta, enviamos un código de 6 dígitos (vence en 15 minutos).', true);
    } catch (e) { mostrarAviso(textoError(e.message)); }
  };
  $('#form-recuperar').onsubmit = (e) => { e.preventDefault(); entrar('restablecer', e.target); };
  $('#form-verificar').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api('verificar', datos(e.target));
      e.target.reset();
      await refrescarCuenta();
      pintarCuenta();
      mostrarAviso('Identidad verificada (proveedor simulado). El dinero real sigue desactivado.', true);
    } catch (er) { mostrarAviso(textoError(er.message)); }
  };
  document.querySelectorAll('[data-recarga]').forEach((b) => {
    b.onclick = async () => {
      try {
        // Clave única por clic: un reintento de red no duplica la recarga.
        await api('billetera/recargar', { monto: Number(b.dataset.recarga), clave: crypto.randomUUID?.() ?? String(Math.random()) });
        mostrarAviso(`Recarga de prueba de ${clp(Number(b.dataset.recarga))} acreditada.`, true);
        pintarDentro();
      } catch (e) { mostrarAviso(textoError(e.message)); }
    };
  });
  $('#retiro-prueba').onclick = async () => {
    const monto = actual?.billetera?.ganancias ?? 0;
    try {
      await api('billetera/retirar', { monto });
      mostrarAviso(`Retiro simulado de ${clp(monto)} registrado (no se mueve dinero real).`, true);
      pintarDentro();
    } catch (e) { mostrarAviso(textoError(e.message)); }
  };
  $('#cerrar-sesion').onclick = () => cerrarSesion();
}
