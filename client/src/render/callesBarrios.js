import * as T from 'three';
import { aleatorio, caja, contacto, lienzo, pieza, tubo } from './materialesBarrios.js';
import { arbol, jardinera, palmera, racimo } from './vegetacionBarrios.js';

function guirnalda(g, m, a, b, caida, tipo) {
  const curva = new T.QuadraticBezierCurve3(a, a.clone().lerp(b, .5).add(new T.Vector3(0, -caida * 2, 0)), b);
  pieza(g, new T.TubeGeometry(curva, 24, .012, 4), m.hierro, 0, 0, 0);
  const n = Math.floor(a.distanceTo(b) / .52);
  for (let i = 1; i < n; i++) {
    const punto = curva.getPointAt(i / n);
    if (tipo === 'nubia') {
      const forma = new T.Shape();
      forma.moveTo(-.19, 0);
      forma.lineTo(.19, 0);
      forma.lineTo(.04, -.38);
      forma.closePath();
      const tela = m.telas[i % 5];
      tela.side = T.DoubleSide;
      const adorno = pieza(g, new T.ShapeGeometry(forma), tela, ...punto.toArray());
      adorno.rotation.x = .26 * Math.sin(i * 3.7);
    } else {
      const { x, y, z } = punto;
      caja(g, m.hierro, x, y - .052, z, .052, .114, .052);
      pieza(g, new T.SphereGeometry(.062, 8, 6), m.luz, x, y - .14, z);
    }
  }
}

function alfombra(color, centro) {
  const map = lienzo(256, 512, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    for (const margen of [4, 10, 31, 36]) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = margen % 2 ? '#142d3a' : '#deb377';
      ctx.strokeRect(margen, margen, w - margen * 2, h - margen * 2);
    }
    for (let y = 21; y < h - 12; y += 21) {
      for (const x of [21, w - 21]) {
        ctx.fillStyle = '#f3c386';
        ctx.fillRect(x - 5, y - 5, 10, 10);
      }
    }
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(128, 114 + i * 142);
      ctx.rotate(Math.PI / 4);
      for (let j = 0; j < 6; j++) {
        ctx.fillStyle = [centro, '#ebcb8b', '#192f35', color][j % 4];
        const radio = 49 - j * 8;
        ctx.fillRect(-radio, -radio, radio * 2, radio * 2);
      }
      ctx.restore();
    }
    for (let y = 0; y < h; y += 2) {
      ctx.fillStyle = '#1f1c211c';
      ctx.fillRect(0, y, w, 1);
    }
  });
  return new T.MeshStandardMaterial({ map, roughness: .99, side: T.DoubleSide });
}

function puesto(g, m, tejidos, x, z, giro) {
  const mesa = new T.Group();
  mesa.position.set(x, 0, z);
  mesa.rotation.y = giro;
  g.add(mesa);
  contacto(mesa, m, 0, .42, 3.2, 1.56, .057);
  caja(mesa, m.madera, 0, .42, .39, 1.85, .8, .66);
  caja(mesa, m.marco, 0, .83, .39, 2, .084, .75);
  for (const lado of [-1, 1]) {
    tubo(mesa, m.madera, [lado, 0, .2], [lado, 2.53, .2], .043);
    const tela = lado < 0 ? tejidos[0] : tejidos[1];
    pieza(mesa, new T.PlaneGeometry(.86, 1.68), tela, lado * .46, 1.63, .2);
    for (let i = 0; i < 9; i++) caja(mesa, m.claro, lado * .46 + (i - 4) * .093, .77, .21, .012, .084, .018);
  }
  tubo(mesa, m.madera, [-1.13, 2.51, .19], [1.13, 2.51, .19], .047);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * .37;
    const cuenco = new T.CylinderGeometry(.171, .094, .15, 12);
    pieza(mesa, cuenco, m.cobre, x, .934, .52);
    pieza(mesa, new T.ConeGeometry(.16, .17, 16), m.telas[i], x, 1.09, .52);
  }
}

