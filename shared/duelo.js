// Duelo autoritativo 1 vs 1 y 2 vs 2. El servidor decide movimiento, impactos, rondas y resultado.
// No depende de la red: recibe entradas y entrega instantáneas y eventos, así se puede probar sin sockets.
import { DUELO, armaPorId, rayosDeDisparo, danoPorZona } from './constantes.js';
import { clonarMundo, reiniciarDinamicos, danarCajas, alternarPuerta, estadoDinamicos, PUERTA } from './dinamicos.js';
import { puntoOjos, danoCaida } from './fisica.js';
import { crearJugadorSim, pasoSim, azarConSemilla, frenarPorImpacto } from './jugador.js';
import { resolverAtaque, direccionDisparo } from './impactos.js';
import { ECONOMIA, comprar, pagarRonda, premiarBaja, danoConChaleco } from './economia.js';
import { GRANADAS, CUENTA_OBJETO, crearGranada, pasoGranada, crearNube, pasoNube, cegueraDe, sinGranadas } from './granadas.js';
import { zonaEn, puntoBomba } from './mapas/construir.js';
import { aparicionEquipo, bandoDe, personajeDeBando, BANDOS, SEGUNDOS_ELECCION, SEGUNDOS_TRAS_CAMBIO } from './equipos.js';

export const RED = {
  hz: 60, // pasos de simulación por segundo (iguales en cliente y servidor)
  envioHz: 20, // instantáneas por segundo hacia los clientes
  cuentaRegresiva: 2, // segundos quietos al empezar cada ronda
  plazoReconexion: 30, // segundos que el duelo espera a un jugador caído antes de darlo por abandonado
  retrocesoMax: 0.25, // compensación de latencia: hasta cuántos segundos atrás se rebobina al rival
  presupuestoMax: 8, // entradas acumulables por jugador (absorbe saltos de red sin permitir acelerar)
  colaMax: 40,
};
export const PASO = 1 / RED.hz;
const LADOS = ['A', 'B'];
const otroLado = (l) => (l === 'A' ? 'B' : 'A');
const nuevasEstadisticas = () => ({ tiros: 0, impactos: 0, dano: { cabeza: 0, torso: 0, brazos: 0, piernas: 0 },
  bajas: 0, cabeza: 0, granadas: 0, rondas: 0, rondasConHumo: 0 });
// Antitrampas: el servidor ya decide movimiento, cadencia y si una bala atraviesa o no; aquí además se marcan
// patrones raros para revisión humana (nunca se sanciona solo con esto).
//  - giro brusco seguido de impacto en ≤ 2 ticks ("enganche" de mira asistida);
//  - porcentaje de impactos a la cabeza imposible de sostener.
export const ANTITRAMPAS = { giroBrusco: 1.1, ticksEnganche: 2, enganchesParaMarcar: 3, minimoImpactos: 15, cabezaMaxima: 0.8 };
const nuevasMarcas = () => ({ enganches: 0, impactosCabeza: 0, impactos: 0 });

export class Duelo {
  constructor({ mapa, semilla = Date.now(), aparicionesCercanas = false, equipos = false, eleccion = false, segundosEleccion = SEGUNDOS_ELECCION }) {
    this.mapa = clonarMundo(mapa); // copia propia: vidrio, madera destructible y puertas cambian por duelo
    this.puntoBomba = puntoBomba(mapa);
    this.equipos = equipos;
    this.cupo = equipos ? 4 : 2;
    // Con elección, la sala no carga la arena hasta que todos escogen bando y personaje (o se acaba el tiempo).
    this.eleccion = eleccion;
    this.eligiendo = eleccion;
    this.segundosEleccion = segundosEleccion;
    this.tEleccion = segundosEleccion;
    this.aparicionesCercanas = !equipos && aparicionesCercanas;
    this.azar = azarConSemilla(semilla);
    this.jugadores = [];
    this.fase = 'espera'; // espera → previa → jugando → fin_ronda → … → fin_duelo
    this.tick = 0;
    this.ronda = 0;
    this.puntos = { A: 0, B: 0 };
    this.empates = 0;
    this.tiempo = DUELO.duracionRonda;
    this.tFase = 0;
    this.resultado = null;
    this.resumenRondas = [];
    this.estadisticas = { A: nuevasEstadisticas(), B: nuevasEstadisticas() };
    this.marcas = {};
    this.eventos = [];
    this.historial = [];
    this.bloqueado = false;
    this.granadas = []; // en vuelo
    this.nubes = []; // humo activo
    this.idGranada = 0;
  }

