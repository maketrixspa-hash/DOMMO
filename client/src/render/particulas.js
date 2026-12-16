// Partículas de impacto: chispas (aditivas, se apagan) y esquirlas o polvo (caen con gravedad).
// Un solo THREE.Points por tipo con un búfer fijo: no crea objetos por disparo.
import * as THREE from 'three';

let texturaPunto = null;
function puntoRedondo() {
  if (texturaPunto) return texturaPunto;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.85)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  texturaPunto = new THREE.CanvasTexture(c);
  return texturaPunto;
}

export class Particulas {
  constructor(escena, { max = 256, tam = 0.03, aditivo = false } = {}) {
    this.max = max;
    this.aditivo = aditivo;
    this.pos = new Float32Array(max * 3).fill(-9999);
    this.col = new Float32Array(max * 3);
    this.base = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.vida = new Float32Array(max);
    this.dur = new Float32Array(max).fill(1);
    this.gravedad = new Float32Array(max);
    this.siguiente = 0;
    this.vivas = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.puntos = new THREE.Points(geo, new THREE.PointsMaterial({
      size: tam, map: puntoRedondo(), vertexColors: true, transparent: true, depthWrite: false,
      blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending, alphaTest: aditivo ? 0 : 0.2,
    }));
    this.puntos.visible = false;
    this.puntos.frustumCulled = false;
    this.puntos.renderOrder = 2;
    escena.add(this.puntos);
  }

  // p: punto de impacto, n: normal de la superficie. color: THREE.Color o número.
  emitir(p, n, cantidad, { color, velocidad = 3, abanico = 0.6, vida = 0.35, gravedad = 9.8, variacion = 0.25 } = {}) {
    const c = new THREE.Color(color);
    for (let k = 0; k < cantidad; k++) {
      const i = this.siguiente;
      this.siguiente = (i + 1) % this.max;
      const i3 = i * 3;
      // Dirección: la normal más un cono aleatorio.
      let dx = n[0] + (Math.random() * 2 - 1) * abanico;
      let dy = n[1] + (Math.random() * 2 - 1) * abanico + 0.2;
      let dz = n[2] + (Math.random() * 2 - 1) * abanico;
      const l = Math.hypot(dx, dy, dz) || 1;
      const v = velocidad * (0.45 + Math.random() * 0.75);
      this.vel[i3] = (dx / l) * v; this.vel[i3 + 1] = (dy / l) * v; this.vel[i3 + 2] = (dz / l) * v;
      this.pos[i3] = p[0] + n[0] * 0.02; this.pos[i3 + 1] = p[1] + n[1] * 0.02; this.pos[i3 + 2] = p[2] + n[2] * 0.02;
      const tono = 1 - Math.random() * variacion;
      this.base[i3] = c.r * tono; this.base[i3 + 1] = c.g * tono; this.base[i3 + 2] = c.b * tono;
      this.col[i3] = this.base[i3]; this.col[i3 + 1] = this.base[i3 + 1]; this.col[i3 + 2] = this.base[i3 + 2];
      this.dur[i] = vida * (0.6 + Math.random() * 0.8);
      this.vida[i] = this.dur[i];
      this.gravedad[i] = gravedad;
    }
    this.puntos.visible = true;
    this.puntos.geometry.attributes.color.needsUpdate = true;
    this.vivas = this.max;
  }

  actualizar(dt) {
    if (!this.vivas) return;
    let vivas = 0;
    for (let i = 0; i < this.max; i++) {
      if (this.vida[i] <= 0) continue;
      const i3 = i * 3;
      this.vida[i] -= dt;
      if (this.vida[i] <= 0) { this.pos[i3 + 1] = -9999; continue; }
      vivas++;
      const roce = Math.exp(-2.5 * dt);
      this.vel[i3] *= roce; this.vel[i3 + 2] *= roce;
      this.vel[i3 + 1] = this.vel[i3 + 1] * roce - this.gravedad[i] * dt;
      this.pos[i3] += this.vel[i3] * dt; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      if (this.aditivo) {
        // Las chispas se enfrían: de blanco amarillo a naranjo y se apagan.
        const k = this.vida[i] / this.dur[i];
        this.col[i3] = this.base[i3] * k; this.col[i3 + 1] = this.base[i3 + 1] * k * k; this.col[i3 + 2] = this.base[i3 + 2] * k * k * k;
      }
    }
    this.puntos.visible = vivas > 0;
    this.vivas = vivas;
    this.puntos.geometry.attributes.position.needsUpdate = true;
    if (this.aditivo) this.puntos.geometry.attributes.color.needsUpdate = true;
  }
}

// Clase de superficie de una caja del mapa, para elegir el efecto del impacto.
const METAL = new Set(['contenedor', 'vagon', 'barrera', 'turbina', 'riel', 'baranda', 'torre', 'techo', 'techo_anden', 'galpon']);
const MADERA = new Set(['caja', 'cajas', 'entrepiso', 'peldano_bodega', 'escalera']);
export function superficieDe(caja, punto, n) {
  if (!caja) return punto && punto[1] < 0.06 && n?.[1] > 0.7 ? 'suelo' : 'hormigon';
  if (caja.material === 'madera' || MADERA.has(caja.visual) || MADERA.has(caja.tipo)) return 'madera';
  if (caja.material === 'metal' || METAL.has(caja.visual) || METAL.has(caja.tipo)) return 'metal';
  if (n?.[1] > 0.7 && (caja.tipo === 'anden' || caja.y1 < 0.3)) return 'suelo';
  return 'hormigon';
}
