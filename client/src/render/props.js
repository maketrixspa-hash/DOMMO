// Modelos visibles del Patio Ferroviario. Cada constructor recibe las medidas de su caja de colisión
// y devuelve un grupo con origen en el centro de la huella, a ras del apoyo. Todo queda dentro de la caja
// (salvo aleros y cornisas sobre 4,5 m, inalcanzables), así lo que se ve coincide con lo que choca.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { modeloBlender } from './modelos.js';
import { material, liso, texturaPintada, manchar, bordeGastado, conDesgaste, calidadActual } from './materiales.js';
import { conResplandor } from './sombreado.js';
import { conFoto } from './fotos.js';

// ------------------------------------------------------------------ materiales del mapa
const materialesPorCalidad = new WeakMap();
export function materialesMapa() {
  const q = calidadActual();
  if (materialesPorCalidad.has(q)) return materialesPorCalidad.get(q);
  const mundo = (m, metros, desgaste) => { m.userData.uvMundo = metros; if (desgaste) conDesgaste(m, desgaste); return m; };
  const propio = (m, desgaste) => { if (desgaste) conDesgaste(m, desgaste); return m; };
  const tex = (t, extra = {}) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, ...extra });
  const pintar = (fn, sem, f = 3) => texturaPintada(q.tex, fn, f, sem);

  // Tabla de madera envejecida (una pieza: veta a lo largo de u, clavos en los extremos, bordes gastados).
  const tabla = pintar((c, a, n, r) => {
    c.fillStyle = '#9b8565'; c.fillRect(0, 0, n, n);
    for (let i = 0; i < 90; i++) {
      const y = r() * n, t = 0.5 + r() * 2.5;
      c.strokeStyle = `rgba(${r() > 0.5 ? '70,55,38' : '190,172,140'},${0.15 + r() * 0.25})`; c.lineWidth = t;
      c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= n; x += n / 8) c.lineTo(x, y + Math.sin(x * 0.02 + i) * 3 * r()); c.stroke();
      a.strokeStyle = 'rgba(90,90,90,0.4)'; a.lineWidth = t * 0.6; a.beginPath(); a.moveTo(0, y); a.lineTo(n, y + (r() - 0.5) * 6); a.stroke();
    }
    manchar(c, n, r, 40, 'rgba(60,50,40,A)', 6, 30, 0.12);
    manchar(c, n, r, 30, 'rgba(150,150,150,A)', 10, 40, 0.1);
    for (const x of [0.06, 0.94]) for (const y of [0.3, 0.7]) {
      c.fillStyle = 'rgba(40,30,25,0.9)'; c.beginPath(); c.arc(x * n, y * n, n * 0.012, 0, 7); c.fill();
      c.fillStyle = 'rgba(110,60,30,0.35)'; c.beginPath(); c.ellipse(x * n, y * n + n * 0.03, n * 0.01, n * 0.04, 0, 0, 7); c.fill();
      a.fillStyle = '#404040'; a.beginPath(); a.arc(x * n, y * n, n * 0.012, 0, 7); a.fill();
    }
    bordeGastado(c, a, n, r, 'rgba(200,186,160,A)', 0.08, 160);
  }, 3, 2.5);
  // Panel de tablas horizontales con rendijas oscuras.
  const panel = pintar((c, a, n, r) => {
    const tablas = 5;
    for (let k = 0; k < tablas; k++) {
      const y0 = (k / tablas) * n, h = n / tablas, tono = 0.85 + r() * 0.25;
      c.fillStyle = `rgb(${150 * tono},${128 * tono},${98 * tono})`; c.fillRect(0, y0, n, h);
      for (let i = 0; i < 26; i++) {
        const y = y0 + r() * h;
        c.strokeStyle = `rgba(${r() > 0.5 ? '70,55,38' : '195,178,145'},${0.15 + r() * 0.2})`; c.lineWidth = 0.5 + r() * 2;
        c.beginPath(); c.moveTo(0, y); c.lineTo(n, y + (r() - 0.5) * 8); c.stroke();
      }
      c.fillStyle = 'rgba(25,18,12,0.9)'; c.fillRect(0, y0, n, n * 0.008);
      a.fillStyle = '#303030'; a.fillRect(0, y0, n, n * 0.01);
    }
    manchar(c, n, r, 50, 'rgba(60,48,36,A)', 8, 40, 0.1);
    manchar(c, n, r, 20, 'rgba(160,160,160,A)', 20, 60, 0.08);
  }, 5, 3);
  // Bloque de hormigón con poros, manchas y cantos descascarados.
  const bloque = pintar((c, a, n, r) => {
    c.fillStyle = '#a49f95'; c.fillRect(0, 0, n, n);
    manchar(c, n, r, 200, 'rgba(120,114,104,A)', 4, 30, 0.12);
    manchar(c, n, r, 80, 'rgba(190,186,176,A)', 6, 40, 0.1);
    for (let i = 0; i < 900; i++) { const x = r() * n, y = r() * n, s = 0.6 + r() * 1.6; c.fillStyle = 'rgba(70,66,60,0.6)'; c.fillRect(x, y, s, s); a.fillStyle = '#505050'; a.fillRect(x, y, s, s); }
    c.fillStyle = 'rgba(80,60,40,0.15)'; c.fillRect(0, n * 0.82, n, n * 0.18);
    for (let i = 0; i < 6; i++) { c.strokeStyle = 'rgba(70,64,56,0.25)'; c.lineWidth = 1; const y = r() * n; c.beginPath(); c.moveTo(0, y); c.lineTo(n, y + (r() - 0.5) * 4); c.stroke(); }
    bordeGastado(c, a, n, r, 'rgba(178,172,160,A)', 0.07, 220);
    bordeGastado(c, a, n, r, 'rgba(95,88,78,A)', 0.03, 120);
  }, 7, 3);
  // Persiana metálica enrollable (acanalado horizontal).
  const persiana = pintar((c, a, n, r) => {
    c.fillStyle = '#6f7470'; c.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y += n / 24) {
      const g = c.createLinearGradient(0, y, 0, y + n / 24);
      g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.3)');
      c.fillStyle = g; c.fillRect(0, y, n, n / 24);
      const ga = a.createLinearGradient(0, y, 0, y + n / 24); ga.addColorStop(0, '#c0c0c0'); ga.addColorStop(1, '#404040');
      a.fillStyle = ga; a.fillRect(0, y, n, n / 24);
    }
    manchar(c, n, r, 60, 'rgba(110,70,40,A)', 4, 26, 0.2);
    manchar(c, n, r, 40, 'rgba(40,40,40,A)', 10, 50, 0.1);
  }, 9, 4);

  const M = {
    tierra: mundo(material('tierra', { normal: 2.5 }), 3.2, { suciedad: 0x5a4a38, alturaSuciedad: 0.001, fuerzaSuciedad: 0, variacion: 0.22 }),
    grava: mundo(material('grava', { normal: 4 }), 1.2, { variacion: 0.15, fuerzaSuciedad: 0 }),
    nieve: mundo(material('nieve', { normal: 1.6 }), 4, null),
    hormigon: mundo(material('hormigon', { normal: 1.5 }), 2.5, { alturaSuciedad: 0.6, fuerzaSuciedad: 0.45 }),
    hormigonMuro: mundo(material('hormigon', { normal: 1.5 }), 3, { alturaSuciedad: 1.4, fuerzaSuciedad: 0.4, variacion: 0.18 }),
    mamposteria: mundo(material('bloques', { normal: 2.5 }), 1.2, { alturaSuciedad: 1.0, fuerzaSuciedad: 0.45, variacion: 0.15 }),
    tabla: propio(tex(tabla, { roughness: 0.88 }), { alturaSuciedad: 0.25, fuerzaSuciedad: 0.35 }),
    panel: propio(tex(panel, { roughness: 0.9 }), { alturaSuciedad: 0.3, fuerzaSuciedad: 0.35 }),
    bloque: propio(tex(bloque, { roughness: 0.92 }), { alturaSuciedad: 0.35, fuerzaSuciedad: 0.4 }),
    persiana: propio(tex(persiana, { roughness: 0.55, metalness: 0.4 }), { alturaSuciedad: 0.6, fuerzaSuciedad: 0.35 }),
    durmiente: mundo(material('madera', { normal: 2 }), 1.4, { variacion: 0.2, fuerzaSuciedad: 0 }),
    aceroAzul: mundo(material('acero', { color: 0x46627a, metalico: 0.35, rugosidad: 0.9 }), 1.6, { alturaSuciedad: 0.5, fuerzaSuciedad: 0.45 }),
    aceroVerde: mundo(material('acero', { color: 0x56634a, metalico: 0.35, rugosidad: 0.9 }), 1.6, { alturaSuciedad: 0.5, fuerzaSuciedad: 0.45 }),
    aceroRojo: mundo(material('acero', { color: 0x80402e, metalico: 0.3, rugosidad: 0.95 }), 2.2, { alturaSuciedad: 1.4, fuerzaSuciedad: 0.4 }),
    aceroGris: mundo(material('acero', { color: 0x5e6264, metalico: 0.45, rugosidad: 0.85 }), 1.2, { alturaSuciedad: 0.3, fuerzaSuciedad: 0.3 }),
    aceroAmarillo: mundo(material('acero', { color: 0xc2a032, metalico: 0.25, rugosidad: 0.85 }), 0.8, { alturaSuciedad: 0.2, fuerzaSuciedad: 0.2 }),
    aceroOscuro: mundo(material('acero', { color: 0x2c2b29, metalico: 0.55, rugosidad: 0.8 }), 1, null),
    chapa: material('chapa', { color: 0x9a9c98, metalico: 0.5, rugosidad: 1 }),
    chapaVerde: material('chapa', { color: 0x6b7766, metalico: 0.35, rugosidad: 1 }),
    riel: liso(0x6b6560, { metalico: 0.85, rugosidad: 0.4 }),
    vidrio: liso(0x1b2226, { metalico: 0.2, rugosidad: 0.12 }),
    vidrioIluminado: conResplandor(new THREE.MeshStandardMaterial({ color: 0xb48d53, emissive: 0xffb453, emissiveIntensity: 0.9, roughness: 0.5 }), .4),
    interior: liso(0x14110e, { rugosidad: 1 }),
    goma: liso(0x1d1c1b, { rugosidad: 0.95 }),
    lampara: conResplandor(new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffd9a0, emissiveIntensity: 2.2 })),
    roca: mundo(material('tierra', { normal: 3 }), 14, { variacion: 0.3, fuerzaSuciedad: 0 }),
    sombra: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
  M.tierra.userData.uvMundo = 3.2;
  conFoto(M.tierra, 'tierra', { luz: 1.1, relieve: .7 });
  conFoto(M.nieve, 'nieve', { relieve: .8 });
  conFoto(M.hormigon, 'hormigon', { tinte: 0xc9c4bb });
  conFoto(M.hormigonMuro, 'hormigon', { tinte: 0xc4bfb5 });
  conFoto(M.mamposteria, 'bloques');
  M.chapa.userData.uvPropio = true;
  M.chapaVerde.userData.uvPropio = true;
  materialesPorCalidad.set(q, M);
  return M;
}