  jugador(id) { return this.jugadores.find((j) => j.id === id); }
  get completa() { return this.jugadores.length === this.cupo; }
  rivalValido(j, id) { return this.completa && !this.eligiendo && this.jugador(id)?.lado === otroLado(j.lado); }
  get enCurso() { return this.fase !== 'espera' && this.fase !== 'fin_duelo'; }

  agregar({ id, nombre = 'Jugador', personaje = 'vega', control = 'pc', arma, requiereCarga = false }) {
    if (this.completa) throw new Error('sala_llena');
    // Los puestos se conservan si alguien abandona antes de empezar y otro ocupa su lugar.
    let lado, puesto;
    if (this.eleccion && !this.bloqueado) {
      // Entra al bando de su personaje si queda lugar. Con apuesta no: quien crea es A y quien se une confirma como B.
      lado = bandoDe(personaje);
      puesto = this.puestoLibre(lado);
    }
    if (puesto === undefined) {
      const asiento = Array.from({ length: this.equipos ? 4 : 2 }, (_, i) => i)
        .find(i => !this.jugadores.some(j => j.lado === LADOS[i % 2] && j.puesto === Math.floor(i / 2)));
      lado = LADOS[asiento % 2];
      puesto = Math.floor(asiento / 2);
    }
    if (!['risco', 'andes', 'condor'].includes(personaje)) personaje = 'vega';
    const j = {
      id, lado, puesto, nombre: String(nombre).slice(0, 16) || 'Jugador',
      personaje: this.eleccion ? personajeDeBando(lado, personaje) : personaje,
      elegido: false, quiere: null, // sala: ya confirmó; bando al que pidió cambiarse estando lleno
      control: control === 'tactil' ? 'tactil' : 'pc',
      armaPrincipal: armaPorId(arma).id,
      sim: null, cola: [], ultimaEnt: 0, presupuesto: 0, apuntando: false,
      conectado: true, tDesconexion: 0, revancha: false,
      requiereCarga, listo: !requiereCarga, cargaEstado: requiereCarga ? 'esperando' : 'listo',
      dinero: ECONOMIA.inicial, chaleco: false, granadas: sinGranadas(),
      cuenta: [0, 0, 0], // bajas, asistencias y muertes del duelo
    };
    this.colocar(j);
    this.jugadores.push(j);
    this.emitir({ tipo: 'entra', id });
    return j;
  }

  colocar(j) {
    const ap = this.equipos ? aparicionEquipo(this.mapa, j.lado, j.puesto) : this.mapa.apariciones[j.lado];
    const z = this.aparicionesCercanas ? ap.z - Math.sign(ap.z) * 2 : ap.z;
    j.sim = crearJugadorSim(ap.x, 0, z, ap.yaw, j.armaPrincipal);
    j.danadoPor = new Set(); // quiénes lo hirieron en esta ronda (asistencias)
  }

  // ------------------------------------------------------------------ elección de bando y personaje
  puestoLibre(lado) {
    return Array.from({ length: this.equipos ? 2 : 1 }, (_, i) => i).find(p => !this.jugadores.some(j => j.lado === lado && j.puesto === p));
  }

  elegir(id, { lado, personaje, listo } = {}) {
    const j = this.jugador(id);
    if (!j || !this.eligiendo || this.bloqueado || this.fase !== 'espera') return false;
    if (LADOS.includes(lado)) j.quiere = lado === j.lado ? null : lado;
    this.acomodar();
    if (BANDOS[j.lado].personajes.includes(personaje)) j.personaje = personaje;
    if (typeof listo === 'boolean') j.elegido = listo;
    return true;
  }

  // Quien creó la sala cambió el mapa o el arma: todos reaparecen y los demás confirman otra vez, con tiempo para verlo.
  ajustar(id, { mapa, arma }) {
    if (!this.eligiendo || this.fase !== 'espera') return false;
    if (mapa.id !== this.mapa.id) {
      this.mapa = clonarMundo(mapa);
      this.puntoBomba = puntoBomba(mapa);
    }
    for (const j of this.jugadores) {
      j.armaPrincipal = armaPorId(arma).id;
      if (j.id !== id && !j.sinEleccion) j.elegido = false;
      this.colocar(j);
    }
    this.tEleccion = Math.max(this.tEleccion, SEGUNDOS_TRAS_CAMBIO);
    return true;
  }

