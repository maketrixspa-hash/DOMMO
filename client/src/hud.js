// Interfaz en partida: salud, munición, tiempo, marcador, mira, avisos y panel de medición.
export class Hud {
  constructor(raiz) {
    this.raiz = raiz;
    raiz.innerHTML = `
      <div class="hud-caja hud-lugar" data-r="lugar"></div>
      <div class="hud-caja hud-medicion" data-r="medicion" hidden></div>
      <div class="hud-caja hud-superior">
        <div class="hud-marcador"><small data-r="nombreA">TÚ</small><span data-r="puntosA">0</span></div>
        <div class="hud-tiempo" data-r="tiempo">1:00</div>
        <small class="hud-red" data-r="red" hidden></small>
        <div class="hud-marcador"><small data-r="nombreB">RIVAL</small><span data-r="puntosB">0</span></div>
      </div>
      <div class="hud-avisos" data-r="avisos"></div>
      <div class="hud-telescopica" data-r="telescopica" hidden><div class="lente"><i class="h"></i><i class="v"></i><b></b></div></div>
      <div class="hud-mira" data-r="mira"><i></i><i></i><i></i><i></i></div>
      <div class="hud-golpe" data-r="golpe"></div>
      <div class="hud-centro" data-r="centro"></div>
      <div class="hud-centro" data-r="pausaRed" role="status" hidden></div>
      <div class="hud-caja hud-zona" data-r="zona" hidden></div>
      <div class="hud-recarga" data-r="recarga"></div>
      <div class="hud-dano" data-r="dano"></div>
      <div class="hud-caja hud-equipo"><span class="hud-dinero" data-r="dinero">$0</span><span class="hud-chaleco" data-r="chaleco" hidden>Chaleco</span></div>
      <div class="hud-compra" data-r="compra" hidden><b>B</b> Comprar chaleco · $20</div>
      <div class="hud-caja hud-salud"><div class="hud-cruz"></div><div><div class="hud-num" data-r="salud">100</div><div class="hud-etq">Salud</div></div></div>
      <div class="hud-caja hud-municion" data-r="panelMunicion"><div class="hud-num" data-r="municion">30</div><div class="hud-etq" data-r="detalleMunicion">Munición · <span data-r="reserva">90</span> en reserva</div></div>
      <div class="hud-caja hud-ayuda-teclas" data-r="ayudaTeclas"></div>
      <div class="hud-voz" data-r="voz" role="status" hidden></div>`;
    this.r = {};
    raiz.querySelectorAll('[data-r]').forEach((el) => { this.r[el.dataset.r] = el; });
    this.tGolpe = 0;
    this.tDano = 0;
    this.tCentro = 0;
    this.prev = {};
  }

  mostrar(v) { this.raiz.hidden = !v; }

  poner(clave, valor) {
    if (this.prev[clave] === valor) return;
    this.prev[clave] = valor;
    this.r[clave].textContent = valor;
  }

  estadoRed(latencia, variacion) {
    this.r.red.hidden = !Number.isFinite(latencia);
    if (this.r.red.hidden) return;
    const variacionMs = Math.round(variacion ?? 0);
    this.poner('red', `${Math.round(latencia)} ms · var. ${variacionMs}`);
    this.r.red.title = `Latencia de ida y vuelta. Variación estimada ${variacionMs} ms.`;
  }

  zonaDesempate(estado, lado) {
    this.r.zona.hidden = !estado;
    if (!estado) return;
    const porcentaje = Math.min(100, Math.round(estado.avance * 100 / estado.captura));
    this.poner('zona', !estado.lado ? 'Desempate · Captura la zona central' : `${estado.lado === lado ? 'Capturando' : 'Rival capturando'} · ${porcentaje} %`);
  }

