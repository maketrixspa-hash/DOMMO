// Pruebas de las 7 mejoras: evento de Año Nuevo, amigos con presencia e invitación, ranking por región,
// giroscopio, vibración, cola competitiva por tipo de control (aviso de espera y juego cruzado sin salir) y
// el service worker del juego instalable.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearAlmacen } from '../server/almacen.js';
import { Cuentas } from '../server/cuentas.js';
import { Progreso } from '../server/progreso.js';
import { Social } from '../server/social.js';
import { crearServidor } from '../server/servidor.js';
import { EVENTOS, eventoActivo } from '../shared/eventos.js';
import { CATALOGO } from '../shared/progreso.js';
import { REGIONES_CHILE } from '../shared/regiones.js';
import { giroDeVista } from '../client/src/entrada/giroscopio.js';
import { patronDeSonido, PATRONES } from '../client/src/entrada/hapticos.js';
import { codigoSw } from '../tools/vite-sw.js';

const DIA = 864e5;
const AN = EVENTOS.find((e) => e.id === 'ano_nuevo_2027');

function entorno(inicio = Date.UTC(2026, 11, 14, 15)) {
  let ahora = inicio;
  const al = crearAlmacen();
  al.datos.duelos = {};
  const cuentas = new Cuentas(al, { ahora: () => ahora });
  const progreso = new Progreso(al, { ahora: () => ahora });
  const nueva = (alias) => cuentas.registrar({ alias, correo: `${alias.toLowerCase()}@ejemplo.cl`, clave: 'clave-larga-1' }).cuenta.id;
  return { al, cuentas, progreso, nueva, avanzar: (ms) => { ahora += ms; }, fijar: (ms) => { ahora = ms; }, ahora: () => ahora };
}

// ---------------------------------------------------------------- 1. evento de Año Nuevo
test('evento de Año Nuevo: fechas en hora de Chile y forzado para probarlo antes', () => {
  assert.equal(eventoActivo(Date.UTC(2026, 11, 14, 15)), null);
  assert.equal(eventoActivo(Date.UTC(2026, 11, 22, 2, 59)), null, '21 de diciembre a las 23:59 en Chile todavía no');
  assert.equal(eventoActivo(Date.UTC(2026, 11, 22, 3))?.id, 'ano_nuevo_2027');
  assert.equal(eventoActivo(Date.UTC(2027, 0, 1, 3))?.id, 'ano_nuevo_2027', 'la medianoche de Año Nuevo está dentro');
  assert.equal(eventoActivo(Date.UTC(2027, 0, 6, 3)), null, 'termina el 6 de enero a las 00:00');
  assert.equal(eventoActivo(Date.UTC(2026, 5, 1), 'ano_nuevo')?.id, 'ano_nuevo_2027');
  assert.equal(AN.medianoche, Date.UTC(2027, 0, 1, 3));
  for (const m of AN.misiones) {
    assert.ok(CATALOGO[m.premio], `${m.premio} existe`);
    assert.equal(CATALOGO[m.premio].precio, null, 'los premios del evento no se venden');
  }
});

test('evento: las misiones cuentan solo durante el evento, la de mapa solo en la Calle Volcada y entregan su premio', () => {
  const { progreso, nueva, fijar } = entorno();
  const id = nueva('Pirotecnia');
  const duelo = (mapa, gano, cabeza = 0) => progreso.alTerminarDuelo(id, { gano, mapa, arma: 'm4a1', stats: { bajas: cabeza, cabeza, rondas: 1 } });
  duelo('calle_volcada', true, 3);
  assert.equal(progreso.estado(id).evento, null, 'antes del 22 de diciembre no hay evento');
  fijar(AN.inicio + DIA);
  for (let i = 0; i < 5; i++) duelo('mall', false, 1);
  let ev = progreso.estado(id).evento;
  const mision = (x) => ev.misiones.find((m) => m.id === x);
  assert.equal(mision('an_calle').progreso, 0, 'en otro mapa no suma');
  assert.equal(mision('an_cabeza').progreso, 5);
  for (let i = 0; i < 5; i++) duelo('calle_volcada', true, 1);
  ev = progreso.estado(id).evento;
  assert.equal(mision('an_calle').progreso, 5);
  assert.equal(mision('an_cabeza').lista, true);
  assert.ok(progreso.estado(id).tengo.includes('titulo_pirotecnico'));
  assert.equal(mision('an_linea').progreso, 4);
  assert.equal(mision('an_linea').lista, true);
  const premio = duelo('calle_volcada', false);
  assert.ok(premio.misiones.some((m) => m.premio === 'tarjeta_fuegos'));
  const e = progreso.estado(id);
  assert.ok(e.tengo.includes('tarjeta_fuegos') && e.tengo.includes('arma_champana'));
  // Se puede equipar lo ganado; no se puede comprar.
  assert.equal(progreso.equipar(id, { tipo: 'aspecto', articulo: 'arma_champana' }).equipo.aspecto, 'arma_champana');
  assert.throws(() => progreso.comprar(id, 'arma_champana'), /solo_pase|ya_tienes/);
});