  // Cumple los cambios pedidos: directo si hay lugar; con el bando lleno, cuando alguien de allá pide el cambio contrario.
  acomodar() {
    const mover = (j, lado, puesto) => {
      Object.assign(j, { lado, puesto, quiere: null, elegido: false, personaje: personajeDeBando(lado, j.personaje) });
      this.colocar(j);
    };
    for (const j of this.jugadores) {
      if (!j.quiere) continue;
      const libre = this.puestoLibre(j.quiere);
      if (libre !== undefined) { mover(j, j.quiere, libre); this.acomodar(); return; } // el lugar que deja puede servirle a otro
      const otro = this.jugadores.find(o => o.lado === j.quiere && o.quiere === j.lado);
      if (!otro) continue;
      const { lado, puesto } = j;
      mover(j, otro.lado, otro.puesto);
      mover(otro, lado, puesto);
    }
  }

  // Sala 2 vs 2 a la que le falta uno: quien la creó (o quien lleva más tiempo en ella) puede partir con tres, 2 contra 1.
  // Si alguien sale antes de empezar, quitar() vuelve a abrir los cuatro puestos.
  iniciarConTres(id) {
    if (!this.equipos || this.fase !== 'espera' || this.cupo !== 4 || this.jugadores.length !== 3 || this.jugadores[0].id !== id) return false;
    this.cupo = 3;
    this.jugadores[0].elegido = true;
    return true;
  }

  // ------------------------------------------------------------------ conexión
  marcarListo(id, rival) {
    const j = this.jugador(id);
    if (this.fase === 'espera' && j?.conectado && this.rivalValido(j, rival)) {
      j.listo = true;
      j.cargaEstado = 'listo';
    }
  }

  informarCarga(id, rival, estado) {
    const j = this.jugador(id);
    if (this.fase === 'espera' && j?.conectado && !j.listo && this.rivalValido(j, rival)
        && ['descargando', 'preparando', 'error'].includes(estado)) j.cargaEstado = estado;
  }

  entrada(id, ent) {
    const j = this.jugador(id);
    if (!j || !ent || !Number.isInteger(ent.n) || ent.n <= (j.cola.at(-1)?.n ?? j.ultimaEnt)) return;
    if (ent.ronda !== undefined && ent.ronda !== this.ronda) return;
    j.cola.push(ent);
    if (j.cola.length > RED.colaMax) j.cola.shift();
  }

  desconectar(id) {
    const j = this.jugador(id);
    if (!j) return;
    if (this.fase === 'espera') { this.quitar(id); return; }
    if (!j.conectado) return;
    j.conectado = false;
    j.cola = [];
    j.tDesconexion = RED.plazoReconexion;
    this.emitir({ tipo: 'desconexion', id, plazo: RED.plazoReconexion });
  }

  reconectar(id) {
    const j = this.jugador(id);
    if (!j || j.conectado) return false;
    j.conectado = true;
    j.cola = [];
    j.presupuesto = 0;
    this.emitir({ tipo: 'reconexion', id });
    return true;
  }

  // Salir a propósito: con el duelo en curso cuenta como abandono y gana el otro.
  abandonar(id) {
    const j = this.jugador(id);
    if (!j) return;
    if (this.enCurso && this.completa) this.terminar({ tipo: 'abandono', ganador: otroLado(j.lado), perdedor: j.lado });
    else if (this.fase === 'espera') this.quitar(id);
    else j.conectado = false; // fin de duelo: ya no puede pedir revancha
  }

  quitar(id) {
    this.jugadores = this.jugadores.filter((j) => j.id !== id);
    if (this.fase === 'espera') {
      this.cupo = this.equipos ? 4 : 2;
      this.eligiendo = this.eleccion;
      if (this.eleccion) this.acomodar();
      for (const j of this.jugadores) {
        j.listo = !j.requiereCarga;
        j.cargaEstado = j.listo ? 'listo' : 'esperando';
      }
    }
    this.emitir({ tipo: 'sale', id });
  }

