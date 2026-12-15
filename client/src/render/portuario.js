import * as T from 'three';
import { grafiti, placa } from './arteUrbano.js';

const tonos = { portuario_turquesa: '#4c9690', portuario_coral: '#bd705d', portuario_ocre: '#c39a57' };
let paleta;

function material(color, textura = null, metros = 1) {
  const m = new T.MeshStandardMaterial({ color, map: textura, roughness: .91 });
  if (textura) m.userData.uvMundo = metros;
  return m;
}

function textura(pintar) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  let semilla = 19283;
  const azar = () => ((semilla = (Math.imul(1664525, semilla) + 1013904223) >>> 0) / 4294967296);
  pintar(ctx, azar);
  for (let i = 0; i < 16000; i++) {
    ctx.fillStyle = azar() < .5 ? '#342f2717' : '#fff3dd20';
    ctx.fillRect(azar() * 256, azar() * 256, 1 + azar() * 2, 1 + azar() * 2);
  }
  const mapa = new T.CanvasTexture(canvas);
  mapa.colorSpace = T.SRGBColorSpace;
  mapa.wrapS = mapa.wrapT = T.RepeatWrapping;
  mapa.anisotropy = 8;
  return mapa;
}

function piedras(columnas, filas) {
  return textura((ctx, azar) => {
    ctx.fillStyle = '#575149';
    ctx.fillRect(0, 0, 256, 256);
    const ancho = 256 / columnas, alto = 256 / filas;
    for (let fila = 0; fila < filas; fila++) {
      for (let col = -1; col < columnas; col++) {
        const x = (col + (fila % 2) * .5) * ancho, y = fila * alto;
        ctx.fillStyle = `hsl(${25 + azar() * 22} 10% ${42 + azar() * 21}%)`;
        ctx.beginPath();
        ctx.roundRect(x + 1.5, y + 1.5, ancho - 3, alto - 3, 3);
        ctx.fill();
      }
    }
  });
}

function acabados() {
  if (paleta) return paleta;
  const chapa = textura((ctx, azar) => {
    ctx.fillStyle = '#dbd5c9';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      const luz = ctx.createLinearGradient(x, 0, x + 16, 0);
      luz.addColorStop(0, '#58554d');
      luz.addColorStop(.27, '#eee9df');
      luz.addColorStop(.64, '#cac6bd');
      luz.addColorStop(1, '#8e887d');
      ctx.fillStyle = luz;
      ctx.fillRect(x, 0, 16, 256);
    }
    for (let i = 0; i < 170; i++) {
      ctx.fillStyle = '#69382422';
      ctx.fillRect(azar() * 256, azar() * 256, 1 + azar() * 5, 3 + azar() * 42);
    }
  });
  return paleta = {
    fachadas: Object.fromEntries(Object.entries(tonos).map(([id, color]) => [id, material(color, chapa, 2.56)])),
    pisoInterior: material(0xae8968, chapa, 3.9),
    techo: material(0x88695e, chapa, 3), piedra: material(0xc0ac96, piedras(5, 7), 2.2),
    adoquin: material(0xafa498, piedras(6, 9), 2.05),
    calle: material(0x776e66, piedras(10, 12), 2.6),
    marco: material(0xebe0cb), vidrio: material(0x334449), madera: material(0x674338, chapa, 2.5),
    terracota: material(0x9b5d43),
    hojas: [material(0x465c31), material(0x65783d), material(0x838c4c)],
    flores: [material(0xb04377), material(0xcc6394)],
    bombilla: new T.MeshStandardMaterial({ color: 0xffd5a0, emissive: 0xf4a358, emissiveIntensity: .48 }),
    metal: material(0x384e4a), blanco: material(0xf5ebdc), azul: material(0x274c89), rojo: material(0xaa382d),
  };
}

function caja(g, mat, x, y, z, w, h, d) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  g.add(m);
}