// ------------------------------------------------------------------ piezas básicas
function malla(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}
// Caja biselada: origen en el centro.
export function bisel(w, h, d, mat, x, y, z, r = 0.012) {
  const rr = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
  return malla(rr > 0.002 ? new RoundedBoxGeometry(w, h, d, 1, rr) : new THREE.BoxGeometry(w, h, d), mat, x, y, z);
}
const cajaG = (w, h, d, mat, x, y, z) => malla(new THREE.BoxGeometry(w, h, d), mat, x, y, z);

// Panel de chapa ondulada trapezoidal en el plano XY (centrado en x, de y=0 a y=alto), relieve hacia +z.
export function chapaOndulada(largo, alto, { paso = 0.28, prof = 0.035 } = {}) {
  const n = Math.max(1, Math.round(largo / paso)), p = largo / n;
  const perfil = [];
  for (let i = 0; i < n; i++) {
    const x0 = -largo / 2 + i * p;
    perfil.push([x0, 0], [x0 + p * 0.3, 0], [x0 + p * 0.42, prof], [x0 + p * 0.88, prof]);
  }
  perfil.push([largo / 2, 0]);
  const pos = [], uv = [];
  for (let i = 0; i < perfil.length - 1; i++) {
    const [xa, za] = perfil[i], [xb, zb] = perfil[i + 1];
    pos.push(xa, 0, za, xb, 0, zb, xb, alto, zb, xa, 0, za, xb, alto, zb, xa, alto, za);
    uv.push(xa, 0, xb, 0, xb, alto, xa, 0, xb, alto, xa, alto);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// Perfil H: columna (extruida a lo largo de y desde 0) y viga (centrada, a lo largo de z o de x).
function formaH(ancho, alto, ala = 0.02, alma = 0.014) {
  const s = new THREE.Shape();
  const a = ancho / 2, h = alto / 2;
  s.moveTo(-a, -h); s.lineTo(a, -h); s.lineTo(a, -h + ala); s.lineTo(alma / 2, -h + ala); s.lineTo(alma / 2, h - ala); s.lineTo(a, h - ala);
  s.lineTo(a, h); s.lineTo(-a, h); s.lineTo(-a, h - ala); s.lineTo(-alma / 2, h - ala); s.lineTo(-alma / 2, -h + ala); s.lineTo(-a, -h + ala); s.closePath();
  return s;
}
function perfilH(ancho, alto, largo) {
  const g = new THREE.ExtrudeGeometry(formaH(ancho, alto), { depth: largo, bevelEnabled: false });
  g.rotateX(-Math.PI / 2); // la extrusión pasa a ir hacia +y
  return g;
}
// Viga con alas horizontales (alto = canto).
function viga(ancho, alto, largo, eje = 'z') {
  const g = new THREE.ExtrudeGeometry(formaH(ancho, alto, 0.018, 0.012), { depth: largo, bevelEnabled: false });
  g.translate(0, 0, -largo / 2);
  if (eje === 'x') g.rotateY(Math.PI / 2);
  return g;
}

function sombraContacto(w, d, y = 0.012, extra = 0.45) {
  const g = new THREE.PlaneGeometry(w + extra * 2, d + extra * 2);
  g.rotateX(-Math.PI / 2);
  const m = malla(g, materialesMapa().sombra, 0, y, 0);
  m.userData.sombraContacto = true;
  return m;
}

// ------------------------------------------------------------------ cajas de madera
// Caja de embalaje: núcleo de tablas, marco perimetral en cada cara y riostra diagonal.
export function cajaMadera(w, h, d, semilla = 1) {
  const m = materialesMapa();
  const g = new THREE.Group();
  const t = 0.035, b = Math.min(0.11, Math.min(w, h, d) * 0.12);
  g.add(bisel(w - 2 * t, h - 2 * t, d - 2 * t, m.panel, 0, h / 2, 0, 0.01));
  // Marcos de las 4 caras laterales.
  for (const [nx, nz, ancho] of [[0, 1, w], [0, -1, w], [1, 0, d], [-1, 0, d]]) {
    const f = new THREE.Group();
    f.add(bisel(ancho, b, t, m.tabla, 0, b / 2, 0), bisel(ancho, b, t, m.tabla, 0, h - b / 2, 0));
    f.add(bisel(b, h - 2 * b, t, m.tabla, -ancho / 2 + b / 2, h / 2, 0), bisel(b, h - 2 * b, t, m.tabla, ancho / 2 - b / 2, h / 2, 0));
    const ia = ancho - 2 * b, ih = h - 2 * b, largo = Math.hypot(ia, ih);
    const diag = bisel(largo - b * 0.6, b * 0.85, t * 0.9, m.tabla, 0, h / 2, 0);
    diag.rotation.z = Math.atan2(ih, ia) * (semilla % 2 ? 1 : -1);
    f.add(diag);
    f.rotation.y = Math.atan2(nx, nz);
    f.position.set((nx * (w - t)) / 2, 0, (nz * (d - t)) / 2);
    g.add(f);
  }
  // Tapa: marco y una tabla central.
  const tapa = new THREE.Group();
  tapa.add(bisel(w, t, b, m.tabla, 0, 0, d / 2 - b / 2), bisel(w, t, b, m.tabla, 0, 0, -d / 2 + b / 2));
  tapa.add(bisel(b, t, d - 2 * b, m.tabla, w / 2 - b / 2, 0, 0), bisel(b, t, d - 2 * b, m.tabla, -w / 2 + b / 2, 0, 0));
  tapa.add(bisel(w - 2 * b, t, b * 1.2, m.tabla, 0, 0, 0));
  tapa.position.y = h - t / 2;
  g.add(tapa);
  return g;
}

// Pila de cajas que llena exactamente la huella y la altura de la colisión.
export function pilaCajas(w, h, d, semilla = 1) {
  const g = new THREE.Group();
  const n = h > 1.5 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const c = cajaMadera(w, h / n, d, semilla + i);
    c.position.y = (i * h) / n;
    if (i > 0) c.rotation.y = Math.PI / 2 * (w === d ? 1 : 0);
    g.add(c);
  }
  g.add(sombraContacto(w, d));
  return g;
}

// Bloque de hormigón biselado con asas de fierro en la cara superior.
export function bloqueHormigon(w, h, d) {
  const m = materialesMapa();
  const g = new THREE.Group();
  g.add(malla(new RoundedBoxGeometry(w, h, d, 3, 0.035), m.bloque, 0, h / 2, 0));
  for (const s of [-1, 1]) {
    const asa = malla(new THREE.TorusGeometry(0.07, 0.012, 6, 10, Math.PI), m.aceroOscuro, s * w * 0.28, h - 0.005, 0);
    asa.rotation.y = Math.PI / 2;
    g.add(asa);
  }
  g.add(sombraContacto(w, d));
  return g;
}

// ------------------------------------------------------------------ Central Invernal
// Turbina hidráulica: carcasa espiral de acero, generador cilíndrico encima y pasamanos amarillo.
export function turbina(w, h, d) {
  const m = materialesMapa();
  const g = new THREE.Group();
  const r = Math.min(w, d) / 2;
  g.add(malla(new THREE.CylinderGeometry(r, r * 1.05, 0.25, 28), m.aceroOscuro, 0, 0.125, 0));
  const carcasa = malla(new THREE.TorusGeometry(r * 0.62, r * 0.3, 14, 32), m.aceroAzul, 0, h * 0.32, 0);
  carcasa.rotation.x = Math.PI / 2;
  g.add(carcasa);
  g.add(malla(new THREE.CylinderGeometry(r * 0.62, r * 0.7, h * 0.55, 28), m.aceroGris, 0, h * 0.62, 0));
  g.add(malla(new THREE.CylinderGeometry(r * 0.3, r * 0.3, h * 0.12, 20), m.aceroAmarillo, 0, h * 0.95, 0));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    g.add(malla(new THREE.BoxGeometry(0.08, h * 0.5, 0.18), m.aceroOscuro, Math.cos(a) * r * 0.66, h * 0.62, Math.sin(a) * r * 0.66));
  }
  g.add(sombraContacto(w, d));
  return g;
}

