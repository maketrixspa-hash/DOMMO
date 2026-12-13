import { MAPAS } from '../shared/mapas/index.js';

export function temporada(ahora) {
  const fecha = new Date(ahora), anio = fecha.getUTCFullYear();
  const trimestre = Math.floor(fecha.getUTCMonth() / 3);
  return { nombre: `${anio} · T${trimestre + 1}`, inicio: Date.UTC(anio, trimestre * 3, 1), fin: Date.UTC(anio, (trimestre + 1) * 3, 1) };
}

export function ligaActual(datos, arma, control, ahora) {
  const periodo = temporada(ahora);
  const jugadores = new Map();
  for (const duelo of Object.values(datos.duelos ?? {})) {
    if (!duelo.competitivo || duelo.arma !== arma || !Number.isFinite(duelo.fin) || duelo.fin < periodo.inicio || duelo.fin >= periodo.fin
        || !duelo.resultado || duelo.resultado.tipo === 'anulado' || !duelo.lados?.A || !duelo.lados?.B || duelo.lados.A === duelo.lados.B) continue;
    for (const lado of ['A', 'B']) {
      const cuenta = duelo.lados[lado];
      if (duelo.controles?.[lado] !== control || !datos.cuentas[cuenta]) continue;
      const resultado = duelo.resultado.ganadorLado;
      const fila = jugadores.get(cuenta) ?? { alias: datos.cuentas[cuenta].alias, puntos: 0, ganados: 0, jugados: 0 };
      fila.jugados++;
      if (resultado === lado) { fila.puntos += 3; fila.ganados++; }
      if (!resultado) fila.puntos++;
      jugadores.set(cuenta, fila);
    }
  }
  return { ...periodo, arma, control,
    tabla: [...jugadores.values()].sort((a, b) => b.puntos - a.puntos || b.ganados - a.ganados || a.alias.localeCompare(b.alias)).slice(0, 25) };
}

export function ritmoDeMapas(duelos) {
  const arenas = Object.fromEntries(Object.keys(MAPAS).map((id) => [id, { rondas: 0, sinContacto: 0,
    primeros: { A: 0, B: 0 }, victorias: { A: 0, B: 0 }, tiempos: [], rutas: {} }]));
  for (const duelo of Object.values(duelos ?? {})) {
    if (duelo.resultado?.tipo === 'anulado') continue;
    const arena = arenas[duelo.mapa];
    if (!arena) continue;
    for (const r of duelo.resumen?.rondas ?? []) {
      arena.rondas++;
      if (r.ganador === 'A' || r.ganador === 'B') arena.victorias[r.ganador]++;
      if (!Number.isFinite(r.primerDanoMs)) { arena.sinContacto++; continue; }
      arena.tiempos.push(r.primerDanoMs);
      if (r.encuentro) {
        arena.primeros[r.encuentro.lado]++;
        const clave = `${r.encuentro.origen || 'Patio'} → ${r.encuentro.destino || 'Patio'}`;
        arena.rutas[clave] = (arena.rutas[clave] ?? 0) + 1;
      }
    }
  }
  return Object.entries(arenas).map(([mapa, { tiempos, rutas, ...arena }]) => {
    tiempos.sort((a, b) => a - b);
    const centro = Math.floor(tiempos.length / 2);
    const medianaPrimerDanoMs = !tiempos.length ? null : tiempos.length % 2 ? tiempos[centro] : (tiempos[centro - 1] + tiempos[centro]) / 2;
    return { mapa, ...arena, medianaPrimerDanoMs, rutas: Object.entries(rutas).sort((a, b) => b[1] - a[1]).slice(0, 6) };
  });
}
