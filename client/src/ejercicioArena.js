import * as THREE from 'three';
import { Juego } from './juego.js';
import { caja, rayoMundo, hayLineaDeVision } from '../../shared/geometria.js';
import { direccionDisparo } from '../../shared/impactos.js';
import { alturaOjos } from '../../shared/fisica.js';
import { aplicarDisparo } from '../../shared/retroceso.js';
import { EJERCICIOS_ARENA } from '../../shared/academia.js';

const PASO = 1 / 60;
const BLANCO = [0, 1.62, 9];
const INICIO = [0, 0, 21];
const RADIO = .48;

export class EjercicioArena extends Juego {
  iniciarEjercicio({ mapa, personaje, desafio, alTerminar }) {
    this.desafio = desafio;
    this.alTerminar = alTerminar;
    this.ejercicio = EJERCICIOS_ARENA[desafio.tipo];
    const obstaculo = caja({ id: 'academia_cobertura', x: 0, z: 19, w: 1.7, d: .68, h: 2.2, tipo: 'cobertura_alta', visual: 'bloque' });
    super.iniciar({ mapa: { ...mapa, cajas: [...mapa.cajas, obstaculo] }, personaje, lado: 'A', rival: 'quieto', arma: desafio.arma });
    const [x, y, z] = INICIO;
    Object.assign(this.yo.estado, { x, y, z, yaw: 0 });
    this.fase = 'jugando';
    this.cuenta = null;
    this.tiempo = this.ejercicio.limite;
    this.pasoGuia = 0;
    this.aciertos = this.tiros = this.ciclos = this.moviles = this.exposicion = 0;
    this.debeVolver = this.seMovio = false;
    const discos = [[RADIO, 0xcbb5a6], [RADIO * .63, 0x68434e], [RADIO * .3, 0xff8077]];
    discos.forEach(([radio, color], i) => {
      const malla = new THREE.Mesh(new THREE.CircleGeometry(radio, 32), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      malla.position.set(BLANCO[0], BLANCO[1], BLANCO[2] + i * .003);
      this.escena.add(malla);
    });
    this.hud.centro(this.ejercicio.objetivo, 5);
  }

  cuadro(dt) {
    if (this.pausado || this.fase !== 'jugando') { this.dibujar(dt); return; }
    if (!this.movil && document.pointerLockElement !== this.lienzo) { this.dibujar(dt); return; }
    this.acumulado = Math.min(.12, this.acumulado + dt);
    while (this.acumulado >= PASO && this.fase === 'jugando') {
      this.acumulado -= PASO;
      this.pasoEjercicio();
    }
    this.dibujar(dt);
  }

  pasoEjercicio() {
    const tipo = this.desafio.tipo, s = this.yo.estado;
    const yaw = s.yaw, pitch = s.pitch;
    super.pasoJugador(PASO);
    const expuesto = hayLineaDeVision(this.mapa.cajas, BLANCO, [s.x, s.y + alturaOjos(s), s.z]);
    if (expuesto) this.exposicion += PASO;
    if (Math.hypot(s.vx, s.vz) > 1) this.seMovio = true;
    if (tipo === 'inicio') {
      if (this.pasoGuia === 0 && (Math.abs(s.yaw - yaw) + Math.abs(s.pitch - pitch) > .002)) this.guiar('Sal a un lado, apunta y acierta al blanco.');
      if (this.pasoGuia === 2 && this.yo.recarga > 0) this.guiar('Vuelve detrás del bloque cuando termines de recargar.');
      if (this.pasoGuia === 3 && !expuesto && this.yo.recarga <= 0) this.terminar(true);
    } else if (tipo === 'asomo' && this.debeVolver && !expuesto) {
      this.debeVolver = false;
      this.ciclos++;
      if (this.ciclos >= 3) this.terminar(true);
      else this.hud.centro(`Ciclo ${this.ciclos}/3 · Vuelve a asomar`, 1.5);
    }
    this.tiempo = Math.max(0, this.tiempo - PASO);
    if (!this.tiempo) this.terminar(false);
  }

  guiar(texto) { this.pasoGuia++; this.hud.centro(texto, 5); }

  disparar({ arma, dispersion, golpe }) {
    const s = this.yo.estado, tipo = this.desafio.tipo;
    const quieto = Math.hypot(s.vx, s.vz) < .55;
    const origen = [s.x, s.y + alturaOjos(s), s.z];
    const [dx, dy, dz] = direccionDisparo(s.yaw + this.retro.yaw, s.pitch + this.retro.pitch, dispersion,
      () => [Math.random() * 2 - 1, Math.random() * 2 - 1]);
    if (golpe !== 'gancho') this.efectoAtaquePropio(arma);
    aplicarDisparo(this.retro, arma);
    this.tiros++;
    if (!quieto) this.moviles++;
    const t = (BLANCO[2] - s.z) / dz;
    const acerto = t > 0 && Math.hypot(s.x + dx * t, origen[1] + dy * t - BLANCO[1]) <= RADIO
      && !rayoMundo(this.mapa.cajas, ...origen, dx, dy, dz, t, (b) => b.opaca && b.colision);
    if (!acerto) return;
    this.hud.golpe('torso');
    if (tipo === 'frenada' && (!quieto || !this.seMovio)) { this.hud.aviso('Muévete y detente antes del disparo', 1.2); return; }
    this.aciertos++;
    if (tipo === 'inicio' && this.pasoGuia === 1) this.guiar('Buen impacto. Recarga el arma.');
    if (tipo === 'frenada') {
      this.seMovio = false;
      if (this.aciertos >= 5) this.terminar(true);
      else this.hud.aviso(`${this.aciertos}/5 impactos tras detenerte`, 1.2);
    }
    if (tipo === 'asomo' && !this.debeVolver) {
      this.debeVolver = true;
      this.hud.centro('Vuelve detrás del bloque', 2);
    }
  }

  terminar(completo) {
    if (this.fase !== 'jugando') return;
    this.fase = 'duelo_fin';
    this.alTerminar({ local: { completo, aciertos: this.aciertos, disparos: this.tiros, moviles: this.moviles,
      ciclos: this.ciclos, exposicion: +this.exposicion.toFixed(1), tiempo: +(this.ejercicio.limite - this.tiempo).toFixed(1) } });
  }
}
