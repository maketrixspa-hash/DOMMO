// Hora del día y clima: la misma geometría con otra luz y otro tiempo. Es solo visual, pero en línea los dos
// jugadores ven lo mismo: la hora sale del código de la sala y el clima, del mapa.
import * as THREE from 'three';

export const HORAS = { dia: 'Día', atardecer: 'Atardecer', noche: 'Noche' };
export const CLIMAS = { despejado: 'Despejado', lluvia: 'Lluvia', nieve: 'Nieve con viento', neblina: 'Neblina' };

// Mitad de las partidas de día, 30 % al atardecer y 20 % de noche.
export function horaDeCodigo(codigo = '') {
  let h = 2166136261;
  for (const c of String(codigo)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; // mezcla final
  const r = (h >>> 0) / 4294967296;
  return r < 0.5 ? 'dia' : r < 0.8 ? 'atardecer' : 'noche';
}

const CLIMA_DE_MAPA = { calle_volcada: 'lluvia', rapa_nui: 'neblina', torres_del_paine: 'nieve', central_invernal: 'nieve', muelle_de_vidrio: 'lluvia' };
export const climaDeMapa = (mapa) => CLIMA_DE_MAPA[mapa.id] ?? 'despejado';

// Cambia sol, cielo, rebote y niebla del escenario ya armado. 'dia' no toca nada.
export function aplicarHora(escenario, escena, mapa, hora, { ligero = false } = {}) {
  if (!hora || hora === 'dia' || !escenario.sol) return [];
  const { sol, hemi, cielo } = escenario;
  const noche = hora === 'noche';
  const extras = [];
  // Sol bajo (atardecer) o luna (noche): misma dirección horizontal, poca altura.
  const dir = sol.position.clone().setY(0).normalize();
  sol.position.copy(dir.multiplyScalar(80)).setY(noche ? 45 : 16);
  sol.color.set(noche ? 0x8fa6ff : 0xffa86a);
  sol.intensity *= noche ? 0.2 : 0.7;
  if (hemi) {
    hemi.color.set(noche ? 0x8098d3 : 0xffc9a0);
    hemi.groundColor.set(noche ? 0x5c5260 : 0x6a4a3a);
    hemi.intensity *= noche ? (ligero ? .83 : .63) : .8;
  }
  if (cielo?.material?.color) { cielo.material.color.set(noche ? 0x1a2238 : 0xffb48a); cielo.material.needsUpdate = true; }
  else if (cielo?.material?.uniforms?.sunPosition) {
    // Cielo físico (shader, sin color): al atardecer se baja su sol; de noche se oculta y queda un fondo oscuro.
    if (noche) { cielo.visible = false; escena.background = new THREE.Color(0x0b1020); }
    else cielo.material.uniforms.sunPosition.value.copy(sol.position).normalize();
  }
  if (escena.fog) escena.fog.color.set(noche ? 0x141a28 : 0xc9967a);
  escena.environmentIntensity = (escena.environmentIntensity ?? 0.65) * (noche ? 0.25 : 0.7);
  // De noche, focos en las cuatro esquinas y al centro: se ve, pero con zonas de sombra para esconderse.
  if (noche) {
    const { minX, maxX, minZ, maxZ } = mapa.limites;
    const puntos = ligero ? [[0, 0], [minX * 0.6, maxZ * 0.6]] : [[minX * 0.7, minZ * 0.7], [maxX * 0.7, maxZ * 0.7], [minX * 0.7, maxZ * 0.7], [maxX * 0.7, minZ * 0.7]];
    for (const [x, z] of puntos) {
      const luz = new THREE.PointLight(0xffd39a, 66, 26, 1.6);
      luz.position.set(x, 6, z);
      const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6, 6), new THREE.MeshStandardMaterial({ color: 0x3a3d42 }));
      poste.position.set(x, 3, z);
      const lampara = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2b0 }));
      lampara.position.set(x, 6.05, z);
      escena.add(luz, poste, lampara);
      extras.push(luz, poste, lampara);
    }
  }
  return extras;
}

// Partículas de lluvia o nieve en una caja que sigue a la cámara; la neblina acerca la niebla.
export class Clima {
  constructor(escena, tipo, { ligero = false } = {}) {
    this.tipo = tipo;
    this.escena = escena;
    this.objeto = null;
    if (tipo === 'neblina') {
      if (escena.fog) { this.nieblaAntes = [escena.fog.near, escena.fog.far]; escena.fog.near = 8; escena.fog.far = 70; }
      return;
    }
    if (tipo !== 'lluvia' && tipo !== 'nieve') return;
    const n = ligero ? 500 : tipo === 'lluvia' ? 1800 : 1300;
    this.n = n;
    this.caja = [40, 22, 40];
    const pos = new Float32Array(n * (tipo === 'lluvia' ? 6 : 3));
    this.base = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      this.base[i * 3] = (Math.random() - 0.5) * this.caja[0];
      this.base[i * 3 + 1] = Math.random() * this.caja[1];
      this.base[i * 3 + 2] = (Math.random() - 0.5) * this.caja[2];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.objeto = tipo === 'lluvia'
      ? new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xaec3d6, transparent: true, opacity: 0.31, depthWrite: false }))
      : new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.07, transparent: true, opacity: 0.85, depthWrite: false }));
    this.objeto.frustumCulled = false;
    this.objeto.renderOrder = 2;
    escena.add(this.objeto);
    this.t = 0;
  }

  actualizar(dt, camara) {
    if (!this.objeto) return;
    this.t += dt;
    const lluvia = this.tipo === 'lluvia';
    const caida = lluvia ? 16 : 1.3, viento = lluvia ? 1.2 : 2.4;
    const p = this.objeto.geometry.attributes.position.array, b = this.base, [cx, cy, cz] = this.caja;
    const ox = camara.position.x, oz = camara.position.z, oy = Math.max(0, camara.position.y - 6);
    for (let i = 0; i < this.n; i++) {
      let y = b[i * 3 + 1] - caida * dt;
      let x = b[i * 3] + viento * dt + (lluvia ? 0 : Math.sin(this.t * 1.3 + i) * 0.4 * dt);
      if (y < 0) { y += cy; x = (Math.random() - 0.5) * cx; }
      if (x > cx / 2) x -= cx;
      b[i * 3] = x; b[i * 3 + 1] = y;
      // Envuelve alrededor de la cámara para que siempre haya partículas cerca.
      const wx = ox + ((((x - ox) % cx) + cx * 1.5) % cx) - cx / 2;
      const wz = oz + ((((b[i * 3 + 2] - oz) % cz) + cz * 1.5) % cz) - cz / 2;
      if (lluvia) {
        // Una estela corta, con longitud aparente limitada al pasar muy cerca del ojo.
        const distancia = Math.hypot(wx - ox, oy + y - camara.position.y, wz - oz);
        const largo = Math.min(.095 + (i % 5) * .009, distancia * .017);
        p.set([wx, oy + y, wz, wx - viento * largo / caida, oy + y + largo, wz], i * 6);
      } else p.set([wx, oy + y, wz], i * 3);
    }
    this.objeto.geometry.attributes.position.needsUpdate = true;
  }

  quitar() {
    if (this.objeto) { this.escena.remove(this.objeto); this.objeto.geometry.dispose(); this.objeto.material.dispose(); }
    if (this.nieblaAntes && this.escena.fog) [this.escena.fog.near, this.escena.fog.far] = this.nieblaAntes;
  }
}
