// Caída de un cuerpo al morir: puntos con peso unidos por huesos de largo fijo (integración de Verlet), con límites en
// las articulaciones, roce y choque contra el suelo y las cajas del mapa. Los músculos aflojan en unas décimas de segundo
// y no todos a la vez, así las rodillas ceden antes que el torso. Sin three.js: personaje.js traduce los puntos a huesos.
import { alturaTerreno } from '../../../shared/terreno.js';
import { aLocal, dirAMundo } from '../../../shared/geometria.js';

export const P = { C: 0, HI: 1, HD: 2, SI: 3, SD: 4, N: 5, K: 6, EI: 7, ED: 8, MI: 9, MD: 10, RI: 11, RD: 12, TI: 13, TD: 14, PI: 15, PD: 16 };
// C centro de la cintura, H caderas, S hombros, N cuello, K cabeza, E codos, M manos, R rodillas, T tobillos, P puntas del pie.
const RADIO = [.15, .12, .12, .13, .13, .12, .115, .055, .055, .045, .045, .07, .07, .07, .07, .035, .035];
const LIVIANO = [.45, .55, .55, .6, .6, .7, .9, 1.4, 1.4, 1.9, 1.9, 1, 1, 1.5, 1.5, 2.2, 2.2]; // inverso de la masa
const PASO = 1 / 120, VUELTAS = 10, GRAVEDAD = 10.5, ROCE_ARTICULAR = .02, SUBIDA = .8;
const suave = (t, a, b) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const largo = (a) => Math.hypot(a[0], a[1], a[2]);
const normal = (a) => { const l = largo(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

const HUESOS = [
  ['C', 'HI'], ['C', 'HD'], ['HI', 'HD'], ['C', 'SI'], ['C', 'SD'], ['SI', 'SD'], ['C', 'N'], ['SI', 'N'], ['SD', 'N'], ['N', 'K'],
  ['SI', 'EI'], ['EI', 'MI'], ['SD', 'ED'], ['ED', 'MD'], ['HI', 'RI'], ['RI', 'TI'], ['HD', 'RD'], ['RD', 'TD'], ['TI', 'PI'], ['TD', 'PD'],
];

export class Desplome {
  // puntos: 17 posiciones [x, y, z] en el orden de P. velocidad: la que llevaba al caer. sorteo: () => 0..1.
  constructor(puntos, { cajas = [], velocidad = [0, 0, 0], golpe = null, sorteo = Math.random } = {}) {
    this.p = puntos.map((q) => [...q]);
    this.v = puntos.map(() => velocidad.map((x) => x * .7)); // el paso siguiente ya no llega: se frena al caer
    this.t = this.resto = this.quieto = this.echado = 0;
    this.dormido = false;
    this.terreno = cajas.terreno ?? null;
    const [cx, , cz] = this.p[P.C];
    this.cajas = cajas.filter((b) => b.colision && Math.hypot(b.cx - cx, b.cz - cz) < 3.2 + Math.hypot(b.hw, b.hd));
    const d = (a, b) => largo(resta(this.p[P[a]], this.p[P[b]]));
    this.huesos = HUESOS.map(([a, b]) => [P[a], P[b], d(a, b)]);
    const cruzado = Math.hypot(.32, .43);
    this.limites = [ // [a, b, mínimo, máximo]
      ['SI', 'HI', .33, .47], ['SD', 'HD', .33, .47], ['SI', 'HD', cruzado * .74, cruzado * 1.02], ['SD', 'HI', cruzado * .74, cruzado * 1.02],
      ['K', 'C', .56, 9], ['K', 'SI', .2, 9], ['K', 'SD', .2, 9], ['SI', 'MI', .2, 9], ['SD', 'MD', .2, 9],
      ['HI', 'TI', .3, 9], ['HD', 'TD', .3, 9], ['C', 'RI', .3, 9], ['C', 'RD', .3, 9], ['RI', 'RD', .15, .72], ['TI', 'TD', .15, 1.15],
      ['RI', 'PI', .4, .54], ['RD', 'PD', .4, .54], ['MI', 'MD', .1, 9],
    ].map(([a, b, min, max]) => { const l = d(a, b); return [P[a], P[b], Math.min(min, l), Math.max(max, l)]; });
    const lado = sorteo() < .5, enCabeza = golpe?.zona === 'cabeza', firme = enCabeza ? .45 : 1;
    const afloja = (a, b, desde, hasta) => [P[a], P[b], d(a, b), desde * firme, hasta * firme];
    this.musculos = [
      afloja('HI', 'TI', lado ? .02 : .14, lado ? .2 : .42), afloja('HD', 'TD', lado ? .14 : .02, lado ? .42 : .2),
      afloja('C', 'TI', lado ? 0 : .1, lado ? .2 : .36), afloja('C', 'TD', lado ? .1 : 0, lado ? .36 : .2),
      afloja('SI', 'HD', .06, .5), afloja('SD', 'HI', .06, .5), afloja('SI', 'HI', .06, .5), afloja('SD', 'HD', .06, .5),
      afloja('K', 'C', .04, .4), afloja('MI', 'SD', 0, .3), afloja('MD', 'SI', .04, .36), afloja('MI', 'C', 0, .24), afloja('MD', 'C', .04, .3),
    ];
    // Nadie cae perfectamente derecho: un empujón leve al azar evita la caída de muñeco simétrico.
    const giro = (sorteo() - .5) * .7;
    for (const [i, s] of [[P.SI, 1], [P.SD, -1]]) { this.v[i][0] += giro * s; this.v[i][2] += (sorteo() - .5) * .5; }
    if (golpe) this.golpear(golpe);
  }

  // dir: hacia dónde iba la bala. Una bala no lanza a nadie por el aire: quiebra la postura.
  golpear({ dir = [0, 0, 0], zona = 'torso', fuerza = 1 }) {
    if (this.golpeado || !largo(dir)) return;
    this.golpeado = true;
    const n = normal(dir), k = Math.min(1.8, fuerza);
    const reparto = zona === 'cabeza' ? { K: 3.4, N: 1.5, SI: .8, SD: .8, C: .25 }
      : zona === 'piernas' ? { RI: -1.1, RD: -1.6, SI: .7, SD: .7, N: .8, K: .8 }
        : { SI: 1.5, SD: 1.7, N: 1.6, K: .9, C: 1, HI: .5, HD: .5 };
    for (const [q, f] of Object.entries(reparto)) for (let e = 0; e < 3; e++) this.v[P[q]][e] += n[e] * f * k * (e === 1 ? .4 : 1);
  }

  avanzar(dt) {
    if (this.dormido) return;
    this.resto = Math.min(.1, this.resto + dt);
    while (this.resto >= PASO && !this.dormido) { this.resto -= PASO; this.paso(); }
  }

  paso() {
    this.t += PASO;
    const { p, v } = this, antes = p.map((q) => [...q]);
    for (let i = 0; i < p.length; i++) {
      v[i][1] -= GRAVEDAD * PASO;
      for (let e = 0; e < 3; e++) p[i][e] += v[i][e] * PASO;
    }
    this.contacto = new Array(p.length).fill(false);
    for (let k = 0; k < VUELTAS; k++) {
      for (const [a, b, l, desde, hasta] of this.musculos) {
        const f = 1 - suave(this.t, desde, hasta);
        if (f > 0) this.unir(a, b, l, l, f * .35);
      }
      for (const [a, b, min, max] of this.limites) this.unir(a, b, min, max, .8);
      this.articular();
      for (const [a, b, l] of this.huesos) this.unir(a, b, l, l, 1);
      this.chocar();
    }
    // Una última pasada de largos: los huesos no se estiran aunque el cuerpo quede trabado contra algo.
    for (const [a, b, l] of this.huesos) this.unir(a, b, l, l, 1);
    this.chocar();
    // Una vez en el suelo el cuerpo se asienta: a cada momento le cuesta más moverse.
    if (this.contacto[P.N] || this.contacto[P.K] || (this.contacto[P.C] && p[P.N][1] < p[P.C][1] + .27)) this.echado += PASO;
    const asienta = this.echado > 0 ? Math.max(.7, .98 - this.echado * .7) : 1;
    let mov = 0;
    for (let i = 0; i < p.length; i++) {
      const lento = Math.hypot(p[i][0] - antes[i][0], p[i][2] - antes[i][2]) < .25 * PASO;
      const roce = !this.contacto[i] ? 1 : lento ? .2 : .78;
      const colgado = i >= P.TI && !this.contacto[i] && p[i][1] > p[i % 2 ? P.RI : P.RD][1] + .06; // una bota en alto sigue libre hasta bajar
      let r = 0;
      for (let e = 0; e < 3; e++) {
        let w = (p[i][e] - antes[i][e]) / PASO;
        if (e !== 1 || w > 0) w *= colgado ? Math.max(.985, asienta) : asienta; // hacia abajo no: nada queda colgando en el aire
        w *= e === 1 ? .997 : roce * .997;
        if (this.contacto[i] && e === 1 && w > 0) w *= .35; // el cuerpo no rebota como pelota
        if (e === 1 && w > 0 && this.t > .25) w *= this.echado ? .4 : SUBIDA; // ni patea al aire: lo que ya cayó pesa
        v[i][e] = Math.max(-9, Math.min(9, w));
        r += v[i][e] ** 2;
      }
      mov = Math.max(mov, r);
    }
    // Sentado no se queda: el torso se vence hacia donde ya se inclina.
    if (this.contacto[P.C] && p[P.N][1] > p[P.C][1] + .17) {
      const dx = p[P.N][0] - p[P.C][0], dz = p[P.N][2] - p[P.C][2], f = 4 * PASO / (Math.hypot(dx, dz) || 1);
      for (const k of [P.N, P.K, P.SI, P.SD]) { v[k][0] += dx * f; v[k][2] += dz * f; }
      this.quieto = 0;
    }
    // Una pierna parada sobre la rodilla se estira sola: el pie se aleja de la cadera hasta caer.
    if (this.echado > .15) for (const [h, r, t, q] of [[P.HI, P.RI, P.TI, P.PI], [P.HD, P.RD, P.TD, P.PD]]) {
      if (p[t][1] < p[r][1] + .06 || this.contacto[t]) continue;
      const dx = p[r][0] - p[h][0], dz = p[r][2] - p[h][2], l = Math.hypot(dx, dz) || 1, f = 26 * PASO / l;
      for (const k of [t, q]) { v[k][0] += dx * f; v[k][2] += dz * f; }
      this.quieto = 0;
    }
    // Roce en las articulaciones: cada hueso empareja la velocidad de sus puntas. Frena los latigazos sin frenar la caída.
    for (let k = 0; k < 2; k++) for (const [a, b] of this.huesos) {
      const wa = LIVIANO[a], wb = LIVIANO[b], f = ROCE_ARTICULAR / (wa + wb);
      for (let e = 0; e < 3; e++) { const d = (v[b][e] - v[a][e]) * f; v[a][e] += d * wa; v[b][e] -= d * wb; }
    }
    this.quieto = mov < .02 ? this.quieto + PASO : 0;
    if (this.t > .8 && (this.quieto > .2 || this.echado > 2.4 || this.t > 4)) this.dormido = true;
  }

  unir(a, b, min, max, fuerza) {
    const A = this.p[a], B = this.p[b], dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, meta = d < min ? min : d > max ? max : d;
    if (meta === d) return;
    const wa = LIVIANO[a], wb = LIVIANO[b], f = (d - meta) / d / (wa + wb) * fuerza;
    A[0] += dx * f * wa; A[1] += dy * f * wa; A[2] += dz * f * wa;
    B[0] -= dx * f * wb; B[1] -= dy * f * wb; B[2] -= dz * f * wb;
  }

  // Aleja a de b a lo largo de n; cada uno cede según su peso, para que el cuerpo no se impulse solo.
  separar(a, b, n, m) {
    const wa = LIVIANO[a], wb = LIVIANO[b], k = m / (wa + wb), A = this.p[a], B = this.p[b];
    for (let e = 0; e < 3; e++) { A[e] += n[e] * k * wa; B[e] -= n[e] * k * wb; }
  }

  // Rodillas que solo doblan hacia atrás, muslos que no se van a la espalda y brazos que no atraviesan el pecho.
  articular() {
    const { p } = this, lateral = normal(resta(p[P.HD], p[P.HI]));
    const arriba = resta(p[P.C], [(p[P.HI][0] + p[P.HD][0]) / 2, (p[P.HI][1] + p[P.HD][1]) / 2, (p[P.HI][2] + p[P.HD][2]) / 2]);
    const frente = normal(cruz(arriba, lateral));
    for (const [h, r, t, s] of [[P.HI, P.RI, P.TI, -1], [P.HD, P.RD, P.TD, 1]]) {
      const H = p[h], R = p[r], T = p[t], eje = normal(resta(T, H)), adelante = cruz(lateral, eje);
      if (largo(adelante) > .2) {
        const f = normal(adelante), HR = resta(R, H), a = punto(HR, eje), fuera = [HR[0] - eje[0] * a, HR[1] - eje[1] * a, HR[2] - eje[2] * a];
        const falta = Math.max(0, .012 - punto(fuera, f)), costado = punto(fuera, lateral) * .3;
        if (falta) { this.separar(r, t, f, falta * .4); this.separar(r, h, f, falta * .4); }
        this.separar(r, t, lateral, -costado * .5); this.separar(r, h, lateral, -costado * .5);
      }
      const muslo = resta(R, H), atras = -.14 - punto(muslo, frente), cruza = -.02 - punto(muslo, lateral) * s;
      if (atras > 0) this.separar(r, h, frente, atras * .6);
      if (cruza > 0) this.separar(r, h, lateral, s * cruza * .6);
    }
    const C = p[P.C], tronco = resta(p[P.N], C), l2 = punto(tronco, tronco) || 1;
    for (const [i, radio] of [[P.EI, .19], [P.ED, .19], [P.MI, .17], [P.MD, .17]]) {
      const d = resta(p[i], C), k = Math.min(1, Math.max(-.25, punto(d, tronco) / l2));
      const f = [d[0] - tronco[0] * k, d[1] - tronco[1] * k, d[2] - tronco[2] * k], l = largo(f) || 1e-6;
      if (l < radio) this.separar(i, k > .5 ? P.N : P.C, [f[0] / l, f[1] / l, f[2] / l], (radio - l) * .6);
    }
  }

  chocar() {
    for (let i = 0; i < this.p.length; i++) if (chocarPunto(this.p[i], RADIO[i], this.cajas, this.terreno)) this.contacto[i] = true;
  }
}

// Saca una esfera del suelo y de las cajas. Devuelve si tocó algo.
export function chocarPunto(q, r, cajas, terreno) {
  let toca = false;
  const suelo = alturaTerreno(terreno, q[0], q[2]) + r;
  if (q[1] < suelo) { q[1] = suelo; toca = true; }
  for (const b of cajas) {
    if (!b.colision || q[1] >= b.y1 + r || q[1] <= b.y0 - r) continue;
    const [x, z] = aLocal(b, q[0], q[2]), fx = b.hw + r - Math.abs(x), fz = b.hd + r - Math.abs(z);
    if (fx <= 0 || fz <= 0) continue;
    const fy = b.y1 + r - q[1];
    if (fy < fx && fy < fz && fy < .45) q[1] += fy;
    else {
      const [dx, dz] = fx < fz ? dirAMundo(b, (x < 0 ? -1 : 1) * fx, 0) : dirAMundo(b, 0, (z < 0 ? -1 : 1) * fz);
      q[0] += dx; q[2] += dz;
    }
    toca = true;
  }
  return toca;
}

// El arma que se suelta: tres puntos rígidos (boca, culata y cargador) que caen y quedan de costado.
export class ObjetoSuelto {
  constructor(puntos, { cajas = [], velocidad = [0, 0, 0], radio = .028, sorteo = Math.random } = {}) {
    this.p = puntos.map((q) => [...q]);
    this.v = puntos.map((_, i) => velocidad.map((x, e) => x + (sorteo() - .5) * (e === 1 ? .5 : 1.1) + (e === 0 && i === 2 ? .5 : 0)));
    const [cx, , cz] = this.p[0];
    this.cajas = cajas.filter((b) => b.colision && Math.hypot(b.cx - cx, b.cz - cz) < 3 + Math.hypot(b.hw, b.hd));
    this.terreno = cajas.terreno ?? null;
    this.largos = [[0, 1], [1, 2], [2, 0]].map(([a, b]) => [a, b, largo(resta(this.p[a], this.p[b]))]);
    this.radio = radio; this.t = this.resto = 0; this.dormido = false;
  }
  avanzar(dt) {
    if (this.dormido) return;
    this.resto = Math.min(.1, this.resto + dt);
    for (; this.resto >= PASO; this.resto -= PASO) {
      this.t += PASO;
      const antes = this.p.map((q) => [...q]), toca = [false, false, false];
      this.p.forEach((q, i) => { this.v[i][1] -= GRAVEDAD * PASO; for (let e = 0; e < 3; e++) q[e] += this.v[i][e] * PASO; });
      for (let k = 0; k < 8; k++) {
        for (const [a, b, l] of this.largos) {
          const A = this.p[a], B = this.p[b], d = resta(B, A), m = (largo(d) - l) / (largo(d) || 1e-6) / 2;
          for (let e = 0; e < 3; e++) { A[e] += d[e] * m; B[e] -= d[e] * m; }
        }
        this.p.forEach((q, i) => { if (chocarPunto(q, this.radio, this.cajas, this.terreno)) toca[i] = true; });
      }
      this.p.forEach((q, i) => { for (let e = 0; e < 3; e++) this.v[i][e] = Math.max(-9, Math.min(9, (q[e] - antes[i][e]) / PASO * (toca[i] ? (e === 1 ? .5 : .86) : .998))); });
    }
    if (this.t > 2.5) this.dormido = true;
  }
}
