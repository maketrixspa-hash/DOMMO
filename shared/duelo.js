// Duelo autoritativo 1 contra 1 (entrega 2). Lo ejecuta el servidor: decide movimiento, impactos, rondas y resultado.
// No depende de la red: recibe entradas y entrega instantáneas y eventos, así se puede probar sin sockets.
import { DUELO, armaPorId, rayosDeDisparo, danoPorZona } from './constantes.js';
import { clonarMundo, reiniciarDinamicos, danarCajas, alternarPuerta, estadoDinamicos, PUERTA } from './dinamicos.js';
import { puntoOjos } from './fisica.js';
import { crearJugadorSim, pasoSim, azarConSemilla, frenarPorImpacto } from './jugador.js';
import { resolverAtaque, direccionDisparo } from './impactos.js';
import { ECONOMIA, comprar, pagarRonda, danoConChaleco } from './economia.js';
import { GRANADAS, crearGranada, pasoGranada, crearNube, pasoNube, cegueraDe, sinGranadas } from './granadas.js';
import { zonaEn } from './mapas/construir.js';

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
const DURACION_DESEMPATE = 15, CAPTURA = 2;
// Antitrampas: el servidor ya decide movimiento, cadencia y si una bala atraviesa o no; aquí además se marcan
// patrones raros para revisión humana (nunca se sanciona solo con esto).
//  - giro brusco seguido de impacto en ≤ 2 ticks ("enganche" de mira asistida);
//  - porcentaje de impactos a la cabeza imposible de sostener.
export const ANTITRAMPAS = { giroBrusco: 1.1, ticksEnganche: 2, enganchesParaMarcar: 3, minimoImpactos: 15, cabezaMaxima: 0.8 };
const nuevasMarcas = () => ({ enganches: 0, impactosCabeza: 0, impactos: 0 });

