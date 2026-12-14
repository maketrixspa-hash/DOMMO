// Progreso de cada cuenta (servidor = fuente de verdad): misiones, pase de temporada, racha, fichas, aspectos,
// insignias de temporada y el registro que alimenta el perfil público. Vive dentro de cuenta.progreso.
import { HABILIDAD, rangoDe } from '../shared/habilidad.js';
import {
  temporadaDe, finTemporada, diaDe, misionesDe, MISIONES, XP, nivelDe, TEMPORADA, recompensaNivel,
  avanzarRacha, premioRacha, CATALOGO,
} from '../shared/progreso.js';
import { eventoActivo, avanceEvento } from '../shared/eventos.js';
import { MAPAS } from '../shared/mapas/index.js';

export class ErrorProgreso extends Error {
  constructor(motivo, estado = 400) { super(motivo); this.motivo = motivo; this.estado = estado; }
}

const PRACTICA_MIN_MS = 45_000; // un duelo de práctica dura más que esto: evita sumar en bucle
const SUMABLES = ['duelos', 'victorias', 'bajas', 'cabeza', 'granadas', 'rondas', 'rondasConHumo'];

export class Progreso {
  // eventoForzado: id de un evento para probarlo fuera de fecha (variable DOMMO_EVENTO del servidor).
  constructor(almacen, { ahora = () => Date.now(), eventoForzado = null } = {}) {
    this.al = almacen;
    this.ahora = ahora;
    this.eventoForzado = eventoForzado;
  }
  evento() { return eventoActivo(this.ahora(), this.eventoForzado); }
  cuenta(id) {
    const c = this.al.datos.cuentas[id];
    if (!c) throw new ErrorProgreso('cuenta', 404);
    return c;
  }

  // Crea el progreso, cambia de temporada si corresponde y renueva las misiones del día y la semana.
  ajustar(id) {
    const c = this.cuenta(id), ahora = this.ahora(), temporada = temporadaDe(ahora);
    const p = (c.progreso ??= {
      temporada, competitivas: c.estadisticas.competitivas, xp: 0, nivel: 0, fichas: 0,
      racha: null, misiones: {}, tengo: [], equipo: { aspecto: null, tarjeta: null, titulo: null }, insignias: [],
      registro: { tiros: 0, impactos: 0, bajas: 0, cabeza: 0, porArma: {}, victoriasPorMapa: {} }, tutorial: false, ultimaPractica: 0,
    });
    if (p.temporada !== temporada) {
      if (p.competitivas >= HABILIDAD.partidasCalibracion) {
        p.insignias.push({ temporada: p.temporada, rango: rangoDe(c.puntaje, p.competitivas).nombre });
      }
      c.puntaje = Math.round((c.puntaje + HABILIDAD.inicial) / 2);
      Object.assign(p, { temporada, competitivas: 0, xp: 0, nivel: 0 });
    }
    // Solo se guardan las misiones vigentes.
    const vigentes = misionesDe(ahora);
    const previas = p.misiones;
    p.misiones = Object.fromEntries(vigentes.map((m) => [m.id, previas[m.id] ?? { progreso: 0, lista: false }]));
    return { c, p, vigentes };
  }

  ganarXp(p, xp) {
    p.xp += xp;
    const nuevo = nivelDe(p.xp), premios = [];
    while (p.nivel < nuevo) {
      p.nivel++;
      const r = recompensaNivel(p.nivel);
      p.fichas += r.fichas;
      if (r.cosmetico && !p.tengo.includes(r.cosmetico)) p.tengo.push(r.cosmetico);
      premios.push({ nivel: p.nivel, ...r });
    }
    return premios;
  }

