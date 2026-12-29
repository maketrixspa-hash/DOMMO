import { crearQuejido } from './quejido.js';
// Mezcla espacial con grabaciones reales (client/public/audio/FUENTES.txt). Los efectos sintetizados en Web Audio
// quedan de respaldo mientras el banco carga o si no se pudo bajar.
import { BANCO } from './bancoSonidos.js';
import { crearMusica } from './musica.js';
import { CERROJO } from './cerrojo.js';

const ARCHIVOS = {
  disparo: 'm4a1.wav',
  sniper: 'francotirador.wav',
  inicio: 'radio-inicio.wav',
  headshot: 'headshot.wav',
  vozHeadshot: 'voz-headshot.wav',
};

const DISPAROS = {
  m4a1: { brillo: 3800, chasquido: 7000, grave: 140, caida: 0.16, cola: 0.35, cuerpo: 0.75 },
  pistola: { brillo: 5200, chasquido: 8250, grave: 205, caida: 0.08, cola: 0.17, cuerpo: 0.40 },
  ak47: { brillo: 3300, chasquido: 6300, grave: 102, caida: 0.19, cola: 0.40, cuerpo: 0.94 },
  subfusil: { brillo: 5600, chasquido: 8600, grave: 170, caida: 0.06, cola: 0.14, cuerpo: 0.38 },
  escopeta: { brillo: 3400, chasquido: 6200, grave: 70, caida: 0.2, cola: 0.5, cuerpo: 1.15 },
  sniper: { brillo: 4200, chasquido: 7800, grave: 86, caida: 0.24, cola: 0.58, cuerpo: 1.05 },
};

// Grabación de fondo de cada mapa (client/public/audio/ambiente/). Se baja solo la del mapa que se juega.
export const AMBIENTES = {
  patio_ferroviario: 'tren', central_invernal: 'ventisca', torres_del_paine: 'glaciar', valle_del_glaciar: 'glaciar',
  rapa_nui: 'olas', costa_larga: 'olas', calle_volcada: 'calle', mall: 'mall', entre_dos_casas: 'campo', torre_de_agua: 'campo',
  muelle_de_vidrio: 'puerto', cerro_portuario: 'puerto', napoles: 'italia', dubai: 'dubai', el_cairo: 'nilo', egipto: 'nilo', sidney: 'sidney',
};
const CASQUILLOS = { m4a1: 'casquillo_556', ak47: 'casquillo_762', sniper: 'casquillo_762', pistola: 'casquillo_9', subfusil: 'casquillo_9' };

// Cuánto se oye cada tipo de sonido según la distancia (metros; el patio mide unos 48 × 60 m).
// Pasos: claros a pocos metros, cada vez más suaves y mudos desde 36 m. Disparos: se oyen en todo el mapa,
// más bajos y apagados (sin agudos) mientras más lejos, como en la vida real.
export const ALCANCE = {
  dolor: { lleno: 4, max: 32, curva: 1.1, filtro: 17 },
  paso: { lleno: 2, max: 36, curva: 1.26, filtro: 23 },
  impacto: { lleno: 2, max: 35, curva: 1.2, filtro: 160 },
  objeto: { lleno: 3, max: 42, curva: 1.15, filtro: 14 }, // vidrios, puertas y humo: conservan los agudos
  cuchillo: { lleno: 1.5, max: 12, curva: 1.5, filtro: 300 },
  recarga: { lleno: 1.5, max: 14, curva: 1.4, filtro: 320 }, // la recarga del rival se oye solo de cerca
  disparo: { referencia: 7, filtro: 0 }, // el disparo trae su propio filtro por distancia
  disparo_grande: { referencia: 10, filtro: 0 }, // el francotirador retumba en todo el mapa
};

// Volumen de las grabaciones (vienen niveladas), calibrado con los efectos que reemplazan.
const NIVEL = { disparo: .9, sniper: 1, cerrojo: 1.3, casquillo: .12, cuchillo: .32, recarga: .34, vacio: .24, paso: .5, rebote: .35, rotura: .5, puerta: .22, humo: .3, estallido: 1.5,
  explosion: 1.15, balazo: 1.1, quejido: 1.35, desplome: .4, silbido: 1, headshot: .95, voz: .8, linterna: .3 };
const NIVEL_ARMA = { ak47: 1.12, pistola: .95, subfusil: .85, escopeta: 1.3 };
// Cada piso conserva su carácter: el pasto y la tierra delatan menos que la grava, la chapa o el vidrio.
const NIVEL_PASO = { tierra: .5, pasto: .48, nieve: .55, hormigon: .64, baldosa: .62, madera: .82, metro: .74, metal: .74, grava: .76, agua: .84, chapa: 1.4 };

export function gananciaPorDistancia(tipo, d) {
  const a = ALCANCE[tipo];
  if (!a || d <= 0) return 1;
  if (a.referencia) return a.referencia / (a.referencia + d);
  if (d <= a.lleno) return 1;
  return Math.max(0, 1 - (d - a.lleno) / (a.max - a.lleno)) ** a.curva;
}