// Nave de hormigón de la central con nieve acumulada encima.
export function naveNevada(w, h, d) {
  const m = materialesMapa();
  const g = new THREE.Group();
  g.add(malla(new THREE.BoxGeometry(w, h, d), m.hormigonMuro, 0, h / 2, 0));
  g.add(malla(new RoundedBoxGeometry(w + 0.12, 0.18, d + 0.12, 2, 0.06), m.nieve, 0, h + 0.07, 0));
  g.add(malla(new THREE.BoxGeometry(w + 0.04, 0.35, d + 0.04), m.aceroOscuro, 0, 0.17, 0));
  return g;
}

// ------------------------------------------------------------------ contenedor (pequeño, de obra)
export function contenedor(w, h, d, mat = 'aceroAzul') {
  const m = materialesMapa();
  const pintura = m[mat];
  const g = new THREE.Group();
  const largoX = w >= d;
  const L = largoX ? w : d, W = largoX ? d : w;
  const c = new THREE.Group();
  const poste = 0.13, riel = 0.12, prof = 0.04;
  // Esquineros (perfil cerrado con grosor visible) y largueros superior e inferior.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.add(bisel(poste, h, poste, pintura, sx * (L / 2 - poste / 2), h / 2, sz * (W / 2 - poste / 2), 0.008));
  for (const sz of [-1, 1]) {
    c.add(bisel(L - 2 * poste, riel, riel * 0.9, pintura, 0, h - riel / 2, sz * (W / 2 - riel * 0.45), 0.006));
    c.add(bisel(L - 2 * poste, riel * 1.3, riel * 0.9, pintura, 0, riel * 0.65, sz * (W / 2 - riel * 0.45), 0.006));
  }
  for (const sx of [-1, 1]) {
    c.add(bisel(riel * 0.9, riel, W - 2 * poste, pintura, sx * (L / 2 - riel * 0.45), h - riel / 2, 0, 0.006));
    c.add(bisel(riel * 0.9, riel * 1.3, W - 2 * poste, pintura, sx * (L / 2 - riel * 0.45), riel * 0.65, 0, 0.006));
  }
  // Paredes laterales de chapa ondulada (crestas a ras de la caja de colisión).
  const altoPared = h - riel - riel * 1.3;
  for (const sz of [-1, 1]) {
    const p = malla(chapaOndulada(L - 2 * poste, altoPared, { paso: 0.27, prof }), pintura, 0, riel * 1.3, sz * (W / 2 - prof - 0.002));
    if (sz < 0) p.rotation.y = Math.PI;
    c.add(p);
  }
  // Extremo cerrado (ondas más cortas) y extremo de puertas.
  const fondo = malla(chapaOndulada(W - 2 * poste, altoPared, { paso: 0.24, prof: prof * 0.8 }), pintura, -L / 2 + prof + 0.002, riel * 1.3, 0);
  fondo.rotation.y = -Math.PI / 2;
  c.add(fondo);
  const puertas = new THREE.Group();
  const anchoHoja = (W - 2 * poste) / 2;
  for (const s of [-1, 1]) {
    const hoja = malla(chapaOndulada(anchoHoja - 0.02, altoPared - 0.04, { paso: 0.2, prof: 0.018 }), pintura, s * anchoHoja / 2, riel * 1.3 + 0.02, -0.03);
    puertas.add(hoja);
    // Marco de cada hoja (perfil con grosor).
    puertas.add(bisel(anchoHoja - 0.01, 0.06, 0.03, pintura, s * anchoHoja / 2, riel * 1.3 + 0.04, -0.01, 0.006));
    puertas.add(bisel(anchoHoja - 0.01, 0.06, 0.03, pintura, s * anchoHoja / 2, h - riel - 0.04, -0.01, 0.006));
    for (const x of [s * 0.025, s * (anchoHoja - 0.026)]) {
      puertas.add(bisel(0.044, altoPared - 0.14, 0.032, pintura, x, riel * 1.3 + altoPared / 2, -0.012, 0.006));
    }
    // Barras de cierre con manillas y bisagras.
    for (const k of [0.3, 0.72]) {
      const x = s * anchoHoja * k;
      puertas.add(malla(new THREE.CylinderGeometry(0.016, 0.016, altoPared + 0.1, 8), m.aceroOscuro, x, riel * 1.3 + altoPared / 2, 0.012));
      puertas.add(bisel(0.03, 0.2, 0.03, m.aceroOscuro, x + s * 0.05, 1.0, 0.02, 0.006));
      for (const y of [riel * 0.9, h - riel * 0.6]) puertas.add(bisel(0.07, 0.06, 0.05, m.aceroOscuro, x, y, 0.005, 0.006));
    }
    for (const y of [0.45, h / 2, h - 0.45]) puertas.add(bisel(0.05, 0.1, 0.04, m.aceroOscuro, s * (anchoHoja - 0.02), y, 0.0, 0.006));
  }
  puertas.rotation.y = Math.PI / 2;
  puertas.position.x = L / 2 - 0.035;
  c.add(puertas);
  // Techo con ondas suaves.
  const techo = malla(chapaOndulada(L - 2 * poste, W - 2 * poste, { paso: 0.4, prof: 0.02 }), pintura, 0, h - 0.025, 0);
  techo.rotation.x = -Math.PI / 2;
  techo.position.z = (W - 2 * poste) / 2;
  c.add(techo);
  if (!largoX) c.rotation.y = Math.PI / 2;
  g.add(c, sombraContacto(w, d));
  return g;
}

