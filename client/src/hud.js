// Interfaz en partida: salud, munición, tiempo, marcador, mira, avisos y panel de medición.
import { teclaDe } from './entrada/teclado.js';
import { pintarTabla } from './tablaJugadores.js';
export class Hud {
  constructor(raiz) {
    this.raiz = raiz;
    raiz.innerHTML = `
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
      <div class="hud-nombre" data-r="nombreMira" hidden></div>
      <div class="hud-tabla" data-r="tabla" hidden></div>
      <div class="hud-direccion" data-r="direccion" aria-hidden="true"><i></i></div>
      <div class="hud-centro" data-r="centro"></div>
      <div class="hud-centro" data-r="pausaRed" role="status" hidden></div>
      <div class="hud-caja hud-zona" data-r="zona" hidden></div>
      <div class="hud-recarga" data-r="recarga"></div>
      <div class="hud-dano" data-r="dano"></div>
      <div class="hud-humo" data-r="humo" aria-hidden="true"></div>
      <div class="hud-ceguera" data-r="ceguera" aria-hidden="true"></div>
      <div class="hud-caja hud-equipo"><span class="hud-dinero" data-r="dinero">$0</span><span class="hud-chaleco" data-r="chaleco" hidden>Chaleco</span><span class="hud-granada humo" data-r="tieneHumo" hidden>Humo</span><span class="hud-granada cegadora" data-r="tieneCegadora" hidden>Cegadora</span></div>
      <div class="hud-compra" data-r="compra" hidden></div>
      <div class="hud-caja hud-salud"><div class="hud-cruz"></div><div><div class="hud-num" data-r="salud">100</div><div class="hud-etq">Salud</div></div></div>
      <div class="hud-caja hud-municion" data-r="panelMunicion"><div class="hud-num" data-r="municion">30</div><div class="hud-etq" data-r="detalleMunicion">Munición · <span data-r="reserva">90</span> en reserva</div></div>
      <div class="hud-caja hud-ayuda-teclas" data-r="ayudaTeclas"></div>
      <div class="hud-voz" data-r="voz" role="status" hidden></div>`;
    this.r = {};
    raiz.querySelectorAll('[data-r]').forEach((el) => { this.r[el.dataset.r] = el; });
    this.tGolpe = 0;
    this.tDano = 0;
    this.tDireccion = 0;
    this.fuenteDano = null;
    this.tCiego = 0;
    this.tCiegoTotal = 0;
    this.tCentro = 0;
    this.prev = {};
  }

  mostrar(v) { this.raiz.hidden = !v; if (!v) this.camaraMuerte(false); }

  poner(clave, valor) {
    if (this.prev[clave] === valor) return;
    this.prev[clave] = valor;
    this.r[clave].textContent = valor;
  }

  estadoRed(latencia, variacion) {
    this.r.red.hidden = !Number.isFinite(latencia) || (latencia < 100 && (variacion ?? 0) < 30);
    if (this.r.red.hidden) return;
    const variacionMs = Math.round(variacion ?? 0);
    this.poner('red', `${Math.round(latencia)} ms · var. ${variacionMs}`);
    this.r.red.title = `Latencia de ida y vuelta. Variación estimada ${variacionMs} ms.`;
  }

  // Nombre de quien está bajo la mira (null: nadie).
  nombreEnMira(j) {
    this.r.nombreMira.hidden = !j;
    if (!j) return;
    this.poner('nombreMira', j.nombre);
    this.r.nombreMira.classList.toggle('aliado', !!j.aliado);
  }

  // Tabla de jugadores (null: oculta). Solo se rehace cuando cambia algo.
  tablaJugadores(grupos) {
    this.r.tabla.hidden = !grupos;
    const clave = grupos && JSON.stringify(grupos);
    if (!grupos || clave === this.claveTabla) return;
    this.claveTabla = clave;
    pintarTabla(this.r.tabla, grupos);
  }

  // Tras la bomba: sin reloj, la primera baja gana la ronda.
  muerteSubita(activa) {
    this.r.zona.hidden = !activa;
    if (activa) this.poner('zona', 'Muerte súbita');
  }