test('evento: la práctica suma a las misiones que no son en línea, con el mapa informado', () => {
  const { progreso, nueva, fijar, avanzar } = entorno(AN.inicio + 2 * DIA);
  const id = nueva('Practico');
  progreso.practica(id, { victoria: true, mapa: 'calle_volcada', bajas: 2, cabeza: 2, rondas: 4 });
  avanzar(60_000);
  progreso.practica(id, { victoria: true, mapa: 'mapa_inventado', bajas: 1, cabeza: 1, rondas: 4 });
  const ev = progreso.estado(id).evento;
  assert.equal(ev.misiones.find((m) => m.id === 'an_calle').progreso, 1);
  assert.equal(ev.misiones.find((m) => m.id === 'an_cabeza').progreso, 3);
  assert.equal(ev.misiones.find((m) => m.id === 'an_linea').progreso, 0, 'ganar en línea no se cumple practicando');
  fijar(AN.fin + DIA);
  assert.equal(progreso.estado(id).evento, null);
});

// ---------------------------------------------------------------- 4. región y ranking regional
test('región: 16 regiones, se elige libre la primera vez y después se cambia una vez al mes', () => {
  const { al, cuentas, nueva, avanzar } = entorno();
  const social = new Social(al, cuentas, { ahora: () => Date.UTC(2026, 11, 14, 15) });
  assert.equal(REGIONES_CHILE.length, 16);
  const id = nueva('Norte');
  assert.throws(() => social.fijarRegion(id, 'xx'), /region_invalida/);
  assert.equal(social.fijarRegion(id, 'an').region, 'an');
  assert.equal(cuentas.publico(id).region, 'an');
  assert.throws(() => social.fijarRegion(id, 'rm'), /region_reciente/);
  assert.equal(social.fijarRegion(id, 'an').region, 'an', 'repetir la misma no cuenta como cambio');
  avanzar(31 * DIA);
  const social2 = new Social(al, cuentas, { ahora: () => Date.UTC(2026, 11, 14, 15) + 31 * DIA });
  assert.equal(social2.fijarRegion(id, 'rm').region, 'rm');
});

test('ranking regional: tabla por puntaje, campeón de la semana por victorias y resumen de las 16 regiones', () => {
  const { al, cuentas, nueva, ahora } = entorno();
  const social = new Social(al, cuentas, { ahora });
  const [a, b, c, d] = ['Valpo1', 'Valpo2', 'Valpo3', 'Santi1'].map(nueva);
  for (const [id, r, pts] of [[a, 'va', 1300], [b, 'va', 1500], [c, 'va', 1100], [d, 'rm', 1400]]) {
    social.fijarRegion(id, r);
    al.datos.cuentas[id].puntaje = pts;
    al.datos.cuentas[id].estadisticas.competitivas = 6;
  }
  al.datos.cuentas[c].estadisticas.competitivas = 0; // sin competitivas: no aparece
  const duelo = (n, ganador, inicio = ahora()) => { al.datos.duelos[`d${n}`] = { id: `d${n}`, cuentas: [a, b], competitivo: true, inicio, resultado: { ganadorCuenta: ganador } }; };
  duelo(1, a); duelo(2, a); duelo(3, b);
  duelo(4, b, ahora() - 8 * DIA); duelo(5, b, ahora() - 8 * DIA); // la semana pasada no cuenta
  const r = social.ranking('va');
  assert.deepEqual(r.tabla.map((x) => x.alias), ['Valpo2', 'Valpo1']);
  assert.equal(r.jugadores, 2);
  assert.deepEqual(r.campeon, { alias: 'Valpo1', victorias: 2 });
  assert.equal(r.tabla.find((x) => x.alias === 'Valpo1').semana, 2);
  const resumen = social.regiones().regiones;
  assert.equal(resumen.length, 16);
  assert.equal(resumen.find((x) => x.id === 'va').nivel, 1400);
  assert.equal(resumen.find((x) => x.id === 'rm').campeon, null);
  assert.throws(() => social.ranking('zz'), /region_invalida/);
});