// ------------------------------------------------------------------ barrera New Jersey
export function barreraJersey(largo, h = 1.1) {
  const m = materialesMapa();
  const g = new THREE.Group();
  const s = new THREE.Shape();
  const p = [[0.31, 0], [0.31, 0.08], [0.22, 0.33], [0.12, h - 0.02], [0.1, h]];
  s.moveTo(-p[0][0], 0);
  for (const [x, y] of p) s.lineTo(x, y);
  for (const [x, y] of [...p].reverse()) s.lineTo(-x, y);
  const geo = new THREE.ExtrudeGeometry(s, { depth: largo - 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.012, bevelSegments: 2 });
  geo.translate(0, 0, -(largo - 0.04) / 2);
  geo.rotateY(Math.PI / 2);
  const cuerpo = malla(geo, m.hormigon);
  g.add(cuerpo);
  // Ranuras de drenaje en la base y argollas de unión en los extremos.
  for (const sx of [-0.55, 0.55]) for (const sz of [-1, 1]) g.add(cajaG(0.32, 0.07, 0.02, m.interior, sx, 0.04, sz * 0.302));
  for (const sx of [-1, 1]) {
    const a = malla(new THREE.TorusGeometry(0.05, 0.012, 6, 10), m.aceroOscuro, sx * (largo / 2 - 0.02), 0.65, 0);
    a.rotation.y = Math.PI / 2;
    g.add(a);
  }
  g.add(sombraContacto(largo, 0.62, 0.012, 0.35));
  return g;
}

// ------------------------------------------------------------------ vagón de carga
// Largo en z. Caja con postes exteriores, puertas corredizas con marco, techo curvo, bastidor y bogies.
export function vagon(w, h, d, { sombra = true } = {}) {
  const m = materialesMapa();
  const g = new THREE.Group();
  const L = d - 0.5, W = w;
  const yBase = 1.18, yTecho = h - 0.28;
  // Bastidor: faldón oscuro (cierra el bajo del vagón igual que la colisión), largueros y topes.
  g.add(cajaG(W - 0.5, 0.95, L - 1, m.aceroOscuro, 0, 0.5, 0));
  for (const s of [-1, 1]) g.add(bisel(0.18, 0.28, L, m.aceroRojo, s * (W / 2 - 0.09), yBase - 0.14, 0, 0.01));
  for (const s of [-1, 1]) {
    g.add(bisel(W, 0.3, 0.2, m.aceroRojo, 0, yBase - 0.15, s * (L / 2 - 0.1), 0.01));
    g.add(bisel(0.3, 0.22, 0.25, m.aceroOscuro, 0, 0.85, s * (L / 2 + 0.12), 0.02)); // enganche
  }
  // Bogies: bastidor lateral, ruedas y resortes.
  for (const s of [-1, 1]) {
    const zc = s * (L / 2 - 2.1);
    for (const lado of [-1, 1]) {
      g.add(bisel(0.12, 0.32, 2.7, m.aceroOscuro, lado * 0.86, 0.55, zc, 0.02));
      for (const k of [-0.9, 0.9]) {
        const rueda = malla(new THREE.CylinderGeometry(0.42, 0.42, 0.11, 18), m.aceroOscuro, lado * 0.74, 0.42, zc + k);
        rueda.rotation.z = Math.PI / 2;
        g.add(rueda);
        const cubo = malla(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 10), m.aceroGris, lado * 0.8, 0.42, zc + k);
        cubo.rotation.z = Math.PI / 2;
        g.add(cubo);
      }
      for (const k of [-0.2, 0, 0.2]) g.add(malla(new THREE.CylinderGeometry(0.055, 0.055, 0.25, 8), m.aceroGris, lado * 0.86, 0.85, zc + k));
    }
    g.add(bisel(W - 0.6, 0.25, 0.4, m.aceroOscuro, 0, 0.82, zc, 0.02));
  }
  // Caja: paneles lisos rehundidos y postes exteriores a ras de la colisión.
  const altoCaja = yTecho - yBase;
  for (const lado of [-1, 1]) {
    const x = lado * (W / 2 - 0.05);
    g.add(cajaG(0.04, altoCaja, L, m.aceroRojo, x - lado * 0.0, yBase + altoCaja / 2, 0));
    const postes = 12;
    for (let i = 0; i <= postes; i++) {
      const z = -L / 2 + (i / postes) * L;
      if (Math.abs(z) < 1.7) continue; // hueco de la puerta
      g.add(bisel(0.06, altoCaja, 0.09, m.aceroRojo, lado * (W / 2 - 0.03), yBase + altoCaja / 2, THREE.MathUtils.clamp(z, -L / 2 + 0.05, L / 2 - 0.05), 0.012));
    }
    g.add(bisel(0.05, 0.08, L, m.aceroRojo, lado * (W / 2 - 0.025), yTecho - 0.04, 0, 0.01));
    // Puerta corrediza: hoja ondulada, marco grueso, riel superior y guía inferior.
    const puerta = malla(chapaOndulada(3.0, altoCaja - 0.25, { paso: 0.32, prof: 0.035 }), m.aceroRojo, 0, yBase + 0.12, 0);
    puerta.rotation.y = lado > 0 ? Math.PI / 2 : -Math.PI / 2;
    puerta.position.x = lado * (W / 2 - 0.075);
    g.add(puerta);
    for (const zs of [-1, 1]) g.add(bisel(0.07, altoCaja - 0.1, 0.12, m.aceroRojo, lado * (W / 2 - 0.035), yBase + altoCaja / 2, zs * 1.56, 0.012));
    g.add(bisel(0.07, 0.1, 3.4, m.aceroOscuro, lado * (W / 2 - 0.035), yTecho - 0.12, 0, 0.012));
    g.add(bisel(0.06, 0.08, 3.4, m.aceroOscuro, lado * (W / 2 - 0.03), yBase + 0.05, 0, 0.012));
    for (const zs of [-0.6, 0.6]) g.add(bisel(0.04, 0.5, 0.05, m.aceroOscuro, lado * (W / 2 - 0.02), yBase + 1.1, zs, 0.008));
  }
  // Testeros con ondas horizontales y pasamanos.
  for (const s of [-1, 1]) {
    const t = malla(chapaOndulada(W - 0.1, altoCaja, { paso: 0.3, prof: 0.03 }), m.aceroRojo, 0, yBase, s * (L / 2 - 0.035));
    if (s < 0) t.rotation.y = Math.PI;
    g.add(t);
    for (let i = 0; i < 7; i++) g.add(malla(new THREE.CylinderGeometry(0.014, 0.014, 0.45, 6).rotateZ(Math.PI / 2), m.aceroOscuro, W / 2 - 0.35, yBase + 0.3 + i * 0.34, s * (L / 2 + 0.05)));
  }
  // Techo curvo con grosor de borde y pasarela.
  const arco = new THREE.Shape();
  arco.moveTo(-W / 2, 0); arco.quadraticCurveTo(0, 0.5, W / 2, 0); arco.lineTo(W / 2, -0.06); arco.quadraticCurveTo(0, 0.44, -W / 2, -0.06); arco.closePath();
  const geoTecho = new THREE.ExtrudeGeometry(arco, { depth: L, bevelEnabled: false, curveSegments: 12 });
  geoTecho.translate(0, 0, -L / 2);
  g.add(malla(geoTecho, m.aceroRojo, 0, yTecho + 0.02, 0));
  g.add(bisel(0.5, 0.04, L - 0.3, m.aceroOscuro, 0, h - 0.02, 0, 0.008));
  if (sombra) g.add(sombraContacto(W, L, 0.012, 0.6));
  return g;
}

