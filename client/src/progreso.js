// Pantalla de progreso: misiones del día y la semana, pase de temporada gratis, tienda de aspectos y perfil
// público con estadísticas y rivalidad. El servidor decide todo; aquí solo se muestra y se piden acciones.
import { api, cuentaActual, alCambiarCuenta, refrescarCuenta, textoError } from './cuenta.js';
import { CATALOGO, PAQUETES } from '../../shared/progreso.js';
import { ARMAS } from '../../shared/constantes.js';
import { MAPAS } from '../../shared/mapas/index.js';
import { regionChile } from '../../shared/regiones.js';
import { htmlVitrina, conectarVitrina } from './placas.js';
import { cuentaMedallas, htmlMedalla, htmlMedallas, htmlPerfil, textoCalibracion, textoSiguiente } from './insignias.js';
import { IMAGENES_PERFIL, imagenDe } from '../../shared/perfiles.js';
import { HABILIDAD, RANGOS, MEDALLAS_POR_RANGO, puntajeDeMedalla } from '../../shared/habilidad.js';

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CLAVE_ASPECTO = 'dommo.aspecto.v1';
const TEXTOS = {
  fichas_insuficientes: 'No te alcanzan las fichas.', ya_tienes: 'Ya lo tienes.', solo_pase: 'Se gana en el pase de temporada.',
  pago_real_desactivado: 'Los pagos con dinero real están desactivados por ahora.', perfil_inexistente: 'No existe ese alias.',
  practica_muy_seguida: 'Juega un duelo completo para sumar de nuevo.',
};
const error = (e) => TEXTOS[e.message] ?? textoError(e.message);

let estado = null;
let pestana = 'misiones';

// Color del aspecto equipado, para teñir el arma en el juego (también sin conexión).
export function colorAspecto() {
  try { return localStorage.getItem(CLAVE_ASPECTO) || null; } catch { return null; }
}
function guardarAspecto(p) {
  const color = p?.equipo?.aspecto ? CATALOGO[p.equipo.aspecto]?.color ?? null : null;
  try { if (color) localStorage.setItem(CLAVE_ASPECTO, color); else localStorage.removeItem(CLAVE_ASPECTO); } catch { /* opcional */ }
}

// Aviso flotante breve (racha, premios de duelo).
export function aviso(texto) {
  const a = Object.assign(document.createElement('div'), { className: 'aviso-progreso', role: 'status', textContent: texto });
  document.body.append(a);
  setTimeout(() => a.classList.add('fuera'), 4200);
  setTimeout(() => a.remove(), 5000);
}

export function textoPremio(premio) {
  if (!premio || (!premio.xp && !premio.misiones?.length)) return '';
  const partes = [`+${premio.xp} XP`];
  for (const m of premio.misiones ?? []) partes.push(`Misión lista: ${m.texto} (+${m.fichas} fichas)`);
  for (const m of premio.misiones ?? []) if (m.premio) partes.push(`Premio del evento: ${CATALOGO[m.premio]?.nombre ?? m.premio}`);
  for (const n of premio.niveles ?? []) partes.push(`Nivel ${n.nivel} del pase${n.cosmetico ? `: ${CATALOGO[n.cosmetico].nombre}` : ''}`);
  return partes.join(' · ');
}

// Resultado de una práctica contra el bot (cuenta para misiones con tope en el servidor).
export async function informarPractica(datos) {
  if (!cuentaActual()) return null;
  try {
    const r = await api('progreso/practica', datos);
    estado = r.progreso;
    guardarAspecto(estado);
    return r.premio;
  } catch { return null; }
}

export async function completarTutorial() {
  if (!cuentaActual()) return null;
  try { const r = await api('progreso/tutorial', {}); estado = r.progreso; return r.premio; } catch { return null; }
}

export const tutorialHecho = () => cuentaActual()?.progreso?.tutorial ?? true;

const barra = (valor, max) => `<span class="barra-progreso"><i style="width:${Math.min(100, (valor / max) * 100).toFixed(1)}%"></i></span>`;
const dias = (ms) => Math.max(0, Math.ceil((ms - Date.now()) / 864e5));

