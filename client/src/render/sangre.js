import * as T from 'three';
import { Particulas } from './particulas.js';

// Un solo dibujo para la nube del impacto. Las gotas sueltas siguen su propia trayectoria.
function salpicadura() {
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 128;
  const ctx = lienzo.getContext('2d');
  ctx.translate(64, 64);
  const nube = ctx.createRadialGradient(0, 0, 3, 0, 0, 49);
  nube.addColorStop(0, '#b5000af2');
  nube.addColorStop(.48, '#ba000aac');
  nube.addColorStop(1, '#89000000');
  ctx.fillStyle = nube;
  ctx.fillRect(-64, -64, 128, 128);
  for (let i = 0; i < 75; i++) {
    const a = i * 2.4, r = 4 + 52 * Math.random(), tam = 1 + 3 * Math.random();
    ctx.fillStyle = ['#8c0008', '#e51017', '#ba0007'][i % 3];
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * r, Math.sin(a) * r, tam * 1.9, tam * .65, a, 0, 2 * Math.PI);
    ctx.fill();
  }
  const mapa = new T.CanvasTexture(lienzo);
  mapa.colorSpace = T.SRGBColorSpace;
  return mapa;
}

export class Sangre {
  constructor(escena, ligero) {
    this.escena = escena;
    this.ligero = ligero;
    this.gotas = new Particulas(escena, { max: ligero ? 80 : 160, tam: .14 });
    this.gotas.puntos.material.toneMapped = false;
    this.mapa = salpicadura();
    this.nubes = [];
    this.siguiente = 0;
  }

  emitir(p, camara) {
    const hacia = camara.position.clone().sub(new T.Vector3(...p));
    const distancia = hacia.length();
    if (distancia < .35) return;
    hacia.normalize();
    const i = this.siguiente;
    this.siguiente = (i + 1) % (this.ligero ? 6 : 12);
    let nube = this.nubes[i];
    if (!nube) {
      nube = new T.Sprite(new T.SpriteMaterial({
        map: this.mapa, toneMapped: false, depthWrite: false, depthTest: true,
      }));
      this.escena.add(nube);
      this.nubes.push(nube);
    }
    nube.visible = true;
    nube.position.set(...p).addScaledVector(hacia, .09);
    nube.material.rotation = Math.random() * 2 * Math.PI;
    nube.material.opacity = 1;
    nube.scale.setScalar(.35);
    nube.userData.edad = 0;
    nube.userData.tam = Math.min(1.35, .77 + distancia * .018);
    this.gotas.emitir(nube.position.toArray(), [hacia.x * .55, .24, hacia.z * .55], this.ligero ? 16 : 26,
      { color: 0xeb0a13, vida: .51, gravedad: 8, velocidad: 2.25, abanico: 1.1, variacion: .6 });
  }

  actualizar(dt) {
    this.gotas.actualizar(dt);
    for (const nube of this.nubes) {
      if (!nube.visible) continue;
      const t = nube.userData.edad += dt;
      nube.visible = t < .4;
      nube.scale.setScalar(nube.userData.tam * (.42 + .58 * (1 - Math.exp(-14 * t))));
      nube.position.y -= dt * 2.8 * t;
      nube.material.opacity = Math.min(1, Math.max(0, (.4 - t) / .27));
    }
  }
}
