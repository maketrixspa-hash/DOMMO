// Agarre en primera persona: apoya la palma contra la empuñadura o el guardamanos y cierra cada dedo, falange por
// falange, hasta que toca el arma (como una mano real que se cierra sobre un objeto). Las formas vienen de arma.js:
// superelipses extruidas en el marco del agarre (la empuñadura a lo largo de su eje, el guardamanos a lo largo de z).
import * as THREE from 'three';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const v = new THREE.Vector3();
const inversa = new THREE.Matrix4();

// Centro de la cara palmar en coordenadas de la mano (la palma mira a -z, los dedos hacia -y).
const PALMA = new THREE.Vector3(0, -0.05, -0.016);

// ¿El punto p (marco del agarre) queda dentro de alguna forma inflada en r?
function dentro(formas, p, r) {
  for (const f of formas) {
    const [u, w, largo] = f.ejes === 'xz' ? [p.x, p.z, p.y] : f.ejes === 'yz' ? [p.y, p.z, p.x] : [p.x, p.y, p.z];
    if (f.lim && (largo < f.lim[0] || largo > f.lim[1])) continue;
    const du = u - f.c[0], dw = w - f.c[1];
    const a = f.a + r, b = (dw >= 0 ? f.bPos : f.bNeg) + r;
    if (Math.abs(du / a) ** f.e + Math.abs(dw / b) ** f.e < 1) return true;
  }
  return false;
}

// Punto del borde de la forma en la dirección (du, dw) desde su centro.
function borde(f, du, dw) {
  const b = dw >= 0 ? f.bPos : f.bNeg;
  const t = (Math.abs(du / f.a) ** f.e + Math.abs(dw / b) ** f.e) ** (-1 / f.e);
  return [f.c[0] + du * t, f.c[1] + dw * t];
}

function toca(art, largo, radio, formas) {
  for (const t of [0.45, 0.75, 1]) {
    v.set(0, -largo * t, 0);
    art.localToWorld(v).applyMatrix4(inversa);
    if (dentro(formas, v, radio)) return true;
  }
  return false;
}

// Cierra las articulaciones indicadas hasta el contacto (o hasta su tope) y devuelve los ángulos.
function cerrar(mano, nombre, marco, formas, { juntas = [0, 1, 2], topes = [1.6, 1.7, 1.25], desde = 0, holgura = 0.9 } = {}) {
  marco.updateWorldMatrix(true, false);
  mano.grupo.updateWorldMatrix(true, true);
  inversa.copy(marco.matrixWorld).invert();
  const f = mano.dedos[nombre], { largos, radios } = mano.medidas[nombre];
  const paso = 0.025;
  for (const k of juntas) {
    const art = f[k];
    let a = desde;
    for (; a <= topes[k]; a += paso) {
      art.rotation.x = a;
      art.updateMatrixWorld(true);
      if (toca(art, largos[k], radios[k] * holgura, formas)) break;
    }
    art.rotation.x = Math.max(desde, Math.min(topes[k], a - paso));
    art.updateMatrixWorld(true);
  }
  return f.map((a) => a.rotation.x);
}

// Orienta la mano con su base (x, y, z de la mano expresados en el marco) y un giro extra alrededor de `eje`.
function orientar(mano, ex, ey, ez, giro, eje) {
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, ey, ez));
  if (giro) q.premultiply(new THREE.Quaternion().setFromAxisAngle(eje, giro));
  mano.grupo.quaternion.copy(q);
  return q;
}

// Lleva la muñeca para que el centro de la palma quede sobre `punto` (marco del agarre).
function apoyarPalma(mano, punto) {
  mano.grupo.position.copy(punto).sub(PALMA.clone().applyQuaternion(mano.grupo.quaternion));
}

// Pulgar dirigido: el metacarpiano apunta a `nudillo` y las dos falanges se doblan (IK de dos tramos) para dejar la
// yema en `punta`. Ambos puntos van en el marco del agarre.
export function apuntarPulgar(mano, marco, nudillo, punta) {
  marco.updateWorldMatrix(true, false);
  mano.grupo.updateWorldMatrix(true, true);
  const f = mano.dedos.pulgar, [L0, L1, L2] = mano.medidas.pulgar.largos;
  const R = f[0].getWorldPosition(new THREE.Vector3());
  const K = marco.localToWorld(new THREE.Vector3(...nudillo)), T = marco.localToWorld(new THREE.Vector3(...punta));
  const d = K.clone().sub(R).normalize();
  const K2 = R.clone().addScaledVector(d, L0);
  const aT = T.clone().sub(K2);
  const curva = aT.clone().addScaledVector(d, -aT.dot(d)).normalize(); // hacia donde se dobla (-z local)
  const ey = d.clone().negate(), ez = curva.clone().negate(), ex = new THREE.Vector3().crossVectors(ey, ez);
  const qMundo = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, ey, ez));
  const qPadre = f[0].parent.getWorldQuaternion(new THREE.Quaternion());
  f[0].quaternion.copy(qPadre.invert().multiply(qMundo));
  const D = Math.min(aT.length(), L1 + L2 - 1e-4);
  const fi = Math.acos(THREE.MathUtils.clamp(aT.clone().normalize().dot(d), -1, 1));
  const a2 = Math.PI - Math.acos(THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1));
  const a1 = fi - Math.atan2(L2 * Math.sin(a2), L1 + L2 * Math.cos(a2));
  f[1].rotation.x = Math.max(-0.2, a1);
  f[2].rotation.x = Math.max(0, a2);
  mano.grupo.updateWorldMatrix(false, true);
}

