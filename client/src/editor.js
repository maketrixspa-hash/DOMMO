// Editor de mapas simple: se ponen piezas sobre un plano y cada una se refleja por el centro (simetría de punto,
// como en todos los mapas del juego). "Validar" usa el mismo análisis que las pruebas: bases protegidas, tres rutas
// transitables y parejas para los dos lados. Se guarda en este navegador y se comparte como enlace; se juega en práctica.
import { mapaDelEditor, PIEZAS_EDITOR, TAMANOS_EDITOR } from '../../shared/mapas/arenas.js';
import { analizarMapa } from '../../shared/mapas/analisis.js';
import { celdaDe } from '../../shared/nav.js';
import { dibujarPlano } from './render/plano.js';

const CLAVE = 'domo.mapaPropio';
const MEDIDAS = { muro: [6, .4], alta: [2, 2], baja: [2.4, 1.2], vidrio: [4, .16], madera: [4, .3], puerta: [4, .2] };

export function codificarMapa(def) {
  const json = JSON.stringify({ n: def.nombre, t: def.tamano, p: def.piezas.map((p) => [p.tipo, p.x, p.z, p.w, p.d, p.rot ? 1 : 0]) });
  return btoa(unescape(encodeURIComponent(json))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function decodificarMapa(codigo) {
  try {
    const json = decodeURIComponent(escape(atob(codigo.replaceAll('-', '+').replaceAll('_', '/'))));
    const d = JSON.parse(json);
    const piezas = (d.p ?? []).slice(0, 80).filter((p) => PIEZAS_EDITOR[p[0]]).map(([tipo, x, z, w, d2, rot]) => ({
      tipo, x: +x || 0, z: +z || 0, w: Math.min(20, Math.max(.2, +w || 1)), d: Math.min(20, Math.max(.16, +d2 || 1)), rot: rot ? Math.PI / 2 : 0,
    }));
    return { nombre: String(d.n ?? 'Mapa compartido').slice(0, 32), tamano: TAMANOS_EDITOR[d.t] ? d.t : 'chico', piezas };
  } catch { return null; }
}

export const mapaGuardado = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) ?? null; } catch { return null; } };

// Revisa el mapa con el mismo análisis que las pruebas de los mapas oficiales.
export function validarMapa(mapa) {
  const r = analizarMapa(mapa);
  const rutasOk = r.rutas.filter((x) => x.desdeA && x.desdeB);
  const pasosLibres = r.rutas.every((x) => r.rejilla.libre[celdaDe(r.rejilla, ...x.paso)] === 1);
  // La rejilla de navegación (celdas de 25 cm) da hasta ~0,7 m de diferencia aunque el mapa sea simétrico.
  const parejas = rutasOk.every((x) => Math.abs(x.desdeA.largo - x.desdeB.largo) < 1);
  const controles = [
    [r.visApar.visibles === 0, 'Bases protegidas', r.visApar.visibles ? 'Desde una base se ve la otra: pon un muro o cobertura alta entre ellas.' : 'Desde una base no se ve la otra.'],
    [rutasOk.length === 3 && pasosLibres, 'Tres rutas transitables', rutasOk.length === 3 && pasosLibres ? 'Se llega por el flanco oeste, el centro y el flanco este.'
      : `${3 - rutasOk.length || 1} ruta(s) bloqueadas: deja libre el paso marcado de cada ruta.`],
    [parejas, 'Rutas parejas', parejas ? 'Las dos bases tardan lo mismo por cada ruta.' : 'Una base llega antes que la otra por alguna ruta.'],
    [r.sim.conGemela === r.sim.total, 'Simetría', 'Cada pieza tiene su gemela al otro lado.'],
  ];
  return { analisis: r, controles, ok: controles.every((c) => c[0]) };
}

