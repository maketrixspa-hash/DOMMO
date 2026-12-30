// API HTTP de la entrega 3 y de los minijuegos: cuentas, perfil, billetera de prueba, historial de duelos,
// disputas, clasificaciones y desafíos de minijuego validados por el servidor. JSON sobre /api/*.
import { randomBytes, randomInt } from 'node:crypto';
import { ErrorCuenta } from './cuentas.js';
import { ErrorBilletera, LIMITES } from './billetera.js';
import { APUESTA, REGLA_REDONDEO } from '../shared/apuesta.js';
import { MAPAS } from '../shared/mapas/index.js';
import { MINIJUEGOS, validarPunteria, validarRecorrido, mejorResultado } from '../shared/minijuegos.js';
import { esArma } from '../shared/constantes.js';
import { semillaAcademia } from '../shared/academia.js';
import { ligaActual, ritmoDeMapas } from './competicion.js';
import { ErrorProgreso } from './progreso.js';
import { CATALOGO, PAQUETES } from '../shared/progreso.js';
import { RANGOS } from '../shared/habilidad.js';

const LIMITE_CUERPO = 1_500_000; // un recorrido de 3 minutos ocupa unos 200 kB
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LUNES_EPOCH = Date.UTC(1970, 0, 5), UNA_SEMANA = 7 * 24 * 3600e3;