function pintarMisiones() {
  const p = estado;
  const fila = (m) => `<li class="${m.lista ? 'lista' : ''}"><div><b>${esc(m.texto)}</b><small>${m.tipo === 'diaria' ? 'Diaria' : 'Semanal'}${m.donde === 'linea' ? ' · en línea' : ''} · +${m.xp} XP · +${m.fichas} fichas</small></div>
    ${barra(m.progreso, m.meta)}<span class="cuenta-mision">${m.lista ? '✓' : `${m.progreso}/${m.meta}`}</span></li>`;
  return `<p class="ayuda">Racha: <b>${p.racha === 1 ? '1 día' : `${p.racha} días seguidos`}</b> jugando (un día sin entrar no la corta). Las diarias cambian a medianoche; las semanales, el lunes.</p>
    <ol class="lista-misiones">${p.misiones.map(fila).join('')}</ol>
    <p class="ayuda">La práctica contra el bot también suma, salvo en las misiones marcadas “en línea”.</p>`;
}

// Medallas ganadas en un rango: todas en los que ya pasó, las suyas en el actual y ninguna en los que faltan.
function medallasEn(rango, r) {
  if (rango.calibrando) return 0;
  const mio = RANGOS.findIndex((x) => x.id === rango.id), i = RANGOS.indexOf(r);
  return i < mio ? MEDALLAS_POR_RANGO : i === mio ? rango.medallas ?? 0 : 0;
}

function pintarPase() {
  const p = estado, enNivel = p.xp - p.nivel * p.xpNivel;
  const celdas = [];
  for (let n = 1; n <= p.niveles; n++) {
    const esp = { 5: 'titulo_imparable', 10: 'arma_glaciar', 15: 'tarjeta_aurora', 20: 'arma_brasa', 30: 'titulo_veterano' }[n];
    celdas.push(`<li class="${n <= p.nivel ? 'hecho' : ''} ${esp ? 'especial' : ''}" title="Nivel ${n}"><b>${n}</b><small>${esp ? esc(CATALOGO[esp].nombre) : `${n % 5 === 0 ? 60 : 25} fichas`}</small></li>`);
  }
  return `<p class="ayuda">Temporada ${p.temporada} · termina en ${dias(p.finTemporada)} días. Al cambiar de temporada recibes una insignia con tu rango y vuelves a calibrar con ${HABILIDAD.partidasCalibracion} partidas.</p>
    <p><b>Nivel ${p.nivel}</b> de ${p.niveles} ${p.nivel < p.niveles ? `· ${enNivel}/${p.xpNivel} XP para el siguiente` : '· ¡pase completo!'}</p>
    ${p.nivel < p.niveles ? barra(enNivel, p.xpNivel) : ''}
    <p class="ayuda">Insignias exclusivas · ${p.insignias.map(i=>'T'+i.temporada+' · '+esc(i.rango)).join(' / ') || 'Completa la calibración para recibir tu insignia al cierre.'}</p>
    <ol class="pase">${celdas.join('')}</ol>
    <p class="ayuda">El pase es gratis y solo da cosas visuales. Se sube jugando duelos, ganando rondas, cumpliendo misiones y entrando seguido.</p>
    ${htmlVitrina(p.medallas, cuentaActual()?.cuenta?.perfil?.alias, { propia: true })}`;
}

function pintarEvento() {
  const ev = estado.evento;
  if (!ev) return '<p class="ayuda">No hay un evento en curso.</p>';
  const fila = (m) => {
    const premio = CATALOGO[m.premio];
    const tipo = { aspecto: 'aspecto de arma', tarjeta: 'tarjeta de perfil', titulo: 'título' }[premio?.tipo] ?? '';
    return `<li class="${m.lista ? 'lista' : ''}"><div><b>${esc(m.texto)}</b><small>Premio: ${esc(premio?.nombre ?? m.premio)} (${tipo}) · +${m.xp} XP</small></div>
      ${barra(m.progreso, m.meta)}<span class="cuenta-mision">${m.lista ? '✓' : `${m.progreso}/${m.meta}`}</span></li>`;
  };
  return `<p class="ayuda"><b>${esc(ev.nombre)}</b> · termina en ${dias(ev.fin)} día${dias(ev.fin) === 1 ? '' : 's'}. En la Calle Volcada es de noche y hay fuegos artificiales.
    Los premios solo se ganan con estas misiones: no se venden.</p>
    <ol class="lista-misiones">${ev.misiones.map(fila).join('')}</ol>
    <p class="ayuda">La práctica contra el bot también suma, salvo “Gana 4 duelos en línea”.</p>`;
}

