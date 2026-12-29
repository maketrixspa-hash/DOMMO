import { ajustarTexturas } from './render/memoria.js';
import * as THREE from 'three';
import { Personaje } from './render/personaje.js';
import { Juego, golpeDeMuerte } from './juego.js';
import { armaPorId, DUELO, TEXTO_META } from '../../shared/constantes.js';
import { PASO, RED } from '../../shared/duelo.js';
import { alturaOjos, puntoOjos } from '../../shared/fisica.js';
import { copiarSim, crearJugadorSim, pasoSim, puedeApuntar } from '../../shared/jugador.js';
import { motivoRechazo } from '../../shared/economia.js';
import { BANDOS } from '../../shared/equipos.js';
import { gruposTabla } from './tablaJugadores.js';
import { jugadorEnMira } from './nombreEnMira.js';
import { sinGranadas } from '../../shared/granadas.js';
import { aplicarEstadoDinamicos } from '../../shared/dinamicos.js';
import { zonaRuidosa } from '../../shared/mapas/construir.js';
import { nuevoRetroceso, aplicarDisparo, pasoRetroceso, sacudidaCamara } from '../../shared/retroceso.js';

const ENTRADAS_POR_ENVIO = Math.round(RED.hz / RED.envioHz);
const RETARDO_RIVAL = Math.round(0.1 * RED.hz);
const CAMPOS_INTERPOLADOS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'pitch', 'inclinacion'];
const ESPERA_COMPANERO = 1200; // ms viendo la propia caída antes de pasar a la cámara del compañero
const limitarPitch = (pitch) => Math.max(-1.45, Math.min(1.45, pitch));
const golpeDe = (e) => (e.causa === 'caida' ? 'desplome' : e.zona === 'cabeza' ? 'balazo_cabeza' : 'balazo');
const otroLado = (lado) => (lado === 'A' ? 'B' : 'A');

export class JuegoEnLinea extends Juego {
  constructor({ red, alReiniciarDuelo, ...opciones }) {
    super(opciones);
    this.red = red;
    this.alReiniciarDuelo = alReiniciarDuelo;
    this.enLinea = true;
  }

  iniciar({ id, estado, ...opciones }) {
    this.id = id;
    this.fase = 'espera';
    this.instantanea = null;
    this.pendientes = [];
    this.lote = [];
    this.remotos = new Map();
    this.equipos = !!estado?.equipos;
    this.historialRepeticion = [];
    this.ultimaRepeticion = null;
    this.ultimaEnt = 0;
    this.tickVista = 0;
    this.entradaBloqueada = false;
    this.esperandoEstado = true;
    this.conexion = null;
    this.avisoPausa = '';
    this.mostradoFin = false;
    this.esperaRonda = false;
    const propio = estado?.jugadores.find((j) => j.id === id);
    const remoto = estado?.jugadores.find(j => j.lado !== propio?.lado);
    this.estadoInicial = estado;
    super.iniciar({
      ...opciones,
      arma: propio?.armaPrincipal ?? opciones.arma,
      armaRival: remoto?.armaPrincipal ?? opciones.armaRival,
    });
    this.estadoInicial = null;
    if (estado) this.recibirEstado(estado);
  }

  // En 2 vs 2 el compañero y el segundo rival entran a la escena antes de prepararla, no con la partida andando.
  prepararEfectos() {
    const e = this.estadoInicial, rival = e?.jugadores.find((j) => j.lado !== this.lado);
    if (rival && this.modeloRival) this.sincronizarRemotos(e, rival, true);
    super.prepararEfectos();
  }

  personajesEnEscena() {
    return [...new Set([...super.personajesEnEscena(), ...[...this.remotos.values()].map((r) => r.modelo)])];
  }

  reiniciarCamaraMuerte() {
    this.viendo = this.tCaida = null;
    super.reiniciarCamaraMuerte();
  }

  nuevaRonda() {
    this.reiniciarCamaraMuerte();
    const aparicion = this.mapa.apariciones[this.lado];
    const otra = this.mapa.apariciones[otroLado(this.lado)];
    this.yo = crearJugadorSim(aparicion.x, 0, aparicion.z, aparicion.yaw, this.armaPrincipal);
    this.rival = {
      ...crearJugadorSim(otra.x, 0, otra.z, otra.yaw, this.armaRival),
      velocidad: 0, velocidadLateral: 0, pasos: 0,
    };
    this.yawMirada = aparicion.yaw;
    this.pitchMirada = 0;
    this.retro = nuevoRetroceso();
    this.apuntando = false;
    this.ojoSuave = alturaOjos(this.yo.estado);
    this.tiempo = 0;
    this.distPaso = 0;
  }

