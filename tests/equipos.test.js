import test from 'node:test';
import assert from 'node:assert/strict';
import { DUELO, JUGADOR } from '../shared/constantes.js';
import { Duelo, RED } from '../shared/duelo.js';
import { admiteEquipos, aparicionEquipo } from '../shared/equipos.js';
import { huellaToca, hayLineaDeVision } from '../shared/geometria.js';
import { MAPAS } from '../shared/mapas/index.js';

test('2 vs 2 solo en mapas amplios y con cuatro salidas libres y separadas', () => {
  const mapas = Object.values(MAPAS).filter(admiteEquipos);
  assert.equal(mapas.length, 11);
  assert.equal(admiteEquipos(MAPAS.torre_de_agua), false);
  assert.equal(admiteEquipos(MAPAS.entre_dos_casas), false);
  for (const mapa of mapas) {
    const duelo = new Duelo({ mapa, equipos: true, aparicionesCercanas: true });
    const ojos = { A: [], B: [] };
    for (let i = 0; i < 4; i++) {
      const j = duelo.agregar({ id: 'j' + i });
      const { x, z, yaw } = aparicionEquipo(mapa, j.lado, j.puesto);
      assert.equal(j.sim.estado.x, x, mapa.nombre);
      assert.equal(j.sim.estado.z, z, mapa.nombre);
      ojos[j.lado].push([x, JUGADOR.ojosDePie, z]);
      for (let distancia = 0; distancia <= 2; distancia += .25) {
        const px = x - Math.sin(yaw) * distancia, pz = z - Math.cos(yaw) * distancia;
        const choca = mapa.cajas.some(c => c.colision && c.y0 < JUGADOR.alturaDePie && c.y1 > 0 &&
          huellaToca(c, px, pz, JUGADOR.radio));
        assert.ok(!choca, mapa.nombre + ' · ' + j.id);
      }
    }
    for (const [p, q] of Object.values(ojos)) assert.ok(Math.hypot(p[0] - q[0], p[2] - q[2]) > 2 * JUGADOR.radio);
    for (const p of ojos.A) for (const q of ojos.B) assert.equal(hayLineaDeVision(mapa.cajas, p, q), false, mapa.nombre);
  }
});

test('al reemplazar a un jugador se conserva el puesto libre y se exige la nueva carga completa', () => {
  const d = new Duelo({ mapa: MAPAS.dubai, equipos: true });
  for (const id of ['a1', 'b1', 'a2', 'b2']) d.agregar({ id, requiereCarga: true });
  assert.throws(() => d.agregar({ id: 'extra' }), /sala_llena/);
  d.marcarListo('a1', 'a2');
  assert.equal(d.jugador('a1').listo, false);
  d.marcarListo('a1', 'b2');
  assert.equal(d.jugador('a1').listo, true);
  d.desconectar('b1');
  assert.equal(d.jugador('a1').listo, false);
  d.marcarListo('a1', 'b2');
  assert.equal(d.jugador('a1').listo, false);
  const nuevo = d.agregar({ id: 'b3', requiereCarga: true });
  assert.equal(nuevo.lado, 'B');
  assert.equal(nuevo.puesto, 0);
  for (const j of d.jugadores) d.marcarListo(j.id, j.lado === 'A' ? 'b3' : 'a2');
  d.paso();
  assert.equal(d.fase, 'previa');
  d.desconectar('a2');
  const resta = d.tFase;
  d.paso();
  assert.equal(d.tFase, resta);
  assert.equal(d.reconectar('a2'), true);
  d.abandonar('b3');
  assert.equal(d.resultado.ganador, 'A');
  assert.equal(d.resultado.tipo, 'abandono');
});