  actualizar(dt, e) {
    this.poner('salud', String(Math.max(0, Math.ceil(e.salud))));
    this.r.salud.classList.toggle('bajo', e.salud <= 25);
    const cuchillo = e.arma === 'cuchillo';
    // Granada en la mano: su nombre y cuántas quedan en vez de la munición.
    const granada = e.granadaEnMano ? `${e.granadaEnMano === 'humo' ? 'Humo' : 'Cegadora'} ×${e.granadas?.[e.granadaEnMano] ?? 0}` : null;
    this.poner('municion', e.cuentaObjeto != null ? e.cuentaObjeto.toFixed(1) + ' s' : granada ?? (cuchillo ? 'Cuchillo' : String(e.cargador)));
    this.r.municion.classList.toggle('bajo', !cuchillo && e.cargador <= 5);
    this.r.detalleMunicion.hidden = cuchillo;
    this.r.panelMunicion.classList.toggle('equipo-cuchillo', cuchillo);
    this.poner('reserva', String(e.reserva));
    const s = Math.max(0, Math.ceil(e.tiempo));
    this.poner('tiempo', e.bomba ? 'BOMBA' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
    this.r.tiempo.classList.toggle('urgente', !!e.bomba || s <= 10);
    if (!!e.bomba !== this.bombaVisible) { this.bombaVisible = !!e.bomba; this.muerteSubita(this.bombaVisible); }
    this.poner('puntosA', String(e.puntos[0]));
    this.poner('puntosB', String(e.puntos[1]));
    this.poner('nombreA', e.nombres[0]);
    this.poner('nombreB', e.nombres[1]);
    this.poner('dinero', `$${e.dinero ?? 0}`);
    if (this.r.chaleco.hidden === Boolean(e.chaleco)) this.r.chaleco.hidden = !e.chaleco;
    const humo = (e.granadas?.humo ?? 0) > 0, cegadora = (e.granadas?.cegadora ?? 0) > 0;
    if (this.r.tieneHumo.hidden === humo) this.r.tieneHumo.hidden = !humo;
    if (this.r.tieneCegadora.hidden === cegadora) this.r.tieneCegadora.hidden = !cegadora;
    // Compra: chaleco y granadas que se pueden comprar ahora (en celular, botones; en PC, teclas).
    const opciones = e.compra ?? {};
    const compra = Object.values(opciones).some(Boolean);
    const cuerpo = document.body.classList;
    cuerpo.toggle('compra-abierta', compra);
    for (const a of ['chaleco', 'humo', 'cegadora']) cuerpo.toggle(`compra-${a}`, !!opciones[a]);
    cuerpo.toggle('puerta-cerca', !!e.puerta);
    // El botón táctil dice qué hará: abrir o cerrar la puerta que está al alcance.
    const textoBoton = e.puerta === 'abierta' ? 'Cerrar' : e.puerta ? 'Abrir' : 'Puerta';
    if (!this.botonUsar?.isConnected) this.botonUsar = document.querySelector('.boton-tactil.usar'); // los controles se rearman
    if (this.botonUsar && this.botonUsar.textContent !== textoBoton) this.botonUsar.textContent = textoBoton;
    if (!this.cajaUsar) {
      this.cajaUsar = Object.assign(document.createElement('div'), { className: 'hud-usar', hidden: true });
      this.raiz.append(this.cajaUsar);
    }
    const textoUsar = e.puerta && !e.tactil ? `<b>${teclaDe('usar')}</b> ${e.puerta === 'abierta' ? 'Cerrar' : 'Abrir'} puerta` : '';
    if (this.prev.usar !== textoUsar) { this.prev.usar = textoUsar; this.cajaUsar.innerHTML = textoUsar; this.cajaUsar.hidden = !textoUsar; }
    cuerpo.toggle('tiene-humo', humo);
    cuerpo.toggle('tiene-cegadora', cegadora);
    const textoCompra = [opciones.chaleco && `<b>${teclaDe('comprar')}</b> Chaleco $20`, opciones.humo && `<b>${teclaDe('humo')}</b> Humo $10`,
      opciones.cegadora && `<b>${teclaDe('cegadora')}</b> Cegadora $10`]
      .filter(Boolean).join(' · ');
    if (this.prev.compra !== textoCompra) { this.prev.compra = textoCompra; this.r.compra.innerHTML = textoCompra; }
    if (this.r.compra.hidden === (compra && !e.tactil)) this.r.compra.hidden = !(compra && !e.tactil);
    const recargando = !cuchillo && e.recargando;
    // Muerto (cámara de muerte con munición en 0) no se avisa nada: antes parpadeaba "Sin munición".
    const sinMunicion = !cuchillo && e.salud > 0 && e.cargador === 0;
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
    // Dirección del daño: flecha alrededor de la mira que apunta hacia quien disparó (relativa a la vista).
    this.tDireccion = Math.max(0, this.tDireccion - dt);
    if (this.tDireccion > 0 && this.fuenteDano && e.vista) {
      const { x, z, yaw } = e.vista;
      const vx = this.fuenteDano.x - x, vz = this.fuenteDano.z - z;
      const frente = -Math.sin(yaw) * vx - Math.cos(yaw) * vz, lado = Math.cos(yaw) * vx - Math.sin(yaw) * vz;
      this.r.direccion.style.transform = `rotate(${Math.atan2(lado, frente)}rad)`;
    }
    this.r.direccion.style.opacity = String(Math.min(1, this.tDireccion * 1.5));
    // Cegadora: blanco total un rato y después se va aclarando.
    this.tCiego = Math.max(0, this.tCiego - dt);
    const ciego = this.tCiegoTotal > 0 ? this.tCiego / this.tCiegoTotal : 0;
    this.r.ceguera.style.opacity = String(ciego > .45 ? 1 : ciego / .45);
    this.r.humo.style.opacity = String(Math.max(0, Math.min(.92, e.humo ?? 0)));
    if (this.tAyuda > 0 && (this.tAyuda -= dt) <= 0) this.r.ayudaTeclas.hidden = true;
    if (this.tCentro > 0) { this.tCentro -= dt; if (this.tCentro <= 0) this.r.centro.innerHTML = ''; }
  }

  // Marca de acierto: blanca al cuerpo, roja a la cabeza y más grande si el tiro mata.
  golpe(zona, mortal = false) {
    this.tGolpe = mortal ? 0.45 : 0.25;
    this.r.golpe.className = `hud-golpe${zona === 'cabeza' ? ' cabeza' : ''}${mortal ? ' mortal' : ''}`;
  }

  dano(sangre = false) {
    this.r.dano.classList.toggle('con-sangre', sangre);
    this.tDano = 0.8;
  }

  // Instrucción de la primera partida guiada (html o null para quitarla).
  tutorial(html) {
    if (!this.cajaTutorial) {
      this.cajaTutorial = Object.assign(document.createElement('div'), { className: 'hud-tutorial' });
      this.raiz.append(this.cajaTutorial);
    }
    this.cajaTutorial.hidden = !html;
    if (html && this.cajaTutorial.innerHTML !== html) this.cajaTutorial.innerHTML = html;
  }

  // Rótulo de la cámara de la muerte.
  camaraMuerte(activa, nombre = 'Rival', aliado = false) {
    if (!this.rotuloMuerte) {
      this.rotuloMuerte = Object.assign(document.createElement('div'), { className: 'hud-camara-muerte' });
      this.raiz.append(this.rotuloMuerte);
    }
    this.raiz.classList.toggle('en-repeticion', activa);
    this.rotuloMuerte.hidden = !activa;
    this.rotuloMuerte.classList.toggle('aliado', aliado);
    const texto = aliado ? `Viendo a ${nombre}` : `Así te vio ${nombre}`;
    if (activa && this.rotuloMuerte.textContent !== texto) this.rotuloMuerte.textContent = texto;
  }

  danoDesde(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    this.fuenteDano = { x, z };
    this.tDireccion = 1.6;
  }

  cegar(segundos) {
    this.tCiego = this.tCiegoTotal = Math.max(0, segundos || 0);
  }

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
  voz(e, equipos = false) {
    const partes = [];
    if (e?.hablaRival) partes.push(equipos ? '<span class="voz-rival">● Compañero hablando</span>' : '<span class="voz-rival">● Rival hablando</span>');
    if (e?.error === 'permiso') partes.push('<span class="voz-aviso">Micrófono bloqueado por el navegador</span>');
    else if (e?.error === 'sin_microfono') partes.push('<span class="voz-aviso">No se encontró micrófono</span>');
    else if (e?.fallida) partes.push('<span class="voz-aviso">Voz sin conexión directa</span>');
    const html = partes.join('');
    if (this.prev.voz === html) return;
    this.prev.voz = html;
    this.r.voz.innerHTML = html;
    this.r.voz.hidden = !html;
  }

  ayudaTeclas(html) { this.tAyuda = html ? 4 : 0; this.r.ayudaTeclas.innerHTML = html; this.r.ayudaTeclas.hidden = !html; }
}
