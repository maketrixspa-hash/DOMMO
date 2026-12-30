// Servidor autoritativo de DOMMO: salas privadas con código, cola competitiva pública, simulación del duelo
// a 60 Hz, instantáneas a 20 Hz, reconexión con plazo y cierre ordenado (entrega 2). Entrega 3: cuentas,
// puntaje y rangos, apuesta opcional con CLP de prueba y billetera (API en /api). Sirve también dist/.
//   npm run build && npm run servidor   → http://<ip-del-pc>:8787 desde el PC y desde el celular
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { join, extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { randomBytes, randomInt } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import { aceptarWebSocket } from './ws.js';
import { crearAlmacen } from './almacen.js';
import { Cuentas } from './cuentas.js';
import { Billeteras } from './billetera.js';
import { crearApi } from './api.js';
import { Torneos } from './torneos.js';
import { Progreso } from './progreso.js';
import { Social } from './social.js';
import { Duelo, RED, limitarDatosRival } from '../shared/duelo.js';
import { admiteEquipos, SEGUNDOS_ELECCION_PRIVADA } from '../shared/equipos.js';
import { MAPAS, rotacionCompetitiva } from '../shared/mapas/index.js';
import { semanaDe } from '../shared/progreso.js';
import { ARMA, esArma } from '../shared/constantes.js';
import { desglose, aporteValido } from '../shared/apuesta.js';
import { elegirRival, EMPAREJAMIENTO } from '../shared/emparejamiento.js';
import { HABILIDAD, rangoDe } from '../shared/habilidad.js';

const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I/L: se dictan sin confusión
const MAX_COLA_ESTADOS = 64 * 1024;
const ESPECTADORES_MAX = 8;
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.wav': 'audio/wav', '.ogg': 'audio/ogg',
};
const mapasHabilitados = () => Object.values(MAPAS).filter((m) => m.habilitado).map((m) => m.id);