function pintarTienda() {
  const p = estado;
  const tipos = { aspecto: 'Aspectos de arma', tarjeta: 'Tarjetas de perfil', titulo: 'Títulos' };
  const bloques = Object.entries(tipos).map(([tipo, nombre]) => {
    const items = Object.entries(CATALOGO).filter(([, x]) => x.tipo === tipo).map(([id, x]) => {
      const tengo = p.tengo.includes(id), puesto = p.equipo[tipo] === id;
      const muestra = tipo === 'aspecto' ? `<i class="muestra" style="background:${x.color}"></i>` : tipo === 'tarjeta' ? `<i class="muestra" style="background:${x.fondo}"></i>` : '<i class="muestra titulo">“”</i>';
      const accion = puesto ? `<button type="button" data-equipar="${tipo}" data-articulo="">Quitar</button>`
        : tengo ? `<button type="button" data-equipar="${tipo}" data-articulo="${id}">Equipar</button>`
          : x.precio === null ? `<small>${x.evento ? 'Del evento' : 'Del pase'}</small>` : `<button type="button" class="primario" data-comprar="${id}">${x.precio} fichas</button>`;
      return `<li class="${puesto ? 'puesto' : ''}">${muestra}<b>${esc(x.nombre)}</b>${accion}</li>`;
    });
    return `<h3>${nombre}</h3><ul class="tienda">${items.join('')}</ul>`;
  });
  return `<p class="ayuda">Tienes <b>${p.fichas} fichas</b>. Se ganan con misiones, el pase y la racha. Todo es visual: nada da ventaja.</p>
    ${bloques.join('')}
    <h3>Paquetes</h3><ul class="tienda">${PAQUETES.map((k) => `<li><b>${esc(k.nombre)}</b><small>${esc(k.detalle)}</small><button type="button" disabled>$${k.precioCLP.toLocaleString('es-CL')} CLP</button></li>`).join('')}</ul>
    <p class="ayuda">Los pagos con dinero real están desactivados hasta tener la revisión legal y el proveedor de pagos.</p>`;
}