function jardinera(g, x, y, z, ancho, variante) {
  const m = acabados();
  caja(g, m.terracota, x, y, z, ancho, .16, .22);
  for (let i = 0; i < 9; i++) {
    const hoja = new T.Mesh(new T.IcosahedronGeometry(.12 + (i % 3) * .027, 1), m.hojas[(i + variante) % 3]);
    hoja.position.set(x + (i / 8 - .5) * ancho * .94, y + .08 + .042 * (i % 4), z + .045 * Math.sin(i * 4));
    hoja.scale.set(1.27, 1.16, .89);
    hoja.rotation.y = i * 2.4;
    g.add(hoja);
    if (i % 2 === 0) {
      const flor = new T.Mesh(new T.IcosahedronGeometry(.057, 1), m.flores[(i / 2 + variante) % 2]);
      flor.position.copy(hoja.position).add(new T.Vector3(.02, .11, .058));
      g.add(flor);
    }
  }
}

function farol(g, x, y) {
  const m = acabados();
  caja(g, m.metal, x, y + .09, .15, .055, .065, .29);
  caja(g, m.metal, x, y + .09, .29, .24, .055, .22);
  caja(g, m.bombilla, x, y - .035, .29, .145, .21, .14);
  caja(g, m.metal, x, y - .16, .29, .19, .045, .17);
  for (const lado of [-1, 1]) caja(g, m.metal, x + lado * .079, y - .025, .367, .025, .23, .026);
}

export function modeloPortuario(b) {
  const m = acabados();
  const g = new T.Group();
  const w = b.hw * 2, d = b.hd * 2, h = b.y1 - b.y0;
  const esMuro = b.visual?.endsWith('_muro');
  const fachada = m.fachadas[esMuro ? b.visual.slice(0, -5) : b.visual];
  if (esMuro && fachada) {
    const zocalo = b.y0 === 0 ? Math.min(.55, h) : 0;
    if (zocalo) caja(g, m.piedra, 0, zocalo / 2, 0, w, zocalo, d);
    if (h > zocalo) caja(g, fachada, 0, (h + zocalo) / 2, 0, w, h - zocalo, d);
    return g;
  }
  if (!fachada) {
    caja(g, m.piedra, 0, h / 2, 0, w, h, d);
    return g;
  }

  caja(g, m.pisoInterior, 0, .009, 0, w - .20, .016, d - .20);
  for (let z = -d / 2 + 1; z < d / 2; z += 2.7) {
    caja(g, m.madera, 0, h - .46, z, w - .22, .17, .14);
  }
  caja(g, m.madera, 0, h * .52, 0, w + .10, .14, d + .10);
  caja(g, m.marco, 0, h - .08, 0, w + .14, .17, d + .14);
  const pendiente = .23;
  const faldon = (w / 2 + .19) / Math.cos(pendiente);
  for (const lado of [-1, 1]) {
    const techo = new T.Mesh(new T.BoxGeometry(faldon, .1, d + .4), m.techo);
    techo.position.set(lado * w / 4, h + w / 4 * Math.tan(pendiente), 0);
    techo.rotation.z = -lado * pendiente;
    g.add(techo);
  }
  const fronton = new T.Shape();
  fronton.moveTo(-w / 2, 0);
  fronton.lineTo(0, w / 2 * Math.tan(pendiente));
  fronton.lineTo(w / 2, 0);
  fronton.closePath();
  for (const lado of [-1, 1]) {
    const cara = new T.Mesh(new T.ShapeGeometry(fronton), fachada);
    cara.position.set(0, h, lado * d / 2);
    cara.rotation.y = lado === 1 ? 0 : Math.PI;
    g.add(cara);
  }

  for (const lateral of [false, true]) {
    const largo = lateral ? d : w, fondo = lateral ? w : d;
    const modulos = Math.floor(largo / 2.75);
    for (const lado of [-1, 1]) {
      const frente = new T.Group();
      frente.rotation.y = (lateral ? Math.PI / 2 : 0) + (lado < 0 ? Math.PI : 0);
      frente.translateZ(fondo / 2);
      g.add(frente);
      for (const x of [-.93, .93]) caja(frente, m.marco, x, 1.25, .024, .095, 2.5, .085);
      caja(frente, m.marco, 0, 2.50, .024, 1.96, .10, .085);
      farol(frente, 1.4, 2.16);
      const calle = lateral && lado === 1 && b.cz >= 0;
      if (calle) {
        const ruta = b.cx < -12 ? 'Escalera' : b.cx < 0 ? 'Pasaje' : 'Calle principal';
        placa(frente, ruta, -1.5, b.cx < -12 ? 4.13 : 2.57, 1.6);
      }
      for (let i = 0; i < modulos; i++) {
        const x = largo * ((i + .5) / modulos - .5);
        for (const y of [1.64, h * .75]) {
          if (y === 1.64 && Math.abs(x) < 1.45) continue;
          if (calle && y === 1.64 && i === 0) {
            grafiti(frente, 'portuario', b.cx > 0 ? 0 : 1, x, 1.65, 2.47);
            continue;
          }
          caja(frente, m.marco, x, y, .022, .99, 1.38, .047);
          caja(frente, m.vidrio, x, y, .050, .82, 1.20, .018);
          caja(frente, m.marco, x, y, .066, .039, 1.18, .021);
          caja(frente, m.marco, x, y + .08, .066, .81, .045, .021);
          caja(frente, m.piedra, x, y - .72, .065, 1.10, .075, .15);
          if (y > 2.8 && i % 3 !== 1) jardinera(frente, x, y - .78, .18, .78, i % 2);
        }
      }
    }
  }
  return g;
}

