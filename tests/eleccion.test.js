// Elección de bando y personaje en la sala antes de cargar la arena.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ARMAS } from '../shared/constantes.js';
import { Duelo, RED } from '../shared/duelo.js';
import { BANDOS, SEGUNDOS_ELECCION, SEGUNDOS_ELECCION_PRIVADA, SEGUNDOS_TRAS_CAMBIO, bandoDe, personajeDeBando } from '../shared/equipos.js';
import { MAPAS } from '../shared/mapas/index.js';
import { crearServidor } from '../server/servidor.js';

const nuevo = (extra = {}) => new Duelo({ mapa: MAPAS.dubai, eleccion: true, ...extra });
const ver = (d) => d.jugadores.map((j) => `${j.id}:${j.lado}${j.puesto}:${j.personaje}`).join(' ');

test('cada bando tiene sus personajes y el cambio usa el equivalente', () => {
  for (const [lado, { personajes }] of Object.entries(BANDOS)) for (const id of personajes) {
    assert.equal(bandoDe(id), lado);
    assert.equal(personajeDeBando(lado, id), id);
    const otro = personajeDeBando(lado === 'A' ? 'B' : 'A', id);
    assert.equal(personajeDeBando(lado, otro), id);
  }
});

test('se entra al bando del personaje si hay lugar; si no, al otro con su equivalente', () => {
  const d = nuevo();
  d.agregar({ id: 'x', personaje: 'vega' });
  d.agregar({ id: 'y', personaje: 'vega' });
  assert.equal(ver(d), 'x:B0:vega y:A0:andes');
});

test('el duelo espera a que todos estén listos o a que se acabe el tiempo', () => {
  const d = nuevo();
  d.agregar({ id: 'x', personaje: 'risco' });
  for (let i = 0; i < RED.hz * 60; i++) d.paso();
  assert.equal(Math.round(d.instantanea().tEleccion), SEGUNDOS_ELECCION, 'el tiempo corre solo con la sala llena');
  d.agregar({ id: 'y', personaje: 'condor' });
  d.elegir('x', { listo: true });
  d.paso(); d.paso();
  assert.equal(d.eligiendo, true);
  d.elegir('y', { personaje: 'andes', listo: true });
  d.paso(); d.paso();
  assert.equal(d.eligiendo, false);
  assert.equal(d.fase, 'previa');
  assert.equal(d.jugador('y').personaje, 'andes');
  assert.equal(d.elegir('x', { lado: 'A' }), false, 'empezado el duelo ya no se cambia');

  const lento = nuevo();
  for (const id of ['x', 'y']) lento.agregar({ id });
  for (let i = 0; i < RED.hz * (SEGUNDOS_ELECCION - 1); i++) lento.paso();
  assert.equal(lento.fase, 'espera');
  for (let i = 0; i < RED.hz * 2; i++) lento.paso();
  assert.equal(lento.fase, 'previa');
});

test('cambiar de bando: directo con lugar y de común acuerdo con el bando lleno', () => {
  const d = nuevo({ equipos: true });
  for (const [id, personaje] of [['a', 'vega'], ['b', 'risco'], ['c', 'vega']]) d.agregar({ id, personaje });
  assert.equal(ver(d), 'a:B0:vega b:B1:risco c:A0:andes');
  d.elegir('b', { lado: 'A', listo: true });
  assert.equal(ver(d), 'a:B0:vega b:A1:condor c:A0:andes');
  d.agregar({ id: 'e', personaje: 'risco' });
  d.elegir('a', { listo: true });
  d.elegir('a', { lado: 'A' });
  assert.equal(d.jugador('a').quiere, 'A', 'lleno: queda pedido');
  assert.equal(d.jugador('a').lado, 'B');
  d.elegir('c', { lado: 'B' });
  assert.equal(ver(d), 'a:A0:andes b:A1:condor c:B0:vega e:B1:risco');
  assert.equal(d.jugador('a').elegido, false, 'con otro bando se confirma de nuevo');
  const { x, z } = d.jugador('a').sim.estado;
  assert.ok(Math.hypot(x - MAPAS.dubai.apariciones.A.x, z - MAPAS.dubai.apariciones.A.z) < 4);
  d.elegir('e', { lado: 'A' });
  d.desconectar('b');
  assert.equal(d.jugador('e').lado, 'A', 'el pedido se cumple cuando alguien deja el lugar');
  assert.equal(d.elegir('e', { personaje: 'vega' }), true);
  assert.equal(d.jugador('e').personaje, 'condor', 'no se puede usar un personaje del otro bando');
});

