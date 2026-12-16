import { saltoDeMuestra } from './render/locomocion.js';
// Visor de personajes por equipo.
import * as THREE from 'three';
import { Personaje, PERFILES } from './render/personaje.js';
import { BrazosPrimeraPersona } from './render/brazos.js';
import { cajasDeImpacto } from '../../shared/impactos.js';
import { JUGADOR, ARMA, ARMAS, danoPorZona } from '../../shared/constantes.js';
import { enviarCaptura } from './captura.js';
import { entornoCielo } from './render/iluminacion.js';
import { cargarModelos } from './render/modelos.js';

const params = new URLSearchParams(location.search);
const militares = params.get('equipo') === 'militares';
const equipo = militares ? ['andes','condor'] : ['vega','risco'];
const selector = document.querySelector('#equipo');
selector.value = militares ? 'militares' : 'terroristas';
selector.onchange = () => {
  const url = new URL(location.href);
  url.searchParams.set('equipo', selector.value);
  url.searchParams.set('anim', anim);
  location.href = url.href;
};
equipo.forEach((id,i) => { document.querySelector('#encuadre').options[i+1].text = PERFILES[id].nombre; });
await cargarModelos({ personajes: equipo, mapa: null });
const lienzo = document.getElementById('lienzo');
const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, navigator.hardwareConcurrency <= 4 ? 1 : 1.5));
renderer.shadowMap.enabled = true;
renderer.autoClear = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;

const escena = new THREE.Scene();
escena.background = new THREE.Color(0x555860);
escena.fog = new THREE.Fog(0x555860, 8, 18);
escena.environment = entornoCielo(renderer);
escena.environmentIntensity = 0.5;
const camara = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
camara.position.set(0, 1.25, 5.4);
camara.lookAt(0, 0.95, 0);
escena.add(new THREE.HemisphereLight(0xe1efff, 0xc6b3a7, 1.72));
const sol = new THREE.DirectionalLight(0xffe1bb, 2.75);
sol.position.set(2, 4, 3);
sol.castShadow = true;
sol.shadow.mapSize.set(1024, 1024);
Object.assign(sol.shadow.camera, { left: -3, right: 3, top: 3, bottom: -1 });
escena.add(sol);
const contorno = new THREE.DirectionalLight(0xffdeb0, 3.15);
contorno.position.set(-3, 2, -2);
escena.add(contorno);
sol.shadow.normalBias = .008;
sol.shadow.bias = -.00025;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const piso = new THREE.Mesh(new THREE.CircleGeometry(3.5, 24), new THREE.MeshLambertMaterial({ color: 0x686564 }));
piso.rotation.x = -Math.PI / 2;
piso.receiveShadow = true;
escena.add(piso);

const personajes = equipo.map((id, i) => {
  const p = new Personaje(id);
  p.grupo.position.x = i === 0 ? -0.55 : 0.55;
  escena.add(p.grupo);
  const zonas = new THREE.Group();
  escena.add(zonas);
  return { p, zonas };
});

const brazos = equipo.map((id) => new BrazosPrimeraPersona(id));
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
  ['presentacion', 'Presentación'], ['reposo', 'Reposo'], ['caminar', 'Caminar'], ['correr', 'Correr'], ['arrastre', 'Arrastre'], ['barrida', 'Barrida con X'], ['circuito', 'Secuencia completa'], ['lateral', 'Paso lateral'], ['agachado', 'Agachado'],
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
  if (anim === 'presentacion' && id !== anim) {
    for (const { p } of personajes) {
      for (const l of ['izq','der']) {
        const m = p.manos[l];
        m.pose(l === 'der' ? 'empunadura' : 'guardamanos');
        if (p.agarreMano[l]) m.aplicar(p.agarreMano[l].pose);
        m.grupo.rotation.set(0, l === 'der' ? Math.PI/2 : -.5, 0);
      }
    }
  }
  anim = id; tAnim = 0;
  cont.querySelectorAll('button').forEach((b) => b.classList.toggle('activo', b.dataset.anim === id));
  for (const { p } of personajes) { p.revivir(); if (id === 'recargar') p.recargar(perfilArma.tiempoRecarga); if (id === 'muerte') { p.actualizar(0, { enSuelo:true }); p.morir(); } }
  for (const b of brazos) if (id === 'recargar') b.recargar(perfilArma.tiempoRecarga);
}
elegir(ANIMS.some(([id]) => id === params.get('anim')) ? params.get('anim') : 'presentacion');

