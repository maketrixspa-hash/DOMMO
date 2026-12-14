// Pruebas de la tanda de arreglos de diciembre: cola competitiva que cruza armas tras unos segundos (escopeta y
// francotirador ya no quedan sin rival), cada jugador con su arma, el tiro sale del lado al que uno se asoma,
// actividad en vivo para la portada y medallas en placas (perfil y progreso).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Duelo, RED } from '../shared/duelo.js';
import { JUGADOR } from '../shared/constantes.js';
import { EMPAREJAMIENTO, aceptaOtraArma } from '../shared/emparejamiento.js';
import { crearAlmacen } from '../server/almacen.js';
import { crearServidor } from '../server/servidor.js';
import { htmlVitrina, htmlPlaca } from '../client/src/placas.js';

const CAMPO = { apariciones: { A: { x: 0, z: 10, yaw: 0 }, B: { x: 0, z: -10, yaw: Math.PI } }, cajas: [] };

const nEnt = {};
function correr(d, seg, entradas = {}) {
  for (let i = 0; i < Math.round(seg * RED.hz); i++) {
    for (const j of d.jugadores) {
      const s = j.sim.estado;
      const extra = entradas[j.id] ?? {};
      d.entrada(j.id, { yaw: s.yaw, pitch: s.pitch, vista: d.tick, ...extra, n: (nEnt[j.id] = (nEnt[j.id] ?? 0) + 1) });
    }
    d.paso();
  }
}

test('cruce de armas: solo después de la espera mínima de los dos', () => {
  const ahora = 100_000, s = EMPAREJAMIENTO.esperaOtraArma * 1000;
  const viejo = { desde: ahora - s - 1 }, nuevo = { desde: ahora - 2000 };
  assert.equal(aceptaOtraArma(viejo, nuevo, ahora), false, 'quien recién entra todavía busca con su arma');
  assert.equal(aceptaOtraArma(viejo, { desde: ahora - s }, ahora), true);
});

test('duelo con armas distintas: escopeta contra francotirador, y la escopeta tira sus 8 perdigones', () => {
  const d = new Duelo({ mapa: CAMPO, semilla: 3 });
  d.agregar({ id: 'a', arma: 'escopeta' });
  d.agregar({ id: 'b', arma: 'sniper' });
  assert.deepEqual(d.jugadores.map((j) => j.armaPrincipal), ['escopeta', 'sniper']);
  correr(d, RED.cuentaRegresiva + 0.05);
  assert.equal(d.fase, 'jugando');
  d.tomarEventos();
  correr(d, 1 / 30, { a: { disparar: true } });
  const tiros = d.tomarEventos().filter((e) => e.tipo === 'disparo' && e.id === 'a');
  assert.equal(tiros.length, 8);
  assert.ok(tiros.every((e) => e.arma === 'escopeta'));
});

test('asomarse: el disparo sale corrido hacia el lado de la inclinación (servidor)', () => {
  const origenCon = (inclinar) => {
    const d = new Duelo({ mapa: CAMPO, semilla: 5 });
    d.agregar({ id: 'a', arma: 'm4a1' });
    d.agregar({ id: 'b', arma: 'm4a1' });
    correr(d, RED.cuentaRegresiva + 0.05);
    correr(d, 0.6, { a: { inclinar } });
    d.tomarEventos();
    correr(d, 1 / 30, { a: { inclinar, disparar: true } });
    const tiro = d.tomarEventos().find((e) => e.tipo === 'disparo' && e.id === 'a');
    return { origen: tiro.origen, x: d.jugador('a').sim.estado.x };
  };
  const centro = origenCon(0), der = origenCon(1), izq = origenCon(-1);
  const lateral = (o) => o.origen[0] - o.x; // A mira hacia -z: la derecha es +x
  assert.ok(Math.abs(lateral(centro)) < 1e-6);
  assert.ok(Math.abs(lateral(der) - JUGADOR.inclinacionMax) < 0.02, `derecha: ${lateral(der)}`);
  assert.ok(Math.abs(lateral(izq) + JUGADOR.inclinacionMax) < 0.02, `izquierda: ${lateral(izq)}`);
});

// ---------------------------------------------------------------- servidor real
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