  bloquearEntrada(bloqueada) {
    this.entradaBloqueada = bloqueada;
    this.entrada.reiniciar();
  }

  revancha(cambiar) { return this.red.revancha(cambiar); }

  // La compra la decide el servidor; aquí solo se evita mandar pedidos que sabemos rechazados.
  intentarCompra(articulo) {
    const motivo = motivoRechazo({ ...this.cuenta, vivo: this.yo.vivo }, articulo, this.fase, DUELO.duracionRonda - this.tiempo);
    if (motivo) this.compraRechazada(motivo);
    else if (!this.red.comprar(articulo)) this.compraRechazada('red');
  }

  recibirConexion(info) {
    this.conexion = info;
    if (info.estado !== 'conectado') {
      this.esperandoEstado = true;
      this.acumulado = 0;
      this.lote.length = this.pendientes.length = 0;
      this.entrada.reiniciar();
    }
  }

  recibirEstado(estado) {
    const yo = estado.jugadores.find((j) => j.id === this.id);
    const rival = estado.jugadores.find(j => j.lado !== this.lado);
    if (!yo || !rival || estado.tick < (this.instantanea?.tick ?? 0)) return;
    const veniaDelFin = this.mostradoFin && estado.fase !== 'fin_duelo';
    const cambioRonda = estado.ronda !== this.ronda || veniaDelFin;
    const comienzaPausa = estado.pausa && !this.instantanea?.pausa;
    const resincronizar = cambioRonda || this.esperandoEstado;
    const nuevoApoyo = !this.instantanea || resincronizar;
    this.instantanea = estado;
    // Vidrio roto, madera destruida y puertas: el servidor manda el estado completo; se aplican las diferencias.
    if (estado.dinamicos) for (const c of aplicarEstadoDinamicos(this.mapa, estado.dinamicos)) this.cambioDinamico(c);
    this.bomba = !!estado.bomba && estado.fase === 'jugando';
    this.instanteEstado = performance.now();
    this.fase = estado.fase;
    this.ronda = estado.ronda;
    this.esperaRonda = false;
    this.esperandoEstado = false;
    this.puntos = [estado.puntos[this.lado], estado.puntos[otroLado(this.lado)]];
    this.nombreRival = rival.nombre;
    this.cuenta = { dinero: yo.dinero ?? 0, chaleco: !!yo.chaleco, granadas: { ...sinGranadas(), ...yo.granadas } };
    if (resincronizar) this.posicionPrevia = null;
    if (cambioRonda) { this.limpiarGranadas(); this.reiniciarCamaraMuerte(); }
    for (const n of estado.nubes ?? []) this.granadasVista?.nube(n); // al reconectar, el humo que ya estaba
    this.idRemoto = rival.id;
    if (veniaDelFin) {
      this.mostradoFin = false;
      this.alReiniciarDuelo?.();
      this.ultimaRepeticion = null;
    }

    if (cambioRonda || comienzaPausa) this.historialRepeticion.length = 0;
    if (estado.fase === 'jugando' && !estado.pausa && this.historialRepeticion.at(-1)?.tick !== estado.tick) {
      this.historialRepeticion.push({ tick: estado.tick,
        jugadores: [yo, ...estado.jugadores.filter(j => j.id !== yo.id)].map(({ id, lado, estado: { x, z, yaw }, salud }) => ({ id, lado, x, z, yaw, salud })) });
      while (estado.tick - this.historialRepeticion[0].tick > 4 * RED.hz) this.historialRepeticion.shift();
    }
    if (estado.fase === 'fin_ronda' && this.historialRepeticion.length) {
      this.ultimaRepeticion = { mapa: this.mapa, cuadros: [...this.historialRepeticion, { tick: estado.tick,
        jugadores: [yo, ...estado.jugadores.filter(j => j.id !== yo.id)].map(({ id, lado, estado: { x, z, yaw }, salud }) => ({ id, lado, x, z, yaw, salud })) }] };
      this.historialRepeticion.length = 0;
    }

    const vivoAntes = this.yo.vivo;
    copiarSim(this.yo, yo);
    this.ultimaEnt = Math.max(this.ultimaEnt, yo.ultimaEnt);
    const contexto = this.contexto(estado.jugadores.filter(j => j.id !== this.id && j.vivo).map(j => j.estado));
    if (resincronizar) {
      this.lote.length = this.pendientes.length = 0;
      this.yawMirada = yo.estado.yaw;
      this.pitchMirada = yo.estado.pitch;
      this.retro = nuevoRetroceso();
      this.ojoSuave = yo.estado.y + (yo.vivo ? alturaOjos(yo.estado) : 0.28);
      this.apuntando = !!yo.apuntando;
      this.acumulado = 0;
      this.distPaso = 0;
      if (yo.vivo) this.brazos.sacar();
    } else if (comienzaPausa) {
      this.lote.length = this.pendientes.length = 0;
      this.acumulado = 0;
    } else {
      this.pendientes = this.pendientes.filter((e) => e.n > yo.ultimaEnt);
      if (!estado.pausa && this.fase !== 'fin_duelo') {
        for (const e of this.pendientes) this.apuntando = pasoSim(this.yo, e, PASO, this.mapa, contexto).apuntando;
      }
      if (!vivoAntes && yo.vivo) this.brazos.sacar();
    }
    this.apuntando &&= this.yo.vivo && puedeApuntar(this.yo);

    if (yo.preparacion && !this.pendientes.some(e => e.lanzar) && (resincronizar || this.preparacion)) {
      this.granadaEnMano = yo.preparacion.tipo;
      this.preparacion = { ...yo.preparacion };
    } else if (!yo.preparacion && !this.pendientes.some(e => e.preparar) && this.preparacion) {
      this.granadaEnMano = this.preparacion = null;
    }

    this.sincronizarRemotos(estado, rival, nuevoApoyo);

    if (cambioRonda && estado.fase === 'previa') {
      this.avisarLinterna();
      this.hud.centro(`Ronda ${estado.ronda}<small>${estado.empates ? `Empates seguidos: ${estado.empates}` : TEXTO_META}</small>`, 2);
      this.audio.aviso('tic');
    }
    if (estado.resultado) this.finAutoritativo(estado.resultado);
  }

