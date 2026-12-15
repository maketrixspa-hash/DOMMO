// Ayuda opcional de medición. El recorrido normal no lleva superposiciones.
import * as THREE from 'three';
import { crearGranada, pasoGranada, GRANADAS } from '../../../shared/granadas.js';

export class MarcasLibre {
  constructor(escena, mapa) {
    this.escena = escena;
    this.mapa = mapa;
    this.grupo = new THREE.Group();
    this.grupo.visible = false;
    // Trayectoria prevista del humo (hasta que estalla) y el punto donde quedaría la nube.
    this.linea = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(3 * 120), 3)),
      new THREE.LineDashedMaterial({ color: 0xd8e6ff, dashSize: .25, gapSize: .15, transparent: true, opacity: .8 }));
    this.linea.frustumCulled = false;
    this.linea.renderOrder = 9;
    this.caida = new THREE.Mesh(new THREE.RingGeometry(GRANADAS.humo.radio - .1, GRANADAS.humo.radio, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xd8e6ff, transparent: true, opacity: .55, depthWrite: false }));
    this.caida.renderOrder = 9;
    this.grupo.add(this.linea, this.caida);
    this.tiradas = [];
    escena.add(this.grupo);
  }

  // Simula el humo como si se lanzara ahora (mismo código que la granada real) y dibuja su recorrido.
  actualizar(estado, medir = false) {
    this.grupo.visible = medir;
    if (!medir) return;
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

  // Un punto en el suelo, visible solo al medir y oculto tras los muros.
  tirada(x, y, z) {
    let marca = this.tiradas.length >= 8 ? this.tiradas.shift() : null;
    if (!marca) {
      marca = new THREE.Mesh(new THREE.CircleGeometry(.13, 16).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x9fd0ff }));
      this.grupo.add(marca);
    }
    marca.position.set(x, y + .018, z);
    this.tiradas.push(marca);
  }

  quitar() {
    this.escena.remove(this.grupo);
    for (const objeto of this.grupo.children) {
      objeto.geometry.dispose();
      objeto.material.dispose();
    }
  }
}
