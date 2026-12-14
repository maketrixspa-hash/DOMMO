// Central Invernal (segundo mapa): habilitado, apariciones apoyadas y sin línea de visión entre sí,
// rutas equivalentes desde ambos lados, pasarelas accesibles por escalera y turbinas que bloquean el paso.
import test from 'node:test';
import assert from 'node:assert/strict';
import { centralInvernal as mapa } from '../shared/mapas/centralInvernal.js';
import { MAPAS } from '../shared/mapas/index.js';
import { JUGADOR } from '../shared/constantes.js';
import { crearEstadoJugador, pasoFisico } from '../shared/fisica.js';
import { hayLineaDeVision } from '../shared/geometria.js';
import { construirRejilla, buscarRuta } from '../shared/nav.js';
import { Duelo } from '../shared/duelo.js';

const correr = (s, seg, ent = { adelante: 1 }) => { for (let i = 0; i < seg * 60; i++) pasoFisico(s, { derecha: 0, ...ent }, 1 / 60, mapa); };

test('Central Invernal está habilitada y registrada', () => {
  assert.equal(MAPAS.central_invernal.habilitado, true);
  assert.equal(mapa.ambiente, 'nieve');
});

test('Central Invernal: sin línea de visión entre ambos puntos de aparición', () => {
  const { A, B } = mapa.apariciones;
  for (const dx of [-1.5, 0, 1.5]) for (const h of [JUGADOR.ojosDePie, JUGADOR.ojosAgachado]) {
    assert.equal(hayLineaDeVision(mapa.cajas, [A.x + dx, h, A.z], [B.x - dx, 1.4, B.z]), false);
  }
});

test('Central Invernal: rutas equivalentes desde A y desde B (±0,5 m)', () => {
  const r = construirRejilla(mapa);
  const { A, B } = mapa.apariciones;
  const a = buscarRuta(r, A.x, A.z, B.x, B.z), b = buscarRuta(r, B.x, B.z, A.x, A.z);
  assert.ok(a && b);
  assert.ok(Math.abs(a.largo - b.largo) < 0.5, `${a.largo} vs ${b.largo}`);
});

test('Central Invernal: apariciones en el suelo y escalera de la pasarela transitable', () => {
  for (const ap of Object.values(mapa.apariciones)) {
    const s = crearEstadoJugador(ap.x, 0, ap.z, ap.yaw);
    correr(s, 0.5, { adelante: 0 });
    assert.ok(Math.abs(s.y) < 1e-6 && s.enSuelo);
  }
  // Desde la explanada sur se sube por la escalera (x −17) hacia el norte hasta la pasarela (1,6 m).
  const s = crearEstadoJugador(-17, 0, 16.5, 0);
  correr(s, 2);
  assert.ok(s.y > 1.5, `altura ${s.y}`);
  assert.ok(s.z < 11);
});

test('Central Invernal: la turbina bloquea el paso', () => {
  const s = crearEstadoJugador(0, 0, 4, 0);
  correr(s, 2);
  assert.ok(s.z > 1.4 + JUGADOR.radio, `z ${s.z}`); // carcasa dibujada: radio 1,47
});

test('un duelo completo puede jugarse en Central Invernal (aparición y ronda)', () => {
  const d = new Duelo({ mapa, semilla: 7 });
  d.agregar({ id: 'a', nombre: 'A', personaje: 'vega', control: 'pc' });
  d.agregar({ id: 'b', nombre: 'B', personaje: 'risco', control: 'pc' });
  for (let i = 0; i < 240; i++) d.paso();
  assert.equal(d.fase, 'jugando');
  assert.deepEqual(d.jugadores.map((j) => [j.sim.estado.x, j.sim.estado.z]), [[0, 33], [0, -33]]);
});