function banco(g, m, x, z, giro) {
  const grupo = new T.Group();
  grupo.position.set(x, 0, z);
  grupo.rotation.y = giro;
  g.add(grupo);
  contacto(grupo, m, 0, .19, 2.8, 1.41, .07);
  for (let i = 0; i < 4; i++) {
    caja(grupo, m.madera, 0, .50, .13 * i, 1.84, .07, .116);
    if (i < 3) caja(grupo, m.madera, 0, .65 + i * .132, -.065, 1.84, .115, .056);
  }
  for (const lado of [-.69, .69]) {
    caja(grupo, m.hierro, lado, .49, -.12, .063, .98, .065);
    caja(grupo, m.hierro, lado, .226, .39, .065, .46, .067);
    caja(grupo, m.hierro, lado, .443, .162, .086, .069, .599);
  }
}

// Bordes y juntas por tramo. En la bahía el paseo corre de oeste a este.
function pavimento(g, m, azar, ligero, x, z, largo, ancho, urbano, giro = 0) {
  const tramo = new T.Group();
  tramo.position.set(x, 0, z);
  tramo.rotation.y = giro;
  g.add(tramo);
  const acera = urbano ? 1.74 : .73;
  for (const s of [-1, 1]) {
    const borde = ancho - acera;
    caja(tramo, m.acera, s * (ancho - acera / 2), .016, 0, acera, .04, largo);
    const n = Math.ceil(largo);
    for (let i = 0; i < n; i++) {
      caja(tramo, m.piedra, s * (borde - .08), .023, largo * ((i + .5) / n - .5), .16, .053, largo / n - .015);
    }
    if (urbano) caja(tramo, m.claro, s * (borde - .29), .004, 0, .07, .006, largo);
    for (const t of [-.31, .31]) {
      const px = s * (borde - .43);
      caja(tramo, m.hierro, px, .006, t * largo, .31, .009, .49);
      for (let j = -3; j <= 3; j++) caja(tramo, m.oscuro, px, .012, t * largo + j * .058, .23, .004, .024);
    }
  }
  if (ligero) return;
  for (let i = 0; i < largo * (urbano ? 23 : 8); i++) {
    const px = (azar() - .5) * ancho * 2, pz = (azar() - .5) * largo;
    const y = Math.abs(px) > ancho - acera - .16 ? .054 : .009;
    const mat = urbano ? (azar() > .16 ? m.petalo : m.verde) : (azar() > .6 ? m.verde : m.barro);
    const hoja = pieza(tramo, new T.CircleGeometry(.022 + azar() * .038, 5), mat, px, y, pz);
    hoja.rotation.set(-Math.PI / 2, 0, azar() * 6.28);
    hoja.scale.y = .46;
  }
}

function plaza(g, m, x, z, radio, nubia) {
  const n = 48;
  const disco = pieza(g, new T.CylinderGeometry(radio, radio, .021, n), m.acera, x, .002, z);
  disco.rotation.y = Math.PI / n;
  for (const r of [radio, radio - .58, radio * .43]) {
    const mat = nubia ? m.azul : m.piedra;
    pieza(g, new T.RingGeometry(r - .11, r, n), mat, x, .016, z).rotation.x = -Math.PI / 2;
  }
  for (let i = 0; i < n; i++) {
    const a = i * Math.PI * 2 / n;
    const tono = nubia ? m.telas[i % 3] : (i % 2 ? m.claro : m.marco);
    caja(g, tono, x + (radio - .33) * Math.sin(a), .018, z + (radio - .33) * Math.cos(a),
      radio * .1, .006, .31).rotation.y = a;
    if (i % 3 === 0) {
      const r = radio * .23;
      caja(g, tono, x + r * Math.sin(a), .019, z + r * Math.cos(a), .09, .008, r * 1.35).rotation.y = a;
    }
  }
}