// Vagón que se recorre por dentro: piso a medidas.piso, dos pasadizos por lado (medidas.pasos) con marco,
// interior de tablas y techo curvo. Las puertas corredizas y los escalones son piezas aparte (se abren con Usar).
export function vagonAbierto(w, d, medidas, { sombra = true } = {}) {
  const m = materialesMapa();
  const g = new THREE.Group();
  const { h, piso: yBase, techo: yTecho, pasos, ancho, alto } = medidas;
  const L = d - 0.1, W = w;
  const altoCaja = yTecho - yBase;
  const enPaso = (z, margen = 0) => pasos.some((zp) => Math.abs(z - zp) < ancho / 2 + margen);
  // Bastidor y faldón (la colisión cierra el bajo del vagón), largueros, topes y bogies.
  g.add(cajaG(W - 0.5, 0.95, L - 1, m.aceroOscuro, 0, 0.5, 0));
  for (const s of [-1, 1]) g.add(bisel(0.18, 0.28, L, m.aceroRojo, s * (W / 2 - 0.09), yBase - 0.14, 0, 0.01));
  for (const s of [-1, 1]) {
    g.add(bisel(W, 0.3, 0.2, m.aceroRojo, 0, yBase - 0.15, s * (L / 2 - 0.1), 0.01));
    g.add(bisel(0.3, 0.22, 0.25, m.aceroOscuro, 0, 0.85, s * (L / 2 + 0.12), 0.02));
    const zc = s * (L / 2 - 2.1);
    for (const lado of [-1, 1]) {
      g.add(bisel(0.12, 0.32, 2.7, m.aceroOscuro, lado * 0.86, 0.55, zc, 0.02));
      for (const k of [-0.9, 0.9]) {
        const rueda = malla(new THREE.CylinderGeometry(0.42, 0.42, 0.11, 18), m.aceroOscuro, lado * 0.74, 0.42, zc + k);
        rueda.rotation.z = Math.PI / 2;
        g.add(rueda);
      }
    }
  }
  // Piso de tablas por dentro y cielo oscuro.
  g.add(cajaG(W - 0.24, 0.04, L - 0.24, m.tabla, 0, yBase + 0.02, 0));
  g.add(cajaG(W - 0.1, 0.04, L - 0.1, m.aceroOscuro, 0, yTecho - 0.02, 0));
  // Laterales: chapa en trozos alrededor de los dos pasadizos (con dintel), postes fuera de los vanos.
  const tramos = [];
  let z0 = -L / 2;
  for (const zp of [...pasos].sort((a, b) => a - b)) { tramos.push([z0, zp - ancho / 2]); z0 = zp + ancho / 2; }
  tramos.push([z0, L / 2]);
  for (const lado of [-1, 1]) {
    const x = lado * (W / 2 - 0.05);
    for (const [a, b] of tramos) g.add(cajaG(0.04, altoCaja, b - a, m.aceroRojo, x, yBase + altoCaja / 2, (a + b) / 2));
    for (const zp of pasos) {
      g.add(cajaG(0.04, altoCaja - alto, ancho, m.aceroRojo, x, yBase + alto + (altoCaja - alto) / 2, zp));
      // Marco del pasadizo: jambas, dintel y umbral de acero.
      for (const zs of [-1, 1]) g.add(bisel(0.1, alto + 0.08, 0.1, m.aceroOscuro, lado * (W / 2 - 0.04), yBase + (alto + 0.08) / 2, zp + zs * (ancho / 2 + 0.05), 0.012));
      g.add(bisel(0.1, 0.1, ancho + 0.2, m.aceroOscuro, lado * (W / 2 - 0.04), yBase + alto + 0.05, zp, 0.012));
      g.add(bisel(0.14, 0.05, ancho, m.aceroGris, lado * (W / 2 - 0.05), yBase + 0.025, zp, 0.01));
      // Riel de la puerta corrediza (por fuera, a lo largo del lateral).
      g.add(bisel(0.06, 0.08, ancho * 2.1, m.aceroOscuro, lado * (W / 2 + 0.02), yBase + alto + 0.14, zp + ancho * 0.5, 0.01));
    }
    const postes = 12;
    for (let i = 0; i <= postes; i++) {
      const z = -L / 2 + (i / postes) * L;
      if (enPaso(z, 0.15)) continue;
      g.add(bisel(0.06, altoCaja, 0.09, m.aceroRojo, lado * (W / 2 - 0.03), yBase + altoCaja / 2, THREE.MathUtils.clamp(z, -L / 2 + 0.05, L / 2 - 0.05), 0.012));
    }
    g.add(bisel(0.05, 0.08, L, m.aceroRojo, lado * (W / 2 - 0.025), yTecho - 0.04, 0, 0.01));
  }
  // Testeros: chapa ondulada por fuera y lisa por dentro.
  for (const s of [-1, 1]) {
    const t = malla(chapaOndulada(W - 0.1, altoCaja, { paso: 0.3, prof: 0.03 }), m.aceroRojo, 0, yBase, s * (L / 2 - 0.035));
    if (s < 0) t.rotation.y = Math.PI;
    g.add(t);
    g.add(cajaG(W - 0.2, altoCaja, 0.03, m.aceroRojo, 0, yBase + altoCaja / 2, s * (L / 2 - 0.09)));
  }
  const arco = new THREE.Shape();
  arco.moveTo(-W / 2, 0); arco.quadraticCurveTo(0, 0.5, W / 2, 0); arco.lineTo(W / 2, -0.06); arco.quadraticCurveTo(0, 0.44, -W / 2, -0.06); arco.closePath();
  const geoTecho = new THREE.ExtrudeGeometry(arco, { depth: L, bevelEnabled: false, curveSegments: 12 });
  geoTecho.translate(0, 0, -L / 2);
  g.add(malla(geoTecho, m.aceroRojo, 0, yTecho + 0.02, 0));
  // Tímpanos: cierran el arco sobre cada testero (antes se veía el hueco y la colisión lo tapaba sin dibujo).
  const timpano = new THREE.Shape();
  timpano.moveTo(-W / 2 + 0.05, -0.06); timpano.quadraticCurveTo(0, 0.46, W / 2 - 0.05, -0.06); timpano.closePath();
  for (const s of [-1, 1]) {
    const geo = new THREE.ExtrudeGeometry(timpano, { depth: 0.04, bevelEnabled: false, curveSegments: 10 });
    geo.translate(0, 0, -0.02);
    g.add(malla(geo, m.aceroRojo, 0, yTecho + 0.02, s * (L / 2 - 0.06)));
  }
  g.add(bisel(0.5, 0.04, L - 0.3, m.aceroOscuro, 0, h - 0.02, 0, 0.008));
  if (sombra) g.add(sombraContacto(W, L, 0.012, 0.6));
  return g;
}