export function crearApi({ cuentas, billeteras, almacen, torneos, progreso, social, devolverCodigos = false, ahora = () => Date.now() }) {
  const desafios = new Map(); // id → desafío de minijuego (en memoria; vencen a la hora)
  const porCodigo = new Map();

  const leerCuerpo = (req) => new Promise((ok, mal) => {
    let largo = 0;
    const partes = [];
    req.on('data', (c) => {
      largo += c.length;
      if (largo > LIMITE_CUERPO) { mal(new ErrorCuenta('cuerpo_grande', 413)); req.destroy(); return; }
      partes.push(c);
    });
    req.on('end', () => {
      if (!largo) return ok({});
      try { ok(JSON.parse(Buffer.concat(partes).toString('utf8'))); } catch { mal(new ErrorCuenta('json_invalido')); }
    });
    req.on('error', mal);
  });

  const tokenDe = (req) => (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '') || null;
  const requerirCuenta = (req) => {
    const id = cuentas.sesion(tokenDe(req));
    if (!id) throw new ErrorCuenta('sin_sesion', 401);
    return id;
  };

  function historialDuelos(id) {
    return Object.values(almacen.datos.duelos ?? {})
      .filter((d) => d.cuentas.includes(id))
      .sort((a, b) => b.inicio - a.inicio)
      .slice(0, 50)
      .map((d) => {
        const r = almacen.datos.reservas[d.id];
        const alias = c => c ? almacen.datos.cuentas[c]?.alias ?? '—' : 'Invitado';
        const equipo = d.equipos?.[Object.keys(d.lados ?? {}).find(j => d.lados[j] === id)];
        const rival = equipo
          ? Object.keys(d.equipos).filter(j => d.equipos[j] !== equipo).map(j => alias(d.lados[j])).join(' + ')
          : alias(d.cuentas.find(c => c !== id));
        const gane = equipo ? d.resultado?.ganadorLado === equipo : d.resultado?.ganadorCuenta === id;
        const ganador = equipo ? d.resultado?.ganadorLado : d.resultado?.ganadorCuenta;
        return {
          id: d.id, inicio: d.inicio, fin: d.fin ?? null, mapa: d.mapa, competitivo: d.competitivo,
          rival, ...(equipo ? { equipos: true, equipo } : {}),
          resultado: !d.resultado ? 'en_curso' : gane ? 'victoria' : ganador ? 'derrota' : d.resultado.tipo,
          puntaje: d.puntajes?.[id] ?? null,
          apuesta: r ? { aporte: r.aporte, pozo: r.pozo, comision: r.comision, pago: r.pago, estado: r.estado, gane: r.ganador === id } : null,
          disputa: almacen.datos.disputas.find((x) => x.duelo === d.id && x.cuenta === id)?.estado ?? null,
        };
      });
  }

  // ---------------------------------------------------------------- minijuegos
  function limpiarDesafios() {
    for (const [id, d] of desafios) if (ahora() - d.creado > 3600e3) { desafios.delete(id); porCodigo.delete(d.codigo); }
  }
  function nuevoCodigo() {
    for (;;) {
      let c = '';
      for (let i = 0; i < 5; i++) c += ALFABETO[randomInt(ALFABETO.length)];
      if (!porCodigo.has(c)) return c;
    }
  }
  function participar(d, req, alias) {
    if (Object.keys(d.participantes).length >= (d.modo === 'duelo' ? 2 : 1)) throw new ErrorCuenta('desafio_lleno', 409);
    const cuenta = cuentas.sesion(tokenDe(req));
    if (cuenta && Object.values(d.participantes).some((p) => p.cuenta === cuenta)) throw new ErrorCuenta('ya_participas', 409);
    const token = randomBytes(12).toString('base64url');
    d.participantes[token] = { cuenta, alias: cuenta ? almacen.datos.cuentas[cuenta].alias : String(alias || 'Invitado').slice(0, 16), resultado: null };
    return { id: d.id, codigo: d.codigo, tipo: d.tipo, modo: d.modo, semilla: d.semilla, mapa: d.mapa, participante: token, semana: d.semana };
  }
  function estadoDesafio(d) {
    const ps = Object.values(d.participantes);
    const listo = ps.length === (d.modo === 'duelo' ? 2 : 1) && ps.every((p) => p.resultado);
    let ganador = null;
    if (listo && d.modo === 'duelo') {
      const [a, b] = ps;
      ganador = mejorResultado(d.tipo, a.resultado, b.resultado) ? a.alias : mejorResultado(d.tipo, b.resultado, a.resultado) ? b.alias : 'empate';
    }
    return { id: d.id, codigo: d.codigo, tipo: d.tipo, modo: d.modo, participantes: ps.map((p) => ({ alias: p.alias, resultado: p.resultado })), listo, ganador };
  }
  function clasificacion(tipo, tabla = almacen.datos.clasificaciones[tipo] ?? {}) {
    return Object.entries(tabla)
      .map(([cuenta, x]) => ({ alias: almacen.datos.cuentas[cuenta]?.alias ?? '—', ...x }))
      .sort((a, b) => (mejorResultado(tipo, a.resultado, b.resultado) ? -1 : mejorResultado(tipo, b.resultado, a.resultado) ? 1 : a.fecha - b.fecha))
      .slice(0, 20);
  }

  function retoSemanal() {
    const semana = Math.floor((ahora() - LUNES_EPOCH) / UNA_SEMANA);
    return { semana, tipo: semana % 2 ? 'punteria' : 'recorrido', semilla: (2027 + semana * 7919) >>> 0, vence: LUNES_EPOCH + (semana + 1) * UNA_SEMANA };
  }

  // Medallas ganadas para mostrarlas en placas: insignia de cada temporada (con su rango), copas semanales
  // ganadas y retos semanales de minijuego superados. La más reciente primero dentro de cada tipo.
  function medallasDe(id) {
    const p = almacen.datos.cuentas[id]?.progreso;
    const lista = [];
    for (const i of [...(p?.insignias ?? [])].reverse()) {
      const rango = RANGOS.find((r) => r.nombre === i.rango)?.id ?? 'cobre'; // las de antes de los ocho rangos decían Bronce
      lista.push({ tipo: 'temporada', nivel: rango, titulo: `Temporada ${i.temporada}`, detalle: `Rango ${i.rango}` });
    }
    for (const t of Object.values(torneos?.torneos ?? {}).filter((x) => x.ganador === id).sort((a, b) => b.creado - a.creado)) {
      lista.push({ tipo: 'copa', nivel: 'copa', titulo: t.nombre, detalle: 'Campeón', fecha: t.creado });
    }
    for (const [semana, tabla] of Object.entries(almacen.datos.semanales ?? {}).sort((a, b) => b[0] - a[0])) {
      if (!tabla[id]?.insignia) continue;
      const tipo = Number(semana) % 2 ? 'punteria' : 'recorrido';
      lista.push({ tipo: 'reto', nivel: 'reto', titulo: `Reto semanal · ${tipo === 'punteria' ? 'Puntería' : 'Recorrido'}`,
        detalle: 'Meta superada', fecha: tabla[id].fecha });
    }
    return lista;
  }

  // ---------------------------------------------------------------- rutas
  const rutas = {
    'GET /api/liga': async (req, b, url) => {
      const arma = url.searchParams.get('arma'), control = url.searchParams.get('control');
      if (!esArma(arma) || !['pc', 'tactil'].includes(control)) throw new ErrorCuenta('filtro_invalido');
      return ligaActual(almacen.datos, arma, control, ahora());
    },
    'GET /api/mapas/ritmo': async () => ({ mapas: ritmoDeMapas(almacen.datos.duelos) }),
    'GET /api/minijuego/semanal': async (req) => {
      const reto = retoSemanal();
      const tabla = almacen.datos.semanales?.[reto.semana] ?? {};
      const cuenta = cuentas.sesion(tokenDe(req));
      return { ...reto, tabla: clasificacion(reto.tipo, tabla), insignia: tabla[cuenta]?.insignia ?? false };
    },
    'POST /api/minijuego/semanal': async (req, b) => {
      limpiarDesafios();
      const reto = retoSemanal();
      const id = randomBytes(12).toString('base64url');
      const d = { ...reto, id, codigo: null, modo: 'solo', mapa: 'patio_ferroviario', creado: ahora(), participantes: {} };
      desafios.set(id, d);
      return participar(d, req, b.alias);
    },
    'GET /api/torneo/semanal': async (req) => {
      const codigo = torneos.semanal();
      return { ...torneos.detalle(codigo, cuentas.sesion(tokenDe(req))), campeones: torneos.campeones() };
    },
    'POST /api/torneo/crear': async (req, b) => torneos.crear(requerirCuenta(req), b),
    'POST /api/torneo/inscribir': async (req, b) => torneos.inscribir(b.codigo, requerirCuenta(req)),
    'POST /api/torneo/ver': async (req, b) => torneos.detalle(b.codigo, cuentas.sesion(tokenDe(req))),
    'POST /api/torneo/presencia': async (req, b) => torneos.confirmar(b.codigo, b.cruce, requerirCuenta(req)),
    'POST /api/torneo/ausencia': async (req, b) => torneos.ausencia(b.codigo, b.cruce, requerirCuenta(req)),
    'POST /api/registro': async (req, b) => cuentas.registrar(b),
    'POST /api/sesion': async (req, b) => cuentas.iniciarSesion(b),
    'POST /api/pase': async (req) => cuentas.crearPase(tokenDe(req)),
    'POST /api/pase/usar': async (req, b) => cuentas.usarPase(b.pase),
    'POST /api/salir': async (req) => { cuentas.cerrarSesion(tokenDe(req)); return { ok: true }; },
    'POST /api/recuperar': async (req, b) => {
      const codigo = cuentas.pedirRecuperacion(b.correo);
      // Siempre la misma respuesta (no revela si el correo existe). En modo prueba el código se devuelve
      // porque no hay proveedor de correo configurado.
      return { ok: true, ...(devolverCodigos && codigo ? { codigoPrueba: codigo } : {}) };
    },
    'POST /api/restablecer': async (req, b) => cuentas.restablecer(b),
    'GET /api/yo': async (req) => {
      const id = requerirCuenta(req);
      const racha = progreso.visita(id); // primera visita del día: suma la racha
      return { cuenta: cuentas.privado(id), billetera: billeteras.saldo(id), progreso: progreso.estado(id), racha };
    },
    // ------------------------------------------------ progreso: misiones, pase, tienda
    'GET /api/progreso': async (req) => { const id = requerirCuenta(req); return { ...progreso.estado(id), medallas: medallasDe(id) }; },
    'POST /api/progreso/practica': async (req, b) => {
      const id = requerirCuenta(req);
      return { premio: progreso.practica(id, b), progreso: progreso.estado(id) };
    },
    'POST /api/progreso/tutorial': async (req) => {
      const id = requerirCuenta(req);
      return { premio: progreso.tutorial(id), progreso: progreso.estado(id) };
    },
    // ------------------------------------------------ amigos, región y ranking regional
    'GET /api/amigos': async (req) => social.lista(requerirCuenta(req), { marcar: true }),
    'POST /api/amigos/pedir': async (req, b) => social.pedir(requerirCuenta(req), String(b.alias ?? '')),
    'POST /api/amigos/aceptar': async (req, b) => social.aceptar(requerirCuenta(req), String(b.alias ?? '')),
    'POST /api/amigos/quitar': async (req, b) => social.quitar(requerirCuenta(req), String(b.alias ?? '')),
    'POST /api/amigos/invitar': async (req, b) => social.invitar(requerirCuenta(req), String(b.alias ?? ''), b.codigo),
    'POST /api/amigos/descartar': async (req, b) => social.descartar(requerirCuenta(req), String(b.alias ?? ''), b.rechaza === true),
    'POST /api/perfil/imagen': async (req, b) => cuentas.fijarImagen(requerirCuenta(req), b.imagen),
    'POST /api/perfil/region': async (req, b) => social.fijarRegion(requerirCuenta(req), b.region ?? null),
    'GET /api/ranking/regiones': async () => social.regiones(),
    'GET /api/ranking/region': async (req, b, url) => social.ranking(url.searchParams.get('region')),
    'GET /api/tienda': async () => ({ catalogo: CATALOGO, paquetes: PAQUETES, pagoReal: false }),
    'POST /api/tienda/comprar': async (req, b) => {
      // Los paquetes con precio en pesos se muestran, pero el pago real sigue apagado (solo dinero de prueba).
      if (b.paquete || PAQUETES.some((p) => p.id === b.articulo)) throw new ErrorProgreso('pago_real_desactivado', 403);
      return progreso.comprar(requerirCuenta(req), String(b.articulo ?? ''));
    },
    'POST /api/tienda/equipar': async (req, b) => progreso.equipar(requerirCuenta(req), { tipo: b.tipo, articulo: b.articulo ?? null }),
    // Historial entre dos cuentas (rivalidad), desde la vista de quien pregunta.
    'GET /api/rivalidad': async (req, b, url) => {
      const yo = requerirCuenta(req);
      const otro = cuentas.porAlias(url.searchParams.get('alias'));
      if (!otro) throw new ErrorCuenta('perfil_inexistente', 404);
      const r = { victorias: 0, derrotas: 0, empates: 0, ultimos: [] };
      const duelos = Object.values(almacen.datos.duelos ?? {})
        .filter((d) => !d.equipos && d.resultado && d.cuentas.includes(yo) && d.cuentas.includes(otro) && d.resultado.tipo !== 'anulado')
        .sort((a, b2) => b2.inicio - a.inicio);
      for (const d of duelos) {
        const g = d.resultado.ganadorCuenta;
        const x = g === yo ? 'victoria' : g === otro ? 'derrota' : 'empate';
        r[x === 'victoria' ? 'victorias' : x === 'derrota' ? 'derrotas' : 'empates']++;
        if (r.ultimos.length < 5) r.ultimos.push({ resultado: x, mapa: d.mapa, inicio: d.inicio });
      }
      return { rival: almacen.datos.cuentas[otro].alias, ...r };
    },
    // Reporte de juego sospechoso: queda con el duelo para revisarlo junto a sus marcas automáticas.
    'POST /api/reporte': async (req, b) => {
      const id = requerirCuenta(req);
      const duelo = almacen.datos.duelos?.[String(b.duelo ?? '')];
      if (!duelo || !duelo.cuentas.includes(id)) throw new ErrorCuenta('duelo', 404);
      almacen.datos.reportes ??= [];
      if (almacen.datos.reportes.some((r) => r.duelo === duelo.id && r.cuenta === id)) throw new ErrorCuenta('ya_reportado', 409);
      const reporte = { id: almacen.nuevoId('r'), duelo: duelo.id, cuenta: id, motivo: String(b.motivo ?? '').slice(0, 300),
        marcas: duelo.marcas ?? null, fecha: ahora(), estado: 'pendiente' };
      almacen.datos.reportes.push(reporte);
      almacen.guardar(true);
      return { reporte: { id: reporte.id, estado: reporte.estado } };
    },
    'POST /api/verificar': async (req, b) => ({ verificacion: cuentas.verificarIdentidad(requerirCuenta(req), b), dineroReal: false }),
    'GET /api/perfil': async (req, b, url) => {
      const id = cuentas.porAlias(url.searchParams.get('alias'));
      if (!id) throw new ErrorCuenta('perfil_inexistente', 404);
      return { ...cuentas.publico(id), progreso: progreso.publico(id), medallas: medallasDe(id) };
    },
    'GET /api/billetera': async (req) => {
      const id = requerirCuenta(req);
      return {
        saldo: billeteras.saldo(id), historial: billeteras.historial(id),
        reglas: { ...LIMITES, apuesta: APUESTA, redondeo: REGLA_REDONDEO, moneda: 'CLP de prueba', dineroReal: false },
      };
    },
    'POST /api/billetera/recargar': async (req, b) => ({ movimiento: billeteras.recargarPrueba(requerirCuenta(req), Number(b.monto), b.clave ?? null), saldo: billeteras.saldo(requerirCuenta(req)) }),
    'POST /api/billetera/retirar': async (req, b) => ({ movimiento: billeteras.retirarPrueba(requerirCuenta(req), Number(b.monto)), saldo: billeteras.saldo(requerirCuenta(req)) }),
    'GET /api/duelos': async (req) => ({ duelos: historialDuelos(requerirCuenta(req)) }),
    'POST /api/disputa': async (req, b) => ({ disputa: billeteras.reportarDisputa(requerirCuenta(req), String(b.duelo ?? ''), b.motivo) }),
    'GET /api/clasificacion': async (req, b, url) => {
      const tipo = url.searchParams.get('tipo');
      if (!MINIJUEGOS[tipo]) throw new ErrorCuenta('minijuego_invalido');
      return { tipo, nombre: MINIJUEGOS[tipo].nombre, tabla: clasificacion(tipo) };
    },
    'POST /api/minijuego/desafio': async (req, b) => {
      limpiarDesafios();
      if (!MINIJUEGOS[b.tipo]) throw new ErrorCuenta('minijuego_invalido');
      const modo = b.modo === 'duelo' ? 'duelo' : 'solo';
      const id = almacen.nuevoId('m');
      const referencia = modo === 'solo' && b.referencia === true;
      const arma = esArma(b.arma) ? b.arma : 'm4a1';
      const d = { id, codigo: modo === 'duelo' ? nuevoCodigo() : null, tipo: b.tipo, modo, referencia, arma,
        semilla: referencia ? semillaAcademia(arma) : randomInt(1, 2 ** 31), mapa: 'patio_ferroviario', creado: ahora(), participantes: {} };
      desafios.set(id, d);
      if (d.codigo) porCodigo.set(d.codigo, id);
      return { ...participar(d, req, b.alias), referencia, arma };
    },
    'POST /api/minijuego/unir': async (req, b) => {
      const d = desafios.get(porCodigo.get(String(b.codigo ?? '').toUpperCase().trim()));
      if (!d) throw new ErrorCuenta('desafio_inexistente', 404);
      return participar(d, req, b.alias);
    },
    'POST /api/minijuego/resultado': async (req, b) => {
      const d = desafios.get(b.id);
      const p = d?.participantes[b.participante];
      if (!p) throw new ErrorCuenta('desafio_inexistente', 404);
      if (p.resultado) throw new ErrorCuenta('resultado_enviado', 409);
      const mapa = MAPAS[d.mapa];
      const v = d.tipo === 'punteria' ? validarPunteria(d.semilla, mapa, b.registro) : validarRecorrido(mapa, b.registro);
      if (!v.valido) throw new ErrorCuenta(`registro_invalido:${v.motivo}`, 422);
      const { valido, ...resultado } = v;
      p.resultado = resultado;
      let mejora = false;
      let insignia = false;
      if (p.cuenta && d.semana !== undefined && resultado.completo && d.semana === retoSemanal().semana) {
        const semanales = (almacen.datos.semanales ??= {});
        const tabla = (semanales[d.semana] ??= {});
        const anterior = tabla[p.cuenta];
        insignia = Boolean(anterior?.insignia || (d.tipo === 'punteria' ? resultado.aciertos >= 20 && resultado.precision >= 70 : resultado.tiempo <= 75));
        mejora = mejorResultado(d.tipo, resultado, anterior?.resultado);
        if (mejora) tabla[p.cuenta] = { resultado, fecha: ahora(), insignia };
        else if (insignia) anterior.insignia = true;
        almacen.guardar();
      } else if (p.cuenta && d.semana === undefined && !d.referencia) {
        const tabla = (almacen.datos.clasificaciones[d.tipo] ??= {});
        if (mejorResultado(d.tipo, resultado, tabla[p.cuenta]?.resultado)) { tabla[p.cuenta] = { resultado, fecha: ahora() }; mejora = true; almacen.guardar(); }
      }
      return { resultado, mejora, insignia, desafio: estadoDesafio(d) };
    },
    'GET /api/minijuego/estado': async (req, b, url) => {
      const d = desafios.get(url.searchParams.get('id'));
      if (!d) throw new ErrorCuenta('desafio_inexistente', 404);
      return estadoDesafio(d);
    },
  };

  return async function api(req, res) {
    const url = new URL(req.url, 'http://x');
    const ruta = rutas[`${req.method} ${url.pathname}`];
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.setHeader('cache-control', 'no-store');
    if (!ruta) { res.statusCode = 404; return res.end(JSON.stringify({ error: 'ruta' })); }
    try {
      const cuerpo = req.method === 'POST' ? await leerCuerpo(req) : {};
      res.end(JSON.stringify(await ruta(req, cuerpo, url)));
    } catch (e) {
      const conocido = e instanceof ErrorCuenta || e instanceof ErrorBilletera || e instanceof ErrorProgreso;
      res.statusCode = conocido ? e.estado : 500;
      res.end(JSON.stringify({ error: conocido ? e.motivo : 'interno' }));
      if (!conocido) console.error(e);
    }
  };
}