test('con tres jugadores se elige igual y quien inicia queda listo', () => {
  const d = nuevo({ equipos: true });
  for (const id of ['a', 'b', 'c']) d.agregar({ id, personaje: 'vega' });
  assert.equal(d.iniciarConTres('a'), true);
  d.paso();
  assert.equal(d.eligiendo, true);
  for (const id of ['b', 'c']) d.elegir(id, { listo: true });
  d.paso(); d.paso();
  assert.equal(d.fase, 'previa');
});

test('con apuesta pendiente no se cambia de bando y sin elección todo sigue como antes', () => {
  const d = nuevo();
  d.bloqueado = true;
  d.agregar({ id: 'x', personaje: 'vega' });
  assert.equal(ver(d), 'x:A0:andes');
  assert.equal(d.elegir('x', { lado: 'B' }), false);
  const viejo = new Duelo({ mapa: MAPAS.dubai });
  viejo.agregar({ id: 'x', personaje: 'vega' });
  viejo.agregar({ id: 'y', personaje: 'vega' });
  assert.equal(ver(viejo), 'x:A0:vega y:B0:vega');
  viejo.paso();
  assert.equal(viejo.fase, 'previa');
});

test('cambiar mapa o arma: todos reaparecen, los demás confirman de nuevo y queda tiempo para verlo', () => {
  const d = nuevo();
  for (const id of ['x', 'y']) d.agregar({ id, arma: 'm4a1' });
  for (let i = 0; i < RED.hz * (SEGUNDOS_ELECCION - 2); i++) d.paso();
  d.elegir('y', { listo: true });
  assert.equal(d.ajustar('x', { mapa: MAPAS.napoles, arma: 'ak47' }), true);
  assert.equal(d.instantanea().mapa, 'napoles');
  assert.deepEqual(d.jugadores.map((j) => [j.armaPrincipal, j.sim.arma, j.elegido]), [['ak47', 'ak47', false], ['ak47', 'ak47', false]]);
  const { x, z } = d.jugador('y').sim.estado, ap = MAPAS.napoles.apariciones[d.jugador('y').lado];
  assert.deepEqual([x, z], [ap.x, ap.z]);
  assert.equal(d.instantanea().tEleccion, SEGUNDOS_TRAS_CAMBIO);
  for (const id of ['x', 'y']) d.elegir(id, { listo: true });
  d.paso(); d.paso();
  assert.equal(d.fase, 'previa');
  assert.equal(d.ajustar('x', { mapa: MAPAS.dubai, arma: 'm4a1' }), false, 'empezado el duelo ya no se cambia');
});

test('servidor: el mapa y el arma los cambia solo quien creó la sala, con mapas y armas válidos', async () => {
  const srv = crearServidor({ puerto: 0, host: '127.0.0.1', registro: () => {} });
  const puerto = await srv.escuchar(), abiertos = [];
  const entrar = async (m) => {
    const ws = new WebSocket(`ws://127.0.0.1:${puerto}/ws`), c = { ws, mensajes: [], enviar: (x) => ws.send(JSON.stringify(x)) };
    abiertos.push(ws);
    ws.onmessage = (e) => c.mensajes.push(JSON.parse(e.data));
    await new Promise((ok) => { ws.onopen = ok; });
    c.hasta = async (f) => { for (let i = 0; i < 300; i++) { const r = c.mensajes.findLast(f); if (r) return r; await new Promise((ok) => setTimeout(ok, 10)); } throw new Error('no llegó el mensaje'); };
    c.enviar(m);
    c.sala = await c.hasta((x) => x.t === 'sala' || x.t === 'error');
    return c;
  };
  const pausa = () => new Promise((ok) => setTimeout(ok, 80));
  try {
    const a = await entrar({ t: 'crear', mapa: 'dubai', arma: 'm4a1', eleccion: true, equipos: true });
    const sala = srv.salas.get(a.sala.codigo), ver = () => [sala.mapa, sala.arma, sala.duelo.mapa.id, sala.duelo.jugadores[0].armaPrincipal].join();
    assert.equal(Math.round(sala.duelo.tEleccion), SEGUNDOS_ELECCION_PRIVADA);
    a.enviar({ t: 'ajustar', mapa: 'napoles', arma: 'ak47' }); await pausa();
    assert.equal(ver(), 'napoles,ak47,napoles,ak47');
    for (const malo of [{ mapa: 'calle_volcada' }, { mapa: 'no_existe' }, { mapa: 7 }, { arma: 'constructor' }, { arma: {} }]) a.enviar({ t: 'ajustar', ...malo });
    await pausa();
    assert.equal(ver(), 'napoles,ak47,napoles,ak47', 'mapa chico en 2 vs 2 o valores inventados: no cambia nada');
    // Quien se une juega con el arma de la sala aunque tenga otra elegida; la versión anterior todavía recibe el aviso.
    const b = await entrar({ t: 'unir', codigo: a.sala.codigo, arma: 'pistola', eleccion: true });
    assert.equal(b.sala.arma, 'ak47');
    assert.equal((await entrar({ t: 'unir', codigo: a.sala.codigo, arma: 'pistola' })).sala.motivo, 'arma_distinta');
    b.enviar({ t: 'ajustar', arma: 'm4a1' }); await pausa();
    assert.equal(sala.arma, 'ak47', 'un invitado no puede cambiarla');
    a.enviar({ t: 'ajustar', mapa: 'valle_del_glaciar' }); await pausa();
    assert.equal(sala.arma, 'sniper');
    a.enviar({ t: 'ajustar', mapa: 'dubai' }); await pausa();
    assert.equal(ver(), 'dubai,ak47,dubai,ak47', 'al salir de un mapa de francotirador vuelve el arma elegida');
    a.enviar({ t: 'salir' }); await pausa();
    b.enviar({ t: 'ajustar', arma: 'subfusil' }); await pausa();
    assert.equal(sala.arma, 'subfusil', 'si quien creó se va, decide quien queda');
    // Con apuesta, lo acordado no cambia cuando entra el otro.
    sala.apuesta = { estado: 'pendiente' };
    b.enviar({ t: 'ajustar', arma: 'm4a1' }); await pausa();
    assert.equal(sala.arma, 'm4a1', 'todavía solo');
    sala.apuesta = null;
    await entrar({ t: 'unir', codigo: a.sala.codigo, eleccion: true });
    sala.apuesta = { estado: 'pendiente' };
    b.enviar({ t: 'ajustar', arma: 'ak47' }); await pausa();
    assert.equal(sala.arma, 'm4a1');
    sala.apuesta = null;
  } finally {
    for (const ws of abiertos) ws.close();
    await srv.cerrar();
  }
});

