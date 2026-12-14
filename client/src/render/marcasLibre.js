// Recorrido libre: marcas para aprender un mapa sin rival. Columnas de luz en el paso de cada ruta (con su nombre),
// anillo en la zona de desempate, la trayectoria del humo antes de lanzarlo y dónde cayó cada humo lanzado.
import * as THREE from 'three';
import { crearGranada, pasoGranada, GRANADAS } from '../../../shared/granadas.js';

function etiqueta(texto, color) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(10,14,12,.72)';
  g.fillRect(0, 8, 512, 80);
  g.fillStyle = color;
  g.fillRect(0, 8, 10, 80);
  g.font = '600 44px system-ui, sans-serif';
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.fillText(texto, 28, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(3.2, .6, 1);
  s.renderOrder = 10;
  return s;
}

export class MarcasLibre {
  constructor(escena, mapa) {
    this.escena = escena;
    this.mapa = mapa;
    this.grupo = new THREE.Group();
    for (const r of mapa.rutas ?? []) {
      if (!r.paso) continue;
      const [x, z] = r.paso;
      const columna = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 6, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: r.color, transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide }));
      columna.position.set(x, 3, z);
      const cartel = etiqueta(`${r.nombre}`, r.color);
      cartel.position.set(x, 3.4, z);
      this.grupo.add(columna, cartel);
    }
    const d = mapa.zonaDesempate;
    if (d) {
      const radio = d.radio ?? Math.max(d.hw ?? 2, d.hd ?? 2);
      const anillo = new THREE.Mesh(new THREE.RingGeometry(radio - .12, radio, 48).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: .6, depthWrite: false }));
      anillo.position.set(d.x ?? 0, .05, d.z ?? 0);
      const cartel = etiqueta('Zona de desempate', '#ffd34d');
      cartel.position.set(d.x ?? 0, 2.4, d.z ?? 0);
      this.grupo.add(anillo, cartel);
    }
    // Trayectoria prevista del humo (hasta que estalla) y el punto donde quedaría la nube.
    this.linea = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(3 * 120), 3)),
      new THREE.LineDashedMaterial({ color: 0xd8e6ff, dashSize: .25, gapSize: .15, transparent: true, opacity: .8, depthTest: false }));
    this.linea.frustumCulled = false;
    this.linea.renderOrder = 9;
    this.caida = new THREE.Mesh(new THREE.RingGeometry(GRANADAS.humo.radio - .1, GRANADAS.humo.radio, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xd8e6ff, transparent: true, opacity: .55, depthWrite: false, depthTest: false }));
    this.caida.renderOrder = 9;
    this.grupo.add(this.linea, this.caida);
    this.tiradas = [];
    escena.add(this.grupo);
  }

  // Simula el humo como si se lanzara ahora (mismo código que la granada real) y dibuja su recorrido.
  actualizar(estado) {
    const g = crearGranada('humo', estado, 0, this.mapa);
    const pos = this.linea.geometry.attributes.position;
    const paso = GRANADAS.humo.mecha / 119;
    for (let i = 0; i < 120; i++) {
      pos.setXYZ(i, g.x, g.y, g.z);
      pasoGranada(g, paso, this.mapa);
    }
    pos.needsUpdate = true;
    this.linea.computeLineDistances();
    this.caida.position.set(g.x, g.y + .03, g.z);
  }

  // Marca permanente donde estalló un humo lanzado, numerada, para repetir la alineación.
  tirada(x, y, z) {
    const n = this.tiradas.length + 1;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, .06, 16), new THREE.MeshBasicMaterial({ color: 0x9fd0ff }));
    m.position.set(x, y + .03, z);
    const c = etiqueta(`Humo ${n}`, '#9fd0ff');
    c.scale.multiplyScalar(.6);
    c.position.set(x, y + 1, z);
    this.grupo.add(m, c);
    this.tiradas.push([m, c]);
    if (this.tiradas.length > 8) for (const o of this.tiradas.shift()) this.grupo.remove(o);
  }

  quitar() { this.escena.remove(this.grupo); }
}
