// Barrida: arrastrarse yendo a la carrera desliza más rápido que correr.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JUGADOR } from '../shared/constantes.js';
import { crearEstadoJugador, pasoFisico } from '../shared/fisica.js';

const mundo = { cajas: [] };
const DT = 1 / 60;
const correr = (s, pasos) => { for (let i = 0; i < pasos; i++) pasoFisico(s, { adelante: 1, derecha: 0 }, DT, mundo); };

test('arrastrarse corriendo hace una barrida: más rápida que correr y sin tenderse', () => {
  const s = crearEstadoJugador(0, 0, 0);
  correr(s, 90);
  const z0 = s.z;
  pasoFisico(s, { adelante: 1, derecha: 0, arrastrarse: true }, DT, mundo);
  assert.ok(s.barrida > 0, 'empieza la barrida');
  assert.ok(Math.hypot(s.vx, s.vz) > JUGADOR.velocidadCorrer * 1.4, 'sale lanzado');
  assert.equal(s.tendido, false);
  assert.equal(s.agachado, true);
  for (let i = 0; i < 20; i++) pasoFisico(s, { adelante: 0, derecha: 0 }, DT, mundo);
  const recorrido = Math.abs(s.z - z0);
  assert.ok(recorrido > JUGADOR.velocidadCorrer * 21 * DT, `en 0,35 s desliza más que corriendo (${recorrido.toFixed(2)} m)`);
  for (let i = 0; i < 60; i++) pasoFisico(s, { adelante: 1, derecha: 0, agachar: false }, DT, mundo);
  assert.equal(s.barrida, 0);
  assert.equal(s.tendido, false);
});

test('arrastrarse quieto o caminando se tiende como antes y la barrida tiene enfriamiento', () => {
  const quieto = crearEstadoJugador(0, 0, 0);
  pasoFisico(quieto, { adelante: 0, derecha: 0, arrastrarse: true }, DT, mundo);
  assert.equal(quieto.tendido, true);
  assert.equal(quieto.barrida, 0);

  const caminando = crearEstadoJugador(0, 0, 0);
  for (let i = 0; i < 90; i++) pasoFisico(caminando, { adelante: 1, derecha: 0, caminar: true }, DT, mundo);
  pasoFisico(caminando, { adelante: 1, derecha: 0, caminar: true, arrastrarse: true }, DT, mundo);
  assert.equal(caminando.barrida, 0);
  assert.equal(caminando.tendido, true);

  const s = crearEstadoJugador(0, 0, 0);
  correr(s, 90);
  pasoFisico(s, { adelante: 1, derecha: 0, arrastrarse: true }, DT, mundo);
  for (let i = 0; i < 70; i++) pasoFisico(s, { adelante: 1, derecha: 0 }, DT, mundo); // termina y se levanta corriendo
  assert.equal(s.barrida, 0);
  assert.ok(s.enfriaBarrida > 0);
  pasoFisico(s, { adelante: 1, derecha: 0, arrastrarse: true }, DT, mundo);
  assert.equal(s.barrida, 0, 'no se encadenan barridas');
});
