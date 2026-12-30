// Mano anatómica con dedos articulados (3 falanges por dedo y pulgar oponible).
// Marco local: muñeca en el origen, dedos hacia -y, palma mirando a -z. Mano derecha: índice hacia +x.
// Curvar un dedo = rotar sus articulaciones en +x (las falanges se cierran hacia la palma).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const DEDOS = [
  // nombre, x base, y base, largos de falanges, radio
  ['indice', 0.028, -0.09, [0.043, 0.026, 0.021], 0.0098],
  ['medio', 0.009, -0.094, [0.047, 0.029, 0.022], 0.0102],
  ['anular', -0.01, -0.091, [0.044, 0.027, 0.021], 0.0096],
  ['menique', -0.027, -0.083, [0.035, 0.021, 0.018], 0.0086],
];

// Palma: caja redondeada deformada (más angosta en la muñeca, eminencia del pulgar, nudillos marcados).
function geometriaPalma(s, detalle) {
  const g = new RoundedBoxGeometry(0.082, 0.096, 0.03, detalle === 'alto' ? 3 : 2, 0.011);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = (y + 0.048) / 0.096; // 0 en los nudillos, 1 en la muñeca
    x *= 1 - 0.2 * t;
    // Eminencia tenar (lado del pulgar, cara palmar).
    if (z < 0) z -= 0.007 * Math.exp(-Math.pow((x * s - 0.022) / 0.018, 2) - Math.pow((t - 0.65) / 0.3, 2));
    // Arco del dorso.
    if (z > 0) z += 0.004 * (1 - Math.pow(x / 0.041, 2));
    p.setXYZ(i, x, y - 0.048, z);
  }
  g.computeVertexNormals();
  return g;
}

