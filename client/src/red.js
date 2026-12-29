import { RED } from '../../shared/duelo.js';
import { urlWebSocket } from './servidor.js';

const CLAVE_SESION = 'dommo.sesion-red.v1';
const PLAZO_CONEXION = 5000;
const ESPERA_REINTENTO = 750;
const INTERVALO_PING = 1000;
const MAX_ENTRADAS = 20;
const MAX_BYTES_EN_COLA = 64 * 1024;

const TEXTOS = {
  sala_inexistente: 'La sala indicada no existe.',
  sala_llena: 'La sala está completa.',
  mapa_equipos: 'Selecciona un mapa grande para jugar 2 vs 2.',
  apuesta_equipos: 'Las salas 2 vs 2 son sin apuesta.',
  arma_invalida: 'El servidor de partidas todavía no tiene esta arma. Elige otra.',
  arma_distinta: 'La sala usa otra arma.',
  sin_conexion: 'No se pudo conectar al servidor.',
  servidor_perdido: 'Se perdió el servidor: duelo anulado sin ganador',
  servidor_detenido: 'Servidor detenido: duelo anulado',
  sesion_reemplazada: 'La sesión se abrió en otra pestaña.',
  apuesta_sin_cuenta: 'Para apostar necesitas ingresar con tu cuenta.',
  apuesta_monto: 'La apuesta debe ser entre $100 y $20.000 por jugador.',
  saldo_insuficiente: 'Saldo disponible insuficiente para la apuesta.',
  apuesta_rechazada: 'Saliste de la sala sin apostar.',
  apuesta_fallida: 'No se pudo reservar la apuesta: duelo cancelado sin cobros.',
  misma_cuenta: 'No puedes jugar contra tu propia cuenta.',
  torneo_sin_cuenta: 'Ingresa con la cuenta con la que te inscribiste.',
  torneo_cruce: 'El cruce todavía no está disponible para tu cuenta.',
  torneo_presencia: 'En copas programadas se requiere confirmar la presencia de ambos jugadores.',
};

// El token dura lo mismo que la pestaña; la partida funciona aunque se bloquee el almacenamiento.
function guardarSesion(sesion) {
  try {
    if (sesion) sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
    else sessionStorage.removeItem(CLAVE_SESION);
  } catch { /* no hay almacenamiento de sesión */ }
}

function leerSesion() {
  try {
    const datos = JSON.parse(sessionStorage.getItem(CLAVE_SESION));
    if (typeof datos?.codigo === 'string' && typeof datos.token === 'string' && datos.token) {
      return { codigo: datos.codigo, token: datos.token };
    }
  } catch { /* no hay una sesión que restaurar */ }
  return null;
}

export class Red extends EventTarget {
  #socket = null;
  #solicitud = null;
  #sesion = null;
  #sala = null;
  #vinculado = false;
  #enCola = false;
  #reloj = null;
  #limiteApertura = null;
  #reintento = null;
  #venceReconectar = null;
  #ultimoMensaje = 0;
  #ultimaVigilancia = 0;
  #pingsPendientes = new Set();
  #latencia = null;
  #rttAnterior = null;
  #variacion = 0;
  #referenciaTick = null;

