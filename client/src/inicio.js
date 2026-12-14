// Pantalla de inicio: columna de novedades, "En vivo" (gente jugando y copa semanal), vitrina de la tienda y,
// a la derecha, el riel con tu perfil y tus amigos. El personaje grande es la imagen de fondo del menú.
import { CATALOGO } from '../../shared/progreso.js';
import { MAPAS } from '../../shared/mapas/index.js';
import { ARMAS } from '../../shared/constantes.js';
import { urlServidor } from './servidor.js';
import { cuentaActual, alCambiarCuenta } from './cuenta.js';

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Novedades reales del juego, la más nueva primero. "accion" dice qué abre al tocarla.
export const NOVEDADES = [
  { fecha: '2026-12-14', titulo: 'Escopeta y subfusil en competitivo', imagen: 'patio-sur',
    texto: 'Cada arma tiene su propia cola: tu rival juega con la misma. Busca partida con un toque desde el inicio.',
    accion: { tipo: 'modo', modo: 'competitiva' } },
  { fecha: '2026-12-14', titulo: 'Granadas en el cambio de arma', imagen: 'central-invernal',
    texto: 'Compra humo o cegadora y pásate a ellas con el botón Arma. El gatillo las lanza.',
    accion: { tipo: 'modo', modo: 'practica' } },
  { fecha: '2026-12-14', titulo: 'Placas para tus medallas', imagen: 'torres-del-paine',
    texto: 'Copas, retos semanales e insignias de temporada se muestran como placas metálicas en tu perfil.',
    accion: { tipo: 'progreso', destino: 'perfil' } },
  { fecha: '2026-12-14', titulo: 'Año Nuevo en la Calle Volcada', imagen: 'calle-volcada',
    texto: 'Fuegos artificiales y premios que solo se ganan jugando, desde el 22 de diciembre.',
    accion: { tipo: 'progreso', destino: 'evento' } },
  { fecha: '2026-12-14', titulo: 'Torre de Agua: puertas y pasarelas', imagen: 'torre-de-agua',
    texto: 'Portón corredizo en el callejón: ábrelo con E o con el botón Puerta. Arriba, la pasarela.',
    accion: { tipo: 'mapa', mapa: 'torre_de_agua' } },
  { fecha: '2026-12-14', titulo: 'Muelle de Vidrio', imagen: 'muelle-de-vidrio',
    texto: 'Vitrinas que no paran las balas, se rompen y dejan pasar. Orillas con agua a los lados.',
    accion: { tipo: 'mapa', mapa: 'muelle_de_vidrio' } },
  { fecha: '2026-12-13', titulo: 'Copa semanal', imagen: 'rapa-nui',
    texto: 'Cada sábado a las 18:00, ocho cupos. El campeón queda en la tabla y gana su placa.',
    accion: { tipo: 'modo', modo: 'torneos' } },
];

const fechaCorta = (iso) => { const [a, m, d] = iso.split('-'); return `${d}-${m}-${a}`; };

// Silueta de rifle propia para mostrar los aspectos de arma.
const rifle = (color) => `<svg viewBox="0 0 120 44" aria-hidden="true"><path fill="${esc(color)}" stroke="#0008" stroke-width="1.5"
  d="M4 18h52l4-6h30l2 4h22v6h-8l-2 4H72l-6 14H54l3-12h-9l-4 8H34l3-8H4z"/><rect x="62" y="9" width="18" height="4" rx="1" fill="#0007"/></svg>`;

function htmlArticulo(id, a) {
  const precio = a.precio != null ? `${a.precio} fichas` : a.evento ? 'Premio del evento' : 'Premio del pase';
  const muestra = a.tipo === 'aspecto' ? `<span class="muestra muestra-arma">${rifle(a.color)}</span>`
    : a.tipo === 'tarjeta' ? `<span class="muestra muestra-tarjeta" style="background:${esc(a.fondo)}"></span>`
      : `<span class="muestra muestra-titulo">«${esc(a.nombre)}»</span>`;
  const tipo = { aspecto: 'Aspecto de arma', tarjeta: 'Tarjeta de perfil', titulo: 'Título' }[a.tipo] ?? '';
  const nuevo = a.evento ? '<b class="sello-nuevo">Evento</b>' : '';
  return `<li><button type="button" data-articulo="${esc(id)}">${nuevo}${muestra}
    <span class="nombre-articulo">${esc(a.nombre)}</span><small>${esc(tipo)} · ${esc(precio)}</small></button></li>`;
}

