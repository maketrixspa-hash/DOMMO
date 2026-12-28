// Lo social de las cuentas: región de Chile y ranking regional, lista de amigos con presencia e invitaciones
// a una sala privada. Las amistades se guardan en el almacén; la presencia y las invitaciones viven en memoria
// (si el servidor se reinicia, solo se pierden invitaciones de hace un par de minutos).
import { ErrorCuenta } from './cuentas.js';
import { REGIONES_CHILE, regionChile, CAMBIO_REGION_DIAS } from '../shared/regiones.js';
import { semanaDe } from '../shared/progreso.js';

const EN_LINEA_MS = 50_000; // la página pregunta cada 20 s mientras está abierta
const INVITACION_MS = 120_000; // lo que espera a quien todavía no la ve
export const ACEPTAR_MS = 30_000; // desde que le aparece en pantalla
const MAX_AMIGOS = 100;
const MAX_PENDIENTES = 30;
const ESPERA_INVITAR_MS = 8_000; // a la misma persona
const TOP_REGION = 20;

export class Social {
  // presencia(id) → 'jugando' | 'en_sala' | 'buscando' | null (lo sabe el servidor de juego).
  // salaInvitable(codigo, id) → { codigo, arma, mapa } si la sala privada existe, espera rival y la cuenta está en ella.
  constructor(almacen, cuentas, { ahora = () => Date.now(), presencia = () => null, salaInvitable = () => null } = {}) {
    this.al = almacen;
    this.cuentas = cuentas;
    this.ahora = ahora;
    this.presencia = presencia;
    this.salaInvitable = salaInvitable;
    this.vistos = new Map(); // cuenta → última consulta
    this.invitaciones = new Map(); // cuenta invitada → [{ de, codigo, arma, mapa, creada, vista }]
    this.rechazos = new Map(); // "de>para" → { codigo, cuando }
    this.ultimaInvitacion = new Map(); // "de>para" → ms
  }
  get d() { return this.al.datos; }

  cuenta(id) {
    const c = this.d.cuentas[id];
    if (!c) throw new ErrorCuenta('cuenta', 404);
    return c;
  }
  otro(alias) {
    const id = this.cuentas.porAlias(alias);
    if (!id) throw new ErrorCuenta('perfil_inexistente', 404);
    return id;
  }
  red(id) {
    this.d.amigos ??= {};
    return (this.d.amigos[id] ??= { amigos: [], recibidas: [], enviadas: [] });
  }

  // ---------------------------------------------------------------- región y ranking
  fijarRegion(id, region) {
    const c = this.cuenta(id);
    if (region !== null && !regionChile(region)) throw new ErrorCuenta('region_invalida');
    if ((c.regionChile ?? null) === region) return { region, cambio: c.regionCambio ?? null };
    const desde = c.regionCambio ?? 0;
    const espera = desde + CAMBIO_REGION_DIAS * 864e5 - this.ahora();
    // La primera vez es libre; después, una vez al mes (quitarla también cuenta como cambio).
    if (c.regionChile && espera > 0) throw new ErrorCuenta('region_reciente', 429);
    c.regionChile = region;
    c.regionCambio = this.ahora();
    this.al.guardar();
    return { region, cambio: c.regionCambio };
  }

  // Victorias competitivas de esta semana por cuenta.
  victoriasSemana() {
    const semana = semanaDe(this.ahora()), cuenta = new Map();
    for (const d of Object.values(this.d.duelos ?? {})) {
      const g = d.resultado?.ganadorCuenta;
      if (!d.competitivo || !g || semanaDe(d.inicio) !== semana) continue;
      cuenta.set(g, (cuenta.get(g) ?? 0) + 1);
    }
    return cuenta;
  }

  jugadoresDe(region) {
    return Object.values(this.d.cuentas).filter((c) => c.regionChile === region && c.estadisticas.competitivas > 0);
  }

  // Campeón de la semana de una región: más victorias competitivas esta semana; empate → más puntaje.
  campeonDe(jugadores, victorias) {
    let mejor = null;
    for (const c of jugadores) {
      const v = victorias.get(c.id) ?? 0;
      if (!v) continue;
      if (!mejor || v > mejor.victorias || (v === mejor.victorias && c.puntaje > mejor.puntaje)) mejor = { alias: c.alias, victorias: v, puntaje: c.puntaje };
    }
    return mejor && { alias: mejor.alias, victorias: mejor.victorias };
  }