  // datos: { duelos, victorias, bajas, cabeza, granadas, rondas, rondasConHumo }; donde: 'linea' | 'practica'.
  sumar(id, datos, donde, xpBase) {
    const { p, vigentes } = this.ajustar(id);
    const hechas = [];
    let xp = xpBase;
    for (const m of vigentes) {
      const estado = p.misiones[m.id];
      if (estado.lista || (m.donde === 'linea' && donde !== 'linea')) continue;
      estado.progreso = Math.min(m.meta, estado.progreso + (datos[MISIONES[m.mision].cuenta] ?? 0));
      if (estado.progreso >= m.meta) {
        estado.lista = true;
        xp += m.xp;
        p.fichas += m.fichas;
        hechas.push({ texto: m.texto, xp: m.xp, fichas: m.fichas });
      }
    }
    // Misiones del evento vigente: cada una entrega un premio que no se vende.
    const ev = this.evento();
    if (ev) {
      const estado = ((p.eventos ??= {})[ev.id] ??= {});
      for (const m of ev.misiones) {
        const e = (estado[m.id] ??= { progreso: 0, lista: false });
        const suma = e.lista ? 0 : avanceEvento(m, datos, donde);
        if (!suma) continue;
        e.progreso = Math.min(m.meta, e.progreso + suma);
        if (e.progreso < m.meta) continue;
        e.lista = true;
        xp += m.xp;
        if (!p.tengo.includes(m.premio)) p.tengo.push(m.premio);
        hechas.push({ texto: m.texto, xp: m.xp, fichas: 0, premio: m.premio, evento: ev.id });
      }
    }
    const niveles = this.ganarXp(p, xp);
    this.al.guardar();
    return { xp, misiones: hechas, niveles };
  }

  // Fin de un duelo en línea con cuenta. resumen: estadísticas del lado de esa cuenta.
  alTerminarDuelo(id, { gano, mapa, arma, stats }) {
    const { p } = this.ajustar(id);
    const r = p.registro;
    r.tiros += stats.tiros ?? 0; r.impactos += stats.impactos ?? 0; r.bajas += stats.bajas ?? 0; r.cabeza += stats.cabeza ?? 0;
    r.porArma[arma] = (r.porArma[arma] ?? 0) + 1;
    if (gano) r.victoriasPorMapa[mapa] = (r.victoriasPorMapa[mapa] ?? 0) + 1;
    const datos = { duelos: 1, victorias: gano ? 1 : 0, bajas: stats.bajas ?? 0, cabeza: stats.cabeza ?? 0,
      granadas: stats.granadas ?? 0, rondas: stats.rondas ?? 0, rondasConHumo: stats.rondasConHumo ?? 0, mapa };
    return this.sumar(id, datos, 'linea', XP.duelo + (gano ? XP.victoria : 0) + XP.ronda * datos.rondas);
  }

  // Práctica contra el bot: la informa el cliente, así que tiene topes y un intervalo mínimo.
  practica(id, cuerpo) {
    const { p } = this.ajustar(id);
    if (this.ahora() - p.ultimaPractica < PRACTICA_MIN_MS) throw new ErrorProgreso('practica_muy_seguida', 429);
    p.ultimaPractica = this.ahora();
    const tope = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
    const datos = { duelos: 1, victorias: cuerpo.victoria ? 1 : 0, bajas: tope(cuerpo.bajas, 7), cabeza: tope(cuerpo.cabeza, 7),
      granadas: tope(cuerpo.granadas, 14), rondas: tope(cuerpo.rondas, 7), rondasConHumo: tope(cuerpo.rondasConHumo, 7) };
    datos.cabeza = Math.min(datos.cabeza, datos.bajas);
    datos.rondasConHumo = Math.min(datos.rondasConHumo, datos.rondas);
    datos.mapa = MAPAS[cuerpo.mapa]?.habilitado ? cuerpo.mapa : null;
    return this.sumar(id, datos, 'practica', XP.practica + (datos.victorias ? XP.practicaVictoria : 0));
  }

  tutorial(id) {
    const { p } = this.ajustar(id);
    if (p.tutorial) return { xp: 0, misiones: [], niveles: [], repetido: true };
    p.tutorial = true;
    p.fichas += 100;
    const niveles = this.ganarXp(p, XP.tutorial);
    this.al.guardar();
    return { xp: XP.tutorial, fichas: 100, misiones: [], niveles };
  }