// Inclina el índice dentro del plano de la palma para que apunte al gatillo.
function apuntarIndice(mano, marco, gatillo) {
  mano.grupo.updateWorldMatrix(true, true);
  const raiz = mano.dedos.indice[0];
  const g = mano.grupo.worldToLocal(marco.localToWorld(gatillo.clone()));
  const r = raiz.position;
  raiz.rotation.z = THREE.MathUtils.clamp(Math.atan2(g.x - r.x, -(g.y - r.y)), -0.2, 0.5);
}

// Ajustes de cada mano (giros en radianes, distancias en metros del marco).
export const AJUSTE_AGARRE = {
  giroDer: -0.32,         // la palma rodea la esquina trasera derecha de la empuñadura
  presion: 0.002,         // la palma hunde un poco el guante contra el arma
  manoBajoTope: 0.04,     // agarre alto: centro de la mano bajo el tope de la empuñadura (eje de la empuñadura)
  // Pulgares de la mano derecha: la altura (y) se mide desde el tope de la empuñadura.
  // Fusil: rodea el dorso de la empuñadura y corre por el costado izquierdo bajo el cajón.
  pulgarDer: { nudillo: [-0.027, -0.012, 0.021], punta: [-0.027, -0.006, -0.05] },
  giroIzq: 0.12,          // mano de apoyo bajo el guardamanos, apenas girada hacia la izquierda
  topesIzq: [1.45, 1.15, 0.75],
  // Pulgar izquierdo: a lo largo del costado izquierdo del guardamanos, hacia la boca.
  pulgarCuchillo: { nudillo: [-0.022, 0.058, -0.012], punta: [0.006, 0.05, -0.042] },
  pulgarIzq: { nudillo: [-0.04, -0.018, -0.04], punta: [-0.037, -0.006, -0.1] },
  giroIzqPistola: -0.3,
  // Pistola: pulgares paralelos hacia adelante por el costado izquierdo del armazón.
  pulgarDerPistola: { nudillo: [-0.026, -0.01, 0.004], punta: [-0.026, 0.002, -0.05] },
  pulgarIzqPistola: { nudillo: [-0.036, -0.03, -0.01], punta: [-0.033, -0.018, -0.062] },
};

// Coloca las dos manos sobre el arma y cierra los dedos. Devuelve las poses capturadas (para restaurarlas).
// Pistola: la mano izquierda envuelve a la derecha por el lado izquierdo, con los pulgares hacia adelante.
// La mano debe colgar de arma.agarreIzquierdo (en tercera persona se cuelga ahí un momento para calcular la pose).
export function izquierdaPistola(arma, izq, A = AJUSTE_AGARRE) {
  const emp = arma.agarre.empunadura[0], marcoIzq = arma.agarreIzquierdo;
  const tope = emp.lim[1] - 0.01, altura = tope - A.manoBajoTope;
  const subir = ([x, y, z]) => [x, y + tope, z];
  const qi = orientar(izq, Y.clone().negate(), Z, X.clone().negate(), A.giroIzqPistola, Y);
  const envoltura = [{ ...emp, a: emp.a + 0.017, bNeg: emp.bNeg + 0.019 }];
  const ni = new THREE.Vector3(0, 0, -1).applyQuaternion(qi);
  const [ix, iz] = borde(envoltura[0], -ni.x, -ni.z);
  apoyarPalma(izq, new THREE.Vector3(ix, altura - 0.012, iz).addScaledVector(ni, A.presion));
  for (const d of ['indice', 'medio', 'anular', 'menique']) cerrar(izq, d, marcoIzq, envoltura);
  apuntarPulgar(izq, marcoIzq, subir(A.pulgarIzqPistola.nudillo), subir(A.pulgarIzqPistola.punta));
}

