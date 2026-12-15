import * as T from 'three';
import { aleatorio, caja, contacto, pieza } from './materialesBarrios.js';
import { racimo } from './vegetacionBarrios.js';

// Los volúmenes y su altura salen siempre de la caja que usa la simulación.
export function modeloRefugio(b, m) {
  const g = new T.Group();
  const w = b.hw * 2, d = b.hd * 2, h = b.y1 - b.y0;
  const azar = aleatorio(Math.round((b.cx + 36) * 131 + (b.cz + 31) * 79));
  contacto(g, m, 0, 0, w + 1.4, d + 1.4, .062);
  switch (b.visual) {
    case 'barrio_furgon': furgon(g, m, w, h, d, b.cz > 0); break;
    case 'barrio_zoco': tenderete(g, m, w, h, d); break;
    case 'barrio_cajones': {
      const n = Math.ceil(w / 1.22);
      for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) {
        const x = w * ((i + .5) / n - .5), y = (j + .5) * h / 2;
        caja(g, m.madera, x, y, 0, w / n - .02, h / 2 - .016, d - .05);
        for (const lado of [-1, 1]) {
          caja(g, m.cobre, x + lado * w / n * .34, y, 0, .054, h / 2, d);
          for (const signo of [-1, 1]) {
            caja(g, m.corteza, x, y + signo * h * .19, lado * (d / 2 - .018), w / n - .024, .065, .032);
          }
        }
      }
      break;
    }
    case 'barrio_macetero': {
      caja(g, m.piedra, 0, h / 2, 0, w, h, d);
      caja(g, m.claro, 0, h - .086, 0, w + .034, .131, d + .034);
      caja(g, m.corteza, 0, h, 0, w - .21, .033, d - .21);
      const n = Math.ceil(Math.max(w, d) / .45);
      for (let i = 0; i < n; i++) {
        const t = (i + .5) / n - .5;
        const x = w > d ? t * w : 0, z = w > d ? 0 : t * d;
        racimo(g, 'hojas', x, h + .087, z, .67, .37, azar, 4);
        if (i % 3 === 0) racimo(g, 'buganvilla', x, h + .18, z, .46, .27, azar, 4);
      }
      break;
    }
    default: {
      const nubio = b.visual === 'barrio_nubio';
      const tono = nubio ? m.paredes[b.cz > 4 ? 3 : 1] : m.paredes[b.cx < 0 ? 1 : 0];
      caja(g, tono, 0, h / 2, 0, w, h, d);
      caja(g, m.piedra, 0, .17, 0, w + .02, .34, d + .02);
      caja(g, m.claro, 0, h - .064, 0, w + .075, .13, d + .075);
      caja(g, m.marco, 0, h - .18, 0, w + .04, .06, d + .04);
      for (const lado of [-1, 1]) {
        if (nubio) {
          for (let i = 0; i < 9; i++) {
            caja(g, i % 2 ? m.claro : m.azul, w * (i - 4) / 10, h - .44, lado * d / 2, .167, .167, .044).rotation.z = Math.PI / 4;
          }
        } else if (w > d) {
          caja(g, m.piedra, lado * (w / 2 - .083), h * .5, 0, .17, h - .22, d + .03);
        }
      }
    }
  }
  return g;
}

function tenderete(g, m, w, h, d) {
  caja(g, m.madera, 0, h / 2, 0, w - .07, h - .02, d - .076);
  for (const s of [-1, 1]) {
    const frente = new T.Group();
    frente.rotation.y = s > 0 ? 0 : Math.PI;
    g.add(frente);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * w / 4;
      caja(frente, m.telas[i], x, h / 2, d / 2 - .016, w / 4 - .054, h - .26, .036);
      for (const signo of [-1, 1]) {
        caja(frente, m.cobre, x, h / 2 + signo * .35 * h, d / 2 + .01, w / 4 - .054, .04, .024);
        caja(frente, m.claro, x, h / 2 + signo * .19 * h, d / 2 + .01, .21, .21, .019).rotation.z = Math.PI / 4;
      }
    }
    caja(g, m.madera, s * (w / 2 - .062), h / 2, 0, .14, h, d + .05);
  }
  caja(g, m.marco, 0, h - .06, 0, w + .11, .13, d + .14);
}

function furgon(g, m, w, h, d, claro) {
  const chapa = claro ? m.claro : m.marco;
  const lado = w / 2, frente = d / 2;
  caja(g, m.oscuro, 0, .32, 0, w - .21, .27, d - .21);
  caja(g, chapa, 0, .795, 0, w - .104, .91, d - .12);
  caja(g, chapa, 0, 1.57, -.49, w - .12, .92, d - 1.11);
  caja(g, chapa, 0, h - .078, -.31, w - .145, .152, d - .79);
  caja(g, m.vidrio, 0, 1.58, frente - .85, w - .23, .92, .065).rotation.x = -.49;
  caja(g, chapa, 0, 1.205, frente - .36, w - .12, .093, .58).rotation.x = .084;
  caja(g, m.oscuro, 0, .888, frente - .034, w * .53, .42, .079);
  for (let j = 0; j < 4; j++) caja(g, m.hierro, 0, .75 + j * .082, frente + .012, w * .51, .029, .015);
  for (const s of [-1, 1]) {
    caja(g, m.hierro, 0, .452, s * (frente - .054), w, .184, .144);
    caja(g, m.vidrio, s * .4, 1.536, -frente + .042, .736, .61, .056);
    caja(g, m.telas[0], s * .811, .997, -frente + .05, .14, .53, .067);
    caja(g, m.luz, s * .677, .967, frente - .041, .363, .177, .065);
    caja(g, m.vidrio, s * (lado - .049), 1.584, .756, .056, .62, .981);
    caja(g, chapa, s * (lado - .081), 1.583, 1.392, .083, .935, .087).rotation.x = -.49;
    caja(g, m.hierro, s * (lado - .04), .834, 0, .062, .089, d - .16);
    for (const z of [-1.26, .29]) caja(g, m.hierro, s * (lado - .042), 1.13, z, .053, .065, .21);
    for (const z of [-1.41, 1.34]) {
      for (const [mat, radio, dx] of [[m.oscuro, .372, .087], [m.hierro, .228, .037], [m.claro, .135, .025]]) {
        pieza(g, new T.CylinderGeometry(radio, radio, dx * 2, 18), mat, s * (lado - dx * .65), .373, z).rotation.z = Math.PI / 2;
      }
    }
  }
}