function paseo(g, mapa, m, azar, ligero) {
  const estilo = mapa.estiloBarrio;
  const urbano = estilo === 'kirribilli', zoco = estilo === 'alseef', nubia = estilo === 'nubia';
  const tejidos = zoco || nubia ? [alfombra('#9b372a', '#125058'), alfombra('#246777', '#ca5b26')] : [];
  const via = (...args) => pavimento(g, m, azar, ligero, ...args);
  if (urbano) {
    // El cruce oeste desemboca en un pasaje abierto por la casa del puerto.
    for (const s of [-1, 1]) {
      via(.25, s * 17, 26, 3.75, true);
      for (let i = -3; i <= 3; i++) caja(g, m.claro, .25 + i * .48, .009, s * 5.65, .28, .008, 1.24);
    }
    via(-11, 0, 19, 3.6, true, Math.PI / 2);
    for (let i = -3; i <= 3; i++) caja(g, m.claro, -3.8, .009, i * .45, 1.2, .008, .26);
    banco(g, m, -18, -3.1, 0);
    banco(g, m, -18, 3.1, Math.PI);
  } else if (zoco) {
    via(-1, 0, 65, 2.95, false, Math.PI / 2);
    for (const s of [-1, 1]) via(s * 10, 0, 31, 1.38, false);
    cubiertaMercado(g, m);
  } else if (nubia) {
    plaza(g, m, 0, 4, 6.38, true);
    for (const x of [-6.3, 6.3]) for (const z of [-3.1, 11.3]) {
      palmera(g, m, x, z, 6 + azar() * 2, azar, ligero);
      banco(g, m, x * .76, z, z < 0 ? 0 : Math.PI);
    }
    for (const lado of [-1, 1]) {
      guirnalda(g, m, new T.Vector3(lado * 5.7, 4.9, -6.5), new T.Vector3(lado * 8.65, 4.4, 10), .86, estilo);
    }
  } else {
    via(-2.3, -15.9, 25.4, 1.94, false);
    via(2.3, 15.9, 25.4, 1.94, false);
    plaza(g, m, 0, 0, 3.05, false);
  }

  for (const b of mapa.edificios) {
    const lado = Math.sign(b.x) || 1, norte = Math.sign(b.z) || 1;
    const costado = b.x - lado * b.w / 2;
    const z = b.z + (b.d / 2 - 1.24) * norte;
    const zArbol = b.z - norte * (b.d / 2 - .63);
    const giro = -lado * Math.PI / 2;
    if (zoco) {
      const frente = b.z - norte * b.d / 2;
      puesto(g, m, tejidos, b.x + 5.5, frente - norte * .18, norte < 0 ? 0 : Math.PI);
      palmera(g, m, b.x - 6.9, frente - norte * .58, 5.6 + azar() * 1.7, azar, ligero);
      if (norte < 0) {
        const sur = mapa.edificios.find(c => c.x === b.x && c.z > 0);
        guirnalda(g, m, new T.Vector3(b.x + 3, b.h, frente), new T.Vector3(b.x + 1, sur.h, sur.z - sur.d / 2), .36, estilo);
      }
    } else if (nubia) {
      muralNubio(g, m, b, lado);
      if (b.x) puesto(g, m, tejidos, costado - lado * .14, z, giro);
      else puesto(g, m, tejidos, -4.68, -6.34, 0);
    } else {
      if (b.d > 9) banco(g, m, costado - lado * .24, z, giro);
      if (urbano) {
        for (const pz of [zArbol, z + norte * .56]) {
          const px = costado - lado * 1.42;
          caja(g, m.corteza, px, .039, pz, .61, .016, .87);
          for (const dir of [-1, 1]) {
            caja(g, m.hierro, px + dir * .33, .055, pz, .056, .039, .96);
            caja(g, m.hierro, px, .055, pz + dir * .46, .61, .039, .043);
          }
          arbol(g, m, px, pz, 5.9 + azar(), 'jacaranda', azar, ligero, -lado);
        }
      } else {
        arbol(g, m, costado - lado * .65, zArbol, 4.6, 'olivo', azar, ligero, -lado);
        if (lado < 0) {
          const der = mapa.edificios.find(c => c.x > 0 && c.z === b.z);
          guirnalda(g, m, new T.Vector3(costado, b.h - .25, b.z - 3),
            new T.Vector3(der.x - der.w / 2, der.h - .5, b.z + 3), .71, estilo);
        }
      }
    }
    if (nubia || zoco) {
      for (let i = 0; i < 3; i++) {
        const alto = 1.66 + .24 * i;
        const x = b.x + (b.w / 2 - .72 - i * .52) * lado;
        const pz = b.z + b.d / 2 + .19;
        tubo(g, m.madera, [x, .14, pz], [x, alto, pz], .19);
        for (let k = 0; k < 4; k++) {
          const y = .35 + k * .29;
          tubo(g, m.telas[(i + k) % 5], [x, y, pz], [x, y + .172, pz], .195);
        }
      }
    }
    if (!zoco || norte > 0) jardinera(g, m, b.x - b.w / 2 + .66, b.z + b.d / 2 + .4, 1.21, azar, true);
  }
}