  // El primer rival conserva las referencias de Juego. Todos los demás usan
  // exactamente la misma interpolación, incluidos el compañero y el segundo rival.
  sincronizarRemotos(estado, principal, reiniciar) {
    this.idRemoto = principal.id;
    if (reiniciar) this.tickVista = Math.max(0, estado.tick - RETARDO_RIVAL);
    for (const j of estado.jugadores) {
      if (j.id === this.id) continue;
      let remoto = this.remotos.get(j.id);
      if (!remoto) {
        const base = j.id === principal.id;
        const aliado = j.lado === this.lado;
        const modelo = base ? this.modeloRival : new Personaje(j.personaje, { sombras: this.sombras, arma: j.armaPrincipal });
        if (!base) {
          ajustarTexturas(modelo.grupo, this.calidad);
          this.escena.add(modelo.grupo);
        }
        const sim = base ? this.rival : { ...crearJugadorSim(0, 0, 0, 0, j.armaPrincipal), pasos: 0 };
        remoto = { modelo, sim, aliado, historial: [], nombre: j.nombre, personaje: j.personaje, id: j.id };
        if (aliado) {
          // Marcador pequeño con prueba de profundidad. No atraviesa paredes.
          remoto.marca = new THREE.Mesh(new THREE.ConeGeometry(.108, .155, 4), new THREE.MeshBasicMaterial({ color: 0x58ffdf }));
          remoto.marca.rotation.z = Math.PI;
          this.escena.add(remoto.marca);
        }
        this.remotos.set(j.id, remoto);
      }
      const { sim, modelo, historial } = remoto;
      if (reiniciar || !historial.length) {
        historial.length = 0;
        copiarSim(sim, j);
        sim.pasos = 0;
      }
      if (j.vivo && (!sim.vivo || reiniciar)) modelo.revivir();
      if (!j.vivo && (sim.vivo || reiniciar)) modelo.morir();
      sim.vivo = j.vivo;
      sim.salud = j.salud;
      sim.arma = j.arma ?? j.armaPrincipal;
      sim.apuntando = !!j.apuntando;
      sim.linterna = !!j.linterna;
      if (historial.at(-1)?.tick === estado.tick) historial.pop();
      historial.push({ tick: estado.tick, estado: j.estado });
      if (historial.length > RED.envioHz) historial.shift();
    }
    if (estado.equipos) {
      const vivos = lado => {
        const equipo = estado.jugadores.filter(j => j.lado === lado);
        return equipo.filter(j => j.vivo).length + '/' + equipo.length; // con tres jugadores un lado es de uno
      };
      this.etiquetasEquipo = [(estado.bandos ? BANDOS[this.lado].nombre.toUpperCase() : 'EQUIPO ' + this.lado) + ' · ' + vivos(this.lado), 'RIVALES · ' + vivos(otroLado(this.lado))];
    }
  }