  actualizar(dt, e) {
    this.poner('salud', String(Math.max(0, Math.ceil(e.salud))));
    this.r.salud.classList.toggle('bajo', e.salud <= 25);
    const cuchillo = e.arma === 'cuchillo';
    this.poner('municion', cuchillo ? 'Cuchillo' : String(e.cargador));
    this.r.municion.classList.toggle('bajo', !cuchillo && e.cargador <= 5);
    this.r.detalleMunicion.hidden = cuchillo;
    this.r.panelMunicion.classList.toggle('equipo-cuchillo', cuchillo);
    this.poner('reserva', String(e.reserva));
    const s = Math.max(0, Math.ceil(e.tiempo));
    this.poner('tiempo', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
    this.r.tiempo.classList.toggle('urgente', s <= 10);
    this.poner('puntosA', String(e.puntos[0]));
    this.poner('puntosB', String(e.puntos[1]));
    this.poner('nombreA', e.nombres[0]);
    this.poner('nombreB', e.nombres[1]);
    this.poner('lugar', e.lugar || '—');
    this.poner('dinero', `$${e.dinero ?? 0}`);
    if (this.r.chaleco.hidden === Boolean(e.chaleco)) this.r.chaleco.hidden = !e.chaleco;
    const compra = Boolean(e.compra);
    if (this.r.compra.hidden === (compra && !e.tactil)) this.r.compra.hidden = !(compra && !e.tactil);
    document.body.classList.toggle('compra-abierta', compra);
    const recargando = !cuchillo && e.recargando;
    const sinMunicion = !cuchillo && e.cargador === 0;
    this.poner('recarga', recargando ? 'Recargando…' : sinMunicion ? (e.reserva ? 'Recarga' : 'Sin munición') : '');
    this.r.recarga.classList.toggle('recargando', recargando);
    if (recargando) this.r.recarga.style.setProperty('--recarga', `${Math.max(0, Math.min(1, e.progresoRecarga ?? 0)) * 100}%`);
    // Mira dinámica según la dispersión.
    const gap = 4 + e.dispersion * 900;
    const m = this.r.mira.children;
    m[0].style.top = `${-gap - 8}px`; m[1].style.top = `${gap}px`;
    m[2].style.left = `${-gap - 8}px`; m[3].style.left = `${gap}px`;
    this.r.mira.classList.toggle('mira-reflex', Boolean(e.apuntando) && !cuchillo);
    this.r.mira.classList.toggle('mira-m4', Boolean(e.apuntando) && !cuchillo && e.armaPrincipal === 'm4a1');
    this.r.mira.classList.toggle('mira-cuchillo', cuchillo);
    this.r.mira.style.display = e.ocultarMira || e.telescopica ? 'none' : '';
    // Mira telescópica del francotirador: solo el ojo en el visor, lo demás queda negro.
    if (this.r.telescopica.hidden === Boolean(e.telescopica)) this.r.telescopica.hidden = !e.telescopica;
    this.tGolpe = Math.max(0, this.tGolpe - dt);
    this.r.golpe.style.opacity = String(Math.min(1, this.tGolpe * 5));
    this.tDano = Math.max(0, this.tDano - dt);
    this.r.dano.style.opacity = String(Math.min(1, this.tDano * 2));
    if (this.tCentro > 0) { this.tCentro -= dt; if (this.tCentro <= 0) this.r.centro.innerHTML = ''; }
  }

  golpe(zona) {
    this.tGolpe = 0.25;
    this.r.golpe.className = `hud-golpe ${zona === 'cabeza' ? 'cabeza' : ''}`;
  }

  dano() { this.tDano = 0.8; }

  centro(html, segundos = 2.5) { this.r.centro.innerHTML = html; this.tCentro = segundos; }

  pausaRed(texto) {
    this.poner('pausaRed', texto);
    this.r.pausaRed.hidden = !texto;
    this.r.centro.hidden = !!texto;
  }

  aviso(texto, segundos = 4) {
    const d = document.createElement('div');
    d.textContent = texto;
    this.r.avisos.prepend(d);
    while (this.r.avisos.children.length > 5) this.r.avisos.lastChild.remove();
    setTimeout(() => d.remove(), segundos * 1000);
  }

  medicion(html) {
    this.r.medicion.hidden = html == null;
    if (html != null && this.prev.medicion !== html) { this.r.medicion.innerHTML = html; this.prev.medicion = html; }
  }

  // Voz con el rival: quién habla ahora (o por qué no hay voz).
  voz(e) {
    const partes = [];
    if (e?.transmitiendo) partes.push('<span class="voz-propia">● Hablando</span>');
    if (e?.hablaRival) partes.push('<span class="voz-rival">● Rival hablando</span>');
    if (e?.error === 'permiso') partes.push('<span class="voz-aviso">Micrófono bloqueado por el navegador</span>');
    else if (e?.error === 'sin_microfono') partes.push('<span class="voz-aviso">No se encontró micrófono</span>');
    else if (e?.fallida) partes.push('<span class="voz-aviso">Voz sin conexión directa</span>');
    const html = partes.join('');
    if (this.prev.voz === html) return;
    this.prev.voz = html;
    this.r.voz.innerHTML = html;
    this.r.voz.hidden = !html;
  }

  ayudaTeclas(html) { this.r.ayudaTeclas.innerHTML = html; this.r.ayudaTeclas.hidden = !html; }
}