export function abrirEditor({ alJugar, codigo } = {}) {
  let def = (codigo && decodificarMapa(codigo)) || mapaGuardado() || { nombre: 'Mi mapa', tamano: 'chico', piezas: [] };
  let tipo = 'muro', girado = false, borrar = false, resultado = null;
  const raiz = document.createElement('section');
  raiz.id = 'editor-mapas';
  raiz.setAttribute('role', 'dialog');
  raiz.setAttribute('aria-label', 'Editor de mapas');
  raiz.innerHTML = `
    <header><h2>Editor de mapas</h2><button type="button" class="cerrar" aria-label="Cerrar editor">✕</button></header>
    <div class="editor-cuerpo">
      <canvas aria-label="Plano del mapa. Toca para poner una pieza; se refleja sola al otro lado."></canvas>
      <aside>
        <label>Nombre <input type="text" maxlength="32" data-e="nombre" /></label>
        <label>Tamaño <select data-e="tamano">${Object.keys(TAMANOS_EDITOR).map((t) => `<option value="${t}">${t[0].toUpperCase() + t.slice(1)} (${TAMANOS_EDITOR[t].join(' × ')} m)</option>`).join('')}</select></label>
        <div class="editor-piezas">${Object.entries(PIEZAS_EDITOR).map(([id, p]) => `<button type="button" class="tarjeta" data-pieza="${id}">${p.nombre}</button>`).join('')}</div>
        <label>Ancho <input type="number" step=".1" min=".2" max="20" data-e="w" /> m</label>
        <label>Fondo <input type="number" step=".1" min=".16" max="20" data-e="d" /> m</label>
        <div class="acciones">
          <button type="button" data-e="girar">Girar 90°</button>
          <button type="button" data-e="borrar">Borrar pieza</button>
          <button type="button" data-e="deshacer">Deshacer</button>
        </div>
        <div class="acciones">
          <button type="button" class="primario" data-e="validar">Validar</button>
          <button type="button" data-e="jugar">Probar en práctica</button>
          <button type="button" data-e="compartir">Copiar enlace</button>
        </div>
        <ul class="editor-controles" aria-live="polite"></ul>
        <p class="ayuda">Pones piezas en cualquier parte: cada una aparece reflejada al otro lado. Las bases están en los extremos sur y norte. El mapa se guarda en este navegador.</p>
      </aside>
    </div>`;
  document.body.append(raiz);
  const $ = (s) => raiz.querySelector(s);
  const lienzo = $('canvas'), g = lienzo.getContext('2d');
  let aMapa = null;
  const historial = [];

  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(def)); } catch { /* sin espacio: sigue en memoria */ } };
  const cambiar = (fn) => { historial.push(JSON.stringify(def)); if (historial.length > 50) historial.shift(); fn(); resultado = null; guardar(); pintar(); };

  function pintar() {
    const mapa = mapaDelEditor(def);
    const dpr = devicePixelRatio || 1;
    lienzo.width = lienzo.clientWidth * dpr; lienzo.height = lienzo.clientHeight * dpr;
    aMapa = dibujarPlano(g, mapa, lienzo.width, lienzo.height, { margen: 1.5 });
    // Mitad propia más clara, apariciones y pasos de ruta.
    for (const [lado, p] of Object.entries(mapa.apariciones)) {
      const [x, z] = aMapa(p.x, p.z);
      g.fillStyle = lado === 'A' ? '#4fa3ff' : '#ff6a5c';
      g.beginPath(); g.arc(x, z, 7 * dpr, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.font = `${11 * dpr}px system-ui`; g.fillText(`Base ${lado}`, x + 9 * dpr, z + 4 * dpr);
    }
    const rutas = resultado?.analisis.rutas ?? mapa.rutas;
    for (const r of rutas) {
      if (r.desdeA) {
        g.strokeStyle = r.color; g.lineWidth = 2 * dpr; g.globalAlpha = .8;
        g.beginPath();
        r.desdeA.puntos.forEach((p, i) => { const [x, z] = aMapa(p[0], p[2] ?? p[1]); if (i) g.lineTo(x, z); else g.moveTo(x, z); });
        g.stroke(); g.globalAlpha = 1;
      }
      const [x, z] = aMapa(...r.paso);
      g.strokeStyle = r.color; g.lineWidth = 2 * dpr;
      g.beginPath(); g.arc(x, z, 6 * dpr, 0, Math.PI * 2); g.stroke();
    }
    $('[data-e=nombre]').value = def.nombre;
    $('[data-e=tamano]').value = def.tamano;
    for (const b of raiz.querySelectorAll('[data-pieza]')) b.setAttribute('aria-pressed', b.dataset.pieza === tipo && !borrar);
    $('[data-e=borrar]').setAttribute('aria-pressed', borrar);
    $('[data-e=girar]').textContent = girado ? 'Girada 90°' : 'Girar 90°';
    const lista = $('.editor-controles');
    lista.replaceChildren(...(resultado?.controles ?? []).map(([ok, titulo, texto]) =>
      Object.assign(document.createElement('li'), { className: ok ? 'ok' : 'falla', textContent: `${ok ? '✓' : '✕'} ${titulo}: ${texto}` })));
  }

  function medidas() {
    const [w, d] = [+$('[data-e=w]').value || MEDIDAS[tipo][0], +$('[data-e=d]').value || MEDIDAS[tipo][1]];
    return girado ? [d, w] : [w, d];
  }

  lienzo.addEventListener('pointerdown', (ev) => {
    if (!aMapa) return;
    const dpr = devicePixelRatio || 1, rect = lienzo.getBoundingClientRect();
    let [x, z] = aMapa.inversa((ev.clientX - rect.left) * dpr, (ev.clientY - rect.top) * dpr);
    x = Math.round(x * 2) / 2; z = Math.round(z * 2) / 2;
    if (borrar) {
      // Borra la pieza más cercana, tocando la original o su reflejo.
      let mejor = -1, dist = 3;
      def.piezas.forEach((p, i) => { for (const s of [1, -1]) { const dd = Math.hypot(p.x * s - x, p.z * s - z); if (dd < dist) { dist = dd; mejor = i; } } });
      if (mejor >= 0) cambiar(() => def.piezas.splice(mejor, 1));
      return;
    }
    if (def.piezas.length >= 80) return;
    const [w, d] = medidas();
    cambiar(() => def.piezas.push({ tipo, x, z, w, d, rot: 0 }));
  });
  raiz.querySelectorAll('[data-pieza]').forEach((b) => { b.onclick = () => {
    tipo = b.dataset.pieza; borrar = false;
    [$('[data-e=w]').value, $('[data-e=d]').value] = MEDIDAS[tipo];
    pintar();
  }; });
  $('[data-e=nombre]').onchange = (e) => cambiar(() => { def.nombre = e.target.value.slice(0, 32) || 'Mi mapa'; });
  $('[data-e=tamano]').onchange = (e) => cambiar(() => { def.tamano = e.target.value; });
  $('[data-e=girar]').onclick = () => { girado = !girado; pintar(); };
  $('[data-e=borrar]').onclick = () => { borrar = !borrar; pintar(); };
  $('[data-e=deshacer]').onclick = () => { if (historial.length) { def = JSON.parse(historial.pop()); resultado = null; guardar(); pintar(); } };
  $('[data-e=validar]').onclick = () => { resultado = validarMapa(mapaDelEditor(def)); pintar(); };
  $('[data-e=jugar]').onclick = () => {
    resultado = validarMapa(mapaDelEditor(def));
    pintar();
    if (!resultado.ok) return;
    cerrar();
    alJugar?.(mapaDelEditor(def));
  };
  $('[data-e=compartir]').onclick = async () => {
    const url = `${location.origin}${location.pathname}?editor=${codificarMapa(def)}`;
    try { await navigator.clipboard.writeText(url); $('[data-e=compartir]').textContent = 'Enlace copiado'; } catch { prompt('Copia este enlace', url); }
    setTimeout(() => { $('[data-e=compartir]').textContent = 'Copiar enlace'; }, 1800);
  };
  const cerrar = () => { removeEventListener('resize', pintar); raiz.remove(); };
  $('.cerrar').onclick = cerrar;
  addEventListener('resize', pintar);
  [$('[data-e=w]').value, $('[data-e=d]').value] = MEDIDAS[tipo];
  requestAnimationFrame(pintar);
  return { cerrar };
}