  dibujar(dt) {
    for (const { sim, modelo, marca } of this.remotos.values()) {
      if (modelo === this.modeloRival) continue;
      const s = sim.estado;
      modelo.grupo.position.set(s.x, s.y, s.z);
      modelo.grupo.rotation.y = s.yaw;
      modelo.equiparArma(sim.arma);
      modelo.actualizar(dt, { mapa: this.mapa, adelante: sim.velocidad, derecha: sim.velocidadLateral, agachado: s.agachado,
        tendido: s.tendido, barrida: s.barrida, enSuelo: s.enSuelo, pitch: s.pitch, inclinacion: s.inclinacion || 0 });
      if (marca) {
        marca.visible = sim.vivo && !this.camaraMuerte && !this.viendo;
        marca.position.set(s.x, s.y + alturaOjos(s) + .52, s.z);
      }
    }
    super.dibujar(dt);
    this.dibujarNombres();
  }

  // Tabla: mientras se mantiene la tecla (o el botón del celular) y al cerrar cada ronda. Nombre: a quien se apunta.
  dibujarNombres() {
    const e = this.instantanea, repeticion = !!this.camaraMuerte;
    const ver = e && (this.entrada.mantener.tabla || (this.fase === 'fin_ronda' && !repeticion));
    this.hud.tablaJugadores(ver ? gruposTabla(e.jugadores, this.id, { bandos: e.bandos }) : null);
    if (repeticion || ver || this.hud.tCiego > 0 || !['previa', 'jugando'].includes(this.fase)) return this.hud.nombreEnMira(null);
    const vistos = [];
    for (const r of this.remotos.values()) {
      if (r.sim.vivo && r !== this.viendo) vistos.push({ nombre: r.nombre, aliado: r.aliado, estado: r.sim.estado });
    }
    const dir = this.camara.getWorldDirection(this.dirNombre ??= new THREE.Vector3());
    this.hud.nombreEnMira(jugadorEnMira(this.camara.position.toArray(), dir.toArray(), vistos, this.mapa.cajas, e?.nubes));
  }

  // ------------------------------------------------------------------ cámara del compañero (2 vs 2)
  oyente() { return this.viendo?.sim.estado ?? this.yo.estado; }

  // Al caer se sigue la ronda por los ojos del compañero vivo, hasta la repetición del cierre o la ronda siguiente.
  mirarCompanero(dt, aspecto) {
    const aliado = !this.yo.vivo && this.equipos && ['jugando', 'fin_ronda'].includes(this.fase)
      && performance.now() - (this.tCaida ?? -Infinity) > ESPERA_COMPANERO
      ? [...this.remotos.values()].find(r => r.aliado && r.sim.vivo) : null;
    if (!aliado) {
      if (this.viendo) { this.viendo = null; this.hud.camaraMuerte(false); }
      return null;
    }
    const { sim } = aliado, s = sim.estado, [x, y, z] = puntoOjos(s);
    if (this.viendo !== aliado) {
      this.viendo = aliado;
      this.vistaCompanero = { y, fov: this.opciones.fov, brazos: this.brazosDe(aliado.personaje, sim.armaPrincipal) };
      this.vistaCompanero.brazos.subida = 1;
      this.hud.centro('', 0);
    }
    const v = this.vistaCompanero, zoom = sim.apuntando && sim.arma !== 'cuchillo' && !v.brazos.cerrojando ? armaPorId(sim.armaPrincipal).zoom : 1;
    v.y += (y - v.y) * (1 - Math.exp(-16 * dt)); // suaviza escalones y agacharse, como en la vista propia
    v.fov += (this.opciones.fov * zoom - v.fov) * Math.min(1, dt * 14);
    this.camara.position.set(x, v.y, z);
    this.camara.rotation.set(s.pitch, s.yaw, -(s.inclinacion || 0) * .14);
    this.camara.fov = v.fov;
    this.camara.updateProjectionMatrix();
    v.brazos.actualizar(dt, { ...s, arma: sim.arma, apuntando: sim.apuntando, velocidad: Math.hypot(s.vx, s.vz), aspecto });
    this.hud.camaraMuerte(true, `${aliado.nombre} · ${Math.ceil(sim.salud)} de salud`, true);
    return { modelo: aliado.modelo, brazos: v.brazos, telescopica: zoom !== 1 && sim.armaPrincipal === 'sniper' && v.brazos.apuntar > .75 };
  }