const chkZonas = document.getElementById('zonas'), chkGirar = document.getElementById('girar'), chkFP = document.getElementById('fp');
const matZona = { cabeza: 0xff4040, torso: 0xffb020, brazos: 0x40c0ff, piernas: 0x60ff60 };

let giro = Math.PI; // los modelos miran hacia -z: así quedan de frente a la cámara
document.querySelector('#angulo').onchange = (e) => { chkGirar.checked = false; giro = Math.PI + Number(e.target.value); };
const velocidad = document.querySelector('#ritmo');
if (['correr','barrida','arrastre','circuito','muerte'].includes(anim)) {
  document.querySelector('#angulo').value = String(Math.PI / 2);
  giro = Math.PI * 1.5;
}
const chkApuntar = document.querySelector('#apuntar-inspeccion');
let ultimo = performance.now();
function cuadro(ahora) {
  const dt = Math.min(0.10, (ahora - ultimo) / 1000) * Number(velocidad.value);
  ultimo = ahora;
  tAnim += dt;
  if (chkGirar.checked) giro += dt * 0.5;
  const e = { adelante: 0, derecha: 0, agachado: false, enSuelo: true, pitch: 0 };
  if (anim === 'caminar') e.adelante = 2.6;
  if (anim === 'correr') e.adelante = JUGADOR.velocidadCorrer;
  if (anim === 'arrastre') { e.tendido = true; e.adelante = JUGADOR.velocidadTendido; }
  if (anim === 'barrida' || anim === 'circuito') {
    const circuito = anim === 'circuito';
    const t = tAnim % (circuito ? 8 : 3.1);
    const desde = t - (circuito ? 2.1 : 1.1);
    e.adelante = JUGADOR.velocidadCorrer;
    if (desde >= 0 && desde < JUGADOR.duracionBarrida) {
      e.agachado = true;
      e.barrida = JUGADOR.duracionBarrida - desde;
      e.adelante *= JUGADOR.impulsoBarrida * Math.exp(-JUGADOR.friccionBarrida * desde);
    } else if (circuito && t >= 3.45) {
      e.tendido = t > 4 && t < 7.44;
      e.adelante = t > 4.38 && t < 6.92 ? JUGADOR.velocidadTendido : 0;
    }
  }
  if (anim === 'lateral') e.derecha = 2.6;
  if (anim === 'agachado') e.agachado = true;
  if (anim === 'agachadoCaminar') { e.agachado = true; e.adelante = 2.0; }
  const {altura,flexion} = saltoDeMuestra(anim === 'saltar' ? tAnim : 0);
  e.enSuelo = altura === 0;
  e.flexion = flexion;
  if (anim === 'disparar') {
    tDisparo -= dt;
    if (tDisparo <= 0) { tDisparo = (tAnim % 2) < 1 ? perfilArma.intervalo : 0.6; for (const { p } of personajes) p.disparar(); for (const b of brazos) b.disparar(); }
  }
  if (anim === 'recargar' && tAnim > perfilArma.tiempoRecarga + 0.8) elegir('recargar');
  if (anim === 'muerte' && tAnim > 2.5) elegir('muerte');

  for (const { p, zonas } of personajes) {
    const perfil = Math.abs(Math.sin(giro));
    const ancho = 1.10 + perfil * (['arrastre','circuito','muerte'].includes(anim) ? 1.68 : .88);
    p.grupo.position.x = (p === personajes[0].p ? -1 : 1) * (encuadre === 'ambos' ? ancho/2 : .55);
    const individual = encuadre === 'vega' || encuadre === 'risco';
    p.grupo.visible = !individual || (encuadre === 'vega') === (p === personajes[0].p);
    p.grupo.rotation.y = giro;
    p.grupo.position.y = altura;
    p.actualizar(dt, e);
    if (anim === 'presentacion') p.presentar();
    zonas.clear();
    zonas.visible = p.grupo.visible && chkZonas.checked;
    if (chkZonas.checked) {
      for (const b of cajasDeImpacto({ x: p.grupo.position.x, y: altura, z: 0, yaw: giro, tendido: e.tendido, agachado: e.agachado })) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(b.hw * 2, b.y1 - b.y0, b.hd * 2), new THREE.MeshBasicMaterial({ color: matZona[b.zona], wireframe: true }));
        m.position.set(b.cx, (b.y0 + b.y1) / 2, b.cz);
        m.rotation.y = b.rot;
        zonas.add(m);
      }
    }
  }

  const w = lienzo.clientWidth, h = lienzo.clientHeight;
  if (lienzo.width !== Math.floor(w * renderer.getPixelRatio()) || lienzo.height !== Math.floor(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
  renderer.setViewport(0, 0, w, h);
  renderer.setScissorTest(false);
  renderer.clear();
  camara.aspect = w / h;
  if (encuadre !== 'cara') {
    const ambos = encuadre === 'ambos';
    const modelo = personajes[encuadre === 'risco' ? 1 : 0].p;
    const centro = ambos ? 0 : modelo.grupo.position.x;
    const caida = modelo.muerto ? THREE.MathUtils.smoothstep(modelo.tMuerte, .16, .81) : 0;
    const alturaVista = .94 - .53 * modelo.tendidoSuave - .18 * modelo.marcha.barrida - .5 * caida;
    const margen = .83 + .56 * Math.abs(Math.sin(giro));
    const ancho = (ambos ? Math.abs(modelo.grupo.position.x) : 0) + margen;
    const distancia = Math.max(3.92 - modelo.tendidoSuave * 1.4, ancho / (.27 * camara.aspect));
    camara.position.set(centro, alturaVista + .5 + caida * 1.6, distancia);
    camara.lookAt(centro, alturaVista, 0);
  }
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
      b.actualizar(dt, { arma: perfilArma.id, velocidad: e.adelante + e.derecha, barrida: e.barrida, tendido: e.tendido, apuntando: chkApuntar.checked, agachado: e.agachado, enSuelo: e.enSuelo, aspecto: vw / vh });
      renderer.render(b.escena, b.camara);
    });
    renderer.setClearColor(0x000000);
  }
  requestAnimationFrame(cuadro);
}
requestAnimationFrame(cuadro);