// ---------------------------------------------------------------- 3. amigos
test('amigos: solicitud, aceptación cruzada, presencia, invitación a la sala y quitar', () => {
  const { al, cuentas, nueva } = entorno();
  let ahora = Date.UTC(2026, 11, 14, 15);
  const enJuego = new Map();
  const social = new Social(al, cuentas, {
    ahora: () => ahora, presencia: (id) => enJuego.get(id) ?? null,
    salaInvitable: (codigo, id) => (codigo === 'ABCDE' && enJuego.get(id) === 'en_sala' ? { codigo, arma: 'ak47', mapa: 'calle_volcada' } : null),
  });
  const [ana, beto, caro] = ['Ana', 'Beto', 'Caro'].map(nueva);
  assert.throws(() => social.pedir(ana, 'Ana'), /eres_tu/);
  assert.throws(() => social.pedir(ana, 'Nadie'), /perfil_inexistente/);
  social.pedir(ana, 'Beto');
  assert.deepEqual(social.lista(beto).recibidas, ['Ana']);
  assert.throws(() => social.pedir(ana, 'beto'), /solicitud_enviada/);
  // Pedir de vuelta acepta.
  const l = social.pedir(beto, 'Ana');
  assert.deepEqual(l.amigos.map((x) => x.alias), ['Ana']);
  assert.deepEqual(social.lista(ana).amigos.map((x) => x.alias), ['Beto']);
  assert.equal(social.lista(ana).amigos[0].estado, 'desconectado');
  social.lista(beto, { marcar: true });
  assert.equal(social.lista(ana).amigos[0].estado, 'conectado');
  ahora += 60_000;
  assert.equal(social.lista(ana).amigos[0].estado, 'desconectado', 'sin consultar por un minuto queda desconectado');
  enJuego.set(beto, 'jugando');
  assert.equal(social.lista(ana).amigos[0].estado, 'jugando');
  // Invitación: solo a amigos y desde una sala propia que espera rival.
  assert.throws(() => social.invitar(ana, 'Beto', 'ABCDE'), /sala_no_invitable/);
  enJuego.set(ana, 'en_sala');
  assert.throws(() => social.invitar(ana, 'Caro', 'ABCDE'), /no_son_amigos/);
  social.invitar(ana, 'Beto', 'abcde');
  assert.throws(() => social.invitar(ana, 'Beto', 'ABCDE'), /invitacion_seguida/);
  let inv = social.lista(beto).invitaciones;
  assert.equal(inv.length, 1);
  assert.deepEqual({ de: inv[0].de, codigo: inv[0].codigo, arma: inv[0].arma }, { de: 'Ana', codigo: 'ABCDE', arma: 'ak47' });
  assert.equal(inv[0].resta, 30_000, 'los segundos corren desde que le llega');
  ahora += 12_000;
  assert.deepEqual(social.lista(ana).invitados, [{ alias: 'Beto', codigo: 'ABCDE', vista: true, resta: 18_000 }]);
  ahora += 19_000;
  assert.equal(social.lista(beto).invitaciones.length, 0, 'vence a los 30 segundos de verla');
  assert.deepEqual(social.lista(ana).invitados, []);
  social.invitar(ana, 'Beto', 'ABCDE');
  ahora += 100_000;
  assert.equal(social.lista(beto).invitaciones[0].resta, 30_000, 'quien entra después alcanza a responder');
  social.descartar(beto, 'Ana', true);
  assert.equal(social.lista(ana).invitados[0].rechazada, true, 'quien invitó ve que no aceptó');
  ahora += 9_000;
  assert.deepEqual(social.lista(ana).invitados, []);
  social.invitar(ana, 'Beto', 'ABCDE');
  ahora += 121_000;
  assert.equal(social.lista(beto).invitaciones.length, 0, 'sin verla vence a los 2 minutos');
  social.invitar(ana, 'Beto', 'ABCDE');
  social.descartar(beto, 'Ana');
  assert.equal(social.lista(beto).invitaciones.length, 0);
  // Rechazar y quitar.
  social.pedir(caro, 'Ana');
  social.quitar(ana, 'Caro');
  assert.equal(social.lista(caro).enviadas.length, 0);
  social.quitar(ana, 'Beto');
  assert.equal(social.lista(beto).amigos.length, 0);
});