  contexto(cuerpos = [...this.remotos.values()].filter(r => r.sim.vivo).map(r => r.sim.estado)) {
    return { cuerpos, mover: this.fase !== 'previa', disparar: this.fase === 'jugando' };
  }

  cuadro(dt) {
    this.actualizarReloj();
    if (this.fase === 'espera' || this.fase === 'fin_duelo') return;
    if (this.entrada.consumir('comprar') && !this.entradaBloqueada) this.intentarCompra('chaleco');
    const puedeSimular = this.red.conectado && !this.esperandoEstado && !this.esperaRonda && !this.instantanea?.pausa;
    if (puedeSimular && this.yo.vivo) {
      this.acumulado += dt;
      let pasos = 0;
      while (this.acumulado >= PASO && pasos < 6) {
        this.guardarPosicion();
        this.pasoEnLinea();
        this.acumulado -= PASO;
        pasos++;
      }
    } else {
      this.acumulado = 0;
      this.entrada.tomarMirada();
    }
    for (const remoto of this.remotos.values()) this.interpolarRival(puedeSimular, remoto);
    this.revisarInterior(dt);
    this.actualizarEfectos(dt);
    this.escenario?.animar?.(dt);
    this.dibujar(dt);
  }

  actualizarReloj() {
    this.hud.estadoRed(this.red.latencia, this.red.variacion);
    const estado = this.instantanea;
    if (!estado) return;
    const pausa = estado.pausa;
    const desconectado = !this.red.conectado || this.esperandoEstado;
    const transcurrido = Math.max(0, (performance.now() - this.instanteEstado) / 1000);
    const cuenta = estado.fase === 'jugando' && !pausa && !desconectado;
    this.tiempo = Math.max(0, estado.tiempo - (cuenta ? Math.min(0.25, transcurrido) : 0));

    let aviso = '';
    if (estado.fase !== 'fin_duelo') {
      if (desconectado && this.conexion?.estado === 'reconectando') {
        aviso = `Reconectando… (${Math.ceil(this.conexion.resta ?? RED.plazoReconexion)} s)`;
      } else if (pausa?.id && pausa.id !== this.id) {
        aviso = `Jugador desconectado · esperando (${Math.ceil(pausa.resta)} s)`;
      }
    }
    if (aviso !== this.avisoPausa) {
      this.avisoPausa = aviso;
      this.hud.pausaRed(aviso);
    }
  }

