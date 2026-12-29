import { Vida } from './render/vida.js';
import { detalleActor } from './render/detalle.js';
import { registrarCuadro } from './archivo.js';
import { Sangre } from './render/sangre.js';
import { ajustarTexturas, liberarEscenas } from './render/memoria.js';
import { prepararRepeticion, cuadroRepeticion } from './camaraMuerte.js';
import { rivalPractica } from './perfiles.js';
import { teclaDe } from './entrada/teclado.js';
// Prototipo jugable (entrega 1): recorrido del Patio Ferroviario con rival de práctica, rondas locales y medición.
// La lógica de movimiento e impactos viene de /shared: la misma que usará el servidor autoritativo en la entrega 2.
import * as THREE from 'three';
import { JUGADOR, DUELO, TEXTO_META, CUCHILLO, armaPorId, rayosDeDisparo } from '../../shared/constantes.js';
import { danoCaida, tocaJugador, pasoFisico, seguirSuelo, alturaOjos, puntoOjos } from '../../shared/fisica.js';
import { balaCerca } from './balaCerca.js';
import { crearJugadorSim, dispersion, pasoArma, puedeApuntar, factorMovimiento, frenarPorImpacto } from '../../shared/jugador.js';
import { resolverAtaque, direccionDisparo, rayoContraJugador } from '../../shared/impactos.js';
import { aLocal, hayLineaDeVision, rayoMundo } from '../../shared/geometria.js';
import { zonaEn, zonaRuidosa } from '../../shared/mapas/construir.js';
import { ECONOMIA, CHALECO, ARTICULOS, comprar, motivoRechazo, pagarRonda, premiarBaja, danoConChaleco, enTiempoDeCompra, TEXTO_RECHAZO } from '../../shared/economia.js';
import { CUENTA_OBJETO, GRANADAS, TIPOS_GRANADA, sinGranadas, crearGranada, pasoGranada, crearNube, pasoNube, cegueraDe, ocultaHumo } from '../../shared/granadas.js';
import { EfectosGranadas } from './render/granadas.js';
import { construirRejilla, buscarRuta, puntoEnRuta } from '../../shared/nav.js';
import { clonarMundo, reiniciarDinamicos, danarCajas, alternarPuerta, puertaCerca } from '../../shared/dinamicos.js';
import { huellaToca } from '../../shared/geometria.js';
import { danoPorZona } from '../../shared/constantes.js';
import { puntoBomba } from '../../shared/mapas/construir.js';
import { nuevoRetroceso, aplicarDisparo, pasoRetroceso, sacudidaCamara, perfilRetroceso } from '../../shared/retroceso.js';
import { construirEscenario } from './render/escenario.js';
import { Personaje } from './render/personaje.js';
import { BrazosPrimeraPersona } from './render/brazos.js';
import { texturaPolvo, texturaAgujero, texturaDestello } from './render/texturas.js';
import { ALCANCE } from './audio.js';
import { Particulas, superficieDe } from './render/particulas.js';
import { enviarCaptura } from './captura.js';
import { fijarCalidad, calidadActual } from './render/materiales.js';
import { CALIDADES, nivelGrafico, escalaGrafica, posicionSuave, poseSuave, limitarCuadros, topeFps, crearFluidez, hzDePantalla } from './calidades.js';
import './render/luces.js'; // antes de compilar materiales
import { Linternas } from './render/linterna.js';
import { ESCENARIOS_BOT } from '../../shared/academia.js';
import { entornoCielo } from './render/iluminacion.js';
import { aplicarHora, Clima, climaDeMapa } from './render/ambiente.js';
import { fijarLuzBorde } from './render/sombreado.js';
import { FuegosArtificiales } from './render/fuegos.js';
import { eventoVigente } from './evento.js';
import { MarcasLibre } from './render/marcasLibre.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { crearResplandor } from './render/resplandor.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
const brilloDe = (opciones) => Math.min(1.5, Math.max(0.7, Number(opciones?.brillo) || 1));