export function decoracionPortuaria() {
  const g = new T.Group(), m = acabados();
  caja(g, m.adoquin, 1, .008, 0, 4, .012, 28);
  caja(g, m.adoquin, 9.72, .027, 0, 1.44, .05, 43);
  caja(g, m.piedra, 10.48, .037, 0, .14, .06, 43);
  for (const z of [-18, -10, 10, 18]) {
    caja(g, m.metal, 10.32, .24, z, .067, .48, .067);
  }
  for (const z of [-12, -9, -5, 5, 9, 12]) {
    jardinera(g, -.80, .094, z, .29, z % 2 === 0 ? 0 : 1);
    jardinera(g, 2.80, .094, z, .29, z % 2 === 0 ? 1 : 0);
  }

  // La baranda queda sobre la junta con las casas, fuera del ancho de paso.
  for (let z = -15; z <= 15; z += 1) {
    const y = Math.min(3, (16 - Math.abs(z)) * .5);
    caja(g, m.metal, -9.54, y + .42, z, .045, .84, .045);
    if (z < 15) {
      const siguiente = Math.min(3, (16 - Math.abs(z + 1)) * .5);
      const pasamanos = new T.Mesh(new T.BoxGeometry(.065, .052, Math.hypot(1, siguiente - y)), m.metal);
      pasamanos.position.set(-9.54, (y + siguiente) / 2 + .83, z + .5);
      pasamanos.rotation.x = -Math.atan2(siguiente - y, 1);
      g.add(pasamanos);
    }
  }
  caja(g, m.blanco, 6, 4.3, 13.53, 1.10, .34, .025);
  caja(g, m.rojo, 6, 3.96, 13.53, 1.10, .34, .025);
  caja(g, m.azul, 5.62, 4.3, 13.55, .34, .34, .025);
  const estrella = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const radio = i % 2 ? .037 : .087;
    const angulo = Math.PI / 2 + i * Math.PI / 5;
    estrella[i ? 'lineTo' : 'moveTo'](radio * Math.cos(angulo), radio * Math.sin(angulo));
  }
  estrella.closePath();
  const simbolo = new T.Mesh(new T.ShapeGeometry(estrella), m.blanco);
  simbolo.position.set(5.62, 4.3, 13.572);
  g.add(simbolo);
  return g;
}

export function ambientePortuario() {
  return { piso: acabados().calle, exterior: acabados().piedra, cielo: 0xbac8db,
    niebla: [0xd3c4b5, 55, 210], sombra: 34, extra: .14 };
}

export function iluminarPortuario(luz) {
  luz.cielo.geometry.dispose();
  luz.cielo.geometry = new T.SphereGeometry(470, 40, 24);
  luz.cielo.material.map = cieloConNubes();
  luz.cielo.material.color.setHex(0xffffff);
  luz.cielo.material.toneMapped = false;
  luz.cielo.material.needsUpdate = true;
  luz.sol.position.set(-18, 26, 35);
  luz.sol.color.setHex(0xffd4a3);
  luz.hemi.intensity = 1.75;
}