// ------------------------------------------------------------------ edificios
// Muro de bodega con vanos reales: la mampostería se arma en trozos alrededor de puertas y ventanas,
// así cada entrada tiene jambas y dintel con fondo visible. La cara mira a +z; el plano z=0 es el borde de la colisión.
function caraBodega(anchoCara, h, def, ins, esp) {
  const m = materialesMapa();
  const cara = new THREE.Group();
  const ab = [];
  for (const p of def.porton ?? []) {
    const o = typeof p === 'number' ? { x: p } : p;
    ab.push({ x: o.x, w: o.an ?? 4, y0: 0, y1: o.al ?? 3.6, tipo: o.tipo ?? 'porton' });
  }
  const nv = def.ventanas ?? 0;
  for (let i = 0; i < nv; i++) {
    const x = -anchoCara / 2 + ((i + 0.5) / nv) * anchoCara;
    if (ab.some((a) => Math.abs(a.x - x) < a.w / 2 + 1.2)) continue;
    ab.push({ x, w: 1.6, y0: 3.9, y1: 4.9, tipo: 'ventana' });
  }
  ab.sort((a, b) => a.x - b.x);
  const L = anchoCara - 2 * ins;
  const trozo = (xa, xb, ya, yb) => { if (xb - xa > 0.01 && yb - ya > 0.01) cara.add(cajaG(xb - xa, yb - ya, esp, m.mamposteria, (xa + xb) / 2, (ya + yb) / 2, -ins - esp / 2)); };
  const zocalo = (xa, xb) => { if (xb - xa > 0.01) cara.add(bisel(xb - xa, 0.6, ins + 0.02, m.hormigon, (xa + xb) / 2, 0.3, -(ins + 0.02) / 2, 0.02)); };
  let c = -L / 2, cz = -anchoCara / 2;
  for (const a of ab) {
    const xa = a.x - a.w / 2, xb = a.x + a.w / 2;
    trozo(c, xa, 0, h); trozo(xa, xb, a.y1, h); trozo(xa, xb, 0, a.y0);
    if (a.y0 > 0) zocalo(cz, xb); else zocalo(cz, xa);
    c = xb; cz = xb;
  }
  trozo(c, L / 2, 0, h); zocalo(cz, anchoCara / 2);
  // Pilastras (se saltan los vanos).
  const n = Math.max(1, Math.round(anchoCara / 3.6));
  for (let i = 0; i <= n; i++) {
    const x = THREE.MathUtils.clamp(-anchoCara / 2 + (i / n) * anchoCara, -anchoCara / 2 + 0.2, anchoCara / 2 - 0.2);
    if (ab.some((a) => Math.abs(a.x - x) < a.w / 2 + 0.35)) continue;
    cara.add(bisel(0.4, h - 0.3, ins + 0.04, m.hormigon, x, (h - 0.3) / 2, -(ins + 0.04) / 2, 0.015));
  }
  for (const a of ab) {
    const an = a.w, al = a.y1 - a.y0;
    if (a.tipo === 'ventana') {
      const rec = ins + 0.18, y = (a.y0 + a.y1) / 2;
      if (def.abierta) {
        // Ventana sin vidrio (se dispara por ella): solo el marco de acero pegado a las jambas.
        for (const s of [-1, 1]) cara.add(cajaG(0.05, al, 0.08, m.aceroOscuro, a.x + s * (an / 2 - 0.025), y, -rec + 0.04));
        cara.add(cajaG(an, 0.05, 0.08, m.aceroOscuro, a.x, a.y1 - 0.025, -rec + 0.04));
      } else {
        cara.add(malla(new THREE.PlaneGeometry(an, al), def.luces ? m.vidrioIluminado : m.vidrio, a.x, y, -rec));
        if (def.interior) { // vidrio visto desde adentro (las bodegas abiertas se recorren)
          const dentro = malla(new THREE.PlaneGeometry(an, al), m.vidrio, a.x, y, -rec - 0.01);
          dentro.rotation.y = Math.PI;
          cara.add(dentro);
        }
        for (let k = 1; k < 4; k++) cara.add(cajaG(0.03, al, 0.03, m.aceroOscuro, a.x - an / 2 + (k * an) / 4, y, -rec + 0.02));
        cara.add(cajaG(an, 0.03, 0.03, m.aceroOscuro, a.x, y, -rec + 0.02));
      }
      cara.add(bisel(an + 0.16, 0.1, rec, m.hormigon, a.x, a.y0 - 0.05, -rec / 2, 0.015));
      cara.add(bisel(an + 0.16, 0.14, ins + 0.04, m.hormigon, a.x, a.y1 + 0.07, -(ins + 0.04) / 2, 0.015));
    } else {
      const rec = ins + (a.tipo === 'puerta' ? 0.22 : 0.3);
      // En las bodegas abiertas la hoja y la cortina son piezas del mapa que se abren y cierran (Usar).
      if (!def.abierta) cara.add(malla(new THREE.PlaneGeometry(an, al), a.tipo === 'puerta' ? m.aceroGris : m.persiana, a.x, al / 2, -rec));
      // Jambas de hormigón y dintel de acero con grosor (a ras de la colisión).
      for (const s of [-1, 1]) cara.add(bisel(0.22, al + 0.3, ins + 0.04, m.hormigon, a.x + s * (an / 2 + 0.11), (al + 0.3) / 2, -(ins + 0.04) / 2, 0.02));
      cara.add(bisel(an + 0.44, 0.3, ins + 0.06, m.aceroGris, a.x, al + 0.15, -(ins + 0.06) / 2, 0.015));
      if (a.tipo !== 'puerta') {
        cara.add(cajaG(an, 0.38, 0.3, m.aceroOscuro, a.x, al - 0.19, -rec + 0.15)); // caja del rollo
        if (def.abierta) cara.add(malla(new THREE.PlaneGeometry(an, 0.06), m.persiana, a.x, al - 0.41, -rec + 0.02)); // borde de la cortina enrollada
        for (const s of [-1, 1]) cara.add(cajaG(0.07, al - 0.38, 0.1, m.aceroOscuro, a.x + s * (an / 2 - 0.035), (al - 0.38) / 2, -rec + 0.05));
      }
    }
  }
  return cara;
}

// Bodega: muros de bloques con vanos, zócalo, pilastras, cornisa y techo a dos aguas sobre los 6 m.
// caras: { '+x' | '-x' | '+z' | '-z': { porton: [x | {x, an, al, tipo}], ventanas: n } }
export function bodega(w, h, d, caras = {}) {
  const m = materialesMapa();
  const g = new THREE.Group();
  const ins = 0.08, esp = 0.5;
  for (const clave of ['+x', '-x', '+z', '-z']) {
    const eje = clave[1];
    const cara = caraBodega(eje === 'x' ? d : w, h, { ...caras[clave], interior: caras.interior }, ins, esp);
    cara.position.z = eje === 'x' ? w / 2 : d / 2;
    const piv = new THREE.Group();
    piv.add(cara);
    piv.rotation.y = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 }[clave];
    g.add(piv);
  }
  g.add(cajaG(w - 2 * ins - 0.6, 0.2, d - 2 * ins - 0.6, m.interior, 0, h - 0.1, 0));
  if (caras.interior) {
    // Piso de hormigón interior (a ras, para que no brille la tierra del patio adentro) y vigas del techo.
    g.add(cajaG(w - 2 * ins - 0.9, 0.02, d - 2 * ins - 0.9, m.hormigon, 0, 0.01, 0));
    for (const x of [-w / 4, 0, w / 4]) g.add(bisel(0.16, 0.3, d - 2 * ins - 1, m.aceroOscuro, x, h - 0.35, 0, 0.01));
  }
  // Cornisa (sobresale solo sobre los 5,7 m, fuera del alcance de cualquier jugador).
  g.add(bisel(w + 0.24, 0.3, d + 0.24, m.hormigon, 0, h - 0.15, 0, 0.03));
  // Techo a dos aguas: cumbrera a lo largo de x, aleros con tapa de grosor visible.
  const alero = 0.45, pend = 0.25, a = Math.atan(pend);
  const corrida = d / 2 + alero, largo = w + alero * 2;
  const techo = modeloBlender(w > 8 ? 'techo_bodega_105x80' : 'techo_bodega_70x30');
  if (techo) {
    techo.position.y = h;
    g.add(techo);
  }
  if (!techo) for (const s of [1, -1]) {
    const piv = new THREE.Group();
    const hoja = malla(chapaOndulada(largo, corrida / Math.cos(a) + 0.05, { paso: 0.3, prof: 0.035 }), m.chapa);
    hoja.rotation.x = a - Math.PI / 2;
    hoja.position.set(0, h, corrida);
    piv.add(hoja);
    piv.add(bisel(largo, 0.2, 0.05, m.aceroGris, 0, h - 0.04, corrida - 0.02, 0.01));
    piv.rotation.y = s > 0 ? 0 : Math.PI;
    g.add(piv);
  }
  for (const sx of [-1, 1]) {
    const tri = new THREE.Shape();
    tri.moveTo(-d / 2, 0); tri.lineTo(d / 2, 0); tri.lineTo(0, (d / 2) * pend); tri.closePath();
    const geo = new THREE.ExtrudeGeometry(tri, { depth: 0.12, bevelEnabled: false });
    geo.rotateY(Math.PI / 2);
    g.add(malla(geo, m.mamposteria, sx > 0 ? w / 2 - ins - 0.12 : -w / 2 + ins, h, 0));
  }
  return g;
}

