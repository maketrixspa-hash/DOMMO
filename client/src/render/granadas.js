// Granadas en pantalla: la granada en vuelo (se simula aquí con la misma física compartida), la nube de humo y el
// destello de la cegadora. No decide nada: en línea lo decide el servidor y en la práctica el propio juego.
import * as THREE from 'three';
import { GRANADAS, pasoGranada, pasoNube, radioNube } from '../../../shared/granadas.js';
import { texturaDestello } from './texturas.js';

const PASO = 1 / 60;
const COLORES = { humo: 0x6f7a62, cegadora: 0x2e2f33 };

// Bocanada de humo: núcleo casi opaco y borde suave con grumos. La textura de polvo de los impactos se desvanece
// demasiado rápido: con ella la nube quedaba casi transparente y se confundía con los muros grises.
let texturaHumo = null;
function bocanada() {
  if (texturaHumo) return texturaHumo;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const r = azar(91);
  for (let i = 0; i < 9; i++) {
    const cx = 64 + (r() - .5) * 34, cy = 64 + (r() - .5) * 34, rad = 30 + r() * 22;
    const gr = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0.8)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 128, 128);
  }
  texturaHumo = new THREE.CanvasTexture(c);
  texturaHumo.colorSpace = THREE.SRGBColorSpace;
  return texturaHumo;
}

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
    this.columnas = []; // humo decorativo de la bomba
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
    const cantidad = this.efectos ? 22 : 14;
    for (let i = 0; i < cantidad; i++) {
      // Gris claro sin el ajuste de tono de la escena: así se lee como humo denso contra muros y cielo.
      const tono = 0.6 + r() * 0.1;
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: bocanada(), color: new THREE.Color(tono, tono * .99, tono * .96),
        transparent: true, depthWrite: false, opacity: 0, toneMapped: false }));
      const a = r() * Math.PI * 2, b = (r() - .35) * 1.1, d = .15 + r() * .6;
      m.userData.dir = [Math.cos(a) * Math.cos(b) * d, Math.sin(b) * d * .7, Math.sin(a) * Math.cos(b) * d];
      m.userData.tam = 1.2 + r() * .6;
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

  // Bomba del fin del tiempo: bola de fuego grande, luz que alcanza todo el mapa y columna de humo oscuro.
  // El humo es solo decorativo: no entra en datosNubes, así que no tapa la vista ni cambia la ronda.
  bomba(x, z) {
    if (this.luz) {
      this.luz.position.set(x, 4, z);
      this.luz.distance = 70;
      this.tLuz = .6;
    }
    const fuego = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaDestello(), color: 0xffb066, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    fuego.position.set(x, 2.5, z);
    this.escena.add(fuego);
    this.destellos.push({ m: fuego, t: 0, dur: 1.2, base: 4, crece: 14 });
    if (!this.efectos) return;
    const r = azar(Math.round(x * 13 + z * 7) + 3), sprites = [];
    const grupo = new THREE.Group();
    grupo.position.set(x, 0, z);
    for (let i = 0; i < 16; i++) {
      const tono = .16 + r() * .1;
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: bocanada(), color: new THREE.Color(tono, tono * .95, tono * .9), transparent: true, depthWrite: false, opacity: 0 }));
      m.userData = { a: r() * Math.PI * 2, d: r() * 1.6, sube: 2 + r() * 9, tam: 3 + r() * 3 };
      grupo.add(m); sprites.push(m);
    }
    this.escena.add(grupo);
    this.columnas.push({ grupo, sprites, t: 0 });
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
      const opacidad = Math.min(1, v.n.edad / .4) * Math.min(1, resta / 2) * .95;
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
      this.luz.intensity = this.tLuz > 0 ? 900 * Math.min(4, this.tLuz / .18) : 0;
      if (this.tLuz <= 0) this.luz.distance = 22;
    }
    const DURA = 9;
    this.columnas = this.columnas.filter((c) => {
      c.t += dt;
      const k = Math.min(1, c.t / DURA), aparece = Math.min(1, c.t / .5);
      for (const m of c.sprites) {
        const { a, d, sube, tam } = m.userData;
        m.position.set(Math.cos(a) * d * (1 + k * 2), 1 + sube * Math.sqrt(k), Math.sin(a) * d * (1 + k * 2));
        m.scale.setScalar(tam * (1 + k * 1.6));
        m.material.opacity = .85 * aparece * (1 - k);
      }
      if (k >= 1) { this.escena.remove(c.grupo); for (const m of c.sprites) m.material.dispose(); return false; }
      return true;
    });
    this.destellos = this.destellos.filter((d) => {
      d.t += dt;
      const k = d.t / (d.dur ?? .35);
      d.m.scale.setScalar((d.base ?? 1.5) + k * (d.crece ?? 4));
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
    for (const c of this.columnas) { this.escena.remove(c.grupo); for (const m of c.sprites) m.material.dispose(); }
    this.columnas = [];
    if (this.luz) this.luz.intensity = this.tLuz = 0;
  }
}
