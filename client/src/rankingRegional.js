// Ranking por región de Chile: cada jugador elige su región (opcional, una vez al mes), y se ven los mejores
// puntajes de cada región, el campeón de la semana (más victorias competitivas) y la tabla de las 16 regiones.
import { htmlMedalla, htmlPerfil } from './insignias.js';
import { api, cuentaActual, alCambiarCuenta, refrescarCuenta, textoError } from './cuenta.js';
import { REGIONES_CHILE, regionChile, CAMBIO_REGION_DIAS } from '../../shared/regiones.js';

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TEXTOS = {
  region_reciente: `Ya elegiste tu región hace poco: se puede cambiar una vez cada ${CAMBIO_REGION_DIAS} días.`,
  region_invalida: 'Elige una región de la lista.',
};
const opcionesRegion = REGIONES_CHILE.map((r) => `<option value="${r.id}">${esc(r.nombre)}</option>`).join('');

export function conectarRankingRegional() {
  $('#ver-region').innerHTML = opcionesRegion;
  $('#mi-region').innerHTML = `<option value="">Sin elegir</option>${opcionesRegion}`;
  $('#panel-regiones').addEventListener('toggle', () => { if ($('#panel-regiones').open) void pintarTodo(); });
  $('#ver-region').onchange = () => void pintarRegion($('#ver-region').value);
  $('#mi-region').onchange = async (e) => {
    const nueva = e.target.value || null;
    const actual = cuentaActual()?.cuenta?.perfil?.region ?? null;
    if (actual && !confirm(`La región se puede cambiar una vez cada ${CAMBIO_REGION_DIAS} días. ¿Cambiar a ${regionChile(nueva)?.nombre ?? 'sin región'}?`)) {
      e.target.value = actual;
      return;
    }
    try {
      await api('perfil/region', { region: nueva });
      await refrescarCuenta();
      estado(nueva ? `Ahora apareces en el ranking de ${regionChile(nueva).nombre}.` : 'Ya no apareces en ningún ranking regional.');
      if (nueva) $('#ver-region').value = nueva;
      void pintarTodo();
    } catch (err) {
      e.target.value = actual ?? '';
      estado(TEXTOS[err.message] ?? textoError(err.message));
    }
  };
  alCambiarCuenta((c) => {
    $('#mi-region').disabled = !c;
    $('#mi-region').value = c?.cuenta?.perfil?.region ?? '';
  });
}

function estado(texto) { $('#estado-region').textContent = texto; }

async function pintarTodo() {
  const mia = cuentaActual()?.cuenta?.perfil?.region;
  if (mia && !$('#ver-region').dataset.tocado) $('#ver-region').value = mia;
  $('#ver-region').dataset.tocado = '1';
  await Promise.all([pintarRegion($('#ver-region').value), pintarRegiones()]);
}

async function pintarRegion(region) {
  const tabla = $('#tabla-region');
  tabla.innerHTML = '<li>Cargando…</li>';
  try {
    const r = await api(`ranking/region?region=${encodeURIComponent(region)}`);
    const yo = cuentaActual()?.cuenta?.perfil?.alias;
    estado(`${r.nombre}: ${r.jugadores} jugador${r.jugadores === 1 ? '' : 'es'} con partidas competitivas.${r.campeon ? ` Campeón de la semana: ${r.campeon.alias} (${r.campeon.victorias} victoria${r.campeon.victorias === 1 ? '' : 's'}).` : ' Esta semana todavía no hay campeón.'}`);
    tabla.innerHTML = r.tabla.length ? r.tabla.map((j) => `<li class="${j.alias === yo ? 'propio' : ''}">${htmlPerfil(j.alias, j.imagen)}<b>${esc(j.alias)}</b> ${htmlMedalla(j.rango?.id)}${esc(j.rango?.nombre ?? '')} · ${j.puntaje} pts${j.semana ? ` · ${j.semana} V esta semana` : ''}</li>`).join('')
      : '<li>Nadie de esta región ha jugado competitivo todavía. ¡Sé el primero!</li>';
  } catch (e) { tabla.innerHTML = `<li>${esc(textoError(e.message))}</li>`; }
}

async function pintarRegiones() {
  const tabla = $('#tabla-regiones');
  try {
    const { regiones } = await api('ranking/regiones');
    const orden = [...regiones].sort((a, b) => (b.nivel ?? -1) - (a.nivel ?? -1) || b.jugadores - a.jugadores);
    tabla.innerHTML = orden.map((r) => `<li><b>${esc(r.nombre)}</b> · ${r.jugadores} jugador${r.jugadores === 1 ? '' : 'es'}${r.nivel ? ` · nivel ${r.nivel}` : ''}${r.campeon ? ` · campeón: ${esc(r.campeon.alias)}` : ''}</li>`).join('');
  } catch (e) { tabla.innerHTML = `<li>${esc(textoError(e.message))}</li>`; }
}