// Losa de la bahía de entrada: cubierta, tres vigas H bajo ella, viga de frente y lámpara (frente hacia -z).
export function losaBahia(w, hh, d) {
  const m = materialesMapa();
  const g = new THREE.Group();
  g.add(bisel(w, 0.16, d, m.hormigon, 0, hh - 0.08, 0, 0.02));
  for (const x of [-w / 2 + 0.25, 0, w / 2 - 0.25]) g.add(malla(viga(0.18, hh - 0.16, d - 0.1), m.aceroGris, x, (hh - 0.16) / 2, 0));
  const frente = malla(viga(0.2, hh - 0.16, w, 'x'), m.aceroGris, 0, (hh - 0.16) / 2, -d / 2 + 0.1);
  g.add(frente);
  g.add(bisel(0.6, 0.1, 0.3, m.aceroOscuro, 0, 0.05, -d / 2 + 1.5, 0.01));
  g.add(malla(new THREE.PlaneGeometry(0.5, 0.25).rotateX(Math.PI / 2), m.lampara, 0, -0.002, -d / 2 + 1.5));
  return g;
}

// Galpón del andén: armazón de acero, revestimiento de chapa ondulada y puertas rehundidas con marco.
// Se construye con el frente mirando a +x (hacia el patio).
export function galpon(w, h, d) {
  const m = materialesMapa();
  const g = new THREE.Group();
  const ins = 0.06;
  for (const [x, z, rot, largo] of [[w / 2 - ins, 0, Math.PI / 2, d], [-w / 2 + ins, 0, -Math.PI / 2, d], [0, d / 2 - ins, 0, w], [0, -d / 2 + ins, Math.PI, w]]) {
    const p = malla(chapaOndulada(largo - 0.2, h - 0.35, { paso: 0.3, prof: 0.035 }), m.chapaVerde, x, 0.25, z);
    p.rotation.y = rot;
    g.add(p);
  }
  g.add(cajaG(w - 2 * ins - 0.05, h - 0.1, d - 2 * ins - 0.05, m.interior, 0, h / 2, 0));
  // Armazón: pilares de esquina e intermedios, solera y viga superior.
  const n = 5;
  for (let i = 0; i <= n; i++) {
    const z = THREE.MathUtils.clamp(-d / 2 + (i / n) * d, -d / 2 + 0.08, d / 2 - 0.08);
    for (const s of [-1, 1]) g.add(bisel(0.12, h, 0.12, m.aceroGris, s * (w / 2 - 0.06), h / 2, z, 0.01));
  }
  for (const s of [-1, 1]) {
    g.add(bisel(0.14, 0.25, d, m.hormigon, s * (w / 2 - 0.07), 0.125, 0, 0.015));
    g.add(bisel(0.12, 0.18, d, m.aceroGris, s * (w / 2 - 0.06), h - 0.09, 0, 0.01));
  }
  // Puertas en el frente: vano rehundido con marco de perfil, dintel y umbral.
  for (const z of [-4, 4]) {
    const an = 1.5, al = 2.2, rec = 0.3;
    g.add(cajaG(0.02, al, an, m.interior, w / 2 - rec, al / 2, z));
    g.add(malla(new THREE.PlaneGeometry(an * 0.48, al - 0.05).rotateY(Math.PI / 2), m.persiana, w / 2 - rec + 0.02, al / 2, z - an * 0.26));
    for (const s of [-1, 1]) g.add(bisel(rec + 0.02, al + 0.12, 0.1, m.aceroGris, w / 2 - rec / 2, (al + 0.12) / 2, z + s * (an / 2 + 0.05), 0.01));
    g.add(bisel(rec + 0.02, 0.16, an + 0.3, m.aceroGris, w / 2 - rec / 2, al + 0.12, z, 0.01));
    g.add(bisel(rec + 0.02, 0.05, an, m.hormigon, w / 2 - rec / 2, 0.025, z, 0.01));
  }
  // Ventana con barrotes entre las puertas.
  g.add(cajaG(0.02, 0.8, 1.6, m.vidrio, w / 2 - 0.15, 1.6, 0));
  for (let k = -3; k <= 3; k++) g.add(malla(new THREE.CylinderGeometry(0.012, 0.012, 0.8, 6), m.aceroOscuro, w / 2 - 0.06, 1.6, k * 0.22));
  g.add(bisel(0.18, 0.08, 1.8, m.aceroGris, w / 2 - 0.09, 1.16, 0, 0.01));
  return g;
}

// Techo del andén: vigas H sobre los pilares, correas, cubierta ondulada con grosor y tapa de alero.
// Se construye con el borde libre (hacia el patio) en +x. Ocupa de y=0 (fondo de vigas) a alto.
export function techoAnden(w, alto, d, pilaresZ = [-9, -3, 3, 9], xPilares = 0) {
  const m = materialesMapa();
  const g = new THREE.Group();
  const hv = 0.25;
  for (const z of pilaresZ) {
    const zc = THREE.MathUtils.clamp(z, -d / 2 + 0.1, d / 2 - 0.1);
    g.add(malla(viga(0.15, hv, w - 0.05, 'x'), m.aceroGris, 0, hv / 2, zc));
  }
  // Viga de borde sobre los pilares (a lo largo de z).
  g.add(malla(viga(0.15, hv, d - 0.1), m.aceroGris, xPilares, hv / 2, 0));
  // Correas.
  for (let i = 0; i < 8; i++) {
    const x = -w / 2 + 0.3 + (i / 7) * (w - 0.6);
    g.add(bisel(0.06, 0.1, d - 0.1, m.aceroGris, x, hv + 0.05, 0, 0.006));
  }
  // Cubierta ondulada (crestas a lo largo de la pendiente) con leve caída hacia el patio.
  const geoC = chapaOndulada(d, w - 0.04, { paso: 0.25, prof: 0.03 });
  geoC.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0)));
  const pc = new THREE.Group();
  pc.add(malla(geoC, m.chapa));
  pc.position.set(w / 2 - 0.02, hv + 0.1, 0);
  pc.rotation.z = -0.012;
  g.add(pc);
  // Tapa del alero con grosor visible y canaleta.
  g.add(bisel(0.05, alto - hv + 0.02, d, m.aceroGris, w / 2 - 0.025, hv + (alto - hv) / 2 - 0.01, 0, 0.008));
  const canaleta = malla(new THREE.CylinderGeometry(0.06, 0.06, d, 10, 1, true, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI), m.aceroGris, w / 2 - 0.08, hv + 0.08, 0);
  g.add(canaleta);
  g.add(bisel(0.46, 0.11, 0.24, m.aceroOscuro, 2, 0.07, 0, 0.012));
  g.add(malla(new THREE.PlaneGeometry(0.40, 0.18).rotateX(Math.PI / 2), m.lampara, 2, 0.014, 0));
  return g;
}