export function crearMano({ lado = 'der', material, materialUnas = null, guante = false, detalle = 'alto' } = {}) {
  const s = lado === 'der' ? 1 : -1;
  const grupo = new THREE.Group();
  const radial = detalle === 'alto' ? 10 : 6;
  const palma = new THREE.Mesh(geometriaPalma(s, detalle), material);
  grupo.add(palma);
  // Muñeca.
  const muneca = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.029, 0.05, radial), material);
  muneca.scale.z = 0.72;
  muneca.position.y = 0.012;
  grupo.add(muneca);
  if (guante) {
    // Protección de nudillos y puño del guante.
    const prot = new THREE.Mesh(new RoundedBoxGeometry(0.078, 0.022, 0.012, 2, 0.005), material);
    prot.position.set(0, -0.085, 0.019);
    grupo.add(prot);
    // Puño redondeado y ceñido: al doblar la muñeca se ve como una articulación, no como una tapa plana.
    const perfil = [[0.03, -0.012], [0.0318, 0.004], [0.0322, 0.014], [0.0336, 0.017], [0.0336, 0.025], [0.0318, 0.028], [0.0285, 0.036], [0.02, 0.043], [0.0001, 0.046]];
    const puno = new THREE.Mesh(new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), detalle === 'alto' ? 28 : 10), material);
    puno.scale.z = 0.82;
    const uvP = puno.geometry.attributes.uv, pp = puno.geometry.attributes.position; // tela pareja, sin anillos en la punta
    for (let i = 0; i < uvP.count; i++) uvP.setXY(i, pp.getX(i) * 7 + 0.5, (pp.getY(i) * 0.8 + pp.getZ(i)) * 7 + 0.5);
    grupo.add(puno);
  }

  const dedos = {};
  const medidas = {}; // largos y radios de cada falange (para el agarre por contacto)
  for (const [nombre, x, y, largos, r] of DEDOS) {
    medidas[nombre] = { largos, radios: largos.map((_, k) => r * (1 - 0.1 * k) * (guante ? 1.08 : 1)) };
    const raiz = new THREE.Object3D();
    raiz.position.set(x * s, y, 0.002);
    raiz.rotation.z = -x * s * 1.6; // leve abanico
    grupo.add(raiz);
    let padre = raiz;
    const falanges = [];
    largos.forEach((L, k) => {
      const art = k === 0 ? raiz : new THREE.Object3D();
      if (k > 0) { art.position.y = -largos[k - 1]; padre.add(art); }
      const rr = r * (1 - 0.1 * k);
      const geo = new THREE.CapsuleGeometry(rr, Math.max(0.001, L - rr * 0.6), 3, radial);
      geo.translate(0, -L / 2 + rr * 0.2, 0);
      geo.scale(1, 1, 0.88);
      const m = new THREE.Mesh(geo, material);
      art.add(m);
      if (k === 2 && materialUnas) {
        const una = new THREE.Mesh(new RoundedBoxGeometry(rr * 1.4, L * 0.55, 0.002, 1, 0.0009), materialUnas);
        una.position.set(0, -L * 0.62, rr * 0.86);
        art.add(una);
      }
      falanges.push(art);
      padre = art;
    });
    dedos[nombre] = falanges;
  }
  // Pulgar: metacarpiano, falange proximal y distal.
  const pulgarRaiz = new THREE.Object3D();
  pulgarRaiz.position.set(0.03 * s, -0.022, -0.008);
  pulgarRaiz.rotation.set(0.55, -0.55 * s, 0.75 * s);
  grupo.add(pulgarRaiz);
  const largosP = [0.042, 0.032, 0.026];
  let padre = pulgarRaiz;
  const pulgar = [];
  largosP.forEach((L, k) => {
    const art = k === 0 ? pulgarRaiz : new THREE.Object3D();
    if (k > 0) { art.position.y = -largosP[k - 1]; padre.add(art); }
    const rr = (k === 0 ? 0.0135 : 0.0112) * (1 - 0.06 * k);
    const geo = new THREE.CapsuleGeometry(rr, Math.max(0.001, L - rr * 0.6), 3, radial);
    geo.translate(0, -L / 2 + rr * 0.2, 0);
    geo.scale(1, 1, 0.9);
    art.add(new THREE.Mesh(geo, material));
    if (k === 2 && materialUnas) {
      const una = new THREE.Mesh(new RoundedBoxGeometry(rr * 1.4, L * 0.5, 0.002, 1, 0.0009), materialUnas);
      una.position.set(0, -L * 0.62, rr * 0.86);
      art.add(una);
    }
    pulgar.push(art);
    padre = art;
  });
  dedos.pulgar = pulgar;
  medidas.pulgar = { largos: largosP, radios: largosP.map((_, k) => (k === 0 ? 0.0135 : 0.0112) * (1 - 0.06 * k) * (guante ? 1.08 : 1)) };

  const mano = {
    grupo, dedos, lado, medidas, pulgarRaiz,
    // Ángulos por articulación (radianes). curl > 0 cierra hacia la palma.
    curvar(nombre, a, b, c) {
      const f = dedos[nombre];
      if (nombre === 'pulgar') { f[1].rotation.x = a; f[2].rotation.x = b; return; }
      f[0].rotation.x = a; f[1].rotation.x = b; f[2].rotation.x = c;
    },
    // Copia y restauración de todos los ángulos (pose calculada por agarre.js).
    capturar() {
      return { pulgar: pulgarRaiz.quaternion.clone(), dedos: Object.fromEntries(Object.entries(dedos).map(([n, f]) => [n, f.map((a) => a.rotation.x)])) };
    },
    aplicar(c) {
      pulgarRaiz.quaternion.copy(c.pulgar);
      for (const [n, angulos] of Object.entries(c.dedos)) dedos[n].forEach((a, k) => { if (n !== 'pulgar' || k > 0) a.rotation.x = angulos[k]; });
    },
    pose(nombre) {
      const P = POSES[nombre];
      for (const [d, ang] of Object.entries(P.dedos)) mano.curvar(d, ...ang);
      if (P.pulgar) pulgarRaiz.rotation.set(P.pulgar[0], P.pulgar[1] * s, P.pulgar[2] * s);
    },
  };
  return mano;
}

// Poses de agarre.
export const POSES = {
  // Empuñadura de pistola: índice extendido sobre el gatillo, resto rodeando la empuñadura.
  empunadura: { dedos: { indice: [0.35, 0.75, 0.35], medio: [1.25, 1.45, 0.75], anular: [1.3, 1.45, 0.75], menique: [1.35, 1.4, 0.7], pulgar: [0.55, 0.35] }, pulgar: [0.75, -0.9, 0.95] },
  disparo: { dedos: { indice: [0.55, 1.05, 0.55] } },
  // Guardamanos: dedos rodean desde abajo, pulgar recto a lo largo del costado.
  guardamanos: { dedos: { indice: [0.95, 1.05, 0.55], medio: [1.05, 1.1, 0.6], anular: [1.1, 1.1, 0.6], menique: [1.15, 1.05, 0.55], pulgar: [0.15, 0.1] }, pulgar: [0.35, -0.35, 0.35] },
  puno: { dedos: { indice: [1.3, 1.5, 0.9], medio: [1.35, 1.5, 0.9], anular: [1.35, 1.5, 0.9], menique: [1.35, 1.45, 0.85], pulgar: [0.6, 0.5] }, pulgar: [0.8, -0.7, 0.9] },
  relajada: { dedos: { indice: [0.25, 0.3, 0.2], medio: [0.3, 0.35, 0.2], anular: [0.35, 0.4, 0.2], menique: [0.4, 0.4, 0.2], pulgar: [0.2, 0.1] }, pulgar: [0.45, -0.4, 0.5] },
};
