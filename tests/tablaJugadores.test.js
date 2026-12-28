// Tabla de la partida (bajas, asistencias, muertes) y nombre de quien está bajo la mira.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Duelo } from '../shared/duelo.js';
import { MAPAS } from '../shared/mapas/index.js';
import { caja } from '../shared/geometria.js';
import { gruposTabla } from '../client/src/tablaJugadores.js';
import { jugadorEnMira } from '../client/src/nombreEnMira.js';

function partida() {
  const d = new Duelo({ mapa: MAPAS.dubai, equipos: true });
  for (const id of ['a1', 'b1', 'a2', 'b2']) d.agregar({ id, nombre: id.toUpperCase() });
  d.iniciarDuelo();
  d.fase = 'jugando';
  const lado = (l) => d.jugadores.filter((j) => j.lado === l);
  return { d, A: lado('A'), B: lado('B') };
}
const herir = (d, j, rival, dano) => d.aplicarImpacto(j, 'm4a1', { rival, imp: { zona: 'torso' }, victima: {}, dano, base: dano });

test('cuenta bajas, asistencias del compañero y muertes; la ronda nueva olvida las heridas', () => {
  const { d, A: [a, amigo], B: [b, otro] } = partida();
  herir(d, amigo, b, 30);
  herir(d, a, b, 200);
  assert.deepEqual([a.cuenta, amigo.cuenta, b.cuenta], [[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
  herir(d, amigo, otro, 20);
  d.nuevaRonda(); d.fase = 'jugando';
  herir(d, a, otro, 200);
  assert.deepEqual([a.cuenta, amigo.cuenta], [[2, 0, 0], [0, 1, 0]]); // lo hirió en la ronda anterior: no cuenta
  assert.deepEqual(d.instantanea().jugadores.find((j) => j.id === a.id).cuenta, [2, 0, 0]);
  d.iniciarDuelo();
  assert.ok(d.jugadores.every((j) => j.cuenta.every((n) => n === 0)));
});

test('la tabla pone primero al equipo propio y ordena por bajas', () => {
  const { d, A: [a, amigo], B: [b] } = partida();
  herir(d, amigo, b, 200);
  const [propio, rival] = gruposTabla(d.instantanea().jugadores, a.id);
  assert.equal(propio.propio, true);
  assert.deepEqual(propio.filas.map((f) => [f.nombre, f.yo, f.bajas]), [[amigo.nombre, false, 1], [a.nombre, true, 0]]);
  assert.equal(rival.filas.find((f) => f.nombre === b.nombre).muertes, 1);
  assert.equal(gruposTabla(d.instantanea().jugadores, b.id)[0].filas[0].nombre.startsWith('B'), true);
});

test('el nombre sale solo al apuntar a alguien visible: ni muros ni humo', () => {
  const estado = { x: 0, y: 0, z: -10, yaw: 0 }, j = { nombre: 'X', aliado: false, estado };
  const ojo = [0, 1.2, 0], frente = [0, 0, -1];
  assert.equal(jugadorEnMira(ojo, frente, [j], [], []), j);
  assert.equal(jugadorEnMira(ojo, [1, 0, 0], [j], [], []), null);
  assert.equal(jugadorEnMira(ojo, frente, [j], [{ ...caja({ x: 0, z: -5, w: 4, d: .3, h: 3 }), opaca: true, colision: true }], []), null);
  assert.equal(jugadorEnMira(ojo, frente, [j], [], [{ x: 0, y: 1, z: -5, radio: 3.5, edad: 4, duracion: 12 }]), null);
  const cerca = { nombre: 'Y', aliado: true, estado: { ...estado, z: -4 } };
  assert.equal(jugadorEnMira(ojo, frente, [j, cerca], [], []), cerca);
});