function relieve(g, x, z, ancho, largo, alto, material, azar) {
  const geo = new T.PlaneGeometry(ancho, largo, 26, 19);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / ancho, v = p.getZ(i) / largo;
    const ladera = Math.max(0, 1 - (u * u + v * v) * 4);
    p.setY(i, alto * ladera * (.88 + .13 * Math.sin(u * 22 + v * 31) + .09 * azar()) - 1.5);
  }
  geo.computeVertexNormals();
  pieza(g, geo, material, x, 0, z);
}

function orilla(g, mapa, m, azar, ligero, ventana) {
  const estilo = mapa.estiloBarrio, borde = mapa.limites.maxX, fondo = mapa.limites.maxZ;
  const arena = estilo === 'nubia';
  const mediterraneo = estilo === 'positano';
  caja(g, m.agua, borde + 92, .006, 0, 183.8, .006, 310);
  for (const lado of [-1, 1]) {
    const z = lado * fondo;
    const giro = lado < 0 ? 0 : Math.PI;
    if (estilo !== 'alseef') banco(g, m, -3.32, z - lado * .48, giro);
    for (const x of [-13, -5.24, 5.46, 13]) {
      if (arena || estilo === 'alseef') palmera(g, m, x, z - lado * .69, 5.25 + azar() * 2.5, azar, ligero);
      else arbol(g, m, x, z - lado * .68, 5.8 + azar(), mediterraneo ? 'olivo' : 'jacaranda', azar, ligero);
    }
    caja(g, m.acera, 0, -.12, lado * (fondo + 5), borde * 2, .23, 10);
    for (let i = -4; i <= 4; i++) {
      const x = i * 5 + azar() - .5;
      const h = 3.8 + azar() * 6.2;
      const f = new T.Group();
      f.position.set(x, 0, lado * (fondo + 8 + azar()));
      f.rotation.y = giro;
      g.add(f);
      caja(f, m.paredes[(i + 4) % 4], 0, h / 2, 0, 4.84, h, 5);
      caja(f, m.techo, 0, h + .15, 0, 5.06, .29, 5.24);
      caja(f, m.piedra, 0, .31, 2.55, 4.85, .62, .14);
      caja(f, m.claro, 0, h - .16, 2.58, 4.94, .18, .24);
      const frente = new T.Group();
      frente.position.z = 2.51;
      f.add(frente);
      for (let y = 1.66; y < h - 1.04; y += 2.49) {
        for (const dx of [-1.16, 1.16]) {
          if (ligero) {
            caja(frente, m.vidrio, dx, y, .06, .96, 1.32, .1);
            caja(frente, m.claro, dx, y - .74, .12, 1.1, .14, .25);
          } else ventana(frente, m, estilo, dx, y, .96, 1.32, false, azar);
        }
      }
    }
    for (let z = -fondo + 2; z < fondo; z += 5.5) {
      if (estilo === 'alseef' && Math.abs(z) < 3) continue;
      const x = (lado > 0 ? borde : -mapa.limites.minX) * lado;
      if (arena || estilo === 'alseef') palmera(g, m, x - lado * .66, z, 4.1 + azar() * 2.65, azar, true);
      else arbol(g, m, x - lado * .66, z, 4.4 + azar() * 2.3, 'olivo', azar, true);
    }
  }
  if (estilo === 'alseef') {
    // La ribera opuesta soporta los edificios, también vista desde las azoteas.
    caja(g, m.piedra, 108, .44, 0, 95, 1.22, 180);
    caja(g, m.claro, 60.5, 1.07, 0, .67, .2, 180);
    for (let i = -9; i <= 9; i++) {
      const z = 7.3 * i;
      if (i % 3) palmera(g, m, 62.4, z, 4.9 + Math.sin(i * 3.8), aleatorio(i + 200), true);
      else {
        caja(g, m.paredes[1], 66, 2.08, z, 8.2, 2.18, 5.9);
        caja(g, m.claro, 66, 3.27, z, 8.44, .22, 6.18);
        for (const offset of [-1.7, 0, 1.7]) caja(g, m.madera, 61.84, 1.89, z + offset, .18, 1.84, .96);
      }
    }
    burjKhalifa(g, m, 113, -2);
    // La silueta del otro lado del canal se desvanece con la bruma.
    for (let i = 0; i < 21; i++) {
      const h = 5 + azar() ** 3 * 16;
      const x = 68 + azar() * 22, z = i * 6 - 70;
      if (Math.abs(z) < 8) continue;
      caja(g, m.vidrio, x, h / 2, z, 7, h, 6);
      for (let y = 3; y < h; y += 2.3) caja(g, m.exterior, x, y, z, 7.21, .29, 6.21);
    }
  } else {
    for (const signo of [-1, 1]) {
      relieve(g, -34, signo * (fondo + 29), 107, 55, 31, arena ? m.piso : m.piedra, azar);
      relieve(g, 53, signo * (fondo + 42), 91, 64, 19, arena ? m.piso : m.piedra, azar);
    }
  }
  if (mediterraneo) {
    for (let fila = 0; fila < (ligero ? 4 : 7); fila++) {
      const nivel = 2 + fila * 2.53;
      const x = -borde - 4 - fila * 5;
      caja(g, m.piedra, x, nivel / 2, 0, 5.2, nivel, 81);
      for (let i = 0; i < 14; i++) {
        const z = i * 5.5 - 36 + azar() * 2;
        const h = 2.7 + azar() * 3.1;
        caja(g, m.paredes[(i + fila) % 4], x, nivel + h / 2, z, 4.5, h, 4.1);
        caja(g, m.techo, x, nivel + h + .10, z, 4.75, .2, 4.42);
        for (const dz of [-1.1, 1.1]) caja(g, m.marco, x + 2.26, nivel + h - 1.44, z + dz, .07, 1.19, .8);
        if (i % 2) racimo(g, 'olivo', x + 2, nivel + 1.6, z - 2.28, 3, 3.54, azar);
      }
    }
  }
}