  get sala() { return this.#sala; }
  get conectado() { return this.#vinculado && this.#socket?.readyState === WebSocket.OPEN; }
  get latencia() { return this.#latencia; }
  get variacion() { return this.#rttAnterior === null ? null : this.#variacion; }

  // sesion: token de la cuenta (opcional; sin él se juega como invitado).
  crear({ nombre, personaje, control, arma, mapa, apuesta, aparicionesCercanas, equipos, sesion }) {
    return this.#iniciar({ t: 'crear', nombre, personaje, control, arma, mapa, apuesta, aparicionesCercanas, equipos, sesion, carga: true, eleccion: true });
  }

  unir(codigo, { nombre, personaje, control, arma, sesion }) {
    return this.#iniciar({ t: 'unir', codigo: codigo.trim().toUpperCase(), nombre, personaje, control, arma, sesion, carga: true, eleccion: true });
  }

  buscar({ nombre, personaje, control, arma, cruzado, latencia, sesion, region }) {
    return this.#iniciar({ t: 'buscar', nombre, personaje, control, arma, cruzado, latencia, sesion, region, carga: true, eleccion: true });
  }

  entrarTorneo({ codigo, cruce, personaje, control, sesion }) {
    return this.#iniciar({ t: 'torneo', codigo, cruce, personaje, control, sesion, carga: true, eleccion: true });
  }

  confirmarApuesta(acepto, aporte) { return this.conectado && this.#enviar({ t: 'apuesta', acepto, aporte }); }

  restaurar() {
    const sesion = leerSesion();
    if (!sesion || this.#solicitud) return false;
    this.#sesion = sesion;
    return this.#iniciar({ t: 'volver', ...sesion });
  }

  enviarEntradas(entradas) {
    if (!this.conectado || !entradas.length || entradas.length > MAX_ENTRADAS || this.#socket.bufferedAmount > MAX_BYTES_EN_COLA) return false;
    return this.#enviar({ t: 'ent', e: entradas });
  }

  revancha(cambiar = false) { return this.conectado && this.#enviar({ t: 'revancha', cambiar }); }
  // En la cola competitiva: aceptar o no el juego cruzado sin perder el lugar.
  cruzado(valor) { return this.#enCola && this.#socket?.readyState === WebSocket.OPEN && this.#enviar({ t: 'cruzado', valor }); }
  // Sala: bando ('A' militares, 'B' terroristas), personaje y «Listo».
  elegir(cambio) { return this.conectado && this.#enviar({ t: 'elegir', ...cambio }); }
  // Quien creó la sala privada: mapa y arma para todos.
  ajustar(cambio) { return this.conectado && this.#enviar({ t: 'ajustar', ...cambio }); }
  iniciarConTres() { return this.conectado && this.#enviar({ t: 'iniciar' }); }
  listo(rival) { return this.conectado && this.#enviar({ t: 'listo', rival }); }
  informarCarga(rival, estado) { return this.conectado && this.#enviar({ t: 'carga_estado', rival, estado }); }
  comprar(articulo) { return this.conectado && this.#enviar({ t: 'comprar', articulo }); }
  // Señales de la voz con el rival (WebRTC); el servidor las pasa al otro jugador de la sala.
  enviarVoz(d) { return this.conectado && this.#enviar({ t: 'voz', d }); }

  salir() {
    this.#enviar({ t: 'salir' });
    this.#reiniciar();
  }

  estimarTick() {
    const ref = this.#referenciaTick;
    if (!ref) return 0;
    const hz = this.#sala?.red?.hz ?? RED.hz;
    return ref.tick + Math.max(0, performance.now() - ref.local) * hz / 1000;
  }

  #emitir(tipo, detalle) {
    this.dispatchEvent(new CustomEvent(tipo, { detail: detalle }));
  }

  #notificarConexion(estado) {
    const resta = this.#venceReconectar === null ? null : Math.max(0, Math.ceil((this.#venceReconectar - Date.now()) / 1000));
    this.#emitir('conexion', { estado, resta });
  }

  #iniciar(solicitud) {
    if (this.#solicitud) return false;
    this.#solicitud = solicitud;
    if (this.#sesion) this.#venceReconectar = Date.now() + RED.plazoReconexion * 1000;
    this.#reloj = setInterval(() => this.#vigilar(), INTERVALO_PING);
    this.#notificarConexion(this.#sesion ? 'reconectando' : 'conectando');
    this.#abrir();
    return true;
  }

  #abrir() {
    if (!this.#solicitud || this.#socket) return;
    let socket;
    try {
      socket = new WebSocket(urlWebSocket());
    } catch {
      this.#caida();
      return;
    }
    this.#socket = socket;
    this.#limiteApertura = setTimeout(() => {
      if (socket === this.#socket && !this.#vinculado) this.#caida();
    }, PLAZO_CONEXION);
    socket.addEventListener('open', () => {
      if (socket === this.#socket) this.#enviar(this.#solicitud);
    });
    socket.addEventListener('message', (evento) => {
      if (socket === this.#socket) this.#recibir(evento.data);
    });
    socket.addEventListener('close', (evento) => {
      if (socket !== this.#socket) return;
      if (evento.code === 4000) this.#fallar('sesion_reemplazada', true);
      else this.#caida();
    });
  }

  #enviar(mensaje) {
    if (!this.#socket || this.#socket.readyState !== WebSocket.OPEN) return false;
    try {
      this.#socket.send(JSON.stringify(mensaje));
      return true;
    } catch { return false; }
  }

  #enviarPing() {
    const c = performance.now();
    for (const pendiente of this.#pingsPendientes) {
      if (c - pendiente > PLAZO_CONEXION) this.#pingsPendientes.delete(pendiente);
    }
    if (this.#enviar({ t: 'ping', c })) this.#pingsPendientes.add(c);
  }

  #vigilar() {
    // Si la página se congeló (p. ej. cargando la arena en un celular lento), los mensajes están en espera de
    // procesarse: no es una caída. Se da un plazo nuevo en vez de sacar al jugador de la sala.
    const ahora = Date.now(), congelada = ahora - this.#ultimaVigilancia > 2 * INTERVALO_PING;
    this.#ultimaVigilancia = ahora;
    if (congelada) this.#ultimoMensaje = ahora;
    if (this.#venceReconectar !== null) {
      if (Date.now() >= this.#venceReconectar) this.#fallar('servidor_perdido', true);
      else this.#notificarConexion('reconectando');
    } else if (this.conectado || this.#enCola) {
      if (Date.now() - this.#ultimoMensaje > PLAZO_CONEXION) this.#caida();
      else this.#enviarPing();
    }
  }

  #recibir(texto) {
    let mensaje;
    try { mensaje = JSON.parse(texto); } catch { return; }
    if (!mensaje || typeof mensaje.t !== 'string') return;
    this.#ultimoMensaje = Date.now();
    switch (mensaje.t) {
      case 'sala': this.#vincular(mensaje); break;
      case 'cola':
        clearTimeout(this.#limiteApertura);
        this.#limiteApertura = null;
        this.#enCola = true;
        this.#emitir('cola', { arma: mensaje.arma, cruzado: mensaje.cruzado });
        break;
      case 'cola_info':
        if (this.#enCola) this.#emitir('cola_info', { segundos: mensaje.segundos, cruzado: mensaje.cruzado, ofrecerCruzado: mensaje.ofrecerCruzado });
        break;
      case 'estado': {
        if (!this.#vinculado) break;
        const { t, ...estado } = mensaje;
        if (!this.#referenciaTick && Number.isFinite(estado.tick)) {
          this.#referenciaTick = { tick: estado.tick, local: performance.now() };
        }
        this.#emitir('estado', estado);
        break;
      }
      case 'eventos':
        if (this.#vinculado && Array.isArray(mensaje.e)) this.#emitir('eventos', mensaje.e);
        break;
      case 'pong': this.#recibirPong(mensaje); break;
      case 'voz':
        if (this.#vinculado && mensaje.d && typeof mensaje.d === 'object') this.#emitir('voz', mensaje.d);
        break;
      case 'apuesta':
        if (this.#sala) { const { t, ...a } = mensaje; this.#sala.apuesta = a; this.#emitir('apuesta', a); }
        break;
      case 'liquidacion': { const { t, ...l } = mensaje; this.#emitir('liquidacion', l); break; }
      case 'error':
        this.#fallar(this.#sesion ? 'servidor_perdido' : mensaje.motivo, Boolean(this.#sesion), mensaje.arma);
        break;
      case 'cierre': this.#fallar(mensaje.motivo || 'servidor_detenido', true); break;
    }
  }

  #vincular({ codigo, token, id, lado, arma, publica, red, mapa, competitivo, apuesta, torneo, equipos, cupo, puesto, equipo }) {
    clearTimeout(this.#limiteApertura);
    this.#limiteApertura = null;
    this.#venceReconectar = null;
    this.#vinculado = true;
    this.#enCola = false;
    this.#sesion = { codigo, token };
    this.#solicitud = { t: 'volver', ...this.#sesion };
    this.#sala = { codigo, id, lado, arma, publica, red, mapa, competitivo, apuesta, torneo, equipos, cupo, puesto, equipo };
    guardarSesion(this.#sesion);
    this.#enviarPing();
    this.#emitir('sala', this.#sala);
    if (this.#vinculado) this.#notificarConexion('conectado');
  }

  #recibirPong({ c, tick }) {
    if (!this.#vinculado || !this.#pingsPendientes.delete(c) || !Number.isFinite(tick)) return;
    const ahora = performance.now();
    const idaYVuelta = ahora - c;
    if (this.#rttAnterior !== null) this.#variacion += (Math.abs(idaYVuelta - this.#rttAnterior) - this.#variacion) * 0.25;
    this.#rttAnterior = idaYVuelta;
    this.#latencia = this.#latencia === null ? idaYVuelta : this.#latencia * 0.75 + idaYVuelta * 0.25;
    this.#referenciaTick = { tick, local: c + idaYVuelta / 2 };
  }

  #cerrarSocket() {
    clearTimeout(this.#limiteApertura);
    this.#limiteApertura = null;
    const socket = this.#socket;
    this.#socket = null;
    this.#vinculado = false;
    this.#enCola = false;
    this.#rttAnterior = null;
    this.#variacion = 0;
    if (socket && socket.readyState < WebSocket.CLOSING) socket.close();
  }

  #caida() {
    this.#cerrarSocket();
    this.#latencia = null;
    this.#referenciaTick = null;
    this.#pingsPendientes.clear();
    if (!this.#sesion) {
      this.#fallar('sin_conexion', false);
      return;
    }
    if (this.#venceReconectar === null) {
      const plazo = this.#sala?.red?.plazo ?? RED.plazoReconexion;
      this.#venceReconectar = Date.now() + plazo * 1000;
      this.#notificarConexion('reconectando');
    }
    if (!this.#solicitud) return;
    this.#reintento = setTimeout(() => {
      this.#reintento = null;
      if (Date.now() >= this.#venceReconectar) this.#fallar('servidor_perdido', true);
      else this.#abrir();
    }, ESPERA_REINTENTO);
  }

  #reiniciar() {
    this.#cerrarSocket();
    clearTimeout(this.#reintento);
    clearInterval(this.#reloj);
    this.#reintento = null;
    this.#reloj = null;
    this.#venceReconectar = null;
    this.#solicitud = null;
    this.#sesion = null;
    this.#sala = null;
    this.#latencia = null;
    this.#referenciaTick = null;
    this.#pingsPendientes.clear();
    guardarSesion(null);
    this.#notificarConexion('desconectado');
  }

  #fallar(motivo, terminal, arma) {
    this.#reiniciar();
    this.#emitir(terminal ? 'cierre' : 'error', { motivo, arma, mensaje: TEXTOS[motivo] || 'Ocurrió un error de conexión.' });
  }
}
