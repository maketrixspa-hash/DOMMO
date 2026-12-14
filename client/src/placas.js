// Placas de medallas: cada medalla ganada (insignia de temporada, copa semanal, reto semanal) se muestra como
// una placa metálica con su emblema. Un toque la abre en grande para mirarla o compartirla.
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Emblema original: escudo con estrella para las temporadas, copa para los torneos y diana para los retos.
const EMBLEMAS = {
  temporada: '<path d="M32 6 54 14v17c0 14-9.5 23-22 28C19.5 54 10 45 10 31V14Z" class="placa-fondo"/><path d="m32 17 4.4 9 9.9 1.4-7.2 7 1.7 9.8L32 39.6l-8.8 4.6 1.7-9.8-7.2-7 9.9-1.4Z" class="placa-brillo"/>',
  copa: '<path d="M20 10h24v9c0 9-5 15-12 16-7-1-12-7-12-16Z" class="placa-fondo"/><path d="M20 14h-7c0 8 4 12 9 13M44 14h7c0 8-4 12-9 13" class="placa-linea"/><path d="M29 35h6v8h6v6H23v-6h6Z" class="placa-fondo"/><path d="M27 16h10" class="placa-linea"/>',
  reto: '<circle cx="32" cy="32" r="22" class="placa-fondo"/><circle cx="32" cy="32" r="14" class="placa-linea"/><circle cx="32" cy="32" r="6" class="placa-brillo"/><path d="m32 32 18-18M44 14h6v6" class="placa-linea"/>',
};

const NOMBRE_NIVEL = { bronce: 'Bronce', plata: 'Plata', oro: 'Oro', elite: 'Élite', copa: 'Copa', reto: 'Reto' };

function emblema(m) {
  return `<svg class="placa-emblema" viewBox="0 0 64 64" aria-hidden="true">${EMBLEMAS[m.tipo] ?? EMBLEMAS.temporada}</svg>`;
}

export function htmlPlaca(m, alias, i = 0, grande = false) {
  const nivel = NOMBRE_NIVEL[m.nivel] ? m.nivel : 'bronce';
  return `<button type="button" class="placa placa-${nivel}${grande ? ' placa-grande' : ''}" data-placa="${i}" aria-label="${esc(`${m.titulo} · ${m.detalle}`)}">
    <span class="placa-remache" aria-hidden="true"></span><span class="placa-remache" aria-hidden="true"></span>
    ${emblema(m)}
    <span class="placa-texto"><b>${esc(m.titulo)}</b><small>${esc(m.detalle)}</small>${grande && alias ? `<em>${esc(alias)}</em>` : ''}</span>
  </button>`;
}

// Vitrina: todas las placas de un jugador; si no tiene, una invitación a ganarlas.
export function htmlVitrina(medallas, alias, { propia = false } = {}) {
  if (!medallas?.length) {
    return `<section class="vitrina-placas vacia"><h4>Medallas</h4><p class="ayuda">${propia
      ? 'Gana una copa semanal, supera un reto semanal o termina una temporada con rango para ganar tu primera placa.'
      : 'Todavía no tiene medallas.'}</p></section>`;
  }
  return `<section class="vitrina-placas"><h4>Medallas <small>${medallas.length}</small></h4>
    <div class="placas">${medallas.map((m, i) => htmlPlaca(m, alias, i)).join('')}</div></section>`;
}

// Conecta los toques de una vitrina ya pintada dentro de `caja`.
export function conectarVitrina(caja, medallas, alias) {
  for (const b of caja.querySelectorAll('.vitrina-placas [data-placa]')) {
    b.onclick = () => abrirPlaca(medallas[Number(b.dataset.placa)], alias);
  }
}

export function abrirPlaca(m, alias) {
  if (!m) return;
  document.querySelector('.placa-modal')?.remove();
  const modal = document.createElement('div');
  modal.className = 'placa-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', `Medalla: ${m.titulo}`);
  modal.innerHTML = `<div class="placa-modal-cuerpo">
      ${htmlPlaca(m, alias, 0, true)}
      <div class="acciones"><button type="button" class="compartir-placa">Compartir</button><button type="button" class="cerrar-placa">Cerrar</button></div>
      <p class="ayuda estado-placa" aria-live="polite"></p>
    </div>`;
  const cerrar = () => { modal.remove(); document.removeEventListener('keydown', tecla); };
  const tecla = (e) => { if (e.key === 'Escape') cerrar(); };
  modal.onclick = (e) => { if (e.target === modal) cerrar(); };
  modal.querySelector('.cerrar-placa').onclick = cerrar;
  modal.querySelector('.compartir-placa').onclick = async () => {
    const texto = `${alias ? `${alias} ganó` : 'Gané'} la medalla "${m.titulo} · ${m.detalle}" en DOMO.`;
    const url = alias ? `${location.origin}${location.pathname}?perfil=${encodeURIComponent(alias)}` : location.origin;
    const estado = modal.querySelector('.estado-placa');
    try {
      if (navigator.share) await navigator.share({ title: 'DOMO', text: texto, url });
      else { await navigator.clipboard.writeText(`${texto} ${url}`); estado.textContent = 'Copiado: pégalo donde quieras.'; }
    } catch { /* compartir cancelado */ }
  };
  document.addEventListener('keydown', tecla);
  document.body.append(modal);
  modal.querySelector('.cerrar-placa').focus();
}
