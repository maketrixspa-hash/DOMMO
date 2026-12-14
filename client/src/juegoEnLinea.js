import * as THREE from 'three';
import { Juego } from './juego.js';
import { armaPorId, DUELO } from '../../shared/constantes.js';
import { PASO, RED } from '../../shared/duelo.js';
import { alturaOjos } from '../../shared/fisica.js';
import { copiarSim, crearJugadorSim, pasoSim, puedeApuntar } from '../../shared/jugador.js';
import { motivoRechazo } from '../../shared/economia.js';
import { sinGranadas } from '../../shared/granadas.js';
import { aplicarEstadoDinamicos } from '../../shared/dinamicos.js';
import { zonaRuidosa } from '../../shared/mapas/construir.js';
import { nuevoRetroceso, aplicarDisparo, pasoRetroceso, sacudidaCamara } from '../../shared/retroceso.js';

const ENTRADAS_POR_ENVIO = Math.round(RED.hz / RED.envioHz);
const RETARDO_RIVAL = Math.round(0.1 * RED.hz);
const CAMPOS_INTERPOLADOS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'pitch', 'inclinacion'];
const limitarPitch = (pitch) => Math.max(-1.45, Math.min(1.45, pitch));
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
    this.historialRival = [];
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
    const remoto = estado?.jugadores.find((j) => j.id !== id);
    super.iniciar({
      ...opciones,
      arma: propio?.armaPrincipal ?? opciones.arma,
      armaRival: remoto?.armaPrincipal ?? opciones.armaRival,
    });
    if (estado) this.recibirEstado(estado);
  }

  nuevaRonda() {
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

  revancha() { return this.red.revancha(); }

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
    const rival = estado.jugadores.find((j) => j.id !== this.id);
    if (!yo || !rival || estado.tick < (this.instantanea?.tick ?? 0)) return;
    const veniaDelFin = this.mostradoFin && estado.fase !== 'fin_duelo';
    const cambioRonda = estado.ronda !== this.ronda || veniaDelFin;
    const comienzaPausa = estado.pausa && !this.instantanea?.pausa;
    const resincronizar = cambioRonda || this.esperandoEstado;
    const nuevoApoyo = !this.instantanea || resincronizar;
    this.instantanea = estado;
    // Vidrio roto, madera destruida y puertas: el servidor manda el estado completo; se aplican las diferencias.
    if (estado.dinamicos) for (const c of aplicarEstadoDinamicos(this.mapa, estado.dinamicos)) this.cambioDinamico(c);
    this.actualizarDesempate(estado.desempate);
    this.instanteEstado = performance.now();
    this.fase = estado.fase;
    this.ronda = estado.ronda;
    this.esperaRonda = false;
    this.esperandoEstado = false;
    this.puntos = [estado.puntos[this.lado], estado.puntos[otroLado(this.lado)]];
    this.nombreRival = rival.nombre;
    this.cuenta = { dinero: yo.dinero ?? 0, chaleco: !!yo.chaleco, granadas: { ...sinGranadas(), ...yo.granadas } };
    if (cambioRonda) this.limpiarGranadas();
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
        jugadores: [yo, rival].map(({ estado: { x, z, yaw }, salud }) => ({ x, z, yaw, salud })) });
      while (estado.tick - this.historialRepeticion[0].tick > 4 * RED.hz) this.historialRepeticion.shift();
    }
    if (estado.fase === 'fin_ronda' && this.historialRepeticion.length) {
      this.ultimaRepeticion = { mapa: this.mapa, cuadros: [...this.historialRepeticion, { tick: estado.tick,
        jugadores: [yo, rival].map(({ estado: { x, z, yaw }, salud }) => ({ x, z, yaw, salud })) }] };
      this.historialRepeticion.length = 0;
    }

    const vivoAntes = this.yo.vivo;
    copiarSim(this.yo, yo);
    this.ultimaEnt = Math.max(this.ultimaEnt, yo.ultimaEnt);
    const contexto = this.contexto();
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

    if (nuevoApoyo) {
      this.historialRival.length = 0;
      this.tickVista = Math.max(0, estado.tick - RETARDO_RIVAL);
      copiarSim(this.rival, rival);
      this.rival.pasos = 0;
    }
    if (rival.vivo && (!this.rival.vivo || nuevoApoyo)) this.modeloRival.revivir();
    if (!rival.vivo && (this.rival.vivo || nuevoApoyo)) this.modeloRival.morir();
    this.rival.vivo = rival.vivo;
    this.rival.arma = rival.arma ?? this.armaRival;
    if (this.historialRival.at(-1)?.tick === estado.tick) this.historialRival.pop();
    this.historialRival.push({ tick: estado.tick, estado: rival.estado });
    if (this.historialRival.length > RED.envioHz) this.historialRival.shift();

    if (cambioRonda && estado.fase === 'previa') {
      this.hud.centro(`Ronda ${estado.ronda}<small>${estado.empates ? `Empates seguidos: ${estado.empates}` : 'Primero en ganar 3 rondas'}</small>`, 2);
      this.audio.aviso('tic');
    }
    if (estado.resultado) this.finAutoritativo(estado.resultado);
  }

  contexto() {
    return { mover: this.fase !== 'previa', disparar: this.fase === 'jugando' };
  }

  actualizarDesempate(desempate) {
    const zona = this.mapa.zonaDesempate;
    if (zona && desempate && !this.anilloDesempate) {
      const geometria = new THREE.RingGeometry(zona.radio * .94, zona.radio, 32);
      const material = new THREE.MeshBasicMaterial({ color: 0xffda80, side: THREE.DoubleSide });
      this.anilloDesempate = new THREE.Mesh(geometria, material);
      this.anilloDesempate.rotation.x = -Math.PI / 2;
      this.anilloDesempate.position.set(zona.x, .025, zona.z);
      this.escena.add(this.anilloDesempate);
    }
    if (this.anilloDesempate) this.anilloDesempate.visible = Boolean(desempate);
    if (desempate && this.anilloDesempate) this.anilloDesempate.material.color.setHex(desempate.lado === this.lado ? 0x8cf0cf : desempate.lado ? 0xff9679 : 0xffda80);
    this.hud.zonaDesempate(desempate, this.lado);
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
        this.pasoEnLinea();
        this.acumulado -= PASO;
        pasos++;
      }
    } else {
      this.acumulado = 0;
      this.entrada.tomarMirada();
    }
    this.interpolarRival(puedeSimular);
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
        aviso = `Rival desconectado: esperando (${Math.ceil(pausa.resta)} s)`;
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
    const cambiarArma = this.cicloArma(!this.entradaBloqueada && e.consumir('cambiarArma'));
    const apuntar = !this.entradaBloqueada && e.mantener.apuntar && !this.granadaEnMano;
    const zoom = apuntar && !cambiarArma && puedeApuntar(this.yo) ? armaPorId(this.yo.armaPrincipal).zoom : 1;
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
      lanzar: (!this.entradaBloqueada && this.granadaPedida()) || undefined, // solo viaja cuando se lanza
      recargar: !this.entradaBloqueada && e.consumir('recargar'),
      usar: (!this.entradaBloqueada && e.consumir('usar')) || undefined, // abrir o cerrar puertas: lo decide el servidor
      disparar: !this.entradaBloqueada && this.gatilloArma(),
    };
    if (env.lanzar) this.cuenta.granadas[env.lanzar]--; // el servidor lo confirma con el aviso 'granada'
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
    if (s.enSuelo && (Math.hypot(s.vx, s.vz) > 3 || (Math.hypot(s.vx, s.vz) > 1 && !s.agachado && !s.tendido && zonaRuidosa(this.mapa, s.x, s.z)))) {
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
    return [this.yawMirada + this.retro.yaw + sy, limitarPitch(this.pitchMirada + this.retro.pitch) + sp];
  }

  interpolarRival(enJuego) {
    if (!this.historialRival.length) return;
    const ultimo = this.historialRival.at(-1);
    const estimado = this.red.estimarTick();
    const tick = Number.isFinite(estimado) ? estimado : ultimo.tick;
    const margen = Math.min(Math.round(0.08 * RED.hz), Math.round((this.red.variacion ?? 0) * RED.hz / 1000));
    const buscado = Math.max(this.historialRival[0].tick, Math.min(ultimo.tick, tick - RETARDO_RIVAL - margen));
    this.tickVista = Math.max(this.tickVista, buscado);
    while (this.historialRival.length > 2 && this.historialRival[1].tick <= this.tickVista) this.historialRival.shift();
    const desde = this.historialRival[0], hasta = this.historialRival[1] ?? desde;
    const t = hasta.tick === desde.tick ? 0 : Math.max(0, Math.min(1, (this.tickVista - desde.tick) / (hasta.tick - desde.tick)));
    const a = desde.estado, b = hasta.estado, s = this.rival.estado;
    const x = s.x, z = s.z;
    for (const k of CAMPOS_INTERPOLADOS) s[k] = (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * t;
    const giro = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
    s.yaw = a.yaw + giro * t;
    const pose = t < 0.5 ? a : b;
    s.agachado = pose.agachado;
    s.tendido = pose.tendido;
    s.enSuelo = pose.enSuelo;
    const sen = Math.sin(s.yaw), cos = Math.cos(s.yaw);
    const animar = enJuego && this.rival.vivo;
    this.rival.velocidad = animar ? -sen * s.vx - cos * s.vz : 0;
    this.rival.velocidadLateral = animar ? cos * s.vx - sen * s.vz : 0;
    if (animar && s.enSuelo && (Math.hypot(s.vx, s.vz) > 3 || (Math.hypot(s.vx, s.vz) > 1 && !s.agachado && !s.tendido && zonaRuidosa(this.mapa, s.x, s.z)))) {
      this.rival.pasos += Math.hypot(x - s.x, z - s.z);
      if (this.rival.pasos > 1.7) {
        this.rival.pasos = 0;
        this.sonidoPaso(s, true);
      }
    }
  }

  // Distancia (con la altura: pasos en el entrepiso de la bodega) y paneo izquierda/derecha.
  posicionAudio(x, z, y = null) {
    const s = this.yo.estado;
    const dx = x - s.x, dz = z - s.z, dy = y === null ? 0 : y - s.y, d = Math.hypot(dx, dz, dy);
    return [d, (dx * Math.cos(this.yawMirada) - dz * Math.sin(this.yawMirada)) / Math.max(1, d)];
  }

  recibirEventos(eventos) {
    for (const e of eventos) {
      if (e.tick < (this.instantanea?.tick ?? 0)) continue;
      switch (e.tipo) {
        case 'ronda':
          if (e.numero !== this.ronda || this.mostradoFin) this.esperaRonda = true;
          break;
        case 'adelante':
          this.hud.centro('¡Adelante!', 1);
          this.audio.aviso('inicio');
          break;
        case 'recarga':
          if (e.id === this.idRemoto) {
            this.modeloRival.recargar(armaPorId(e.arma).tiempoRecarga);
            // De cerca se oye al rival recargar: información para entrar.
            const { x, y, z } = this.rival.estado;
            this.audio.recarga(armaPorId(e.arma).tiempoRecarga, ...this.posicionAudio(x, z, y), this.audioTapado(x, y + 1.4, z));
          }
          break;
        case 'golpe':
          if (e.id === this.idRemoto) {
            this.rival.arma = 'cuchillo';
            this.modeloRival.equiparArma('cuchillo');
            this.modeloRival.cortar(e.golpe);
            this.audio.cuchillo?.(...this.posicionAudio(this.rival.estado.x, this.rival.estado.z));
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
            if (e.chaleco) this.hud.aviso(`El chaleco paró parte del tiro (−${e.dano})`, 2);
            this.hud.dano();
            this.hud.danoDesde(this.rival.estado.x, this.rival.estado.z);
            this.audio.dolor();
          } else if (e.de === this.id) {
            this.hud.golpe(e.zona, e.salud <= 0);
            this.hud.aviso(`Impacto: ${e.zona}${e.madera ? ' a través de madera' : ''}${e.chaleco ? ' con chaleco' : ''} (−${e.dano})`, 2.5);
            const headshot = e.arma !== 'cuchillo' && e.zona === 'cabeza';
            this.audio.impacto(headshot);
            if (headshot && e.salud <= 0) this.audio.aviso('headshot');
            this.modeloRival.recibirImpacto();
          }
          break;
        case 'muerte':
          if (e.id === this.id) {
            this.yo.vivo = false;
            this.apuntando = false;
            this.lote.length = this.pendientes.length = 0;
            this.entrada.reiniciar();
          } else if (e.id === this.idRemoto) {
            this.rival.vivo = false;
            this.modeloRival.morir();
          }
          break;
        case 'fin_ronda':
          this.fase = 'fin_ronda';
          this.puntos = [e.puntos[this.lado], e.puntos[otroLado(this.lado)]];
          this.hud.centro(e.resultado === 'empate' ? 'Empate' : e.resultado === this.lado ? 'Ronda ganada' : 'Ronda perdida');
          this.audio.aviso('fin');
          break;
        case 'fin_duelo':
          this.finAutoritativo(e.resultado);
          break;
      }
    }
  }

  efectoDisparo({ id, arma = 'm4a1', origen, dir, impacto, golpe, perdigon }) {
    const fusil = arma !== 'cuchillo';
    if (id === this.idRemoto && !perdigon) {
      this.rival.arma = arma;
      this.modeloRival.equiparArma(arma);
      const posicion = this.posicionAudio(origen[0], origen[2], origen[1] - 1.5);
      if (fusil) {
        this.modeloRival.disparar();
        if (dir) this.destelloBoca(new THREE.Vector3(...origen).addScaledVector(new THREE.Vector3(...dir), 0.7));
        this.audio.disparo(...posicion, arma, this.audioTapado(...origen));
      } else if (golpe !== 'gancho') { // el gancho ya se animó con su evento golpe
        this.modeloRival.cortar(golpe);
        this.audio.cuchillo?.(...posicion);
      }
    }
    // Trazadora hasta donde el servidor dice que pegó (o hasta el alcance si no pegó en nada).
    if (fusil && origen && dir) {
      const fin = impacto?.punto ?? origen.map((v, i) => v + dir[i] * armaPorId(arma).alcance);
      const desde = id === this.id ? this.bocaPropia() : new THREE.Vector3(...origen).addScaledVector(new THREE.Vector3(...dir), 0.7);
      this.trazadora(desde, fin);
    }
    if (!impacto) return;
    this.impactarMadera(impacto);
    if (impacto.tipo === 'jugador') {
      this.polvo(impacto.punto, 0x8a2a1a);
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
    if (fin.ganador === this.lado) this.audio.aviso('victoria');
    this.alTerminarDuelo?.({ resultado, puntos: [...this.puntos], ganador: fin.ganador, motivo: fin.motivo, resumen: fin.resumen,
      lado: this.lado, repeticion: this.ultimaRepeticion });
  }

  detener() {
    super.detener();
    this.hud.pausaRed('');
    this.hud.zonaDesempate(null);
    this.anilloDesempate?.geometry.dispose();
    this.anilloDesempate?.material.dispose();
  }
}
