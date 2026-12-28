// Paso de simulación de un jugador: movimiento, recarga, cadencia y disparo.
// Lo ejecutan el servidor autoritativo (que decide) y el cliente (que predice su propio jugador con el mismo código).
import { JUGADOR, CUCHILLO, TIEMPO_CAMBIO_ARMA, armaPorId } from './constantes.js';
import { crearEstadoJugador, pasoFisico } from './fisica.js';

export function crearJugadorSim(x, y, z, yaw, armaPrincipal) {
  const estado = crearEstadoJugador(x, y, z, yaw);
  const arma = armaPorId(armaPrincipal);
  return {
    estado,
    arma: arma.id,
    armaPrincipal: arma.id,
    salud: JUGADOR.saludMaxima,
    cargador: arma.cargador,
    reserva: arma.reserva,
    recarga: 0, // segundos que faltan para terminar de recargar (0 = no recarga)
    cadencia: 0, // segundos hasta poder volver a disparar
    rafaga: 0, // acumulado de disparos seguidos: abre la dispersión
    gatillo: false,
    gancho: false, // el clic derecho ya dio su gancho (hay que soltarlo para el siguiente)
    golpePendiente: 0, // segundos que faltan para que el gancho lanzado llegue al frente y haga daño (0 = ninguno)
    vivo: true,
  };
}

// Copia los campos simulados (para reconciliar la predicción del cliente con el servidor).
export function copiarSim(destino, origen) {
  Object.assign(destino.estado, origen.estado);
  for (const k of ['salud', 'cargador', 'reserva', 'recarga', 'cadencia', 'rafaga', 'vivo']) destino[k] = origen[k];
  destino.armaPrincipal = armaPorId(origen.armaPrincipal ?? destino.armaPrincipal).id;
  destino.arma = origen.arma === 'cuchillo' ? 'cuchillo' : destino.armaPrincipal;
  destino.gatillo = !!origen.gatillo;
  destino.gancho = !!origen.gancho;
  destino.golpePendiente = Number(origen.golpePendiente) || 0;
  return destino;
}

export function dispersion(j, apuntando) {
  if (j.arma === 'cuchillo') return 0;
  const s = j.estado, D = armaPorId(j.armaPrincipal).dispersion;
  const v = Math.hypot(s.vx, s.vz);
  // Precisa bajo el umbral (por eso conviene frenar antes de disparar); se abre rápido sobre él.
  const umbral = JUGADOR.umbralPrecision * JUGADOR.velocidadCorrer;
  const t = Math.min(1, Math.max(0, (v - umbral) / (JUGADOR.velocidadCorrer - umbral)));
  let d = D.base + (D.movimiento - D.base) * Math.sqrt(t);
  if (!s.enSuelo) d = D.aire;
  if (s.agachado || s.tendido) d *= D.factorAgachado;
  if (apuntando) d *= D.factorApuntar;
  return d + j.rafaga * 0.006;
}

// Factor de velocidad según el arma en la mano (cuchillo más rápido, francotirador con visor más lento).
export function factorMovimiento(j, apuntando = false) {
  if (j.arma === 'cuchillo') return CUCHILLO.factorMovimiento;
  const a = armaPorId(j.armaPrincipal);
  return (a.movilidad ?? 1) * (apuntando && puedeApuntar(j) ? a.movilidadApuntando ?? 1 : 1);
}

// Impacto recibido: el jugador pierde velocidad de golpe y la recupera en unos décimos de segundo.
export function frenarPorImpacto(j) {
  const s = j.estado;
  s.frenado = Math.max(s.frenado || 0, JUGADOR.frenadoImpacto);
  if (s.enSuelo) { s.vx *= 1 - JUGADOR.frenadoImpacto; s.vz *= 1 - JUGADOR.frenadoImpacto; }
}

export function puedeApuntar(j) {
  return j.arma !== 'cuchillo' && j.recarga <= 0;
}

// ent: { adelante, derecha, saltar, agachar, caminar, arrastrarse, inclinar, lanzar, yaw, pitch, disparar, apuntar, recargar, cambiarArma }
// ctx: { mover: bool (false en la cuenta regresiva), disparar: bool (solo con la ronda en juego) }
// Devuelve lo que pasó en este paso: { disparo: { dispersion } | null, inicioGolpe: 'gancho' | null, recargo, vacio }.
// El gancho se lanza en un paso (inicioGolpe: empieza la animación) y golpea unos pasos después (disparo).
export function pasoSim(j, ent, dt, mundo, ctx = { mover: true, disparar: true }) {
  const s = j.estado;
  if (!j.vivo) return pasoArma(j, ent, dt, ctx);
  if (Number.isFinite(ent.yaw)) s.yaw = ent.yaw;
  if (Number.isFinite(ent.pitch)) s.pitch = Math.max(-1.45, Math.min(1.45, ent.pitch));

  const mover = ctx.mover !== false;
  pasoFisico(s, {
    adelante: mover ? limitar(ent.adelante) : 0,
    derecha: mover ? limitar(ent.derecha) : 0,
    saltar: mover && !!ent.saltar,
    agachar: !!ent.agachar,
    caminar: !!ent.caminar,
    arrastrarse: !!ent.arrastrarse,
    inclinar: Math.sign(Number(ent.inclinar) || 0),
  }, dt, mundo, factorMovimiento(j, !!ent.apuntar), ctx.cuerpos);

  return pasoArma(j, ent, dt, ctx);
}

