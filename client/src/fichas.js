// Visor de fichas: Vega y Risco lado a lado, animaciones, zonas de impacto y brazos en primera persona.
import * as THREE from 'three';
import { Personaje, PERFILES } from './render/personaje.js';
import { BrazosPrimeraPersona } from './render/brazos.js';
import { cajasDeImpacto } from '../../shared/impactos.js';
import { JUGADOR, ARMA, ARMAS, danoPorZona } from '../../shared/constantes.js';
import { enviarCaptura } from './captura.js';
import { entornoCielo } from './render/iluminacion.js';
import { cargarModelos } from './render/modelos.js';

await cargarModelos();
const lienzo = document.getElementById('lienzo');
const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.autoClear = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;

const escena = new THREE.Scene();
escena.background = new THREE.Color(0x5b4a3c);
escena.fog = new THREE.Fog(0x5b4a3c, 8, 18);
escena.environment = entornoCielo(renderer);
escena.environmentIntensity = 0.5;
const camara = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
camara.position.set(0, 1.25, 5.4);
camara.lookAt(0, 0.95, 0);
escena.add(new THREE.HemisphereLight(0xffe6c8, 0x4a3a2c, 1.4));
const sol = new THREE.DirectionalLight(0xffd2a0, 2.2);
sol.position.set(2, 4, 3);
sol.castShadow = true;
sol.shadow.mapSize.set(1024, 1024);
Object.assign(sol.shadow.camera, { left: -3, right: 3, top: 3, bottom: -1 });
escena.add(sol);
const piso = new THREE.Mesh(new THREE.CircleGeometry(3.5, 24), new THREE.MeshLambertMaterial({ color: 0x7a6650 }));
piso.rotation.x = -Math.PI / 2;
piso.receiveShadow = true;
escena.add(piso);

const personajes = ['vega', 'risco'].map((id, i) => {
  const p = new Personaje(id);
  p.grupo.position.x = i === 0 ? -0.75 : 0.75;
  escena.add(p.grupo);
  const zonas = new THREE.Group();
  escena.add(zonas);
  return { p, zonas };
});

const brazos = ['vega', 'risco'].map((id) => new BrazosPrimeraPersona(id));
let perfilArma = ARMA;
const armasInspeccion = document.querySelector('#arma-inspeccion');
for (const arma of Object.values(ARMAS)) armasInspeccion.add(new Option(arma.nombre, arma.id));
armasInspeccion.onchange = () => {
  perfilArma = ARMAS[armasInspeccion.value];
  for (const [i, ficha] of personajes.entries()) {
    const id = ficha.p.id, posicion = ficha.p.grupo.position.clone();
    escena.remove(ficha.p.grupo);
    ficha.p = new Personaje(id, { arma: perfilArma.id });
    ficha.p.grupo.position.copy(posicion);
    escena.add(ficha.p.grupo);
    brazos[i] = new BrazosPrimeraPersona(id, perfilArma.id);
  }
  elegir(anim);
};
const fondoFP = new THREE.Scene();
fondoFP.background = new THREE.Color(0x8a7a64);

const ANIMS = [
  ['reposo', 'Reposo'], ['caminar', 'Caminar'], ['correr', 'Correr'], ['lateral', 'Paso lateral'], ['agachado', 'Agachado'],
  ['agachadoCaminar', 'Agachado caminando'], ['saltar', 'Salto'], ['disparar', 'Disparar'], ['recargar', 'Recargar'], ['muerte', 'Muerte'],
];
let anim = 'reposo', tAnim = 0, tDisparo = 0;
const cont = document.getElementById('animaciones');
for (const [id, texto] of ANIMS) {
  const b = document.createElement('button');
  b.textContent = texto;
  b.dataset.anim = id;
  b.onclick = () => elegir(id);
  cont.appendChild(b);
}
function elegir(id) {
  anim = id; tAnim = 0;
  cont.querySelectorAll('button').forEach((b) => b.classList.toggle('activo', b.dataset.anim === id));
  for (const { p } of personajes) { p.revivir(); if (id === 'recargar') p.recargar(perfilArma.tiempoRecarga); if (id === 'muerte') p.morir(); }
  for (const b of brazos) if (id === 'recargar') b.recargar(perfilArma.tiempoRecarga);
}
elegir('reposo');

const chkZonas = document.getElementById('zonas'), chkGirar = document.getElementById('girar'), chkFP = document.getElementById('fp');
const matZona = { cabeza: 0xff4040, torso: 0xffb020, brazos: 0x40c0ff, piernas: 0x60ff60 };