export function fondoPortuario() {
  const g = new T.Group();
  g.add(
    cerroLejano(-122, -104, 154, 94, 40, 0xa6b3bf, .7),
    cerroLejano(122, -112, 163, 100, 44, 0xa9b6c1, 2.7),
    cerroLejano(-98, -68, 102, 72, 29, 0xa3aeb6, 1.6),
    cerroLejano(99, -75, 105, 76, 31, 0xa6b1ba, 3.9),
  );
  const tierra = material(0x827a65);
  const casas = Object.values(tonos).map(color => material(color));
  const techo = material(0x795f56);
  for (let fila = 0; fila < 5; fila++) {
    const base = 2 + fila * 2.1;
    const z = -33 - fila * 8;
    caja(g, tierra, 0, base / 2, z, 105, base, 8.1);
    for (let i = 0; i < 17; i++) {
      const x = (i - 8) * 5.9 + Math.sin(i * 12 + fila) * 1.4;
      const alto = 2.5 + (i * 7 + fila) % 4 * .37;
      const ancho = 3.6 + (i + fila) % 3 * .42;
      caja(g, casas[(i + fila) % casas.length], x, base + alto / 2, z, ancho, alto, 3.4);
      caja(g, techo, x, base + alto + .09, z, ancho + .3, .18, 3.7);
    }
  }
  return g;
}

let texturaCielo;
function cieloConNubes() {
  if (texturaCielo) return texturaCielo;
  const lienzo = document.createElement('canvas');
  lienzo.width = 2048;
  lienzo.height = 1024;
  const ctx = lienzo.getContext('2d');
  const degradado = ctx.createLinearGradient(0, 0, 0, 650);
  degradado.addColorStop(0, '#6896c3');
  degradado.addColorStop(.46, '#94b6d6');
  degradado.addColorStop(.78, '#e5d9ca');
  degradado.addColorStop(1, '#d7c6b7');
  ctx.fillStyle = degradado;
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);

  let semilla = 831;
  const azar = () => ((semilla = (Math.imul(1664525, semilla) + 1013904223) >>> 0) / 4294967296);
  for (let grupo = 0; grupo < 19; grupo++) {
    const x = grupo * lienzo.width / 19;
    const y = 230 + azar() * 240;
    for (let i = 0; i < 26; i++) {
      const dx = (azar() - .5) * 150, dy = (azar() - .5) * 31;
      const radio = 13 + azar() * 25;
      for (const vuelta of [-lienzo.width, 0, lienzo.width]) {
        ctx.save();
        ctx.translate(x + dx + vuelta, y + dy);
        ctx.scale(1.65, .59);
        const nube = ctx.createRadialGradient(0, -radio * .14, 1, 0, 0, radio);
        nube.addColorStop(0, '#fff4e9a0');
        nube.addColorStop(.55, '#f7ecdf63');
        nube.addColorStop(1, '#f7ecdf00');
        ctx.fillStyle = nube;
        ctx.fillRect(-radio, -radio, radio * 2, radio * 2);
        ctx.restore();
      }
    }
  }
  texturaCielo = new T.CanvasTexture(lienzo);
  texturaCielo.colorSpace = T.SRGBColorSpace;
  texturaCielo.wrapS = T.RepeatWrapping;
  return texturaCielo;
}

function cerroLejano(x, z, ancho, largo, cima, color, fase) {
  const geo = new T.PlaneGeometry(ancho, largo, 42, 22);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colores = [];
  const base = new T.Color(color);
  for (let i = 0; i < pos.count; i++) {
    const u = 2 * pos.getX(i) / ancho, v = 2 * pos.getZ(i) / largo;
    const borde = Math.max(0, 1 - u * u - v * v);
    const perfil = .82 + .15 * Math.cos(u * 7 + fase) + .08 * Math.sin(v * 8 - fase);
    pos.setY(i, -2 + cima * Math.pow(borde, 1.25) * perfil);
    const luz = base.clone().lerp(new T.Color(0xe4d8ce), .16 + .14 * Math.sin(u * 6 + v * 3));
    colores.push(luz.r, luz.g, luz.b);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colores, 3));
  const cerro = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, fog: true }));
  cerro.position.set(x, .8, z);
  return cerro;
}