  pedirRevancha(id, cambiar = false, sortear = () => null) {
    const j = this.jugador(id);
    if (!j || this.fase !== 'fin_duelo' || this.resultado?.tipo === 'abandono') return false;
    if (j.revancha) return false;
    j.revancha = true;
    j.cambiarMapa = cambiar === true;
    this.emitir({ tipo: 'revancha', id, cambiar: j.cambiarMapa });
    if (this.completa && this.jugadores.every(o => o.revancha && o.conectado)) {
      const votos = this.jugadores.filter(o => o.cambiarMapa).length;
      const nuevo = votos > this.cupo / 2 && sortear();
      if (!nuevo || nuevo.id === this.mapa.id) this.iniciarDuelo();
      else {
        // Mantener los puestos y el reloj de red. Esperar la carga de TODOS antes de iniciar.
        this.mapa = clonarMundo(nuevo);
        this.puntoBomba = puntoBomba(nuevo);
        this.fase = 'espera';
        this.resultado = null;
        this.ronda = 0;
        this.tFase = 0;
        this.historial = [];
        this.granadas = [];
        this.nubes = [];
        this.bomba = false;
        this.puntos = { A: 0, B: 0 };
        for (const o of this.jugadores) {
          Object.assign(o, { revancha: false, cambiarMapa: false, ultimaEnt: 0, cola: [], preparacion: null,
            listo: !o.requiereCarga, cargaEstado: o.requiereCarga ? 'esperando' : 'listo' });
          this.colocar(o);
        }
      }
    }
    return true;
  }

  // ------------------------------------------------------------------ reglas
  iniciarDuelo() {
    this.ronda = 0;
    this.puntos = { A: 0, B: 0 };
    this.empates = 0;
    this.resultado = null;
    this.resumenRondas = [];
    this.estadisticas = { A: nuevasEstadisticas(), B: nuevasEstadisticas() };
    this.marcas = {};
    for (const j of this.jugadores) { j.revancha = false; j.cambiarMapa = false; j.dinero = ECONOMIA.inicial; j.chaleco = false; j.granadas = sinGranadas(); j.derrotasSeguidas = 0; j.cuenta = [0, 0, 0]; }
    this.emitir({ tipo: 'inicio_duelo' });
    this.nuevaRonda();
  }

  nuevaRonda() {
    this.ronda++;
    this.fase = 'previa';
    this.tFase = RED.cuentaRegresiva;
    this.tiempo = DUELO.duracionRonda;
    this.primerDanoMs = null;
    this.encuentro = null;
    this.ultimoImpacto = null;
    this.danoPorRonda = { A: 0, B: 0 };
    this.tiempoJugado = 0;
    this.bomba = false; // explotó: muerte súbita sin reloj hasta que alguien caiga
    this.tMuerteSubita = 0;
    this.historial = [];
    this.granadas = [];
    this.nubes = [];
    reiniciarDinamicos(this.mapa);
    for (const j of this.jugadores) {
      j.cola.length = 0;
      j.apuntando = false;
      j.preparacion = null;
      this.colocar(j);
    }
    this.emitir({ tipo: 'ronda', numero: this.ronda, empates: this.empates });
  }

  finRonda(res) {
    if (this.fase !== 'jugando') return;
    this.fase = 'fin_ronda';
    this.tFase = DUELO.pausaEntreRondas;
    if (res === 'empate') this.empates++;
    else {
      this.puntos[res]++; this.empates = 0;
      this.estadisticas[res].rondas++;
      if (this.humoEnRonda?.has(res)) this.estadisticas[res].rondasConHumo++;
    }
    this.humoEnRonda = null;
    this.resumenRondas.push({ numero: this.ronda, ganador: res, puntos: { ...this.puntos }, primerDanoMs: this.primerDanoMs,
      encuentro: this.encuentro, ultimoImpacto: this.ultimoImpacto, dano: { ...this.danoPorRonda } });
    for (const j of this.jugadores) pagarRonda(j, { gano: j.lado === res, murio: !j.sim.vivo });
    this.emitir({ tipo: 'fin_ronda', resultado: res, puntos: { ...this.puntos }, empates: this.empates });
  }

  revisarFin() {
    for (const l of LADOS) if (this.puntos[l] >= DUELO.rondasParaGanar) { this.terminar({ tipo: 'victoria', ganador: l }); return true; }
    if (this.empates >= DUELO.empatesConsecutivosParaCerrar) { this.terminar({ tipo: 'sin_ganador' }); return true; }
    return false;
  }

  terminar(resultado) {
    if (this.fase === 'fin_duelo') return;
    this.fase = 'fin_duelo';
    this.resultado = { ...resultado, puntos: { ...this.puntos }, rondas: this.ronda,
      resumen: { jugadores: this.estadisticas, rondas: this.resumenRondas } };
    const marcas = this.revisarMarcas();
    if (marcas) this.resultado.marcas = marcas;
    this.emitir({ tipo: 'fin_duelo', resultado: this.resultado });
  }

