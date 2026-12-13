const CLAVE = 'domo.rendimiento.v1';

function informes() {
  try { return JSON.parse(localStorage.getItem(CLAVE) ?? '{}') ?? {}; } catch { return {}; }
}

export function medirRendimiento(juego, inicio, calidad) {
  const recursos = performance.getEntriesByType('resource').filter((r) => r.startTime >= inicio);
  const lectura = {
    cargaMs: Math.round(performance.now() - inicio), bytes: recursos.reduce((sum, r) => sum + r.transferSize, 0),
    cache: recursos.every((r) => r.transferSize <= 300) ? 'caliente' : 'fría o mixta',
    mapa: juego.mapa.nombre,
  };
  let anterior = null, inicioCuadros = 0, cuadros = [], primerCuadro = true;
  return (t) => {
    if (document.hidden) { cuadros = []; anterior = null; return true; }
    if (primerCuadro) { lectura.cargaMs = Math.round(performance.now() - inicio); primerCuadro = false; }
    if (anterior === null) inicioCuadros = t;
    else cuadros.push(t - anterior);
    anterior = t;
    if (cuadros.length < 120 && (cuadros.length < 8 || t - inicioCuadros < 7000)) return true;
    cuadros.sort((a, b) => a - b);
    const memoria = performance.memory?.usedJSHeapSize;
    const total = informes(), grupo = (total[calidad] ??= {});
    grupo[lectura.cache] = { ...lectura, fecha: Date.now(), memoria, muestras: cuadros.length, p95: Math.round(cuadros[Math.floor(cuadros.length * .95)] * 10) / 10,
      fps: +(1000 / (cuadros.reduce((a, b) => a + b, 0) / cuadros.length)).toFixed(1) };
    try { localStorage.setItem(CLAVE, JSON.stringify(total)); } catch { /* almacenamiento opcional */ }
    return false;
  };
}

export function mostrarRendimiento(lista) {
  const resultados = informes();
  const filas = Object.entries(resultados).flatMap(([calidad, casos]) => Object.values(casos).map((r) => {
    const memoria = Number.isFinite(r.memoria) ? ` · memoria JS ${(r.memoria / 1e6).toFixed(0)} MB` : '';
    return `${calidad} · ${r.mapa} · caché ${r.cache} · ${(r.cargaMs / 1000).toFixed(1)} s · ${(r.bytes / 1e6).toFixed(2)} MB · ${r.fps} FPS · p95 ${r.p95} ms${memoria}`;
  }));
  lista.replaceChildren(...(filas.length ? filas : ['Juega unos segundos con cada perfil para ver sus mediciones.']).map((texto) =>
    Object.assign(document.createElement('li'), { textContent: texto })));
}