async function pintarPerfil(alias) {
  const yo = cuentaActual()?.cuenta?.perfil?.alias;
  alias ||= yo;
  const caja = $('#progreso-contenido');
  caja.innerHTML = '<p class="ayuda">Cargando perfil…</p>';
  try {
    const [p, riv] = await Promise.all([
      api(`perfil?alias=${encodeURIComponent(alias)}`),
      alias !== yo ? api(`rivalidad?alias=${encodeURIComponent(alias)}`).catch(() => null) : null,
    ]);
    const g = p.progreso ?? {};
    const fondo = g.equipo?.tarjeta ? CATALOGO[g.equipo.tarjeta]?.fondo : null;
    const titulo = g.equipo?.titulo ? CATALOGO[g.equipo.titulo]?.nombre : null;
    const enlace = `${location.origin}${location.pathname}?perfil=${encodeURIComponent(p.alias)}`;
    caja.innerHTML = `
      <div class="tarjeta-perfil" ${fondo ? `style="background:${fondo}"` : ''}>
        ${htmlPerfil(p.alias, p.imagen, 'grande')}
        <div><h3>${esc(p.alias)}</h3>
        ${(g.insignias ?? []).slice(-4).map(i=>`<span class="rango">◆ T${i.temporada} · ${esc(i.rango)}</span>`).join(' ')} ${titulo ? `<p class="titulo-perfil">${esc(titulo)}</p>` : ''}
        <p><span class="rango rango-${p.rango.id}">${esc(p.rango.nombre)}</span> ${cuentaMedallas(p.rango)} · Nivel ${g.nivel ?? 0} · Racha ${g.racha ?? 0}</p></div>
        ${htmlMedalla(p.rango.id, 'grande')}
      </div>
      ${alias === yo ? `<details class="elegir-imagen"><summary>Cambiar imagen de perfil</summary><div class="imagenes-perfil" role="group" aria-label="Imagen de perfil">${IMAGENES_PERFIL.map((x) =>
        `<button type="button" data-imagen="${x.id}" aria-label="${esc(x.nombre)}" aria-pressed="${x.id === imagenDe(p.alias, p.imagen).id}">${htmlPerfil('', x.id)}</button>`).join('')}</div></details>` : ''}
      <section class="rangos-perfil">
        <div id="medallas-rango" aria-live="polite"></div>
        <div class="escala-rangos" role="group" aria-label="Rangos">${RANGOS.map((r) =>
          `<button type="button" data-rango="${r.id}" class="${r.id === p.rango.id ? 'actual' : ''}"${r.id === p.rango.id ? ' aria-current="true"' : ''}>${htmlMedalla(r.id)}<b>${esc(r.nombre)}</b><span class="puntos-medalla" aria-hidden="true">${Array.from({ length: MEDALLAS_POR_RANGO }, (_, i) => `<i class="${i < medallasEn(p.rango, r) ? 'ganada' : ''}"></i>`).join('')}</span></button>`).join('')}</div>
      </section>
      <dl class="datos-perfil">
        <div><dt>Competitivas</dt><dd>${p.competitivas} (${p.victorias} V · ${p.derrotas} D)</dd></div>
        <div><dt>Precisión</dt><dd>${g.precision ?? '—'}${g.precision !== null && g.precision !== undefined ? ' %' : ''}</dd></div>
        <div><dt>Bajas</dt><dd>${g.bajas ?? 0} (${g.cabeza ?? 0} a la cabeza)</dd></div>
        <div><dt>Arma favorita</dt><dd>${esc(ARMAS[g.armaFavorita]?.nombre ?? '—')}</dd></div>
        <div><dt>Mapa más ganado</dt><dd>${esc(MAPAS[g.mapaFuerte]?.nombre ?? '—')}</dd></div>
        <div><dt>Jugador desde</dt><dd>${new Date(p.desde).toLocaleDateString('es-CL')}</dd></div>
        ${p.region ? `<div><dt>Región</dt><dd>${esc(regionChile(p.region)?.nombre ?? '—')}</dd></div>` : ''}
      </dl>
      ${htmlVitrina(p.medallas, p.alias, { propia: alias === yo })}
      ${riv ? `<p class="rivalidad">Tu historial contra ${esc(riv.rival)}: <b>${riv.victorias}–${riv.derrotas}</b>${riv.empates ? ` (${riv.empates} sin ganador)` : ''}${riv.ultimos.length ? ` · Últimos: ${riv.ultimos.map((u) => (u.resultado === 'victoria' ? 'V' : u.resultado === 'derrota' ? 'D' : 'E')).join(' ')}` : ''}</p>` : ''}
      <div class="acciones"><button type="button" id="copiar-perfil">Copiar enlace del perfil</button></div>
      <form id="buscar-perfil" class="fila"><input name="alias" placeholder="Buscar alias" maxlength="16" aria-label="Alias a buscar" /><button type="submit">Ver perfil</button></form>`;
    const verRango = (id) => {
      const r = RANGOS.find((x) => x.id === id), ganadas = medallasEn(p.rango, r);
      for (const b of caja.querySelectorAll('[data-rango]')) b.setAttribute('aria-pressed', b.dataset.rango === id);
      $('#medallas-rango').innerHTML = `<p><b class="rango-${id}">${esc(r.nombre)}</b> ${ganadas}/${MEDALLAS_POR_RANGO} medallas</p>
        ${htmlMedallas(id, ganadas, (n) => `${puntajeDeMedalla(r, n)} pts`)}
        <p class="ayuda">${p.rango.calibrando ? textoCalibracion(p.rango) : id === p.rango.id && alias === yo ? esc(textoSiguiente(p.rango))
          : RANGOS.at(-1) === r ? 'El rango más alto.' : `Con las cinco medallas se sube a ${esc(RANGOS[RANGOS.indexOf(r) + 1].nombre)}.`}</p>`;
    };
    for (const b of caja.querySelectorAll('[data-rango]')) b.onclick = () => verRango(b.dataset.rango);
    verRango(p.rango.calibrando ? RANGOS[0].id : p.rango.id);
    conectarVitrina(caja, p.medallas, p.alias);
    $('#copiar-perfil').onclick = async () => {
      try { await navigator.clipboard.writeText(enlace); aviso('Enlace copiado'); } catch { prompt('Copia el enlace', enlace); }
    };
    $('#buscar-perfil').onsubmit = (e) => { e.preventDefault(); const a = new FormData(e.target).get('alias'); if (a) pintarPerfil(String(a)); };
  } catch (e) {
    caja.innerHTML = `<p class="aviso-sala">${esc(error(e))}</p>`;
  }
}