  // Compra validada por el servidor (fase, tiempo de compra, dinero). Devuelve el motivo del rechazo o null.
  comprar(id, articulo) {
    const j = this.jugador(id);
    if (!j || !j.conectado) return 'jugador';
    if (!j.sim.vivo) return 'muerto';
    const motivo = comprar(j, String(articulo), this.fase, DUELO.duracionRonda - this.tiempo);
    this.emitir(motivo ? { tipo: 'compra_rechazada', id, articulo, motivo }
      : { tipo: 'compra', id, articulo, dinero: j.dinero, chaleco: j.chaleco, granadas: { ...j.granadas } });
    return motivo;
  }

  // ------------------------------------------------------------------ simulación
  paso() {
    this.tick++;
    if (this.fase === 'espera') {
      if (this.eligiendo) {
        if (!this.completa || this.bloqueado) this.tEleccion = this.segundosEleccion;
        else if ((this.tEleccion -= PASO) <= 0 || this.jugadores.every(j => j.elegido)) {
          this.eligiendo = false;
          for (const j of this.jugadores) j.quiere = null;
        }
        return;
      }
      // bloqueado: el servidor espera algo antes de empezar (p. ej. que ambos confirmen y se reserve la apuesta).
      if (this.completa && !this.bloqueado && this.jugadores.every((j) => j.conectado && j.listo)) this.iniciarDuelo();
      return;
    }
    if (this.fase === 'fin_duelo') return;

    // Un jugador caído congela la ronda hasta que vuelva o venza el plazo.
    const caido = this.jugadores.find((j) => !j.conectado);
    if (caido) {
      caido.tDesconexion -= PASO;
      if (caido.tDesconexion <= 0) this.terminar({ tipo: 'abandono', ganador: otroLado(caido.lado), perdedor: caido.lado, motivo: 'plazo_reconexion' });
      return;
    }

    this.tFase -= PASO;
    if (this.fase === 'previa' && this.tFase <= 0) { this.fase = 'jugando'; this.emitir({ tipo: 'adelante' }); }
    else if (this.fase === 'jugando') {
      this.tiempoJugado += PASO;
      if (this.bomba) {
        // Muerte súbita: sin reloj; la ronda termina con la primera baja (o con el tope de seguridad).
        this.tMuerteSubita += PASO;
        if (this.tMuerteSubita >= DUELO.muerteSubitaMax) this.finRonda('empate');
      } else {
        this.tiempo -= PASO;
        if (this.tiempo <= 0) {
          this.tiempo = 0;
          this.bomba = true;
          this.emitir({ tipo: 'bomba', ...this.puntoBomba });
        }
      }
    } else if (this.fase === 'fin_ronda' && this.tFase <= 0) {
      if (!this.revisarFin()) this.nuevaRonda();
      if (this.fase === 'fin_duelo') return;
    }

    for (const j of this.jugadores) {
      // +2 %: una cola atrasada (saltos de red, relojes algo distintos) se vacía sola; acelerar sigue sin ser posible.
      j.presupuesto = Math.min(RED.presupuestoMax, j.presupuesto + 1.02);
      while (j.cola.length && j.presupuesto >= 1) {
        j.presupuesto--;
        this.procesar(j, j.cola.shift());
      }
    }
    this.pasoGranadas();

    this.historial.push({ tick: this.tick, pos: Object.fromEntries(this.jugadores.map((j) => [j.id, posicion(j.sim)])) });
    const max = Math.ceil(RED.retrocesoMax * RED.hz) + 4;
    if (this.historial.length > max) this.historial.splice(0, this.historial.length - max);
  }