let giro = Math.PI; // los modelos miran hacia -z: así quedan de frente a la cámara
document.querySelector('#angulo').onchange = (e) => { chkGirar.checked = false; giro = Math.PI + Number(e.target.value); };
const chkApuntar = document.querySelector('#apuntar-inspeccion');
let ultimo = performance.now();
function cuadro(ahora) {
  const dt = Math.min(0.05, (ahora - ultimo) / 1000);
  ultimo = ahora;
  tAnim += dt;
  if (chkGirar.checked) giro += dt * 0.5;
  const e = { adelante: 0, derecha: 0, agachado: false, enSuelo: true, pitch: 0 };
  if (anim === 'caminar') e.adelante = 2.6;
  if (anim === 'correr') e.adelante = 5.2;
  if (anim === 'lateral') e.derecha = 2.6;
  if (anim === 'agachado') e.agachado = true;
  if (anim === 'agachadoCaminar') { e.agachado = true; e.adelante = 2.0; }
  if (anim === 'saltar') e.enSuelo = Math.sin(tAnim * 3) < 0;
  if (anim === 'disparar') {
    tDisparo -= dt;
    if (tDisparo <= 0) { tDisparo = (tAnim % 2) < 1 ? perfilArma.intervalo : 0.6; for (const { p } of personajes) p.disparar(); for (const b of brazos) b.disparar(); }
  }
  if (anim === 'recargar' && tAnim > perfilArma.tiempoRecarga + 0.8) elegir('recargar');
  if (anim === 'muerte' && tAnim > 2.5) elegir('muerte');

  for (const { p, zonas } of personajes) {
    p.grupo.rotation.y = giro;
    p.actualizar(dt, e);
    zonas.clear();
    zonas.visible = chkZonas.checked;
    if (chkZonas.checked) {
      for (const b of cajasDeImpacto({ x: p.grupo.position.x, y: 0, z: 0, yaw: giro, agachado: e.agachado })) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(b.hw * 2, b.y1 - b.y0, b.hd * 2), new THREE.MeshBasicMaterial({ color: matZona[b.zona], wireframe: true }));
        m.position.set(b.cx, (b.y0 + b.y1) / 2, b.cz);
        m.rotation.y = b.rot;
        zonas.add(m);
      }
    }
  }

  const w = lienzo.clientWidth, h = lienzo.clientHeight;
  if (lienzo.width !== Math.floor(w * renderer.getPixelRatio())) renderer.setSize(w, h, false);
  renderer.setViewport(0, 0, w, h);
  renderer.setScissorTest(false);
  renderer.clear();
  camara.aspect = w / h;
  camara.updateProjectionMatrix();
  renderer.render(escena, camara);

  if (chkFP.checked) {
    renderer.setScissorTest(true);
    const vw = Math.floor(w / 2) - 12, vh = Math.floor(vw * 0.56);
    brazos.forEach((b, i) => {
      const x = 8 + i * (vw + 8), y = 8;
      renderer.setViewport(x, y, vw, vh);
      renderer.setScissor(x, y, vw, vh);
      renderer.setClearColor(0x8a7a64);
      renderer.clear();
      b.actualizar(dt, { arma: perfilArma.id, velocidad: e.adelante + e.derecha, apuntando: chkApuntar.checked, agachado: e.agachado, enSuelo: e.enSuelo, aspecto: vw / vh });
      renderer.render(b.escena, b.camara);
    });
    renderer.setClearColor(0x000000);
  }
  requestAnimationFrame(cuadro);
}
requestAnimationFrame(cuadro);

