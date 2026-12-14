// Fuegos artificiales del evento de Año Nuevo: cohetes que suben detrás de los edificios y estallan sobre la
// calle. Un solo conjunto de puntos reutilizado (sin crear objetos por cuadro) y un destello leve en la luz del
// cielo. Son solo visuales y no suenan: en un duelo 1 vs. 1 los pasos del rival tienen que oírse.
import * as THREE from 'three';

const COLORES = [0xffd36b, 0xff5a6e, 0x7fd6ff, 0xb6ff8a, 0xfff4e0, 0xd58bff, 0xffa24a].map((c) => new THREE.Color(c));
const GRAVEDAD_COHETE = 9;
const GRAVEDAD_CHISPA = 3.2;
const ROCE = 1.15;

function texturaChispa() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.35, 'rgba(255,255,255,.7)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

export class FuegosArtificiales {
  // zona: medio ancho y medio largo del mapa (los cohetes salen por fuera). luz: HemisphereLight para el destello.
  constructor(escena, { ligero = false, zona = [17, 29], luz = null } = {}) {
    this.escena = escena;
    this.ligero = ligero;
    this.zona = zona;
    this.luz = luz;
    this.luzBase = luz?.intensity ?? 0;
    this.colorLuz = luz?.color.clone() ?? null;
    this.destello = 0;
    this.max = ligero ? 700 : 1600;
    this.pos = new Float32Array(this.max * 3).fill(-9999);
    this.col = new Float32Array(this.max * 3);
    this.vel = new Float32Array(this.max * 3);
    this.base = new Float32Array(this.max * 3);
    this.vida = new Float32Array(this.max);
    this.vidaMax = new Float32Array(this.max).fill(1);
    this.cursor = 0;
    this.cohetes = [];
    this.espera = 0.4;
    this.t = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.textura = texturaChispa();
    this.objeto = new THREE.Points(geo, new THREE.PointsMaterial({
      // Sin mapeo de tonos: las chispas conservan su color vivo sobre el cielo de noche.
      size: ligero ? 2.2 : 1.8, map: this.textura, vertexColors: true, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false, sizeAttenuation: true, toneMapped: false,
    }));
    this.objeto.frustumCulled = false;
    this.objeto.renderOrder = 3;
    escena.add(this.objeto);
  }

  emitir(x, y, z, vx, vy, vz, vida, color) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    this.base.set([color.r, color.g, color.b], i * 3);
    this.vida[i] = this.vidaMax[i] = vida;
  }

  lanzar() {
    const [hx, hz] = this.zona;
    const lado = Math.random() < 0.5 ? -1 : 1;
    // Por los costados (detrás de las fachadas) o por las puntas de la calle.
    const enPunta = Math.random() < 0.3;
    const x = enPunta ? (Math.random() - 0.5) * hx * 2.4 : lado * (hx + 4 + Math.random() * 16);
    const z = enPunta ? lado * (hz + 6 + Math.random() * 20) : (Math.random() - 0.5) * (hz * 2 + 30);
    this.cohetes.push({ x, y: 4, z, vx: -Math.sign(x) * Math.random() * 1.5, vy: 23 + Math.random() * 7, vz: 0,
      color: COLORES[Math.floor(Math.random() * COLORES.length)], doble: Math.random() < 0.25 });
  }

  estallar(c) {
    const n = this.ligero ? 55 : 120;
    const fuerza = 11 + Math.random() * 6;
    const otro = c.doble ? COLORES[Math.floor(Math.random() * COLORES.length)] : c.color;
    for (let k = 0; k < n; k++) {
      // Dirección pareja sobre la esfera.
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      const v = fuerza * (0.85 + Math.random() * 0.3);
      this.emitir(c.x, c.y, c.z, r * Math.cos(a) * v, u * v + 1.5, r * Math.sin(a) * v, 1.6 + Math.random() * 0.9, k % 2 ? otro : c.color);
    }
    this.destello = Math.min(1, this.destello + 0.6);
    if (this.luz) this.luz.color.lerp(c.color, 0.25);
  }

  actualizar(dt) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    this.espera -= dt;
    if (this.espera <= 0) {
      this.lanzar();
      if (Math.random() < 0.3) this.lanzar();
      this.espera = 0.5 + Math.random() * 1.6;
    }
    const estela = new THREE.Color(0xffb46a);
    for (let i = this.cohetes.length - 1; i >= 0; i--) {
      const c = this.cohetes[i];
      c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
      c.vy -= GRAVEDAD_COHETE * dt;
      this.emitir(c.x, c.y, c.z, (Math.random() - 0.5) * 0.6, -1, (Math.random() - 0.5) * 0.6, 0.35, estela);
      if (c.vy < 5) { this.estallar(c); this.cohetes.splice(i, 1); }
    }
    const p = this.pos, v = this.vel, col = this.col, b = this.base, roce = Math.max(0, 1 - ROCE * dt);
    for (let i = 0; i < this.max; i++) {
      if (this.vida[i] <= 0) continue;
      this.vida[i] -= dt;
      const j = i * 3;
      if (this.vida[i] <= 0) { p[j + 1] = -9999; col[j] = col[j + 1] = col[j + 2] = 0; continue; }
      v[j] *= roce; v[j + 1] = v[j + 1] * roce - GRAVEDAD_CHISPA * dt; v[j + 2] *= roce;
      p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
      const f = (this.vida[i] / this.vidaMax[i]) ** 1.4 * (0.75 + 0.25 * Math.sin(this.t * 40 + i));
      col[j] = b[j] * f; col[j + 1] = b[j + 1] * f; col[j + 2] = b[j + 2] * f;
    }
    this.objeto.geometry.attributes.position.needsUpdate = true;
    this.objeto.geometry.attributes.color.needsUpdate = true;
    // Destello: la calle se ilumina un poco con cada estallido y vuelve a su luz de noche.
    if (this.luz) {
      this.destello = Math.max(0, this.destello - dt * 2.2);
      this.luz.intensity = this.luzBase * (1 + this.destello * 0.9);
      this.luz.color.lerp(this.colorLuz, dt * 1.5);
    }
  }

  quitar() {
    this.escena.remove(this.objeto);
    this.objeto.geometry.dispose();
    this.objeto.material.dispose();
    this.textura.dispose();
    if (this.luz) { this.luz.intensity = this.luzBase; if (this.colorLuz) this.luz.color.copy(this.colorLuz); }
  }
}