export class Audio {
  constructor() {
    this.ctx = null;
    this.volumen = 0.7;
    this.volumenRadio = this.volumenEfectos = 1;
    this.volumenMusica = .48;
    this.cerrarMusica = null;
    this.ruido = null;
    this.muestras = {};
    this.cargas = {};
    this.voces = new Map();
    this.proximoQuejido = new Map();
    this.banco = null;
    this.ultimaToma = {};
    this.fondo = null;
  }

  iniciar() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.maestro = this.ctx.createGain();
    this.maestro.gain.value = this.volumen;
    this.maestro.connect(this.ctx.destination);
    this.radio = this.ctx.createGain();
    this.efectos = this.ctx.createGain();
    this.musica = this.ctx.createGain();
    this.radio.connect(this.maestro);
    this.efectos.connect(this.maestro);
    this.musica.connect(this.maestro);
    this.fijarMezcla(this.volumenRadio, this.volumenEfectos);
    this.fijarVolumenMusica(this.volumenMusica);
    const n = this.ctx.sampleRate;
    this.ruido = this.ctx.createBuffer(1, n, n);
    const d = this.ruido.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // Eco de interiores: reverberación generada (ruido que decae en 1,3 s). Se abre al estar bajo techo.
    if (this.ctx.createConvolver) {
      const largo = Math.floor(n * 1.3), ir = this.ctx.createBuffer(2, largo, n);
      for (let c = 0; c < 2; c++) {
        const canal = ir.getChannelData(c);
        for (let i = 0; i < largo; i++) canal[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / largo, 2.6);
      }
      this.reverb = this.ctx.createConvolver();
      this.reverb.buffer = ir;
      this.envioEco = this.ctx.createGain();
      this.envioEco.gain.value = 0;
      this.envioEco.connect(this.reverb);
      this.reverb.connect(this.efectos);
    }
    const base = import.meta.env?.BASE_URL ?? '/';
    this.cargaBanco = this.cargarBanco(base);
    if (this.fondoPedido) this.ambiente(this.fondoPedido);
    for (const [tipo, archivo] of Object.entries(ARCHIVOS)) {
      this.cargas[tipo] = fetch(`${base}audio/${archivo}`).then((respuesta) => {
        if (!respuesta.ok) throw new Error('No se pudo cargar el audio');
        return respuesta.arrayBuffer();
      }).then((datos) => this.ctx.decodeAudioData(datos)).then((muestra) => {
        this.muestras[tipo] = muestra;
        return muestra;
      }).catch(() => null);
    }
  }

  // Todas las grabaciones cortas vienen juntas en un MP3. Cada navegador deja un silencio distinto al comienzo:
  // se mide con la primera toma, que está en un segundo conocido, y se corrige.
  async cargarBanco(base) {
    try {
      const respuesta = await fetch(`${base}audio/${BANCO.archivo}`);
      if (!respuesta.ok) return;
      const muestra = await this.ctx.decodeAudioData(await respuesta.arrayBuffer());
      const canal = muestra.getChannelData(0), hasta = Math.min(canal.length, muestra.sampleRate);
      let i = 0;
      while (i < hasta && Math.abs(canal[i]) < BANCO.umbral) i++;
      this.desfase = i < hasta ? i / muestra.sampleRate - BANCO.marca : 0;
      this.banco = muestra;
    } catch { /* sin banco siguen los efectos sintetizados */ }
  }

  // Toca una toma al azar (nunca dos veces seguidas la misma). Devuelve false si no hay grabación.
  real(nombre, destino, { ganancia = 1, velocidad = 1, demora = 0, frecuencia = null, variar = .05, dura = null } = {}) {
    const tomas = this.banco && BANCO.sonidos[nombre];
    if (!tomas?.length) return false;
    let n = Math.floor(Math.random() * tomas.length);
    if (tomas.length > 1 && n === this.ultimaToma[nombre]) n = (n + 1) % tomas.length;
    this.ultimaToma[nombre] = n;
    this.reproducir(this.banco, destino, { ganancia: ganancia * (1 - Math.random() * variar * 2), frecuencia, demora,
      velocidad: velocidad * (1 - variar + Math.random() * variar * 2), desde: Math.max(0, tomas[n][0] + this.desfase), dura: dura ?? tomas[n][1] });
    return true;
  }

  // Fondo del mapa en bucle. Con null se apaga y se libera.
  async ambiente(id) {
    const nombre = AMBIENTES[id] ?? (id ? 'campo' : null);
    this.fondoPedido = id ?? null;
    if (this.fondo?.nombre === nombre) return;
    if (this.fondo) {
      const { fuente, nivel } = this.fondo;
      nivel?.gain.setTargetAtTime(0, this.ctx.currentTime, .15);
      fuente?.stop(this.ctx.currentTime + 1);
      this.fondo = null;
    }
    if (!nombre || !this.ctx) return;
    const fondo = this.fondo = { nombre };
    try {
      const respuesta = await fetch(`${import.meta.env?.BASE_URL ?? '/'}audio/ambiente/${nombre}.mp3`);
      if (!respuesta.ok) throw new Error();
      const muestra = await this.ctx.decodeAudioData(await respuesta.arrayBuffer());
      if (this.fondo !== fondo) return; // cambió de mapa mientras cargaba
      const fuente = fondo.fuente = this.ctx.createBufferSource();
      fuente.buffer = muestra;
      fuente.loop = true; // el final repite el comienzo: el salto no se nota
      fuente.loopStart = BANCO.bucle.desde;
      fuente.loopEnd = BANCO.bucle.desde + BANCO.bucle.dura;
      fondo.filtro = this.ctx.createBiquadFilter();
      fondo.filtro.type = 'lowpass';
      fondo.filtro.frequency.value = 16000;
      fondo.nivel = this.ctx.createGain();
      fondo.nivel.gain.value = 0;
      fuente.connect(fondo.filtro); fondo.filtro.connect(fondo.nivel); fondo.nivel.connect(this.efectos);
      fuente.start(0, BANCO.bucle.desde + Math.random() * BANCO.bucle.dura);
      this.nivelarFondo();
    } catch { if (this.fondo === fondo) fondo.fallo = true; }
  }

  // Bajo techo el exterior se oye apagado; con la pestaña oculta, nada.
  nivelarFondo(dentro = this.fondoDentro) {
    this.fondoDentro = !!dentro;
    const f = this.fondo;
    if (!f?.nivel) return;
    const oculta = typeof document !== 'undefined' && document.hidden, bajoTecho = dentro && f.nombre !== 'mall';
    f.nivel.gain.setTargetAtTime(oculta ? 0 : bajoTecho ? .14 : .26, this.ctx.currentTime, .4);
    f.filtro.frequency.setTargetAtTime(bajoTecho ? 1400 : 16000, this.ctx.currentTime, .3);
  }

  fijarVolumen(v) { this.volumen = v; if (this.maestro) this.maestro.gain.value = v; }

  fijarVolumenMusica(v) { this.volumenMusica = v; if (this.musica) this.musica.gain.value = v; }

  musicaDeEspera(activa) {
    if (!this.ctx || activa === !!this.cerrarMusica) return;
    if (activa) this.cerrarMusica = crearMusica(this, this.musica);
    else { this.cerrarMusica(); this.cerrarMusica = null; }
  }

  fijarMezcla(radio, efectos) {
    this.volumenRadio = radio;
    this.volumenEfectos = efectos;
    if (this.radio) this.radio.gain.value = radio;
    if (this.efectos) this.efectos.gain.value = efectos;
  }

  async probar(mostrar) {
    this.iniciar();
    if (!this.ctx) { mostrar('Audio no disponible en este navegador.'); return; }
    const prueba = (this.prueba = Symbol());
    this.aviso('inicio');
    mostrar('Radio · inicio de ronda');
    const pasos = [
      ['Tierra · izquierda despejada', 'tierra', 5, -.8, false],
      ['Hormigón · derecha detrás del muro', 'hormigon', 6, .8, true],
      ['Metal · entrepiso', 'metal', 7, .1, true],
    ];
    for (const [texto, ...paso] of pasos) {
      await new Promise((ok) => setTimeout(ok, 1050));
      if (this.prueba !== prueba) return;
      mostrar(texto);
      this.paso(...paso);
    }
    await new Promise(ok => setTimeout(ok, 800));
    if (this.prueba !== prueba) return;
    mostrar('Daño de personaje · canal de efectos');
    this.quejido(2, 0, false, 'vega', 'prueba');
  }

  paisaje(id, dentro, velocidad) {
    if (!this.ctx) return;
    const t=this.ctx.currentTime;
    this.fatiga = Math.min(1,Math.max(0,(this.fatiga ?? 0)+(velocidad>4 ? .105 : -.032)));
    if (this.fatiga>.23 && t>=(this.respiro ?? 0)) {
      this.respiro=t+1.65-this.fatiga*.65;
      for (const [inicio,frec] of [[0,970],[.44,520]]) this.rafaga(this.efectos,t+inicio,.39,
        {frec,tipo:'bandpass',q:.85,ganancia:.17*this.fatiga,caida:.24});
    }
    if (this.fondo?.nombre !== (AMBIENTES[id] ?? 'campo')) this.ambiente(id);
    this.nivelarFondo(dentro);
    if (!this.fondo?.fallo || t < (this.paisajeHasta ?? 0)) return; // de aquí en adelante, respaldo sin grabación
    this.paisajeHasta=t+9+Math.random()*7;
    const g=dentro?.025:.08;
    const notas={cerro_portuario:[187,278,194],napoles:[660,990,1320],dubai:[122,170],el_cairo:[1350,1570,1210],sidney:[1770,1350,1660],muelle_de_vidrio:[155,231]}[id];
    if(notas) notas.forEach((f,i)=>this.tono(this.efectos,t+i*(id==='napoles'?.016:.24),{
      frec:f,hasta:f*(f>1200?.72:1),dur:id==='napoles'?2.2:f>1200?.28:1.15,ganancia:g/(i+1)}));
    if(id==='cerro_portuario')this.tono(this.efectos,t+1.7,{frec:1340,hasta:740,dur:.54,ganancia:g*.55});
    const viento=Array.from(id).reduce((n,c)=>n+c.charCodeAt(0),0);
    this.rafaga(this.efectos,t,2.4,{frec:220+viento%620,tipo:'bandpass',ganancia:g*.52,caida:1.7});
  }

  firmaIntro() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + .05;
    this.tono(this.maestro, t, { frec: 98, hasta: 49, dur: .44, ganancia: .21 });
    this.tono(this.maestro, t + .21, { frec: 196, dur: .28, tipo: 'triangle', ganancia: .14 });
    this.tono(this.maestro, t + .43, { frec: 294, hasta: 392, dur: .42, tipo: 'triangle', ganancia: .13 });
    this.rafaga(this.maestro, t + .44, .18, { frec: 1900, tipo: 'bandpass', ganancia: .08, caida: .15 });
  }

  // Ganancia con paneo, atenuación y pérdida de agudos según la distancia y el tipo de sonido.
  // Devuelve null si a esa distancia ya no se oye.
  salida(distancia = 0, pan = 0, tipo = 'impacto', tapado = false) {
    const ganancia = gananciaPorDistancia(tipo, distancia) * (tapado ? .42 : 1);
    if (ganancia < 0.01) return null;
    const g = this.ctx.createGain();
    g.gain.value = ganancia;
    let salidaG = g;
    const filtro = ALCANCE[tipo]?.filtro;
    if (tapado || (filtro && distancia > 2)) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = tapado ? Math.max(550, 1600 - distancia * 26) : Math.max(700, 12000 - distancia * filtro * 18);
      g.connect(f); salidaG = f;
    }
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan)) * Math.min(1, distancia / 3); // muy cerca suena centrado
      salidaG.connect(p); p.connect(this.efectos);
    } else salidaG.connect(this.efectos);
    if (this.envioEco) salidaG.connect(this.envioEco);
    return g;
  }

  // Bajo techo (bodegas, salas, galerías) los sonidos rebotan: más eco cuanto más cerrado.
  fijarInterior(cantidad) {
    if (!this.envioEco) return;
    const objetivo = Math.max(0, Math.min(1, cantidad)) * 0.32;
    this.envioEco.gain.setTargetAtTime(objetivo, this.ctx.currentTime, 0.25);
  }

  rafaga(destino, t, dur, { frec = 1200, q = 0.8, tipo = 'lowpass', ganancia = 1, caida = 0.06 }) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.ruido;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = this.ctx.createBiquadFilter();
    f.type = tipo; f.frequency.value = frec; f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(ganancia, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + caida);
    src.connect(f); f.connect(g); g.connect(destino);
    src.start(t, Math.random() * 0.5, dur);
  }

  tono(destino, t, { frec = 440, hasta = null, dur = 0.1, tipo = 'sine', ganancia = 0.5 }) {
    const o = this.ctx.createOscillator();
    o.type = tipo;
    o.frequency.setValueAtTime(frec, t);
    if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(ganancia, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(destino);
    o.start(t); o.stop(t + dur + 0.02);
  }

  reproducir(muestra, destino, { ganancia = 1, frecuencia = null, velocidad = 1, demora = 0, desde = 0, dura = null } = {}) {
    const fuente = this.ctx.createBufferSource();
    fuente.buffer = muestra;
    fuente.playbackRate.value = velocidad;
    const nivel = this.ctx.createGain();
    nivel.gain.value = ganancia;
    fuente.connect(nivel);
    if (frecuencia) {
      const filtro = this.ctx.createBiquadFilter();
      filtro.type = 'lowpass';
      filtro.frequency.value = frecuencia;
      nivel.connect(filtro);
      filtro.connect(destino);
    } else nivel.connect(destino);
    if (dura) fuente.start(this.ctx.currentTime + demora, desde, dura);
    else fuente.start(this.ctx.currentTime + demora);
  }

  disparo(distancia = 0, pan = 0, id = 'm4a1', tapado = false) {
    if (!this.ctx) return;
    const sniper = id === 'sniper', s = this.salida(distancia, pan, sniper ? 'disparo_grande' : 'disparo', tapado);
    if (!s) return;
    const lejos = Math.min(1, distancia / 50);
    const grande = sniper && this.muestras.sniper;
    if (grande) this.reproducir(grande, s, { ganancia: NIVEL.sniper, velocidad: .985 + Math.random() * .03, frecuencia: distancia > 2 ? 14000 - lejos * 10500 : null });
    if (grande || this.real('disparo_' + id, s, { ganancia: NIVEL.disparo * (NIVEL_ARMA[id] ?? 1), variar: .025, frecuencia: distancia > 2 ? 10000 - lejos * 8200 : null })) {
      // De cerca se oye también el mecanismo y el casquillo al caer.
      if (distancia < 9 && !tapado) {
        const cerca = 1 - distancia / 9;
        if (id === 'escopeta') this.real('corredera', s, { ganancia: .5 * cerca, demora: .3 });
        if (sniper) this.real('cerrojo', s, { ganancia: NIVEL.cerrojo * cerca, demora: CERROJO.abre, variar: .015 });
        if (CASQUILLOS[id]) this.real(CASQUILLOS[id], s, { ganancia: NIVEL.casquillo * cerca, demora: (sniper ? .95 : .42) + Math.random() * .1 });
      }
      return;
    }
    if (id === 'm4a1' && this.muestras.disparo) {
      this.reproducir(this.muestras.disparo, s, {
        ganancia: 0.82,
        frecuencia: distancia > 2 ? 10000 - lejos * 8200 : null,
        velocidad: 0.975 + Math.random() * 0.05,
      });
      return;
    }
    const t = this.ctx.currentTime;
    const perfil = DISPAROS[id] ?? DISPAROS.m4a1;
    this.rafaga(s, t, perfil.caida + 0.08, { frec: perfil.brillo * (1 - lejos * 0.68), ganancia: 0.85, caida: perfil.caida + lejos * 0.08 });
    this.rafaga(s, t, 0.05, { frec: perfil.chasquido, tipo: 'highpass', ganancia: 0.45 * (1 - lejos), caida: 0.026 });
    this.tono(s, t, { frec: perfil.grave, hasta: perfil.grave * 0.37, dur: perfil.caida, ganancia: perfil.cuerpo });
    // Reflexión corta del patio, con distinta duración por arma.
    this.rafaga(s, t + perfil.caida * 0.52, perfil.cola, { frec: 1050 - lejos * 400, ganancia: 0.16, caida: perfil.cola });
  }

  cuchillo(distancia = 0, pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, s = this.salida(distancia, pan, 'cuchillo');
    if (!s || this.real('cuchillo', s, { ganancia: NIVEL.cuchillo })) return;
    this.rafaga(s, t, 0.16, { frec: 1400, tipo: 'bandpass', q: 0.7, ganancia: 0.42, caida: 0.12 });
    this.rafaga(s, t + 0.015, 0.10, { frec: 3400, tipo: 'bandpass', q: 1.4, ganancia: 0.13, caida: 0.08 });
  }

  vacio() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, s = this.salida();
    if (this.real('vacio', s, { ganancia: NIVEL.vacio })) return;
    this.rafaga(s, t, 0.03, { frec: 3000, tipo: 'bandpass', q: 4, ganancia: 0.6, caida: 0.02 });
  }

  recarga(duracion = 2.3, distancia = 0, pan = 0, tapado = false, arma = 'm4a1') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, s = distancia ? this.salida(distancia, pan, 'recarga', tapado) : this.salida();
    if (!s) return;
    if (this.banco) {
      const final = { escopeta: 'corredera', sniper: 'cerrojo' }[arma] ?? 'amartillar';
      this.real('cargador_sale', s, { ganancia: NIVEL.recarga * .8, demora: duracion * .18 });
      this.real('cargador_entra', s, { ganancia: NIVEL.recarga, demora: duracion * .62 });
      this.real(final, s, { ganancia: NIVEL.recarga, demora: duracion * .84 });
      return;
    }
    const clic = (dt, f, g = 0.7) => this.rafaga(s, t + dt, 0.04, { frec: f, tipo: 'bandpass', q: 3, ganancia: g, caida: 0.04 });
    clic(duracion * 0.2, 1800); clic(duracion * 0.24, 1200);
    clic(duracion * 0.7, 2200); clic(duracion * 0.74, 1500, 0.9);
    clic(duracion * 0.88, 2600); clic(duracion * 0.92, 1900, 0.9);
  }

  paso(superficie, distancia = 0, pan = 0, tapado = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, s = this.salida(distancia, pan, 'paso', tapado);
    if (!s || this.real('paso_' + superficie, s, { ganancia: NIVEL.paso * (NIVEL_PASO[superficie] ?? 1), variar: .06 })) return;
    if (superficie === 'metal' || superficie === 'metro') {
      this.tono(s, t, { frec: 380 + Math.random() * 60, dur: .08, ganancia: .12, tipo: 'square' });
      this.rafaga(s, t, .06, { frec: 2500, tipo: 'bandpass', q: 2, ganancia: .25, caida: .06 });
    } else if (superficie === 'hormigon' || superficie === 'baldosa') {
      this.tono(s, t, { frec: 125, hasta: 65, dur: .06, ganancia: .13 });
      this.rafaga(s, t, .06, { frec: 1500, tipo: 'bandpass', ganancia: .25, caida: .045 });
    } else if (superficie === 'madera') { // golpe hueco de tablas
      this.tono(s, t, { frec: 210 + Math.random() * 30, hasta: 140, dur: .09, ganancia: .2, tipo: 'triangle' });
      this.rafaga(s, t, .05, { frec: 900, tipo: 'bandpass', q: 1.5, ganancia: .2, caida: .05 });
    } else if (superficie === 'nieve') { // crujido suave
      this.rafaga(s, t, .14, { frec: 3200 + Math.random() * 800, tipo: 'bandpass', q: .9, ganancia: .22, caida: .12 });
      this.rafaga(s, t + .02, .1, { frec: 500, ganancia: .12, caida: .09 });
    } else if (superficie === 'grava') { // crujido de piedras: se oye aunque se camine
      this.rafaga(s, t, .16, { frec: 1700 + Math.random() * 900, tipo: 'bandpass', q: .6, ganancia: .42, caida: .14 });
      this.rafaga(s, t + .04, .1, { frec: 600, ganancia: .18, caida: .08 });
    } else if (superficie === 'vidrio') { // vidrio molido bajo la bota
      this.rafaga(s, t, .12, { frec: 4800, tipo: 'highpass', ganancia: .35, caida: .1 });
      for (let i = 0; i < 3; i++) this.tono(s, t + .02 + i * .03, { frec: 3000 + Math.random() * 2500, dur: .03, ganancia: .07, tipo: 'triangle' });
    } else if (superficie === 'chapa') { // lámina que retumba
      this.tono(s, t, { frec: 160 + Math.random() * 40, hasta: 110, dur: .22, ganancia: .2, tipo: 'square' });
      this.rafaga(s, t, .08, { frec: 2200, tipo: 'bandpass', q: 3, ganancia: .3, caida: .07 });
    } else if (superficie === 'agua') { // chapoteo
      this.rafaga(s, t, .2, { frec: 1800 + Math.random() * 900, tipo: 'bandpass', q: .7, ganancia: .32, caida: .18 });
      this.tono(s, t + .03, { frec: 520, hasta: 900, dur: .07, ganancia: .06 });
    } else this.rafaga(s, t, .085, { frec: 710 + Math.random() * 320, ganancia: .30, caida: .075 });
  }

  // Le diste en la cabeza: casco, crujido y golpe, siempre al frente y sin perder fuerza con la distancia, para que
  // confirme el acierto. Llega un instante después del disparo propio, que si no lo taparía.
  headshot(letal = false, arma = 'm4a1') {
    if (!this.ctx) return;
    const demora = arma === 'sniper' ? .13 : .07;
    this.golpeCabeza({ ganancia: letal ? 1 : .75, demora });
    // El locutor dice «headshot» después del golpe. En una ráfaga no se pisa a sí mismo.
    const t = this.ctx.currentTime, voz = this.muestras.vozHeadshot;
    if (!voz || t < (this.proximaVoz ?? 0)) return;
    this.proximaVoz = t + 1.1;
    this.reproducir(voz, this.radio, { ganancia: NIVEL.voz, demora: demora + .12 });
  }

  // Clic del interruptor de la linterna propia.
  linterna(encendida = true) {
    if (this.ctx) this.real('vacio', this.salida(), { ganancia: NIVEL.linterna, velocidad: encendida ? 1.5 : 1.3 });
  }

  golpeCabeza({ ganancia = 1, demora = 0 } = {}) {
    const t = this.ctx.currentTime;
    if (t - (this.ultimoHeadshot ?? -1) < .08) return; // perdigones: un solo golpe
    this.ultimoHeadshot = t;
    const s = this.salida(), nivel = NIVEL.headshot * ganancia;
    if (this.muestras.headshot) this.reproducir(this.muestras.headshot, s, { ganancia: nivel, velocidad: .97 + Math.random() * .06, demora });
    else this.real('balazo_cabeza', s, { ganancia: nivel * 1.3, demora });
  }

  impactoPared(distancia = 0, pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, s = this.salida(distancia, pan, 'impacto');
    if (!s) return;
    if (Math.random() < .22) this.real('rebote', s, { ganancia: NIVEL.rebote }); // solo algunos tiros rebotan silbando
    this.rafaga(s, t, 0.06, { frec: 2400, tipo: 'bandpass', q: 1.5, ganancia: 0.3, caida: 0.05 });
  }

  // Vidrio que se triza y cae, o madera que se astilla al romperse una cobertura.
  rotura(material = 'vidrio', distancia = 0, pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, s = this.salida(distancia, pan, 'objeto');
    if (!s) return;
    if (this.real(material === 'vidrio' ? 'vidrio_roto' : 'madera_rota', s, { ganancia: NIVEL.rotura })) return;
    if (material === 'vidrio') {
      this.rafaga(s, t, 0.12, { frec: 5200, tipo: 'highpass', q: 0.7, ganancia: 0.55, caida: 0.1 });
      for (let i = 0; i < 6; i++) this.tono(s, t + 0.05 + i * 0.045, { frec: 2800 + ((i * 937) % 2400), dur: 0.05, ganancia: 0.12, tipo: 'triangle' });
    } else {
      this.rafaga(s, t, 0.18, { frec: 700, tipo: 'bandpass', q: 0.9, ganancia: 0.6, caida: 0.15 });
      this.rafaga(s, t + 0.08, 0.25, { frec: 320, tipo: 'lowpass', ganancia: 0.4, caida: 0.22 });
    }
  }

  // Puerta corrediza: chirrido corto y golpe al llegar al tope.
  puerta(abierta = true, distancia = 0, pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, s = this.salida(distancia, pan, 'objeto');
    if (!s || this.real('puerta', s, { ganancia: NIVEL.puerta, velocidad: abierta ? 1 : .94 })) return;
    this.tono(s, t, { frec: abierta ? 380 : 300, hasta: abierta ? 260 : 420, dur: 0.32, ganancia: 0.12, tipo: 'sawtooth' });
    this.rafaga(s, t + 0.34, 0.08, { frec: 260, tipo: 'lowpass', ganancia: 0.5, caida: 0.07 });
  }

  // Granadas: lanzamiento (seguro y silbido), humo saliendo, estallido de la cegadora y pitido al quedar ciego.
  lanzar(distancia = 0, pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, s = this.salida(distancia, pan, 'cuchillo');
    if (!s) return;
    this.rafaga(s, t, 0.03, { frec: 3200, tipo: 'bandpass', q: 5, ganancia: 0.35, caida: 0.03 });
    this.rafaga(s, t + 0.05, 0.22, { frec: 900, tipo: 'bandpass', q: 0.8, ganancia: 0.3, caida: 0.2 });
  }

  humo(distancia = 0, pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, s = this.salida(distancia, pan, 'objeto');
    if (!s || this.real('humo', s, { ganancia: NIVEL.humo })) return;
    this.rafaga(s, t, 0.08, { frec: 600, ganancia: 0.5, caida: 0.08 });
    for (let i = 0; i < 6; i++) this.rafaga(s, t + 0.05 + i * 0.4, 0.5, { frec: 3800, tipo: 'highpass', ganancia: 0.16 * (1 - i / 7), caida: 0.48 });
  }

  estallido(distancia = 0, pan = 0) {
    if (!this.ctx) return;
    const s = this.salida(distancia, pan, 'disparo');
    if (!s) return;
    const t = this.ctx.currentTime, lejos = Math.min(1, distancia / 50);
    if (this.real('estallido', s, { ganancia: NIVEL.estallido, frecuencia: distancia > 4 ? 11000 - lejos * 8000 : null })) return;
    this.rafaga(s, t, 0.4, { frec: 4500 * (1 - lejos * 0.7), ganancia: 1, caida: 0.35 });
    this.tono(s, t, { frec: 95, hasta: 38, dur: 0.45, ganancia: 0.9 });
    this.rafaga(s, t + 0.18, 0.45, { frec: 900, ganancia: 0.22, caida: 0.45 });
  }

  // Bomba del fin del tiempo: estampido grave que se oye en todo el mapa y un retumbo largo.
  bomba(distancia = 0, pan = 0) {
    if (!this.ctx) return;
    const s = this.salida(Math.min(distancia, 25), pan, 'disparo');
    if (!s) return;
    const t = this.ctx.currentTime;
    if (this.real('explosion', s, { ganancia: NIVEL.explosion, variar: 0 })) {
      this.tono(s, t, { frec: 70, hasta: 24, dur: 1.6, ganancia: .8 }); // retumbo que el micrófono no alcanza a tomar
      return;
    }
    this.rafaga(s, t, 0.9, { frec: 2600, ganancia: 1, caida: 0.8 });
    this.tono(s, t, { frec: 70, hasta: 24, dur: 1.6, ganancia: 1 });
    this.rafaga(s, t + 0.25, 1.8, { frec: 380, ganancia: 0.45, caida: 1.7 });
  }

  pitido(segundos = 2, intensidad = 1) {
    if (!this.ctx || intensidad <= 0) return;
    const t = this.ctx.currentTime;
    this.tono(this.maestro, t, { frec: 3900, dur: Math.max(0.3, segundos), ganancia: 0.08 * intensidad });
  }

  social(tipo) {
    if (!this.ctx) return;
    const notas = tipo === 'invitacion' ? [523, 784, 1047] : [880, 659];
    notas.forEach((frec,i) => this.tono(this.efectos, this.ctx.currentTime + i * .135,
      { frec, dur: i === notas.length - 1 ? .34 : .15, ganancia: .18, tipo: 'sine' }));
  }

  // Separar la voz del transitorio del disparo. En 2v2 cada jugador tiene su propia pausa.
  quejido(distancia, pan, tapado, personaje = 'vega', id = personaje, golpe = 'balazo') {
    if (!this.ctx || tapado || distancia >= ALCANCE.dolor.max) return;
    const t = this.ctx.currentTime;
    if (t < (this.proximoQuejido.get(id) ?? 0)) return;
    const salida = this.salida(distancia, pan, 'dolor');
    if (!salida) return;
    this.proximoQuejido.set(id, t + .29);
    for (const [jugador, hasta] of this.proximoQuejido) {
      if (hasta <= t) this.proximoQuejido.delete(jugador);
    }
    const agudo = personaje === 'condor';
    const voz = { vega: .97, risco: .9, andes: 1.06, condor: 1 }[personaje] ?? 1;
    if (golpe) this.real(golpe, salida, { ganancia: NIVEL.balazo });
    if (this.real(agudo ? 'quejido_mujer' : 'quejido_hombre', salida, { ganancia: NIVEL.quejido, velocidad: voz, demora: .07 })) return;
    if (!this.voces.has(agudo)) this.voces.set(agudo, crearQuejido(this.ctx, agudo));
    const tono = { vega: 1, risco: .9, andes: 1.08, condor: 1 }[personaje] ?? 1;
    this.reproducir(this.voces.get(agudo), salida, {
      velocidad: tono * (.95 + Math.random() * .1), ganancia: .95, demora: .06,
    });
  }

  // Recibir un balazo: golpe en el cuerpo, quejido y un golpe grave para sentirlo aunque haya ruido.
  dolor(personaje, golpe = 'balazo') {
    if (!this.ctx) return;
    const cabeza = golpe === 'balazo_cabeza';
    if (cabeza) this.golpeCabeza({ ganancia: .8 });
    this.quejido(0, 0, false, personaje, 'propio', cabeza ? null : golpe);
    this.tono(this.salida(), this.ctx.currentTime, { frec: 90, hasta: 50, dur: .13, ganancia: .44 });
  }

  // Un cuerpo que cae al suelo.
  desplome(distancia = 0, pan = 0, tapado = false) {
    const s = this.ctx && this.salida(distancia, pan, 'paso', tapado);
    if (s) this.real('desplome', s, { ganancia: NIVEL.desplome, demora: .32 });
  }

  // Bala que pasa al lado de la cabeza sin dar: chasquido y zumbido que cruzan el oído por donde pasó (ver balaCerca.js).
  // No usa salida(): esa centra lo que suena muy cerca, y aquí lo importante es el lado.
  silbido({ cerca, pan }) {
    const t = this.ctx?.currentTime;
    if (t === undefined || t - (this.ultimoSilbido ?? -1) < .045) return; // perdigones y ráfagas: uno a la vez
    this.ultimoSilbido = t;
    const g = this.ctx.createGain(), nivel = .3 + .7 * cerca;
    g.gain.value = nivel;
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner(), [llega, pasa, seVa] = pan.map((x) => Math.max(-.95, Math.min(.95, x)));
      p.pan.setValueAtTime(llega, t);
      p.pan.linearRampToValueAtTime(pasa, t + .06);
      p.pan.linearRampToValueAtTime(seVa, t + .34);
      g.connect(p); p.connect(this.efectos);
    } else g.connect(this.efectos);
    if (this.envioEco) g.connect(this.envioEco);
    if (this.real('silbido', g, { ganancia: NIVEL.silbido, velocidad: .94 + .14 * cerca })) return;
    this.rafaga(g, t, .05, { frec: 5200, tipo: 'highpass', ganancia: .5, caida: .03 });
    this.rafaga(g, t + .03, .3, { frec: 3600, tipo: 'bandpass', q: 2.2, ganancia: .55, caida: .24 });
  }

  aviso(tipo = 'inicio') {
    if (!this.ctx) return;
    if (tipo === 'inicio') {
      const reproducirVoz = (muestra) => this.reproducir(muestra, this.radio, { ganancia: 0.9 });
      if (this.muestras[tipo]) reproducirVoz(this.muestras[tipo]);
      else {
        const pedido = performance.now();
        this.cargas[tipo]?.then((muestra) => {
          if (muestra && performance.now() - pedido < 1500) reproducirVoz(muestra);
        });
      }
      return;
    }
    const t = this.ctx.currentTime, s = this.salida();
    const notas = { tic: [1000], victoria: [523, 659, 784, 1046], compra: [740, 988] }[tipo] || [660];
    notas.forEach((f, i) => this.tono(s, t + i * 0.13, { frec: f, dur: 0.12, ganancia: 0.25, tipo: 'square' }));
  }
}