test('servidor: eligen por mensajes y quien trae la versión anterior no hace esperar', async () => {
  const srv = crearServidor({ puerto: 0, host: '127.0.0.1', registro: () => {} });
  const puerto = await srv.escuchar(), abiertos = [];
  const entrar = async (m) => {
    const ws = new WebSocket(`ws://127.0.0.1:${puerto}/ws`), mensajes = [];
    abiertos.push(ws);
    ws.onmessage = (e) => mensajes.push(JSON.parse(e.data));
    await new Promise((ok) => { ws.onopen = ok; });
    const c = { enviar: (x) => ws.send(JSON.stringify(x)), async esperar(f) {
      for (let i = 0; i < 300; i++) { const r = mensajes.findLast(f); if (r) return r; await new Promise((ok) => setTimeout(ok, 10)); }
      throw new Error('no llegó el mensaje');
    } };
    c.enviar(m);
    c.sala = await c.esperar((x) => x.t === 'sala');
    return c;
  };
  try {
    const a = await entrar({ t: 'crear', mapa: 'dubai', personaje: 'vega', eleccion: true });
    assert.equal(a.sala.lado, 'B');
    const b = await entrar({ t: 'unir', codigo: a.sala.codigo, personaje: 'vega' });
    const lleno = await a.esperar((x) => x.t === 'estado' && x.jugadores.length === 2);
    assert.equal(lleno.eligiendo, true);
    assert.deepEqual(lleno.jugadores.map((j) => j.elegido), [false, true]);
    a.enviar({ t: 'elegir', personaje: 'risco', listo: true });
    const listo = await b.esperar((x) => x.t === 'estado' && x.fase === 'previa');
    assert.equal(listo.eligiendo, false);
    assert.equal(listo.jugadores[0].personaje, 'risco');
    assert.equal(listo.jugadores[0].quiere, undefined);
  } finally {
    for (const ws of abiertos) ws.close();
    await srv.cerrar();
  }
});

test('todos los mapas y las armas que se eligen en la sala tienen su foto', () => {
  const portada = { patio_ferroviario: 'patio-sur', mapa_propio: 'torre-de-agua' };
  const main = readFileSync(new URL('../client/src/main.js', import.meta.url), 'utf8');
  const elegibles = (tipo) => (tipo === 'arma' ? Object.values(ARMAS).filter((a) => a.seleccionable !== false && a.id !== 'cuchillo') : Object.values(MAPAS));
  assert.match(main, /const imagenMapa = /);
  for (const m of elegibles('mapa')) assert.ok(existsSync(new URL(`../client/public/portada/${portada[m.id] ?? m.id.replaceAll('_', '-')}.webp`, import.meta.url)), m.id);
  for (const a of elegibles('arma')) assert.ok(existsSync(new URL(`../client/public/armas/${a.id}.webp`, import.meta.url)), a.id);
});