  procesar(j, ent) {
    j.ultimaEnt = ent.n;
    // Giro entre dos entradas (en radianes, por el camino corto).
    if (Number.isFinite(ent.yaw) && Number.isFinite(j.ultimoYaw)) {
      const giro = Math.abs(Math.atan2(Math.sin(ent.yaw - j.ultimoYaw), Math.cos(ent.yaw - j.ultimoYaw)));
      if (giro > ANTITRAMPAS.giroBrusco) j.tickGiro = this.tick;
    }
    if (Number.isFinite(ent.yaw)) j.ultimoYaw = ent.yaw;
    if (typeof ent.linterna === 'boolean') j.linterna = ent.linterna; // solo se ve: no cambia el duelo
    if (this.fase === 'jugando' && j.sim.vivo && !j.preparacion &&
        Object.hasOwn(GRANADAS, ent.preparar) && j.granadas[ent.preparar] > 0) {
      j.granadas[ent.preparar]--;
      j.preparacion = { tipo: ent.preparar, t: 0 };
    }
    if (j.preparacion) ent = { ...ent, disparar: false, cambiarArma: false, apuntar: false, recargar: false };
    if (ent.usar) this.usarPuerta(j);
    const ctx = { mover: this.fase !== 'previa', disparar: this.fase === 'jugando' };
    ctx.cuerpos = this.jugadores.filter(o => o !== j && o.sim.vivo).map(o => o.sim.estado);
    const vy = j.sim.estado.vy;
    const r = pasoSim(j.sim, ent, PASO, this.mapa, ctx);
    const dano = ctx.disparar && j.sim.vivo ? danoCaida(j.sim.estado, vy) : 0;
    if (dano) {
      j.sim.salud = Math.max(0, j.sim.salud - dano);
      this.emitir({ tipo: 'dano', causa: 'caida', id: j.id, dano, salud: j.sim.salud });
      if (!j.sim.salud) {
        j.sim.vivo = false;
        j.cuenta[2]++;
        j.apuntando = false;
        this.emitir({ tipo: 'muerte', causa: 'caida', id: j.id, victima: posicion(j.sim) });
        if (!this.jugadores.some(o => o.lado === j.lado && o.sim.vivo)) this.finRonda(otroLado(j.lado));
        return;
      }
    }
    j.apuntando = r.apuntando;
    if (j.preparacion && j.preparacion.tipo === ent.lanzar) this.lanzar(j);
    if (r.recargo) this.emitir({ tipo: 'recarga', id: j.id, arma: j.sim.arma });
    // El gancho se ve desde que se lanza; su daño llega después, con el evento disparo.
    if (r.inicioGolpe) this.emitir({ tipo: 'golpe', id: j.id, golpe: r.inicioGolpe });
    if (r.disparo) this.disparar(j, ent, r.disparo);
  }

  // Abrir o cerrar la puerta más cercana (con una pausa corta para que no parpadee).
  usarPuerta(j) {
    if (!j.sim.vivo || this.fase === 'espera' || this.fase === 'fin_duelo') return;
    if (this.tick - (j.tickPuerta ?? -1e9) < PUERTA.espera * RED.hz) return;
    const r = alternarPuerta(this.mapa, j.sim.estado, this.jugadores.filter((o) => o.sim.vivo).map((o) => o.sim.estado));
    if (!r) return;
    j.tickPuerta = this.tick;
    this.emitir({ tipo: 'puerta', id: j.id, caja: r.id, abierta: r.abierta });
  }

  // Se descuenta una vez al comenzar. El tiempo lo marca el reloj del servidor.
  lanzar(j, enMano = false) {
    const { tipo, t } = j.preparacion;
    j.preparacion = null;
    this.estadisticas[j.lado].granadas++;
    if (tipo === 'humo') (this.humoEnRonda ??= new Set()).add(j.lado);
    const g = crearGranada(tipo, j.sim.estado, ++this.idGranada, this.mapa);
    g.t = t;
    g.quieta = enMano;
    this.granadas.push(g);
    if (!enMano) this.emitir({ tipo: 'granada', id: j.id, granada: { ...g } });
  }

  pasoGranadas() {
    for (const j of this.jugadores) {
      if (!j.preparacion) continue;
      if (!j.sim.vivo || this.fase !== 'jugando') { j.preparacion = null; continue; }
      // Una sola vez por tick, aunque hayan llegado varias entradas o ninguna.
      if (j.preparacion.t + PASO >= CUENTA_OBJETO - 1e-8) this.lanzar(j, true);
      else j.preparacion.t += PASO;
    }
    this.nubes = this.nubes.filter((n) => !pasoNube(n, PASO));
    this.granadas = this.granadas.filter((g) => {
      if (!pasoGranada(g, PASO, this.mapa)) return true;
      const punto = { x: g.x, y: g.y, z: g.z };
      if (g.tipo === 'humo') {
        const n = crearNube(g);
        this.nubes.push(n);
        this.emitir({ tipo: 'humo', granada: g.id, ...punto, nube: { ...n } });
      } else {
        const cegados = {};
        for (const o of this.jugadores) {
          const c = o.sim.vivo ? cegueraDe(o.sim.estado, [g.x, g.y, g.z], this.mapa) : 0;
          if (c > 0) cegados[o.id] = c;
        }
        this.emitir({ tipo: 'cegadora', granada: g.id, ...punto, cegados });
      }
      return false;
    });
  }