  // Primera visita del día: avanza la racha y entrega su premio.
  visita(id) {
    const { p } = this.ajustar(id);
    const r = avanzarRacha(p.racha, diaDe(this.ahora()));
    p.racha = { dias: r.dias, ultimo: r.ultimo };
    if (!r.nueva) return null;
    const premio = premioRacha(r.dias);
    p.fichas += premio.fichas;
    const niveles = this.ganarXp(p, premio.xp);
    this.al.guardar();
    return { dias: r.dias, ...premio, niveles };
  }

  comprar(id, articulo) {
    const { p } = this.ajustar(id);
    const item = CATALOGO[articulo];
    if (!item) throw new ErrorProgreso('articulo');
    if (item.precio === null) throw new ErrorProgreso('solo_pase');
    if (p.tengo.includes(articulo)) throw new ErrorProgreso('ya_tienes', 409);
    if (p.fichas < item.precio) throw new ErrorProgreso('fichas_insuficientes', 402);
    p.fichas -= item.precio;
    p.tengo.push(articulo);
    this.al.guardar(true);
    return this.estado(id);
  }

  // articulo null quita lo equipado de ese tipo.
  equipar(id, { tipo, articulo }) {
    const { p } = this.ajustar(id);
    if (!['aspecto', 'tarjeta', 'titulo'].includes(tipo)) throw new ErrorProgreso('tipo');
    if (articulo !== null && (CATALOGO[articulo]?.tipo !== tipo || !p.tengo.includes(articulo))) throw new ErrorProgreso('no_lo_tienes', 403);
    p.equipo[tipo] = articulo;
    this.al.guardar();
    return this.estado(id);
  }

  estado(id) {
    const { p, vigentes } = this.ajustar(id);
    return {
      temporada: p.temporada, finTemporada: finTemporada(p.temporada), xp: p.xp, nivel: p.nivel, niveles: TEMPORADA.nivelesPase,
      xpNivel: TEMPORADA.xpPorNivel, proximo: p.nivel < TEMPORADA.nivelesPase ? recompensaNivel(p.nivel + 1) : null,
      fichas: p.fichas, racha: p.racha?.dias ?? 0, tutorial: p.tutorial,
      misiones: vigentes.map((m) => ({ ...m, progreso: p.misiones[m.id].progreso, lista: p.misiones[m.id].lista })),
      tengo: p.tengo, equipo: p.equipo, insignias: p.insignias, evento: this.estadoEvento(p),
    };
  }

  estadoEvento(p) {
    const ev = this.evento();
    if (!ev) return null;
    const est = p.eventos?.[ev.id] ?? {};
    return {
      id: ev.id, nombre: ev.nombre, inicio: ev.inicio, fin: ev.fin, medianoche: ev.medianoche, mapa: ev.mapa,
      misiones: ev.misiones.map((m) => ({ id: m.id, texto: m.texto, meta: m.meta, xp: m.xp, premio: m.premio,
        progreso: est[m.id]?.progreso ?? 0, lista: est[m.id]?.lista ?? false })),
    };
  }

  // Lo que se muestra en el perfil público.
  publico(id) {
    const p = this.al.datos.cuentas[id]?.progreso;
    if (!p) return null;
    const r = p.registro;
    const mayor = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    return {
      nivel: p.nivel, temporada: p.temporada, racha: p.racha?.dias ?? 0, insignias: p.insignias, equipo: p.equipo,
      precision: r.tiros ? Math.round((r.impactos / r.tiros) * 100) : null, bajas: r.bajas, cabeza: r.cabeza,
      armaFavorita: mayor(r.porArma), mapaFuerte: mayor(r.victoriasPorMapa),
    };
  }
}

export const SUMABLES_PROGRESO = SUMABLES;