const iniciales = (alias) => esc(String(alias ?? '?').replace(/[^A-Za-z0-9ÁÉÍÓÚÑáéíóúñ]/g, '').slice(0, 2).toUpperCase() || '?');
const tono = (alias) => { let h = 0; for (const c of String(alias)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 360; };
const ESTADOS = { jugando: 'Jugando', en_sala: 'En una sala', buscando: 'Buscando rival', conectado: 'En línea', desconectado: 'Desconectado' };

export function conectarInicio({ abrirModo, practicarMapa, abrirProgreso, abrirAmigos, abrirCuenta }) {
  // Novedades
  $('#lista-novedades').innerHTML = NOVEDADES.map((n, i) => `<li><button type="button" data-novedad="${i}">
    <img src="/portada/${esc(n.imagen)}.webp" alt="" loading="lazy" decoding="async">
    <span><time datetime="${esc(n.fecha)}">${fechaCorta(n.fecha)}</time><b>${esc(n.titulo)}</b><em>${esc(n.texto)}</em></span>
  </button></li>`).join('');
  $('#lista-novedades').onclick = (e) => {
    const b = e.target.closest('[data-novedad]');
    if (!b) return;
    const { accion } = NOVEDADES[Number(b.dataset.novedad)];
    if (accion.tipo === 'modo') abrirModo(accion.modo);
    else if (accion.tipo === 'mapa' && MAPAS[accion.mapa]?.habilitado) practicarMapa(accion.mapa);
    else if (accion.tipo === 'progreso') (cuentaActual() ? abrirProgreso(accion.destino) : abrirCuenta());
  };

  // Vitrina de la tienda con pestañas y flechas.
  let catalogo = 'tienda';
  const pintarVitrina = () => {
    const lista = Object.entries(CATALOGO).filter(([, a]) => (catalogo === 'tienda' ? a.precio != null
      : catalogo === 'evento' ? !!a.evento : a.precio == null && !a.evento));
    $('#vitrina-inicio').innerHTML = lista.map(([id, a]) => htmlArticulo(id, a)).join('');
    $('#vitrina-inicio').scrollLeft = 0;
    for (const t of document.querySelectorAll('[data-catalogo]')) t.setAttribute('aria-selected', String(t.dataset.catalogo === catalogo));
  };
  for (const t of document.querySelectorAll('[data-catalogo]')) t.onclick = () => { catalogo = t.dataset.catalogo; pintarVitrina(); };
  for (const f of document.querySelectorAll('[data-mover]')) {
    f.onclick = () => { const v = $('#vitrina-inicio'); v.scrollBy({ left: Number(f.dataset.mover) * v.clientWidth * 0.8, behavior: 'smooth' }); };
  }
  $('#vitrina-inicio').onclick = (e) => {
    if (!e.target.closest('[data-articulo]')) return;
    if (cuentaActual()) abrirProgreso(catalogo === 'tienda' ? 'tienda' : catalogo);
    else abrirCuenta();
  };
  pintarVitrina();

  // Riel derecho: tu perfil arriba y tus amigos debajo.
  let amigos = null;
  const pintarRiel = () => {
    const p = cuentaActual()?.cuenta?.perfil;
    const yo = p
      ? `<button type="button" class="avatar-riel yo" data-riel="perfil" title="${esc(p.alias)} · ${esc(p.rango?.nombre)}" style="--tono:${tono(p.alias)}">${iniciales(p.alias)}</button>
         <span class="rango-riel rango-${esc(p.rango?.id)}" title="${esc(p.rango?.nombre)}"><svg aria-hidden="true"><use href="#logo-domo"/></svg></span>`
      : '<button type="button" class="avatar-riel yo invitado" data-riel="cuenta" title="Entrar o crear cuenta">?</button>';
    const lista = amigos?.amigos ?? [];
    const enLinea = lista.filter((a) => a.estado !== 'desconectado').length;
    const caras = lista.slice(0, 9).map((a) => `<button type="button" class="avatar-riel estado-${esc(a.estado)}" data-riel="amigos"
      title="${esc(a.alias)} · ${esc(ESTADOS[a.estado] ?? a.estado)}" style="--tono:${tono(a.alias)}">${iniciales(a.alias)}<i aria-hidden="true"></i></button>`).join('');
    $('#riel-amigos').innerHTML = `${yo}<hr>
      ${p ? `<button type="button" class="contador-amigos" data-riel="amigos" title="${enLinea} de ${lista.length} amigos en línea"><svg aria-hidden="true"><use href="#ico-amigos"/></svg>${enLinea}</button>
      ${caras}<button type="button" class="avatar-riel agregar" data-riel="amigos" title="Agregar amigos" aria-label="Agregar amigos">+</button>` : ''}`;
  };
  $('#riel-amigos').onclick = (e) => {
    const d = e.target.closest('[data-riel]')?.dataset.riel;
    if (d === 'perfil') abrirProgreso('perfil');
    else if (d === 'cuenta') abrirCuenta();
    else if (d === 'amigos') abrirAmigos();
  };
  document.addEventListener('domo:amigos', (e) => { amigos = e.detail; pintarRiel(); });
  alCambiarCuenta(() => pintarRiel());
  pintarRiel();

  // Copa semanal en "En vivo".
  const pintarCopa = async () => {
    if ($('#menu').hidden || $('#portada-domo').hidden || document.hidden) return;
    try {
      const r = await fetch(urlServidor('/api/torneo/semanal'), { cache: 'no-store' });
      if (!r.ok) throw new Error();
      const t = await r.json();
      const cuando = t.horario ? new Date(t.horario).toLocaleString('es-CL', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '';
      const estado = t.ganador ? `Campeón: ${t.ganador}` : `${t.inscritos}/${t.cupos} inscritos`;
      const b = $('#copa-vivo');
      b.innerHTML = `<b>${esc(t.nombre)}</b><span>${esc(cuando)} · ${esc(ARMAS[t.arma]?.nombre ?? t.arma)} en ${esc(MAPAS[t.mapa]?.nombre ?? t.mapa)}</span><em>${esc(estado)}</em>`;
      b.hidden = false;
    } catch { $('#copa-vivo').hidden = true; }
  };
  void pintarCopa();
  setInterval(pintarCopa, 60_000);
  document.addEventListener('domo:portada', () => void pintarCopa());
}