// Mano derecha en la empuñadura: palma, dedos, índice en el gatillo y pulgar. La mano debe colgar de arma.agarreDerecho.
export function derechaArma(arma, der, A = AJUSTE_AGARRE) {
  const g = arma.agarre, marcoDer = arma.agarreDerecho;
  marcoDer.updateMatrix();
  const gatillo = g.gatillo.clone().applyMatrix4(marcoDer.matrix.clone().invert());

  // Mano derecha: x de la mano sube por el eje de la empuñadura, los dedos salen hacia adelante, la palma mira a la izquierda.
  const q = orientar(der, Y, Z, X, A.giroDer, Y);
  const emp = g.empunadura[0];
  const n = new THREE.Vector3(0, 0, -1).applyQuaternion(q); // normal de la palma
  const [sx, sz] = borde(emp, -n.x, -n.z);
  const tope = emp.lim[1] - 0.01; // tope de la empuñadura en su eje
  const altura = tope - A.manoBajoTope;
  const subir = ([x, y, z]) => [x, y + tope, z];
  apoyarPalma(der, new THREE.Vector3(sx, altura, sz).addScaledVector(n, A.presion));
  for (const d of ['medio', 'anular', 'menique']) cerrar(der, d, marcoDer, g.empunadura);
  // Índice: apunta al gatillo y se cierra hasta apoyar la yema en él.
  apuntarIndice(der, marcoDer, gatillo);
  const formaGatillo = [{ ejes: 'yz', c: [gatillo.y, gatillo.z], a: 0.004, bPos: 0.004, bNeg: 0.004, e: 2 }];
  cerrar(der, 'indice', marcoDer, formaGatillo, { topes: [0.9, 1.3, 0.8] });
  const pd = g.pistola ? A.pulgarDerPistola : A.pulgarDer;
  apuntarPulgar(der, marcoDer, subir(pd.nudillo), subir(pd.punta));
}

export function agarrarArma(arma, der, izq, A = AJUSTE_AGARRE) {
  const g = arma.agarre, marcoIzq = arma.agarreIzquierdo;
  derechaArma(arma, der, A);

  if (g.pistola) {
    izquierdaPistola(arma, izq, A);
  } else {
    // Fusil: palma bajo el guardamanos, dedos que suben por el costado derecho y pulgar por el izquierdo.
    // La muñeca apunta hacia el codo (A.codoIzq, en el marco del agarre): los dedos cruzan el guardamanos en diagonal.
    let qi;
    if (A.codoIzq) {
      const palma = new THREE.Vector3(-Math.sin(A.giroIzq), Math.cos(A.giroIzq), 0);
      const ez = palma.clone().negate();
      const ey = A.codoIzq.clone().addScaledVector(palma, -A.codoIzq.dot(palma)).normalize();
      qi = orientar(izq, new THREE.Vector3().crossVectors(ey, ez), ey, ez);
    } else qi = orientar(izq, Z, X.clone().negate(), Y.clone().negate(), A.giroIzq, Z);
    const base = g.apoyo[0];
    const ni = new THREE.Vector3(0, 0, -1).applyQuaternion(qi);
    const [ix, iy] = borde(base, -ni.x, -ni.y);
    apoyarPalma(izq, new THREE.Vector3(ix, iy, 0).addScaledVector(ni, A.presion));
    for (const d of ['indice', 'medio', 'anular', 'menique']) cerrar(izq, d, marcoIzq, g.apoyo, { topes: A.topesIzq });
    apuntarPulgar(izq, marcoIzq, A.pulgarIzq.nudillo, A.pulgarIzq.punta);
  }
  return { der: der.capturar(), izq: izq.capturar() };
}

// Cuchillo (marco de crearCuchillo: la hoja sube por +y, el filo mira a +x). Agarre de martillo con la mano derecha:
// el índice queda bajo la guarda, los dedos salen hacia el filo y se cierran por el lado -z, y el pulgar cruza por
// encima de ellos. La mano debe colgar del grupo del cuchillo.
export const MANGO_CUCHILLO = [{ ejes: 'xz', c: [0, 0], a: 0.0163, bPos: 0.0183, bNeg: 0.0183, e: 4, lim: [-0.056, 0.06] }];
export function agarrarCuchillo(mango, der, A = AJUSTE_AGARRE) {
  const q = orientar(der, Y, X.clone().negate(), Z, 0, Y);
  const n = new THREE.Vector3(0, 0, -1).applyQuaternion(q); // la palma mira a -z del cuchillo
  apoyarPalma(der, new THREE.Vector3(0.006, 0.012, 0).addScaledVector(n, -(0.0183 + 0.012)));
  for (const d of ['indice', 'medio', 'anular', 'menique']) cerrar(der, d, mango, MANGO_CUCHILLO, { holgura: 1 });
  apuntarPulgar(der, mango, A.pulgarCuchillo.nudillo, A.pulgarCuchillo.punta);
}