// ----------------------------------------------------------------- textos de las fichas
const textos = {
  vega: {
    resumen: 'Combatiente de una facción ficticia. Tiene la cabeza rapada y cicatrices en la sien, el pómulo y el brazo. Viste camiseta oscura, chaleco de lona, pantalón cargo y botas con cordones.',
    silueta: 'Hombros anchos, brazos descubiertos y chaleco marrón abierto.',
  },
  risco: {
    resumen: 'Integrante de una facción ficticia. Viste chaqueta de lona marrón, camisa clara y pantalón cargo caqui. El pañuelo ocre cubre nariz y boca, con la punta sobre el pecho.',
    silueta: 'Pañuelo ocre y chaqueta abierta: lectura rápida de "civil armado" a distancia. Colores cálidos y tierra.',
  },
};
const zonasTexto = ['cabeza', 'torso', 'brazos', 'piernas'].map((z) => `${z[0].toUpperCase() + z.slice(1)} ${danoPorZona(z)}`).join(' · ');
document.getElementById('textos').innerHTML = Object.values(PERFILES).map((p) => `
  <article class="ficha">
    <h2>${p.nombre}</h2>
    <p class="rol">${p.rol}</p>
    <p>${textos[p.id].resumen}</p>
    <p><b>Silueta:</b> ${textos[p.id].silueta}</p>
    <div class="paleta">${Object.entries(p.paleta).map(([n, c]) => `<span title="${n}"><i style="background:${c}"></i>${n}<small>${c}</small></span>`).join('')}</div>
  </article>`).join('') + `
  <article class="ficha comun">
    <h2>Valores comunes (idénticos para ambos)</h2>
    <table>
      <tr><td>Altura de pie</td><td>${JUGADOR.alturaDePie.toFixed(2).replace('.', ',')} m</td></tr>
      <tr><td>Altura de cámara</td><td>${JUGADOR.ojosDePie.toFixed(2).replace('.', ',')} m de pie · ${JUGADOR.ojosAgachado.toFixed(2).replace('.', ',')} m agachado</td></tr>
      <tr><td>Salud</td><td>${JUGADOR.saludMaxima}</td></tr>
      <tr><td>Velocidad</td><td>${JUGADOR.velocidadCorrer} m/s corriendo · ${JUGADOR.velocidadCaminar} caminando · ${JUGADOR.velocidadAgachado} agachado</td></tr>
      <tr><td>Radio de colisión</td><td>${JUGADOR.radio} m</td></tr>
      <tr><td>Arma inicial</td><td>${ARMA.nombre}: ${ARMA.cargador} + ${ARMA.reserva} balas, recarga ${String(ARMA.tiempoRecarga).replace('.', ',')} s</td></tr>
      <tr><td>Daño por zona</td><td>${zonasTexto}</td></tr>
    </table>
  </article>`;
window.__fichas = { personajes, brazos, THREE, camara, renderer, escena, elegir,
  // Captura de cuerpo completo: un personaje centrado, de frente o girado.
  // Primer plano del rostro (cámara a la altura de los ojos).
  async capturarCara(nombre, id, giroExtra = 0, tam = [800, 800]) {
    return this.capturar(nombre, id, giroExtra, tam, { pos: [0, 1.67, 0.85], mira: [0, 1.655, 0], fov: 22 });
  },
  async capturar(nombre, id, giroExtra = 0, tam = [900, 1200], cam = null) {
    const i = id === 'vega' ? 0 : 1;
    const p = personajes[i].p, otro = personajes[1 - i].p;
    otro.grupo.visible = false;
    const xPrev = p.grupo.position.x;
    p.grupo.position.x = 0;
    p.grupo.rotation.y = Math.PI + giroExtra;
    if (anim === 'reposo') for (let k = 0; k < 5; k++) p.actualizar(0.016, { adelante: 0, derecha: 0, agachado: false, enSuelo: true, pitch: 0 });
    if (cam) { camara.position.set(...cam.pos); camara.fov = cam.fov; camara.lookAt(...cam.mira); }
    else { camara.position.set(0, 1.0, 4.6); camara.fov = 30; camara.lookAt(0, 0.92, 0); }
    camara.aspect = tam[0] / tam[1]; camara.updateProjectionMatrix();
    renderer.setPixelRatio(1); renderer.setSize(tam[0], tam[1], false);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, tam[0], tam[1]); renderer.clear();
    renderer.render(escena, camara);
    const r = await enviarCaptura(lienzo, nombre);
    otro.grupo.visible = true; p.grupo.position.x = xPrev; camara.fov = 32;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    return r;
  } };

// Encuadres de cámara para revisar detalles.
const ENCUADRES = {
  ambos: { pos: [0, 1.25, 5.4], mira: [0, 0.95, 0] },
  vega: { pos: [-0.75, 1.15, 3.8], mira: [-0.75, 0.92, 0] },
  risco: { pos: [0.75, 1.15, 3.8], mira: [0.75, 0.92, 0] },
  cara: { pos: [0, 1.62, 1.6], mira: [0, 1.6, 0] },
};
document.getElementById('encuadre').onchange = (ev) => {
  const e = ENCUADRES[ev.target.value];
  camara.position.set(...e.pos);
  camara.lookAt(...e.mira);
};
