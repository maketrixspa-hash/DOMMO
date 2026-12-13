// Generadores de mallas anatómicas: tubos con secciones superelípticas (torso, brazos, piernas, ropa)
// con pesos de piel para un esqueleto, y una cabeza esculpida con rasgos (nariz, cejas, pómulos, boca, mentón).
import * as THREE from 'three';

// ------------------------------------------------------------------ tubos con piel
// anillos: [{ y, cx, cz, rx, rzF (frente, -z), rzB (espalda, +z), exp, pesos: [[hueso, w], ...], pliegue: { a, k, f } }]
// Los anillos son horizontales (pose de enlace con extremidades verticales). θ = 0 en la espalda (+z), crece hacia +x.
// UV: u = θ / 2π (frente en u = 0,5), v = 1 arriba → 0 abajo.
export function tubo(anillos, { segs = 24, tapaArriba = false, tapaAbajo = false, huesos = {} } = {}) {
  const n = anillos.length;
  const pos = [], uv = [], ind = [], si = [], sw = [];
  const yTop = anillos[0].y, yBot = anillos[n - 1].y;
  const empujarPesos = (pesos) => {
    const p = [...pesos].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const tot = p.reduce((s, x) => s + x[1], 0) || 1;
    for (let k = 0; k < 4; k++) {
      si.push(p[k] ? huesos[p[k][0]] ?? 0 : 0);
      sw.push(p[k] ? p[k][1] / tot : 0);
    }
  };
  const punto = (a, th) => {
    const s = Math.sin(th), c = Math.cos(th);
    const e = 2 / (a.exp ?? 2);
    let rx = a.rx, rz = c > 0 ? a.rzB ?? a.rx : a.rzF ?? a.rx;
    let px = Math.sign(s) * Math.pow(Math.abs(s), e) * rx;
    let pz = Math.sign(c) * Math.pow(Math.abs(c), e) * rz;
    if (a.pliegue) {
      const f = 1 + a.pliegue.a * Math.sin(th * a.pliegue.k + (a.pliegue.f ?? 0));
      px *= f; pz *= f;
    }
    return [a.cx + px, a.y, a.cz + pz];
  };
  for (let i = 0; i < n; i++) {
    const a = anillos[i];
    for (let j = 0; j <= segs; j++) {
      const th = (j / segs) * Math.PI * 2;
      pos.push(...punto(a, th));
      uv.push(j / segs, (a.y - yBot) / (yTop - yBot || 1));
      empujarPesos(a.pesos);
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * (segs + 1) + j, b = a + segs + 1;
      ind.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const tapa = (i, arriba) => {
    const a = anillos[i];
    const c = pos.length / 3;
    pos.push(a.cx, a.y + (arriba ? 0.004 : -0.004), a.cz);
    uv.push(0.5, arriba ? 1 : 0);
    empujarPesos(a.pesos);
    for (let j = 0; j < segs; j++) {
      const v0 = i * (segs + 1) + j;
      if (arriba) ind.push(c, v0, v0 + 1); else ind.push(c, v0 + 1, v0);
    }
  };
  if (tapaArriba) tapa(0, true);
  if (tapaAbajo) tapa(n - 1, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(ind);
  g.computeVertexNormals();
  return g;
}

// Escala los anillos (ancho y fondo) y desplaza en x.
export function escalarAnillos(anillos, { ancho = 1, fondo = 1, cx = 0, extra = 0, extraF = 0, extraB = 0 } = {}) {
  return anillos.map((a) => ({
    ...a,
    cx: (a.cx ?? 0) + cx,
    cz: a.cz ?? 0,
    rx: a.rx * ancho + extra,
    rzF: (a.rzF ?? a.rx) * fondo + extra + extraF,
    rzB: (a.rzB ?? a.rx) * fondo + extra + extraB,
  }));
}

// Interpola pesos entre dos huesos según la altura (para articulaciones suaves).
export function mezclaPesos(y, yA, yB, huesoA, huesoB) {
  const t = THREE.MathUtils.clamp((y - yA) / (yB - yA), 0, 1);
  const s = t * t * (3 - 2 * t);
  return [[huesoA, 1 - s], [huesoB, s]];
}

// ------------------------------------------------------------------ cabeza
const g2 = (x, y, sx, sy) => Math.exp(-((x * x) / (sx * sx) + (y * y) / (sy * sy)));
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Cabeza esculpida en coordenadas locales: centro en (0,0,0), ojos a y = 0, mentón en y ≈ -0,115, coronilla en +0,115.
// Frente hacia -z. rasgos: { ancho, mandibula, barba, nariz }.
export function geometriaCabeza({ ancho = 1, mandibula = 1, barba = 0, nariz = 1, menton = 1 } = {}, segs = 48) {
  const g = new THREE.SphereGeometry(1, segs, Math.round(segs * 0.75));
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const yn = v.y; // -1..1
    // La base de la mandíbula se aplana (mentón ancho, no en punta).
    const y = Math.max(yn, -0.9 + 0.25 * Math.abs(v.x)) * 0.117;
    // Ancho del cráneo y de la mandíbula según la altura.
    let rx = 0.075 * ancho, rzF = 0.094, rzB = 0.104;
    if (yn < -0.05) {
      const t = Math.min(1, (-0.05 - yn) / 0.95);
      rx *= 1 - 0.3 * Math.pow(t, 1.6) * (2 - mandibula);
      const ts = (t * t) / (t + 0.12) * 1.12; // arranque suave: sin quiebre en la mejilla
      rzB *= 1 - 0.55 * Math.pow(ts, 1.1);
      rzF *= 1 - 0.18 * ts;
    }
    if (yn > 0.55) { rx *= 1 - 0.1 * (yn - 0.55); }
    let x = v.x * rx;
    let z = v.z * (v.z < 0 ? rzF : rzB);
    // Cara: perfil humano (frente inclinada, ojos hundidos, nariz con puente y punta, labios y mentón adelantados).
    if (v.z < 0) {
      const ax = Math.abs(v.x);
      z *= 1 - 0.08 * Math.pow(ax, 2);
      const mx = Math.abs(x);
      let d = 0;
      // Volumen del maxilar y la mandíbula: la zona de la boca no se hunde como en una esfera.
      d += 0.015 * g2(x, y + 0.066, 0.036, 0.034);
      // Frente: se inclina hacia atrás sobre las cejas.
      d -= 0.011 * ss(0.03, 0.115, y);
      // Nariz: raíz hundida entre los ojos, dorso que avanza hasta la punta y base recogida hacia el labio.
      d -= 0.004 * g2(x, y - 0.011, 0.012, 0.006);
      let P = 0, W = 0.006;
      if (y <= 0.012 && y > -0.036) { const t = (0.012 - y) / 0.048; P = 0.002 + (0.024 * nariz - 0.002) * Math.pow(t, 1.25); W = 0.0055 + 0.0045 * t; }
      else if (y <= -0.036 && y > -0.046) { const t = (-0.036 - y) / 0.01; P = 0.024 * nariz * (1 - 0.55 * t * t); W = 0.01 + 0.002 * t; }
      else if (y <= -0.046 && y > -0.055) { const t = (-0.046 - y) / 0.009; P = 0.0108 * nariz * (1 - t); W = 0.012; }
      d += P * Math.exp(-Math.pow(mx / W, 2.4));
      d += 0.0075 * nariz * g2(mx - 0.0125, y + 0.045, 0.0065, 0.0055); // aletas
      // Cejas, cuencas y párpados.
      d += 0.0045 * g2(mx - 0.029, y - 0.02, 0.022, 0.007);
      d -= 0.012 * g2(mx - 0.031, y - 0.002, 0.0135, 0.0095);
      d += 0.0065 * g2(mx - 0.031, y, 0.0095, 0.0055);
      d -= 0.002 * g2(mx - 0.031, y + 0.011, 0.012, 0.003); // surco bajo el párpado
      // Pómulos y mejillas.
      d += 0.006 * g2(mx - 0.049, y + 0.024, 0.016, 0.013);
      d -= 0.0025 * g2(mx - 0.046, y + 0.058, 0.014, 0.016);
      // Boca: labio superior, inferior, línea de cierre, comisuras y surco bajo el labio.
      d += 0.006 * g2(x, y + 0.06, 0.02, 0.007) + 0.0025 * g2(x, y + 0.053, 0.004, 0.004); // incluye el surco del filtrum
      d += 0.0055 * g2(x, y + 0.0705, 0.019, 0.005);
      d -= 0.0028 * g2(x, y + 0.0645, 0.023, 0.0015);
      d -= 0.003 * g2(mx - 0.025, y + 0.064, 0.004, 0.004);
      d -= 0.0035 * g2(x, y + 0.08, 0.018, 0.0045);
      d += 0.009 * menton * g2(x, y + 0.097, 0.019, 0.011); // mentón
      d += barba * 0.004 * g2(x, y + 0.085, 0.05, 0.035);
      z -= d * (1 - 0.6 * ax);
    }
    if (barba) x *= 1 + barba * 0.05 * ss(-0.1, -0.35, yn); // volumen de barba gradual (sin escalón)
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

// Asigna UV a la cabeza: la mitad izquierda de la textura es la proyección frontal (área ±0,11 m),
// la derecha la trasera. Los triángulos se separan por la orientación de su normal (sin interpolar a través del corte).
export const AREA_CABEZA = { x: 0.11, yArriba: 0.13, yAbajo: -0.14 };
export function uvCabeza(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position, n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  const A = AREA_CABEZA;
  const alto = A.yArriba - A.yAbajo;
  for (let i = 0; i < p.count; i += 3) {
    const nz = (n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2)) / 3;
    const atras = nz > 0.08;
    for (let k = 0; k < 3; k++) {
      const x = p.getX(i + k), y = p.getY(i + k);
      const u = THREE.MathUtils.clamp(((atras ? -x : x) + A.x) / (2 * A.x), 0, 1) * 0.5 + (atras ? 0.5 : 0);
      uv[(i + k) * 2] = u;
      uv[(i + k) * 2 + 1] = THREE.MathUtils.clamp((y - A.yAbajo) / alto, 0, 1);
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// Casquete de pelo: misma cabeza inflada, solo en la zona sobre la línea del pelo.
export function geometriaPelo(base, { frente = 0.075, lado = 0.02, nuca = -0.065, inflar = 0.005 } = {}) {
  const g = base.index ? base.toNonIndexed() : base.clone();
  const p = g.attributes.position, n = g.attributes.normal;
  const lim = (z) => {
    if (z > 0.02) return nuca;
    if (z > -0.03) return THREE.MathUtils.lerp(lado, nuca, (z + 0.03) / 0.05);
    return THREE.MathUtils.lerp(lado, frente, THREE.MathUtils.clamp((-z - 0.03) / 0.05, 0, 1));
  };
  const pos = [], nor = [];
  for (let i = 0; i < p.count; i += 3) {
    // Se conserva el triángulo si su centro está sobre la línea del pelo (borde más parejo).
    let cy = 0, cz = 0;
    for (let k = 0; k < 3; k++) { cy += p.getY(i + k) / 3; cz += p.getZ(i + k) / 3; }
    if (cy < lim(cz)) continue;
    for (let k = 0; k < 3; k++) {
      pos.push(p.getX(i + k) + n.getX(i + k) * inflar, p.getY(i + k) + n.getY(i + k) * inflar, p.getZ(i + k) + n.getZ(i + k) * inflar);
      nor.push(n.getX(i + k), n.getY(i + k), n.getZ(i + k));
    }
  }
  const h = new THREE.BufferGeometry();
  h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  h.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const uv = new Float32Array((pos.length / 3) * 2);
  for (let i = 0; i < pos.length / 3; i++) { uv[i * 2] = pos[i * 3] * 6 + pos[i * 3 + 2] * 6; uv[i * 2 + 1] = pos[i * 3 + 1] * 8; }
  h.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return h;
}

// Oreja: elipsoide aplanado con hélice marcada.
export function geometriaOreja() {
  const g = new THREE.SphereGeometry(1, 12, 10);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const borde = 1 - 0.35 * Math.exp(-(y * y + z * z) * 2.5);
    p.setXYZ(i, x * 0.011 * (x > 0 ? 1 : 0.4) * borde, y * 0.03, z * 0.019);
  }
  g.computeVertexNormals();
  return g;
}

// Capa de pelo o barba sobre la cabeza: copia de la malla inflada según una densidad (0..1) por punto,
// con mechones en relieve y borde difuminado (alfa por vértice + textura de hebras con corte alfa).
// flujo: 'atras' (peinado hacia la nuca) o 'abajo' (barba).
export function capaPelo(base, densidad, { grosor = 0.006, minimo = 0.0012, frecuencia = 260, flujo = 'atras', volumenArriba = 0 } = {}) {
  const p = base.attributes.position, n = base.attributes.normal, uvBase = base.attributes.uv;
  const cuenta = p.count;
  const pos = new Float32Array(cuenta * 3), col = new Float32Array(cuenta * 4), uv = new Float32Array(cuenta * 2);
  const D = new Float32Array(cuenta);
  for (let i = 0; i < cuenta; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const d = densidad(x, y, z);
    D[i] = d;
    // Coordenadas de la esfera base: us da la vuelta (costura duplicada, sin salto), vs va de la coronilla al mentón.
    const us = uvBase.getX(i), vs = uvBase.getY(i);
    const vueltas = Math.round(frecuencia / 8);
    const mechon = 0.5 + 0.5 * Math.sin(us * Math.PI * 2 * vueltas + Math.sin(vs * 17) * 1.6 + Math.sin(vs * 41 + us * Math.PI * 10) * 0.5);
    const extra = volumenArriba * ss(0.03, 0.11, y);
    const h = minimo + (grosor + extra) * Math.pow(d, 0.7) * (0.55 + 0.45 * mechon);
    pos[i * 3] = x + n.getX(i) * h; pos[i * 3 + 1] = y + n.getY(i) * h; pos[i * 3 + 2] = z + n.getZ(i) * h;
    col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = 0.85 + 0.15 * mechon; col[i * 4 + 3] = d;
    if (flujo === 'atras') { uv[i * 2] = us * 30; uv[i * 2 + 1] = vs * 9; } else { uv[i * 2] = us * 40; uv[i * 2 + 1] = vs * 16; }
  }
  const idx = base.index.array, keep = [];
  for (let i = 0; i < idx.length; i += 3) {
    if (Math.max(D[idx[i]], D[idx[i + 1]], D[idx[i + 2]]) > 0.02) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(keep);
  g.computeVertexNormals();
  return g;
}

// Línea del pelo de cada personaje (alturas locales de la cabeza; ojos en y = 0).
export const LINEA_PELO = {
  vega: { frente: 0.058, lado: 0.028, nuca: -0.08, patilla: 0.0 },
  risco: { frente: 0.071, lado: 0.0, nuca: -0.055, patilla: -0.03 },
};

// Densidad del pelo de la cabeza según la línea del pelo (frente, sienes, patillas y nuca).
export function densidadPelo({ frente = 0.072, lado = 0.025, nuca = -0.06, patilla = -0.02 } = {}) {
  const lim = (z) => {
    if (z > 0.055) return nuca;
    if (z > 0.03) return THREE.MathUtils.lerp(lado, nuca, (z - 0.03) / 0.025);
    if (z > -0.03) return lado;
    return THREE.MathUtils.lerp(lado, frente, THREE.MathUtils.clamp((-z - 0.03) / 0.05, 0, 1));
  };
  return (x, y, z) => {
    let d = ss(-0.006, 0.01, y - lim(z));
    // Patilla: franja delante de la oreja, con bordes graduales (igual que tools/blender/cabezas.py).
    const franja = ss(-0.052, -0.04, z) * ss(0.006, -0.012, z) * ss(0.056, 0.066, Math.abs(x));
    d = Math.max(d, franja * ss(patilla - 0.01, patilla + 0.01, y));
    // Despeje elíptico alrededor de la oreja: el pelo la rodea a ~1 cm por arriba y por detrás.
    const e = Math.hypot((y + 0.004) / 0.034, (z - 0.016) / 0.021);
    d *= 1 - ss(0.05, 0.062, Math.abs(x)) * ss(1.15, 0.9, e);
    return d;
  };
}

// Densidad de la barba: mandíbula bajo la línea de la mejilla, mentón y bigote; libre en los labios.
export function densidadBarba(x, y, z) {
  if (z > 0.015) return 0;
  const ax = Math.abs(x);
  const linea = -0.058 + Math.min(1, Math.max(0, (ax - 0.032) / 0.04)) * 0.062;
  let d = ss(-0.007, 0.012, linea - y);
  d = Math.max(d, ss(0.03, 0.012, y) * ss(0.058, 0.068, ax) * ss(-0.05, -0.04, z) * ss(0.012, 0.0, z));
  const bigote = ss(0.0045, 0.0015, Math.abs(y + 0.0545)) * ss(0.03, 0.024, ax);
  d = Math.max(d, bigote);
  const labios = ss(0.0085, 0.006, Math.abs(y + 0.0655)) * ss(0.026, 0.021, ax);
  d *= 1 - labios;
  d *= ss(0.012, -0.012, z);
  return d;
}