  pasoEnLinea() {
    // El servidor limita las entradas adelantadas. Si llegan tarde, espera una confirmación
    // en lugar de predecir una cola que el servidor acabaría descartando.
    if (this.pendientes.length >= RED.colaMax) return;
    const e = this.entrada, s = this.yo.estado;
    const [dy, dp] = e.tomarMirada();
    if (!this.entradaBloqueada) this.revisarLinterna();
    const cambiarArma = this.cicloArma(!this.entradaBloqueada && e.consumir('cambiarArma'));
    const apuntar = !this.entradaBloqueada && e.mantener.apuntar && !this.granadaEnMano;
    const zoom = apuntar && !cambiarArma && !this.brazos.cerrojando && puedeApuntar(this.yo) ? armaPorId(this.yo.armaPrincipal).zoom : 1;
    pasoRetroceso(this.retro, this.yo.armaPrincipal, PASO);
    if (!this.entradaBloqueada) {
      this.yawMirada += dy * zoom;
      this.pitchMirada = limitarPitch(this.pitchMirada + dp * zoom);
      this.brazos.mover(dy * 600, dp * 600);
    }

    const movimiento = this.entradaBloqueada ? { adelante: 0, derecha: 0 } : e.movimiento();
    const env = {
      n: ++this.ultimaEnt, ronda: this.ronda, ...movimiento, vista: Math.round(this.tickVista),
      yaw: this.yawMirada + this.retro.yaw, pitch: limitarPitch(this.pitchMirada + this.retro.pitch),
      apuntar, cambiarArma,
      agachar: !this.entradaBloqueada && e.mantener.agachar,
      arrastrarse: !this.entradaBloqueada && e.mantener.arrastrarse,
      caminar: !this.entradaBloqueada && e.mantener.caminar,
      inclinar: this.entradaBloqueada ? 0 : e.inclinar(),
      saltar: !this.entradaBloqueada && e.consumir('saltar'),
      ...this.cuentaObjeto(PASO),
      recargar: !this.entradaBloqueada && e.consumir('recargar'),
      usar: (!this.entradaBloqueada && e.consumir('usar')) || undefined, // abrir o cerrar puertas: lo decide el servidor
      disparar: !this.entradaBloqueada && this.gatilloArma(),
      linterna: this.linternas ? this.linterna : undefined,
    };
    if (env.usar && this.yo.vivo) this.avisoSinPuerta();
    const { x, z } = s;
    const r = pasoSim(this.yo, env, PASO, this.mapa, this.contexto());
    if (s.barrida > 0) e.soltar('arrastrarse'); // la barrida usa la pulsación: al terminar no queda tendido
    this.apuntando = r.apuntando;
    if (r.recargo) this.efectoRecarga();
    if (r.vacio) this.audio.vacio();
    if (r.inicioGolpe) this.efectoAtaquePropio('cuchillo', r.inicioGolpe);
    if (r.disparo) {
      if (r.disparo.arma !== 'cuchillo') aplicarDisparo(this.retro, r.disparo.arma);
      // El gancho ya se animó al lanzarlo; su golpe no repite la animación.
      if (r.disparo.golpe !== 'gancho') this.efectoAtaquePropio(r.disparo.arma, r.disparo.golpe);
    }
    if (s.enSuelo && !s.barrida && (Math.hypot(s.vx, s.vz) > 3 || (Math.hypot(s.vx, s.vz) > 1 && !s.agachado && !s.tendido && zonaRuidosa(this.mapa, s.x, s.z)))) {
      this.distPaso += Math.hypot(s.x - x, s.z - z);
      if (this.distPaso > 1.7) {
        this.distPaso = 0;
        this.sonidoPaso(s);
      }
    }

    this.pendientes.push(env);
    this.lote.push(env);
    if (this.lote.length >= ENTRADAS_POR_ENVIO) {
      if (!this.red.enviarEntradas(this.lote)) {
        this.pendientes.length -= this.lote.length;
      }
      this.lote = [];
    }
  }

  orientacionCamara() {
    const [sy, sp] = sacudidaCamara(this.retro, performance.now() / 1000);
    const [ty, tp] = this.temblor();
    return [this.yawMirada + this.retro.yaw + sy + ty, limitarPitch(this.pitchMirada + this.retro.pitch) + sp + tp];
  }