export function crearServidor({
  puerto = 8787, host = '0.0.0.0', estaticos = null, registro = console.log, vaciaMax = 60,
  datos = null, almacen = null, devolverCodigos = false, ahoraApi, origenes = ['*'], eventoForzado = null,
} = {}) {
  const salas = new Map();
  const colas = new Map(); // arma → Map(conexión → perfil de espera)
  const conexiones = new Set();
  const metricas = { creadas: 0, inicios: 0, terminados: 0, revanchas: 0, colasEmparejadas: 0, esperaColaMs: 0, erroresCarga: 0, estadosOmitidos: 0 };
  const raizEstatica = estaticos && resolve(estaticos);
  let cierre;
  let siguienteId = 1;

  // ---------------------------------------------------------------- cuentas y billetera
  const al = almacen ?? crearAlmacen(datos);
  al.datos.duelos ??= {};
  const cuentas = new Cuentas(al, {
    // Sin proveedor de correo: el código queda en la consola del servidor (modo prueba).
    entregarCodigo: (c, codigo) => registro(`[cuentas] código de recuperación para ${c.alias}: ${codigo} (modo prueba, sin proveedor de correo)`),
  });
  const billeteras = new Billeteras(al);
  const torneos = new Torneos(al, ahoraApi);
  const progreso = new Progreso(al, { ...(ahoraApi ? { ahora: ahoraApi } : {}), eventoForzado });
  const liberadas = billeteras.liberarPendientes('servidor_reiniciado');
  if (liberadas) registro(`[billetera] ${liberadas} apuesta(s) de duelos anulados por reinicio: aportes devueltos`);
  const social = new Social(al, cuentas, { ...(ahoraApi ? { ahora: ahoraApi } : {}), presencia: estadoCuenta, salaInvitable });
  const api = crearApi({ cuentas, billeteras, almacen: al, torneos, progreso, social, devolverCodigos, ahora: ahoraApi });

  // Presencia para la lista de amigos: qué está haciendo una cuenta en el servidor de juego.
  function estadoCuenta(id) {
    for (const sala of salas.values()) {
      for (const [jugador, cuenta] of sala.cuentas) {
        if (cuenta === id && sala.conexiones.has(jugador)) return sala.duelo.fase === 'espera' || sala.duelo.fase === 'fin_duelo' ? 'en_sala' : 'jugando';
      }
    }
    for (const cola of colas.values()) for (const p of cola.values()) if (p.cuenta === id && vigente(p)) return 'buscando';
    return null;
  }
  // Una sala privada se puede compartir con un amigo si espera rival y quien invita está adentro.
  function salaInvitable(codigo, id) {
    const s = salas.get(codigo);
    if (!s || s.publica || s.torneo || s.duelo.fase !== 'espera' || s.duelo.completa) return null;
    if (![...s.cuentas.values()].includes(id)) return null;
    return { codigo: s.codigo, arma: s.arma, mapa: s.mapa, apuesta: s.apuesta?.aporte ?? null, equipos: s.duelo.equipos };
  }

  // ---------------------------------------------------------------- http (juego compilado y API)
  const http = createServer(async (req, res) => {
    // CORS: la página puede venir de otro dominio (p. ej. Vercel). La sesión viaja en Authorization, sin cookies.
    if (req.headers.origin && (req.url === '/salud' || req.url.startsWith('/api/'))) {
      const origen = req.headers.origin;
      if (origenes.includes('*') || origenes.includes(origen)) {
        res.setHeader('access-control-allow-origin', origenes.includes('*') ? '*' : origen);
        res.setHeader('vary', 'origin');
        res.setHeader('access-control-allow-headers', 'content-type, authorization');
        res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
        res.setHeader('access-control-max-age', '600');
      }
      if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
    }
    if (req.url === '/salud') { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ ok: true, salas: salas.size })); }
    if (req.url === '/api/beta/metricas' && req.method === 'GET') {
      res.setHeader('content-type', 'application/json');
      res.setHeader('cache-control', 'no-store');
      return res.end(JSON.stringify({ ...metricas, salas: salas.size, conexiones: conexiones.size,
        primerasPartidas: metricas.inicios - metricas.revanchas,
        enCola: [...colas.values()].reduce((total, cola) => total + cola.size, 0),
        esperaMediaMs: metricas.colasEmparejadas ? Math.round(metricas.esperaColaMs / metricas.colasEmparejadas) : null }));
    }
    // Actividad en vivo para la portada: cuántos buscan rival y cuántos juegan (solo números, sin nombres).
    if (req.url === '/api/actividad' && req.method === 'GET') {
      res.setHeader('content-type', 'application/json');
      res.setHeader('cache-control', 'no-store');
      let jugando = 0;
      for (const s of salas.values()) if (s.duelo.completa) jugando += s.duelo.cupo;
      return res.end(JSON.stringify({ buscando: [...colas.values()].reduce((t, c) => t + c.size, 0), jugando }));
    }
    if (req.url.startsWith('/api/')) return api(req, res);
    if (!raizEstatica) { res.statusCode = 404; return res.end('Servidor de DOMMO: usa el cliente de Vite (npm run dev) o compila con npm run build.'); }
    try {
      let ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (ruta.endsWith('/')) ruta += 'index.html';
      const archivo = resolve(raizEstatica, '.' + ruta);
      const desdeRaiz = relative(raizEstatica, archivo);
      if (isAbsolute(desdeRaiz) || desdeRaiz === '..' || desdeRaiz.startsWith('..' + sep)) { res.statusCode = 403; return res.end(); }
      const info = await stat(archivo);
      if (!info.isFile()) throw new Error('no es archivo');
      const etag = `W/"${info.size.toString(16)}-${Math.round(info.mtimeMs).toString(16)}"`;
      res.setHeader('etag', etag);
      res.setHeader('cache-control', ruta.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache');
      if (req.headers['if-none-match']?.split(/,\s*/).includes(etag)) { res.statusCode = 304; return res.end(); }
      res.setHeader('content-type', TIPOS[extname(archivo)] || 'application/octet-stream');
      res.setHeader('content-length', info.size);
      if (req.method === 'HEAD') return res.end();
      await pipeline(createReadStream(archivo), res);
    } catch {
      if (res.destroyed || res.headersSent) return;
      res.removeHeader('content-length');
      res.removeHeader('cache-control');
      res.removeHeader('etag');
      res.statusCode = 404; res.end('No encontrado');
    }
  });

  // ---------------------------------------------------------------- salas
  function nuevoCodigo() {
    for (;;) {
      let c = '';
      for (let i = 0; i < 5; i++) c += ALFABETO[randomInt(ALFABETO.length)];
      if (!salas.has(c)) return c;
    }
  }

  function crearSala(arma, { publica = false, mapa = 'patio_ferroviario', aporte = null, aparicionesCercanas = false, equipos = false, eleccion = false, segundosEleccion } = {}) {
    const codigo = nuevoCodigo();
    const armaElegida = arma; // vuelve a usarse si la sala pasa de un mapa de francotirador a otro
    arma = MAPAS[mapa]?.soloArma ?? arma; // mapas de francotirador: el arma la fija el mapa
    const sala = {
      codigo, arma, armaElegida, publica, mapa, duelo: new Duelo({ mapa: MAPAS[mapa], semilla: randomInt(2 ** 31), equipos, eleccion, segundosEleccion,
        aparicionesCercanas: aparicionesCercanas && !aporte && !publica }),
      conexiones: new Map(), tokens: new Map(), cuentas: new Map(), vaciaDesde: null, creada: Date.now(),
      apuesta: aporte ? { aporte, ...desglose(aporte), confirmados: new Set(), estado: 'pendiente' } : null,
      dueloId: null, dueloTerminado: false,
      espectadores: new Set(), // solo salas privadas, sin datos privados de los jugadores
    };
    if (sala.apuesta) sala.duelo.bloqueado = true; // no empieza hasta reservar los dos aportes
    salas.set(codigo, sala);
    metricas.creadas++;
    registro(`[sala ${codigo}] creada${publica ? ' (competitiva)' : ''}${aporte ? ` con apuesta de $${aporte} por jugador` : ''}`);
    return sala;
  }

  // Mapa y arma se eligen dentro de la sala privada: decide quien la creó (o quien lleva más tiempo en ella).
  // Con apuesta, solo mientras está solo: quien se une acepta la apuesta viendo el mapa y el arma.
  function ajustarSala(sala, con, m) {
    const d = sala.duelo;
    if (sala.publica || sala.torneo || d.jugadores[0]?.id !== con.id || (sala.apuesta && d.jugadores.length > 1)) return;
    const mapa = m.mapa ?? sala.mapa;
    if (!mapasHabilitados().includes(mapa) || (d.equipos && !admiteEquipos(MAPAS[mapa]))) return;
    const armaElegida = m.arma ?? sala.armaElegida;
    if (!esArma(armaElegida)) return;
    const arma = MAPAS[mapa].soloArma ?? armaElegida;
    if (mapa === sala.mapa && arma === sala.arma) return;
    const ahora = Date.now();
    if (ahora - (con.ajusteDesde ?? 0) > 1000) { con.ajusteDesde = ahora; con.ajustes = 0; }
    if (++con.ajustes > 10) return;
    if (d.ajustar(con.id, { mapa: MAPAS[mapa], arma })) Object.assign(sala, { mapa, arma, armaElegida });
  }

  const apuestaPublica = (sala) => sala.apuesta && {
    aporte: sala.apuesta.aporte, pozo: sala.apuesta.pozo, comision: sala.apuesta.comision, pago: sala.apuesta.pago,
    porcentaje: sala.apuesta.porcentaje, confirmados: sala.apuesta.confirmados.size, estado: sala.apuesta.estado,
  };

  function entrarSala(sala, con, datos) {
    quitarDeCola(con);
    const id = `j${siguienteId++}`;
    sala.duelo.agregar({ id, nombre: con.cuenta ? al.datos.cuentas[con.cuenta].alias : datos.nombre, personaje: datos.personaje,
      control: datos.control, arma: sala.arma, requiereCarga: datos.carga === true });
    if (datos.eleccion !== true) Object.assign(sala.duelo.jugador(id), { elegido: true, sinEleccion: true }); // versión sin pantalla de elección: no hace esperar al resto
    if (con.cuenta) sala.cuentas.set(id, con.cuenta);
    const token = randomBytes(18).toString('base64url');
    sala.tokens.set(token, id);
    vincular(sala, con, id, token);
    registro(`[sala ${sala.codigo}] entra ${id} (${datos.control === 'tactil' ? 'celular' : 'PC'}${con.cuenta ? `, cuenta ${al.datos.cuentas[con.cuenta].alias}` : ', invitado'})`);
  }

  function vincular(sala, con, id, token) {
    const vieja = sala.conexiones.get(id);
    sala.conexiones.set(id, con);
    if (vieja && vieja !== con) vieja.cerrar(4000); // otra pestaña con la misma sesión: queda la nueva
    sala.vaciaDesde = null;
    con.sala = sala; con.id = id;
    const j = sala.duelo.jugador(id);
    con.enviar({
      t: 'sala', codigo: sala.codigo, token, id, lado: j.lado, arma: sala.arma, publica: sala.publica, mapa: sala.mapa,
      equipos: sala.duelo.equipos, cupo: sala.duelo.cupo, puesto: j.puesto, equipo: j.lado,
      competitivo: sala.publica, torneo: sala.torneo ?? null, apuesta: apuestaPublica(sala), red: { hz: RED.hz, envioHz: RED.envioHz, plazo: RED.plazoReconexion },
    });
    con.enviar({ t: 'estado', ...limitarDatosRival(sala.duelo.instantanea(), con.id) });
  }

  function alCerrar(con) {
    quitarDeCola(con);
    con.mirando?.espectadores.delete(con);
    const sala = con.sala;
    if (!sala || sala.conexiones.get(con.id) !== con) return;
    sala.conexiones.delete(con.id);
    sala.duelo.desconectar(con.id);
    if (sala.duelo.fase === 'espera') olvidarEnEspera(sala, con.id);
    registro(`[sala ${sala.codigo}] se desconecta ${con.id}`);
    if (sala.conexiones.size === 0) sala.vaciaDesde = Date.now();
    despachar(sala);
  }

  // Quien se va antes de empezar libera su lugar y su confirmación de apuesta (salvo quien creó la sala).
  function olvidarEnEspera(sala, id) {
    const cuenta = sala.cuentas.get(id);
    sala.cuentas.delete(id);
    if (sala.apuesta && cuenta && sala.apuesta.estado === 'pendiente') sala.apuesta.confirmados.delete(cuenta);
  }

  // ---------------------------------------------------------------- apuesta
  function confirmarApuesta(sala, con, m) {
    const a = sala.apuesta;
    if (!a || a.estado !== 'pendiente' || !con.cuenta || !sala.cuentas.has(con.id)) return;
    if (!m.acepto || m.aporte !== a.aporte) {
      con.enviar({ t: 'error', motivo: 'apuesta_rechazada' });
      salirDeSala(sala, con);
      return;
    }
    a.confirmados.add(con.cuenta);
    if (a.confirmados.size === 2 && sala.duelo.jugadores.length === 2) {
      sala.dueloId = al.nuevoId('d');
      try {
        billeteras.reservar(sala.dueloId, [...sala.cuentas.values()], a.aporte);
        a.estado = 'reservada';
        sala.duelo.bloqueado = false;
        registro(`[sala ${sala.codigo}] apuesta reservada (${sala.dueloId})`);
      } catch (e) {
        a.estado = 'fallida';
        sala.dueloId = null;
        difundir(sala, { t: 'apuesta', ...apuestaPublica(sala), motivo: e.motivo ?? 'error' });
        for (const c of [...sala.conexiones.values()]) {
          c.enviar({ t: 'error', motivo: e.motivo === 'saldo_insuficiente' ? 'saldo_insuficiente' : 'apuesta_fallida' });
          salirDeSala(sala, c);
        }
        return;
      }
    }
    difundir(sala, { t: 'apuesta', ...apuestaPublica(sala) });
  }

  // ---------------------------------------------------------------- inicio y fin de cada duelo
  function alIniciarDuelo(sala) {
    metricas.inicios++;
    if (sala.dueloTerminado) metricas.revanchas++;
    if (!sala.dueloId || sala.dueloTerminado) { sala.dueloId = al.nuevoId('d'); sala.dueloTerminado = false; }
    // En equipos las claves son los puestos persistentes de la sala (j1, j2, ...).
    // Nunca se registra el resultado de la pareja como si fuese el de una sola cuenta.
    const { jugadores, equipos } = sala.duelo;
    const clave = j => equipos ? j.id : j.lado;
    const lados = Object.fromEntries(jugadores.map(j => [clave(j), sala.cuentas.get(j.id) ?? null]));
    al.datos.duelos[sala.dueloId] = {
      id: sala.dueloId, sala: sala.codigo, mapa: sala.mapa, arma: sala.arma, competitivo: sala.publica, inicio: Date.now(),
      controles: Object.fromEntries(jugadores.map(j => [clave(j), j.control])),
      ...(equipos ? { equipos: Object.fromEntries(jugadores.map(j => [j.id, j.lado])) } : {}),
      aparicionesCercanas: sala.duelo.aparicionesCercanas,
      lados, cuentas: Object.values(lados).filter(Boolean),
      apuesta: al.datos.reservas[sala.dueloId] ? sala.apuesta.aporte : null,
    };
    al.guardar();
  }

  function alTerminarDuelo(sala, resultado) {
    const registroDuelo = al.datos.duelos[sala.dueloId];
    sala.dueloTerminado = true;
    if (!registroDuelo || registroDuelo.resultado) return;
    metricas.terminados++;
    const { lados } = registroDuelo;
    const ganadorLado = resultado.tipo === 'victoria' || resultado.tipo === 'abandono' ? resultado.ganador : null;
    registroDuelo.fin = Date.now();
    registroDuelo.resultado = { tipo: resultado.tipo, ganadorLado, ganadorCuenta: ganadorLado ? lados[ganadorLado] ?? null : null, puntos: resultado.puntos };
    registroDuelo.resumen = resultado.resumen;
    if (resultado.marcas) {
      // Antitrampas: el duelo queda en la cola de revisión con sus marcas (no se sanciona en automático).
      registroDuelo.marcas = Object.fromEntries(Object.entries(resultado.marcas).map(([lado, m]) => [lados[lado] ?? lado, m]));
      (al.datos.revision ??= []).push({ duelo: registroDuelo.id, marcas: registroDuelo.marcas, fecha: Date.now() });
      registro(`[antitrampas] duelo ${registroDuelo.id} marcado para revisión: ${Object.values(resultado.marcas).flatMap((m) => m.motivos).join('; ')}`);
    }
    // Los 2 vs 2 quedan en el historial, fuera del ranking, premios y apuestas de 1 vs 1.
    if (sala.duelo.equipos) { al.guardar(true); return; }
    if (sala.torneo) torneos.avanzar(sala.torneo, registroDuelo.resultado.ganadorCuenta);
    // Puntaje y estadísticas (solo si los dos tienen cuenta y son personas distintas).
    const rangoAntes = {};
    if (lados.A && lados.B && lados.A !== lados.B) {
      progreso.ajustar(lados.A); progreso.ajustar(lados.B); // cambio de temporada antes de mover el puntaje
      const cambio = cuentas.registrarDuelo({
        A: lados.A, B: lados.B, resultado: ganadorLado ?? 'empate', competitivo: sala.publica,
        abandono: resultado.tipo === 'abandono' ? resultado.perdedor : null,
      });
      if (cambio) Object.assign(rangoAntes, { [lados.A]: cambio.rangoAntes.A, [lados.B]: cambio.rangoAntes.B });
      if (cambio) registroDuelo.puntajes = { [lados.A]: { antes: cambio.antes.A, despues: cambio.despues.A }, [lados.B]: { antes: cambio.antes.B, despues: cambio.despues.B } };
    }
    // Apuesta: ganador validado por el servidor → 92 % del pozo; sin ganador → cada aporte vuelve a su origen.
    let liquidacion = null;
    if (al.datos.reservas[sala.dueloId]?.estado === 'reservada') {
      liquidacion = ganadorLado && lados[ganadorLado] ? billeteras.pagar(sala.dueloId, lados[ganadorLado]) : billeteras.liberar(sala.dueloId, 'sin_ganador');
      sala.apuesta.estado = 'liquidada';
    }
    // Progreso (misiones, pase, perfil): cada cuenta suma lo suyo, también contra invitados.
    const premios = {};
    for (const lado of ['A', 'B']) {
      const cuenta = lados[lado];
      if (!cuenta || (lado === 'B' && cuenta === lados.A)) continue;
      const armaLado = sala.duelo.jugadores.find((j) => j.lado === lado)?.armaPrincipal ?? sala.arma;
      premios[cuenta] = progreso.alTerminarDuelo(cuenta, { gano: ganadorLado === lado, mapa: sala.mapa, arma: armaLado,
        stats: resultado.resumen?.jugadores?.[lado] ?? {} });
    }
    al.guardar(true);
    for (const [id, con] of sala.conexiones) {
      const cuenta = sala.cuentas.get(id);
      if (!cuenta) continue;
      const c = al.datos.cuentas[cuenta];
      con.enviar({
        t: 'liquidacion', duelo: sala.dueloId, competitivo: sala.publica,
        puntaje: registroDuelo.puntajes?.[cuenta] ?? null, rango: rangoDe(c.puntaje, c.progreso?.competitivas ?? c.estadisticas.competitivas),
        rangoAntes: rangoAntes[cuenta] ?? null,
        apuesta: liquidacion && { estado: liquidacion.estado, aporte: liquidacion.aporte, pozo: liquidacion.pozo, comision: liquidacion.comision, pago: liquidacion.pago, gane: liquidacion.ganador === cuenta },
        saldo: billeteras.saldo(cuenta), premio: premios[cuenta] ?? null,
        rival: (() => { const o = Object.values(lados).find((x) => x && x !== cuenta); return o ? al.datos.cuentas[o]?.alias ?? null : null; })(),
      });
    }
  }

  // Duelo anulado (servidor detenido, sala cerrada a medias): sin ganador, aportes devueltos, sin puntaje.
  function anular(sala, motivo) {
    if (sala.dueloId && al.datos.reservas[sala.dueloId]?.estado === 'reservada') billeteras.liberar(sala.dueloId, motivo);
    const r = al.datos.duelos[sala.dueloId];
    if (r && !r.resultado) { r.resultado = { tipo: 'anulado', motivo, ganadorLado: null, ganadorCuenta: null }; r.fin = Date.now(); }
  }

  function despachar(sala) {
    const eventos = sala.duelo.tomarEventos();
    if (!eventos.length) return;
    const publicos = [];
    for (const e of eventos) {
      if (e.tipo === 'inicio_duelo') alIniciarDuelo(sala);
      else if (e.tipo === 'fin_duelo') alTerminarDuelo(sala, e.resultado);
      // La compra incluye dinero e inventario. Ni el compañero ni el observador
      // deben recibir esos datos que ya se omiten en las instantáneas.
      if (e.tipo === 'compra' || e.tipo === 'compra_rechazada') {
        sala.conexiones.get(e.id)?.enviar({ t: 'eventos', e: [e] });
      } else publicos.push(e);
    }
    difundir(sala, { t: 'eventos', e: publicos });
  }

  function salirDeSala(sala, con) {
    quitarDeCola(con);
    sala.duelo.abandonar(con.id);
    if (sala.duelo.fase === 'espera') olvidarEnEspera(sala, con.id);
    despachar(sala);
    sala.conexiones.delete(con.id);
    con.sala = null;
    if (sala.conexiones.size === 0) sala.vaciaDesde = Date.now();
  }

  // ---------------------------------------------------------------- cola competitiva
  function quitarDeCola(con) {
    const arma = con.colaArma;
    if (!arma) return;
    const cola = colas.get(arma);
    cola?.delete(con);
    if (cola?.size === 0) colas.delete(arma);
    con.colaArma = null;
  }

  function perfilDeEspera(con, datos) {
    const c = con.cuenta && al.datos.cuentas[con.cuenta];
    const latencia = Number(datos.latencia);
    return {
      con, cuenta: con.cuenta ?? null, nombre: datos.nombre, personaje: datos.personaje,
      control: datos.control === 'tactil' ? 'tactil' : 'pc', cruzado: !!datos.cruzado, carga: datos.carga === true, eleccion: datos.eleccion === true,
      region: /^[a-z]{2,5}$/.test(datos.region ?? '') ? datos.region : null,
      latencia: Number.isFinite(latencia) ? Math.max(0, Math.min(1000, latencia)) : 80,
      puntaje: c ? c.puntaje : HABILIDAD.inicial, desde: Date.now(),
    };
  }

  // Historial temporal acotado. Los invitados se identifican por su alias.
  const ultimoMapa = new Map();
  function emparejarPar(arma, a, b) {
    metricas.colasEmparejadas += 2;
    metricas.esperaColaMs += Date.now() * 2 - a.desde - b.desde;
    quitarDeCola(a.con); quitarDeCola(b.con);
    const mapas = rotacionCompetitiva(semanaDe(Date.now()), arma).activos;
    const claves = [a, b].map(p => p.cuenta ? 'cuenta:' + p.cuenta : 'invitado:' + String(p.nombre ?? '').trim().toLowerCase().slice(0, 64));
    const anteriores = claves.map(k => ultimoMapa.get(k));
    const nuevos = mapas.filter(id => !anteriores.includes(id));
    const candidatos = nuevos.length ? nuevos : mapas;
    const mapa = candidatos[randomInt(candidatos.length)];
    const sala = crearSala(arma, { publica: true, mapa, eleccion: a.eleccion && b.eleccion });
    for (const clave of claves) {
      ultimoMapa.delete(clave);
      ultimoMapa.set(clave, mapa);
      if (ultimoMapa.size > 10000) ultimoMapa.delete(ultimoMapa.keys().next().value);
    }
    entrarSala(sala, a.con, a);
    entrarSala(sala, b.con, b);
  }

  const vigente = (p) => p.con.abierta && !p.con.socket?.destroyed && !p.con.sala;
  const candidatosDe = (cola, p) => [...cola.values()].filter((o) => o !== p && vigente(o) && !(p.cuenta && p.cuenta === o.cuenta));

  function emparejar(con, datos, arma) {
    quitarDeCola(con);
    const cola = colas.get(arma) ?? new Map();
    const yo = perfilDeEspera(con, datos);
    const rival = elegirRival(yo, candidatosDe(cola, yo), Date.now());
    if (rival) return emparejarPar(arma, rival, yo);
    cola.set(con, yo);
    colas.set(arma, cola);
    con.colaArma = arma;
    con.enviar({ t: 'cola', arma, control: yo.control, cruzado: yo.cruzado });
  }

  // Los márgenes crecen con la espera: cada segundo se reintenta con los que siguen en cola.
  function revisarColas() {
    for (const [arma, cola] of colas) {
      for (const p of [...cola.values()]) {
        if (!cola.has(p.con)) continue;
        if (!vigente(p)) { quitarDeCola(p.con); continue; }
        // Cada arma tiene su propia cola: escopeta con escopeta, subfusil con subfusil.
        const rival = elegirRival(p, candidatosDe(cola, p), Date.now());
        if (rival) emparejarPar(arma, rival, p);
      }
    }
    informarColas();
  }

  // A quien espera se le cuenta cuánto lleva (nunca cuántos hay buscando). Si pasó el tiempo de su rango y solo queda
  // gente del otro tipo de control, se le ofrece el juego cruzado sin salir de la búsqueda.
  function informarColas() {
    const ahora = Date.now();
    for (const [arma, cola] of colas) {
      const esperan = { pc: 0, tactil: 0 };
      for (const p of cola.values()) if (vigente(p)) esperan[p.control]++;
      for (const p of cola.values()) {
        if (!vigente(p)) continue;
        const segundos = Math.round((ahora - p.desde) / 1000), otro = p.control === 'pc' ? 'tactil' : 'pc';
        const ofrecerCruzado = !p.cruzado && segundos >= EMPAREJAMIENTO.esperaRango && esperan[p.control] < 2 && esperan[otro] > 0;
        p.con.enviar({ t: 'cola_info', arma, segundos, cruzado: p.cruzado, ofrecerCruzado });
      }
    }
  }

  // Cambiar "acepto juego cruzado" sin perder el lugar en la cola.
  function cambiarCruzado(con, valor) {
    const p = con.colaArma && colas.get(con.colaArma)?.get(con);
    if (!p) return;
    p.cruzado = valor === true;
    con.enviar({ t: 'cola', arma: con.colaArma, control: p.control, cruzado: p.cruzado });
    const rival = elegirRival(p, candidatosDe(colas.get(con.colaArma), p), Date.now());
    if (rival) emparejarPar(con.colaArma, rival, p);
  }

  // ---------------------------------------------------------------- mensajes
  function mensaje(con, texto) {
    let m;
    try { m = JSON.parse(texto); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    const sala = con.sala;
    const arma = m.arma ?? ARMA.id;
    if (!sala && ['crear', 'unir', 'buscar'].includes(m.t)) {
      con.cuenta = cuentas.sesion(m.sesion) ?? null; // sesión de cuenta opcional (invitado si no hay)
      if (!esArma(arma)) return con.enviar({ t: 'error', motivo: 'arma_invalida' });
    }
    switch (m.t) {
      case 'ping': con.enviar({ t: 'pong', c: m.c, tick: sala?.duelo.tick ?? 0 }); break;
      case 'crear': {
        if (sala) break;
        const equipos = m.equipos === true;
        if (equipos && (typeof m.mapa !== 'string' || !admiteEquipos(MAPAS[m.mapa]))) return con.enviar({ t: 'error', motivo: 'mapa_equipos' });
        if (equipos && m.apuesta != null) return con.enviar({ t: 'error', motivo: 'apuesta_equipos' });
        const mapa = mapasHabilitados().includes(m.mapa) ? m.mapa : 'patio_ferroviario';
        let aporte = null;
        if (m.apuesta !== undefined && m.apuesta !== null) {
          aporte = Number(m.apuesta);
          if (!con.cuenta) return con.enviar({ t: 'error', motivo: 'apuesta_sin_cuenta' });
          if (!aporteValido(aporte)) return con.enviar({ t: 'error', motivo: 'apuesta_monto' });
          if (billeteras.saldo(con.cuenta).disponible < aporte) return con.enviar({ t: 'error', motivo: 'saldo_insuficiente' });
        }
        const s = crearSala(arma, { mapa, aporte, equipos, eleccion: m.eleccion === true, segundosEleccion: SEGUNDOS_ELECCION_PRIVADA, aparicionesCercanas: m.aparicionesCercanas === true });
        if (s.apuesta) s.apuesta.confirmados.add(con.cuenta); // quien crea confirmó el desglose al crear
        entrarSala(s, con, m);
        break;
      }
      case 'buscar': if (!sala) emparejar(con, m, arma); break;
      case 'cruzado': if (!sala) cambiarCruzado(con, m.valor); break;
      case 'torneo': {
        if (sala) break;
        con.cuenta = cuentas.sesion(m.sesion) ?? null;
        if (!con.cuenta) return con.enviar({ t: 'error', motivo: 'torneo_sin_cuenta' });
        let cruce;
        try { cruce = torneos.preparar(m.codigo, m.cruce, con.cuenta); }
        catch (e) { return con.enviar({ t: 'error', motivo: e.message }); }
        let s = [...salas.values()].find((x) => x.torneo?.codigo === cruce.codigo && x.torneo.numero === cruce.numero
          && x.duelo.fase !== 'fin_duelo');
        if (s && [...s.cuentas.values()].includes(con.cuenta)) return con.enviar({ t: 'error', motivo: 'misma_cuenta' });
        if (!s) { s = crearSala(cruce.arma, { mapa: cruce.mapa, eleccion: m.eleccion === true }); s.torneo = cruce; }
        entrarSala(s, con, m);
        break;
      }
      case 'unir': {
        if (sala) break;
        const s = salas.get(String(m.codigo || '').toUpperCase().trim());
        if (!s || s.publica || s.torneo) return con.enviar({ t: 'error', motivo: 'sala_inexistente' });
        if (s.duelo.completa) return con.enviar({ t: 'error', motivo: 'sala_llena' });
        // Se juega con el arma de la sala. Solo la versión sin elección en la sala necesita traer la misma.
        if (m.eleccion !== true && s.arma !== arma && !MAPAS[s.mapa]?.soloArma) return con.enviar({ t: 'error', motivo: 'arma_distinta', arma: s.arma });
        if (s.apuesta && !con.cuenta) return con.enviar({ t: 'error', motivo: 'apuesta_sin_cuenta' });
        if (con.cuenta && [...s.cuentas.values()].includes(con.cuenta)) return con.enviar({ t: 'error', motivo: 'misma_cuenta' });
        entrarSala(s, con, m);
        break;
      }
      case 'apuesta': if (sala) confirmarApuesta(sala, con, m); break;
      case 'volver': {
        if (sala) break;
        const s = salas.get(String(m.codigo || '').toUpperCase());
        // Sin la sala, el servidor se reinició o la sala venció: el duelo queda anulado sin ganador.
        if (!s) return con.enviar({ t: 'error', motivo: 'sala_inexistente' });
        const id = s.tokens.get(m.token);
        if (!id || !s.duelo.jugador(id)) return con.enviar({ t: 'error', motivo: 'sesion_invalida' });
        quitarDeCola(con);
        con.cuenta = s.cuentas.get(id) ?? null;
        s.duelo.reconectar(id);
        vincular(s, con, id, m.token);
        registro(`[sala ${s.codigo}] vuelve ${id}`);
        break;
      }
      case 'ent':
        if (sala && Array.isArray(m.e)) for (const e of m.e.slice(0, 20)) sala.duelo.entrada(con.id, e);
        break;
      case 'elegir': sala?.duelo.elegir(con.id, m); break; // bando, personaje y «Listo» en la sala
      case 'ajustar': if (sala) ajustarSala(sala, con, m); break; // mapa y arma de la sala privada
      case 'iniciar': // sala privada 2 vs 2 que parte con tres
        if (sala && !sala.publica && !sala.torneo && sala.duelo.iniciarConTres(con.id)) registro(`[sala ${sala.codigo}] ${con.id} inicia con 3 jugadores`);
        break;
      case 'listo': sala?.duelo.marcarListo(con.id, m.rival); break;
      case 'carga_estado': {
        const jugador = sala?.duelo.jugador(con.id), anterior = jugador?.cargaEstado;
        sala?.duelo.informarCarga(con.id, m.rival, m.estado);
        if (jugador?.cargaEstado === 'error' && anterior !== 'error') metricas.erroresCarga++;
        break;
      }
      case 'revancha':
        if (sala && !sala.torneo) {
          sala.duelo.pedirRevancha(con.id, m.cambiar, () => {
            const disponibles = sala.publica ? rotacionCompetitiva(semanaDe(Date.now()), sala.arma).activos : mapasHabilitados();
            const otros = disponibles.filter(id => id !== sala.mapa && (!sala.duelo.equipos || admiteEquipos(MAPAS[id]))
              && (!MAPAS[id].soloArma || MAPAS[id].soloArma === sala.arma));
            return otros.length ? MAPAS[otros[randomInt(otros.length)]] : null;
          });
          sala.mapa = sala.duelo.mapa.id;
        }
        break;
      case 'comprar': sala?.duelo.comprar(con.id, m.articulo); break;
      case 'voz': {
        // WebRTC enlaza a la pareja de la sala en 1 vs 1 y a los compañeros en 2 vs 2.
        if (!sala || !m.d || typeof m.d !== 'object' || texto.length > 12000) break;
        const ahora = Date.now();
        if (ahora - (con.vozDesde ?? 0) > 1000) { con.vozDesde = ahora; con.vozCuenta = 0; }
        if (++con.vozCuenta > 40) break;
        const reenvio = JSON.stringify({ t: 'voz', d: m.d });
        for (const c of sala.conexiones.values()) {
          if (c === con) continue;
          if (sala.duelo.equipos && sala.duelo.jugador(c.id).lado !== sala.duelo.jugador(con.id).lado) continue;
          c.enviar(reenvio);
        }
        break;
      }
      case 'mirar': {
        if (sala || con.mirando) break;
        const s = salas.get(String(m.codigo || '').toUpperCase().trim());
        // Las salas competitivas no se pueden mirar (evita que alguien pase información al jugador).
        if (!s || s.publica) return con.enviar({ t: 'error', motivo: 'sala_inexistente' });
        if (s.espectadores.size >= ESPECTADORES_MAX) return con.enviar({ t: 'error', motivo: 'espectadores_llena' });
        s.espectadores.add(con);
        con.mirando = s;
        con.enviar({ t: 'espectador', codigo: s.codigo, mapa: s.mapa, arma: s.arma, equipos: s.duelo.equipos, cupo: s.duelo.cupo,
          torneo: s.torneo ?? null, red: { hz: RED.hz, envioHz: RED.envioHz } });
        con.enviar(limitarDatosRival({ t: 'estado', ...s.duelo.instantanea() }, null));
        registro(`[sala ${s.codigo}] entra un espectador (${s.espectadores.size})`);
        break;
      }
      case 'salir':
        con.mirando?.espectadores.delete(con);
        con.mirando = null;
        quitarDeCola(con);
        if (sala) salirDeSala(sala, con);
        break;
    }
  }

  function difundir(sala, obj) {
    if (obj.t === 'eventos' && !obj.e.length) return;
    if (obj.t === 'estado') {
      for (const c of sala.conexiones.values()) {
        if (c.socket.writableLength < MAX_COLA_ESTADOS) c.enviar(limitarDatosRival(obj, c.id));
        else metricas.estadosOmitidos++;
      }
      if (sala.espectadores.size) {
        const publico = JSON.stringify(limitarDatosRival(obj, null));
        for (const c of sala.espectadores) if (c.socket.writableLength < MAX_COLA_ESTADOS) c.enviar(publico);
      }
      return;
    }
    const texto = JSON.stringify(obj);
    for (const c of sala.conexiones.values()) c.enviar(texto);
    for (const c of sala.espectadores) c.enviar(texto);
  }

  http.on('upgrade', (req, socket, head) => {
    if (cierre || req.url.split('?', 1)[0] !== '/ws') return socket.destroy();
    const con = aceptarWebSocket(req, socket);
    if (!con) return;
    conexiones.add(con);
    con.on('mensaje', (t) => mensaje(con, t));
    con.once('cierre', () => {
      conexiones.delete(con);
      alCerrar(con);
    });
    if (head.length) con.recibir(head);
  });

  // ---------------------------------------------------------------- bucle a 60 Hz
  let ultimo = performance.now(), acumulado = 0, ultimaCola = 0;
  const cadaEnvio = Math.round(RED.hz / RED.envioHz);
  const bucle = setInterval(() => {
    const ahora = performance.now();
    acumulado = Math.min(acumulado + (ahora - ultimo) / 1000, 0.25);
    ultimo = ahora;
    while (acumulado >= 1 / RED.hz) {
      acumulado -= 1 / RED.hz;
      for (const sala of salas.values()) {
        sala.duelo.paso();
        despachar(sala);
        if (sala.duelo.tick % cadaEnvio === 0) difundir(sala, { t: 'estado', ...sala.duelo.instantanea() });
      }
    }
    if (ahora - ultimaCola > 1000) { ultimaCola = ahora; revisarColas(); }
    // Limpieza: salas vacías sin duelo en juego, o con más de 3 horas.
    for (const [codigo, sala] of salas) {
      const vacia = sala.vaciaDesde && Date.now() - sala.vaciaDesde > vaciaMax * 1000 && !sala.duelo.enCurso;
      if (vacia || Date.now() - sala.creada > 3 * 3600e3 || (sala.duelo.jugadores.length === 0 && sala.conexiones.size === 0)) {
        anular(sala, 'sala_cerrada');
        salas.delete(codigo);
        registro(`[sala ${codigo}] cerrada`);
      }
    }
  }, 4);
  bucle.unref();

  function escuchar() {
    return new Promise((ok, error) => {
      const alFallar = (e) => { http.off('listening', alEscuchar); error(e); };
      const alEscuchar = () => { http.off('error', alFallar); ok(http.address().port); };
      http.once('error', alFallar);
      http.once('listening', alEscuchar);
      http.listen(puerto, host);
    });
  }

  async function detener() {
    clearInterval(bucle);
    for (const sala of salas.values()) anular(sala, 'servidor_detenido');
    al.guardarYa();
    const httpCerrado = new Promise((ok) => http.close(() => ok()));
    http.closeAllConnections?.();
    const wsCerrados = [...conexiones].map((con) => {
      const cerrado = new Promise((ok) => con.once('cierre', ok));
      con.enviar({ t: 'cierre', motivo: 'servidor_detenido' });
      con.cerrar(1001);
      return cerrado;
    });
    await Promise.all([httpCerrado, ...wsCerrados]);
    salas.clear();
  }

  return {
    http, salas, escuchar, cuentas, billeteras, almacen: al,
    cerrar: () => cierre ??= detener(),
  };
}