  // Posición del rival tal como la veía el tirador (compensación de latencia acotada).
  rebobinar(rival, vista) {
    if (!Number.isFinite(vista)) return rival.sim.estado;
    const minimo = this.tick - Math.ceil(RED.retrocesoMax * RED.hz);
    const t = Math.max(minimo, Math.min(this.tick, Math.round(vista)));
    const h = this.historial.find((e) => e.tick === t);
    return h?.pos[rival.id] ?? rival.sim.estado;
  }

  disparar(j, ent, { arma, dispersion, golpe }) {
    const estadisticas = this.estadisticas[j.lado];
    if (arma !== 'cuchillo') estadisticas.tiros++;
    const s = j.sim.estado;
    const origen = puntoOjos(s);
    const objetivos = this.jugadores.filter(o => o.lado !== j.lado && o.sim.vivo)
      .map(o => ({ id: o.id, vivo: true, estado: this.rebobinar(o, ent.vista) }));
    // Se agrupa por jugador. Un mismo evento puede alcanzar a dos rivales.
    const conos = arma === 'cuchillo' ? [dispersion] : rayosDeDisparo(armaPorId(arma), dispersion, () => this.azar() * 2 - 1);
    const impactos = new Map();
    conos.forEach((cono, i) => {
      const dir = direccionDisparo(s.yaw, s.pitch, cono, () => [this.azar() * 2 - 1, this.azar() * 2 - 1]);
      const r = resolverAtaque(this.mapa, objetivos, j.id, origen, dir, arma, golpe);
      this.emitir({
        tipo: 'disparo', id: j.id, arma, origen, dir, ...(golpe ? { golpe } : {}), ...(i ? { perdigon: i } : {}),
        impacto: r && { tipo: r.tipo, punto: r.punto, n: r.n, zona: r.zona, dano: r.dano, id: r.id, t: r.t, caja: r.caja, atravesadas: r.atravesadas },
      });
      if (arma !== 'cuchillo') {
        const a = armaPorId(arma);
        for (const caja of danarCajas(this.mapa, origen, dir, r ? r.t : a.alcance, danoPorZona('torso', a))) this.emitir({ tipo: 'rompe', caja });
      }
      if (r?.tipo !== 'jugador') return;
      const hit = impactos.get(r.id) ?? { rival: this.jugador(r.id), imp: r, victima: objetivos.find(o => o.id === r.id).estado, dano: 0, base: 0 };
      hit.dano += danoConChaleco(r.dano, r.zona, hit.rival.chaleco);
      hit.base += r.dano;
      if (r.zona === 'cabeza') hit.imp = r;
      impactos.set(r.id, hit);
    });
    if (!impactos.size) return;
    if (arma !== 'cuchillo') {
      const m = (this.marcas[this.equipos ? j.id : j.lado] ??= nuevasMarcas());
      m.impactos++;
      if ([...impactos.values()].some(hit => hit.imp.zona === 'cabeza')) m.impactosCabeza++;
      if (j.tickGiro !== undefined && this.tick - j.tickGiro <= ANTITRAMPAS.ticksEnganche) m.enganches++;
      estadisticas.impactos++;
    }
    for (const hit of impactos.values()) this.aplicarImpacto(j, arma, hit);
  }

  aplicarImpacto(j, arma, { rival, imp, victima, dano, base }) {
    const s = j.sim.estado;
    const estadisticas = this.estadisticas[j.lado];
    const instante = Math.round(this.tiempoJugado * 1000);
    const lugar = zonaEn(this.mapa, s.x, s.z);
    const efectivo = Math.min(rival.sim.salud, dano);
    this.primerDanoMs ??= instante;
    this.encuentro ??= { lado: j.lado, origen: lugar, destino: zonaEn(this.mapa, rival.sim.estado.x, rival.sim.estado.z) };
    this.ultimoImpacto = { lado: j.lado, zona: imp.zona, arma, dano: efectivo, instante };
    this.danoPorRonda[j.lado] += efectivo;
    estadisticas.dano[imp.zona] += efectivo;
    rival.sim.salud = Math.max(0, rival.sim.salud - dano);
    frenarPorImpacto(rival.sim);
    rival.danadoPor.add(j.id);
    this.emitir({ tipo: 'dano', id: rival.id, de: j.id, arma, zona: imp.zona, dano,
      ...(imp.atravesadas?.length ? { madera: true } : {}), chaleco: dano !== base, salud: rival.sim.salud });
    if (rival.sim.salud <= 0 && rival.sim.vivo) {
      rival.sim.vivo = false;
      estadisticas.bajas++;
      j.cuenta[0]++;
      rival.cuenta[2]++;
      // Asistencia: el compañero que hirió en esta ronda a quien cayó.
      for (const o of this.jugadores) if (o !== j && o.lado === j.lado && rival.danadoPor.has(o.id)) o.cuenta[1]++;
      if (imp.zona === 'cabeza' && arma !== 'cuchillo') estadisticas.cabeza++;
      const premio = premiarBaja(j);
      this.emitir({ tipo: 'muerte', id: rival.id, de: j.id, zona: imp.zona, arma, ...(premio ? { premio } : {}), autor: posicion(j.sim), victima });
      if (!this.jugadores.some(o => o.lado === rival.lado && o.sim.vivo)) this.finRonda(j.lado);
    }
  }

