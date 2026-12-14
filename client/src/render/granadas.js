// Granadas en pantalla: la granada en vuelo (se simula aquí con la misma física compartida), la nube de humo y el
// destello de la cegadora. No decide nada: en línea lo decide el servidor y en la práctica el propio juego.
import * as THREE from 'three';
import { GRANADAS, pasoGranada, pasoNube, radioNube } from '../../../shared/granadas.js';
import { texturaPolvo, texturaDestello } from './texturas.js';

const PASO = 1 / 60;
const COLORES = { humo: 0x6f7a62, cegadora: 0x2e2f33 };

// Azar repetible por nube, para que la forma no cambie de un cuadro a otro.
function azar(semilla) {
  let s = (semilla * 9301 + 49297) % 233280;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

export class EfectosGranadas {
  constructor(escena, { efectos = true, luz = true } = {}) {
    this.escena = escena;
    this.efectos = efectos;
    this.voladoras = new Map(); // id → { g, malla, acumulado }
    this.nubes = new Map(); // id → { n, grupo, sprites }
    this.destellos = [];
    this.geo = new THREE.CapsuleGeometry(0.035, 0.07, 3, 8);
    this.materiales = Object.fromEntries(Object.entries(COLORES).map(([tipo, color]) => [tipo, new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .4 })]));
    // Luz única y fija: agregar luces durante la partida obligaría a recompilar los materiales (tirón).
    this.luz = luz ? new THREE.PointLight(0xf4f2ff, 0, 22, 2) : null;
    if (this.luz) escena.add(this.luz);
    this.tLuz = 0;
  }

  lanzada(g) {
    this.quitarGranada(g.id);
    const malla = new THREE.Mesh(this.geo, this.materiales[g.tipo] ?? this.materiales.humo);
    malla.position.set(g.x, g.y, g.z);
    this.escena.add(malla);
    this.voladoras.set(g.id, { g: { ...g }, malla, acumulado: 0 });
  }

  quitarGranada(id) {
    const v = this.voladoras.get(id);
    if (!v) return null;
    this.escena.remove(v.malla);
    this.voladoras.delete(id);
    return v.g;
  }

  nube(n) {
    if (this.nubes.has(n.id)) return;
    const grupo = new THREE.Group();
    grupo.position.set(n.x, n.y, n.z);
    const r = azar(n.id + 7), sprites = [];
    const cantidad = this.efectos ? 16 : 10;
    for (let i = 0; i < cantidad; i++) {
      const tono = 0.68 + r() * 0.12;
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaPolvo(), color: new THREE.Color(tono, tono * .99, tono * .95),
        transparent: true, depthWrite: false, opacity: 0 }));
      const a = r() * Math.PI * 2, b = (r() - .35) * 1.1, d = .25 + r() * .55;
      m.userData.dir = [Math.cos(a) * Math.cos(b) * d, Math.sin(b) * d * .7, Math.sin(a) * Math.cos(b) * d];
      m.userData.tam = 1.1 + r() * .6;
      m.material.rotation = r() * Math.PI * 2;
      grupo.add(m);
      sprites.push(m);
    }
    this.escena.add(grupo);
    this.nubes.set(n.id, { n: { ...n }, grupo, sprites });
  }

  destello(x, y, z) {
    if (this.luz) {
      this.luz.position.set(x, y + .4, z);
      this.tLuz = .18;
    }
    if (!this.efectos) return;
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaDestello(), color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.set(x, y + .2, z);
    this.escena.add(m);
    this.destellos.push({ m, t: 0 });
  }

  // Nubes activas en el formato de la física compartida (para ocultaHumo y la densidad en cámara).
  datosNubes() { return [...this.nubes.values()].map((v) => v.n); }

  // Qué tan metida está la cámara en el humo: 0 fuera, ~0,9 en el centro.
  densidadEn(x, y, z) {
    let d = 0;
    for (const { n } of this.nubes.values()) {
      const r = radioNube(n);
      if (r <= 0) continue;
      const dist = Math.hypot(x - n.x, (y - n.y) * 1.3, z - n.z);
      d = Math.max(d, Math.min(.92, (1 - dist / r) * 1.8));
    }
    return Math.max(0, d);
  }

  actualizar(dt, mundo) {
    for (const [id, v] of this.voladoras) {
      v.acumulado += dt;
      while (v.acumulado >= PASO) { pasoGranada(v.g, PASO, mundo); v.acumulado -= PASO; }
      v.malla.position.set(v.g.x, v.g.y, v.g.z);
      if (!v.g.quieta) v.malla.rotation.x += dt * 14;
      // Por si el aviso del estallido no llega (p. ej. cambio de ronda): no queda flotando para siempre.
      if (v.g.t > GRANADAS[v.g.tipo].mecha + 1.5) this.quitarGranada(id);
    }
    for (const [id, v] of this.nubes) {
      if (pasoNube(v.n, dt)) { this.quitarNube(id); continue; }
      const r = radioNube(v.n), resta = v.n.duracion - v.n.edad;
      const opacidad = Math.min(1, v.n.edad / .4) * Math.min(1, resta / 2) * .9;
      for (const m of v.sprites) {
        const [dx, dy, dz] = m.userData.dir;
        m.position.set(dx * r, dy * r, dz * r);
        m.scale.setScalar(Math.max(.1, r * m.userData.tam));
        m.material.opacity = opacidad;
        m.material.rotation += dt * .05;
      }
    }
    if (this.luz) {
      this.tLuz = Math.max(0, this.tLuz - dt);
      this.luz.intensity = this.tLuz > 0 ? 900 * (this.tLuz / .18) : 0;
    }
    this.destellos = this.destellos.filter((d) => {
      d.t += dt;
      const k = d.t / .35;
      d.m.scale.setScalar(1.5 + k * 4);
      d.m.material.opacity = 1 - k;
      if (k >= 1) { this.escena.remove(d.m); d.m.material.dispose(); return false; }
      return true;
    });
  }

  quitarNube(id) {
    const v = this.nubes.get(id);
    if (!v) return;
    this.escena.remove(v.grupo);
    for (const m of v.sprites) m.material.dispose();
    this.nubes.delete(id);
  }

  limpiar() {
    for (const id of [...this.voladoras.keys()]) this.quitarGranada(id);
    for (const id of [...this.nubes.keys()]) this.quitarNube(id);
    for (const d of this.destellos) { this.escena.remove(d.m); d.m.material.dispose(); }
    this.destellos = [];
    if (this.luz) this.luz.intensity = this.tLuz = 0;
  }
}