// ---------------------------------------------------------------- 5 y 6. giroscopio y vibración
test('giroscopio: el giro del teléfono se convierte en giro de la vista según la orientación de la pantalla', () => {
  const g = (r, a) => giroDeVista(r, a);
  const rad = Math.PI / 180;
  // Horizontal (parte de arriba a la izquierda): girar a la izquierda alrededor de la vertical (eje x del teléfono).
  assert.ok(Math.abs(g({ beta: 30 }, 90).yaw - 30 * rad) < 1e-9);
  assert.ok(Math.abs(g({ gamma: -20 }, 90).pitch - 20 * rad) < 1e-9, 'inclinar la parte de arriba hacia atrás mira hacia arriba');
  assert.ok(Math.abs(g({ beta: 30 }, 270).yaw + 30 * rad) < 1e-9, 'al revés, al revés');
  assert.ok(Math.abs(g({ beta: 30 }, -90).yaw + 30 * rad) < 1e-9, 'window.orientation -90 equivale a 270');
  assert.ok(Math.abs(g({ gamma: 10 }, 0).yaw - 10 * rad) < 1e-9);
  assert.deepEqual(g({ alpha: 5, beta: 0.3, gamma: -0.2 }, 90), { yaw: 0, pitch: 0 }, 'el temblor de la mano se ignora');
});

test('vibración: cada sonido importante tiene su pulso; el disparo y los pasos del rival no vibran', () => {
  assert.equal(patronDeSonido('disparo', [0, 0, 'm4a1']), 'disparo');
  assert.equal(patronDeSonido('disparo', [12, 0.3, 'ak47']), null, 'disparo del rival');
  assert.equal(patronDeSonido('dolor', []), 'dano');
  assert.equal(patronDeSonido('headshot', [false]), 'impactoCabeza');
  assert.equal(patronDeSonido('headshot', [true]), 'bajaCabeza');
  assert.equal(patronDeSonido('aviso', ['inicio']), null);
  assert.equal(patronDeSonido('paso', ['grava', 0, 0]), 'ruido');
  assert.equal(patronDeSonido('paso', ['grava', 8, 0.2]), null, 'pasos del rival');
  assert.equal(patronDeSonido('paso', ['hormigon', 0, 0]), null);
  assert.equal(patronDeSonido('estallido', [3, 0]), 'estallido');
  assert.equal(patronDeSonido('estallido', [20, 0]), null);
  for (const p of Object.values(PATRONES)) assert.ok([p].flat().every((ms) => ms > 0 && ms <= 120), 'pulsos cortos');
});

// ---------------------------------------------------------------- 2. service worker
test('service worker: precarga la versión, no toca la API ni el WebSocket y guarda modelos aparte', () => {
  const sw = codigoSw('abc123', ['index.html', 'assets/a.js']);
  assert.match(sw, /const CACHE = 'domo-abc123'/);
  assert.match(sw, /"index\.html","assets\/a\.js"/);
  assert.match(sw, /\(api\|ws\|salud\)/);
  assert.match(sw, /domo-recursos-v1/);
  assert.match(sw, /version\.json/, 'el número de versión nunca sale de la caché');
  assert.match(sw, /=== 'actualizar'\) self\.skipWaiting\(\)/, 'se activa solo con permiso');
  assert.equal(sw.match(/skipWaiting/g).length, 1);
  assert.doesNotThrow(() => new Function(sw), 'el código generado es JavaScript válido');
});

// ---------------------------------------------------------------- servidor real: cola, amigos y regiones por la API
class Cliente {
  constructor(puerto) {
    this.ws = new WebSocket(`ws://127.0.0.1:${puerto}/ws`);
    this.mensajes = [];
    this.esperas = [];
    this.ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      this.mensajes.push(m);
      this.esperas = this.esperas.filter((w) => !(w.f(m) && (w.ok(m), true)));
    };
    this.cerrado = new Promise((ok) => { this.ws.onclose = ok; });
    this.abierto = new Promise((ok, mal) => { this.ws.onopen = ok; this.ws.onerror = mal; });
  }
  enviar(m) { this.ws.send(JSON.stringify(m)); }
  esperar(f, ms = 4000) {
    const ya = this.mensajes.find(f);
    if (ya) return Promise.resolve(ya);
    return new Promise((ok, mal) => {
      const t = setTimeout(() => mal(new Error('tiempo agotado esperando mensaje')), ms);
      this.esperas.push({ f, ok: (m) => { clearTimeout(t); ok(m); } });
    });
  }
  cerrar() { this.ws.close(); return this.cerrado; }
}