// Columna de acero H con placa base.
export function pilar(h) {
  const m = materialesMapa();
  const g = new THREE.Group();
  g.add(malla(perfilH(0.28, 0.28, h - 0.02), m.aceroGris, 0, 0.02, 0));
  g.add(bisel(0.3, 0.02, 0.3, m.aceroOscuro, 0, 0.01, 0, 0.004));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(malla(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 6), m.aceroOscuro, sx * 0.11, 0.03, sz * 0.11));
  return g;
}

// Baranda de tubo pintado: postes, pasamanos y travesaño (largo a lo largo de z).
export function baranda(largo, h = 1.0) {
  const m = materialesMapa();
  const g = new THREE.Group();
  const n = Math.max(1, Math.ceil(largo / 1.3));
  for (let i = 0; i <= n; i++) g.add(malla(new THREE.CylinderGeometry(0.022, 0.022, h, 8), m.aceroAmarillo, 0, h / 2, -largo / 2 + (i / n) * largo));
  for (const y of [h - 0.03, h * 0.5]) g.add(malla(new THREE.CylinderGeometry(0.026, 0.026, largo, 8).rotateX(Math.PI / 2), m.aceroAmarillo, 0, y, 0));
  return g;
}

// Torre de iluminación: dado de hormigón, mástil cónico galvanizado, escalerilla y cabezal con focos.
export function torre(alto = 9.3) {
  const m = materialesMapa();
  const g = new THREE.Group();
  g.add(malla(new RoundedBoxGeometry(0.9, 0.7, 0.9, 2, 0.03), m.bloque, 0, 0.35, 0));
  g.add(bisel(0.46, 0.03, 0.46, m.aceroOscuro, 0, 0.715, 0, 0.005));
  g.add(malla(new THREE.CylinderGeometry(0.13, 0.2, alto - 0.75 - 0.4, 10), m.aceroGris, 0, 0.73 + (alto - 1.15) / 2, 0));
  for (let y = 1.6; y < alto - 0.6; y += 0.32) g.add(malla(new THREE.CylinderGeometry(0.01, 0.01, 0.26, 5).rotateZ(Math.PI / 2), m.aceroOscuro, 0, y, 0.2));
  const cab = new THREE.Group();
  cab.add(bisel(1.3, 0.08, 0.4, m.aceroGris, 0, 0, 0, 0.01));
  for (const x of [-0.42, 0, 0.42]) {
    const foco = new THREE.Group();
    foco.add(bisel(0.34, 0.3, 0.16, m.aceroOscuro, 0, 0, 0, 0.02));
    foco.add(malla(new THREE.PlaneGeometry(0.28, 0.24), m.lampara, 0, 0, -0.085).rotateY(Math.PI));
    foco.position.set(x, 0.22, -0.1);
    foco.rotation.x = 0.35;
    cab.add(foco);
  }
  cab.position.y = alto - 0.35;
  g.add(cab);
  g.add(sombraContacto(0.9, 0.9, 0.012, 0.35));
  return g;
}

// Muro perimetral de paneles de hormigón con pilastras y albardilla (largo en x).
export function muroPerimetral(largo, h, espesor) {
  const m = materialesMapa();
  const g = new THREE.Group();
  g.add(cajaG(largo - 0.02, h - 0.12, espesor - 0.1, m.hormigonMuro, 0, (h - 0.12) / 2, 0));
  const n = Math.max(1, Math.round(largo / 4));
  for (let i = 0; i <= n; i++) {
    const x = THREE.MathUtils.clamp(-largo / 2 + (i / n) * largo, -largo / 2 + 0.22, largo / 2 - 0.22);
    g.add(bisel(0.42, h - 0.12, espesor, m.hormigonMuro, x, (h - 0.12) / 2, 0, 0.02));
  }
  g.add(bisel(largo, 0.14, espesor + 0.08, m.hormigon, 0, h - 0.07, 0, 0.02));
  return g;
}

// Andén: cuerpo de hormigón, solera de borde biselada y franja amarilla de seguridad.
export function anden(w, h, d, bordeX = 1) {
  const m = materialesMapa();
  const g = new THREE.Group();
  g.add(cajaG(w - 0.04, h - 0.12, d - 0.04, m.hormigon, 0, (h - 0.12) / 2, 0));
  g.add(cajaG(w - 0.3, 0.12, d - 0.3, m.hormigon, 0, h - 0.06, 0));
  for (const s of [-1, 1]) {
    g.add(bisel(0.3, 0.14, d, m.hormigon, s * (w / 2 - 0.15), h - 0.07, 0, 0.025));
    g.add(bisel(w - 0.6, 0.14, 0.3, m.hormigon, 0, h - 0.07, s * (d / 2 - 0.15), 0.025));
  }
  const franja = new THREE.Mesh(new THREE.PlaneGeometry(0.12, d - 0.6).rotateX(-Math.PI / 2), m.aceroAmarillo);
  franja.position.set(bordeX * (w / 2 - 0.45), h + 0.004, 0);
  g.add(franja);
  g.add(sombraContacto(w, d, 0.012, 0.4));
  return g;
}

// Entrepiso de bodega: losa de hormigón sobre vigas de acero, con viga de borde y pies derechos en las esquinas (junto a los muros).
export function entrepiso(w, h, d) {
  const m = materialesMapa();
  const g = new THREE.Group();
  g.add(bisel(w, h, d, m.hormigon, 0, h / 2, 0, 0.015));
  g.add(bisel(w, 0.26, 0.14, m.aceroGris, 0, -0.13, d / 2 - 0.07, 0.006)); // viga de borde
  for (let x = -w / 2 + 1; x < w / 2 - 0.5; x += 1.6) g.add(cajaG(0.1, 0.2, d - 0.2, m.aceroOscuro, x, -0.1, 0));
  for (const s of [-1, 1]) g.add(bisel(0.16, 3, 0.16, m.aceroGris, s * (w / 2 - 0.1), -1.5 - 0.0, d / 2 - 0.1, 0.006));
  return g;
}

// Peldaño de escalera interior: huella de plancha estriada sobre un macizo de hormigón.
export function peldanoBodega(w, h, d) {
  const m = materialesMapa();
  const g = new THREE.Group();
  g.add(cajaG(w, h - 0.02, d, m.hormigon, 0, (h - 0.02) / 2, 0));
  g.add(bisel(w, 0.025, d + 0.02, m.aceroOscuro, 0, h - 0.0125, 0, 0.004));
  return g;
}

export function peldano(w, h, d) {
  const m = materialesMapa();
  const g = new THREE.Group();
  g.add(bisel(w, h, d, m.hormigon, 0, h / 2, 0, 0.02));
  return g;
}

// ------------------------------------------------------------------ vía
export function via(largo) {
  const m = materialesMapa();
  const g = new THREE.Group();
  g.add(bisel(2.8, 0.1, largo, m.grava, 0, 0.0, 0, 0.04));
  const s = new THREE.Shape();
  const P = [[-0.07, 0], [0.07, 0], [0.07, 0.015], [0.012, 0.03], [0.012, 0.1], [0.035, 0.11], [0.035, 0.15], [-0.035, 0.15], [-0.035, 0.11], [-0.012, 0.1], [-0.012, 0.03], [-0.07, 0.015]];
  s.moveTo(...P[0]); for (const p of P.slice(1)) s.lineTo(...p); s.closePath();
  for (const x of [-0.72, 0.72]) {
    const geo = new THREE.ExtrudeGeometry(s, { depth: largo, bevelEnabled: false });
    geo.translate(0, 0, -largo / 2);
    g.add(malla(geo, m.riel, x, 0.13, 0));
  }
  for (let z = -largo / 2 + 0.35; z < largo / 2; z += 0.65) {
    g.add(bisel(2.3, 0.1, 0.24, m.durmiente, 0, 0.09, z, 0.015));
    for (const x of [-0.72, 0.72]) g.add(cajaG(0.2, 0.02, 0.17, m.aceroOscuro, x, 0.14, z));
  }
  return g;
}