export class Duelo {
  constructor({ mapa, semilla = Date.now(), zonaDesempate = false, aparicionesCercanas = false }) {
    this.mapa = clonarMundo(mapa); // copia propia: vidrio, madera destructible y puertas cambian por duelo
    this.zonaDesempate = zonaDesempate ? mapa.zonaDesempate : null;
    this.aparicionesCercanas = aparicionesCercanas;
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
  rivalDe(j) { return this.jugadores.find((o) => o !== j); }
  get enCurso() { return this.fase !== 'espera' && this.fase !== 'fin_duelo'; }

  agregar({ id, nombre = 'Jugador', personaje = 'vega', control = 'pc', arma, requiereCarga = false }) {
    if (this.jugadores.length >= 2) throw new Error('sala_llena');
    const lado = LADOS.find((l) => !this.jugadores.some((j) => j.lado === l));
    const j = {
      id, lado, nombre: String(nombre).slice(0, 16) || 'Jugador',
      personaje: ['risco', 'andes', 'condor'].includes(personaje) ? personaje : 'vega',
      control: control === 'tactil' ? 'tactil' : 'pc',
      armaPrincipal: armaPorId(arma).id,
      sim: null, cola: [], ultimaEnt: 0, presupuesto: 0, apuntando: false,
      conectado: true, tDesconexion: 0, revancha: false,
      requiereCarga, listo: !requiereCarga, cargaEstado: requiereCarga ? 'esperando' : 'listo',
      dinero: ECONOMIA.inicial, chaleco: false, granadas: sinGranadas(),
    };
    this.colocar(j);
    this.jugadores.push(j);
    this.emitir({ tipo: 'entra', id });
    return j;
  }

  colocar(j) {
    const ap = this.mapa.apariciones[j.lado];
    const z = this.aparicionesCercanas ? ap.z - Math.sign(ap.z) * 2 : ap.z;
    j.sim = crearJugadorSim(ap.x, 0, z, ap.yaw, j.armaPrincipal);
  }

  // ------------------------------------------------------------------ conexión
  marcarListo(id, rival) {
    const j = this.jugador(id);
    if (this.fase === 'espera' && j?.conectado && rival && this.rivalDe(j)?.id === rival) {
      j.listo = true;
      j.cargaEstado = 'listo';
    }
  }

  informarCarga(id, rival, estado) {
    const j = this.jugador(id);
    if (this.fase === 'espera' && j?.conectado && !j.listo && rival && this.rivalDe(j)?.id === rival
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
    if (this.enCurso && this.jugadores.length === 2) this.terminar({ tipo: 'abandono', ganador: otroLado(j.lado), perdedor: j.lado });
    else if (this.fase === 'espera') this.quitar(id);
    else j.conectado = false; // fin de duelo: ya no puede pedir revancha
  }

  quitar(id) {
    this.jugadores = this.jugadores.filter((j) => j.id !== id);
    if (this.fase === 'espera') for (const j of this.jugadores) {
      j.listo = !j.requiereCarga;
      j.cargaEstado = j.listo ? 'listo' : 'esperando';
    }
    this.emitir({ tipo: 'sale', id });
  }

  pedirRevancha(id) {
    const j = this.jugador(id);
    if (!j || this.fase !== 'fin_duelo' || this.resultado?.tipo === 'abandono') return false;
    j.revancha = true;
    this.emitir({ tipo: 'revancha', id });
    if (this.jugadores.length === 2 && this.jugadores.every((o) => o.revancha && o.conectado)) this.iniciarDuelo();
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
    for (const j of this.jugadores) { j.revancha = false; j.dinero = ECONOMIA.inicial; j.chaleco = false; j.granadas = sinGranadas(); j.derrotasSeguidas = 0; }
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
    this.desempate = null;
    this.historial = [];
    this.granadas = [];
    this.nubes = [];
    reiniciarDinamicos(this.mapa);
    for (const j of this.jugadores) {
      j.cola.length = 0;
      j.apuntando = false;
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

  pasoDesempate() {
    const zona = this.zonaDesempate;
    const dentro = this.jugadores.filter(({ sim: { vivo, estado: { x, y, z } } }) => vivo && y < .9 && Math.hypot(x - zona.x, z - zona.z) <= zona.radio);
    const lado = dentro.length === 1 ? dentro[0].lado : null;
    const avance = lado && lado === this.desempate.lado ? this.desempate.avance + PASO : 0;
    this.desempate = { lado, avance, captura: CAPTURA };
    if (avance >= CAPTURA) this.finRonda(lado);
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
      // bloqueado: el servidor espera algo antes de empezar (p. ej. que ambos confirmen y se reserve la apuesta).
      if (this.jugadores.length === 2 && !this.bloqueado && this.jugadores.every((j) => j.listo)) this.iniciarDuelo();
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
      this.tiempo -= PASO;
      if (this.tiempo <= 0) {
        if (this.zonaDesempate && !this.desempate) {
          this.desempate = { lado: null, avance: 0, captura: CAPTURA };
          this.tiempo = DURACION_DESEMPATE;
        } else { this.tiempo = 0; this.finRonda('empate'); }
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
    if (this.fase === 'jugando' && this.desempate) this.pasoDesempate();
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
    if (GRANADAS[ent.lanzar]) this.lanzar(j, ent.lanzar);
    if (ent.usar) this.usarPuerta(j);
    const ctx = { mover: this.fase !== 'previa', disparar: this.fase === 'jugando' };
    const r = pasoSim(j.sim, ent, PASO, this.mapa, ctx);
    j.apuntando = r.apuntando;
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

  // Lanzar una granada: solo con la ronda en juego, vivo y si se tiene (se compró antes).
  lanzar(j, tipo) {
    if (this.fase !== 'jugando' || !j.sim.vivo || !(j.granadas[tipo] > 0)) return;
    j.granadas[tipo]--;
    this.estadisticas[j.lado].granadas++;
    if (tipo === 'humo') (this.humoEnRonda ??= new Set()).add(j.lado);
    const g = crearGranada(tipo, j.sim.estado, ++this.idGranada, this.mapa);
    this.granadas.push(g);
    this.emitir({ tipo: 'granada', id: j.id, granada: { ...g } });
  }

  pasoGranadas() {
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
    const rival = this.rivalDe(j);
    const objetivos = rival ? [{ id: rival.id, vivo: rival.sim.vivo, estado: this.rebobinar(rival, ent.vista) }] : [];
    // Escopeta: varios perdigones; el daño de todos se suma en un solo impacto.
    const conos = arma === 'cuchillo' ? [dispersion] : rayosDeDisparo(armaPorId(arma), dispersion, () => this.azar() * 2 - 1);
    let imp = null, danoTotal = 0, danoSinChaleco = 0;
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
      if (r?.tipo !== 'jugador' || !rival) return;
      danoTotal += danoConChaleco(r.dano, r.zona, rival.chaleco);
      danoSinChaleco += r.dano;
      if (!imp || r.zona === 'cabeza') imp = r; // la zona que se informa: la cabeza si algún perdigón llegó
    });
    if (!imp || !rival) return;
    imp = { ...imp, dano: danoSinChaleco };
    if (arma !== 'cuchillo') {
      const m = (this.marcas[j.lado] ??= nuevasMarcas());
      m.impactos++;
      if (imp.zona === 'cabeza') m.impactosCabeza++;
      if (j.tickGiro !== undefined && this.tick - j.tickGiro <= ANTITRAMPAS.ticksEnganche) m.enganches++;
    }
    const dano = danoTotal;
    const instante = Math.round(this.tiempoJugado * 1000);
    const lugar = zonaEn(this.mapa, s.x, s.z);
    const efectivo = Math.min(rival.sim.salud, dano);
    this.primerDanoMs ??= instante;
    this.encuentro ??= { lado: j.lado, origen: lugar, destino: zonaEn(this.mapa, rival.sim.estado.x, rival.sim.estado.z) };
    this.ultimoImpacto = { lado: j.lado, zona: imp.zona, arma, dano: efectivo, instante };
    this.danoPorRonda[j.lado] += efectivo;
    if (arma !== 'cuchillo') estadisticas.impactos++;
    estadisticas.dano[imp.zona] += efectivo;
    rival.sim.salud = Math.max(0, rival.sim.salud - dano);
    frenarPorImpacto(rival.sim);
    this.emitir({ tipo: 'dano', id: rival.id, de: j.id, arma, zona: imp.zona, dano,
      ...(imp.atravesadas?.length ? { madera: true } : {}), chaleco: dano !== imp.dano, salud: rival.sim.salud });
    if (rival.sim.salud <= 0 && rival.sim.vivo) {
      rival.sim.vivo = false;
      estadisticas.bajas++;
      if (imp.zona === 'cabeza' && arma !== 'cuchillo') estadisticas.cabeza++;
      this.emitir({ tipo: 'muerte', id: rival.id, de: j.id, zona: imp.zona });
      this.finRonda(j.lado);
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
    const caido = this.jugadores.find((j) => !j.conectado && this.enCurso);
    return {
      tick: this.tick, fase: this.fase, tFase: this.tFase, tiempo: this.tiempo, ronda: this.ronda,
      puntos: { ...this.puntos }, empates: this.empates, resultado: this.resultado,
      desempate: this.fase === 'jugando' ? this.desempate : null,
      nubes: this.nubes.map((n) => ({ ...n })),
      dinamicos: estadoDinamicos(this.mapa),
      pausa: caido ? { id: caido.id, resta: Math.max(0, caido.tDesconexion) } : null,
      jugadores: this.jugadores.map((j) => ({
        id: j.id, lado: j.lado, nombre: j.nombre, personaje: j.personaje, control: j.control,
        conectado: j.conectado, listo: j.listo, cargaEstado: j.cargaEstado, revancha: j.revancha, ultimaEnt: j.ultimaEnt, apuntando: j.apuntando,
        estado: { ...j.sim.estado }, arma: j.sim.arma, armaPrincipal: j.armaPrincipal, gatillo: j.sim.gatillo, gancho: j.sim.gancho, golpePendiente: j.sim.golpePendiente,
        salud: j.sim.salud, cargador: j.sim.cargador, reserva: j.sim.reserva, recarga: j.sim.recarga,
        cadencia: j.sim.cadencia, rafaga: j.sim.rafaga, vivo: j.sim.vivo, dinero: j.dinero, chaleco: j.chaleco,
        granadas: { ...j.granadas },
      })),
    };
  }
}

// El cliente necesita sus entradas confirmadas y la animación del otro jugador.
export function limitarDatosRival(estado, id) {
  return { ...estado, jugadores: estado.jugadores.map((j) => {
    if (j.id === id) return j;
    const { ultimaEnt, gatillo, gancho, golpePendiente, cargador, reserva, dinero, cadencia, rafaga, granadas, ...visible } = j;
    return visible;
  }) };
}

function posicion(sim) {
  const s = sim.estado;
  return { x: s.x, y: s.y, z: s.z, yaw: s.yaw, agachado: s.agachado, tendido: s.tendido, inclinacion: s.inclinacion || 0 };
}
