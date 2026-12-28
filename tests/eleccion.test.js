// Elección de bando y personaje en la sala antes de cargar la arena.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Duelo, RED } from '../shared/duelo.js';
import { BANDOS, SEGUNDOS_ELECCION, bandoDe, personajeDeBando } from '../shared/equipos.js';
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