const PASO = 1 / 60;
const RESOLUCIONES = [1, .85, .7, .5]; // las que se eligen a mano; cualquier otro valor es «automática»
const CLAVE_ESCALA = 'domo.escalaFluida.v1.';
const f1 = (n) => n.toFixed(1).replace('.', ',');
const PERFILES_RIVAL = {
  inicial: { reaccion: .56, giro: 3.0, error: .054, intervalo: .62, alcance: 29 },
  intermedio: { reaccion: .33, giro: 4.5, error: .032, intervalo: .52, alcance: 36 },
  avanzado: { reaccion: .20, giro: 5.8, error: .016, intervalo: .43, alcance: 44 },
};
const giroCorto = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const acercar = (a, b, paso) => a + Math.max(-paso, Math.min(paso, b - a));
const sumar = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
const _arriba = new THREE.Vector3(0, 1, 0);
// Trazadora visual (no cambia el tiro, que es instantáneo): metros sin dibujar junto al arma, velocidad, largo, grosor y opacidad.
// angulo: grosor mínimo en pantalla (radianes de la vista), para que de lejos no quede bajo un píxel.
const TRAZADORA = { inicio: 1.2, velocidad: 320, trazo: 5, radio: 0.011, angulo: 0.0032, opacidad: 0.85, geo: null };
// Trazo afinado hacia atrás: punta casi blanca y cola anaranjada que se vuelve transparente. Mezcla normal (no aditiva)
// para que se vea también contra el cielo claro de día.
function geometriaTrazadora() {
  const g = new THREE.CylinderGeometry(1, 0.35, 1, 6, 1, true);
  const pos = g.attributes.position, col = [];
  for (let i = 0; i < pos.count; i++) { const k = pos.getY(i) + 0.5; col.push(1, 0.6 + 0.3 * k, 0.2 + 0.4 * k, 0.15 + 0.85 * k); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  return g;
}


// Para la caída: por dónde venía la bala que mató y con cuánta fuerza.
const FUERZA_BALA = { sniper: 1.7, escopeta: 1.6, ak47: 1.15, pistola: .8, subfusil: .8, cuchillo: .5 };
export function golpeDeMuerte({ autor, victima, zona, arma, causa }) {
  if (!autor || !victima || causa === 'caida') return null;
  return { dir: [victima.x - autor.x, (victima.y ?? 0) - (autor.y ?? 0), victima.z - autor.z], zona, fuerza: FUERZA_BALA[arma] ?? 1 };
}

export class Juego {
  static hz = 60; // la pantalla más rápida vista hasta ahora en esta sesión
  constructor({ lienzo, hud, audio, entrada, opciones, movil, alTerminarDuelo }) {
    Object.assign(this, { lienzo, hud, audio, entrada, opciones, movil, alTerminarDuelo });
    // Calidad: en celular se bajan texturas, reflejos, sombras y la oclusión ambiental, nunca las siluetas.
    this.movilCreado = movil;
    const perfilInicial = CALIDADES[nivelGrafico(opciones.calidad, movil)];
    this.renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: perfilInicial !== CALIDADES.lite,
      powerPreference: perfilInicial.fps ? 'low-power' : 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.62 * brilloDe(opciones);
    this.sombras = true;
    this.renderer.shadowMap.enabled = this.sombras;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.camara = new THREE.PerspectiveCamera(opciones.fov, 1, 0.05, 900);
    this.camara.rotation.order = 'YXZ';
    this.camaraPlano = new THREE.OrthographicCamera(-30, 30, 42, -42, 1, 200);
    this.corriendo = false;
    window.__dommo = this;
  }

  iniciar({ mapa, personaje, personajeRival, lado, rival, arma, armaRival, situacion, tutorial = false, hora = 'dia', clima = null }) {
    this.clima?.quitar();
    this.clima = null;
    this.fuegos?.quitar();
    this.fuegos = null;
    this.tutorial = tutorial ? { paso: 0, recorrido: 0, ultimo: null } : null;
    const calidad = nivelGrafico(this.opciones.calidad, this.movil);
    this.omitirOclusion = false;
    fijarCalidad(calidad);
    this.calidad = calidadActual();
    this.nivel = nivelGrafico(this.opciones.calidad, this.movil);
    const sombrasPrevias = this.renderer.shadowMap.enabled;
    this.sombras = this.calidad.sombras > 0;
    this.renderer.shadowMap.enabled = this.sombras;
    if (sombrasPrevias !== this.sombras) this.renderer.shadowMap.needsUpdate = true;
    this.aplicarImagen();
    this.composer?.passes.forEach((pass) => pass.dispose());
    this.composer?.dispose();
    mapa = clonarMundo(mapa); // copia propia: vidrio, madera destructible y puertas cambian en la partida
    // En los mapas con puertas, el botón táctil "Usar" queda siempre a la vista (tenue lejos de una puerta).
    document.body.classList.toggle('mapa-con-puertas', mapa.cajas.some((b) => b.puerta));
    this.mapa = mapa;
    this.calor = { ruta: [], muertes: [], bajas: [] }; // mapa de calor del duelo (fin de partida)
    this.tCalor = 0;
    this.idPersonaje = personaje;
    this.idRival = personajeRival ?? rivalPractica(personaje);
    this.armaPrincipal = armaPorId(arma).id;
    this.armaRival = armaPorId(armaRival ?? arma).id;
    this.lado = lado;
    this.modoRival = rival;
    // La ayuda de trayectoria solo se muestra en el modo de medición.
    this.libre = rival === 'libre';
    this.marcasLibre?.quitar();
    this.marcasLibre = null;
    this.escenarioBot = ESCENARIOS_BOT[situacion] ?? null;
    this.escenarioBotId = this.escenarioBot ? situacion : null;

    this.escena = new THREE.Scene();
    this.escenario = construirEscenario(mapa, { sombras: this.sombras, ligero: !this.calidad.efectos });
    this.escena.add(this.escenario.grupo);
    this.escena.fog = this.escenario.niebla;
    this.escena.add(this.camara);
    this.escena.environment = this.calidad.reflejos > 0 ? entornoCielo(this.renderer) : null;
    this.escena.environmentIntensity = 0.65 * this.calidad.reflejos;
    // Evento de Año Nuevo: en su mapa es de noche, sin lluvia y con fuegos artificiales (los dos jugadores lo ven igual).
    const evento = eventoVigente();
    if (evento?.mapa === mapa.id && !tutorial) { hora = 'noche'; clima = 'despejado'; }
    // Hora del día y clima (lo mismo para los dos jugadores en línea).
    this.hora = hora;
    fijarLuzBorde(hora);
    aplicarHora(this.escenario, this.escena, mapa, hora, { ligero: !this.calidad.efectos });
    this.tipoClima = clima ?? climaDeMapa(mapa);
    this.vidaBarrio = new Vida(this.escena,mapa,hora,this.opciones.clima === false ? '' : this.tipoClima,this.calidad);
    if (this.opciones.clima !== false) this.clima = new Clima(this.escena, this.tipoClima, { ligero: !this.calidad.efectos || this.movil });
    if (evento?.mapa === mapa.id && !tutorial) {
      const l = mapa.limites;
      this.fuegos = new FuegosArtificiales(this.escena, { ligero: !this.calidad.efectos || this.movil, zona: [l.maxX, l.maxZ], luz: this.escenario.hemi });
    }
    this.composer = null;
    if (this.calidad.oclusion) {
      // Oclusión ambiental (sombras de contacto entre objetos y suelo) solo en PC.
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.escena, this.camara));
      this.composer.addPass(crearResplandor()); // antes de la oclusión: lee la marca de luz del cuadro recién dibujado
      const ao = new GTAOPass(this.escena, this.camara, 512, 512);
      ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.6, thickness: 1.5, scale: 1.1, samples: 12 });
      ao.updatePdMaterial({ radius: 6, rings: 2, samples: 12 });
      ao.blendIntensity = 0.85;
      // Efectos transparentes (polvo, destellos, trazadoras, marcas) no son sólidos: sin esto la oclusión los
      // trataba como cuadrados opacos y dejaba un recuadro oscuro alrededor de cada impacto.
      ao._overrideVisibility = function () {
        this.scene.traverse((o) => {
          const efecto = o.isSprite || (o.material?.transparent && o.material.depthWrite === false);
          if ((o.isPoints || o.isLine || o.isLine2 || efecto) && o.visible) { o.visible = false; this._visibilityCache.push(o); }
        });
      };
      this.composer.addPass(ao);
      this.composer.addPass(new OutputPass());
      this.composer.addPass(new FXAAPass());
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(this.lienzo.clientWidth, this.lienzo.clientHeight);
    }

    this.rejilla = construirRejilla(mapa);
    this.rutasPlano = this.calcularRutas();
    this.escena.add(this.rutasPlano.grupo);
    this.rutasPlano.grupo.visible = false;

    this.brazos = new BrazosPrimeraPersona(personaje, this.armaPrincipal);
    this.brazos.escena.environment = this.escena.environment;
    this.brazos.escena.environmentIntensity = 0.7 * this.calidad.reflejos;
    if (!this.desafio) {
      this.modeloRival = new Personaje(this.idRival, { sombras: this.sombras, arma: this.armaRival });
      this.escena.add(this.modeloRival.grupo);
    }
    this.marcadores = this.crearMarcadoresPlano();
    // Linternas: solo de noche. Las luces ajenas dependen de cuántos rivales hay y de lo que aguanta el equipo.
    this.esNoche = hora === 'noche';
    this.linterna = false;
    document.body.classList.toggle('de-noche', this.esNoche);
    document.body.classList.remove('linterna-encendida');
    this.linternas = this.esNoche ? new Linternas(this.escena, mapa, {
      ajenas: this.desafio ? 0 : Math.min(this.equipos ? 3 : 1, this.calidad.oclusion ? 3 : this.sombras ? 2 : 1),
      sombra: this.sombras ? (this.calidad.oclusion ? 1024 : 512) : 0,
    }) : null;

    this.salpicaduras = null;
    this.efectos = [];
    this.agujeros = [];
    this.trazadoras = [];
    this.cajaPorId = new Map(mapa.cajas.map((b) => [b.id, b]));
    // Chispas, esquirlas y luz del fogonazo (solo con efectos: el perfil mínimo los omite).
    if (this.calidad.efectos !== false) {
      this.chispas = new Particulas(this.escena, { max: 192, tam: 0.09, aditivo: true });
      this.esquirlas = new Particulas(this.escena, { max: 256, tam: 0.06 });
      this.luzBoca = new THREE.PointLight(0xffb36b, 0, 7, 2);
      this.escena.add(this.luzBoca);
    } else {
      this.chispas = this.esquirlas = this.luzBoca = null;
    }
    this.tLuzBoca = 0;
    this.granadasVista = new EfectosGranadas(this.escena, { efectos: this.calidad.efectos !== false, luz: !!this.luzBoca });
    this.granadasSim = [];
    this.nubesSim = [];
    this.idGranada = 0;
    this.puntos = [0, 0];
    this.empates = 0;
    this.ronda = 0;
    this.reiniciarEconomia();
    this.medir = false;
    this.vistaPlano = false;
    this.modeloYo = null;
    this.brazosRepeticion = new Map();
    this.nuevaRonda();
    ajustarTexturas(this.escena, this.calidad);
    ajustarTexturas(this.brazos.escena, this.calidad);

    this.posicionPrevia = null;
    this.acumulado = 0;
    this.ultimo = performance.now();
    this.corriendo = true;
    this.pausado = false;
    const toca = limitarCuadros(topeFps(this.calidad));
    this.prepararFluidez();
    this.prepararEfectos();
    this.ultimo = performance.now();
    const bucle = (t) => {
      if (!this.corriendo) return;
      this.frame = requestAnimationFrame(bucle);
      this.medirPantalla(t);
      // Solo se limita la presentación. Se siguen acumulando pasos fijos a 60 Hz.
      if (!toca(t)) return;
      const dt = Math.max(0, Math.min(0.1, (t - this.ultimo) / 1000));
      this.ultimo = t;
      this.cuidarFluidez(t); // antes de dibujar: cambiar la resolución borra el lienzo
      this.cuadro(dt);
      this.alPresentar?.(t);
    };
    this.frame = requestAnimationFrame(bucle);
  }

  // Resolución automática (ver crearFluidez). Con una resolución elegida a mano, o en los perfiles livianos, no actúa.
  prepararFluidez() {
    this.deltasPantalla = []; this.avisoPantalla = 0;
    let inicial = 1;
    try { inicial = Number(localStorage.getItem(CLAVE_ESCALA + this.nivel)) || 1; } catch { /* opcional */ }
    this.fluidez = this.calidad.fps ? null : crearFluidez({ inicial, hz: Juego.hz });
    this.escalaFluida = this.resolucionAutomatica() ? this.fluidez.escala : 1;
    this.aplicarImagen();
  }

  resolucionAutomatica() { return !!this.fluidez && !RESOLUCIONES.includes(Number(this.opciones.escalaResolucion)); }

  medirPantalla(t) {
    if (!this.deltasPantalla) return;
    if (this.avisoPantalla) this.deltasPantalla.push(t - this.avisoPantalla);
    this.avisoPantalla = t;
    if (this.deltasPantalla.length < 60) return;
    Juego.hz = Math.max(Juego.hz, hzDePantalla(this.deltasPantalla));
    this.fluidez?.pantalla(Juego.hz);
    this.deltasPantalla = [];
  }

  cuidarFluidez(t) {
    if (this.pausado || !this.resolucionAutomatica()) return;
    const escala = this.fluidez.cuadro(t);
    if (escala === this.escalaFluida) return;
    this.escalaFluida = escala;
    this.aplicarImagen();
    try { localStorage.setItem(CLAVE_ESCALA + this.nivel, escala); } catch { /* opcional */ }
  }

  // Captura en el motor desde una posición fija (para comparar antes/después). pose: { x, z, yaw, pitch, agachado }
  async capturar(nombre, pose = null, tam = [1600, 900]) {
    if (pose) { Object.assign(this.yo.estado, pose); this.ojoSuave = (pose.y ?? this.yo.estado.y) + alturaOjos(this.yo.estado); }
    this.brazos.subida = 1; // la pestaña oculta no anima: el arma debe estar ya en posición
    const pr = this.renderer.getPixelRatio();
    this.renderer.setPixelRatio(1);
    this.composer?.setPixelRatio(1);
    this.tamCaptura = tam;
    this.dibujar(0.016);
    const r = await enviarCaptura(this.lienzo, nombre);
    this.tamCaptura = null;
    this.renderer.setPixelRatio(pr);
    this.composer?.setPixelRatio(pr);
    return r;
  }

  liberar() {
    liberarEscenas(this);
    this.audio.fijarInterior?.(0);
  }

  detener() {
    this.audio.ambiente?.(null);
    this.corriendo = false;
    cancelAnimationFrame(this.frame);
    this.renderer.clear();
  }

  // Brillo y resolución elegidos en Configuración → Gráficos; se pueden cambiar con la partida en curso.
  aplicarImagen() {
    this.renderer.toneMappingExposure = 0.62 * brilloDe(this.opciones);
    if (!this.calidad) return;
    const escala = this.resolucionAutomatica() ? this.escalaFluida ?? 1 : RESOLUCIONES.includes(Number(this.opciones.escalaResolucion)) ? Number(this.opciones.escalaResolucion) : 1;
    const proporcion = escalaGrafica(this.calidad, this.lienzo.clientWidth, this.lienzo.clientHeight, devicePixelRatio, escala);
    if (this.renderer.getPixelRatio() === proporcion) return;
    this.renderer.setPixelRatio(proporcion);
    this.composer?.setPixelRatio(proporcion);
  }

  // ------------------------------------------------------------------ rondas
  nuevaRonda() {
    this.posicionPrevia = this.rivalPrevio = null;
    this.reiniciarCamaraMuerte();
    this.ronda++;
    reiniciarDinamicos(this.mapa);
    this.escenario?.reiniciarDinamicos?.();
    const aparicion = this.mapa.apariciones[this.lado];
    const otra = this.mapa.apariciones[this.lado === 'A' ? 'B' : 'A'];
    this.yo = crearJugadorSim(aparicion.x, 0, aparicion.z, aparicion.yaw, this.armaPrincipal);
    this.yo.estado.pitch = 0;
    this.apuntando = false;
    this.retro = nuevoRetroceso();
    this.ojoSuave = JUGADOR.ojosDePie;
    this.rival = {
      ...crearJugadorSim(otra.x, 0, otra.z, otra.yaw, this.armaRival), ruta: null, avance: 0, espera: 1.5, velocidad: 0, pasos: 0,
      sensor: 0, atento: 0, avisoDisparo: 0, tiempoCombate: 0, vio: false, aCobertura: false,
      ultimoCubierto: null, recibioDano: false,
      linterna: this.esNoche && !this.libre && Math.random() < .7, // el bot la lleva prendida en la mayoría de las rondas
    };
    if (this.escenarioBot) {
      for (const [sim, lugar] of [[this.yo, this.escenarioBot.propio], [this.rival, this.escenarioBot.rival]]) {
        const [x, z, yaw] = lugar;
        Object.assign(sim.estado, { x, z, yaw });
      }
      this.rival.espera = 5;
    }
    // El rival de práctica compra chaleco cuando le alcanza (para probar los 4 tiros al cuerpo).
    if (!this.cuentaRival.chaleco && this.cuentaRival.dinero >= CHALECO.precio) comprar(this.cuentaRival, 'chaleco', 'previa', 0);
    this.modeloRival?.revivir();
    if (this.libre) {
      Object.assign(this.rival.estado, { x: 9999, y: -500, z: 9999 });
      if (this.modeloRival) this.modeloRival.grupo.visible = false;
      this.cuenta.granadas = { humo: 1, cegadora: 1 };
      this.marcasLibre ??= this.escena ? new MarcasLibre(this.escena, this.mapa) : null;
    }
    this.brazos.sacar();
    this.tiempo = DUELO.duracionRonda;
    this.bomba = false;
    this.tMuerteSubita = 0;
    this.fase = 'previa';
    this.tFase = 2;
    this.recorrido = { activo: false, t: 0, metros: 0, hitos: [], visto: new Set() };
    this.distPaso = 0;
    this.limpiarGranadas();
    this.avisarLinterna();
    this.hud.centro(`Ronda ${this.ronda}<small>${this.empates ? `Empates seguidos: ${this.empates}` : TEXTO_META}</small>`, 2);
    this.audio.aviso('tic');
  }

  // ------------------------------------------------------------------ economía (chaleco)
  reiniciarEconomia() {
    // En la partida guiada alcanza para el chaleco y el humo (el paso 1 pide comprar los dos).
    const extra = this.tutorial ? ARTICULOS.humo.precio : 0;
    this.cuenta = { dinero: ECONOMIA.inicial + extra, chaleco: false, granadas: sinGranadas() };
    this.cuentaRival = { dinero: ECONOMIA.inicial, chaleco: false, granadas: sinGranadas() };
  }

  // Qué se puede comprar ahora (chaleco, humo, cegadora): para el HUD y los botones táctiles.
  opcionesCompra() {
    const transcurrido = DUELO.duracionRonda - this.tiempo;
    const cuenta = { ...this.cuenta, vivo: this.yo.vivo };
    return Object.fromEntries(Object.keys(ARTICULOS).map((a) => [a, !motivoRechazo(cuenta, a, this.fase, transcurrido)]));
  }

  // ------------------------------------------------------------------ granadas en la mano
  // G/H (o los botones táctiles) compran y seleccionan. Repetir la selección
  // nunca activa el objeto. Solo una pulsación nueva de Disparar inicia la cuenta.
  cicloArma(pedido) {
    const tengo = TIPOS_GRANADA.filter(t => this.cuenta?.granadas?.[t] > 0);
    let seleccion = null;
    for (const tipo of TIPOS_GRANADA) {
      if (!this.entrada.consumir(tipo) || !this.cuenta || this.preparacion || !this.yo.vivo || this.entradaBloqueada) continue;
      if (tengo.includes(tipo)) seleccion = tipo;
      else if (enTiempoDeCompra(this.fase, DUELO.duracionRonda - this.tiempo)) this.intentarCompra(tipo);
      else this.hud.aviso(tipo === 'humo' ? 'Sin humo' : 'Sin cegadora', 1);
    }
    if (this.preparacion) return false;
    if (seleccion && this.granadaEnMano !== seleccion) {
      this.granadaEnMano = seleccion;
      this.avisoGranadaEnMano();
      return this.yo.arma !== 'cuchillo';
    }
    if (this.volverAlPrincipal || (this.granadaEnMano && !tengo.includes(this.granadaEnMano))) {
      this.volverAlPrincipal = false;
      this.granadaEnMano = null;
      return this.yo.arma === 'cuchillo' && this.yo.vivo;
    }
    if (!pedido) return false;
    if (this.granadaEnMano || (this.yo.arma === 'cuchillo' && tengo.length)) {
      this.granadaEnMano = tengo[tengo.indexOf(this.granadaEnMano) + 1] ?? null;
      if (this.granadaEnMano) { this.avisoGranadaEnMano(); return false; }
    }
    return true;
  }

  avisoGranadaEnMano() {
    this.brazos.sacar();
    this.gatilloAntes = !!this.entrada.mantener.disparar;
    this.hud.aviso('Mantén para activar · Suelta para lanzar · 3 s', 1.7);
  }

  gatilloArma() {
    if (!this.entrada.mantener.disparar) this.gatilloBloqueado = false;
    return !!this.entrada.mantener.disparar && !this.granadaEnMano && !this.gatilloBloqueado;
  }

  cuentaObjeto(dt) {
    const presionado = !!this.entrada.mantener.disparar;
    const inicio = presionado && !this.gatilloAntes && !this.gatilloBloqueado;
    this.gatilloAntes = presionado;
    if (!this.yo.vivo || this.fase !== 'jugando') { this.preparacion = null; return; }
    const tipo = this.granadaEnMano;
    if (!tipo) return;
    const orden = {};
    if (!this.preparacion && inicio && !this.entradaBloqueada && this.cuenta.granadas[tipo] > 0) {
      this.preparacion = { tipo, t: 0 };
      if (!this.libre) this.cuenta.granadas[tipo]--;
      orden.preparar = tipo;
    }
    if (!this.preparacion) return;
    const t = this.preparacion.t;
    const soltar = !presionado && !this.entradaBloqueada;
    if (!soltar && t + dt < CUENTA_OBJETO - 1e-8) {
      this.preparacion.t += dt;
      return orden;
    }
    if (soltar) {
      orden.lanzar = tipo;
      this.brazos.lanzar();
    }
    if (!this.enLinea) this.lanzarGranadaLocal(tipo, t, !soltar);
    this.preparacion = null;
    this.granadaEnMano = null;
    this.volverAlPrincipal = true;
    this.gatilloBloqueado = true;
    return orden;
  }

  // Distancia y paneo (izquierda/derecha) de un sonido respecto de la cámara.
  posicionAudio(x, z, y = null) {
    const s = this.yo.estado, yaw = this.yawMirada ?? s.yaw;
    const dx = x - s.x, dz = z - s.z, dy = y === null ? 0 : y - s.y, d = Math.hypot(dx, dz, dy);
    return [d, (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(1, d)];
  }

  // Estallido (práctica o aviso del servidor): nube de humo, o destello y ceguera si a uno le tocó.
  granadaEstalla({ tipo, granada, x, y, z, nube, ceguera = 0 }) {
    this.granadasVista?.quitarGranada(granada);
    const [d, pan] = this.posicionAudio(x, z, y);
    if (tipo === 'humo') {
      if (nube) this.granadasVista?.nube(nube);
      this.audio.humo?.(d, pan);
      return;
    }
    this.granadasVista?.destello(x, y, z);
    this.audio.estallido?.(d, pan);
    if (ceguera > 0 && this.yo.vivo) {
      const segundos = GRANADAS.cegadora.ceguera * ceguera;
      this.hud.cegar(segundos);
      this.audio.pitido?.(segundos, ceguera);
    }
  }

  limpiarGranadas() {
    this.granadaEnMano = this.preparacion = null;
    this.gatilloAntes = this.gatilloBloqueado = this.volverAlPrincipal = false;
    this.granadasSim = [];
    this.nubesSim = [];
    this.granadasVista?.limpiar();
    this.hud.cegar(0);
  }

  // Práctica: la granada propia se simula aquí (en línea la simula el servidor).
  lanzarGranadaLocal(tipo, t, enMano) {
    this.practica.granadas++;
    if (tipo === 'humo') this.humoEnRonda = true;
    const g = crearGranada(tipo, this.yo.estado, ++this.idGranada, this.mapa);
    g.t = t;
    g.quieta = enMano;
    this.granadasSim.push(g);
    if (enMano) return;
    this.granadasVista?.lanzada(g);
    this.audio.lanzar?.();
  }

  pasoGranadasLocal(dt) {
    this.nubesSim = this.nubesSim.filter((n) => !pasoNube(n, dt));
    this.granadasSim = this.granadasSim.filter((g) => {
      if (!pasoGranada(g, dt, this.mapa)) return true;
      const punto = [g.x, g.y, g.z];
      if (g.tipo === 'humo') {
        const nube = crearNube(g);
        this.nubesSim.push(nube);
        this.granadaEstalla({ tipo: 'humo', granada: g.id, x: g.x, y: g.y, z: g.z, nube });
        this.marcasLibre?.tirada(g.x, g.y, g.z);
      } else {
        const r = this.rival;
        if (r?.vivo) r.ciego = Math.max(r.ciego || 0, GRANADAS.cegadora.ceguera * cegueraDe(r.estado, punto, this.mapa));
        this.granadaEstalla({ tipo: 'cegadora', granada: g.id, x: g.x, y: g.y, z: g.z, ceguera: cegueraDe(this.yo.estado, punto, this.mapa) });
      }
      return false;
    });
  }

  intentarCompra(articulo) {
    const motivo = comprar(this.cuenta, articulo, this.fase, DUELO.duracionRonda - this.tiempo);
    if (motivo) this.compraRechazada(motivo);
    else this.compraHecha(articulo);
  }

  compraHecha(articulo = 'chaleco') {
    const precio = ARTICULOS[articulo]?.precio ?? CHALECO.precio;
    const texto = articulo === 'humo' ? 'Granada de humo comprada' : articulo === 'cegadora' ? 'Cegadora comprada' : 'Chaleco puesto';
    this.hud.aviso(`${texto} (−${precio})${articulo === 'chaleco' ? '' : this.movil ? '' : ` · ${articulo === 'humo' ? 'G' : 'H'} para seleccionar`}`, 3);
    this.audio.aviso('compra');
  }

  premioBaja(premio) {
    if (premio) this.hud.aviso(`+$${premio} por eliminar a un enemigo`, 3);
  }

  compraRechazada(motivo) { this.hud.aviso(TEXTO_RECHAZO[motivo] ?? (motivo === 'red' ? 'Sin conexión: no se pudo comprar' : 'No se pudo comprar'), 2); }

  terminarRonda(resultado) {
    if (this.fase !== 'jugando') return;
    pagarRonda(this.cuenta, { gano: resultado === 'victoria', murio: !this.yo.vivo });
    pagarRonda(this.cuentaRival, { gano: resultado === 'derrota', murio: !this.rival.vivo });
    this.fase = 'fin';
    this.tFase = DUELO.pausaEntreRondas;
    if (resultado === 'victoria') {
      this.puntos[0]++; this.empates = 0;
      this.practica.rondas++;
      if (this.humoEnRonda) this.practica.rondasConHumo++;
      this.hud.centro('Ronda ganada');
    } else if (resultado === 'derrota') {
      this.puntos[1]++; this.empates = 0;
      const bono = this.cuenta.ultimoPago > ECONOMIA.perderRonda ? ` (bono por derrotas seguidas)` : '';
      this.hud.centro(`Ronda perdida<small>+${this.cuenta.ultimoPago}${bono}</small>`);
    } else {
      this.empates++;
      this.hud.centro(`Empate<small>${this.empates >= DUELO.empatesConsecutivosParaCerrar ? 'Dos empates seguidos: duelo cerrado sin ganador' : 'La ronda se repite'}</small>`);
    }
    this.humoEnRonda = false;
  }

  // Lo que la práctica informa al servidor para misiones (con topes allá).
  get practica() { return (this._practica ??= { bajas: 0, cabeza: 0, granadas: 0, rondas: 0, rondasConHumo: 0 }); }

  revisarFinDuelo() {
    let res = null;
    if (this.escenarioBot) res = this.puntos[0] ? 'victoria' : this.puntos[1] ? 'derrota' : 'sin_ganador';
    if (this.puntos[0] >= DUELO.rondasParaGanar) res = 'victoria';
    else if (this.puntos[1] >= DUELO.rondasParaGanar) res = 'derrota';
    else if (this.empates >= DUELO.empatesConsecutivosParaCerrar) res = 'sin_ganador';
    if (res) {
      this.fase = 'duelo_fin';
      this.alTerminarDuelo?.({ resultado: res, puntos: [...this.puntos], escenario: this.escenarioBot?.nombre,
        situacion: this.escenarioBotId, segundos: Math.round(DUELO.duracionRonda - this.tiempo),
        practica: this.enLinea ? null : { victoria: res === 'victoria', mapa: this.mapa.id, ...this.practica } });
      this._practica = null;
    }
    return res;
  }

  revancha() {
    this._practica = null;
    this.puntos = [0, 0]; this.empates = 0; this.ronda = 0; this.reiniciarEconomia();
    this.nuevaRonda();
  }

  // ------------------------------------------------------------------ cuadro
  cuadro(dt) {
    const e = this.entrada;
    if (!this.pausado && this.fase !== 'duelo_fin') {
      if (e.consumir('medir')) { this.medir = !this.medir; if (!this.medir) this.hud.medicion(null); }
      if (e.consumir('vista')) this.vistaPlano = !this.vistaPlano;
      if (e.consumir('estilo')) { this.escenario.cambiarModo(this.escenario.modo === 'estilo' ? 'bloqueo' : 'estilo'); this.hud.aviso(this.escenario.modo === 'estilo' ? 'Vista de estilo' : 'Vista de bloqueo (cuadrícula de 1 m)'); }
      if (e.consumir('comprar')) this.intentarCompra('chaleco');
      if (e.consumir('reiniciarRonda')) { this.puntos = [0, 0]; this.empates = 0; this.ronda = 0; this.nuevaRonda(); }

      this.tFase -= dt;
      this.revisarInterior(dt);
      if (this.tutorial) this.pasoTutorial();
      if (this.fase === 'previa' && this.tFase <= 0) { this.fase = 'jugando'; this.hud.centro('¡Adelante!', 1); this.audio.aviso('inicio'); }
      if (this.fase === 'jugando' && !this.libre) {
        if (this.bomba) {
          // Muerte súbita: sin reloj hasta la primera baja (con el mismo tope de seguridad que el servidor).
          this.tMuerteSubita += dt;
          if (this.tMuerteSubita >= DUELO.muerteSubitaMax) this.terminarRonda('empate');
        } else {
          this.tiempo -= dt;
          if (this.tiempo <= 0) { this.tiempo = 0; this.bomba = true; this.explotaBomba(puntoBomba(this.mapa)); }
        }
      }
      if (this.fase === 'fin' && this.tFase <= 0 && !this.revisarFinDuelo()) this.nuevaRonda();

      this.acumulado += dt;
      let pasos = 0;
      while (this.acumulado >= PASO && pasos < 6) { this.guardarPosicion(); this.rivalPrevio = { ...this.rival.estado }; this.pasoJugador(PASO); this.pasoRival(PASO); this.pasoGranadasLocal(PASO); this.acumulado -= PASO; pasos++; }
    } else {
      e.tomarMirada();
    }
    this.actualizarEfectos(dt);
    this.escenario?.animar?.(dt);
    this.dibujar(dt);
  }

  // Las sombras se rehacen a lo más 40 veces por segundo; de noche, en cada cuadro, porque la linterna sigue la vista.
  repartirSombras(dt) {
    const s = this.renderer.shadowMap;
    this.tSombras = (this.tSombras ?? 1) + dt;
    s.autoUpdate = !!this.linternas || !!this.tamCaptura;
    if (s.autoUpdate || this.tSombras < .025) return;
    this.tSombras = 0;
    s.needsUpdate = true;
  }

  guardarPosicion() {
    const s = this.yo.estado;
    this.posicionPrevia = { x: s.x, z: s.z };
  }

  // Prende y apaga la linterna propia. Queda como se dejó de una ronda a otra.
  revisarLinterna() {
    if (!this.entrada.consumir('linterna') || !this.linternas || !this.yo.vivo) return;
    this.linterna = !this.linterna;
    document.body.classList.toggle('linterna-encendida', this.linterna);
    this.audio.linterna?.(this.linterna);
  }

  // Se explica una vez por partida, al partir la primera ronda.
  avisarLinterna() {
    if (!this.linternas || this.linternaAvisada === this.linternas) return;
    this.linternaAvisada = this.linternas;
    this.hud.aviso(this.movil ? 'Toca «Luz»: linterna' : `${teclaDe('linterna')}: linterna`, 5);
  }

  alumbrar(propia, otros) {
    this.linternas?.actualizar(this.camara, propia, otros, this.renderer.shadowMap.enabled);
  }

  pasoJugador(dt) {
    this.revisarLinterna();
    const e = this.entrada, yo = this.yo, s = yo.estado;
    const congelado = this.fase === 'previa';
    if (e.consumir('usar') && yo.vivo && !this.usar()) this.avisoSinPuerta();
    const cambiarArma = this.cicloArma(e.consumir('cambiarArma'));
    const apuntar = e.mantener.apuntar && !this.granadaEnMano;
    const [dy, dp] = e.tomarMirada();
    const zoom = apuntar && !cambiarArma && !this.brazos.cerrojando && puedeApuntar(yo) ? armaPorId(yo.armaPrincipal).zoom : 1;
    s.yaw += dy * zoom;
    s.pitch = Math.max(-1.45, Math.min(1.45, s.pitch + dp * zoom));
    this.brazos.mover(dy * 600, dp * 600);

    const mov = congelado ? { adelante: 0, derecha: 0 } : e.movimiento();
    const antes = [s.x, s.z];
    const vy = s.vy;
    pasoFisico(s, { ...mov, saltar: !congelado && e.consumir('saltar'), agachar: e.mantener.agachar,
      caminar: e.mantener.caminar, arrastrarse: e.mantener.arrastrarse, inclinar: e.inclinar() }, dt, this.mapa, factorMovimiento(yo, this.apuntando), !this.libre && this.rival?.vivo ? [this.rival.estado] : []);
    const caida = this.fase === 'jugando' && yo.vivo ? danoCaida(s, vy) : 0;
    if (caida) {
      yo.salud = Math.max(0, yo.salud - caida);
      this.audio.dolor(this.idPersonaje, 'desplome');
      this.hud.dano();
      this.hud.aviso('Caída −' + caida + ' de salud', 1.6);
      if (!yo.salud) {
        yo.vivo = false;
        this.datosMuerte = null;
        this.terminarRonda('derrota');
        return;
      }
    }
    if (s.barrida > 0) e.soltar('arrastrarse'); // la barrida usa la pulsación: al terminar no queda tendido
    const recorrido = Math.hypot(s.x - antes[0], s.z - antes[1]);

    // Pasos audibles al correr (caminar o ir agachado es silencioso, como en los tácticos clásicos).
    if (s.enSuelo && !s.barrida && (Math.hypot(s.vx, s.vz) > 3 || (Math.hypot(s.vx, s.vz) > 1 && !s.agachado && !s.tendido && zonaRuidosa(this.mapa, s.x, s.z)))) {
      this.distPaso += recorrido;
      if (this.distPaso > 1.7) { this.distPaso = 0; this.sonidoPaso(s); }
    }

    // Cronómetro de recorrido para medir distancias reales desde la aparición.
    const ap = this.mapa.apariciones[this.lado];
    const fuera = Math.hypot(s.x - ap.x, s.z - ap.z) > 2.5;
    const r = this.recorrido;
    if (!r.activo && fuera && !r.terminado) { r.activo = true; r.t = 0; r.metros = 0; r.hitos = []; r.visto = new Set(); }
    if (r.activo) {
      r.t += dt; r.metros += recorrido;
      const z = zonaEn(this.mapa, s.x, s.z);
      if (z && !r.visto.has(z)) { r.visto.add(z); r.hitos.push(`${z}: ${f1(r.t)} s · ${f1(r.metros)} m`); }
      const otra = this.mapa.apariciones[this.lado === 'A' ? 'B' : 'A'];
      if (Math.hypot(s.x - otra.x, s.z - otra.z) < 2.5) { r.activo = false; r.terminado = true; r.hitos.push(`Llegada a la aparición rival: ${f1(r.t)} s`); }
    }
    if (!fuera && r.terminado) r.terminado = false;

    pasoRetroceso(this.retro, yo.armaPrincipal, dt);
    const ataque = pasoArma(yo, {
      apuntar, cambiarArma, recargar: e.consumir('recargar'), disparar: this.gatilloArma(),
    }, dt, { disparar: this.fase === 'jugando' });
    this.apuntando = ataque.apuntando;
    if (ataque.recargo) this.efectoRecarga();
    if (ataque.vacio) this.audio.vacio();
    if (ataque.inicioGolpe) this.efectoAtaquePropio('cuchillo', ataque.inicioGolpe);
    if (ataque.disparo) this.disparar(ataque.disparo);
    this.cuentaObjeto(dt);
  }

  efectoRecarga() {
    const { tiempoRecarga } = armaPorId(this.yo.armaPrincipal);
    this.brazos.recargar(tiempoRecarga);
    this.audio.recarga(tiempoRecarga, 0, 0, false, this.yo.armaPrincipal);
  }

  dispersionActual(apuntando = this.apuntando) {
    return dispersion(this.yo, apuntando);
  }

  sonidoPaso(estado, rival = false) {
    const { x, y, z } = estado;
    const propio = this.oyente();
    const distancia = rival ? Math.hypot(x - propio.x, y - propio.y, z - propio.z) : 0;
    if (distancia >= ALCANCE.paso.max) return;
    const soporte = y > .1 && this.mapa.cajas.find((b) => {
      if (!b.colision || Math.abs(b.y1 - y) > .17) return false;
      const [lx, lz] = aLocal(b, x, z);
      return Math.abs(lx) <= b.hw + .07 && Math.abs(lz) <= b.hd + .07;
    });
    const zona = zonaEn(this.mapa, x, z);
    const metal = soporte?.tipo === 'vagon' || (this.mapa.id === 'central_invernal' && ['anden', 'escalera'].includes(soporte?.tipo));
    const enAgua = this.mapa.agua?.some((a) => Math.abs(x - a.x) <= a.hw && Math.abs(z - a.z) <= a.hd && y < .3);
    const ruido = y < .3 && zonaRuidosa(this.mapa, x, z);
    const charco = y < .2 && this.vidaBarrio?.charcos?.some(c => ((x-c.x)/c.w)**2+((z-c.z)/c.d)**2 < 1);
    const enCasa = this.mapa.estiloBarrio && this.vidaBarrio?.casas?.some(b=>Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2);
    const superficie = ruido ? ruido : enAgua || charco ? 'agua' : metal ? 'metal' : soporte?.material === 'madera' ? 'madera'
      : soporte?.tipo === 'anden' ? 'metro' // andén de la estación: piso duro con eco de túnel
      : soporte || /Bodega|Casa de Máquinas|Sala de Turbinas/.test(zona) ? 'hormigon'
        : enCasa ? (this.mapa.estiloBarrio === 'kirribilli' ? 'madera' : 'baldosa')
        : this.mapa.estiloBarrio ? 'hormigon' : this.mapa.superficie ?? (this.mapa.id === 'central_invernal' ? 'nieve' : 'tierra');
    const pan = rival ? ((x - propio.x) * Math.cos(propio.yaw) - (z - propio.z) * Math.sin(propio.yaw)) / Math.max(1, distancia) : 0;
    this.audio.paso(superficie, distancia, pan, rival && this.audioTapado(x, y + .55, z));
  }

  // ¿Hay techo sobre la cabeza? Bajo techo los disparos y pasos suenan con eco (cada 0,3 s basta).
  revisarInterior(dt) {
    this.tInterior = (this.tInterior ?? 0) - dt;
    if (this.tInterior > 0) return;
    this.tInterior = 0.3;
    const { x, y, z } = this.oyente(), ojo = y + 1.6;
    const techo = this.mapa.cajas.some((b) => {
      if (b.y0 < ojo || b.y0 - ojo > 6 || b.hw * b.hd < 4) return false;
      const [lx, lz] = aLocal(b, x, z);
      return Math.abs(lx) <= b.hw && Math.abs(lz) <= b.hd;
    });
    const casa = this.vidaBarrio?.casas.some(b=>Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2&&ojo<b.h);
    const tunel = /túnel|galería|pasaje/i.test(zonaEn(this.mapa,x,z));
    this.audio.fijarInterior?.(tunel ? 1 : casa ? .57 : techo ? .8 : .04);
    if(this.yo.vivo) this.audio.paisaje?.(this.mapa.id, casa || techo, Math.hypot(this.yo.estado.vx,this.yo.estado.vz));
  }

  // Desde dónde se ve y se oye: el jugador o, en 2 vs 2 al caer, el compañero que se está mirando.
  oyente() { return this.yo.estado; }
  // Un tiro rival que pasa muy cerca de la cabeza sin dar se oye cruzar por ese oído.
  silbarBala(origen, fin) {
    const s = this.oyente(), paso = balaCerca(origen, fin, puntoOjos(s), s === this.yo.estado ? this.yawMirada ?? s.yaw : s.yaw);
    if (paso) this.audio.silbido?.(paso);
  }

  audioTapado(x, y, z) {
    const s = this.oyente();
    return !hayLineaDeVision(this.mapa.cajas, puntoOjos(s), [x, y, z]);
  }

  efectoAtaquePropio(arma, golpe) {
    if (arma === 'cuchillo') {
      this.brazos.cortar(golpe);
      this.audio.cuchillo?.();
    } else {
      this.brazos.disparar(perfilRetroceso(arma).empuje);
      this.destelloBoca(this.camara.localToWorld(new THREE.Vector3(0.12, -0.08, -0.75)));
      this.audio.disparo(0, 0, arma);
    }
  }

  disparar({ arma, dispersion, golpe }) {
    const s = this.yo.estado;
    const fusil = arma !== 'cuchillo';
    const origen = puntoOjos(s);
    const objetivos = [{ id: 'rival', vivo: this.rival.vivo, estado: this.rival.estado }];
    // Escopeta: varios perdigones; los que pegan en el rival suman su daño en un solo impacto.
    const conos = fusil ? rayosDeDisparo(armaPorId(arma), dispersion, () => Math.random() * 2 - 1) : [dispersion];
    let imp = null, danoRayos = 0;
    for (let i = 0; i < conos.length; i++) {
      const d = direccionDisparo(s.yaw + this.retro.yaw, s.pitch + this.retro.pitch, conos[i], () => [Math.random() * 2 - 1, Math.random() * 2 - 1]);
      const r = resolverAtaque(this.mapa, objetivos, 'yo', origen, d, arma, golpe);
      if (fusil) this.danarMundo(origen, d, r, arma);
      if (i === 0 && conos.length === 1) { imp = r; break; }
      if (fusil) this.trazadora(this.bocaPropia(), r?.punto ?? sumar(origen, d, armaPorId(arma).alcance));
      if (!r) continue;
      if (r.tipo === 'jugador') { danoRayos += r.dano; if (!imp || imp.tipo !== 'jugador' || r.zona === 'cabeza') imp = r; }
      else { this.impactarMadera(r); this.impactoMundo(r.punto, r.n, r.caja); if (!imp) imp = { ...r, yaTrazado: true }; }
    }
    if (conos.length > 1 && imp?.tipo === 'jugador') imp = { ...imp, dano: danoRayos };
    const dir = direccionDisparo(s.yaw + this.retro.yaw, s.pitch + this.retro.pitch, 0);
    if (fusil && this.modoRival === 'reactivo' && Math.hypot(s.x - this.rival.estado.x, s.z - this.rival.estado.z) < 24) {
      this.rival.avisoDisparo = .85;
    }
    // Retroceso propio de cada arma (después del disparo: la bala sale hacia donde apuntabas).
    if (fusil) aplicarDisparo(this.retro, arma);
    if (fusil && conos.length === 1) this.trazadora(this.bocaPropia(), imp?.punto ?? sumar(origen, dir, armaPorId(arma).alcance));
    // El gancho ya se animó al lanzarlo; aquí solo llega su golpe.
    if (golpe !== 'gancho') this.efectoAtaquePropio(arma, golpe);
    if (!imp || imp.yaTrazado) return;
    this.impactarMadera(imp);
    if (imp.tipo === 'jugador') {
      const dano = danoConChaleco(imp.dano, imp.zona, this.cuentaRival.chaleco);
      this.rival.salud = Math.max(0, this.rival.salud - dano);
      frenarPorImpacto(this.rival);
      this.rival.recibioDano = true;
      this.modeloRival.recibirImpacto();
      this.sangre(imp.punto);
      const enCabeza = fusil && imp.zona === 'cabeza';
      if (enCabeza) this.audio.headshot?.(this.rival.salud <= 0, arma);
      this.dolorAjeno(this.rival.estado, undefined, undefined, enCabeza ? null : 'balazo');

      if (this.rival.salud <= 0 && this.rival.vivo) {
        this.rival.vivo = false;
        this.modeloRival.morir({ dir, zona: imp.zona, fuerza: FUERZA_BALA[arma] ?? 1 });
        this.audio.desplome?.(Math.hypot(this.rival.estado.x - this.yo.estado.x, this.rival.estado.z - this.yo.estado.z));
        this.premioBaja(premiarBaja(this.cuenta));
        this.practica.bajas++;
        if (enCabeza) this.practica.cabeza++;
        this.terminarRonda('victoria');
      }
    } else if (fusil) {
      this.impactoMundo(imp.punto, imp.n, imp.caja);
      this.audio.impactoPared(imp.t, 0);
    }
  }

  impactarMadera(impacto) {
    for (const r of impacto.atravesadas ?? []) {
      this.impactoMundo(r.punto, r.n, r.caja);
      if (r.salida) this.impactoMundo(r.salida.punto, r.salida.n, r.caja); // la bala del francotirador sale por el otro lado
    }
  }

  // ------------------------------------------------------------------ rival de práctica
  // ------------------------------------------------------------------ vidrio, madera y puertas
  danarMundo(origen, dir, r, arma) {
    const a = armaPorId(arma);
    for (const id of danarCajas(this.mapa, origen, dir, r ? r.t : a.alcance, danoPorZona('torso', a))) this.cambioDinamico({ id, rota: true });
  }

  usar(estado = this.yo.estado) {
    const r = alternarPuerta(this.mapa, estado, [this.yo, this.rival].filter((j) => j?.vivo).map((j) => j.estado));
    if (r) this.cambioDinamico(r);
    return r;
  }

  avisoSinPuerta() {
    if (!puertaCerca(this.mapa, this.yo.estado)) this.hud.aviso('Acércate a una puerta para abrirla o cerrarla', 1.4);
  }

  // 'abierta' o 'cerrada' si hay una puerta al alcance (para el aviso y el botón Usar).
  puertaHud(s) {
    if (!this.yo?.vivo || !puertaCerca(this.mapa, s)) return null;
    let mejor = null, d = Infinity;
    for (const b of this.mapa.cajas) if (b.puerta) { const dd = Math.hypot(b.cx - s.x, b.cz - s.z); if (dd < d) { d = dd; mejor = b; } }
    return mejor?.abierta ? 'abierta' : 'cerrada';
  }

  // Un cambio llegó (local o del servidor): escena y sonido en la posición de la pieza.
  cambioDinamico(c) {
    const b = this.escenario?.dinamica?.(c.id, c);
    if (!b) return;
    const pos = this.posicionAudio?.(b.cx, b.cz, (b.y0 + b.y1) / 2) ?? [Math.hypot(b.cx - this.yo.estado.x, b.cz - this.yo.estado.z), 0];
    if (c.rota) this.audio.rotura?.(b.material === 'vidrio' ? 'vidrio' : 'madera', ...pos);
    if (c.abierta !== undefined) this.audio.puerta?.(c.abierta, ...pos);
  }

  pasoRival(dt) {
    if (this.libre) return;
    const r = this.rival, s = r.estado;
    // El bot abre la puerta cerrada que tenga en el camino.
    if (r.vivo && this.mapa.cajas.some((b) => b.puerta && !b.abierta && huellaToca(b, s.x, s.z, 1.3))) this.usar(s);
    if (r.ciego > 0) r.ciego = Math.max(0, r.ciego - dt);
    if (!r.vivo || this.modoRival === 'quieto' || this.fase === 'previa') { r.velocidad = 0; return; }
    if (this.modoRival === 'reactivo') {
      if (this.fase !== 'jugando' || !this.yo.vivo) { r.velocidad = 0; return; }
      if (this.combateRival(dt)) return;
    }
    if (!r.ruta) {
      r.espera -= dt;
      if (r.espera > 0) { r.velocidad = 0; return; }
      // Elige un punto de paso al azar del lado propio y vuelve a su aparición.
      const rutas = this.mapa.rutas;
      const pasoRuta = rutas[Math.floor(Math.random() * rutas.length)].paso;
      const sB = this.lado === 'A' ? -1 : 1;
      const destino = r.haciaCentro === false ? this.mapa.apariciones[this.lado === 'A' ? 'B' : 'A'] : { x: pasoRuta[0] * sB, z: pasoRuta[1] * sB };
      r.haciaCentro = r.haciaCentro === false;
      r.ruta = buscarRuta(this.rejilla, s.x, s.z, destino.x, destino.z);
      r.avance = 0;
      if (!r.ruta) { r.espera = 1; return; }
    }
    s.frenado = Math.max(0, (s.frenado || 0) - JUGADOR.recuperaFrenado * dt);
    const vel = JUGADOR.velocidadCorrer * 0.8 * (1 - s.frenado);
    r.avance += vel * dt;
    const [x, , z, yaw] = puntoEnRuta(r.ruta.puntos, r.avance);
    const antes = [s.x, s.z];
    if (this.yo.vivo && tocaJugador({ ...s, x, z, yaw }, this.yo.estado)) {
      r.avance -= vel * dt;
      r.velocidad = 0;
      return;
    }
    seguirSuelo(s, this.mapa.cajas, x, z, dt);
    s.yaw += Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw)) * Math.min(1, dt * 8);
    r.velocidad = Math.hypot(s.x - antes[0], s.z - antes[1]) / dt;
    r.pasos += r.velocidad * dt;
    if (r.pasos > 1.7) {
      r.pasos = 0;
      this.sonidoPaso(s, true);
    }
    if (r.avance >= r.ruta.largo) { r.ruta = null; r.aCobertura = false; r.espera = 1 + Math.random() * 1.5; }
  }

  combateRival(dt) {
    const r = this.rival, s = r.estado, objetivo = this.yo.estado;
    const p = PERFILES_RIVAL[this.opciones.nivelBot] ?? PERFILES_RIVAL.inicial;
    const dx = objetivo.x - s.x, dz = objetivo.z - s.z, distancia = Math.hypot(dx, dz);
    const yaw = Math.atan2(-dx, -dz);
    const origen = [s.x, s.y + alturaOjos(s), s.z];
    const ojosObjetivo = puntoOjos(objetivo); // asomado, solo se le ve (y se le apunta) donde está la cabeza
    const blanco = [ojosObjetivo[0], ojosObjetivo[1] - .27, ojosObjetivo[2]];
    r.avisoDisparo = Math.max(0, r.avisoDisparo - dt);
    // Cegado por una cegadora: no ve ni dispara mientras dure (sigue caminando su ruta).
    if (r.ciego > 0) { r.vio = false; r.atento = 0; return false; }
    r.tiempoCombate += dt;
    r.sensor -= dt;
    if (r.sensor <= 0) {
      r.sensor = .085;
      const oye = distancia < 15 && Math.hypot(objetivo.vx, objetivo.vz) > 3.2;
      const alFrente = Math.abs(giroCorto(s.yaw, yaw)) < 1.05;
      const lineaLibre = hayLineaDeVision(this.mapa.cajas, origen, blanco) && !ocultaHumo(this.nubesSim, origen, blanco);
      r.vio = distancia < p.alcance && lineaLibre && (alFrente || oye || r.avisoDisparo > 0 || r.atento > 0);
      if (!lineaLibre) r.ultimoCubierto = [s.x, s.z];
    }
    r.atento = r.vio ? Math.min(1, r.atento + dt) : Math.max(0, r.atento - dt * 3);

    const necesitaRecargar = r.cargador <= 3 && r.reserva > 0;
    if (!r.aCobertura && r.vio && (necesitaRecargar || (r.recibioDano && r.salud <= 65)) && r.ultimoCubierto) {
      const [x,z] = r.ultimoCubierto;
      const retiro = Math.hypot(x-s.x,z-s.z);
      if (retiro > 1.2 && retiro < 12) {
        const ruta = buscarRuta(this.rejilla,s.x,s.z,x,z);
        if (ruta) { r.ruta = ruta; r.avance = 0; r.aCobertura = true; }
      }
    }
    r.recibioDano = false;
    const apuntando = r.vio && !r.aCobertura;
    if (apuntando) {
      const fase = r.tiempoCombate;
      const desvio = p.error * Math.sin(fase * 3.9);
      s.yaw += acercar(0,giroCorto(s.yaw,yaw + desvio),p.giro * dt);
      s.pitch = acercar(s.pitch,Math.atan2(blanco[1]-origen[1],distancia) + p.error * .42 * Math.cos(fase * 4.3),p.giro*dt);
      r.velocidad = 0;
    }
    const pulso = r.tiempoCombate % p.intervalo < p.intervalo * .36;
    const ataque = pasoArma(r, { apuntar: apuntando, recargar: necesitaRecargar,
      disparar: apuntando && r.atento >= p.reaccion && Math.abs(giroCorto(s.yaw,yaw)) < .14 && pulso }, dt, { disparar: true });
    if (ataque.recargo) this.modeloRival.recargar(armaPorId(r.armaPrincipal).tiempoRecarga);
    if (ataque.disparo) {
      const d = direccionDisparo(s.yaw,s.pitch,ataque.disparo.dispersion);
      const golpe = resolverAtaque(this.mapa,[{ id:'jugador', vivo:this.yo.vivo, estado:objetivo }],'bot',origen,d,r.arma);
      this.anotarDisparo('bot', r.arma);
      this.modeloRival.disparar();
      this.destelloBoca(new THREE.Vector3(...origen).addScaledVector(new THREE.Vector3(...d), 0.7));
      this.trazadora(new THREE.Vector3(...sumar(origen, d, 0.7)), golpe?.punto ?? sumar(origen, d, armaPorId(r.arma).alcance));
      if (golpe?.tipo !== 'jugador') this.silbarBala(origen, golpe?.punto ?? sumar(origen, d, armaPorId(r.arma).alcance));
      this.impactarMadera(golpe ?? {});
      if (golpe?.tipo === 'mundo') this.impactoMundo(golpe.punto, golpe.n, golpe.caja);
      this.audio.disparo(distancia, (Math.cos(objetivo.yaw) * -dx + Math.sin(objetivo.yaw) * dz) / Math.max(1,distancia), r.arma);
      if (golpe?.tipo === 'jugador') {
        const dano = danoConChaleco(golpe.dano,golpe.zona,this.cuenta.chaleco);
        this.yo.salud = Math.max(0,this.yo.salud - dano);
        frenarPorImpacto(this.yo);
        this.audio.dolor(this.idPersonaje, golpe.zona === 'cabeza' ? 'balazo_cabeza' : 'balazo'); this.hud.dano(true); this.hud.danoDesde(s.x, s.z);
        if (!this.yo.salud) {
          this.datosMuerte = { de: 'bot', arma: r.arma, zona: golpe.zona, autor: { ...s }, victima: { ...objetivo } };
          this.yo.vivo = false;
          premiarBaja(this.cuentaRival);
          this.terminarRonda('derrota');
        }
      }
    }
    return apuntando;
  }

  // ------------------------------------------------------------------ efectos
  dolorAjeno({ x, y, z }, personaje = this.idRival, id = personaje, golpe = 'balazo') {
    const s = this.yo.estado;
    const d = Math.hypot(x - s.x, y - s.y, z - s.z);
    if (d >= ALCANCE.dolor.max) return;
    const pan = ((x - s.x) * Math.cos(s.yaw) - (z - s.z) * Math.sin(s.yaw)) / Math.max(1, d);
    this.audio.quejido?.(d, pan, this.audioTapado(x, y + .9, z), personaje, id, golpe);
  }

  sangre(p) {
    if (!p) return;
    this.salpicaduras ??= new Sangre(this.escena, !this.calidad.efectos);
    this.salpicaduras.emitir(p, this.camara);
  }

  polvo(p, color, tam = 1) {
    if (this.calidad.efectos === false) return;
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaPolvo(), color, transparent: true, depthWrite: false }));
    m.position.set(...p);
    m.scale.setScalar(0.25 * tam);
    this.escena.add(m);
    this.efectos.push({ m, t: 0, dur: 0.45 * Math.sqrt(tam), tam });
  }