async function montar(opciones = {}) {
  const srv = crearServidor({ puerto: 0, host: '127.0.0.1', registro: () => {}, devolverCodigos: true, ...opciones });
  const puerto = await srv.escuchar();
  const api = async (ruta, cuerpo, token) => {
    const r = await fetch(`http://127.0.0.1:${puerto}/api/${ruta}`, {
      method: cuerpo === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
    return { estado: r.status, ...(await r.json()) };
  };
  return { srv, puerto, api };
}

test('cola competitiva: cuenta el tiempo de espera sin decir cuántos buscan y acepta el juego cruzado sin salir de la cola', async () => {
  const { srv, puerto } = await montar();
  try {
    const pc = new Cliente(puerto), cel = new Cliente(puerto);
    await pc.abierto; await cel.abierto;
    pc.enviar({ t: 'buscar', nombre: 'Ana', personaje: 'vega', control: 'pc', latencia: 30 });
    cel.enviar({ t: 'buscar', nombre: 'Beto', personaje: 'risco', control: 'tactil', latencia: 40 });
    const info = await pc.esperar((m) => m.t === 'cola_info', 3000);
    assert.ok(info.segundos >= 0);
    assert.deepEqual({ ...info, segundos: 0 }, { t: 'cola_info', arma: 'm4a1', segundos: 0, cruzado: false, ofrecerCruzado: false });
    assert.equal(pc.mensajes.some((m) => m.t === 'sala'), false);
    // Los dos aceptan el cruzado desde la espera: se emparejan sin volver a buscar.
    cel.enviar({ t: 'cruzado', valor: true });
    await cel.esperar((m) => m.t === 'cola' && m.cruzado === true);
    pc.enviar({ t: 'cruzado', valor: true });
    const s1 = await pc.esperar((m) => m.t === 'sala'), s2 = await cel.esperar((m) => m.t === 'sala');
    assert.equal(s1.codigo, s2.codigo);
    for (const c of [pc, cel]) await c.cerrar();
  } finally { await srv.cerrar(); }
});

test('API de amigos y regiones: invitar desde una sala privada real y ver el ranking de la región', async () => {
  const { srv, puerto, api } = await montar();
  try {
    const ana = (await api('registro', { alias: 'Ana', correo: 'ana@prueba.cl', clave: 'clave-segura-1' })).token;
    const beto = (await api('registro', { alias: 'Beto', correo: 'beto@prueba.cl', clave: 'clave-segura-1' })).token;
    assert.equal((await api('amigos')).estado, 401);
    await api('amigos/pedir', { alias: 'Beto' }, ana);
    assert.deepEqual((await api('amigos/aceptar', { alias: 'Ana' }, beto)).amigos.map((x) => x.alias), ['Ana']);
    assert.equal((await api('amigos/invitar', { alias: 'Beto', codigo: 'ZZZZZ' }, ana)).error, 'sala_no_invitable');
    const cli = new Cliente(puerto); await cli.abierto;
    cli.enviar({ t: 'crear', nombre: 'Ana', personaje: 'vega', control: 'pc', arma: 'pistola', mapa: 'calle_volcada', sesion: ana });
    const sala = await cli.esperar((m) => m.t === 'sala');
    assert.equal((await api('amigos', undefined, beto)).amigos[0].estado, 'en_sala');
    assert.equal((await api('amigos/invitar', { alias: 'Beto', codigo: sala.codigo }, ana)).ok, true);
    const inv = (await api('amigos', undefined, beto)).invitaciones[0];
    assert.deepEqual({ de: inv.de, codigo: inv.codigo, arma: inv.arma, mapa: inv.mapa }, { de: 'Ana', codigo: sala.codigo, arma: 'pistola', mapa: 'calle_volcada' });
    await cli.cerrar();

    assert.equal((await api('perfil/region', { region: 'bi' }, ana)).region, 'bi');
    assert.equal((await api('perfil?alias=Ana')).region, 'bi');
    const r = await api('ranking/region?region=bi');
    assert.equal(r.nombre, 'Biobío');
    assert.equal(r.jugadores, 0, 'sin partidas competitivas todavía no aparece');
    assert.equal((await api('ranking/regiones')).regiones.length, 16);
  } finally { await srv.cerrar(); }
});

test('servidor con DOMMO_EVENTO: el progreso muestra el evento fuera de fecha', async () => {
  const { srv, api } = await montar({ eventoForzado: 'ano_nuevo' });
  try {
    const t = (await api('registro', { alias: 'Fiesta', correo: 'fiesta@prueba.cl', clave: 'clave-segura-1' })).token;
    const p = await api('progreso', undefined, t);
    assert.equal(p.evento.id, 'ano_nuevo_2027');
    assert.equal(p.evento.misiones.length, 3);
  } finally { await srv.cerrar(); }
});