export function construirCalle(g, mapa, m, azar, ligero, ventana) {
  paseo(g, mapa, m, azar, ligero);
  orilla(g, mapa, m, azar, ligero, ventana);
}

// Las lonas del zoco se tensan en las esquinas y ceden en el centro.
function cubiertaMercado(g, m) {
  for (let i = 0; i < 3; i++) {
    const z = -12.65 + i * 1.73;
    const tela = new T.PlaneGeometry(3.33, 1.49, 16, 6);
    tela.rotateX(-Math.PI / 2);
    const pos = tela.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const t = pos.getX(j) / 3.33 + .5;
      const pliegue = .08 * Math.sin(pos.getZ(j) * 12 + t);
      pos.setY(j, 3.53 + .36 * t - .42 * Math.sin(t * Math.PI) + pliegue);
    }
    tela.computeVertexNormals();
    const mat = m.telas[i === 1 ? 2 : 3];
    mat.side = T.DoubleSide;
    for (const x of [-10, 10]) pieza(g, tela, mat, x, 0, z);
  }
}

function muralNubio(g, m, b, lado) {
  const map = lienzo(768, 384, (ctx, w, h) => {
    ctx.fillStyle = '#ebc481';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e37339';
    ctx.beginPath();
    ctx.arc(496, 140, 94, 0, Math.PI * 2);
    ctx.fill();
    for (let fila = 0; fila < 3; fila++) {
      ctx.fillStyle = ['#cb7236', '#8b493b', '#3c7078'][fila];
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i <= 8; i++) ctx.lineTo(i * 96, 145 + 56 * fila + Math.sin(i * 3.46 + fila) * 46);
      ctx.lineTo(w, h);
      ctx.fill();
    }
    ctx.fillStyle = '#16567a';
    ctx.fillRect(0, 275, w, 106);
    ctx.fillStyle = '#f8efd0';
    for (const x of [165, 342, 590]) {
      const y = x === 342 ? 336 : 305;
      ctx.beginPath();
      ctx.moveTo(x, y - 13);
      ctx.lineTo(x, y - 139);
      ctx.lineTo(x + 69, y - 19);
      ctx.fill();
      ctx.fillRect(x - 23, y, 125, 6);
    }
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = i % 2 ? '#16567a' : '#f8efd0';
      ctx.fillRect(i * 32, 6, 32, 12);
      ctx.fillRect(i * 32, h - 18, 32, 12);
    }
  });
  const mural = new T.MeshStandardMaterial({ map, roughness: 1 });
  const x = b.x - lado * (.5 * b.w + .03);
  const panel = pieza(g, new T.PlaneGeometry(3.7, 1.52), mural, x, 3.52, b.z + (b.z > 0 ? -1 : 1) * b.d * .264);
  panel.rotation.y = -lado * Math.PI / 2;
}