// La práctica local reutiliza esta parte después de medir su movimiento.
export function pasoArma(j, ent, dt, ctx) {
  const r = { disparo: null, inicioGolpe: null, recargo: false, vacio: false, apuntando: false };
  if (!j.vivo) { j.golpePendiente = 0; return r; }
  j.cadencia = Math.max(-1, j.cadencia - dt);
  j.rafaga = Math.max(0, j.rafaga - dt * 3);
  if (ent.cambiarArma) {
    j.arma = j.arma === 'cuchillo' ? j.armaPrincipal : 'cuchillo';
    j.recarga = 0;
    j.rafaga = 0;
    j.cadencia = Math.max(j.cadencia, TIEMPO_CAMBIO_ARMA);
    j.golpePendiente = 0; // guardar el cuchillo corta el gancho en el aire
  }
  const gatillo = !!ent.disparar;
  const nuevoPulso = gatillo && !j.gatillo;
  // Durante la previa se puede mantener el gatillo hasta que comience la ronda.
  j.gatillo = ctx.disparar !== false && gatillo;
  const puedeAtacar = gatillo && ctx.disparar !== false && j.cadencia <= 0;
  if (j.arma === 'cuchillo') {
    // Un gancho lanzado hace daño cuando la animación llega al frente (se apunta con la mira de ese instante).
    if (j.golpePendiente > 0) {
      j.golpePendiente -= dt;
      if (ctx.disparar === false) j.golpePendiente = 0;
      else if (j.golpePendiente <= 1e-6) {
        j.golpePendiente = 0;
        r.disparo = { arma: 'cuchillo', dispersion: 0, golpe: 'gancho' };
      }
    }
    // Gancho: cada clic derecho da un golpe; si llega durante otro golpe, sale apenas termina (si sigue apretado).
    if (!ent.apuntar) j.gancho = false;
    const listo = ctx.disparar !== false && j.cadencia <= 0;
    const golpe = listo && ent.apuntar && !j.gancho ? 'gancho' : puedeAtacar ? 'rapido' : null;
    if (golpe) {
      j.cadencia = CUCHILLO.golpes[golpe].intervalo;
      if (golpe === 'gancho') {
        j.gancho = true;
        j.golpePendiente = CUCHILLO.golpes.gancho.impacto;
        r.inicioGolpe = 'gancho';
      } else r.disparo = { arma: 'cuchillo', dispersion: 0, golpe };
    }
    return r;
  }

  const arma = armaPorId(j.armaPrincipal);
  // Recarga.
  if (j.recarga > 0) {
    j.recarga -= dt;
    if (j.recarga <= 0) {
      j.recarga = 0;
      const n = Math.min(arma.cargador - j.cargador, j.reserva);
      j.cargador += n; j.reserva -= n;
    }
  }
  const puedeRecargar = () => j.recarga <= 0 && j.cargador < arma.cargador && j.reserva > 0;
  // Con el cargador vacío la recarga parte sola, apenas termina el último disparo (o de sacar el arma).
  const vacia = j.cargador === 0 && j.cadencia <= 0;
  if ((ent.recargar || vacia) && puedeRecargar()) { j.recarga = arma.tiempoRecarga; r.recargo = true; }

  if (puedeAtacar && j.recarga <= 0 && (arma.automatico || nuevoPulso)) {
    if (j.cargador > 0) {
      r.disparo = { arma: arma.id, dispersion: dispersion(j, !!ent.apuntar) };
      j.cargador--;
      j.cadencia = arma.intervalo;
      j.rafaga = Math.min(3, j.rafaga + 0.5);
    } else {
      j.cadencia = 0.3; // sin reserva: solo el clic en vacío
      r.vacio = true;
    }
  }
  r.apuntando = !!ent.apuntar && puedeApuntar(j);
  return r;
}

function limitar(v) {
  const n = Number(v) || 0;
  return Math.max(-1, Math.min(1, n));
}

// Generador pseudoaleatorio con semilla (mulberry32): la dispersión del servidor es reproducible en las pruebas.
export function azarConSemilla(semilla = 1) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