  // Lados con un patrón sospechoso (o null si no hay ninguno).
  revisarMarcas() {
    const A = ANTITRAMPAS, salida = {};
    for (const [lado, m] of Object.entries(this.marcas)) {
      const motivos = [];
      if (m.enganches >= A.enganchesParaMarcar) motivos.push(`${m.enganches} giros bruscos con impacto inmediato`);
      if (m.impactos >= A.minimoImpactos && m.impactosCabeza / m.impactos > A.cabezaMaxima) motivos.push(`${Math.round((m.impactosCabeza / m.impactos) * 100)} % de impactos a la cabeza`);
      if (motivos.length) salida[lado] = { ...m, motivos };
    }
    return Object.keys(salida).length ? salida : null;
  }

  // ------------------------------------------------------------------ salida
  emitir(e) { this.eventos.push({ ...e, tick: this.tick }); }
  tomarEventos() { const e = this.eventos; this.eventos = []; return e; }

  instantanea() {
    const eligiendo = this.eligiendo && this.fase === 'espera';
    const caido = this.jugadores.find((j) => !j.conectado && this.enCurso);
    return {
      mapa: this.mapa.id, tick: this.tick, fase: this.fase, tFase: this.tFase, tiempo: this.tiempo, ronda: this.ronda,
      equipos: this.equipos, cupo: this.cupo, bandos: this.eleccion, eligiendo, ...(eligiendo ? { tEleccion: Math.max(0, this.tEleccion) } : {}),
      puntos: { ...this.puntos }, empates: this.empates, resultado: this.resultado,
      bomba: this.bomba,
      nubes: this.nubes.map((n) => ({ ...n })),
      dinamicos: estadoDinamicos(this.mapa),
      pausa: caido ? { id: caido.id, resta: Math.max(0, caido.tDesconexion) } : null,
      jugadores: this.jugadores.map((j) => ({
        id: j.id, lado: j.lado, equipo: j.lado, puesto: j.puesto, nombre: j.nombre, personaje: j.personaje, control: j.control,
        conectado: j.conectado, listo: j.listo, cargaEstado: j.cargaEstado, revancha: j.revancha, cambiarMapa: !!j.cambiarMapa, ultimaEnt: j.ultimaEnt, apuntando: j.apuntando, linterna: !!j.linterna,
        estado: { ...j.sim.estado }, arma: j.sim.arma, armaPrincipal: j.armaPrincipal, gatillo: j.sim.gatillo, gancho: j.sim.gancho, golpePendiente: j.sim.golpePendiente,
        salud: j.sim.salud, cargador: j.sim.cargador, reserva: j.sim.reserva, recarga: j.sim.recarga,
        cadencia: j.sim.cadencia, rafaga: j.sim.rafaga, vivo: j.sim.vivo, dinero: j.dinero, chaleco: j.chaleco, cuenta: [...j.cuenta],
        granadas: { ...j.granadas }, preparacion: j.preparacion ? { ...j.preparacion } : null,
        ...(eligiendo ? { elegido: j.elegido, quiere: j.quiere } : {}),
      })),
    };
  }
}

// El cliente necesita sus entradas confirmadas y la animación del otro jugador.
export function limitarDatosRival(estado, id) {
  return { ...estado, jugadores: estado.jugadores.map((j) => {
    if (j.id === id) return j;
    const { ultimaEnt, gatillo, gancho, golpePendiente, cargador, reserva, dinero, cadencia, rafaga, granadas, preparacion, ...visible } = j;
    return visible;
  }) };
}

function posicion(sim) {
  const s = sim.estado;
  return { x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch: s.pitch, barrida: s.barrida, agachado: s.agachado, tendido: s.tendido, inclinacion: s.inclinacion || 0 };
}