// ------------------------------------------------------------------ ejecución directa
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const raiz = resolve(fileURLToPath(import.meta.url), '../..');
  const dist = join(raiz, 'dist');
  let estaticos = null;
  try { if ((await stat(join(dist, 'index.html'))).isFile()) estaticos = dist; } catch { /* sin compilar */ }
  const puerto = Number(process.env.PUERTO || process.env.PORT || 8787);
  const datos = process.env.DOMMO_DATOS || join(raiz, 'datos', 'dommo.json');
  // En modo prueba (por defecto) la API devuelve el código de recuperación: no hay proveedor de correo.
  const devolverCodigos = process.env.NODE_ENV !== 'production';
  // Orígenes permitidos para la API desde otra página (coma), p. ej. https://dommo.vercel.app. Por defecto, todos.
  const origenes = (process.env.DOMMO_ORIGENES || '*').split(',').map((o) => o.trim()).filter(Boolean);
  // DOMMO_EVENTO=ano_nuevo activa un evento fuera de fecha (para probarlo antes de que empiece).
  const eventoForzado = process.env.DOMMO_EVENTO || null;
  const srv = crearServidor({ puerto, estaticos, datos, devolverCodigos, origenes, eventoForzado });
  const p = await srv.escuchar();
  const ips = Object.values(networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
  console.log(`Servidor de DOMMO en el puerto ${p}${estaticos ? ' (sirve dist/)' : ' (solo salas: abre el juego con npm run dev)'}`);
  console.log(`  Datos de cuentas y billetera de prueba: ${datos}`);
  for (const ip of ips) console.log(`  En la red local: http://${ip}:${p}`);
  const salir = async () => { console.log('Cerrando: los duelos en curso quedan anulados y las apuestas se devuelven.'); await srv.cerrar(); process.exit(0); };
  process.on('SIGINT', salir);
  process.on('SIGTERM', salir);
}