  interpolarRival(enJuego, { historial, sim }) {
    if (!historial.length) return;
    const ultimo = historial.at(-1);
    const estimado = this.red.estimarTick();
    const tick = Number.isFinite(estimado) ? estimado : ultimo.tick;
    const margen = Math.min(Math.round(0.08 * RED.hz), Math.round((this.red.variacion ?? 0) * RED.hz / 1000));
    const buscado = Math.max(historial[0].tick, Math.min(ultimo.tick, tick - RETARDO_RIVAL - margen));
    this.tickVista = Math.max(this.tickVista, buscado);
    while (historial.length > 2 && historial[1].tick <= this.tickVista) historial.shift();
    const desde = historial[0], hasta = historial[1] ?? desde;
    const t = hasta.tick === desde.tick ? 0 : Math.max(0, Math.min(1, (this.tickVista - desde.tick) / (hasta.tick - desde.tick)));
    const a = desde.estado, b = hasta.estado, s = sim.estado;
    const x = s.x, z = s.z;
    for (const k of CAMPOS_INTERPOLADOS) s[k] = (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * t;
    const giro = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
    s.yaw = a.yaw + giro * t;
    const pose = t < 0.5 ? a : b;
    s.agachado = pose.agachado;
    s.tendido = pose.tendido;
    s.barrida = pose.barrida ?? 0;
    s.enSuelo = pose.enSuelo;
    const sen = Math.sin(s.yaw), cos = Math.cos(s.yaw);
    const animar = enJuego && sim.vivo;
    sim.velocidad = animar ? -sen * s.vx - cos * s.vz : 0;
    sim.velocidadLateral = animar ? cos * s.vx - sen * s.vz : 0;
    if (animar && s.enSuelo && !s.barrida && (Math.hypot(s.vx, s.vz) > 3 || (Math.hypot(s.vx, s.vz) > 1 && !s.agachado && !s.tendido && zonaRuidosa(this.mapa, s.x, s.z)))) {
      sim.pasos += Math.hypot(x - s.x, z - s.z);
      if (sim.pasos > 1.7) {
        sim.pasos = 0;
        this.sonidoPaso(s, true);
      }
    }
  }

  // Distancia (con la altura: pasos en el entrepiso de la bodega) y paneo izquierda/derecha.
  posicionAudio(x, z, y = null) {
    const s = this.oyente(), yaw = this.viendo ? s.yaw : this.yawMirada;
    const dx = x - s.x, dz = z - s.z, dy = y === null ? 0 : y - s.y, d = Math.hypot(dx, dz, dy);
    return [d, (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(1, d)];
  }

  recibirEventos(eventos) {
    for (const e of eventos) {
      if (e.tick < (this.instantanea?.tick ?? 0)) continue;
      const remoto = this.remotos.get(e.id);
      switch (e.tipo) {
        case 'ronda':
          if (e.numero !== this.ronda || this.mostradoFin) this.esperaRonda = true;
          break;
        case 'adelante':
          this.hud.centro('¡Adelante!', 1);
          this.audio.aviso('inicio');
          break;
        case 'bomba':
          this.explotaBomba(e);
          break;
        case 'recarga':
          if (remoto) {
            remoto.modelo.recargar(armaPorId(e.arma).tiempoRecarga);
            if (remoto === this.viendo) this.vistaCompanero.brazos.recargar(armaPorId(e.arma).tiempoRecarga);
            // De cerca se oye al rival recargar: información para entrar.
            const { x, y, z } = remoto.sim.estado;
            this.audio.recarga(armaPorId(e.arma).tiempoRecarga, ...this.posicionAudio(x, z, y), this.audioTapado(x, y + 1.4, z), e.arma);
          }
          break;
        case 'golpe':
          if (remoto) {
            remoto.sim.arma = 'cuchillo';
            remoto.modelo.equiparArma('cuchillo');
            remoto.modelo.cortar(e.golpe);
            if (remoto === this.viendo) this.vistaCompanero.brazos.cortar(e.golpe);
            this.audio.cuchillo?.(...this.posicionAudio(remoto.sim.estado.x, remoto.sim.estado.z));
          }
          break;
        case 'disparo':
          this.efectoDisparo(e);
          break;
        case 'compra':
          if (e.id === this.id) {
            this.cuenta = { dinero: e.dinero, chaleco: e.chaleco ?? true, granadas: { ...sinGranadas(), ...e.granadas } };
            this.compraHecha(e.articulo);
          }
          break;
        case 'granada': {
          this.granadasVista?.lanzada(e.granada);
          if (e.id === this.id) this.audio.lanzar?.();
          else this.audio.lanzar?.(...this.posicionAudio(e.granada.x, e.granada.z, e.granada.y));
          break;
        }
        case 'humo':
          this.granadaEstalla({ tipo: 'humo', granada: e.granada, x: e.x, y: e.y, z: e.z, nube: e.nube });
          break;
        case 'cegadora':
          this.granadaEstalla({ tipo: 'cegadora', granada: e.granada, x: e.x, y: e.y, z: e.z, ceguera: e.cegados?.[this.id] ?? 0 });
          break;
        case 'compra_rechazada':
          if (e.id === this.id) this.compraRechazada(e.motivo);
          break;
        case 'dano':
          if (e.id === this.id) {
            this.yo.salud = e.salud;
            if (e.causa === 'caida') this.hud.aviso('Caída −' + e.dano + ' de salud', 1.6);
            if (e.chaleco) this.hud.aviso(`El chaleco paró parte del tiro (−${e.dano})`, 2);
            this.hud.dano(!!e.arma);
            const origen = this.remotos.get(e.de)?.sim.estado;
            if (origen) this.hud.danoDesde(origen.x, origen.z);
            this.audio.dolor(this.idPersonaje, golpeDe(e));
          } else if (remoto) {
            remoto.modelo.recibirImpacto();
            const headshot = e.de === this.id && e.arma !== 'cuchillo' && e.zona === 'cabeza';
            if (headshot) this.audio.headshot?.(e.salud <= 0, e.arma);
            this.dolorAjeno(remoto.sim.estado, remoto.personaje, e.id, headshot ? null : golpeDe(e));
          }
          break;
        case 'muerte':
          if (e.de === this.id) {
            const { x, z } = e.autor ?? this.yo.estado;
            this.calor.bajas.push({ x, z });
            this.premioBaja(e.premio);
          }
          if (e.id === this.id) {
            const { x, z } = e.victima ?? this.yo.estado;
            const origen = e.autor ?? this.remotos.get(e.de)?.sim.estado;
            this.calor.muertes.push({ x, z, desde: origen ? { x: origen.x, z: origen.z } : null });
            this.datosMuerte = e.causa === 'caida' ? null : e;
            this.tCaida = performance.now();
            if (this.equipos && this.datosMuerte) this.hud.aviso('Repetición al terminar la ronda', 2);
            this.yo.vivo = false;
            this.apuntando = false;
            this.lote.length = this.pendientes.length = 0;
            this.entrada.reiniciar();
          } else if (remoto) {
            remoto.sim.vivo = false;
            remoto.modelo.morir(golpeDeMuerte(e));
            const { x, y, z } = remoto.sim.estado;
            this.audio.desplome?.(...this.posicionAudio(x, z, y), this.audioTapado(x, y + .5, z));
          }
          break;
        case 'fin_ronda':
          this.fase = 'fin_ronda';
          this.puntos = [e.puntos[this.lado], e.puntos[otroLado(this.lado)]];
          this.hud.centro(e.resultado === 'empate' ? 'Empate' : e.resultado === this.lado ? 'Ronda ganada' : 'Ronda perdida');
          break;
        case 'fin_duelo':
          this.finAutoritativo(e.resultado);
          break;
      }
    }
  }

  efectoDisparo({ id, arma = 'm4a1', origen, dir, impacto, golpe, perdigon }) {
    const fusil = arma !== 'cuchillo';
    const remoto = this.remotos.get(id);
    if (remoto && !perdigon) {
      this.anotarDisparo(id, arma, golpe);
      remoto.sim.arma = arma;
      remoto.modelo.equiparArma(arma);
      const posicion = this.posicionAudio(origen[0], origen[2], origen[1] - 1.5);
      if (fusil) {
        remoto.modelo.disparar();
        if (remoto === this.viendo) this.vistaCompanero.brazos.disparar();
        if (dir) this.destelloBoca(new THREE.Vector3(...origen).addScaledVector(new THREE.Vector3(...dir), 0.7));
        this.audio.disparo(...posicion, arma, this.audioTapado(...origen));
      } else if (golpe !== 'gancho') { // el gancho ya se animó con su evento golpe
        remoto.modelo.cortar(golpe);
        if (remoto === this.viendo) this.vistaCompanero.brazos.cortar(golpe);
        this.audio.cuchillo?.(...posicion);
      }
    }
    // Trazadora hasta donde el servidor dice que pegó (o hasta el alcance si no pegó en nada).
    if (fusil && origen && dir) {
      const fin = impacto?.punto ?? origen.map((v, i) => v + dir[i] * armaPorId(arma).alcance);
      const desde = id === this.id || (this.viendo && remoto === this.viendo) ? this.bocaPropia() : new THREE.Vector3(...origen).addScaledVector(new THREE.Vector3(...dir), 0.7);
      this.trazadora(desde, fin);
      // La bala pasa por el oído de quien se está viendo: uno mismo o, al caer, el compañero.
      const oyeId = this.viendo ? [...this.remotos].find(([, r]) => r === this.viendo)?.[0] : this.id;
      if (remoto && !remoto.aliado && (this.yo.vivo || this.viendo) && !(impacto?.tipo === 'jugador' && impacto.id === oyeId)) this.silbarBala(origen, fin);
    }
    if (!impacto) return;
    this.impactarMadera(impacto);
    if (impacto.tipo === 'jugador') {
      if (impacto.id !== this.id) this.sangre(impacto.punto);
    } else if (fusil) {
      this.impactoMundo(impacto.punto, impacto.n, impacto.caja);
      this.audio.impactoPared(...this.posicionAudio(impacto.punto[0], impacto.punto[2]));
    }
  }

  finAutoritativo(fin) {
    if (this.mostradoFin) return;
    this.mostradoFin = true;
    this.fase = 'fin_duelo';
    this.puntos = [fin.puntos[this.lado], fin.puntos[otroLado(this.lado)]];
    this.lote.length = this.pendientes.length = 0;
    let resultado = fin.tipo;
    if (resultado === 'victoria' && fin.ganador !== this.lado) resultado = 'derrota';
    this.alTerminarDuelo?.({ resultado, puntos: [...this.puntos], ganador: fin.ganador, motivo: fin.motivo, resumen: fin.resumen,
      lado: this.lado, repeticion: this.ultimaRepeticion });
  }

  detener() {
    super.detener();
    this.hud.pausaRed('');
    this.hud.muerteSubita(false);
  }
}