// Boca del arma propia en el mundo (la misma que usa el fogonazo).
  // Boca del arma propia: sigue al arma cuando uno se asoma (se corre hacia ese lado).
  bocaPropia() { return this.camara.localToWorld(new THREE.Vector3(0.12 + (this.yo.estado.inclinacion || 0) * 0.05, -0.08, -0.75)); }

  // Trazadora tenue: un trazo fino y cálido que viaja del arma al impacto. Los primeros metros no se dibujan
  // (cerca de la cámara un trazo se ve grueso) y el último tramo se apaga al llegar.
  trazadora(desde, hasta) {
    const fin = hasta instanceof THREE.Vector3 ? hasta : new THREE.Vector3(...hasta);
    const largo = desde.distanceTo(fin);
    if (largo < TRAZADORA.inicio + 0.5) return;
    let t = this.trazadoras.find((x) => x.t === null);
    if (!t) {
      if (this.trazadoras.length >= 24) t = this.trazadoras.reduce((a, b) => (a.t > b.t ? a : b));
      else {
        TRAZADORA.geo ??= geometriaTrazadora();
        const m = new THREE.Mesh(TRAZADORA.geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: TRAZADORA.opacidad,
          depthWrite: false, fog: false }));
        m.frustumCulled = false;
        this.escena.add(m);
        t = { m, t: null, desde: new THREE.Vector3(), dir: new THREE.Vector3() };
        this.trazadoras.push(t);
      }
    }
    t.desde.copy(desde);
    t.dir.subVectors(fin, desde).normalize();
    t.largo = largo;
    t.t = 0;
    t.m.quaternion.setFromUnitVectors(_arriba, t.dir);
    t.m.visible = false; // se muestra en el próximo cuadro, ya ubicada
  }

  actualizarTrazadoras(dt) {
    for (const t of this.trazadoras) {
      if (t.t === null) continue;
      t.t += dt;
      const cabeza = Math.min(t.largo, TRAZADORA.inicio + t.t * TRAZADORA.velocidad);
      const cola = Math.max(TRAZADORA.inicio, cabeza - TRAZADORA.trazo);
      const apagar = cabeza >= t.largo ? Math.max(0, 1 - (t.t - (t.largo - TRAZADORA.inicio) / TRAZADORA.velocidad) / 0.05) : 1;
      if (apagar <= 0 || cabeza - cola < 0.01) { t.m.visible = false; t.t = null; continue; }
      t.m.visible = true;
      t.m.material.opacity = TRAZADORA.opacidad * apagar;
      t.m.position.copy(t.desde).addScaledVector(t.dir, (cabeza + cola) / 2);
      const radio = Math.max(TRAZADORA.radio, t.m.position.distanceTo(this.camara.position) * TRAZADORA.angulo);
      t.m.scale.set(radio, cabeza - cola, radio);
    }
  }

  // Destello breve en el punto del impacto: deja claro dónde pegó la bala, incluso de lejos.
  chispazo(p, n) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaDestello(), color: 0xffe2b0, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.set(p[0] + n[0] * 0.03, p[1] + n[1] * 0.03, p[2] + n[2] * 0.03);
    m.material.rotation = Math.random() * Math.PI;
    this.escena.add(m);
    this.efectos.push({ m, t: 0, dur: 0.09, tam: 0.7, destello: true });
  }

  // Luz breve del fogonazo: ilumina las paredes cercanas durante ~50 ms.
  destelloBoca(posicion) {
    if (!this.luzBoca) return;
    this.luzBoca.position.copy(posicion);
    this.tLuzBoca = 0.05;
  }

  // Impacto en el escenario según la superficie: chispas en metal, polvo y trozos en hormigón,
  // astillas en madera y tierra en el suelo. Siempre deja la marca de la bala.
  impactoMundo(p, n, idCaja) {
    const tipo = superficieDe(this.cajaPorId?.get(idCaja), p, n);
    this.agujero(p, n, tipo);
    this.chispazo(p, n);
    if (!this.esquirlas) return tipo;
    if (tipo === 'metal') {
      this.chispas.emitir(p, n, 12, { color: 0xfff0c0, velocidad: 6, abanico: 0.9, vida: 0.3, gravedad: 9.8, variacion: 0.1 });
      this.polvo(p, 0x8d8f92, 0.6);
    } else if (tipo === 'madera') {
      this.esquirlas.emitir(p, n, 8, { color: 0x8c6239, velocidad: 2.6, abanico: 0.7, vida: 0.6 });
      this.polvo(p, 0xbc925f);
    } else if (tipo === 'suelo') {
      this.esquirlas.emitir(p, n, 6, { color: 0x75664f, velocidad: 2, abanico: 0.5, vida: 0.5 });
      this.polvo(p, 0xa89478, 1.3);
    } else {
      this.esquirlas.emitir(p, n, 7, { color: 0x8e8a83, velocidad: 2.8, abanico: 0.6, vida: 0.5 });
      this.polvo(p, 0xcbc5ba, 1.15);
    }
    return tipo;
  }

  // Marca de bala (también en calidad mínima: es un plano chico). Quedan las últimas 60.
  agujero(p, n, tipo = 'hormigon') {
    let a = this.agujeros.length >= 60 ? this.agujeros.shift() : null;
    if (!a) {
      a = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.11), new THREE.MeshBasicMaterial({ map: texturaAgujero(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      this.escena.add(a);
    }
    const normal = new THREE.Vector3(...n);
    a.position.set(p[0], p[1], p[2]).addScaledVector(normal, 0.005);
    a.lookAt(a.position.clone().add(normal));
    a.rotateZ(Math.random() * Math.PI * 2);
    a.scale.setScalar(tipo === 'metal' ? 0.6 : tipo === 'suelo' ? 1.2 : 0.85 + Math.random() * 0.3);
    this.agujeros.push(a);
  }

  actualizarEfectos(dt) {
    registrarCuadro(this, dt);
    if (this.temblorBomba > 0) this.temblorBomba = Math.max(0, this.temblorBomba - dt);
    this.actualizarTrazadoras(dt);
    this.granadasVista?.actualizar(dt, this.mapa);
    this.salpicaduras?.actualizar(dt);
    this.chispas?.actualizar(dt);
    this.esquirlas?.actualizar(dt);
    if (this.luzBoca) {
      this.tLuzBoca = Math.max(0, this.tLuzBoca - dt);
      this.luzBoca.intensity = this.tLuzBoca > 0 ? 70 * (this.tLuzBoca / 0.05) : 0;
    }
    this.efectos = this.efectos.filter((e) => {
      e.t += dt;
      const k = e.t / e.dur;
      e.m.scale.setScalar((e.destello ? 0.35 - k * 0.15 : 0.25 + k * 0.6) * (e.tam ?? 1));
      e.m.material.opacity = 1 - k;
      if (k >= 1) { this.escena.remove(e.m); e.m.material.dispose(); return false; }
      return true;
    });
  }

  // ------------------------------------------------------------------ medición y plano
  calcularRutas() {
    const grupo = new THREE.Group();
    const A = this.mapa.apariciones.A, B = this.mapa.apariciones.B;
    const rutas = [];
    for (const r of this.mapa.rutas) {
      const ida = buscarRuta(this.rejilla, A.x, A.z, r.paso[0], r.paso[1]);
      const vuelta = buscarRuta(this.rejilla, r.paso[0], r.paso[1], B.x, B.z);
      if (!ida || !vuelta) continue;
      const puntos = [...ida.puntos, ...vuelta.puntos.slice(1)];
      const geo = new THREE.BufferGeometry().setFromPoints(puntos.map((p) => new THREE.Vector3(p[0], p[1] + 0.15, p[2])));
      grupo.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: r.color, depthTest: false })));
      rutas.push({ ...r, largo: ida.largo + vuelta.largo });
    }
    return { grupo, rutas };
  }

  crearMarcadoresPlano() {
    const g = new THREE.Group();
    const flecha = (color) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.2, 3), new THREE.MeshBasicMaterial({ color, depthTest: false }));
      m.rotation.x = -Math.PI / 2;
      const c = new THREE.Group(); c.add(m); c.renderOrder = 10;
      return c;
    };
    g.yo = flecha(0x2f80ed); g.rival = flecha(0xeb5757);
    g.add(g.yo, g.rival);
    g.visible = false;
    this.escena.add(g);
    return g;
  }

  textoMedicion() {
    const s = this.yo.estado, r = this.rival.estado;
    const o = [s.x, s.y + alturaOjos(s), s.z];
    const d = direccionDisparo(s.yaw, s.pitch);
    const pared = rayoMundo(this.mapa.cajas, ...o, ...d, 300);
    const rv = this.rival.vivo ? rayoContraJugador(r, ...o, ...d, pared ? pared.t : 300, this.mapa.cajas.terreno) : null;
    const aMira = rv ? `${f1(rv.t)} m (rival, ${rv.zona})` : pared ? `${f1(pared.t)} m` : '—';
    const rec = this.recorrido;
    return `<b>Medición</b><br>
      Posición: x ${f1(s.x)} · z ${f1(s.z)} · altura ${f1(s.y)} m<br>
      Distancia a la mira: <b>${aMira}</b><br>
      Distancia al rival: ${f1(Math.hypot(r.x - s.x, r.z - s.z))} m<br>
      Velocidad: ${f1(Math.hypot(s.vx, s.vz))} m/s<br>
      Recorrido desde la salida: <b>${f1(rec.t)} s · ${f1(rec.metros)} m</b>${rec.activo ? '' : ' (detenido)'}<br>
      ${rec.hitos.slice(-6).map((h) => `· ${h}`).join('<br>')}`;
  }

  orientacionCamara(s) {
    const [sy, sp] = sacudidaCamara(this.retro, performance.now() / 1000);
    const [ty, tp] = this.temblor();
    return [s.yaw + this.retro.yaw + sy + ty, s.pitch + this.retro.pitch + sp + tp];
  }

  // Temblor de la bomba: fuerte al principio y se apaga en ~1,5 s (más suave si estalla lejos).
  temblor() {
    if (!(this.temblorBomba > 0)) return [0, 0];
    const t = performance.now() / 1000, k = this.temblorBomba * this.temblorBomba * .02;
    return [k * Math.sin(t * 47), k * Math.sin(t * 39 + 1.3)];
  }

  // Se acabaron los 2 minutos sin bajas: explota la bomba al medio del mapa (sin daño) y empieza la muerte súbita.
  explotaBomba({ x, z }) {
    this.bomba = true;
    const [d, pan] = this.posicionAudio(x, z, 0);
    this.granadasVista?.bomba(x, z);
    this.audio.bomba?.(d, pan);
    this.temblorBomba = Math.max(.5, 1.5 - d / 80);
    this.hud.centro('¡BOMBA!<small>Muerte súbita</small>', 3);
  }

  // ------------------------------------------------------------------ primera partida guiada
  pasoTutorial() {
    const t = this.tutorial, s = this.yo.estado, tactil = this.movil;
    const PASOS = [
      { texto: tactil ? 'Compra un chaleco y una granada de humo con sus botones' : `Compra un chaleco con <kbd>${teclaDe('comprar')}</kbd> y una granada de humo con <kbd>${teclaDe('humo')}</kbd>`,
        listo: () => this.cuenta.chaleco && this.cuenta.granadas?.humo > 0 },
      { texto: tactil ? 'Muévete con el joystick izquierdo: avanza unos metros' : `Muévete con ${['adelante', 'izq', 'atras', 'der'].map((a) => `<kbd>${teclaDe(a)}</kbd>`).join('')}: avanza unos metros`,
        listo: () => t.recorrido > 6 },
      { texto: tactil ? 'Corre y toca Arrastrarse para barrerte' : `Corre y pulsa <kbd>${teclaDe('arrastrarse')}</kbd> para barrerte`,
        listo: () => s.barrida > 0 },
      { texto: tactil ? 'Asómate con los botones ◀ ▶' : `Asómate con <kbd>${teclaDe('asomarIzq')}</kbd> o <kbd>${teclaDe('asomarDer')}</kbd> (mantén)`,
        listo: () => Math.abs(s.inclinacion || 0) > 0.5 },
      { texto: tactil ? 'Elige Humo. Mantén Disparar y suelta antes de 3 s' : `Selecciona el humo con <kbd>${teclaDe('humo')}</kbd>, mantén el clic y suelta antes de 3 s`, listo: () => this.practica.granadas > 0 },
      { texto: 'Busca al rival y elimínalo (está quieto)', listo: () => this.practica.bajas > 0 },
    ];
    if (t.ultimo) t.recorrido += Math.hypot(s.x - t.ultimo[0], s.z - t.ultimo[1]);
    t.ultimo = [s.x, s.z];
    if (this.fase === 'previa' && t.paso === 0) this.tFase = Math.max(this.tFase, 0.5); // compra sin apuro
    this.tiempo = Math.max(this.tiempo, 30);
    while (t.paso < PASOS.length && PASOS[t.paso].listo()) { t.paso++; this.audio.aviso?.('inicio'); }
    if (t.paso >= PASOS.length) {
      if (!t.terminado) {
        t.terminado = true;
        this.hud.tutorial?.(null);
        this.hud.centro('Primera partida completada<small>Ya sabes lo básico. ¡A jugar!</small>', 4);
        this.alTutorial?.();
      }
      return;
    }
    this.hud.tutorial?.(`<small>Paso ${t.paso + 1} de ${PASOS.length}</small>${PASOS[t.paso].texto}`);
  }

  // ------------------------------------------------------------------ cámara de la muerte
  // Guarda ~3,5 s de las dos posiciones. Al morir, en la pausa entre rondas se repite el final desde los ojos
  // del rival: se ve por dónde te vio y desde dónde te disparó.
  // Mapa de calor: tu posición cada medio segundo, dónde caíste (y desde dónde) y dónde lograste cada baja.
  registrarCalor() {
    const c = this.calor;
    if (!c || this.fase !== 'jugando') { this.vivosCalor = null; return; }
    const yo = this.yo.estado, rival = this.rival.estado, ahora = performance.now();
    if (this.yo.vivo && ahora - this.tCalor > 500 && c.ruta.length < 4000) { this.tCalor = ahora; c.ruta.push([+yo.x.toFixed(1), +yo.z.toFixed(1)]); }
    if (this.enLinea) return; // En red se conocen el autor y la víctima por el evento de muerte.
    const antes = this.vivosCalor;
    if (antes?.yo && !this.yo.vivo) c.muertes.push({ x: yo.x, z: yo.z, desde: this.rival.vivo !== false ? { x: rival.x, z: rival.z } : null });
    if (antes?.rival && this.rival.vivo === false) c.bajas.push({ x: yo.x, z: yo.z });
    this.vivosCalor = { yo: this.yo.vivo, rival: this.rival.vivo !== false };
  }

  reiniciarCamaraMuerte() {
    this.bufferMuerte = [];
    this.disparosMuerte = [];
    this.datosMuerte = this.camaraMuerte = null;
    if (this.modeloYo) this.modeloYo.grupo.visible = false;
    if (this.modeloRival) this.modeloRival.grupo.visible = true;
    if (this.remotos) for (const { modelo } of this.remotos.values()) modelo.grupo.visible = true;
    this.hud.camaraMuerte?.(false);
  }

  anotarDisparo(id, arma, golpe) {
    if (this.yo.vivo) this.disparosMuerte.push({ id, arma, golpe, t: performance.now() / 1000 });
  }

  grabarMuerte() {
    this.registrarCalor();
    if (this.camaraMuerte || this.libre || (!this.datosMuerte && (!this.yo.vivo || this.fase !== 'jugando'))) return;
    const t = performance.now() / 1000;
    const copia = sim => ({ ...sim.estado, arma: sim.arma, vivo: sim.vivo, apuntando: sim.apuntando, linterna: !!sim.linterna });
    const otros = {};
    if (this.remotos) {
      for (const [id, { sim }] of this.remotos) otros[id] = copia(sim);
    } else otros.bot = copia(this.rival);
    const cuadro = { t, yo: { ...copia(this.yo), linterna: this.linterna }, otros };
    if (this.datosMuerte) {
      this.camaraMuerte = prepararRepeticion(this.bufferMuerte, this.disparosMuerte, cuadro, this.datosMuerte);
      if (this.camaraMuerte) this.camaraMuerte.golpe = golpeDeMuerte(this.datosMuerte);
      this.datosMuerte = null;
      return;
    }
    this.bufferMuerte.push(cuadro);
    for (const lista of [this.bufferMuerte, this.disparosMuerte]) {
      while (lista.length && t - lista[0].t > 2.5) lista.shift();
    }
  }

  posarRepeticion(m, s, dt, muerto) {
    m.grupo.visible = true;
    m.grupo.position.set(s.x, s.y, s.z);
    m.grupo.rotation.y = s.yaw;
    m.equiparArma(s.arma);
    if (muerto) m.morir(this.camaraMuerte?.golpe); else if (m.muerto) m.revivir();
    const cos = Math.cos(s.yaw), sin = Math.sin(s.yaw);
    m.actualizar(dt, { ...s, mapa: this.mapa, adelante: -sin * s.vx - cos * s.vz, derecha: cos * s.vx - sin * s.vz });
  }

  brazosDe(personaje, principal) {
    const clave = personaje + '/' + principal;
    if (!this.brazosRepeticion.has(clave)) {
      const b = new BrazosPrimeraPersona(personaje, principal);
      b.escena.environment = this.escena.environment;
      b.escena.environmentIntensity = this.brazos.escena.environmentIntensity;
      ajustarTexturas(b.escena, this.calidad);
      this.brazosRepeticion.set(clave, b);
    }
    return this.brazosRepeticion.get(clave);
  }

  crearModeloYo() {
    if (this.modeloYo) return;
    this.modeloYo = new Personaje(this.idPersonaje, { sombras: this.sombras, arma: this.armaPrincipal });
    ajustarTexturas(this.modeloYo.grupo, this.calidad);
    this.escena.add(this.modeloYo.grupo);
  }

  personajesEnEscena() { return [this.modeloRival, this.modeloYo].filter(Boolean); }

  // La tarjeta gráfica prepara cada material la primera vez que lo dibuja, y eso congelaba el primer disparo y la primera
  // muerte. Aquí se dibuja todo una vez durante la carga (el primer cuadro de la partida lo tapa antes de mostrarse).
  // Queda escondida una muestra de cada efecto: si no quedara ninguna, three.js botaría su programa y habría que rehacerlo.
  prepararEfectos() {
    const s = this.yo.estado, escena = this.escena, cam = this.camara, conMuerte = !!this.modeloRival && !this.libre;
    cam.position.set(...puntoOjos(s));
    cam.rotation.set(0, s.yaw, 0);
    cam.updateMatrixWorld();
    const p = cam.localToWorld(new THREE.Vector3(0, 0, -3)).toArray(), n = [Math.sin(s.yaw), 0, Math.cos(s.yaw)];
    const brazos = [this.brazos];
    if (conMuerte) {
      this.crearModeloYo();
      this.modeloYo.grupo.position.set(p[0], s.y, p[2]);
      this.modeloYo.grupo.visible = true;
      brazos.push(this.brazosDe(this.idRival, this.armaRival));
    }
    const antes = new Set(escena.children);
    this.impactoMundo(p, n);
    this.chispas?.emitir(p, n, 1, { color: 0xfff0c0 });
    this.sangre(p);
    this.granadasVista.nube({ id: -1, x: p[0], y: p[1], z: p[2], edad: 1, duracion: 2 });
    this.granadasVista.destello(...p);
    this.trazadora(cam.position.clone(), cam.localToWorld(new THREE.Vector3(0, 0, -20)));
    for (const t of this.trazadoras) t.m.visible = true;
    const muestras = escena.children.filter((m) => !antes.has(m));

    // Sin descartar lo que queda fuera de la vista: así tampoco se pega al girar o al ver al rival por primera vez.
    const descartables = [];
    for (const e of [escena, ...brazos.map((b) => b.escena)]) {
      e.traverse((o) => { if (o.frustumCulled) { descartables.push(o); o.frustumCulled = false; } });
    }
    const ocultos = []; // el fogonazo, el cuchillo y las granadas en mano parten escondidos
    const mostrar = (o) => { if (!o.visible) { ocultos.push(o); o.visible = true; } };
    for (const b of brazos) b.escena.traverse(mostrar);
    // Los personajes con lo que traen escondido (cuchillo, fogonazo) y el foco de sus linternas.
    for (const m of this.personajesEnEscena()) m.grupo.traverse(mostrar);
    for (const f of this.linternas?.focos ?? []) f.grupo.traverse(mostrar);
    // Dos vueltas: three.js dibuja las sombras con las luces del cuadro anterior, y en el primero todavía no hay ninguna.
    // Con una sola, las sombras de cada personaje se preparaban de nuevo al verlo por primera vez y la partida se pegaba.
    for (let vuelta = 0; vuelta < 2; vuelta++) {
      this.renderer.shadowMap.needsUpdate = true;
      for (const l of this.linternas?.luces ?? []) l.shadow.needsUpdate = true;
      if (this.composer) this.composer.render(0);
      this.renderer.render(escena, cam);
    }
    for (const b of brazos) this.renderer.render(b.escena, b.camara);
    this.renderer.clear();
    for (const o of descartables) o.frustumCulled = true;
    for (const o of ocultos) o.visible = false;

    for (const m of muestras) m.visible = false;
    for (const t of this.trazadoras) t.t = null;
    for (const x of [this.chispas, this.esquirlas, this.salpicaduras]) x?.actualizar(9);
    this.efectos = [];
    this.agujeros = [];
    this.granadasVista.nubes.clear();
    this.granadasVista.destellos = [];
    this.granadasVista.limpiar();
    if (this.modeloYo) this.modeloYo.grupo.visible = false;
  }

  dibujarMuerte(dt, aspecto) {
    // En equipos se espera el cierre de la ronda para no mostrar al rival en vivo.
    const c = this.camaraMuerte;
    if (!c || !['fin', 'fin_ronda'].includes(this.fase)) return false;
    // El evento de fin puede llegar antes que la primera instantánea de la pausa.
    const restante = this.enLinea
      ? (this.instantanea?.fase === 'fin_ronda' ? this.instantanea.tFase : DUELO.pausaEntreRondas)
      : this.tFase;
    const pose = cuadroRepeticion(c, performance.now() / 1000, restante);
    if (!pose) return false;
    const autor = this.remotos?.get(c.id);
    const principal = autor?.sim.armaPrincipal ?? this.armaRival;
    this.crearModeloYo();
    if (!c.brazos) {
      const personaje = autor?.personaje ?? this.idRival;
      c.brazos = this.brazosDe(personaje, principal);
      c.brazos.subida = 1;
      this.hud.centro('', 0);
    }
    this.posarRepeticion(this.modeloYo, pose.yo, dt, pose.final);
    if (autor) {
      for (const [id, { modelo }] of this.remotos) {
        const s = pose.otros[id];
        if (id === c.id || !s) modelo.grupo.visible = false;
        else this.posarRepeticion(modelo, s, dt, !s.vivo);
      }
    } else this.modeloRival.grupo.visible = false;
    const r = pose.rival, b = c.brazos;
    this.camara.position.set(...puntoOjos(r));
    this.camara.rotation.set(r.pitch, r.yaw, -(r.inclinacion || 0) * .14);
    this.camara.fov = this.opciones.fov * (r.apuntando ? armaPorId(principal).zoom : 1);
    this.camara.aspect = aspecto;
    this.camara.updateProjectionMatrix();
    if (pose.accion) {
      if (pose.accion.arma === 'cuchillo') {
        b.cortar(pose.accion.golpe);
        this.audio.cuchillo?.(0, 0);
      } else {
        b.disparar();
        this.audio.disparo(0, 0, pose.accion.arma);
      }
    }
    this.alumbrar(r.linterna, [pose.yo, ...Object.entries(pose.otros).filter(([id]) => id !== String(c.id)).map(([, s]) => s)]
      .map((s) => ({ estado: s, encendida: s?.linterna && s.vivo && !(s === pose.yo && pose.final) })));
    b.actualizar(pose.accion ? Math.min(dt, .016) : dt, { ...r, velocidad: Math.hypot(r.vx, r.vz), aspecto });
    this.renderer.clear();
    this.renderer.render(this.escena, this.camara);
    this.renderer.clearDepth();
    this.renderer.render(b.escena, b.camara);
    this.hud.camaraMuerte?.(true, autor?.nombre ?? this.nombreRival ?? 'Rival');
    return true;
  }

  // ------------------------------------------------------------------ dibujo
  dibujar(dt) {
    this.grabarMuerte();
    if (this.marcasLibre) this.marcasLibre.actualizar(this.yo.estado, this.yo.vivo && this.medir);
    this.vidaBarrio.actualizar(dt,this.camara);
    this.cuadrosPresentados = (this.cuadrosPresentados ?? 0) + 1;
    this.clima?.actualizar(dt, this.camara);
    this.fuegos?.actualizar(dt);
    const s = this.yo.estado;
    const w = this.tamCaptura ? this.tamCaptura[0] : this.lienzo.clientWidth, h = this.tamCaptura ? this.tamCaptura[1] : this.lienzo.clientHeight;
    if (!this.tamCaptura && this.calidad.presupuesto && (this.anchoVista !== w || this.altoVista !== h)) {
      this.anchoVista = w; this.altoVista = h;
      this.aplicarImagen();
    }
    if (this.lienzo.width !== Math.floor(w * this.renderer.getPixelRatio()) || this.lienzo.height !== Math.floor(h * this.renderer.getPixelRatio())) {
      this.renderer.setSize(w, h, false);
      if (this.composer) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h); }
    }
    const aspecto = w / Math.max(1, h);
    const telescopica = this.yo.vivo && !this.vistaPlano && this.apuntando && this.yo.arma !== 'cuchillo'
      && this.yo.armaPrincipal === 'sniper' && this.brazos.apuntar > 0.75 && !this.brazos.cerrojando;

    // Rival.
    const r = this.rival.estado, mr = this.modeloRival;
    if (mr) {
      // El rival de práctica avanza a 60 pasos por segundo: entre dos pasos se dibuja en el punto intermedio.
      const v = this.pausado || this.tamCaptura ? r : poseSuave(r, this.rivalPrevio, this.acumulado / PASO);
      mr.grupo.position.set(v.x, v.y, v.z);
      mr.grupo.rotation.y = v.yaw;
      mr.equiparArma(this.rival.arma ?? this.armaRival);
      mr.actualizar(dt, {
        mapa: this.mapa, adelante: this.rival.velocidad, derecha: this.rival.velocidadLateral ?? 0,
        agachado: r.agachado, tendido: r.tendido, barrida: r.barrida, enSuelo: r.enSuelo, pitch: r.pitch, inclinacion: r.inclinacion || 0,
      });
    }

    // Cámara en primera persona (suaviza escalones y agacharse).
    const altoOjos = this.yo.vivo ? alturaOjos(s) : 0.28;
    this.ojoSuave += (s.y + altoOjos - this.ojoSuave) * (1-Math.exp(-16*dt));
    const poseVista = this.tamCaptura || this.pausado ? s : posicionSuave(s,this.posicionPrevia,this.acumulado/PASO);
    const [ojoX, , ojoZ] = this.yo.vivo ? puntoOjos(poseVista) : [s.x, 0, s.z];
    this.camara.position.set(ojoX, this.ojoSuave, ojoZ);
    const [yaw, pitch] = this.orientacionCamara(s);
    // Asomado, la cámara se ladea un poco hacia el lado.
    const deslizando = s.barrida > 0 ? Math.sin(Math.PI * Math.min(1, s.barrida / JUGADOR.duracionBarrida)) : 0;
    this.camara.rotation.set(pitch, yaw, this.yo.vivo ? -(s.inclinacion || 0) * .14 - deslizando * .045 : 0);
    const fovObjetivo = this.apuntando && !this.brazos.cerrojando ? this.opciones.fov * armaPorId(this.yo.armaPrincipal).zoom : this.opciones.fov;
    this.camara.fov += (fovObjetivo - this.camara.fov) * Math.min(1, dt * 14);
    this.camara.aspect = aspecto;
    this.camara.updateProjectionMatrix();

    if (!this.vistaPlano && this.dibujarMuerte(dt, aspecto)) {
      this.hud.actualizar(dt, { salud: 0, cargador: 0, reserva: 0, tiempo: this.tiempo, bomba: this.bomba, puntos: this.puntos,
        nombres: this.etiquetasEquipo ?? ['TÚ', this.nombreRival ?? this.idRival.toUpperCase()], arma: this.yo.arma,
        armaPrincipal: this.yo.armaPrincipal, ocultarMira: true, dispersion: 0, dinero: this.cuenta?.dinero ?? 0, tactil: this.movil,
        vista: { x: s.x, z: s.z, yaw }, humo: 0 });
      return;
    }
    const visto = this.vistaPlano ? null : this.mirarCompanero?.(dt, aspecto); // 2 vs 2: al caer se sigue al amigo vivo
    if (this.linternas) {
      const otros = this.remotos ? [...this.remotos.values()].filter((o) => o !== this.viendo).map((o) => o.sim) : [this.rival];
      this.alumbrar(visto ? !!this.viendo?.sim.linterna : this.yo.vivo && this.linterna && !this.vistaPlano,
        otros.map((sim) => ({ estado: sim.estado, encendida: sim.vivo !== false && sim.linterna })));
    }
    this.repartirSombras(dt);
    this.renderer.clear();
    const techos = this.escenario.grupo.children.filter((m) => m.userData.tipo === 'techo');
    if (this.vistaPlano) {
      const L = this.mapa.limites;
      const alto = (L.maxZ - L.minZ) / 2 + 2, ancho = Math.max(alto * aspecto, (L.maxX - L.minX) / 2 + 2);
      const altoFinal = Math.max(alto, ancho / aspecto);
      Object.assign(this.camaraPlano, { left: -altoFinal * aspecto, right: altoFinal * aspecto, top: altoFinal, bottom: -altoFinal });
      this.camaraPlano.position.set(0, 80, 0);
      this.camaraPlano.up.set(0, 0, -1);
      this.camaraPlano.lookAt(0, 0, 0);
      this.camaraPlano.updateProjectionMatrix();
      techos.forEach((t) => (t.visible = false));
      this.rutasPlano.grupo.visible = true;
      this.marcadores.visible = true;
      this.marcadores.yo.position.set(s.x, 6, s.z); this.marcadores.yo.rotation.y = s.yaw;
      this.marcadores.rival.position.set(r.x, 6, r.z); this.marcadores.rival.rotation.y = r.yaw;
      this.escena.fog = null;
      this.renderer.render(this.escena, this.camaraPlano);
      techos.forEach((t) => (t.visible = true));
      this.escena.fog = this.escenario.niebla;
      this.marcadores.visible = false;
      this.rutasPlano.grupo.visible = false;
    } else {
      this.rutasPlano.grupo.visible = this.medir;
      const limite = this.calidad.lod;
      if (this.remotos) {
        for (const r of this.remotos.values()) detalleActor(r.modelo,this.camara.position,this.mapa,limite,this.apuntando);
      } else if (!this.libre) detalleActor(mr,this.camara.position,this.mapa,limite,this.apuntando);
      if (visto) visto.modelo.grupo.visible = false; // se ve por sus ojos
      if (this.composer && !this.omitirOclusion && this.escenario.modo === 'estilo') this.composer.render(dt);
      else this.renderer.render(this.escena, this.camara);
      if (this.yo.vivo) {
        this.brazos.actualizar(dt, { arma: this.yo.arma, granada: this.granadaEnMano, inclinacion: this.yo.vivo ? s.inclinacion : 0, velocidad: Math.hypot(s.vx, s.vz), apuntando: this.apuntando, agachado: s.agachado, barrida: s.barrida, tendido: s.tendido, enSuelo: s.enSuelo, aspecto });
        // Con el ojo en la mira telescópica no se ven las manos ni el arma.
        if (!telescopica) {
          this.renderer.clearDepth();
          this.renderer.render(this.brazos.escena, this.brazos.camara);
        }
      } else if (visto && !visto.telescopica) {
        this.renderer.clearDepth();
        this.renderer.render(visto.brazos.escena, visto.brazos.camara);
      }
    }

    this.hud.actualizar(dt, {
      salud: this.yo.salud, cargador: this.yo.cargador, reserva: this.yo.reserva, tiempo: this.tiempo, bomba: this.bomba,
      puntos: this.puntos, nombres: this.etiquetasEquipo ?? ['TÚ', this.nombreRival ?? this.idRival.toUpperCase()],
      arma: this.yo.arma, armaPrincipal: this.yo.armaPrincipal, apuntando: this.apuntando, granadaEnMano: this.granadaEnMano,
      recargando: this.yo.vivo && this.yo.recarga > 0, progresoRecarga: 1 - this.yo.recarga / armaPorId(this.yo.armaPrincipal).tiempoRecarga,
      dispersion: this.dispersionActual(), ocultarMira: !this.yo.vivo || this.vistaPlano,
      telescopica, dinero: this.cuenta?.dinero ?? 0, chaleco: !!this.cuenta?.chaleco, granadas: this.cuenta?.granadas,
      cuentaObjeto: this.preparacion ? CUENTA_OBJETO - this.preparacion.t : null,
      compra: this.cuenta && !this.libre && (this.fase === 'previa' || this.movil || this.tutorial) ? this.opcionesCompra() : null, tactil: this.movil, puerta: this.puertaHud(s),
      vista: { x: s.x, z: s.z, yaw }, humo: this.granadasVista?.densidadEn(...this.camara.position.toArray()) ?? 0,
    });
    if (this.medir) this.hud.medicion(this.textoMedicion());
  }
}
