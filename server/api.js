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

const LIMITE_CUERPO = 1_500_000; // un recorrido de 3 minutos ocupa unos 200 kB
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LUNES_EPOCH = Date.UTC(1970, 0, 5), UNA_SEMANA = 7 * 24 * 3600e3;

export function crearApi({ cuentas, billeteras, almacen, torneos, devolverCodigos = false, ahora = () => Date.now() }) {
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
        const rival = d.cuentas.find((c) => c !== id);
        return {
          id: d.id, inicio: d.inicio, fin: d.fin ?? null, mapa: d.mapa, competitivo: d.competitivo,
          rival: rival ? almacen.datos.cuentas[rival]?.alias ?? '—' : 'Invitado',
          resultado: !d.resultado ? 'en_curso' : d.resultado.ganadorCuenta === id ? 'victoria' : d.resultado.ganadorCuenta ? 'derrota' : d.resultado.tipo,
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
    'POST /api/torneo/crear': async (req, b) => torneos.crear(requerirCuenta(req), b),
    'POST /api/torneo/inscribir': async (req, b) => torneos.inscribir(b.codigo, requerirCuenta(req)),
    'POST /api/torneo/ver': async (req, b) => torneos.detalle(b.codigo, cuentas.sesion(tokenDe(req))),
    'POST /api/torneo/presencia': async (req, b) => torneos.confirmar(b.codigo, b.cruce, requerirCuenta(req)),
    'POST /api/torneo/ausencia': async (req, b) => torneos.ausencia(b.codigo, b.cruce, requerirCuenta(req)),
    'POST /api/registro': async (req, b) => cuentas.registrar(b),
    'POST /api/sesion': async (req, b) => cuentas.iniciarSesion(b),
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
      return { cuenta: cuentas.privado(id), billetera: billeteras.saldo(id) };
    },
    'POST /api/verificar': async (req, b) => ({ verificacion: cuentas.verificarIdentidad(requerirCuenta(req), b), dineroReal: false }),
    'GET /api/perfil': async (req, b, url) => {
      const id = cuentas.porAlias(url.searchParams.get('alias'));
      if (!id) throw new ErrorCuenta('perfil_inexistente', 404);
      return cuentas.publico(id);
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
      const conocido = e instanceof ErrorCuenta || e instanceof ErrorBilletera;
      res.statusCode = conocido ? e.estado : 500;
      res.end(JSON.stringify({ error: conocido ? e.motivo : 'interno' }));
      if (!conocido) console.error(e);
    }
  };
}
