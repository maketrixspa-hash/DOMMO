// Voz con el rival: el audio va directo entre los dos jugadores (WebRTC). El servidor del duelo solo pasa las
// señales para conectarlos (oferta, respuesta y candidatos). El lado A ofrece y el lado B responde, así nunca
// se cruzan dos ofertas. La conexión de audio se negocia una sola vez; el micrófono entra y sale con
// replaceTrack y enabled, sin renegociar. Modos: 'pulsar' (mantener K o el botón Hablar), 'abierto' y 'apagado'.
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
const REINTENTOS_LISTO = 5;
const UMBRAL_HABLA = 0.018;

export const MODOS_VOZ = ['pulsar', 'abierto', 'apagado'];

export class Voz extends EventTarget {
  #red;
  #pc = null;
  #transceptor = null;
  #pendientes = [];
  #rival = null;
  #pista = null;
  #pidiendo = null;
  #pulsado = false;
  #error = null;
  #audio;
  #ctx = null;
  #medidor = null;
  #hablaRival = false;
  #ultimaVoz = 0;
  #reintento = null;
  #listos = 0;
  modo = 'pulsar';
  volumen = 1;

  constructor(red) {
    super();
    this.#red = red;
    this.#audio = document.createElement('audio');
    this.#audio.autoplay = true;
    this.#audio.playsInline = true;
    this.#audio.hidden = true;
    document.body.append(this.#audio);
    red.addEventListener('voz', ({ detail }) => { this.#recibir(detail).catch(() => {}); });
  }

  static disponible() {
    return typeof RTCPeerConnection === 'function' && !!navigator.mediaDevices?.getUserMedia;
  }

  get estado() {
    return {
      modo: this.modo,
      conectada: this.#pc?.connectionState === 'connected',
      fallida: this.#pc?.connectionState === 'failed',
      transmitiendo: !!this.#pista?.enabled && this.modo !== 'apagado',
      hablaRival: this.#hablaRival,
      error: this.#error,
      activa: !!this.#rival,
    };
  }

  configurar({ modo, volumen } = {}) {
    if (Number.isFinite(volumen)) {
      this.volumen = Math.min(1, Math.max(0, volumen));
      this.#audio.volume = this.volumen;
    }
    if (MODOS_VOZ.includes(modo) && modo !== this.modo) {
      this.modo = modo;
      this.#error = null;
      if (modo === 'apagado') this.cerrar();
      else {
        if (modo === 'abierto' && this.#rival) this.#pedirMicrofono();
        this.#actualizarPista();
      }
      this.#avisar();
    }
  }

  // Con cada estado de la sala: conecta con el rival cuando aparece (o cambia).
  actualizar(sala, rival) {
    if (this.modo === 'apagado' || !Voz.disponible() || !sala || !rival || rival === this.#rival) return;
    // La oferta del lado A pudo llegar antes que el primer estado: se conserva esa conexión.
    if (!this.#rival && sala.lado === 'B' && this.#pc?.remoteDescription) {
      this.#rival = rival;
      if (this.modo === 'abierto') this.#pedirMicrofono();
      this.#avisar();
      return;
    }
    this.#cerrarConexion();
    this.#rival = rival;
    this.#listos = 0;
    if (this.modo === 'abierto') this.#pedirMicrofono();
    if (sala.lado === 'A') this.#ofertar().catch(() => {});
    else this.#anunciar();
    this.#avisar();
  }

  // Pulsar para hablar (tecla K o botón táctil).
  hablar(activo) {
    if (this.#pulsado === activo) return;
    this.#pulsado = activo;
    this.#ctx?.resume?.().catch(() => {});
    if (activo && this.modo === 'pulsar' && this.#rival && !this.#pista) this.#pedirMicrofono();
    this.#actualizarPista();
    this.#avisar();
  }

  cerrar() {
    if (this.#rival) this.#red.enviarVoz({ tipo: 'fin' });
    this.#cerrarConexion();
    this.#rival = null;
    this.#pulsado = false;
    this.#soltarMicrofono();
    this.#avisar();
  }

  // ------------------------------------------------------------------ señales
  #anunciar() {
    clearTimeout(this.#reintento);
    if (!this.#rival || this.#pc?.remoteDescription || this.#listos >= REINTENTOS_LISTO) return;
    this.#listos++;
    this.#red.enviarVoz({ tipo: 'listo' });
    this.#reintento = setTimeout(() => this.#anunciar(), 4000);
  }

  async #ofertar() {
    const pc = this.#nuevaConexion();
    this.#transceptor = pc.addTransceiver('audio', { direction: 'sendrecv' });
    await this.#aplicarPista();
    const oferta = await pc.createOffer();
    if (pc !== this.#pc) return;
    await pc.setLocalDescription(oferta);
    this.#red.enviarVoz({ tipo: 'oferta', sdp: pc.localDescription.toJSON() });
  }

  async #recibir(d) {
    if (this.modo === 'apagado' || !Voz.disponible()) return;
    const ofertante = this.#red.sala?.lado === 'A';
    switch (d.tipo) {
      case 'listo':
        if (ofertante && this.#rival) await this.#ofertar();
        break;
      case 'oferta': {
        if (ofertante || !d.sdp) return;
        clearTimeout(this.#reintento);
        const pc = this.#nuevaConexion();
        await pc.setRemoteDescription(d.sdp);
        if (pc !== this.#pc) return;
        this.#transceptor = pc.getTransceivers()[0] ?? null;
        if (this.#transceptor) this.#transceptor.direction = 'sendrecv';
        if (this.modo === 'abierto') this.#pedirMicrofono();
        await this.#aplicarPista();
        const respuesta = await pc.createAnswer();
        if (pc !== this.#pc) return;
        await pc.setLocalDescription(respuesta);
        this.#red.enviarVoz({ tipo: 'respuesta', sdp: pc.localDescription.toJSON() });
        await this.#vaciarPendientes(pc);
        break;
      }
      case 'respuesta': {
        const pc = this.#pc;
        if (!ofertante || !d.sdp || pc?.signalingState !== 'have-local-offer') return;
        await pc.setRemoteDescription(d.sdp);
        await this.#vaciarPendientes(pc);
        break;
      }
      case 'ice': {
        const pc = this.#pc;
        if (!pc || !d.c) return;
        if (pc.remoteDescription) await pc.addIceCandidate(d.c).catch(() => {});
        else this.#pendientes.push(d.c);
        break;
      }
      case 'fin':
        this.#cerrarConexion();
        this.#rival = null; // el próximo estado con rival vuelve a conectar
        this.#avisar();
        break;
    }
  }

  async #vaciarPendientes(pc) {
    const lista = this.#pendientes;
    this.#pendientes = [];
    for (const c of lista) if (pc === this.#pc) await pc.addIceCandidate(c).catch(() => {});
  }

  #nuevaConexion() {
    this.#cerrarConexion();
    const pc = new RTCPeerConnection({ iceServers: ICE });
    this.#pc = pc;
    this.#pendientes = [];
    pc.onicecandidate = (e) => {
      if (e.candidate && pc === this.#pc) this.#red.enviarVoz({ tipo: 'ice', c: e.candidate.toJSON() });
    };
    pc.ontrack = (e) => {
      if (pc !== this.#pc) return;
      const flujo = e.streams[0] ?? new MediaStream([e.track]);
      this.#audio.srcObject = flujo;
      this.#audio.volume = this.volumen;
      this.#audio.play().catch(() => {});
      this.#medirRival(flujo);
    };
    pc.onconnectionstatechange = () => {
      if (pc !== this.#pc) return;
      // Sin conexión directa: el lado A vuelve a ofrecer (nueva ronda de candidatos).
      if (pc.connectionState === 'failed' && this.#red.sala?.lado === 'A' && this.#rival) {
        clearTimeout(this.#reintento);
        this.#reintento = setTimeout(() => { if (this.#rival) this.#ofertar().catch(() => {}); }, 3000);
      }
      this.#avisar();
    };
    return pc;
  }

  #cerrarConexion() {
    clearTimeout(this.#reintento);
    this.#reintento = null;
    const pc = this.#pc;
    this.#pc = null;
    this.#transceptor = null;
    this.#pendientes = [];
    if (pc) { pc.ontrack = pc.onicecandidate = pc.onconnectionstatechange = null; pc.close(); }
    this.#audio.srcObject = null;
    clearInterval(this.#medidor);
    this.#medidor = null;
    this.#hablaRival = false;
  }

  // ------------------------------------------------------------------ micrófono
  #pedirMicrofono() {
    if (this.#pista || this.#pidiendo || this.modo === 'apagado') return this.#pidiendo;
    this.#pidiendo = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      .then((flujo) => {
        const pista = flujo.getAudioTracks()[0];
        if (this.modo === 'apagado' || !this.#rival) { pista?.stop(); return; }
        this.#pista = pista;
        this.#error = null;
        this.#actualizarPista();
      })
      .catch((e) => { this.#error = e?.name === 'NotAllowedError' ? 'permiso' : 'sin_microfono'; })
      .finally(() => { this.#pidiendo = null; this.#avisar(); });
    return this.#pidiendo;
  }

  #soltarMicrofono() {
    this.#pista?.stop();
    this.#pista = null;
  }

  #actualizarPista() {
    if (this.#pista) this.#pista.enabled = this.modo === 'abierto' || (this.modo === 'pulsar' && this.#pulsado);
    this.#aplicarPista().catch(() => {});
  }

  async #aplicarPista() {
    const t = this.#transceptor;
    if (!t) return;
    const pista = this.modo === 'apagado' ? null : this.#pista;
    if (t.sender.track !== pista) await t.sender.replaceTrack(pista);
  }

  // ------------------------------------------------------------------ indicador "rival hablando"
  #medirRival(flujo) {
    clearInterval(this.#medidor);
    try {
      this.#ctx ??= new AudioContext();
      this.#ctx.resume?.().catch(() => {});
      const fuente = this.#ctx.createMediaStreamSource(flujo);
      const analizador = this.#ctx.createAnalyser();
      analizador.fftSize = 512;
      fuente.connect(analizador); // no va a los parlantes: el audio suena por el elemento <audio>
      const datos = new Float32Array(analizador.fftSize);
      this.#medidor = setInterval(() => {
        analizador.getFloatTimeDomainData(datos);
        let suma = 0;
        for (const v of datos) suma += v * v;
        const ahora = performance.now();
        if (Math.sqrt(suma / datos.length) > UMBRAL_HABLA) this.#ultimaVoz = ahora;
        const habla = ahora - this.#ultimaVoz < 350;
        if (habla !== this.#hablaRival) { this.#hablaRival = habla; this.#avisar(); }
      }, 100);
    } catch { /* sin AudioContext: no hay indicador, el audio igual suena */ }
  }

  #avisar() { this.dispatchEvent(new CustomEvent('cambio', { detail: this.estado })); }
}