test('una sala 2 vs 2 puede partir con tres si lo pide quien la creó', () => {
  const nuevo = () => new Duelo({ mapa: MAPAS.dubai, equipos: true });
  const d = nuevo();
  for (const id of ['a1', 'b1']) d.agregar({ id });
  assert.equal(d.iniciarConTres('a1'), false, 'con dos todavía no');
  d.agregar({ id: 'a2' });
  d.paso();
  assert.equal(d.fase, 'espera', 'con tres no parte solo');
  assert.equal(d.iniciarConTres('b1'), false, 'solo quien creó la sala');
  assert.equal(d.iniciarConTres('a1'), true);
  assert.throws(() => d.agregar({ id: 'tarde' }), /sala_llena/);
  for (let i = 0; i < RED.hz * 10 && d.fase !== 'jugando'; i++) d.paso();
  assert.equal(d.fase, 'jugando');
  assert.deepEqual(d.instantanea().jugadores.map(j => j.lado), ['A', 'B', 'A']);
  assert.equal(d.instantanea().cupo, 3);
  d.terminar({ tipo: 'victoria', ganador: 'A' });
  for (const id of ['a1', 'b1', 'a2']) d.pedirRevancha(id);
  assert.equal(d.fase, 'previa', 'la revancha la votan los tres');

  // Si alguien sale mientras se prepara la arena, la sala vuelve a tener cuatro puestos.
  const e = nuevo();
  for (const id of ['a1', 'b1', 'a2']) e.agregar({ id, requiereCarga: true });
  e.iniciarConTres('a1');
  e.desconectar('b1');
  assert.equal(e.cupo, 4);
  assert.equal(e.completa, false);
  assert.equal(e.agregar({ id: 'b2', requiereCarga: true }).lado, 'B');
  assert.equal(e.agregar({ id: 'b3', requiereCarga: true }).lado, 'B');
  assert.equal(e.completa, true);

  const uno = new Duelo({ mapa: MAPAS.dubai });
  uno.agregar({ id: 'x' });
  assert.equal(uno.iniciarConTres('x'), false);
});

test('la ronda termina al caer todo el lado, el equipo suma sus victorias y los cuatro votan revancha', () => {
  const mapa = { cajas: [], apariciones: { A: { x: 0, z: 10, yaw: 0 }, B: { x: 0, z: -10, yaw: Math.PI } } };
  const d = new Duelo({ mapa, equipos: true, semilla: 3 });
  for (const id of ['a1', 'b1', 'a2', 'b2']) d.agregar({ id });
  const avanzar = (fase) => {
    for (let i = 0; i < RED.hz * 10 && d.fase !== fase; i++) d.paso();
    assert.equal(d.fase, fase);
  };
  for (const [i, ganador] of ['B', 'A', 'A', 'A', 'A'].entries()) {
    avanzar('jugando');
    assert.ok(d.jugadores.every(j => j.sim.vivo));
    const [j1, j2] = d.jugadores.filter(j => j.lado === ganador);
    const [o1, o2] = d.jugadores.filter(j => j.lado !== ganador);
    const activar = (j) => {
      d.entrada(j.id, { n: j.ultimaEnt + 1, yaw: j.sim.estado.yaw, pitch: .001, disparar: true });
      d.paso();
    };
    activar(j1);
    assert.ok(!o2.sim.vivo && o1.sim.vivo);
    assert.equal(d.fase, 'jugando');
    assert.equal(d.puntos.A + d.puntos.B, i);
    activar(o2);
    assert.ok(j1.sim.vivo && j2.sim.vivo);
    activar(j2);
    assert.equal(d.fase, 'fin_ronda');
    assert.equal(d.puntos.A + d.puntos.B, i + 1);
    assert.deepEqual(d.tomarEventos().filter(e => e.tipo === 'muerte').map(e => e.de), [j1.id, j2.id]);
  }
  avanzar('fin_duelo');
  assert.equal(d.resultado.ganador, 'A');
  assert.deepEqual(d.resultado.puntos, { A: DUELO.rondasParaGanar, B: 1 });
  for (const j of d.jugadores.slice(0, 3)) d.pedirRevancha(j.id);
  assert.equal(d.fase, 'fin_duelo');
  d.pedirRevancha('b2');
  assert.equal(d.fase, 'previa');
  assert.deepEqual(d.puntos, { A: 0, B: 0 });
});
