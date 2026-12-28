// Modo minijuego (etapa 5): puntería contra dianas y recorrido contrarreloj en el Patio Ferroviario.
// Reutiliza el motor de práctica (escenario, cámara, brazos y entrada) pero sin rival. Cada tick se anota
// el registro compacto que el servidor vuelve a simular para validar el resultado.
import * as THREE from 'three';
import { Juego } from './juego.js';
import { alturaOjos } from '../../shared/fisica.js';
import { armaPorId } from '../../shared/constantes.js';
import { azarConSemilla, pasoArma } from '../../shared/jugador.js';
import { direccionDisparo } from '../../shared/impactos.js';
import { aplicarDisparo, pasoRetroceso } from '../../shared/retroceso.js';
import {
  HZ, PUNTERIA, RECORRIDO, dianasDe, disparoPunteria, ticksPunteria, miraRegistro,
  nuevoCorredor, pasoRecorrido, entradaRecorrido,
} from '../../shared/minijuegos.js';

const PASO = 1 / HZ;
const CUENTA_REGRESIVA = 3;
const CONTROL = { z: 9, radio: .38, limite: 45 };

function texturaDiana() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128; // equirectangular: 256×128 deja los anillos redondos sobre la esfera
  const g = c.getContext('2d');
  g.fillStyle = '#d8d2c4'; g.fillRect(0, 0, 256, 128);
  for (let i = 5; i >= 1; i--) {
    g.fillStyle = i % 2 ? '#b3261e' : '#d8d2c4';
    g.beginPath(); g.arc(128, 64, i * 11, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Minijuego extends Juego {
  // desafio: { id, participante, tipo, semilla, modo, codigo } (lo entrega el servidor)
  iniciarMinijuego({ mapa, personaje, desafio, alTerminar }) {
    this.desafio = desafio;
    this.tipo = desafio.tipo;
    this.alTerminar = alTerminar;
    this.iniciar({ mapa, personaje, lado: 'A', rival: 'quieto', arma: desafio.arma });
    this.armaEjercicio = armaPorId(this.armaPrincipal);
    this.rival.estado.x = 500; this.rival.vivo = false;
    this.cuenta = null; // sin economía
    this.k = 0;
    this.fase = 'previa';
    this.tFase = CUENTA_REGRESIVA;
    this.terminado = false;
    this.marcas = new THREE.Group();
    this.escena.add(this.marcas);
    if (this.tipo === 'punteria') this.prepararPunteria();
    else if (this.tipo === 'retroceso') this.prepararRetroceso();
    else this.prepararRecorrido();
    const nombre = this.tipo === 'retroceso' ? `Control de ${this.armaEjercicio.nombre}` : this.tipo === 'punteria' ? PUNTERIA.nombre : RECORRIDO.nombre;
    this.hud.centro(`${nombre}<small>Empieza en ${CUENTA_REGRESIVA} s · modo gratuito</small>`, CUENTA_REGRESIVA);
  }

  // El motor de práctica llama a nuevaRonda al iniciar: aquí no hay rondas.
  nuevaRonda() {
    super.nuevaRonda();
    this.hud.centro('', 0);
  }

  // ------------------------------------------------------------------ puntería
  prepararPunteria() {
    const t = PUNTERIA.tirador;
    Object.assign(this.yo.estado, { x: t.x, y: 0, z: t.z, yaw: t.yaw, pitch: 0, vx: 0, vz: 0 });
    this.dianas = dianasDe(this.desafio.semilla, this.mapa);
    this.tocadas = new Set();
    this.registro = { mira: [], disparos: [] };
    this.puntaje = 0;
    this.ultimoDisparo = -Infinity;
    this.yawFino = t.yaw; this.pitchFino = 0;
    const mat = new THREE.MeshStandardMaterial({ map: texturaDiana(), roughness: 0.6, emissive: 0x331010 });
    const geo = new THREE.SphereGeometry(PUNTERIA.radio, 24, 16);
    this.mallasDianas = this.dianas.map((d) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(d.x, d.y, d.z);
      // La cara pintada mira al tirador.
      m.lookAt(t.x, alturaOjos(this.yo.estado), t.z);
      m.rotateY(-Math.PI / 2);
      m.visible = false;
      this.marcas.add(m);
      return m;
    });
    this.tiempo = ticksPunteria() / HZ;
  }

  pasoPunteria() {
    const e = this.entrada, s = this.yo.estado;
    const [dy, dp] = e.tomarMirada();
    // El giro por tick se limita igual que lo valida el servidor (más rápido no lo hace una mano).
    const lim = PUNTERIA.giroMaxPorTick * 0.98;
    this.yawFino += Math.max(-lim, Math.min(lim, dy));
    this.pitchFino = Math.max(-1.45, Math.min(1.45, this.pitchFino + Math.max(-lim, Math.min(lim, dp))));
    const [yaw, pitch] = miraRegistro(this.yawFino, this.pitchFino);
    s.yaw = yaw; s.pitch = pitch;
    this.brazos.mover(dy * 600, dp * 600);
    if (this.fase !== 'jugando') return;
    const k = this.k;
    this.registro.mira.push([yaw, pitch]);
    this.dianas.forEach((d, i) => { this.mallasDianas[i].visible = !this.tocadas.has(i) && k >= d.t0 && k < d.t1; });
    if (e.mantener.disparar && k - this.ultimoDisparo >= PUNTERIA.cadenciaMin) {
      this.ultimoDisparo = k;
      this.registro.disparos.push(k);
      this.brazos.disparar();
      this.audio.disparo(0, 0, this.yo.armaPrincipal);
      const imp = disparoPunteria(this.mapa, this.dianas, this.tocadas, k, yaw, pitch);
      if (imp) {
        this.tocadas.add(imp.i);
        this.puntaje += imp.puntos;
        this.mallasDianas[imp.i].visible = false;
        this.hud.golpe(imp.precision > 0.7 ? 'cabeza' : 'cuerpo');
        this.audio.aviso('tic');
      }
    }
    this.k++;
    this.tiempo = Math.max(0, (ticksPunteria() - this.k) / HZ);
    if (this.k >= ticksPunteria()) this.terminar();
  }

  prepararRetroceso() {
    const s = this.yo.estado;
    Object.assign(s, { x: 0, y: 0, z: PUNTERIA.tirador.z, yaw: 0, pitch: 0, vx: 0, vz: 0 });
    const color = [0x54372e, 0xc7b88d, 0x704939, 0xe0cda5, 0x8c3a27];
    for (let i = 0; i < color.length; i++) {
      const disco = new THREE.Mesh(new THREE.CircleGeometry(CONTROL.radio * (1 - i / color.length), 40), new THREE.MeshBasicMaterial({ color: color[i] }));
      disco.position.set(0, alturaOjos(s), CONTROL.z + i * .002);
      this.marcas.add(disco);
    }
    this.geoImpacto = new THREE.CircleGeometry(.019, 10);
    this.matImpacto = new THREE.MeshBasicMaterial({ color: 0x161914 });
    const azar = azarConSemilla(2027);
    this.azarControl = () => azar() * 2 - 1;
    this.tirosControl = 0;
    this.aciertosControl = 0;
    this.tiempo = CONTROL.limite;
  }

  pasoControl() {
    const e = this.entrada, s = this.yo.estado;
    const [dy, dp] = e.tomarMirada();
    const apuntar = e.mantener.apuntar;
    const arma = this.armaEjercicio;
    const zoom = apuntar ? arma.zoom : 1;
    s.yaw += dy * zoom;
    s.pitch = Math.max(-1.45, Math.min(1.45, s.pitch + dp * zoom));
    this.brazos.mover(dy * 600, dp * 600);
    pasoRetroceso(this.retro, arma.id, PASO);
    const ataque = pasoArma(this.yo, { apuntar, disparar: e.mantener.disparar }, PASO, { disparar: this.fase === 'jugando' });
    this.apuntando = ataque.apuntando;
    if (ataque.disparo) {
      const [x, y, z] = direccionDisparo(s.yaw + this.retro.yaw, s.pitch + this.retro.pitch, ataque.disparo.dispersion,
        () => [this.azarControl(), this.azarControl()]);
      const t = (CONTROL.z - s.z) / z;
      this.tirosControl++;
      if (t > 0 && Math.hypot(x * t, y * t) <= CONTROL.radio) {
        this.aciertosControl++;
        this.hud.golpe('cuerpo');
        const marca = new THREE.Mesh(this.geoImpacto, this.matImpacto);
        marca.position.set(x * t, alturaOjos(s) + y * t, CONTROL.z + .011);
        this.marcas.add(marca);
      }
      this.efectoAtaquePropio(arma.id);
      aplicarDisparo(this.retro, arma.id, this.azarControl);
    }
    if (this.fase !== 'jugando') return;
    this.tiempo = Math.max(0, CONTROL.limite - ++this.k / HZ);
    if (this.tirosControl >= arma.cargador || !this.tiempo) this.terminar();
  }

  // ------------------------------------------------------------------ recorrido
  prepararRecorrido() {
    this.corredor = nuevoCorredor();
    this.yo.estado = this.corredor.s;
    this.yo.estado.pitch = 0;
    this.yawFino = this.corredor.s.yaw;
    this.registro = { entradas: [] };
    this.tiempo = RECORRIDO.limite;
    this.aros = RECORRIDO.puntos.map((p, i) => {
      const final = i === RECORRIDO.puntos.length - 1;
      const g = new THREE.Group();
      const color = final ? 0xf0c24b : 0x4fc3f7;
      const aro = new THREE.Mesh(new THREE.TorusGeometry(RECORRIDO.radio * 0.8, 0.06, 8, 40), new THREE.MeshBasicMaterial({ color }));
      aro.rotation.x = Math.PI / 2; aro.position.y = 0.05;
      const columna = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 10), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55 }));
      columna.position.y = 1.6;
      g.add(aro, columna);
      g.position.set(p.x, p.y, p.z);
      this.marcas.add(g);
      return g;
    });
    this.marcarSiguiente();
  }

  marcarSiguiente() {
    this.aros.forEach((a, i) => {
      a.visible = i >= this.corredor.siguiente;
      a.scale.setScalar(i === this.corredor.siguiente ? 1 : 0.6);
    });
  }

  pasoRecorrido() {
    const e = this.entrada, s = this.yo.estado;
    const [dy, dp] = e.tomarMirada();
    this.yawFino += dy;
    s.pitch = Math.max(-1.45, Math.min(1.45, s.pitch + dp));
    this.brazos.mover(dy * 600, dp * 600);
    const quieto = this.fase !== 'jugando';
    const mov = quieto ? { adelante: 0, derecha: 0 } : e.movimiento();
    const ent = entradaRecorrido(mov.adelante, mov.derecha, this.yawFino, {
      saltar: !quieto && e.consumir('saltar'), agachar: e.mantener.agachar, caminar: e.mantener.caminar,
    });
    if (quieto) { s.yaw = ent[2]; return; }
    this.registro.entradas.push(ent);
    const alcanzado = pasoRecorrido(this.corredor, ent, this.mapa);
    if (alcanzado >= 0) {
      this.marcarSiguiente();
      this.audio.aviso(this.corredor.terminado ? 'victoria' : 'tic');
      const p = RECORRIDO.puntos[alcanzado];
      if (!this.corredor.terminado) this.hud.aviso(`${p.nombre} · ${(this.corredor.ticks / HZ).toFixed(2)} s`, 2);
    }
    const vel = Math.hypot(s.vx, s.vz);
    if (s.enSuelo && vel > 3) {
      this.distPaso += vel * PASO;
      if (this.distPaso > 1.7) { this.distPaso = 0; this.sonidoPaso(s); }
    }
    this.k++;
    this.tiempo = Math.max(0, RECORRIDO.limite - this.k / HZ);
    if (this.corredor.terminado || this.k >= RECORRIDO.limite * HZ) this.terminar();
  }

  // ------------------------------------------------------------------ ciclo
  cuadro(dt) {
    const e = this.entrada;
    if (!this.pausado && !this.terminado && (this.movil || document.pointerLockElement === this.lienzo)) {
      if (e.consumir('vista')) this.vistaPlano = !this.vistaPlano;
      e.consumir('comprar'); e.consumir('medir'); e.consumir('linterna'); e.consumir('reiniciarRonda'); e.consumir('cambiarArma'); e.consumir('recargar');
      if (this.fase === 'previa') {
        this.tFase -= dt;
        if (this.tFase <= 0) { this.fase = 'jugando'; this.hud.centro('¡Ya!', 1); this.audio.aviso('inicio'); }
      }
      this.acumulado += dt;
      let pasos = 0;
      while (this.acumulado >= PASO && pasos < 6 && !this.terminado) {
        if (this.tipo === 'punteria') this.pasoPunteria();
        else if (this.tipo === 'retroceso') this.pasoControl();
        else this.pasoRecorrido();
        this.acumulado -= PASO; pasos++;
      }
      if (pasos === 6) this.acumulado = 0;
    } else {
      e.tomarMirada();
    }
    this.marcas.children.forEach((m) => { if (this.tipo === 'recorrido') m.rotation.y += dt * 1.5; });
    this.actualizarEfectos(dt);
    this.dibujar(dt);
  }

  terminar() {
    if (this.terminado) return;
    this.terminado = true;
    this.fase = 'duelo_fin';
    if (this.tipo === 'retroceso') {
      this.alTerminar?.({ local: { aciertos: this.aciertosControl, disparos: this.tirosControl,
        precision: Math.round(100 * this.aciertosControl / Math.max(1, this.tirosControl)), completo: this.tirosControl === this.armaEjercicio.cargador } });
      return;
    }
    const local = this.tipo === 'punteria'
      ? { puntaje: this.puntaje, aciertos: this.tocadas.size, disparos: this.registro.disparos.length }
      : { completo: this.corredor.terminado, tiempo: this.corredor.terminado ? Math.round((this.corredor.ticks / HZ) * 1000) / 1000 : null, puntos: this.corredor.siguiente };
    this.hud.centro(this.tipo === 'punteria' ? `${local.puntaje} puntos<small>${local.aciertos} de ${PUNTERIA.dianas} dianas</small>` : local.completo ? `${local.tiempo.toFixed(2)} s<small>Recorrido completo</small>` : 'Tiempo agotado', 3);
    this.alTerminar?.({ local, registro: this.registro });
  }

  dibujar(dt) {
    super.dibujar(dt);
    const s = this.yo.estado;
    if (this.tipo === 'punteria') {
      this.hud.actualizar(0, this.datosHud(['PUNTOS', 'DIANAS'], [this.puntaje, this.tocadas.size], 'Puntería · Patio Sur'));
    } else if (this.tipo === 'retroceso') {
      this.hud.actualizar(0, this.datosHud(['ACIERTOS', 'TIROS'], [this.aciertosControl, this.tirosControl], `Control de ${this.armaEjercicio.nombre} · 12 m`));
    } else {
      const sig = RECORRIDO.puntos[this.corredor.siguiente];
      const lugar = sig ? `→ ${sig.nombre} (${Math.round(Math.hypot(sig.x - s.x, sig.z - s.z))} m)` : 'Meta';
      this.hud.actualizar(0, this.datosHud(['PUNTO', 'DE'], [this.corredor.siguiente, RECORRIDO.puntos.length], lugar));
    }
  }

  datosHud(nombres, puntos, lugar) {
    return {
      salud: 100, cargador: this.yo.cargador, reserva: this.yo.reserva, tiempo: this.tiempo, puntos, nombres, lugar,
      arma: this.yo.arma, armaPrincipal: this.yo.armaPrincipal, apuntando: this.apuntando, recargando: false, dispersion: 0,
      ocultarMira: this.vistaPlano, dinero: 0, chaleco: false, compra: false, tactil: this.movil,
    };
  }

  orientacionCamara(s) { return this.tipo === 'retroceso' ? super.orientacionCamara(s) : [s.yaw, s.pitch]; }
  pasoJugador() {}
  pasoRival() {}
  revancha() {}
}