  ranking(region) {
    if (!regionChile(region)) throw new ErrorCuenta('region_invalida');
    const jugadores = this.jugadoresDe(region);
    const victorias = this.victoriasSemana();
    const tabla = jugadores.sort((a, b) => b.puntaje - a.puntaje || a.creada - b.creada).slice(0, TOP_REGION).map((c) => {
      const p = this.cuentas.publico(c.id);
      return { alias: c.alias, puntaje: c.puntaje, rango: p.rango, imagen: p.imagen, victorias: c.estadisticas.victorias, semana: victorias.get(c.id) ?? 0 };
    });
    return { region, nombre: regionChile(region).nombre, jugadores: jugadores.length, tabla, campeon: this.campeonDe(jugadores, victorias), semana: semanaDe(this.ahora()) };
  }

  // Resumen de las 16 regiones: jugadores, promedio de los 5 mejores puntajes y campeón de la semana.
  regiones() {
    const victorias = this.victoriasSemana();
    const filas = REGIONES_CHILE.map((r) => {
      const jugadores = this.jugadoresDe(r.id);
      const top = jugadores.map((c) => c.puntaje).sort((a, b) => b - a).slice(0, 5);
      return { id: r.id, nombre: r.nombre, jugadores: jugadores.length, nivel: top.length ? Math.round(top.reduce((s, x) => s + x, 0) / top.length) : null,
        campeon: this.campeonDe(jugadores, victorias) };
    });
    return { regiones: filas, semana: semanaDe(this.ahora()) };
  }

  // ---------------------------------------------------------------- amigos
  pedir(id, alias) {
    const otro = this.otro(alias);
    if (otro === id) throw new ErrorCuenta('eres_tu');
    const yo = this.red(id), el = this.red(otro);
    if (yo.amigos.includes(otro)) throw new ErrorCuenta('ya_son_amigos', 409);
    // Si el otro ya me había pedido amistad, pedirla de vuelta la acepta.
    if (yo.recibidas.includes(otro)) return this.aceptar(id, alias);
    if (yo.enviadas.includes(otro)) throw new ErrorCuenta('solicitud_enviada', 409);
    if (yo.amigos.length >= MAX_AMIGOS || el.amigos.length >= MAX_AMIGOS) throw new ErrorCuenta('amigos_lleno', 409);
    if (yo.enviadas.length >= MAX_PENDIENTES || el.recibidas.length >= MAX_PENDIENTES) throw new ErrorCuenta('demasiadas_solicitudes', 429);
    yo.enviadas.push(otro);
    el.recibidas.push(id);
    this.al.guardar();
    return this.lista(id);
  }

  aceptar(id, alias) {
    const otro = this.otro(alias);
    const yo = this.red(id), el = this.red(otro);
    if (!yo.recibidas.includes(otro)) throw new ErrorCuenta('sin_solicitud', 404);
    quitar(yo.recibidas, otro); quitar(el.enviadas, id);
    if (!yo.amigos.includes(otro)) yo.amigos.push(otro);
    if (!el.amigos.includes(id)) el.amigos.push(id);
    this.al.guardar();
    return this.lista(id);
  }

  // Rechaza una solicitud recibida, cancela una enviada o quita a un amigo.
  quitar(id, alias) {
    const otro = this.otro(alias);
    const yo = this.red(id), el = this.red(otro);
    quitar(yo.recibidas, otro); quitar(el.enviadas, id);
    quitar(yo.enviadas, otro); quitar(el.recibidas, id);
    quitar(yo.amigos, otro); quitar(el.amigos, id);
    this.al.guardar();
    return this.lista(id);
  }

  estadoDe(id) {
    const juego = this.presencia(id);
    if (juego) return juego;
    return this.ahora() - (this.vistos.get(id) ?? 0) < EN_LINEA_MS ? 'conectado' : 'desconectado';
  }