test('cola competitiva: escopeta y francotirador se emparejan tras la espera y cada uno juega con su arma', async () => {
  const espera = EMPAREJAMIENTO.esperaOtraArma;
  EMPAREJAMIENTO.esperaOtraArma = 1; // en la prueba, 1 s en vez de 8
  const { srv, puerto, api } = await montar();
  try {
    const a = new Cliente(puerto), b = new Cliente(puerto);
    await a.abierto; await b.abierto;
    a.enviar({ t: 'buscar', nombre: 'Ana', personaje: 'vega', control: 'tactil', arma: 'escopeta', latencia: 30 });
    b.enviar({ t: 'buscar', nombre: 'Beto', personaje: 'risco', control: 'tactil', arma: 'sniper', latencia: 30 });
    const info = await a.esperar((m) => m.t === 'cola_info');
    assert.equal(info.total.tactil, 2, 'la cola cuenta a quienes buscan con otras armas');
    assert.equal(a.mensajes.some((m) => m.t === 'sala'), false, 'no se cruzan antes de la espera');
    const actividad = await api('actividad');
    assert.deepEqual({ buscando: actividad.buscando, jugando: actividad.jugando }, { buscando: 2, jugando: 0 });
    const s1 = await a.esperar((m) => m.t === 'sala', 5000), s2 = await b.esperar((m) => m.t === 'sala', 5000);
    assert.equal(s1.codigo, s2.codigo);
    const estado = await a.esperar((m) => m.t === 'estado' && m.jugadores?.length === 2);
    const armas = Object.fromEntries(estado.jugadores.map((j) => [j.nombre, j.armaPrincipal]));
    assert.deepEqual(armas, { Ana: 'escopeta', Beto: 'sniper' });
    assert.equal((await api('actividad')).jugando, 2);
    for (const c of [a, b]) await c.cerrar();
  } finally { EMPAREJAMIENTO.esperaOtraArma = espera; await srv.cerrar(); }
});

test('medallas: el perfil y el progreso traen insignias de temporada, copas ganadas y retos superados', async () => {
  const al = crearAlmacen();
  const { srv, api } = await montar({ almacen: al });
  try {
    const reg = await api('registro', { alias: 'Placas', correo: 'placas@prueba.cl', clave: 'clave-segura-1' });
    const id = reg.cuenta.id;
    assert.deepEqual((await api('perfil?alias=Placas')).medallas, []);
    (await api('progreso', undefined, reg.token)); // crea el progreso de la cuenta
    al.datos.cuentas[id].progreso.insignias.push({ temporada: 1, rango: 'Oro' }, { temporada: 2, rango: 'Élite' });
    al.datos.torneos.X1 = { codigo: 'X1', nombre: 'Copa del Sábado', semanal: 4, creado: 1, ganador: id, participantes: [id], cruces: [] };
    al.datos.semanales = { 7: { [id]: { resultado: {}, fecha: 2, insignia: true } }, 8: { [id]: { resultado: {}, fecha: 3, insignia: false } } };
    const { medallas } = await api('perfil?alias=Placas');
    assert.deepEqual(medallas.map((m) => [m.tipo, m.nivel, m.detalle]), [
      ['temporada', 'elite', 'Rango Élite'], ['temporada', 'oro', 'Rango Oro'],
      ['copa', 'copa', 'Campeón'], ['reto', 'reto', 'Meta superada'],
    ]);
    assert.equal((await api('progreso', undefined, reg.token)).medallas.length, 4);
  } finally { await srv.cerrar(); }
});

test('placas: escapan el texto y la vitrina vacía invita a ganarlas', () => {
  const html = htmlPlaca({ tipo: 'copa', nivel: 'copa', titulo: '<b>Copa</b>', detalle: 'Campeón' }, 'A"na', 0, true);
  assert.doesNotMatch(html, /<b>Copa<\/b>/);
  assert.match(html, /placa-copa placa-grande/);
  assert.match(html, /A&quot;na/);
  assert.match(htmlVitrina([], 'Ana', { propia: true }), /primera placa/);
  assert.match(htmlVitrina([{ tipo: 'temporada', nivel: 'oro', titulo: 'Temporada 1', detalle: 'Rango Oro' }], 'Ana'), /placa-oro/);
});