// ----------------------------------------------------------------- textos de las fichas
const textos = {
  andes: { resumen: 'Uniforme azul pizarra, chaleco grafito, casco con gafas y rodilleras.', silueta: 'Casco redondeado, hombros anchos y mangas largas.' },
  condor: { resumen: 'Boina azul, pelo recogido y auricular con micrófono.', silueta: 'Boina inclinada y uniforme con mangas recogidas.' },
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
document.getElementById('textos').innerHTML = equipo.map(id => PERFILES[id]).map((p) => `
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
    const i = equipo.indexOf(id);
    if (i < 0) throw new Error('Elige el equipo correspondiente.');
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
    renderer.setPixelRatio(Math.min(devicePixelRatio, navigator.hardwareConcurrency <= 4 ? 1 : 1.5));
    return r;
  } };

// Encuadres de cámara para revisar detalles.
const ENCUADRES = {
  ambos: { pos: [0, 1.25, 5.4], mira: [0, 0.95, 0] },
  vega: { pos: [-0.55, 1.15, 3.8], mira: [-0.55, 0.92, 0] },
  risco: { pos: [0.55, 1.15, 3.8], mira: [0.55, 0.92, 0] },
  cara: { pos: [0, 1.62, 2.12], mira: [0, 1.6, 0] },
};
let encuadre = 'ambos';
document.getElementById('encuadre').onchange = (ev) => {
  encuadre = ev.target.value;
  const e = ENCUADRES[ev.target.value];
  camara.position.set(...e.pos);
  camara.lookAt(...e.mira);
};