// Silueta a escala de paisaje, al fondo del canal. Las tres alas van
// retrocediendo por turnos hasta dejar a la vista el núcleo y la aguja.
function burjKhalifa(g, m, x, z) {
  const torre = new T.Group();
  torre.position.set(x, 0, z);
  g.add(torre);
  const acero = new T.MeshStandardMaterial({ color: 0xdce5ea, metalness: .47, roughness: .32 });
  const map = lienzo(256, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#8db2c8');
    grad.addColorStop(1, '#436483');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 512; i += 8) {
      ctx.fillStyle = '#cddeea';
      ctx.fillRect(0, i, 256, 1.2);
      ctx.fillStyle = '#182f40';
      ctx.fillRect(0, i + 1, 256, 1);
      ctx.fillStyle = '#b3cddb';
      ctx.fillRect(i, 0, 1, 512);
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  const cristal = new T.MeshStandardMaterial({ map, color: 0xb6d1e7, roughness: .23, metalness: .41 });
  cristal.userData.uvMundo = 15;
  for (let i = 0; i < 3; i++) {
    const ala = new T.Group();
    ala.rotation.y = i * Math.PI * 2 / 3 + .16;
    torre.add(ala);
    for (let k = 0; k < 6; k++) {
      const h = 10.4 + (k * 3 + i) * 1.95, r = 1.23 - k * .092;
      const d = 5.91 - k * .99;
      caja(ala, cristal, 0, h / 2, d / 2, r * 2, h, d);
      tubo(ala, cristal, [0, 0, d], [0, h, d], r, r, 18);
      tubo(ala, acero, [0, h, d], [0, h + .21, d], r + .04, r + .04, 18);
      for (const s of [-1, 1]) caja(ala, acero, r * s, h / 2, d, .066, h, .086);
    }
  }
  for (const [y, fin, r, radio] of [[0, 46, 1.47, .91], [46, 49, .72, .67], [49, 52, .48, .31], [52, 60, .245, .032]]) {
    tubo(torre, y >= 49 ? acero : cristal, [0, y, 0], [0, fin, 0], r, radio, 16);
  }
}