async function pintar(perfilAlias) {
  for (const b of document.querySelectorAll('[data-pestana-progreso]')) b.setAttribute('aria-pressed', String(b.dataset.pestanaProgreso === pestana));
  if (pestana === 'perfil') return pintarPerfil(perfilAlias);
  const caja = $('#progreso-contenido');
  if (!estado) caja.innerHTML = '<p class="ayuda">Cargando…</p>';
  try { estado = await api('progreso'); guardarAspecto(estado); } catch (e) { caja.innerHTML = `<p class="aviso-sala">${esc(error(e))}</p>`; return; }
  $('#progreso-fichas').textContent = `${estado.fichas} fichas · Nivel ${estado.nivel}`;
  document.querySelector('[data-pestana-progreso="evento"]').hidden = !estado.evento;
  if (pestana === 'evento' && !estado.evento) pestana = 'misiones';
  caja.innerHTML = pestana === 'misiones' ? pintarMisiones() : pestana === 'evento' ? pintarEvento() : pestana === 'pase' ? pintarPase() : pintarTienda();
  if (pestana === 'pase') conectarVitrina(caja, estado.medallas, cuentaActual()?.cuenta?.perfil?.alias);
}

export function abrirProgreso(destino = 'misiones', alias = null) {
  pestana = destino;
  $('#menu').hidden = true;
  $('#pantalla-progreso').hidden = false;
  pintar(alias);
}

export function conectarProgreso() {
  $('#abrir-progreso').onclick = () => abrirProgreso();
  $('#volver-progreso').onclick = () => { $('#pantalla-progreso').hidden = true; $('#menu').hidden = false; };
  for (const b of document.querySelectorAll('[data-pestana-progreso]')) b.onclick = () => { pestana = b.dataset.pestanaProgreso; pintar(); };
  $('#progreso-contenido').addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    try {
      if (b.dataset.imagen) {
        await api('perfil/imagen', { imagen: b.dataset.imagen });
        for (const x of $('.imagenes-perfil').children) x.setAttribute('aria-pressed', String(x === b));
        $('.tarjeta-perfil .foto-perfil').src = b.querySelector('img').src;
        void refrescarCuenta(); // actualiza la portada
        return;
      }
      if (b.dataset.comprar) { estado = await api('tienda/comprar', { articulo: b.dataset.comprar }); aviso(`Compraste ${CATALOGO[b.dataset.comprar].nombre}`); }
      else if (b.dataset.equipar) estado = await api('tienda/equipar', { tipo: b.dataset.equipar, articulo: b.dataset.articulo || null });
      else return;
      guardarAspecto(estado);
      pintar();
    } catch (err) { aviso(error(err)); }
  });
  alCambiarCuenta((c) => {
    $('#abrir-progreso').hidden = !c;
    if (c?.progreso) { estado = c.progreso; guardarAspecto(estado); }
    document.querySelector('[data-pestana-progreso="evento"]').hidden = !c?.progreso?.evento;
    if (c?.racha) {
      aviso(`Racha de ${c.racha.dias} día${c.racha.dias === 1 ? '' : 's'}: +${c.racha.xp} XP${c.racha.fichas ? ` y ${c.racha.fichas} fichas` : ''}`);
      c.racha = null;
    }
  });
}