  // Lo que ve el jugador; también marca que sigue conectado.
  lista(id, { marcar = false } = {}) {
    if (marcar) this.vistos.set(id, this.ahora());
    const r = this.red(id);
    const alias = (x) => this.d.cuentas[x]?.alias ?? '—';
    const orden = { jugando: 0, en_sala: 1, buscando: 2, conectado: 3, desconectado: 4 };
    const amigos = r.amigos.filter((x) => this.d.cuentas[x]).map((x) => {
      const p = this.cuentas.publico(x);
      return { alias: p.alias, estado: this.estadoDe(x), rango: p.rango, region: this.d.cuentas[x].regionChile ?? null, imagen: p.imagen };
    }).sort((a, b) => orden[a.estado] - orden[b.estado] || a.alias.localeCompare(b.alias, 'es'));
    const vivas = this.vigentes(id);
    for (const v of vivas) v.vista ??= this.ahora(); // le acaba de llegar: empiezan a correr los segundos para aceptar
    const imagenes = Object.fromEntries([...r.recibidas, ...r.enviadas].filter((x) => this.d.cuentas[x]?.imagen).map((x) => [alias(x), this.d.cuentas[x].imagen]));
    return {
      amigos, imagenes, invitados: this.enviadasASala(id, r.amigos), recibidas: r.recibidas.map(alias), enviadas: r.enviadas.map(alias),
      // El mapa y el arma son los que la sala tiene ahora: se pueden cambiar después de invitar.
      invitaciones: vivas.map((i) => ({ ...i, ...this.salaInvitable(i.codigo, i.de) })).map((i) => ({ de: alias(i.de), codigo: i.codigo,
        arma: i.arma, mapa: i.mapa, creada: i.creada, resta: this.resta(i), ...(i.equipos ? { equipos: true } : {}) })),
    };
  }

  invitar(id, alias, codigo) {
    const otro = this.otro(alias);
    if (!this.red(id).amigos.includes(otro)) throw new ErrorCuenta('no_son_amigos', 403);
    const sala = this.salaInvitable(String(codigo ?? '').toUpperCase().trim(), id);
    if (!sala) throw new ErrorCuenta('sala_no_invitable', 409);
    const clave = `${id}>${otro}`;
    if (this.ahora() - (this.ultimaInvitacion.get(clave) ?? 0) < ESPERA_INVITAR_MS) throw new ErrorCuenta('invitacion_seguida', 429);
    this.ultimaInvitacion.set(clave, this.ahora());
    this.rechazos.delete(clave);
    const lista = (this.invitaciones.get(otro) ?? []).filter((i) => i.de !== id);
    lista.push({ de: id, ...sala, creada: this.ahora() });
    this.invitaciones.set(otro, lista.slice(-5));
    return { ok: true, estado: this.estadoDe(otro) };
  }

  resta(i) { return i.vista === undefined ? i.creada + INVITACION_MS - this.ahora() : i.vista + ACEPTAR_MS - this.ahora(); }
  // Invitaciones a una sala que siguen en pie; las demás se olvidan.
  vigentes(id) {
    const r = this.red(id);
    const vivas = (this.invitaciones.get(id) ?? []).filter((i) => this.resta(i) > 0 && r.amigos.includes(i.de) && this.salaInvitable(i.codigo, i.de));
    if (vivas.length) this.invitaciones.set(id, vivas); else this.invitaciones.delete(id);
    return vivas;
  }
  // Lo que ve quien invitó: a quién espera, cuánto le queda y quién dijo que no.
  enviadasASala(id, amigos) {
    return amigos.flatMap((x) => {
      const alias = this.d.cuentas[x]?.alias, i = this.vigentes(x).find((v) => v.de === id);
      if (i) return [{ alias, codigo: i.codigo, vista: i.vista !== undefined, resta: this.resta(i) }];
      const no = this.rechazos.get(`${id}>${x}`);
      return no && this.ahora() - no.cuando < ESPERA_INVITAR_MS ? [{ alias, codigo: no.codigo, rechazada: true, resta: no.cuando + ESPERA_INVITAR_MS - this.ahora() }] : [];
    });
  }

  // Quien recibe la invitación la descarta (o ya entró). Si dijo que no, quien invitó lo ve.
  descartar(id, alias, rechaza = false) {
    const otro = this.otro(alias);
    const suya = rechaza && this.vigentes(id).find((i) => i.de === otro);
    if (suya) this.rechazos.set(`${otro}>${id}`, { codigo: suya.codigo, cuando: this.ahora() });
    const lista = (this.invitaciones.get(id) ?? []).filter((i) => i.de !== otro);
    if (lista.length) this.invitaciones.set(id, lista); else this.invitaciones.delete(id);
    return { ok: true };
  }
}

function quitar(lista, x) {
  const i = lista.indexOf(x);
  if (i >= 0) lista.splice(i, 1);
}
